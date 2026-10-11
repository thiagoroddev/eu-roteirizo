/**
 * providers/valhallaProvider.ts - Provedor de roteirização viária e pedestre usando o Valhalla local.
 *
 * Utiliza o padrão canônico de matriz pré-calculada com cache em memória (TASK-RF-084 / I1a).
 * - Realiza chamadas HTTP com 'Content-Type: text/plain' para evitar pré-checagem CORS (HTTP 405).
 * - Funciona identicamente no Node.js (CLI / testes) e no Web Worker do navegador, tanto no Windows quanto no Ubuntu/Linux.
 * - findRoute, findWalkingSegment e findWalkingCircuit respondem sincronicamente a partir da matriz em cache.
 */

import type { Coordinate, RouteLeg, WalkingRouteSegment, ValhallaAdvancedOptions, ValhallaAutoOptions, ValhallaPedestrianOptions } from "../core/types";
import { sha256, type LabRunAttempt } from "../core/manifest";
import { LabRunEventSinkError, type LabRunEventPublisher } from "../core/runEvents";
import type { RoadRouteSegment, RoadRoutingProvider } from "./localRoadProvider";
import {
  circuitSideReference,
  type WalkingCircuitOptions,
  type WalkingCircuitRequest,
  type WalkingCircuitResult,
  type WalkingCircuitsPreparation,
  type WalkingRoutingProvider,
  type WalkingSideReference,
} from "./localWalkingProvider";
import type { NodeId, RoadGraph } from "../../../src/utils/routing/graph";
import { haversine } from "../../../src/utils/routing/geo";
import { buildSidewalkGeometry } from "./sidewalkGeometry";
import { buildValhallaTimeBreakdown, type ValhallaTraceEdge } from "../core/valhallaTimeBreakdown";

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
  readonly onEvent?: LabRunEventPublisher;
}

export class ValhallaClient {
  public readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;
  private readonly onEvent?: LabRunEventPublisher;
  private requestSequence = 0;

