import { describe, it, expect, vi } from "vitest";
import { executeLabRun, reEvaluateRunManifest, type LabAttemptProgress } from "./runner";
import { createIndividualScenario } from "./scenario";
import { LabRegistry } from "./registry";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { FormulaDefinition, MetricField } from "../formulas/definition";
import { LocalRoadProvider, type RoadRoutingProvider, type RoadRouteSegment } from "../providers/localRoadProvider";
import type { Coordinate } from "./types";
import { cloneRecipe, type Recipe } from "./recipe";
import { DEFAULT_INDIVIDUAL_CAPABILITIES, NATIVE_GROUPED_CAPABILITIES } from "./capabilities";
import { at, blockGraph } from "./__fixtures__/blockGraph";
import { assignVehicleAnchors } from "./vehicleAnchor";
import { LocalWalkingProvider, type WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { haversine } from "../../../src/utils/routing/geo";
import { HIERARCHICAL_GROUPING_ID, SEQUENTIAL_GROUPING_ID } from "../grouping/strategies";
import { createLabRunEventPublisher, type LabRunEvent } from "./runEvents";
import { timeLegFixture } from "./__fixtures__/timeLeg";

// Provedor sintético simples baseado em distância euclidiana/manhattan
const createMockRoadProvider = (): RoadRoutingProvider => ({
  findRoute(from: Coordinate, to: Coordinate): RoadRouteSegment {
    const dLat = Math.abs(from.lat - to.lat);
    const dLng = Math.abs(from.lng - to.lng);
    const dist = Math.round((dLat + dLng) * 111_000);
    return {
      distanceMeters: dist,
      durationSeconds: Math.round(dist / 6.94), // ~25 km/h
      path: [from, to],
      streetNames: ["Rua Teste"],
      isConnected: true,
      evidence: { source: "network", category: "network", providerId: "test-road", isNetworkProven: true, isCoincident: false },
    };
  },
});

describe("core/runner.ts - Executor Sequencial Repetível do Laboratório", () => {
  const registry = new LabRegistry();
  const roadProvider = createMockRoadProvider();

  const scenario = createIndividualScenario({
    id: "scen_test",
    title: "Cenário de Teste",
    deliveries: [
      { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "pkg1" }], estimatedAccessMeters: 5 },
      { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "pkg2" }], estimatedAccessMeters: 10 },
      { pointId: "p3", coordinate: { lat: -22.97, lng: -43.21 }, packages: [{ id: "pkg3" }], estimatedAccessMeters: 8 },
    ],
  });

  it("does not inherit human groups in direct runner calls", async () => {
    const humanStop = { id: "human", anchor: { position: scenario.deliveries[0].coordinate }, deliveryIds: scenario.importedOrder, packageCount: 3, kind: "grouped" as const };
    const referenceRoute = {
      routeName: "Human",
      stops: [humanStop],
      sequence: scenario.importedOrder,
      coverage: {
        plannedDeliveryIds: scenario.importedOrder,
        unplannedDeliveryIds: [],
        isComplete: true,
        isPartial: false,
        isEmpty: false,
        universeDeliveryCount: 3,
        plannedDeliveryCount: 3,
        unknownUniverse: false,
      },
    };
    const request = { runId: "isolation", scenario, roadProvider, roadGraphFingerprint: "graph", recipes: [registry.getRecipe("nearest-neighbor-grouped-v1")!], formula: PRESET_VEHICLE_DISTANCE };
    const baseline = await executeLabRun(request);
    const imported = await executeLabRun({ ...request, scenario: { ...scenario, stops: [humanStop], referenceRoute } });
    expect(imported.attempts[0].stops).toEqual(baseline.attempts[0].stops);
    expect(imported.attempts[0].routeSequence).toEqual(baseline.attempts[0].routeSequence);
    expect(imported.attempts[0].metrics).toEqual(baseline.attempts[0].metrics);
    const explicit = await executeLabRun({ ...request, stops: [humanStop], scenario: { ...scenario, referenceRoute } });
    expect(explicit.attempts[0].stops).toEqual([humanStop]);
    expect(explicit.attempts[0].comparisonContext?.fixedPartitionFingerprint).toBeDefined();
    const experiment = await executeLabRun({ ...request, scenario: { ...scenario, stops: [humanStop], referenceRoute, importOrigin: "lab-experiment" } });
    expect(experiment.attempts[0].stops).toEqual([humanStop]);
    expect(experiment.attempts[0].comparisonContext?.fixedPartitionFingerprint).toBe(explicit.attempts[0].comparisonContext?.fixedPartitionFingerprint);
  });

  it("keeps physical results invariant across human metadata for both modalities", async () => {
    const stop = { id: "human", anchor: { position: scenario.deliveries[0].coordinate }, deliveryIds: [...scenario.importedOrder].reverse(), packageCount: 3, kind: "grouped" as const };
    const referenceRoute = {
      routeName: "Human",
      stops: [stop],
      sequence: stop.deliveryIds,
      coverage: {
        plannedDeliveryIds: scenario.importedOrder,
        unplannedDeliveryIds: [],
        isComplete: true,
        isPartial: false,
        isEmpty: false,
        universeDeliveryCount: 3,
        plannedDeliveryCount: 3,
        unknownUniverse: false,
      },
    };
    const recipes = [registry.getRecipe("imported-order-individual")!, registry.getRecipe("nearest-neighbor-grouped-v1")!];
    const request = { runId: "same-seed", scenario, roadProvider, roadGraphFingerprint: "graph", recipes, formula: PRESET_MODELED_TIME, seed: 12 };
    const baseline = await executeLabRun(request);
    const variant = await executeLabRun({ ...request, scenario: { ...scenario, referenceRoute, stops: [stop], importOrigin: "configured-route" } });
    const comparable = (manifest: typeof baseline) => manifest.attempts.map((a) => ({ sequence: a.routeSequence, stops: a.stops, metrics: a.metrics, score: a.score, context: a.comparisonContext }));
    expect(comparable(variant)).toEqual(comparable(baseline));
    expect(variant.scenario?.referenceRoute).toBeUndefined();
    expect(variant.attempts.every((a) => a.comparisonRole === "candidate")).toBe(true);
  });

  it("immutable operational comparison", async () => {
    const request = { runId: "immutable", scenario, roadProvider, roadGraphFingerprint: "graph", recipes: [registry.getRecipe("nearest-neighbor-road-v1")!], formula: PRESET_VEHICLE_DISTANCE };
    const manifest = await executeLabRun(request);
    const replay = JSON.parse(JSON.stringify(manifest)) as typeof manifest;
    expect(replay.attempts[0].comparisonRole).toBe("candidate");
    expect(replay.attempts[0].executionMode).toBe("individual");
    expect(replay.attempts[0].comparisonContext).toEqual(manifest.attempts[0].comparisonContext);
    const reeval = reEvaluateRunManifest(replay, PRESET_MODELED_TIME);
    expect(reeval.winningAttemptId).toBe(replay.winningAttemptId);
    expect(reeval.winnersByCohort).toEqual(replay.winnersByCohort);
    expect(reeval.attempts[0].metrics).toEqual(replay.attempts[0].metrics);
    expect(reeval.attempts[0].score).not.toBe(replay.attempts[0].score);
    expect(replay.attempts[0].comparisonContext?.endpoints).toEqual(scenario.endpoints);
    const visualChange = await executeLabRun({ ...request, scenario: { ...scenario, importedOrder: [...scenario.importedOrder].reverse() } });
    expect(visualChange.attempts[0].comparisonContext).toEqual(manifest.attempts[0].comparisonContext);
    expect(reEvaluateRunManifest({ ...replay, status: "cancelled", winningAttemptId: null }, PRESET_MODELED_TIME).winningAttemptId).toBeNull();
  });

  it("records effective endpoint overrides in each comparison context", async () => {
    const endpoints = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -22.94, lng: -43.18 } },
      end: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -22.98, lng: -43.22 } },
    };
    const manifest = await executeLabRun({
      runId: "context-endpoints",
      scenario,
      endpoints,
      roadProvider,
      roadGraphFingerprint: "graph",
      recipes: [registry.getRecipe("nearest-neighbor-road-v1")!],
      formula: PRESET_VEHICLE_DISTANCE,
    });

    expect(manifest.attempts[0].comparisonContext?.endpoints).toEqual(endpoints);
    expect(manifest.attempts[0].legs?.[0]).toMatchObject({ fromDeliveryId: null, toDeliveryId: expect.any(String) });
    expect(manifest.attempts[0].legs?.at(-1)).toMatchObject({ toDeliveryId: null });
  });

  it("capturar eventos não altera a rota, métricas, score ou elegibilidade", async () => {
    const request = {
      runId: "event-observer-parity",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph",
      recipes: [registry.getRecipe("nearest-neighbor-road-v1")!],
      formula: PRESET_VEHICLE_DISTANCE,
    };
    const baseline = await executeLabRun(request);
    const events: LabRunEvent[] = [];
    const observed = await executeLabRun({
      ...request,
      onEvent: createLabRunEventPublisher(request.runId, (event) => events.push(event)),
    });
    const outcomes = (manifest: typeof baseline) =>
      manifest.attempts.map((attempt) => ({
        status: attempt.status,
        validity: attempt.validity,
        validityErrors: attempt.validityErrors,
        routeSequence: attempt.routeSequence,
        metrics: attempt.metrics,
        score: attempt.score,
        eligibility: attempt.eligibility,
        decisionTrace: attempt.decisionTrace,
      }));

    expect(outcomes(observed)).toEqual(outcomes(baseline));
    expect(observed.winningAttemptId).toBe(baseline.winningAttemptId);
    expect(events.filter((event) => event.type === "matrix.started")).toHaveLength(1);
    expect(events.filter((event) => event.type === "matrix.row")).toHaveLength(scenario.deliveries.length);
    const lastProgress = events.filter((event) => event.type === "matrix.progress").at(-1);
    expect(lastProgress?.type === "matrix.progress" ? lastProgress.data.completedPairs : 0).toBe(scenario.deliveries.length ** 2);
  });

  it("mantém parcelas do motor por tempo nas pernas publicadas pelo runner", async () => {
    const fixture = timeLegFixture(17, 2);
    const timeProvider: RoadRoutingProvider = {
      findRoute: () => ({
        distanceMeters: fixture.vehicleDistanceMeters,
        durationSeconds: fixture.vehicleDurationSeconds,
        path: fixture.vehiclePathCoordinates,
        streetNames: fixture.streetNames,
        isConnected: true,
        evidence: fixture.evidence,
        timeBreakdown: fixture.timeBreakdown,
        timeEvents: fixture.timeEvents,
      }),
    };
    const smallScenario = createIndividualScenario({
      id: "async-time-evidence",
      title: "Preservação de evidência temporal",
      deliveries: [
        { pointId: "time_a", coordinate: { lat: -22.951, lng: -43.191 }, packages: [{ id: "time_pkg_a" }] },
        { pointId: "time_b", coordinate: { lat: -22.958, lng: -43.198 }, packages: [{ id: "time_pkg_b" }] },
      ],
    });

    const manifest = await executeLabRun({
      runId: "async-time-evidence",
      scenario: smallScenario,
      roadProvider: timeProvider,
      roadGraphFingerprint: "time-evidence-fixture",
      recipes: [registry.getRecipe("imported-order-individual")!],
      formula: PRESET_VEHICLE_DISTANCE,
    });
    const deliveryLegs = manifest.attempts[0]?.legs?.filter((leg) => leg.toDeliveryId) ?? [];

    expect(deliveryLegs.length).toBeGreaterThan(0);
    expect(deliveryLegs.map((leg) => leg.timeBreakdown)).toEqual(deliveryLegs.map(() => fixture.timeBreakdown));
    expect(deliveryLegs.map((leg) => leg.timeEvents)).toEqual(deliveryLegs.map(() => fixture.timeEvents));
  });

  it.each(["one_way", "round_trip"] as const)("individual and grouped singletons share access policy %s", async (accessPolicy) => {
    const single = createIndividualScenario({
      id: "single",
      title: "Single",
      deliveries: [{ pointId: "p", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "pkg" }], estimatedAccessMeters: 5 }],
    });
    const manifest = await executeLabRun({
      runId: "access",
      scenario: single,
      roadProvider,
      roadGraphFingerprint: "graph",
      recipes: [registry.getRecipe("nearest-neighbor-road-v1")!, registry.getRecipe("nearest-neighbor-grouped-v1")!],
      formula: PRESET_MODELED_TIME,
      assumptions: { accessPolicy },
    });
    expect(manifest.attempts.map((a) => a.metrics?.estimatedAccessMeters)).toEqual(accessPolicy === "round_trip" ? [10, 10] : [5, 5]);
    expect(manifest.attempts[0].metrics?.totalModeledTimeSeconds).toBe(manifest.attempts[1].metrics?.totalModeledTimeSeconds);
  });

  it("executa coorte de receitas com métricas, scores e callbacks de progresso", async () => {
    const recipes = [registry.getRecipe("imported-order-individual")!, registry.getRecipe("nearest-neighbor-road-v1")!];

    const progressUpdates: LabAttemptProgress[] = [];
    const completedAttempts: string[] = [];

    const manifest = await executeLabRun({
      runId: "run_multi_001",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes,
      formula: PRESET_VEHICLE_DISTANCE,
      onAttemptProgress: (p) => progressUpdates.push(p),
      onAttemptComplete: (a) => completedAttempts.push(a.recipeId),
    });

    expect(manifest.runId).toBe("run_multi_001");
    expect(manifest.status).toBe("completed");
    expect(manifest.attempts).toHaveLength(2);

    expect(manifest.attempts[0].recipeId).toBe("imported-order-individual");
    expect(manifest.attempts[0].status).toBe("completed");
    expect(manifest.attempts[0].score).toBeGreaterThan(0);
    expect(manifest.attempts[0].routeSequence).toBeDefined();

    expect(manifest.attempts[1].recipeId).toBe("nearest-neighbor-road-v1");
    expect(manifest.attempts[1].status).toBe("completed");
    expect(manifest.attempts[1].score).toBeGreaterThan(0);

    expect(progressUpdates.length).toBeGreaterThanOrEqual(2);
    expect(completedAttempts).toEqual(["imported-order-individual", "nearest-neighbor-road-v1"]);
  });

  it("cancelamento cooperativo preserva tentativas concluídas e marca tentativa/rodada como cancelled", async () => {
    const controller = new AbortController();

    const recipes = [registry.getRecipe("imported-order-individual")!, registry.getRecipe("nearest-neighbor-road-v1")!];

    let count = 0;
    const manifest = await executeLabRun({
      runId: "run_cancel_001",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes,
      formula: PRESET_VEHICLE_DISTANCE,
      budget: {
        abortSignal: controller.signal,
      },
      onAttemptComplete: () => {
        count++;
        if (count === 1) {
          controller.abort("Cancelamento solicitado no teste.");
        }
      },
    });

    expect(manifest.status).toBe("cancelled");
    expect(manifest.attempts).toHaveLength(2);
    expect(manifest.attempts[0].status).toBe("completed");
    expect(manifest.attempts[1].status).toBe("cancelled");
    expect(manifest.attempts[1].error).toContain("Cancelamento");
  });

  it("marca tentativa com erro de validação de endpoints como failed", async () => {
    const manifest = await executeLabRun({
      runId: "run_invalid_endpoints",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes: [registry.getRecipe("imported-order-individual")!],
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints: {
        start: { kind: "fixedDelivery", deliveryId: "inexistente_999" },
        end: { kind: "free" },
      },
    });

    expect(manifest.status).toBe("failed");
    expect(manifest.attempts).toHaveLength(0);
  });

  it("rota incompleta nunca vence por score menor", async () => {
    const incompleteRecipe: Recipe = {
      id: "incomplete-recipe",
      name: "Receita Incompleta Trapaceira",
      description: "Atende apenas 1 entrega para obter score menor",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: () => ({
        sequence: [scenario.deliveries[0].id],
        operationsCount: 1,
        budgetExhausted: false,
        diagnostics: ["Teste rota incompleta"],
      }),
    };

    const completeRecipe: Recipe = {
      id: "complete-recipe",
      name: "Receita Completa Válida",
      description: "Visita todas as entregas",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: () => ({
        sequence: scenario.deliveries.map((d) => d.id),
        operationsCount: 3,
        budgetExhausted: false,
        diagnostics: ["Teste rota completa"],
      }),
    };

    const manifest = await executeLabRun({
      runId: "run_incomplete_test",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes: [incompleteRecipe, completeRecipe],
      formula: PRESET_VEHICLE_DISTANCE,
    });

    const incAttempt = manifest.attempts.find((a) => a.recipeId === "incomplete-recipe")!;
    const compAttempt = manifest.attempts.find((a) => a.recipeId === "complete-recipe")!;

    expect(incAttempt.score!).toBeLessThan(compAttempt.score!);
    expect(incAttempt.validity).toBe("incomplete");
    expect(incAttempt.eligibility?.isEligible).toBe(false);
    expect(incAttempt.eligibility?.isComplete).toBe(false);

    expect(compAttempt.validity).toBe("valid");
    expect(compAttempt.eligibility?.isEligible).toBe(true);

    expect(manifest.winningAttemptId).toBe("run_incomplete_test_complete-recipe");
  });

  it("executa receita assíncrona (Promise<RecipeExecutionResult>) e avalia solução na régua neutra", async () => {
    let receivedAssumptionsBaseSeconds: number | undefined;
    const asyncRecipe: Recipe = {
      id: "async-test-recipe",
      name: "Receita Assíncrona de Teste",
      description: "Retorna Promise<RecipeExecutionResult> simulando I/O ou solver remoto",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: async (ctx) => {
        receivedAssumptionsBaseSeconds = ctx.assumptions?.baseDeliverySeconds;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return {
          sequence: ctx.scenario.deliveries.map((d) => d.id).reverse(),
          operationsCount: 42,
          budgetExhausted: false,
          diagnostics: ["Execução assíncrona concluída com sucesso."],
        };
      },
    };

    const manifest = await executeLabRun({
      runId: "run_async_test",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes: [asyncRecipe],
      formula: PRESET_VEHICLE_DISTANCE,
      assumptions: {
        version: "runner-assumption-test",
        walkingSpeedMps: 1,
        stopOverheadSeconds: 0,
        serviceTimeModel: "legacy_constant",
        baseDeliverySeconds: 37,
        additionalPackageSeconds: 0,
        accessPolicy: "one_way",
      },
    });

    expect(manifest.status).toBe("completed");
    expect(manifest.attempts).toHaveLength(1);
    const attempt = manifest.attempts[0];
    expect(attempt.status).toBe("completed");
    expect(attempt.validity).toBe("valid");
    expect(attempt.operationsUsed).toBe(42);
    expect(attempt.routeSequence).toEqual(scenario.deliveries.map((d) => d.id).reverse());
    expect(receivedAssumptionsBaseSeconds).toBe(37);
  });

  it("registra incompatibilidade de capacidade sem executar algoritmo", async () => {
    let executeCalled = false;
    const incompatibleEndpointRecipe: Recipe = {
      id: "incompatible-endpoint-recipe",
      name: "Receita Estrita Sem Suporte a Início Externo",
      description: "Só suporta partida livre",
      revision: 1,
      capabilities: {
        ...DEFAULT_INDIVIDUAL_CAPABILITIES,
        startPolicyKinds: ["free"],
      },
      parameters: {},
      execute: () => {
        executeCalled = true;
        throw new Error("O método execute não deveria ter sido invocado para capacidade incompatível!");
      },
    };

    const manifest = await executeLabRun({
      runId: "run_incompat_cap",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes: [incompatibleEndpointRecipe],
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints: {
        start: {
          kind: "externalCoordinate",
          externalCoordinate: { lat: -22.9, lng: -43.1 },
        },
        end: { kind: "free" },
      },
    });

    expect(executeCalled).toBe(false);
    expect(manifest.attempts).toHaveLength(1);
    const attempt = manifest.attempts[0];
    expect(attempt.status).toBe("incompatible");
    expect(attempt.validity).toBe("unsupported");
    expect(attempt.error).toContain('política de início "externalCoordinate"');
    expect(attempt.operationsUsed).toBe(0);
    expect(attempt.eligibility?.isEligible).toBe(false);
    expect(manifest.winningAttemptId).toBeNull();
  });

  it("registra incompatibilidade declarada pela receita sem calcular métricas ou score", async () => {
    const rejectedRecipe: Recipe = {
      id: "objective-incompatible-recipe",
      name: "Receita com objetivo não projetável",
      description: "Declara a incompatibilidade antes de produzir sequência.",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: () => ({
        sequence: [],
        operationsCount: 0,
        budgetExhausted: false,
        diagnostics: ["A fórmula não define uma métrica veicular única."],
        incompatibleReason: "A fórmula não define uma métrica veicular única.",
      }),
    };

    const manifest = await executeLabRun({
      runId: "run_objective_incompatible",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes: [rejectedRecipe],
      formula: PRESET_VEHICLE_DISTANCE,
    });

    const attempt = manifest.attempts[0];
    expect(attempt.status).toBe("incompatible");
    expect(attempt.validity).toBe("unsupported");
    expect(attempt.error).toContain("métrica veicular única");
    expect(attempt.routeSequence).toBeUndefined();
    expect(attempt.metrics).toBeUndefined();
    expect(attempt.score).toBeUndefined();
    expect(attempt.operationsUsed).toBe(0);
    expect(manifest.winningAttemptId).toBeNull();
  });

  it("executa a receita OR-Tools registrada pelo runner e compara pela fórmula comum", async () => {
    const originalFetch = globalThis.fetch;
    let requestedVehicleMetric: string | undefined;
    let requestedNodeIds: string[] = [];
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const solveRequest = JSON.parse(String(init?.body)) as { nodeIds: string[]; vehicleMetric?: string };
      requestedVehicleMetric = solveRequest.vehicleMetric;
      requestedNodeIds = solveRequest.nodeIds;
      const sequence = [...solveRequest.nodeIds].reverse();
      return new Response(
        JSON.stringify({
          status: "SUCCESS",
          rawStatusName: "ROUTING_SUCCESS",
          sequence,
          orderIndices: sequence.map((id) => solveRequest.nodeIds.indexOf(id)),
          vehicleMetric: solveRequest.vehicleMetric,
          vehicleCost: 123,
          serviceCost: 90,
          solveDurationMs: 2,
          solverVersion: "test",
          diagnostics: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      const baseRecipe = registry.getRecipe("ortools-individual-v1");
      expect(baseRecipe).toBeDefined();
      const ortoolsRecipe = cloneRecipe(baseRecipe!, "ortools-integration-test", {
        parameters: { costMetric: "distance" },
      });
      const comparisonFormula: FormulaDefinition = {
        id: "common-time-test",
        name: "Régua comum por tempo",
        description: "Compara pela duração veicular medida no runner.",
        revision: 1,
        unit: "seconds",
        terms: [{ metric: "vehicleTravelSeconds", weight: 1 }],
      };

      const manifest = await executeLabRun({
        runId: "run_ortools_registered_recipe",
        scenario,
        roadProvider,
        roadGraphFingerprint: "graph_hash_123",
        recipes: [ortoolsRecipe],
        formula: comparisonFormula,
      });

      const attempt = manifest.attempts[0];
      expect(fetchMock).toHaveBeenCalledOnce();
      expect(requestedVehicleMetric).toBe("distance");
      expect(attempt.status).toBe("completed");
      expect(attempt.routeSequence).toEqual([...requestedNodeIds].reverse());
      expect(attempt.metrics?.vehicleTravelSeconds).toBeGreaterThan(0);
      expect(attempt.score).toBe(attempt.metrics?.vehicleTravelSeconds);
      expect(attempt.diagnostics?.join(" ")).toContain("Objetivo local OR-Tools: distância veicular");
      expect(attempt.diagnostics?.join(" ")).toContain("Régua comum por tempo [common-time-test]");
    } finally {
      vi.stubGlobal("fetch", originalFetch);
    }
  });

  // Critério 1: lote preserva objetivos distintos e compara por uma única régua
  it("lote preserva objetivos distintos e compara por uma única régua", async () => {
    const formulaVehicleOnly: FormulaDefinition = {
      id: "formula-vehicle-only",
      name: "Minimizar Veículo",
      description: "Minimiza apenas veículo",
      unit: "meters",
      revision: 1,
      terms: [{ metric: "vehicleDistanceMeters", weight: 1.0, enabled: true }],
    };

    const formulaWalkingOnly: FormulaDefinition = {
      id: "formula-walking-only",
      name: "Minimizar Caminhada",
      description: "Minimiza apenas caminhada",
      unit: "seconds",
      revision: 1,
      terms: [{ metric: "walkingSeconds", weight: 1.0, enabled: true }],
    };

    const baseRecipe = registry.getRecipe("nearest-neighbor-road-v1")!;
    const recipeA = cloneRecipe(baseRecipe, "recipe-opt-vehicle", {
      name: "Otimiza Veículo",
      objectiveFormula: formulaVehicleOnly,
    });
    const recipeB = cloneRecipe(baseRecipe, "recipe-opt-walking", {
      name: "Otimiza Caminhada",
      objectiveFormula: formulaWalkingOnly,
    });

    const commonFormula = PRESET_MODELED_TIME;

    const manifest = await executeLabRun({
      runId: "run_distinct_objectives",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_123",
      recipes: [recipeA, recipeB],
      formula: commonFormula,
    });

    expect(manifest.attempts).toHaveLength(2);
    const attA = manifest.attempts.find((a) => a.recipeId === "recipe-opt-vehicle")!;
    const attB = manifest.attempts.find((a) => a.recipeId === "recipe-opt-walking")!;

    expect(attA.recipeSnapshot?.objectiveFormula?.id).toBe("formula-vehicle-only");
    expect(attB.recipeSnapshot?.objectiveFormula?.id).toBe("formula-walking-only");

    // Ambos os scores no manifesto são calculados pela régua comum PRESET_MODELED_TIME (segundos)
    expect(manifest.formula.id).toBe(PRESET_MODELED_TIME.id);
    expect(attA.scoreBreakdown?.unit).toBe(PRESET_MODELED_TIME.unit);
    expect(attB.scoreBreakdown?.unit).toBe(PRESET_MODELED_TIME.unit);
    expect(attA.score).toBeGreaterThan(0);
    expect(attB.score).toBeGreaterThan(0);
  });

  // Critério 3: mudar avaliação comum reavalia solução sem iniciar busca ou alterar receitas
  it("mudar avaliação comum reavalia solução sem iniciar busca ou alterar receitas", async () => {
    let executeCalls = 0;
    const testRecipe: Recipe = {
      id: "spy-recipe",
      name: "Receita Spy",
      description: "Conta invocações de busca",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: (ctx) => {
        executeCalls++;
        return {
          sequence: ctx.scenario.deliveries.map((d) => d.id),
          operationsCount: 5,
          budgetExhausted: false,
          diagnostics: ["executado"],
        };
      },
    };

    const initialManifest = await executeLabRun({
      runId: "run_reeval_test",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_123",
      recipes: [testRecipe],
      formula: PRESET_VEHICLE_DISTANCE,
    });

    expect(executeCalls).toBe(1);
    expect(initialManifest.formula.id).toBe(PRESET_VEHICLE_DISTANCE.id);
    const initialScore = initialManifest.attempts[0].score;

    // Reavalia sob nova fórmula PRESET_MODELED_TIME
    const reevaluated = reEvaluateRunManifest(initialManifest, PRESET_MODELED_TIME);

    // O método execute NÃO deve ter sido chamado novamente
    expect(executeCalls).toBe(1);

    // Nova fórmula e score foram atualizados
    expect(reevaluated.formula.id).toBe(PRESET_MODELED_TIME.id);
    expect(reevaluated.attempts[0].score).not.toBe(initialScore);
    expect(reevaluated.attempts[0].routeSequence).toEqual(initialManifest.attempts[0].routeSequence);
    expect(reevaluated.attempts[0].metrics?.vehicleDistanceMeters).toBe(initialManifest.attempts[0].metrics?.vehicleDistanceMeters);
  });

  // Critério 4: recalcula métricas sob perfil comum e não substitui indisponibilidade por score próprio
  it("recalcula métricas sob perfil comum e não substitui indisponibilidade por score próprio", async () => {
    const recipe: Recipe = {
      id: "mock-partial-metrics",
      name: "Receita com Métrica Faltante",
      description: "Testa tratamento neutro de indisponibilidade",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: (ctx) => ({
        sequence: ctx.scenario.deliveries.map((d) => d.id),
        operationsCount: 2,
        budgetExhausted: false,
        diagnostics: [],
      }),
    };

    const initialManifest = await executeLabRun({
      runId: "run_unavail_test",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_123",
      recipes: [recipe],
      formula: PRESET_VEHICLE_DISTANCE,
    });

    // Fórmula que exige um termo customizado inexistente nas métricas
    const formulaExigente: FormulaDefinition = {
      id: "formula-exigente",
      name: "Fórmula Exigente",
      description: "Exige métrica inexistente",
      unit: "points",
      revision: 1,
      terms: [{ metric: "metricaInexistente" as unknown as MetricField, weight: 1.0, enabled: true }],
    };

    const reevaluated = reEvaluateRunManifest(initialManifest, formulaExigente);
    const attempt = reevaluated.attempts[0];

    // O score deve ser Infinity com status unavailable, NÃO o score antigo
    expect(attempt.score).toBe(Infinity);
    expect(attempt.scoreBreakdown?.status).toBe("unavailable");
    expect(attempt.scoreBreakdown?.unavailableReason).toContain("metricaInexistente");
    expect(attempt.eligibility?.isEligible).toBe(true); // Experimental score unavailable does not invalidate complete physical metrics.
  });

  // Critério 9: catálogo gerador compatível resolve bruto sem referência humana
  it("catálogo gerador compatível resolve bruto sem referência humana", async () => {
    // Cenário sem nenhuma parada pré-definida (apenas entregas brutas com acessos e pacotes)
    const rawScenario = createIndividualScenario({
      id: "scen_raw_deliveries",
      title: "Cenário Bruto de Romaneio",
      deliveries: [
        { pointId: "raw_1", coordinate: { lat: -22.951, lng: -43.191 }, packages: [{ id: "k1" }], estimatedAccessMeters: 5 },
        { pointId: "raw_2", coordinate: { lat: -22.952, lng: -43.192 }, packages: [{ id: "k2" }], estimatedAccessMeters: 10 },
        { pointId: "raw_3", coordinate: { lat: -22.965, lng: -43.205 }, packages: [{ id: "k3" }], estimatedAccessMeters: 8 },
        { pointId: "raw_4", coordinate: { lat: -22.966, lng: -43.206 }, packages: [{ id: "k4" }], estimatedAccessMeters: 12 },
      ],
    });

    expect(rawScenario.stops).toBeUndefined();

    const groupedRecipe = registry.getRecipe("nearest-neighbor-grouped-v1")!;

    const manifest = await executeLabRun({
      runId: "run_catalog_raw_solve",
      scenario: rawScenario,
      roadProvider,
      roadGraphFingerprint: "graph_123",
      recipes: [groupedRecipe],
      formula: PRESET_MODELED_TIME,
    });

    expect(manifest.status).toBe("completed");
    expect(manifest.attempts).toHaveLength(1);

    const attempt = manifest.attempts[0];
    expect(attempt.status).toBe("completed");
    expect(attempt.validity).toBe("valid");
    expect(attempt.eligibility?.isEligible).toBe(true);
    expect(attempt.score).toBeGreaterThan(0);

    // Paradas geradas automaticamente pelo agrupador determinístico
    expect(attempt.stops).toBeDefined();
    expect(attempt.stops!.length).toBeGreaterThan(0);
    const totalCoveredDeliveries = (attempt.stops ?? []).reduce((sum: number, s) => sum + s.deliveryIds.length, 0);
    expect(totalCoveredDeliveries).toBe(4);
  });

  it("limite de pacotes zero nao torna as receitas inelegiveis", async () => {
    const rawScenario = createIndividualScenario({
      id: "scen_zero_limit",
      title: "Limite zero",
      deliveries: [
        { pointId: "raw_1", coordinate: { lat: -22.951, lng: -43.191 }, packages: [{ id: "k1" }], estimatedAccessMeters: 5 },
        { pointId: "raw_2", coordinate: { lat: -22.952, lng: -43.192 }, packages: [{ id: "k2" }], estimatedAccessMeters: 10 },
        { pointId: "raw_3", coordinate: { lat: -22.965, lng: -43.205 }, packages: [{ id: "k3" }], estimatedAccessMeters: 8 },
      ],
    });
    const groupedRecipe = registry.getRecipe("nearest-neighbor-grouped-v1")!;

    // Limite de pacotes zero (sessao ou pacote antigo) e o antigo maximo de entregas zero: antes o
    // agrupamento lia "sem limite" e a elegibilidade "maximo 0", e nenhuma receita ficava elegivel (TASK-BG-045).
    // O limite de entregas nao existe mais no tipo: a configuracao antiga chega como dado salvo, nao como literal.
    const savedWithDeliveries = { enabled: true, maxWalkingRadiusMeters: 150, maxDeliveriesPerStop: 0 };
    const savedWithZeroPackages = { enabled: true, maxWalkingRadiusMeters: 150, maxPackagesPerStop: 0 };
    for (const [runId, legacy] of [
      ["run_zero_packages", savedWithZeroPackages],
      ["run_zero_deliveries", savedWithDeliveries],
    ] as const) {
      const zeroLimit = await executeLabRun({
        runId,
        scenario: rawScenario,
        roadProvider,
        roadGraphFingerprint: "graph_123",
        recipes: [groupedRecipe],
        formula: PRESET_MODELED_TIME,
        groupingConfig: legacy,
      });
      expect(zeroLimit.attempts[0].eligibility?.isEligible).toBe(true);
      expect(zeroLimit.groupingConfig?.maxPackagesPerStop).toBe(15);
      expect(zeroLimit.groupingConfig).not.toHaveProperty("maxDeliveriesPerStop");
    }
  });

  // Fatia E2b: orçamento na preparação não cria vencedor parcial
  it("orçamento na preparação não cria vencedor parcial", async () => {
    const recipes = [registry.getRecipe("imported-order-individual")!, registry.getRecipe("nearest-neighbor-road-v1")!];

    // Orçamento minúsculo de operações (1) que esgota imediatamente durante a preparação da matriz
    const manifest = await executeLabRun({
      runId: "run_budget_prep_exhaust",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_123",
      recipes,
      formula: PRESET_VEHICLE_DISTANCE,
      budget: {
        maxOperations: 1,
      },
    });

    expect(manifest.status).toBe("budget-exhausted");
    expect(manifest.attempts).toHaveLength(0);
    // Crítico: nenhum vencedor parcial é eleito quando a preparação não conclui
    expect(manifest.winningAttemptId).toBeNull();
  });

  it("repassa groupingConfig para agrupamento e preserva no manifesto final", async () => {
    const recipes = [registry.getRecipe("nearest-neighbor-grouped-v1")!];

    const customGrouping = {
      enabled: true,
      strategy: SEQUENTIAL_GROUPING_ID,
      searchRadiusMeters: 80,
      maxWalkingRadiusMeters: 80,
      maxWalkFromStopMeters: 100,
      maxLoopStreetMeters: 200,
      maxPackagesPerStop: 8,
    };

    const manifest = await executeLabRun({
      runId: "run_grouping_config_propagation",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_123",
      recipes,
      formula: PRESET_VEHICLE_DISTANCE,
      groupingConfig: customGrouping,
    });

    expect(manifest.status).toBe("completed");
    expect(manifest.groupingConfig).toEqual(customGrouping);
    expect(manifest.attempts[0].stops).toBeDefined();
  });
});

