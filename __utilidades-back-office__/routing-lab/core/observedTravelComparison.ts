/** Comparações descritivas entre previsões do motor e tempos observados manualmente. */

import type { LabRunAttempt } from "./manifest";
import { fingerprintObservedTravelPath, getObservedTravelSamples, isObservedTravelLegEligible } from "./observedTravelTime";
import type { ObservedTravelPath, ObservedTravelSample, RouteLeg } from "./types";

const preciseSecondsNumber = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** Formats a calibration value without rounding away fractional stopwatch readings. */
export function formatObservedTravelSeconds(seconds: number): string {
  return `${preciseSecondsNumber.format(seconds)} s`;
}

export interface ObservedTravelCohortComparison {
  readonly vehicleProfile?: string;
  readonly conditionsNotes?: string;
  readonly samples: readonly ObservedTravelSample[];
  readonly sampleCount: number;
  readonly minimumSeconds: number;
  readonly medianSeconds: number;
  readonly maximumSeconds: number;
  readonly earliestObservedAt: string;
  readonly latestObservedAt: string;
  /** Previsão do motor menos mediana observada. */
  readonly signedErrorSeconds: number;
  readonly absoluteErrorSeconds: number;
  readonly signedErrorPercent: number;
  readonly absoluteErrorPercent: number;
}

export interface ObservedTravelLegComparison {
  readonly fingerprint: string;
  readonly fromDeliveryId: string | null;
  readonly toDeliveryId: string | null;
  readonly estimatedSeconds: number;
  readonly cohorts: readonly ObservedTravelCohortComparison[];
}

export interface ObservedTravelGeometryComparison {
  readonly vehicleProfile?: string;
  readonly conditionsNotes?: string;
  readonly fingerprint: string;
  readonly fromDeliveryId: string | null;
  readonly toDeliveryId: string | null;
  readonly estimatedSeconds: number;
  readonly sampleCount: number;
  readonly minimumSeconds: number;
  readonly medianSeconds: number;
  readonly maximumSeconds: number;
  readonly earliestObservedAt: string;
  readonly latestObservedAt: string;
  readonly signedErrorSeconds: number;
  readonly absoluteErrorSeconds: number;
  readonly signedErrorPercent: number;
  readonly absoluteErrorPercent: number;
}

export interface ObservedTravelCalibrationCohort {
  readonly vehicleProfile?: string;
  readonly conditionsNotes?: string;
  readonly geometryCount: number;
  readonly sampleCount: number;
  readonly earliestObservedAt: string;
  readonly latestObservedAt: string;
  /** Null while fewer than two distinct matched geometries support an aggregate. */
  readonly meanAbsoluteErrorSeconds: number | null;
  readonly meanAbsolutePercentageError: number | null;
  readonly geometries: readonly ObservedTravelGeometryComparison[];
}

export interface ObservedTravelCalibrationAttempt {
  readonly attemptId: string;
  readonly recipeName: string;
  readonly totalLegCount: number;
  readonly matchedLegCount: number;
  readonly coveragePercent: number;
  readonly matchedFingerprints: readonly string[];
  readonly cohorts: readonly ObservedTravelCalibrationCohort[];
}

export interface ObservedTravelCalibrationSummary {
  readonly hasObservations: boolean;
  readonly attempts: readonly ObservedTravelCalibrationAttempt[];
}

interface CohortBucket {
  readonly vehicleProfile?: string;
  readonly conditionsNotes?: string;
  readonly samples: ObservedTravelSample[];
}

function normalizedDeclaredText(value: string | undefined): string | undefined {
  return value === undefined ? undefined : value.trim();
}

function cohortKey(vehicleProfile: string | undefined, conditionsNotes: string | undefined): string {
  return JSON.stringify([vehicleProfile === undefined ? { missing: true } : { value: vehicleProfile }, conditionsNotes === undefined ? { missing: true } : { value: conditionsNotes }]);
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1]! + sorted[middle]!) / 2 : sorted[middle]!;
}

