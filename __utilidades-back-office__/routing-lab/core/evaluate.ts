/**
 * core/evaluate.ts - Motor de avaliação independente de rotas e métricas canônicas.
 *
 * Princípio fundamental de neutralidade científica do routing-lab:
 * O avaliador é 100% desacoplado dos algoritmos e heurísticas geradoras.
 * Avalia qualquer sequência de forma objetiva, determinística e sem viés:
 * - Respeita extremos do cenário (início livre/fixo/externo e retorno à origem).
 * - Monta as pernas físicas reais sobre a matriz dirigida ou provedor viário.
 * - Calcula métricas canônicas sem dupla contagem (tempo veicular, caminhada, parada e serviço).
 * - Sinaliza pernas desconectadas (missing) com distância infinita e invalidação de integridade.
 */

import type { RoadRoutingProvider, RoadRouteSegment } from "../providers/localRoadProvider";
import type { DirectedDistanceMatrix, MatrixEntry } from "../providers/matrix";
import { resolveRouteEndpoints } from "./endpoints";
import { computeDeliveryServiceSeconds } from "./evaluateGrouped";
import {
  DEFAULT_OPERATIONAL_ASSUMPTIONS,
  type CanonicalRouteMetrics,
  type Coordinate,
  type NormalizedDelivery,
  type OperationalAssumptions,
  type PathEvidence,
  type RouteLeg,
  type Scenario,
  type ScenarioEndpoints,
  type TimeBreakdown,
  type TimeEvent,
} from "./types";
import { validateRouteIntegrity, type RouteIntegrityResult } from "./validation";

export interface RouteEvaluationOptions {
  /** Tempo padrão de serviço/atendimento por entrega em segundos (padrão: 60s). */
  readonly serviceSecondsPerDelivery?: number;
  /** Custo operacional de parada do veículo em segundos (padrão: 30s). */
  readonly stopOverheadSecondsPerStop?: number;
  /** Velocidade estimada de caminhada a pé em m/s (padrão: 1.2 m/s). */
  readonly walkSpeedMetersPerSec?: number;
  /** Políticas de extremos opcionais para sobrescrever o cenário. */
  readonly endpoints?: ScenarioEndpoints;
  /** Premissas operacionais detalhadas / versionadas. */
  readonly assumptions?: Partial<OperationalAssumptions>;
}

export interface RouteEvaluationResult {
  readonly sequence: readonly string[];
  readonly legs: readonly RouteLeg[];
  readonly metrics: CanonicalRouteMetrics;
  readonly integrity: RouteIntegrityResult;
}

interface HopEndpoint {
  readonly id: string;
  readonly deliveryId: string | null;
  readonly coordinate: Coordinate;
}

/**
 * Avalia uma sequência de entregas de forma independente.
 *
 * @param scenario Cenário de referência.
 * @param sequence Sequência de IDs de entrega propostos.
 * @param routingSource Matriz dirigida pré-computada OU provedor viário dinâmico.
 * @param options Parâmetros operacionais de modelagem de tempo.
 */
