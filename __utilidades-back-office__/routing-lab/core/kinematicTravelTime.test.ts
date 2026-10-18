import { describe, expect, it } from "vitest";
import type { RouteLeg, TimeBreakdown } from "./types";
import { calculateKinematicMovement, compareKinematicLeg, equivalentConstantSpeedKmh, REFERENCE_MOTORCYCLE_PROFILE } from "./kinematicTravelTime";

const breakdown = (): TimeBreakdown => ({
  travel: { count: 1, seconds: 19 },
  signals: { count: 1, seconds: 15 },
  straight: { count: 0, seconds: 0 },
  rightTurns: { count: 0, seconds: 0 },
  leftTurns: { count: 0, seconds: 0 },
  uTurns: { count: 0, seconds: 0 },
  protections: { count: 4, seconds: 1000 },
});

const leg = (): RouteLeg => ({
  fromDeliveryId: "a",
  toDeliveryId: "b",
  vehicleDistanceMeters: 262,
  vehicleDurationSeconds: 34,
  vehiclePathCoordinates: [
    { lat: -22.98, lng: -43.2 },
    { lat: -22.981, lng: -43.201 },
  ],
  walkDistanceMeters: 0,
  status: "connected",
  streetNames: ["Rua de teste"],
  timeBreakdown: breakdown(),
  timeEvents: [{ kind: "signal", seconds: 15, atMeters: 162, atSeconds: 12, position: { lat: -22.98, lng: -43.2 } }],
});

describe("kinematicTravelTime", () => {
  it.each([
    [100, 13.166666667],
    [200, 22.166666667],
  ])("calcula aceleração, cruzeiro e frenagem em %s m", (distance, expected) => {
    const result = calculateKinematicMovement(distance)!;
    expect(result.movementSeconds).toBeCloseTo(expected, 7);
    expect(result.acceleration.distanceMeters).toBeCloseTo(30.86419753, 7);
    expect(result.braking.distanceMeters).toBeCloseTo(15.432098765, 7);
    expect(result.acceleration.distanceMeters + result.cruise.distanceMeters + result.braking.distanceMeters).toBeCloseTo(distance, 9);
    expect(result.peakSpeedKmh).toBeCloseTo(40);
    expect(result.movementSeconds).toBeGreaterThan(distance / (40 / 3.6));
  });

  it("mantém parcelas de movimento e eventos separadas no caso de 262 m", () => {
    const result = compareKinematicLeg(leg())!;
    expect(result.motorMovementSeconds).toBe(19);
    expect(result.motorEquivalentSpeedKmh).toBeCloseTo(49.642105263, 7);
    expect(result.movement.movementSeconds).toBeCloseTo(27.746666667, 7);
    expect(result.eventPenaltySeconds).toBe(15);
    expect(result.totalSeconds).toBeCloseTo(42.746666667, 7);
    expect(result.equivalentSpeedKmh).toBeCloseTo(33.993272465, 6);
  });

  it("soma todos os eventos uma vez, ignora proteções e não duplica a linha do tempo", () => {
    const input = leg();
    const result = compareKinematicLeg({
      ...input,
      timeBreakdown: { ...breakdown(), straight: { count: 1, seconds: 1 }, rightTurns: { count: 1, seconds: 2 }, leftTurns: { count: 1, seconds: 3 }, uTurns: { count: 1, seconds: 4 } },
      timeEvents: [{ ...input.timeEvents![0], seconds: 999 }],
    })!;
    expect(result.eventPenaltySeconds).toBe(25);
    expect(result.totalSeconds).toBeCloseTo(52.746666667, 7);
    expect(result.motorEquivalentSpeedKmh).toBeCloseTo(49.642105263, 7);
    expect(result.equivalentSpeedKmh).toBeCloseTo(33.993272465, 6);
  });

  it("trata trecho curto e fronteira sem inventar cruzeiro", () => {
    const short = calculateKinematicMovement(10)!;
    expect(short.cruise.durationSeconds).toBe(0);
    expect(short.cruise.distanceMeters).toBe(0);
    expect(short.peakSpeedKmh).toBeCloseTo(18.590320062, 7);
    expect(short.movementSeconds).toBeCloseTo(3.872983346, 7);
    const boundary = calculateKinematicMovement(46.2962962962963)!;
    expect(boundary.cruise.distanceMeters).toBeCloseTo(0, 10);
    expect(boundary.movementSeconds).toBeCloseTo(8.333333333, 7);
  });

  it("define o caso de distância zero sem divisão indefinida", () => {
    const result = calculateKinematicMovement(0)!;
    expect(result.movementSeconds).toBe(0);
    expect(result.peakSpeedKmh).toBe(0);
    expect(equivalentConstantSpeedKmh(0, 0)).toBeNull();
    expect(equivalentConstantSpeedKmh(100, 0)).toBeNull();
    expect(equivalentConstantSpeedKmh(100, Infinity)).toBeNull();
  });

  it.each([-1, NaN, Infinity])("recusa distância inválida %s", (distance) => {
    expect(calculateKinematicMovement(distance)).toBeNull();
  });

  it.each([
    { ...REFERENCE_MOTORCYCLE_PROFILE, maxSpeedKmh: 0 },
    { ...REFERENCE_MOTORCYCLE_PROFILE, accelerationMps2: -1 },
    { ...REFERENCE_MOTORCYCLE_PROFILE, brakingMps2: NaN },
  ])("recusa parâmetros que não descrevem aceleração e frenagem positivas", (profile) => {
    expect(calculateKinematicMovement(100, profile)).toBeNull();
  });

  it("não transforma breakdown ausente ou inválido em zero", () => {
    const without = compareKinematicLeg({ ...leg(), timeBreakdown: undefined })!;
    expect(without.movement.movementSeconds).toBeGreaterThan(0);
    expect(without.motorEquivalentSpeedKmh).toBeNull();
    expect(without.eventPenaltySeconds).toBeNull();
    expect(without.totalSeconds).toBeNull();
    const invalid = compareKinematicLeg({ ...leg(), timeBreakdown: { ...breakdown(), signals: { count: 1, seconds: NaN } } })!;
    expect(invalid.totalSeconds).toBeNull();
    expect(invalid.motorEquivalentSpeedKmh).toBeCloseTo(49.642105263, 7);
    const noMovement = compareKinematicLeg({ ...leg(), timeBreakdown: { ...breakdown(), travel: { count: 1, seconds: 0 } } })!;
    expect(noMovement.motorEquivalentSpeedKmh).toBeNull();
  });

  it("preserva os zeros explícitos do Valhalla e não calcula caminho desconectado", () => {
    const result = compareKinematicLeg({ ...leg(), timeBreakdown: { ...breakdown(), source: "valhalla", signals: { count: 1, seconds: 0 } } })!;
    expect(result.eventPenaltySeconds).toBe(0);
    expect(result.totalSeconds).toBe(result.movement.movementSeconds);
    expect(compareKinematicLeg({ ...leg(), status: "missing" })).toBeNull();
  });

  it("é derivado e não altera distância, previsão, parcelas ou eventos recebidos", () => {
    const input = leg();
    const before = structuredClone(input);
    compareKinematicLeg(input);
    expect(input).toEqual(before);
  });
});
