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
  readonly metric: MetricField;
  readonly rawValue: number;
  readonly weight: number;
  readonly contribution: number;
  readonly unitLabel?: string;
}

export interface FormulaEvaluationResult {
  readonly score: number;
  readonly unit: FormulaUnit;
  readonly terms: readonly TermContribution[];
  readonly constantContribution: number;
}

export const evaluateFormula = (metrics: CanonicalRouteMetrics, formula: FormulaDefinition): FormulaEvaluationResult => {
  const constantContribution = formula.constantTerm ?? 0;
  let totalScore = constantContribution;
  let hasInfinity = !Number.isFinite(constantContribution);

  const termContributions: TermContribution[] = [];

  for (const term of formula.terms) {
    const rawValue = metrics[term.metric] ?? 0;

    if (!Number.isFinite(rawValue)) {
      hasInfinity = true;
    }

    const contribution = term.weight * rawValue;
    if (!Number.isFinite(contribution)) {
      hasInfinity = true;
    } else {
      totalScore += contribution;
    }

    termContributions.push({
      metric: term.metric,
      rawValue,
      weight: term.weight,
      contribution: Number.isFinite(contribution) ? contribution : Infinity,
      unitLabel: term.unitLabel,
    });
  }

  return {
    score: hasInfinity ? Infinity : totalScore,
    unit: formula.unit,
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
