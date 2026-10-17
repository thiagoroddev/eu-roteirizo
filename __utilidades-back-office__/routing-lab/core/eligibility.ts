/**
 * core/eligibility.ts - Avaliador central de elegibilidade e ranking de tentativas no laboratório.
 *
 * Módulo puro e desacoplado (sem React, DOM ou Node fs), compartilhado por:
 * 1. Executor de rodadas (core/runner.ts) para determinação de vencedor (winningAttemptId).
 * 2. Tabela comparativa e mapa (browser/components).
 * 3. Gerador de relatórios analíticos em Markdown (core/exportReport.ts).
 *
 * Princípios Fundamentais:
 * - Rotas parciais ou inválidas NUNCA são elegíveis para vencer, mesmo que possuam score artificialmente menor.
 * - Orçamento esgotado (budget-exhausted) só é admitido se a tentativa encontrou e registrou uma solução completa e validada.
 * - No perfil estrito (strict), qualquer perna baseada em estimativa, síntese ou fallback desclassifica a elegibilidade operacional.
 * - No perfil aproximado (approximate), pernas estimadas completas e estruturalmente válidas são admitidas para estudo comparativo.
 */

import { groupingLimitsApply, type GroupingConfig } from "./grouping";
import type { CohortWinners, LabRunAttempt } from "./manifest";
import type { AttemptEligibility, EligibilityProfile } from "./types";
import { expectedRouteLegPairs, validateExpectedRouteLegSequence } from "./validation";

export interface RankAttemptsResult {
  readonly rankedEligible: readonly LabRunAttempt[];
  readonly ineligible: readonly LabRunAttempt[];
  readonly winner: LabRunAttempt | null;
  readonly tiedAttemptIds: readonly string[];
}

export interface ComparisonOptions {
  readonly profile?: EligibilityProfile;
  readonly ruler?: "operational" | "experimental";
}

/** Seconds tolerance only absorbs floating point rounding, never a missing cost. */
export const TIME_TOLERANCE_SECONDS = 0.001;

export function comparisonCohort(attempt: LabRunAttempt): string | null {
  const c = attempt.comparisonContext;
  return c?.version === 1 && c.runId && c.protocolFingerprint ? JSON.stringify([c.runId, c.protocolFingerprint, c.fixedPartitionFingerprint ?? null]) : null;
}

/**
 * Limites do card que valem para esta tentativa: os da rodada, menos quando o card estava desligado e a receita
 * forma as próprias paradas (TASK-BG-092). Elegibilidade, dossiê e mapa leem por aqui.
 */
export function appliedGroupingLimits(attempt: Pick<LabRunAttempt, "comparisonContext" | "recipeSnapshot">): GroupingConfig | undefined {
  const limits = attempt.comparisonContext?.limits;
  return groupingLimitsApply(limits, attempt.recipeSnapshot?.capabilities) ? limits : undefined;
}

export function areAttemptsComparable(a: LabRunAttempt, b: LabRunAttempt): boolean {
  const key = comparisonCohort(a);
  return key !== null && key === comparisonCohort(b);
}

/**
 * Avalia se uma tentativa experimental é elegível de acordo com o perfil operacional solicitado.
 *
 * @param attempt Tentativa avaliada.
 * @param options Opções de perfil (padrão: "strict").
 */
