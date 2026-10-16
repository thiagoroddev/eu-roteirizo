/** Independent, bounded reference calculations. No production search or evaluator calls. */
import type { ScenarioEndpoints } from "../core/types";
import type { NodeId, RoadGraph, WayTurnRule } from "../../../src/utils/routing/graph";

export interface OracleArc {
  readonly fromId: string | null;
  readonly toId: string | null;
  readonly costFromId: string;
  readonly costToId: string;
}

export interface OracleMatrixEntry {
  readonly fromId: string;
  readonly toId: string;
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly isConnected: boolean;
}

export function isClosed(endpoints: ScenarioEndpoints): boolean {
  return endpoints.end.kind === "returnToOrigin" || (endpoints.start.kind === "fixedDelivery" && endpoints.end.kind === "fixedDelivery" && endpoints.start.deliveryId === endpoints.end.deliveryId);
}

export function expectedArcs(sequence: readonly string[], endpoints: ScenarioEndpoints): OracleArc[] {
  if (!sequence.length) return [];
  const hops: { id: string | null; costId: string }[] = [];
  if (endpoints.start.kind === "externalCoordinate") hops.push({ id: null, costId: "start-external" });
  sequence.forEach((id) => hops.push({ id, costId: id }));
  if (isClosed(endpoints)) hops.push({ id: null, costId: endpoints.start.kind === "externalCoordinate" ? "start-external" : sequence[0] });
  else if (endpoints.end.kind === "externalCoordinate") hops.push({ id: null, costId: "end-external" });
  return hops.slice(1).map((hop, i) => ({ fromId: hops[i].id, toId: hop.id, costFromId: hops[i].costId, costToId: hop.costId }));
}

export interface OracleCost {
  readonly status: "complete" | "missing" | "unavailable" | "invalid";
  readonly distanceMeters: number | null;
  readonly durationSeconds: number | null;
}

const key = (from: string, to: string): string => JSON.stringify([from, to]);
const validNumber = (value: number): boolean => Number.isFinite(value) && value >= 0;

export function sumRouteCost(arcs: readonly OracleArc[], matrix: readonly OracleMatrixEntry[]): OracleCost {
  const entries = new Map(matrix.map((entry) => [key(entry.fromId, entry.toId), entry]));
  if (entries.size !== matrix.length) return { status: "invalid", distanceMeters: null, durationSeconds: null };
  let distanceMeters = 0;
  let durationSeconds = 0;
  for (const arc of arcs) {
    // A zero-length diagonal is part of the matrix contract, not missing travel evidence.
    if (arc.costFromId === arc.costToId) continue;
    const entry = entries.get(key(arc.costFromId, arc.costToId));
    if (!entry) return { status: "missing", distanceMeters: null, durationSeconds: null };
    if (!entry.isConnected) return { status: "unavailable", distanceMeters: null, durationSeconds: null };
    if (!validNumber(entry.distanceMeters) || !validNumber(entry.durationSeconds)) return { status: "invalid", distanceMeters: null, durationSeconds: null };
    distanceMeters += entry.distanceMeters;
    durationSeconds += entry.durationSeconds;
  }
  if (!Number.isFinite(distanceMeters) || !Number.isFinite(durationSeconds)) return { status: "invalid", distanceMeters: null, durationSeconds: null };
  return { status: "complete", distanceMeters, durationSeconds };
}

export interface ExactMinimum {
  readonly status: "optimal" | "no-route" | "missing-matrix" | "limit" | "invalid";
  readonly sequence?: readonly string[];
  readonly cost?: number;
  readonly permutations?: number;
}

