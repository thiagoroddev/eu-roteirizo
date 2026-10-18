import { describe, it, expect } from "vitest";
import { aStar } from "../../../src/utils/routing/aStar";
import { buildGraph, type NodeId, type OsmElement, type RoadGraph } from "../../../src/utils/routing/graph";
import { timeAwareAStar, timeAwareOneToMany, timeAwareSequence, DEFAULT_TIME_COSTS, type TimeAwareAStarResult, type TimeCosts } from "./timeAwareAStar";
import { CROSSING_WAYS, MEDIAN_WAYS, restriction } from "../../../src/__tests__/utils/routing/__fixtures__/turnRestrictionGraphs";

/**
 * Malhas sinteticas em metros (x = leste, y = norte) perto de Ipanema. Cada cenario e montado para
 * distancia e tempo escolherem caminhos diferentes, com a resposta certa definida antes de rodar
 * (TASK-SPIKE-006).
 */
const LAT0 = -22.984;
const LNG0 = -43.2;
const M_PER_DEG_LAT = 111_320;
const M_PER_DEG_LNG = M_PER_DEG_LAT * Math.cos((LAT0 * Math.PI) / 180);

type Pts = Record<number, [number, number]>;

function way(pts: Pts, nodes: number[], tags: Record<string, string> = {}): OsmElement {
  return {
    type: "way",
    nodes,
    geometry: nodes.map((id) => ({ lat: LAT0 + pts[id][1] / M_PER_DEG_LAT, lon: LNG0 + pts[id][0] / M_PER_DEG_LNG })),
    tags: { highway: "residential", ...tags },
  };
}

const graphOf = (pts: Pts, ways: [number[], Record<string, string>?][]): RoadGraph => buildGraph(ways.map(([nodes, tags]) => way(pts, nodes, tags)));

const opts = (signals: NodeId[] = []) => ({ signals: new Set<NodeId>(signals), costs: DEFAULT_TIME_COSTS });

/** Gerador deterministico e malha em grade com classes, maos unicas e semaforos sorteados. */
const seeded = (start: number): (() => number) => {
  let seed = start;
  return () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
};

const randomGrid = (rand: () => number): { graph: RoadGraph; signals: number[]; size: number } => {
  const classes = ["primary", "secondary", "tertiary", "residential", "service"];
  const n = 6;
  const pts: Pts = {};
  const id = (r: number, c: number): number => r * n + c + 1;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) pts[id(r, c)] = [c * 80 + (rand() - 0.5) * 30, r * 80 + (rand() - 0.5) * 30];
  const ways: [number[], Record<string, string>?][] = [];
  const pick = (): Record<string, string> => ({ highway: classes[Math.floor(rand() * classes.length)], ...(rand() < 0.25 ? { oneway: "yes" } : {}) });
  for (let r = 0; r < n; r++) for (let c = 0; c < n - 1; c++) if (rand() < 0.85) ways.push([[id(r, c), id(r, c + 1)], pick()]);
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n; c++) if (rand() < 0.85) ways.push([[id(r, c), id(r + 1, c)], pick()]);
  const signals = Object.keys(pts)
    .map(Number)
    .filter(() => rand() < 0.3);
  return { graph: graphOf(pts, ways), signals, size: n * n };
};

/**
 * Cenario 1: de S, o destino G fica a 300 m pela reta com 3 semaforos (nos 2, 3, 4) ou a 400 m
 * pelo desvio livre (5, 6). Pela distancia: reta. Pelo tempo: desvio.
 */
const SIGNALS_PTS: Pts = { 1: [0, 0], 2: [75, 0], 3: [150, 0], 4: [225, 0], 9: [300, 0], 5: [0, 50], 6: [300, 50] };
const SIGNALS_WAYS: [number[], Record<string, string>?][] = [[[1, 2, 3, 4, 9]], [[1, 5, 6, 9]]];