export function evaluateAttemptEligibility(attempt: LabRunAttempt, options?: ComparisonOptions): AttemptEligibility {
  const profile: EligibilityProfile = options?.profile ?? "strict";
  const reasons: string[] = [];
  if (attempt.comparisonRole !== "candidate")
    reasons.push(attempt.comparisonRole === "reference" ? "Referência humana apenas visual; não disputa ranking." : "Papel da tentativa não comprovado no histórico.");
  if (!comparisonCohort(attempt) || !attempt.executionMode) reasons.push("Comparabilidade não comprovada: protocolo ou modalidade ausente.");
  if (!Array.isArray(attempt.comparisonContext?.deliveries) || !attempt.comparisonContext.deliveries.length) reasons.push("Universo executado ausente ou vazio.");

  // 1. Verificação de status de execução do processo
  if (attempt.status === "failed") {
    reasons.push("Tentativa falhou durante a execução do algoritmo.");
  } else if (attempt.status === "cancelled") {
    reasons.push("Tentativa foi cancelada antes do término.");
  } else if (attempt.status === "incompatible") {
    reasons.push(attempt.error ?? "Receita incompatível com as capacidades do cenário.");
  }

  // 2. Verificação de validade técnica e cobertura
  const validity = attempt.validity ?? (attempt.status === "completed" ? "valid" : "incomplete");
  let isValid = validity === "valid";
  const isComplete = validity !== "incomplete";

  const endpoints = attempt.comparisonContext?.endpoints;
  if (!endpoints && profile === "strict") {
    isValid = false;
    reasons.push("Completude viária não comprovada: política de extremos ausente no contexto da tentativa.");
  }

  if (attempt.executionMode) {
    const routeSequence = attempt.routeSequence ?? [];
    let deliverySequence = routeSequence;
    if (attempt.executionMode === "grouped") {
      const stopsById = new Map((attempt.stops ?? []).map((stop) => [stop.id, stop]));
      const orderedStops = routeSequence.map((stopId) => stopsById.get(stopId));
      if (orderedStops.some((stop) => !stop || !stop.deliveryIds[0])) {
        isValid = false;
        reasons.push("Cadeia de pernas não comprovada: sequência grouped contém parada sem entrega representante.");
      }
      deliverySequence = orderedStops.flatMap((stop) => (stop?.deliveryIds[0] ? [stop.deliveryIds[0]] : []));
    }

    const observedLegs = [...(attempt.legs ?? [])];
    if (!endpoints && deliverySequence.length > 0) {
      const firstLeg = observedLegs[0];
      if (firstLeg?.fromDeliveryId === null && firstLeg.toDeliveryId === deliverySequence[0]) observedLegs.shift();

      const lastLeg = observedLegs[observedLegs.length - 1];
      if (lastLeg?.fromDeliveryId === deliverySequence[deliverySequence.length - 1] && lastLeg.toDeliveryId === null) observedLegs.pop();
    }

    const legSequence = validateExpectedRouteLegSequence(expectedRouteLegPairs(deliverySequence, endpoints), observedLegs);
    if (!legSequence.isValid) {
      isValid = false;
      reasons.push(...legSequence.errors);
    }
  }

  if (!isComplete) {
    reasons.push("A rota é incompleta e omitiu entregas ou pacotes obrigatórios do cenário.");
  }
  if (validity === "invalid") {
    reasons.push(
      attempt.validityErrors && attempt.validityErrors.length > 0
        ? `A rota possui violações estruturais de integridade: ${attempt.validityErrors.join("; ")}`
        : "A rota é estruturalmente inválida (duplicatas, IDs desconhecidos ou pernas corrompidas)."
    );
  }
  if (validity === "unsupported") {
    reasons.push("A solução gerada não é suportada pelas restrições da rodada.");
  }

  // 3. Orçamento esgotado: admite SOMENTE solução completa validada
  if (attempt.status === "budget-exhausted") {
    if (!isValid) {
      reasons.push("Orçamento esgotado sem alcançar uma solução completa e validada.");
    }
  }

  // 4. Verificação de score e métricas numéricas finitas
  if (options?.ruler === "experimental" && (attempt.score === undefined || !Number.isFinite(attempt.score))) {
    reasons.push("Score não calculado ou não finito (NaN ou Infinito).");
  }

  if (attempt.metrics) {
    const m = attempt.metrics;
    if (!Number.isFinite(m.vehicleDistanceMeters) || !Number.isFinite(m.vehicleTravelSeconds) || !Number.isFinite(m.totalModeledTimeSeconds)) {
      reasons.push("Métricas de rota contêm valores não finitos.");
    }
    const costs = [m.vehicleTravelSeconds, m.walkingSeconds, m.serviceSeconds, m.stopOverheadSeconds, m.waitSeconds];
    const numeric = [...costs, m.totalModeledTimeSeconds, m.vehicleDistanceMeters, m.walkStreetMeters, m.estimatedAccessMeters, m.stopCount, m.deliveryCount, m.packageCount];
    if (numeric.some((value) => !Number.isFinite(value) || value < 0)) reasons.push("Parcelas operacionais ausentes, negativas ou não finitas.");
    else if (Math.abs(costs.reduce((sum, value) => sum + value, 0) - m.totalModeledTimeSeconds) > TIME_TOLERANCE_SECONDS) reasons.push("Tempo total não reconcilia com as parcelas operacionais.");
  } else {
    reasons.push("Métricas operacionais indisponíveis.");
  }

  const expected = Array.isArray(attempt.comparisonContext?.deliveries) ? attempt.comparisonContext.deliveries : undefined;
  if (expected) {
    const sequence = attempt.routeSequence ?? [];
    const visitedStops = sequence.map((id) => attempt.stops?.find((stop) => stop.id === id));
    const visited = attempt.executionMode === "grouped" ? visitedStops.flatMap((stop) => stop?.deliveryIds ?? []) : sequence;
    const ids = new Set(visited);
    const packages = expected.reduce((sum, delivery) => sum + delivery.packageIds.length, 0);
    if (
      visited.length !== expected.length ||
      ids.size !== visited.length ||
      expected.some((delivery) => !ids.has(delivery.id)) ||
      attempt.metrics?.deliveryCount !== expected.length ||
      attempt.metrics?.packageCount !== packages ||
      attempt.metrics?.stopCount !== (attempt.executionMode === "grouped" ? sequence.length : expected.length) ||
      (attempt.executionMode === "grouped" &&
        (visitedStops.some((stop) => !stop || stop.packageCount !== stop.deliveryIds.reduce((sum, id) => sum + (expected.find((delivery) => delivery.id === id)?.packageIds.length ?? 0), 0)) ||
          new Set(sequence).size !== sequence.length ||
          visitedStops.reduce((sum, stop) => sum + (stop?.packageCount ?? 0), 0) !== packages))
    ) {
      reasons.push("Cobertura de IDs de entregas e pacotes não corresponde ao universo executado.");
    }
    const limits = appliedGroupingLimits(attempt);
    if (
      attempt.executionMode === "individual" &&
      limits?.maxTotalWalkMeters !== undefined &&
      expected.some((delivery) => delivery.accessWalkMeters === undefined || !Number.isFinite(delivery.accessWalkMeters) || delivery.accessWalkMeters > limits.maxTotalWalkMeters!)
    )
      reasons.push("Limite de caminhada individual violado ou não comprovado.");
    // Capacidade da sacola: limita quem entra ao juntar endereços, não o endereço sozinho, que não tem como
    // dividir; na individual toda entrega está sozinha (TASK-BG-045).
    const groupedPackages = attempt.executionMode === "grouped" ? visitedStops.filter((stop) => (stop?.deliveryIds.length ?? 0) > 1).map((stop) => stop?.packageCount ?? 0) : [];
    if (
      limits &&
      ((limits.maxPackagesPerStop !== undefined && groupedPackages.some((packages) => packages > limits.maxPackagesPerStop!)) ||
        attempt.stopMetrics?.some(
          (stop) =>
            (limits.maxTotalWalkMeters !== undefined && stop.totalWalkMeters > limits.maxTotalWalkMeters) ||
            // Parada de um endereço só não tem como ser dividida: o limite de circuito é de agrupamento (TASK-BG-038).
            // Confere a caminhada da parada, rede + trecho final, a mesma que a conta usa (TASK-BG-043).
            (limits.maxLoopStreetMeters !== undefined && stop.deliveryCount > 1 && stop.totalWalkMeters > limits.maxLoopStreetMeters)
        ))
    )
      reasons.push("A solução viola os limites operacionais comuns da rodada.");
    if (
      attempt.executionMode === "grouped" &&
      limits?.maxWalkFromStopMeters !== undefined &&
      visitedStops.some((stop) => {
        // Idem: a distância desde a âncora limita quem entra no grupo, não a entrega que ficou sozinha.
        if (stop && stop.deliveryIds.length <= 1) return false;
        const evidence = attempt.constraintEvidence?.find((item) => item.stopId === stop?.id);
        return !evidence || !Number.isFinite(evidence.maxWalkFromAnchorMeters) || evidence.maxWalkFromAnchorMeters > limits.maxWalkFromStopMeters! || (profile === "strict" && !evidence.networkProven);
      })
    )
      reasons.push("Limite de caminhada desde a âncora violado ou não comprovado.");
  }

  // 5. Verificação de pernas estimadas / sintéticas
  let hasEstimates = attempt.stopMetrics?.some((stop) => stop.walkSegments?.some((segment) => segment.evidence.isNetworkProven === false)) ?? false;
  if (attempt.legs && attempt.legs.length > 0) {
    for (const leg of attempt.legs) {
      const isEstimatedLeg =
        leg.status === "estimatedAccess" ||
        leg.evidence?.category === "estimated" ||
        leg.evidence?.source === "synthetic" ||
        leg.evidence?.source === "fallback" ||
        leg.evidence?.isNetworkProven === false;

      if (isEstimatedLeg) {
        hasEstimates = true;
      }
    }
  }

  if (hasEstimates && profile === "strict") {
    reasons.push("A rota utiliza pernas viárias estimadas/sintéticas, que não disputam o perfil operacional estrito.");
  }
  if (profile === "strict") {
    if ((attempt.metrics?.vehicleDistanceMeters ?? 0) > 0 && (!attempt.legs?.length || attempt.legs.some((leg) => leg.status !== "connected" || leg.evidence?.isNetworkProven !== true)))
      reasons.push("Evidência viária veicular não comprovada.");
    if ((attempt.metrics?.walkStreetMeters ?? 0) > 0) {
      const segments = attempt.stopMetrics?.flatMap((stop) => stop.walkSegments ?? []) ?? [];
      if (!segments.length || segments.some((segment) => !segment.isConnected || segment.evidence.isNetworkProven !== true)) reasons.push("Evidência viária de caminhada não comprovada.");
    }
  }

  const isEligible = reasons.length === 0;

  return {
    isEligible,
    profile,
    reasons,
    hasEstimates,
    isComplete,
    isValid,
  };
}

