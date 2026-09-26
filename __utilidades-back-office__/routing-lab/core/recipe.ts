/**
 * core/recipe.ts - Contratos fundamentais de receitas de otimização e execução.
 *
 * Uma receita representa uma configuração completa e parametrizada de algoritmo
 * pronta para ser executada sobre um cenário e matriz viária.
 */

import type { FormulaDefinition } from "../formulas/definition";
import type { DirectedDistanceMatrix } from "../providers/matrix";
import type { RecipeCapabilities } from "./capabilities";
import type { StepDecisionTrace } from "./trace";
import type { Scenario, ScenarioEndpoints } from "./types";

export interface RecipeBudget {
  readonly maxOperations?: number;
  readonly timeoutMs?: number;
}

export interface RecipeExecutionContext {
  readonly scenario: Scenario;
  readonly matrix: DirectedDistanceMatrix;
  readonly formula: FormulaDefinition;
  readonly endpoints: ScenarioEndpoints;
  readonly budget?: RecipeBudget;
  readonly seed?: number;
  /** Se verdadeiro, o algoritmo captura e estrutura a trilha de decisões passo a passo. */
  readonly captureDecisionTrace?: boolean;
}

export interface RecipeExecutionResult {
  readonly sequence: readonly string[];
  readonly operationsCount: number;
  readonly budgetExhausted: boolean;
  readonly diagnostics: readonly string[];
  /** Trilha detalhada de candidatos avaliados e escolhas passo a passo. */
  readonly decisionTrace?: readonly StepDecisionTrace[];
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly revision: number;
  readonly capabilities: RecipeCapabilities;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly formulaId?: string;
  /** Fórmula própria de objetivo local da receita (isolada de outras receitas e da avaliação comum). */
  readonly objectiveFormula?: FormulaDefinition;
  /** Identificador do template original imutável do qual a receita foi clonada/originada. */
  readonly templateId?: string;
  execute(context: RecipeExecutionContext): RecipeExecutionResult;
}

/**
 * Clona profundamente uma receita garantindo isolamento estrito de dados e fórmulas:
 * A fórmula de objetivo da cópia é completamente dissociada da receita de origem e do template.
 */
export function cloneRecipe(source: Recipe, newId: string, overrides?: Partial<Omit<Recipe, "id">>): Recipe {
  const objectiveFormula = overrides?.objectiveFormula
    ? JSON.parse(JSON.stringify(overrides.objectiveFormula))
    : source.objectiveFormula
      ? JSON.parse(JSON.stringify(source.objectiveFormula))
      : undefined;

  return {
    ...source,
    ...overrides,
    id: newId,
    revision: (source.revision ?? 1) + 1,
    templateId: source.templateId ?? source.id,
    parameters: {
      ...source.parameters,
      ...(overrides?.parameters ?? {}),
    },
    objectiveFormula,
  };
}
