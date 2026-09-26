import { describe, it, expect } from "vitest";
import { isValidWorkerRequest, isValidWorkerResponse, type LabWorkerRequest, type LabWorkerResponse } from "./workerProtocol";
import { createIndividualScenario } from "../core/scenario";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { LabRunManifest } from "../core/manifest";
import { ADAPTED_GROUPED_CAPABILITIES, DEFAULT_INDIVIDUAL_CAPABILITIES } from "../core/capabilities";

describe("browser/workerProtocol.ts - Protocolo Tipado de Mensagens", () => {
  const scenario = createIndividualScenario({
    id: "scen_1",
    title: "Teste",
    deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } }],
  });

  it("valida requisição START_RUN bem-formada", () => {
    const req: LabWorkerRequest = {
      type: "START_RUN",
      payload: {
        runId: "run_123",
        scenario,
        roadGraphFingerprint: "graph_123",
        recipeIds: ["imported-order-individual"],
        formula: PRESET_VEHICLE_DISTANCE,
      },
    };

    expect(isValidWorkerRequest(req)).toBe(true);
  });

  it("transporta fórmula por receita e avaliação comum separadas", () => {
    const localFormula = {
      id: "local-pedestrian-formula",
      name: "Objetivo Local Pedestre",
      description: "Minimiza caminhada local",
      unit: "meters" as const,
      revision: 1,
      terms: [{ metric: "walkStreetMeters", weight: 1.0, enabled: true }],
    };

    const req: LabWorkerRequest = {
      type: "START_RUN",
      payload: {
        runId: "run_multi_objective",
        scenario,
        roadGraphFingerprint: "graph_hash",
        formula: PRESET_VEHICLE_DISTANCE, // Avaliação comum global
        customRecipes: [
          {
            id: "custom-recipe-1",
            name: "Receita com Objetivo Pedestre Próprio",
            description: "Otimiza caminhada internamente",
            revision: 1,
            groupingMode: "adapted",
            capabilities: ADAPTED_GROUPED_CAPABILITIES,
            parameters: {},
            objectiveFormula: localFormula, // Fórmula própria da receita
          },
        ],
      },
    };

    expect(isValidWorkerRequest(req)).toBe(true);
    if (req.type === "START_RUN") {
      expect(req.payload.formula.id).toBe(PRESET_VEHICLE_DISTANCE.id);
      expect(req.payload.customRecipes?.[0].objectiveFormula?.id).toBe("local-pedestrian-formula");
      expect(req.payload.formula.id).not.toBe(req.payload.customRecipes?.[0].objectiveFormula?.id);
    }
  });

  it("transporta configuração personalizada completa", () => {
    const req: LabWorkerRequest = {
      type: "START_RUN",
      payload: {
        runId: "run_custom_config",
        scenario,
        roadGraphFingerprint: "graph_123",
        formula: PRESET_VEHICLE_DISTANCE,
        customRecipes: [
          {
            id: "custom-nn-parameterized",
            name: "NN Customizado",
            description: "NN com parâmetros alterados pela UI",
            revision: 2,
            templateId: "nearest-neighbor-road-v1",
            groupingMode: "none",
            capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
            parameters: {
              multiStart: true,
              maxRadiusCandidateMeters: 500,
              customHeuristicWeight: 1.75,
            },
            stages: [
              {
                stage: "sequencing",
                strategy: "nearest-neighbor",
                parameters: { multiStart: true },
              },
            ],
          },
        ],
      },
    };

    expect(isValidWorkerRequest(req)).toBe(true);
    if (req.type === "START_RUN") {
      const custom = req.payload.customRecipes?.[0];
      expect(custom?.templateId).toBe("nearest-neighbor-road-v1");
      expect(custom?.parameters.customHeuristicWeight).toBe(1.75);
      expect(custom?.stages?.[0].stage).toBe("sequencing");
    }
  });

  it("valida requisições CANCEL_RUN e REEVALUATE_RUN", () => {
    const cancelReq: LabWorkerRequest = {
      type: "CANCEL_RUN",
      payload: { runId: "run_123", reason: "Usuário clicou em cancelar" },
    };
    expect(isValidWorkerRequest(cancelReq)).toBe(true);

    const reevaluateReq: LabWorkerRequest = {
      type: "REEVALUATE_RUN",
      payload: {
        manifest: {} as unknown as LabRunManifest,
        newFormula: PRESET_VEHICLE_DISTANCE,
      },
    };
    expect(isValidWorkerRequest(reevaluateReq)).toBe(true);
  });

  it("rejeita requisições malformadas ou tipos desconhecidos", () => {
    expect(isValidWorkerRequest(null)).toBe(false);
    expect(isValidWorkerRequest({})).toBe(false);
    expect(isValidWorkerRequest({ type: "UNKNOWN", payload: {} })).toBe(false);
    expect(isValidWorkerRequest({ type: "START_RUN" })).toBe(false);
  });

  it("valida respostas do worker bem-formadas", () => {
    const resStarted: LabWorkerResponse = { type: "RUN_STARTED", runId: "run_1" };
    expect(isValidWorkerResponse(resStarted)).toBe(true);

    const resProgress: LabWorkerResponse = {
      type: "PROGRESS",
      progress: {
        runId: "run_1",
        recipeId: "rec_1",
        currentRecipeIndex: 1,
        totalRecipes: 2,
        operationsUsed: 10,
        percentComplete: 50,
      },
    };
    expect(isValidWorkerResponse(resProgress)).toBe(true);

    const resError: LabWorkerResponse = { type: "ERROR", error: "Falha na malha" };
    expect(isValidWorkerResponse(resError)).toBe(true);

    expect(isValidWorkerResponse(null)).toBe(false);
    expect(isValidWorkerResponse({ type: "INVALID_RES" })).toBe(false);
  });
});
