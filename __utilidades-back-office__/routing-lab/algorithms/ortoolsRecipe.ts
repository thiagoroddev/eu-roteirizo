/**
 * algorithms/ortoolsRecipe.ts - Receitas canônicas Google OR-Tools para o laboratório de roteirização.
 *
 * Mapeia o contexto do laboratório (cenário, paradas, matriz viária dirigida e endpoints)
 * para a interface do serviço Python OR-Tools via HTTP (ortoolsClient).
 *
 * Suporta:
 * 1. Modalidade Individual (TSP aberto sobre entregas).
 * 2. Modalidade Agrupada (TSP aberto sobre âncoras de paradas com tempos de serviço).
 * 3. Cancelamento cooperativo com propagação de AbortSignal.
 * 4. Resiliência defensiva a serviço offline ou timeout.
 */

import { computeDeliveryServiceSeconds } from "../core/evaluateGrouped";
import type { RecipeExecutionContext, RecipeExecutionResult } from "../core/recipe";
import { generateSequenceDecisionTraces } from "../core/trace";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS, type NormalizedDelivery } from "../core/types";
import { solveWithOrtoolsService } from "../providers/ortoolsClient";
import type { OrtoolsFirstSolutionStrategy, OrtoolsLocalSearchMetaheuristic, OrtoolsSolveRequest, OrtoolsVehicleMetric } from "../spikes/ortools/contracts";

export interface OrtoolsRecipeParameters {
  readonly timeLimitSec?: number;
  readonly firstSolutionStrategy?: string;
  readonly localSearchMetaheuristic?: string;
  readonly costMetric?: "duration" | "distance";
  readonly serviceBaseUrl?: string;
}

const ADDITIVE_VISIT_METRICS = new Set(["walkingSeconds", "walkStreetMeters", "estimatedAccessMeters", "serviceSeconds", "stopOverheadSeconds", "stopCount"]);

function resolveVehicleMetric(ctx: RecipeExecutionContext, params?: OrtoolsRecipeParameters): { metric?: OrtoolsVehicleMetric; incompatibleReason?: string } {
  // O seletor do card é o objetivo local do solver. A fórmula do runner continua sendo
  // a régua comum para comparar as rotas, e pode usar outra unidade deliberadamente.
  if (params?.costMetric !== undefined) {
    if (params.costMetric === "duration" || params.costMetric === "distance") return { metric: params.costMetric };
    return { incompatibleReason: `Métrica local inválida "${String(params.costMetric)}"; use tempo ou distância.` };
  }

  const activeTerms = ctx.formula.terms.filter((term) => term.enabled !== false && term.weight !== 0);
  const vehicleTerms: Array<(typeof activeTerms)[number]> = [];
  for (const term of activeTerms) {
    if (!Number.isFinite(term.weight)) {
      return { incompatibleReason: `A fórmula contém peso inválido em "${term.metric}"; informe uma métrica local de busca.` };
    }
    if (term.metric === "vehicleDistanceMeters" || term.metric === "vehicleTravelSeconds") {
      vehicleTerms.push(term);
    } else if (!ADDITIVE_VISIT_METRICS.has(term.metric)) {
      return { incompatibleReason: `A fórmula contém "${term.metric}", que não pode ser projetado para o custo de arco OR-Tools; informe uma métrica local de busca.` };
    }
  }

  if (vehicleTerms.length !== 1 || vehicleTerms[0].weight <= 0) {
    return { incompatibleReason: "A fórmula não define uma única métrica veicular positiva para os arcos; informe a métrica local de busca (tempo ou distância)." };
  }

  return { metric: vehicleTerms[0].metric === "vehicleDistanceMeters" ? "distance" : "duration" };
}

/**
 * Custo de um par sem caminho na malha (TASK-BG-093): proibitivo e finito, porque o bridge não aceita infinito (virava
 * null e o solver devolvia rota vazia). O solver evita o par como as outras receitas; se não tiver como, o runner
 * transforma o trecho escolhido em falha com o motivo.
 */
