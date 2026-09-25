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

describe("localWalkingProvider.ts - Provedor de Roteamento Pedestre", () => {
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
