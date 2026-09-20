/**
 * core/trace.ts - Tipos e utilitários canônicos de explicabilidade algorítmica e trilha de decisões.
 *
 * Permite que algoritmos capturem detalhadamente cada candidato avaliado,
 * seus custos e o motivo da escolha ou descarte a cada passo.
 */

export interface CandidateEvaluation {
  /** Identificador da entrega candidata avaliada. */
  readonly deliveryId: string;
  /** Identificador amigável do ponto/endereço se disponível. */
  readonly pointId?: string;
  /** Coordenadas geográficas se disponíveis. */
  readonly coordinate?: { readonly lat: number; readonly lng: number };
  /** Observação ou notas do ponto se disponíveis. */
  readonly notes?: string;
  /** Distância viária avaliada na malha viária (em metros). */
  readonly distanceMeters: number;
  /** Distância física em linha reta / geodésica (em metros). */
  readonly straightLineDistanceMeters?: number;
  /** Coordenadas pelas ruas até a candidata se disponível na malha. */
  readonly roadPathCoordinates?: readonly { readonly lat: number; readonly lng: number }[];
  /** Métrica de distância que determinou a escolha do algoritmo ('road' | 'straight_line'). */
  readonly metricUsed?: "road" | "straight_line";
  /** Duração estimada em segundos se disponível. */
  readonly durationSeconds?: number;
  /** Custo heurístico total avaliado (distância, tempo ponderado ou delta marginal). */
  readonly cost: number;
  /** Indica se este candidato foi o escolhido pelo algoritmo neste passo. */
  readonly chosen: boolean;
  /** Classificação do candidato neste passo (1 = melhor, 2 = segundo melhor, etc). */
  readonly rank: number;
  /** Diferença de distância viária em relação ao candidato escolhido (0 para o escolhido). */
  readonly deltaMeters?: number;
  /** Justificativa ou motivo do descarte ou escolha. */
  readonly reason?: string;
}

export interface StepDecisionTrace {
  /** Índice do passo na rota (1-based: 1 é o primeiro salto, etc). */
  readonly stepIndex: number;
  /** ID da entrega de origem (ou null se for a partida inicial). */
  readonly fromDeliveryId: string | null;
  /** ID da entrega selecionada para este passo. */
  readonly chosenDeliveryId: string;
  /** Lista ordenada dos candidatos avaliados neste passo (os melhores no topo). */
  readonly candidatesEvaluated: readonly CandidateEvaluation[];
  /** Justificativa textual clara para leitura humana e auditoria por IA. */
  readonly rationale: string;
  /** Distância viária acumulada até este passo (em metros) se calculada. */
  readonly cumulativeDistanceMeters?: number;
  /** Duração estimada acumulada até este passo (em segundos) se calculada. */
  readonly cumulativeDurationSeconds?: number;
}

/**
 * Cria uma justificativa textual padrão comparando a opção escolhida com a segunda melhor.
 */
export function buildStepRationale(fromTitle: string, chosen: CandidateEvaluation, secondBest?: CandidateEvaluation, totalEvaluated?: number): string {
  const evaluatedStr = totalEvaluated ? ` Dentre ${totalEvaluated} candidatas não visitadas,` : "";
  if (!secondBest) {
    return `Partindo de ${fromTitle}.${evaluatedStr} ${chosen.pointId ?? chosen.deliveryId} foi a única opção viável avaliada (${chosen.distanceMeters.toFixed(0)}m).`;
  }

  const diffMeters = secondBest.distanceMeters - chosen.distanceMeters;
  const diffPercent = chosen.distanceMeters > 0 ? ((diffMeters / chosen.distanceMeters) * 100).toFixed(0) : "0";

  return `Partindo de ${fromTitle}.${evaluatedStr} escolheu ${chosen.pointId ?? chosen.deliveryId} com menor distância viária (${chosen.distanceMeters.toFixed(0)}m). A 2ª melhor opção (${secondBest.pointId ?? secondBest.deliveryId}) estava a ${secondBest.distanceMeters.toFixed(0)}m (+${diffMeters.toFixed(0)}m / +${diffPercent}%).`;
}

/**
 * Resume a trilha de decisões de uma tentativa em formato tabular legível para IAs.
 */
