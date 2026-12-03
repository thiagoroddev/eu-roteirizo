/**
 * core/recipe.ts - Contratos fundamentais de receitas de otimização e execução.
 *
 * Uma receita representa uma configuração completa e parametrizada de algoritmo
 * pronta para ser executada sobre um cenário e matriz viária.
 */

import type { FormulaDefinition } from "../formulas/definition";
import type { LabRunEventPublisher } from "./runEvents";
import type { DirectedDistanceMatrix } from "../providers/matrix";
import type { GroupingCapability, RecipeCapabilities } from "./capabilities";
import type { EffectiveObjectiveEvaluator } from "./objective";
import type { StepDecisionTrace } from "./trace";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import type { WalkingRoutingProvider } from "../providers/localWalkingProvider";
import type { LabStop, OperationalAssumptions, Scenario, ScenarioEndpoints } from "./types";

export interface RecipeBudget {
  readonly maxOperations?: number;
  readonly timeoutMs?: number;
  readonly abortSignal?: AbortSignal;
}

/**
 * Malha e provedores da rodada, para receitas que formam as próprias paradas (TASK-BG-082). As demais
 * recebem só a matriz.
 */
export interface RecipeRoutingContext {
  readonly graph: RoadGraph | null;
  readonly roadProvider: RoadRoutingProvider;
  readonly walkingProvider: WalkingRoutingProvider;
  readonly assumptions: OperationalAssumptions;
}

export interface RecipeExecutionContext {
  readonly attemptId?: string;
  readonly onEvent?: LabRunEventPublisher;
  readonly scenario: Scenario;
  readonly matrix: DirectedDistanceMatrix;
  readonly formula: FormulaDefinition;
  /** Fórmula comum do lote; pode diferir do objetivo específico da receita. */
  readonly comparisonFormula?: FormulaDefinition;
  /** Premissas normalizadas da rodada, usadas quando uma receita precisa projetar serviço. */
  readonly assumptions?: OperationalAssumptions;
  readonly endpoints: ScenarioEndpoints;
  readonly budget?: RecipeBudget;
  readonly seed?: number;
  /** Se verdadeiro, o algoritmo captura e estrutura a trilha de decisões passo a passo. */
  readonly captureDecisionTrace?: boolean;
  /** Conta da receita Âncoras: TypeScript original ou Rust. Ausente segue o Rust. */
  readonly anchorSolver?: "typescript" | "rust";
  /** Avaliador de objetivo efetivo para direcionar a busca heurística (quando aplicável). */
  readonly objectiveEvaluator?: EffectiveObjectiveEvaluator;
  /** Partição de paradas agrupadas (quando aplicável). */
  readonly stops?: readonly LabStop[];
  readonly routing?: RecipeRoutingContext;
}

export interface RecipeExecutionResult {
  readonly sequence: readonly string[];
  readonly operationsCount: number;
  readonly budgetExhausted: boolean;
  readonly diagnostics: readonly string[];
  /** Motivo para o runner materializar a tentativa como incompatível sem pontuar uma rota. */
  readonly incompatibleReason?: string;
  /** Avisos que não são erro, mas não podem passar em silêncio (TASK-BG-093). */
  readonly warnings?: readonly string[];
  /** Trilha detalhada de candidatos avaliados e escolhas passo a passo. */
  readonly decisionTrace?: readonly StepDecisionTrace[];
  /** Paradas formadas pela própria receita; `sequence` então lista os ids delas (TASK-BG-082). */
  readonly stops?: readonly LabStop[];
  /**
   * Duração de veículo entre paradas, na matriz que a receita já montou.
   * Extremo `null` é partida ou chegada ausente. Não persiste.
   */
  readonly travelSeconds?: (fromId: string | null, toId: string | null) => number | null;
}

export interface RecipeStageDescription {
  readonly stage: "grouping" | "sequencing" | "refining";
  readonly strategy: string;
  readonly parameters?: Readonly<Record<string, unknown>>;
}

