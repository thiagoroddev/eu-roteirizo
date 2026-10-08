/**
 * algorithms/stopRefiners.ts - Refinadores Locais Dirigidos sobre Paradas (Fatia D2b).
 *
 * Princípios de Engenharia:
 * 1. Busca Local sobre Paradas: Permuta paradas inteiras mantendo suas âncoras veiculares e
 *    preservando os circuitos pedestres fechados internos (prova formal de invariância).
 * 2. Guiado pelo Objetivo Efetivo da Receita: Avalia reduções monotônicas estritas pelo
 *    avaliador local (EffectiveObjectiveEvaluator) da receita, em segundos, metros ou pontos.
 * 3. Reavaliação Dirigida em 2-opt: Em matrizes com assimetria viária (mãos únicas), a reversão
 *    de um trecho [i ... j] inverte os arcos internos. O refinador reavalia todo o percurso
 *    invertido para evitar melhorias falsas geradas por hipótese de simetria.
 * 4. Respeito Inviolável a Extremos: Partidas e chegadas fixadas são preservadas estritamente
 *    no primeiro e último índice do circuito; qualquer movimento que as viole é descartado.
 * 5. Orçamento e Incumbente Válida: Ao atingir o teto de operações, encerra preservando a última
 *    solução completa e válida encontrada.
 */

import type { DirectedDistanceMatrix } from "../providers/matrix";
import type { BudgetOptions } from "../core/budget";
import type { EffectiveObjectiveEvaluator, StopCostContext } from "../core/objective";
import { createObservedDecisionTrace, decisionMetricOf, generateSequenceDecisionTraces, type StepDecisionTrace } from "../core/trace";
import type { LabStop, NormalizedDelivery, ScenarioEndpoints } from "../core/types";
import { runNearestNeighborStops } from "./stopConstructors";

export interface StopRefinerContext {
  readonly stops: readonly LabStop[];
  readonly matrix: DirectedDistanceMatrix;
  readonly endpoints: ScenarioEndpoints;
  readonly objective: EffectiveObjectiveEvaluator;
  readonly budget?: BudgetOptions;
  readonly captureDecisionTrace?: boolean;
  readonly deliveries?: readonly NormalizedDelivery[];
}

export interface StopRefinerResult {
  readonly sequence: readonly string[];
  readonly operationsCount: number;
  readonly budgetExhausted: boolean;
  readonly decisionTrace?: readonly StepDecisionTrace[];
  readonly diagnostics: readonly string[];
}

/**
 * Constrói o mapa de contexto de custo de cada parada (atendimento, caminhada, overhead).
 */
function buildStopCostMap(stops: readonly LabStop[]): Map<string, StopCostContext> {
  const map = new Map<string, StopCostContext>();
  for (const s of stops) {
    map.set(s.id, { stop: s });
  }
  return map;
}

/**
 * Avalia o custo total de uma sequência de paradas considerando extremos e retorno à base.
 */
export function evaluateTourTotalCost(tour: readonly string[], context: StopRefinerContext, stopCostMap: ReadonlyMap<string, StopCostContext>): number {
  const { matrix, endpoints, objective } = context;
  if (tour.length === 0) return 0;

  const isExternalStart = endpoints.start.kind === "externalCoordinate" && !!endpoints.start.externalCoordinate;
  const isCircular =
    endpoints.end.kind === "returnToOrigin" || (endpoints.end.kind === "fixedDelivery" && endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId === endpoints.end.deliveryId);

  let totalCost = objective.evaluateSequenceCost(tour, matrix, stopCostMap);

  if (isExternalStart) {
    const firstStop = tour[0];
    const firstCtx = stopCostMap.get(firstStop);
    totalCost += objective.evaluateStepCost("start-external", firstStop, matrix, firstCtx);
  }

  if (isCircular && tour.length > 0) {
    const lastStop = tour[tour.length - 1];
    const returnTarget = isExternalStart ? "start-external" : endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId ? tour[0] : tour[0];
    totalCost += objective.evaluateStepCost(lastStop, returnTarget, matrix);
  }

  return totalCost;
}

/**
 * Resolve identificadores de parada associados aos extremos fixados.
 */
