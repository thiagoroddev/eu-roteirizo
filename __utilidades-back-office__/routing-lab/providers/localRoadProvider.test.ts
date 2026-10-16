import { describe, expect, it } from "vitest";
import type { Edge, NodeId, RoadGraph } from "../../../src/utils/routing/graph";
import { haversine } from "../../../src/utils/routing/geo";
import { LocalRoadProvider } from "./localRoadProvider";

/**
 * Cria um grafo viário sintético com nós e arestas dirigidas.
 */
const createSyntheticRoadGraph = (): RoadGraph => {
  const coords = new Map<NodeId, { lat: number; lng: number }>();
  const adj = new Map<NodeId, Edge[]>();

  // Definir nós
  // nA: (-23.5500, -46.6300)
  // nB: (-23.5510, -46.6300)  (~111 metros ao sul de nA)
  // nC: (-23.5510, -46.6320)  (~200 metros a oeste de nB)
  // nD: (-23.5500, -46.6320)  (~111 metros ao norte de nC)
  const nA = { lat: -23.55, lng: -46.63 };
  const nB = { lat: -23.551, lng: -46.63 };
  const nC = { lat: -23.551, lng: -46.632 };
  const nD = { lat: -23.55, lng: -46.632 };

  coords.set("nA", nA);
  coords.set("nB", nB);
  coords.set("nC", nC);
  coords.set("nD", nD);

  const addDirEdge = (from: NodeId, to: NodeId, wayName: string) => {
    const fromCoord = coords.get(from)!;
    const toCoord = coords.get(to)!;
    const dist = haversine(fromCoord, toCoord);
    const edges = adj.get(from) ?? [];
    edges.push({
      to,
      weight: dist,
      wayName,
    });
    adj.set(from, edges);
  };

  // Mão única direta: nA -> nB (Rua Direta)
  addDirEdge("nA", "nB", "Rua Direta");

  // Volta assimétrica: nB -> nC (Rua Transversal), nC -> nD (Avenida Retorno), nD -> nA (Rua Conexao)
  addDirEdge("nB", "nC", "Rua Transversal");
  addDirEdge("nC", "nD", "Avenida Retorno");
  addDirEdge("nD", "nA", "Rua Conexao");

  return { coords, adj };
};

