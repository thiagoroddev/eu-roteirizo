import { describe, it, expect } from "vitest";
import { createRailGraphIndex, initRailCursor, stepRailCursor } from "../../../utils/routing/gestureRail";
import type { RoadGraph } from "../../../utils/routing/graph";

describe("gestureRail · createRailGraphIndex", () => {
  it("indexa arestas de entrada para todos os nós de destino", () => {
    // Grafo sintético:
    // A -> B (mão única)
    // B <-> C (mão dupla)
    const graph: RoadGraph = {
      coords: new Map([
        ["A", { lat: 0, lng: 0 }],
        ["B", { lat: 0, lng: 0.001 }],
        ["C", { lat: 0, lng: 0.002 }],
      ]),
      adj: new Map([
        ["A", [{ to: "B", weight: 111, wayName: "Rua 1", wayId: 1 }]],
        ["B", [{ to: "C", weight: 111, wayName: "Rua 2", wayId: 2 }]],
        ["C", [{ to: "B", weight: 111, wayName: "Rua 2", wayId: 2 }]],
      ]),
    };

    const index = createRailGraphIndex(graph);

    // A não tem entradas
    expect(index.incomingByNode.get("A") ?? []).toHaveLength(0);

    // B tem entrada de A e de C
    const incB = index.incomingByNode.get("B") ?? [];
    expect(incB.map((e) => e.from).sort()).toEqual(["A", "C"]);

    // C tem entrada apenas de B
    const incC = index.incomingByNode.get("C") ?? [];
    expect(incC.map((e) => e.from)).toEqual(["B"]);
  });
});