export const evaluateRoute = (
  scenario: Scenario,
  sequence: readonly string[],
  routingSource: DirectedDistanceMatrix | RoadRoutingProvider,
  options?: RouteEvaluationOptions
): RouteEvaluationResult => {
  const activeEndpoints = options?.endpoints ?? scenario.endpoints;
  const deliveryMap = new Map<string, NormalizedDelivery>(scenario.deliveries.map((d) => [d.id, d]));

  const orderedDeliveries = sequence.map((id) => deliveryMap.get(id)).filter((d): d is NormalizedDelivery => d !== undefined);

  // 1. Resolver extremos físicos da rota
  const resolvedEndpoints = orderedDeliveries.length > 0 ? resolveRouteEndpoints(activeEndpoints, orderedDeliveries) : null;

  // 2. Construir lista de hops (pontos de transição na rota)
  const hops: HopEndpoint[] = [];

  if (resolvedEndpoints && orderedDeliveries.length > 0) {
    // Se o início for externo, adiciona hop inicial externo
    if (resolvedEndpoints.start.isExternal) {
      hops.push({
        id: resolvedEndpoints.start.id,
        deliveryId: null,
        coordinate: resolvedEndpoints.start.coordinate,
      });
    }

    // Adiciona todas as entregas na sequência
    for (const del of orderedDeliveries) {
      hops.push({
        id: del.id,
        deliveryId: del.id,
        coordinate: del.roadProjection?.position ?? del.coordinate,
      });
    }

    // Se o fim for externo ou retorno à origem
    if (resolvedEndpoints.end.isExternal || activeEndpoints.end.kind === "returnToOrigin") {
      hops.push({
        id: resolvedEndpoints.end.id,
        deliveryId: null,
        coordinate: resolvedEndpoints.end.coordinate,
      });
    }
  }

  // 3. Obter pernas entre cada par consecutivo de hops
  const legs: RouteLeg[] = [];
  const isMatrix = "getEntry" in routingSource;

  for (let i = 0; i < hops.length - 1; i++) {
    const fromHop = hops[i];
    const toHop = hops[i + 1];

    let legData: {
      distanceMeters: number;
      durationSeconds: number;
      isConnected: boolean;
      path: readonly Coordinate[];
      streetNames: readonly string[];
      evidence?: PathEvidence;
      timeBreakdown?: TimeBreakdown;
      timeEvents?: readonly TimeEvent[];
    };

    if (isMatrix) {
      try {
        const lookupFromId = fromHop.id.replace(/-return$/, "");
        const lookupToId = toHop.id.replace(/-return$/, "");
        const entry: MatrixEntry = routingSource.getEntry(lookupFromId, lookupToId);
        legData = {
          distanceMeters: entry.distanceMeters,
          durationSeconds: entry.durationSeconds,
          isConnected: entry.isConnected,
          path: entry.path,
          streetNames: entry.streetNames,
          evidence: entry.evidence,
          timeBreakdown: entry.timeBreakdown,
          timeEvents: entry.timeEvents,
        };
      } catch {
        legData = {
          distanceMeters: Infinity,
          durationSeconds: Infinity,
          isConnected: false,
          path: [],
          streetNames: [],
          evidence: {
            source: "unavailable",
            category: "unavailable",
            providerId: "matrix-lookup-error",
            reason: "entry-missing-in-matrix",
            isNetworkProven: false,
            isCoincident: false,
          },
        };
      }
    } else {
      const segment: RoadRouteSegment = routingSource.findRoute(fromHop.coordinate, toHop.coordinate);
      legData = {
        distanceMeters: segment.distanceMeters,
        durationSeconds: segment.durationSeconds,
        isConnected: segment.isConnected,
        path: segment.path,
        streetNames: segment.streetNames,
        evidence: segment.evidence,
        timeBreakdown: segment.timeBreakdown,
        timeEvents: segment.timeEvents,
      };
    }

    const leg: RouteLeg = {
      fromDeliveryId: fromHop.deliveryId,
      toDeliveryId: toHop.deliveryId,
      vehiclePathCoordinates: legData.path,
      vehicleDistanceMeters: legData.distanceMeters,
      vehicleDurationSeconds: legData.durationSeconds,
      walkDistanceMeters: 0,
      status: legData.isConnected ? "connected" : "missing",
      streetNames: legData.streetNames,
      evidence: legData.evidence,
      ...(legData.timeBreakdown ? { timeBreakdown: legData.timeBreakdown, timeEvents: legData.timeEvents } : {}),
    };

    legs.push(leg);
  }

  // 4. Validar integridade da rota
  const integrity = validateRouteIntegrity(scenario, sequence, activeEndpoints, legs);

  // 5. Calcular métricas canônicas
  const assumptions: OperationalAssumptions = {
    ...DEFAULT_OPERATIONAL_ASSUMPTIONS,
    ...(options?.assumptions ?? {}),
    ...(options?.serviceSecondsPerDelivery !== undefined ? { baseDeliverySeconds: options.serviceSecondsPerDelivery } : {}),
    ...(options?.stopOverheadSecondsPerStop !== undefined ? { stopOverheadSeconds: options.stopOverheadSecondsPerStop } : {}),
    ...(options?.walkSpeedMetersPerSec !== undefined ? { walkingSpeedMps: options.walkSpeedMetersPerSec } : {}),
  };

  const deliveryCount = orderedDeliveries.length;
  const stopCount = deliveryCount; // em roteamento individual, cada entrega é uma parada própria
  let packageCount = 0;
  let estimatedAccessMeters = 0;
  let serviceSeconds = 0;

  for (const del of orderedDeliveries) {
    packageCount += del.packages.length;
    estimatedAccessMeters += del.estimatedAccessMeters;
    if (!options?.assumptions) {
      serviceSeconds += options?.serviceSecondsPerDelivery ?? 60;
    } else {
      serviceSeconds += computeDeliveryServiceSeconds(del, assumptions).serviceSeconds;
    }
  }

  const walkStreetMeters = legs.reduce((acc, leg) => acc + leg.walkDistanceMeters, 0);
  const totalWalkMeters = estimatedAccessMeters + walkStreetMeters;
  const walkingSeconds = assumptions.walkingSpeedMps > 0 ? totalWalkMeters / assumptions.walkingSpeedMps : 0;
  const stopOverheadSeconds = stopCount * assumptions.stopOverheadSeconds;
  const waitSeconds = 0;

  // Soma de distâncias veiculares e tempos de viagem
  let vehicleDistanceMeters = 0;
  let vehicleTravelSeconds = 0;
  let hasMissingLeg = false;

  for (const leg of legs) {
    if (leg.status === "missing" || !Number.isFinite(leg.vehicleDistanceMeters)) {
      hasMissingLeg = true;
      break;
    }
    vehicleDistanceMeters += leg.vehicleDistanceMeters;
    vehicleTravelSeconds += leg.vehicleDurationSeconds;
  }

  if (hasMissingLeg) {
    vehicleDistanceMeters = Infinity;
    vehicleTravelSeconds = Infinity;
  }

  const totalModeledTimeSeconds = hasMissingLeg ? Infinity : vehicleTravelSeconds + walkingSeconds + serviceSeconds + stopOverheadSeconds + waitSeconds;

  const metrics: CanonicalRouteMetrics = {
    vehicleDistanceMeters,
    vehicleTravelSeconds,
    walkStreetMeters,
    estimatedAccessMeters,
    walkingSeconds,
    serviceSeconds,
    stopOverheadSeconds,
    stopCount,
    deliveryCount,
    packageCount,
    waitSeconds,
    totalModeledTimeSeconds,
  };

  return {
    sequence,
    legs,
    metrics,
    integrity,
  };
};
