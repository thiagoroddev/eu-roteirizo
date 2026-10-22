import { describe, it, expect } from "vitest";
import { pedestrianGraph, connectDividedRoadWalkways } from "../../../utils/routing/pedestrian";
import { aStar } from "../../../utils/routing/aStar";
import type { RoadGraph, NodeId, Edge } from "../../../utils/routing/graph";
import type { LatLng } from "../../../types/routing";
import { squareGraph, A, B, W_VERTICAL, DETOUR_B_TO_A } from "./__fixtures__/syntheticGraph";

describe("pedestrianGraph (RN-18: walking ignores one-way)", () => {
  it("adds the missing reverse edge of a one-way street, keeping the weight", () => {
    const walk = pedestrianGraph(squareGraph);
    const back = walk.adj.get(B) ?? [];
    const reverse = back.find((e) => e.to === A);
    expect(reverse).toBeDefined();
    expect(reverse!.weight).toBeCloseTo(W_VERTICAL, 3);
    expect(reverse!.wayName).toBe("Rua AB");
  });

  it("does not duplicate edges of two-way streets", () => {
    const walk = pedestrianGraph(squareGraph);
    for (const [from, edges] of walk.adj) {
      const targets = edges.map((e) => e.to);
      expect(new Set(targets).size, `duplicated edge out of node ${String(from)}`).toBe(targets.length);
    }
  });

  it("makes the one-way detour unnecessary on foot (B→A direct, not via D/C)", () => {
    // Vehicle graph: B→A forbidden, forced detour of ~316 m.
    expect(aStar(squareGraph, B, A).distance).toBeCloseTo(DETOUR_B_TO_A, 3);
    // Walking graph: straight back along the one-way street.
    expect(aStar(pedestrianGraph(squareGraph), B, A).distance).toBeCloseTo(W_VERTICAL, 3);
  });

  it("never mutates the original graph", () => {
    const before = JSON.parse(JSON.stringify([...squareGraph.adj.entries()])) as unknown;
    pedestrianGraph(squareGraph);
    expect(JSON.parse(JSON.stringify([...squareGraph.adj.entries()]))).toEqual(before);
  });
});

