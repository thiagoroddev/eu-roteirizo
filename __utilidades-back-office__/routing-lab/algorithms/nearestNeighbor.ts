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
  /** Métrica de escolha do vizinho: "distance" (metros) ou "duration" (segundos da matriz viária). */
  readonly metric?: "distance" | "duration";
}

export const runNearestNeighbor = (context: RecipeExecutionContext, options?: NearestNeighborOptions): RecipeExecutionResult => {
  const { scenario, matrix, endpoints, budget, captureDecisionTrace = true } = context;
  const deliveries = scenario.deliveries;
  if (deliveries.length === 0) {
    return { sequence: [], operationsCount: 0, budgetExhausted: false, diagnostics: [] };
  }

  const useDuration = options?.metric === "duration";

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

      evaluated.sort((a, b) => (useDuration ? a.dur - b.dur : a.dist - b.dist));
      const chosen = evaluated[0];

      if (captureDecisionTrace && chosen) {
        const fromDelivery = deliveryMap.get(current);
        const topCandidates = evaluated.slice(0, 10);
        const matrixAny = matrix as { getEntry?: (from: string, to: string) => { path?: readonly { lat: number; lng: number }[]; streetNames?: readonly string[] } };
        const sampleEntry = matrixAny.getEntry ? matrixAny.getEntry(current, chosen.id) : undefined;
        const isSynthetic = sampleEntry?.streetNames?.includes("Conexão Geodésica Estimada") ?? false;

        const candidateEvals: CandidateEvaluation[] = topCandidates.map((c, idx) => {
          const d = deliveryMap.get(c.id);
          const isChosen = idx === 0;
          const deltaMeters = c.dist - chosen.dist;
          const straightDist = fromDelivery?.coordinate && d?.coordinate ? computeHaversineMeters(fromDelivery.coordinate, d.coordinate) : undefined;
          const roadPath = matrixAny.getEntry ? matrixAny.getEntry(current, c.id)?.path : undefined;
          const isSyntheticCandidate = isSynthetic || (matrixAny.getEntry ? Boolean(matrixAny.getEntry(current, c.id)?.streetNames?.includes("Conexão Geodésica Estimada")) : false);

          return {
            deliveryId: c.id,
            pointId: d?.pointId,
            coordinate: d?.coordinate,
            notes: d?.notes,
            distanceMeters: c.dist,
            straightLineDistanceMeters: straightDist,
            roadPathCoordinates: roadPath,
            metricUsed: isSyntheticCandidate ? ("straight_line" as const) : ("road" as const),
            durationSeconds: c.dur,
            cost: useDuration ? c.dur : c.dist,
            chosen: isChosen,
            rank: idx + 1,
            deltaMeters,
            reason: isChosen
              ? isSyntheticCandidate
                ? "Menor distância geodésica estimada (sem malha OSM disponível)"
                : useDuration
                  ? "Menor tempo viário estimado a partir do ponto atual"
                  : "Menor distância viária a partir do ponto atual"
              : isSyntheticCandidate
                ? `+${Math.round(deltaMeters)}m em relação à menor estimativa geodésica`
                : useDuration
                  ? `+${Math.round(c.dur - chosen.dur)}s em relação ao vizinho mais rápido`
                  : `+${Math.round(deltaMeters)}m em relação ao vizinho viário mais próximo`,
          };
        });
        const fromTitle = fromDelivery ? `Parada ${fromDelivery.pointId ?? current}` : current;
        const rationale = isSynthetic
          ? `Partindo de ${fromTitle}. Avaliação geodésica estimada (sem malha viária OSM): menor distância estimada até ${candidateEvals[0].pointId ?? candidateEvals[0].deliveryId} (${candidateEvals[0].distanceMeters.toFixed(0)}m).`
          : buildStepRationale(fromTitle, candidateEvals[0], candidateEvals[1], unvisited.size);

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
          cost: useDuration ? dur : dist,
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

  const isExternalStart = endpoints.start.kind === "externalCoordinate";

  const calculateTourCost = (tour: string[]): number => {
    let cost = 0;
    if (isExternalStart && tour.length > 0) {
      cost += useDuration ? matrix.getDuration("start-external", tour[0]) : matrix.getDistance("start-external", tour[0]);
    }
    for (let i = 0; i < tour.length - 1; i++) {
      cost += useDuration ? matrix.getDuration(tour[i], tour[i + 1]) : matrix.getDistance(tour[i], tour[i + 1]);
    }
    const isCircular =
      endpoints.end.kind === "returnToOrigin" || (endpoints.end.kind === "fixedDelivery" && endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId === endpoints.end.deliveryId);
    if (isCircular && tour.length > 0) {
      const returnTarget = isExternalStart ? "start-external" : (fixedStartId ?? tour[0]);
      cost += useDuration ? matrix.getDuration(tour[tour.length - 1], returnTarget) : matrix.getDistance(tour[tour.length - 1], returnTarget);
    }
    return cost;
  };

  // Se o ponto de partida for externo (veículo/base), o próprio algoritmo escolhe a primeira entrega a partir de start-external
  if (isExternalStart) {
    const unvisited = new Set<string>(deliveries.map((d) => d.id));
    const tour: string[] = [];
    const traces: StepDecisionTrace[] = [];

    if (fixedEndId) {
      unvisited.delete(fixedEndId);
    }

    let current = "start-external";
    let cumulativeDist = 0;
    let cumulativeDur = 0;
    let stepIndex = 1;

    while (unvisited.size > 0) {
      if (opsCount >= maxOps) {
        budgetExhausted = true;
        break;
      }

      const evaluated: { id: string; dist: number; dur: number }[] = [];
      for (const nextId of unvisited) {
        opsCount++;
        const dist = matrix.getDistance(current, nextId);
        const dur = matrix.getDuration(current, nextId);
        evaluated.push({ id: nextId, dist, dur });
      }

      evaluated.sort((a, b) => (useDuration ? a.dur - b.dur : a.dist - b.dist));
      const chosen = evaluated[0];

      if (chosen) {
        tour.push(chosen.id);
        unvisited.delete(chosen.id);

        if (captureDecisionTrace) {
          const fromDelivery = current === "start-external" ? null : deliveryMap.get(current);
          const fromCoord = current === "start-external" ? endpoints.start.externalCoordinate : fromDelivery?.coordinate;
          const topCandidates = evaluated.slice(0, 10);
          const matrixAny = matrix as { getEntry?: (from: string, to: string) => { path?: readonly { lat: number; lng: number }[]; streetNames?: readonly string[] } };
          const sampleEntry = matrixAny.getEntry ? matrixAny.getEntry(current, chosen.id) : undefined;
          const isSynthetic = sampleEntry?.streetNames?.includes("Conexão Geodésica Estimada") ?? false;

          const candidateEvals: CandidateEvaluation[] = topCandidates.map((c, idx) => {
            const d = deliveryMap.get(c.id);
            const isChosen = idx === 0;
            const deltaMeters = c.dist - chosen.dist;
            const straightDist = fromCoord && d?.coordinate ? computeHaversineMeters(fromCoord, d.coordinate) : undefined;
            const roadPath = matrixAny.getEntry ? matrixAny.getEntry(current, c.id)?.path : undefined;
            const isSyntheticCandidate = isSynthetic || (matrixAny.getEntry ? Boolean(matrixAny.getEntry(current, c.id)?.streetNames?.includes("Conexão Geodésica Estimada")) : false);

            return {
              deliveryId: c.id,
              pointId: d?.pointId,
              coordinate: d?.coordinate,
              notes: d?.notes,
              distanceMeters: c.dist,
              straightLineDistanceMeters: straightDist,
              roadPathCoordinates: roadPath,
              metricUsed: isSyntheticCandidate ? ("straight_line" as const) : ("road" as const),
              durationSeconds: c.dur,
              cost: c.dist,
              chosen: isChosen,
              rank: idx + 1,
              deltaMeters,
              reason: isChosen
                ? current === "start-external"
                  ? isSyntheticCandidate
                    ? "Menor distância geodésica estimada a partir do ponto de partida do veículo (sem malha OSM)"
                    : "Menor distância viária a partir do ponto de partida do veículo"
                  : isSyntheticCandidate
                    ? "Menor distância geodésica estimada a partir do ponto atual (sem malha OSM)"
                    : "Menor distância viária a partir do ponto atual"
                : isSyntheticCandidate
                  ? `+${Math.round(deltaMeters)}m em estimativa geodésica`
                  : `+${Math.round(deltaMeters)}m em relação ao vizinho mais próximo`,
            };
          });

          const fromTitle = current === "start-external" ? "Ponto de Partida do Veículo" : fromDelivery ? `Parada ${fromDelivery.pointId ?? current}` : current;
          const rationale = isSynthetic
            ? `Partindo de ${fromTitle}. Avaliação geodésica estimada (sem malha viária OSM): menor distância estimada até ${candidateEvals[0].pointId ?? candidateEvals[0].deliveryId} (${candidateEvals[0].distanceMeters.toFixed(0)}m).`
            : buildStepRationale(fromTitle, candidateEvals[0], candidateEvals[1], unvisited.size);

          cumulativeDist += chosen.dist;
          cumulativeDur += chosen.dur;

          traces.push({
            stepIndex: stepIndex++,
            fromDeliveryId: current === "start-external" ? "start-external" : current,
            chosenDeliveryId: chosen.id,
            candidatesEvaluated: candidateEvals,
            rationale,
            cumulativeDistanceMeters: cumulativeDist,
            cumulativeDurationSeconds: cumulativeDur,
          });
        }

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

    if (fixedEndId && !tour.includes(fixedEndId)) {
      tour.push(fixedEndId);
    }

    if (endpoints.end.kind === "returnToOrigin" && tour.length > 0) {
      const returnDist = matrix.getDistance(current, "start-external");
      const returnDur = matrix.getDuration(current, "start-external");
      cumulativeDist += returnDist;
      cumulativeDur += returnDur;

      if (captureDecisionTrace) {
        const fromDelivery = deliveryMap.get(current);
        const fromTitle = fromDelivery ? `Parada ${fromDelivery.pointId ?? current}` : current;
        const matrixAny = matrix as { getEntry?: (from: string, to: string) => { path?: readonly { lat: number; lng: number }[]; streetNames?: readonly string[] } };
        const returnPath = matrixAny.getEntry ? matrixAny.getEntry(current, "start-external")?.path : undefined;
        const straightDist = fromDelivery?.coordinate && endpoints.start.externalCoordinate ? computeHaversineMeters(fromDelivery.coordinate, endpoints.start.externalCoordinate) : undefined;

        traces.push({
          stepIndex: stepIndex++,
          fromDeliveryId: current,
          chosenDeliveryId: "start-external",
          candidatesEvaluated: [
            {
              deliveryId: "start-external",
              pointId: "Veículo / Base 🚗",
              coordinate: endpoints.start.externalCoordinate,
              distanceMeters: returnDist,
              straightLineDistanceMeters: straightDist,
              roadPathCoordinates: returnPath,
              metricUsed: "road",
              durationSeconds: returnDur,
              cost: returnDist,
              chosen: true,
              rank: 1,
              deltaMeters: 0,
              reason: "Retorno ao ponto de partida do veículo (circuito fechado)",
            },
          ],
          rationale: `Passo Final: Retorno de ${fromTitle} ➔ Ponto de Partida do Veículo 🚗 (${returnDist >= 1000 ? `${(returnDist / 1000).toFixed(2)} km` : `${Math.round(returnDist)} m`}).`,
          cumulativeDistanceMeters: cumulativeDist,
          cumulativeDurationSeconds: cumulativeDur,
        });
      }
    }

    const cost = calculateTourCost(tour);
    return {
      sequence: tour,
      operationsCount: opsCount,
      budgetExhausted,
      decisionTrace: traces,
      diagnostics: [`Nearest Neighbor a partir de partida externa concluído (custo: ${cost.toFixed(1)}m, operações: ${opsCount}).`],
    };
  }

  // Determinar candidatos a início para pontos de entrega internos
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
