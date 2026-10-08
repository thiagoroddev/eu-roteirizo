/**
 * utils/routing/graph.ts - Directed road graph for local routing (ADR-002).
 *
 * The road network becomes a DIRECTED graph: each street segment is an edge
 * between nodes (intersections). One-way streets create the edge in a single
 * direction only — so "no wrong-way" is a property of the data structure, not a
 * runtime check (the forbidden edge simply does not exist).
 *
 * Ported from the validated prototype (TASK-RF-001). Pure: no fetch/Leaflet/DOM.
 * The OSM types here are the MINIMUM `buildGraph` needs; the full Overpass
 * response is typed later in osm.ts (TASK-RF-005.2), which reuses these.
 */

import type { LatLng } from "../../types/routing";
import { haversine } from "./geo";

/**
 * A graph node id: an OSM node id (`number`, well within Number.MAX_SAFE_INTEGER)
 * or a synthetic id (`string`) inserted by map matching (TASK-RF-005.5).
 */
export type NodeId = number | string;

/** Navigable direction of a way, derived from its OSM tags. */
export type OnewayDir = "forward" | "backward" | "both";

/** A directed edge from one node to another, weighted by street distance. */
export interface Edge {
  /** Destination node id. */
  to: NodeId;
  /** Edge length in meters (haversine between the two nodes). */
  weight: number;
  /** Human-readable street name (OSM `name`, else `highway`, else "via"). */
  wayName: string;
  /** OSM highway tag class (e.g. "service", "residential", "secondary"). */
  highway?: string;
  /** True when the edge is part of a roundabout or circular junction. */
  isRoundabout?: boolean;
  /** OSM id of the way the edge belongs to; turn restrictions name ways (TASK-BG-019). */
  wayId?: number;
  /**
   * True when OSM closes the way to cars (`access`/`motor_vehicle`/`motorcar`/`vehicle`). The edge stays
   * in the graph (the pedestrian graph is derived from this one); car searches penalize it (TASK-BG-019).
   */
  noMotorVehicle?: boolean;
}

const CLOSED = new Set(["no", "private"]);
const OPEN = new Set(["yes", "designated", "permissive", "destination"]);

/** Whether OSM access tags close a way to cars: a specific tag (`motorcar`, `motor_vehicle`, `vehicle`) wins over `access`. */
export const isClosedToCars = (tags: OsmTags = {}): boolean => {
  for (const key of ["motorcar", "motor_vehicle", "vehicle"]) {
    const value = tags[key]?.toLowerCase();
    if (value && CLOSED.has(value)) return true;
    if (value && OPEN.has(value)) return false;
  }
  return CLOSED.has(tags.access?.toLowerCase() ?? "");
};

/** A turn restriction whose `via` is a node: at that node, from `fromWay` into `toWay`. */
export interface NodeTurnRule {
  fromWay: number;
  toWay: number;
  /** `only_*`: from `fromWay`, `toWay` is the ONLY way out. Otherwise (`no_*`) it is the forbidden one. */
  only: boolean;
}

/** A turn restriction whose `via` is a single way (e.g. a U-turn through a median connector). */
export interface WayTurnRule {
  fromWay: number;
  viaWay: number;
  toWay: number;
  only: boolean;
}

/**
 * OSM turn restrictions (relation `type=restriction`) that apply to a car (TASK-BG-019). A forbidden
 * maneuver is a forbidden TRANSITION between two edges, so it lives beside the adjacency, not in it.
 */
export interface TurnRestrictions {
  /** Rules by via node. */
  byNode: Map<NodeId, NodeTurnRule[]>;
  /** Rules by via way id. */
  byViaWay: Map<number, WayTurnRule[]>;
}

/** A node together with its id (returned by `nodeAt`; used by map matching, 005.5). */
export interface GraphNode extends LatLng {
  id: NodeId;
}