describe("connectDividedRoadWalkways (TASK-BG-097: travessia a pé entre pistas com canteiro central)", () => {
  const at = (xMeters: number, yMeters: number): LatLng => {
    const LAT0 = -22.963;
    const LNG0 = -43.202;
    return {
      lat: LAT0 + yMeters / 111320,
      lng: LNG0 + xMeters / (111320 * Math.cos((LAT0 * Math.PI) / 180)),
    };
  };

  const createDualCarriagewayGraph = (
    options: {
      streetNameWest?: string;
      streetNameEast?: string;
      distanceMeters?: number;
      highway?: string;
    } = {}
  ): { graph: RoadGraph; nWest1: NodeId; nWest2: NodeId; nEast1: NodeId; nEast2: NodeId } => {
    const nameWest = options.streetNameWest ?? "Avenida Central";
    const nameEast = options.streetNameEast ?? "Avenida Central";
    const xDist = options.distanceMeters ?? 20;
    const highway = options.highway ?? "residential";

    const coords = new Map<NodeId, LatLng>([
      ["w1", at(0, 0)],
      ["w2", at(0, 100)],
      ["e1", at(xDist, 100)],
      ["e2", at(xDist, 0)],
    ]);

    const adj = new Map<NodeId, Edge[]>([
      ["w1", [{ to: "w2", weight: 100, wayName: nameWest, highway }]],
      ["w2", []],
      ["e1", [{ to: "e2", weight: 100, wayName: nameEast, highway }]],
      ["e2", []],
    ]);

    return {
      graph: { coords, adj },
      nWest1: "w1",
      nWest2: "w2",
      nEast1: "e1",
      nEast2: "e2",
    };
  };

  it("conecta pistas paralelas de mesma via (dual carriageway) com travessia virtual de pedestres", () => {
    const { graph, nWest1, nEast2 } = createDualCarriagewayGraph({ distanceMeters: 20 });
    // No grafo veicular original, não há caminho entre as pistas opostas
    const routeVeh = aStar(graph, nWest1, nEast2);
    expect(routeVeh.path).toBeNull();

    // No grafo de pedestres com síntese de canteiro central:
    const walk = pedestrianGraph(graph);
    const routeWalk = aStar(walk, nWest1, nEast2);
    expect(routeWalk.path).toBeDefined();
    expect(routeWalk.path).toEqual(["w1", "e2"]);
    expect(routeWalk.distance).toBeCloseTo(20, 0);

    // Conexão simétrica inversa
    const routeReverse = aStar(walk, nEast2, nWest1);
    expect(routeReverse.path).toEqual(["e2", "w1"]);
    expect(routeReverse.distance).toBeCloseTo(20, 0);
  });

  it("conecta pistas paralelas com nós defasados projetando sobre o segmento oposto (TASK-BG-097)", () => {
    // Pista Leste: e1 (20, 0) -> e2 (20, 160) - aresta contínua de 160m
    // Pista Oeste: w1 (0, 80) -> w2 (0, 0) - nó w1 a 80m diagonal de e1 e e2
    const coords = new Map<NodeId, LatLng>([
      ["e1", at(20, 0)],
      ["e2", at(20, 160)],
      ["w1", at(0, 80)],
      ["w2", at(0, 0)],
    ]);
    const adj = new Map<NodeId, Edge[]>([
      ["e1", [{ to: "e2", weight: 160, wayName: "Avenida Dupla", highway: "tertiary" }]],
      ["e2", []],
      ["w1", [{ to: "w2", weight: 80, wayName: "Avenida Dupla", highway: "tertiary" }]],
      ["w2", []],
    ]);
    const graph: RoadGraph = { coords, adj };

    const walk = pedestrianGraph(graph, { maxMedianCrossingMeters: 30 });
    const route = aStar(walk, "w1", "e2");
    expect(route.path).toBeDefined();
    expect(route.distance).toBeCloseTo(100, 0);
  });

  it("não conecta vias paralelas com nomes diferentes", () => {
    const { graph, nWest1, nEast2 } = createDualCarriagewayGraph({
      streetNameWest: "Rua Barão da Torre",
      streetNameEast: "Rua Redentor",
      distanceMeters: 20,
    });
    const walk = pedestrianGraph(graph);
    const route = aStar(walk, nWest1, nEast2);
    expect(route.path).toBeNull();
  });

  it("não atravessa canteiro central quando a distância transversal excede maxMedianCrossingMeters", () => {
    // Pistas com 45m de separação transversal (excede default de 30m)
    const { graph, nWest1, nEast2 } = createDualCarriagewayGraph({ distanceMeters: 45 });
    const walk = pedestrianGraph(graph);
    const route = aStar(walk, nWest1, nEast2);
    expect(route.path).toBeNull();

    // Se o limite configurado permitir 50m, a travessia é sintetizada
    const walkLargo = pedestrianGraph(graph, { maxMedianCrossingMeters: 50 });
    const routeLargo = aStar(walkLargo, nWest1, nEast2);
    expect(routeLargo.path).toEqual(["w1", "e2"]);
    expect(routeLargo.distance).toBeCloseTo(45, 0);
  });

  it("não sintetiza travessias em rodovias expressas proibidas a pedestres (motorway/trunk)", () => {
    const { graph, nWest1, nEast2 } = createDualCarriagewayGraph({ highway: "motorway", distanceMeters: 20 });
    const walk = pedestrianGraph(graph);
    const route = aStar(walk, nWest1, nEast2);
    expect(route.path).toBeNull();
  });

  it("retorna o grafo original sem alterações quando maxCrossingDistanceMeters é 0", () => {
    const { graph } = createDualCarriagewayGraph({ distanceMeters: 20 });
    const result = connectDividedRoadWalkways(graph, 0);
    expect(result).toBe(graph);
  });
});