describe("providers/timeAwareAStar.ts - A* por tempo (TASK-SPIKE-006)", () => {
  it("prefere a reta livre mais longa a rota curta com tres semaforos", () => {
    const graph = graphOf(SIGNALS_PTS, SIGNALS_WAYS);

    const byDistance = aStar(graph, 1, 9);
    const byTime = timeAwareAStar(graph, 1, 9, opts([2, 3, 4]));

    expect(byDistance.path).toEqual([1, 2, 3, 4, 9]);
    expect(byTime.path).toEqual([1, 5, 6, 9]);
    expect(byTime.breakdown.signals.count).toBe(0);
  });

  it("controle sem semaforo nem conversao devolve o mesmo caminho do A* por distancia", () => {
    const graph = graphOf(SIGNALS_PTS, SIGNALS_WAYS);

    const byDistance = aStar(graph, 1, 9);
    const byTime = timeAwareAStar(graph, 1, 9, opts());

    expect(byTime.path).toEqual(byDistance.path);
    expect(byTime.distanceMeters).toBeCloseTo(byDistance.distance, 6);
  });

  /**
   * Cenario 2: S -> A e mao unica para leste. G fica logo atras de A (A -> G e quase um retorno, ~174
   * graus). O contorno A -> C -> D -> G evita o retorno. Com C perto, contornar e mais rapido; com C
   * longe, o retorno compensa. O A* atual soma 1500 m de penalidade ao retorno e contorna nos dois.
   */
  const uturnGraph = (detourDepth: number): RoadGraph =>
    graphOf({ 1: [0, 0], 2: [100, 0], 3: [50, -5], 4: [100, -detourDepth], 5: [50, -detourDepth], 7: [150, 0] }, [[[1, 2], { oneway: "yes" }], [[2, 7]], [[2, 3]], [[2, 4, 5, 3]]]);

  it("evita o retorno quando ha contorno legal, como o A* do app, e nao cobra a protecao no tempo", () => {
    // TASK-BG-019: o mesmo limite de 110 graus do A* do app protege contra retorno proibido nao mapeado
    // (caso real: Gastao Bahiana -> Epitacio Pessoa, romaneio 19-11-2025). So pesa na escolha.
    const near = uturnGraph(60);
    const far = uturnGraph(200);

    const nearByTime = timeAwareAStar(near, 1, 3, opts());
    const farByTime = timeAwareAStar(far, 1, 3, opts());
    const farByDistance = aStar(far, 1, 3);

    expect(nearByTime.path).toEqual([1, 2, 4, 5, 3]);
    expect(farByTime.path).toEqual([1, 2, 4, 5, 3]);
    expect(farByTime.path).toEqual(farByDistance.path);
    expect(farByTime.breakdown.uTurns.count).toBe(0);
    expect(farByTime.durationSeconds).toBeLessThan(100);
  });

  it("evita grampo de 135 graus quando ha contorno legal", () => {
    const rad = (225 * Math.PI) / 180;
    const graph = graphOf({ 1: [0, -100], 2: [0, 0], 3: [60 * Math.sin(rad), 60 * Math.cos(rad)], 4: [0, 100], 5: [-100, 100], 6: [-100, 60 * Math.cos(rad)] }, [
      [[1, 2]],
      [[2, 3]],
      [[2, 4, 5, 6, 3]],
    ]);

    expect(timeAwareAStar(graph, 1, 3, opts()).path).toEqual([1, 2, 4, 5, 6, 3]);
  });

  it("faz o retorno quando e a unica opcao", () => {
    const deadEnd = graphOf({ 1: [0, 0], 2: [100, 0], 3: [50, -5] }, [[[1, 2], { oneway: "yes" }], [[2, 3]]]);

    const result = timeAwareAStar(deadEnd, 1, 3, opts());

    expect(result.path).toEqual([1, 2, 3]);
    expect(result.breakdown.uTurns.count).toBe(1);
  });

  /**
   * Cenario 3: de X (chegando para o norte por S), o caminho da esquerda (X -> L1 -> L2 -> G) tem duas
   * esquerdas de 90 graus e e mais curto; o da direita (X -> R1 -> R2 -> G) tem tres direitas e e ~35 m
   * mais longo. Os tocos (90+) fazem de cada esquina um cruzamento de verdade. Mao direita: esquerda
   * cruza o fluxo e custa mais.
   */
  it("prefere tres conversoes a direita a duas a esquerda cruzando o fluxo", () => {
    const graph = graphOf({ 1: [0, -50], 2: [0, 0], 3: [-50, 0], 4: [-50, -100], 5: [70, 0], 6: [70, -100], 8: [0, -150], 91: [0, 40], 92: [-90, 0], 93: [-90, -100], 94: [110, 0], 95: [110, -100] }, [
      [[1, 2], { oneway: "yes" }],
      [[2, 91]],
      [[2, 3, 4, 8]],
      [[2, 5, 6, 8]],
      [[3, 92]],
      [[4, 93]],
      [[5, 94]],
      [[6, 95]],
    ]);

    const byDistance = aStar(graph, 1, 8);
    const byTime = timeAwareAStar(graph, 1, 8, opts());

    expect(byDistance.path).toEqual([1, 2, 3, 4, 8]);
    expect(byTime.path).toEqual([1, 2, 5, 6, 8]);
    expect(byTime.breakdown.rightTurns.count).toBe(3);
    expect(byTime.breakdown.leftTurns.count).toBe(0);
  });

  it("custo igual ao Dijkstra por forca bruta em malhas aleatorias", () => {
    const rand = seeded(7);
    for (let trial = 0; trial < 12; trial++) {
      const { graph, signals, size } = randomGrid(rand);
      for (let k = 0; k < 6; k++) {
        const from = 1 + Math.floor(rand() * size);
        const to = 1 + Math.floor(rand() * size);
        const withHeuristic = timeAwareAStar(graph, from, to, opts(signals));
        const bruteForce = timeAwareAStar(graph, from, to, { ...opts(signals), heuristic: false });
        expect(withHeuristic.durationSeconds).toBeCloseTo(bruteForce.durationSeconds, 6);
      }
    }
  });

  it("um-para-muitos da o mesmo tempo que o A* par a par em malhas aleatorias", () => {
    const rand = seeded(11);
    for (let trial = 0; trial < 8; trial++) {
      const { graph, signals, size } = randomGrid(rand);
      const from = 1 + Math.floor(rand() * size);
      const goals = new Set<NodeId>(Array.from({ length: size }, (_, i) => i + 1));

      const all = timeAwareOneToMany(graph, from, goals, opts(signals));

      for (const to of goals) {
        const single = timeAwareAStar(graph, from, to, opts(signals));
        expect(all.get(to)?.durationSeconds ?? Infinity).toBeCloseTo(single.durationSeconds, 6);
      }
    }
  });

  it("parcelas somam a duracao e contam cada evento", () => {
    const graph = graphOf(SIGNALS_PTS, SIGNALS_WAYS);

    const result = timeAwareAStar(graph, 1, 9, opts());
    const withSignals = timeAwareAStar(graph, 1, 4, opts([2, 3]));

    const sum = (r: typeof result): number =>
      r.breakdown.travel.seconds + r.breakdown.straight.seconds + r.breakdown.rightTurns.seconds + r.breakdown.leftTurns.seconds + r.breakdown.uTurns.seconds + r.breakdown.signals.seconds;
    expect(sum(result)).toBeCloseTo(result.durationSeconds, 9);
    expect(sum(withSignals)).toBeCloseTo(withSignals.durationSeconds, 9);
    expect(withSignals.path).toEqual([1, 2, 3, 4]);
    expect(withSignals.breakdown.signals.count).toBe(2);
    expect(withSignals.breakdown.signals.seconds).toBeCloseTo(2 * DEFAULT_TIME_COSTS.signalSeconds, 9);
  });

  it("semaforos a menos de 30 m contam uma vez so no mesmo trajeto", () => {
    const graph = graphOf({ 1: [0, 0], 2: [100, 0], 3: [120, 0], 4: [300, 0] }, [[[1, 2, 3, 4]]]);

    const result = timeAwareAStar(graph, 1, 4, opts([2, 3]));

    expect(result.breakdown.signals.count).toBe(1);
  });

  it("respeita restricao de conversao do OSM", () => {
    const left = buildGraph([...CROSSING_WAYS, restriction(1, { restriction: "no_left_turn" }, 10, { type: "node", ref: 2 }, 20)]);
    const median = buildGraph([...MEDIAN_WAYS, restriction(1, { restriction: "no_u_turn" }, 100, { type: "way", ref: 300 }, 200)]);

    expect(timeAwareAStar(left, 1, 3, opts()).path).toEqual([1, 2, 4, 5, 3]);
    expect(timeAwareAStar(median, 1, 4, opts()).path).toEqual([1, 2, 3, 7, 6, 5, 4]);
    expect(timeAwareOneToMany(median, 1, new Set([4]), opts()).get(4)?.path).toEqual([1, 2, 3, 7, 6, 5, 4]);
  });

  it("devolve a linha do tempo dos eventos na ordem do caminho", () => {
    const graph = graphOf(SIGNALS_PTS, SIGNALS_WAYS);

    const result = timeAwareAStar(graph, 1, 4, opts([2, 3]));

    expect(result.events.map((e) => e.kind)).toEqual(["signal", "signal"]);
    expect(result.events[0].atMeters).toBeCloseTo(75, 0);
    expect(result.events[1].atMeters).toBeCloseTo(150, 0);
    expect(result.events[1].atSeconds).toBeGreaterThan(result.events[0].atSeconds);
    expect(result.events[0].seconds).toBe(DEFAULT_TIME_COSTS.signalSeconds);
    const eventSeconds = result.events.reduce((t, e) => t + e.seconds, 0);
    const b = result.breakdown;
    expect(eventSeconds).toBeCloseTo(b.signals.seconds + b.rightTurns.seconds + b.leftTurns.seconds + b.uTurns.seconds, 9);
  });

  it("registra a conversao com as ruas de chegada e de saida", () => {
    const graph = graphOf({ 1: [0, -50], 2: [0, 0], 3: [-50, 0], 4: [-50, -100], 5: [70, 0], 6: [70, -100], 8: [0, -150], 91: [0, 40], 92: [-90, 0], 93: [-90, -100], 94: [110, 0], 95: [110, -100] }, [
      [[1, 2], { oneway: "yes", name: "Rua Sul" }],
      [[2, 91]],
      [[2, 3, 4, 8]],
      [[2, 5, 6, 8], { name: "Rua Leste" }],
      [[3, 92]],
      [[4, 93]],
      [[5, 94]],
      [[6, 95]],
    ]);

    const result = timeAwareAStar(graph, 1, 8, opts());

    expect(result.events.filter((e) => e.kind === "right")).toHaveLength(3);
    expect(result.events[0]).toMatchObject({ kind: "right", fromStreet: "Rua Sul", toStreet: "Rua Leste" });
  });

  it("conta a protecao paga sem soma-la ao tempo", () => {
    const deadEnd = graphOf({ 1: [0, 0], 2: [100, 0], 3: [50, -5] }, [[[1, 2], { oneway: "yes" }], [[2, 3]]]);

    const result = timeAwareAStar(deadEnd, 1, 3, opts());
    const b = result.breakdown;

    expect(b.protections.count).toBe(1);
    expect(b.protections.seconds).toBeGreaterThan(100);
    expect(b.travel.seconds + b.straight.seconds + b.rightTurns.seconds + b.leftTurns.seconds + b.uTurns.seconds + b.signals.seconds).toBeCloseTo(result.durationSeconds, 9);
  });

  it("devolve sem caminho quando o destino e inalcancavel", () => {
    const graph = graphOf({ 1: [0, 0], 2: [100, 0], 3: [500, 0], 4: [600, 0] }, [[[1, 2]], [[3, 4]]]);

    const result = timeAwareAStar(graph, 1, 4, opts());

    expect(result.path).toBeNull();
    expect(result.durationSeconds).toBe(Infinity);
  });
});

