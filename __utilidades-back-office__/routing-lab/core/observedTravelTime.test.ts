import { describe, expect, it } from "vitest";
import { createIndividualScenario } from "./scenario";
import { computeScenarioFingerprint } from "./manifest";
import { addObservedTravelSample, fingerprintObservedTravelPath, type ObservedTravelSampleInput } from "./observedTravelTime";
import type { RouteLeg } from "./types";

const networkLeg: RouteLeg = {
  fromDeliveryId: null,
  toDeliveryId: "del_b",
  vehiclePathCoordinates: [
    { lat: -22.98, lng: -43.2 },
    { lat: -22.979, lng: -43.199 },
    { lat: -22.978, lng: -43.198 },
  ],
  vehicleDistanceMeters: 420,
  vehicleDurationSeconds: 68,
  walkDistanceMeters: 0,
  status: "connected",
  streetNames: ["Rua A"],
  evidence: { source: "network", category: "network", providerId: "test-network", isNetworkProven: true, isCoincident: false },
};

const sample = (measurementId: string, durationSeconds: number): ObservedTravelSampleInput => ({
  measurementId,
  durationSeconds,
  observedAt: "2026-10-18T12:00:00.000Z",
  followedDisplayedPath: true,
});

describe("core/observedTravelTime.ts", () => {
  it("valida duração positiva e metadados opcionais", () => {
    const withOptionalMetadata = addObservedTravelSample([], networkLeg, {
      ...sample("measurement-1", 31.75),
      vehicleProfile: "Honda CG 160; piloto 70 kg",
      conditionsNotes: "Pista seca, parada planejada",
    });

    expect(withOptionalMetadata[0].samples[0]).toMatchObject({
      durationSeconds: 31.75,
      vehicleProfile: "Honda CG 160; piloto 70 kg",
      conditionsNotes: "Pista seca, parada planejada",
      followedDisplayedPath: true,
    });
    for (const durationSeconds of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => addObservedTravelSample([], networkLeg, sample(`bad-${durationSeconds}`, durationSeconds))).toThrow(/duração/i);
    }
  });

  it("agrupa somente a mesma geometria dirigida", () => {
    const first = addObservedTravelSample([], networkLeg, sample("measurement-1", 30));
    const samePath = addObservedTravelSample(first, networkLeg, sample("measurement-2", 32));
    const reverseLeg: RouteLeg = {
      ...networkLeg,
      fromDeliveryId: "del_b",
      toDeliveryId: null,
      vehiclePathCoordinates: [...networkLeg.vehiclePathCoordinates].reverse(),
    };
    const reversePath = addObservedTravelSample(samePath, reverseLeg, sample("measurement-3", 35));
    const detourLeg: RouteLeg = {
      ...networkLeg,
      vehiclePathCoordinates: [networkLeg.vehiclePathCoordinates[0], { lat: -22.9785, lng: -43.2 }, networkLeg.vehiclePathCoordinates.at(-1)!],
    };
    const differentGeometry = addObservedTravelSample(reversePath, detourLeg, sample("measurement-4", 40));

    expect(samePath).toHaveLength(1);
    expect(samePath[0].samples).toHaveLength(2);
    expect(reversePath).toHaveLength(2);
    expect(differentGeometry).toHaveLength(3);
    expect(fingerprintObservedTravelPath(networkLeg.vehiclePathCoordinates)).not.toBe(fingerprintObservedTravelPath(reverseLeg.vehiclePathCoordinates));
  });

  it("mantém o fingerprint do cenário ao alterar observações", () => {
    const scenario = createIndividualScenario({
      id: "observed-fingerprint",
      title: "Observed fingerprint",
      deliveries: [
        { pointId: "a", coordinate: { lat: -22.98, lng: -43.2 } },
        { pointId: "b", coordinate: { lat: -22.978, lng: -43.198 } },
      ],
    });
    const before = computeScenarioFingerprint(scenario);
    const observedTravelPaths = addObservedTravelSample([], networkLeg, sample("measurement-1", 32));
    const after = computeScenarioFingerprint({ ...scenario, observedTravelPaths });

    expect(after).toBe(before);
  });
});
