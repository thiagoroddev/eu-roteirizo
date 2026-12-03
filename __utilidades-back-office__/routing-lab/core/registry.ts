/**
 * core/registry.ts - Catálogo central de receitas, fórmulas e capacidades do laboratório.
 *
 * Gerencia o registro, busca e duplicação de receitas e fórmulas,
 * inicializado com a coleção de referência e heurísticas clássicas canônicas.
 */

import { runCheapestInsertion } from "../algorithms/cheapestInsertion";
import { runImportedOrder } from "../algorithms/importedOrder";
import { runNearestNeighbor } from "../algorithms/nearestNeighbor";
import { runRelocate } from "../algorithms/relocate";
import { runSpikeIndividualLab } from "../algorithms/spikeIndividualLab";
import { runCheapestInsertionStops, runImportedStopsOrder, runNearestNeighborStops } from "../algorithms/stopConstructors";
import { runRelocateStops, runSpikeGroupedLab, runTwoOptStops } from "../algorithms/stopRefiners";
import { runTwoOptDirected } from "../algorithms/twoOptDirected";
import { runOrtoolsIndividual, runOrtoolsGrouped, type OrtoolsRecipeParameters } from "../algorithms/ortoolsRecipe";
import { DEFAULT_OPERATOR_ROUTE_ANCHORS_PARAMETERS, runOperatorRouteAnchors, type OperatorRouteAnchorsParameters } from "../algorithms/operatorRouteAnchors";
import type { FormulaDefinition } from "../formulas/definition";
import { ALL_CANONICAL_PRESETS, PRESET_MODELED_TIME } from "../formulas/presets";
import { solveIndividualMultiStart } from "../references/spike003/individualReference";
import { ADAPTED_GROUPED_CAPABILITIES, checkRecipeCompatibility, DEFAULT_INDIVIDUAL_CAPABILITIES, NATIVE_GROUPED_CAPABILITIES } from "./capabilities";
import { BudgetController } from "./budget";
import type { GroupingConfig } from "./grouping";
import { createEffectiveObjectiveEvaluator } from "./objective";
import { cloneRecipe, type Recipe, type RecipeExecutionContext, type RecipeExecutionResult, type RecipeStageDescription } from "./recipe";
import { generateSequenceDecisionTraces } from "./trace";

export interface ResolveCompositionOptions {
  readonly requestedMode: "individual" | "grouped";
  readonly hasPedestrianData?: boolean;
  readonly formula?: FormulaDefinition;
  readonly groupingConfig?: GroupingConfig;
}

export interface ResolvedComposition {
  readonly isResolved: boolean;
  readonly recipe?: Recipe;
  readonly reason?: string;
  readonly strategy: "individual" | "adapted" | "native" | "incompatible";
}

export class LabRegistry {
  private readonly recipes = new Map<string, Recipe>();
  private readonly formulas = new Map<string, FormulaDefinition>();

  constructor() {
    this.initDefaults();
  }

  public registerRecipe(recipe: Recipe): void {
    if (this.recipes.has(recipe.id)) {
      throw new Error(`Receita com id "${recipe.id}" já está registrada.`);
    }
    this.recipes.set(recipe.id, recipe);
  }

  public getRecipe(id: string): Recipe | undefined {
    return this.recipes.get(id);
  }

  public listRecipes(): readonly Recipe[] {
    return Array.from(this.recipes.values());
  }

  public duplicateRecipe(sourceId: string, newId: string, overrides: Partial<Omit<Recipe, "id">>): Recipe {
    const source = this.recipes.get(sourceId);
    if (!source) {
      throw new Error(`Receita de origem "${sourceId}" não encontrada para duplicação.`);
    }
    if (this.recipes.has(newId)) {
      throw new Error(`Já existe uma receita registrada com o id "${newId}".`);
    }

    const duplicated = cloneRecipe(source, newId, overrides);
    this.recipes.set(newId, duplicated);
    return duplicated;
  }

