import { describe, expect, it } from "vitest";
import { buildGraph, type NodeId, type OsmElement, type RoadGraph } from "../../../src/utils/routing/graph";
import { haversine } from "../../../src/utils/routing/geo";
import { pedestrianGraph } from "../../../src/utils/routing/pedestrian";
import { BudgetExhaustedError } from "../core/budget";
import { assignVehicleAnchors } from "../core/vehicleAnchor";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS, type Coordinate, type NormalizedDelivery, type OperationalAssumptions, type Scenario, type ScenarioEndpoints } from "../core/types";
import { LocalRoadProvider } from "../providers/localRoadProvider";
import { LocalWalkingProvider } from "../providers/localWalkingProvider";
import { TimeAwareRoadProvider } from "../providers/timeAwareRoadProvider";
import { buildAnchorCandidates, normalizeOperatorRouteAnchorsParameters, runOperatorRouteAnchors, type OperatorRouteAnchorsInput } from "./operatorRouteAnchors";

/**
 * Malhas sintéticas com a topologia dos testes A e E do operador
 * (`__utilidades-back-office__/romaneios/testes/analise-raciocinio-A-E.md`). Coordenadas em metros:
 * x para leste, y para norte.
 */
const LAT0 = -22.983;
const LNG0 = -43.209;
const M_PER_DEG_LAT = 111_320;
const M_PER_DEG_LNG = M_PER_DEG_LAT * Math.cos((LAT0 * Math.PI) / 180);
const at = (x: number, y: number): Coordinate => ({ lat: LAT0 + y / M_PER_DEG_LAT, lng: LNG0 + x / M_PER_DEG_LNG });
const xOf = (c: Coordinate): number => (c.lng - LNG0) * M_PER_DEG_LNG;
const yOf = (c: Coordinate): number => (c.lat - LAT0) * M_PER_DEG_LAT;

const graphOf = (ways: readonly { name: string; points: readonly [number, number][]; oneway?: boolean; highway?: string }[]): { graph: RoadGraph; nodeAt: (x: number, y: number) => NodeId } => {
  const ids = new Map<string, number>();
  const idOf = ([x, y]: readonly [number, number]): number => {
    const key = `${x},${y}`;
    if (!ids.has(key)) ids.set(key, ids.size + 1);
    return ids.get(key)!;
  };
  const elements: OsmElement[] = ways.map((w) => ({
    type: "way",
    nodes: w.points.map(idOf),
    geometry: w.points.map(([x, y]) => ({ lat: at(x, y).lat, lon: at(x, y).lng })),
    tags: { highway: w.highway ?? "residential", name: w.name, ...(w.oneway ? { oneway: "yes" } : {}) },
  }));
  return { graph: buildGraph(elements), nodeAt: (x, y) => ids.get(`${x},${y}`)! };
};

/**
 * Quarteirões de Ipanema do teste E, com a mão de cada rua. O laço do operador é
 * Maria Quitéria (sul) → Barão da Torre (oeste) → Aníbal de Mendonça (norte) → Redentor (leste).
 * A Garcia d'Ávila desce para o sul no meio do laço; a Visconde de Pirajá tem semáforos.
 */
const ipanema = () =>
  graphOf([
    {
      name: "Rua Aníbal de Mendonça",
      oneway: true,
      points: [
        [0, -120],
        [0, -60],
        [0, 0],
        [0, 60],
        [0, 120],
      ],
    },
    {
      name: "Rua Garcia d'Ávila",
      oneway: true,
      points: [
        [200, 120],
        [200, 60],
        [200, 0],
        [200, -60],
        [200, -120],
      ],
    },
    {
      name: "Rua Maria Quitéria",
      oneway: true,
      points: [
        [400, 120],
        [400, 60],
        [400, 0],
        [400, -60],
        [400, -120],
      ],
    },
    {
      name: "Rua Joana Angélica",
      oneway: true,
      points: [
        [600, -120],
        [600, -60],
        [600, 0],
        [600, 60],
        [600, 120],
      ],
    },
    {
      name: "Rua Prudente de Morais",
      oneway: true,
      points: [
        [600, -120],
        [400, -120],
        [200, -120],
        [0, -120],
      ],
    },
    {
      name: "Rua Visconde de Pirajá",
      oneway: true,
      points: [
        [0, -60],
        [200, -60],
        [400, -60],
        [600, -60],
      ],
    },
    {
      name: "Rua Barão da Torre",
      oneway: true,
      points: [
        [600, 0],
        [400, 0],
        [200, 0],
        [0, 0],
      ],
    },
    {
      name: "Rua Redentor",
      oneway: true,
      points: [
        [0, 60],
        [200, 60],
        [400, 60],
        [600, 60],
      ],
    },
    {
      name: "Rua Nascimento Silva",
      oneway: true,
      points: [
        [600, 120],
        [400, 120],
        [200, 120],
        [0, 120],
      ],
    },
  ]);

