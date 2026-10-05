import { describe, expect, it } from "vitest";
import type { Edge, NodeId, RoadGraph } from "../../../src/utils/routing/graph";
import { haversine } from "../../../src/utils/routing/geo";
import { LocalWalkingProvider } from "./localWalkingProvider";

/**
 * Cria um grafo viário sintético com duas componentes:
 * - Componente 1: nA <-> nB (conectados)
 * - Componente 2: nIsolated (completamente desconectado de nA e nB)
 */
const createSyntheticWalkingGraph = (): RoadGraph => {
  const coords = new Map<NodeId, { lat: number; lng: number }>();
  const adj = new Map<NodeId, Edge[]>();

  const nA = { lat: -22.95, lng: -43.19 };
  const nB = { lat: -22.951, lng: -43.19 };
  const nC = { lat: -22.951, lng: -43.192 };
  const nIso1 = { lat: -22.98, lng: -43.25 };
  const nIso2 = { lat: -22.981, lng: -43.25 };

  coords.set("nA", nA);
  coords.set("nB", nB);
  coords.set("nC", nC);
  coords.set("nIso1", nIso1);
  coords.set("nIso2", nIso2);

  const addEdge = (from: NodeId, to: NodeId, wayName: string) => {
    const fromCoord = coords.get(from)!;
    const toCoord = coords.get(to)!;
    const dist = haversine(fromCoord, toCoord);
    const edges = adj.get(from) ?? [];
    edges.push({ to, weight: dist, wayName });
    adj.set(from, edges);
  };

  // Componente 1: Vias de mão única de veículo que o pedestrianGraph tornará bidirecionais
  addEdge("nA", "nB", "Rua das Palmeiras");
  addEdge("nB", "nC", "Rua do Comércio");

  // Componente 2: Ilha isolada sem conexão viária/pedestre com a Componente 1
  addEdge("nIso1", "nIso2", "Rua da Ilha Isolada");

  return { coords, adj };
};

const meterPoint = (x: number, y: number) => ({ lat: y / ((6371000 * Math.PI) / 180), lng: x / ((6371000 * Math.PI) / 180) });
const junctionGraph = (withBranch: boolean): RoadGraph => {
  const coords = new Map<NodeId, { lat: number; lng: number }>([
    ["A", meterPoint(0, 0)],
    ["B", meterPoint(50, 0)],
    ["C", meterPoint(100, 0)],
    ["D", meterPoint(50, 100)],
  ]);
  const adj = new Map<NodeId, Edge[]>();
  for (const [from, to] of [["A", "B"], ["B", "C"], ...(withBranch ? [["B", "D"]] : [])]) {
    adj.set(from, [...(adj.get(from) ?? []), { to, weight: haversine(coords.get(from)!, coords.get(to)!), wayName: "Rua sintética" }]);
  }
  return { coords, adj };
};

