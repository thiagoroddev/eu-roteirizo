import { describe, expect, it } from "vitest";
import { DEFAULT_INDIVIDUAL_CAPABILITIES } from "./capabilities";
import { cloneRecipe, type Recipe } from "./recipe";
import type { FormulaDefinition } from "../formulas/definition";

describe("core/recipe.ts - Isolamento Estrito de Receitas e Fórmulas de Objetivo", () => {
  const baseFormula: FormulaDefinition = {
    id: "formula-template-1",
    revision: 1,
    name: "Tempo e Caminhada Balanceados",
    description: "Template compartilhado de fórmula",
    unit: "seconds",
    role: "local_objective",
    terms: [
      { metric: "vehicleTravelSeconds", weight: 1.0, enabled: true },
      { metric: "walkingSeconds", weight: 1.5, enabled: true },
      { metric: "serviceSeconds", weight: 1.0, enabled: true },
    ],
  };

  const templateRecipe: Recipe = {
    id: "recipe-template-A",
    name: "Receita Template A",
    description: "Template base",
    revision: 1,
    capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
    parameters: { maxIterations: 100 },
    objectiveFormula: baseFormula,
    execute: () => ({
      sequence: [],
      operationsCount: 0,
      budgetExhausted: false,
      diagnostics: [],
    }),
  };

  it("alterar fórmula de A preserva B e template", () => {
    // 1. Clona A para criar B
    const recipeB = cloneRecipe(templateRecipe, "recipe-B", {
      name: "Receita Personalizada B",
    });

    expect(recipeB.id).toBe("recipe-B");
    expect(recipeB.templateId).toBe("recipe-template-A");
    expect(recipeB.objectiveFormula).toBeDefined();

    // 2. Modifica a fórmula de B (muda peso de walkingSeconds e desativa serviceSeconds)
    const formulaB = recipeB.objectiveFormula as FormulaDefinition;
    const modifiedTermsB = formulaB.terms.map((t) => {
      if (t.metric === "walkingSeconds") {
        return { ...t, weight: 3.0 };
      }
      if (t.metric === "serviceSeconds") {
        return { ...t, enabled: false };
      }
      return t;
    });

    const updatedRecipeB: Recipe = {
      ...recipeB,
      objectiveFormula: {
        ...formulaB,
        terms: modifiedTermsB,
      },
    };

    // 3. Clona A para criar uma receita C independente
    const recipeC = cloneRecipe(templateRecipe, "recipe-C", {
      name: "Receita Personalizada C",
    });

    // 4. Verificações de isolamento estrito:
    // A) O template original A permanece 100% intacto
    expect(templateRecipe.objectiveFormula?.terms[1].weight).toBe(1.5);
    expect(templateRecipe.objectiveFormula?.terms[1].enabled).toBe(true);
    expect(templateRecipe.objectiveFormula?.terms[2].enabled).toBe(true);

    // B) A receita B reflete suas edições locais
    expect(updatedRecipeB.objectiveFormula?.terms[1].weight).toBe(3.0);
    expect(updatedRecipeB.objectiveFormula?.terms[2].enabled).toBe(false);

    // C) A receita C preservou os valores originais do template e não recebeu as mutações de B
    expect(recipeC.objectiveFormula?.terms[1].weight).toBe(1.5);
    expect(recipeC.objectiveFormula?.terms[1].enabled).toBe(true);
    expect(recipeC.objectiveFormula?.terms[2].enabled).toBe(true);
  });

  it("variantes mantêm configurações independentes e snapshot completo", () => {
    const adaptedTemplate: Recipe = {
      id: "recipe-adapted-template",
      name: "Template Adaptado de Agrupamento",
      description: "Pipeline composto com agrupador e sequenciador",
      revision: 1,
      capabilities: {
        ...DEFAULT_INDIVIDUAL_CAPABILITIES,
        grouping: "adapted",
        supportsPedestrianCost: true,
      },
      groupingMode: "adapted",
      stages: [
        { stage: "grouping", strategy: "pre-routing-radius", parameters: { radiusMeters: 250 } },
        { stage: "sequencing", strategy: "nearest-neighbor-stops" },
      ],
      parameters: { searchRadiusMeters: 250, maxWalkingMeters: 400 },
      objectiveFormula: baseFormula,
      execute: () => ({
        sequence: [],
        operationsCount: 0,
        budgetExhausted: false,
        diagnostics: [],
      }),
    };

    // 1. Clona gerando a variante V1 com novo raio e alteração nos estágios
    const variantV1 = cloneRecipe(adaptedTemplate, "variant-v1", {
      name: "Variante V1 (Raio 150m)",
      parameters: { searchRadiusMeters: 150, maxWalkingMeters: 250 },
      stages: [
        { stage: "grouping", strategy: "pre-routing-radius", parameters: { radiusMeters: 150 } },
        { stage: "sequencing", strategy: "cheapest-insertion-stops" },
      ],
    });

    // 2. Clona gerando a variante V2 com outro raio
    const variantV2 = cloneRecipe(adaptedTemplate, "variant-v2", {
      name: "Variante V2 (Raio 350m)",
      parameters: { searchRadiusMeters: 350, maxWalkingMeters: 500 },
    });

    // 3. Verifica isolamento entre V1, V2 e o template
    expect(adaptedTemplate.parameters.searchRadiusMeters).toBe(250);
    expect(adaptedTemplate.stages?.[0].parameters?.radiusMeters).toBe(250);
    expect(adaptedTemplate.stages?.[1].strategy).toBe("nearest-neighbor-stops");

    expect(variantV1.parameters.searchRadiusMeters).toBe(150);
    expect(variantV1.stages?.[0].parameters?.radiusMeters).toBe(150);
    expect(variantV1.stages?.[1].strategy).toBe("cheapest-insertion-stops");

    expect(variantV2.parameters.searchRadiusMeters).toBe(350);
    expect(variantV2.stages?.[0].parameters?.radiusMeters).toBe(250); // preservou o estágio do template

    // 4. Gera snapshots serializáveis de V1 e V2
    const snapshotV1 = cloneRecipe(variantV1, "snapshot-check");
    expect(snapshotV1.templateId).toBe("recipe-adapted-template");
    expect(snapshotV1.groupingMode).toBe("adapted");

    const jsonV1 = JSON.parse(JSON.stringify(variantV1));
    expect(jsonV1.execute).toBeUndefined(); // funções não são serializadas em JSON
    expect(jsonV1.stages).toHaveLength(2);
    expect(jsonV1.groupingMode).toBe("adapted");
    expect(jsonV1.parameters.searchRadiusMeters).toBe(150);
  });
});
