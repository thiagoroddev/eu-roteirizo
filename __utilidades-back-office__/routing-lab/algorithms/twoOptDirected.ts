/**
 * algorithms/twoOptDirected.ts - Refinador local 2-opt adaptado para malha viária dirigida.
 *
 * Em grafos dirigidos (com mãos únicas e conversões assimétricas), a inversão
 * de um segmento [i ... j] inverte os arcos internos:
 * cost(A -> B) != cost(B -> A)
 *
 * Este refinador reavalia o percurso completo ao testar a reversão, garantindo
 * melhoria monotônica real sem assumir simetria viária.
 */

import type { RecipeExecutionContext, RecipeExecutionResult } from "../core/recipe";
import { generateSequenceDecisionTraces } from "../core/trace";

export const runTwoOptDirected = (initialSequence: readonly string[], context: RecipeExecutionContext): RecipeExecutionResult => {
  const { matrix, endpoints, budget, captureDecisionTrace = true } = context;
  let tour = [...initialSequence];
  if (tour.length <= 3) {
    return { sequence: tour, operationsCount: 0, budgetExhausted: false, diagnostics: ["Tour pequeno demais para 2-opt."] };
  }

  const maxOps = budget?.maxOperations ?? Infinity;
  let opsCount = 0;
  let budgetExhausted = false;

  const hasFixedStart = endpoints.start.kind === "fixedDelivery";
  const hasFixedEnd = endpoints.end.kind === "fixedDelivery";

  // Intervalo de nós que podem ser invertidos
  const minI = hasFixedStart ? 1 : 0;
  const maxJ = hasFixedEnd ? tour.length - 2 : tour.length - 1;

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

    for (let i = minI; i < maxJ; i++) {
      for (let j = i + 1; j <= maxJ; j++) {
        if (opsCount >= maxOps) {
          budgetExhausted = true;
          improved = false;
          break;
        }
        opsCount++;

        // Candidato com subsegmento invertido entre i e j
        const candidate = [...tour.slice(0, i), ...tour.slice(i, j + 1).reverse(), ...tour.slice(j + 1)];

        const candidateCost = calculateCost(candidate);
        // Tolerância de 1e-4 para evitar ciclos infinitos por erro de precisão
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
    ? generateSequenceDecisionTraces(tour, context.scenario.deliveries, matrix, "Aresta refinada por inversão 2-opt direcionada", context.endpoints)
    : undefined;

  return {
    sequence: tour,
    operationsCount: opsCount,
    budgetExhausted,
    decisionTrace,
    diagnostics: [`2-opt dirigido finalizado (custo: ${bestCost.toFixed(1)}m, operações: ${opsCount}).`],
  };
};