export const UNREACHABLE_ARC_COST = 1e8;

function arcCost(ctx: RecipeExecutionContext, useDistance: boolean, fromId: string, toId: string): number {
  if (!ctx.matrix.isConnected(fromId, toId)) return UNREACHABLE_ARC_COST;
  return useDistance ? ctx.matrix.getDistance(fromId, toId) : ctx.matrix.getDuration(fromId, toId);
}

function getIncompatibleMetricResult(reason: string, operationsCount = 0, budgetExhausted = false, diagnosticContext: readonly string[] = []): RecipeExecutionResult {
  return {
    sequence: [],
    operationsCount,
    budgetExhausted,
    diagnostics: [reason, ...diagnosticContext],
    incompatibleReason: reason,
  };
}

function describeBridgeCosts(metric: OrtoolsVehicleMetric, vehicleCost: number, serviceCost: number): string {
  const unit = metric === "distance" ? "m" : "s";
  const label = metric === "distance" ? "distância veicular" : "tempo veicular";
  return `Custo retornado pelo bridge — ${label}: ${Math.round(vehicleCost)} ${unit}; atendimento das paradas cobertas: ${Math.round(serviceCost)} s.`;
}

function describeLocalObjective(metric: OrtoolsVehicleMetric, params?: OrtoolsRecipeParameters): string {
  const source = params?.costMetric !== undefined ? "parâmetro da receita" : "fórmula efetiva";
  return `Objetivo local OR-Tools: ${metric === "distance" ? "distância veicular" : "tempo veicular"} (${source}).`;
}

function describeCommonFormula(ctx: RecipeExecutionContext): string {
  const formula = ctx.comparisonFormula ?? ctx.formula;
  return `Régua comum de avaliação: ${formula.name} [${formula.id}], unidade ${formula.unit}.`;
}

/**
 * Executa a receita OR-Tools na modalidade individual sobre a matriz dirigida de entregas.
 */
