/**
 * core/runner.ts - Executor de rodadas experimentais do routing-lab.
 *
 * Princípios de execução:
 * 1. Preparação comum: pré-computa matrizes viárias dirigidas (entregas e âncoras de paradas).
 * 2. Suporte multimodal integrado: executa tanto receitas individuais quanto agrupadas (D1/D2a/D2b).
 * 3. Execução sequencial: avalia cada receita com isolamento de falhas e orçamento por operações determinísticas.
 * 4. Avaliação neutra e independente: recalcula métricas físicas e score por fórmula sem confiar na saída crua do algoritmo.
 * 5. Reavaliação pura em O(1): reavalia soluções completadas sob nova régua sem reinvocar a busca.
 * 6. Validade e Elegibilidade: verifica cobertura, integridade e elegibilidade sem deixar rota parcial vencer por score menor.
 * 7. Cancelamento cooperativo: cancelamento preserva todas as tentativas já finalizadas, marcando a rodada como 'cancelled'.
 */

import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "./types";
import type { ExportedRouteReference, LabStop, Scenario, ScenarioEndpoints, OperationalAssumptions } from "./types";
import { createRecipeSnapshot, type Recipe, type RecipeExecutionContext } from "./recipe";
import type { FormulaDefinition } from "../formulas/definition";
import type { GroupingConfig } from "./grouping";
import { resolveGroupingConfig } from "../grouping/strategies";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import { LocalWalkingProvider, type WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { buildDirectedDistanceMatrix, buildDirectedDistanceMatrixAsync, type DirectedDistanceMatrix, type MatrixPoint } from "../providers/matrix";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { evaluateRoute } from "./evaluate";
import { evaluateFormula } from "../formulas/evaluate";
import { createEffectiveObjectiveEvaluator } from "./objective";
import { buildPreRoutingGroupsAsync } from "../grouping/preRouting";
import { prepareStopSequenceAdapter, reconstructGroupedSolution } from "./stopAdapter";
import { BudgetController, type BudgetOptions, BudgetExhaustedError, ExecutionCancelledError } from "./budget";
import { type ComparisonContext, type LabRunManifest, type LabRunAttempt, type LabRunStatus, createLabRunManifest, canonicalJsonStringify, sha256, computeFormulaFingerprint } from "./manifest";
import { validateEndpoints } from "./endpoints";
import { projectExecutableScenario } from "./scenario";
import { walkTarget } from "./vehicleAnchor";
import { countedFinalLegMeters, measureAnchorWalk } from "./walkBreakdown";
import { evaluateAttemptEligibility, getWinningAttemptId, computeCohortWinners } from "./eligibility";
import { HUMAN_REFERENCE_RECIPE_ID, evaluateReferenceAttempt, resolveReferenceStops, type ReferenceRunAttempt } from "./referenceEvaluation";
import { LabRunEventSinkError, type LabRunEventPublisher } from "./runEvents";
import { describeMissingLegs, describeRequiredPointGaps, findRequiredPointGaps, type GapPointLabel, type MissingLegInfo } from "./networkGaps";
import { resolveOperatorRouteAnchorsParameters } from "../algorithms/operatorRouteAnchors";
import { buildRouteReadingFromAttempt, DEFAULT_DOOR_PASS_METERS } from "./routeReading";

/** Ponto obrigatório sem caminho na malha: a receita não é calculada (TASK-BG-093). */
class NetworkGapError extends Error {}

export interface LabAttemptProgress {
  readonly runId: string;
  readonly recipeId: string;
  readonly currentRecipeIndex: number;
  readonly totalRecipes: number;
  readonly operationsUsed: number;
  readonly percentComplete: number;
}

export interface LabRunRequest {
  readonly runId: string;
  readonly scenario: Scenario;
  readonly roadProvider: RoadRoutingProvider;
  readonly roadGraphFingerprint: string;
  /** Malha da rodada, entregue às receitas que formam as próprias paradas (TASK-BG-082). */
  readonly roadGraph?: RoadGraph | null;
  readonly recipes: readonly Recipe[];
  readonly formula: FormulaDefinition;
  readonly groupingConfig?: GroupingConfig;
  readonly endpoints?: ScenarioEndpoints;
  readonly budget?: BudgetOptions;
  readonly seed?: number;
  readonly captureDecisionTrace?: boolean;
  /** Conta da receita Âncoras nesta rodada. */
  readonly anchorSolver?: "typescript" | "rust";
  readonly walkingProvider?: WalkingRoutingProvider;
  readonly stops?: readonly LabStop[];
  readonly assumptions?: Partial<OperationalAssumptions>;
  /** Roteiro humano a avaliar depois das receitas. Campo próprio: a barreira apaga `scenario.referenceRoute`. */
  readonly reference?: ExportedRouteReference;
  readonly onEvent?: LabRunEventPublisher;
  readonly onAttemptProgress?: (progress: LabAttemptProgress) => void;
  readonly onAttemptComplete?: (attempt: LabRunAttempt) => void;
}

export interface ComparisonContextInput {
  readonly runId: string;
  /** Cenário já projetado para execução. */
  readonly scenario: Scenario;
  readonly endpoints: ScenarioEndpoints;
  readonly assumptions: OperationalAssumptions;
  readonly roadGraphFingerprint: string;
  readonly formula: FormulaDefinition;
  readonly groupingConfig?: GroupingConfig;
  readonly fixedStops?: readonly LabStop[];
}

/** Protocolo comum da rodada: o que precisa ser igual para duas tentativas serem comparáveis. */
export function buildComparisonContext(input: ComparisonContextInput): ComparisonContext {
  const { assumptions } = input;
  const deliveries = Object.freeze(
    input.scenario.deliveries
      .map((d) =>
        Object.freeze({ id: d.id, packageIds: Object.freeze(d.packages.map((p) => p.id).sort()), accessWalkMeters: d.estimatedAccessMeters * (assumptions.accessPolicy === "one_way" ? 1 : 2) })
      )
      .sort((a, b) => a.id.localeCompare(b.id))
  );
  const limits = input.groupingConfig ? Object.freeze({ ...input.groupingConfig }) : undefined;
  return Object.freeze({
    version: 1 as const,
    runId: input.runId,
    protocolFingerprint: sha256(
      canonicalJsonStringify({
        deliveries: input.scenario.deliveries
          .map((d) => ({
            id: d.id,
            pointId: d.pointId,
            coordinate: d.coordinate,
            roadProjection: d.roadProjection,
            estimatedAccessMeters: d.estimatedAccessMeters,
            packageIds: d.packages.map((p) => p.id).sort(),
          }))
          .sort((a, b) => a.id.localeCompare(b.id)),
        endpoints: input.endpoints,
        assumptions,
        graph: input.roadGraphFingerprint,
        limits: limits
          ? {
              maxWalkingRadiusMeters: limits.maxWalkingRadiusMeters,
              maxWalkFromStopMeters: limits.maxWalkFromStopMeters,
              maxLoopStreetMeters: limits.maxLoopStreetMeters,
              maxTotalWalkMeters: limits.maxTotalWalkMeters,
              maxPackagesPerStop: limits.maxPackagesPerStop,
              // Agrupamentos diferentes não são o mesmo protocolo de comparação (TASK-BG-046)
              groupingStrategy: limits.strategy,
            }
          : null,
      })
    ),
    formulaFingerprint: computeFormulaFingerprint(input.formula),
    deliveries,
    endpoints: Object.freeze({ start: Object.freeze({ ...input.endpoints.start }), end: Object.freeze({ ...input.endpoints.end }) }),
    limits,
    fixedPartitionFingerprint: input.fixedStops ? sha256(canonicalJsonStringify(input.fixedStops)) : undefined,
  });
}

/**
 * Traça pelo motor os circuitos a pé das paradas antes de avaliar (TASK-BG-040): no Valhalla, a avaliação
 * passa a usar a distância, o traçado e as vias do /route pedestre. Motor sem traçado próprio (A*) não
 * faz nada. Devolve a linha de diagnóstico, ou undefined.
 */
export async function prepareWalkingCircuits(walkingProvider: WalkingRoutingProvider, stops: readonly LabStop[], scenario: Scenario, signal?: AbortSignal): Promise<string | undefined> {
  if (!walkingProvider.prepararCircuitos) return undefined;
  const deliveries = new Map(scenario.deliveries.map((d) => [d.id, d]));
  const circuits = stops
    .map((stop) => ({ anchor: stop.anchor.position, points: stop.deliveryIds.flatMap((id) => (deliveries.has(id) ? [walkTarget(deliveries.get(id)!)] : [])) }))
    .filter((circuit) => circuit.points.length > 0);
  const result = await walkingProvider.prepararCircuitos(circuits, signal);
  if (result.routed === 0 && result.failed === 0) return undefined;
  return `Caminhada pelo traçado do motor: ${result.routed} parada(s) traçada(s), ${result.failed} com a distância da matriz (falha do traçado); maior diferença matriz x traçado numa perna: ${Math.round(result.maxDivergenceMeters)} m.`;
}

export async function executeLabRun(request: LabRunRequest): Promise<LabRunManifest> {
  // Os limites do card valem como o card mostra: agrupamento, elegibilidade, contexto e manifesto leem a
  // mesma configuração normalizada (TASK-BG-038).
  const usesGrouping = request.recipes.some((r) => r.capabilities.grouping !== "none" || r.groupingMode === "adapted" || r.groupingMode === "native");
  request = {
    ...request,
    scenario: projectExecutableScenario(request.scenario),
    groupingConfig: request.groupingConfig || usesGrouping ? resolveGroupingConfig(request.groupingConfig) : undefined,
  };
  const startTime = Date.now();
  const activeEndpoints = request.endpoints ?? request.scenario.endpoints;

  const assumptions = Object.freeze({ ...DEFAULT_OPERATIONAL_ASSUMPTIONS, ...request.assumptions });
  const limits = request.groupingConfig ? Object.freeze({ ...request.groupingConfig }) : undefined;
  const fixedStops = request.stops?.length ? request.stops : request.scenario.stops?.length ? request.scenario.stops : undefined;
  const comparisonContext = buildComparisonContext({
    runId: request.runId,
    scenario: request.scenario,
    endpoints: activeEndpoints,
    assumptions,
    roadGraphFingerprint: request.roadGraphFingerprint,
    formula: request.formula,
    groupingConfig: request.groupingConfig,
    fixedStops,
  });
  // 1. Validação de endpoints contra o cenário
  const validation = validateEndpoints(activeEndpoints, request.scenario);
  if (!validation.valid) {
    return {
      ...createLabRunManifest({
        runId: request.runId,
        scenario: request.scenario,
        roadGraphFingerprint: request.roadGraphFingerprint,
        endpoints: activeEndpoints,
        formula: request.formula,
        groupingConfig: request.groupingConfig,
        status: "failed",
        commonPreparationMs: 0,
        totalDurationMs: Date.now() - startTime,
        attempts: [],
        winningAttemptId: null,
      }),
      completedAt: new Date().toISOString(),
    };
  }

  // 2. Classificação de receitas: individuais vs agrupadas
  // Receitas que formam as próprias paradas não usam o agrupamento comum nem a matriz de paradas (TASK-BG-082).
  const hasGroupedRecipes = request.recipes.some((r) => !r.capabilities.formsOwnStops && (r.capabilities.grouping !== "none" || r.groupingMode === "adapted" || r.groupingMode === "native"));
  const hasIndividualRecipes = request.recipes.some((r) => (r.capabilities.grouping === "none" || !r.capabilities.grouping) && r.groupingMode !== "adapted" && r.groupingMode !== "native");

  const budgetController = new BudgetController(request.budget);
  budgetController.setPhase("preparation");

  const prepStart = Date.now();
  const walkingProvider = request.walkingProvider ?? new LocalWalkingProvider(null, { fallbackOnUnreachable: true });

  let deliveryMatrix: DirectedDistanceMatrix | null = null;
  let stopAdapter: ReturnType<typeof prepareStopSequenceAdapter> | null = null;
  let walkingTraceDiagnostic: string | undefined;
  let stopMatrix: DirectedDistanceMatrix | null = null;
  let commonPreparationMs = 0;

  const buildObservedMatrix = async (matrixId: "deliveries" | "stops", points: readonly MatrixPoint[]): Promise<DirectedDistanceMatrix> => {
    const totalPairs = points.length * points.length;
    request.onEvent?.({ type: "matrix.started", data: { matrixId, pointCount: points.length, totalPairs } });
    const progressStep = Math.max(1, Math.ceil(totalPairs / 100));
    let lastProgress = 0;
    const matrix = await buildDirectedDistanceMatrixAsync(points, request.roadProvider, {
      budget: budgetController,
      signal: request.budget?.abortSignal,
      onProgress: (completedPairs, total) => {
        if (completedPairs - lastProgress >= progressStep || completedPairs === total) {
          request.onEvent?.({ type: "matrix.progress", data: { matrixId, completedPairs, totalPairs: total } });
          lastProgress = completedPairs;
        }
      },
      onRowComplete: (row) => request.onEvent?.({ type: "matrix.row", data: { matrixId, row } }),
    });
    request.onEvent?.({ type: "matrix.completed", data: { matrixId, pointCount: points.length, totalPairs } });
    return matrix;
  };

  try {
    budgetController.checkCancelled();

    // 2.1 Preparação de matriz para receitas individuais (se houver)
    if (hasIndividualRecipes) {
      budgetController.setPhase("matrix");
      const deliveryPoints: MatrixPoint[] = request.scenario.deliveries.map((d) => ({
        id: d.id,
        coordinate: d.roadProjection?.position ?? d.coordinate,
      }));

      if (activeEndpoints.start.kind === "externalCoordinate" && activeEndpoints.start.externalCoordinate) {
        deliveryPoints.push({
          id: "start-external",
          coordinate: activeEndpoints.start.roadProjection?.position ?? activeEndpoints.start.externalCoordinate,
        });
      }

      if (activeEndpoints.end.kind === "externalCoordinate" && activeEndpoints.end.externalCoordinate) {
        deliveryPoints.push({
          id: "end-external",
          coordinate: activeEndpoints.end.roadProjection?.position ?? activeEndpoints.end.externalCoordinate,
        });
      }

      deliveryMatrix = await buildObservedMatrix("deliveries", deliveryPoints);
    }

    // 2.2 Preparação de paradas e matriz de âncoras para receitas agrupadas (se houver)
    if (hasGroupedRecipes) {
      budgetController.setPhase("grouping");
      let stops: readonly LabStop[];
      if (fixedStops) {
        stops = fixedStops;
      } else {
        // Agrupa romaneios brutos sem referência humana prévia
        const groupingResult = await buildPreRoutingGroupsAsync(request.scenario, walkingProvider, {
          ...request.groupingConfig,
          accessPolicy: assumptions.accessPolicy,
          budget: { controller: budgetController, signal: request.budget?.abortSignal },
        });
        stops = groupingResult.stops;
      }

      stopAdapter = prepareStopSequenceAdapter(stops, request.scenario);
      // Antes de avaliar: a caminhada de todas as receitas agrupadas usa o traçado do motor (TASK-BG-040)
      walkingTraceDiagnostic = await prepareWalkingCircuits(walkingProvider, stopAdapter.stops, request.scenario, request.budget?.abortSignal);

      const stopPoints: MatrixPoint[] = stopAdapter.stops.map((s) => ({
        id: s.id,
        coordinate: s.anchor.position,
      }));

      if (activeEndpoints.start.kind === "externalCoordinate" && activeEndpoints.start.externalCoordinate) {
        stopPoints.push({
          id: "start-external",
          coordinate: activeEndpoints.start.roadProjection?.position ?? activeEndpoints.start.externalCoordinate,
        });
      }

      if (activeEndpoints.end.kind === "externalCoordinate" && activeEndpoints.end.externalCoordinate) {
        stopPoints.push({
          id: "end-external",
          coordinate: activeEndpoints.end.roadProjection?.position ?? activeEndpoints.end.externalCoordinate,
        });
      }

      budgetController.setPhase("matrix");
      stopMatrix = await buildObservedMatrix("stops", stopPoints);
    }

    commonPreparationMs = Date.now() - prepStart;
  } catch (prepErr) {
    if (prepErr instanceof LabRunEventSinkError) throw prepErr;
    const isCancelled = prepErr instanceof ExecutionCancelledError || Boolean(request.budget?.abortSignal?.aborted);
    const isBudgetExhausted = prepErr instanceof BudgetExhaustedError;

    return {
      runId: request.runId,
      createdAt: new Date(startTime).toISOString(),
      completedAt: new Date().toISOString(),
      scenarioFingerprint: createLabRunManifest({
        runId: request.runId,
        scenario: request.scenario,
        roadGraphFingerprint: request.roadGraphFingerprint,
        endpoints: activeEndpoints,
        formula: request.formula,
      }).scenarioFingerprint,
      scenarioName: request.scenario.title,
      deliveryCount: request.scenario.deliveries.length,
      packageCount: request.scenario.deliveries.reduce((sum, d) => sum + d.packages.length, 0),
      scenario: request.scenario,
      roadGraphFingerprint: request.roadGraphFingerprint,
      endpoints: activeEndpoints,
      formula: request.formula,
      groupingConfig: request.groupingConfig,
      status: isCancelled ? "cancelled" : isBudgetExhausted ? "budget-exhausted" : "failed",
      commonPreparationMs: Date.now() - prepStart,
      totalDurationMs: Date.now() - startTime,
      attempts: [],
      winningAttemptId: null, // Orçamento ou cancelamento na preparação NÃO cria vencedor parcial
    };
  }

  // 2.3 Malha sem caminho não é estimada (TASK-BG-093): a receita que esbarra nela falha com o motivo e as demais seguem.
  const gapContext = { providerId: request.roadProvider.providerId, graphNodeCount: request.roadGraph?.coords.size };
  const deliveryLabels = new Map<string, GapPointLabel>(
    request.scenario.deliveries.map((d) => [d.id, { label: d.notes || d.pointId || d.id, coordinate: d.roadProjection?.position ?? d.coordinate, streetName: d.roadProjection?.streetName }])
  );
  const externalStart = activeEndpoints.start.kind === "externalCoordinate" && activeEndpoints.start.externalCoordinate ? activeEndpoints.start : null;
  const externalEnd = activeEndpoints.end.kind === "externalCoordinate" && activeEndpoints.end.externalCoordinate ? activeEndpoints.end : null;
  const startLabel: GapPointLabel | undefined = externalStart
    ? { label: "Partida do veículo", coordinate: externalStart.roadProjection?.position ?? externalStart.externalCoordinate, streetName: externalStart.roadProjection?.streetName }
    : undefined;
  const endLabel: GapPointLabel | undefined = externalEnd
    ? { label: "Chegada", coordinate: externalEnd.roadProjection?.position ?? externalEnd.externalCoordinate, streetName: externalEnd.roadProjection?.streetName }
    : activeEndpoints.end.kind === "returnToOrigin"
      ? startLabel
      : undefined;
  /** Rótulo de uma parada: o endereço (ou o primeiro e quantos mais), a rua e a coordenada da âncora. */
  const stopLabel = (stop: LabStop): GapPointLabel => {
    const first = deliveryLabels.get(stop.deliveryIds[0] ?? "")?.label ?? stop.id;
    return { label: stop.deliveryIds.length > 1 ? `${first} e mais ${stop.deliveryIds.length - 1} endereço(s)` : first, coordinate: stop.anchor.position, streetName: stop.anchor.streetName };
  };
  const requiredGapMessages = new Map<"deliveries" | "stops", string | null>();
  /** Motivo, se algum ponto obrigatório da matriz não tem caminho na malha; null quando todos têm. */
  const requiredGapMessage = (kind: "deliveries" | "stops"): string | null => {
    if (requiredGapMessages.has(kind)) return requiredGapMessages.get(kind)!;
    const matrix = kind === "deliveries" ? deliveryMatrix : stopMatrix;
    let message: string | null = null;
    if (matrix) {
      const labels = kind === "deliveries" ? deliveryLabels : new Map(stopAdapter!.stops.map((s) => [s.id, stopLabel(s)]));
      const pointIds = kind === "deliveries" ? request.scenario.deliveries.map((d) => d.id) : stopAdapter!.stops.map((s) => s.id);
      const gaps = findRequiredPointGaps(matrix, {
        pointIds,
        startId: externalStart ? "start-external" : undefined,
        endId: externalEnd ? "end-external" : activeEndpoints.end.kind === "returnToOrigin" && externalStart ? "start-external" : undefined,
      });
      if (gaps.length > 0) message = describeRequiredPointGaps(gaps, labels, { ...gapContext, start: startLabel, end: endLabel });
    }
    requiredGapMessages.set(kind, message);
    return message;
  };
  /** Trechos sem caminho na rota avaliada: de veículo, pelas pernas, e a pé, pelo circuito de cada parada. */
  const missingLegsOf = (legs: LabRunAttempt["legs"], stops: readonly LabStop[] | undefined, stopMetrics: LabRunAttempt["stopMetrics"], sequence: readonly string[]): MissingLegInfo[] => {
    const stopOfDelivery = new Map((stops ?? []).flatMap((s) => s.deliveryIds.map((id) => [id, s] as const)));
    const labelOf = (deliveryId: string | null, external: GapPointLabel | undefined): GapPointLabel | undefined => {
      if (deliveryId === null) return external;
      const stop = stopOfDelivery.get(deliveryId);
      return stop ? stopLabel(stop) : deliveryLabels.get(deliveryId);
    };
    const missing: MissingLegInfo[] = [];
    (legs ?? []).forEach((leg, index) => {
      if (leg.status !== "missing") return;
      missing.push({
        position: index + 1,
        mode: "vehicle",
        fromId: leg.fromDeliveryId ?? "partida",
        from: labelOf(leg.fromDeliveryId, startLabel),
        toId: leg.toDeliveryId ?? "chegada",
        to: labelOf(leg.toDeliveryId, endLabel),
      });
    });
    for (const metric of stopMetrics ?? []) {
      if (Number.isFinite(metric.totalWalkMeters)) continue;
      const stop = (stops ?? []).find((s) => s.id === metric.stopId);
      missing.push({ position: sequence.indexOf(metric.stopId) + 1, mode: "walking", fromId: metric.stopId, from: stop ? stopLabel(stop) : undefined, toId: metric.stopId, to: undefined });
    }
    return missing;
  };

  // 3. Estado da rodada pós-preparação
  let runStatus: LabRunStatus = "completed";
  const attempts: LabRunAttempt[] = [];

  // 4. Execução sequencial de cada receita selecionada
  for (let i = 0; i < request.recipes.length; i++) {
    const recipe = request.recipes[i];
    const attemptId = `${request.runId}_${recipe.id}`;
    const attemptStart = Date.now();
    const isGrouped = recipe.capabilities.grouping !== "none" || recipe.groupingMode === "adapted" || recipe.groupingMode === "native";

    const comparisonMetadata = { comparisonRole: "candidate" as const, executionMode: isGrouped ? ("grouped" as const) : ("individual" as const), comparisonContext };
    request.onAttemptProgress?.({
      runId: request.runId,
      recipeId: recipe.id,
      currentRecipeIndex: i + 1,
      totalRecipes: request.recipes.length,
      operationsUsed: budgetController.operationsUsed,
      percentComplete: Math.round((i / request.recipes.length) * 100),
    });

    try {
      budgetController.checkCancelled();

      // Checagem de capacidades dos extremos antes de executar
      let incompatibilityReason: string | null = null;
      if (recipe.capabilities.startPolicyKinds && !recipe.capabilities.startPolicyKinds.includes(activeEndpoints.start.kind)) {
        incompatibilityReason = `Receita não suporta a política de início "${activeEndpoints.start.kind}".`;
      } else if (recipe.capabilities.endPolicyKinds && !recipe.capabilities.endPolicyKinds.includes(activeEndpoints.end.kind)) {
        incompatibilityReason = `Receita não suporta a política de término "${activeEndpoints.end.kind}".`;
      } else if (recipe.capabilities.formsOwnStops && !(request.roadGraph && request.roadGraph.coords.size > 0)) {
        // Sem malha (modo sintético) não há rua onde ancorar: incompatível, não falha (TASK-BG-082).
        incompatibilityReason = "Receita precisa da malha OSM para escolher âncoras; a rodada está sem malha (modo sintético).";
      }

      if (incompatibilityReason) {
        const incompatibleAttempt: LabRunAttempt = {
          attemptId,
          recipeId: recipe.id,
          recipeName: recipe.name,
          recipeVersion: String(recipe.revision),
          recipeSnapshot: createRecipeSnapshot(recipe),
          ...comparisonMetadata,
          status: "incompatible",
          validity: "unsupported",
          operationsUsed: 0,
          stepsUsed: 0,
          durationMs: 0,
          error: incompatibilityReason,
          eligibility: {
            isEligible: false,
            profile: "strict",
            reasons: [incompatibilityReason],
            hasEstimates: false,
            isComplete: false,
            isValid: false,
          },
        };
        attempts.push(incompatibleAttempt);
        request.onAttemptComplete?.(incompatibleAttempt);
        continue;
      }

      // Ponto obrigatório sem caminho na malha: a receita não é calculada e falha com o motivo (TASK-BG-093).
      // A receita que forma as próprias paradas confere as dela.
      const gapMessage = recipe.capabilities.formsOwnStops ? null : requiredGapMessage(isGrouped ? "stops" : "deliveries");
      if (gapMessage) throw new NetworkGapError(gapMessage);

      // Prepara contexto de execução da receita com seu objetivo efetivo próprio
      const effectiveObjectiveFormula = recipe.objectiveFormula ?? request.formula;
      const objectiveEvaluator = createEffectiveObjectiveEvaluator(effectiveObjectiveFormula);

      const formsOwnStops = recipe.capabilities.formsOwnStops === true;
      const activeMatrix = formsOwnStops ? (deliveryMatrix ?? buildDirectedDistanceMatrix([], request.roadProvider)) : isGrouped ? stopMatrix! : deliveryMatrix!;

      const ctx: RecipeExecutionContext = {
        attemptId,
        onEvent: request.onEvent,
        scenario: request.scenario,
        matrix: activeMatrix,
        formula: effectiveObjectiveFormula,
        comparisonFormula: request.formula,
        assumptions,
        endpoints: activeEndpoints,
        budget: {
          maxOperations: request.budget?.maxOperations,
          timeoutMs: request.budget?.timeoutMs,
          abortSignal: request.budget?.abortSignal,
        },
        seed: request.seed,
        captureDecisionTrace: request.captureDecisionTrace ?? true,
        anchorSolver: request.anchorSolver,
        objectiveEvaluator,
        stops: isGrouped && !formsOwnStops ? stopAdapter!.stops : undefined,
        routing: formsOwnStops ? { graph: request.roadGraph ?? null, roadProvider: request.roadProvider, walkingProvider, assumptions } : undefined,
      };

      const execResult = await recipe.execute(ctx);
      budgetController.consumeOperations(execResult.operationsCount);
      if (execResult.incompatibleReason) {
        const reason = execResult.incompatibleReason;
        const incompatibleAttempt: LabRunAttempt = {
          attemptId,
          recipeId: recipe.id,
          recipeName: recipe.name,
          recipeVersion: String(recipe.revision),
          recipeSnapshot: createRecipeSnapshot(recipe),
          ...comparisonMetadata,
          status: "incompatible",
          validity: "unsupported",
          operationsUsed: execResult.operationsCount,
          stepsUsed: 0,
          durationMs: Date.now() - attemptStart,
          error: reason,
          eligibility: {
            isEligible: false,
            profile: "strict",
            reasons: [reason],
            hasEstimates: false,
            isComplete: false,
            isValid: false,
          },
        };
        attempts.push(incompatibleAttempt);
        request.onAttemptComplete?.(incompatibleAttempt);
        continue;
      }

      // Receita sem rota, havendo entregas, é falha com o que ela disse, nunca "concluída" com tudo zerado (TASK-BG-093).
      if (execResult.sequence.length === 0 && request.scenario.deliveries.length > 0) {
        const said = (execResult.diagnostics ?? []).filter(Boolean);
        throw new Error(
          `A receita não devolveu rota para ${request.scenario.deliveries.length} entrega(s).${said.length ? `\nDiagnóstico da receita:\n${said.map((line) => `- ${line}`).join("\n")}` : ""}`
        );
      }

      // As paradas avaliadas são as comuns da rodada ou, quando a receita forma as suas, as dela.
      let evaluatedAdapter = stopAdapter;
      let attemptWalkingDiagnostic = walkingTraceDiagnostic;
      if (formsOwnStops) {
        if (!execResult.stops?.length) throw new Error(`A receita "${recipe.id}" forma as próprias paradas e não devolveu nenhuma.`);
        evaluatedAdapter = prepareStopSequenceAdapter(execResult.stops, request.scenario, { preserveSingletonAnchors: true });
        attemptWalkingDiagnostic = await prepareWalkingCircuits(walkingProvider, evaluatedAdapter.stops, request.scenario, request.budget?.abortSignal);
      }

      // Avaliação física da solução
      let metrics: LabRunAttempt["metrics"];
      let legs: LabRunAttempt["legs"];
      let validity: LabRunAttempt["validity"];
      let validityErrors: LabRunAttempt["validityErrors"];
      let stopMetrics: LabRunAttempt["stopMetrics"];
      let constraintEvidence: LabRunAttempt["constraintEvidence"];

      if (isGrouped && evaluatedAdapter) {
        const groupedEval = reconstructGroupedSolution(execResult.sequence, evaluatedAdapter, request.scenario, request.roadProvider, walkingProvider, {
          endpoints: activeEndpoints,
          assumptions,
        });
        metrics = groupedEval.metrics;
        legs = groupedEval.legs;
        validity = groupedEval.validity;
        validityErrors = groupedEval.validityErrors;
        stopMetrics = groupedEval.stopMetrics;
        if (limits?.maxWalkFromStopMeters !== undefined) {
          // Cada endereço, não só o maior: o dossiê e o mapa mostram a medida por endereço (TASK-BG-068/070).
          const deliveriesById = new Map(request.scenario.deliveries.map((d) => [d.id, d]));
          constraintEvidence = evaluatedAdapter.stops.map((stop) =>
            measureAnchorWalk(stop, deliveriesById, walkingProvider, assumptions.walkingSpeedMps, () => {
              budgetController.checkCancelled();
              budgetController.consumeOperations(1);
            })
          );
        }
      } else {
        const evalResult = evaluateRoute(request.scenario, execResult.sequence, deliveryMatrix!, {
          endpoints: activeEndpoints,
          assumptions,
        });
        metrics = evalResult.metrics;
        // The legacy individual evaluator measures one-way access. Apply the executed
        // common profile here so both modalities include the same physical costs. O carro para em frente
        // ao endereço (roadProjection), então a caminhada é o trecho final até o pino, ida e volta (TASK-BG-043).
        const accessMeters = metrics.estimatedAccessMeters * (assumptions.accessPolicy === "one_way" ? 1 : 2);
        const walkingSeconds = assumptions.walkingSpeedMps > 0 ? (metrics.walkStreetMeters + accessMeters) / assumptions.walkingSpeedMps : NaN;
        metrics = {
          ...metrics,
          estimatedAccessMeters: accessMeters,
          walkingSeconds,
          totalModeledTimeSeconds: metrics.vehicleTravelSeconds + walkingSeconds + metrics.serviceSeconds + metrics.stopOverheadSeconds + metrics.waitSeconds,
        };
        // Cada trecho até um endereço leva o trecho final dele, para o card e o dossiê mostrarem o que a conta usou.
        const deliveriesById = new Map(request.scenario.deliveries.map((d) => [d.id, d]));
        legs = evalResult.legs.map((leg) => {
          const delivery = leg.toDeliveryId ? deliveriesById.get(leg.toDeliveryId) : undefined;
          return delivery ? { ...leg, accessWalkMeters: countedFinalLegMeters(delivery, assumptions) } : leg;
        });
        validity = evalResult.integrity.validity;
        validityErrors = evalResult.integrity.errors;
      }

      // Avaliação independente e neutra sob a régua comum de comparação da rodada
      const formulaResult = evaluateFormula(metrics, request.formula);
      const doorMeters = recipe.id === "operator-route-anchors-v1"
        ? resolveOperatorRouteAnchorsParameters(recipe.parameters).maxWalkFromStopMeters
        : DEFAULT_DOOR_PASS_METERS;
      const routeReading = buildRouteReadingFromAttempt(
        {
          routeSequence: execResult.sequence,
          stops: isGrouped ? evaluatedAdapter?.stops : undefined,
          legs,
          diagnostics: execResult.diagnostics,
        },
        request.scenario,
        { doorMeters, travelSeconds: execResult.travelSeconds },
      ) ?? undefined;

      let attempt: LabRunAttempt = {
        attemptId,
        recipeId: recipe.id,
        recipeName: recipe.name,
        recipeVersion: String(recipe.revision),
        recipeSnapshot: createRecipeSnapshot(recipe),
        ...comparisonMetadata,
        status: execResult.budgetExhausted ? "budget-exhausted" : "completed",
        validity,
        validityErrors,
        routeSequence: execResult.sequence,
        metrics,
        score: formulaResult.score,
        scoreBreakdown: formulaResult,
        legs,
        decisionTrace: execResult.decisionTrace,
        operationsUsed: execResult.operationsCount,
        stepsUsed: execResult.decisionTrace?.length ?? 0,
        durationMs: Date.now() - attemptStart,
        diagnostics: isGrouped && attemptWalkingDiagnostic ? [...(execResult.diagnostics ?? []), attemptWalkingDiagnostic] : execResult.diagnostics,
        stops: isGrouped ? evaluatedAdapter?.stops : undefined,
        stopMetrics: isGrouped ? stopMetrics : undefined,
        constraintEvidence,
        ...(execResult.warnings?.length ? { warnings: execResult.warnings } : {}),
        ...(routeReading ? { routeReading } : {}),
      };

      // Rota escolhida com trecho sem caminho na malha: falha com o motivo, nunca estimativa (TASK-BG-093).
      const missingLegs = missingLegsOf(legs, attempt.stops, stopMetrics, execResult.sequence);
      if (missingLegs.length > 0) attempt = { ...attempt, status: "failed", validity: "invalid", error: describeMissingLegs(missingLegs, gapContext) };

      const eligibility = evaluateAttemptEligibility(attempt, { profile: "strict" });
      attempt = {
        ...attempt,
        eligibility,
      };

      attempts.push(attempt);
      request.onAttemptComplete?.(attempt);
    } catch (err) {
      if (err instanceof LabRunEventSinkError) throw err;
      if (err instanceof ExecutionCancelledError) {
        let attempt: LabRunAttempt = {
          attemptId,
          recipeId: recipe.id,
          recipeName: recipe.name,
          recipeVersion: String(recipe.revision),
          recipeSnapshot: createRecipeSnapshot(recipe),
          ...comparisonMetadata,
          status: "cancelled",
          validity: "incomplete",
          operationsUsed: budgetController.operationsUsed,
          stepsUsed: budgetController.stepsUsed,
          durationMs: Date.now() - attemptStart,
          error: err.message,
        };
        attempt = {
          ...attempt,
          eligibility: evaluateAttemptEligibility(attempt, { profile: "strict" }),
        };
        attempts.push(attempt);
        request.onAttemptComplete?.(attempt);
        runStatus = "cancelled";
        break; // Interrompe receitas seguintes preservando as já concluídas
      } else if (err instanceof BudgetExhaustedError) {
        let attempt: LabRunAttempt = {
          attemptId,
          recipeId: recipe.id,
          recipeName: recipe.name,
          recipeVersion: String(recipe.revision),
          recipeSnapshot: createRecipeSnapshot(recipe),
          ...comparisonMetadata,
          status: "budget-exhausted",
          validity: "incomplete",
          operationsUsed: budgetController.operationsUsed,
          stepsUsed: budgetController.stepsUsed,
          durationMs: Date.now() - attemptStart,
          error: err.message,
        };
        attempt = {
          ...attempt,
          eligibility: evaluateAttemptEligibility(attempt, { profile: "strict" }),
        };
        attempts.push(attempt);
        request.onAttemptComplete?.(attempt);
      } else {
        let attempt: LabRunAttempt = {
          attemptId,
          recipeId: recipe.id,
          recipeName: recipe.name,
          recipeVersion: String(recipe.revision),
          recipeSnapshot: createRecipeSnapshot(recipe),
          ...comparisonMetadata,
          status: "failed",
          validity: "invalid",
          operationsUsed: budgetController.operationsUsed,
          stepsUsed: budgetController.stepsUsed,
          durationMs: Date.now() - attemptStart,
          error: err instanceof Error ? err.message : String(err),
        };
        attempt = {
          ...attempt,
          eligibility: evaluateAttemptEligibility(attempt, { profile: "strict" }),
        };
        attempts.push(attempt);
        request.onAttemptComplete?.(attempt);
      }
    }
  }

  // 5. Roteiro humano avaliado pelo mesmo motor e protocolo, depois das receitas e fora do orçamento delas.
  // Nunca vence: a elegibilidade exclui o papel "reference".
  if (request.reference && runStatus !== "cancelled") {
    await prepareWalkingCircuits(walkingProvider, resolveReferenceStops(request.scenario, request.reference).stops, request.scenario, request.budget?.abortSignal);
    const referenceAttempt = evaluateReferenceAttempt({
      attemptId: `${request.runId}_${HUMAN_REFERENCE_RECIPE_ID}`,
      scenario: request.scenario,
      reference: request.reference,
      roadProvider: request.roadProvider,
      walkingProvider,
      assumptions,
      endpoints: activeEndpoints,
      formula: request.formula,
      comparisonContext,
    });
    attempts.push(referenceAttempt);
    request.onAttemptComplete?.(referenceAttempt);
  }

  const totalDurationMs = Date.now() - startTime;
  const winningAttemptId = runStatus === "completed" ? getWinningAttemptId(attempts, { profile: "strict" }) : null;

  return {
    runId: request.runId,
    createdAt: new Date(startTime).toISOString(),
    completedAt: new Date().toISOString(),
    scenarioFingerprint: createLabRunManifest({
      runId: request.runId,
      scenario: request.scenario,
      roadGraphFingerprint: request.roadGraphFingerprint,
      endpoints: activeEndpoints,
      formula: request.formula,
    }).scenarioFingerprint,
    scenarioName: request.scenario.title,
    deliveryCount: request.scenario.deliveries.length,
    packageCount: request.scenario.deliveries.reduce((sum, d) => sum + d.packages.length, 0),
    scenario: request.scenario,
    roadGraphFingerprint: request.roadGraphFingerprint,
    endpoints: activeEndpoints,
    formula: request.formula,
    groupingConfig: request.groupingConfig,
    assumptions,
    status: runStatus,
    commonPreparationMs,
    totalDurationMs,
    attempts,
    winningAttemptId,
    winnersByCohort: computeCohortWinners(attempts),
  };
}

/**
 * Reavalia um manifesto já finalizado contra uma nova fórmula comum em O(1) de busca.
 *
 * Recalcula scores, breakdowns e elegibilidade de cada tentativa preservando
 * todas as rotas, pernas e métricas físicas intactas.
 */
/** Reescora uma tentativa sob outra fórmula, sem refazer a avaliação física. */
export function rescoreAttempt<T extends LabRunAttempt>(attempt: T, newFormula: FormulaDefinition): T {
  if (!attempt.metrics || (attempt.status !== "completed" && attempt.status !== "budget-exhausted")) {
    return attempt;
  }
  const formulaResult = evaluateFormula(attempt.metrics, newFormula);
  const updated: T = {
    ...attempt,
    score: formulaResult.score,
    scoreBreakdown: formulaResult,
    comparisonContext: attempt.comparisonContext ? { ...attempt.comparisonContext, formulaFingerprint: computeFormulaFingerprint(newFormula) } : undefined,
  };
  return { ...updated, eligibility: evaluateAttemptEligibility(updated, { profile: "strict" }) };
}

export interface ReferenceRunRequest {
  readonly requestId: string;
  readonly scenario: Scenario;
  readonly reference: ExportedRouteReference;
  readonly roadProvider: RoadRoutingProvider;
  readonly walkingProvider: WalkingRoutingProvider;
  readonly roadGraphFingerprint: string;
  readonly formula: FormulaDefinition;
  readonly endpoints?: ScenarioEndpoints;
  readonly assumptions?: Partial<OperationalAssumptions>;
  readonly groupingConfig?: GroupingConfig;
}

/**
 * Avalia só a referência, fora de uma rodada (ao importar o JSON ou mudar malha e parâmetros).
 * Usa o requestId como rodada própria: por isso não gera deltas até entrar numa rodada.
 */
export function evaluateReferenceRun(request: ReferenceRunRequest): ReferenceRunAttempt {
  const scenario = projectExecutableScenario(request.scenario);
  const endpoints = request.endpoints ?? scenario.endpoints;
  const assumptions = Object.freeze({ ...DEFAULT_OPERATIONAL_ASSUMPTIONS, ...request.assumptions });
  return evaluateReferenceAttempt({
    attemptId: `${request.requestId}_${HUMAN_REFERENCE_RECIPE_ID}`,
    scenario,
    reference: request.reference,
    roadProvider: request.roadProvider,
    walkingProvider: request.walkingProvider,
    assumptions,
    endpoints,
    formula: request.formula,
    comparisonContext: buildComparisonContext({
      runId: request.requestId,
      scenario,
      endpoints,
      assumptions,
      roadGraphFingerprint: request.roadGraphFingerprint,
      formula: request.formula,
      groupingConfig: request.groupingConfig ? resolveGroupingConfig(request.groupingConfig) : undefined,
    }),
  });
}

export function reEvaluateRunManifest(manifest: LabRunManifest, newFormula: FormulaDefinition): LabRunManifest {
  const updatedAttempts = manifest.attempts.map((attempt) => rescoreAttempt(attempt, newFormula));

  const winningAttemptId = manifest.status === "completed" ? getWinningAttemptId(updatedAttempts, { profile: "strict" }) : null;

  return {
    ...manifest,
    formula: newFormula,
    attempts: updatedAttempts,
    winningAttemptId,
    winnersByCohort: computeCohortWinners(updatedAttempts),
  };
}