/**
 * Classifica e ordena as tentativas de uma rodada, isolando as elegíveis das inelegíveis.
 * Operational ordering uses complete total time; experimental ordering uses a common score.
 *
 * @param attempts Lista de tentativas executadas.
 * @param options Opções de perfil de elegibilidade.
 */
export function rankLabAttempts(attempts: readonly LabRunAttempt[], options?: ComparisonOptions): RankAttemptsResult {
  const evaluated = attempts.map((att) => ({
    attempt: att,
    eligibility: evaluateAttemptEligibility(att, options),
  }));

  const eligibleAttempts = evaluated
    .filter((e) => e.eligibility.isEligible)
    .map((e) => e.attempt)
    .sort((a, b) => {
      const scoreA = options?.ruler === "experimental" ? a.score! : a.metrics!.totalModeledTimeSeconds;
      const scoreB = options?.ruler === "experimental" ? b.score! : b.metrics!.totalModeledTimeSeconds;
      return scoreA - scoreB || a.attemptId.localeCompare(b.attemptId);
    });

  const ineligibleAttempts = evaluated.filter((e) => !e.eligibility.isEligible).map((e) => e.attempt);

  const cohorts = new Set(eligibleAttempts.map(comparisonCohort));
  const formulas = new Set(eligibleAttempts.map((a) => a.comparisonContext?.formulaFingerprint));
  const compatible = cohorts.size === 1 && (options?.ruler !== "experimental" || (formulas.size === 1 && !!eligibleAttempts[0]?.comparisonContext?.formulaFingerprint));
  const winner = compatible && eligibleAttempts.length > 0 ? eligibleAttempts[0] : null;
  const tiedAttemptIds = winner
    ? eligibleAttempts
        .filter((a) => Math.abs(options?.ruler === "experimental" ? a.score! - winner.score! : a.metrics!.totalModeledTimeSeconds - winner.metrics!.totalModeledTimeSeconds) <= TIME_TOLERANCE_SECONDS)
        .map((a) => a.attemptId)
    : [];

  return {
    rankedEligible: eligibleAttempts,
    ineligible: ineligibleAttempts,
    winner,
    tiedAttemptIds,
  };
}

