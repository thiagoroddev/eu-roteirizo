/** Pure data rules for manually observed vehicle travel times. */

import { canonicalJsonStringify, sha256 } from "./manifest";
import type { ObservedTravelPath, ObservedTravelSample, RouteLeg, Scenario } from "./types";

export interface ObservedTravelSampleInput {
  readonly measurementId: string;
  readonly durationSeconds: number;
  readonly observedAt: string;
  readonly followedDisplayedPath: true;
  readonly vehicleProfile?: string;
  readonly conditionsNotes?: string;
}

const ISO_8601_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const isValidCoordinate = (coordinate: unknown): coordinate is { readonly lat: number; readonly lng: number } => {
  if (!coordinate || typeof coordinate !== "object") return false;
  const { lat, lng } = coordinate as { lat?: unknown; lng?: unknown };
  return typeof lat === "number" && Number.isFinite(lat) && lat >= -90 && lat <= 90 && typeof lng === "number" && Number.isFinite(lng) && lng >= -180 && lng <= 180;
};

const normalizedCoordinate = (coordinate: { readonly lat: number; readonly lng: number }) => {
  const normalize = (value: number) => {
    const rounded = Number(value.toFixed(6));
    return Object.is(rounded, -0) ? 0 : rounded;
  };
  return { lat: normalize(coordinate.lat), lng: normalize(coordinate.lng) };
};

/** Returns a versioned, direction-sensitive fingerprint, or null for an invalid geometry. */
export function fingerprintObservedTravelPath(coordinates: readonly unknown[]): string | null {
  if (!Array.isArray(coordinates) || coordinates.length < 2 || !coordinates.every(isValidCoordinate)) return null;
  const canonicalCoordinates = coordinates.map(normalizedCoordinate);
  return `observed-path-v1:${sha256(canonicalJsonStringify(canonicalCoordinates))}`;
}

/** A measurement is eligible only when the vehicle route is connected and network-proven. */
export function isObservedTravelLegEligible(leg: RouteLeg | null | undefined): leg is RouteLeg {
  return Boolean(leg && leg.status === "connected" && leg.evidence?.isNetworkProven === true && fingerprintObservedTravelPath(leg.vehiclePathCoordinates) !== null);
}

const identityMatches = (path: ObservedTravelPath, leg: RouteLeg, fingerprint: string): boolean =>
  path.fingerprint === fingerprint && path.fromDeliveryId === leg.fromDeliveryId && path.toDeliveryId === leg.toDeliveryId;

export function getObservedTravelSamples(paths: readonly ObservedTravelPath[] | undefined, leg: RouteLeg | null | undefined): readonly ObservedTravelSample[] {
  if (!paths || !leg) return [];
  const fingerprint = fingerprintObservedTravelPath(leg.vehiclePathCoordinates);
  if (!fingerprint) return [];
  return paths.find((path) => identityMatches(path, leg, fingerprint))?.samples ?? [];
}

const validateSample = (sample: ObservedTravelSampleInput): void => {
  if (!sample || typeof sample.measurementId !== "string" || sample.measurementId.trim().length === 0) {
    throw new Error("Identificador da medição observada inválido.");
  }
  if (typeof sample.durationSeconds !== "number" || !Number.isFinite(sample.durationSeconds) || sample.durationSeconds <= 0) {
    throw new Error("Duração observada inválida: informe um número positivo e finito de segundos.");
  }
  if (typeof sample.observedAt !== "string" || !ISO_8601_TIMESTAMP.test(sample.observedAt) || !Number.isFinite(Date.parse(sample.observedAt))) {
    throw new Error("Data da medição observada inválida: use uma data ISO 8601 com fuso horário.");
  }
  if (sample.followedDisplayedPath !== true) {
    throw new Error("Confirme que o caminho exibido foi seguido antes de salvar a medição.");
  }
  if (sample.vehicleProfile !== undefined && typeof sample.vehicleProfile !== "string") {
    throw new Error("Perfil do veículo inválido.");
  }
  if (sample.conditionsNotes !== undefined && typeof sample.conditionsNotes !== "string") {
    throw new Error("Nota das condições inválida.");
  }
};