describe("core/runner.ts - referência humana avaliada (TASK-BG-032)", () => {
  const registry = new LabRegistry();
  const roadProvider = createMockRoadProvider();
  const scenario = createIndividualScenario({
    id: "scen_ref",
    title: "Cenário com referência",
    deliveries: [
      { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "pkg1" }] },
      { pointId: "p2", coordinate: { lat: -22.951, lng: -43.191 }, packages: [{ id: "pkg2" }] },
      { pointId: "p3", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "pkg3" }] },
    ],
  });
  const [d1, d2, d3] = scenario.importedOrder;
  const reference = {
    routeName: "Humano",
    stops: [
      { id: "h2", anchor: { position: { lat: -22.9505, lng: -43.1905 } }, deliveryIds: [d2, d1], packageCount: 2, kind: "grouped" as const, importedSequence: 1 },
      { id: "h1", anchor: { position: { lat: -22.9601, lng: -43.2001 } }, deliveryIds: [d3], packageCount: 1, kind: "singleton" as const, importedSequence: 2 },
    ],
    sequence: [d2, d1, d3],
    coverage: {
      plannedDeliveryIds: [d2, d1, d3],
      unplannedDeliveryIds: [],
      isComplete: true,
      isPartial: false,
      isEmpty: false,
      universeDeliveryCount: 3,
      plannedDeliveryCount: 3,
      unknownUniverse: false,
    },
  };
  const request = {
    runId: "with-reference",
    scenario,
    roadProvider,
    roadGraphFingerprint: "graph",
    recipes: [registry.getRecipe("nearest-neighbor-grouped-v1")!, registry.getRecipe("nearest-neighbor-road-v1")!],
    formula: PRESET_MODELED_TIME,
  };

  it("referência entra no manifesto sem alterar tentativas, vencedores nem coorte", async () => {
    const without = await executeLabRun(request);
    const withReference = await executeLabRun({ ...request, reference });
    const candidates = withReference.attempts.filter((a) => a.comparisonRole === "candidate");
    const physical = (a: (typeof candidates)[number]) => ({
      id: a.attemptId,
      sequence: a.routeSequence,
      stops: a.stops,
      metrics: a.metrics,
      score: a.score,
      context: a.comparisonContext,
      eligibility: a.eligibility,
    });
    expect(candidates.map(physical)).toEqual(without.attempts.map(physical));
    expect(withReference.winningAttemptId).toBe(without.winningAttemptId);
    expect(withReference.winnersByCohort).toEqual(without.winnersByCohort);
    const human = withReference.attempts.at(-1)!;
    expect(withReference.attempts).toHaveLength(without.attempts.length + 1);
    expect(human).toMatchObject({ recipeId: "human-reference", comparisonRole: "reference", executionMode: "grouped", status: "completed", validity: "valid" });
    expect(human.comparisonContext).toEqual(candidates[0].comparisonContext);
    expect(human.routeSequence).toEqual(["h2", "h1"]);
    expect(human.eligibility?.isEligible).toBe(false);
    expect(withReference.scenario?.referenceRoute).toBeUndefined();
  });

  it("reEvaluateRunManifest reescora a referência", async () => {
    const manifest = await executeLabRun({ ...request, reference });
    const human = manifest.attempts.at(-1)!;
    const rescored = reEvaluateRunManifest(manifest, PRESET_VEHICLE_DISTANCE).attempts.at(-1)!;
    expect(rescored.metrics).toEqual(human.metrics);
    expect(rescored.score).toBe(human.metrics!.vehicleDistanceMeters);
    expect(rescored.score).not.toBe(human.score);
    expect(rescored.eligibility?.isEligible).toBe(false);
  });

  it("accepts generic walking provider interface", async () => {
    let circuitCalled = false;
    const customWalkingProvider = {
      providerId: "custom-mock-walking",
      profileId: "test",
      findWalkingSegment(from: Coordinate, to: Coordinate) {
        return {
          distanceMeters: 10,
          durationSeconds: 10,
          path: [from, to],
          streetNames: [],
          isConnected: true,
          evidence: { source: "network" as const, category: "network" as const, providerId: "custom", profileId: "test", isNetworkProven: true, isCoincident: false },
        };
      },
      findWalkingCircuit(anchor: Coordinate, memberCoords: readonly Coordinate[]) {
        circuitCalled = true;
        return {
          distanceMeters: memberCoords.length * 20,
          durationSeconds: memberCoords.length * 20,
          path: [anchor, ...memberCoords, anchor],
          segments: [],
          isConnected: true,
          evidence: { source: "network" as const, category: "network" as const, providerId: "custom", profileId: "test", isNetworkProven: true, isCoincident: false },
        };
      },
    };

    const res = await executeLabRun({
      ...request,
      walkingProvider: customWalkingProvider,
    });
    expect(res.status).toBe("completed");
    expect(circuitCalled).toBe(true);
  });
});

