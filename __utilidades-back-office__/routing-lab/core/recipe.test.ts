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
});