/**
 * Retorna o ID da tentativa vencedora da coorte, ou null se nenhuma for elegível.
 */
export function getWinningAttemptId(attempts: readonly LabRunAttempt[], options?: ComparisonOptions): string | null {
  const ranking = rankLabAttempts(attempts, options);
  return ranking.winner ? ranking.winner.attemptId : null;
}

export function computeCohortWinners(attempts: readonly LabRunAttempt[]): readonly CohortWinners[] {
  const keys = [...new Set(attempts.map(comparisonCohort).filter((key): key is string => key !== null))];
  return keys.map((cohort) => {
    const candidates = attempts.filter((a) => comparisonCohort(a) === cohort);
    const individual = rankLabAttempts(candidates.filter((a) => a.executionMode === "individual"));
    const grouped = rankLabAttempts(candidates.filter((a) => a.executionMode === "grouped"));
    return {
      cohort,
      individual: individual.winner?.attemptId ?? null,
      grouped: grouped.winner?.attemptId ?? null,
      tiedAttemptIds: [...(individual.tiedAttemptIds.length > 1 ? individual.tiedAttemptIds : []), ...(grouped.tiedAttemptIds.length > 1 ? grouped.tiedAttemptIds : [])],
    };
  });
}

/** References can support descriptive deltas only when their complete coverage is proven. */
export function canCompareMetrics(a: LabRunAttempt, b: LabRunAttempt): boolean {
  return areAttemptsComparable(a, b) && [a, b].every((attempt) => evaluateAttemptEligibility({ ...attempt, comparisonRole: "candidate" }, { profile: "permissive" }).isEligible);
}

export function comparisonRanks(attempts: readonly LabRunAttempt[], options?: ComparisonOptions): ReadonlyMap<string, number> {
  const ranks = new Map<string, number>();
  for (const cohort of new Set(attempts.map(comparisonCohort).filter(Boolean))) {
    for (const mode of ["individual", "grouped"] as const) {
      const ranking = rankLabAttempts(
        attempts.filter((a) => comparisonCohort(a) === cohort && a.executionMode === mode),
        options
      );
      if (ranking.winner) ranking.rankedEligible.forEach((a, idx) => ranks.set(a.attemptId, ranking.tiedAttemptIds.includes(a.attemptId) ? 1 : idx + 1));
    }
  }
  return ranks;
}

export function isComparisonTie(attempt: LabRunAttempt, attempts: readonly LabRunAttempt[], options?: ComparisonOptions): boolean {
  const ranking = rankLabAttempts(
    attempts.filter((a) => areAttemptsComparable(a, attempt) && a.executionMode === attempt.executionMode),
    options
  );
  return ranking.tiedAttemptIds.length > 1 && ranking.tiedAttemptIds.includes(attempt.attemptId);
}
