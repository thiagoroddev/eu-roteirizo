/**
 * utils/routing/pedestrian.ts - Walking variant of the road graph (TASK-RF-006.3, TASK-BG-097).
 *
 * A pedestrian ignores one-way restrictions (RN-18): the courier walks against
 * traffic freely inside a stop or towards the next one. The engine's graph is
 * directed with "one-way = missing edge" (ADR-002), so the walking variant just
 * ADDS the missing reverse edges. Pure — the original graph is not mutated.
 *
 * In dual-carriageway streets (pistas com canteiro central), vehicular ways are
 * mapped as parallel one-way streets. connectDividedRoadWalkways synthesizes
 * bidirectional pedestrian crosswalk links between corresponding nodes when
 * transversal distance <= maxCrossingDistanceMeters (default 30m), allowing
 * couriers to cross the street without detouring through car U-turns.
 */

import type { Edge, NodeId, RoadGraph } from "./graph";
import { haversine } from "./geo";
import type { LatLng } from "../../types/routing";
import { projectPointOnSegment } from "./match";

const PROHIBITED_HIGHWAYS = new Set(["motorway", "motorway_link", "trunk", "trunk_link"]);

const nodeKey = (id: NodeId): string => `${typeof id}:${id}`;

interface CandidateEdge {
  readonly from: NodeId;
  readonly to: NodeId;
  readonly a: LatLng;
  readonly b: LatLng;
  readonly wayName: string;
  readonly dx: number;
  readonly dy: number;
  readonly len: number;
}

interface EdgeSplitRecord {
  readonly t: number;
  readonly point: LatLng;
  readonly distance: number;
  readonly source: NodeId;
}

/**
 * Conecta vias paralelas do mesmo logradouro (dual carriageway / pistas com canteiro central)
 * através de arestas sintéticas bidirecionais de travessia de pedestres quando a distância
 * transversal for curta (<= maxCrossingDistanceMeters).
 *
 * Além de nós coincidentes, projeta os nós de cada pista perpendicularmente sobre os segmentos
 * opostos para conectar quarteirões com nós defasados ou arestas longas (TASK-BG-097).
 */
