import { describe, it, expect } from "vitest";
import { buildGraph, type OsmElement, type RoadGraph } from "../../../src/utils/routing/graph";
import { runNearestNeighborStops } from "../algorithms/stopConstructors";
import { createEffectiveObjectiveEvaluator } from "../core/objective";
import type { Coordinate, LabStop, ScenarioEndpoints } from "../core/types";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import { LocalRoadProvider, type RoadRoutingProvider } from "./localRoadProvider";
import { buildDirectedDistanceMatrix } from "./matrix";
import { TimeAwareRoadProvider } from "./timeAwareRoadProvider";
import { TIME_COST_SETTINGS, resolveTimeCosts, setTimeCostValue } from "./timeCostSettings";
import { buildTrafficSignalsQuery, fetchTrafficSignals } from "./trafficSignals";

/**
 * Oraculo de ORDEM (TASK-SPIKE-006): o veiculo parte de S. A parada "perto" fica a 300 m pela rua com 3
 * semaforos; a "livre" fica a 400 m numa rua sem semaforo. Com a formula de tempo modelado, a receita
 * de paradas deve visitar primeiro a mais rapida. No controle (sem semaforos), a mais proxima.
 */
const LAT0 = -22.984;
const LNG0 = -43.2;
const M_PER_DEG_LAT = 111_320;
const M_PER_DEG_LNG = M_PER_DEG_LAT * Math.cos((LAT0 * Math.PI) / 180);
const at = (x: number, y: number): Coordinate => ({ lat: LAT0 + y / M_PER_DEG_LAT, lng: LNG0 + x / M_PER_DEG_LNG });

const PTS: Record<number, [number, number]> = { 1: [0, 0], 2: [75, 0], 3: [150, 0], 4: [225, 0], 5: [300, 0], 6: [310, 0], 7: [0, 200], 8: [0, 400], 9: [0, 410] };
const way = (nodes: number[]): OsmElement => ({ type: "way", nodes, geometry: nodes.map((id) => ({ lat: at(...PTS[id]).lat, lon: at(...PTS[id]).lng })), tags: { highway: "residential" } });
const graph: RoadGraph = buildGraph([way([1, 2, 3, 4, 5, 6]), way([1, 7, 8, 9])]);

const stop = (id: string, position: Coordinate): LabStop => ({ id, kind: "singleton", anchor: { position }, deliveryIds: [`del_${id}`], packageCount: 1 });
const STOPS = [stop("stop_near", at(300, 0)), stop("stop_free", at(0, 400))];
const START = at(0, 0);
const ENDPOINTS: ScenarioEndpoints = { start: { kind: "externalCoordinate", externalCoordinate: START }, end: { kind: "free" } };

const orderWith = (provider: RoadRoutingProvider): string[] => {
  const matrix = buildDirectedDistanceMatrix([{ id: "start-external", coordinate: START }, ...STOPS.map((s) => ({ id: s.id, coordinate: s.anchor.position }))], provider);
  return [...runNearestNeighborStops({ stops: STOPS, matrix, endpoints: ENDPOINTS, objective: createEffectiveObjectiveEvaluator(PRESET_MODELED_TIME) }).stopSequence];
};

describe("providers/timeAwareRoadProvider.ts - A* por tempo nas receitas (TASK-SPIKE-006)", () => {
  it("receita por tempo inverte a ordem quando a parada mais proxima tem semaforos", () => {
    const byDistanceEngine = orderWith(new LocalRoadProvider(graph));
    const byTimeEngine = orderWith(new TimeAwareRoadProvider(graph, { signals: new Set([2, 3, 4]) }));
    const control = orderWith(new TimeAwareRoadProvider(graph, { signals: new Set() }));

    expect(byDistanceEngine).toEqual(["stop_near", "stop_free"]);
    expect(byTimeEngine).toEqual(["stop_free", "stop_near"]);
    expect(control).toEqual(["stop_near", "stop_free"]);
  });

  it("entrega as parcelas do tempo no trecho e um perfil proprio para o cache da matriz", () => {
    const provider = new TimeAwareRoadProvider(graph, { signals: new Set([2, 3, 4]) });

    const segment = provider.findRoute(START, at(300, 0));

    expect(segment.isConnected).toBe(true);
    expect(segment.timeBreakdown?.signals.count).toBe(3);
    expect(provider.profileId).not.toBe(new LocalRoadProvider(graph).profileId);
    expect(provider.profileId).toContain("signals=3");
  });
});