export interface RecipeSnapshot {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly revision: number;
  readonly templateId?: string;
  readonly groupingMode: GroupingCapability;
  readonly capabilities: RecipeCapabilities;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly objectiveFormula?: FormulaDefinition;
  readonly stages?: readonly RecipeStageDescription[];
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  /** Nome curto para cabeçalhos estreitos, como as colunas do comparativo (TASK-BG-067). */
  readonly shortName?: string;
  readonly description: string;
  readonly revision: number;
  readonly capabilities: RecipeCapabilities;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly formulaId?: string;
  /** Modalidade de agrupamento explícita da receita ("none", "adapted" ou "native"). */
  readonly groupingMode?: GroupingCapability;
  /** Descrição declarativa dos estágios da composição (sem funções serializadas). */
  readonly stages?: readonly RecipeStageDescription[];
  /** Fórmula própria de objetivo local da receita (isolada de outras receitas e da avaliação comum). */
  readonly objectiveFormula?: FormulaDefinition;
  /** Identificador do template original imutável do qual a receita foi clonada/originada. */
  readonly templateId?: string;
  execute(context: RecipeExecutionContext): RecipeExecutionResult | Promise<RecipeExecutionResult>;
}

/**
 * Cria um snapshot serializável completo da receita livre de funções executáveis,
 * preservando todas as parametrizações, estágios, modalidades e fórmulas locais.
 */
export function createRecipeSnapshot(recipe: Recipe): RecipeSnapshot {
  return {
    id: recipe.id,
    name: recipe.name,
    description: recipe.description,
    revision: recipe.revision,
    templateId: recipe.templateId,
    groupingMode: recipe.groupingMode ?? recipe.capabilities.grouping ?? "none",
    capabilities: JSON.parse(JSON.stringify(recipe.capabilities)),
    parameters: JSON.parse(JSON.stringify(recipe.parameters ?? {})),
    objectiveFormula: recipe.objectiveFormula ? JSON.parse(JSON.stringify(recipe.objectiveFormula)) : undefined,
    stages: recipe.stages ? JSON.parse(JSON.stringify(recipe.stages)) : undefined,
  };
}

/**
 * Remove sufixos automáticos de versionamento do nome de uma receita para obter o nome canônico do algoritmo base.
 */
export function cleanRecipeName(name: string): string {
  return name.replace(/\s*\((?:v\d+|Custom|\d+)\)$/i, "").trim();
}

/**
 * Retorna o ID canônico raiz do algoritmo base de uma receita.
 */
export function getBaseRecipeId(recipe: { readonly id: string; readonly templateId?: string }): string {
  return recipe.templateId ?? (recipe.id.startsWith("custom-") ? recipe.id.replace(/^custom-/, "").split("-")[0] : recipe.id);
}

/**
 * Calcula a próxima revisão para uma nova variante com base nas receitas existentes no laboratório.
 */
export function computeNextRecipeRevision(baseRecipe: Recipe, existingRecipes: readonly Recipe[]): number {
  const rootId = getBaseRecipeId(baseRecipe);
  const baseName = cleanRecipeName(baseRecipe.name);

  const matches = existingRecipes.filter((r) => {
    const rRoot = getBaseRecipeId(r);
    const rBaseName = cleanRecipeName(r.name);
    return rRoot === rootId || r.id === rootId || r.templateId === rootId || rBaseName === baseName;
  });

  if (matches.length === 0) return (baseRecipe.revision ?? 1) + 1;
  const highestRevision = matches.reduce((max, r) => Math.max(max, r.revision ?? 1), 1);
  return highestRevision + 1;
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

  const stages = overrides?.stages ? JSON.parse(JSON.stringify(overrides.stages)) : source.stages ? JSON.parse(JSON.stringify(source.stages)) : undefined;

  return {
    ...source,
    ...overrides,
    id: newId,
    revision: overrides?.revision ?? (source.revision ?? 1) + 1,
    templateId: overrides?.templateId ?? source.templateId ?? source.id,
    groupingMode: overrides?.groupingMode ?? source.groupingMode ?? source.capabilities.grouping ?? "none",
    stages,
    parameters: {
      ...source.parameters,
      ...(overrides?.parameters ?? {}),
    },
    objectiveFormula,
  };
}