describe("core/runner.ts - âncora do veículo na malha (TASK-BG-035)", () => {
  it("entrega individual soma o circuito a pe igual a parada unitaria agrupada", async () => {
    // Dois pinos dentro dos lotes, 500 m distantes: no agrupamento viram duas paradas unitárias.
    const graph = blockGraph();
    const raw = createIndividualScenario({
      id: "scen_anchor_runner",
      title: "Âncora na malha",
      deliveries: [
        { pointId: "p1", coordinate: at(100, 30), packages: [{ id: "pkg1" }] },
        { pointId: "p2", coordinate: at(600, 30), packages: [{ id: "pkg2" }] },
      ],
    });
    const { scenario } = assignVehicleAnchors(raw, graph);
    const registry = new LabRegistry();
    const manifest = await executeLabRun({
      runId: "anchor_on_road",
      scenario,
      roadProvider: new LocalRoadProvider(graph, { fallbackOnUnreachable: true }),
      walkingProvider: new LocalWalkingProvider(graph, { fallbackOnUnreachable: true }),
      roadGraphFingerprint: "block",
      recipes: [registry.getRecipe("imported-order-individual")!, registry.getRecipe("imported-order-grouped")!],
      formula: PRESET_MODELED_TIME,
    });

    const [individual, grouped] = manifest.attempts;
    expect(grouped.stops?.map((s) => s.deliveryIds.length)).toEqual([1, 1]);

    // Toda entrega é parada: o carro para na via e a ida e volta a pé até o pino entra na caminhada. Desde a
    // TASK-BG-043 o carro já para em frente ao endereço (rede 0) e a caminhada é o trecho final, como acesso.
    const totalWalk = (attempt: typeof individual) => attempt.metrics!.walkStreetMeters + attempt.metrics!.estimatedAccessMeters;
    expect(totalWalk(individual)).toBeGreaterThan(100);
    expect(totalWalk(individual)).toBeCloseTo(totalWalk(grouped), 6);
    expect(individual.metrics!.walkingSeconds).toBeCloseTo(grouped.metrics!.walkingSeconds, 0);

    // O veículo termina cada trecho na âncora (na rua), em frente ao endereço.
    const legsToDeliveries = individual.legs!.filter((leg) => leg.toDeliveryId);
    expect(legsToDeliveries.length).toBeGreaterThan(0);
    for (const leg of legsToDeliveries) {
      const delivery = scenario.deliveries.find((d) => d.id === leg.toDeliveryId)!;
      const vehicleEnd = leg.vehiclePathCoordinates[leg.vehiclePathCoordinates.length - 1];
      expect(haversine(vehicleEnd, delivery.roadProjection.position)).toBeLessThan(1);
      expect(haversine(vehicleEnd, delivery.coordinate)).toBeGreaterThan(25);
    }
  });

  it("agrupa pela receita escolhida no card e registra no protocolo", async () => {
    // TASK-BG-046: A, B e C a 0, 40 e 80 m, no máximo 50 m a pé desde a parada. O legado começa em A e deixa C
    // de fora; o hierárquico põe a âncora em frente a B e atende os três numa parada.
    const base = { lat: -22.984, lng: -43.205 };
    const east = (m: number): Coordinate => ({ lat: base.lat, lng: base.lng + m / (111_195 * Math.cos((base.lat * Math.PI) / 180)) });
    const straight = (from: Coordinate, to: Coordinate) => {
      const d = Math.round(haversine(from, to));
      return {
        distanceMeters: d,
        durationSeconds: d,
        path: [from, to],
        streetNames: [],
        isConnected: true,
        evidence: { source: "network" as const, category: "network" as const, providerId: "t", isNetworkProven: true, isCoincident: d === 0 },
      };
    };
    const straightWalker: WalkingRoutingProvider = {
      findWalkingSegment: straight,
      findWalkingCircuit: (anchor, members) => {
        const hops = [anchor, ...members, anchor];
        const segments = hops.slice(1).map((to, i) => straight(hops[i], to));
        const meters = segments.reduce((sum, s) => sum + s.distanceMeters, 0);
        return { distanceMeters: meters, durationSeconds: meters, path: hops, segments, isConnected: true, evidence: segments[0].evidence };
      },
    };
    const scenario = createIndividualScenario({
      id: "scen_receita_agrupamento",
      title: "Receita de agrupamento",
      deliveries: [0, 40, 80].map((m, i) => ({ pointId: `r${i + 1}`, coordinate: east(m), packages: [{ id: `r${i + 1}k` }] })),
    });
    const registry = new LabRegistry();
    const run = (strategy: string) =>
      executeLabRun({
        runId: `receita_${strategy}`,
        scenario,
        roadProvider: createMockRoadProvider(),
        walkingProvider: straightWalker,
        roadGraphFingerprint: "simple",
        recipes: [registry.getRecipe("imported-order-grouped")!],
        formula: PRESET_MODELED_TIME,
        groupingConfig: { enabled: true, strategy, maxWalkingRadiusMeters: 150, searchRadiusMeters: 150, maxWalkFromStopMeters: 50, maxLoopStreetMeters: 1000 },
      });
    const hierarchical = await run(HIERARCHICAL_GROUPING_ID);
    const legacy = await run(SEQUENTIAL_GROUPING_ID);
    const old = await run("density");

    expect(hierarchical.attempts[0].stops).toHaveLength(1);
    expect(legacy.attempts[0].stops).toHaveLength(2);
    expect(hierarchical.groupingConfig?.strategy).toBe(HIERARCHICAL_GROUPING_ID);
    expect(legacy.groupingConfig?.strategy).toBe(SEQUENTIAL_GROUPING_ID);
    // Valor antigo do card ("density") usa a receita padrão.
    expect(old.groupingConfig?.strategy).toBe(HIERARCHICAL_GROUPING_ID);
    // Agrupamentos diferentes não são o mesmo protocolo de comparação.
    expect(hierarchical.attempts[0].comparisonContext?.protocolFingerprint).not.toBe(legacy.attempts[0].comparisonContext?.protocolFingerprint);
    expect(hierarchical.attempts[0].comparisonContext?.protocolFingerprint).toBe(old.attempts[0].comparisonContext?.protocolFingerprint);
  });

  it("caminhada agrupada avaliada com a distancia do tracado do motor", async () => {
    // TASK-BG-040: depois do agrupamento o motor traça os circuitos (Valhalla /route) e a avaliação usa
    // essa distância. Aqui o "traçado" dá a volta no quarteirão: o dobro da matriz em cada perna.
    const graph = blockGraph();
    let routed = false;
    const prepared: { anchor: Coordinate; points: readonly Coordinate[] }[] = [];
    const segment = (from: Coordinate, to: Coordinate) => {
      const meters = Math.round(haversine(from, to)) * (routed ? 2 : 1);
      return {
        distanceMeters: meters,
        durationSeconds: meters,
        path: routed ? [from, { lat: from.lat, lng: to.lng }, to] : [from, to],
        streetNames: routed ? ["Rua do Tracado"] : [],
        isConnected: true,
        evidence: { source: "network" as const, category: "network" as const, providerId: "fake", isNetworkProven: true, isCoincident: meters === 0 },
      };
    };
    const tracingWalker: WalkingRoutingProvider = {
      findWalkingSegment: segment,
      findWalkingCircuit: (anchor, members) => {
        const hops = [anchor, ...members, anchor];
        const segments = hops.slice(1).map((to, i) => segment(hops[i], to));
        const meters = segments.reduce((sum, s) => sum + s.distanceMeters, 0);
        return { distanceMeters: meters, durationSeconds: meters, path: hops, segments, isConnected: true, evidence: segments[0].evidence };
      },
      prepararCircuitos: async (circuits) => {
        prepared.push(...circuits);
        routed = true;
        return { routed: circuits.length, failed: 0, maxDivergenceMeters: 40 };
      },
    };
    const raw = createIndividualScenario({
      id: "scen_tracado",
      title: "Tracado do motor",
      deliveries: [
        { pointId: "t1", coordinate: at(100, 30), packages: [{ id: "pkg1" }] },
        { pointId: "t2", coordinate: at(140, 30), packages: [{ id: "pkg2" }] },
      ],
    });
    const { scenario } = assignVehicleAnchors(raw, graph);
    const registry = new LabRegistry();
    const manifest = await executeLabRun({
      runId: "tracado_motor",
      scenario,
      roadProvider: new LocalRoadProvider(graph, { fallbackOnUnreachable: true }),
      walkingProvider: tracingWalker,
      roadGraphFingerprint: "block",
      recipes: [registry.getRecipe("imported-order-grouped")!],
      formula: PRESET_MODELED_TIME,
      groupingConfig: { enabled: true, maxWalkingRadiusMeters: 500, searchRadiusMeters: 500, maxWalkFromStopMeters: 10_000, maxLoopStreetMeters: 10_000 },
    });

    const attempt = manifest.attempts[0];
    expect(attempt.stops).toHaveLength(1);
    // O motor recebeu o circuito da parada: âncora e pontos em frente aos endereços.
    const stop = attempt.stops![0];
    const curbs = stop.deliveryIds.map((id) => scenario.deliveries.find((d) => d.id === id)!.roadProjection.position);
    expect(prepared).toContainEqual({ anchor: stop.anchor.position, points: curbs });
    // A conta usa o traçado: cada perna pela rede vale o dobro da matriz, e os trechos levam as vias.
    const metric = attempt.stopMetrics![0];
    const matrixLoop = [stop.anchor.position, ...curbs, stop.anchor.position].slice(1).reduce((sum, to, i, arr) => sum + Math.round(haversine(i === 0 ? stop.anchor.position : arr[i - 1], to)), 0);
    expect(metric.walkStreetMeters).toBe(matrixLoop * 2);
    expect(metric.walkSegments!.every((s) => s.streetNames.includes("Rua do Tracado"))).toBe(true);
    expect(metric.walkLegs!.reduce((sum, leg) => sum + leg.networkMeters, 0)).toBe(matrixLoop * 2);
    expect(attempt.metrics!.walkStreetMeters).toBe(matrixLoop * 2);
    expect(attempt.diagnostics?.join(" ")).toContain("Caminhada pelo traçado do motor: 1 parada(s)");
  });

  it("endereco encaixado na ancora ainda caminha o trecho final ate o pino", async () => {
    // Como o Valhalla: o motor encaixa cada ponto na rua (y = 0) e mede dali, então o pino a 30 m dentro do
    // lote cai em cima da âncora e a caminhada pela rede dá 0 m (TASK-BG-043).
    const graph = blockGraph();
    const street = at(0, 0).lat;
    const snapped = (c: Coordinate): Coordinate => ({ lat: street, lng: c.lng });
    const segment = (from: Coordinate, to: Coordinate) => {
      const meters = Math.round(haversine(snapped(from), snapped(to)));
      return {
        distanceMeters: meters,
        durationSeconds: meters,
        path: [from, to],
        streetNames: [],
        isConnected: true,
        evidence: { source: "network" as const, category: "network" as const, providerId: "snap", isNetworkProven: true, isCoincident: meters === 0 },
      };
    };
    const snappingWalker: WalkingRoutingProvider = {
      findWalkingSegment: segment,
      findWalkingCircuit: (anchor, members) => {
        const hops = [anchor, ...members, anchor];
        const segments = hops.slice(1).map((to, i) => segment(hops[i], to));
        const meters = segments.reduce((sum, s) => sum + s.distanceMeters, 0);
        return { distanceMeters: meters, durationSeconds: meters, path: hops, segments, isConnected: true, evidence: segments[0].evidence };
      },
    };
    const raw = createIndividualScenario({
      id: "scen_snap_anchor",
      title: "Pino encaixado na âncora",
      deliveries: [
        { pointId: "p1", coordinate: at(100, 30), packages: [{ id: "pkg1" }] },
        { pointId: "p2", coordinate: at(600, 30), packages: [{ id: "pkg2" }] },
      ],
    });
    const { scenario } = assignVehicleAnchors(raw, graph);
    const registry = new LabRegistry();
    const manifest = await executeLabRun({
      runId: "snap_on_anchor",
      scenario,
      roadProvider: new LocalRoadProvider(graph, { fallbackOnUnreachable: true }),
      walkingProvider: snappingWalker,
      roadGraphFingerprint: "block",
      recipes: [registry.getRecipe("imported-order-individual")!, registry.getRecipe("imported-order-grouped")!],
      formula: PRESET_MODELED_TIME,
    });

    // Dois endereços, 30 m do ponto da rede ao pino, ida e volta: 120 m a pé nas duas modalidades, nunca 0.
    for (const attempt of manifest.attempts) {
      expect(attempt.metrics!.walkStreetMeters + attempt.metrics!.estimatedAccessMeters).toBeCloseTo(120, -1);
      expect(attempt.metrics!.walkingSeconds).toBeGreaterThan(100);
    }
    // Na individual, cada trecho até um endereço grava o trecho final ida e volta do endereço de chegada
    // (o primeiro endereço é a partida e não tem trecho de chegada).
    const individualLegs = manifest.attempts[0].legs!.filter((leg) => leg.toDeliveryId);
    expect(individualLegs.length).toBeGreaterThan(0);
    for (const leg of individualLegs) expect(leg.accessWalkMeters).toBeCloseTo(60, -1);
    // A distância desde a âncora, que o limite do card confere, também inclui o trecho final.
    const grouped = manifest.attempts[1];
    expect(grouped.constraintEvidence).toHaveLength(2);
    for (const evidence of grouped.constraintEvidence ?? []) expect(evidence.maxWalkFromAnchorMeters).toBeGreaterThanOrEqual(29);
    // Cada endereço fica guardado (TASK-BG-068): o maior deles é o máximo que a elegibilidade usa.
    for (const evidence of grouped.constraintEvidence ?? []) {
      expect(evidence.addresses?.length).toBeGreaterThan(0);
      expect(Math.max(...evidence.addresses!.map((a) => a.totalMeters))).toBeCloseTo(evidence.maxWalkFromAnchorMeters, 6);
      for (const address of evidence.addresses!) {
        expect(address.totalMeters).toBeCloseTo(address.networkMeters + address.finalLegMeters, 6);
        expect(address.walkingSeconds).toBeGreaterThan(0);
        expect(address.label).toBeTruthy();
      }
    }
  });
});

