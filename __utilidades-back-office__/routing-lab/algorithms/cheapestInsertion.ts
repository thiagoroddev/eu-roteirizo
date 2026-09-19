/**
 * algorithms/cheapestInsertion.ts - Construtor heurístico Inserção Mais Econômica (Cheapest Insertion).
 *
 * Constrói a rota inserindo iterativamente a entrega que minimiza o aumento
 * marginal de custo no circuito dirigido entre dois nós consecutivos u e v:
 * Delta = cost(u, k) + cost(k, v) - cost(u, v)
 *
 * Respeita início e término fixos.
 */

import type { RecipeExecutionContext, RecipeExecutionResult } from "../core/recipe";

export const runCheapestInsertion = (context: RecipeExecutionContext): RecipeExecutionResult => {
  const { scenario, matrix, endpoints, budget } = context;
  const deliveries = scenario.deliveries;
  if (deliveries.length === 0) {
    return { sequence: [], operationsCount: 0, budgetExhausted: false, diagnostics: [] };
  }
  if (deliveries.length <= 2) {
    return {
      sequence: deliveries.map((d) => d.id),
      operationsCount: 1,
      budgetExhausted: false,
      diagnostics: ["Cenário trivial (<= 2 entregas)."],
    };
  }

  const maxOps = budget?.maxOperations ?? Infinity;
  let opsCount = 0;
  let budgetExhausted = false;

  const fixedStartId = endpoints.start.kind === "fixedDelivery" ? endpoints.start.deliveryId : undefined;
  const fixedEndId = endpoints.end.kind === "fixedDelivery" ? endpoints.end.deliveryId : undefined;

  const unvisited = new Set<string>(deliveries.map((d) => d.id));
  const tour: string[] = [];

  // Ponto inicial
  const startId = fixedStartId ?? deliveries[0].id;
  tour.push(startId);
  unvisited.delete(startId);

  // Segundo ponto: ou o fim fixo se configurado, ou o vizinho mais próximo de start
  if (fixedEndId && fixedEndId !== startId) {
    tour.push(fixedEndId);
    unvisited.delete(fixedEndId);
  } else {
    let nearestToStart: string | null = null;
    let minD = Infinity;
    for (const id of unvisited) {
      opsCount++;
      const d = matrix.getDistance(startId, id);
      if (d < minD) {
        minD = d;
        nearestToStart = id;
      }
    }
    const second = nearestToStart ?? unvisited.values().next().value;
    if (second) {
      tour.push(second);
      unvisited.delete(second);
    }
  }

  // Inserção iterativa
  while (unvisited.size > 0) {
    if (opsCount >= maxOps) {
      budgetExhausted = true;
      break;
    }

    let bestK: string | null = null;
    let bestPos = -1;
    let minDelta = Infinity;

    // Posições válidas de inserção: entre tour[i] e tour[i+1]
    // Se fixedEndId estiver na última posição, a inserção deve ocorrer estritamente antes dele
    const maxInsertIndex = fixedEndId && tour[tour.length - 1] === fixedEndId ? tour.length - 1 : tour.length;

    for (const k of unvisited) {
      for (let i = 0; i < maxInsertIndex; i++) {
        opsCount++;
        const u = tour[i];
        const v = i < tour.length - 1 ? tour[i + 1] : endpoints.end.kind === "returnToOrigin" ? tour[0] : null;

        let delta: number;
        if (v !== null) {
          const direct = matrix.getDistance(u, v);
          const detour = matrix.getDistance(u, k) + matrix.getDistance(k, v);
          delta = detour - direct;
        } else {
          // Última posição sem retorno: apenas o custo de u até k
          delta = matrix.getDistance(u, k);
        }

        if (delta < minDelta) {
          minDelta = delta;
          bestK = k;
          bestPos = i + 1;
        }
      }
    }

    if (bestK && bestPos > 0) {
      tour.splice(bestPos, 0, bestK);
      unvisited.delete(bestK);
    } else {
      // Fallback
      const fallback = unvisited.values().next().value;
      if (fallback) {
        tour.splice(tour.length - (fixedEndId ? 1 : 0), 0, fallback);
        unvisited.delete(fallback);
      }
    }
  }

  return {
    sequence: tour,
    operationsCount: opsCount,
    budgetExhausted,
    diagnostics: [`Cheapest Insertion concluído (${tour.length} entregas inseridas).`],
  };
};