  public registerFormula(formula: FormulaDefinition): void {
    if (this.formulas.has(formula.id)) {
      throw new Error(`Fórmula com id "${formula.id}" já está registrada.`);
    }
    this.formulas.set(formula.id, formula);
  }

  public getFormula(id: string): FormulaDefinition | undefined {
    return this.formulas.get(id);
  }

  public listFormulas(): readonly FormulaDefinition[] {
    return Array.from(this.formulas.values());
  }

  /**
   * Resolve a composição de uma receita para o modo operacional solicitado (Card 3).
   */
  public resolveComposition(recipeId: string, options: ResolveCompositionOptions): ResolvedComposition {
    const recipe = this.recipes.get(recipeId);
    if (!recipe) {
      return {
        isResolved: false,
        reason: `Receita "${recipeId}" não encontrada no registro.`,
        strategy: "incompatible",
      };
    }

    const formula = options.formula ?? recipe.objectiveFormula;
    const compat = checkRecipeCompatibility(recipe.capabilities, {
      requestedMode: options.requestedMode,
      objectiveFormula: formula,
      hasPedestrianData: options.hasPedestrianData,
    });

    if (!compat.isCompatible) {
      return {
        isResolved: false,
        reason: compat.reason,
        strategy: "incompatible",
      };
    }

    if (options.requestedMode === "grouped") {
      // Receitas históricas ou com grouping === 'none' recusam o selo de agrupamento
      if (recipe.capabilities.grouping === "none") {
        return {
          isResolved: false,
          reason: "Receita histórica/individual não suporta modo agrupado adaptado.",
          strategy: "incompatible",
        };
      }

      const stages: RecipeStageDescription[] = [];
      if (options.groupingConfig) {
        stages.push({
          stage: "grouping",
          strategy: options.groupingConfig.strategy ?? "pre-routing",
          parameters: options.groupingConfig as unknown as Record<string, unknown>,
        });
        stages.push({
          stage: "sequencing",
          strategy: recipe.id,
          parameters: recipe.parameters,
        });
      }

      const resolvedRecipe = cloneRecipe(recipe, `${recipe.id}-grouped`, {
        groupingMode: compat.strategy === "native" ? "native" : "adapted",
        stages: stages.length > 0 ? stages : recipe.stages,
      });

      return {
        isResolved: true,
        recipe: resolvedRecipe,
        strategy: compat.strategy,
      };
    }

    return {
      isResolved: true,
      recipe,
      strategy: "individual",
    };
  }