/** The directed road graph: node coordinates plus an adjacency list. */
export interface RoadGraph {
  /** Node id → coordinate. */
  coords: Map<NodeId, LatLng>;
  /** Node id → outgoing edges. */
  adj: Map<NodeId, Edge[]>;
  /** True for pedestrian walking graphs where vehicle turn restrictions do not apply. */
  isPedestrian?: boolean;
  /** Car turn restrictions read from OSM; absent when the source carried none. */
  turnRestrictions?: TurnRestrictions;
}

/**
 * Total de arestas DIRIGIDAS do grafo (mão dupla conta 2). Métrica de tamanho
 * usada pelo diagnóstico da malha (TASK-CHORE-006).
 *
 * @param graph - The graph to measure.
 * @returns The number of directed edges.
 */
export const countEdges = (graph: RoadGraph): number => [...graph.adj.values()].reduce((sum, list) => sum + list.length, 0);

/** OSM tags relevant to routing (others ignored). */
export interface OsmTags {
  oneway?: string;
  junction?: string;
  name?: string;
  highway?: string;
  [key: string]: string | undefined;
}

/** A single coordinate from an OSM way's geometry (note: OSM uses `lon`). */
export interface OsmGeometryPoint {
  lat: number;
  lon: number;
}

/** A member of an OSM relation. */
export interface OsmMember {
  type: string;
  ref: number;
  role: string;
}

/** A minimal OSM element: `way` items with geometry, and `relation` items for turn restrictions. */
export interface OsmElement {
  type: string;
  id?: number;
  members?: OsmMember[];
  nodes?: NodeId[];
  geometry?: (OsmGeometryPoint | null)[];
  tags?: OsmTags;
}

/**
 * Reads the OSM tags and returns the navigable direction of the way.
 * This is where one-way restrictions enter the system (ADR-002, TASK-BG-012).
 *
 * Precedence:
 * 1. An explicit `oneway` value:
 *    - "yes" / "true" / "1" -> "forward"
 *    - "-1" / "reverse" -> "backward"
 *    - "no" / "false" / "0" -> "both" (explicitly overrides roundabout/motorway)
 * 2. `junction` = "roundabout" | "circular" -> "forward"
 * 3. OSM default: `highway` = "motorway" | "motorway_link" -> "forward"
 * 4. Otherwise the way is two-way ("both").
 *
 * @param tags - The way's OSM tags.
 * @returns "forward" (a→b), "backward" (b→a) or "both".
 */
export const onewayDirection = (tags: OsmTags = {}): OnewayDir => {
  const v = String(tags.oneway ?? "").toLowerCase();
  if (v === "yes" || v === "true" || v === "1") return "forward";
  if (v === "-1" || v === "reverse") return "backward";
  if (v === "no" || v === "false" || v === "0") return "both";

  const junction = String(tags.junction ?? "").toLowerCase();
  if (junction === "roundabout" || junction === "circular") return "forward";

  const highway = String(tags.highway ?? "").toLowerCase();
  if (highway === "motorway" || highway === "motorway_link") return "forward";

  return "both";
};

/**
 * Builds a directed road graph from OSM `way` elements.
 *
 * Normalizes OSM's `lon` to the project's `lng` so the whole graph speaks
 * `LatLng {lat, lng}`. A one-way street adds the edge in its allowed direction
 * only; a two-way street adds both. Edge weight is the haversine length.
 *
 * @param elements - OSM elements (only `way` items with geometry are used).
 * @returns The directed road graph.
 */