const delivery = (id: string, x: number, y: number, sequence: number): NormalizedDelivery => ({
  id,
  pointId: id,
  coordinate: at(x, y),
  roadProjection: { position: at(x, y) },
  estimatedAccessMeters: 0,
  packages: [{ id: `pkg_${id}`, addressRaw: "" }],
  importedSequence: sequence,
});

const scenarioOf = (graph: RoadGraph, deliveries: readonly NormalizedDelivery[], endpoints: ScenarioEndpoints): Scenario =>
  assignVehicleAnchors({ id: "sintetico", revision: 1, title: "sintético", importedAt: "2026-10-15T00:00:00.000Z", deliveries, importedOrder: deliveries.map((d) => d.id), endpoints }, graph).scenario;

const START: ScenarioEndpoints = { start: { kind: "externalCoordinate", externalCoordinate: at(403, 50) }, end: { kind: "free" } };
const ASSUMPTIONS: OperationalAssumptions = { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, walkingSpeedMps: 1.0, stopOverheadSeconds: 30 };

const inputOf = (graph: RoadGraph, scenario: Scenario, overrides: Partial<OperatorRouteAnchorsInput> = {}, signals: readonly NodeId[] = []): OperatorRouteAnchorsInput => ({
  graph,
  scenario,
  endpoints: scenario.endpoints,
  roadProvider: new TimeAwareRoadProvider(graph, { signals: new Set(signals) }),
  walkingProvider: new LocalWalkingProvider(graph, { walkingSpeedMps: ASSUMPTIONS.walkingSpeedMps }),
  assumptions: ASSUMPTIONS,
  ...overrides,
});

/** Distância da âncora ao nó de cruzamento mais próximo da malha. */
const nearestJunctionMeters = (graph: RoadGraph, junctions: readonly NodeId[], p: Coordinate): number => Math.min(...junctions.map((id) => haversine(p, graph.coords.get(id)!)));

