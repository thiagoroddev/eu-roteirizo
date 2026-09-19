/**
 * algorithms/nearestNeighbor.ts - Construtor heurístico Vizinho Mais Próximo (Nearest Neighbor).
 *
 * Constrói a rota selecionando iterativamente a entrega não visitada mais próxima
 * a partir do ponto atual sobre a matriz dirigida de distâncias e tempos.
 * Respeita início fixo e término fixo (reservando o ponto de término para o final).
 */

import type { RecipeExecutionContext, RecipeExecutionResult } from "../core/recipe";

export interface NearestNeighborOptions {
  /** Se verdadeiro, testa todos os inícios possíveis e escolhe o de menor distância total. */
  readonly multiStart?: boolean;
}

export const runNearestNeighbor = (context: RecipeExecutionContext, options?: NearestNeighborOptions): RecipeExecutionResult => {
  const { scenario, matrix, endpoints, budget } = context;
  const deliveries = scenario.deliveries;
  if (deliveries.length === 0) {
    return { sequence: [], operationsCount: 0, budgetExhausted: false, diagnostics: [] };
  }

  const maxOps = budget?.maxOperations ?? Infinity;
  let opsCount = 0;
  let budgetExhausted = false;

  const fixedStartId = endpoints.start.kind === "fixedDelivery" ? endpoints.start.deliveryId : undefined;
  const fixedEndId = endpoints.end.kind === "fixedDelivery" ? endpoints.end.deliveryId : undefined;

  const buildSingleTour = (startId: string): string[] => {
    const unvisited = new Set<string>(deliveries.map((d) => d.id));
    const tour: string[] = [startId];
    unvisited.delete(startId);

    // Se houver fim fixo, reservá-lo para a última posição (a menos que seja o único restante)
    if (fixedEndId && fixedEndId !== startId) {
      unvisited.delete(fixedEndId);
    }

    let current = startId;
    while (unvisited.size > 0) {
      if (opsCount >= maxOps) {
        budgetExhausted = true;
        break;
      }

      let bestNext: string | null = null;
      let minCost = Infinity;

      for (const nextId of unvisited) {
        opsCount++;
        const cost = matrix.getDistance(current, nextId);
        if (cost < minCost) {
          minCost = cost;
          bestNext = nextId;
        }
      }

      if (bestNext) {
        tour.push(bestNext);
        unvisited.delete(bestNext);
        current = bestNext;
      } else {
        // Se todas as conexões forem infinitas, pega a primeira disponível
        const fallback = unvisited.values().next().value;
        if (fallback) {
          tour.push(fallback);
          unvisited.delete(fallback);
          current = fallback;
        }
      }
    }

    // Inserir o fim fixo ao término se configurado
    if (fixedEndId && !tour.includes(fixedEndId)) {
      tour.push(fixedEndId);
    }

    return tour;
  };

  const calculateTourCost = (tour: string[]): number => {
    let cost = 0;
    for (let i = 0; i < tour.length - 1; i++) {
      cost += matrix.getDistance(tour[i], tour[i + 1]);
    }
    return cost;
  };

  // Determinar candidatos a início
  let startCandidates: string[] = [];
  if (fixedStartId) {
    startCandidates = [fixedStartId];
  } else if (options?.multiStart) {
    startCandidates = deliveries.map((d) => d.id);
  } else {
    // Se início for livre sem multi-start, começa pela primeira entrega do cenário
    startCandidates = [deliveries[0].id];
  }

  let bestTour: string[] = [];
  let bestCost = Infinity;

  for (const startId of startCandidates) {
    if (opsCount >= maxOps) {
      budgetExhausted = true;
      break;
    }
    const tour = buildSingleTour(startId);
    const cost = calculateTourCost(tour);
    if (cost < bestCost || bestTour.length === 0) {
      bestCost = cost;
      bestTour = tour;
    }
  }

  return {
    sequence: bestTour,
    operationsCount: opsCount,
    budgetExhausted,
    diagnostics: [`Nearest Neighbor concluído (${startCandidates.length} início(s) avaliado(s), custo: ${bestCost.toFixed(1)}m).`],
  };
};
