/**
 * A tela usa a matriz e a busca do Rust. O TypeScript só calcula se o Rust falhar, e ainda desenha a rota escolhida.
 */

import type { NodeId, RoadGraph } from "../../../src/utils/routing/graph";
import type { Coordinate } from "../core/types";
import type { TimeCosts, TimeSearchContext } from "../providers/timeAwareAStar";
import { loadAnchorModule } from "./rustAnchorSearch";

export interface TimeMatrixRustInput {
  readonly graph: RoadGraph;
  readonly points: readonly Coordinate[];
  readonly nodeOf: ReadonlyMap<string, NodeId>;
  readonly costs: TimeCosts;
  readonly context: TimeSearchContext;
  readonly preparedDuration: (from: Coordinate, to: Coordinate) => number | undefined;
}

export interface TimeMatrixRustResult {
  readonly milliseconds: number;
  readonly pairs: number;
  readonly maxAbsDiffSeconds: number;
  readonly matched: boolean;
  /** Houve duração do TypeScript para comparar. Sem isso, a matriz do Rust é a que a busca usa. */
  readonly compared: boolean;
  readonly durations: Float64Array;
  readonly points: readonly Coordinate[];
}

const speedMps = (highway: string | undefined, costs: TimeCosts): number => ((costs.classSpeedsKmH[highway ?? ""] ?? costs.otherRoadSpeedKmH) * 1000) / 3600;

export const measureTimeMatrixRust = async (input: TimeMatrixRustInput): Promise<TimeMatrixRustResult> => {
  const ids = [...input.graph.coords.keys()];
  const indexOf = new Map<NodeId, number>();
  ids.forEach((id, index) => indexOf.set(id, index));
  const lat = new Float64Array(ids.length);
  const lng = new Float64Array(ids.length);
  ids.forEach((id, index) => {
    const coord = input.graph.coords.get(id)!;
    lat[index] = coord.lat;
    lng[index] = coord.lng;
  });

  const edgeTo: number[] = [];
  const edgeMeters: number[] = [];
  const edgeSpeed: number[] = [];
  const edgeWay: number[] = [];
  const edgeFlags: number[] = [];
  const edgeOffsets = new Uint32Array(ids.length + 1);
  ids.forEach((id, index) => {
    for (const edge of input.graph.adj.get(id) ?? []) {
      const to = indexOf.get(edge.to);
      if (to === undefined) continue;
      edgeTo.push(to);
      edgeMeters.push(edge.weight);
      edgeSpeed.push(speedMps(edge.highway, input.costs));
      edgeWay.push(edge.wayId ?? -1);
      edgeFlags.push((edge.isRoundabout ? 1 : 0) | (edge.noMotorVehicle ? 2 : 0));
    }
    edgeOffsets[index + 1] = edgeTo.length;
  });

  const junction = new Uint8Array(ids.length);
  const cluster = new Int32Array(ids.length);
  ids.forEach((id, index) => {
    junction[index] = input.context.junctions.has(id) ? 1 : 0;
    cluster[index] = input.context.clusterOf.get(id) ?? -1;
  });
  const centroidLat = Float64Array.from(input.context.centroids.map((c) => c.lat));
  const centroidLng = Float64Array.from(input.context.centroids.map((c) => c.lng));

  const nodeRuleFrom: number[] = [];
  const nodeRuleTo: number[] = [];
  const nodeRuleOnly: number[] = [];
  const nodeRuleOffsets = new Uint32Array(ids.length + 1);
  ids.forEach((id, index) => {
    for (const rule of input.graph.turnRestrictions?.byNode.get(id) ?? []) {
      nodeRuleFrom.push(rule.fromWay);
      nodeRuleTo.push(rule.toWay);
      nodeRuleOnly.push(rule.only ? 1 : 0);
    }
    nodeRuleOffsets[index + 1] = nodeRuleFrom.length;
  });
  const wayRuleFrom: number[] = [];
  const wayRuleVia: number[] = [];
  const wayRuleTo: number[] = [];
  const wayRuleOnly: number[] = [];
  for (const rules of input.graph.turnRestrictions?.byViaWay.values() ?? []) {
    for (const rule of rules) {
      wayRuleFrom.push(rule.fromWay);
      wayRuleVia.push(rule.viaWay);
      wayRuleTo.push(rule.toWay);
      wayRuleOnly.push(rule.only ? 1 : 0);
    }
  }

  const pointIndex: number[] = [];
  const points: Coordinate[] = [];
  for (const point of input.points) {
    const key = `${point.lat.toFixed(7)},${point.lng.toFixed(7)}`;
    const node = input.nodeOf.get(key);
    const index = node === undefined ? undefined : indexOf.get(node);
    if (index === undefined) continue;
    pointIndex.push(index);
    points.push(point);
  }
  const sources = Uint32Array.from(pointIndex);

  const mod = await loadAnchorModule();
  const started = performance.now();
  const durations = mod.time_durations(
    lat,
    lng,
    edgeOffsets,
    Uint32Array.from(edgeTo),
    Float64Array.from(edgeMeters),
    Float64Array.from(edgeSpeed),
    Float64Array.from(edgeWay),
    Uint8Array.from(edgeFlags),
    junction,
    cluster,
    centroidLat,
    centroidLng,
    nodeRuleOffsets,
    Float64Array.from(nodeRuleFrom),
    Float64Array.from(nodeRuleTo),
    Uint8Array.from(nodeRuleOnly),
    Float64Array.from(wayRuleFrom),
    Float64Array.from(wayRuleVia),
    Float64Array.from(wayRuleTo),
    Uint8Array.from(wayRuleOnly),
    input.costs.turnPenaltySeconds,
    input.costs.turnBias,
    input.costs.oncomingTurnSeconds,
    input.costs.uTurnSeconds,
    input.costs.uTurnAngleDegrees,
    input.costs.straightMaxAngleDegrees,
    input.costs.signalSeconds,
    input.costs.signalForgetMeters,
    input.costs.protectionTurnAngleDegrees,
    input.costs.protectionTurnMeters,
    input.costs.protectionNoMotorVehicleMeters,
    speedMps(undefined, input.costs),
    sources,
    sources
  );
  const milliseconds = performance.now() - started;

  let pairs = 0;
  let maxAbsDiffSeconds = 0;
  let matched = true;
  let compared = false;
  for (let from = 0; from < points.length; from++) {
    for (let to = 0; to < points.length; to++) {
      if (from === to) continue;
      const rust = durations[from * points.length + to];
      const typescript = input.preparedDuration(points[from], points[to]);
      const rustFinite = Number.isFinite(rust);
      if (typescript === undefined) continue;
      compared = true;
      const tsFinite = Number.isFinite(typescript);
      if (rustFinite !== tsFinite) matched = false;
      else if (rustFinite) {
        const diff = Math.abs(rust - typescript);
        if (diff > 1e-3) matched = false;
        if (diff > maxAbsDiffSeconds) maxAbsDiffSeconds = diff;
      }
      pairs++;
    }
  }
  return { milliseconds, pairs, maxAbsDiffSeconds, matched, compared, durations, points };
};