  private initDefaults(): void {
    // 1. Presets de fórmulas
    for (const f of ALL_CANONICAL_PRESETS) {
      this.formulas.set(f.id, f);
    }

    // 2. Receitas canônicas

    // 2.1 Baseline: Ordem original de importação
    this.recipes.set("imported-order-individual", {
      id: "imported-order-individual",
      name: "Ordem Original de Importação",
      shortName: "Ordem original",
      description: "Linha de base neutra que preserva a sequência original de importação do cenário.",
      revision: 1,
      capabilities: {
        ...DEFAULT_INDIVIDUAL_CAPABILITIES,
        optimizesObjective: false, // Baseline: mera preservação da ordem de importação
      },
      parameters: {},
      execute: (ctx: RecipeExecutionContext) => runImportedOrder(ctx),
    });

    // 2.2 Referência histórica recuperada da SPIKE-003
    this.recipes.set("spike003-individual-reference", {
      id: "spike003-individual-reference",
      name: "Referência SPIKE-003 (Histórica)",
      shortName: "SPIKE-003 hist.",
      description: "Heurística multi-start com NN, inserção e 2-opt recuperada fielmente da rodada histórica.",
      revision: 1,
      capabilities: {
        ...DEFAULT_INDIVIDUAL_CAPABILITIES,
        supportsFormulas: false, // Otimizava estritamente distância euclidiana da spike
        optimizesObjective: false, // Histórica: não otimiza a fórmula do laboratório
      },
      parameters: {},
      execute: (ctx: RecipeExecutionContext): RecipeExecutionResult => {
        const res = solveIndividualMultiStart(ctx.scenario.deliveries);
        const winnerSeq = res.winner ? res.winner.sequence : [];
        const decisionTrace =
          (ctx.captureDecisionTrace ?? true) && winnerSeq.length > 1
            ? generateSequenceDecisionTraces(winnerSeq, ctx.scenario.deliveries, ctx.matrix, "Sequência da melhor tentativa da SPIKE-003")
            : undefined;
        return {
          sequence: winnerSeq,
          operationsCount: res.allAttempts.reduce((acc, a) => acc + a.operationsEvaluated, 0),
          budgetExhausted: false,
          decisionTrace,
          diagnostics: ["Execução da referência histórica recuperada da SPIKE-003."],
        };
      },
    });

    // 2.3 Adaptador Lab da SPIKE-003
    this.recipes.set("spike003-individual-lab-v1", {
      id: "spike003-individual-lab-v1",
      name: "SPIKE-003 Adaptada para o Lab (v1)",
      shortName: "SPIKE-003",
      description: "Variante do algoritmo composto da SPIKE-003 adaptada para operar sobre a matriz viária dirigida.",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: (ctx: RecipeExecutionContext) => runSpikeIndividualLab(ctx),
    });

    // 2.4 Nearest Neighbor
    this.recipes.set("nearest-neighbor-road-v1", {
      id: "nearest-neighbor-road-v1",
      name: "Vizinho Mais Próximo (Nearest Neighbor)",
      shortName: "Vizinho",
      description: "Heurística construtora que seleciona iterativamente a entrega não visitada mais próxima.",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: { multiStart: false },
      execute: (ctx: RecipeExecutionContext) => runNearestNeighbor(ctx, { multiStart: false }),
    });

    // 2.5 Cheapest Insertion
    this.recipes.set("cheapest-insertion-road-v1", {
      id: "cheapest-insertion-road-v1",
      name: "Inserção Mais Econômica (Cheapest Insertion)",
      shortName: "Inserção",
      description: "Heurística construtora que insere cada entrega na posição de menor custo adicional na rota.",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: (ctx: RecipeExecutionContext) => runCheapestInsertion(ctx),
    });

    // 2.6 2-opt Dirigido (NN + 2-opt)
    this.recipes.set("two-opt-directed-v1", {
      id: "two-opt-directed-v1",
      name: "2-opt Dirigido (com Construtor NN)",
      shortName: "2-opt",
      description: "Constrói a rota via Nearest Neighbor e aplica busca local 2-opt com reavaliação dirigida.",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: (ctx: RecipeExecutionContext) => {
        const construct = runNearestNeighbor(ctx);
        const refine = runTwoOptDirected(construct.sequence, {
          ...ctx,
          budget: {
            ...ctx.budget,
            maxOperations: Math.max(0, (ctx.budget?.maxOperations ?? Infinity) - construct.operationsCount),
          },
        });
        return {
          sequence: refine.sequence,
          operationsCount: construct.operationsCount + refine.operationsCount,
          budgetExhausted: construct.budgetExhausted || refine.budgetExhausted,
          decisionTrace: refine.decisionTrace ?? construct.decisionTrace,
          diagnostics: [...construct.diagnostics, ...refine.diagnostics],
        };
      },
    });

    // 2.7 Relocate (NN + Relocate)
    this.recipes.set("relocate-v1", {
      id: "relocate-v1",
      name: "Relocate / Or-opt 1 (com Construtor NN)",
      shortName: "Relocate",
      description: "Constrói a rota via Nearest Neighbor e aplica busca local de realocação de entregas.",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
      execute: (ctx: RecipeExecutionContext) => {
        const construct = runNearestNeighbor(ctx);
        const refine = runRelocate(construct.sequence, {
          ...ctx,
          budget: {
            ...ctx.budget,
            maxOperations: Math.max(0, (ctx.budget?.maxOperations ?? Infinity) - construct.operationsCount),
          },
        });
        return {
          sequence: refine.sequence,
          operationsCount: construct.operationsCount + refine.operationsCount,
          budgetExhausted: construct.budgetExhausted || refine.budgetExhausted,
          decisionTrace: refine.decisionTrace ?? construct.decisionTrace,
          diagnostics: [...construct.diagnostics, ...refine.diagnostics],
        };
      },
    });

    // 2.8 Baseline Agrupada: Ordem Original de Importação (Paradas)
    this.recipes.set("imported-order-grouped", {
      id: "imported-order-grouped",
      name: "Ordem Original de Importação (Paradas)",
      shortName: "Ordem original",
      description: "Linha de base neutra sobre paradas que deriva a ordem pelo menor índice original de importação dos membros.",
      revision: 1,
      groupingMode: "adapted",
      capabilities: {
        ...ADAPTED_GROUPED_CAPABILITIES,
        optimizesObjective: false,
      },
      parameters: {},
      execute: (ctx: RecipeExecutionContext): RecipeExecutionResult => {
        const stops =
          ctx.stops ??
          ctx.scenario.deliveries.map((d) => ({
            id: d.id,
            anchor: d.roadProjection,
            deliveryIds: [d.id],
            packageCount: d.packages.length,
            kind: "singleton" as const,
            importedSequence: d.importedSequence,
          }));
        const objective = ctx.objectiveEvaluator ?? createEffectiveObjectiveEvaluator(ctx.formula);
        const res = runImportedStopsOrder({
          stops,
          matrix: ctx.matrix,
          endpoints: ctx.endpoints,
          objective,
          budget: ctx.budget,
          captureDecisionTrace: ctx.captureDecisionTrace,
          deliveries: ctx.scenario.deliveries,
        });
        return {
          sequence: res.stopSequence,
          operationsCount: res.operationsCount,
          budgetExhausted: res.budgetExhausted,
          decisionTrace: res.decisionTrace,
          diagnostics: res.diagnostics,
        };
      },
    });

    // 2.9 Nearest Neighbor sobre Paradas (com Objetivo Efetivo)
    this.recipes.set("nearest-neighbor-grouped-v1", {
      id: "nearest-neighbor-grouped-v1",
      name: "Vizinho Mais Próximo sobre Paradas",
      shortName: "Vizinho",
      description: "Heurística construtora sobre paradas orientada pelo objetivo efetivo da receita.",
      revision: 1,
      groupingMode: "adapted",
      capabilities: {
        ...ADAPTED_GROUPED_CAPABILITIES,
        optimizesObjective: true,
      },
      parameters: { multiStart: false },
      execute: (ctx: RecipeExecutionContext): RecipeExecutionResult => {
        const stops =
          ctx.stops ??
          ctx.scenario.deliveries.map((d) => ({
            id: d.id,
            anchor: d.roadProjection,
            deliveryIds: [d.id],
            packageCount: d.packages.length,
            kind: "singleton" as const,
            importedSequence: d.importedSequence,
          }));
        const objective = ctx.objectiveEvaluator ?? createEffectiveObjectiveEvaluator(ctx.formula);
        const res = runNearestNeighborStops(
          {
            stops,
            matrix: ctx.matrix,
            endpoints: ctx.endpoints,
            objective,
            budget: ctx.budget,
            captureDecisionTrace: ctx.captureDecisionTrace,
            deliveries: ctx.scenario.deliveries,
          },
          { multiStart: false }
        );
        return {
          sequence: res.stopSequence,
          operationsCount: res.operationsCount,
          budgetExhausted: res.budgetExhausted,
          decisionTrace: res.decisionTrace,
          diagnostics: res.diagnostics,
        };
      },
    });

    // 2.10 Cheapest Insertion sobre Paradas (com Objetivo Efetivo)
    this.recipes.set("cheapest-insertion-grouped-v1", {
      id: "cheapest-insertion-grouped-v1",
      name: "Inserção Mais Econômica sobre Paradas",
      shortName: "Inserção",
      description: "Heurística construtora de inserção sobre paradas minimizando o delta marginal do objetivo efetivo.",
      revision: 1,
      groupingMode: "adapted",
      capabilities: {
        ...ADAPTED_GROUPED_CAPABILITIES,
        optimizesObjective: true,
      },
      parameters: {},
      execute: (ctx: RecipeExecutionContext): RecipeExecutionResult => {
        const stops =
          ctx.stops ??
          ctx.scenario.deliveries.map((d) => ({
            id: d.id,
            anchor: d.roadProjection,
            deliveryIds: [d.id],
            packageCount: d.packages.length,
            kind: "singleton" as const,
            importedSequence: d.importedSequence,
          }));
        const objective = ctx.objectiveEvaluator ?? createEffectiveObjectiveEvaluator(ctx.formula);
        const res = runCheapestInsertionStops({
          stops,
          matrix: ctx.matrix,
          endpoints: ctx.endpoints,
          objective,
          budget: ctx.budget,
          captureDecisionTrace: ctx.captureDecisionTrace,
          deliveries: ctx.scenario.deliveries,
        });
        return {
          sequence: res.stopSequence,
          operationsCount: res.operationsCount,
          budgetExhausted: res.budgetExhausted,
          decisionTrace: res.decisionTrace,
          diagnostics: res.diagnostics,
        };
      },
    });

    // 2.11 2-opt Dirigido sobre Paradas (NN + 2-opt)
    this.recipes.set("two-opt-grouped-v1", {
      id: "two-opt-grouped-v1",
      name: "2-opt Dirigido sobre Paradas",
      shortName: "2-opt",
      description: "Constrói a rota via Nearest Neighbor e aplica busca local 2-opt dirigida com reavaliação de arcos invertidos sobre paradas.",
      revision: 1,
      groupingMode: "adapted",
      capabilities: {
        ...ADAPTED_GROUPED_CAPABILITIES,
        optimizesObjective: true,
      },
      parameters: {},
      execute: (ctx: RecipeExecutionContext): RecipeExecutionResult => {
        const stops =
          ctx.stops ??
          ctx.scenario.deliveries.map((d) => ({
            id: d.id,
            anchor: d.roadProjection,
            deliveryIds: [d.id],
            packageCount: d.packages.length,
            kind: "singleton" as const,
            importedSequence: d.importedSequence,
          }));
        const objective = ctx.objectiveEvaluator ?? createEffectiveObjectiveEvaluator(ctx.formula);
        const construct = runNearestNeighborStops(
          {
            stops,
            matrix: ctx.matrix,
            endpoints: ctx.endpoints,
            objective,
            budget: ctx.budget,
            captureDecisionTrace: false,
            deliveries: ctx.scenario.deliveries,
          },
          { multiStart: false }
        );
        const refine = runTwoOptStops(construct.stopSequence, {
          stops,
          matrix: ctx.matrix,
          endpoints: ctx.endpoints,
          objective,
          budget: {
            ...ctx.budget,
            maxOperations: Math.max(0, (ctx.budget?.maxOperations ?? Infinity) - construct.operationsCount),
          },
          captureDecisionTrace: ctx.captureDecisionTrace,
          deliveries: ctx.scenario.deliveries,
        });
        return {
          sequence: refine.sequence,
          operationsCount: construct.operationsCount + refine.operationsCount,
          budgetExhausted: construct.budgetExhausted || refine.budgetExhausted,
          decisionTrace: refine.decisionTrace,
          diagnostics: [...construct.diagnostics, ...refine.diagnostics],
        };
      },
    });

    // 2.12 Relocate sobre Paradas (NN + Relocate)
    this.recipes.set("relocate-grouped-v1", {
      id: "relocate-grouped-v1",
      name: "Relocate / Or-opt 1 sobre Paradas",
      shortName: "Relocate",
      description: "Constrói a rota via Nearest Neighbor e aplica busca local de realocação de paradas sem inversão viária.",
      revision: 1,
      groupingMode: "adapted",
      capabilities: {
        ...ADAPTED_GROUPED_CAPABILITIES,
        optimizesObjective: true,
      },
      parameters: {},
      execute: (ctx: RecipeExecutionContext): RecipeExecutionResult => {
        const stops =
          ctx.stops ??
          ctx.scenario.deliveries.map((d) => ({
            id: d.id,
            anchor: d.roadProjection,
            deliveryIds: [d.id],
            packageCount: d.packages.length,
            kind: "singleton" as const,
            importedSequence: d.importedSequence,
          }));
        const objective = ctx.objectiveEvaluator ?? createEffectiveObjectiveEvaluator(ctx.formula);
        const construct = runNearestNeighborStops(
          {
            stops,
            matrix: ctx.matrix,
            endpoints: ctx.endpoints,
            objective,
            budget: ctx.budget,
            captureDecisionTrace: false,
            deliveries: ctx.scenario.deliveries,
          },
          { multiStart: false }
        );
        const refine = runRelocateStops(construct.stopSequence, {
          stops,
          matrix: ctx.matrix,
          endpoints: ctx.endpoints,
          objective,
          budget: {
            ...ctx.budget,
            maxOperations: Math.max(0, (ctx.budget?.maxOperations ?? Infinity) - construct.operationsCount),
          },
          captureDecisionTrace: ctx.captureDecisionTrace,
          deliveries: ctx.scenario.deliveries,
        });
        return {
          sequence: refine.sequence,
          operationsCount: construct.operationsCount + refine.operationsCount,
          budgetExhausted: construct.budgetExhausted || refine.budgetExhausted,
          decisionTrace: refine.decisionTrace,
          diagnostics: [...construct.diagnostics, ...refine.diagnostics],
        };
      },
    });

    // 2.13 SPIKE Adaptada para Paradas (v1)
    this.recipes.set("spike-grouped-lab-v1", {
      id: "spike-grouped-lab-v1",
      name: "SPIKE Adaptada para Paradas (v1)",
      shortName: "SPIKE",
      description: "Heurística composta multi-start com NN, Relocate e 2-opt dirigida sobre paradas com objetivo efetivo.",
      revision: 1,
      groupingMode: "adapted",
      capabilities: {
        ...ADAPTED_GROUPED_CAPABILITIES,
        optimizesObjective: true,
      },
      parameters: { multiStartAttempts: 5 },
      execute: (ctx: RecipeExecutionContext): RecipeExecutionResult => {
        const stops =
          ctx.stops ??
          ctx.scenario.deliveries.map((d) => ({
            id: d.id,
            anchor: d.roadProjection,
            deliveryIds: [d.id],
            packageCount: d.packages.length,
            kind: "singleton" as const,
            importedSequence: d.importedSequence,
          }));
        const objective = ctx.objectiveEvaluator ?? createEffectiveObjectiveEvaluator(ctx.formula);
        const res = runSpikeGroupedLab(
          {
            stops,
            matrix: ctx.matrix,
            endpoints: ctx.endpoints,
            objective,
            budget: ctx.budget,
            captureDecisionTrace: ctx.captureDecisionTrace,
            deliveries: ctx.scenario.deliveries,
          },
          { multiStartAttempts: 5 }
        );
        return {
          sequence: res.sequence,
          operationsCount: res.operationsCount,
          budgetExhausted: res.budgetExhausted,
          decisionTrace: res.decisionTrace,
          diagnostics: res.diagnostics,
        };
      },
    });

    // 2.16 Google OR-Tools (Individual - TSP Aberto)
    this.recipes.set("ortools-individual-v1", {
      id: "ortools-individual-v1",
      name: "Google OR-Tools (Individual)",
      shortName: "OR-Tools",
      description: "Metaheurística Guided Local Search com busca combinatória global sobre a matriz dirigida de entregas.",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {
        costMetric: "duration",
        timeLimitSec: 10,
        firstSolutionStrategy: "PATH_CHEAPEST_ARC",
        localSearchMetaheuristic: "GUIDED_LOCAL_SEARCH",
      },
      execute(this: Recipe | void, ctx: RecipeExecutionContext) {
        const params = (this && "parameters" in this ? this.parameters : undefined) as OrtoolsRecipeParameters | undefined;
        return runOrtoolsIndividual(ctx, params);
      },
    });

    // 2.17 Google OR-Tools (Paradas Agrupadas)
    this.recipes.set("ortools-grouped-v1", {
      id: "ortools-grouped-v1",
      name: "Google OR-Tools (Paradas Agrupadas)",
      shortName: "OR-Tools",
      description: "Metaheurística Guided Local Search sobre âncoras veiculares de paradas com tempos de atendimento.",
      revision: 1,
      groupingMode: "adapted",
      capabilities: ADAPTED_GROUPED_CAPABILITIES,
      parameters: {
        costMetric: "duration",
        timeLimitSec: 10,
        firstSolutionStrategy: "PATH_CHEAPEST_ARC",
        localSearchMetaheuristic: "GUIDED_LOCAL_SEARCH",
      },
      execute(this: Recipe | void, ctx: RecipeExecutionContext) {
        const params = (this && "parameters" in this ? this.parameters : undefined) as OrtoolsRecipeParameters | undefined;
        return runOrtoolsGrouped(ctx, params);
      },
    });

    // Regras do operador deduzidas dos testes A e E (TASK-BG-082): forma as próprias paradas a partir dos
    // endereços crus, com a malha que o runner entrega.
    this.recipes.set("operator-route-anchors-v1", {
      id: "operator-route-anchors-v1",
      name: "Âncoras na Rota do Operador",
      shortName: "Rota do operador",
      description:
        "Âncora na rua que a rota já percorre, nunca dentro do cruzamento, a pé só até o próximo cruzamento da transversal; ordem livre e decisão pelo tempo de veículo, caminhada e paradas.",
      revision: 1,
      groupingMode: "native",
      capabilities: {
        ...NATIVE_GROUPED_CAPABILITIES,
        startPolicyKinds: ["free", "externalCoordinate"],
        endPolicyKinds: ["free", "externalCoordinate", "returnToOrigin"],
        pedestrianComponents: ["walking", "overhead"],
        formsOwnStops: true,
      },
      parameters: { ...DEFAULT_OPERATOR_ROUTE_ANCHORS_PARAMETERS },
      objectiveFormula: PRESET_MODELED_TIME,
      stages: [{ stage: "grouping", strategy: "operator-route-anchors", parameters: { ...DEFAULT_OPERATOR_ROUTE_ANCHORS_PARAMETERS } }],
      execute(this: Recipe | void, ctx: RecipeExecutionContext): Promise<RecipeExecutionResult> {
        const routing = ctx.routing;
        if (!routing?.graph) throw new Error("A receita Âncoras na Rota do Operador precisa da malha viária da rodada.");
        const parameters = (this && "parameters" in this ? this.parameters : undefined) as OperatorRouteAnchorsParameters | undefined;
        const budget = new BudgetController({ maxOperations: ctx.budget?.maxOperations, timeoutMs: ctx.budget?.timeoutMs, abortSignal: ctx.budget?.abortSignal });
        return runOperatorRouteAnchors({
          graph: routing.graph,
          scenario: ctx.scenario,
          endpoints: ctx.endpoints,
          roadProvider: routing.roadProvider,
          walkingProvider: routing.walkingProvider,
          assumptions: routing.assumptions,
          parameters,
          seed: ctx.seed,
          signal: ctx.budget?.abortSignal,
          solver: ctx.anchorSolver,
          onOperation: () => budget.consumeOperations(1),
        }).then((result) => ({
          sequence: result.sequence,
          stops: result.stops,
          operationsCount: result.operationsCount,
          budgetExhausted: result.budgetExhausted,
          diagnostics: result.diagnostics,
          warnings: result.warnings,
          travelSeconds: result.travelSeconds,
        }));
      },
    });
  }
}

/** Instância singleton padrão do registro */
export const defaultLabRegistry = new LabRegistry();
