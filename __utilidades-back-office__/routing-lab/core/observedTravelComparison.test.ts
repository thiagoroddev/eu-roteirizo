import { describe, expect, it } from "vitest";
import type { LabRunAttempt } from "./manifest";
import { addObservedTravelSample } from "./observedTravelTime";
import { compareObservedTravelLeg, summarizeObservedTravelCalibration } from "./observedTravelComparison";
import type { ObservedTravelPath, RouteLeg } from "./types";

const makeLeg = (fromDeliveryId: string | null, toDeliveryId: string | null, coordinates: RouteLeg["vehiclePathCoordinates"], durationSeconds: number): RouteLeg => ({
  fromDeliveryId,
  toDeliveryId,
  vehiclePathCoordinates: coordinates,
  vehicleDistanceMeters: 100,
  vehicleDurationSeconds: durationSeconds,
  walkDistanceMeters: 0,
  status: "connected",
  streetNames: ["Rua de teste"],
  evidence: { source: "network", category: "network", providerId: "fixture", isNetworkProven: true, isCoincident: false },
});

const firstLeg = makeLeg(
  "a",
  "b",
  [
    { lat: -22.98, lng: -43.2 },
    { lat: -22.979, lng: -43.199 },
  ],
  30
);
const secondLeg = makeLeg(
  "b",
  "c",
  [
    { lat: -22.979, lng: -43.199 },
    { lat: -22.978, lng: -43.198 },
  ],
  40
);

const addSample = (
  paths: readonly ObservedTravelPath[] | undefined,
  leg: RouteLeg,
  measurementId: string,
  durationSeconds: number,
  vehicleProfile?: string,
  conditionsNotes?: string
): ObservedTravelPath[] =>
  addObservedTravelSample(paths, leg, {
    measurementId,
    durationSeconds,
    observedAt: "2026-10-18T12:00:00.000Z",
    followedDisplayedPath: true,
    ...(vehicleProfile === undefined ? {} : { vehicleProfile }),
    ...(conditionsNotes === undefined ? {} : { conditionsNotes }),
  });

const makeAttempt = (attemptId: string, legs: readonly RouteLeg[], status: LabRunAttempt["status"] = "completed", comparisonRole: LabRunAttempt["comparisonRole"] = "candidate"): LabRunAttempt => ({
  attemptId,
  recipeId: attemptId,
  recipeName: attemptId,
  recipeVersion: "1",
  status,
  comparisonRole,
  operationsUsed: 0,
  stepsUsed: 0,
  durationMs: 0,
  legs,
});

describe("core/observedTravelComparison", () => {
  it("exige identidade dirigida completa, conectividade e prova de rede", () => {
    const paths = addSample(undefined, firstLeg, "obs-a", 36, "Honda CG 160", "Pista seca");

    expect(compareObservedTravelLeg(firstLeg, paths)?.fingerprint).toBe(paths[0]?.fingerprint);
    expect(compareObservedTravelLeg({ ...firstLeg, vehiclePathCoordinates: [...firstLeg.vehiclePathCoordinates].reverse() }, paths)).toBeNull();
    expect(
      compareObservedTravelLeg(
        {
          ...firstLeg,
          vehiclePathCoordinates: [
            { lat: -22.98, lng: -43.2 },
            { lat: -22.977, lng: -43.197 },
          ],
        },
        paths
      )
    ).toBeNull();
    expect(compareObservedTravelLeg({ ...firstLeg, fromDeliveryId: "other" }, paths)).toBeNull();
    expect(compareObservedTravelLeg({ ...firstLeg, evidence: { ...firstLeg.evidence!, isNetworkProven: false } }, paths)).toBeNull();
    expect(compareObservedTravelLeg({ ...firstLeg, status: "missing" }, paths)).toBeNull();
  });

  it("resume min, mediana, max e erro com sinal por perfil e condições", () => {
    let paths = addSample(undefined, firstLeg, "obs-1", 30, "Honda CG 160", "Pista seca");
    paths = addSample(paths, firstLeg, "obs-2", 40, " Honda CG 160 ", " Pista seca ");
    paths = addSample(paths, firstLeg, "obs-3", 60, "Honda CG 160", "Chuva");
    paths = addSample(paths, firstLeg, "obs-4", 80);

    const comparison = compareObservedTravelLeg(firstLeg, paths);
    expect(comparison?.cohorts).toHaveLength(3);

    const dry = comparison?.cohorts.find((cohort) => cohort.vehicleProfile === "Honda CG 160" && cohort.conditionsNotes === "Pista seca");
    expect(dry).toMatchObject({
      sampleCount: 2,
      minimumSeconds: 30,
      medianSeconds: 35,
      maximumSeconds: 40,
      signedErrorSeconds: -5,
      absoluteErrorSeconds: 5,
    });
    expect(dry?.signedErrorPercent).toBeCloseTo(-100 / 7);
    expect(dry?.absoluteErrorPercent).toBeCloseTo(100 / 7);
    expect(comparison?.cohorts.some((cohort) => cohort.conditionsNotes === "Chuva" && cohort.sampleCount === 1)).toBe(true);
    expect(comparison?.cohorts.some((cohort) => cohort.vehicleProfile === undefined && cohort.conditionsNotes === undefined)).toBe(true);
  });

  it("não agrega com uma geometria e calcula MAE/MAPE com duas geometrias distintas", () => {
    let paths = addSample(undefined, firstLeg, "obs-a", 30, "CG 160", "seco");
    paths = addSample(paths, secondLeg, "obs-b", 50, "CG 160", "seco");
    const predictedFirstLeg = { ...firstLeg, vehicleDurationSeconds: 20 };
    const oneGeometry = summarizeObservedTravelCalibration([makeAttempt("one", [predictedFirstLeg])], paths);
    expect(oneGeometry.attempts[0]?.cohorts[0]).toMatchObject({
      geometryCount: 1,
      meanAbsoluteErrorSeconds: null,
      meanAbsolutePercentageError: null,
    });

    const summary = summarizeObservedTravelCalibration([makeAttempt("two", [predictedFirstLeg, secondLeg])], paths);
    expect(summary.attempts).toHaveLength(1);
    expect(summary.attempts[0]).toMatchObject({ totalLegCount: 2, matchedLegCount: 2 });
    expect(summary.attempts[0]?.cohorts[0]?.geometryCount).toBe(2);
    expect(summary.attempts[0]?.cohorts[0]?.meanAbsoluteErrorSeconds).toBe(10);
    expect(summary.attempts[0]?.cohorts[0]?.meanAbsolutePercentageError).toBeCloseTo((100 / 3 + 20) / 2);
  });

  it("ignora referência humana, tentativa incompleta e leg duplicada no agregado", () => {
    const paths = addSample(undefined, firstLeg, "obs-a", 30, "CG 160", "seco");
    const attempts = [
      makeAttempt("candidate", [firstLeg, firstLeg]),
      makeAttempt("reference", [firstLeg, secondLeg], "completed", "reference"),
      makeAttempt("failed", [firstLeg, secondLeg], "failed"),
    ];

    const summary = summarizeObservedTravelCalibration(attempts, paths);
    expect(summary.attempts.map((attempt) => attempt.attemptId)).toEqual(["candidate"]);
    expect(summary.attempts[0]?.totalLegCount).toBe(2);
    expect(summary.attempts[0]?.matchedLegCount).toBe(2);
    expect(summary.attempts[0]?.cohorts[0]?.geometryCount).toBe(1);
    expect(summary.attempts[0]?.cohorts[0]?.meanAbsoluteErrorSeconds).toBeNull();
  });
});
