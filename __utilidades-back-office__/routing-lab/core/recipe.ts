/**
 * core/recipe.ts - Contratos fundamentais de receitas de otimização e execução.
 *
 * Uma receita representa uma configuração completa e parametrizada de algoritmo
 * pronta para ser executada sobre um cenário e matriz viária.
 */

import type { FormulaDefinition } from "../formulas/definition";
import type { DirectedDistanceMatrix } from "../providers/matrix";
import type { RecipeCapabilities } from "./capabilities";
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
}

export interface RecipeExecutionResult {
  readonly sequence: readonly string[];
  readonly operationsCount: number;
  readonly budgetExhausted: boolean;
  readonly diagnostics: readonly string[];
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly revision: number;
  readonly capabilities: RecipeCapabilities;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly formulaId?: string;
  execute(context: RecipeExecutionContext): RecipeExecutionResult;
}
