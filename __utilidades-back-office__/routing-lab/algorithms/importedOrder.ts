/**
 * algorithms/importedOrder.ts - Algoritmo baseline da ordem de importação original.
 *
 * Preserva estritamente a sequência original com que as paradas/pacotes foram
 * importados na planilha ou romaneio original, servindo como baseline neutro.
 */

import type { RecipeExecutionContext, RecipeExecutionResult } from "../core/recipe";
import { type CandidateEvaluation, type StepDecisionTrace, computeHaversineMeters } from "../core/trace";

export const runImportedOrder = (context: RecipeExecutionContext): RecipeExecutionResult => {
  const { scenario, endpoints, matrix, captureDecisionTrace = true } = context;
  let sequence = [...scenario.importedOrder];

  // Se houver início fixo configurado e a ordem importada não começar por ele,
  // move o ponto fixo para o início preservando o restante da ordem relativa
  if (endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId) {
    const fixedId = endpoints.start.deliveryId;
    const idx = sequence.indexOf(fixedId);
    if (idx > 0) {
      sequence = [fixedId, ...sequence.slice(0, idx), ...sequence.slice(idx + 1)];
    }
  }

  // Se houver término fixo configurado e a ordem importada não terminar nele,
  // move o ponto fixo para o final
  if (endpoints.end.kind === "fixedDelivery" && endpoints.end.deliveryId) {
    const fixedId = endpoints.end.deliveryId;
    const idx = sequence.indexOf(fixedId);
    if (idx >= 0 && idx < sequence.length - 1) {
      sequence = [...sequence.slice(0, idx), ...sequence.slice(idx + 1), fixedId];
    }
  }

  const traces: StepDecisionTrace[] = [];
  const isExternalStart = endpoints.start.kind === "externalCoordinate" && !!endpoints.start.externalCoordinate;
  const isCircular = isExternalStart && endpoints.end.kind === "returnToOrigin";

  if (captureDecisionTrace && sequence.length > 0) {
    const deliveryMap = new Map(scenario.deliveries.map((d) => [d.id, d]));
    let cumulativeDist = 0;
    let cumulativeDur = 0;
    let stepIndex = 1;

    // Passo 1 (se início externo): Deslocamento do veículo 🚗 até a primeira parada
    if (isExternalStart) {
      const firstId = sequence[0];
      const firstDel = deliveryMap.get(firstId);
      const startCoord = endpoints.start.externalCoordinate!;
      const dist = matrix.getDistance("start-external", firstId);
      const dur = matrix.getDuration("start-external", firstId);
      cumulativeDist += dist;
      cumulativeDur += dur;

      const candidates: { id: string; dist: number; dur: number }[] = [];
      for (const sId of sequence) {
        candidates.push({
          id: sId,
          dist: matrix.getDistance("start-external", sId),
          dur: matrix.getDuration("start-external", sId),
        });
      }
      candidates.sort((a, b) => a.dist - b.dist);

      const candidateEvals: CandidateEvaluation[] = candidates.slice(0, 10).map((c, idx) => {
        const d = deliveryMap.get(c.id);
        const isChosen = c.id === firstId;
        const deltaMeters = c.dist - dist;
        const straightDist = d?.coordinate ? computeHaversineMeters(startCoord, d.coordinate) : undefined;
        const roadPath = matrix.getEntry ? matrix.getEntry("start-external", c.id)?.path : undefined;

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
          reason: isChosen ? "Deslocamento inicial do veículo até a 1ª entrega do romaneio humano" : `+${Math.round(deltaMeters)}m em relação à 1ª entrega`,
        };
      });

      if (!candidateEvals.some((c) => c.deliveryId === firstId)) {
        const straightDist = firstDel?.coordinate ? computeHaversineMeters(startCoord, firstDel.coordinate) : undefined;
        const roadPath = matrix.getEntry ? matrix.getEntry("start-external", firstId)?.path : undefined;
        candidateEvals.unshift({
          deliveryId: firstId,
          pointId: firstDel?.pointId,
          coordinate: firstDel?.coordinate,
          notes: firstDel?.notes,
          distanceMeters: dist,
          straightLineDistanceMeters: straightDist,
          roadPathCoordinates: roadPath,
          metricUsed: "road" as const,
          durationSeconds: dur,
          cost: dist,
          chosen: true,
          rank: 1,
          deltaMeters: 0,
          reason: "Deslocamento inicial do veículo até a 1ª entrega do romaneio humano",
        });
      }

      traces.push({
        stepIndex: stepIndex++,
        fromDeliveryId: "start-external",
        chosenDeliveryId: firstId,
        candidatesEvaluated: candidateEvals,
        rationale: `Partindo de Ponto de Partida do Veículo 🚗. Deslocamento até a 1ª Parada (${firstDel?.pointId ?? firstId}) a ${dist.toFixed(0)}m por ordem do romaneio humano.`,
        cumulativeDistanceMeters: cumulativeDist,
        cumulativeDurationSeconds: cumulativeDur,
      });
    }

    const remaining = new Set(sequence);

    for (let i = 0; i < sequence.length - 1; i++) {
      const fromId = sequence[i];
      const toId = sequence[i + 1];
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
          reason: isChosen
            ? "Sequência original definida na importação do romaneio humano"
            : deltaMeters < 0
              ? `${Math.abs(Math.round(deltaMeters))}m mais próximo que a escolha humana`
              : `+${Math.round(deltaMeters)}m em relação à escolha humana`,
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
          reason: "Sequência original definida na importação do romaneio humano",
        });
      }

      const nearestOption = candidates[0];
      let rationale = `Partindo de ${fromTitle}. Seguiu para Parada ${toDel?.pointId ?? toId} (${actualDist.toFixed(0)}m) por ordem do romaneio humano.`;
      if (nearestOption && nearestOption.id !== toId) {
        const nearDel = deliveryMap.get(nearestOption.id);
        const diff = actualDist - nearestOption.dist;
        rationale += ` Havia opção mais próxima: Parada ${nearDel?.pointId ?? nearestOption.id} a ${nearestOption.dist.toFixed(0)}m (${diff.toFixed(0)}m mais perto).`;
      }

      traces.push({
        stepIndex: stepIndex++,
        fromDeliveryId: fromId,
        chosenDeliveryId: toId,
        candidatesEvaluated: candidateEvals,
        rationale,
        cumulativeDistanceMeters: cumulativeDist,
        cumulativeDurationSeconds: cumulativeDur,
      });
    }

    // Passo Final (se circuito circular com veículo): Retorno de volta ao veículo 🚗
    if (isCircular && sequence.length > 0) {
      const lastId = sequence[sequence.length - 1];
      const lastDel = deliveryMap.get(lastId);
      const startCoord = endpoints.start.externalCoordinate!;
      const returnDist = matrix.getDistance(lastId, "start-external");
      const returnDur = matrix.getDuration(lastId, "start-external");
      cumulativeDist += returnDist;
      cumulativeDur += returnDur;

      const straightDist = lastDel?.coordinate ? computeHaversineMeters(lastDel.coordinate, startCoord) : undefined;
      const roadPath = matrix.getEntry ? matrix.getEntry(lastId, "start-external")?.path : undefined;

      traces.push({
        stepIndex: stepIndex++,
        fromDeliveryId: lastId,
        chosenDeliveryId: "start-external",
        candidatesEvaluated: [
          {
            deliveryId: "start-external",
            pointId: "Veículo / Base 🚗",
            coordinate: startCoord,
            distanceMeters: returnDist,
            straightLineDistanceMeters: straightDist,
            roadPathCoordinates: roadPath,
            metricUsed: "road" as const,
            durationSeconds: returnDur,
            cost: returnDist,
            chosen: true,
            rank: 1,
            deltaMeters: 0,
            reason: "Retorno ao ponto de partida do veículo (circuito fechado)",
          },
        ],
        rationale: `Passo Final: Retorno de Parada #${lastDel?.pointId ?? lastId} ➔ Ponto de Partida do Veículo 🚗 (${returnDist >= 1000 ? `${(returnDist / 1000).toFixed(2)} km` : `${Math.round(returnDist)} m`}).`,
        cumulativeDistanceMeters: cumulativeDist,
        cumulativeDurationSeconds: cumulativeDur,
      });
    }
  }

  return {
    sequence,
    operationsCount: 1,
    budgetExhausted: false,
    decisionTrace: traces,
    diagnostics: ["Ordem original de importação preservada como baseline neutro."],
  };
};