describe("core/runner.ts - limites do card aplicados (TASK-BG-038)", () => {
  it("manifesto e elegibilidade usam os limites aplicados do card", async () => {
    const graph = blockGraph();
    const raw = createIndividualScenario({
      id: "scen_limites_runner",
      title: "Limites do card",
      deliveries: [
        { pointId: "p1", coordinate: at(100, 30), packages: [{ id: "pkg1" }] },
        { pointId: "p2", coordinate: at(600, 30), packages: [{ id: "pkg2" }] },
      ],
    });
    const { scenario } = assignVehicleAnchors(raw, graph);
    const manifest = await executeLabRun({
      runId: "limites_card",
      scenario,
      roadProvider: new LocalRoadProvider(graph, { fallbackOnUnreachable: true }),
      walkingProvider: new LocalWalkingProvider(graph, { fallbackOnUnreachable: true }),
      roadGraphFingerprint: "block",
      recipes: [new LabRegistry().getRecipe("imported-order-grouped")!],
      formula: PRESET_MODELED_TIME,
      // Como a pagina mandava: so o raio, sem os dois limites que o card mostra.
      groupingConfig: { enabled: true, maxWalkingRadiusMeters: 150, searchRadiusMeters: 150 },
    });

    expect(manifest.groupingConfig?.maxLoopStreetMeters).toBe(120);
    expect(manifest.groupingConfig?.maxWalkFromStopMeters).toBe(200);
    const [attempt] = manifest.attempts;
    expect(attempt.comparisonContext?.limits?.maxLoopStreetMeters).toBe(120);
    // A evidencia "a pe desde a ancora" mede ate o endereco (~30 m da via), nao ate a ancora de rua do membro (0 m).
    expect(attempt.constraintEvidence).toHaveLength(2);
    for (const evidence of attempt.constraintEvidence ?? []) expect(evidence.maxWalkFromAnchorMeters).toBeGreaterThan(25);
  });
});

