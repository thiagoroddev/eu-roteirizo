import { describe, expect, it } from "vitest";
import { defaultLabRegistry, LabRegistry } from "./registry";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";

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

  it("todas as receitas canônicas executam e geram decisionTrace", () => {
    const d1 = {
      id: "D1",
      pointId: "1",
      coordinate: { lat: -23.55, lng: -46.63 },
      roadProjection: { position: { lat: -23.55, lng: -46.63 } },
      estimatedAccessMeters: 0,
      importedSequence: 1,
      packages: [],
    };
    const d2 = {
      id: "D2",
      pointId: "2",
      coordinate: { lat: -23.551, lng: -46.631 },
      roadProjection: { position: { lat: -23.551, lng: -46.631 } },
      estimatedAccessMeters: 0,
      importedSequence: 2,
      packages: [],
    };
    const d3 = {
      id: "D3",
      pointId: "3",
      coordinate: { lat: -23.552, lng: -46.632 },
      roadProjection: { position: { lat: -23.552, lng: -46.632 } },
      estimatedAccessMeters: 0,
      importedSequence: 3,
      packages: [],
    };
    const d4 = {
      id: "D4",
      pointId: "4",
      coordinate: { lat: -23.553, lng: -46.633 },
      roadProjection: { position: { lat: -23.553, lng: -46.633 } },
      estimatedAccessMeters: 0,
      importedSequence: 4,
      packages: [],
    };
    const deliveries = [d1, d2, d3, d4];

    const matrix = {
      pointIds: ["D1", "D2", "D3", "D4"],
      size: 4,
      getEntry: () => ({
        fromId: "D1",
        toId: "D2",
        distanceMeters: 200,
        durationSeconds: 30,
        isConnected: true,
        path: [],
        streetNames: [],
      }),
      getDistance: () => 200,
      getDuration: () => 30,
      isConnected: () => true,
      getAllEntries: () => new Map(),
    };

    const ctx = {
      scenario: {
        id: "sc-test",
        revision: 1,
        title: "Test",
        importedAt: new Date().toISOString(),
        deliveries,
        importedOrder: ["D1", "D2", "D3", "D4"],
        endpoints: { start: { kind: "free" as const }, end: { kind: "free" as const } },
      },
      matrix,
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints: { start: { kind: "free" as const }, end: { kind: "free" as const } },
      captureDecisionTrace: true,
    };

    const recipes = defaultLabRegistry.listRecipes();
    for (const r of recipes) {
      const res = r.execute(ctx);
      expect(res.sequence.length).toBe(4);
      expect(res.decisionTrace).toBeDefined();
      expect(res.decisionTrace!.length).toBe(3); // 4 paradas = 3 passos
    }
  });
});