/** Adds one independent sample to the matching directed geometry, preserving other groups. */
export function addObservedTravelSample(paths: readonly ObservedTravelPath[] | undefined, leg: RouteLeg, sample: ObservedTravelSampleInput): ObservedTravelPath[] {
  if (!isObservedTravelLegEligible(leg)) {
    throw new Error("Só é possível registrar tempo observado em trecho veicular conectado e comprovado pela rede.");
  }
  validateSample(sample);

  const existing = paths ?? [];
  if (existing.some((path) => path.samples.some((item) => item.measurementId === sample.measurementId))) {
    throw new Error("Já existe uma medição observada com este identificador.");
  }

  const fingerprint = fingerprintObservedTravelPath(leg.vehiclePathCoordinates);
  if (!fingerprint) throw new Error("Geometria do trecho inválida para uma medição observada.");
  const index = existing.findIndex((path) => identityMatches(path, leg, fingerprint));
  const normalizedSample: ObservedTravelSample = {
    measurementId: sample.measurementId.trim(),
    durationSeconds: sample.durationSeconds,
    observedAt: sample.observedAt,
    followedDisplayedPath: true,
    ...(sample.vehicleProfile?.trim() ? { vehicleProfile: sample.vehicleProfile.trim() } : {}),
    ...(sample.conditionsNotes?.trim() ? { conditionsNotes: sample.conditionsNotes.trim() } : {}),
  };

  if (index < 0) {
    return [
      ...existing,
      {
        schemaVersion: 1,
        fingerprint,
        fromDeliveryId: leg.fromDeliveryId,
        toDeliveryId: leg.toDeliveryId,
        coordinates: leg.vehiclePathCoordinates.map((coordinate) => ({ ...coordinate })),
        samples: [normalizedSample],
      },
    ];
  }

  return existing.map((path, pathIndex) => (pathIndex === index ? { ...path, samples: [...path.samples, normalizedSample] } : path));
}

/** Removes a sample and drops its path group when no observations remain. */
export function removeObservedTravelSample(paths: readonly ObservedTravelPath[] | undefined, leg: RouteLeg, measurementId: string): ObservedTravelPath[] {
  if (!paths) return [];
  const fingerprint = fingerprintObservedTravelPath(leg.vehiclePathCoordinates);
  if (!fingerprint) return [...paths];
  return paths
    .map((path) => (identityMatches(path, leg, fingerprint) ? { ...path, samples: path.samples.filter((sample) => sample.measurementId !== measurementId) } : path))
    .filter((path) => path.samples.length > 0);
}

/** Validates the optional importable Scenario extension, including its geometry identity. */
export function validateObservedTravelPaths(scenario: Scenario): void {
  const value = (scenario as Scenario & { readonly observedTravelPaths?: unknown }).observedTravelPaths;
  if (value === undefined) return;
  if (!Array.isArray(value)) throw new Error("Tempos observados inválidos: observedTravelPaths precisa ser uma lista.");

  const groupKeys = new Set<string>();
  const sampleIds = new Set<string>();
  for (const candidate of value) {
    if (!candidate || typeof candidate !== "object") throw new Error("Caminho observado inválido no pacote.");
    const path = candidate as Partial<ObservedTravelPath>;
    if (path.schemaVersion !== 1 || !Array.isArray(path.coordinates) || !Array.isArray(path.samples)) {
      throw new Error("Caminho observado inválido: versão, coordenadas ou amostras ausentes.");
    }
    if (
      (path.fromDeliveryId !== null && (typeof path.fromDeliveryId !== "string" || !path.fromDeliveryId.trim())) ||
      (path.toDeliveryId !== null && (typeof path.toDeliveryId !== "string" || !path.toDeliveryId.trim()))
    ) {
      throw new Error("Origem ou destino do caminho observado inválido.");
    }
    const fingerprint = fingerprintObservedTravelPath(path.coordinates);
    if (!fingerprint || path.fingerprint !== fingerprint) throw new Error("Fingerprint do caminho observado não corresponde à geometria dirigida.");
    if (path.samples.length === 0) throw new Error("Caminho observado precisa conter ao menos uma medição.");
    const groupKey = `${path.fromDeliveryId}\u0000${path.toDeliveryId}\u0000${fingerprint}`;
    if (groupKeys.has(groupKey)) throw new Error("Caminhos observados duplicados para a mesma geometria dirigida.");
    groupKeys.add(groupKey);

    for (const rawSample of path.samples) {
      if (!rawSample || typeof rawSample !== "object") throw new Error("Medição observada inválida no pacote.");
      const sample = rawSample as ObservedTravelSampleInput;
      validateSample(sample);
      if (sampleIds.has(sample.measurementId)) throw new Error("Identificador de medição observado duplicado no pacote.");
      sampleIds.add(sample.measurementId);
    }
  }
}
