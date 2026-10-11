/**
 * providers/matrix.ts - Gerador de matriz de distâncias e tempos dirigida e assimétrica.
 *
 * Em trânsito veicular urbano (mãos únicas, conversões proibidas, rotatórias):
 * dist(A, B) != dist(B, A)
 *
 * Esta matriz armazena e consulta cada par de forma estritamente dirigida,
 * com cache em memória indexado por coordenadas para máxima performance.
 */

import type { Coordinate, PathEvidence, TimeBreakdown, TimeEvent } from "../core/types";
import type { MatrixCellSnapshot, MatrixRowSnapshot, MatrixValueSnapshot } from "../core/runEvents";
import { toJsonNumber } from "../core/runEvents";
import type { RoadRoutingProvider, RoadRouteSegment } from "./localRoadProvider";
import { BudgetController, ExecutionCancelledError, yieldToEventLoop } from "../core/budget";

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
  /** Parcelas e eventos do trecho no motor A* por tempo (TASK-RF-091). */
  readonly timeBreakdown?: TimeBreakdown;
  readonly timeEvents?: readonly TimeEvent[];
}

export interface MatrixCachePublisher {
  isComplete: boolean;
  entries: Map<string, RoadRouteSegment>;
}

export interface BuildMatrixOptions {
  readonly inMemoryCache?: Map<string, RoadRouteSegment>;
  readonly budget?: BudgetController;
  readonly signal?: AbortSignal;
  readonly chunkSize?: number;
  readonly publishedCache?: MatrixCachePublisher;
  readonly onProgress?: (completed: number, total: number) => void;
  /** Emits one compact provider/normalized snapshot after each complete directed row. */
  readonly onRowComplete?: (row: MatrixRowSnapshot) => void;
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

function resolveOptions(inMemoryCacheOrOptions?: Map<string, RoadRouteSegment> | BuildMatrixOptions): BuildMatrixOptions {
  if (!inMemoryCacheOrOptions) return {};
  if (inMemoryCacheOrOptions instanceof Map) {
    return { inMemoryCache: inMemoryCacheOrOptions };
  }
  return inMemoryCacheOrOptions;
}

function snapshotProviderValue(segment: RoadRouteSegment | null | undefined): MatrixValueSnapshot | null {
  if (!segment) return null;
  return {
    distanceMeters: toJsonNumber(segment.distanceMeters),
    durationSeconds: toJsonNumber(segment.durationSeconds),
    isConnected: segment.isConnected,
    ...(segment.evidence ? { evidence: segment.evidence } : {}),
    ...(segment.timeBreakdown ? { timeBreakdown: segment.timeBreakdown } : {}),
    ...(segment.timeEvents ? { timeEvents: segment.timeEvents } : {}),
  };
}

function snapshotMatrixValue(entry: MatrixEntry): MatrixValueSnapshot {
  return {
    distanceMeters: toJsonNumber(entry.distanceMeters),
    durationSeconds: toJsonNumber(entry.durationSeconds),
    isConnected: entry.isConnected,
    ...(entry.evidence ? { evidence: entry.evidence } : {}),
    ...(entry.timeBreakdown ? { timeBreakdown: entry.timeBreakdown } : {}),
    ...(entry.timeEvents ? { timeEvents: entry.timeEvents } : {}),
  };
}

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
/**
 * Constrói uma matriz dirigida de distâncias e durações para um conjunto de pontos de forma síncrona.
 *
 * @param points Pontos a serem incluídos na matriz (entregas, galpões, pontos de retorno).
 * @param provider Provedor viário para cálculo dos trajetos.
 * @param inMemoryCacheOrOptions Cache opcional ou opções com orçamento e cancelamento.
 */
export const buildDirectedDistanceMatrix = (
  points: readonly MatrixPoint[],
  provider: RoadRoutingProvider,
  inMemoryCacheOrOptions?: Map<string, RoadRouteSegment> | BuildMatrixOptions
): DirectedDistanceMatrix => {
  const options = resolveOptions(inMemoryCacheOrOptions);
  const pointIds = points.map((p) => p.id);
  const entries = new Map<string, MatrixEntry>();
  const cache = options.inMemoryCache ?? new Map<string, RoadRouteSegment>();
  const stagingCache = new Map<string, RoadRouteSegment>();
  const providerKey = provider.profileId ? `${provider.providerId ?? "road"}:${provider.profileId}` : provider.providerId;
  const budget = options.budget;
  const signal = options.signal;

  budget?.setPhase("matrix");

  const total = points.length * points.length;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const rowCells: MatrixCellSnapshot[] = [];
    for (let j = 0; j < points.length; j++) {
      budget?.checkCancelled();
      if (signal?.aborted) {
        throw new ExecutionCancelledError(typeof signal.reason === "string" ? signal.reason : "Cálculo de matriz cancelado.", "matrix");
      }

      const p2 = points[j];
      const matrixKey = makeMatrixKey(p1.id, p2.id);

      if (p1.id === p2.id) {
        const entry: MatrixEntry = {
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
        };
        entries.set(matrixKey, entry);
        rowCells.push({ fromId: p1.id, toId: p2.id, provider: null, normalized: snapshotMatrixValue(entry) });
        options.onProgress?.(i * points.length + j + 1, total);
        continue;
      }

      budget?.consumeOperations(1);

      const coordKey = makeCoordPairKey(p1.coordinate, p2.coordinate, providerKey);
      let segment = cache.get(coordKey) ?? stagingCache.get(coordKey);
      if (!segment) {
        segment = provider.findRoute(p1.coordinate, p2.coordinate);
        stagingCache.set(coordKey, segment);
      }

      const entry: MatrixEntry = {
        fromId: p1.id,
        toId: p2.id,
        distanceMeters: segment.distanceMeters,
        durationSeconds: segment.durationSeconds,
        isConnected: segment.isConnected,
        path: segment.path,
        streetNames: segment.streetNames,
        ...(segment.timeBreakdown ? { timeBreakdown: segment.timeBreakdown, timeEvents: segment.timeEvents } : {}),
        evidence: segment.evidence ?? {
          source: segment.isConnected ? "network" : "unavailable",
          category: segment.isConnected ? "network" : "unavailable",
          providerId: provider.providerId ?? "unknown",
          profileId: provider.profileId,
          reason: segment.isConnected ? "unknown-connected" : "unreachable",
          isNetworkProven: segment.isConnected,
          isCoincident: false,
        },
      };
      entries.set(matrixKey, entry);
      rowCells.push({ fromId: p1.id, toId: p2.id, provider: snapshotProviderValue(segment), normalized: snapshotMatrixValue(entry) });
      options.onProgress?.(i * points.length + j + 1, total);
    }
    options.onRowComplete?.({ rowIndex: i, fromId: p1.id, pointCount: points.length, completedPairs: (i + 1) * points.length, totalPairs: total, cells: rowCells });
  }

