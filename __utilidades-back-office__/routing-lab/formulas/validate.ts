/**
 * formulas/validate.ts - Validação de integridade e consistência dimensional de fórmulas.
 *
 * Garante que:
 * 1. A fórmula possui pelo menos um termo com peso não-nulo.
 * 2. Todos os pesos são finitos e não-negativos.
 * 3. Alerta o usuário caso termos constantes (ex: stopCount em individual) sejam utilizados,
 *    pois alteram o score absoluto mas têm efeito nulo no ranking das permutações.
 */

import type { FormulaDefinition } from "./definition";
import { checkMetricOverlap, isMetricRegistered } from "./metrics";

export interface FormulaValidationResult {
  readonly isValid: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

export const validateFormula = (formula: FormulaDefinition): FormulaValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!formula.id || formula.id.trim().length === 0) {
    errors.push("A fórmula deve possuir um 'id' identificador.");
  }

  if (!formula.name || formula.name.trim().length === 0) {
    errors.push("A fórmula deve possuir um nome legível.");
  }

  if (!formula.terms || formula.terms.length === 0) {
    errors.push("A fórmula deve possuir pelo menos um termo de métrica ponderado.");
  }

  const seenMetrics = new Set<string>();
  const activeMetrics: string[] = [];
  let hasActiveTerm = false;

  for (const term of formula.terms ?? []) {
    if (seenMetrics.has(term.metric)) {
      errors.push(`A fórmula contém termos duplicados para a mesma métrica: "${term.metric}".`);
    } else {
      seenMetrics.add(term.metric);
    }

    if (!isMetricRegistered(term.metric)) {
      errors.push(`Métrica desconhecida na fórmula: "${term.metric}".`);
    }

    if (!Number.isFinite(term.weight)) {
      errors.push(`O peso do termo "${term.metric}" deve ser um número finito.`);
    } else if (term.weight < 0) {
      errors.push(`O peso do termo "${term.metric}" não pode ser negativo (${term.weight}).`);
    }

    const isEnabled = term.enabled !== false;

    if (term.isMandatory) {
      if (!isEnabled) {
        errors.push(`O termo obrigatório "${term.metric}" não pode ser desativado.`);
      }
      if (term.weight === 0) {
        errors.push(`O termo obrigatório "${term.metric}" não pode ter peso zero.`);
      }
    }

    if (isEnabled && Number.isFinite(term.weight) && term.weight > 0) {
      hasActiveTerm = true;
      activeMetrics.push(term.metric);
    }

    // Alerta de termo constante no modo individual
    if (term.metric === "stopCount" && isEnabled && term.weight > 0) {
      warnings.push("O termo 'stopCount' possui valor constante em percursos individuais e altera o score absoluto sem impactar a ordem relativa entre soluções.");
    }
  }

  // Detecção de sobreposição dimensional (ex: tempo total agregado + componentes de tempo)
  const overlapCheck = checkMetricOverlap(activeMetrics);
  if (overlapCheck.hasOverlap) {
    for (const [aggregate, component] of overlapCheck.overlappingPairs) {
      errors.push(`A fórmula contém sobreposição entre o agregado "${aggregate}" e o componente "${component}".`);
    }
  }

  if (!hasActiveTerm && errors.length === 0) {
    errors.push("A fórmula não possui nenhum termo com peso maior que zero.");
  }

  if (formula.constantTerm !== undefined && !Number.isFinite(formula.constantTerm)) {
    errors.push("O termo constante da fórmula deve ser um número finito.");
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
};