describe("gestureRail · stepRailCursor State Machine", () => {
  // Cenário de teste:
  //      D (0, 0.001, lat +0.001)
  //      ^
  //      | (D -> B mão única contra B)
  // A -> B -> C (A->B->C mão única leste)
  //      |
  //      v
  //      E (conversão proibida de A para E em B)
  const syntheticGraph: RoadGraph = {
    coords: new Map([
      ["A", { lat: 0, lng: 0 }],
      ["B", { lat: 0, lng: 0.001 }], // ~111m a leste de A
      ["C", { lat: 0, lng: 0.002 }], // ~111m a leste de B
      ["D", { lat: 0.001, lng: 0.001 }], // ~111m ao norte de B
      ["E", { lat: -0.001, lng: 0.001 }], // ~111m ao sul de B
    ]),
    adj: new Map([
      ["A", [{ to: "B", weight: 111, wayName: "Av Central", wayId: 10 }]],
      [
        "B",
        [
          { to: "C", weight: 111, wayName: "Av Central", wayId: 10 },
          { to: "E", weight: 111, wayName: "Rua Sul", wayId: 30 },
        ],
      ],
      ["C", []],
      // D -> B é mão única descendo para B. Não existe B -> D.
      ["D", [{ to: "B", weight: 111, wayName: "Rua Norte", wayId: 20 }]],
      ["E", []],
    ]),
    turnRestrictions: {
      byNode: new Map([
        [
          "B",
          [
            // no_right_turn de way 10 para way 30 em B
            { fromWay: 10, toWay: 30, only: false },
          ],
        ],
      ]),
      byViaWay: new Map(),
    },
  };

  const railIndex = createRailGraphIndex(syntheticGraph);

  it("inicia o cursor sobre a aresta mais próxima do ponto de partida", () => {
    const state = initRailCursor({ lat: 0, lng: 0.0001 }, syntheticGraph);
    expect(state.activeEdge).not.toBeNull();
    expect(state.activeEdge?.from).toBe("A");
    expect(state.activeEdge?.to).toBe("B");
    expect(state.committedPath).toHaveLength(0);
    expect(state.status).toBe("IDLE");
  });

  it("desliza reto dentro da guia magnética na quadra ativa (0 < t < 1)", () => {
    let state = initRailCursor({ lat: 0, lng: 0 }, syntheticGraph);

    // Puxa o dedo a meio caminho de A até B, levemente deslocado lateralmente (~5m norte)
    const pointer = { lat: 0.000045, lng: 0.0005 };
    state = stepRailCursor(state, pointer, syntheticGraph, railIndex, { leashRadiusMeters: 25 });

    expect(state.status).toBe("ADVANCING");
    expect(state.activeEdge?.from).toBe("A");
    expect(state.activeEdge?.to).toBe("B");
    expect(state.activeEdge?.t).toBeCloseTo(0.5, 1);
    // A linha desenhada no activeEdge.point permanece sobre o segmento (lat = 0)
    expect(state.activeEdge?.point.lat).toBeCloseTo(0, 5);
    expect(state.activeEdge?.point.lng).toBeCloseTo(0.0005, 4);
    expect(state.committedPath).toHaveLength(0);
  });

  it("bloqueia em BLOCKED_CURB se puxar lateralmente para fora da guia sem cruzamento", () => {
    let state = initRailCursor({ lat: 0, lng: 0 }, syntheticGraph);

    // 1. Primeiro avança até a metade da quadra
    state = stepRailCursor(state, { lat: 0, lng: 0.0005 }, syntheticGraph, railIndex);
    expect(state.activeEdge?.t).toBeCloseTo(0.5, 1);

    // 2. Agora puxa lateralmente para o norte por 50 metros (além dos 25m de guia)
    const pointerOut = { lat: 0.00045, lng: 0.0005 };
    state = stepRailCursor(state, pointerOut, syntheticGraph, railIndex, { leashRadiusMeters: 25 });

    expect(state.status).toBe("BLOCKED_CURB");
    expect(state.blockedAttemptVector).not.toBeNull();
    expect(state.blockedAttemptVector?.reasonLabel).toBe("Fora da via");
    // t congela onde estava (0.5), não pula para frente nem se perde
    expect(state.activeEdge?.t).toBeCloseTo(0.5, 1);
  });

  it("bloqueia em BLOCKED_WRONG_WAY ao tentar entrar em contramão no cruzamento B", () => {
    let state = initRailCursor({ lat: 0, lng: 0 }, syntheticGraph);

    // Puxa em direção ao norte a partir de B (em direção a D, onde só existe D -> B)
    const pointerNorth = { lat: 0.0008, lng: 0.001 };
    state = stepRailCursor(state, pointerNorth, syntheticGraph, railIndex);

    expect(state.status).toBe("BLOCKED_WRONG_WAY");
    expect(state.activeEdge?.from).toBe("A");
    expect(state.activeEdge?.to).toBe("B");
    expect(state.activeEdge?.t).toBe(1);
    expect(state.blockedAttemptVector?.reasonLabel).toBe("Contramão");
    // Não avança para D nem cria curva
    expect(state.committedPath).toHaveLength(0);
  });

  it("bloqueia em BLOCKED_TURN quando a conversão for proibida em B", () => {
    let state = initRailCursor({ lat: 0, lng: 0 }, syntheticGraph);

    // Puxa em direção ao sul (E), proibido pela restrição turnRestrictions
    const pointerSouth = { lat: -0.0008, lng: 0.001 };
    state = stepRailCursor(state, pointerSouth, syntheticGraph, railIndex);

    expect(state.status).toBe("BLOCKED_TURN");
    expect(state.activeEdge?.from).toBe("A");
    expect(state.activeEdge?.to).toBe("B");
    expect(state.activeEdge?.t).toBe(1);
    expect(state.blockedAttemptVector?.reasonLabel).toBe("Conversão proibida");
  });

  it("avança para B -> C e empilha A -> B em committedPath ao seguir o fluxo permitido", () => {
    let state = initRailCursor({ lat: 0, lng: 0 }, syntheticGraph);

    // Puxa em direção a C (leste de B)
    const pointerEast = { lat: 0, lng: 0.0015 };
    state = stepRailCursor(state, pointerEast, syntheticGraph, railIndex);

    expect(state.status).toBe("ADVANCING");
    expect(state.committedPath).toHaveLength(1);
    expect(state.committedPath[0]).toEqual({
      from: "A",
      to: "B",
      wayId: 10,
      wayName: "Av Central",
      distanceMeters: 111,
    });
    expect(state.activeEdge?.from).toBe("B");
    expect(state.activeEdge?.to).toBe("C");
    expect(state.activeEdge?.t).toBeCloseTo(0.5, 1);
  });

  it("recolhe o caminho (RETRACTING) ao puxar o dedo de volta sobre a própria linha", () => {
    let state = initRailCursor({ lat: 0, lng: 0 }, syntheticGraph);

    // 1. Avança até o meio de B -> C
    state = stepRailCursor(state, { lat: 0, lng: 0.0015 }, syntheticGraph, railIndex);
    expect(state.committedPath).toHaveLength(1);
    expect(state.activeEdge?.from).toBe("B");

    // 2. Puxa de volta para o meio de A -> B
    state = stepRailCursor(state, { lat: 0, lng: 0.0005 }, syntheticGraph, railIndex);

    expect(state.status).toBe("RETRACTING");
    // Desempilhou A -> B de committedPath e voltou a ser o activeEdge
    expect(state.committedPath).toHaveLength(0);
    expect(state.activeEdge?.from).toBe("A");
    expect(state.activeEdge?.to).toBe("B");
    expect(state.activeEdge?.t).toBeCloseTo(0.5, 1);
  });

  describe("Detecção de intenção de conversão e tolerância de esquinas (cornering)", () => {
    // Grafo com cruzamento T:
    // A -> B (rua principal, oeste -> leste)
    // No nó B:
    // - Para o Norte: B -> C (rua permitida)
    // - Para o Sul: D -> B (contramão: mão única subindo para B, proibido descer de B para D)
    const tJunctionGraph: RoadGraph = {
      coords: new Map([
        ["A", { lat: 0, lng: 0 }],
        ["B", { lat: 0, lng: 0.001 }], // ~111m a leste
        ["C", { lat: 0.001, lng: 0.001 }], // ~111m ao norte de B (via permitida)
        ["D", { lat: -0.001, lng: 0.001 }], // ~111m ao sul de B (contramão vindo para B)
      ]),
      adj: new Map([
        ["A", [{ to: "B", weight: 111, wayName: "Rua Principal", wayId: 1 }]],
        ["B", [{ to: "C", weight: 111, wayName: "Rua Norte (Permitida)", wayId: 2 }]],
        ["C", []],
        ["D", [{ to: "B", weight: 111, wayName: "Rua Sul (Contramão)", wayId: 3 }]],
      ]),
    };

    const tJunctionIndex = createRailGraphIndex(tJunctionGraph);

    it("faz a transição suave para a rua permitida na esquina sem travar em BLOCKED_CURB", () => {
      let state = initRailCursor({ lat: 0, lng: 0 }, tJunctionGraph);

      // Usuário avança na Rua Principal até perto da esquina (proj.t ~ 0.85, a ~15m de B)
      // e puxa o dedo na diagonal para o Norte/Nordeste em direção à Rua Norte (C)
      const pointerCornerNorth = { lat: 0.00018, lng: 0.00095 };
      state = stepRailCursor(state, pointerCornerNorth, tJunctionGraph, tJunctionIndex);

      // Deve reconhecer a intenção do lado da rua permitida:
      // 1. Commita A -> B
      // 2. Transiciona para B -> C
      // 3. Status ADVANCING sem falso BLOCKED_CURB
      expect(state.status).toBe("ADVANCING");
      expect(state.committedPath).toHaveLength(1);
      expect(state.committedPath[0]?.from).toBe("A");
      expect(state.committedPath[0]?.to).toBe("B");
      expect(state.activeEdge?.from).toBe("B");
      expect(state.activeEdge?.to).toBe("C");
      expect(state.activeEdge?.wayName).toBe("Rua Norte (Permitida)");
      expect(state.blockedAttemptVector).toBeNull();
    });

    it("identifica e bloqueia contramão ao puxar para o lado proibido na esquina", () => {
      let state = initRailCursor({ lat: 0, lng: 0 }, tJunctionGraph);

      // Usuário está perto da esquina e puxa em direção ao Sul (D), que é contramão
      const pointerCornerSouth = { lat: -0.00018, lng: 0.00095 };
      state = stepRailCursor(state, pointerCornerSouth, tJunctionGraph, tJunctionIndex);

      expect(state.status).toBe("BLOCKED_WRONG_WAY");
      expect(state.blockedAttemptVector?.reasonLabel).toBe("Contramão");
      expect(state.activeEdge?.from).toBe("A");
      expect(state.activeEdge?.to).toBe("B");
      expect(state.committedPath).toHaveLength(0);
    });

    it("evaluates intersection candidates with cornering tolerance and quadrant lookahead", () => {
      // Cruzamento em 4 vias:
      // A -> B -> C (Leste, wayId 1)
      // B -> N (Norte, wayId 2)
      // B -> S (Sul, wayId 3)
      const crossGraph: RoadGraph = {
        coords: new Map([
          ["A", { lat: 0, lng: 0 }],
          ["B", { lat: 0, lng: 0.001 }],
          ["C", { lat: 0, lng: 0.002 }],
          ["N", { lat: 0.001, lng: 0.001 }],
          ["S", { lat: -0.001, lng: 0.001 }],
        ]),
        adj: new Map([
          ["A", [{ to: "B", weight: 111, wayName: "Rua Central", wayId: 1 }]],
          [
            "B",
            [
              { to: "C", weight: 111, wayName: "Rua Central", wayId: 1 },
              { to: "N", weight: 111, wayName: "Av Norte", wayId: 2 },
              { to: "S", weight: 111, wayName: "Av Sul", wayId: 3 },
            ],
          ],
          ["C", []],
          ["N", []],
          ["S", []],
        ]),
      };
      const crossIndex = createRailGraphIndex(crossGraph);

      let state = initRailCursor({ lat: 0, lng: 0 }, crossGraph);

      // Puxa diagonalmente para o Norte quando ainda está a ~40m de B (lat 0.0003, lng 0.0007)
      // O desvio lateral em relação a A->B é ~33m (maior que o leash normal de 25m),
      // mas como está a < 50m do nó e aponta para o quadrante Norte, deve fazer a transição para B -> N
      const pointerDiagonalNorth = { lat: 0.0003, lng: 0.0007 };
      state = stepRailCursor(state, pointerDiagonalNorth, crossGraph, crossIndex, { leashRadiusMeters: 25 });

      expect(state.status).toBe("ADVANCING");
      expect(state.committedPath).toHaveLength(1);
      expect(state.committedPath[0]?.from).toBe("A");
      expect(state.committedPath[0]?.to).toBe("B");
      expect(state.activeEdge?.from).toBe("B");
      expect(state.activeEdge?.to).toBe("N");
      expect(state.activeEdge?.wayName).toBe("Av Norte");
    });

    it("resumes rail cursor from existing checkpoint and committed history", () => {
      // Retomada a partir de uma parada salva no meio de B -> C
      const existingHistory = [
        {
          from: "A" as const,
          to: "B" as const,
          wayId: 10,
          wayName: "Av Central",
          distanceMeters: 111,
        },
      ];

      const checkpointAnchor = { lat: 0, lng: 0.0015 }; // Ponto no meio de B -> C

      const state = initRailCursor(checkpointAnchor, syntheticGraph, {
        startAnchor: checkpointAnchor,
        committedHistory: existingHistory,
      });

      expect(state.committedPath).toHaveLength(1);
      expect(state.committedPath[0]?.from).toBe("A");
      expect(state.committedPath[0]?.to).toBe("B");
      expect(state.activeEdge?.from).toBe("B");
      expect(state.activeEdge?.to).toBe("C");
      expect(state.activeEdge?.point.lng).toBeCloseTo(0.0015, 4);

      // Ao avançar a partir daqui, estende a rota preservando a história
      const pointerAhead = { lat: 0, lng: 0.0018 };
      const nextState = stepRailCursor(state, pointerAhead, syntheticGraph, railIndex);
      expect(nextState.status).toBe("ADVANCING");
      expect(nextState.committedPath).toHaveLength(1);
      expect(nextState.activeEdge?.from).toBe("B");
      expect(nextState.activeEdge?.to).toBe("C");
      expect(nextState.activeEdge?.t).toBeGreaterThan(0.5);
    });

    it("does not block wrong way when valid outgoing alternative matches pull quadrant", () => {
      // Cenário com rua permitida e contramão no mesmo quadrante Norte:
      // A -> B
      // No nó B:
      // - Norte exato: W -> B (contramão vindo do Norte para B)
      // - Nordeste (~45°): B -> NE (permitida)
      const forkGraph: RoadGraph = {
        coords: new Map([
          ["A", { lat: 0, lng: 0 }],
          ["B", { lat: 0, lng: 0.001 }],
          ["W", { lat: 0.001, lng: 0.001 }], // Mão única W -> B (Norte exato)
          ["NE", { lat: 0.0008, lng: 0.0018 }], // Saída permitida B -> NE (Nordeste)
        ]),
        adj: new Map([
          ["A", [{ to: "B", weight: 111, wayName: "Rua Principal", wayId: 1 }]],
          ["B", [{ to: "NE", weight: 111, wayName: "Av Diagonal", wayId: 2 }]],
          ["W", [{ to: "B", weight: 111, wayName: "Rua Contramão", wayId: 3 }]],
          ["NE", []],
        ]),
      };
      const forkIndex = createRailGraphIndex(forkGraph);

      let state = initRailCursor({ lat: 0, lng: 0 }, forkGraph);

      // Puxa em direção ao quadrante Norte/Nordeste
      const pointerNE = { lat: 0.0004, lng: 0.0013 };
      state = stepRailCursor(state, pointerNE, forkGraph, forkIndex);

      // Não deve cair falsamente em BLOCKED_WRONG_WAY porque há via permitida (B -> NE) compatível
      expect(state.status).toBe("ADVANCING");
      expect(state.activeEdge?.from).toBe("B");
      expect(state.activeEdge?.to).toBe("NE");
      expect(state.activeEdge?.wayName).toBe("Av Diagonal");
    });
  });
});

