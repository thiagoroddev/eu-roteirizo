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
  if (captureDecisionTrace && sequence.length > 1) {
    const deliveryMap = new Map(scenario.deliveries.map((d) => [d.id, d]));
    let cumulativeDist = 0;
    let cumulativeDur = 0;
    const remaining = new Set(sequence);

    for (let i = 0; i < sequence.length - 1; i++) {
      const fromId = sequence[i];
      const toId = sequence[i + 1];
      remaining.delete(fromId);

      const actualDist = matrix.getDistance(fromId, toId);
      const actualDur = matrix.getDuration(fromId, toId);
      cumulativeDist += actualDist;
      cumulativeDur += actualDur;

      // Avalia opções não visitadas a partir deste ponto para fins de auditoria/comparação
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
    sequence,
    operationsCount: 1,
    budgetExhausted: false,
    decisionTrace: traces,
    diagnostics: ["Ordem original de importação preservada como baseline neutro."],
  };
};