function resolveFixedStopEndpoints(stops: readonly LabStop[], endpoints: ScenarioEndpoints): { fixedStartId?: string; fixedEndId?: string } {
  let fixedStartId: string | undefined;
  let fixedEndId: string | undefined;

  if (endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId) {
    const target = endpoints.start.deliveryId;
    const found = stops.find((s) => s.deliveryIds.includes(target) || s.id === target);
    if (found) fixedStartId = found.id;
  }

  if (endpoints.end.kind === "fixedDelivery" && endpoints.end.deliveryId) {
    const target = endpoints.end.deliveryId;
    const found = stops.find((s) => s.deliveryIds.includes(target) || s.id === target);
    if (found) fixedEndId = found.id;
  }

  return { fixedStartId, fixedEndId };
}

/**
 * Refinador 2-opt Dirigido sobre Paradas.
 *
 * Em grafos dirigidos com assimetria viária, inverte o segmento [i ... j] e reavalia
 * integralmente os arcos internos invertidos para garantir estrita melhoria do objetivo.
 */
export function runTwoOptStops(initialTour: readonly string[], context: StopRefinerContext): StopRefinerResult {
  const { stops, matrix, endpoints, budget, captureDecisionTrace = true, deliveries = [] } = context;
  let tour = [...initialTour];

  if (tour.length <= 3) {
    return {
      sequence: tour,
      operationsCount: 0,
      budgetExhausted: false,
      diagnostics: ["Sequência de paradas pequena demais para refinamento 2-opt (<= 3)."],
    };
  }

  const stopCostMap = buildStopCostMap(stops);
  const maxOps = budget?.maxOperations ?? Infinity;
  let opsCount = 0;
  let budgetExhausted = false;

  const { fixedStartId, fixedEndId } = resolveFixedStopEndpoints(stops, endpoints);
  const hasFixedStart = fixedStartId !== undefined && tour[0] === fixedStartId;
  const hasFixedEnd = fixedEndId !== undefined && tour[tour.length - 1] === fixedEndId;

  const minI = hasFixedStart ? 1 : 0;
  const maxJ = hasFixedEnd ? tour.length - 2 : tour.length - 1;

  let bestCost = evaluateTourTotalCost(tour, context, stopCostMap);
  let improved = true;
  const observedTraces: StepDecisionTrace[] = [];
  let stepIdx = 1;

  while (improved) {
    improved = false;

    for (let i = minI; i < maxJ; i++) {
      for (let j = i + 1; j <= maxJ; j++) {
        if (opsCount >= maxOps) {
          budgetExhausted = true;
          break;
        }
        opsCount++;

        // Inverte o trecho [i ... j]
        const candidateTour = [...tour.slice(0, i), ...tour.slice(i, j + 1).reverse(), ...tour.slice(j + 1)];

        // Validação de integridade de extremos
        if (hasFixedStart && candidateTour[0] !== fixedStartId) continue;
        if (hasFixedEnd && candidateTour[candidateTour.length - 1] !== fixedEndId) continue;

        const candidateCost = evaluateTourTotalCost(candidateTour, context, stopCostMap);

        // Aceita somente se houver redução estrita do objetivo efetivo além da tolerância numérica
        if (candidateCost < bestCost - 1e-6) {
          const delta = candidateCost - bestCost;
          if (captureDecisionTrace) {
            observedTraces.push(
              createObservedDecisionTrace({
                stepIndex: stepIdx++,
                fromDeliveryId: tour[i],
                chosenDeliveryId: candidateTour[i],
                candidatesEvaluated: [
                  {
                    deliveryId: candidateTour[i],
                    distanceMeters: matrix.getDistance(tour[i], candidateTour[i]),
                    cost: candidateCost,
                    chosen: true,
                    rank: 1,
                  },
                ],
                rationale: `Movimento 2-opt aceito invertendo paradas [${i}...${j}]: redução de objetivo em ${Math.abs(delta).toFixed(2)} unidades.`,
              })
            );
          }

          bestCost = candidateCost;
          tour = candidateTour;
          improved = true;
          break; // First-improvement restart
        }
      }

      if (budgetExhausted || improved) break;
    }

    if (budgetExhausted) break;
  }

  // Gera a trilha final explicativa da rota
  const sequenceTraces =
    captureDecisionTrace && tour.length > 1
      ? generateSequenceDecisionTraces(tour, deliveries, matrix, "Refinamento 2-opt dirigido concluído sobre paradas", endpoints, decisionMetricOf(context.objective))
      : undefined;

  return {
    sequence: tour,
    operationsCount: opsCount,
    budgetExhausted,
    decisionTrace: sequenceTraces ?? (observedTraces.length > 0 ? observedTraces : undefined),
    diagnostics: [`Refinamento 2-opt sobre paradas concluído: ${opsCount} movimentos avaliados, custo final = ${bestCost.toFixed(2)}.`],
  };
}