export function formatDecisionTraceSummary(traces: readonly StepDecisionTrace[]): string {
  const lines: string[] = [`Passo | Origem -> Destino | Distância | Candidatos Avaliados | Justificativa`, `---|---|---|---|---`];

  traces.forEach((t) => {
    const chosen = t.candidatesEvaluated.find((c) => c.chosen);
    const distStr = chosen ? `${chosen.distanceMeters.toFixed(0)}m` : "—";
    const fromStr = t.fromDeliveryId ? t.fromDeliveryId.replace("del_", "") : "ORIGEM";
    const toStr = t.chosenDeliveryId.replace("del_", "");
    lines.push(`${t.stepIndex} | ${fromStr} ➔ ${toStr} | ${distStr} | ${t.candidatesEvaluated.length} opções | ${t.rationale}`);
  });

  return lines.join("\n");
}

/**
 * Calcula a distância em linha reta (Haversine) em metros entre dois pontos geográficos.
 */
export function computeHaversineMeters(a: { readonly lat: number; readonly lng: number }, b: { readonly lat: number; readonly lng: number }): number {
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h)))));
}

/**
 * Gera a trilha passo a passo de decisões para uma sequência de rota sobre a matriz viária.
 * Compara a opção percorrida com as demais opções não visitadas a partir de cada nó.
 */
export function generateSequenceDecisionTraces(
  sequence: readonly string[],
  deliveries: readonly { readonly id: string; readonly pointId?: string; readonly coordinate?: { readonly lat: number; readonly lng: number }; readonly notes?: string }[],
  matrix: {
    getDistance: (from: string, to: string) => number;
    getDuration: (from: string, to: string) => number;
    getEntry?: (from: string, to: string) => { path?: readonly { lat: number; lng: number }[] };
  },
  algorithmNote?: string
): StepDecisionTrace[] {
  if (sequence.length <= 1) return [];

  const deliveryMap = new Map(deliveries.map((d) => [d.id, d]));
  const traces: StepDecisionTrace[] = [];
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
      const roadPath = matrix.getEntry ? matrix.getEntry(fromId, c.id)?.path : undefined;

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
        reason: isChosen
          ? (algorithmNote ?? "Sequência selecionada pela heurística")
          : deltaMeters < 0
            ? `${Math.abs(Math.round(deltaMeters))}m mais próximo no arco direto, porém preterido para otimizar o percurso global`
            : `+${Math.round(deltaMeters)}m em relação à opção escolhida`,
      };
    });

    if (!candidateEvals.some((c) => c.deliveryId === toId)) {
      const straightDist = fromDel?.coordinate && toDel?.coordinate ? computeHaversineMeters(fromDel.coordinate, toDel.coordinate) : undefined;
      const roadPath = matrix.getEntry ? matrix.getEntry(fromId, toId)?.path : undefined;

      candidateEvals.push({
        deliveryId: toId,
        pointId: toDel?.pointId,
        coordinate: toDel?.coordinate,
        notes: toDel?.notes,
        distanceMeters: actualDist,
        straightLineDistanceMeters: straightDist,
        roadPathCoordinates: roadPath,
        metricUsed: "road" as const,
        durationSeconds: actualDur,
        cost: actualDist,
        chosen: true,
        rank: candidates.findIndex((c) => c.id === toId) + 1,
        deltaMeters: 0,
        reason: algorithmNote ?? "Sequência selecionada pela heurística",
      });
    }

    const nearestOption = candidates[0];
    let rationale = `Partindo de ${fromTitle}. Seguiu para Parada ${toDel?.pointId ?? toId} (${actualDist.toFixed(0)}m).`;
    if (nearestOption && nearestOption.id !== toId) {
      const nearDel = deliveryMap.get(nearestOption.id);
      const diff = actualDist - nearestOption.dist;
      rationale += ` Havia opção mais próxima (${nearDel?.pointId ?? nearestOption.id} a ${nearestOption.dist.toFixed(0)}m, -${diff.toFixed(0)}m), mas a rota global resultou em menor custo total.`;
    } else {
      rationale += ` Esta era também a opção não visitada mais próxima.`;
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

  return traces;
}