  constructor(baseUrl = "http://127.0.0.1:8002", options?: ValhallaClientOptions) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.fetchFn = options?.fetchFn ?? (typeof fetch !== "undefined" ? fetch.bind(globalThis) : globalThis.fetch);
    this.timeoutMs = options?.timeoutMs ?? 30000;
    this.onEvent = options?.onEvent;
  }

  private async fetchWithEvents(url: string, init?: RequestInit): Promise<Response> {
    if (!this.onEvent) return this.fetchFn(url, init);

    const requestId = `valhalla-${++this.requestSequence}`;
    const method = init?.method ?? "GET";
    const requestBody = typeof init?.body === "string" ? init.body : undefined;
    let path = "/unknown";
    try {
      path = new URL(url).pathname;
    } catch {
      // Do not include an unparseable URL in evidence; the path is a diagnostic label only.
    }
    this.onEvent({
      type: "provider.request",
      data: { providerId: "valhalla", requestId, method, path, requestHash: requestBody === undefined ? null : sha256(requestBody), ...(requestBody !== undefined ? { requestBody } : {}) },
    });

    const startedAt = Date.now();
    let response: Response;
    try {
      response = await this.fetchFn(url, init);
    } catch (error) {
      const original = error instanceof Error ? error.message : String(error);
      // Redact the complete URL token before replacing the configured base. Replacing
      // only baseUrl first would leave a suffix such as `/route?token=...` in the log.
      const safeMessage = original
        .replace(/https?:\/\/\S+/g, "[valhalla-endpoint]")
        .split(this.baseUrl)
        .join("[valhalla-endpoint]")
        .slice(0, 500);
      this.onEvent({
        type: "provider.error",
        data: { providerId: "valhalla", requestId, durationMs: Math.max(0, Date.now() - startedAt), errorClass: error instanceof Error ? error.name : "UnknownError", message: safeMessage },
      });
      throw error;
    }

    let responseBody: string | undefined;
    if (typeof response.clone === "function") {
      try {
        responseBody = await response.clone().text();
      } catch (error) {
        throw new LabRunEventSinkError("Não foi possível capturar o corpo da resposta Valhalla.", { cause: error });
      }
    }
    this.onEvent({
      type: "provider.response",
      data: {
        providerId: "valhalla",
        requestId,
        status: Number.isFinite(response.status) ? response.status : 0,
        ok: response.ok,
        durationMs: Math.max(0, Date.now() - startedAt),
        responseHash: responseBody === undefined ? null : sha256(responseBody),
        responseBodyCaptured: responseBody !== undefined,
        ...(responseBody !== undefined ? { responseBody } : {}),
      },
    });
    return response;
  }

  public async checkHealth(signal?: AbortSignal): Promise<boolean> {
    try {
      const resp = await this.fetchWithEvents(`${this.baseUrl}/status`, {
        method: "GET",
        signal,
      });
      return resp.ok;
    } catch (error) {
      if (error instanceof LabRunEventSinkError) throw error;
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
      const res = await this.fetchWithEvents(`${this.baseUrl}/sources_to_targets`, {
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
      if (err instanceof LabRunEventSinkError) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Valhalla indisponível ou erro na matriz (${this.baseUrl}): ${msg}. Certifique-se de iniciar o serviço: node __utilidades-back-office__/valhalla/servir.mjs`);
    }
  }

  public async route(
    from: Coordinate,
    to: Coordinate,
    costing: "auto" | "pedestrian",
    costingOptions?: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<{ distanceMeters: number; durationSeconds: number; path: Coordinate[] }> {
    const body: Record<string, unknown> = {
      locations: [
        { lat: from.lat, lon: from.lng },
        { lat: to.lat, lon: to.lng },
      ],
      costing,
    };
    if (costingOptions) {
      body.costing_options = costingOptions;
    }
    try {
      const res = await this.fetchWithEvents(`${this.baseUrl}/route`, {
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
    } catch (error) {
      if (error instanceof LabRunEventSinkError) throw error;
      return {
        durationSeconds: Infinity,
        distanceMeters: Infinity,
        path: [from, to],
      };
    }
  }

  private async multiRouteChunk(points: readonly Coordinate[], costing: "auto" | "pedestrian", costingOptions?: Record<string, unknown>, signal?: AbortSignal): Promise<ValhallaMultiRouteResult> {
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
      const res = await this.fetchWithEvents(`${this.baseUrl}/route`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(body),
        signal: combinedSignal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) {
        const errorText = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}${errorText ? `: ${errorText}` : ""}`);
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

  /**
   * Atributos do caminho já traçado (TASK-BG-063): `trace_attributes` com `edge_walk` sobre o shape do próprio
   * `/route`. Devolve as arestas com o tempo que o Valhalla somou em cada cruzamento; null se falhar.
   */
  public async traceAttributes(path: readonly Coordinate[], costingOptions?: Record<string, unknown>, signal?: AbortSignal): Promise<{ edges: ValhallaTraceEdge[]; shape: Coordinate[] } | null> {
    if (path.length < 2) return null;
    const body: Record<string, unknown> = { shape: path.map((p) => ({ lat: p.lat, lon: p.lng })), shape_match: "edge_walk", costing: "auto" };
    if (costingOptions) body.costing_options = costingOptions;
    try {
      const res = await this.fetchWithEvents(`${this.baseUrl}/trace_attributes`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(body), signal });
      if (!res.ok) return null;
      const data = (await res.json()) as { edges?: ValhallaTraceEdge[]; shape?: string };
      if (!data.edges || data.edges.length === 0) return null;
      return { edges: data.edges, shape: data.shape ? decodeValhallaShape(data.shape) : [...path] };
    } catch (error) {
      if (error instanceof LabRunEventSinkError) throw error;
      return null;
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

    // O Valhalla impõe limite padrão de 20 locations por chamada em /route (erro 150).
    // Fatiamos em lotes de até 20 pontos sobrepondo o último ponto como início do próximo.
    const MAX_CHUNK_LOCATIONS = 20;
    if (points.length <= MAX_CHUNK_LOCATIONS) {
      return this.multiRouteChunk(points, costing, costingOptions, signal);
    }

    const allLegs: ValhallaMultiRouteLeg[] = [];
    let totalDist = 0;
    let totalDur = 0;
    let startIndex = 0;

    while (startIndex < points.length - 1) {
      const endIndex = Math.min(startIndex + MAX_CHUNK_LOCATIONS, points.length);
      const chunk = points.slice(startIndex, endIndex);
      const chunkResult = await this.multiRouteChunk(chunk, costing, costingOptions, signal);
      allLegs.push(...chunkResult.legs);
      totalDist += chunkResult.totalDistanceMeters;
      totalDur += chunkResult.totalDurationSeconds;
      startIndex = endIndex - 1;
    }

    return {
      legs: allLegs,
      totalDistanceMeters: totalDist,
      totalDurationSeconds: totalDur,
    };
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
  readonly valhallaAdvanced?: ValhallaAdvancedOptions;
  readonly autoOptions?: ValhallaAutoOptions;
}

export class ValhallaRoadProvider implements RoadRoutingProvider {
  public readonly providerId: string = "valhalla";
  public readonly profileId: string;
  private readonly client: ValhallaClient;
  private readonly cache = new Map<string, { distanceMeters: number; durationSeconds: number }>();
  private readonly pathCache = new Map<string, Coordinate[]>();
  private readonly fallbackProvider?: RoadRoutingProvider;
  private readonly autoOptions?: ValhallaAutoOptions;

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
    this.autoOptions = options?.autoOptions ?? options?.valhallaAdvanced?.auto;
    const speedProfile = this.autoOptions?.top_speed ? `:top_speed=${this.autoOptions.top_speed}` : "";
    this.profileId = `engine=valhalla:costing=auto${speedProfile}`;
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

    const costingOptions = this.autoOptions ? { auto: this.autoOptions } : undefined;
    const res = await this.client.sourcesToTargets(uniquePoints, "auto", costingOptions, signal);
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
    const costingOptions = this.autoOptions ? { auto: this.autoOptions } : undefined;
    for (const [from, to] of pairs) {
      const key = pairKey(from, to);
      if (this.pathCache.has(key)) continue;
      const res = await this.client.route(from, to, "auto", costingOptions, signal);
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
  readonly valhallaAdvanced?: ValhallaAdvancedOptions;
  readonly pedestrianOptions?: ValhallaPedestrianOptions;
  /** Malha OSM local: cruzamentos sob o traçado viram janelas de travessia na calçada desenhada (TASK-BG-041). */
  readonly roadGraph?: RoadGraph | null;
}

/** Cruzamentos da malha local (nós com 3+ vizinhos), para achar os braços de esquina sob um traçado. */
interface JunctionNode {
  readonly coord: Coordinate;
  readonly neighbors: readonly Coordinate[];
}

const buildJunctionNodes = (graph: RoadGraph | null | undefined): readonly JunctionNode[] => {
  if (!graph) return [];
  // Ids da malha podem ser número (OSM) ou texto: usados como vieram, sem converter
  const neighbors = new Map<NodeId, Set<NodeId>>();
  const link = (a: NodeId, b: NodeId) => {
    if (!neighbors.has(a)) neighbors.set(a, new Set());
    neighbors.get(a)!.add(b);
  };
  for (const [from, edges] of graph.adj) {
    for (const edge of edges) {
      link(from, edge.to);
      link(edge.to, from);
    }
  }
  const nodes: JunctionNode[] = [];
  for (const [id, set] of neighbors) {
    const coord = graph.coords.get(id);
    if (!coord || set.size < 3) continue;
    nodes.push({ coord, neighbors: [...set].flatMap((n) => (graph.coords.has(n) ? [graph.coords.get(n)!] : [])) });
  }
  return nodes;
};

const bearing = (from: Coordinate, to: Coordinate): number => Math.atan2(to.lat - from.lat, (to.lng - from.lng) * Math.cos((from.lat * Math.PI) / 180));
const angleBetween = (a: number, b: number): number => {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
};

export class ValhallaWalkingProvider implements WalkingRoutingProvider {
  public readonly providerId: string = "valhalla";
  public readonly profileId: string;
  private readonly client: ValhallaClient;
  private readonly walkingSpeedMps: number;
  private readonly cache = new Map<string, { distanceMeters: number; durationSeconds: number }>();
  private readonly pathCache = new Map<string, Coordinate[]>();
  private readonly streetCache = new Map<string, string[]>();
  private readonly routedCircuits = new Set<string>();
  private readonly junctionNodes: readonly JunctionNode[];
  private readonly fallbackProvider?: WalkingRoutingProvider;
  private readonly pedestrianOptions?: ValhallaPedestrianOptions;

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
    this.pedestrianOptions = options?.pedestrianOptions ?? options?.valhallaAdvanced?.pedestrian;
    this.junctionNodes = buildJunctionNodes(options?.roadGraph);
    this.profileId = `engine=valhalla:costing=pedestrian:speed=${this.walkingSpeedMps}`;
  }

  /** Opções de custo pedestre da bancada, iguais na matriz e no traçado. */
  private costingOptions(): Record<string, unknown> {
    return {
      pedestrian: {
        walking_speed: Number((this.walkingSpeedMps * 3.6).toFixed(2)),
        ...(this.pedestrianOptions ? this.pedestrianOptions : {}),
      },
    };
  }

  /**
   * Traça cada circuito pelo /route pedestre e grava, por perna, distância, tempo, traçado e vias no cache
   * que findWalkingSegment lê: a avaliação passa a usar o caminho desenhado (TASK-BG-040). Falha mantém a
   * matriz naquele circuito; circuito já traçado não chama de novo.
   */
  public async prepararCircuitos(circuits: readonly WalkingCircuitRequest[], signal?: AbortSignal): Promise<WalkingCircuitsPreparation> {
    let routed = 0;
    let failed = 0;
    let maxDivergenceMeters = 0;
    for (const circuit of circuits) {
      const hops = [circuit.anchor, ...circuit.points, circuit.anchor].filter((p, i, all) => i === 0 || p.lat !== all[i - 1].lat || p.lng !== all[i - 1].lng);
      if (hops.length < 2) continue;
      const circuitKey = hops.map(coordKey).join(">");
      if (this.routedCircuits.has(circuitKey)) continue;
      try {
        const result = await this.client.multiRoute(hops, "pedestrian", this.costingOptions(), signal);
        if (result.legs.length !== hops.length - 1) throw new Error(`${result.legs.length} pernas para ${hops.length - 1} trechos`);
        result.legs.forEach((leg, i) => {
          const key = pairKey(hops[i], hops[i + 1]);
          const matrix = this.cache.get(key);
          if (matrix) maxDivergenceMeters = Math.max(maxDivergenceMeters, Math.abs(leg.distanceMeters - matrix.distanceMeters));
          this.cache.set(key, { distanceMeters: leg.distanceMeters, durationSeconds: leg.durationSeconds });
          if (leg.path.length > 0) this.pathCache.set(key, [...leg.path]);
          this.streetCache.set(key, [...leg.streetNames]);
        });
        this.routedCircuits.add(circuitKey);
        routed++;
      } catch (err) {
        if (signal?.aborted) throw err;
        failed++;
        console.warn(`[routing-lab] Traçado a pé do Valhalla falhou num circuito; fica a distância da matriz: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    return { routed, failed, maxDivergenceMeters };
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

    const res = await this.client.sourcesToTargets(uniquePoints, "pedestrian", this.costingOptions(), signal);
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

  /**
   * Braços de esquina sob o traçado: vértice que coincide (até 2 m) com um cruzamento da malha local; os
   * braços que não seguem o traçado são as ruas atravessadas (TASK-BG-041).
   */
  private junctionsAlong(path: readonly Coordinate[]): { index: number; branches: Coordinate[] }[] {
    if (this.junctionNodes.length === 0) return [];
    const result: { index: number; branches: Coordinate[] }[] = [];
    path.forEach((vertex, index) => {
      const node = this.junctionNodes.find((n) => haversine(n.coord, vertex) <= 2);
      if (!node) return;
      const along = [path[index - 1], path[index + 1]].filter((p): p is Coordinate => !!p && haversine(p, vertex) > 0.5).map((p) => bearing(vertex, p));
      const branches = node.neighbors.filter((n) => along.every((b) => angleBetween(bearing(node.coord, n), b) > Math.PI / 12));
      if (branches.length > 0) result.push({ index, branches });
    });
    return result;
  }

  /** Calçada desenhada sobre o traçado, do lado do endereço (TASK-BG-041); só desenho, a distância não muda. */
  private withSidewalk(segment: WalkingRouteSegment, from: Coordinate, to: Coordinate, previousSidewalkPosition?: Coordinate, sideReference?: WalkingSideReference): WalkingRouteSegment {
    if (segment.distanceMeters === 0 || segment.path.length < 2) return segment;
    const sidewalkGeometry = buildSidewalkGeometry(segment.path, from, to, {
      previousSidewalkPosition,
      junctions: this.junctionsAlong(segment.path),
      ...(sideReference ? { sideReference } : {}),
    });
    return sidewalkGeometry ? { ...segment, sidewalkGeometry } : segment;
  }

  public findWalkingSegment(from: Coordinate, to: Coordinate, previousSidewalkPosition?: Coordinate, sideReference?: WalkingSideReference): WalkingRouteSegment {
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
      return this.withSidewalk(
        {
          distanceMeters: cached.distanceMeters,
          durationSeconds: cached.durationSeconds,
          path: cachedPath ?? [from, to],
          streetNames: this.streetCache.get(key) ?? [],
          isConnected: true,
          evidence: {
            source: "network",
            category: "network",
            providerId: this.providerId,
            profileId: this.profileId,
            reason: this.streetCache.has(key) ? "valhalla-route" : "valhalla-matrix",
            isNetworkProven: true,
            isCoincident: false,
          },
        },
        from,
        to,
        previousSidewalkPosition,
        sideReference
      );
    }

    if (this.fallbackProvider) {
      return this.fallbackProvider.findWalkingSegment(from, to, previousSidewalkPosition, sideReference);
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

  public findWalkingCircuit(anchor: Coordinate, memberCoords: readonly Coordinate[], options?: WalkingCircuitOptions): WalkingCircuitResult {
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

    let previousSidewalkPosition: Coordinate | undefined;
    for (let i = 0; i < hops.length - 1; i++) {
      const seg = this.findWalkingSegment(hops[i], hops[i + 1], previousSidewalkPosition, circuitSideReference(i, memberCoords.length, options));
      const lastPart = seg.sidewalkGeometry?.parts.at(-1);
      if (lastPart) previousSidewalkPosition = lastPart.kind === "access" ? lastPart.path[0] : lastPart.path.at(-1);
      else if (seg.distanceMeters !== 0) previousSidewalkPosition = undefined;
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

export interface EnrichAttemptValhallaOptions {
  readonly autoOptions?: ValhallaAutoOptions;
  readonly costingOptions?: { readonly auto?: Partial<ValhallaAutoOptions>; readonly pedestrian?: Partial<ValhallaPedestrianOptions> };
  readonly signal?: AbortSignal;
}

/**
 * Enriquece as pernas de uma tentativa executada com geometrias viárias curvas e nomes reais de vias
 * obtidos em uma única chamada multi-stop da API /route do Valhalla.
 * Em caso de falha de conexão ou incompatibilidade de pernas, preserva o resultado original com segurança.
 */
export async function enrichAttemptWithValhallaRoutes(
  attempt: LabRunAttempt,
  client: ValhallaClient,
  optionsOrSignal?: (ValhallaAdvancedOptions | ValhallaAutoOptions | EnrichAttemptValhallaOptions) | AbortSignal,
  maybeSignal?: AbortSignal
): Promise<LabRunAttempt> {
  if (!attempt.legs || attempt.legs.length === 0) {
    return attempt;
  }

  let autoOptions: Partial<ValhallaAutoOptions> | undefined;
  let signal: AbortSignal | undefined;

  if (optionsOrSignal instanceof AbortSignal) {
    signal = optionsOrSignal;
  } else if (optionsOrSignal && typeof optionsOrSignal === "object") {
    if ("costingOptions" in optionsOrSignal && optionsOrSignal.costingOptions?.auto) {
      autoOptions = optionsOrSignal.costingOptions.auto;
      signal = optionsOrSignal.signal ?? maybeSignal;
    } else if ("auto" in optionsOrSignal) {
      autoOptions = (optionsOrSignal as ValhallaAdvancedOptions).auto;
      signal = (optionsOrSignal as EnrichAttemptValhallaOptions).signal ?? maybeSignal;
    } else if ("top_speed" in optionsOrSignal || "traffic_signal_penalty" in optionsOrSignal) {
      autoOptions = optionsOrSignal as ValhallaAutoOptions;
      signal = maybeSignal;
    } else {
      signal = (optionsOrSignal as EnrichAttemptValhallaOptions).signal ?? maybeSignal;
    }
  } else {
    signal = maybeSignal;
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
    const costingOptions = autoOptions ? { auto: autoOptions } : undefined;
    const result = await client.multiRoute(waypoints, "auto", costingOptions, signal);
    if (!result.legs || result.legs.length !== attempt.legs.length) {
      return attempt;
    }

    // Parcelas do tempo de cada trecho como o Valhalla somou (TASK-BG-063): só leitura, distância e tempo do
    // trecho não mudam. Uma chamada por trecho, em paralelo (Valhalla local); falha deixa o trecho sem parcelas.
    const traces = await Promise.all(result.legs.map((vLeg) => (vLeg.path.length >= 2 ? client.traceAttributes(vLeg.path, costingOptions, signal) : Promise.resolve(null))));
    const enrichedLegs: RouteLeg[] = attempt.legs.map((leg, idx) => {
      const vLeg = result.legs[idx];
      const trace = traces[idx];
      const parcels = trace ? buildValhallaTimeBreakdown(trace.edges, trace.shape) : null;
      return {
        ...leg,
        vehiclePathCoordinates: vLeg.path.length > 0 ? vLeg.path : leg.vehiclePathCoordinates,
        streetNames: vLeg.streetNames.length > 0 ? vLeg.streetNames : leg.streetNames,
        ...(parcels ? { timeBreakdown: parcels.breakdown, timeEvents: parcels.events } : {}),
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
