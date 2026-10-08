/**
 * algorithms/stopConstructors.ts - Construtores de Rota Heurísticos sobre Paradas (Fatia D2a).
 *
 * Princípios de Engenharia:
 * 1. Operação Direta sobre Paradas: Ordena identificadores de paradas (LabStop.id / stopId)
 *    representados em suas âncoras físicas, em vez de entregas isoladas.
 * 2. Guiado pelo Objetivo Efetivo: Avalia custos de transição e deltas marginais diretamente
 *    pelo avaliador de objetivo da receita (EffectiveObjectiveEvaluator), permitindo busca direta
 *    por tempo modelado (segundos), distância (metros) ou fórmulas personalizadas.
 * 3. Respeito Rigoroso a Extremos: Ponto de partida e ponto final fixados são mantidos
 *    invioláveis no início e término da sequência durante toda a construção.
 * 4. Desempate Determinístico: Critérios idênticos desempatam por ordem lexicográfica estável de stopId.
 */

import type { DirectedDistanceMatrix } from "../providers/matrix";
import type { BudgetOptions } from "../core/budget";
import type { EffectiveObjectiveEvaluator, StopCostContext } from "../core/objective";
import { decisionMetricOf, generateSequenceDecisionTraces, type StepDecisionTrace } from "../core/trace";
import type { LabStop, NormalizedDelivery, ScenarioEndpoints } from "../core/types";

export interface StopConstructorContext {
  readonly stops: readonly LabStop[];
  readonly matrix: DirectedDistanceMatrix;
  readonly endpoints: ScenarioEndpoints;
  readonly objective: EffectiveObjectiveEvaluator;
  readonly budget?: BudgetOptions;
  readonly captureDecisionTrace?: boolean;
  readonly deliveries?: readonly NormalizedDelivery[];
}

export interface StopConstructorResult {
  readonly stopSequence: readonly string[];
  readonly operationsCount: number;
  readonly budgetExhausted: boolean;
  readonly decisionTrace?: readonly StepDecisionTrace[];
  readonly diagnostics: readonly string[];
}

/**
 * Construtor Baseline: deriva a sequência de paradas a partir da menor ordem original
 * de importação de seus membros (min(importedSequence)), sem otimização.
 */
export function runImportedStopsOrder(context: StopConstructorContext): StopConstructorResult {
  const { stops, deliveries = [], matrix, captureDecisionTrace = true } = context;
  if (stops.length === 0) {
    return { stopSequence: [], operationsCount: 0, budgetExhausted: false, diagnostics: [] };
  }

  const deliverySeqMap = new Map<string, number>();
  for (const d of deliveries) {
    deliverySeqMap.set(d.id, d.importedSequence);
  }

  const sortedStops = [...stops].sort((a, b) => {
    const minSeqA = Math.min(...a.deliveryIds.map((id) => deliverySeqMap.get(id) ?? a.importedSequence ?? Infinity));
    const minSeqB = Math.min(...b.deliveryIds.map((id) => deliverySeqMap.get(id) ?? b.importedSequence ?? Infinity));

    if (minSeqA !== minSeqB) {
      return minSeqA - minSeqB;
    }
    return a.id.localeCompare(b.id);
  });

  const stopSequence = sortedStops.map((s) => s.id);
  const decisionTrace =
    captureDecisionTrace && stopSequence.length > 1 ? generateSequenceDecisionTraces(stopSequence, deliveries, matrix, "Ordem original de importação dos membros da parada") : undefined;

  return {
    stopSequence,
    operationsCount: 1,
    budgetExhausted: false,
    decisionTrace,
    diagnostics: ["Baseline agrupada derivada: paradas ordenadas pela menor posição ordinal de importação dos membros."],
  };
}

export interface NearestNeighborStopsOptions {
  readonly multiStart?: boolean;
}

/**
 * Construtor Vizinho Mais Próximo sobre Paradas guiado pelo objetivo efetivo.
 */