/** Certifies sequencing only on the supplied matrix; it does not certify the real street network. */
export function enumerateMinimum(
  ids: readonly string[],
  endpoints: ScenarioEndpoints,
  matrix: readonly OracleMatrixEntry[],
  metric: "durationSeconds" | "distanceMeters" = "durationSeconds"
): ExactMinimum {
  if (ids.length > 8) return { status: "limit" };
  if (new Set(ids).size !== ids.length) return { status: "invalid" };
  const start = endpoints.start.kind === "fixedDelivery" ? endpoints.start.deliveryId : undefined;
  const end = endpoints.end.kind === "fixedDelivery" && !isClosed(endpoints) ? endpoints.end.deliveryId : undefined;
  if ((start && !ids.includes(start)) || (end && !ids.includes(end))) return { status: "invalid" };
  let best = Infinity;
  let bestSequence: readonly string[] = [];
  let permutations = 0;
  let missing = false;
  let invalid = false;
  const permute = (prefix: readonly string[], remaining: readonly string[]): void => {
    if (remaining.length) {
      remaining.forEach((id, i) => permute([...prefix, id], [...remaining.slice(0, i), ...remaining.slice(i + 1)]));
      return;
    }
    const sequence = [...(start ? [start] : []), ...prefix, ...(end ? [end] : [])];
    const result = sumRouteCost(expectedArcs(sequence, endpoints), matrix);
    permutations++;
    if (result.status === "missing") missing = true;
    if (result.status === "invalid") invalid = true;
    if (result.status === "complete" && result[metric]! < best) {
      best = result[metric]!;
      bestSequence = sequence;
    }
  };
  permute(
    [],
    ids.filter((id) => id !== start && id !== end)
  );
  if (invalid) return { status: "invalid", permutations };
  if (missing) return { status: "missing-matrix", permutations };
  if (!Number.isFinite(best)) return { status: "no-route", permutations };
  return { status: "optimal", cost: best, sequence: bestSequence, permutations };
}

export interface GraphMinimum {
  readonly status: "optimal" | "unreachable" | "limit" | "invalid";
  readonly path?: readonly NodeId[];
  readonly distanceMeters?: number;
}

interface GraphState {
  readonly node: NodeId;
  readonly incomingWay?: number;
  readonly pending: readonly number[];
  readonly distance: number;
  readonly path: readonly NodeId[];
}

/** Dijkstra over turn-aware states, optimizing physical edge length only (no search penalties). */
export function shortestPath(graph: RoadGraph, start: NodeId, end: NodeId, maxStates = 10000): GraphMinimum {
  if (!Number.isInteger(maxStates) || maxStates < 1 || !graph.coords.has(start) || !graph.coords.has(end)) return { status: "invalid" };
  for (const [from, edges] of graph.adj) {
    if (!graph.coords.has(from) || edges.some((edge) => !graph.coords.has(edge.to) || !validNumber(edge.weight))) return { status: "invalid" };
  }
  const wayRules: WayTurnRule[] = [...(graph.turnRestrictions?.byViaWay.values() ?? [])].flat();
  const stateKey = (state: GraphState): string => JSON.stringify([state.node, state.incomingWay ?? null, state.pending]);
  const initial: GraphState = { node: start, pending: [], distance: 0, path: [start] };
  const queue: GraphState[] = [initial];
  const distances = new Map([[stateKey(initial), 0]]);
  let expanded = 0;
  while (queue.length) {
    // Small fixtures deliberately use a simple queue independent of the production heap/A*.
    queue.sort((a, b) => a.distance - b.distance);
    const current = queue.shift()!;
    if (distances.get(stateKey(current)) !== current.distance) continue;
    if (++expanded > maxStates) return { status: "limit" };
    if (current.node === end) return { status: "optimal", path: current.path, distanceMeters: current.distance };
    for (const edge of graph.adj.get(current.node) ?? []) {
      const nodeRules = graph.turnRestrictions?.byNode.get(current.node) ?? [];
      if (nodeRules.some((rule) => rule.fromWay === current.incomingWay && (rule.only ? edge.wayId !== rule.toWay : edge.wayId === rule.toWay))) continue;
      const exiting = current.pending.filter((i) => edge.wayId !== wayRules[i].viaWay);
      if (exiting.some((i) => (wayRules[i].only ? edge.wayId !== wayRules[i].toWay : edge.wayId === wayRules[i].toWay))) continue;
      const pending = current.pending.filter((i) => edge.wayId === wayRules[i].viaWay);
      wayRules.forEach((rule, i) => {
        if (rule.fromWay === current.incomingWay && rule.viaWay === edge.wayId && !pending.includes(i)) pending.push(i);
      });
      pending.sort((a, b) => a - b);
      const next: GraphState = { node: edge.to, incomingWay: edge.wayId, pending, distance: current.distance + edge.weight, path: [...current.path, edge.to] };
      if (!Number.isFinite(next.distance)) return { status: "invalid" };
      const nextKey = stateKey(next);
      if (next.distance < (distances.get(nextKey) ?? Infinity)) {
        distances.set(nextKey, next.distance);
        queue.push(next);
      }
    }
  }
  return { status: "unreachable" };
}

