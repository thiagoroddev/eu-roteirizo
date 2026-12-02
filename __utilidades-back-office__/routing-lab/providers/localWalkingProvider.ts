/**
 * providers/localWalkingProvider.ts - Provedor de roteirização pedestre sobre malha viária e calçadas.
 *
 * Utiliza o A* e o map-matching locais de forma pura e estrita para percursos e circuitos pedestres:
 * - Emprega o grafo pedestre bidirecional (pedestrianGraph) derivado da malha viária OSM (RN-18).
 * - Classifica a evidência do caminho:
 *   - "network" com razão "derived-from-vehicle-not-certified" quando há caminho na malha viária.
 *   - "unavailable" com distância e duração infinitas quando não há conexão na malha e fallback desligado.
 *   - "estimated" quando fallbackOnUnreachable estiver ativo (estimativa geométrica/haversine).
 * - Suporta circuitos fechados de entrega: âncora -> membros -> âncora.
 */

import type { LatLng } from "../../../src/types/routing";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { pathToLatLngs } from "../../../src/utils/routing/graph";
import { pedestrianGraph } from "../../../src/utils/routing/pedestrian";
import { matchToGraph, nearestEdge } from "../../../src/utils/routing/match";
import { aStar } from "../../../src/utils/routing/aStar";
import { haversine } from "../../../src/utils/routing/geo";
import type { Coordinate, PathEvidence, WalkingRouteSegment } from "../core/types";
export type { WalkingRouteSegment };
import { buildSidewalkGeometry } from "./sidewalkGeometry";

export interface WalkingCircuitResult {
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly path: readonly Coordinate[];
  readonly segments: readonly WalkingRouteSegment[];
  readonly isConnected: boolean;
  readonly evidence: PathEvidence;
}

/** Circuito a pé de uma parada: âncora -> pontos em frente aos endereços, na ordem -> âncora. */
export interface WalkingCircuitRequest {
  readonly anchor: Coordinate;
  readonly points: readonly Coordinate[];
}

/** Resultado do traçado dos circuitos pelo motor (TASK-BG-040). */
export interface WalkingCircuitsPreparation {
  /** Circuitos que ganharam o traçado do motor. */
  readonly routed: number;
  /** Circuitos em que o traçado falhou e ficou a distância da matriz. */
  readonly failed: number;
  /** Maior diferença, em metros, entre a matriz e o traçado numa perna. */
  readonly maxDivergenceMeters: number;
}

/** Pinos de origem e destino de um trecho: decidem o lado da calçada desenhada (TASK-BG-041). */
export interface WalkingSideReference {
  readonly from?: Coordinate;
  readonly to?: Coordinate;
}

export interface WalkingCircuitOptions {
  /** Pino de cada endereço, alinhado aos pontos do circuito: o lado da calçada é o do endereço (TASK-BG-041). */
  readonly sideHints?: readonly Coordinate[];
}

/** Referência de lado do trecho i do circuito âncora -> pontos -> âncora (a âncora não tem pino). */
export const circuitSideReference = (index: number, memberCount: number, options?: WalkingCircuitOptions): WalkingSideReference | undefined => {
  if (!options?.sideHints) return undefined;
  const from = index > 0 ? options.sideHints[index - 1] : undefined;
  const to = index < memberCount ? options.sideHints[index] : undefined;
  return from || to ? { ...(from ? { from } : {}), ...(to ? { to } : {}) } : undefined;
};

export interface WalkingRoutingProvider {
  readonly providerId?: string;
  readonly profileId?: string;
  findWalkingSegment(from: Coordinate, to: Coordinate, previousSidewalkPosition?: Coordinate, sideReference?: WalkingSideReference): WalkingRouteSegment;
  findWalkingCircuit(anchor: Coordinate, memberCoords: readonly Coordinate[], options?: WalkingCircuitOptions): WalkingCircuitResult;
  /**
   * Opcional: troca, antes da avaliação, a distância das pernas destes circuitos pela do traçado do motor
   * (com o traçado e as vias), para a conta e o desenho usarem o mesmo caminho (TASK-BG-040).
   */
  prepararCircuitos?(circuits: readonly WalkingCircuitRequest[], signal?: AbortSignal): Promise<WalkingCircuitsPreparation>;
}

export interface LocalWalkingProviderOptions {
  /** Velocidade estimada de caminhada a pé em m/s (padrão: 1.0 m/s = 3.6 km/h). */
  readonly walkingSpeedMps?: number;
  /** Se verdadeiro, usa estimativa em linha reta quando o par é inacessível no grafo. */
  readonly fallbackOnUnreachable?: boolean;
}

