import { haversine } from "../../../src/utils/routing/geo";
import { nearestEdge } from "../../../src/utils/routing/match";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { DEFAULT_TIME_COSTS } from "../providers/timeAwareAStar";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS, type Coordinate } from "./types";

export interface RulerSegmentBreakdown {
  readonly fromLabel: string;
  readonly toLabel: string;
  readonly distanceMeters: number;
  readonly streetName: string;
  readonly highwayClass: string;
  readonly vehicleSpeedKmH: number;
  readonly vehicleDriveSeconds: number;
  readonly walkSeconds: number;
}

export interface RulerCalibrationConfig {
  readonly walkingSpeedMps: number;
  readonly stopOverheadSeconds: number;
  readonly includeReturnToStart: boolean;
}

export const DEFAULT_RULER_CALIBRATION: RulerCalibrationConfig = {
  walkingSpeedMps: DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps,
  stopOverheadSeconds: DEFAULT_OPERATIONAL_ASSUMPTIONS.stopOverheadSeconds,
  includeReturnToStart: false,
};

export interface RulerTotalBreakdown {
  readonly totalDistanceMeters: number;
  readonly totalWalkSeconds: number;
  readonly totalVehicleDriveSeconds: number;
  readonly stopOverheadSeconds: number;
  readonly totalVehicleSeconds: number;
  readonly segments: readonly RulerSegmentBreakdown[];
  readonly advantage: "walk" | "vehicle" | "tied";
  readonly timeDifferenceSeconds: number;
  readonly includeReturnToStart: boolean;
  readonly returnDistanceMeters: number;
  readonly returnWalkSeconds: number;
}

export interface ComputeRulerBreakdownOptions {
  readonly walkingSpeedMps?: number;
  readonly stopOverheadSeconds?: number;
  readonly classSpeedsKmH?: Partial<Record<string, number>>;
  readonly otherRoadSpeedKmH?: number;
  readonly includeReturnToStart?: boolean;
  readonly pointLabels?: readonly string[];
}

const getRulerLabel = (index: number): string => {
  const base = String.fromCharCode(65 + (index % 26));
  return index >= 26 ? `${base}${Math.floor(index / 26)}` : base;
};

/**
 * Computa a decomposição temporal e espacial dos trechos da régua multitrecho.
 * Para cada segmento, identifica a rua e a classe viária OSM, calculando os tempos
 * a pé e em veículo, com acréscimo de parada operacional e suporte opcional ao
 * retorno ao veículo no nó inicial A.
 */
export const computeRulerBreakdown = (points: readonly Coordinate[], roadGraph: RoadGraph | null, options?: ComputeRulerBreakdownOptions): RulerTotalBreakdown | null => {
  if (points.length < 2) return null;

  const walkingSpeedMps = options?.walkingSpeedMps ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps;
  const stopOverheadSeconds = options?.stopOverheadSeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.stopOverheadSeconds;
  const classSpeeds = {
    ...DEFAULT_TIME_COSTS.classSpeedsKmH,
    ...(options?.classSpeedsKmH ?? {}),
  };
  const otherRoadSpeedKmH = options?.otherRoadSpeedKmH ?? DEFAULT_TIME_COSTS.otherRoadSpeedKmH;

  const segments: RulerSegmentBreakdown[] = [];
  let totalDistanceMeters = 0;
  let totalWalkSeconds = 0;
  let totalVehicleDriveSeconds = 0;

  for (let i = 1; i < points.length; i++) {
    const pFrom = points[i - 1];
    const pTo = points[i];
    const fromLabel = options?.pointLabels?.[i - 1] ?? getRulerLabel(i - 1);
    const toLabel = options?.pointLabels?.[i] ?? getRulerLabel(i);

    const distMeters = Math.round(haversine(pFrom, pTo));
    const midPoint: Coordinate = {
      lat: (pFrom.lat + pTo.lat) / 2,
      lng: (pFrom.lng + pTo.lng) / 2,
    };

    let streetName = "Traçado livre";
    let highwayClass = "residential";

    if (roadGraph && roadGraph.adj.size > 0) {
      const match = nearestEdge(roadGraph, midPoint);
      if (match) {
        const edge = (roadGraph.adj.get(match.from) ?? []).find((e) => e.to === match.to);
        if (edge) {
          if (edge.wayName && edge.wayName !== "via") {
            streetName = edge.wayName;
          }
          if (edge.highway) {
            highwayClass = edge.highway;
          }
        }
      }
    }

    const vehicleSpeedKmH = classSpeeds[highwayClass as keyof typeof classSpeeds] ?? otherRoadSpeedKmH;
    const vehicleSpeedMps = (vehicleSpeedKmH * 1000) / 3600;

    const walkSeconds = walkingSpeedMps > 0 ? distMeters / walkingSpeedMps : 0;
    const vehicleDriveSeconds = vehicleSpeedMps > 0 ? distMeters / vehicleSpeedMps : 0;

    totalDistanceMeters += distMeters;
    totalWalkSeconds += walkSeconds;
    totalVehicleDriveSeconds += vehicleDriveSeconds;

    segments.push({
      fromLabel,
      toLabel,
      distanceMeters: distMeters,
      streetName,
      highwayClass,
      vehicleSpeedKmH,
      vehicleDriveSeconds: Math.round(vehicleDriveSeconds),
      walkSeconds: Math.round(walkSeconds),
    });
  }

  const includeReturnToStart = Boolean(options?.includeReturnToStart);
  let returnDistanceMeters = 0;
  let returnWalkSeconds = 0;

  if (includeReturnToStart && points.length >= 2) {
    const lastPoint = points[points.length - 1];
    const startPoint = points[0];
    returnDistanceMeters = Math.round(haversine(lastPoint, startPoint));
    returnWalkSeconds = Math.round(walkingSpeedMps > 0 ? returnDistanceMeters / walkingSpeedMps : 0);
  }

  const roundedTotalWalkSeconds = Math.round(totalWalkSeconds) + returnWalkSeconds;
  const roundedTotalDriveSeconds = Math.round(totalVehicleDriveSeconds);
  const totalVehicleSeconds = roundedTotalDriveSeconds + stopOverheadSeconds;

  let advantage: "walk" | "vehicle" | "tied" = "tied";
  if (roundedTotalWalkSeconds < totalVehicleSeconds) {
    advantage = "walk";
  } else if (totalVehicleSeconds < roundedTotalWalkSeconds) {
    advantage = "vehicle";
  }

  const timeDifferenceSeconds = Math.abs(roundedTotalWalkSeconds - totalVehicleSeconds);

  return {
    totalDistanceMeters,
    totalWalkSeconds: roundedTotalWalkSeconds,
    totalVehicleDriveSeconds: roundedTotalDriveSeconds,
    stopOverheadSeconds,
    totalVehicleSeconds,
    segments,
    advantage,
    timeDifferenceSeconds,
    includeReturnToStart,
    returnDistanceMeters,
    returnWalkSeconds,
  };
};
