# Contexto adicional para REV-001

Arquivo: __utilidades-back-office__/routing-lab/core/runner.ts
Pergunta: O manifesto e o agrupamento usam exclusivamente a projeção; partições são preservadas nos estudos?
SHA-256: cbb0856c2f85780f1fb64e74e718eecc06196a46062c029aaa6a0685bb3f471c

```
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
import type { LabStop, Scenario, ScenarioEndpoints, OperationalAssumptions } from "./types";
import { createRecipeSnapshot, type Recipe, type RecipeExecutionContext } from "./recipe";
import type { FormulaDefinition } from "../formulas/definition";
import type { GroupingConfig } from "./grouping";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import { LocalWalkingProvider } from "../providers/localWalkingProvider";
import { buildDirectedDistanceMatrixAsync, type DirectedDistanceMatrix, type MatrixPoint } from "../providers/matrix";
import { evaluateRoute } from "./evaluate";
import { evaluateFormula } from "../formulas/evaluate";
import { createEffectiveObjectiveEvaluator } from "./objective";
import { buildPreRoutingGroupsAsync } from "../grouping/preRouting";
import { prepareStopSequenceAdapter, reconstructGroupedSolution } from "./stopAdapter";
import { BudgetController, type BudgetOptions, BudgetExhaustedError, ExecutionCancelledError } from "./budget";
import { type LabRunManifest, type LabRunAttempt, type LabRunStatus, createLabRunManifest, canonicalJsonStringify, sha256, computeFormulaFingerprint } from "./manifest";
import { validateEndpoints } from "./endpoints";
import { projectExecutableScenario } from "./scenario";
import { evaluateAttemptEligibility, getWinningAttemptId, computeCohortWinners } from "./eligibility";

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
  readonly recipes: readonly Recipe[];
  readonly formula: FormulaDefinition;
  readonly groupingConfig?: GroupingConfig;
  readonly endpoints?: ScenarioEndpoints;
  readonly budget?: BudgetOptions;
  readonly seed?: number;
  readonly captureDecisionTrace?: boolean;
  readonly walkingProvider?: LocalWalkingProvider;
  readonly stops?: readonly LabStop[];
  readonly assumptions?: Partial<OperationalAssumptions>;
  readonly onAttemptProgress?: (progress: LabAttemptProgress) => void;
  readonly onAttemptComplete?: (attempt: LabRunAttempt) => void;
}

export async function executeLabRun(request: LabRunRequest): Promise<LabRunManifest> {
  request = { ...request, scenario: projectExecutableScenario(request.scenario) };
  const startTime = Date.now();
  const activeEndpoints = request.endpoints ?? request.scenario.endpoints;

  const assumptions = Object.freeze({ ...DEFAULT_OPERATIONAL_ASSUMPTIONS, ...request.assumptions });
  const deliveries = Object.freeze(
    request.scenario.deliveries
      .map((d) =>
        Object.freeze({ id: d.id, packageIds: Object.freeze(d.packages.map((p) => p.id).sort()), accessWalkMeters: d.estimatedAccessMeters * (assumptions.accessPolicy === "one_way" ? 1 : 2) })
      )
      .sort((a, b) => a.id.localeCompare(b.id))
  );
  const limits = request.groupingConfig ? Object.freeze({ ...request.groupingConfig }) : undefined;
  const fixedStops = request.stops?.length ? request.stops : request.scenario.stops?.length ? request.scenario.stops : undefined;
  const comparisonContext = Object.freeze({
    version: 1 as const,
    runId: request.runId,
    protocolFingerprint: sha256(
      canonicalJsonStringify({
        deliveries: request.scenario.deliveries
          .map((d) => ({
            id: d.id,
            pointId: d.pointId,
            coordinate: d.coordinate,
            roadProjection: d.roadProjection,
            estimatedAccessMeters: d.estimatedAccessMeters,
            packageIds: d.packages.map((p) => p.id).sort(),
          }))
          .sort((a, b) => a.id.localeCompare(b.id)),
        endpoints: activeEndpoints,
        assumptions,
        graph: request.roadGraphFingerprint,
        limits: limits
          ? {
              maxWalkingRadiusMeters: limits.maxWalkingRadiusMeters,
              maxWalkFromStopMeters: limits.maxWalkFromStopMeters,
              maxLoopStreetMeters: limits.maxLoopStreetMeters,
              maxTotalWalkMeters: limits.maxTotalWalkMeters,
              maxPackagesPerStop: limits.maxPackagesPerStop,
              maxDeliveriesPerStop: limits.maxDeliveriesPerStop,
            }
          : null,
      })
    ),
    formulaFingerprint: computeFormulaFingerprint(request.formula),
    deliveries,
    limits,
    fixedPartitionFingerprint: fixedStops ? sha256(canonicalJsonStringify(fixedStops)) : undefined,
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
  const hasGroupedRecipes = request.recipes.some((r) => r.capabilities.grouping !== "none" || r.groupingMode === "adapted" || r.groupingMode === "native");
  const hasIndividualRecipes = request.recipes.some((r) => (r.capabilities.grouping === "none" || !r.capabilities.grouping) && r.groupingMode !== "adapted" && r.groupingMode !== "native");

  const budgetController = new BudgetController(request.budget);
  budgetController.setPhase("preparation");

  const prepStart = Date.now();
  const walkingProvider = request.walkingProvider ?? new LocalWalkingProvider(null, { fallbackOnUnreachable: true });

  let deliveryMatrix: DirectedDistanceMatrix | null = null;
  let stopAdapter: ReturnType<typeof prepareStopSequenceAdapter> | null = null;
  let stopMatrix: DirectedDistanceMatrix | null = null;
  let commonPreparationMs = 0;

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

      deliveryMatrix = await buildDirectedDistanceMatrixAsync(deliveryPoints, request.roadProvider, {
        budget: budgetController,
        signal: request.budget?.abortSignal,
      });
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
          budget: { controller: budgetController, signal: request.budget?.abortSignal },
        });
        stops = groupingResult.stops;
      }

      stopAdapter = prepareStopSequenceAdapter(stops, request.scenario);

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
      stopMatrix = await buildDirectedDistanceMatrixAsync(stopPoints, request.roadProvider, {
        budget: budgetController,
        signal: request.budget?.abortSignal,
      });
    }

    commonPreparationMs = Date.now() - prepStart;
  } catch (prepErr) {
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

      // Prepara contexto de execução da receita com seu objetivo efetivo próprio
      const effectiveObjectiveFormula = recipe.objectiveFormula ?? request.formula;
      const objectiveEvaluator = createEffectiveObjectiveEvaluator(effectiveObjectiveFormula);

      const activeMatrix = isGrouped ? stopMatrix! : deliveryMatrix!;

      const ctx: RecipeExecutionContext = {
        scenario: request.scenario,
        matrix: activeMatrix,
        formula: effectiveObjectiveFormula,
        endpoints: activeEndpoints,
        budget: {
          maxOperations: request.budget?.maxOperations,
          timeoutMs: request.budget?.timeoutMs,
        },
        seed: request.seed,
        captureDecisionTrace: request.captureDecisionTrace ?? true,
        objectiveEvaluator,
        stops: isGrouped ? stopAdapter!.stops : undefined,
      };

      const execResult = recipe.execute(ctx);
      budgetController.consumeOperations(execResult.operationsCount);

      // Avaliação física da solução
      let metrics: LabRunAttempt["metrics"];
      let legs: LabRunAttempt["legs"];
      let validity: LabRunAttempt["validity"];
      let validityErrors: LabRunAttempt["validityErrors"];
      let stopMetrics: LabRunAttempt["stopMetrics"];
      let constraintEvidence: LabRunAttempt["constraintEvidence"];

      if (isGrouped && stopAdapter) {
        const groupedEval = reconstructGroupedSolution(execResult.sequence, stopAdapter, request.scenario, request.roadProvider, walkingProvider, {
          endpoints: activeEndpoints,
          assumptions,
        });
        metrics = groupedEval.metrics;
        legs = groupedEval.legs;
        validity = groupedEval.validity;
        validityErrors = groupedEval.validityErrors;
        stopMetrics = groupedEval.stopMetrics;
        if (limits?.maxWalkFromStopMeters !== undefined) {
          constraintEvidence = stopAdapter.stops.map((stop) => {
            let maxWalkFromAnchorMeters = 0;
            let networkProven = true;
            for (const id of stop.deliveryIds) {
              budgetController.checkCancelled();
              budgetController.consumeOperations(1);
              const delivery = request.scenario.deliveries.find((d) => d.id === id);
              if (!delivery) {
                networkProven = false;
                continue;
              }
              const segment = walkingProvider.findWalkingSegment(stop.anchor.position, delivery.roadProjection.position);
              maxWalkFromAnchorMeters = Math.max(maxWalkFromAnchorMeters, segment.distanceMeters);
              networkProven = networkProven && segment.isConnected && segment.evidence.isNetworkProven;
            }
            return { stopId: stop.id, maxWalkFromAnchorMeters, networkProven };
          });
        }
      } else {
        const evalResult = evaluateRoute(request.scenario, execResult.sequence, deliveryMatrix!, {
          endpoints: activeEndpoints,
          assumptions,
        });
        metrics = evalResult.metrics;
        // The legacy individual evaluator measures one-way access. Apply the executed
        // common profile here so both modalities include the same physical costs.
        const accessMeters = metrics.estimatedAccessMeters * (assumptions.accessPolicy === "one_way" ? 1 : 2);
        const walkingSeconds = assumptions.walkingSpeedMps > 0 ? (metrics.walkStreetMeters + accessMeters) / assumptions.walkingSpeedMps : NaN;
        metrics = {
          ...metrics,
          estimatedAccessMeters: accessMeters,
          walkingSeconds,
          totalModeledTimeSeconds: metrics.vehicleTravelSeconds + walkingSeconds + metrics.serviceSeconds + metrics.stopOverheadSeconds + metrics.waitSeconds,
        };
        legs = evalResult.legs;
        validity = evalResult.integrity.validity;
        validityErrors = evalResult.integrity.errors;
      }

      // Avaliação independente e neutra sob a régua comum de comparação da rodada
      const formulaResult = evaluateFormula(metrics, request.formula);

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
        diagnostics: execResult.diagnostics,
        stops: isGrouped ? stopAdapter?.stops : undefined,
        stopMetrics: isGrouped ? stopMetrics : undefined,
        constraintEvidence,
      };

      const eligibility = evaluateAttemptEligibility(attempt, { profile: "strict" });
      attempt = {
        ...attempt,
        eligibility,
      };

      attempts.push(attempt);
      request.onAttemptComplete?.(attempt);
    } catch (err) {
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
export function reEvaluateRunManifest(manifest: LabRunManifest, newFormula: FormulaDefinition): LabRunManifest {
  const updatedAttempts = manifest.attempts.map((attempt) => {
    if (!attempt.metrics || (attempt.status !== "completed" && attempt.status !== "budget-exhausted")) {
      return attempt;
    }
    const formulaResult = evaluateFormula(attempt.metrics, newFormula);
    let updated: LabRunAttempt = {
      ...attempt,
      score: formulaResult.score,
      scoreBreakdown: formulaResult,
      comparisonContext: attempt.comparisonContext ? { ...attempt.comparisonContext, formulaFingerprint: computeFormulaFingerprint(newFormula) } : undefined,
    };
    updated = {
      ...updated,
      eligibility: evaluateAttemptEligibility(updated, { profile: "strict" }),
    };
    return updated;
  });

  const winningAttemptId = manifest.status === "completed" ? getWinningAttemptId(updatedAttempts, { profile: "strict" }) : null;

  return {
    ...manifest,
    formula: newFormula,
    attempts: updatedAttempts,
    winningAttemptId,
    winnersByCohort: computeCohortWinners(updatedAttempts),
  };
}

```
