import { describe, expect, it } from "vitest";
import { explainRun } from "./explain";
import type { LabRunManifest } from "../core/manifest";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";

describe("explain.ts - Explicabilidade algorítmica para IA", () => {
  const mockManifest: LabRunManifest = {
    runId: "run_test_explain",
    createdAt: new Date().toISOString(),
    scenarioFingerprint: "fingerprint_test",
    scenarioName: "Cenário de Teste Explicabilidade",
    deliveryCount: 3,
    packageCount: 3,
    roadGraphFingerprint: "synthetic_test",
    endpoints: { start: { kind: "free" }, end: { kind: "free" } },
    formula: PRESET_VEHICLE_DISTANCE,
    status: "completed",
    commonPreparationMs: 10,
    totalDurationMs: 50,
    attempts: [
      {
        attemptId: "run_test_explain_nn",
        recipeId: "nearest-neighbor-road-v1",
        recipeName: "Vizinho Mais Próximo",
        recipeVersion: "1.0.0",
        status: "completed",
        routeSequence: ["d1", "d2", "d3"],
        operationsUsed: 3,
        stepsUsed: 2,
        durationMs: 5,
        decisionTrace: [
          {
            stepIndex: 1,
            fromDeliveryId: "d1",
            chosenDeliveryId: "d2",
            rationale: "Partindo de d1. Escolheu d2 (100m).",
            cumulativeDistanceMeters: 100,
            cumulativeDurationSeconds: 20,
            candidatesEvaluated: [
              {
                deliveryId: "d2",
                pointId: "Ponto 2",
                distanceMeters: 100,
                cost: 100,
                chosen: true,
                rank: 1,
                deltaMeters: 0,
                reason: "Menor distância",
              },
              {
                deliveryId: "d3",
                pointId: "Ponto 3",
                distanceMeters: 450,
                cost: 450,
                chosen: false,
                rank: 2,
                deltaMeters: 350,
                reason: "+350m",
              },
            ],
          },
          {
            stepIndex: 2,
            fromDeliveryId: "d2",
            chosenDeliveryId: "d3",
            rationale: "Partindo de d2. Escolheu d3 (200m).",
            cumulativeDistanceMeters: 300,
            cumulativeDurationSeconds: 60,
            candidatesEvaluated: [
              {
                deliveryId: "d3",
                pointId: "Ponto 3",
                distanceMeters: 200,
                cost: 200,
                chosen: true,
                rank: 1,
                deltaMeters: 0,
              },
            ],
          },
        ],
      },
    ],
  };

  it("produz resumo tabular markdown de todos os passos para IA", () => {
    const res = explainRun({ manifest: mockManifest });
    expect(res.runId).toBe("run_test_explain");
    expect(res.stepsCount).toBe(2);
    expect(res.summaryMarkdown).toContain("Passo | Origem -> Destino | Distância");
    expect(res.summaryMarkdown).toContain("1 | d1 ➔ d2 | 100m | 2 opções");
    expect(res.summaryMarkdown).toContain("2 | d2 ➔ d3 | 200m | 1 opções");
  });

  it("extrai detalhes de um passo específico com candidatos avaliados", () => {
    const res = explainRun({ manifest: mockManifest, stepIndex: 1 });
    expect(res.stepDetail).toBeDefined();
    expect(res.stepDetail?.stepIndex).toBe(1);
    expect(res.stepDetail?.candidatesEvaluated).toHaveLength(2);
    expect(res.stepDetail?.candidatesEvaluated[0].chosen).toBe(true);
    expect(res.stepDetail?.candidatesEvaluated[1].chosen).toBe(false);
    expect(res.stepDetail?.candidatesEvaluated[1].deltaMeters).toBe(350);
  });
});