export const buildGraph = (elements: OsmElement[]): RoadGraph => {
  const coords = new Map<NodeId, LatLng>();
  const adj = new Map<NodeId, Edge[]>();

  const addEdge = (from: NodeId, to: NodeId, weight: number, wayName: string, highway?: string, isRoundabout?: boolean, wayId?: number, noMotorVehicle?: boolean): void => {
    const edge: Edge = {
      to,
      weight,
      wayName,
      ...(highway ? { highway } : {}),
      ...(isRoundabout ? { isRoundabout } : {}),
      ...(wayId !== undefined ? { wayId } : {}),
      ...(noMotorVehicle ? { noMotorVehicle } : {}),
    };
    const edges = adj.get(from);
    if (edges) edges.push(edge);
    else adj.set(from, [edge]);
  };

  for (const el of elements) {
    if (el.type !== "way" || !el.geometry || !el.nodes) continue;

    const dir = onewayDirection(el.tags);
    const wayName = el.tags?.name ?? el.tags?.highway ?? "via";
    const highway = el.tags?.highway?.toLowerCase();
    const junction = el.tags?.junction?.toLowerCase();
    const isRoundabout = junction === "roundabout" || junction === "circular";
    const noMotorVehicle = isClosedToCars(el.tags);

    for (let i = 0; i < el.nodes.length; i++) {
      const g = el.geometry[i];
      if (g) coords.set(el.nodes[i], { lat: g.lat, lng: g.lon });
    }

    for (let i = 0; i < el.nodes.length - 1; i++) {
      const a = el.nodes[i];
      const b = el.nodes[i + 1];
      const ga = el.geometry[i];
      const gb = el.geometry[i + 1];
      if (!ga || !gb) continue;

      const w = haversine({ lat: ga.lat, lng: ga.lon }, { lat: gb.lat, lng: gb.lon });
      if (dir === "both" || dir === "forward") addEdge(a, b, w, wayName, highway, isRoundabout, el.id, noMotorVehicle);
      if (dir === "both" || dir === "backward") addEdge(b, a, w, wayName, highway, isRoundabout, el.id, noMotorVehicle);
    }
  }

  const turnRestrictions = readTurnRestrictions(elements);
  return { coords, adj, ...(turnRestrictions ? { turnRestrictions } : {}) };
};

/**
 * Reads car turn restrictions (`restriction`, or `restriction:motorcar` when present) from OSM
 * relations. Left out: `except` naming motorcar, time-conditional ones (`restriction:conditional`),
 * and those whose via is more than one way. Returns `undefined` when none applies.
 */
export const readTurnRestrictions = (elements: OsmElement[]): TurnRestrictions | undefined => {
  const byNode = new Map<NodeId, NodeTurnRule[]>();
  const byViaWay = new Map<number, WayTurnRule[]>();
  for (const el of elements) {
    if (el.type !== "relation" || el.tags?.type !== "restriction" || !el.members) continue;
    const value = (el.tags["restriction:motorcar"] ?? el.tags.restriction ?? "").toLowerCase();
    const only = value.startsWith("only_");
    if (!only && !value.startsWith("no_")) continue;
    if ((el.tags.except ?? "").split(";").some((v) => v.trim().toLowerCase() === "motorcar")) continue;
    const from = el.members.filter((m) => m.role === "from" && m.type === "way");
    const to = el.members.filter((m) => m.role === "to" && m.type === "way");
    const via = el.members.filter((m) => m.role === "via");
    if (from.length !== 1 || to.length !== 1 || via.length !== 1) continue;
    if (via[0].type === "node") {
      const rules = byNode.get(via[0].ref) ?? [];
      rules.push({ fromWay: from[0].ref, toWay: to[0].ref, only });
      byNode.set(via[0].ref, rules);
    } else if (via[0].type === "way") {
      const rules = byViaWay.get(via[0].ref) ?? [];
      rules.push({ fromWay: from[0].ref, viaWay: via[0].ref, toWay: to[0].ref, only });
      byViaWay.set(via[0].ref, rules);
    }
  }
  return byNode.size > 0 || byViaWay.size > 0 ? { byNode, byViaWay } : undefined;
};

/** OSM way id of the edge `a -> b`, if the graph knows it. */
const wayOfEdge = (graph: RoadGraph, a: NodeId, b: NodeId): number | undefined => (graph.adj.get(a) ?? []).find((e) => e.to === b)?.wayId;

/**
 * Whether a car may go `fromNode -> via -> toNode` under the via-node restrictions. With no incoming
 * edge (start of a search) every turn is allowed. Via-way restrictions need the search state: see
 * `advanceWayRestriction`.
 */
