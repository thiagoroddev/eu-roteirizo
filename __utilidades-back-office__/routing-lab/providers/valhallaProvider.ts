/**
 * providers/valhallaProvider.ts - Provedor de roteirização viária e pedestre usando o Valhalla local.
 *
 * Utiliza o padrão canônico de matriz pré-calculada com cache em memória (TASK-RF-084 / I1a).
 * - Realiza chamadas HTTP com 'Content-Type: text/plain' para evitar pré-checagem CORS (HTTP 405).
 * - Funciona identicamente no Node.js (CLI / testes) e no Web Worker do navegador, tanto no Windows quanto no Ubuntu/Linux.
 * - findRoute, findWalkingSegment e findWalkingCircuit respondem sincronicamente a partir da matriz em cache.
 */

import type { Coordinate, RouteLeg, WalkingRouteSegment } from "../core/types";
import type { LabRunAttempt } from "../core/manifest";
import type { RoadRouteSegment, RoadRoutingProvider } from "./localRoadProvider";
import type { WalkingCircuitResult, WalkingRoutingProvider } from "./localWalkingProvider";

export function coordKey(c: Coordinate): string {
  return `${c.lat.toFixed(6)},${c.lng.toFixed(6)}`;
}

export function pairKey(from: Coordinate, to: Coordinate): string {
  return `${coordKey(from)}->${coordKey(to)}`;
}

/** Polyline com precisão 6, formato padrão de geometria do Valhalla. */
export function decodeValhallaShape(shape: string): Coordinate[] {
  const pontos: Coordinate[] = [];
  let i = 0,
    lat = 0,
    lng = 0;
  while (i < shape.length) {
    for (const eixo of [0, 1]) {
      let resultado = 0,
        deslocamento = 0,
        b: number;
      do {
        b = shape.charCodeAt(i++) - 63;
        resultado |= (b & 0x1f) << deslocamento;
        deslocamento += 5;
      } while (b >= 0x20);
      const delta = resultado & 1 ? ~(resultado >> 1) : resultado >> 1;
      if (eixo === 0) lat += delta;
      else lng += delta;
    }
    pontos.push({ lat: lat / 1e6, lng: lng / 1e6 });
  }
  return pontos;
}

export interface ValhallaClientOptions {
  readonly fetchFn?: typeof fetch;
  readonly timeoutMs?: number;
}

