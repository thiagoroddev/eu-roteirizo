import { describe, it, expect } from "vitest";
import type { DeliveryPoint } from "../../../types/routing";
import type { LassoGroup } from "../../../utils/routing/gestureLasso";
import type { RailCursorState } from "../../../utils/routing/gestureRail";
import type { RoadGraph } from "../../../utils/routing/graph";
import { captureGroupsAlongRail } from "../../../utils/routing/gestureCapture";

describe("gestureCapture · captureGroupsAlongRail", () => {
  // Grafo sintético:
  // A (0,0) -> B (0, 0.001) -> C (0, 0.002) -> D (0, 0.003)
  // Cada aresta tem ~111m de comprimento no equador.
  const graph: RoadGraph = {
    coords: new Map([
      ["A", { lat: 0, lng: 0 }],
      ["B", { lat: 0, lng: 0.001 }],
      ["C", { lat: 0, lng: 0.002 }],
      ["D", { lat: 0, lng: 0.003 }],
    ]),
    adj: new Map([
      ["A", [{ to: "B", weight: 111, wayName: "Rua Teste", wayId: 1 }]],
      ["B", [{ to: "C", weight: 111, wayName: "Rua Teste", wayId: 1 }]],
      ["C", [{ to: "D", weight: 111, wayName: "Rua Teste", wayId: 1 }]],
      ["D", []],
    ]),
  };

  const p1: DeliveryPoint = { id: "p1", lat: 0.0001, lng: 0.0005, address: "P1", packageCount: 1, packages: [] };
  const p1b: DeliveryPoint = { id: "p1b", lat: 0.0002, lng: 0.0005, address: "P1b", packageCount: 1, packages: [] };
  const p2: DeliveryPoint = { id: "p2", lat: 0.0001, lng: 0.0015, address: "P2", packageCount: 1, packages: [] };
  const p3: DeliveryPoint = { id: "p3", lat: 0.0001, lng: 0.0025, address: "P3", packageCount: 1, packages: [] };
  const pFar: DeliveryPoint = { id: "pFar", lat: 0.01, lng: 0.01, address: "PFar", packageCount: 1, packages: [] };

  const pointsById = new Map<string, DeliveryPoint>([
    ["p1", p1],
    ["p1b", p1b],
    ["p2", p2],
    ["p3", p3],
    ["pFar", pFar],
  ]);

  const group1: LassoGroup = {
    id: "g1",
    pointIds: ["p1", "p1b"],
    polygon: [
      { lat: 0.00005, lng: 0.0004 },
      { lat: 0.00025, lng: 0.0004 },
      { lat: 0.00025, lng: 0.0006 },
      { lat: 0.00005, lng: 0.0006 },
    ],
    center: { lat: 0.00015, lng: 0.0005 },
    colorIndex: 3,
  };

  const group2: LassoGroup = {
    id: "g2",
    pointIds: ["p2"],
    polygon: [
      { lat: 0.00005, lng: 0.0014 },
      { lat: 0.00015, lng: 0.0014 },
      { lat: 0.00015, lng: 0.0016 },
      { lat: 0.00005, lng: 0.0016 },
    ],
    center: { lat: 0.0001, lng: 0.0015 },
  };

  const group3: LassoGroup = {
    id: "g3",
    pointIds: ["p3"],
    polygon: [
      { lat: 0.00005, lng: 0.0024 },
      { lat: 0.00015, lng: 0.0024 },
      { lat: 0.00015, lng: 0.0026 },
      { lat: 0.00005, lng: 0.0026 },
    ],
    center: { lat: 0.0001, lng: 0.0025 },
  };

  const groupFar: LassoGroup = {
    id: "gFar",
    pointIds: ["pFar"],
    polygon: [],
    center: { lat: 0.01, lng: 0.01 },
  };

  it("captura grupos ao longo da aresta percorrida", () => {
    // Cursor ativo na aresta A -> B, t = 0.6 (~66m de A).
    // O grupo 1 fica em lng = 0.0005 (~55m de A), lateral a ~11m.
    const railState: RailCursorState = {
      committedPath: [],
      activeEdge: {
        from: "A",
        to: "B",
        t: 0.6,
        point: { lat: 0, lng: 0.0006 },
        wayName: "Rua Teste",
      },
      status: "ADVANCING",
      blockedAttemptVector: null,
    };

    const captures = captureGroupsAlongRail([group1, group2, group3, groupFar], railState, graph, pointsById);

    expect(captures).toHaveLength(1);
    expect(captures[0]!.groupId).toBe("g1");
    expect(captures[0]!.order).toBe(1);
    expect(captures[0]!.colorIndex).toBe(3);
    expect(captures[0]!.pendingSequence).toBe(false);
    expect(captures[0]!.capturedAtEdge.from).toBe("A");
    expect(captures[0]!.capturedAtEdge.to).toBe("B");
  });

  it("projeta vehicleStop na aresta percorrida e ordena caminhada", () => {
    const railState: RailCursorState = {
      committedPath: [],
      activeEdge: {
        from: "A",
        to: "B",
        t: 0.8,
        point: { lat: 0, lng: 0.0008 },
        wayName: "Rua Teste",
      },
      status: "ADVANCING",
      blockedAttemptVector: null,
    };

    const captures = captureGroupsAlongRail([group1], railState, graph, pointsById);

    expect(captures).toHaveLength(1);
    const cap = captures[0]!;

    // A âncora vehicleStop deve estar cravada sobre o segmento A -> B (lat = 0)
    expect(cap.vehicleStop.lat).toBeCloseTo(0, 5);
    // A projeção perpendicular de p1 (lat 0.0001, lng 0.0005) em A-B é lng = 0.0005
    expect(cap.vehicleStop.lng).toBeCloseTo(0.0005, 5);

    // Ordem de caminhada a partir de vehicleStop: p1 (~11m) vem antes de p1b (~22m)
    expect(cap.pointIds).toEqual(["p1", "p1b"]);
  });

  it("descaptura grupos ao retrair o trilho e renumera restantes", () => {
    // Estado inicial: trilho avançou por A -> B, B -> C e C -> D
    const fullRailState: RailCursorState = {
      committedPath: [
        { from: "A", to: "B", wayName: "Rua Teste", distanceMeters: 111 },
        { from: "B", to: "C", wayName: "Rua Teste", distanceMeters: 111 },
      ],
      activeEdge: {
        from: "C",
        to: "D",
        t: 0.8,
        point: { lat: 0, lng: 0.0028 },
        wayName: "Rua Teste",
      },
      status: "ADVANCING",
      blockedAttemptVector: null,
    };

    const capturesStage1 = captureGroupsAlongRail([group1, group2, group3], fullRailState, graph, pointsById);

    expect(capturesStage1).toHaveLength(3);
    expect(capturesStage1.map((c) => c.groupId)).toEqual(["g1", "g2", "g3"]);
    expect(capturesStage1.map((c) => c.order)).toEqual([1, 2, 3]);

    // Agora o usuário retrai o trilho de volta para B -> C, desempilhando C -> D
    const retractingState: RailCursorState = {
      committedPath: [{ from: "A", to: "B", wayName: "Rua Teste", distanceMeters: 111 }],
      activeEdge: {
        from: "B",
        to: "C",
        t: 0.5,
        point: { lat: 0, lng: 0.0015 },
        wayName: "Rua Teste",
      },
      status: "RETRACTING",
      blockedAttemptVector: null,
    };

    const capturesStage2 = captureGroupsAlongRail([group1, group2, group3], retractingState, graph, pointsById, capturesStage1);

    // group3 estava em C -> D e deve ter sido descapturado!
    expect(capturesStage2).toHaveLength(2);
    expect(capturesStage2.map((c) => c.groupId)).toEqual(["g1", "g2"]);
    expect(capturesStage2.map((c) => c.order)).toEqual([1, 2]);

    // Retrai mais: de volta para A -> B
    const retractingMoreState: RailCursorState = {
      committedPath: [],
      activeEdge: {
        from: "A",
        to: "B",
        t: 0.5,
        point: { lat: 0, lng: 0.0005 },
        wayName: "Rua Teste",
      },
      status: "RETRACTING",
      blockedAttemptVector: null,
    };

    const capturesStage3 = captureGroupsAlongRail([group1, group2, group3], retractingMoreState, graph, pointsById, capturesStage2);

    // group2 estava em B -> C e foi descapturado; group1 em A -> B permanece com order 1
    expect(capturesStage3).toHaveLength(1);
    expect(capturesStage3[0]!.groupId).toBe("g1");
    expect(capturesStage3[0]!.order).toBe(1);
  });
});
