import { describe, expect, it } from "vitest";
import { categorizeAttempt, groupAttemptsByCategory, computeTradeOffDossier } from "./categorization";
import type { LabRunAttempt } from "./manifest";

describe("core/categorization.ts - Categorização e Dossiê de Trade-off", () => {
  const attemptReference: LabRunAttempt = {
    comparisonRole: "reference",
    executionMode: "individual",
    comparisonContext: {
      version: 1,
      runId: "run",
      protocolFingerprint: "same",
      formulaFingerprint: "formula",
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["del_1", "del_2", "del_3", "del_4", "del_5"],
    legs: [
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehiclePathCoordinates: [],
        vehicleDistanceMeters: 1,
        vehicleDurationSeconds: 1,
        walkDistanceMeters: 0,
        status: "connected",
        streetNames: [],
        evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
      },
    ],
    attemptId: "att_ref",
    recipeId: "imported-order-individual",
    recipeName: "Ordem Original",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 1000,
    durationMs: 20,
    operationsUsed: 10,
    stepsUsed: 5,
    metrics: {
      vehicleDistanceMeters: 5000,
      vehicleTravelSeconds: 600,
      walkStreetMeters: 0,
      estimatedAccessMeters: 0,
      walkingSeconds: 0,
      serviceSeconds: 300,
      stopOverheadSeconds: 150,
      stopCount: 5,
      deliveryCount: 5,
      packageCount: 5,
      waitSeconds: 0,
      totalModeledTimeSeconds: 1050,
    },
  };

  const attemptNN: LabRunAttempt = {
    comparisonRole: "candidate",
    executionMode: "individual",
    comparisonContext: {
      version: 1,
      runId: "run",
      protocolFingerprint: "same",
      formulaFingerprint: "formula",
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["del_1", "del_2", "del_3", "del_4", "del_5"],
    legs: [
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehiclePathCoordinates: [],
        vehicleDistanceMeters: 1,
        vehicleDurationSeconds: 1,
        walkDistanceMeters: 0,
        status: "connected",
        streetNames: [],
        evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
      },
    ],
    attemptId: "att_nn",
    recipeId: "nearest-neighbor-road-v1",
    recipeName: "Vizinho Mais Próximo",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 800,
    durationMs: 30,
    operationsUsed: 25,
    stepsUsed: 5,
    metrics: {
      vehicleDistanceMeters: 4000,
      vehicleTravelSeconds: 480,
      walkStreetMeters: 0,
      estimatedAccessMeters: 0,
      walkingSeconds: 0,
      serviceSeconds: 300,
      stopOverheadSeconds: 150,
      stopCount: 5,
      deliveryCount: 5,
      packageCount: 5,
      waitSeconds: 0,
      totalModeledTimeSeconds: 930,
    },
  };

  const attemptGrouped: LabRunAttempt = {
    comparisonRole: "candidate",
    executionMode: "grouped",
    comparisonContext: {
      version: 1,
      runId: "run",
      protocolFingerprint: "same",
      formulaFingerprint: "formula",
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["stop_1", "stop_2"],
    legs: [
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehiclePathCoordinates: [],
        vehicleDistanceMeters: 1,
        vehicleDurationSeconds: 1,
        walkDistanceMeters: 0,
        status: "connected",
        streetNames: [],
        evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
      },
    ],
    attemptId: "att_grouped",
    recipeId: "two-opt-stops-adapted-v1",
    recipeName: "2-Opt Agrupado",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 650,
    durationMs: 50,
    operationsUsed: 80,
    stepsUsed: 5,
    stopMetrics: [
      {
        stopId: "stop_1",
        walkStreetMeters: 400,
        estimatedAccessMeters: 0,
        totalWalkMeters: 400,
        walkingSeconds: 240,
        serviceSeconds: 300,
        overheadSeconds: 60,
        totalStopSeconds: 600,
        deliveryCount: 5,
        packageCount: 5,
        deliveryUnitCount: 5,
        walkSegments: [
          {
            distanceMeters: 400,
            durationSeconds: 240,
            path: [],
            streetNames: [],
            isConnected: true,
            evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
          },
        ],
      },
    ],
    stops: [
      {
        id: "stop_1",
        anchor: { position: { lat: -23.55, lng: -46.63 } },
        deliveryIds: ["del_1", "del_2"],
        packageCount: 2,
        kind: "grouped",
      },
      {
        id: "stop_2",
        anchor: { position: { lat: -23.56, lng: -46.64 } },
        deliveryIds: ["del_3", "del_4", "del_5"],
        packageCount: 3,
        kind: "grouped",
      },
    ],
    metrics: {
      vehicleDistanceMeters: 2500,
      vehicleTravelSeconds: 300,
      walkStreetMeters: 400,
      estimatedAccessMeters: 0,
      walkingSeconds: 240,
      serviceSeconds: 300,
      stopOverheadSeconds: 60,
      stopCount: 2,
      deliveryCount: 5,
      packageCount: 5,
      waitSeconds: 0,
      totalModeledTimeSeconds: 900,
    },
  };

  it("explicit role and executed mode", () => {
    expect(categorizeAttempt({ ...attemptNN, recipeId: "human-baseline-reference" })).toBe("individual");
    expect(categorizeAttempt({ ...attemptNN, stops: attemptGrouped.stops })).toBe("individual");
    expect(computeTradeOffDossier([{ ...attemptNN, comparisonContext: undefined }]).bestIndividual).toBeNull();
    expect(computeTradeOffDossier([attemptNN, { ...attemptGrouped, comparisonContext: { ...attemptGrouped.comparisonContext!, protocolFingerprint: "other" } }]).winnerCategory).toBeNull();
  });

  it("categorizeAttempt classifica corretamente individual, grouped e reference", () => {
    expect(categorizeAttempt(attemptReference)).toBe("reference");
    expect(categorizeAttempt({ ...attemptReference, recipeId: "imported-order-grouped", recipeName: "Ordem Original de Importação (Paradas)" })).toBe("reference");
    expect(categorizeAttempt(attemptNN)).toBe("individual");
    expect(categorizeAttempt(attemptGrouped)).toBe("grouped");
  });

  it("groupAttemptsByCategory separa listas por categoria", () => {
    const grouped = groupAttemptsByCategory([attemptReference, attemptNN, attemptGrouped]);
    expect(grouped.reference).toHaveLength(1);
    expect(grouped.individual).toHaveLength(1);
    expect(grouped.grouped).toHaveLength(1);
  });

  it("computeTradeOffDossier calcula deltas de quilometragem, caminhada, paradas e veredito", () => {
    const dossier = computeTradeOffDossier([attemptReference, attemptNN, attemptGrouped]);

    expect(dossier.bestIndividual?.attemptId).toBe("att_nn");
    expect(dossier.bestGrouped?.attemptId).toBe("att_grouped");

    // Economia veicular: 2500 - 4000 = -1500m (-37.5%)
    expect(dossier.vehicleDistanceDeltaMeters).toBe(-1500);
    expect(dossier.vehicleDistanceDeltaPercent).toBeCloseTo(-37.5, 1);

    // Caminhada adicional: 400m e 240s
    expect(dossier.walkingDistanceDeltaMeters).toBe(400);
    expect(dossier.walkingTimeDeltaSeconds).toBe(240);

    // Redução de paradas: de 5 para 2 = 3 paradas a menos (60%)
    expect(dossier.stopCountReduction).toBe(3);
    expect(dossier.stopCountReductionPercent).toBeCloseTo(60, 1);

    // Veredito: Agrupada venceu (score 650 < 800)
    expect(dossier.winnerCategory).toBe("grouped");
    expect(dossier.verdictExplanation).toContain("O agrupamento multimodal venceu");
  });

  it("computeTradeOffDossier avisa com clareza quando falta alguma categoria", () => {
    const dossierOnlyInd = computeTradeOffDossier([attemptNN]);
    expect(dossierOnlyInd.winnerCategory).toBeNull();
    expect(dossierOnlyInd.verdictExplanation).toContain("Execute ao menos uma receita agrupada");
  });
});