function dateBounds(samples: readonly ObservedTravelSample[]): { earliest: string; latest: string } {
  const sorted = [...samples].sort((left, right) => Date.parse(left.observedAt) - Date.parse(right.observedAt));
  return { earliest: sorted[0]!.observedAt, latest: sorted[sorted.length - 1]!.observedAt };
}

function groupSamples(samples: readonly ObservedTravelSample[]): CohortBucket[] {
  const buckets = new Map<string, CohortBucket>();
  for (const sample of samples) {
    if (!Number.isFinite(sample.durationSeconds) || sample.durationSeconds <= 0) continue;
    const vehicleProfile = normalizedDeclaredText(sample.vehicleProfile);
    const conditionsNotes = normalizedDeclaredText(sample.conditionsNotes);
    const key = cohortKey(vehicleProfile, conditionsNotes);
    const current = buckets.get(key);
    if (current) current.samples.push(sample);
    else buckets.set(key, { vehicleProfile, conditionsNotes, samples: [sample] });
  }
  return [...buckets.values()];
}

/** Compares one leg only with observations for its exact directed, network-proven path. */
export function compareObservedTravelLeg(leg: RouteLeg | null | undefined, paths: readonly ObservedTravelPath[] | undefined): ObservedTravelLegComparison | null {
  if (!isObservedTravelLegEligible(leg) || !Number.isFinite(leg.vehicleDurationSeconds) || leg.vehicleDurationSeconds < 0) return null;
  const fingerprint = fingerprintObservedTravelPath(leg.vehiclePathCoordinates);
  if (!fingerprint) return null;
  const matchingSamples = getObservedTravelSamples(paths, leg).filter((sample) => Number.isFinite(sample.durationSeconds) && sample.durationSeconds > 0);
  if (matchingSamples.length === 0) return null;

  const cohorts = groupSamples(matchingSamples).map((bucket): ObservedTravelCohortComparison => {
    const durations = bucket.samples.map((sample) => sample.durationSeconds);
    const minimumSeconds = Math.min(...durations);
    const medianSeconds = median(durations);
    const maximumSeconds = Math.max(...durations);
    const signedErrorSeconds = leg.vehicleDurationSeconds - medianSeconds;
    const absoluteErrorSeconds = Math.abs(signedErrorSeconds);
    const signedErrorPercent = (signedErrorSeconds / medianSeconds) * 100;
    const bounds = dateBounds(bucket.samples);
    return {
      ...(bucket.vehicleProfile === undefined ? {} : { vehicleProfile: bucket.vehicleProfile }),
      ...(bucket.conditionsNotes === undefined ? {} : { conditionsNotes: bucket.conditionsNotes }),
      samples: bucket.samples,
      sampleCount: bucket.samples.length,
      minimumSeconds,
      medianSeconds,
      maximumSeconds,
      earliestObservedAt: bounds.earliest,
      latestObservedAt: bounds.latest,
      signedErrorSeconds,
      absoluteErrorSeconds,
      signedErrorPercent,
      absoluteErrorPercent: Math.abs(signedErrorPercent),
    };
  });

  return { fingerprint, fromDeliveryId: leg.fromDeliveryId, toDeliveryId: leg.toDeliveryId, estimatedSeconds: leg.vehicleDurationSeconds, cohorts };
}

function geometryKey(geometry: Pick<ObservedTravelGeometryComparison, "fromDeliveryId" | "toDeliveryId" | "fingerprint">): string {
  return JSON.stringify([geometry.fromDeliveryId, geometry.toDeliveryId, geometry.fingerprint]);
}