// Keep the pointer ~6.7 m inside the corner, closer to the exit street than the approach.
// A single-step turn test misses the following frame incorrectly popping the approach.
describe("gestureRail · continuous intersection gestures", () => {
  const junction = (direction: number, cross = false): RoadGraph => ({
    coords: new Map([
      ["A", { lat: 0, lng: 0 }],
      ["B", { lat: 0, lng: 0.001 }],
      ["C", { lat: direction * 0.001, lng: 0.001 }],
      ["E", { lat: 0, lng: 0.002 }],
      ["X", { lat: direction * 0.0001, lng: 0.00093 }],
      ["Y", { lat: direction * 0.001, lng: 0.00093 }],
    ]),
    adj: new Map([
      ["A", [{ to: "B", weight: 111, wayId: 1, wayName: "Approach" }]],
      ["B", [{ to: "C", weight: 111, wayId: 2, wayName: "Exit" }, ...(cross ? [{ to: "E", weight: 111, wayId: 1, wayName: "Approach" }] : [])]],
      ["C", []],
      ["E", []],
      ["X", [{ to: "Y", weight: 100, wayId: 3, wayName: "Parallel" }]],
      ["Y", []],
    ]),
  });

  it.each([
    [1, false],
    [-1, false],
    [1, true],
    [-1, true],
  ] as const)("continues a permitted turn without alternating retraction (direction=%s, cross=%s)", (direction, cross) => {
    const graph = junction(direction, cross);
    const index = createRailGraphIndex(graph);
    let state = initRailCursor({ lat: 0, lng: 0.0005 }, graph);
    for (const distance of [0.0001, 0.0002, 0.0003, 0.0004, 0.0005, 0.0006]) {
      state = stepRailCursor(state, { lat: direction * distance, lng: 0.00094 }, graph, index);
      expect(state.status).toBe("ADVANCING");
      expect(state.activeEdge).toMatchObject({ from: "B", to: "C" });
      expect(state.committedPath.map(({ from, to }) => [from, to])).toEqual([["A", "B"]]);
      expect(state.startAnchor).toEqual({ lat: 0, lng: 0.0005 });
      expect(state.committedPath[0]!.distanceMeters).toBe(56);
    }
  });

  it.each([{ samples: [0.0001, 0.0002, 0.0003, 0.0004, 0.0005, 0.0006] }, { samples: [0.0001, 0.0006] }])("dense and sparse samples stay on the same connected exit ($samples)", ({ samples }) => {
    const graph = junction(1, true);
    const index = createRailGraphIndex(graph);
    let state = initRailCursor({ lat: 0, lng: 0.0005 }, graph);
    for (const lat of samples) state = stepRailCursor(state, { lat, lng: 0.00094 }, graph, index);
    expect(state.status).toBe("ADVANCING");
    expect(state.activeEdge).toMatchObject({ from: "B", to: "C" });
    expect(state.activeEdge!.t).toBeCloseTo(0.6);
    expect(state.committedPath.map(({ from, to }) => [from, to])).toEqual([["A", "B"]]);
  });

  it.each([1, -1])("recognizes an exit reached in one sparse event, including lateral offset (direction=%s)", (direction) => {
    const graph = junction(direction, true);
    const index = createRailGraphIndex(graph);
    for (const lng of [0.00085, 0.00094, 0.00099, 0.001]) {
      const state = stepRailCursor(initRailCursor({ lat: 0, lng: 0.0005 }, graph), { lat: direction * 0.0006, lng }, graph, index);
      expect(state.status).toBe("ADVANCING");
      expect(state.activeEdge).toMatchObject({ from: "B", to: "C" });
      expect(state.activeEdge!.t).toBeCloseTo(0.6);
      expect(state.committedPath.map(({ from, to }) => [from, to])).toEqual([["A", "B"]]);
    }
  });

  it("does not widen the leash or jump to a disconnected exit for a sparse event", () => {
    const graph = junction(1);
    const pointer = { lat: 0.0006, lng: 0.0008 }; // ~22 m from the exit, beyond the configured 10 m leash.
    let state = stepRailCursor(initRailCursor({ lat: 0, lng: 0.0005 }, graph), pointer, graph, createRailGraphIndex(graph), { leashRadiusMeters: 10 });
    expect(state.status).toBe("BLOCKED_CURB");
    expect(state.committedPath).toEqual([]);
    graph.adj.set("B", []);
    state = stepRailCursor(initRailCursor({ lat: 0, lng: 0.0005 }, graph), { lat: 0.0006, lng: 0.001 }, graph, createRailGraphIndex(graph));
    expect(state.activeEdge).toMatchObject({ from: "A", to: "B" });
    expect(state.committedPath).toEqual([]);
  });

  it.each(["wrong-way", "turn", "access"] as const)("keeps a prohibited exit blocked when one event skips the corner (%s)", (restriction) => {
    const graph = junction(1, true);
    if (restriction === "wrong-way") {
      graph.adj.set(
        "B",
        graph.adj.get("B")!.filter((edge) => edge.to !== "C")
      );
      graph.adj.set("C", [{ to: "B", weight: 111, wayId: 2, wayName: "Exit" }]);
    } else if (restriction === "turn") {
      graph.turnRestrictions = { byNode: new Map([["B", [{ fromWay: 1, toWay: 2, only: false }]]]), byViaWay: new Map() };
    } else graph.adj.get("B")![0]!.noMotorVehicle = true;
    const state = stepRailCursor(initRailCursor({ lat: 0, lng: 0.0005 }, graph), { lat: 0.0006, lng: 0.00094 }, graph, createRailGraphIndex(graph));
    expect(state.status).toBe(restriction === "wrong-way" ? "BLOCKED_WRONG_WAY" : restriction === "turn" ? "BLOCKED_TURN" : "BLOCKED_NO_MOTOR_VEHICLE");
    expect(state.activeEdge).toMatchObject({ from: "A", to: "B" });
    expect(state.committedPath).toEqual([]);
  });

  it("still retracts when the pointer returns closer to the approach", () => {
    const graph = junction(1);
    const index = createRailGraphIndex(graph);
    let state = initRailCursor({ lat: 0, lng: 0.0005 }, graph);
    state = stepRailCursor(state, { lat: 0.0003, lng: 0.00094 }, graph, index);
    state = stepRailCursor(state, { lat: 0.00002, lng: 0.0007 }, graph, index);
    expect(state.status).toBe("RETRACTING");
    expect(state.activeEdge).toMatchObject({ from: "A", to: "B" });
    expect(state.committedPath).toEqual([]);
  });

  it.each(["wrong-way", "turn", "access"] as const)("does not make the prohibited exit eligible (%s)", (restriction) => {
    const graph = junction(1, true);
    if (restriction === "wrong-way") {
      graph.adj.set(
        "B",
        graph.adj.get("B")!.filter((edge) => edge.to !== "C")
      );
      graph.adj.set("C", [{ to: "B", weight: 111, wayId: 2, wayName: "Exit" }]);
    } else if (restriction === "turn") {
      graph.turnRestrictions = { byNode: new Map([["B", [{ fromWay: 1, toWay: 2, only: false }]]]), byViaWay: new Map() };
    } else graph.adj.get("B")![0]!.noMotorVehicle = true;
    const index = createRailGraphIndex(graph);
    let state = initRailCursor({ lat: 0, lng: 0.0005 }, graph);
    for (const distance of [0.0001, 0.0002, 0.0004]) {
      state = stepRailCursor(state, { lat: distance, lng: 0.00094 }, graph, index);
      const blocked = restriction === "wrong-way" ? "BLOCKED_WRONG_WAY" : restriction === "turn" ? "BLOCKED_TURN" : "BLOCKED_NO_MOTOR_VEHICLE";
      // A blocked attempt clamps to the junction; later samples may retract on the approach.
      // Neither feedback is allowed to commit a prohibited transition.
      if (distance === 0.0001) expect(state.status).toBe(blocked);
      else expect([blocked, "RETRACTING"]).toContain(state.status);
      expect(state.committedPath).toEqual([]);
      expect(state.activeEdge).toMatchObject({ from: "A", to: "B" });
    }
  });

  it("crosses short consecutive straight segments within the existing hop budget", () => {
    const graph: RoadGraph = { coords: new Map(), adj: new Map() };
    for (let i = 0; i < 5; i++) {
      graph.coords.set(String(i), { lat: 0, lng: i * 0.0001 });
      graph.adj.set(String(i), i < 4 ? [{ to: String(i + 1), weight: 11, wayId: 1, wayName: "Straight" }] : []);
    }
    const index = createRailGraphIndex(graph);
    let state = initRailCursor({ lat: 0, lng: 0.00001 }, graph);
    for (const lng of [0.00004, 0.00018, 0.00036]) state = stepRailCursor(state, { lat: 0.000005, lng }, graph, index);
    expect(state.status).toBe("ADVANCING");
    expect(state.activeEdge).toMatchObject({ from: "3", to: "4" });
    expect(state.committedPath.map(({ from, to }) => [from, to])).toEqual([
      ["0", "1"],
      ["1", "2"],
      ["2", "3"],
    ]);
  });
});