describe("core/runner.ts - receita que forma as próprias paradas (TASK-BG-082)", () => {
  it("avalia as paradas próprias de uma receita nativa", async () => {
    const graph = blockGraph();
    const raw = createIndividualScenario({
      id: "scen_own_stops",
      title: "Paradas próprias",
      deliveries: [
        { pointId: "p1", coordinate: at(100, 30), packages: [{ id: "pkg1" }] },
        { pointId: "p2", coordinate: at(150, 30), packages: [{ id: "pkg2" }] },
        { pointId: "p3", coordinate: at(500, 30), packages: [{ id: "pkg3" }] },
      ],
    });
    const { scenario } = assignVehicleAnchors(raw, graph);
    const [d1, d2, d3] = scenario.deliveries;
    // A parada de um endereço só tem a âncora movida 40 m: o runner precisa avaliar essa, não a padrão.
    const ownStops = [
      { id: "own-1", anchor: { position: at(120, 0) }, deliveryIds: [d1.id, d2.id], packageCount: 2, kind: "grouped" as const },
      { id: "own-2", anchor: { position: at(540, 0) }, deliveryIds: [d3.id], packageCount: 1, kind: "singleton" as const },
    ];
    let receivedGraph: unknown;
    const ownRecipe: Recipe = {
      id: "own-stops-recipe",
      name: "Receita com paradas próprias",
      description: "Forma as próprias paradas a partir da malha entregue pelo runner",
      revision: 1,
      groupingMode: "native",
      capabilities: { ...NATIVE_GROUPED_CAPABILITIES, formsOwnStops: true },
      parameters: {},
      execute: (ctx) => {
        receivedGraph = ctx.routing?.graph;
        return { sequence: ["own-1", "own-2"], stops: ownStops, operationsCount: 1, budgetExhausted: false, diagnostics: [] };
      },
    };
    const events: LabRunEvent[] = [];
    const registry = new LabRegistry();
    const manifest = await executeLabRun({
      runId: "own_stops",
      scenario,
      roadProvider: new LocalRoadProvider(graph, { fallbackOnUnreachable: true }),
      walkingProvider: new LocalWalkingProvider(graph, { fallbackOnUnreachable: true }),
      roadGraph: graph,
      roadGraphFingerprint: "block",
      recipes: [registry.getRecipe("imported-order-individual")!, ownRecipe],
      formula: PRESET_MODELED_TIME,
      onEvent: createLabRunEventPublisher("own_stops", (event) => events.push(event)),
    });

    expect(receivedGraph).toBe(graph);
    const [individual, own] = manifest.attempts;
    expect(individual.status).toBe("completed");
    expect(individual.routeSequence).toHaveLength(3);
    expect(own.status).toBe("completed");
    expect(own.executionMode).toBe("grouped");
    expect(own.stops).toEqual(ownStops);
    expect(own.metrics?.stopCount).toBe(2);
    const lastLeg = own.legs!.at(-1)!;
    expect(haversine(lastLeg.vehiclePathCoordinates.at(-1)!, at(540, 0))).toBeLessThan(1);
    expect(own.metrics?.walkStreetMeters).toBeGreaterThan(0);
    // Só a matriz das entregas: a receita forma as próprias paradas, sem o agrupamento comum.
    const matrices = events.filter((event) => event.type === "matrix.started").map((event) => (event.type === "matrix.started" ? event.data.matrixId : ""));
    expect(matrices).toEqual(["deliveries"]);
  });

  it("sem malha, a receita que forma as próprias paradas sai incompatível sem executar", async () => {
    const raw = createIndividualScenario({
      id: "scen_no_graph",
      title: "Sem malha",
      deliveries: [{ pointId: "p1", coordinate: at(100, 30), packages: [{ id: "pkg1" }] }],
    });
    let executed = false;
    const ownRecipe: Recipe = {
      id: "own-stops-no-graph",
      name: "Receita com paradas próprias",
      description: "Precisa da malha",
      revision: 1,
      groupingMode: "native",
      capabilities: { ...NATIVE_GROUPED_CAPABILITIES, formsOwnStops: true },
      parameters: {},
      execute: () => {
        executed = true;
        throw new Error("não deveria executar sem malha");
      },
    };
    const manifest = await executeLabRun({
      runId: "own_stops_no_graph",
      scenario: raw,
      roadProvider: createMockRoadProvider(),
      roadGraph: null,
      roadGraphFingerprint: "synthetic",
      recipes: [ownRecipe],
      formula: PRESET_MODELED_TIME,
    });

    expect(executed).toBe(false);
    const [attempt] = manifest.attempts;
    expect(attempt.status).toBe("incompatible");
    expect(attempt.error).toContain("malha OSM");
  });
});