describe("providers/timeAwareRoadProvider.ts - matriz preparada (um-para-muitos)", () => {
  it("matriz preparada da o mesmo tempo e a mesma distancia que a busca par a par", () => {
    const points = [START, at(300, 0), at(0, 400), at(150, 0), at(0, 200), at(310, 0)];
    const pairwise = new TimeAwareRoadProvider(graph, { signals: new Set([2, 3, 4]) });
    const prepared = new TimeAwareRoadProvider(graph, { signals: new Set([2, 3, 4]) });

    prepared.preparar(points);

    for (const from of points) {
      for (const to of points) {
        if (from === to) continue;
        const a = pairwise.findRoute(from, to);
        const b = prepared.findRoute(from, to);
        expect(b.durationSeconds).toBeCloseTo(a.durationSeconds, 2);
        expect(b.distanceMeters).toBeCloseTo(a.distanceMeters, 2);
        expect(b.timeBreakdown?.signals.count).toBe(a.timeBreakdown?.signals.count);
      }
    }
  });
});

describe("providers/timeAwareRoadProvider.ts - auditoria (TASK-RF-091)", () => {
  it("velocidade da bancada nao altera a tabela do motor por tempo", () => {
    // Com a bancada a 45 km/h, a avenida ia a 72 km/h no motor por tempo: a tabela propria manda.
    const provider = new TimeAwareRoadProvider(graph, { signals: new Set(), vehicleSpeedKmH: 45 } as unknown as ConstructorParameters<typeof TimeAwareRoadProvider>[1]);

    expect(provider.profileId).toContain("speed=25");
  });

  it("profileId muda com qualquer custo", () => {
    const base = new TimeAwareRoadProvider(graph, { signals: new Set([2, 3, 4]) });
    const points = [START, at(300, 0), at(0, 400)];
    const cache = new Map();
    const matrixOf = (provider: TimeAwareRoadProvider) =>
      buildDirectedDistanceMatrix(
        points.map((coordinate, i) => ({ id: `p${i}`, coordinate })),
        provider,
        cache
      );

    for (const setting of TIME_COST_SETTINGS) {
      const value = setting.defaultValue === setting.max ? setting.min : setting.max;
      const other = new TimeAwareRoadProvider(graph, { signals: new Set([2, 3, 4]), costs: resolveTimeCosts(setTimeCostValue(undefined, setting.key, value)) });
      expect(other.profileId, setting.key).not.toBe(base.profileId);
    }
    expect(new TimeAwareRoadProvider(graph, { signals: new Set([2, 3, 4]), costs: resolveTimeCosts({}) }).profileId).toBe(base.profileId);

    // A mesma cache de matriz nao devolve o tempo de outros custos (a chave e o profileId).
    const before = matrixOf(base).getEntry("p0", "p1").durationSeconds;
    const slowerSignal = matrixOf(new TimeAwareRoadProvider(graph, { signals: new Set([2, 3, 4]), costs: { signalSeconds: 30 } })).getEntry("p0", "p1").durationSeconds;
    expect(slowerSignal - before).toBeCloseTo(45, 0);
  });

  it("trechos da receita carregam parcelas e eventos", () => {
    const provider = new TimeAwareRoadProvider(graph, { signals: new Set([2, 3, 4]) });
    const points = [START, at(300, 0), at(0, 400)];
    provider.preparar(points);

    const matrix = buildDirectedDistanceMatrix(
      points.map((coordinate, i) => ({ id: `p${i}`, coordinate })),
      provider
    );
    const entry = matrix.getEntry("p0", "p1");

    expect(entry.timeBreakdown?.signals.count).toBe(3);
    expect(entry.timeEvents?.filter((e) => e.kind === "signal")).toHaveLength(3);
  });
});

