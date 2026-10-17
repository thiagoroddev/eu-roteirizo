/**
 * core/evaluateGrouped.ts - Avaliador canônico de soluções agrupadas (LabStop) e circuitos pedestres.
 *
 * Princípio da Régua Física Unificada:
 * Avalia qualquer partição de paradas (agrupadas ou singletons) calculando com rigor físico:
 * 1. Pernas veiculares entre as âncoras das paradas consecutivas.
 * 2. Circuitos pedestres fechados dentro de cada parada (âncora -> membros -> âncora), inclusive na última parada.
 * 3. Acessos fora da rede (do pino ao eixo viário, com política de ida e volta).
 * 4. Atendimento detalhado por unidade de entrega e pacotes adicionais.
 * 5. Overhead por parada veicular (estacionamento, manobra, saída e partida).
 * 6. Duração total modelada da jornada.
 */

import type { RoadRoutingProvider, RoadRouteSegment } from "../providers/localRoadProvider";
import type { WalkingCircuitResult, WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { resolveRouteEndpoints } from "./endpoints";
import type {
  CanonicalRouteMetrics,
  Coordinate,
  GroupedSolution,
  LabStop,
  NormalizedDelivery,
  OperationalAssumptions,
  RouteLeg,
  Scenario,
  ScenarioEndpoints,
  StopMetrics,
  TechnicalValidity,
} from "./types";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "./types";
import { walkTarget } from "./vehicleAnchor";
import { buildStopWalkLegs } from "./walkBreakdown";

export interface GroupedEvaluationOptions {
  /** Pressupostos operacionais de velocidade, tempos de atendimento e overhead. */
  readonly assumptions?: Partial<OperationalAssumptions>;
  /** Políticas de extremos opcionais para sobrescrever o cenário. */
  readonly endpoints?: ScenarioEndpoints;
}

export interface GroupedEvaluationResult extends GroupedSolution {
  readonly stopSequence: readonly string[];
  readonly stopMetrics: readonly StopMetrics[];
  readonly metrics: CanonicalRouteMetrics;
  readonly legs: readonly RouteLeg[];
  readonly validity: TechnicalValidity;
  readonly validityErrors?: readonly string[];
}

/**
 * Calcula o tempo de serviço de uma entrega com base no modelo de atendimento.
 */
export const computeDeliveryServiceSeconds = (delivery: NormalizedDelivery, assumptions: OperationalAssumptions): { serviceSeconds: number; unitCount: number } => {
  const { serviceTimeModel, baseDeliverySeconds, additionalPackageSeconds } = assumptions;
  const packages = delivery.packages ?? [];
  const pkgCount = Math.max(1, packages.length);

  if (serviceTimeModel === "legacy_constant") {
    return { serviceSeconds: baseDeliverySeconds, unitCount: 1 };
  }

  if (serviceTimeModel === "per_point_and_package") {
    // Perfil experimental do contrato: base por ponto + adicional por cada pacote
    const serviceSeconds = baseDeliverySeconds + packages.length * additionalPackageSeconds;
    return { serviceSeconds, unitCount: 1 };
  }

  // Perfil de compatibilidade do app: unidades de entrega + adicionais por pacote além da unidade
  const unitKeys = new Set<string>();
  for (const pkg of packages) {
    if (pkg.deliveryUnitKey) {
      unitKeys.add(pkg.deliveryUnitKey);
    }
  }

  const unitCount = unitKeys.size > 0 ? unitKeys.size : 1;
  const extraPackages = Math.max(0, pkgCount - unitCount);
  const serviceSeconds = unitCount * baseDeliverySeconds + extraPackages * additionalPackageSeconds;

  return { serviceSeconds, unitCount };
};

/** Decomposição do atendimento de um conjunto de entregas: `baseCount × baseSeconds + extraCount × extraSeconds`. */
export interface DeliveryServiceSummary {
  readonly serviceTimeModel: OperationalAssumptions["serviceTimeModel"];
  /** Unidades de entrega (perfil do app) ou pontos (demais modelos). */
  readonly baseCount: number;
  readonly baseSeconds: number;
  /** Pacotes além da unidade (perfil do app), todos os pacotes (por ponto e pacote) ou 0 (constante). */
  readonly extraCount: number;
  readonly extraSeconds: number;
  readonly totalSeconds: number;
}

/**
 * Soma o atendimento das entregas pela mesma regra de `computeDeliveryServiceSeconds` e devolve as parcelas
 * (TASK-BG-067). Depende só das entregas e das premissas, não da receita: é igual em todas as receitas que
 * cobrem o mesmo universo.
 */
export const summarizeDeliveryService = (deliveries: readonly NormalizedDelivery[], assumptions: OperationalAssumptions): DeliveryServiceSummary => {
  let baseCount = 0;
  let extraCount = 0;
  let totalSeconds = 0;
  for (const delivery of deliveries) {
    const { serviceSeconds, unitCount } = computeDeliveryServiceSeconds(delivery, assumptions);
    const packages = delivery.packages?.length ?? 0;
    totalSeconds += serviceSeconds;
    if (assumptions.serviceTimeModel === "legacy_constant") {
      baseCount += 1;
    } else if (assumptions.serviceTimeModel === "per_point_and_package") {
      baseCount += 1;
      extraCount += packages;
    } else {
      baseCount += unitCount;
      extraCount += Math.max(0, Math.max(1, packages) - unitCount);
    }
  }
  return {
    serviceTimeModel: assumptions.serviceTimeModel,
    baseCount,
    baseSeconds: assumptions.baseDeliverySeconds,
    extraCount,
    extraSeconds: assumptions.serviceTimeModel === "legacy_constant" ? 0 : assumptions.additionalPackageSeconds,
    totalSeconds,
  };
};

/**
 * Avalia uma partição de paradas agrupadas sobre um cenário.
 *
 * @param scenario Cenário de referência.
 * @param stops Lista de paradas (LabStop) contendo âncoras e membros.
 * @param roadProvider Provedor de roteirização veicular entre âncoras.
 * @param walkingProvider Provedor de roteirização pedestre para circuitos.
 * @param options Parâmetros de extremos e pressupostos operacionais.
 */
export const evaluateGroupedSolution = (
  scenario: Scenario,
  stops: readonly LabStop[],
  roadProvider: RoadRoutingProvider,
  walkingProvider: WalkingRoutingProvider,
  options?: GroupedEvaluationOptions
): GroupedEvaluationResult => {
  const assumptions: OperationalAssumptions = {
    ...DEFAULT_OPERATIONAL_ASSUMPTIONS,
    ...options?.assumptions,
  };

  const activeEndpoints = options?.endpoints ?? scenario.endpoints;
  const deliveryMap = new Map<string, NormalizedDelivery>(scenario.deliveries.map((d) => [d.id, d]));

  const stopSequence = stops.map((s) => s.id);
  const stopMetricsList: StopMetrics[] = [];
  const validityErrors: string[] = [];

  let totalWalkStreetMeters = 0;
  let totalEstimatedAccessMeters = 0;
  let totalServiceSeconds = 0;
  let totalPackageCount = 0;
  let totalDeliveryCount = 0;
  let hasMissingWalkingLeg = false;

  const accessFactor = assumptions.accessPolicy === "one_way" ? 1 : 2;

  // 1. Avaliar circuitos pedestres e atendimento dentro de cada parada
  for (const stop of stops) {
    const memberDeliveries: NormalizedDelivery[] = [];
    for (const delId of stop.deliveryIds) {
      const del = deliveryMap.get(delId);
      if (del) {
        memberDeliveries.push(del);
      } else {
        validityErrors.push(`Entrega "${delId}" da parada "${stop.id}" não existe no cenário.`);
      }
    }

    totalDeliveryCount += memberDeliveries.length;

    // Circuito pedestre fechado pela rede: âncora -> em frente ao membro 1 -> ... -> âncora. O trecho final
    // até cada pino entra abaixo, como acesso ida e volta (TASK-BG-043).
    const anchorCoord = stop.anchor.position;
    const memberCoords = memberDeliveries.map(walkTarget);
    // O pino de cada endereço decide o lado da calçada desenhada (TASK-BG-041)
    const circuit: WalkingCircuitResult = walkingProvider.findWalkingCircuit(anchorCoord, memberCoords, { sideHints: memberDeliveries.map((d) => d.coordinate) });

    let stopWalkStreetMeters = circuit.distanceMeters;
    if (!circuit.isConnected || !Number.isFinite(circuit.distanceMeters)) {
      hasMissingWalkingLeg = true;
      stopWalkStreetMeters = Infinity;
      validityErrors.push(`Parada "${stop.id}" possui pernas pedestres desconectadas na malha.`);
    }

    // Acessos fora da rede (ida e volta do pino ao eixo viário)
    let stopAccessMeters = 0;
    let stopServiceSeconds = 0;
    let stopUnitsCount = 0;
    let stopPackages = 0;

    for (const del of memberDeliveries) {
      stopAccessMeters += (del.estimatedAccessMeters || 0) * accessFactor;
      stopPackages += del.packages?.length ?? 1;

      const { serviceSeconds, unitCount } = computeDeliveryServiceSeconds(del, assumptions);
      stopServiceSeconds += serviceSeconds;
      stopUnitsCount += unitCount;
    }

    totalPackageCount += stopPackages;
    totalServiceSeconds += stopServiceSeconds;

    const stopTotalWalkMeters = Number.isFinite(stopWalkStreetMeters) ? stopWalkStreetMeters + stopAccessMeters : Infinity;
    const stopWalkingSeconds = Number.isFinite(stopTotalWalkMeters) ? Math.round(stopTotalWalkMeters / assumptions.walkingSpeedMps) : Infinity;

    if (Number.isFinite(stopWalkStreetMeters)) {
      totalWalkStreetMeters += stopWalkStreetMeters;
    }
    totalEstimatedAccessMeters += stopAccessMeters;

    const stopOverheadSeconds = assumptions.stopOverheadSeconds;
    const totalStopSeconds = Number.isFinite(stopWalkingSeconds) ? stopWalkingSeconds + stopServiceSeconds + stopOverheadSeconds : Infinity;

    stopMetricsList.push({
      stopId: stop.id,
      walkStreetMeters: stopWalkStreetMeters,
      estimatedAccessMeters: stopAccessMeters,
      totalWalkMeters: stopTotalWalkMeters,
      walkingSeconds: stopWalkingSeconds,
      serviceSeconds: stopServiceSeconds,
      overheadSeconds: stopOverheadSeconds,
      totalStopSeconds,
      deliveryCount: memberDeliveries.length,
      packageCount: stopPackages,
      deliveryUnitCount: stopUnitsCount,
      walkCircuitPath: circuit.path,
      walkSegments: circuit.segments,
      walkLegs: circuit.isConnected
        ? buildStopWalkLegs(
            circuit.segments.map((segment) => segment.distanceMeters),
            memberDeliveries,
            assumptions
          )
        : [],
    });
  }

  // 2. Avaliar pernas veiculares entre as âncoras das paradas consecutivas
  const legs: RouteLeg[] = [];
  let vehicleDistanceMeters = 0;
  let vehicleTravelSeconds = 0;
  let hasMissingVehicleLeg = false;

  if (stops.length > 0) {
    // 2.1 Resolver extremos
    const firstDelivery = deliveryMap.get(stops[0].deliveryIds[0]);
    const lastDelivery = deliveryMap.get(stops[stops.length - 1].deliveryIds[stops[stops.length - 1].deliveryIds.length - 1]);
    const dummyDeliveries = [firstDelivery, lastDelivery].filter((d): d is NormalizedDelivery => d !== undefined);
    const resolvedEndpoints = dummyDeliveries.length > 0 ? resolveRouteEndpoints(activeEndpoints, dummyDeliveries) : null;

    interface Hop {
      readonly id: string;
      readonly fromDeliveryId: string | null;
      readonly toDeliveryId: string | null;
      readonly coordinate: Coordinate;
      readonly isExternal: boolean;
    }

    const hops: Hop[] = [];

    // Ponto de início externo (se houver)
    if (resolvedEndpoints?.start.isExternal) {
      hops.push({
        id: resolvedEndpoints.start.id,
        fromDeliveryId: null,
        toDeliveryId: stops[0].deliveryIds[0] ?? null,
        coordinate: resolvedEndpoints.start.coordinate,
        isExternal: true,
      });
    }

    // Âncoras de cada parada
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      const nextStop = stops[i + 1];
      hops.push({
        id: s.id,
        fromDeliveryId: s.deliveryIds[0] ?? null,
        toDeliveryId: nextStop ? (nextStop.deliveryIds[0] ?? null) : null,
        coordinate: s.anchor.position,
        isExternal: false,
      });
    }

    // Ponto de fim externo ou retorno à origem
    if (resolvedEndpoints?.end.isExternal || activeEndpoints.end.kind === "returnToOrigin") {
      const returnTargetCoord =
        resolvedEndpoints?.end.coordinate ??
        (activeEndpoints.start.kind === "externalCoordinate" && activeEndpoints.start.externalCoordinate ? activeEndpoints.start.externalCoordinate : stops[0].anchor.position);

      hops.push({
        id: resolvedEndpoints?.end.id ?? "return-origin",
        fromDeliveryId: stops[stops.length - 1].deliveryIds[0] ?? null,
        toDeliveryId: null, // Retorno não atende nova entrega
        coordinate: returnTargetCoord,
        isExternal: true,
      });
    }

    // Pernas viárias entre cada par consecutivo de hops. O motor que avalia a sequência inteira faz cada perna
    // partir de como o veículo chegou à parada anterior (TASK-BG-085); sem ele, ou sem resposta, por pares.
    const sequence = roadProvider.findSequence?.(hops.map((h) => h.coordinate)) ?? null;
    const sequenceLegs = sequence && sequence.length === hops.length - 1 ? sequence : null;
    for (let i = 0; i < hops.length - 1; i++) {
      const fromHop = hops[i];
      const toHop = hops[i + 1];

      const segment: RoadRouteSegment = sequenceLegs?.[i] ?? roadProvider.findRoute(fromHop.coordinate, toHop.coordinate);

      const leg: RouteLeg = {
        fromDeliveryId: fromHop.isExternal ? null : fromHop.fromDeliveryId,
        toDeliveryId: toHop.isExternal ? null : toHop.fromDeliveryId,
        vehiclePathCoordinates: segment.path,
        vehicleDistanceMeters: segment.distanceMeters,
        vehicleDurationSeconds: segment.durationSeconds,
        walkDistanceMeters: 0,
        status: segment.isConnected ? "connected" : "missing",
        streetNames: segment.streetNames,
        evidence: segment.evidence,
        ...(segment.timeBreakdown ? { timeBreakdown: segment.timeBreakdown, timeEvents: segment.timeEvents } : {}),
      };

      legs.push(leg);

      if (!segment.isConnected || !Number.isFinite(segment.distanceMeters)) {
        hasMissingVehicleLeg = true;
        validityErrors.push(`Perna veicular entre "${fromHop.id}" e "${toHop.id}" está desconectada.`);
      } else {
        vehicleDistanceMeters += segment.distanceMeters;
        vehicleTravelSeconds += segment.durationSeconds;
      }
    }
  }

  // 3. Agregar métricas canônicas globais
  const stopCount = stops.length;
  const stopOverheadSeconds = stopCount * assumptions.stopOverheadSeconds;
  const totalWalkMeters = totalWalkStreetMeters + totalEstimatedAccessMeters;
  const totalWalkingSeconds = Number.isFinite(totalWalkMeters) ? Math.round(totalWalkMeters / assumptions.walkingSpeedMps) : Infinity;

  const isInvalid = hasMissingVehicleLeg || hasMissingWalkingLeg || validityErrors.length > 0;

  if (isInvalid) {
    if (hasMissingVehicleLeg) {
      vehicleDistanceMeters = Infinity;
      vehicleTravelSeconds = Infinity;
    }
    if (hasMissingWalkingLeg) {
      totalWalkStreetMeters = Infinity;
    }
  }

  const totalModeledTimeSeconds = isInvalid ? Infinity : vehicleTravelSeconds + totalWalkingSeconds + totalServiceSeconds + stopOverheadSeconds;

  const metrics: CanonicalRouteMetrics = {
    vehicleDistanceMeters,
    vehicleTravelSeconds,
    walkStreetMeters: totalWalkStreetMeters,
    estimatedAccessMeters: totalEstimatedAccessMeters,
    walkingSeconds: totalWalkingSeconds,
    serviceSeconds: totalServiceSeconds,
    stopOverheadSeconds,
    stopCount,
    deliveryCount: totalDeliveryCount,
    packageCount: totalPackageCount,
    waitSeconds: 0,
    totalModeledTimeSeconds,
  };

  const validity: TechnicalValidity = isInvalid ? "invalid" : "valid";

  return {
    stops,
    stopSequence,
    stopMetrics: stopMetricsList,
    metrics,
    legs,
    validity,
    validityErrors: validityErrors.length > 0 ? validityErrors : undefined,
  };
};