/** Segundos que a busca minimiza num trecho: tempo mais as protecoes (curva fechada, via sem carro). */
const searchSeconds = (legs: readonly TimeAwareAStarResult[]): number => legs.reduce((t, l) => t + l.durationSeconds + l.breakdown.protections.seconds, 0);

describe("providers/timeAwareAStar.ts - sequencia com a direcao de chegada (TASK-BG-085)", () => {
  /** Rua reta de mao dupla 1 - 2 - 3, sem outra saida: a parada 2 fica no meio da quadra. */
  const LINE_PTS: Pts = { 1: [0, 0], 2: [100, 0], 3: [200, 0] };
  const line = (): RoadGraph => graphOf(LINE_PTS, [[[1, 2, 3]]]);

  it("sem conversao na parada, da o mesmo que os trechos calculados um a um", () => {
    const graph = line();
    const legs = timeAwareSequence(graph, [1, 2, 3], opts())!;

    expect(legs.map((l) => l.path)).toEqual([
      [1, 2],
      [2, 3],
    ]);
    expect(legs[0].durationSeconds).toBeCloseTo(timeAwareAStar(graph, 1, 2, opts()).durationSeconds, 9);
    expect(legs[1].durationSeconds).toBeCloseTo(timeAwareAStar(graph, 2, 3, opts()).durationSeconds, 9);
  });

  it("sair da parada no sentido contrario ao da chegada paga o retorno, que o trecho isolado nao pagava", () => {
    const graph = line();
    const isolated = timeAwareAStar(graph, 2, 1, opts());
    const [, back] = timeAwareSequence(graph, [1, 2, 1], opts())!;

    expect(isolated.breakdown.uTurns.count).toBe(0);
    expect(back.path).toEqual([2, 1]);
    expect(back.breakdown.uTurns.count).toBe(1);
    expect(back.breakdown.uTurns.seconds).toBeGreaterThanOrEqual(DEFAULT_TIME_COSTS.uTurnSeconds);
    expect(back.durationSeconds).toBeCloseTo(isolated.durationSeconds + back.breakdown.uTurns.seconds, 9);
    // O retorno e um evento do trecho seguinte, na posicao da parada.
    expect(back.events.map((e) => e.kind)).toEqual(["uTurn"]);
    expect(back.events[0].atSeconds).toBe(0);
    expect(back.events[0].position).toEqual(graph.coords.get(2));
  });

  it("conversao proibida no cruzamento onde a parada cai continua proibida", () => {
    // Proibido virar a esquerda de 10 (vindo de 1) para 20 em X (2). Parada em X.
    const graph = buildGraph([...CROSSING_WAYS, restriction(1, { restriction: "no_left_turn" }, 10, { type: "node", ref: 2 }, 20)]);
    const isolated = timeAwareAStar(graph, 2, 3, opts());
    const legs = timeAwareSequence(graph, [1, 2, 3], opts())!;

    expect(isolated.path).toEqual([2, 3]);
    expect(legs.map((l) => l.path)).toEqual([
      [1, 2],
      [2, 4, 5, 3],
    ]);
  });

  it("escolhe a chegada mais cara quando ela deixa o trecho seguinte mais barato", () => {
    // De S (1) a parada B (2), e depois para oeste ate C (0). Chegar direto de 1 obriga a retornar em B
    // (a volta da quadra 1 -> 4 -> 5 -> 3 e mao unica); contornar a quadra e chegar pelo leste deixa a
    // saida para C em frente.
    const pts: Pts = { 0: [-100, 0], 1: [0, 0], 2: [100, 0], 3: [200, 0], 4: [0, 50], 5: [200, 50] };
    const graph = graphOf(pts, [[[0, 1, 2, 3]], [[1, 4, 5, 3], { oneway: "yes" }]]);
    const isolated = timeAwareAStar(graph, 1, 2, opts());
    const legs = timeAwareSequence(graph, [1, 2, 0], opts())!;

    expect(isolated.path).toEqual([1, 2]);
    expect(legs[0].path).toEqual([1, 4, 5, 3, 2]);
    expect(legs[1].path).toEqual([2, 1, 0]);
    expect(legs[1].breakdown.uTurns.count).toBe(0);
    // O primeiro trecho paga mais que o isolado: a chegada mais barata nao foi a escolhida.
    expect(legs[0].durationSeconds).toBeGreaterThan(isolated.durationSeconds);
  });

  it("cada trecho concilia: distancia, parcelas e eventos somam o trecho, sem custo duplicado na fronteira", () => {
    const rand = seeded(85);
    for (let round = 0; round < 6; round++) {
      const { graph, signals, size } = randomGrid(rand);
      const stops = [1, 1 + Math.floor(rand() * size), 1 + Math.floor(rand() * size), size];
      const legs = timeAwareSequence(graph, stops, opts(signals));
      if (!legs) continue;
      expect(legs).toHaveLength(stops.length - 1);
      legs.forEach((leg, i) => {
        if (stops[i] === stops[i + 1]) {
          expect(leg.durationSeconds).toBe(0);
          return;
        }
        if (!leg.path) return; // trecho sem caminho: so ele cai fora da sequencia
        expect(leg.path![0]).toBe(stops[i]);
        expect(leg.path![leg.path!.length - 1]).toBe(stops[i + 1]);
        const b = leg.breakdown;
        const parts = b.travel.seconds + b.straight.seconds + b.rightTurns.seconds + b.leftTurns.seconds + b.uTurns.seconds + b.signals.seconds;
        expect(parts).toBeCloseTo(leg.durationSeconds, 6);
        const eventSeconds = leg.events.reduce((t, e) => t + e.seconds, 0);
        expect(eventSeconds).toBeCloseTo(b.signals.seconds + b.rightTurns.seconds + b.leftTurns.seconds + b.uTurns.seconds, 6);
      });
      // A sequencia nunca e mais barata para a busca do que a soma dos trechos isolados, que nao pagam a saida.
      const isolated = stops.slice(1).map((to, i) => (to === stops[i] ? null : timeAwareAStar(graph, stops[i], to, opts(signals))));
      if (isolated.every((r) => r === null || r.path) && legs.every((l) => l.path)) {
        expect(searchSeconds(legs)).toBeGreaterThanOrEqual(searchSeconds(isolated.filter((r): r is TimeAwareAStarResult => r !== null)) - 1e-6);
      }
    }
  });

  it("trecho sem caminho fica sozinho fora da sequencia; os outros continuam pagando a saida", () => {
    // Duas ruas sem ligacao: 1 - 2 - 3 e 11 - 12 - 13. A parada 12 nao se alcanca a partir de 2.
    const pts: Pts = { 1: [0, 0], 2: [100, 0], 3: [200, 0], 11: [0, 500], 12: [100, 500], 13: [200, 500] };
    const graph = graphOf(pts, [[[1, 2, 3]], [[11, 12, 13]]]);
    const legs = timeAwareSequence(graph, [1, 2, 1, 12, 11], opts())!;

    expect(legs).toHaveLength(4);
    expect(legs[1].breakdown.uTurns.count).toBe(1); // a cadeia antes do trecho desligado continua contínua
    expect(legs[2].path).toBeNull();
    expect(legs[2].durationSeconds).toBe(Infinity);
    // Depois do trecho desligado, a parada 12 recomeça sem direcao de chegada: sair para 11 nao paga retorno.
    expect(legs[3].path).toEqual([12, 11]);
    expect(legs[3].breakdown.uTurns.count).toBe(0);
  });

  it("paradas repetidas dao trecho vazio e ponta fora da malha devolve null", () => {
    const graph = line();
    const legs = timeAwareSequence(graph, [1, 2, 2, 3], opts())!;

    expect(legs.map((l) => l.durationSeconds > 0)).toEqual([true, false, true]);
    expect(timeAwareSequence(graph, [1, 999], opts())).toBeNull();
    expect(timeAwareSequence(graph, [2], opts())).toEqual([]);
  });
});

