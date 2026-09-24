/**
 * core/runner.ts - Executor de rodadas experimentais do routing-lab.
 *
 * Princípios de execução:
 * 1. Preparação comum: pré-computa matriz viária dirigida e compartilhada para toda a coorte de receitas.
 * 2. Execução sequencial: avalia cada receita com isolamento de falhas e orçamento por operações determinísticas.
 * 3. Avaliação neutra e independente: recalcula métricas físicas e score por fórmula sem confiar na saída crua do algoritmo.
 * 4. Validade e Elegibilidade: verifica cobertura, integridade e elegibilidade sem deixar rota parcial vencer por score menor.
 * 5. Cancelamento cooperativo: cancelamento preserva todas as tentativas já finalizadas, marcando a rodada como 'cancelled'.
 */

import type { Scenario, ScenarioEndpoints } from "./types";
import type { Recipe, RecipeExecutionContext } from "./recipe";
import type { FormulaDefinition } from "../formulas/definition";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import { buildDirectedDistanceMatrix, type MatrixPoint } from "../providers/matrix";
import { evaluateRoute } from "./evaluate";
import { evaluateFormula } from "../formulas/evaluate";
import { BudgetController, type BudgetOptions, BudgetExhaustedError, ExecutionCancelledError } from "./budget";
import { type LabRunManifest, type LabRunAttempt, type LabRunStatus, createLabRunManifest } from "./manifest";
import { validateEndpoints } from "./endpoints";
import { evaluateAttemptEligibility, getWinningAttemptId } from "./eligibility";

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
  readonly endpoints?: ScenarioEndpoints;
  readonly budget?: BudgetOptions;
  readonly seed?: number;
  readonly captureDecisionTrace?: boolean;
  readonly onAttemptProgress?: (progress: LabAttemptProgress) => void;
  readonly onAttemptComplete?: (attempt: LabRunAttempt) => void;
}

export async function executeLabRun(request: LabRunRequest): Promise<LabRunManifest> {
  const startTime = Date.now();
  const activeEndpoints = request.endpoints ?? request.scenario.endpoints;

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
        status: "failed",
        commonPreparationMs: 0,
        totalDurationMs: Date.now() - startTime,
        attempts: [],
        winningAttemptId: null,
      }),
      completedAt: new Date().toISOString(),
    };
  }

  // 2. Montagem dos pontos físicos para a matriz viária dirigida compartilhada
  const prepStart = Date.now();
  const points: MatrixPoint[] = request.scenario.deliveries.map((d) => ({
    id: d.id,
    coordinate: d.roadProjection?.position ?? d.coordinate,
  }));

  if (activeEndpoints.start.kind === "externalCoordinate" && activeEndpoints.start.externalCoordinate) {
    points.push({
      id: "start-external",
      coordinate: activeEndpoints.start.roadProjection?.position ?? activeEndpoints.start.externalCoordinate,
    });
  }

  if (activeEndpoints.end.kind === "externalCoordinate" && activeEndpoints.end.externalCoordinate) {
    points.push({
      id: "end-external",
      coordinate: activeEndpoints.end.roadProjection?.position ?? activeEndpoints.end.externalCoordinate,
    });
  }

  const matrix = buildDirectedDistanceMatrix(points, request.roadProvider);
  const commonPreparationMs = Date.now() - prepStart;

  // 3. Inicialização do orçamento e estado da rodada
  const budgetController = new BudgetController(request.budget);
  let runStatus: LabRunStatus = "completed";
  const attempts: LabRunAttempt[] = [];

  // 4. Execução sequencial de cada receita selecionada
  for (let i = 0; i < request.recipes.length; i++) {
    const recipe = request.recipes[i];
    const attemptId = `${request.runId}_${recipe.id}`;
    const attemptStart = Date.now();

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

      // Checagem de capacidades do algoritmo antes de executar
      let incompatibilityReason: string | null = null;
      if (recipe.capabilities.grouping !== "none") {
        incompatibilityReason = "Receita requer agrupamento, que não é suportado nesta fase individual.";
      } else if (recipe.capabilities.startPolicyKinds && !recipe.capabilities.startPolicyKinds.includes(activeEndpoints.start.kind)) {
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

      const ctx: RecipeExecutionContext = {
        scenario: request.scenario,
        matrix,
        formula: request.formula,
        endpoints: activeEndpoints,
        budget: {
          maxOperations: request.budget?.maxOperations,
          timeoutMs: request.budget?.timeoutMs,
        },
        seed: request.seed,
        captureDecisionTrace: request.captureDecisionTrace ?? true,
      };

      const execResult = recipe.execute(ctx);
      budgetController.consumeOperations(execResult.operationsCount);

      const evalResult = evaluateRoute(request.scenario, execResult.sequence, matrix, {
        endpoints: activeEndpoints,
      });

      const formulaResult = evaluateFormula(evalResult.metrics, request.formula);

      let attempt: LabRunAttempt = {
        attemptId,
        recipeId: recipe.id,
        recipeName: recipe.name,
        recipeVersion: String(recipe.revision),
        status: execResult.budgetExhausted ? "budget-exhausted" : "completed",
        validity: evalResult.integrity.validity,
        validityErrors: evalResult.integrity.errors,
        routeSequence: execResult.sequence,
        metrics: evalResult.metrics,
        score: formulaResult.score,
        scoreBreakdown: formulaResult,
        legs: evalResult.legs,
        decisionTrace: execResult.decisionTrace,
        operationsUsed: execResult.operationsCount,
        stepsUsed: execResult.decisionTrace?.length ?? 0,
        durationMs: Date.now() - attemptStart,
        diagnostics: execResult.diagnostics,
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
  const winningAttemptId = getWinningAttemptId(attempts, { profile: "strict" });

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
    status: runStatus,
    commonPreparationMs,
    totalDurationMs,
    attempts,
    winningAttemptId,
  };
}
