import { describe, it, expect } from "vitest";
import { isValidWorkerRequest, isValidWorkerResponse, type LabWorkerRequest, type LabWorkerResponse } from "./workerProtocol";
import { createIndividualScenario } from "../core/scenario";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { LabRunManifest } from "../core/manifest";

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