/**
 * Refinador Relocate (Or-opt 1) sobre Paradas.
 *
 * Remove uma parada da posição i e a reinsere na posição j se houver redução de custo.
 * Não inverte a orientação dos arcos restantes, sendo ideal para vias com sentido único.
 */
export function runRelocateStops(initialTour: readonly string[], context: StopRefinerContext): StopRefinerResult {
  const { stops, matrix, endpoints, budget, captureDecisionTrace = true, deliveries = [] } = context;
  let tour = [...initialTour];

  if (tour.length <= 2) {
    return {
      sequence: tour,
      operationsCount: 0,
      budgetExhausted: false,
      diagnostics: ["Sequência de paradas pequena demais para Relocate (<= 2)."],
    };
  }

  const stopCostMap = buildStopCostMap(stops);
  const maxOps = budget?.maxOperations ?? Infinity;
  let opsCount = 0;
  let budgetExhausted = false;

  const { fixedStartId, fixedEndId } = resolveFixedStopEndpoints(stops, endpoints);
  const hasFixedStart = fixedStartId !== undefined && tour[0] === fixedStartId;
  const hasFixedEnd = fixedEndId !== undefined && tour[tour.length - 1] === fixedEndId;

  const minIdx = hasFixedStart ? 1 : 0;
  const maxIdx = hasFixedEnd ? tour.length - 2 : tour.length - 1;

  let bestCost = evaluateTourTotalCost(tour, context, stopCostMap);
  let improved = true;
  const observedTraces: StepDecisionTrace[] = [];
  let stepIdx = 1;

  while (improved) {
    improved = false;

    for (let i = minIdx; i <= maxIdx; i++) {
      const item = tour[i];
      const remaining = [...tour.slice(0, i), ...tour.slice(i + 1)];

      const maxInsert = remaining.length - (hasFixedEnd ? 1 : 0);

      for (let j = minIdx; j <= maxInsert; j++) {
        if (i === j) continue;

        if (opsCount >= maxOps) {
          budgetExhausted = true;
          break;
        }
        opsCount++;

        const candidateTour = [...remaining.slice(0, j), item, ...remaining.slice(j)];

        if (hasFixedStart && candidateTour[0] !== fixedStartId) continue;
        if (hasFixedEnd && candidateTour[candidateTour.length - 1] !== fixedEndId) continue;

        const candidateCost = evaluateTourTotalCost(candidateTour, context, stopCostMap);

        if (candidateCost < bestCost - 1e-6) {
          const delta = candidateCost - bestCost;
          if (captureDecisionTrace) {
            observedTraces.push(
              createObservedDecisionTrace({
                stepIndex: stepIdx++,
                fromDeliveryId: item,
                chosenDeliveryId: candidateTour[j],
                candidatesEvaluated: [
                  {
                    deliveryId: item,
                    distanceMeters: matrix.getDistance(tour[Math.max(0, i - 1)], item),
                    cost: candidateCost,
                    chosen: true,
                    rank: 1,
                  },
                ],
                rationale: `Movimento Relocate aceito movendo parada "${item}" da posição ${i} para ${j}: redução de ${Math.abs(delta).toFixed(2)} unidades.`,
              })
            );
          }

          bestCost = candidateCost;
          tour = candidateTour;
          improved = true;
          break; // First-improvement restart
        }
      }

      if (budgetExhausted || improved) break;
    }

    if (budgetExhausted) break;
  }

  const sequenceTraces =
    captureDecisionTrace && tour.length > 1
      ? generateSequenceDecisionTraces(tour, deliveries, matrix, "Refinamento Relocate concluído sobre paradas", endpoints, decisionMetricOf(context.objective))
      : undefined;

  return {
    sequence: tour,
    operationsCount: opsCount,
    budgetExhausted,
    decisionTrace: sequenceTraces ?? (observedTraces.length > 0 ? observedTraces : undefined),
    diagnostics: [`Refinamento Relocate sobre paradas concluído: ${opsCount} movimentos avaliados, custo final = ${bestCost.toFixed(2)}.`],
  };
}

export interface SpikeGroupedLabOptions {
  readonly multiStartAttempts?: number;
}

/**
 * Composição Adaptada Multi-Start sobre Paradas (inspirada na SPIKE-003).
 *
 * Explora múltiplos pontos de partida viáveis via Nearest Neighbor orientado pelo
 * objetivo efetivo da receita, seguido por refinamento local Relocate e 2-opt dirigido.
 */
