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

import type { LabRunAttempt } from "./manifest";
import type { AttemptEligibility, EligibilityProfile } from "./types";

export interface RankAttemptsResult {
  readonly rankedEligible: readonly LabRunAttempt[];
  readonly ineligible: readonly LabRunAttempt[];
  readonly winner: LabRunAttempt | null;
}

/**
 * Avalia se uma tentativa experimental é elegível de acordo com o perfil operacional solicitado.
 *
 * @param attempt Tentativa avaliada.
 * @param options Opções de perfil (padrão: "strict").
 */
export function evaluateAttemptEligibility(attempt: LabRunAttempt, options?: { profile?: EligibilityProfile }): AttemptEligibility {
  const profile: EligibilityProfile = options?.profile ?? "strict";
  const reasons: string[] = [];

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
  const isValid = validity === "valid";
  const isComplete = validity !== "incomplete";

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
  if (attempt.score === undefined || !Number.isFinite(attempt.score)) {
    reasons.push("Score não calculado ou não finito (NaN ou Infinito).");
  }

  if (attempt.metrics) {
    const m = attempt.metrics;
    if (!Number.isFinite(m.vehicleDistanceMeters) || !Number.isFinite(m.vehicleTravelSeconds) || !Number.isFinite(m.totalModeledTimeSeconds)) {
      reasons.push("Métricas de rota contêm valores não finitos.");
    }
  }

  // 5. Verificação de pernas estimadas / sintéticas
  let hasEstimates = false;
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
 * As elegíveis são ordenadas por score menor primeiro (menor custo).
 *
 * @param attempts Lista de tentativas executadas.
 * @param options Opções de perfil de elegibilidade.
 */
export function rankLabAttempts(attempts: readonly LabRunAttempt[], options?: { profile?: EligibilityProfile }): RankAttemptsResult {
  const evaluated = attempts.map((att) => ({
    attempt: att,
    eligibility: att.eligibility ?? evaluateAttemptEligibility(att, options),
  }));

  const eligibleAttempts = evaluated
    .filter((e) => e.eligibility.isEligible)
    .map((e) => e.attempt)
    .sort((a, b) => {
      const scoreA = a.score ?? Infinity;
      const scoreB = b.score ?? Infinity;
      return scoreA - scoreB;
    });

  const ineligibleAttempts = evaluated.filter((e) => !e.eligibility.isEligible).map((e) => e.attempt);

  const winner = eligibleAttempts.length > 0 ? eligibleAttempts[0] : null;

  return {
    rankedEligible: eligibleAttempts,
    ineligible: ineligibleAttempts,
    winner,
  };
}

/**
 * Retorna o ID da tentativa vencedora da coorte, ou null se nenhuma for elegível.
 */
export function getWinningAttemptId(attempts: readonly LabRunAttempt[], options?: { profile?: EligibilityProfile }): string | null {
  const ranking = rankLabAttempts(attempts, options);
  return ranking.winner ? ranking.winner.attemptId : null;
}