export async function runOrtoolsIndividual(ctx: RecipeExecutionContext, params?: OrtoolsRecipeParameters): Promise<RecipeExecutionResult> {
  const deliveries = ctx.scenario.deliveries;
  if (deliveries.length === 0) {
    return {
      sequence: [],
      operationsCount: 0,
      budgetExhausted: false,
      diagnostics: ["Cenário sem entregas para sequenciar."],
    };
  }

  const objective = resolveVehicleMetric(ctx, params);
  if (!objective.metric) return getIncompatibleMetricResult(objective.incompatibleReason ?? "Métrica de busca OR-Tools não definida.");
  const vehicleMetric = objective.metric;
  const useDistance = vehicleMetric === "distance";
  const assumptions = ctx.assumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;
  const items = deliveries.map((d) => ({
    id: d.id,
    serviceTimeSeconds: computeDeliveryServiceSeconds(d, assumptions).serviceSeconds,
  }));

  const isExternalStart = ctx.endpoints.start.kind === "externalCoordinate" && Boolean(ctx.endpoints.start.externalCoordinate);
  const isExternalEnd = ctx.endpoints.end.kind === "externalCoordinate" && Boolean(ctx.endpoints.end.externalCoordinate);

  const allItems: Array<{ id: string; serviceTimeSeconds: number }> = [];
  if (isExternalStart) {
    allItems.push({ id: "start-external", serviceTimeSeconds: 0 });
  }
  allItems.push(...items);
  if (isExternalEnd) {
    allItems.push({ id: "end-external", serviceTimeSeconds: 0 });
  }

  // Constrói matriz NxN de custos dirigida a partir da matriz do motor ativo
  const n = allItems.length;
  const costMatrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i !== j) {
        const fromId = allItems[i].id;
        const toId = allItems[j].id;

        if (toId === "start-external") {
          if (ctx.endpoints.end.kind === "returnToOrigin") {
            costMatrix[i][j] = arcCost(ctx, useDistance, fromId, "start-external");
          } else {
            // Em rota aberta, impede revisitas ao ponto inicial veicular
            costMatrix[i][j] = 1e9;
          }
        } else if (fromId === "end-external") {
          costMatrix[i][j] = 1e9;
        } else {
          costMatrix[i][j] = arcCost(ctx, useDistance, fromId, toId);
        }
      }
    }
  }

  // Mapeia endpoints do cenário
  let startIndex: number | null = null;
  let endIndex: number | null = null;

  if (isExternalStart) {
    startIndex = 0;
  } else if (ctx.endpoints.start.kind === "fixedDelivery" && ctx.endpoints.start.deliveryId) {
    const fixedId = ctx.endpoints.start.deliveryId;
    const idx = allItems.findIndex((item) => item.id === fixedId);
    if (idx >= 0) startIndex = idx;
  }

  if (isExternalEnd) {
    endIndex = allItems.findIndex((item) => item.id === "end-external");
    if (endIndex < 0) endIndex = null;
  } else if (ctx.endpoints.end.kind === "returnToOrigin") {
    endIndex = startIndex;
  } else if (ctx.endpoints.end.kind === "fixedDelivery" && ctx.endpoints.end.deliveryId) {
    const fixedId = ctx.endpoints.end.deliveryId;
    const idx = allItems.findIndex((item) => item.id === fixedId);
    if (idx >= 0) endIndex = idx;
  }

  const timeLimitSeconds = params?.timeLimitSec ?? (ctx.budget?.timeoutMs ? Math.max(1, Math.floor(ctx.budget.timeoutMs / 1000)) : 10);

  const solveRequest: OrtoolsSolveRequest = {
    matrix: costMatrix,
    nodeIds: allItems.map((i) => i.id),
    vehicleMetric,
    startIndex,
    endIndex,
    serviceTimesSeconds: allItems.map((i) => i.serviceTimeSeconds),
    timeLimitSeconds,
    firstSolutionStrategy: (params?.firstSolutionStrategy as OrtoolsFirstSolutionStrategy) ?? "AUTOMATIC",
    localSearchMetaheuristic: (params?.localSearchMetaheuristic as OrtoolsLocalSearchMetaheuristic) ?? "GUIDED_LOCAL_SEARCH",
  };

  const response = await solveWithOrtoolsService(solveRequest, {
    baseUrl: params?.serviceBaseUrl,
    timeoutMs: (timeLimitSeconds + 5) * 1000,
    signal: ctx.budget?.abortSignal,
    attemptId: ctx.attemptId,
    onEvent: ctx.onEvent,
  });

  const operationsCount = Math.max(1, Math.round(response.solveDurationMs * 10));
  const budgetExhausted = response.status === "TIMEOUT" || response.status === "PARTIAL_SUCCESS";

  if (response.vehicleMetric && response.vehicleMetric !== vehicleMetric) {
    return getIncompatibleMetricResult(`O bridge OR-Tools declarou a métrica "${response.vehicleMetric}", mas a requisição enviou "${vehicleMetric}".`, operationsCount, budgetExhausted, [
      describeLocalObjective(vehicleMetric, params),
      describeCommonFormula(ctx),
    ]);
  }

  const isSuccess = response.status === "SUCCESS" || response.status === "PARTIAL_SUCCESS" || response.status === "OPTIMAL";

  if (isSuccess && response.sequence.length > 0) {
    const cleanSequence = response.sequence.filter((id) => id !== "start-external" && id !== "end-external");
    const decisionTrace =
      (ctx.captureDecisionTrace ?? true) && cleanSequence.length > 1
        ? generateSequenceDecisionTraces(cleanSequence, ctx.scenario.deliveries, ctx.matrix, `Sequência retornada pelo Google OR-Tools (${response.rawStatusName})`)
        : undefined;

    return {
      sequence: cleanSequence,
      operationsCount,
      budgetExhausted,
      decisionTrace,
      diagnostics: [
        `Google OR-Tools v${response.solverVersion} [${response.rawStatusName}]`,
        describeLocalObjective(vehicleMetric, params),
        describeCommonFormula(ctx),
        ...response.diagnostics,
        describeBridgeCosts(vehicleMetric, response.vehicleCost, response.serviceCost),
        `Tempo de resolução (solver): ${response.solveDurationMs} ms`,
      ],
    };
  }

  return {
    sequence: [],
    operationsCount,
    budgetExhausted,
    diagnostics: [
      describeLocalObjective(vehicleMetric, params),
      describeCommonFormula(ctx),
      `Google OR-Tools falhou ou não encontrou rota viável [${response.rawStatusName}]: ${response.diagnostics.join("; ")}`,
    ],
  };
}

