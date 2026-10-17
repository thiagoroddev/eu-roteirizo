/**
 * providers/localRoadProvider.ts - Provedor de roteirização viária sobre grafo dirigido.
 *
 * Utiliza o A* e o map-matching locais de forma pura e estrita:
 * - Respeita mãos únicas e restrições de manobra do grafo dirigido.
 * - Não faz fallback silencioso para linha reta quando a perna é inacessível na malha;
 *   sinaliza explicitamente `isConnected: false` com distância e duração infinitas.
 */

import type { LatLng } from "../../../src/types/routing";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { pathToLatLngs } from "../../../src/utils/routing/graph";
import { matchToGraph } from "../../../src/utils/routing/match";
import { aStar } from "../../../src/utils/routing/aStar";
import { haversine } from "../../../src/utils/routing/geo";
import type { Coordinate, PathEvidence } from "../core/types";
import type { TimeBreakdown, TimeEvent } from "../core/types";

export interface RoadRouteSegment {
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly path: readonly Coordinate[];
  readonly streetNames: readonly string[];
  readonly isConnected: boolean;
  readonly evidence?: PathEvidence;
  /** Parcelas do tempo, so no motor A* por tempo (TASK-SPIKE-006). */
  readonly timeBreakdown?: TimeBreakdown;
  /** Eventos que somaram tempo no trecho (so no motor A* por tempo, TASK-RF-091). */
  readonly timeEvents?: readonly TimeEvent[];
}

export interface RoadRoutingProvider {
  readonly providerId?: string;
  readonly profileId?: string;
  findRoute(from: Coordinate, to: Coordinate): RoadRouteSegment;
  /**
   * Opcional: os trechos de uma sequencia inteira, cada um partindo de como o veiculo chegou a parada
   * anterior (TASK-BG-085). `null` quando nao da para avaliar a sequencia (ponto fora da malha, trecho
   * sem caminho): quem chama volta a `findRoute` por pares. Motor sem o metodo segue por pares.
   */
  findSequence?(points: readonly Coordinate[]): RoadRouteSegment[] | null;
}

export interface LocalRoadProviderOptions {
  /** Velocidade média do veículo em km/h (padrão: 25 km/h para rotas urbanas). */
  readonly vehicleSpeedKmH?: number;
  /** Se verdadeiro, usa estimativa urbana finita quando o par é inacessível no grafo OSM. */
  readonly fallbackOnUnreachable?: boolean;
}

export class LocalRoadProvider implements RoadRoutingProvider {
  public readonly providerId: string = "local-road";
  public readonly profileId: string;
  private readonly graph: RoadGraph | null;
  private readonly vehicleSpeedMetersPerSec: number;
  private readonly fallbackOnUnreachable: boolean;

  constructor(graph: RoadGraph | null, options?: LocalRoadProviderOptions) {
    this.graph = graph;
    const speedKmH = options?.vehicleSpeedKmH ?? 25;
    this.vehicleSpeedMetersPerSec = (speedKmH * 1000) / 3600;
    this.fallbackOnUnreachable = options?.fallbackOnUnreachable ?? false;
    this.profileId = `speed=${speedKmH}:fallback=${this.fallbackOnUnreachable}`;
  }

  private createFallbackSegment(from: Coordinate, to: Coordinate): RoadRouteSegment {
    if (!this.fallbackOnUnreachable) {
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
          reason: "unreachable-no-network-path",
          isNetworkProven: false,
          isCoincident: false,
        },
      };
    }
    const straightMeters = haversine(from as LatLng, to as LatLng);
    const distanceMeters = Math.max(10, Math.round(straightMeters * 1.35));
    const durationSeconds = Math.max(2, Math.round(distanceMeters / this.vehicleSpeedMetersPerSec));
    return {
      distanceMeters,
      durationSeconds,
      path: [from, to],
      streetNames: ["Conexão Urbana Estimada"],
      isConnected: true,
      evidence: {
        source: "fallback",
        category: "estimated",
        providerId: this.providerId,
        profileId: this.profileId,
        reason: "unreachable-fallback-urban-estimate",
        isNetworkProven: false,
        isCoincident: false,
      },
    };
  }

  public findRoute(from: Coordinate, to: Coordinate): RoadRouteSegment {
    // Mesma coordenada: deslocamento nulo
    if (from.lat === to.lat && from.lng === to.lng) {
      return {
        distanceMeters: 0,
        durationSeconds: 0,
        path: [from],
        streetNames: [],
        isConnected: true,
        evidence: {
          source: "coincident",
          category: "network",
          providerId: this.providerId,
          profileId: this.profileId,
          reason: "coincident-coordinates",
          isNetworkProven: true,
          isCoincident: true,
        },
      };
    }

    if (!this.graph || this.graph.coords.size === 0) {
      return this.createFallbackSegment(from, to);
    }

    const fromMatch = matchToGraph(this.graph, from as LatLng);
    if (!fromMatch) {
      return this.createFallbackSegment(from, to);
    }

    const toMatch = matchToGraph(fromMatch.graph, to as LatLng);
    if (!toMatch) {
      return this.createFallbackSegment(from, to);
    }

    const { path, distance } = aStar(toMatch.graph, fromMatch.node, toMatch.node);
    if (!path) {
      return this.createFallbackSegment(from, to);
    }

    const streetPath = pathToLatLngs(toMatch.graph, path);

    // Extrair nomes de ruas únicos pelo percurso
    const streetNamesSet = new Set<string>();
    for (let i = 0; i < path.length - 1; i++) {
      const u = path[i];
      const v = path[i + 1];
      const edges = toMatch.graph.adj.get(u) ?? [];
      const edge = edges.find((e) => e.to === v);
      if (edge?.wayName && edge.wayName !== "via") {
        streetNamesSet.add(edge.wayName);
      }
    }

    const durationSeconds = distance / this.vehicleSpeedMetersPerSec;

    return {
      distanceMeters: distance,
      durationSeconds,
      path: [from, ...streetPath, to],
      streetNames: Array.from(streetNamesSet),
      isConnected: true,
      evidence: {
        source: "network",
        category: "network",
        providerId: this.providerId,
        profileId: this.profileId,
        reason: "osm-graph-astar",
        isNetworkProven: true,
        isCoincident: false,
      },
    };
  }
}
