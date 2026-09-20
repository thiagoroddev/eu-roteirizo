/**
 * algorithms/nearestNeighbor.ts - Construtor heurístico Vizinho Mais Próximo (Nearest Neighbor).
 *
 * Constrói a rota selecionando iterativamente a entrega não visitada mais próxima
 * a partir do ponto atual sobre a matriz dirigida de distâncias e tempos.
 * Respeita início fixo e término fixo (reservando o ponto de término para o final).
 */

import type { RecipeExecutionContext, RecipeExecutionResult } from "../core/recipe";
import { type CandidateEvaluation, type StepDecisionTrace, buildStepRationale, computeHaversineMeters } from "../core/trace";

export interface NearestNeighborOptions {
  /** Se verdadeiro, testa todos os inícios possíveis e escolhe o de menor distância total. */
  readonly multiStart?: boolean;
}

export const runNearestNeighbor = (context: RecipeExecutionContext, options?: NearestNeighborOptions): RecipeExecutionResult => {
  const { scenario, matrix, endpoints, budget, captureDecisionTrace = true } = context;
  const deliveries = scenario.deliveries;
  if (deliveries.length === 0) {
    return { sequence: [], operationsCount: 0, budgetExhausted: false, diagnostics: [] };
  }

  const deliveryMap = new Map(deliveries.map((d) => [d.id, d]));
  const maxOps = budget?.maxOperations ?? Infinity;
  let opsCount = 0;
  let budgetExhausted = false;

  const fixedStartId = endpoints.start.kind === "fixedDelivery" ? endpoints.start.deliveryId : undefined;
  const fixedEndId = endpoints.end.kind === "fixedDelivery" ? endpoints.end.deliveryId : undefined;

  const buildSingleTour = (startId: string): { tour: string[]; traces: StepDecisionTrace[] } => {
    const unvisited = new Set<string>(deliveries.map((d) => d.id));
    const tour: string[] = [startId];
    const traces: StepDecisionTrace[] = [];
    unvisited.delete(startId);

    // Se houver fim fixo, reservá-lo para a última posição (a menos que seja o único restante)
    if (fixedEndId && fixedEndId !== startId) {
      unvisited.delete(fixedEndId);
    }

    let current = startId;
    let cumulativeDist = 0;
    let cumulativeDur = 0;
    let stepIndex = 1;

    while (unvisited.size > 0) {
      if (opsCount >= maxOps) {
        budgetExhausted = true;
        break;
      }

      // Avalia todas as opções não visitadas
      const evaluated: { id: string; dist: number; dur: number }[] = [];

      for (const nextId of unvisited) {
        opsCount++;
        const dist = matrix.getDistance(current, nextId);
        const dur = matrix.getDuration(current, nextId);
        evaluated.push({ id: nextId, dist, dur });
      }

      evaluated.sort((a, b) => a.dist - b.dist);
      const chosen = evaluated[0];

      if (captureDecisionTrace && chosen) {
        const fromDelivery = deliveryMap.get(current);
        const topCandidates = evaluated.slice(0, 10);
        const matrixAny = matrix as { getEntry?: (from: string, to: string) => { path?: readonly { lat: number; lng: number }[] } };
        const candidateEvals: CandidateEvaluation[] = topCandidates.map((c, idx) => {
          const d = deliveryMap.get(c.id);
          const isChosen = idx === 0;
          const deltaMeters = c.dist - chosen.dist;
          const straightDist = fromDelivery?.coordinate && d?.coordinate ? computeHaversineMeters(fromDelivery.coordinate, d.coordinate) : undefined;
          const roadPath = matrixAny.getEntry ? matrixAny.getEntry(current, c.id)?.path : undefined;

          return {
            deliveryId: c.id,
            pointId: d?.pointId,
            coordinate: d?.coordinate,
            notes: d?.notes,
            distanceMeters: c.dist,
            straightLineDistanceMeters: straightDist,
            roadPathCoordinates: roadPath,
            metricUsed: "road" as const,
            durationSeconds: c.dur,
            cost: c.dist,
            chosen: isChosen,
            rank: idx + 1,
            deltaMeters,
            reason: isChosen ? "Menor distância viária a partir do ponto atual" : `+${Math.round(deltaMeters)}m em relação ao vizinho mais próximo escolhido`,
          };
        });
        const fromTitle = fromDelivery ? `Parada ${fromDelivery.pointId ?? current}` : current;
        const rationale = buildStepRationale(fromTitle, candidateEvals[0], candidateEvals[1], unvisited.size);

        cumulativeDist += chosen.dist;
        cumulativeDur += chosen.dur;

        traces.push({
          stepIndex: stepIndex++,
          fromDeliveryId: current,
          chosenDeliveryId: chosen.id,
          candidatesEvaluated: candidateEvals,
          rationale,
          cumulativeDistanceMeters: cumulativeDist,
          cumulativeDurationSeconds: cumulativeDur,
        });
      }

      if (chosen) {
        tour.push(chosen.id);
        unvisited.delete(chosen.id);
        current = chosen.id;
      } else {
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
      const dist = matrix.getDistance(current, fixedEndId);
      const dur = matrix.getDuration(current, fixedEndId);
      cumulativeDist += dist;
      cumulativeDur += dur;

      if (captureDecisionTrace) {
        const d = deliveryMap.get(fixedEndId);
        const fromDelivery = deliveryMap.get(current);
        const matrixAny = matrix as { getEntry?: (from: string, to: string) => { path?: readonly { lat: number; lng: number }[] } };
        const straightDist = fromDelivery?.coordinate && d?.coordinate ? computeHaversineMeters(fromDelivery.coordinate, d.coordinate) : undefined;
        const roadPath = matrixAny.getEntry ? matrixAny.getEntry(current, fixedEndId)?.path : undefined;

        const finalCandidate: CandidateEvaluation = {
          deliveryId: fixedEndId,
          pointId: d?.pointId,
          coordinate: d?.coordinate,
          notes: d?.notes,
          distanceMeters: dist,
          straightLineDistanceMeters: straightDist,
          roadPathCoordinates: roadPath,
          metricUsed: "road" as const,
          durationSeconds: dur,
          cost: dist,
          chosen: true,
          rank: 1,
          deltaMeters: 0,
          reason: "Destino fixo obrigatório de encerramento da rota",
        };

        const fromTitle = fromDelivery ? `Parada ${fromDelivery.pointId ?? current}` : current;

        traces.push({
          stepIndex: stepIndex++,
          fromDeliveryId: current,
          chosenDeliveryId: fixedEndId,
          candidatesEvaluated: [finalCandidate],
          rationale: `Partindo de ${fromTitle}. Encerramento obrigatório no ponto fixo de término (${d?.pointId ?? fixedEndId}) a ${dist.toFixed(0)}m.`,
          cumulativeDistanceMeters: cumulativeDist,
          cumulativeDurationSeconds: cumulativeDur,
        });
      }

      tour.push(fixedEndId);
    }

    return { tour, traces };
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
  let bestTraces: StepDecisionTrace[] = [];

  for (const startId of startCandidates) {
    if (opsCount >= maxOps) {
      budgetExhausted = true;
      break;
    }
    const { tour, traces } = buildSingleTour(startId);
    const cost = calculateTourCost(tour);
    if (cost < bestCost || bestTour.length === 0) {
      bestCost = cost;
      bestTour = tour;
      bestTraces = traces;
    }
  }

  return {
    sequence: bestTour,
    operationsCount: opsCount,
    budgetExhausted,
    decisionTrace: bestTraces,
    diagnostics: [`Nearest Neighbor concluído (${startCandidates.length} início(s) avaliado(s), custo: ${bestCost.toFixed(1)}m).`],
  };
};