/**
 * Executa a receita OR-Tools na modalidade agrupada sobre a matriz dirigida de paradas.
 */
export async function runOrtoolsGrouped(ctx: RecipeExecutionContext, params?: OrtoolsRecipeParameters): Promise<RecipeExecutionResult> {
  const stops =
    ctx.stops ??
    ctx.scenario.deliveries.map((d) => ({
      id: d.id,
      anchor: d.roadProjection,
      deliveryIds: [d.id],
      packageCount: d.packages.length,
      kind: "singleton" as const,
      importedSequence: d.importedSequence,
    }));

  if (stops.length === 0) {
    return {
      sequence: [],
      operationsCount: 0,
      budgetExhausted: false,
      diagnostics: ["Cenário sem paradas para sequenciar."],
    };
  }

  const deliveriesMap = new Map(ctx.scenario.deliveries.map((d) => [d.id, d]));
  const objective = resolveVehicleMetric(ctx, params);
  if (!objective.metric) return getIncompatibleMetricResult(objective.incompatibleReason ?? "Métrica de busca OR-Tools não definida.");
  const vehicleMetric = objective.metric;
  const useDistance = vehicleMetric === "distance";
  const assumptions = ctx.assumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;

  // Cada item do solver é uma parada com tempo total de atendimento de seus membros
  const items = stops.map((stop) => {
    const stopDeliveries = stop.deliveryIds.map((id) => deliveriesMap.get(id)).filter((d): d is NormalizedDelivery => d !== undefined);
    const serviceSeconds = stopDeliveries.reduce((sum, d) => sum + computeDeliveryServiceSeconds(d, assumptions).serviceSeconds, 0);
    return {
      id: stop.id,
      serviceTimeSeconds: serviceSeconds,
    };
  });

  const isExternalStart = ctx.endpoints.start.kind === "externalCoordinate" && Boolean(ctx.endpoints.start.externalCoordinate);
  const isExternalEnd = ctx.endpoints.end.kind === "externalCoordinate" && Boolean(ctx.endpoints.end.externalCoordinate);

  const allItems: Array<{ id: string; serviceTimeSeconds: number }> = [];
  if (isExternalStart) {
    allItems.push({ id: "start-external", serviceTimeSeconds: 0 });
  }
  allItems.push(...items);
  if (isExternalEnd) {
    allItems.push({ id: "end-external", serviceTimeSeconds: 0 });
  }

  const n = allItems.length;
  const costMatrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i !== j) {
        const fromId = allItems[i].id;
        const toId = allItems[j].id;

        if (toId === "start-external") {
          if (ctx.endpoints.end.kind === "returnToOrigin") {
            costMatrix[i][j] = arcCost(ctx, useDistance, fromId, "start-external");
          } else {
            // Em rota aberta, impede revisitas ao ponto inicial veicular
            costMatrix[i][j] = 1e9;
          }
        } else if (fromId === "end-external") {
          costMatrix[i][j] = 1e9;
        } else {
          costMatrix[i][j] = arcCost(ctx, useDistance, fromId, toId);
        }
      }
    }
  }

  // Mapeia endpoints nas paradas correspondentes
  let startIndex: number | null = null;
  let endIndex: number | null = null;

  if (isExternalStart) {
    startIndex = 0;
  } else if (ctx.endpoints.start.kind === "fixedDelivery" && ctx.endpoints.start.deliveryId) {
    const fixedId = ctx.endpoints.start.deliveryId;
    const idx = allItems.findIndex((item) => {
      const stop = stops.find((s) => s.id === item.id);
      return stop ? stop.deliveryIds.includes(fixedId) : false;
    });
    if (idx >= 0) startIndex = idx;
  }

  if (isExternalEnd) {
    endIndex = allItems.findIndex((item) => item.id === "end-external");
    if (endIndex < 0) endIndex = null;
  } else if (ctx.endpoints.end.kind === "returnToOrigin") {
    endIndex = startIndex;
  } else if (ctx.endpoints.end.kind === "fixedDelivery" && ctx.endpoints.end.deliveryId) {
    const fixedId = ctx.endpoints.end.deliveryId;
    const idx = allItems.findIndex((item) => {
      const stop = stops.find((s) => s.id === item.id);
      return stop ? stop.deliveryIds.includes(fixedId) : false;
    });
    if (idx >= 0) endIndex = idx;
  }

  const timeLimitSeconds = params?.timeLimitSec ?? (ctx.budget?.timeoutMs ? Math.max(1, Math.floor(ctx.budget.timeoutMs / 1000)) : 10);

  const solveRequest: OrtoolsSolveRequest = {
    matrix: costMatrix,
    nodeIds: allItems.map((i) => i.id),
    vehicleMetric,
    startIndex,
    endIndex,
    serviceTimesSeconds: allItems.map((i) => i.serviceTimeSeconds),
    timeLimitSeconds,
    firstSolutionStrategy: (params?.firstSolutionStrategy as OrtoolsFirstSolutionStrategy) ?? "AUTOMATIC",
    localSearchMetaheuristic: (params?.localSearchMetaheuristic as OrtoolsLocalSearchMetaheuristic) ?? "GUIDED_LOCAL_SEARCH",
  };

  const response = await solveWithOrtoolsService(solveRequest, {
    baseUrl: params?.serviceBaseUrl,
    timeoutMs: (timeLimitSeconds + 5) * 1000,
    signal: ctx.budget?.abortSignal,
    attemptId: ctx.attemptId,
    onEvent: ctx.onEvent,
  });

  const operationsCount = Math.max(1, Math.round(response.solveDurationMs * 10));
  const budgetExhausted = response.status === "TIMEOUT" || response.status === "PARTIAL_SUCCESS";

  if (response.vehicleMetric && response.vehicleMetric !== vehicleMetric) {
    return getIncompatibleMetricResult(`O bridge OR-Tools declarou a métrica "${response.vehicleMetric}", mas a requisição enviou "${vehicleMetric}".`, operationsCount, budgetExhausted, [
      describeLocalObjective(vehicleMetric, params),
      describeCommonFormula(ctx),
    ]);
  }

  const isSuccess = response.status === "SUCCESS" || response.status === "PARTIAL_SUCCESS" || response.status === "OPTIMAL";

  if (isSuccess && response.sequence.length > 0) {
    const cleanSequence = response.sequence.filter((id) => id !== "start-external" && id !== "end-external");
    return {
      sequence: cleanSequence,
      operationsCount,
      budgetExhausted,
      diagnostics: [
        `Google OR-Tools (Paradas) v${response.solverVersion} [${response.rawStatusName}]`,
        describeLocalObjective(vehicleMetric, params),
        describeCommonFormula(ctx),
        ...response.diagnostics,
        describeBridgeCosts(vehicleMetric, response.vehicleCost, response.serviceCost),
        `Tempo de resolução (solver): ${response.solveDurationMs} ms`,
      ],
    };
  }

  return {
    sequence: [],
    operationsCount,
    budgetExhausted,
    diagnostics: [
      describeLocalObjective(vehicleMetric, params),
      describeCommonFormula(ctx),
      `Google OR-Tools (Paradas) falhou ou não encontrou rota viável [${response.rawStatusName}]: ${response.diagnostics.join("; ")}`,
    ],
  };
}
