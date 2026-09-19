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
import type { Coordinate } from "../core/types";

export interface RoadRouteSegment {
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly path: readonly Coordinate[];
  readonly streetNames: readonly string[];
  readonly isConnected: boolean;
}

export interface RoadRoutingProvider {
  findRoute(from: Coordinate, to: Coordinate): RoadRouteSegment;
}

export interface LocalRoadProviderOptions {
  /** Velocidade média do veículo em km/h (padrão: 25 km/h para rotas urbanas). */
  readonly vehicleSpeedKmH?: number;
}

export class LocalRoadProvider implements RoadRoutingProvider {
  private readonly graph: RoadGraph | null;
  private readonly vehicleSpeedMetersPerSec: number;

  constructor(graph: RoadGraph | null, options?: LocalRoadProviderOptions) {
    this.graph = graph;
    const speedKmH = options?.vehicleSpeedKmH ?? 25;
    this.vehicleSpeedMetersPerSec = (speedKmH * 1000) / 3600;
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
      };
    }

    if (!this.graph || this.graph.coords.size === 0) {
      return {
        distanceMeters: Infinity,
        durationSeconds: Infinity,
        path: [],
        streetNames: [],
        isConnected: false,
      };
    }

    const fromMatch = matchToGraph(this.graph, from as LatLng);
    if (!fromMatch) {
      return {
        distanceMeters: Infinity,
        durationSeconds: Infinity,
        path: [],
        streetNames: [],
        isConnected: false,
      };
    }

    const toMatch = matchToGraph(fromMatch.graph, to as LatLng);
    if (!toMatch) {
      return {
        distanceMeters: Infinity,
        durationSeconds: Infinity,
        path: [],
        streetNames: [],
        isConnected: false,
      };
    }

    const { path, distance } = aStar(toMatch.graph, fromMatch.node, toMatch.node);
    if (!path) {
      return {
        distanceMeters: Infinity,
        durationSeconds: Infinity,
        path: [],
        streetNames: [],
        isConnected: false,
      };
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
    };
  }
}
