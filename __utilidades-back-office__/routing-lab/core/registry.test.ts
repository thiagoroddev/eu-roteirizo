import { describe, expect, it } from "vitest";
import { defaultLabRegistry, LabRegistry } from "./registry";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { ADAPTED_GROUPED_CAPABILITIES } from "./capabilities";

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

  it("card 3 resolve adaptador somente quando a composição inteira suporta o modo", () => {
    const registry = new LabRegistry();

    // 1. Receita histórica (spike003-individual-reference) tem grouping: "none"
    const resHistoricalGrouped = registry.resolveComposition("spike003-individual-reference", {
      requestedMode: "grouped",
      hasPedestrianData: true,
    });
    expect(resHistoricalGrouped.isResolved).toBe(false);
    expect(resHistoricalGrouped.strategy).toBe("incompatible");
    expect(resHistoricalGrouped.reason).toContain("não suporta agrupamento");

    // 2. Registra uma receita experimental adaptada com suporte a agrupamento
    registry.registerRecipe({
      id: "nn-adapted-grouped",
      name: "NN Adaptado para Grupos",
      description: "Nearest Neighbor com adaptador de paradas",
      revision: 1,
      capabilities: ADAPTED_GROUPED_CAPABILITIES,
      groupingMode: "adapted",
      parameters: {},
      objectiveFormula: PRESET_MODELED_TIME,
      execute: () => ({
        sequence: [],
        operationsCount: 0,
        budgetExhausted: false,
        diagnostics: [],
      }),
    });

    // 2.1 Cenário completo: dados pedestres disponíveis e fórmula com caminhada -> APROVADO
    const resSuccess = registry.resolveComposition("nn-adapted-grouped", {
      requestedMode: "grouped",
      hasPedestrianData: true,
      formula: PRESET_MODELED_TIME,
    });
    expect(resSuccess.isResolved).toBe(true);
    expect(resSuccess.strategy).toBe("adapted");
    expect(resSuccess.recipe?.groupingMode).toBe("adapted");
    expect(resSuccess.recipe?.id).toBe("nn-adapted-grouped-grouped");

    // 2.2 Cenário com dados pedestres indisponíveis -> RECUSADO
    const resSemDados = registry.resolveComposition("nn-adapted-grouped", {
      requestedMode: "grouped",
      hasPedestrianData: false, // ausência de malha
      formula: PRESET_MODELED_TIME,
    });
    expect(resSemDados.isResolved).toBe(false);
    expect(resSemDados.strategy).toBe("incompatible");
    expect(resSemDados.reason).toContain("indisponíveis");

    // 2.3 Cenário com fórmula sem caminhada (PRESET_VEHICLE_DISTANCE) -> RECUSADO
    const resSemCaminhada = registry.resolveComposition("nn-adapted-grouped", {
      requestedMode: "grouped",
      hasPedestrianData: true,
      formula: PRESET_VEHICLE_DISTANCE,
    });
    expect(resSemCaminhada.isResolved).toBe(false);
    expect(resSemCaminhada.strategy).toBe("incompatible");
    expect(resSemCaminhada.reason).toContain("Caminhada omitida ou desativada no objetivo local");

    // 2.4 Modo individual sempre resolve com sucesso
    const resIndividual = registry.resolveComposition("nn-adapted-grouped", {
      requestedMode: "individual",
    });
    expect(resIndividual.isResolved).toBe(true);
    expect(resIndividual.strategy).toBe("individual");
  });

  it("referência histórica não aceita agrupamento que não executa", () => {
    const registry = new LabRegistry();
    const res = registry.resolveComposition("spike003-individual-reference", {
      requestedMode: "grouped",
      hasPedestrianData: true,
      formula: PRESET_MODELED_TIME,
    });
    expect(res.isResolved).toBe(false);
    expect(res.strategy).toBe("incompatible");
    expect(res.reason).toContain("não suporta");
  });
});