describe("gestureRail · junction geometry independent of segment percentage", () => {
  const degree = 1 / 111195;
  const junction = (length: number, direction: number): RoadGraph => ({
    coords: new Map([
      ["A", { lat: 0, lng: 0 }],
      ["B", { lat: 0, lng: length * degree }],
      ["C", { lat: direction * 100 * degree, lng: length * degree }],
    ]),
    adj: new Map([
      ["A", [{ to: "B", weight: length, wayId: 1, wayName: "Approach" }]],
      ["B", [{ to: "C", weight: 100, wayId: 2, wayName: "Exit" }]],
      ["C", []],
    ]),
  });
  const cases = [10, 20, 50, 100, 200].flatMap((length) => [1, -1].flatMap((direction) => [1, 3, 6].map((offset) => ({ length, direction, offset }))));

  it.each(cases)("takes the connected exit: $length m approach, $offset m offset, direction $direction", ({ length, direction, offset }) => {
    const graph = junction(length, direction);
    const index = createRailGraphIndex(graph);
    let state = initRailCursor({ lat: 0, lng: 0 }, graph);
    for (const progress of [10, 20, 30]) {
      state = stepRailCursor(state, { lat: direction * progress * degree, lng: (length - offset) * degree }, graph, index);
      expect(state.status).toBe("ADVANCING");
      expect(state.activeEdge).toMatchObject({ from: "B", to: "C" });
      expect(state.activeEdge!.t).toBeCloseTo(progress / 100);
      expect(state.committedPath.map(({ from, to }) => [from, to])).toEqual([["A", "B"]]);
    }
  });

  it.each([1, -1])("turns near a partial start and retracts no farther than that start (direction=%s)", (direction) => {
    const graph = junction(10, direction);
    const index = createRailGraphIndex(graph);
    const anchor = { lat: 0, lng: 9 * degree };
    let state = initRailCursor(anchor, graph);
    state = stepRailCursor(state, { lat: direction * 10 * degree, lng: 4 * degree }, graph, index);
    expect(state.activeEdge).toMatchObject({ from: "B", to: "C" });
    expect(state.committedPath[0]!.distanceMeters).toBe(1);
    state = stepRailCursor(state, { lat: 0, lng: 0 }, graph, index);
    expect(state.committedPath).toEqual([]);
    expect(state.activeEdge).toMatchObject({ from: "A", to: "B" });
    expect(state.activeEdge!.t).toBeCloseTo(0.9);
    expect(state.activeEdge!.point.lat).toBeCloseTo(anchor.lat);
    expect(state.activeEdge!.point.lng).toBeCloseTo(anchor.lng);
  });

  it("does not jump to a nearby return lane connected only at the distant end", () => {
    const graph: RoadGraph = {
      coords: new Map([
        ["A", { lat: 0, lng: 0 }],
        ["B", { lat: 0, lng: 1000 * degree }],
        ["C", { lat: 20 * degree, lng: 0 }],
      ]),
      adj: new Map([
        ["A", [{ to: "B", weight: 1000, wayId: 1, wayName: "Approach" }]],
        ["B", [{ to: "C", weight: 1000, wayId: 2, wayName: "Return" }]],
        ["C", []],
      ]),
    };
    let state = initRailCursor({ lat: 0, lng: 500 * degree }, graph);
    state = stepRailCursor(state, { lat: 20 * degree, lng: 500 * degree }, graph, createRailGraphIndex(graph));
    expect(state.committedPath).toEqual([]);
    expect(state.activeEdge).toMatchObject({ from: "A", to: "B" });
  });

  it.each(["wrong-way", "turn", "access"] as const)("does not enter a prohibited short exit (%s)", (restriction) => {
    const graph = junction(10, 1);
    if (restriction === "wrong-way") {
      graph.adj.set("B", []);
      graph.adj.set("C", [{ to: "B", weight: 100, wayId: 2, wayName: "Exit" }]);
    } else if (restriction === "turn") graph.turnRestrictions = { byNode: new Map([["B", [{ fromWay: 1, toWay: 2, only: false }]]]), byViaWay: new Map() };
    else graph.adj.get("B")![0]!.noMotorVehicle = true;
    const index = createRailGraphIndex(graph);
    let state = initRailCursor({ lat: 0, lng: 0 }, graph);
    for (const progress of [10, 20, 30]) {
      state = stepRailCursor(state, { lat: progress * degree, lng: 4 * degree }, graph, index);
      expect(state.activeEdge).toMatchObject({ from: "A", to: "B" });
      expect(state.committedPath).toEqual([]);
      expect(state.status).toBe(restriction === "wrong-way" ? "BLOCKED_WRONG_WAY" : restriction === "turn" ? "BLOCKED_TURN" : "BLOCKED_NO_MOTOR_VEHICLE");
    }
  });

  it("respects the hop budget and continues a sparse event on the following call", () => {
    const graph: RoadGraph = { coords: new Map(), adj: new Map() };
    for (let i = 0; i < 7; i++) {
      graph.coords.set(String(i), { lat: 0, lng: i * 100 * degree });
      graph.adj.set(String(i), i < 6 ? [{ to: String(i + 1), weight: 100, wayId: 1, wayName: "Straight" }] : []);
    }
    const index = createRailGraphIndex(graph);
    const pointer = { lat: 0, lng: 550 * degree };
    let state = stepRailCursor(initRailCursor({ lat: 0, lng: 0 }, graph), pointer, graph, index, { maxHopsPerFrame: 2 });
    expect(state.committedPath).toHaveLength(2);
    state = stepRailCursor(state, pointer, graph, index, { maxHopsPerFrame: 2 });
    expect(state.committedPath).toHaveLength(4);
    state = stepRailCursor(state, pointer, graph, index, { maxHopsPerFrame: 2 });
    expect(state.committedPath.map(({ from, to }) => [from, to])).toEqual([
      ["0", "1"],
      ["1", "2"],
      ["2", "3"],
      ["3", "4"],
      ["4", "5"],
    ]);
    expect(state.activeEdge).toMatchObject({ from: "5", to: "6" });
    expect(state.activeEdge!.t).toBeCloseTo(0.5);
  });
});

