/**
 * grouping/constraints.ts - O que toda receita de agrupamento inicial reusa (TASK-BG-046).
 *
 * Contrato de entrada e saída das receitas, limites do card (raio de busca desde a âncora, pacotes,
 * distância a pé desde a parada e circuito, os dois com o trecho final), entregas fixadas como extremos em
 * paradas próprias, orçamento e cancelamento, validação e assinatura da partição. Uma receita nova só
 * decide como montar os grupos.
 */

import { haversine } from "../../../src/utils/routing/geo";
import type { GroupingConfig } from "../core/grouping";
import { validateGroupingPartition } from "../core/grouping";
import { sha256 } from "../core/manifest";
import type { Coordinate, LabStop, NormalizedDelivery, OperationalAssumptions, Scenario } from "../core/types";
import type { WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { walkTarget } from "../core/vehicleAnchor";
import { countedFinalLegMeters } from "../core/walkBreakdown";
import { BudgetController, BudgetExhaustedError, ExecutionCancelledError } from "../core/budget";

export interface PreRoutingGroupingOptions extends Partial<GroupingConfig> {
  readonly chunkSize?: number;
  /** Política de acesso da rodada: o trecho final entra ida e volta ou só ida no limite de circuito (TASK-BG-043). */
  readonly accessPolicy?: OperationalAssumptions["accessPolicy"];
  readonly budget?: {
    readonly maxOperations?: number;
    readonly signal?: AbortSignal;
    readonly controller?: BudgetController;
  };
}

export interface PreRoutingGroupingResult {
  readonly stops: readonly LabStop[];
  readonly partitionSignature: string;
  readonly config: GroupingConfig;
  readonly exclusionReasons: Readonly<Record<string, readonly string[]>>;
  readonly operationsCount: number;
}

/** Caminhada do circuito como a conta usa: rede + trecho final de cada endereço pela política de acesso (TASK-BG-043). */
export const circuitWalkMeters = (networkMeters: number, members: readonly NormalizedDelivery[], options?: PreRoutingGroupingOptions): number =>
  networkMeters + members.reduce((sum, member) => sum + countedFinalLegMeters(member, { accessPolicy: options?.accessPolicy ?? "round_trip" }), 0);

/** Conta operações e confere orçamento e cancelamento da fase de agrupamento. */
export function createBudgetChecker(options?: PreRoutingGroupingOptions): { readonly check: () => void; readonly count: () => number } {
  let operations = 0;
  return {
    check: () => {
      operations++;
      if (options?.budget?.controller) {
        options.budget.controller.setPhase("grouping");
        options.budget.controller.checkCancelled();
        options.budget.controller.consumeOperations(1);
      }
      if (options?.budget?.signal?.aborted) {
        throw new ExecutionCancelledError(typeof options.budget.signal.reason === "string" ? options.budget.signal.reason : "Operação de agrupamento cancelada pelo sinal de controle.", "grouping");
      }
      if (options?.budget?.maxOperations && operations > options.budget.maxOperations) {
        throw new BudgetExhaustedError("maxOperations", `Orçamento de operações de agrupamento esgotado (${options.budget.maxOperations}).`, "grouping");
      }
    },
    count: () => operations,
  };
}

/** Entregas fixadas como início ou fim da rota ficam em paradas próprias; as demais podem ser agrupadas. */
export function splitFixedDeliveries(scenario: Scenario): { readonly fixed: readonly NormalizedDelivery[]; readonly candidates: readonly NormalizedDelivery[] } {
  const fixedIds = new Set<string>();
  if (scenario.endpoints.start.kind === "fixedDelivery" && scenario.endpoints.start.deliveryId) fixedIds.add(scenario.endpoints.start.deliveryId);
  if (scenario.endpoints.end.kind === "fixedDelivery" && scenario.endpoints.end.deliveryId) fixedIds.add(scenario.endpoints.end.deliveryId);
  return { fixed: scenario.deliveries.filter((d) => fixedIds.has(d.id)), candidates: scenario.deliveries.filter((d) => !fixedIds.has(d.id)) };
}

/** Parada de um endereço só, com a âncora em frente a ele. */
export const singletonStop = (delivery: NormalizedDelivery): LabStop => ({
  id: `stop_${delivery.pointId}`,
  anchor: delivery.roadProjection,
  deliveryIds: [delivery.id],
  packageCount: delivery.packages.length,
  kind: "singleton",
  importedSequence: delivery.importedSequence,
  notes: delivery.notes,
});

/** Valida a conservação de entregas e pacotes e assina a partição. */
export function finalizeGrouping(
  scenario: Scenario,
  stops: readonly LabStop[],
  config: GroupingConfig,
  exclusionReasons: Readonly<Record<string, readonly string[]>>,
  operationsCount: number
): PreRoutingGroupingResult {
  const validation = validateGroupingPartition(scenario, stops);
  if (!validation.isValid || !validation.isComplete) {
    throw new Error(`Partição de agrupamento inválida ou incompleta: ${validation.errors.join("; ")}. Faltando: ${validation.missingDeliveryIds.join(", ")}`);
  }
  const serialized = stops.map((s) => `${s.id}:${s.anchor.position.lat},${s.anchor.position.lng}:${s.deliveryIds.join(",")}`).join("|");
  return { stops, partitionSignature: sha256(serialized), config, exclusionReasons, operationsCount };
}

/** Ordem geográfica estável (latitude, depois longitude): desempate que não depende da ordem do romaneio. */
export const compareCoordinates = (a: Coordinate, b: Coordinate): number => a.lat - b.lat || a.lng - b.lng;

export interface CandidateStop {
  /** Membros na ordem do circuito a pé a partir da âncora. */
  readonly members: readonly NormalizedDelivery[];
  readonly anchorMember: NormalizedDelivery;
  readonly networkMeters: number;
  /** Rede + trecho final pela política de acesso: a caminhada da parada. */
  readonly walkMeters: number;
  readonly maxWalkFromAnchorMeters: number;
}

/**
 * Avalia um grupo com a âncora no ponto em frente a `anchorMember`: circuito por inserção mais barata a
 * partir da âncora (membros em ordem geográfica) e limites do card. Devolve o motivo quando não cabe.
 */
export function evaluateCandidateStop(
  members: readonly NormalizedDelivery[],
  anchorMember: NormalizedDelivery,
  segmentMeters: (from: Coordinate, to: Coordinate) => number,
  config: GroupingConfig,
  options?: PreRoutingGroupingOptions
): CandidateStop | { readonly reason: string } {
  const anchor = walkTarget(anchorMember);
  const packages = members.reduce((sum, m) => sum + m.packages.length, 0);
  if (members.length > 1) {
    if (config.maxPackagesPerStop && packages > config.maxPackagesPerStop) return { reason: `exceeded_max_packages_(${packages} > ${config.maxPackagesPerStop})` };
    const radius = config.searchRadiusMeters ?? config.maxWalkingRadiusMeters;
    const far = members.find((m) => haversine(anchor, m.coordinate) > radius);
    if (far) return { reason: `exceeded_search_radius_(${Math.round(haversine(anchor, far.coordinate))}m > ${radius}m)` };
  }
  const maxWalkFromAnchorMeters = Math.max(...members.map((m) => segmentMeters(anchor, walkTarget(m)) + (m.estimatedAccessMeters ?? 0)));
  if (members.length > 1 && config.maxWalkFromStopMeters && maxWalkFromAnchorMeters > config.maxWalkFromStopMeters) {
    return { reason: `exceeded_max_walk_from_stop_(${Math.round(maxWalkFromAnchorMeters)}m > ${config.maxWalkFromStopMeters}m)` };
  }
  const ordered: NormalizedDelivery[] = [];
  for (const member of [...members].sort((a, b) => compareCoordinates(a.coordinate, b.coordinate))) {
    let bestCost = Infinity;
    let bestAt = 0;
    for (let i = 0; i <= ordered.length; i++) {
      const prev = i === 0 ? anchor : walkTarget(ordered[i - 1]);
      const next = i === ordered.length ? anchor : walkTarget(ordered[i]);
      const cost = segmentMeters(prev, walkTarget(member)) + segmentMeters(walkTarget(member), next) - segmentMeters(prev, next);
      if (cost < bestCost) {
        bestCost = cost;
        bestAt = i;
      }
    }
    ordered.splice(bestAt, 0, member);
  }
  const hops = [anchor, ...ordered.map(walkTarget), anchor];
  let networkMeters = 0;
  for (let i = 0; i + 1 < hops.length; i++) networkMeters += segmentMeters(hops[i], hops[i + 1]);
  if (!Number.isFinite(networkMeters)) return { reason: "circuit_disconnected" };
  const walkMeters = circuitWalkMeters(networkMeters, members, options);
  if (members.length > 1 && config.maxLoopStreetMeters && walkMeters > config.maxLoopStreetMeters) {
    return { reason: `exceeded_max_loop_street_(${Math.round(walkMeters)}m > ${config.maxLoopStreetMeters}m)` };
  }
  const totalWalk = networkMeters + members.reduce((sum, m) => sum + (m.estimatedAccessMeters || 0) * 2, 0);
  if (members.length > 1 && config.maxTotalWalkMeters && totalWalk > config.maxTotalWalkMeters) {
    return { reason: `exceeded_max_total_walk_(${Math.round(totalWalk)}m > ${config.maxTotalWalkMeters}m)` };
  }
  return { members: ordered, anchorMember, networkMeters, walkMeters, maxWalkFromAnchorMeters };
}

/** Distância a pé pela rede entre dois pontos, com cache; trecho desconectado vale infinito. */
export function createSegmentMeters(walkingProvider: WalkingRoutingProvider): (from: Coordinate, to: Coordinate) => number {
  const cache = new Map<string, number>();
  return (from, to) => {
    if (from.lat === to.lat && from.lng === to.lng) return 0;
    const key = `${from.lat},${from.lng}>${to.lat},${to.lng}`;
    let meters = cache.get(key);
    if (meters === undefined) {
      const segment = walkingProvider.findWalkingSegment(from, to);
      meters = segment.isConnected && Number.isFinite(segment.distanceMeters) ? segment.distanceMeters : Infinity;
      cache.set(key, meters);
    }
    return meters;
  };
}