export class LocalWalkingProvider implements WalkingRoutingProvider {
  public readonly providerId: string = "local-walking";
  public readonly profileId: string;
  private readonly pedGraph: RoadGraph | null;
  private readonly walkingSpeedMps: number;
  private readonly fallbackOnUnreachable: boolean;

  constructor(graph: RoadGraph | null, options?: LocalWalkingProviderOptions) {
    this.walkingSpeedMps = options?.walkingSpeedMps ?? 1.0;
    this.fallbackOnUnreachable = options?.fallbackOnUnreachable ?? false;
    this.pedGraph = graph ? (graph.isPedestrian ? graph : pedestrianGraph(graph)) : null;
    this.profileId = `speed=${this.walkingSpeedMps}:fallback=${this.fallbackOnUnreachable}`;
  }

  /** Malha pedestre já pronta, para a matriz de caminhada em Rust. */
  public pedestrianGraph(): RoadGraph | null {
    return this.pedGraph;
  }

  private createUnavailableSegment(_from: Coordinate, _to: Coordinate, reason: string): WalkingRouteSegment {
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
        reason,
        isNetworkProven: false,
        isCoincident: false,
      },
    };
  }

  private createEstimatedSegment(from: Coordinate, to: Coordinate, reason: string): WalkingRouteSegment {
    const straightMeters = Math.max(1, Math.round(haversine(from as LatLng, to as LatLng)));
    const durationSeconds = Math.max(1, Math.round(straightMeters / this.walkingSpeedMps));
    return {
      distanceMeters: straightMeters,
      durationSeconds,
      path: [from, to],
      streetNames: ["Percurso Pedestre Estimado"],
      isConnected: true,
      evidence: {
        source: "fallback",
        category: "estimated",
        providerId: this.providerId,
        profileId: this.profileId,
        reason,
        isNetworkProven: false,
        isCoincident: false,
      },
    };
  }

  /**
   * Encontra o trajeto pedestre entre dois pontos sobre o grafo ou estimativa.
   */
  public findWalkingSegment(from: Coordinate, to: Coordinate, previousSidewalkPosition?: Coordinate, sideReference?: WalkingSideReference): WalkingRouteSegment {
    // Mesma coordenada: deslocamento nulo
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

    if (!this.pedGraph || this.pedGraph.coords.size === 0) {
      return this.fallbackOnUnreachable ? this.createEstimatedSegment(from, to, "no-graph-fallback-estimated") : this.createUnavailableSegment(from, to, "no-graph-unavailable");
    }

    try {
      const fromMatch = matchToGraph(this.pedGraph, from as LatLng);
      if (!fromMatch) {
        return this.fallbackOnUnreachable ? this.createEstimatedSegment(from, to, "match-from-failed-estimated") : this.createUnavailableSegment(from, to, "match-from-failed-unavailable");
      }

      const toMatch = matchToGraph(fromMatch.graph, to as LatLng);
      if (!toMatch) {
        return this.fallbackOnUnreachable ? this.createEstimatedSegment(from, to, "match-to-failed-estimated") : this.createUnavailableSegment(from, to, "match-to-failed-unavailable");
      }

      const result = aStar(toMatch.graph, fromMatch.node, toMatch.node);
      if (!result.path || result.path.length === 0) {
        return this.fallbackOnUnreachable ? this.createEstimatedSegment(from, to, "a-star-unreachable-estimated") : this.createUnavailableSegment(from, to, "unreachable-no-pedestrian-path");
      }

      const streetPath = pathToLatLngs(toMatch.graph, result.path);
      const approachFrom = haversine(from as LatLng, streetPath[0] ?? (from as LatLng));
      const approachTo = haversine(streetPath[streetPath.length - 1] ?? (to as LatLng), to as LatLng);
      const totalDistance = Math.round(result.distance + approachFrom + approachTo);
      const durationSeconds = Math.max(1, Math.round(totalDistance / this.walkingSpeedMps));

      // Extrai nomes das vias percorridas
      const streetNames: string[] = [];
      for (let i = 0; i < result.path.length - 1; i++) {
        const u = result.path[i];
        const v = result.path[i + 1];
        const edges = toMatch.graph.adj.get(u) ?? [];
        const edge = edges.find((e) => e.to === v);
        if (edge?.wayName && !streetNames.includes(edge.wayName)) {
          streetNames.push(edge.wayName);
        }
      }

      const fullCoordinates: Coordinate[] = [from, ...streetPath, to];
      const hasStreetDirection = streetPath.some((point) => haversine(streetPath[0], point) > 0.0001);
      const matchedEdge = !hasStreetDirection ? nearestEdge(this.pedGraph, from) : null;
      const tangentFrom = matchedEdge ? this.pedGraph.coords.get(matchedEdge.from) : undefined;
      const tangentTo = matchedEdge ? this.pedGraph.coords.get(matchedEdge.to) : undefined;
      const junctions = result.path.flatMap((node, index) => {
        // Degree-two nodes and map-match projections are not intersections.
        const neighbors = [...new Set((toMatch.graph.adj.get(node) ?? []).map((edge) => edge.to))];
        if (neighbors.length < 3) return [];
        const branches = neighbors
          .filter((neighbor) => neighbor !== result.path![index - 1] && neighbor !== result.path![index + 1])
          .flatMap((neighbor) => {
            const coordinate = toMatch.graph.coords.get(neighbor);
            return coordinate ? [coordinate] : [];
          });
        return [{ index, branches }];
      });
      const sidewalkGeometry = buildSidewalkGeometry(streetPath, from, to, {
        previousSidewalkPosition,
        ...(sideReference ? { sideReference } : {}),
        ...(tangentFrom && tangentTo ? { tangent: [tangentFrom, tangentTo] } : {}),
        junctions,
      });

      return {
        distanceMeters: totalDistance,
        durationSeconds,
        path: fullCoordinates,
        ...(sidewalkGeometry ? { sidewalkGeometry } : {}),
        streetNames,
        isConnected: true,
        evidence: {
          source: "network",
          category: "network",
          providerId: this.providerId,
          profileId: this.profileId,
          reason: "derived-from-vehicle-not-certified",
          isNetworkProven: true,
          isCoincident: false,
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return this.fallbackOnUnreachable ? this.createEstimatedSegment(from, to, `walking-search-error-estimated: ${msg}`) : this.createUnavailableSegment(from, to, `walking-search-error: ${msg}`);
    }
  }

  /**
   * Calcula o circuito pedestre fechado: âncora -> membros -> âncora.
   *
   * @param anchor Coordenada da âncora onde o veículo fica estacionado.
   * @param memberCoords Coordenadas das entregas do grupo, na ordem de visita a pé.
   */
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
    let hasDisconnected = false;
    let totalMeters = 0;
    let totalSeconds = 0;
    let previousSidewalkPosition: Coordinate | undefined;

    for (let i = 0; i < hops.length - 1; i++) {
      const seg = this.findWalkingSegment(hops[i], hops[i + 1], previousSidewalkPosition, circuitSideReference(i, memberCoords.length, options));
      const lastPart = seg.sidewalkGeometry?.parts.at(-1);
      // Zero-length legs preserve continuity; a disconnected/estimated leg resets it.
      if (lastPart) previousSidewalkPosition = lastPart.kind === "access" ? lastPart.path[0] : lastPart.path.at(-1);
      else if (seg.distanceMeters !== 0) previousSidewalkPosition = undefined;
      segments.push(seg);
      if (!seg.isConnected || !Number.isFinite(seg.distanceMeters)) {
        hasDisconnected = true;
      } else {
        totalMeters += seg.distanceMeters;
        totalSeconds += seg.durationSeconds;
      }
    }

    if (hasDisconnected) {
      return {
        distanceMeters: Infinity,
        durationSeconds: Infinity,
        path: [],
        segments,
        isConnected: false,
        evidence: {
          source: "unavailable",
          category: "unavailable",
          providerId: this.providerId,
          profileId: this.profileId,
          reason: "circuit-has-disconnected-legs",
          isNetworkProven: false,
          isCoincident: false,
        },
      };
    }

    const stitchedPath: Coordinate[] = segments.flatMap((s, idx) => (idx === 0 ? s.path : s.path.slice(1)));

    return {
      distanceMeters: totalMeters,
      durationSeconds: totalSeconds,
      path: stitchedPath,
      segments,
      isConnected: true,
      evidence: segments[0]?.evidence ?? {
        source: "network",
        category: "network",
        providerId: this.providerId,
        profileId: this.profileId,
        reason: "derived-from-vehicle-not-certified",
        isNetworkProven: true,
        isCoincident: false,
      },
    };
  }
}