describe("localRoadProvider.ts - Provedor Viário com Grafo Dirigido", () => {
  it("conecta endpoints existentes pela rota legal e respeita a restrição de conversão", () => {
    const coords = new Map<NodeId, { lat: number; lng: number }>([
      ["A", { lat: -22.984, lng: -43.205 }],
      ["B", { lat: -22.984, lng: -43.204023128396884 }],
      ["C", { lat: -22.984, lng: -43.20304625679376 }],
      ["D", { lat: -22.983100678394084, lng: -43.204023128396884 }],
    ]);
    const edge = (to: NodeId, wayId: number, wayName: string, weight: number): Edge => ({ to, wayId, wayName, weight });
    const graph: RoadGraph = {
      coords,
      adj: new Map([
        ["A", [edge("B", 10, "Test 10", haversine(coords.get("A")!, coords.get("B")!))]],
        ["B", [edge("C", 20, "Test 20", haversine(coords.get("B")!, coords.get("C")!)), edge("D", 30, "Test 30", haversine(coords.get("B")!, coords.get("D")!))]],
        ["D", [edge("C", 40, "Test 40", haversine(coords.get("D")!, coords.get("C")!))]],
        ["C", []],
      ]),
      turnRestrictions: {
        byNode: new Map([["B", [{ fromWay: 10, toWay: 20, only: false }]]]),
        byViaWay: new Map(),
      },
    };
    const from = coords.get("A")!;
    const to = coords.get("C")!;
    const expectedLegalDistance = haversine(from, coords.get("B")!) + haversine(coords.get("B")!, coords.get("D")!) + haversine(coords.get("D")!, to);

    const route = new LocalRoadProvider(graph, { fallbackOnUnreachable: false }).findRoute(from, to);

    expect(route.isConnected).toBe(true);
    expect(route.evidence?.source).toBe("network");
    expect(route.evidence?.isNetworkProven).toBe(true);
    expect(route.streetNames).toEqual(["Test 10", "Test 30", "Test 40"]);
    expect(route.streetNames).not.toContain("Test 20");
    expect(route.distanceMeters).toBeCloseTo(expectedLegalDistance, 3);
    expect(graph.turnRestrictions?.byNode.get("B")).toEqual([{ fromWay: 10, toWay: 20, only: false }]);
  });

  it("retorna distância 0 e conectado quando origem e destino são idênticos", () => {
    const graph = createSyntheticRoadGraph();
    const provider = new LocalRoadProvider(graph);
    const coord = { lat: -23.55, lng: -46.63 };

    const res = provider.findRoute(coord, coord);

    expect(res.isConnected).toBe(true);
    expect(res.distanceMeters).toBe(0);
    expect(res.durationSeconds).toBe(0);
    expect(res.path).toHaveLength(1);
    expect(res.evidence?.source).toBe("coincident");
    expect(res.evidence?.category).toBe("network");
    expect(res.evidence?.isCoincident).toBe(true);
    expect(res.evidence?.isNetworkProven).toBe(true);
  });

  it("retorna infinito e isConnected: false quando o grafo é nulo ou vazio", () => {
    const provider = new LocalRoadProvider(null);
    const c1 = { lat: -23.55, lng: -46.63 };
    const c2 = { lat: -23.551, lng: -46.63 };

    const res = provider.findRoute(c1, c2);

    expect(res.isConnected).toBe(false);
    expect(res.distanceMeters).toBe(Infinity);
    expect(res.durationSeconds).toBe(Infinity);
  });

  it("calcula perna direta A -> B em mão única e extrai o nome da via", () => {
    const graph = createSyntheticRoadGraph();
    const provider = new LocalRoadProvider(graph, { vehicleSpeedKmH: 36 }); // 36 km/h = 10 m/s
    const cA = { lat: -23.55, lng: -46.63 };
    const cB = { lat: -23.551, lng: -46.63 };

    const res = provider.findRoute(cA, cB);

    expect(res.isConnected).toBe(true);
    expect(res.distanceMeters).toBeGreaterThan(100);
    expect(res.distanceMeters).toBeLessThan(125);
    expect(res.durationSeconds).toBeCloseTo(res.distanceMeters / 10, 1);
    expect(res.streetNames).toContain("Rua Direta");
  });

  it("demonstra assimetria: rota B -> A é significativamente mais longa devido à mão única", () => {
    const graph = createSyntheticRoadGraph();
    const provider = new LocalRoadProvider(graph);
    const cA = { lat: -23.55, lng: -46.63 };
    const cB = { lat: -23.551, lng: -46.63 };

    const forward = provider.findRoute(cA, cB);
    const reverse = provider.findRoute(cB, cA);

    expect(forward.isConnected).toBe(true);
    expect(reverse.isConnected).toBe(true);

    // O retorno (B -> C -> D -> A) deve percorrer mais de 400m
    expect(reverse.distanceMeters).toBeGreaterThan(forward.distanceMeters * 3);
    expect(reverse.streetNames).toEqual(expect.arrayContaining(["Rua Transversal", "Avenida Retorno", "Rua Conexao"]));
  });

  it("detecta perna inacessível quando não há caminho dirigido na malha", () => {
    const graph = createSyntheticRoadGraph();
    // Quebrar o retorno removendo nD -> nA
    graph.adj.set("nD", []);

    const provider = new LocalRoadProvider(graph);
    const cA = { lat: -23.55, lng: -46.63 };
    const cB = { lat: -23.551, lng: -46.63 };

    const forward = provider.findRoute(cA, cB);
    expect(forward.isConnected).toBe(true);
    expect(forward.evidence?.source).toBe("network");
    expect(forward.evidence?.isNetworkProven).toBe(true);

    const reverse = provider.findRoute(cB, cA);
    expect(reverse.isConnected).toBe(false);
    expect(reverse.distanceMeters).toBe(Infinity);
    expect(reverse.evidence?.source).toBe("unavailable");
    expect(reverse.evidence?.category).toBe("unavailable");
    expect(reverse.evidence?.isNetworkProven).toBe(false);
  });

  it("identifica fallback estimado sem declarar caminho viário", () => {
    const graph = createSyntheticRoadGraph();
    // Quebrar o retorno removendo nD -> nA
    graph.adj.set("nD", []);

    const cA = { lat: -23.55, lng: -46.63 };
    const cB = { lat: -23.551, lng: -46.63 };

    // Política sem fallback (estrita)
    const strictProvider = new LocalRoadProvider(graph, { fallbackOnUnreachable: false });
    const strictRes = strictProvider.findRoute(cB, cA);
    expect(strictRes.isConnected).toBe(false);
    expect(strictRes.distanceMeters).toBe(Infinity);
    expect(strictRes.durationSeconds).toBe(Infinity);
    expect(strictRes.evidence?.source).toBe("unavailable");
    expect(strictRes.evidence?.category).toBe("unavailable");
    expect(strictRes.evidence?.isNetworkProven).toBe(false);

    // Política com fallback ativo
    const fallbackProvider = new LocalRoadProvider(graph, { fallbackOnUnreachable: true });
    const fallbackRes = fallbackProvider.findRoute(cB, cA);
    expect(fallbackRes.isConnected).toBe(true);
    expect(Number.isFinite(fallbackRes.distanceMeters)).toBe(true);
    expect(Number.isFinite(fallbackRes.durationSeconds)).toBe(true);
    expect(fallbackRes.evidence?.source).toBe("fallback");
    expect(fallbackRes.evidence?.category).toBe("estimated");
    expect(fallbackRes.evidence?.isNetworkProven).toBe(false);
    expect(fallbackRes.evidence?.isCoincident).toBe(false);
    expect(fallbackRes.streetNames).toContain("Conexão Urbana Estimada");
  });
});