  // Mescla o cache calculado e valida publishedCache somente ao concluir 100%
  for (const [k, v] of stagingCache) {
    cache.set(k, v);
  }
  if (options.publishedCache) {
    options.publishedCache.entries = new Map(cache);
    options.publishedCache.isComplete = true;
  }

  return new ConcreteDirectedDistanceMatrix(pointIds, entries);
};

/**
 * Constrói uma matriz dirigida de distâncias e durações de forma assíncrona e cooperativa,
 * cedendo periodicamente ao event loop a cada chunkSize pernas.
 */
export async function buildDirectedDistanceMatrixAsync(
  points: readonly MatrixPoint[],
  provider: RoadRoutingProvider,
  inMemoryCacheOrOptions?: Map<string, RoadRouteSegment> | BuildMatrixOptions
): Promise<DirectedDistanceMatrix> {
  const options = resolveOptions(inMemoryCacheOrOptions);
  const pointIds = points.map((p) => p.id);
  const entries = new Map<string, MatrixEntry>();
  const cache = options.inMemoryCache ?? new Map<string, RoadRouteSegment>();
  const stagingCache = new Map<string, RoadRouteSegment>();
  const providerKey = provider.profileId ? `${provider.providerId ?? "road"}:${provider.profileId}` : provider.providerId;
  const budget = options.budget;
  const signal = options.signal;
  const chunkSize = options.chunkSize ?? 50;

  budget?.setPhase("matrix");
  let processed = 0;
  const total = points.length * points.length;

  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const rowCells: MatrixCellSnapshot[] = [];
    for (let j = 0; j < points.length; j++) {
      processed++;
      if (processed % chunkSize === 0) {
        await yieldToEventLoop();
      }

      budget?.checkCancelled();
      if (signal?.aborted) {
        throw new ExecutionCancelledError(typeof signal.reason === "string" ? signal.reason : "Cálculo de matriz cancelado.", "matrix");
      }

      const p2 = points[j];
      const matrixKey = makeMatrixKey(p1.id, p2.id);

      if (p1.id === p2.id) {
        const entry: MatrixEntry = {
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
        };
        entries.set(matrixKey, entry);
        rowCells.push({ fromId: p1.id, toId: p2.id, provider: null, normalized: snapshotMatrixValue(entry) });
        options.onProgress?.(i * points.length + j + 1, total);
        continue;
      }

      budget?.consumeOperations(1);

      const coordKey = makeCoordPairKey(p1.coordinate, p2.coordinate, providerKey);
      let segment = cache.get(coordKey) ?? stagingCache.get(coordKey);
      if (!segment) {
        segment = provider.findRoute(p1.coordinate, p2.coordinate);
        stagingCache.set(coordKey, segment);
      }

      const entry: MatrixEntry = {
        fromId: p1.id,
        toId: p2.id,
        distanceMeters: segment.distanceMeters,
        durationSeconds: segment.durationSeconds,
        isConnected: segment.isConnected,
        path: segment.path,
        streetNames: segment.streetNames,
        ...(segment.timeBreakdown ? { timeBreakdown: segment.timeBreakdown, timeEvents: segment.timeEvents } : {}),
        evidence: segment.evidence ?? {
          source: segment.isConnected ? "network" : "unavailable",
          category: segment.isConnected ? "network" : "unavailable",
          providerId: provider.providerId ?? "unknown",
          profileId: provider.profileId,
          reason: segment.isConnected ? "unknown-connected" : "unreachable",
          isNetworkProven: segment.isConnected,
          isCoincident: false,
        },
      };
      entries.set(matrixKey, entry);
      rowCells.push({ fromId: p1.id, toId: p2.id, provider: snapshotProviderValue(segment), normalized: snapshotMatrixValue(entry) });

      options.onProgress?.(processed, total);
    }
    options.onRowComplete?.({ rowIndex: i, fromId: p1.id, pointCount: points.length, completedPairs: (i + 1) * points.length, totalPairs: total, cells: rowCells });
  }

  // Publica cache apenas ao completar 100%
  for (const [k, v] of stagingCache) {
    cache.set(k, v);
  }
  if (options.publishedCache) {
    options.publishedCache.entries = new Map(cache);
    options.publishedCache.isComplete = true;
  }

  return new ConcreteDirectedDistanceMatrix(pointIds, entries);
}