/** Builds read-only, per-attempt aggregates. Reference and incomplete attempts are excluded. */
export function summarizeObservedTravelCalibration(attempts: readonly LabRunAttempt[], paths: readonly ObservedTravelPath[] | undefined): ObservedTravelCalibrationSummary {
  const hasObservations = (paths ?? []).some((path) => path.samples.length > 0);
  const summaries = attempts
    .filter((attempt) => attempt.status === "completed" && attempt.comparisonRole !== "reference")
    .map((attempt): ObservedTravelCalibrationAttempt => {
      const matchedFingerprints = new Set<string>();
      const matchedGeometries = new Map<string, Map<string, ObservedTravelGeometryComparison>>();
      let matchedLegCount = 0;
      const legs = attempt.legs ?? [];

      for (const leg of legs) {
        const comparison = compareObservedTravelLeg(leg, paths);
        if (!comparison) continue;
        matchedLegCount += 1;
        matchedFingerprints.add(comparison.fingerprint);

        for (const cohort of comparison.cohorts) {
          const key = cohortKey(cohort.vehicleProfile, cohort.conditionsNotes);
          let geometries = matchedGeometries.get(key);
          if (!geometries) {
            geometries = new Map();
            matchedGeometries.set(key, geometries);
          }
          const geometry: ObservedTravelGeometryComparison = {
            ...(cohort.vehicleProfile === undefined ? {} : { vehicleProfile: cohort.vehicleProfile }),
            ...(cohort.conditionsNotes === undefined ? {} : { conditionsNotes: cohort.conditionsNotes }),
            fingerprint: comparison.fingerprint,
            fromDeliveryId: comparison.fromDeliveryId,
            toDeliveryId: comparison.toDeliveryId,
            estimatedSeconds: comparison.estimatedSeconds,
            sampleCount: cohort.sampleCount,
            minimumSeconds: cohort.minimumSeconds,
            medianSeconds: cohort.medianSeconds,
            maximumSeconds: cohort.maximumSeconds,
            earliestObservedAt: cohort.earliestObservedAt,
            latestObservedAt: cohort.latestObservedAt,
            signedErrorSeconds: cohort.signedErrorSeconds,
            absoluteErrorSeconds: cohort.absoluteErrorSeconds,
            signedErrorPercent: cohort.signedErrorPercent,
            absoluteErrorPercent: cohort.absoluteErrorPercent,
          };
          const geometryId = geometryKey(geometry);
          if (!geometries.has(geometryId)) geometries.set(geometryId, geometry);
        }
      }

      const cohorts = [...matchedGeometries.values()].map((geometries): ObservedTravelCalibrationCohort => {
        const values = [...geometries.values()];
        const sampleCount = values.reduce((total, geometry) => total + geometry.sampleCount, 0);
        const observedDates = values.flatMap((geometry) => [geometry.earliestObservedAt, geometry.latestObservedAt]).sort((left, right) => Date.parse(left) - Date.parse(right));
        const enoughGeometries = values.length >= 2;
        return {
          ...(values[0]?.vehicleProfile === undefined ? {} : { vehicleProfile: values[0].vehicleProfile }),
          ...(values[0]?.conditionsNotes === undefined ? {} : { conditionsNotes: values[0].conditionsNotes }),
          geometryCount: values.length,
          sampleCount,
          earliestObservedAt: observedDates[0]!,
          latestObservedAt: observedDates[observedDates.length - 1]!,
          meanAbsoluteErrorSeconds: enoughGeometries ? values.reduce((total, geometry) => total + geometry.absoluteErrorSeconds, 0) / values.length : null,
          meanAbsolutePercentageError: enoughGeometries ? values.reduce((total, geometry) => total + geometry.absoluteErrorPercent, 0) / values.length : null,
          geometries: values,
        };
      });
      const totalLegCount = legs.length;

      return {
        attemptId: attempt.attemptId,
        recipeName: attempt.recipeName,
        totalLegCount,
        matchedLegCount,
        coveragePercent: totalLegCount === 0 ? 0 : (matchedLegCount / totalLegCount) * 100,
        matchedFingerprints: [...matchedFingerprints].sort(),
        cohorts,
      };
    });

  return { hasObservations, attempts: summaries };
}