export function runSpikeGroupedLab(context: StopRefinerContext, options?: SpikeGroupedLabOptions): StopRefinerResult {
  const { stops, endpoints, budget, matrix, deliveries = [], captureDecisionTrace = true } = context;
  if (stops.length === 0) {
    return { sequence: [], operationsCount: 0, budgetExhausted: false, diagnostics: [] };
  }

  const maxAttempts = options?.multiStartAttempts ?? Math.min(stops.length, 5);
  const maxOps = budget?.maxOperations ?? Infinity;
  let totalOps = 0;
  let budgetExhausted = false;

  const { fixedStartId, fixedEndId } = resolveFixedStopEndpoints(stops, endpoints);
  const hasExternalStart = endpoints.start.kind === "externalCoordinate" && !!endpoints.start.externalCoordinate;
  const externalStartCandidates = hasExternalStart
    ? stops
        .filter((stop) => stop.id !== fixedEndId || stops.length === 1)
        .map((stop) => ({
          id: stop.id,
          cost: context.objective.evaluateStepCost("start-external", stop.id, matrix, { stop }),
        }))
        .sort((a, b) => {
          if (Math.abs(a.cost - b.cost) > 1e-6) return a.cost - b.cost;
          return a.id.localeCompare(b.id);
        })
        .slice(0, maxAttempts)
        .map((candidate) => candidate.id)
    : undefined;
  const candidateStarts = fixedStartId ? [fixedStartId] : (externalStartCandidates ?? stops.slice(0, maxAttempts).map((s) => s.id));

  let bestGlobalTour: string[] = [];
  let bestGlobalCost = Infinity;
  const stopCostMap = buildStopCostMap(stops);

  for (const startId of candidateStarts) {
    if (totalOps >= maxOps) {
      budgetExhausted = true;
      break;
    }

    // 1. Constrói tour inicial com NN sobre paradas
    const startDeliveryId = stops.find((stop) => stop.id === startId)?.deliveryIds[0] ?? startId;
    const constructEndpoints: ScenarioEndpoints = {
      ...endpoints,
      start: { kind: "fixedDelivery", deliveryId: startDeliveryId },
    };

    const remainingOps = Math.max(0, maxOps - totalOps);
    const constructResult = runNearestNeighborStops({
      ...context,
      endpoints: constructEndpoints,
      budget: { ...budget, maxOperations: remainingOps },
      captureDecisionTrace: false,
    });

    totalOps += constructResult.operationsCount;
    if (constructResult.budgetExhausted) {
      budgetExhausted = true;
    }

    if (constructResult.stopSequence.length === 0) continue;

    // 2. Refina com Relocate sobre paradas
    const relocateRemainingOps = Math.max(0, maxOps - totalOps);
    const relocateResult = runRelocateStops(constructResult.stopSequence, {
      ...context,
      budget: { ...budget, maxOperations: relocateRemainingOps },
      captureDecisionTrace: false,
    });

    totalOps += relocateResult.operationsCount;
    if (relocateResult.budgetExhausted) {
      budgetExhausted = true;
    }

    // 3. Refina com 2-opt Dirigido sobre paradas
    const twoOptRemainingOps = Math.max(0, maxOps - totalOps);
    const twoOptResult = runTwoOptStops(relocateResult.sequence, {
      ...context,
      budget: { ...budget, maxOperations: twoOptRemainingOps },
      captureDecisionTrace: false,
    });

    totalOps += twoOptResult.operationsCount;
    if (twoOptResult.budgetExhausted) {
      budgetExhausted = true;
    }

    const currentCost = evaluateTourTotalCost(twoOptResult.sequence, context, stopCostMap);

    if (currentCost < bestGlobalCost - 1e-6 || bestGlobalTour.length === 0) {
      bestGlobalCost = currentCost;
      bestGlobalTour = [...twoOptResult.sequence];
    }
  }

  const sequenceTraces =
    captureDecisionTrace && bestGlobalTour.length > 1
      ? generateSequenceDecisionTraces(bestGlobalTour, deliveries, matrix, "Composição Multi-Start sobre Paradas (SPIKE Adaptada)", endpoints, decisionMetricOf(context.objective))
      : undefined;

  return {
    sequence: bestGlobalTour,
    operationsCount: totalOps,
    budgetExhausted,
    decisionTrace: sequenceTraces,
    diagnostics: [`Composição multi-start sobre paradas concluída com ${candidateStarts.length} partidas exploradas e ${totalOps} operações. Custo vencedor: ${bestGlobalCost.toFixed(2)}.`],
  };
}