export function runNearestNeighborStops(context: StopConstructorContext, _options?: NearestNeighborStopsOptions): StopConstructorResult {
  void _options;
  const { stops, matrix, endpoints, objective, budget, captureDecisionTrace = true, deliveries = [] } = context;
  if (stops.length === 0) {
    return { stopSequence: [], operationsCount: 0, budgetExhausted: false, diagnostics: [] };
  }

  const stopMap = new Map<string, LabStop>(stops.map((s) => [s.id, s]));
  const maxOps = budget?.maxOperations ?? Infinity;
  let opsCount = 0;
  let budgetExhausted = false;

  // Resolução de extremos fixados
  let fixedStartStopId: string | undefined;
  let fixedEndStopId: string | undefined;

  if (endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId) {
    const targetDelId = endpoints.start.deliveryId;
    const found = stops.find((s) => s.deliveryIds.includes(targetDelId));
    if (found) fixedStartStopId = found.id;
  }

  if (endpoints.end.kind === "fixedDelivery" && endpoints.end.deliveryId) {
    const targetDelId = endpoints.end.deliveryId;
    const found = stops.find((s) => s.deliveryIds.includes(targetDelId));
    if (found) fixedEndStopId = found.id;
  }

  const buildSingleTour = (initialStopId: string): { tour: string[] } => {
    const unvisited = new Set<string>(stops.map((s) => s.id));
    const tour: string[] = [initialStopId];
    unvisited.delete(initialStopId);

    // Se houver fim fixo e não for o nó de início, reservá-lo para a última posição
    if (fixedEndStopId && fixedEndStopId !== initialStopId) {
      unvisited.delete(fixedEndStopId);
    }

    let current = initialStopId;

    while (unvisited.size > 0) {
      if (opsCount >= maxOps) {
        budgetExhausted = true;
        break;
      }

      const evaluated: { id: string; cost: number; dist: number; dur: number }[] = [];

      for (const nextId of unvisited) {
        opsCount++;
        const nextStop = stopMap.get(nextId);
        const stopCtx: StopCostContext = { stop: nextStop };
        const cost = objective.evaluateStepCost(current, nextId, matrix, stopCtx);
        const dist = matrix.getDistance(current, nextId);
        const dur = matrix.getDuration(current, nextId);
        evaluated.push({ id: nextId, cost, dist, dur });
      }

      evaluated.sort((a, b) => {
        if (Math.abs(a.cost - b.cost) > 1e-6) {
          return a.cost - b.cost;
        }
        return a.id.localeCompare(b.id);
      });

      const chosen = evaluated[0];
      if (!chosen) break;

      tour.push(chosen.id);
      unvisited.delete(chosen.id);
      current = chosen.id;
    }

    // Anexa a parada de fim fixo no encerramento, se aplicável
    if (fixedEndStopId && fixedEndStopId !== initialStopId && !tour.includes(fixedEndStopId)) {
      tour.push(fixedEndStopId);
    }

    return { tour };
  };

  let startStopId = fixedStartStopId ?? stops[0].id;
  if (!fixedStartStopId && endpoints.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate) {
    const eligibleStarts = stops.filter((stop) => stop.id !== fixedEndStopId || stops.length === 1);
    const rankedStarts = eligibleStarts
      .map((stop) => ({
        id: stop.id,
        cost: objective.evaluateStepCost("start-external", stop.id, matrix, { stop }),
      }))
      .sort((a, b) => {
        if (Math.abs(a.cost - b.cost) > 1e-6) return a.cost - b.cost;
        return a.id.localeCompare(b.id);
      });
    startStopId = rankedStarts[0]?.id ?? startStopId;
    opsCount += rankedStarts.length;
  }
  const result = buildSingleTour(startStopId);

  const sequenceTraces =
    captureDecisionTrace && result.tour.length > 1
      ? generateSequenceDecisionTraces(result.tour, deliveries, matrix, "Vizinho mais próximo sobre paradas guiado pelo objetivo", endpoints, decisionMetricOf(objective))
      : undefined;

  return {
    stopSequence: result.tour,
    operationsCount: opsCount,
    budgetExhausted,
    decisionTrace: sequenceTraces,
    diagnostics: [`Nearest Neighbor sobre paradas executado com sucesso: ${result.tour.length} paradas sequenciadas.`],
  };
}

/**
 * Construtor Inserção Mais Econômica (Cheapest Insertion) sobre Paradas com Objetivo Efetivo.
 */