export const connectDividedRoadWalkways = (graph: RoadGraph, maxCrossingDistanceMeters = 30): RoadGraph => {
  if (maxCrossingDistanceMeters <= 0) return graph;

  const coords = new Map(graph.coords);
  const adj = new Map<NodeId, Edge[]>();
  for (const [from, edges] of graph.adj) adj.set(from, edges.slice());

  const edgesByStreet = new Map<string, CandidateEdge[]>();

  for (const [from, list] of graph.adj) {
    const a = coords.get(from);
    if (!a) continue;
    for (const edge of list) {
      if (!edge.wayName || edge.wayName.trim().length === 0) continue;
      if (edge.highway && PROHIBITED_HIGHWAYS.has(edge.highway)) continue;
      const b = coords.get(edge.to);
      if (!b || from === edge.to) continue;

      const cosLat = Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
      const dx = (b.lng - a.lng) * 111320 * cosLat;
      const dy = (b.lat - a.lat) * 111320;
      const len = Math.hypot(dx, dy);
      if (len < 1.0) continue;

      const listForStreet = edgesByStreet.get(edge.wayName) ?? [];
      listForStreet.push({
        from,
        to: edge.to,
        a,
        b,
        wayName: edge.wayName,
        dx: dx / len,
        dy: dy / len,
        len,
      });
      edgesByStreet.set(edge.wayName, listForStreet);
    }
  }

  const addEdge = (u: NodeId, v: NodeId, meters: number, wayName: string) => {
    const listU = adj.get(u) ?? [];
    if (!listU.some((e) => e.to === v)) {
      listU.push({
        to: v,
        weight: meters,
        wayName,
        highway: "pedestrian_crossing",
      });
      adj.set(u, listU);
    }
    const listV = adj.get(v) ?? [];
    if (!listV.some((e) => e.to === u)) {
      listV.push({
        to: u,
        weight: meters,
        wayName,
        highway: "pedestrian_crossing",
      });
      adj.set(v, listV);
    }
  };

  const splitsByCanonicalEdge = new Map<
    string,
    {
      readonly u: NodeId;
      readonly v: NodeId;
      readonly wayName: string;
      readonly splits: EdgeSplitRecord[];
    }
  >();

  const recordSplit = (u: NodeId, v: NodeId, t: number, point: LatLng, distance: number, source: NodeId, wayName: string) => {
    const isCanon = nodeKey(u) <= nodeKey(v);
    const canonU = isCanon ? u : v;
    const canonV = isCanon ? v : u;
    const tCanon = isCanon ? t : 1 - t;
    const key = `${nodeKey(canonU)}|${nodeKey(canonV)}`;
    const entry = splitsByCanonicalEdge.get(key) ?? { u: canonU, v: canonV, wayName, splits: [] };
    entry.splits.push({ t: tCanon, point, distance, source });
    splitsByCanonicalEdge.set(key, entry);
  };

  for (const edges of edgesByStreet.values()) {
    if (edges.length < 2) continue;

    for (let i = 0; i < edges.length; i++) {
      const e1 = edges[i];
      for (let j = i + 1; j < edges.length; j++) {
        const e2 = edges[j];
        // Não podem compartilhar nós (pertencem a calçadas/pistas físicas diferentes)
        if (e1.from === e2.from || e1.from === e2.to || e1.to === e2.from || e1.to === e2.to) continue;

        // Devem ser aproximadamente paralelas ou antiparalelas
        const dot = Math.abs(e1.dx * e2.dx + e1.dy * e2.dy);
        if (dot < 0.6) continue;

        // 1. Pares diretos de nós das extremidades
        const nodePairs: [NodeId, NodeId, LatLng, LatLng][] = [
          [e1.from, e2.from, e1.a, e2.a],
          [e1.from, e2.to, e1.a, e2.b],
          [e1.to, e2.from, e1.b, e2.a],
          [e1.to, e2.to, e1.b, e2.b],
        ];

        for (const [u, v, coordU, coordV] of nodePairs) {
          const dist = haversine(coordU, coordV);
          if (dist <= maxCrossingDistanceMeters) {
            addEdge(u, v, dist, e1.wayName);
          }
        }

        // 2. Projeção dos nós de e2 sobre o segmento e1
        for (const p of [e2.from, e2.to]) {
          const pCoord = coords.get(p)!;
          const proj = projectPointOnSegment(pCoord, e1.a, e1.b);
          if (proj.distance <= maxCrossingDistanceMeters) {
            if (proj.t <= 0.05) {
              addEdge(p, e1.from, haversine(pCoord, e1.a), e1.wayName);
            } else if (proj.t >= 0.95) {
              addEdge(p, e1.to, haversine(pCoord, e1.b), e1.wayName);
            } else {
              recordSplit(e1.from, e1.to, proj.t, proj.point, proj.distance, p, e1.wayName);
            }
          }
        }

        // 3. Projeção dos nós de e1 sobre o segmento e2
        for (const q of [e1.from, e1.to]) {
          const qCoord = coords.get(q)!;
          const proj = projectPointOnSegment(qCoord, e2.a, e2.b);
          if (proj.distance <= maxCrossingDistanceMeters) {
            if (proj.t <= 0.05) {
              addEdge(q, e2.from, haversine(qCoord, e2.a), e2.wayName);
            } else if (proj.t >= 0.95) {
              addEdge(q, e2.to, haversine(qCoord, e2.b), e2.wayName);
            } else {
              recordSplit(e2.from, e2.to, proj.t, proj.point, proj.distance, q, e2.wayName);
            }
          }
        }
      }
    }
  }

  // Aplica as divisões de arestas nos segmentos onde houve projeções interiores
  for (const { u, v, splits, wayName } of splitsByCanonicalEdge.values()) {
    splits.sort((a, b) => a.t - b.t);
    const groups: { t: number; point: LatLng; distance: number; sources: NodeId[] }[] = [];
    for (const s of splits) {
      const last = groups[groups.length - 1];
      if (last && haversine(s.point, last.point) < 2.0) {
        if (!last.sources.includes(s.source)) last.sources.push(s.source);
      } else {
        groups.push({ t: s.t, point: s.point, distance: s.distance, sources: [s.source] });
      }
    }

    const origListU = adj.get(u) ?? [];
    const edgeUV = origListU.find((e) => e.to === v);
    const origListV = adj.get(v) ?? [];
    const edgeVU = origListV.find((e) => e.to === u);
    const origEdge = edgeUV ?? edgeVU;
    if (!origEdge) continue;

    const totalWeight = origEdge.weight;
    const highway = origEdge.highway;
    const isRoundabout = origEdge.isRoundabout;

    const chainNodes: NodeId[] = [u];
    const tVals: number[] = [0];

    for (let idx = 0; idx < groups.length; idx++) {
      const g = groups[idx];
      const sId: NodeId = `cross_${String(u)}_${String(v)}_${idx}`;
      coords.set(sId, g.point);
      chainNodes.push(sId);
      tVals.push(g.t);
      for (const src of g.sources) {
        addEdge(sId, src, g.distance, wayName);
      }
    }
    chainNodes.push(v);
    tVals.push(1);

    if (edgeUV) {
      adj.set(
        u,
        origListU.filter((e) => e.to !== v)
      );
      for (let k = 0; k < chainNodes.length - 1; k++) {
        const fromN = chainNodes[k];
        const toN = chainNodes[k + 1];
        const segW = totalWeight * (tVals[k + 1] - tVals[k]);
        const list = adj.get(fromN) ?? [];
        list.push({ to: toN, weight: segW, wayName, highway, ...(isRoundabout ? { isRoundabout } : {}) });
        adj.set(fromN, list);
        if (graph.isPedestrian) {
          const revList = adj.get(toN) ?? [];
          if (!revList.some((e) => e.to === fromN)) {
            revList.push({ to: fromN, weight: segW, wayName, highway, ...(isRoundabout ? { isRoundabout } : {}) });
            adj.set(toN, revList);
          }
        }
      }
    }

    if (edgeVU) {
      adj.set(
        v,
        origListV.filter((e) => e.to !== u)
      );
      for (let k = chainNodes.length - 1; k > 0; k--) {
        const fromN = chainNodes[k];
        const toN = chainNodes[k - 1];
        const segW = totalWeight * (tVals[k] - tVals[k - 1]);
        const list = adj.get(fromN) ?? [];
        list.push({ to: toN, weight: segW, wayName, highway, ...(isRoundabout ? { isRoundabout } : {}) });
        adj.set(fromN, list);
        if (graph.isPedestrian) {
          const revList = adj.get(toN) ?? [];
          if (!revList.some((e) => e.to === fromN)) {
            revList.push({ to: fromN, weight: segW, wayName, highway, ...(isRoundabout ? { isRoundabout } : {}) });
            adj.set(toN, revList);
          }
        }
      }
    }
  }

  return { coords, adj, isPedestrian: graph.isPedestrian ?? true };
};

