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

  it("sincroniza numeração de paradas com orderOffset respeitando paradas já aplicadas no avanço e retração", () => {
    const railState: RailCursorState = {
      committedPath: [
        {
          from: "A",
          to: "B",
          wayName: "Rua Teste",
          distanceMeters: 100,
        },
      ],
      activeEdge: {
        from: "B",
        to: "C",
        t: 0.8,
        point: { lat: 0, lng: 0.0018 },
        wayName: "Rua Teste 2",
      },
      status: "ADVANCING",
      blockedAttemptVector: null,
    };

    // Supondo 14 paradas já existentes no roteiro (orderOffset: 14)
    const captures = captureGroupsAlongRail([group1, group2], railState, graph, pointsById, [], {
      orderOffset: 14,
    });

    expect(captures).toHaveLength(2);
    expect(captures[0]!.groupId).toBe("g1");
    expect(captures[0]!.order).toBe(15);
    expect(captures[1]!.groupId).toBe("g2");
    expect(captures[1]!.order).toBe(16);

    // Retração: cursor recua para antes do grupo 2
    const retractingState: RailCursorState = {
      committedPath: [
        {
          from: "A",
          to: "B",
          wayName: "Rua Teste",
          distanceMeters: 100,
        },
      ],
      activeEdge: {
        from: "B",
        to: "C",
        t: 0.1,
        point: { lat: 0, lng: 0.0011 },
        wayName: "Rua Teste 2",
      },
      status: "RETRACTING",
      blockedAttemptVector: null,
    };

    const surviving = captureGroupsAlongRail([group1, group2], retractingState, graph, pointsById, captures, {
      orderOffset: 14,
    });

    expect(surviving).toHaveLength(1);
    expect(surviving[0]!.groupId).toBe("g1");
    expect(surviving[0]!.order).toBe(15);
  });
});

