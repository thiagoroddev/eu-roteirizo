import { describe, it, expect } from "vitest";
import { executeLabRun, type LabAttemptProgress } from "./runner";
import { createIndividualScenario } from "./scenario";
import { LabRegistry } from "./registry";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { RoadRoutingProvider, RoadRouteSegment } from "../providers/localRoadProvider";
import type { Coordinate } from "./types";
import type { Recipe } from "./recipe";
import { DEFAULT_INDIVIDUAL_CAPABILITIES } from "./capabilities";

// Provedor sintético simples baseado em distância euclidiana/manhattan
const createMockRoadProvider = (): RoadRoutingProvider => ({
  findRoute(from: Coordinate, to: Coordinate): RoadRouteSegment {
    const dLat = Math.abs(from.lat - to.lat);
    const dLng = Math.abs(from.lng - to.lng);
    const dist = Math.round((dLat + dLng) * 111_000);
    return {
      distanceMeters: dist,
      durationSeconds: Math.round(dist / 6.94), // ~25 km/h
      path: [from, to],
      streetNames: ["Rua Teste"],
      isConnected: true,
    };
  },
});

describe("core/runner.ts - Executor Sequencial Repetível do Laboratório", () => {
  const registry = new LabRegistry();
  const roadProvider = createMockRoadProvider();

  const scenario = createIndividualScenario({
    id: "scen_test",
    title: "Cenário de Teste",
    deliveries: [
      { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } },
      { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 } },
      { pointId: "p3", coordinate: { lat: -22.97, lng: -43.21 } },
    ],
  });

  it("executa coorte de receitas com métricas, scores e callbacks de progresso", async () => {
    const recipes = [registry.getRecipe("imported-order-individual")!, registry.getRecipe("nearest-neighbor-road-v1")!];

    const progressUpdates: LabAttemptProgress[] = [];
    const completedAttempts: string[] = [];

    const manifest = await executeLabRun({
      runId: "run_multi_001",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes,
      formula: PRESET_VEHICLE_DISTANCE,
      onAttemptProgress: (p) => progressUpdates.push(p),
      onAttemptComplete: (a) => completedAttempts.push(a.recipeId),
    });

    expect(manifest.runId).toBe("run_multi_001");
    expect(manifest.status).toBe("completed");
    expect(manifest.attempts).toHaveLength(2);

    expect(manifest.attempts[0].recipeId).toBe("imported-order-individual");
    expect(manifest.attempts[0].status).toBe("completed");
    expect(manifest.attempts[0].score).toBeGreaterThan(0);
    expect(manifest.attempts[0].routeSequence).toBeDefined();

    expect(manifest.attempts[1].recipeId).toBe("nearest-neighbor-road-v1");
    expect(manifest.attempts[1].status).toBe("completed");
    expect(manifest.attempts[1].score).toBeGreaterThan(0);

    expect(progressUpdates.length).toBeGreaterThanOrEqual(2);
    expect(completedAttempts).toEqual(["imported-order-individual", "nearest-neighbor-road-v1"]);
  });

  it("cancelamento cooperativo preserva tentativas concluídas e marca tentativa/rodada como cancelled", async () => {
    const controller = new AbortController();

    // Primeira receita roda normal, antes da segunda cancelamos
    const recipes = [registry.getRecipe("imported-order-individual")!, registry.getRecipe("nearest-neighbor-road-v1")!];

    let count = 0;
    const manifest = await executeLabRun({
      runId: "run_cancel_001",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes,
      formula: PRESET_VEHICLE_DISTANCE,
      budget: {
        abortSignal: controller.signal,
      },
      onAttemptComplete: () => {
        count++;
        if (count === 1) {
          controller.abort("Cancelamento solicitado no teste.");
        }
      },
    });

    expect(manifest.status).toBe("cancelled");
    expect(manifest.attempts).toHaveLength(2);
    expect(manifest.attempts[0].status).toBe("completed");
    expect(manifest.attempts[1].status).toBe("cancelled");
    expect(manifest.attempts[1].error).toContain("Cancelamento");
  });

  it("marca receita que requer agrupamento como incompatible sem interromper as outras", async () => {
    const incompatibleRecipe: Recipe = {
      id: "grouped-recipe-mock",
      name: "Receita Agrupada",
      description: "Requer agrupamento inicial",
      revision: 1,
      capabilities: {
        ...DEFAULT_INDIVIDUAL_CAPABILITIES,
        grouping: "beforeRouting" as unknown as "none", // Simula capacidade incompatível
      },
      parameters: {},
      execute: () => {
        throw new Error("Não deve ser executado");
      },
    };

    const recipes = [incompatibleRecipe, registry.getRecipe("imported-order-individual")!];

    const manifest = await executeLabRun({
      runId: "run_incompatible_001",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes,
      formula: PRESET_VEHICLE_DISTANCE,
    });

    expect(manifest.status).toBe("completed");
    expect(manifest.attempts).toHaveLength(2);
    expect(manifest.attempts[0].status).toBe("incompatible");
    expect(manifest.attempts[0].error).toContain("agrupamento");
    expect(manifest.attempts[1].status).toBe("completed");
  });

  it("marca tentativa com erro de validação de endpoints como failed", async () => {
    const manifest = await executeLabRun({
      runId: "run_invalid_endpoints",
      scenario,
      roadProvider,
      roadGraphFingerprint: "graph_hash_123",
      recipes: [registry.getRecipe("imported-order-individual")!],
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints: {
        start: { kind: "fixedDelivery", deliveryId: "inexistente_999" },
        end: { kind: "free" },
      },
    });

    expect(manifest.status).toBe("failed");
    expect(manifest.attempts).toHaveLength(0);
  });
});