describe("algorithms/operatorRouteAnchors.ts - receita com as regras do operador (TASK-BG-082)", () => {
  it("nunca ancora dentro do cruzamento", async () => {
    // Rua de mão dupla com uma transversal em x=200. O pino fica bem em frente ao cruzamento.
    const { graph, nodeAt } = graphOf([
      {
        name: "Rua Principal",
        points: [
          [0, 0],
          [200, 0],
          [400, 0],
        ],
      },
      {
        name: "Rua Transversal",
        points: [
          [200, 0],
          [200, 100],
        ],
      },
    ]);
    const scenario = scenarioOf(graph, [delivery("d1", 200, -3, 1)], { start: { kind: "externalCoordinate", externalCoordinate: at(0, 0) }, end: { kind: "free" } });
    const junction = graph.coords.get(nodeAt(200, 0))!;

    const withRule = await runOperatorRouteAnchors(inputOf(graph, scenario));
    expect(withRule.stops).toHaveLength(1);
    expect(haversine(withRule.stops[0].anchor.position, junction)).toBeGreaterThanOrEqual(8);

    // Discriminação: sem a folga, o mesmo caso para no nó do cruzamento.
    const withoutRule = await runOperatorRouteAnchors(inputOf(graph, scenario, { parameters: { junctionClearanceMeters: 0 } }));
    expect(haversine(withoutRule.stops[0].anchor.position, junction)).toBeLessThan(1);
  });

  it("caminha só até o próximo cruzamento da transversal", async () => {
    const { graph } = ipanema();
    // e4 fica na Garcia d'Ávila antes da Visconde; e4x fica depois dela, a 15 m da Visconde.
    const scenario = scenarioOf(graph, [delivery("e4", 206, -15, 1), delivery("e4x", 206, -75, 2)], START);
    const candidates = buildAnchorCandidates(inputOf(graph, scenario));
    const onBarao = (id: string): boolean => (candidates.get(id) ?? []).some((c) => !c.isDefault && Math.abs(yOf(c.position)) < 1);

    expect(onBarao("e4")).toBe(true);
    for (const c of candidates.get("e4") ?? []) expect(c.junctionCrossings).toBeLessThanOrEqual(1);

    // e4x: mesmo com raio e lista largos, a Barão fica de fora porque a caminhada cruzaria a Visconde.
    const wide = { maxWalkFromStopMeters: 150, maxWalkOptionsPerDelivery: 50 };
    const barao = (parameters: OperatorRouteAnchorsInput["parameters"]): boolean =>
      (buildAnchorCandidates(inputOf(graph, scenario, { parameters })).get("e4x") ?? []).some((c) => !c.isDefault && Math.abs(yOf(c.position)) < 1);
    expect(barao(wide)).toBe(false);
    // Discriminação: liberando dois cruzamentos, a Barão volta a valer para e4x.
    expect(barao({ ...wide, maxCrossStreetJunctions: 2 })).toBe(true);
  });

  it("permite agrupamento a pé na mesma rua com travessia de cruzamento em distância curta e bloqueia quando longa (TASK-BG-096)", async () => {
    // Rua reta com uma transversal (cruzamento viário) no meio (x=100)
    const { graph } = graphOf([
      {
        name: "Rua Principal",
        points: [
          [0, 0],
          [100, 0],
          [200, 0],
        ],
      },
      {
        name: "Rua Transversal",
        points: [
          [100, 0],
          [100, 80],
        ],
      },
    ]);
    const endpoints: ScenarioEndpoints = { start: { kind: "externalCoordinate", externalCoordinate: at(0, 0) }, end: { kind: "free" } };
    const realisticInput = (scenario: Scenario, overrides: Partial<OperatorRouteAnchorsInput> = {}) =>
      inputOf(graph, scenario, {
        assumptions: { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, stopOverheadSeconds: 60, walkingSpeedMps: 1.39 },
        walkingProvider: new LocalWalkingProvider(graph, { walkingSpeedMps: 1.39 }),
        ...overrides,
      });

    // Caso 1: entregas curtas (d1 em x=85, d2 em x=115 -> 30 m a pé através do cruzamento em x=100)
    const scenarioCurto = scenarioOf(graph, [delivery("d1", 85, -2, 1), delivery("d2", 115, -2, 2)], endpoints);
    const resCurto = await runOperatorRouteAnchors(realisticInput(scenarioCurto));
    expect(resCurto.stops).toHaveLength(1);
    expect(resCurto.stops[0].kind).toBe("grouped");
    expect([...resCurto.stops[0].deliveryIds].sort()).toEqual(["d1", "d2"]);

    // Discriminação 1: sem autorização na mesma rua (maxSameStreetCrossingWalkMeters: 0), separa em 2 paradas
    const resCurtoSemRegra = await runOperatorRouteAnchors(realisticInput(scenarioCurto, { parameters: { maxSameStreetCrossingWalkMeters: 0 } }));
    expect(resCurtoSemRegra.stops).toHaveLength(2);

    // Discriminação 2: caminhada longa na mesma via cruzando a transversal (d1 em x=70, d3 em x=135 -> 65 m > 40 m) não agrupa
    const scenarioLongo = scenarioOf(graph, [delivery("d1", 70, -2, 1), delivery("d3", 135, -2, 2)], endpoints);
    const resLongo = await runOperatorRouteAnchors(realisticInput(scenarioLongo));
    expect(resLongo.stops).toHaveLength(2);
  });

  it("reproduz agrupamento a pé dos casos reais dos dossiês (Prudente de Morais e Fonte da Saudade, TASK-BG-096)", async () => {
    // Caso 1: Prudente de Morais (1620 vs 1597) separados por acesso residencial / vila de 7,4 m que vira nó viário
    const { graph: graphPrudente } = graphOf([
      {
        name: "Rua Prudente de Morais",
        points: [
          [0, 0],
          [50, 0],
          [100, 0],
        ],
      },
      {
        name: "Acesso Residencial",
        points: [
          [50, 0],
          [50, 8],
        ],
      },
    ]);
    const endpointsPrudente: ScenarioEndpoints = { start: { kind: "externalCoordinate", externalCoordinate: at(0, 0) }, end: { kind: "free" } };
    // 1620 em x=44, 1597 em x=57 (13 m de distância viária)
    const scenarioPrudente = scenarioOf(graphPrudente, [delivery("p1620", 44, -2, 1), delivery("p1597", 57, -2, 2)], endpointsPrudente);
    const resPrudente = await runOperatorRouteAnchors(inputOf(graphPrudente, scenarioPrudente));
    expect(resPrudente.stops).toHaveLength(1);
    expect(resPrudente.stops[0].kind).toBe("grouped");
    expect([...resPrudente.stops[0].deliveryIds].sort()).toEqual(["p1597", "p1620"]);

    // Discriminação: com regra legada (sem tolerância na mesma rua), gerava 2 paradas veiculares de 13 m
    const resPrudenteLegado = await runOperatorRouteAnchors(inputOf(graphPrudente, scenarioPrudente, { parameters: { maxSameStreetCrossingWalkMeters: 0 } }));
    expect(resPrudenteLegado.stops).toHaveLength(2);

    // Caso 2: Fonte da Saudade (170 vs 204) separados por esquina com Rua Carvalho Azevedo (20 m de distância)
    // No dossiê da rodada: stopOverheadSeconds=60s e walkingSpeedMps=1.39 m/s. Carvalho Azevedo deságua na Fonte (mão única).
    const { graph: graphFonte } = graphOf([
      {
        name: "Rua Fonte da Saudade",
        points: [
          [0, 0],
          [50, 0],
          [100, 0],
        ],
      },
      {
        name: "Rua Carvalho Azevedo",
        oneway: true,
        points: [
          [50, 50],
          [50, 0],
        ],
      },
    ]);
    const endpointsFonte: ScenarioEndpoints = { start: { kind: "externalCoordinate", externalCoordinate: at(0, 0) }, end: { kind: "free" } };
    // 170 em x=40, 204 em x=60 (20 m de distância viária)
    const scenarioFonte = scenarioOf(graphFonte, [delivery("fs170", 40, -2, 1), delivery("fs204", 60, -2, 2)], endpointsFonte);
    const inputFonte = (overrides: Partial<OperatorRouteAnchorsInput> = {}) =>
      inputOf(graphFonte, scenarioFonte, {
        assumptions: { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, stopOverheadSeconds: 60, walkingSpeedMps: 1.39 },
        walkingProvider: new LocalWalkingProvider(graphFonte, { walkingSpeedMps: 1.39 }),
        ...overrides,
      });
    const resFonte = await runOperatorRouteAnchors(inputFonte());
    expect(resFonte.stops).toHaveLength(1);
    expect(resFonte.stops[0].kind).toBe("grouped");
    expect([...resFonte.stops[0].deliveryIds].sort()).toEqual(["fs170", "fs204"]);

    // Discriminação: com regra legada, gerava 2 paradas veiculares de 20 m
    const resFonteLegado = await runOperatorRouteAnchors(inputFonte({ parameters: { maxSameStreetCrossingWalkMeters: 0 } }));
    expect(resFonteLegado.stops).toHaveLength(2);
  });

  it("agrupa entregas em pistas opostas com canteiro central (Fonte da Saudade 137, 156 e 165, TASK-BG-097)", async () => {
    // Topologia do Trecho #35 da Fonte da Saudade (malha real OSM):
    // Duas pistas paralelas de mão única (dual carriageway) separadas por 20 m de canteiro central.
    // Pista Leste (sentido norte): aresta contínua de y=0 a y=200 em x=10 (SEM nó intermediário no meio da rua, como o OSM).
    // Pista Oeste (sentido sul): de y=200 a y=0 em x=-10, com nó defasado em y=100.
    // Retorno veicular ligando a pista leste à oeste em y=300 (laço de mais de 300 m).
    const { graph } = graphOf([
      {
        name: "Rua Fonte da Saudade",
        oneway: true,
        points: [
          [10, 0],
          [10, 200],
        ],
      },
      {
        name: "Rua Fonte da Saudade",
        oneway: true,
        points: [
          [-10, 200],
          [-10, 100],
          [-10, 0],
        ],
      },
      {
        name: "Retorno Viário",
        oneway: true,
        points: [
          [10, 200],
          [10, 300],
          [-10, 300],
          [-10, 200],
        ],
      },
    ]);

    const endpoints: ScenarioEndpoints = { start: { kind: "externalCoordinate", externalCoordinate: at(10, 0) }, end: { kind: "free" } };
    // 137 e 165 na pista Leste (x=10, y=95 e y=105). 156 na pista Oeste (x=-10, y=100).
    const scenario = scenarioOf(graph, [delivery("fs137", 10, 95, 1), delivery("fs156", -10, 100, 2), delivery("fs165", 10, 105, 3)], endpoints);

    const input = (overrides: Partial<OperatorRouteAnchorsInput> = {}) =>
      inputOf(graph, scenario, {
        assumptions: { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, stopOverheadSeconds: 60, walkingSpeedMps: 1.39 },
        walkingProvider: new LocalWalkingProvider(graph, { walkingSpeedMps: 1.39 }),
        ...overrides,
      });

    // Com a síntese de canteiro central (padrão maxMedianCrossingMeters: 30):
    // As 3 entregas são atendidas conjuntamente em uma única parada física (agrupada a pé)
    const result = await runOperatorRouteAnchors(input());
    expect(result.stops).toHaveLength(1);
    expect(result.stops[0].kind).toBe("grouped");
    expect([...result.stops[0].deliveryIds].sort()).toEqual(["fs137", "fs156", "fs165"]);

    // Discriminação 1: se desativar a travessia de canteiro (maxMedianCrossingMeters: 0),
    // a âncora na pista leste não alcança a pista oeste a pé, gerando 2 paradas físicas e forçando o contorno veicular.
    const resultSemCanteiro = await runOperatorRouteAnchors(
      input({
        parameters: { maxMedianCrossingMeters: 0 },
        walkingProvider: new LocalWalkingProvider(pedestrianGraph(graph, { maxMedianCrossingMeters: 0 }), { walkingSpeedMps: 1.39 }),
      })
    );
    expect(resultSemCanteiro.stops).toHaveLength(2);
  });

  it("chave antiga searchRadiusMeters continua valendo (TASK-BG-092)", () => {
    // Variantes salvas antes da TASK-BG-092 guardam a caminhada máxima com o nome antigo.
    expect(normalizeOperatorRouteAnchorsParameters({ searchRadiusMeters: 90, sampleStepMeters: 15 })).toEqual({ maxWalkFromStopMeters: 90, sampleStepMeters: 15 });
    expect(normalizeOperatorRouteAnchorsParameters({ searchRadiusMeters: 90, maxWalkFromStopMeters: 40 })).toEqual({ maxWalkFromStopMeters: 40 });
    expect(normalizeOperatorRouteAnchorsParameters(undefined)).toEqual({});

    const { graph } = ipanema();
    const scenario = scenarioOf(graph, [delivery("e4", 206, -15, 1), delivery("e4x", 206, -75, 2)], START);
    const keys = (parameters: OperatorRouteAnchorsInput["parameters"]): string[] =>
      [...buildAnchorCandidates(inputOf(graph, scenario, { parameters })).values()].flatMap((list) => list.map((c) => c.key));
    // Discriminação: um raio menor muda as candidatas, então a igualdade abaixo prova que a chave antiga foi lida.
    expect(keys({ maxWalkFromStopMeters: 150, maxWalkOptionsPerDelivery: 50 })).not.toEqual(keys({ maxWalkFromStopMeters: 20, maxWalkOptionsPerDelivery: 50 }));
    expect(keys({ searchRadiusMeters: 150, maxWalkOptionsPerDelivery: 50 })).toEqual(keys({ maxWalkFromStopMeters: 150, maxWalkOptionsPerDelivery: 50 }));
  });

  it("descarta parada candidata sem caminho e avisa (TASK-BG-093)", async () => {
    // Rua reta de mão dupla e uma rua de mão única que só sai dela para a reta: a partida nunca chega a ela,
    // como um acesso pela pista oposta fora da malha baixada.
    const { graph } = graphOf([
      {
        name: "Rua Reta",
        points: [
          [0, 0],
          [300, 0],
          [600, 0],
        ],
      },
      {
        name: "Rua Sem Entrada",
        oneway: true,
        points: [
          [300, 100],
          [300, 50],
          [300, 0],
        ],
      },
    ]);
    const start: ScenarioEndpoints = { start: { kind: "externalCoordinate", externalCoordinate: at(50, 0) }, end: { kind: "free" } };
    const scenario = scenarioOf(graph, [delivery("perto", 305, 70, 1)], start);

    // A pé da Rua Reta o endereço é atendido; as paradas na Rua Sem Entrada são descartadas com aviso.
    const served = await runOperatorRouteAnchors(inputOf(graph, scenario, { parameters: { maxWalkFromStopMeters: 120 } }));
    expect(served.stops).toHaveLength(1);
    expect(Math.abs(yOf(served.stops[0].anchor.position))).toBeLessThan(1);
    expect(served.warnings.length).toBeGreaterThan(0);
    expect(served.warnings.join("\n")).toContain('"perto"');
    expect(served.warnings.join("\n")).toContain("Rua Sem Entrada");
    expect(served.warnings.join("\n")).toContain("não há caminho da partida");

    // Sem nenhuma parada alcançável (caminhada curta demais para chegar à Rua Reta), a receita falha com o motivo.
    await expect(runOperatorRouteAnchors(inputOf(graph, scenario, { parameters: { maxWalkFromStopMeters: 20 } }))).rejects.toThrow(/"perto".*nenhuma parada alcançável/s);
  });

  it("agrupa só quando o tempo total cai", async () => {
    // Rua reta de mão dupla; uma entrega distante obriga o carro a passar pelos dois endereços de qualquer jeito.
    const { graph } = graphOf([
      {
        name: "Rua Reta",
        points: [
          [0, 0],
          [300, 0],
          [600, 0],
        ],
      },
    ]);
    const endpoints: ScenarioEndpoints = { start: { kind: "externalCoordinate", externalCoordinate: at(0, 0) }, end: { kind: "free" } };
    const scenario = scenarioOf(graph, [delivery("a", 100, -2, 1), delivery("b", 120, -2, 2), delivery("far", 550, -2, 3)], endpoints);
    const walking = new LocalWalkingProvider(graph, { walkingSpeedMps: 1.0 });
    const fronts = scenario.deliveries.slice(0, 2).map((d) => d.roadProjection.position);
    // Caminhada extra do grupo: o circuito âncora -> a -> b -> âncora, com âncora em frente a "a".
    const extraWalkSeconds = walking.findWalkingCircuit(fronts[0], fronts).distanceMeters / 1.0;
    const groupedWith = async (stopOverheadSeconds: number): Promise<boolean> => {
      const result = await runOperatorRouteAnchors(
        inputOf(graph, scenario, { roadProvider: new LocalRoadProvider(graph), walkingProvider: walking, assumptions: { ...ASSUMPTIONS, stopOverheadSeconds } })
      );
      return result.stops.some((s) => s.deliveryIds.includes("a") && s.deliveryIds.includes("b"));
    };

    expect(await groupedWith(extraWalkSeconds + 1)).toBe(true);
    expect(await groupedWith(extraWalkSeconds - 1)).toBe(false);
    expect(await groupedWith(extraWalkSeconds)).toBe(false);
  });

  it("reproduz o laço do teste A sem ficar presa na volta inicial", async () => {
    const { graph, nodeAt } = ipanema();
    // a4 fica colado na esquina, mais perto da Garcia que da Barão (como no mapa real); a5 na Garcia, entre a Barão e a Redentor.
    const scenario = scenarioOf(
      graph,
      [delivery("a1", 160, 66, 1), delivery("a2", 330, 66, 2), delivery("a3", 300, -6, 3), delivery("a4", 205, -7, 4), delivery("a5", 206, 17, 5), delivery("a6", 285, -6, 6)],
      START
    );
    const visconde = [nodeAt(0, -60), nodeAt(200, -60), nodeAt(400, -60)];
    const result = await runOperatorRouteAnchors(inputOf(graph, scenario, {}, visconde));
    const byId = new Map(result.stops.map((s) => [s.id, s]));
    const route = result.sequence.map((id) => [...byId.get(id)!.deliveryIds].sort().join("+"));

    // Reproduz o resultado do operador (analise-raciocinio-A-E.md): P1 (a3+a6), P2 (a4+a5), P3 (a1), P4 (a2).
    expect(route).toEqual(["a3+a6", "a4+a5", "a1", "a2"]);
    const anchor = result.stops.find((s) => s.deliveryIds.includes("a5"))!.anchor.position;
    expect(Math.abs(yOf(anchor))).toBeLessThan(1);
    expect(nearestJunctionMeters(graph, [nodeAt(200, 0)], anchor)).toBeGreaterThanOrEqual(8);
  });

  it("reproduz o laço do teste E com ordem livre", async () => {
    const { graph, nodeAt } = ipanema();
    const scenario = scenarioOf(
      graph,
      [delivery("e1", 330, 66, 1), delivery("e2", 140, 66, 2), delivery("e3", 300, -6, 3), delivery("e4", 206, -15, 4), delivery("e5", 206, 75, 5), delivery("e6", 206, 84, 6)],
      START
    );
    const visconde = [nodeAt(0, -60), nodeAt(200, -60), nodeAt(400, -60)];
    const result = await runOperatorRouteAnchors(inputOf(graph, scenario, {}, visconde));
    const byId = new Map(result.stops.map((s) => [s.id, s]));
    const route = result.sequence.map((id) => [...byId.get(id)!.deliveryIds].sort().join("+"));

    expect(route).toEqual(["e3", "e4", "e2", "e5+e6", "e1"]);

    const junctions = [nodeAt(200, 0), nodeAt(200, 60)];
    const anchorOf = (member: string): Coordinate => result.stops.find((s) => s.deliveryIds.includes(member))!.anchor.position;
    // e4 a pé da Barão da Torre; e5+e6 a pé da Redentor. Nenhuma das duas dentro do cruzamento com a Garcia d'Ávila.
    expect(Math.abs(yOf(anchorOf("e4")))).toBeLessThan(1);
    expect(Math.abs(yOf(anchorOf("e5")) - 60)).toBeLessThan(1);
    expect(nearestJunctionMeters(graph, junctions, anchorOf("e4"))).toBeGreaterThanOrEqual(8);
    expect(nearestJunctionMeters(graph, junctions, anchorOf("e5"))).toBeGreaterThanOrEqual(8);
    expect(Math.abs(xOf(anchorOf("e4")) - 200)).toBeLessThan(30);
  });

  it("é determinística e respeita o orçamento", async () => {
    const { graph } = ipanema();
    const scenario = scenarioOf(graph, [delivery("e1", 330, 66, 1), delivery("e2", 140, 66, 2), delivery("e3", 300, -6, 3), delivery("e5", 206, 75, 4)], START);
    const first = await runOperatorRouteAnchors(inputOf(graph, scenario));
    const second = await runOperatorRouteAnchors(inputOf(graph, scenario));
    expect(second.sequence).toEqual(first.sequence);
    expect(second.stops).toEqual(first.stops);
    expect(first.budgetExhausted).toBe(false);
    expect(first.diagnostics.some((d) => d.startsWith("Relógio da receita: preparar do motor"))).toBe(true);
    const astarLine = first.diagnostics.find((d) => d.startsWith("Relógio Rust A*:"));
    const rustLine = first.diagnostics.find((d) => d.startsWith("Relógio Rust:"));
    expect(astarLine).toContain("matriz usada na busca");
    expect(rustLine).toContain("rota usada na tela");
    expect(first.diagnostics.some((d) => d.startsWith("Conta: Rust"))).toBe(true);

    const typescript = await runOperatorRouteAnchors(inputOf(graph, scenario, { solver: "typescript" }));
    expect(typescript.diagnostics.some((d) => d.startsWith("Conta: TypeScript"))).toBe(true);
    expect(typescript.diagnostics.some((d) => d.includes("rota usada na tela"))).toBe(false);
    expect(typescript.stops.flatMap((stop) => stop.deliveryIds).sort()).toEqual(["e1", "e2", "e3", "e5"]);

    // Limite interno da busca: fim normal, não marca orçamento.
    const limited = await runOperatorRouteAnchors(inputOf(graph, scenario, { parameters: { maxMoveEvaluations: 1 } }));
    expect(limited.budgetExhausted).toBe(false);
    expect(limited.diagnostics.some((d) => d.includes("Limite de 1 avaliações"))).toBe(true);
    expect(limited.stops.flatMap((s) => s.deliveryIds).sort()).toEqual(["e1", "e2", "e3", "e5"]);

    // O orçamento da rodada é consultado uma vez, antes da busca. A busca em Rust não chama onOperation
    // a cada avaliação: eram 200.000 voltas ao TypeScript, e era isso que segurava a tela.
    const exhausted = await runOperatorRouteAnchors(
      inputOf(graph, scenario, {
        onOperation: () => {
          throw new BudgetExhaustedError("maxOperations", "orçamento da rodada");
        },
      })
    );
    expect(exhausted.budgetExhausted).toBe(true);
    expect(exhausted.stops.flatMap((s) => s.deliveryIds).sort()).toEqual(["e1", "e2", "e3", "e5"]);
    expect(exhausted.sequence).toHaveLength(exhausted.stops.length);
  });
});
