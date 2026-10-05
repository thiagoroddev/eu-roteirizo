/**
 * grouping/hierarchical.ts - Receita de agrupamento "Hierárquico por proximidade" (TASK-BG-046).
 *
 * Agrupamento hierárquico aglomerativo com restrições: cada endereço começa sozinho; a cada passo junta o
 * par de grupos próximos que menos aumenta a caminhada (rede + trecho final), enquanto os limites do card
 * deixam. A âncora de cada grupo é o ponto em frente a um dos membros que minimiza o circuito (e, empatado,
 * a maior caminhada desde a parada). Desempates pela coordenada: o resultado não depende da ordem do
 * romaneio.
 */

import { haversine } from "../../../src/utils/routing/geo";
import { createDefaultGroupingConfig, createSingletonStops } from "../core/grouping";
import type { LabStop, NormalizedDelivery, Scenario } from "../core/types";
import type { WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { yieldToEventLoop } from "../core/budget";
import {
  compareCoordinates,
  createBudgetChecker,
  createSegmentMeters,
  evaluateCandidateStop,
  finalizeGrouping,
  singletonStop,
  splitFixedDeliveries,
  type CandidateStop,
  type PreRoutingGroupingOptions,
  type PreRoutingGroupingResult,
} from "./constraints";

interface Cluster {
  readonly key: number;
  readonly stop: CandidateStop;
  /** Coordenadas dos membros em ordem geográfica: identidade estável do grupo para desempate. */
  readonly signature: string;
}

interface MergeCandidate {
  readonly a: number;
  readonly b: number;
  readonly merged: CandidateStop;
  readonly addedMeters: number;
  readonly signature: string;
}

const signatureOf = (members: readonly NormalizedDelivery[]): string =>
  [...members]
    .sort((x, y) => compareCoordinates(x.coordinate, y.coordinate))
    .map((m) => `${m.coordinate.lat},${m.coordinate.lng}`)
    .join("|");

export function buildHierarchicalGroups(scenario: Scenario, walkingProvider: WalkingRoutingProvider, options?: PreRoutingGroupingOptions): PreRoutingGroupingResult {
  const config = createDefaultGroupingConfig(options);
  const budget = createBudgetChecker(options);
  if (!config.enabled) return finalizeGrouping(scenario, createSingletonStops(scenario.deliveries), config, {}, 0);

  const segmentMeters = createSegmentMeters(walkingProvider);
  const exclusionReasons: Record<string, string[]> = {};
  const recordExclusion = (members: readonly NormalizedDelivery[], reason: string) => {
    for (const member of members) {
      const reasons = (exclusionReasons[member.id] ??= []);
      if (!reasons.includes(reason)) reasons.push(reason);
    }
  };

  // Melhor âncora: o ponto em frente a um dos membros com o menor circuito; empate pela menor caminhada desde a parada e pela coordenada.
  const bestStop = (members: readonly NormalizedDelivery[]): CandidateStop | { reason: string } => {
    let best: CandidateStop | null = null;
    let firstReason = "no_feasible_anchor";
    for (const anchorMember of [...members].sort((x, y) => compareCoordinates(x.coordinate, y.coordinate))) {
      budget.check();
      const candidate = evaluateCandidateStop(members, anchorMember, segmentMeters, config, options);
      if ("reason" in candidate) {
        if (!best) firstReason = candidate.reason;
        continue;
      }
      if (
        !best ||
        candidate.walkMeters < best.walkMeters - 1e-9 ||
        (Math.abs(candidate.walkMeters - best.walkMeters) <= 1e-9 && candidate.maxWalkFromAnchorMeters < best.maxWalkFromAnchorMeters - 1e-9)
      ) {
        best = candidate;
      }
    }
    return best ?? { reason: firstReason };
  };

  const { fixed, candidates } = splitFixedDeliveries(scenario);
  const radius = config.searchRadiusMeters ?? config.maxWalkingRadiusMeters;
  const clusters = new Map<number, Cluster>();
  let nextKey = 0;
  for (const delivery of [...candidates].sort((x, y) => compareCoordinates(x.coordinate, y.coordinate))) {
    const stop = bestStop([delivery]);
    if ("reason" in stop) throw new Error(`Endereço ${delivery.id} sem parada própria: ${stop.reason}`);
    clusters.set(nextKey, { key: nextKey, stop, signature: signatureOf([delivery]) });
    nextKey++;
  }

  const pairs = new Map<string, MergeCandidate>();
  const pairId = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const isNear = (x: Cluster, y: Cluster) => x.stop.members.some((m) => y.stop.members.some((n) => haversine(m.coordinate, n.coordinate) <= 2 * radius));
  const evaluatePair = (x: Cluster, y: Cluster) => {
    if (!isNear(x, y)) return;
    const union = [...x.stop.members, ...y.stop.members];
    const merged = bestStop(union);
    if ("reason" in merged) {
      recordExclusion(union, merged.reason);
      return;
    }
    pairs.set(pairId(x.key, y.key), { a: x.key, b: y.key, merged, addedMeters: merged.walkMeters - x.stop.walkMeters - y.stop.walkMeters, signature: signatureOf(union) });
  };
  const ordered = () => [...clusters.values()].sort((x, y) => x.signature.localeCompare(y.signature));
  const initial = ordered();
  for (let i = 0; i < initial.length; i++) for (let j = i + 1; j < initial.length; j++) evaluatePair(initial[i], initial[j]);

  // Junta sempre o par de menor acréscimo de caminhada; empate pela identidade geográfica do grupo juntado.
  for (;;) {
    let best: MergeCandidate | null = null;
    for (const pair of pairs.values()) {
      if (!best || pair.addedMeters < best.addedMeters - 1e-9 || (Math.abs(pair.addedMeters - best.addedMeters) <= 1e-9 && pair.signature < best.signature)) best = pair;
    }
    if (!best) break;
    clusters.delete(best.a);
    clusters.delete(best.b);
    for (const key of [...pairs.keys()]) {
      const [p, q] = key.split(":").map(Number);
      if (p === best.a || p === best.b || q === best.a || q === best.b) pairs.delete(key);
    }
    const merged: Cluster = { key: nextKey++, stop: best.merged, signature: best.signature };
    for (const other of ordered()) evaluatePair(merged, other);
    clusters.set(merged.key, merged);
  }

  const stops: LabStop[] = fixed.map(singletonStop);
  let groupNumber = 1;
  for (const cluster of ordered()) {
    const { members, anchorMember } = cluster.stop;
    if (members.length === 1) {
      stops.push(singletonStop(members[0]));
      continue;
    }
    stops.push({
      id: `stop_g${groupNumber++}`,
      anchor: anchorMember.roadProjection,
      deliveryIds: members.map((m) => m.id),
      packageCount: members.reduce((sum, m) => sum + m.packages.length, 0),
      kind: "grouped",
      importedSequence: members.some((m) => m.importedSequence !== undefined) ? Math.min(...members.map((m) => m.importedSequence ?? Infinity)) : undefined,
    });
  }
  return finalizeGrouping(scenario, stops, config, exclusionReasons, budget.count());
}

/** Mesmo agrupamento, cedendo o laço antes de começar (o núcleo confere orçamento e cancelamento a cada avaliação). */
export async function buildHierarchicalGroupsAsync(scenario: Scenario, walkingProvider: WalkingRoutingProvider, options?: PreRoutingGroupingOptions): Promise<PreRoutingGroupingResult> {
  await yieldToEventLoop();
  return buildHierarchicalGroups(scenario, walkingProvider, options);
}
