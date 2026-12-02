/**
 * Matriz de metros a pé entre âncoras e frentes dos endereços.
 * A busca em Rust soma esses metros; o desenho da rota escolhida continua no provedor.
 */

import type { LatLng } from "../../../src/types/routing";
import type { NodeId, RoadGraph } from "../../../src/utils/routing/graph";
import { haversine } from "../../../src/utils/routing/geo";
import { matchToGraph } from "../../../src/utils/routing/match";
import type { Coordinate } from "../core/types";
import { loadAnchorModule } from "./rustAnchorSearch";

export const buildWalkMeters = async (graph: RoadGraph, points: readonly Coordinate[]): Promise<Float64Array> => {
  let fitted = graph;
  const nodeOf: (NodeId | null)[] = [];
  for (const point of points) {
    const match = matchToGraph(fitted, point as LatLng);
    if (!match) {
      nodeOf.push(null);
      continue;
    }
    fitted = match.graph;
    nodeOf.push(match.node);
  }

  const ids = [...fitted.coords.keys()];
  const indexOf = new Map<NodeId, number>();
  ids.forEach((id, index) => indexOf.set(id, index));
  const edgeTo: number[] = [];
  const edgeMeters: number[] = [];
  const edgeOffsets = new Uint32Array(ids.length + 1);
  ids.forEach((id, index) => {
    for (const edge of fitted.adj.get(id) ?? []) {
      const to = indexOf.get(edge.to);
      if (to === undefined) continue;
      edgeTo.push(to);
      edgeMeters.push(edge.weight);
    }
    edgeOffsets[index + 1] = edgeTo.length;
  });
  const sources = Uint32Array.from(nodeOf.map((node) => (node === null ? 0 : (indexOf.get(node) ?? 0))));

  const mod = await loadAnchorModule();
  const network = mod.walk_distances(edgeOffsets, Uint32Array.from(edgeTo), Float64Array.from(edgeMeters), sources);
  const meters = new Float64Array(points.length * points.length);
  for (let from = 0; from < points.length; from++) {
    for (let to = 0; to < points.length; to++) {
      const at = from * points.length + to;
      if (points[from].lat === points[to].lat && points[from].lng === points[to].lng) {
        meters[at] = 0;
        continue;
      }
      const source = nodeOf[from];
      const target = nodeOf[to];
      const along = source === null || target === null ? Number.POSITIVE_INFINITY : network[at];
      if (!Number.isFinite(along)) {
        meters[at] = Number.POSITIVE_INFINITY;
        continue;
      }
      const sourceCoord = fitted.coords.get(source!)!;
      const targetCoord = fitted.coords.get(target!)!;
      meters[at] = Math.round(along + haversine(points[from] as LatLng, sourceCoord) + haversine(targetCoord, points[to] as LatLng));
    }
  }
  return meters;
};