describe("localWalkingProvider.ts - Provedor de Roteamento Pedestre", () => {
  it("crosses the actual T branch only on its physical side, without mutating the graph", () => {
    const graph = junctionGraph(true);
    const before = [...graph.adj].map(([id, edges]) => [id, edges.map((edge) => ({ ...edge }))]);
    const provider = new LocalWalkingProvider(graph);
    const north = provider.findWalkingSegment(meterPoint(10, 8), meterPoint(90, 8));
    const south = provider.findWalkingSegment(meterPoint(10, -8), meterPoint(90, -8));
    expect(north.sidewalkGeometry?.parts.filter((part) => part.reason === "intersection")).toHaveLength(1);
    expect(south.sidewalkGeometry?.parts.some((part) => part.reason === "intersection")).toBe(false);
    expect([...graph.adj]).toEqual(before);
  });

  it("circuito com pontos no eixo usa o lado dos pinos", () => {
    // TASK-BG-041: âncora e pontos em frente aos endereços no eixo (y = 0); pinos ao norte e ao sul.
    const provider = new LocalWalkingProvider(junctionGraph(false));
    const anchor = meterPoint(10, 0);
    const curbs = [meterPoint(40, 0), meterPoint(90, 0)];
    const pins = [meterPoint(40, 15), meterPoint(90, -15)];
    const circuit = provider.findWalkingCircuit(anchor, curbs, { sideHints: pins });
    const lateral = (c: { lat: number }) => c.lat * ((6371000 * Math.PI) / 180);
    const [toFirst, toSecond] = circuit.segments;
    for (const point of toFirst.sidewalkGeometry!.parts.find((part) => part.kind === "sidewalk")!.path) expect(lateral(point)).toBeCloseTo(3.5, 6);
    expect(toSecond.sidewalkGeometry!.parts.some((part) => part.reason === "side-change")).toBe(true);
    expect(lateral(toSecond.sidewalkGeometry!.path.at(-1)!)).toBeCloseTo(-3.5, 6);
    // Só desenho: a distância do circuito não muda.
    expect(circuit.distanceMeters).toBe(provider.findWalkingCircuit(anchor, curbs).distanceMeters);
  });

  it("shows a perpendicular crossing for opposite addresses with coincident map projections", () => {
    const provider = new LocalWalkingProvider(junctionGraph(false));
    const segment = provider.findWalkingSegment(meterPoint(25, 8), meterPoint(25, -8));
    const crossing = segment.sidewalkGeometry?.parts.find((part) => part.reason === "side-change");
    expect(crossing).toBeDefined();
    expect(haversine(crossing!.path[0], crossing!.path.at(-1)!)).toBeCloseTo(7, 4);
    expect(crossing!.path[0].lng).toBeCloseTo(crossing!.path.at(-1)!.lng, 10);
  });

  it("preserves routing costs while adding approximate sidewalk geometry and closing the circuit", () => {
    const provider = new LocalWalkingProvider(createSyntheticWalkingGraph());
    const anchor = { lat: -22.9502, lng: -43.19 };
    const members = [
      { lat: -22.9504, lng: -43.19008 },
      { lat: -22.9506, lng: -43.18992 },
    ];
    const circuit = provider.findWalkingCircuit(anchor, members);
    const originalSegments = [provider.findWalkingSegment(anchor, members[0]), provider.findWalkingSegment(members[0], members[1]), provider.findWalkingSegment(members[1], anchor)];
    expect(circuit.distanceMeters).toBe(originalSegments.reduce((sum, segment) => sum + segment.distanceMeters, 0));
    for (const segment of circuit.segments) {
      expect(segment.sidewalkGeometry?.approximate).toBe(true);
      expect(segment.sidewalkGeometry?.offsetMeters).toBe(3.5);
      expect(segment.sidewalkGeometry?.path[0]).toEqual(segment.path[0]);
      expect(segment.sidewalkGeometry?.path.at(-1)).toEqual(segment.path.at(-1));
    }
    expect(circuit.segments[1].sidewalkGeometry?.parts.some((part) => part.reason === "side-change")).toBe(true);
    expect(circuit.segments.at(-1)?.sidewalkGeometry?.path.at(-1)).toEqual(anchor);
  });

  it("does not claim sidewalks for estimated or unavailable paths", () => {
    const from = { lat: 0, lng: 0 };
    const to = { lat: 0, lng: 0.01 };
    expect(new LocalWalkingProvider(null).findWalkingSegment(from, to).sidewalkGeometry).toBeUndefined();
    expect(new LocalWalkingProvider(null, { fallbackOnUnreachable: true }).findWalkingSegment(from, to).sidewalkGeometry).toBeUndefined();
  });

  it("distingue rede pedestre derivada, desconexão e estimativa", () => {
    const graph = createSyntheticWalkingGraph();

    // 1. Rede pedestre derivada: caminho viário bidirecional
    const providerStrict = new LocalWalkingProvider(graph, { fallbackOnUnreachable: false });
    const segNetwork = providerStrict.findWalkingSegment(
      { lat: -22.95, lng: -43.19 }, // nA
      { lat: -22.951, lng: -43.19 } // nB
    );

    expect(segNetwork.isConnected).toBe(true);
    expect(segNetwork.evidence.category).toBe("network");
    expect(segNetwork.evidence.source).toBe("network");
    expect(segNetwork.evidence.isNetworkProven).toBe(true);
    expect(segNetwork.evidence.reason).toBe("derived-from-vehicle-not-certified");
    expect(segNetwork.distanceMeters).toBeGreaterThan(0);
    expect(segNetwork.streetNames).toContain("Rua das Palmeiras");

    // Também funciona no sentido oposto (B -> A), provando que o grafo pedestre é bidirecional
    const segReverse = providerStrict.findWalkingSegment(
      { lat: -22.951, lng: -43.19 }, // nB
      { lat: -22.95, lng: -43.19 } // nA
    );
    expect(segReverse.isConnected).toBe(true);
    expect(segReverse.evidence.category).toBe("network");

    // 2. Desconexão física com fallback desligado: retorna indisponibilidade explícita
    const segDisconnected = providerStrict.findWalkingSegment(
      { lat: -22.95, lng: -43.19 }, // nA
      { lat: -22.98, lng: -43.25 } // nIsolated
    );

    expect(segDisconnected.isConnected).toBe(false);
    expect(segDisconnected.distanceMeters).toBe(Infinity);
    expect(segDisconnected.durationSeconds).toBe(Infinity);
    expect(segDisconnected.evidence.category).toBe("unavailable");
    expect(segDisconnected.evidence.source).toBe("unavailable");
    expect(segDisconnected.evidence.isNetworkProven).toBe(false);

    // 3. Estimativa com fallbackOnUnreachable ligado: retorna categoria estimated
    const providerWithFallback = new LocalWalkingProvider(graph, { fallbackOnUnreachable: true });
    const segEstimated = providerWithFallback.findWalkingSegment(
      { lat: -22.95, lng: -43.19 }, // nA
      { lat: -22.98, lng: -43.25 } // nIsolated
    );

    expect(segEstimated.isConnected).toBe(true);
    expect(Number.isFinite(segEstimated.distanceMeters)).toBe(true);
    expect(segEstimated.distanceMeters).toBeGreaterThan(1000);
    expect(segEstimated.evidence.category).toBe("estimated");
    expect(segEstimated.evidence.source).toBe("fallback");
    expect(segEstimated.evidence.isNetworkProven).toBe(false);
  });

  it("calcula circuito pedestre fechado retornando à âncora", () => {
    const graph = createSyntheticWalkingGraph();
    const provider = new LocalWalkingProvider(graph, { walkingSpeedMps: 1.0 });

    const anchor = { lat: -22.95, lng: -43.19 }; // nA
    const p1 = { lat: -22.951, lng: -43.19 }; // nB
    const p2 = { lat: -22.951, lng: -43.192 }; // nC

    // Circuito: nA -> nB -> nC -> nA
    const circuit = provider.findWalkingCircuit(anchor, [p1, p2]);

    expect(circuit.isConnected).toBe(true);
    expect(circuit.segments).toHaveLength(3); // nA->nB, nB->nC, nC->nA
    expect(circuit.distanceMeters).toBeGreaterThan(0);
    expect(circuit.durationSeconds).toBe(Math.round(circuit.distanceMeters / 1.0));
    expect(circuit.path.length).toBeGreaterThan(3);
  });

  it("retorna distância e duração zero para circuito vazio (sem membros)", () => {
    const provider = new LocalWalkingProvider(null);
    const anchor = { lat: -22.95, lng: -43.19 };

    const circuit = provider.findWalkingCircuit(anchor, []);

    expect(circuit.isConnected).toBe(true);
    expect(circuit.distanceMeters).toBe(0);
    expect(circuit.durationSeconds).toBe(0);
    expect(circuit.segments).toHaveLength(0);
  });
});
