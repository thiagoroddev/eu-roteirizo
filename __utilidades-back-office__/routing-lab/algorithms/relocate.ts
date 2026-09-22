/**
 * algorithms/relocate.ts - Refinador local de Realocação de Parada (Relocate / Or-opt 1).
 *
 * Remove uma entrega da posição i e a reinsere na posição j se houver redução de custo.
 * Diferente do 2-opt, o Relocate NÃO inverte o sentido de nenhum trecho restante,
 * sendo especialmente vantajoso e seguro em grafos viários com muitas mãos únicas.
 */

import type { RecipeExecutionContext, RecipeExecutionResult } from "../core/recipe";
import { generateSequenceDecisionTraces } from "../core/trace";

export const runRelocate = (initialSequence: readonly string[], context: RecipeExecutionContext): RecipeExecutionResult => {
  const { matrix, endpoints, budget, captureDecisionTrace = true } = context;
  let tour = [...initialSequence];
  if (tour.length <= 2) {
    return { sequence: tour, operationsCount: 0, budgetExhausted: false, diagnostics: ["Tour pequeno demais para Relocate."] };
  }

  const maxOps = budget?.maxOperations ?? Infinity;
  let opsCount = 0;
  let budgetExhausted = false;

  const hasFixedStart = endpoints.start.kind === "fixedDelivery";
  const hasFixedEnd = endpoints.end.kind === "fixedDelivery";

  const minIdx = hasFixedStart ? 1 : 0;
  const maxIdx = hasFixedEnd ? tour.length - 2 : tour.length - 1;

  const isExternalStart = endpoints.start.kind === "externalCoordinate";

  const calculateCost = (seq: string[]): number => {
    let cost = 0;
    if (isExternalStart && seq.length > 0) {
      cost += matrix.getDistance("start-external", seq[0]);
    }
    for (let i = 0; i < seq.length - 1; i++) {
      cost += matrix.getDistance(seq[i], seq[i + 1]);
    }
    const isCircular =
      endpoints.end.kind === "returnToOrigin" || (endpoints.end.kind === "fixedDelivery" && endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId === endpoints.end.deliveryId);
    if (isCircular && seq.length > 0) {
      const returnTarget = isExternalStart ? "start-external" : hasFixedStart && endpoints.start.deliveryId ? endpoints.start.deliveryId : seq[0];
      cost += matrix.getDistance(seq[seq.length - 1], returnTarget);
    }
    return cost;
  };

  let bestCost = calculateCost(tour);
  let improved = true;

  while (improved) {
    improved = false;

    for (let i = minIdx; i <= maxIdx; i++) {
      const item = tour[i];
      // Remover o item da posição i
      const remaining = [...tour.slice(0, i), ...tour.slice(i + 1)];

      for (let j = minIdx; j <= remaining.length - (hasFixedEnd ? 1 : 0); j++) {
        if (i === j) continue;
        if (opsCount >= maxOps) {
          budgetExhausted = true;
          improved = false;
          break;
        }
        opsCount++;

        // Reinsere item na posição j
        const candidate = [...remaining.slice(0, j), item, ...remaining.slice(j)];
        const candidateCost = calculateCost(candidate);

        if (candidateCost < bestCost - 1e-4) {
          tour = candidate;
          bestCost = candidateCost;
          improved = true;
          break;
        }
      }
      if (improved || budgetExhausted) break;
    }
  }

  const decisionTrace = captureDecisionTrace
    ? generateSequenceDecisionTraces(tour, context.scenario.deliveries, matrix, "Posição otimizada por realocação direta (Relocate)", context.endpoints)
    : undefined;

  return {
    sequence: tour,
    operationsCount: opsCount,
    budgetExhausted,
    decisionTrace,
    diagnostics: [`Relocate finalizado (custo: ${bestCost.toFixed(1)}m, operações: ${opsCount}).`],
  };
};