describe("gestureCapture · captura de endereços avulsos", () => {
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
  const p3: DeliveryPoint = { id: "p3", lat: 0.0001, lng: 0.0025, address: "P3", packageCount: 1, packages: [] };

  const group1: LassoGroup = {
    id: "g1",
    pointIds: ["p1"],
    polygon: [
      { lat: 0, lng: 0.0004 },
      { lat: 0.0002, lng: 0.0004 },
      { lat: 0.0002, lng: 0.0006 },
      { lat: 0, lng: 0.0006 },
    ],
    center: { lat: 0.0001, lng: 0.0005 },
    colorIndex: 0,
  };

  const group3: LassoGroup = {
    id: "g3",
    pointIds: ["p3"],
    polygon: [
      { lat: 0, lng: 0.0024 },
      { lat: 0.0002, lng: 0.0024 },
      { lat: 0.0002, lng: 0.0026 },
      { lat: 0, lng: 0.0026 },
    ],
    center: { lat: 0.0001, lng: 0.0025 },
    colorIndex: 1,
  };

  it("captura endereços isolados livres ao longo do trilho viário", () => {
    const orphanPoint: DeliveryPoint = {
      id: "orphan1",
      lat: 0.0001,
      lng: 0.0018, // Perto de B -> C
      address: "Avulso 1",
      packageCount: 2,
      packages: [],
    };

    const localPointsById = new Map<string, DeliveryPoint>([
      ["p1", p1],
      ["p3", p3],
      ["orphan1", orphanPoint],
    ]);

    // Trilho avançando até C -> D (passa por group1 em A->B, orphan1 em B->C e group3 em C->D)
    const railState: RailCursorState = {
      committedPath: [
        { from: "A", to: "B", wayName: "Rua Teste", distanceMeters: 111 },
        { from: "B", to: "C", wayName: "Rua Teste", distanceMeters: 111 },
      ],
      activeEdge: {
        from: "C",
        to: "D",
        t: 0.5,
        point: { lat: 0, lng: 0.0025 },
        wayName: "Rua Teste",
      },
      status: "ADVANCING",
      blockedAttemptVector: null,
    };

    const captures = captureGroupsAlongRail([group1, group3], railState, graph, localPointsById, [], { freePoints: [orphanPoint] });

    expect(captures).toHaveLength(3);
    expect(captures[0]!.groupId).toBe("g1");
    expect(captures[0]!.order).toBe(1);

    expect(captures[1]!.groupId).toBe("point_orphan1");
    expect(captures[1]!.pointIds).toEqual(["orphan1"]);
    expect(captures[1]!.order).toBe(2);

    expect(captures[2]!.groupId).toBe("g3");
    expect(captures[2]!.order).toBe(3);
  });

  it("não captura endereço avulso em rua paralela a 45m de distância", () => {
    // Grafo com duas ruas paralelas: Rua Nascimento Silva (lat: 0) e Rua Redentor (lat: 0.00041 ~45m)
    const blockGraph: RoadGraph = {
      coords: new Map([
        ["NS_A", { lat: 0, lng: 0 }],
        ["NS_B", { lat: 0, lng: 0.001 }],
        ["RED_A", { lat: 0.00041, lng: 0 }],
        ["RED_B", { lat: 0.00041, lng: 0.001 }],
      ]),
      adj: new Map([
        ["NS_A", [{ to: "NS_B", weight: 111, wayName: "Rua Nascimento Silva", wayId: 10 }]],
        ["NS_B", []],
        ["RED_A", [{ to: "RED_B", weight: 111, wayName: "Rua Redentor", wayId: 20 }]],
        ["RED_B", []],
      ]),
    };

    // Entrega na Rua Redentor
    const redentorDelivery: DeliveryPoint = {
      id: "deliv_redentor",
      lat: 0.00041,
      lng: 0.0005,
      address: "Rua Redentor 150",
      packageCount: 1,
      packages: [],
    };

    const redMap = new Map<string, DeliveryPoint>([["deliv_redentor", redentorDelivery]]);

    // Usuário desenha trilho apenas na Rua Nascimento Silva (NS_A -> NS_B)
    const railState: RailCursorState = {
      committedPath: [],
      activeEdge: {
        from: "NS_A",
        to: "NS_B",
        t: 0.8,
        point: { lat: 0, lng: 0.0008 },
        wayName: "Rua Nascimento Silva",
      },
      status: "ADVANCING",
      blockedAttemptVector: null,
    };

    const captures = captureGroupsAlongRail([], railState, blockGraph, redMap, [], {
      freePoints: [redentorDelivery],
    });

    // Não pode capturar entregas da outra rua do quarteirão!
    expect(captures).toHaveLength(0);
  });

  it("preserva estritamente group.vehicleStop pré-existente sem sobrescrever para o trilho", () => {
    const customAnchorGroup: LassoGroup = {
      id: "gCustom",
      pointIds: ["p1"],
      polygon: [],
      center: { lat: 0.0001, lng: 0.0005 },
      vehicleStop: { lat: 0.00008, lng: 0.00052 }, // Posição customizada pelo operador
      colorIndex: 2,
    };

    const localMap = new Map<string, DeliveryPoint>([["p1", p1]]);

    const railState: RailCursorState = {
      committedPath: [],
      activeEdge: {
        from: "A",
        to: "B",
        t: 0.9,
        point: { lat: 0, lng: 0.0009 },
        wayName: "Rua Teste",
      },
      status: "ADVANCING",
      blockedAttemptVector: null,
    };

    const captures = captureGroupsAlongRail([customAnchorGroup], railState, graph, localMap);

    expect(captures).toHaveLength(1);
    // vehicleStop deve ser rigorosamente o mesmo do grupo pré-existente
    expect(captures[0]!.vehicleStop).toEqual({ lat: 0.00008, lng: 0.00052 });
  });

  it("captura endereço avulso recuado a 25m do lote através de sua âncora fictícia na via", () => {
    const streetGraph: RoadGraph = {
      coords: new Map([
        ["RUA_A", { lat: 0, lng: 0 }],
        ["RUA_B", { lat: 0, lng: 0.001 }],
      ]),
      adj: new Map([
        ["RUA_A", [{ to: "RUA_B", weight: 111, wayName: "Rua Nascimento Silva", wayId: 10 }]],
        ["RUA_B", []],
      ]),
    };

    // Imóvel recuado 25m dentro do lote (lat = 0.00023 ~ 25m do eixo lat = 0)
    const recuadoDelivery: DeliveryPoint = {
      id: "deliv_recuado",
      lat: 0.00023,
      lng: 0.0005,
      address: "Rua Nascimento Silva 100",
      packageCount: 1,
      packages: [],
    };

    const mapPoints = new Map<string, DeliveryPoint>([["deliv_recuado", recuadoDelivery]]);

    // Rail passando na rua (lat = 0)
    const railState: RailCursorState = {
      committedPath: [],
      activeEdge: {
        from: "RUA_A",
        to: "RUA_B",
        t: 0.8,
        point: { lat: 0, lng: 0.0008 },
        wayName: "Rua Nascimento Silva",
      },
      status: "ADVANCING",
      blockedAttemptVector: null,
    };

    const captures = captureGroupsAlongRail([], railState, streetGraph, mapPoints, [], {
      freePoints: [recuadoDelivery],
    });

    // Deve capturar com sucesso via âncora fictícia na via (lat = 0)
    expect(captures).toHaveLength(1);
    expect(captures[0]!.groupId).toBe("point_deliv_recuado");
    expect(captures[0]!.vehicleStop.lat).toBeCloseTo(0, 5);
    expect(captures[0]!.vehicleStop.lng).toBeCloseTo(0.0005, 5);
  });
});