export const isTurnAllowed = (graph: RoadGraph, fromNode: NodeId | null, via: NodeId, toNode: NodeId): boolean => {
  const rules = graph.turnRestrictions?.byNode.get(via);
  if (!rules || fromNode === null || graph.isPedestrian) return true;
  const inWay = wayOfEdge(graph, fromNode, via);
  const outWay = wayOfEdge(graph, via, toNode);
  if (inWay === undefined || outWay === undefined) return true;
  for (const rule of rules) {
    if (rule.fromWay !== inWay) continue;
    if (rule.only ? rule.toWay !== outWay : rule.toWay === outWay) return false;
  }
  return true;
};

/**
 * Via-way restrictions across a step `fromNode -> via -> toNode`. `pending` is the restriction under
 * way (`"<fromWay>:<viaWay>"`, entered the via way coming from the from way) or `null`. Returns whether
 * the step is allowed and the pending value after it; a search keeps `pending` in its state.
 */
export const advanceWayRestriction = (graph: RoadGraph, pending: string | null, fromNode: NodeId | null, via: NodeId, toNode: NodeId): { allowed: boolean; pending: string | null } => {
  const byViaWay = graph.turnRestrictions?.byViaWay;
  if (!byViaWay || byViaWay.size === 0 || graph.isPedestrian) return { allowed: true, pending: null };
  const outWay = wayOfEdge(graph, via, toNode);
  const inWay = fromNode === null ? undefined : wayOfEdge(graph, fromNode, via);
  if (pending !== null) {
    const [fromWay, viaWay] = pending.split(":").map(Number);
    if (outWay === viaWay) return { allowed: true, pending };
    for (const rule of byViaWay.get(viaWay) ?? []) {
      if (rule.fromWay !== fromWay) continue;
      if (rule.only ? rule.toWay !== outWay : rule.toWay === outWay) return { allowed: false, pending: null };
    }
  }
  if (inWay !== undefined && outWay !== undefined && inWay !== outWay && (byViaWay.get(outWay) ?? []).some((r) => r.fromWay === inWay)) {
    return { allowed: true, pending: `${inWay}:${outWay}` };
  }
  return { allowed: true, pending: null };
};

/**
 * Finds the graph node closest to a target coordinate (simple map matching).
 *
 * Linear scan over all nodes — fine for street-scale graphs; segment projection
 * is a later refinement (TASK-RF-005.5).
 *
 * @param graph - The road graph.
 * @param target - The coordinate to snap.
 * @returns The nearest node id and its distance (meters), or `{null, Infinity}` if empty.
 */
export const nearestNode = (graph: RoadGraph, target: LatLng): { node: NodeId | null; dist: number } => {
  let node: NodeId | null = null;
  let dist = Infinity;
  for (const [id, c] of graph.coords) {
    const d = haversine(target, c);
    if (d < dist) {
      dist = d;
      node = id;
    }
  }
  return { node, dist };
};

/**
 * Returns a node (id + coordinate) if it exists in the graph, else `null`.
 *
 * @param graph - The road graph.
 * @param id - The node id to look up.
 * @returns The node, or `null` when absent.
 */
export const nodeAt = (graph: RoadGraph, id: NodeId): GraphNode | null => {
  const c = graph.coords.get(id);
  return c ? { id, lat: c.lat, lng: c.lng } : null;
};

/**
 * Resolves an A* path (node ids) to drawable coordinates, skipping ids the
 * graph doesn't know (defensive — shouldn't happen with a path produced from
 * the same graph). Use the SAME graph the path came from (synthetic nodes from
 * map matching only exist in the matched clone).
 *
 * @param graph - The graph the path was computed on.
 * @param path - The node ids, in visit order.
 * @returns The coordinates, in the same order.
 */
export const pathToLatLngs = (graph: RoadGraph, path: NodeId[]): LatLng[] => path.map((id) => graph.coords.get(id)).filter((c): c is LatLng => c !== undefined);