/**
 * Returns a walking graph: every edge becomes traversable in both directions,
 * and parallel carriageways of the same street are connected with synthetic
 * pedestrian crosswalk links across medians.
 *
 * @param graph - The directed (vehicle) road graph.
 * @param options - Walking graph options (e.g. maxMedianCrossingMeters).
 * @returns A new graph with the missing reverse edges and median crossings added.
 */
export const pedestrianGraph = (graph: RoadGraph, options?: { maxMedianCrossingMeters?: number }): RoadGraph => {
  const coords = new Map(graph.coords);
  const adj = new Map<NodeId, Edge[]>();
  for (const [from, edges] of graph.adj) adj.set(from, edges.slice());

  for (const [from, edges] of graph.adj) {
    for (const edge of edges) {
      const back = adj.get(edge.to);
      const hasReverse = back?.some((e) => e.to === from) ?? false;
      if (hasReverse) continue;
      const reversed: Edge = {
        to: from,
        weight: edge.weight,
        wayName: edge.wayName,
        ...(edge.highway ? { highway: edge.highway } : {}),
        ...(edge.isRoundabout ? { isRoundabout: edge.isRoundabout } : {}),
      };
      if (back) back.push(reversed);
      else adj.set(edge.to, [reversed]);
    }
  }

  const basePed: RoadGraph = { coords, adj, isPedestrian: true };
  const maxCrossing = options?.maxMedianCrossingMeters ?? 30;
  return maxCrossing > 0 ? connectDividedRoadWalkways(basePed, maxCrossing) : basePed;
};
