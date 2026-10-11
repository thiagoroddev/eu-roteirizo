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
import type { OrtoolsFirstSolutionStrategy, OrtoolsLocalSearchMetaheuristic, OrtoolsSolveRequest } from "../spikes/ortools/contracts";

export interface OrtoolsRecipeParameters {
  readonly timeLimitSec?: number;
  readonly firstSolutionStrategy?: string;
  readonly localSearchMetaheuristic?: string;
  readonly costMetric?: "duration" | "distance";
  readonly serviceBaseUrl?: string;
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

  const useDistance = params?.costMetric === "distance";
  const items = deliveries.map((d) => ({
    id: d.id,
    serviceTimeSeconds: computeDeliveryServiceSeconds(d, DEFAULT_OPERATIONAL_ASSUMPTIONS).serviceSeconds,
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
            costMatrix[i][j] = useDistance ? ctx.matrix.getDistance(fromId, "start-external") : ctx.matrix.getDuration(fromId, "start-external");
          } else {
            // Em rota aberta, impede revisitas ao ponto inicial veicular
            costMatrix[i][j] = 1e9;
          }
        } else if (fromId === "end-external") {
          costMatrix[i][j] = 1e9;
        } else {
          costMatrix[i][j] = useDistance ? ctx.matrix.getDistance(fromId, toId) : ctx.matrix.getDuration(fromId, toId);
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

  const isSuccess = response.status === "SUCCESS" || response.status === "PARTIAL_SUCCESS" || response.status === "OPTIMAL";
  const budgetExhausted = response.status === "TIMEOUT" || response.status === "PARTIAL_SUCCESS";
  const operationsCount = Math.max(1, Math.round(response.solveDurationMs * 10));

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
        ...response.diagnostics,
        `Custo retornado pelo bridge: ${Math.round(response.totalCost)} (veículo: ${Math.round(response.vehicleCost)}, serviço: ${Math.round(response.serviceCost)})`,
        `Tempo de resolução (solver): ${response.solveDurationMs} ms`,
      ],
    };
  }

  return {
    sequence: [],
    operationsCount,
    budgetExhausted,
    diagnostics: [`Google OR-Tools falhou ou não encontrou rota viável [${response.rawStatusName}]: ${response.diagnostics.join("; ")}`],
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
  const useDistance = params?.costMetric === "distance";

  // Cada item do solver é uma parada com tempo total de atendimento de seus membros
  const items = stops.map((stop) => {
    const stopDeliveries = stop.deliveryIds.map((id) => deliveriesMap.get(id)).filter((d): d is NormalizedDelivery => d !== undefined);
    const serviceSeconds = stopDeliveries.reduce((sum, d) => sum + computeDeliveryServiceSeconds(d, DEFAULT_OPERATIONAL_ASSUMPTIONS).serviceSeconds, 0);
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
            costMatrix[i][j] = useDistance ? ctx.matrix.getDistance(fromId, "start-external") : ctx.matrix.getDuration(fromId, "start-external");
          } else {
            // Em rota aberta, impede revisitas ao ponto inicial veicular
            costMatrix[i][j] = 1e9;
          }
        } else if (fromId === "end-external") {
          costMatrix[i][j] = 1e9;
        } else {
          costMatrix[i][j] = useDistance ? ctx.matrix.getDistance(fromId, toId) : ctx.matrix.getDuration(fromId, toId);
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

  const isSuccess = response.status === "SUCCESS" || response.status === "PARTIAL_SUCCESS" || response.status === "OPTIMAL";
  const budgetExhausted = response.status === "TIMEOUT" || response.status === "PARTIAL_SUCCESS";
  const operationsCount = Math.max(1, Math.round(response.solveDurationMs * 10));

  if (isSuccess && response.sequence.length > 0) {
    const cleanSequence = response.sequence.filter((id) => id !== "start-external" && id !== "end-external");
    return {
      sequence: cleanSequence,
      operationsCount,
      budgetExhausted,
      diagnostics: [
        `Google OR-Tools (Paradas) v${response.solverVersion} [${response.rawStatusName}]`,
        ...response.diagnostics,
        `Custo retornado pelo bridge: ${Math.round(response.totalCost)} (veículo: ${Math.round(response.vehicleCost)}, serviço: ${Math.round(response.serviceCost)})`,
        `Tempo de resolução (solver): ${response.solveDurationMs} ms`,
      ],
    };
  }

  return {
    sequence: [],
    operationsCount,
    budgetExhausted,
    diagnostics: [`Google OR-Tools (Paradas) falhou ou não encontrou rota viável [${response.rawStatusName}]: ${response.diagnostics.join("; ")}`],
  };
}