describe("providers/trafficSignals.ts - semaforos do OSM", () => {
  it("pede semaforo de cruzamento e de faixa de pedestre no retangulo", () => {
    const query = buildTrafficSignalsQuery({ south: -22.99, west: -43.21, north: -22.98, east: -43.19 });

    expect(query).toContain('node["highway"="traffic_signals"](-22.99,-43.21,-22.98,-43.19)');
    expect(query).toContain('node["crossing"="traffic_signals"](-22.99,-43.21,-22.98,-43.19)');
  });

  it("sem Overpass devolve conjunto vazio com o motivo, sem derrubar a rodada", async () => {
    const failing = (async () => new Response("", { status: 504 })) as unknown as typeof fetch;

    const result = await fetchTrafficSignals({ south: 1, west: 2, north: 3, east: 4 }, { fetchImpl: failing, retryDelayMs: 0 });

    expect(result.source).toBe("unavailable");
    expect(result.ids.size).toBe(0);
    expect(result.error).toContain("504");
  });

  it("le os ids dos nos da resposta", async () => {
    const ok = (async () =>
      new Response(
        JSON.stringify({
          elements: [
            { type: "node", id: 11 },
            { type: "node", id: 12 },
          ],
        }),
        { status: 200 }
      )) as unknown as typeof fetch;

    const result = await fetchTrafficSignals({ south: 5, west: 6, north: 7, east: 8 }, { fetchImpl: ok });

    expect(result.source).toBe("overpass");
    expect([...result.ids]).toEqual([11, 12]);
  });
});

describe("providers/timeAwareRoadProvider.ts - sequencia com a direcao de chegada (TASK-BG-085)", () => {
  // Paradas no meio das quadras da rua 1-6 (pontos fora dos nos viram nos sinteticos na aresta).
  const P = at(40, 0);
  const Q = at(110, 0);
  const R = at(260, 0);

  it("sem retorno na parada, os trechos sao os mesmos dos pares", () => {
    const provider = new TimeAwareRoadProvider(graph, { signals: new Set() });
    const legs = provider.findSequence([P, Q, R])!;

    expect(legs).toHaveLength(2);
    expect(legs[0].durationSeconds).toBeCloseTo(provider.findRoute(P, Q).durationSeconds, 6);
    expect(legs[1].durationSeconds).toBeCloseTo(provider.findRoute(Q, R).durationSeconds, 6);
    expect(legs.every((l) => l.evidence?.reason === "osm-graph-time-astar-sequence")).toBe(true);
  });

  it("voltar pelo caminho de chegada paga o retorno na parada, que o par isolado nao pagava", () => {
    const provider = new TimeAwareRoadProvider(graph, { signals: new Set() });
    const isolated = provider.findRoute(Q, P);
    const [, back] = provider.findSequence([P, Q, P])!;

    expect(isolated.timeBreakdown?.uTurns.count).toBe(0);
    expect(back.timeBreakdown?.uTurns.count).toBe(1);
    expect(back.durationSeconds).toBeCloseTo(isolated.durationSeconds + back.timeBreakdown!.uTurns.seconds, 6);
    expect(back.distanceMeters).toBeCloseTo(isolated.distanceMeters, 6);
  });

  it("trecho sem caminho vai sozinho por pares, com a estimativa urbana; os outros seguem a sequencia", () => {
    // Rua isolada a leste, sem ligacao com a malha principal.
    const ilha = (x: number): OsmElement => ({ type: "way", nodes: [101, 102], geometry: [at(x, 900), at(x + 100, 900)].map((c) => ({ lat: c.lat, lon: c.lng })), tags: { highway: "residential" } });
    const comIlha = buildGraph([way([1, 2, 3, 4, 5, 6]), way([1, 7, 8, 9]), ilha(600)]);
    const provider = new TimeAwareRoadProvider(comIlha, { signals: new Set(), fallbackOnUnreachable: true });
    const I = at(650, 900);
    const legs = provider.findSequence([P, Q, P, I])!;

    expect(legs).toHaveLength(3);
    expect(legs[1].timeBreakdown?.uTurns.count).toBe(1);
    expect(legs[1].evidence?.reason).toBe("osm-graph-time-astar-sequence");
    expect(legs[2].evidence?.isNetworkProven).toBe(false);
    expect(legs[2].evidence?.reason).toBe("unreachable-fallback-urban-estimate");
  });

  it("sem malha nao avalia a sequencia: o avaliador volta aos pares", () => {
    expect(new TimeAwareRoadProvider(null).findSequence([P, Q])).toBeNull();
  });
});