export class ValhallaClient {
  public readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(baseUrl = "http://127.0.0.1:8002", options?: ValhallaClientOptions) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.fetchFn = options?.fetchFn ?? (typeof fetch !== "undefined" ? fetch.bind(globalThis) : globalThis.fetch);
    this.timeoutMs = options?.timeoutMs ?? 30000;
  }

  public async checkHealth(signal?: AbortSignal): Promise<boolean> {
    try {
      const resp = await this.fetchFn(`${this.baseUrl}/status`, {
        method: "GET",
        signal,
      });
      return resp.ok;
    } catch {
      return false;
    }
  }

  public async sourcesToTargets(
    points: readonly Coordinate[],
    costing: "auto" | "pedestrian",
    costingOptions?: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<{ sources_to_targets: { time: number | null; distance: number | null }[][] }> {
    const locations = points.map((p) => ({ lat: p.lat, lon: p.lng }));
    const body: Record<string, unknown> = {
      sources: locations,
      targets: locations,
      costing,
    };
    if (costingOptions) {
      body.costing_options = costingOptions;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(new Error("Timeout Valhalla")), this.timeoutMs);
    const combinedSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;

    try {
      const res = await this.fetchFn(`${this.baseUrl}/sources_to_targets`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(body),
        signal: combinedSignal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`Valhalla retornou HTTP ${res.status}: ${text}`);
      }
      return (await res.json()) as { sources_to_targets: { time: number | null; distance: number | null }[][] };
    } catch (err) {
      clearTimeout(timeoutId);
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Valhalla indisponível ou erro na matriz (${this.baseUrl}): ${msg}. Certifique-se de iniciar o serviço: node __utilidades-back-office__/valhalla/servir.mjs`);
    }
  }

  public async route(from: Coordinate, to: Coordinate, costing: "auto" | "pedestrian", signal?: AbortSignal): Promise<{ distanceMeters: number; durationSeconds: number; path: Coordinate[] }> {
    const body = {
      locations: [
        { lat: from.lat, lon: from.lng },
        { lat: to.lat, lon: to.lng },
      ],
      costing,
    };
    try {
      const res = await this.fetchFn(`${this.baseUrl}/route`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(body),
        signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        trip: {
          summary: { time: number; length: number };
          legs: { shape: string }[];
        };
      };
      const shape = data.trip.legs?.[0]?.shape ?? "";
      return {
        durationSeconds: Math.round(data.trip.summary.time),
        distanceMeters: Math.round(data.trip.summary.length * 1000),
        path: shape ? decodeValhallaShape(shape) : [from, to],
      };
    } catch {
      return {
        durationSeconds: Infinity,
        distanceMeters: Infinity,
        path: [from, to],
      };
    }
  }

  public async multiRoute(points: readonly Coordinate[], costing: "auto" | "pedestrian" = "auto", costingOptions?: Record<string, unknown>, signal?: AbortSignal): Promise<ValhallaMultiRouteResult> {
    if (points.length < 2) {
      return {
        legs: [],
        totalDistanceMeters: 0,
        totalDurationSeconds: 0,
      };
    }

    const locations = points.map((p) => ({ lat: p.lat, lon: p.lng }));
    const body: Record<string, unknown> = {
      locations,
      costing,
    };
    if (costingOptions) {
      body.costing_options = costingOptions;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(new Error("Timeout Valhalla multiRoute")), this.timeoutMs);
    const combinedSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;

    try {
      const res = await this.fetchFn(`${this.baseUrl}/route`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(body),
        signal: combinedSignal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        trip: {
          summary: { time: number; length: number };
          legs: {
            shape: string;
            summary: { time: number; length: number };
            maneuvers?: { street_names?: string[] }[];
          }[];
        };
      };

      const legs: ValhallaMultiRouteLeg[] = (data.trip.legs ?? []).map((leg) => {
        const shape = leg.shape ?? "";
        const streetNames = Array.from(new Set((leg.maneuvers ?? []).flatMap((m) => m.street_names ?? []).filter((s): s is string => typeof s === "string" && s.trim().length > 0)));
        return {
          distanceMeters: Math.round((leg.summary?.length ?? 0) * 1000),
          durationSeconds: Math.round(leg.summary?.time ?? 0),
          path: shape ? decodeValhallaShape(shape) : [],
          streetNames,
        };
      });

      return {
        legs,
        totalDistanceMeters: Math.round((data.trip.summary?.length ?? 0) * 1000),
        totalDurationSeconds: Math.round(data.trip.summary?.time ?? 0),
      };
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  }
}

export interface ValhallaMultiRouteLeg {
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly path: readonly Coordinate[];
  readonly streetNames: readonly string[];
}

export interface ValhallaMultiRouteResult {
  readonly legs: readonly ValhallaMultiRouteLeg[];
  readonly totalDistanceMeters: number;
  readonly totalDurationSeconds: number;
}

export interface ValhallaRoadProviderOptions {
  readonly client?: ValhallaClient;
  readonly baseUrl?: string;
  readonly fallbackProvider?: RoadRoutingProvider;
}

export class ValhallaRoadProvider implements RoadRoutingProvider {
  public readonly providerId: string = "valhalla";
  public readonly profileId: string;
  private readonly client: ValhallaClient;
  private readonly cache = new Map<string, { distanceMeters: number; durationSeconds: number }>();
  private readonly pathCache = new Map<string, Coordinate[]>();
  private readonly fallbackProvider?: RoadRoutingProvider;

  constructor(clientOrBaseUrl?: ValhallaClient | string, options?: ValhallaRoadProviderOptions) {
    if (clientOrBaseUrl instanceof ValhallaClient) {
      this.client = clientOrBaseUrl;
    } else if (typeof clientOrBaseUrl === "string") {
      this.client = new ValhallaClient(clientOrBaseUrl);
    } else if (options?.client) {
      this.client = options.client;
    } else {
      this.client = new ValhallaClient(options?.baseUrl ?? "http://127.0.0.1:8002");
    }
    this.fallbackProvider = options?.fallbackProvider;
    this.profileId = "engine=valhalla:costing=auto";
  }

  public async preparar(points: readonly Coordinate[], signal?: AbortSignal): Promise<void> {
    if (points.length <= 1) return;

    const uniquePoints: Coordinate[] = [];
    const seen = new Set<string>();
    for (const p of points) {
      const k = coordKey(p);
      if (!seen.has(k)) {
        seen.add(k);
        uniquePoints.push(p);
      }
    }

    const res = await this.client.sourcesToTargets(uniquePoints, "auto", undefined, signal);
    const table = res.sources_to_targets;

    for (let i = 0; i < uniquePoints.length; i++) {
      for (let j = 0; j < uniquePoints.length; j++) {
        const item = table[i]?.[j];
        if (item && item.time !== null && item.distance !== null) {
          const key = pairKey(uniquePoints[i], uniquePoints[j]);
          this.cache.set(key, {
            distanceMeters: Math.round(item.distance * 1000),
            durationSeconds: Math.round(item.time),
          });
        }
      }
    }
  }

  public async prepararRotas(pairs: readonly [Coordinate, Coordinate][], signal?: AbortSignal): Promise<void> {
    for (const [from, to] of pairs) {
      const key = pairKey(from, to);
      if (this.pathCache.has(key)) continue;
      const res = await this.client.route(from, to, "auto", signal);
      if (res.path.length > 0) {
        this.pathCache.set(key, res.path);
      }
    }
  }

  public findRoute(from: Coordinate, to: Coordinate): RoadRouteSegment {
    if (from.lat === to.lat && from.lng === to.lng) {
      return {
        distanceMeters: 0,
        durationSeconds: 0,
        path: [from],
        streetNames: [],
        isConnected: true,
        evidence: {
          source: "network",
          category: "network",
          providerId: this.providerId,
          profileId: this.profileId,
          reason: "coincident-coordinates",
          isNetworkProven: true,
          isCoincident: true,
        },
      };
    }

    const key = pairKey(from, to);
    const cached = this.cache.get(key);
    const cachedPath = this.pathCache.get(key);

    if (cached) {
      return {
        distanceMeters: cached.distanceMeters,
        durationSeconds: cached.durationSeconds,
        path: cachedPath ?? [from, to],
        streetNames: [],
        isConnected: true,
        evidence: {
          source: "network",
          category: "network",
          providerId: this.providerId,
          profileId: this.profileId,
          reason: "valhalla-matrix",
          isNetworkProven: true,
          isCoincident: false,
        },
      };
    }

    if (this.fallbackProvider) {
      return this.fallbackProvider.findRoute(from, to);
    }

    return {
      distanceMeters: Infinity,
      durationSeconds: Infinity,
      path: [],
      streetNames: [],
      isConnected: false,
      evidence: {
        source: "unavailable",
        category: "unavailable",
        providerId: this.providerId,
        profileId: this.profileId,
        reason: "valhalla-matrix-miss",
        isNetworkProven: false,
        isCoincident: false,
      },
    };
  }
}

export interface ValhallaWalkingProviderOptions {
  readonly client?: ValhallaClient;
  readonly baseUrl?: string;
  readonly walkingSpeedMps?: number;
  readonly fallbackProvider?: WalkingRoutingProvider;
}

export class ValhallaWalkingProvider implements WalkingRoutingProvider {
  public readonly providerId: string = "valhalla";
  public readonly profileId: string;
  private readonly client: ValhallaClient;
  private readonly walkingSpeedMps: number;
  private readonly cache = new Map<string, { distanceMeters: number; durationSeconds: number }>();
  private readonly pathCache = new Map<string, Coordinate[]>();
  private readonly fallbackProvider?: WalkingRoutingProvider;

  constructor(clientOrBaseUrl?: ValhallaClient | string, options?: ValhallaWalkingProviderOptions) {
    if (clientOrBaseUrl instanceof ValhallaClient) {
      this.client = clientOrBaseUrl;
    } else if (typeof clientOrBaseUrl === "string") {
      this.client = new ValhallaClient(clientOrBaseUrl);
    } else if (options?.client) {
      this.client = options.client;
    } else {
      this.client = new ValhallaClient(options?.baseUrl ?? "http://127.0.0.1:8002");
    }
    this.walkingSpeedMps = options?.walkingSpeedMps ?? 1.0;
    this.fallbackProvider = options?.fallbackProvider;
    this.profileId = `engine=valhalla:costing=pedestrian:speed=${this.walkingSpeedMps}`;
  }

  public async preparar(points: readonly Coordinate[], signal?: AbortSignal): Promise<void> {
    if (points.length <= 1) return;

    const uniquePoints: Coordinate[] = [];
    const seen = new Set<string>();
    for (const p of points) {
      const k = coordKey(p);
      if (!seen.has(k)) {
        seen.add(k);
        uniquePoints.push(p);
      }
    }

    const costingOptions = {
      pedestrian: {
        walking_speed: Number((this.walkingSpeedMps * 3.6).toFixed(2)),
      },
    };

    const res = await this.client.sourcesToTargets(uniquePoints, "pedestrian", costingOptions, signal);
    const table = res.sources_to_targets;

    for (let i = 0; i < uniquePoints.length; i++) {
      for (let j = 0; j < uniquePoints.length; j++) {
        const item = table[i]?.[j];
        if (item && item.time !== null && item.distance !== null) {
          const key = pairKey(uniquePoints[i], uniquePoints[j]);
          this.cache.set(key, {
            distanceMeters: Math.round(item.distance * 1000),
            durationSeconds: Math.round(item.time),
          });
        }
      }
    }
  }

  public findWalkingSegment(from: Coordinate, to: Coordinate): WalkingRouteSegment {
    if (from.lat === to.lat && from.lng === to.lng) {
      return {
        distanceMeters: 0,
        durationSeconds: 0,
        path: [from],
        streetNames: [],
        isConnected: true,
        evidence: {
          source: "network",
          category: "network",
          providerId: this.providerId,
          profileId: this.profileId,
          reason: "coincident-coordinates",
          isNetworkProven: true,
          isCoincident: true,
        },
      };
    }

    const key = pairKey(from, to);
    const cached = this.cache.get(key);
    const cachedPath = this.pathCache.get(key);

    if (cached) {
      return {
        distanceMeters: cached.distanceMeters,
        durationSeconds: cached.durationSeconds,
        path: cachedPath ?? [from, to],
        streetNames: [],
        isConnected: true,
        evidence: {
          source: "network",
          category: "network",
          providerId: this.providerId,
          profileId: this.profileId,
          reason: "valhalla-matrix",
          isNetworkProven: true,
          isCoincident: false,
        },
      };
    }

    if (this.fallbackProvider) {
      return this.fallbackProvider.findWalkingSegment(from, to);
    }

    return {
      distanceMeters: Infinity,
      durationSeconds: Infinity,
      path: [],
      streetNames: [],
      isConnected: false,
      evidence: {
        source: "unavailable",
        category: "unavailable",
        providerId: this.providerId,
        profileId: this.profileId,
        reason: "valhalla-matrix-miss",
        isNetworkProven: false,
        isCoincident: false,
      },
    };
  }

  public findWalkingCircuit(anchor: Coordinate, memberCoords: readonly Coordinate[]): WalkingCircuitResult {
    if (memberCoords.length === 0) {
      return {
        distanceMeters: 0,
        durationSeconds: 0,
        path: [anchor],
        segments: [],
        isConnected: true,
        evidence: {
          source: "network",
          category: "network",
          providerId: this.providerId,
          profileId: this.profileId,
          reason: "empty-circuit",
          isNetworkProven: true,
          isCoincident: true,
        },
      };
    }

    const hops: Coordinate[] = [anchor, ...memberCoords, anchor];
    const segments: WalkingRouteSegment[] = [];
    let isConnected = true;
    let totalMeters = 0;
    let totalSeconds = 0;

    for (let i = 0; i < hops.length - 1; i++) {
      const seg = this.findWalkingSegment(hops[i], hops[i + 1]);
      segments.push(seg);
      if (!seg.isConnected) isConnected = false;
      totalMeters += seg.distanceMeters;
      totalSeconds += seg.durationSeconds;
    }

    const path: Coordinate[] = [];
    for (let i = 0; i < segments.length; i++) {
      const p = segments[i].path;
      if (i === 0) path.push(...p);
      else path.push(...p.slice(1));
    }

    return {
      distanceMeters: totalMeters,
      durationSeconds: totalSeconds,
      path: path.length > 0 ? path : [anchor],
      segments,
      isConnected,
      evidence: {
        source: isConnected ? "network" : "unavailable",
        category: isConnected ? "network" : "unavailable",
        providerId: this.providerId,
        profileId: this.profileId,
        reason: isConnected ? "valhalla-circuit" : "valhalla-circuit-disconnected",
        isNetworkProven: isConnected,
        isCoincident: false,
      },
    };
  }
}

/**
 * Enriquece as pernas de uma tentativa executada com geometrias viárias curvas e nomes reais de vias
 * obtidos em uma única chamada multi-stop da API /route do Valhalla.
 * Em caso de falha de conexão ou incompatibilidade de pernas, preserva o resultado original com segurança.
 */
export async function enrichAttemptWithValhallaRoutes(attempt: LabRunAttempt, client: ValhallaClient, signal?: AbortSignal): Promise<LabRunAttempt> {
  if (!attempt.legs || attempt.legs.length === 0) {
    return attempt;
  }

  // Extrai a sequência de waypoints conectando o início de cada perna e o término da última
  const waypoints: Coordinate[] = [];
  const firstCoord = attempt.legs[0].vehiclePathCoordinates?.[0];
  if (!firstCoord) {
    return attempt;
  }
  waypoints.push(firstCoord);

  for (const leg of attempt.legs) {
    const endCoord = leg.vehiclePathCoordinates?.[leg.vehiclePathCoordinates.length - 1];
    if (endCoord) {
      waypoints.push(endCoord);
    }
  }

  // O número de waypoints deve ser exatamente legs.length + 1
  if (waypoints.length !== attempt.legs.length + 1) {
    return attempt;
  }

  try {
    const result = await client.multiRoute(waypoints, "auto", undefined, signal);
    if (!result.legs || result.legs.length !== attempt.legs.length) {
      return attempt;
    }

    const enrichedLegs: RouteLeg[] = attempt.legs.map((leg, idx) => {
      const vLeg = result.legs[idx];
      return {
        ...leg,
        vehiclePathCoordinates: vLeg.path.length > 0 ? vLeg.path : leg.vehiclePathCoordinates,
        streetNames: vLeg.streetNames.length > 0 ? vLeg.streetNames : leg.streetNames,
      };
    });

    return {
      ...attempt,
      legs: enrichedLegs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[routing-lab] Não foi possível enriquecer geometrias da tentativa "${attempt.recipeName}" via Valhalla /route: ${msg}`);
    return attempt;
  }
}