it.each([25, 35].flatMap((leash) => [1, -1].map((direction) => ({ leash, direction }))))(
  "keeps an acquired exit stable while held in its existing corner margin ($leash m, direction $direction)",
  ({ leash, direction }) => {
    const lat = -22.985,
      lng = -43.205,
      dy = 1 / 111195,
      dx = dy / Math.cos((lat * Math.PI) / 180);
    const graph: RoadGraph = {
      coords: new Map([
        ["A", { lat, lng }],
        ["B", { lat, lng: lng + 100 * dx }],
        ["C", { lat: lat + direction * 100 * dy, lng: lng + 100 * dx }],
      ]),
      adj: new Map([
        ["A", [{ to: "B", weight: 100, wayId: 1, wayName: "Approach" }]],
        ["B", [{ to: "C", weight: 100, wayId: 2, wayName: "Exit" }]],
        ["C", []],
      ]),
    };
    const index = createRailGraphIndex(graph);
    let state = initRailCursor({ lat, lng }, graph);
    const pointer = { lat: lat + direction * leash * 1.3 * dy, lng: lng + (100 - leash * 1.3) * dx };
    for (let frame = 0; frame < 6; frame++) {
      state = stepRailCursor(state, pointer, graph, index, { leashRadiusMeters: leash });
      expect(state.status).toBe("ADVANCING");
      expect(state.activeEdge).toMatchObject({ from: "B", to: "C" });
      expect(state.committedPath.map(({ from, to }) => [from, to])).toEqual([["A", "B"]]);
    }
    state = stepRailCursor(state, { lat, lng: lng + 70 * dx }, graph, index, { leashRadiusMeters: leash });
    expect(state.status).toBe("RETRACTING");
    expect(state.activeEdge).toMatchObject({ from: "A", to: "B" });
  }
);

