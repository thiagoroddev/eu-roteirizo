import { describe, expect, it } from "vitest";
import { defaultLabRegistry, LabRegistry } from "./registry";

describe("registry.ts - Catálogo Central de Receitas e Fórmulas", () => {
  it("inicializa com todas as receitas canônicas esperadas", () => {
    const recipes = defaultLabRegistry.listRecipes();
    expect(recipes.length).toBeGreaterThanOrEqual(7);

    const ids = recipes.map((r) => r.id);
    expect(ids).toContain("imported-order-individual");
    expect(ids).toContain("spike003-individual-reference");
    expect(ids).toContain("spike003-individual-lab-v1");
    expect(ids).toContain("nearest-neighbor-road-v1");
    expect(ids).toContain("cheapest-insertion-road-v1");
    expect(ids).toContain("two-opt-directed-v1");
    expect(ids).toContain("relocate-v1");
  });

  it("todas as receitas individuais declaram explicitamente grouping: 'none'", () => {
    const recipes = defaultLabRegistry.listRecipes();
    for (const recipe of recipes) {
      expect(recipe.capabilities.grouping).toBe("none");
    }
  });

  it("inicializa com os 4 presets de fórmulas canônicas", () => {
    const formulas = defaultLabRegistry.listFormulas();
    expect(formulas).toHaveLength(4);

    const ids = formulas.map((f) => f.id);
    expect(ids).toContain("preset-vehicle-distance");
    expect(ids).toContain("preset-modeled-time");
    expect(ids).toContain("preset-spike003-hypothesis");
    expect(ids).toContain("preset-balanced-time");
  });

  it("duplica uma receita com novos parâmetros e incrementa a revisão", () => {
    const customRegistry = new LabRegistry();
    const duplicated = customRegistry.duplicateRecipe("nearest-neighbor-road-v1", "nn-custom-multistart", {
      name: "NN com Multi-Start Forçado",
      parameters: { multiStart: true },
    });

    expect(duplicated.id).toBe("nn-custom-multistart");
    expect(duplicated.name).toBe("NN com Multi-Start Forçado");
    expect(duplicated.revision).toBe(2);
    expect(duplicated.parameters.multiStart).toBe(true);
    expect(customRegistry.getRecipe("nn-custom-multistart")).toBeDefined();
  });

  it("rejeita duplicação com id já existente", () => {
    const customRegistry = new LabRegistry();
    expect(() => customRegistry.duplicateRecipe("nearest-neighbor-road-v1", "two-opt-directed-v1", {})).toThrow('Já existe uma receita registrada com o id "two-opt-directed-v1"');
  });
});