interface LegalPathState {
  readonly incomingWay?: number;
  readonly pending: readonly number[];
}

/**
 * Independently verifies that a node path exists in the directed adjacency and observes turn rules.
 * Parallel edges are handled as alternative way identities; no production turn helper is called.
 */
export function isLegalGraphPath(graph: RoadGraph, path: readonly NodeId[]): boolean {
  if (path.length === 0 || path.some((node) => !graph.coords.has(node))) return false;
  if (path.length === 1) return true;

  const wayRules: WayTurnRule[] = graph.isPedestrian ? [] : [...(graph.turnRestrictions?.byViaWay.values() ?? [])].flat();
  let states: LegalPathState[] = [{ pending: [] }];

  for (let step = 1; step < path.length; step++) {
    const from = path[step - 1]!;
    const to = path[step]!;
    const edges = (graph.adj.get(from) ?? []).filter((edge) => edge.to === to);
    if (edges.length === 0) return false;

    const nextStates: LegalPathState[] = [];
    for (const state of states) {
      for (const edge of edges) {
        const outgoingWay = edge.wayId;
        const nodeRules = graph.isPedestrian ? [] : (graph.turnRestrictions?.byNode.get(from) ?? []);
        const nodeTurnAllowed = !nodeRules.some((rule) => {
          if (state.incomingWay !== rule.fromWay || outgoingWay === undefined) return false;
          return rule.only ? outgoingWay !== rule.toWay : outgoingWay === rule.toWay;
        });
        if (!nodeTurnAllowed) continue;

        let viaTurnAllowed = true;
        const pending: number[] = [];
        for (const ruleIndex of state.pending) {
          const rule = wayRules[ruleIndex];
          if (!rule) {
            viaTurnAllowed = false;
            break;
          }
          if (outgoingWay === rule.viaWay) {
            pending.push(ruleIndex);
          } else {
            const prohibited = rule.only ? outgoingWay !== rule.toWay : outgoingWay === rule.toWay;
            if (prohibited) {
              viaTurnAllowed = false;
              break;
            }
          }
        }
        if (!viaTurnAllowed) continue;

        if (state.incomingWay !== undefined && outgoingWay !== undefined && state.incomingWay !== outgoingWay) {
          wayRules.forEach((rule, index) => {
            if (rule.fromWay === state.incomingWay && rule.viaWay === outgoingWay && !pending.includes(index)) pending.push(index);
          });
        }
        nextStates.push({ ...(outgoingWay !== undefined ? { incomingWay: outgoingWay } : {}), pending });
      }
    }
    if (nextStates.length === 0) return false;
    states = nextStates;
  }
  return states.length > 0;
}

/** Verifies both path legality and that its endpoints match the requested route. */
export function isLegalGraphRoute(graph: RoadGraph, path: readonly NodeId[], start: NodeId, goal: NodeId): boolean {
  return path.length > 0 && path[0] === start && path[path.length - 1] === goal && isLegalGraphPath(graph, path);
}
