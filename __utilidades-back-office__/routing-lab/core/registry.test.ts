import { describe, expect, it } from "vitest";
import { defaultLabRegistry, LabRegistry } from "./registry";
import type { RecipeExecutionContext } from "./recipe";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { ADAPTED_GROUPED_CAPABILITIES } from "./capabilities";

describe("registry.ts - Catálogo Central de Receitas e Fórmulas", () => {
  it("inicializa com todas as receitas canônicas esperadas", () => {
    const recipes = defaultLabRegistry.listRecipes();
    expect(recipes.length).toBeGreaterThanOrEqual(13);

    const ids = recipes.map((r) => r.id);
    expect(ids).toContain("imported-order-individual");
    expect(ids).toContain("spike003-individual-reference");
    expect(ids).toContain("spike003-individual-lab-v1");
    expect(ids).toContain("nearest-neighbor-road-v1");
    expect(ids).toContain("cheapest-insertion-road-v1");
    expect(ids).toContain("two-opt-directed-v1");
    expect(ids).toContain("relocate-v1");
    expect(ids).toContain("imported-order-grouped");
    expect(ids).toContain("nearest-neighbor-grouped-v1");
    expect(ids).toContain("cheapest-insertion-grouped-v1");
    expect(ids).toContain("two-opt-grouped-v1");
    expect(ids).toContain("relocate-grouped-v1");
    expect(ids).toContain("spike-grouped-lab-v1");
  });

  it("todas as receitas individuais declaram explicitamente grouping: 'none'", () => {
    const individualRecipes = defaultLabRegistry.listRecipes().filter((r) => r.groupingMode !== "adapted" && r.groupingMode !== "native");
    expect(individualRecipes.length).toBeGreaterThanOrEqual(7);
    for (const recipe of individualRecipes) {
      expect(recipe.capabilities.grouping).toBe("none");
    }
  });

  it("receitas agrupadas canônicas declaram explicitamente grouping: 'adapted'", () => {
    const groupedRecipes = defaultLabRegistry.listRecipes().filter((r) => r.groupingMode === "adapted");
    expect(groupedRecipes.length).toBeGreaterThanOrEqual(6);
    for (const recipe of groupedRecipes) {
      expect(recipe.capabilities.grouping).toBe("adapted");
    }
  });

  it("registra operator-route-anchors-v1 como nativa", () => {
    const recipe = defaultLabRegistry.getRecipe("operator-route-anchors-v1")!;
    expect(recipe).toBeDefined();
    expect(recipe.groupingMode).toBe("native");
    expect(recipe.capabilities.grouping).toBe("native");
    expect(recipe.capabilities.formsOwnStops).toBe(true);
    expect(recipe.objectiveFormula?.id).toBe(PRESET_MODELED_TIME.id);
    expect(defaultLabRegistry.resolveComposition(recipe.id, { requestedMode: "individual" }).isResolved).toBe(true);
    expect(() => recipe.execute({ scenario: { deliveries: [] } } as unknown as RecipeExecutionContext)).toThrow(/malha/);
  });

  it("inicializa com os 5 presets de fórmulas canônicas", () => {
    const formulas = defaultLabRegistry.listFormulas();
    expect(formulas).toHaveLength(5);

    const ids = formulas.map((f) => f.id);
    expect(ids).toContain("preset-vehicle-distance");
    expect(ids).toContain("preset-total-distance");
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

    // Receitas que formam as próprias paradas precisam da malha que só o runner entrega (TASK-BG-082).
    const recipes = defaultLabRegistry.listRecipes().filter((r) => !r.id.startsWith("ortools-") && !r.capabilities.formsOwnStops);
    for (const r of recipes) {
      const res = r.execute(ctx) as import("./recipe").RecipeExecutionResult;
      expect(res.sequence.length).toBe(4);
      expect(res.decisionTrace).toBeDefined();
      expect(res.decisionTrace!.length).toBe(3); // 4 paradas = 3 passos
    }
  });

  it("receitas OR-Tools estão registradas e executam de forma assíncrona com fallback gracioso", async () => {
    const ortoolsInd = defaultLabRegistry.getRecipe("ortools-individual-v1")!;
    const ortoolsGrp = defaultLabRegistry.getRecipe("ortools-grouped-v1")!;
    expect(ortoolsInd).toBeDefined();
    expect(ortoolsGrp).toBeDefined();
    expect(ortoolsInd.capabilities.grouping).toBe("none");
    expect(ortoolsGrp.capabilities.grouping).toBe("adapted");
    expect(ortoolsInd.parameters).toEqual({
      costMetric: "duration",
      timeLimitSec: 10,
      firstSolutionStrategy: "PATH_CHEAPEST_ARC",
      localSearchMetaheuristic: "GUIDED_LOCAL_SEARCH",
    });

    const ctx = {
      scenario: {
        id: "sc-test",
        revision: 1,
        title: "Test",
        importedAt: new Date().toISOString(),
        deliveries: [],
        endpoints: { start: { kind: "free" as const }, end: { kind: "free" as const } },
      },
      matrix: {
        points: [],
        durations: [],
        distances: [],
        getDistance: () => 0,
        getDuration: () => 0,
        isConnected: () => true,
        getAllEntries: () => new Map(),
      },
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints: { start: { kind: "free" as const }, end: { kind: "free" as const } },
    };

    const res = await ortoolsInd.execute(ctx as unknown as RecipeExecutionContext);
    expect(res).toBeDefined();
    expect(res.sequence).toEqual([]);
    expect(Array.isArray(res.diagnostics)).toBe(true);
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

    // 2.4 Receita de paradas é rejeitada no modo individual por exclusividade
    const resGroupedInIndividual = registry.resolveComposition("nn-adapted-grouped", {
      requestedMode: "individual",
    });
    expect(resGroupedInIndividual.isResolved).toBe(false);
    expect(resGroupedInIndividual.strategy).toBe("incompatible");

    // 2.5 Modo individual resolve com sucesso para receitas individuais
    const resIndividual = registry.resolveComposition("imported-order-individual", {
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

  it("distingue busca com fórmula de mera reavaliação", () => {
    // 1. Receitas de mera reavaliação ou baseline não otimizam ativamente o objetivo
    const importedIndiv = defaultLabRegistry.getRecipe("imported-order-individual");
    expect(importedIndiv).toBeDefined();
    expect(importedIndiv?.capabilities.optimizesObjective).toBe(false);

    const importedGrouped = defaultLabRegistry.getRecipe("imported-order-grouped");
    expect(importedGrouped).toBeDefined();
    expect(importedGrouped?.capabilities.optimizesObjective).toBe(false);

    const spikeHistorical = defaultLabRegistry.getRecipe("spike003-individual-reference");
    expect(spikeHistorical).toBeDefined();
    expect(spikeHistorical?.capabilities.optimizesObjective).toBe(false);

    // 2. Receitas heurísticas canônicas de busca ativa declaram otimização de objetivo
    const nnRoad = defaultLabRegistry.getRecipe("nearest-neighbor-road-v1");
    expect(nnRoad?.capabilities.optimizesObjective).toBe(true);

    const ciRoad = defaultLabRegistry.getRecipe("cheapest-insertion-road-v1");
    expect(ciRoad?.capabilities.optimizesObjective).toBe(true);

    const nnGrouped = defaultLabRegistry.getRecipe("nearest-neighbor-grouped-v1");
    expect(nnGrouped?.capabilities.optimizesObjective).toBe(true);

    const ciGrouped = defaultLabRegistry.getRecipe("cheapest-insertion-grouped-v1");
    expect(ciGrouped?.capabilities.optimizesObjective).toBe(true);

    const twoOpt = defaultLabRegistry.getRecipe("two-opt-directed-v1");
    expect(twoOpt?.capabilities.optimizesObjective).toBe(true);

    const relocate = defaultLabRegistry.getRecipe("relocate-v1");
    expect(relocate?.capabilities.optimizesObjective).toBe(true);

    const twoOptGrouped = defaultLabRegistry.getRecipe("two-opt-grouped-v1");
    expect(twoOptGrouped?.capabilities.optimizesObjective).toBe(true);

    const relocateGrouped = defaultLabRegistry.getRecipe("relocate-grouped-v1");
    expect(relocateGrouped?.capabilities.optimizesObjective).toBe(true);

    const spikeGrouped = defaultLabRegistry.getRecipe("spike-grouped-lab-v1");
    expect(spikeGrouped?.capabilities.optimizesObjective).toBe(true);
  });
});
