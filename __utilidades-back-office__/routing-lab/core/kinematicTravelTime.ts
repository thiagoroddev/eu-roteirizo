import type { RouteLeg } from "./types";

export interface KinematicProfile {
  readonly maxSpeedKmh: number;
  readonly accelerationMps2: number;
  readonly brakingMps2: number;
}

/** Reference assumptions, not measured performance of a specific motorcycle. */
export const REFERENCE_MOTORCYCLE_PROFILE: KinematicProfile = Object.freeze({
  maxSpeedKmh: 40,
  accelerationMps2: 2,
  brakingMps2: 4,
});

interface MotionPhase {
  readonly distanceMeters: number;
  readonly durationSeconds: number;
}

export interface KinematicMovement {
  readonly acceleration: MotionPhase;
  readonly cruise: MotionPhase;
  readonly braking: MotionPhase;
  readonly peakSpeedKmh: number;
  readonly movementSeconds: number;
}

export interface KinematicLegComparison {
  readonly movement: KinematicMovement;
  readonly motorMovementSeconds: number | null;
  readonly motorEquivalentSpeedKmh: number | null;
  readonly eventPenaltySeconds: number | null;
  readonly totalSeconds: number | null;
  readonly equivalentSpeedKmh: number | null;
}

const nonnegativeFinite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Stop-to-stop movement with constant acceleration/braking, optionally reaching the speed cap. */
export function calculateKinematicMovement(distanceMeters: number, profile: KinematicProfile = REFERENCE_MOTORCYCLE_PROFILE): KinematicMovement | null {
  if (!nonnegativeFinite(distanceMeters) || ![profile.maxSpeedKmh, profile.accelerationMps2, profile.brakingMps2].every((value) => Number.isFinite(value) && value > 0)) return null;

  const speedCap = profile.maxSpeedKmh / 3.6;
  const acceleration = profile.accelerationMps2;
  const braking = profile.brakingMps2;
  const rampDistance = (speedCap * speedCap) / (2 * acceleration) + (speedCap * speedCap) / (2 * braking);
  const peakSpeed = distanceMeters >= rampDistance ? speedCap : Math.sqrt((2 * distanceMeters) / (1 / acceleration + 1 / braking));
  const accelerationDistance = (peakSpeed * peakSpeed) / (2 * acceleration);
  const brakingDistance = (peakSpeed * peakSpeed) / (2 * braking);
  const cruiseDistance = distanceMeters >= rampDistance ? Math.max(0, distanceMeters - accelerationDistance - brakingDistance) : 0;
  const accelerationSeconds = peakSpeed / acceleration;
  const brakingSeconds = peakSpeed / braking;
  const cruiseSeconds = cruiseDistance > 0 ? cruiseDistance / speedCap : 0;
  const movementSeconds = accelerationSeconds + cruiseSeconds + brakingSeconds;

  if (![rampDistance, peakSpeed, accelerationDistance, brakingDistance, cruiseDistance, movementSeconds].every(nonnegativeFinite)) return null;
  return {
    acceleration: { distanceMeters: accelerationDistance, durationSeconds: accelerationSeconds },
    cruise: { distanceMeters: cruiseDistance, durationSeconds: cruiseSeconds },
    braking: { distanceMeters: brakingDistance, durationSeconds: brakingSeconds },
    peakSpeedKmh: peakSpeed * 3.6,
    movementSeconds,
  };
}

/** Movement-only equivalent: neither a waiting time nor a total with turns belongs in the denominator. */
export function equivalentConstantSpeedKmh(distanceMeters: number, movementSeconds: number): number | null {
  if (!nonnegativeFinite(distanceMeters) || distanceMeters === 0 || !Number.isFinite(movementSeconds) || movementSeconds <= 0) return null;
  const speed = (distanceMeters / movementSeconds) * 3.6;
  return Number.isFinite(speed) ? speed : null;
}

const EVENT_KEYS = ["signals", "straight", "rightTurns", "leftTurns", "uTurns"] as const;

/** Derived reference only. Breakdown is authoritative; timeEvents repeats it and protections is outside time. */
export function compareKinematicLeg(leg: RouteLeg, profile: KinematicProfile = REFERENCE_MOTORCYCLE_PROFILE): KinematicLegComparison | null {
  if (leg.status !== "connected" || leg.streetNames.includes("Conexão Geodésica Estimada")) return null;
  const movement = calculateKinematicMovement(leg.vehicleDistanceMeters, profile);
  if (!movement) return null;
  const motorSeconds = leg.timeBreakdown?.travel?.seconds;
  const motorMovementSeconds = nonnegativeFinite(motorSeconds) ? motorSeconds : null;
  const eventValues = EVENT_KEYS.map((key) => leg.timeBreakdown?.[key]?.seconds);
  const eventPenaltySeconds = eventValues.every(nonnegativeFinite) ? eventValues.reduce((sum, value) => sum + value, 0) : null;
  const total = eventPenaltySeconds === null ? null : movement.movementSeconds + eventPenaltySeconds;

  return {
    movement,
    motorMovementSeconds,
    motorEquivalentSpeedKmh: motorMovementSeconds === null ? null : equivalentConstantSpeedKmh(leg.vehicleDistanceMeters, motorMovementSeconds),
    eventPenaltySeconds: eventPenaltySeconds !== null && Number.isFinite(eventPenaltySeconds) ? eventPenaltySeconds : null,
    totalSeconds: total !== null && Number.isFinite(total) ? total : null,
    equivalentSpeedKmh: equivalentConstantSpeedKmh(leg.vehicleDistanceMeters, movement.movementSeconds),
  };
}
