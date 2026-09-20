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
import { type CandidateEvaluation, type StepDecisionTrace, computeHaversineMeters } from "../core/trace";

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

  const traces: StepDecisionTrace[] = [];
  if ((context.captureDecisionTrace ?? true) && tour.length > 1) {
    const deliveryMap = new Map(scenario.deliveries.map((d) => [d.id, d]));
    let cumulativeDist = 0;
    let cumulativeDur = 0;
    const remaining = new Set(tour);

    for (let i = 0; i < tour.length - 1; i++) {
      const fromId = tour[i];
      const toId = tour[i + 1];
      remaining.delete(fromId);

      const actualDist = matrix.getDistance(fromId, toId);
      const actualDur = matrix.getDuration(fromId, toId);
      cumulativeDist += actualDist;
      cumulativeDur += actualDur;

      const candidates: { id: string; dist: number; dur: number }[] = [];
      for (const remId of remaining) {
        candidates.push({
          id: remId,
          dist: matrix.getDistance(fromId, remId),
          dur: matrix.getDuration(fromId, remId),
        });
      }
      candidates.sort((a, b) => a.dist - b.dist);

      const toDel = deliveryMap.get(toId);
      const fromDel = deliveryMap.get(fromId);
      const fromTitle = fromDel ? `Parada ${fromDel.pointId ?? fromId}` : fromId;

      const candidateEvals: CandidateEvaluation[] = candidates.slice(0, 10).map((c, idx) => {
        const d = deliveryMap.get(c.id);
        const isChosen = c.id === toId;
        const deltaMeters = c.dist - actualDist;
        const straightDist = fromDel?.coordinate && d?.coordinate ? computeHaversineMeters(fromDel.coordinate, d.coordinate) : undefined;
        return {
          deliveryId: c.id,
          pointId: d?.pointId,
          coordinate: d?.coordinate,
          notes: d?.notes,
          distanceMeters: c.dist,
          straightLineDistanceMeters: straightDist,
          durationSeconds: c.dur,
          cost: c.dist,
          chosen: isChosen,
          rank: idx + 1,
          deltaMeters,
          reason: isChosen ? "Inserção ótima que minimiza o desvio marginal (detour) no circuito" : `Desvio maior no circuito viário em relação à inserção escolhida`,
        };
      });

      if (!candidateEvals.some((c) => c.deliveryId === toId)) {
        const chosenStraight = fromDel?.coordinate && toDel?.coordinate ? computeHaversineMeters(fromDel.coordinate, toDel.coordinate) : undefined;
        candidateEvals.push({
          deliveryId: toId,
          pointId: toDel?.pointId,
          coordinate: toDel?.coordinate,
          notes: toDel?.notes,
          distanceMeters: actualDist,
          straightLineDistanceMeters: chosenStraight,
          durationSeconds: actualDur,
          cost: actualDist,
          chosen: true,
          rank: candidates.findIndex((c) => c.id === toId) + 1,
          deltaMeters: 0,
          reason: "Inserção ótima que minimiza o desvio marginal no circuito",
        });
      }

      const rationale = `Partindo de ${fromTitle}. Próxima parada ${toDel?.pointId ?? toId} (${actualDist.toFixed(0)}m) determinada por inserção marginalmente mais econômica no circuito viário.`;

      traces.push({
        stepIndex: i + 1,
        fromDeliveryId: fromId,
        chosenDeliveryId: toId,
        candidatesEvaluated: candidateEvals,
        rationale,
        cumulativeDistanceMeters: cumulativeDist,
        cumulativeDurationSeconds: cumulativeDur,
      });
    }
  }

  return {
    sequence: tour,
    operationsCount: opsCount,
    budgetExhausted,
    decisionTrace: traces,
    diagnostics: [`Cheapest Insertion concluído (${tour.length} entregas inseridas).`],
  };
};