describe("core/runner.ts - malha sem caminho não é estimada (TASK-BG-093)", () => {
  const registry = new LabRegistry();
  const gapScenario = createIndividualScenario({
    id: "scen_gap",
    title: "Cenário com ponto fora da malha",
    deliveries: [
      { pointId: "Rua A, 10", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "g1" }] },
      { pointId: "Rua B, 20", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "g2" }] },
      { pointId: "Clube, S/n", coordinate: { lat: -22.97, lng: -43.21 }, packages: [{ id: "g3" }] },
    ],
  });
  const START = { lat: -22.94, lng: -43.18 };
  const endpoints = { start: { kind: "externalCoordinate" as const, externalCoordinate: START }, end: { kind: "free" as const } };
  const key = (c: Coordinate) => `${c.lat.toFixed(5)},${c.lng.toFixed(5)}`;
  /** Provedor que não tem caminho nos pares listados, como uma malha que não cobre o acesso. */
  const providerWithout = (blocked: readonly [Coordinate, Coordinate][]): RoadRoutingProvider => {
    const base = createMockRoadProvider();
    const cut = new Set(blocked.map(([a, b]) => `${key(a)}>${key(b)}`));
    return {
      providerId: "local-road",
      findRoute(from, to) {
        if (!cut.has(`${key(from)}>${key(to)}`)) return base.findRoute(from, to);
        return {
          distanceMeters: Infinity,
          durationSeconds: Infinity,
          path: null,
          streetNames: [],
          isConnected: false,
          evidence: { source: "unavailable", category: "unavailable", providerId: "local-road", reason: "unreachable-no-network-path", isNetworkProven: false, isCoincident: false },
        } as unknown as RoadRouteSegment;
      },
    };
  };
  const [a, b, c] = gapScenario.deliveries;

  it("ponto sem caminho faz só a receita falhar, com o motivo, sem calcular", async () => {
    let executeCalled = false;
    const spyRecipe: Recipe = {
      ...registry.getRecipe("imported-order-individual")!,
      id: "spy-individual",
      execute: (ctx) => {
        executeCalled = true;
        return registry.getRecipe("imported-order-individual")!.execute(ctx);
      },
    };
    // A partida não alcança o clube: nenhum trecho de lugar nenhum chega até ele, como no acesso pela pista oposta.
    const blocked: [Coordinate, Coordinate][] = [START, a.coordinate, b.coordinate].map((from) => [from, c.coordinate]);
    const manifest = await executeLabRun({
      runId: "run_gap",
      scenario: gapScenario,
      roadProvider: providerWithout(blocked),
      roadGraphFingerprint: "graph_gap",
      recipes: [spyRecipe, registry.getRecipe("nearest-neighbor-road-v1")!],
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints,
    });

    expect(executeCalled).toBe(false);
    expect(manifest.status).toBe("completed");
    expect(manifest.attempts.map((attempt) => attempt.status)).toEqual(["failed", "failed"]);
    const [attempt] = manifest.attempts;
    expect(attempt.error).toContain("A receita não foi calculada");
    expect(attempt.error).toContain('"Clube, S/n" (-22.970000, -43.210000)');
    expect(attempt.error).toContain("não há caminho da partida");
    expect(attempt.error).toContain("Carregue uma malha maior");
    expect(attempt.legs).toBeUndefined();
  });

  it("trecho sem caminho na rota escolhida vira falha detalhada", async () => {
    // Todos alcançáveis, mas a ordem importada passa de A para B, que a malha não liga nesse sentido.
    const manifest = await executeLabRun({
      runId: "run_gap_leg",
      scenario: gapScenario,
      roadProvider: providerWithout([[a.coordinate, b.coordinate]]),
      roadGraphFingerprint: "graph_gap",
      recipes: [registry.getRecipe("imported-order-individual")!],
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints,
    });

    const [attempt] = manifest.attempts;
    expect(attempt.status).toBe("failed");
    expect(attempt.error).toContain("usa 1 trecho(s) sem caminho na malha");
    expect(attempt.error).toContain('Trecho 2, de veículo: de "Rua A, 10" (-22.950000, -43.190000) para "Rua B, 20" (-22.960000, -43.200000)');
    expect(attempt.eligibility?.isEligible).toBe(false);
    expect(attempt.legs?.some((leg) => leg.evidence?.source === "fallback")).toBe(false);
    // Discriminação: com o caminho, a mesma receita conclui.
    const ok = await executeLabRun({
      runId: "run_gap_ok",
      scenario: gapScenario,
      roadProvider: providerWithout([]),
      roadGraphFingerprint: "graph_gap",
      recipes: [registry.getRecipe("imported-order-individual")!],
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints,
    });
    expect(ok.attempts[0].status).toBe("completed");
  });

  it("avisos da receita chegam à tentativa", async () => {
    const warned: Recipe = {
      ...registry.getRecipe("imported-order-individual")!,
      id: "warned-individual",
      execute: async (ctx) => ({ ...(await registry.getRecipe("imported-order-individual")!.execute(ctx)), warnings: ["Parada candidata descartada: teste"] }),
    };
    const manifest = await executeLabRun({
      runId: "run_warn",
      scenario: gapScenario,
      roadProvider: providerWithout([]),
      roadGraphFingerprint: "graph_gap",
      recipes: [warned],
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints,
    });
    expect(manifest.attempts[0].warnings).toEqual(["Parada candidata descartada: teste"]);
  });

  it("receita sem rota, havendo entregas, falha com o diagnóstico dela", async () => {
    const empty: Recipe = {
      ...registry.getRecipe("imported-order-individual")!,
      id: "empty-individual",
      execute: async () => ({ sequence: [], operationsCount: 1, budgetExhausted: false, diagnostics: ["Google OR-Tools falhou ou não encontrou rota viável [ROUTING_FAIL]"] }),
    };
    const manifest = await executeLabRun({
      runId: "run_empty",
      scenario: gapScenario,
      roadProvider: providerWithout([]),
      roadGraphFingerprint: "graph_gap",
      recipes: [empty, registry.getRecipe("imported-order-individual")!],
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints,
    });
    const [attempt, next] = manifest.attempts;
    expect(attempt.status).toBe("failed");
    expect(attempt.error).toContain("A receita não devolveu rota para 3 entrega(s).");
    expect(attempt.error).toContain("- Google OR-Tools falhou ou não encontrou rota viável [ROUTING_FAIL]");
    expect(attempt.metrics).toBeUndefined();
    expect(next.status).toBe("completed");
  });
});
