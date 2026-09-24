/**
 * providers/matrix.ts - Gerador de matriz de distâncias e tempos dirigida e assimétrica.
 *
 * Em trânsito veicular urbano (mãos únicas, conversões proibidas, rotatórias):
 * dist(A, B) != dist(B, A)
 *
 * Esta matriz armazena e consulta cada par de forma estritamente dirigida,
 * com cache em memória indexado por coordenadas para máxima performance.
 */

import type { Coordinate, PathEvidence } from "../core/types";
import type { RoadRoutingProvider, RoadRouteSegment } from "./localRoadProvider";

export interface MatrixPoint {
  readonly id: string;
  readonly coordinate: Coordinate;
}

export interface MatrixEntry {
  readonly fromId: string;
  readonly toId: string;
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly isConnected: boolean;
  readonly path: readonly Coordinate[];
  readonly streetNames: readonly string[];
  readonly evidence?: PathEvidence;
}

export interface DirectedDistanceMatrix {
  readonly pointIds: readonly string[];
  readonly size: number;
  getEntry(fromId: string, toId: string): MatrixEntry;
  getDistance(fromId: string, toId: string): number;
  getDuration(fromId: string, toId: string): number;
  isConnected(fromId: string, toId: string): boolean;
  getAllEntries(): ReadonlyMap<string, MatrixEntry>;
}

export const makeCoordPairKey = (c1: Coordinate, c2: Coordinate, profileKey?: string): string => {
  const base = `${c1.lat.toFixed(6)},${c1.lng.toFixed(6)}->${c2.lat.toFixed(6)},${c2.lng.toFixed(6)}`;
  return profileKey ? `${profileKey}::${base}` : base;
};

export const makeMatrixKey = (fromId: string, toId: string): string => `${fromId}->${toId}`;

class ConcreteDirectedDistanceMatrix implements DirectedDistanceMatrix {
  public readonly pointIds: readonly string[];
  public readonly size: number;
  private readonly entries: Map<string, MatrixEntry>;

  constructor(pointIds: readonly string[], entries: Map<string, MatrixEntry>) {
    this.pointIds = Object.freeze([...pointIds]);
    this.size = pointIds.length;
    this.entries = entries;
  }

  public getEntry(fromId: string, toId: string): MatrixEntry {
    const key = makeMatrixKey(fromId, toId);
    const entry = this.entries.get(key);
    if (!entry) {
      throw new Error(`Entrada não encontrada na matriz para o par ("${fromId}" -> "${toId}").`);
    }
    return entry;
  }

  public getDistance(fromId: string, toId: string): number {
    return this.getEntry(fromId, toId).distanceMeters;
  }

  public getDuration(fromId: string, toId: string): number {
    return this.getEntry(fromId, toId).durationSeconds;
  }

  public isConnected(fromId: string, toId: string): boolean {
    return this.getEntry(fromId, toId).isConnected;
  }

  public getAllEntries(): ReadonlyMap<string, MatrixEntry> {
    return this.entries;
  }
}

/**
 * Constrói uma matriz dirigida de distâncias e durações para um conjunto de pontos.
 *
 * @param points Pontos a serem incluídos na matriz (entregas, galpões, pontos de retorno).
 * @param provider Provedor viário para cálculo dos trajetos.
 * @param inMemoryCache Cache opcional em memória para reutilizar pernas já computadas.
 */
export const buildDirectedDistanceMatrix = (points: readonly MatrixPoint[], provider: RoadRoutingProvider, inMemoryCache?: Map<string, RoadRouteSegment>): DirectedDistanceMatrix => {
  const pointIds = points.map((p) => p.id);
  const entries = new Map<string, MatrixEntry>();
  const cache = inMemoryCache ?? new Map<string, RoadRouteSegment>();
  const providerKey = provider.profileId ? `${provider.providerId ?? "road"}:${provider.profileId}` : provider.providerId;

  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    for (let j = 0; j < points.length; j++) {
      const p2 = points[j];
      const matrixKey = makeMatrixKey(p1.id, p2.id);

      if (p1.id === p2.id) {
        entries.set(matrixKey, {
          fromId: p1.id,
          toId: p2.id,
          distanceMeters: 0,
          durationSeconds: 0,
          isConnected: true,
          path: [p1.coordinate],
          streetNames: [],
          evidence: {
            source: "coincident",
            category: "network",
            providerId: provider.providerId ?? "matrix",
            profileId: provider.profileId,
            reason: "coincident-point",
            isNetworkProven: true,
            isCoincident: true,
          },
        });
        continue;
      }

      const coordKey = makeCoordPairKey(p1.coordinate, p2.coordinate, providerKey);
      let segment = cache.get(coordKey);
      if (!segment) {
        segment = provider.findRoute(p1.coordinate, p2.coordinate);
        cache.set(coordKey, segment);
      }

      entries.set(matrixKey, {
        fromId: p1.id,
        toId: p2.id,
        distanceMeters: segment.distanceMeters,
        durationSeconds: segment.durationSeconds,
        isConnected: segment.isConnected,
        path: segment.path,
        streetNames: segment.streetNames,
        evidence: segment.evidence ?? {
          source: segment.isConnected ? "network" : "unavailable",
          category: segment.isConnected ? "network" : "unavailable",
          providerId: provider.providerId ?? "unknown",
          profileId: provider.profileId,
          reason: segment.isConnected ? "unknown-connected" : "unreachable",
          isNetworkProven: segment.isConnected,
          isCoincident: false,
        },
      });
    }
  }

  return new ConcreteDirectedDistanceMatrix(pointIds, entries);
};
