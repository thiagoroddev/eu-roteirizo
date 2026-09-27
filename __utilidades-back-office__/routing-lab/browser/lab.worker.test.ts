import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { handleWorkerMessage, setPostMessageForTest } from "./lab.worker";
import type { LabWorkerRequest, LabWorkerResponse } from "./workerProtocol";
import { createIndividualScenario } from "../core/scenario";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { RecipeSnapshot } from "../core/recipe";
import { DEFAULT_INDIVIDUAL_CAPABILITIES } from "../core/capabilities";

describe("browser/lab.worker.ts - Web Worker do Laboratório", () => {
  const responses: LabWorkerResponse[] = [];

  beforeEach(() => {
    responses.length = 0;
    setPostMessageForTest((res) => responses.push(res));
  });

  afterEach(() => {
    setPostMessageForTest(null);
  });

  // Critério 6: despacho usa parâmetros recebidos em vez do preset do registry
  it("despacho usa parâmetros recebidos em vez do preset do registry", async () => {
    const scenario = createIndividualScenario({
      id: "scen_worker_params",
      title: "Cenário de Teste Worker",
      deliveries: [
        { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }] },
        { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "k2" }] },
      ],
    });

    const customSnapshot: RecipeSnapshot = {
      id: "nearest-neighbor-road-v1-custom",
      templateId: "nearest-neighbor-road-v1",
      name: "NN Customizado do Usuário",
      description: "Receita com override de parâmetros da bancada",
      revision: 2,
      groupingMode: "none",
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {
        multiStart: true,
        candidateLimit: 42,
        customOverriddenWeight: 9.99,
      },
    };

    const request: LabWorkerRequest = {
      type: "START_RUN",
      payload: {
        runId: "run_worker_custom_params",
        scenario,
        roadGraphFingerprint: "hash_test",
        customRecipes: [customSnapshot],
        formula: PRESET_VEHICLE_DISTANCE,
      },
    };

    await handleWorkerMessage(request);

    // O worker deve ter iniciado e completado a rodada
    const runStarted = responses.find((r) => r.type === "RUN_STARTED");
    const completed = responses.find((r) => r.type === "RUN_COMPLETED");

    expect(runStarted).toBeDefined();
    expect(completed).toBeDefined();

    if (completed && completed.type === "RUN_COMPLETED") {
      expect(completed.manifest.attempts).toHaveLength(1);
      const attempt = completed.manifest.attempts[0];
      expect(attempt.recipeId).toBe("nearest-neighbor-road-v1-custom");
      expect(attempt.recipeName).toBe("NN Customizado do Usuário");
      expect(attempt.status).toBe("completed");

      // Comprova que os parâmetros customizados recebidos foram preservados e utilizados
      expect(attempt.recipeSnapshot?.parameters.candidateLimit).toBe(42);
      expect(attempt.recipeSnapshot?.parameters.customOverriddenWeight).toBe(9.99);
      expect(attempt.recipeSnapshot?.parameters.multiStart).toBe(true);
    }
  });

  it("emite RUN_CANCELLED quando rodada é cancelada cooperativamente", async () => {
    const scenario = createIndividualScenario({
      id: "scen_worker_cancel",
      title: "Cenário Cancelamento",
      deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }] }],
    });

    const abortController = new AbortController();
    abortController.abort("Cancelamento antecipado de teste");

    const request: LabWorkerRequest = {
      type: "START_RUN",
      payload: {
        runId: "run_worker_cancel_test",
        scenario,
        roadGraphFingerprint: "hash_test",
        recipeIds: ["nearest-neighbor-road-v1"],
        formula: PRESET_VEHICLE_DISTANCE,
        budget: {
          abortSignal: abortController.signal,
        },
      },
    };

    await handleWorkerMessage(request);

    const cancelled = responses.find((r) => r.type === "RUN_CANCELLED");
    expect(cancelled).toBeDefined();
    if (cancelled && cancelled.type === "RUN_CANCELLED") {
      expect(cancelled.manifest.status).toBe("cancelled");
      expect(cancelled.manifest.winningAttemptId).toBeNull();
    }
  });

  it("ignora receitas customizadas que não foram selecionadas em recipeIds", async () => {
    const scenario = createIndividualScenario({
      id: "scen_worker_filter",
      title: "Cenário Filtro",
      deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }] }],
    });

    const custom1: RecipeSnapshot = {
      id: "custom-selected",
      templateId: "nearest-neighbor-road-v1",
      name: "Custom Selecionada",
      description: "Deve rodar",
      revision: 1,
      groupingMode: "none",
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
    };

    const custom2: RecipeSnapshot = {
      id: "custom-unselected",
      templateId: "nearest-neighbor-road-v1",
      name: "Custom Desmarcada",
      description: "Não deve rodar",
      revision: 1,
      groupingMode: "none",
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {},
    };

    const request: LabWorkerRequest = {
      type: "START_RUN",
      payload: {
        runId: "run_worker_filter_test",
        scenario,
        roadGraphFingerprint: "hash_test",
        customRecipes: [custom1, custom2],
        recipeIds: ["custom-selected"], // Apenas custom1 está selecionada!
        formula: PRESET_VEHICLE_DISTANCE,
      },
    };

    await handleWorkerMessage(request);

    const completed = responses.find((r) => r.type === "RUN_COMPLETED");
    expect(completed).toBeDefined();
    if (completed && completed.type === "RUN_COMPLETED") {
      // Deve ter executado estritamente 1 receita (apenas a selecionada)
      expect(completed.manifest.attempts).toHaveLength(1);
      expect(completed.manifest.attempts[0].recipeId).toBe("custom-selected");
    }
  });
});
