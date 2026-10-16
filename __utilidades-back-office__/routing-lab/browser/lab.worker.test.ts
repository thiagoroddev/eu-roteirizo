import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { handleWorkerMessage, setPostMessageForTest } from "./lab.worker";
import { isValidWorkerRequest, type LabWorkerRequest, type LabWorkerResponse } from "./workerProtocol";
import { createIndividualScenario } from "../core/scenario";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { RecipeSnapshot } from "../core/recipe";
import { DEFAULT_INDIVIDUAL_CAPABILITIES } from "../core/capabilities";
import { at, blockGraph } from "../core/__fixtures__/blockGraph";
import { fakeValhallaFetch } from "../providers/__fixtures__/fakeValhalla";
import { haversine } from "../../../src/utils/routing/geo";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { computeRoadGraphFingerprint } from "../core/manifest";
import { clearStoredTrafficSignals, getStoredTrafficSignals, putStoredTrafficSignals } from "./trafficSignalsStore";

describe("browser/lab.worker.ts - Web Worker do Laboratório", () => {
  const responses: LabWorkerResponse[] = [];

  beforeEach(() => {
    responses.length = 0;
    setPostMessageForTest((res) => responses.push(res));
  });

  afterEach(() => {
    setPostMessageForTest(null);
  });

  // Critério 6: despacho usa parâmetros recebidos em vez do preset do registry
  it("despacho usa parâmetros recebidos em vez do preset do registry", async () => {
    const scenario = createIndividualScenario({
      id: "scen_worker_params",
      title: "Cenário de Teste Worker",
      deliveries: [
        { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }] },
        { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "k2" }] },
      ],
    });

    const customSnapshot: RecipeSnapshot = {
      id: "nearest-neighbor-road-v1-custom",
      templateId: "nearest-neighbor-road-v1",
      name: "NN Customizado do Usuário",
      description: "Receita com override de parâmetros da bancada",
      revision: 2,
      groupingMode: "none",
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {
        multiStart: true,
        candidateLimit: 42,
        customOverriddenWeight: 9.99,
      },
    };

    const request: LabWorkerRequest = {
      type: "START_RUN",
      payload: {
        runId: "run_worker_custom_params",
        scenario,
        roadGraphFingerprint: "hash_test",
        customRecipes: [customSnapshot],
        formula: PRESET_VEHICLE_DISTANCE,
      },
    };

    await handleWorkerMessage(request);

    // O worker deve ter iniciado e completado a rodada
    const runStarted = responses.find((r) => r.type === "RUN_STARTED");
    const completed = responses.find((r) => r.type === "RUN_COMPLETED");

    expect(runStarted).toBeDefined();
    expect(completed).toBeDefined();

    if (completed && completed.type === "RUN_COMPLETED") {
      expect(completed.manifest.attempts).toHaveLength(1);
      const attempt = completed.manifest.attempts[0];
      expect(attempt.recipeId).toBe("nearest-neighbor-road-v1-custom");
      expect(attempt.recipeName).toBe("NN Customizado do Usuário");
      expect(attempt.status).toBe("completed");

      // Comprova que os parâmetros customizados recebidos foram preservados e utilizados
      expect(attempt.recipeSnapshot?.parameters.candidateLimit).toBe(42);
      expect(attempt.recipeSnapshot?.parameters.customOverriddenWeight).toBe(9.99);
      expect(attempt.recipeSnapshot?.parameters.multiStart).toBe(true);
    }
  });

  it("emite RUN_CANCELLED quando rodada é cancelada cooperativamente", async () => {
    const scenario = createIndividualScenario({
      id: "scen_worker_cancel",
      title: "Cenário Cancelamento",
      deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }] }],
    });

    const abortController = new AbortController();
    abortController.abort("Cancelamento antecipado de teste");

    const request: LabWorkerRequest = {
      type: "START_RUN",
      payload: {
        runId: "run_worker_cancel_test",
        scenario,
        roadGraphFingerprint: "hash_test",
        recipeIds: ["nearest-neighbor-road-v1"],
        formula: PRESET_VEHICLE_DISTANCE,
        budget: {
          abortSignal: abortController.signal,
        },
      },
    };

    await handleWorkerMessage(request);

    const cancelled = responses.find((r) => r.type === "RUN_CANCELLED");
    expect(cancelled).toBeDefined();
    if (cancelled && cancelled.type === "RUN_CANCELLED") {
      expect(cancelled.manifest.status).toBe("cancelled");
      expect(cancelled.manifest.winningAttemptId).toBeNull();
    }
  });

  it("ignora receitas customizadas que não foram selecionadas em recipeIds", async () => {
    const scenario = createIndividualScenario({
      id: "scen_worker_filter",
      title: "Cenário Filtro",
      deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }] }],
    });

    const custom1: RecipeSnapshot = {
      id: "custom-selected",
      templateId: "nearest-neighbor-road-v1",
      name: "Custom Selecionada",
      description: "Deve rodar",
      revision: 1,
      groupingMode: "none",
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
    };

    const custom2: RecipeSnapshot = {
      id: "custom-unselected",
      templateId: "nearest-neighbor-road-v1",
      name: "Custom Desmarcada",
      description: "Não deve rodar",
      revision: 1,
      groupingMode: "none",
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
    };

    const request: LabWorkerRequest = {
      type: "START_RUN",
      payload: {
        runId: "run_worker_filter_test",
        scenario,
        roadGraphFingerprint: "hash_test",
        customRecipes: [custom1, custom2],
        recipeIds: ["custom-selected"], // Apenas custom1 está selecionada!
        formula: PRESET_VEHICLE_DISTANCE,
      },
    };

    await handleWorkerMessage(request);

    const completed = responses.find((r) => r.type === "RUN_COMPLETED");
    expect(completed).toBeDefined();
    if (completed && completed.type === "RUN_COMPLETED") {
      // Deve ter executado estritamente 1 receita (apenas a selecionada)
      expect(completed.manifest.attempts).toHaveLength(1);
      expect(completed.manifest.attempts[0].recipeId).toBe("custom-selected");
    }
  });
});

