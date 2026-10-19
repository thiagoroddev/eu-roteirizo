/**
 * providers/syntheticRoadProvider.ts - Provedor viário sintético/geodésico para testes rápidos e fallback.
 *
 * Utilizado quando a malha viária OSM não estiver disponível (ex: cenários sintéticos,
 * modo offline sem cache ou testes de estresse rápido).
 * Conecta qualquer par de coordenadas utilizando a distância de Haversine corrigida
 * por um fator de desvio viário urbano realista (1.25x) e velocidade média de 25 km/h,
 * gerando geometrias diretas e métricas determinísticas e finitas.
 */

import { haversine } from "../../../src/utils/routing/geo";
import type { Coordinate } from "../core/types";
import type { RoadRoutingProvider, RoadRouteSegment } from "./localRoadProvider";

/** Fator de desvio urbano padrão; a rodada do laboratório sem malha usa este, e o dossiê o lê daqui (TASK-BG-094). */
export const DEFAULT_SYNTHETIC_DETOUR_FACTOR = 1.25;

export interface SyntheticRoadProviderOptions {
  /** Fator de desvio viário urbano sobre a distância geodésica reta (padrão: 1.25). */
  readonly detourFactor?: number;
  /** Velocidade média do veículo em km/h (padrão: 25 km/h). */
  readonly vehicleSpeedKmH?: number;
}

export class SyntheticRoadProvider implements RoadRoutingProvider {
  public readonly providerId: string = "synthetic-road";
  public readonly profileId: string;
  private readonly detourFactor: number;
  private readonly speedMetersPerSec: number;

  constructor(options?: SyntheticRoadProviderOptions) {
    this.detourFactor = options?.detourFactor ?? DEFAULT_SYNTHETIC_DETOUR_FACTOR;
    const speedKmH = options?.vehicleSpeedKmH ?? 25;
    this.speedMetersPerSec = (speedKmH * 1000) / 3600;
    this.profileId = `speed=${speedKmH}:detour=${this.detourFactor}`;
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

    const directMeters = haversine(from, to);
    const distanceMeters = Math.max(1, Math.round(directMeters * this.detourFactor));
    const durationSeconds = Math.max(1, Math.round(distanceMeters / this.speedMetersPerSec));

    return {
      distanceMeters,
      durationSeconds,
      path: [from, to],
      streetNames: ["Conexão Geodésica Estimada"],
      isConnected: true,
      evidence: {
        source: "synthetic",
        category: "estimated",
        providerId: this.providerId,
        profileId: this.profileId,
        reason: "haversine-detour-estimate",
        isNetworkProven: false,
        isCoincident: false,
      },
    };
  }
}