describe("providers/timeAwareAStar.ts - custos configuraveis (TASK-RF-101)", () => {
  /** Reta de 100 m residencial (1 -> 2), 100 m primary (2 -> 3) e 100 m de classe sem velocidade propria (3 -> 4). */
  const mixed = (): RoadGraph =>
    graphOf({ 1: [0, 0], 2: [100, 0], 3: [200, 0], 4: [300, 0] }, [
      [[1, 2], { highway: "residential" }],
      [[2, 3], { highway: "primary" }],
      [[3, 4], { highway: "road" }],
    ]);
  const travel = (r: TimeAwareAStarResult): number => r.breakdown.travel.seconds;
  const withCosts = (costs: Partial<TimeCosts>) => ({ signals: new Set<NodeId>(), costs: { ...DEFAULT_TIME_COSTS, ...costs } });

  it("custos padrão em km/h por tipo reproduzem base × fator", () => {
    expect(DEFAULT_TIME_COSTS.classSpeedsKmH).toEqual({
      motorway: 60,
      motorway_link: 40,
      trunk: 50,
      trunk_link: 35,
      primary: 40,
      primary_link: 30,
      secondary: 35,
      secondary_link: 30,
      tertiary: 30,
      tertiary_link: 25,
      unclassified: 25,
      residential: 25,
      service: 15,
      living_street: 10,
    });
    expect(DEFAULT_TIME_COSTS.otherRoadSpeedKmH).toBe(25);
    expect(DEFAULT_TIME_COSTS.protectionTurnAngleDegrees).toBe(110);
    expect(DEFAULT_TIME_COSTS.protectionTurnMeters).toBe(1500);
    expect(DEFAULT_TIME_COSTS.protectionNoMotorVehicleMeters).toBe(1500);

    const result = timeAwareAStar(mixed(), 1, 4, opts());
    const edgeSeconds = (meters: number, kmh: number) => meters / ((kmh * 1000) / 3600);
    const meters = (from: number, to: number) =>
      mixed()
        .adj.get(from)!
        .find((e) => e.to === to)!.weight;

    expect(travel(result)).toBeCloseTo(edgeSeconds(meters(1, 2), 25) + edgeSeconds(meters(2, 3), 40) + edgeSeconds(meters(3, 4), 25), 9);
  });

  it("velocidade de um tipo de via altera só as arestas desse tipo", () => {
    const graph = mixed();
    const base = timeAwareAStar(graph, 1, 4, opts());
    const residentialSeconds = (graph.adj.get(1)!.find((e) => e.to === 2)!.weight * 3600) / 1000;

    const fasterResidential = timeAwareAStar(graph, 1, 4, withCosts({ classSpeedsKmH: { ...DEFAULT_TIME_COSTS.classSpeedsKmH, residential: 50 } }));
    const fasterOther = timeAwareAStar(graph, 1, 4, withCosts({ otherRoadSpeedKmH: 50 }));

    expect(travel(base) - travel(fasterResidential)).toBeCloseTo(residentialSeconds / 25 - residentialSeconds / 50, 9);
    const otherSeconds = (graph.adj.get(3)!.find((e) => e.to === 4)!.weight * 3600) / 1000;
    expect(travel(base) - travel(fasterOther)).toBeCloseTo(otherSeconds / 25 - otherSeconds / 50, 9);
  });

  it("espera do semáforo vem dos custos", () => {
    const graph = graphOf(SIGNALS_PTS, [[[1, 2, 3, 4, 9]]]);

    const result = timeAwareAStar(graph, 1, 9, { signals: new Set<NodeId>([3]), costs: { ...DEFAULT_TIME_COSTS, signalSeconds: 40 } });

    expect(result.breakdown.signals).toEqual({ count: 1, seconds: 40 });
  });

  it("proteções e ângulos vêm dos custos", () => {
    const far = graphOf({ 1: [0, 0], 2: [100, 0], 3: [50, -5], 4: [100, -200], 5: [50, -200], 7: [150, 0] }, [[[1, 2], { oneway: "yes" }], [[2, 7]], [[2, 3]], [[2, 4, 5, 3]]]);
    expect(timeAwareAStar(far, 1, 3, opts()).path).toEqual([1, 2, 4, 5, 3]);

    // Sem peso na curva protegida, o retorno de 20 s vence o contorno de ~400 m.
    expect(timeAwareAStar(far, 1, 3, withCosts({ protectionTurnMeters: 0 })).path).toEqual([1, 2, 3]);
    // Com o angulo da protecao acima do retorno (~174 graus), a curva deixa de ser protegida.
    expect(timeAwareAStar(far, 1, 3, withCosts({ protectionTurnAngleDegrees: 179 })).path).toEqual([1, 2, 3]);

    const closed = graphOf({ 1: [0, 0], 2: [100, 0], 3: [0, 200], 4: [100, 200] }, [[[1, 2], { motor_vehicle: "no" }], [[1, 3, 4, 2]]]);
    expect(timeAwareAStar(closed, 1, 2, opts()).path).toEqual([1, 3, 4, 2]);
    expect(timeAwareAStar(closed, 1, 2, withCosts({ protectionNoMotorVehicleMeters: 0 })).path).toEqual([1, 2]);
  });

  it("heurística continua admissível com um tipo de via mais rápido que os padrões", () => {
    const rand = seeded(11);
    const costs = { ...DEFAULT_TIME_COSTS, classSpeedsKmH: { ...DEFAULT_TIME_COSTS.classSpeedsKmH, service: 120 } };
    for (let trial = 0; trial < 8; trial++) {
      const { graph, signals, size } = randomGrid(rand);
      const options = { signals: new Set<NodeId>(signals), costs };
      const to = 1 + Math.floor(rand() * size);
      const withHeuristic = timeAwareAStar(graph, 1, to, options);
      const dijkstra = timeAwareAStar(graph, 1, to, { ...options, heuristic: false });
      expect(withHeuristic.durationSeconds).toBeCloseTo(dijkstra.durationSeconds, 9);
    }
  });
});