describe("browser/lab.worker.ts - referência avaliada e velocidades da bancada (TASK-BG-032)", () => {
  const responses: LabWorkerResponse[] = [];
  beforeEach(() => {
    responses.length = 0;
    setPostMessageForTest((res) => responses.push(res));
  });
  afterEach(() => {
    setPostMessageForTest(null);
  });

  const scenario = createIndividualScenario({
    id: "scen_worker_reference",
    title: "Referência no Worker",
    deliveries: [
      { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }] },
      { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "k2" }] },
    ],
  });
  const [d1, d2] = scenario.importedOrder;
  const reference = {
    routeName: "Humano",
    stops: [{ id: "h", anchor: { position: { lat: -22.955, lng: -43.195 } }, deliveryIds: [d1, d2], packageCount: 2, kind: "grouped" as const }],
    sequence: [d1, d2],
    coverage: { plannedDeliveryIds: [d1, d2], unplannedDeliveryIds: [], isComplete: true, isPartial: false, isEmpty: false, universeDeliveryCount: 2, plannedDeliveryCount: 2, unknownUniverse: false },
  };

  it("referencia avulsa com valhalla usa o tracado", async () => {
    // TASK-BG-040: a avaliação avulsa da referência traça os circuitos das paradas humanas antes de avaliar.
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fakeValhallaFetch({ detour: 1.5 }) as unknown as typeof fetch;
    try {
      await handleWorkerMessage({
        type: "EVALUATE_REFERENCE",
        payload: { requestId: "ref_tracado", scenario, reference, roadGraphFingerprint: "valhalla:local", formula: PRESET_MODELED_TIME, routingEngine: "valhalla" },
      });
      const response = responses.find((r) => r.type === "REFERENCE_EVALUATED" && r.requestId === "ref_tracado");
      expect(response?.type).toBe("REFERENCE_EVALUATED");
      if (response?.type === "REFERENCE_EVALUATED") {
        const segments = response.attempt.stopMetrics![0].walkSegments!.filter((s) => s.distanceMeters > 0);
        expect(segments.length).toBeGreaterThan(0);
        for (const segment of segments) {
          expect(segment.path.length).toBe(3);
          expect(segment.streetNames).toEqual(["Rua do Traçado"]);
          expect(segment.evidence.reason).toBe("valhalla-route");
        }
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("START_RUN prepara as mesmas coordenadas únicas, incluindo extremos e referência", async () => {
    const originalFetch = globalThis.fetch;
    const fetchMock = fakeValhallaFetch();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const endpoints = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -22.94, lng: -43.18 } },
      end: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -22.97, lng: -43.21 } },
    };
    try {
      await handleWorkerMessage({
        type: "START_RUN",
        payload: {
          runId: "worker_provider_prep_reference",
          scenario,
          reference,
          roadGraphFingerprint: "valhalla:local",
          recipeIds: ["imported-order-individual"],
          formula: PRESET_MODELED_TIME,
          routingEngine: "valhalla",
          endpoints,
          assumptions: { valhallaAdvanced: { auto: { top_speed: 54 }, pedestrian: { walking_speed: 4.2 } } },
        },
      });

      const matrixBodies = fetchMock.mock.calls
        .filter(([url]) => url.includes("/sources_to_targets"))
        .map(
          ([, init]) =>
            JSON.parse(init?.body ?? "{}") as {
              costing: string;
              costing_options?: { auto?: { top_speed?: number }; pedestrian?: { walking_speed?: number } };
              sources: { lat: number; lon: number }[];
              targets: { lat: number; lon: number }[];
            }
        );
      const coordinates = new Set(matrixBodies.flatMap((body) => [...body.sources, ...body.targets].map((point) => `${point.lat},${point.lon}`)));
      const expected = [
        [-22.95, -43.19],
        [-22.96, -43.2],
        [-22.94, -43.18],
        [-22.97, -43.21],
        [-22.955, -43.195],
      ].map(([lat, lon]) => `${lat},${lon}`);

      expect(matrixBodies.length).toBeGreaterThanOrEqual(2);
      expect(expected.every((point) => coordinates.has(point))).toBe(true);
      expect(matrixBodies.find((body) => body.costing === "auto")?.costing_options?.auto?.top_speed).toBe(54);
      expect(matrixBodies.find((body) => body.costing === "pedestrian")?.costing_options?.pedestrian?.walking_speed).toBe(4.2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("EVALUATE_REFERENCE responde com o requestId e marca a avaliação geodésica sem malha", async () => {
    await handleWorkerMessage({ type: "EVALUATE_REFERENCE", payload: { requestId: "ref_7", scenario, reference, roadGraphFingerprint: "synthetic_geodesic_v1", formula: PRESET_MODELED_TIME } });
    const response = responses.find((r) => r.type === "REFERENCE_EVALUATED");
    expect(response).toMatchObject({ type: "REFERENCE_EVALUATED", requestId: "ref_7" });
    if (response?.type === "REFERENCE_EVALUATED") {
      expect(response.attempt).toMatchObject({ comparisonRole: "reference", status: "completed", referenceProvenance: { evaluationSource: "geodesic" } });
    }
  });

  it("valida o pedido de avaliação da referência e a referência no START_RUN", () => {
    const payload = { requestId: "r", scenario, reference, roadGraphFingerprint: "g", formula: PRESET_MODELED_TIME };
    expect(isValidWorkerRequest({ type: "EVALUATE_REFERENCE", payload })).toBe(true);
    expect(isValidWorkerRequest({ type: "EVALUATE_REFERENCE", payload: { ...payload, requestId: 3 } })).toBe(false);
    expect(isValidWorkerRequest({ type: "EVALUATE_REFERENCE", payload: { ...payload, reference: { routeName: "sem paradas" } } })).toBe(false);
    expect(isValidWorkerRequest({ type: "START_RUN", payload: { runId: "r", scenario, formula: PRESET_MODELED_TIME, recipeIds: ["nearest-neighbor-road-v1"], reference } })).toBe(true);
  });

  it("START_RUN aplica as velocidades da bancada aos provedores", async () => {
    const vehicleSeconds = async (vehicleSpeedKmH: number) => {
      responses.length = 0;
      await handleWorkerMessage({
        type: "START_RUN",
        payload: { runId: `speed_${vehicleSpeedKmH}`, scenario, roadGraphFingerprint: "g", recipeIds: ["nearest-neighbor-road-v1"], formula: PRESET_MODELED_TIME, assumptions: { vehicleSpeedKmH } },
      });
      const done = responses.find((r) => r.type === "RUN_COMPLETED");
      return done?.type === "RUN_COMPLETED" ? done.manifest.attempts[0].metrics!.vehicleTravelSeconds : Number.NaN;
    };
    const fast = await vehicleSeconds(36);
    const slow = await vehicleSeconds(18);
    expect(slow / fast).toBeCloseTo(2, 1);
  });

  it("executes run with valhalla engine and records metadata", async () => {
    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("/sources_to_targets")) {
        return {
          ok: true,
          json: async () => ({
            sources_to_targets: [
              [
                { distance: 0, time: 0 },
                { distance: 0.1, time: 15 },
                { distance: 0.2, time: 30 },
                { distance: 0.3, time: 45 },
              ],
              [
                { distance: 0.1, time: 15 },
                { distance: 0, time: 0 },
                { distance: 0.1, time: 15 },
                { distance: 0.2, time: 30 },
              ],
              [
                { distance: 0.2, time: 30 },
                { distance: 0.1, time: 15 },
                { distance: 0, time: 0 },
                { distance: 0.1, time: 15 },
              ],
              [
                { distance: 0.3, time: 45 },
                { distance: 0.2, time: 30 },
                { distance: 0.1, time: 15 },
                { distance: 0, time: 0 },
              ],
            ],
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: "not found" }) };
    });

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      responses.length = 0;
      await handleWorkerMessage({
        type: "START_RUN",
        payload: {
          runId: "run_valhalla_test",
          scenario,
          roadGraphFingerprint: "valhalla_fingerprint",
          recipeIds: ["nearest-neighbor-road-v1"],
          formula: PRESET_MODELED_TIME,
          routingEngine: "valhalla",
        },
      });

      const completed = responses.find((r) => r.type === "RUN_COMPLETED");
      expect(completed).toBeDefined();
      if (completed?.type === "RUN_COMPLETED") {
        expect(completed.manifest.status).toBe("completed");
        expect(completed.manifest.attempts.length).toBeGreaterThan(0);
        const attempt = completed.manifest.attempts[0];
        expect(attempt.legs?.[0]?.evidence?.providerId).toBe("valhalla");
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("START_RUN com motor valhalla repassa costing_options das premissas ao serviço Valhalla", async () => {
    const originalFetch = globalThis.fetch;
    const interceptedBodies: Array<{
      costing?: string;
      costing_options?: { auto?: { traffic_signal_penalty?: number; top_speed?: number } };
    }> = [];
    const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.includes("/sources_to_targets")) {
        if (init?.body) {
          interceptedBodies.push(JSON.parse(init.body as string));
        }
        return {
          ok: true,
          json: async () => ({
            sources_to_targets: [
              [
                { distance: 0, time: 0 },
                { distance: 0.1, time: 15 },
                { distance: 0.2, time: 30 },
                { distance: 0.3, time: 45 },
              ],
              [
                { distance: 0.1, time: 15 },
                { distance: 0, time: 0 },
                { distance: 0.1, time: 15 },
                { distance: 0.2, time: 30 },
              ],
              [
                { distance: 0.2, time: 30 },
                { distance: 0.1, time: 15 },
                { distance: 0, time: 0 },
                { distance: 0.1, time: 15 },
              ],
              [
                { distance: 0.3, time: 45 },
                { distance: 0.2, time: 30 },
                { distance: 0.1, time: 15 },
                { distance: 0, time: 0 },
              ],
            ],
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: "not found" }) };
    });

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      responses.length = 0;
      await handleWorkerMessage({
        type: "START_RUN",
        payload: {
          runId: "run_valhalla_costing_test",
          scenario,
          roadGraphFingerprint: "valhalla_fingerprint",
          recipeIds: ["nearest-neighbor-road-v1"],
          formula: PRESET_MODELED_TIME,
          routingEngine: "valhalla",
          assumptions: {
            routingEngine: "local", // Persisted selection before changing the engine selector.
            valhallaAdvanced: {
              auto: {
                top_speed: 65,
                traffic_signal_penalty: 28,
                maneuver_penalty: 14,
                use_highways: 0.3,
                service_penalty: 20,
              },
              pedestrian: {
                walking_speed: 4.5,
                step_penalty: 35,
                crossing_penalty: 12,
                use_hills: 0.1,
              },
            },
          },
        },
      });

      expect(interceptedBodies.length).toBeGreaterThan(0);
      const autoReq = interceptedBodies.find((b) => b.costing === "auto");
      expect(autoReq).toBeDefined();
      expect(autoReq?.costing_options?.auto?.traffic_signal_penalty).toBe(28);
      expect(autoReq?.costing_options?.auto?.top_speed).toBe(65);
      const completed = responses.find((response) => response.type === "RUN_COMPLETED");
      expect(completed?.type).toBe("RUN_COMPLETED");
      if (completed?.type === "RUN_COMPLETED") expect(completed.manifest.assumptions?.routingEngine).toBe("valhalla");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe("browser/lab.worker.ts - âncora do veículo na malha (TASK-BG-035)", () => {
  const responses: LabWorkerResponse[] = [];
  beforeEach(() => {
    responses.length = 0;
    setPostMessageForTest((res) => responses.push(res));
  });
  afterEach(() => {
    setPostMessageForTest(null);
  });

  const graph = blockGraph();
  const scenario = createIndividualScenario({
    id: "scen_worker_anchor",
    title: "Âncora na malha (worker)",
    deliveries: [
      { pointId: "p1", coordinate: at(100, 30), packages: [{ id: "k1" }] },
      { pointId: "p2", coordinate: at(600, 30), packages: [{ id: "k2" }] },
    ],
  });
  const [d1, d2] = scenario.importedOrder;
  const reference = {
    routeName: "Humano",
    stops: [{ id: "h", anchor: { position: at(350, 0) }, deliveryIds: [d1, d2], packageCount: 2, kind: "grouped" as const }],
    sequence: [d1, d2],
    coverage: { plannedDeliveryIds: [d1, d2], unplannedDeliveryIds: [], isComplete: true, isPartial: false, isEmpty: false, universeDeliveryCount: 2, plannedDeliveryCount: 2, unknownUniverse: false },
  };

  it("worker atribui ancoras na malha antes da rodada", async () => {
    await handleWorkerMessage({
      type: "START_RUN",
      payload: { runId: "anchor_run", scenario, roadGraph: graph, roadGraphFingerprint: "block", recipeIds: ["imported-order-individual"], formula: PRESET_MODELED_TIME },
    });
    const done = responses.find((r) => r.type === "RUN_COMPLETED");
    expect(done?.type).toBe("RUN_COMPLETED");
    if (done?.type !== "RUN_COMPLETED") return;

    // As âncoras ficam na rua nomeada (y=0), em frente a cada pino, e não no próprio pino.
    const anchors = done.manifest.scenario!.deliveries.map((d) => d.roadProjection.position);
    expect(haversine(anchors[0], at(100, 0))).toBeLessThan(0.5);
    expect(haversine(anchors[1], at(600, 0))).toBeLessThan(0.5);

    // A referência avaliada sobre a mesma malha usa o mesmo protocolo da rodada (mesmas âncoras).
    await handleWorkerMessage({ type: "EVALUATE_REFERENCE", payload: { requestId: "anchor_ref", scenario, reference, roadGraph: graph, roadGraphFingerprint: "block", formula: PRESET_MODELED_TIME } });
    const evaluated = responses.find((r) => r.type === "REFERENCE_EVALUATED");
    expect(evaluated?.type).toBe("REFERENCE_EVALUATED");
    if (evaluated?.type !== "REFERENCE_EVALUATED") return;
    expect(evaluated.attempt.comparisonContext?.protocolFingerprint).toBe(done.manifest.attempts[0].comparisonContext?.protocolFingerprint);

    // Sem malha, a referência continua no endereço: o protocolo é outro.
    responses.length = 0;
    await handleWorkerMessage({ type: "EVALUATE_REFERENCE", payload: { requestId: "anchor_ref_no_graph", scenario, reference, roadGraphFingerprint: "block", formula: PRESET_MODELED_TIME } });
    const withoutGraph = responses.find((r) => r.type === "REFERENCE_EVALUATED");
    if (withoutGraph?.type !== "REFERENCE_EVALUATED") throw new Error("referência sem malha não avaliada");
    expect(withoutGraph.attempt.comparisonContext?.protocolFingerprint).not.toBe(evaluated.attempt.comparisonContext?.protocolFingerprint);
  });
});

describe("C1 rejected configuration produces a worker error before starting", () => {
  it("reports the unknown selection instead of running only the known recipe", async () => {
    const responses: LabWorkerResponse[] = [];
    const scenario = createIndividualScenario({ id: "c1-unknown", title: "C1", deliveries: [{ pointId: "a", coordinate: at(0, 0) }] });
    setPostMessageForTest((r) => responses.push(r));
    try {
      await handleWorkerMessage({
        type: "START_RUN",
        payload: { runId: "c1-invalid", scenario, roadGraphFingerprint: "synthetic", formula: PRESET_MODELED_TIME, recipeIds: ["imported-order-individual", "typo"] },
      });
      expect(responses).toHaveLength(1);
      expect(responses[0]).toMatchObject({ type: "ERROR", runId: "c1-invalid" });
    } finally {
      setPostMessageForTest(null);
    }
  });
});

it("C1 malformed START_RUN returns an error instead of disappearing", () => {
  const responses: LabWorkerResponse[] = [];
  setPostMessageForTest((r) => responses.push(r));
  try {
    self.dispatchEvent(new MessageEvent("message", { data: { type: "START_RUN", payload: { runId: "bad-shape" } } }));
    expect(responses).toEqual([{ type: "ERROR", runId: "bad-shape", error: "Pedido de execução inválido no protocolo do worker." }]);
  } finally {
    setPostMessageForTest(null);
  }
});

it("C1 rejects unknown top-level START_RUN fields instead of silently ignoring them", async () => {
  const responses: LabWorkerResponse[] = [];
  const scenario = createIndividualScenario({ id: "c1-unknown-field", title: "C1", deliveries: [{ pointId: "a", coordinate: at(0, 0) }] });
  setPostMessageForTest((response) => responses.push(response));
  try {
    await handleWorkerMessage({
      type: "START_RUN",
      payload: {
        runId: "bad-seed-field",
        scenario,
        roadGraphFingerprint: "synthetic",
        recipeIds: ["imported-order-individual"],
        formula: PRESET_MODELED_TIME,
        seedd: 42,
      } as never,
    });
    expect(responses).toEqual([{ type: "ERROR", runId: "bad-seed-field", error: "Pedido de execução inválido no protocolo do worker." }]);
  } finally {
    setPostMessageForTest(null);
  }
});

describe("browser/lab.worker.ts - semáforos guardados por malha (TASK-BG-089)", () => {
  const responses: LabWorkerResponse[] = [];
  beforeEach(() => {
    responses.length = 0;
    setPostMessageForTest((res) => responses.push(res));
  });
  afterEach(async () => {
    setPostMessageForTest(null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    await clearStoredTrafficSignals();
  });

  /** blockGraph com um nó isolado extra: muda a área e a impressão digital, e o cache em memória do Overpass não serve. */
  const graphWithExtraNode = (extraNodeId: string, x: number): RoadGraph => {
    const graph = blockGraph();
    graph.coords.set(extraNodeId, at(x, 400));
    graph.adj.set(extraNodeId, []);
    return graph;
  };
  const scenario = createIndividualScenario({
    id: "scen_worker_signals",
    title: "Semáforos guardados",
    deliveries: [
      { pointId: "p1", coordinate: at(100, 30), packages: [{ id: "k1" }] },
      { pointId: "p2", coordinate: at(600, 30), packages: [{ id: "k2" }] },
    ],
  });
  const startLocalTime = (runId: string, roadGraph: RoadGraph) =>
    handleWorkerMessage({
      type: "START_RUN",
      payload: {
        runId,
        scenario,
        roadGraph,
        roadGraphFingerprint: `${computeRoadGraphFingerprint(roadGraph)}:time`,
        recipeIds: ["imported-order-individual"],
        formula: PRESET_MODELED_TIME,
        routingEngine: "local-time",
      },
    });

  it("com semáforos guardados para a malha, a rodada por tempo não acessa a rede", async () => {
    const graph = graphWithExtraNode("extra-guardado", 1500);
    await putStoredTrafficSignals(computeRoadGraphFingerprint(graph), [7, 8]);
    const fetchSpy = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchSpy);
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    await startLocalTime("signals_stored", graph);

    expect(responses.find((r) => r.type === "RUN_COMPLETED")?.type).toBe("RUN_COMPLETED");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(info.mock.calls.some(([message]) => String(message).includes("2 nos de semaforo"))).toBe(true);
  });

  it("sem semáforos guardados, busca no Overpass e guarda para a próxima rodada", async () => {
    const graph = graphWithExtraNode("extra-novo", 2500);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              elements: [
                { type: "node", id: 41 },
                { type: "node", id: 42 },
              ],
            })
          )
      )
    );
    vi.spyOn(console, "info").mockImplementation(() => {});

    await startLocalTime("signals_fetched", graph);

    expect(responses.find((r) => r.type === "RUN_COMPLETED")?.type).toBe("RUN_COMPLETED");
    expect(await getStoredTrafficSignals(computeRoadGraphFingerprint(graph))).toEqual([41, 42]);
  });
});