it("does not extend the corner margin to the middle of the exit street", () => {
  const degree = 1 / 111195;
  const graph: RoadGraph = {
    coords: new Map([
      ["A", { lat: 0, lng: 0 }],
      ["B", { lat: 0, lng: 100 * degree }],
      ["C", { lat: 100 * degree, lng: 100 * degree }],
    ]),
    adj: new Map([
      ["A", [{ to: "B", weight: 100, wayId: 1, wayName: "Approach" }]],
      ["B", [{ to: "C", weight: 100, wayId: 2, wayName: "Exit" }]],
      ["C", []],
    ]),
  };
  const index = createRailGraphIndex(graph);
  let state = initRailCursor({ lat: 0, lng: 0 }, graph);
  state = stepRailCursor(state, { lat: 10 * degree, lng: 94 * degree }, graph, index);
  expect(state.activeEdge).toMatchObject({ from: "B", to: "C" });
  state = stepRailCursor(state, { lat: 70 * degree, lng: 60 * degree }, graph, index);
  expect(state.status).toBe("BLOCKED_CURB");
  expect(state.activeEdge).toMatchObject({ from: "B", to: "C" });
});

describe("gestureRail · magnetic entrance recovery after a blocked attempt", () => {
  const lat = -22.985,
    lng = -43.205,
    dy = 1 / 111195,
    dx = dy / Math.cos((lat * Math.PI) / 180);
  const fixture = (connector: number, rotation = 0) => {
    const world = (x: number, y: number) => {
      const axes = [
        [x, y],
        [-y, x],
        [-x, -y],
        [y, -x],
      ][rotation]!;
      return { lat: lat + axes[1]! * dy, lng: lng + axes[0]! * dx };
    };
    const graph: RoadGraph = {
      coords: new Map([
        ["A", world(-100, 0)],
        ["B", world(0, 0)],
        ["C", world(connector, 0)],
        ["D", world(connector, 100)],
        ["F", world(0, 10)],
        ["E", world(100, 0)],
      ]),
      adj: new Map([
        ["A", [{ to: "B", weight: 100, wayId: 1, wayName: "Approach" }]],
        [
          "B",
          [
            { to: "C", weight: connector, wayId: 1, wayName: "Entrance" },
            { to: "F", weight: 10, wayId: 3, wayName: "Sidewalk", highway: "footway", noMotorVehicle: true },
          ],
        ],
        ["C", [{ to: "D", weight: 100, wayId: 2, wayName: "Road" }]],
        ["D", []],
        ["F", []],
        ["E", []],
      ]),
    };
    return { graph, world };
  };

  it.each([1, 5, 10].flatMap((connector) => [0, 1, 2, 3].map((rotation) => ({ connector, rotation }))))(
    "recovers from curb into the intended road without retreat: $connector m connector, rotation $rotation",
    ({ connector, rotation }) => {
      const { graph, world } = fixture(connector, rotation);
      const index = createRailGraphIndex(graph);
      let state = initRailCursor(world(-50, 0), graph);
      state = stepRailCursor(state, world(80, 100), graph, index);
      expect(state.status).toBe("BLOCKED_CURB");
      state = stepRailCursor(state, world(0, 0), graph, index);
      expect(state.blockedAttemptVector).toBeNull();
      for (const y of [20, 25, 30]) {
        state = stepRailCursor(state, world(connector, y), graph, index);
        expect(state.status).toBe("ADVANCING");
        expect(state.blockedAttemptVector).toBeNull();
        expect(state.activeEdge).toMatchObject({ from: "C", to: "D" });
        expect(state.committedPath.map(({ from, to }) => [from, to])).toEqual([
          ["A", "B"],
          ["B", "C"],
        ]);
      }
    }
  );

  it.each([1, 5, 10])("funnels onto the road without requiring a hit on the %s m connector", (connector) => {
    const { graph, world } = fixture(connector);
    const index = createRailGraphIndex(graph);
    let state = initRailCursor(world(-50, 0), graph);
    state = stepRailCursor(state, world(80, 100), graph, index);
    state = stepRailCursor(state, world(0, 20), graph, index);
    expect(state.status).toBe("ADVANCING");
    expect(state.blockedAttemptVector).toBeNull();
    expect(state.activeEdge).toMatchObject({ from: "C", to: "D" });
    expect(state.activeEdge!.point.lng).toBeCloseTo(world(connector, 20).lng, 7);
    expect(state.activeEdge!.point.lat).toBeCloseTo(world(connector, 20).lat, 7);
    expect(state.committedPath.some((edge) => edge.to === "F")).toBe(false);
  });

  it.each(["turn", "access", "wrong-way"] as const)("does not bypass an intermediate %s restriction, and accepts another valid direction immediately", (restriction) => {
    const { graph, world } = fixture(1);
    if (restriction === "turn") graph.turnRestrictions = { byNode: new Map([["C", [{ fromWay: 1, toWay: 2, only: false }]]]), byViaWay: new Map() };
    else if (restriction === "access") graph.adj.get("C")![0]!.noMotorVehicle = true;
    else {
      graph.adj.set("C", []);
      graph.adj.set("D", [{ to: "C", weight: 100, wayId: 2, wayName: "Road" }]);
    }
    graph.adj.get("B")!.push({ to: "E", weight: 100, wayId: 4, wayName: "Alternative" });
    const index = createRailGraphIndex(graph);
    let state = initRailCursor(world(-50, 0), graph);
    state = stepRailCursor(state, world(0, 20), graph, index);
    expect(state.status.startsWith("BLOCKED")).toBe(true);
    expect(state.committedPath.some((edge) => edge.to === "D" || edge.to === "F")).toBe(false);
    expect(state.activeEdge!.to).not.toBe("D");
    state = stepRailCursor(state, world(20, 0), graph, index);
    expect(state.status).toBe("ADVANCING");
    expect(state.blockedAttemptVector).toBeNull();
    expect(state.activeEdge).toMatchObject({ from: "B", to: "E" });
  });

  it("considers the road beyond consecutive short connectors without revisiting the entire graph", () => {
    const { graph, world } = fixture(1);
    graph.coords.set("C2", world(2, 0));
    graph.adj.set("C", [{ to: "C2", weight: 1, wayId: 1, wayName: "Entrance" }]);
    graph.adj.set("C2", [{ to: "D", weight: 100, wayId: 2, wayName: "Road" }]);
    graph.coords.set("D", world(2, 100));
    const index = createRailGraphIndex(graph);
    let state = initRailCursor(world(-50, 0), graph);
    // A step is local; these whole-graph operations are only needed at initialization.
    graph.adj.entries = () => {
      throw new Error("Unexpected global graph scan");
    };
    graph.coords.entries = () => {
      throw new Error("Unexpected global coordinate scan");
    };
    state = stepRailCursor(state, world(0, 20), graph, index);
    expect(state.status).toBe("ADVANCING");
    expect(state.activeEdge).toMatchObject({ from: "C2", to: "D" });
    expect(state.committedPath.map(({ from, to }) => [from, to])).toEqual([
      ["A", "B"],
      ["B", "C"],
      ["C", "C2"],
    ]);
  });

  it("does not follow short connector cycles as an automatic detour", () => {
    const { graph, world } = fixture(1);
    graph.coords.set("X", world(1, 1));
    graph.adj.set("C", [{ to: "X", weight: 1, wayId: 1, wayName: "Entrance" }]);
    graph.adj.set("X", [{ to: "B", weight: 2, wayId: 1, wayName: "Entrance" }]);
    const index = createRailGraphIndex(graph);
    let state = initRailCursor(world(-50, 0), graph);
    state = stepRailCursor(state, world(0, 80), graph, index);
    expect(state.committedPath.some((edge) => edge.to === "F")).toBe(false);
    expect(state.committedPath.length).toBeLessThanOrEqual(1);
    expect(state.status.startsWith("BLOCKED")).toBe(true);
  });
});
