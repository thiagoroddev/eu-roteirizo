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