export function runCheapestInsertionStops(context: StopConstructorContext): StopConstructorResult {
  const { stops, matrix, endpoints, objective, budget, captureDecisionTrace = true, deliveries = [] } = context;
  if (stops.length === 0) {
    return { stopSequence: [], operationsCount: 0, budgetExhausted: false, diagnostics: [] };
  }
  if (stops.length === 1) {
    return { stopSequence: [stops[0].id], operationsCount: 1, budgetExhausted: false, diagnostics: [] };
  }

  const stopMap = new Map<string, LabStop>(stops.map((s) => [s.id, s]));
  const maxOps = budget?.maxOperations ?? Infinity;
  let opsCount = 0;
  let budgetExhausted = false;

  // Identificação de extremos fixados
  let fixedStartStopId: string | undefined;
  let fixedEndStopId: string | undefined;

  if (endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId) {
    const targetDelId = endpoints.start.deliveryId;
    const found = stops.find((s) => s.deliveryIds.includes(targetDelId));
    if (found) fixedStartStopId = found.id;
  }

  if (endpoints.end.kind === "fixedDelivery" && endpoints.end.deliveryId) {
    const targetDelId = endpoints.end.deliveryId;
    const found = stops.find((s) => s.deliveryIds.includes(targetDelId));
    if (found) fixedEndStopId = found.id;
  }

  const uninserted = new Set<string>(stops.map((s) => s.id));
  const tour: string[] = [];

  // 1. Inicialização do núcleo da rota
  if (fixedStartStopId && fixedEndStopId && fixedStartStopId !== fixedEndStopId) {
    tour.push(fixedStartStopId, fixedEndStopId);
    uninserted.delete(fixedStartStopId);
    uninserted.delete(fixedEndStopId);
  } else if (fixedStartStopId) {
    tour.push(fixedStartStopId);
    uninserted.delete(fixedStartStopId);

    // Escolhe a parada mais barata conectada ao início fixo
    let bestSecond: string | undefined;
    let bestSecondCost = Infinity;

    for (const candId of uninserted) {
      if (fixedEndStopId && candId === fixedEndStopId && uninserted.size > 1) continue;
      opsCount++;
      const candStop = stopMap.get(candId);
      const cost = objective.evaluateStepCost(fixedStartStopId, candId, matrix, { stop: candStop });
      if (cost < bestSecondCost || (cost === bestSecondCost && candId.localeCompare(bestSecond ?? "") < 0)) {
        bestSecondCost = cost;
        bestSecond = candId;
      }
    }

    if (bestSecond) {
      tour.push(bestSecond);
      uninserted.delete(bestSecond);
    }
  } else if (endpoints.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate) {
    const eligibleStarts = [...uninserted].filter((id) => id !== fixedEndStopId || uninserted.size === 1);
    let initialStopId: string | undefined;
    let initialCost = Infinity;

    for (const candidateId of eligibleStarts) {
      opsCount++;
      const candidate = stopMap.get(candidateId);
      const cost = objective.evaluateStepCost("start-external", candidateId, matrix, { stop: candidate });
      if (cost < initialCost - 1e-6 || (Math.abs(cost - initialCost) <= 1e-6 && candidateId.localeCompare(initialStopId ?? "") < 0)) {
        initialCost = cost;
        initialStopId = candidateId;
      }
    }

    if (initialStopId) {
      tour.push(initialStopId);
      uninserted.delete(initialStopId);

      const eligibleSeconds = [...uninserted].filter((id) => id !== fixedEndStopId || uninserted.size === 1);
      let secondStopId: string | undefined;
      let secondCost = Infinity;
      for (const candidateId of eligibleSeconds) {
        opsCount++;
        const candidate = stopMap.get(candidateId);
        const cost = objective.evaluateStepCost(initialStopId, candidateId, matrix, { stop: candidate });
        if (cost < secondCost - 1e-6 || (Math.abs(cost - secondCost) <= 1e-6 && candidateId.localeCompare(secondStopId ?? "") < 0)) {
          secondCost = cost;
          secondStopId = candidateId;
        }
      }
      if (secondStopId) {
        tour.push(secondStopId);
        uninserted.delete(secondStopId);
      }
    }
  } else {
    // Início livre: seleciona o par de menor custo mútuo
    let bestPair: [string, string] = [stops[0].id, stops[1].id];
    let bestPairCost = Infinity;

    for (let i = 0; i < stops.length; i++) {
      for (let j = 0; j < stops.length; j++) {
        if (i === j) continue;
        const idA = stops[i].id;
        const idB = stops[j].id;
        if (fixedEndStopId && (idA === fixedEndStopId || (idB === fixedEndStopId && stops.length > 2))) continue;

        opsCount++;
        const stopB = stopMap.get(idB);
        const cost = objective.evaluateStepCost(idA, idB, matrix, { stop: stopB });
        if (cost < bestPairCost) {
          bestPairCost = cost;
          bestPair = [idA, idB];
        }
      }
    }

    tour.push(bestPair[0], bestPair[1]);
    uninserted.delete(bestPair[0]);
    uninserted.delete(bestPair[1]);
  }

  // Se houver fim fixo que ainda não entrou no tour, reservá-lo para que entre apenas na última posição
  if (fixedEndStopId && !tour.includes(fixedEndStopId)) {
    uninserted.delete(fixedEndStopId);
  }

  // 2. Laço de inserção de menor custo marginal
  while (uninserted.size > 0) {
    if (opsCount >= maxOps) {
      budgetExhausted = true;
      break;
    }

    let bestCandId: string | undefined;
    let bestInsertPos = -1;
    let bestDelta = Infinity;

    // Posições válidas de inserção:
    // Se fixedStartId existir, não pode inserir na posição 0 (antes dele).
    // Se fixedEndId existir (e já estiver no final do tour), não pode inserir na posição tour.length (após ele).
    const startIdx = fixedStartStopId ? 1 : 0;
    const endIdx = fixedEndStopId && tour[tour.length - 1] === fixedEndStopId ? tour.length - 1 : tour.length;

    for (const candId of uninserted) {
      const candStop = stopMap.get(candId);
      const candCtx: StopCostContext = { stop: candStop };

      for (let pos = startIdx; pos <= endIdx; pos++) {
        opsCount++;
        let delta: number;

        if (pos === 0) {
          // Inserção na cabeça (antes do primeiro elemento)
          const next = tour[0];
          delta =
            endpoints.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate
              ? objective.evaluateInsertionDelta("start-external", candId, next, matrix, candCtx)
              : objective.evaluateStepCost(candId, next, matrix, candCtx);
        } else if (pos === tour.length) {
          // Inserção na cauda (após o último elemento)
          const prev = tour[tour.length - 1];
          delta = objective.evaluateStepCost(prev, candId, matrix, candCtx);
        } else {
          // Inserção interna entre prev e next
          const prev = tour[pos - 1];
          const next = tour[pos];
          delta = objective.evaluateInsertionDelta(prev, candId, next, matrix, candCtx);
        }

        if (delta < bestDelta - 1e-6 || (Math.abs(delta - bestDelta) <= 1e-6 && (bestCandId === undefined || candId.localeCompare(bestCandId) < 0))) {
          bestDelta = delta;
          bestCandId = candId;
          bestInsertPos = pos;
        }
      }
    }

    if (!bestCandId || bestInsertPos < 0) {
      break;
    }

    tour.splice(bestInsertPos, 0, bestCandId);
    uninserted.delete(bestCandId);
  }

  // Se havia fim fixo reservado que ainda não entrou, adiciona estritamente na última posição
  if (fixedEndStopId && !tour.includes(fixedEndStopId)) {
    tour.push(fixedEndStopId);
  }

  const sequenceTraces =
    captureDecisionTrace && tour.length > 1
      ? generateSequenceDecisionTraces(tour, deliveries, matrix, "Inserção marginalmente ótima sobre paradas", endpoints, decisionMetricOf(objective))
      : undefined;

  return {
    stopSequence: tour,
    operationsCount: opsCount,
    budgetExhausted,
    decisionTrace: sequenceTraces,
    diagnostics: [`Cheapest Insertion sobre paradas concluído: ${tour.length} paradas posicionadas pelo menor delta de objetivo.`],
  };
}
