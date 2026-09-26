/**
 * formulas/evaluate.ts - Avaliador de score por fórmula e decomposição transparente.
 *
 * Avalia métricas canônicas de rota contra uma definição de fórmula,
 * decompondo a contribuição exata de cada termo para fins de auditoria e inspeção.
 */

import type { CanonicalRouteMetrics } from "../core/types";
import type { FormulaDefinition, FormulaUnit, MetricField } from "./definition";
import type { LabRunManifest } from "../core/manifest";

export interface TermContribution {
  readonly metric: MetricField | string;
  readonly rawValue: number;
  readonly weight: number;
  readonly enabled: boolean;
  readonly contribution: number;
  readonly status: "available" | "unavailable";
  readonly unitLabel?: string;
}

export interface FormulaEvaluationResult {
  readonly score: number;
  readonly unit: FormulaUnit;
  readonly status: "available" | "unavailable";
  readonly unavailableReason?: string;
  readonly terms: readonly TermContribution[];
  readonly constantContribution: number;
}

export const evaluateFormula = (metrics: CanonicalRouteMetrics | Record<string, number | undefined>, formula: FormulaDefinition): FormulaEvaluationResult => {
  const constantContribution = formula.constantTerm ?? 0;
  let totalScore = constantContribution;
  let isUnavailable = !Number.isFinite(constantContribution);
  let unavailableReason: string | undefined = !Number.isFinite(constantContribution) ? "Termo constante não finito na fórmula." : undefined;

  const termContributions: TermContribution[] = [];

  for (const term of formula.terms) {
    const isEnabled = term.enabled !== false;
    const rawValue = (metrics as Record<string, number | undefined>)[term.metric];

    // Se o termo estiver desativado (enabled === false), sua contribuição é zero e não exige métrica
    if (!isEnabled) {
      termContributions.push({
        metric: term.metric,
        rawValue: rawValue ?? 0,
        weight: term.weight,
        enabled: false,
        contribution: 0,
        status: "available",
        unitLabel: term.unitLabel,
      });
      continue;
    }

    // Se o peso for zero, dispensa a métrica e sua contribuição é zero
    if (term.weight === 0) {
      termContributions.push({
        metric: term.metric,
        rawValue: rawValue ?? 0,
        weight: 0,
        enabled: true,
        contribution: 0,
        status: "available",
        unitLabel: term.unitLabel,
      });
      continue;
    }

    // Termo ativo com peso positivo: exige métrica válida e finita
    if (rawValue === undefined || !Number.isFinite(rawValue)) {
      isUnavailable = true;
      if (!unavailableReason) {
        unavailableReason = `Métrica ativa "${term.metric}" ausente ou não comprovada na solução.`;
      }
      termContributions.push({
        metric: term.metric,
        rawValue: rawValue ?? Infinity,
        weight: term.weight,
        enabled: true,
        contribution: Infinity,
        status: "unavailable",
        unitLabel: term.unitLabel,
      });
    } else {
      const contribution = term.weight * rawValue;
      if (!Number.isFinite(contribution)) {
        isUnavailable = true;
        if (!unavailableReason) {
          unavailableReason = `Contribuição do termo "${term.metric}" gerou valor não finito.`;
        }
      } else {
        totalScore += contribution;
      }
      termContributions.push({
        metric: term.metric,
        rawValue,
        weight: term.weight,
        enabled: true,
        contribution: Number.isFinite(contribution) ? contribution : Infinity,
        status: "available",
        unitLabel: term.unitLabel,
      });
    }
  }

  return {
    score: isUnavailable ? Infinity : totalScore,
    unit: formula.unit,
    status: isUnavailable ? "unavailable" : "available",
    unavailableReason,
    terms: termContributions,
    constantContribution,
  };
};

export function reevaluateManifestWithFormula(manifest: LabRunManifest, newFormula: FormulaDefinition): LabRunManifest {
  const updatedAttempts = manifest.attempts.map((attempt) => {
    if (!attempt.metrics || attempt.status !== "completed") {
      return attempt;
    }
    const evalRes = evaluateFormula(attempt.metrics, newFormula);
    return {
      ...attempt,
      score: evalRes.score,
      scoreBreakdown: evalRes,
    };
  });

  return {
    ...manifest,
    formula: newFormula,
    attempts: updatedAttempts,
  };
}
