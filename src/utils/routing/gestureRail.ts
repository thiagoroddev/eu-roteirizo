/**
 * utils/routing/gestureRail.ts - Graph-constrained rail cursor state machine.
 *
 * Part of TASK-RF-114 (Gesture Routing Prototype).
 * Direct manipulation of vehicle paths constrained strictly to directed RoadGraph edges,
 * with real-time collision/blocking feedback for wrong-way, forbidden turns, and curbs.
 * Zero DOM / Leaflet / React dependencies: 100% portable to React Native.
 */

import type { LatLng } from "../../types/routing";
import type { RoadGraph, Edge, NodeId } from "./graph";
import { isTurnAllowed } from "./graph";
import { projectPointOnSegment } from "./match";
import { haversine } from "./geo";

const DEG_TO_RAD = Math.PI / 180;

export type RailFeedbackStatus = "IDLE" | "ADVANCING" | "RETRACTING" | "BLOCKED_WRONG_WAY" | "BLOCKED_TURN" | "BLOCKED_NO_MOTOR_VEHICLE" | "BLOCKED_CURB";

export interface RailSegment {
  from: NodeId;
  to: NodeId;
  wayId?: number;
  wayName: string;
  distanceMeters: number;
}

export interface RailActiveEdge {
  from: NodeId;
  to: NodeId;
  t: number; // in [0, 1]
  point: LatLng;
  wayId?: number;
  wayName: string;
}

export interface RailCursorState {
  /** Ordered stack of street segments already traversed by the gesture trace. */
  committedPath: RailSegment[];
  /** Active edge where the head of the trace is currently positioned. */
  activeEdge: RailActiveEdge | null;
  /** Current feedback status for UI and haptics. */
  status: RailFeedbackStatus;
  /** Direction and reason label when a movement is blocked. */
  blockedAttemptVector: {
    dLat: number;
    dLng: number;
    reasonLabel: string;
  } | null;
  /** Fixed anchor coordinate where this gesture trace began. */
  startAnchor?: LatLng;
  /** Initial progress parameter (t in [0, 1]) on the first active edge. */
  initialT?: number;
}

export interface RailGraphIndex {
  /** Index of incoming edges: target NodeId -> list of { from, edge } */
  incomingByNode: Map<NodeId, Array<{ from: NodeId; edge: Edge }>>;
}

export interface RailStepOptions {
  leashRadiusMeters?: number;
  maxHopsPerFrame?: number;
  startAnchor?: LatLng;
  committedHistory?: RailSegment[];
  checkpoints?: RailCheckpoint[];
}

export interface InitRailCursorOptions {
  startAnchor?: LatLng;
  committedHistory?: RailSegment[];
  checkpoints?: RailCheckpoint[];
}

export interface RailCheckpoint {
  stopId: string;
  order: number;
  anchorPoint: LatLng;
  segmentIndex: number;
}

/**
 * Pre-computes an index of incoming edges to quickly distinguish one-way violations
 * from non-existent streets / curbs.
 */
export function createRailGraphIndex(graph: RoadGraph): RailGraphIndex {
  const incomingByNode = new Map<NodeId, Array<{ from: NodeId; edge: Edge }>>();

  for (const [fromNode, edges] of graph.adj.entries()) {
    for (const edge of edges) {
      let list = incomingByNode.get(edge.to);
      if (!list) {
        list = [];
        incomingByNode.set(edge.to, list);
      }
      list.push({ from: fromNode, edge });
    }
  }

  return { incomingByNode };
}

/**
 * Initializes a rail cursor snapping to the closest graph edge to startCoord (or startAnchor if provided).
 */
export function initRailCursor(startCoord: LatLng, graph: RoadGraph, options?: InitRailCursorOptions): RailCursorState {
  const targetCoord = options?.startAnchor ?? startCoord;
  let bestEdge: { from: NodeId; edge: Edge; t: number; point: LatLng; dist: number } | null = null;

  for (const [fromNode, edges] of graph.adj.entries()) {
    const fromCoord = graph.coords.get(fromNode);
    if (!fromCoord) continue;

    for (const edge of edges) {
      const toCoord = graph.coords.get(edge.to);
      if (!toCoord) continue;

      const proj = projectPointOnSegment(targetCoord, fromCoord, toCoord);
      if (!bestEdge || proj.distance < bestEdge.dist) {
        bestEdge = {
          from: fromNode,
          edge,
          t: proj.t,
          point: proj.point,
          dist: proj.distance,
        };
      }
    }
  }

  const committedPath: RailSegment[] = options?.committedHistory ? [...options.committedHistory] : [];

  if (!bestEdge) {
    return {
      committedPath,
      activeEdge: null,
      status: "IDLE",
      blockedAttemptVector: null,
    };
  }

  return {
    committedPath,
    activeEdge: {
      from: bestEdge.from,
      to: bestEdge.edge.to,
      t: bestEdge.t,
      point: bestEdge.point,
      wayId: bestEdge.edge.wayId,
      wayName: bestEdge.edge.wayName,
    },
    status: "IDLE",
    blockedAttemptVector: null,
    startAnchor: bestEdge.point,
    initialT: bestEdge.t,
  };
}

/**
 * Helper to compute equirectangular 2D direction vector between two coordinates.
 */
export function getVector(from: LatLng, to: LatLng): { dx: number; dy: number; len: number } {
  const cosLat = Math.cos(from.lat * DEG_TO_RAD);
  const dx = (to.lng - from.lng) * cosLat;
  const dy = to.lat - from.lat;
  const len = Math.sqrt(dx * dx + dy * dy);
  return { dx, dy, len };
}

export interface IntersectionCandidate {
  kind: "OUTGOING_ALLOWED" | "WRONG_WAY" | "BLOCKED_TURN" | "BLOCKED_NO_MOTOR_VEHICLE";
  to: NodeId;
  edge: Edge;
  dot: number;
  projDistance: number;
  projT: number;
  projPoint: LatLng;
  score: number;
}

/**
 * Evaluates candidate directions available at an intersection node (outgoing edges and wrong-way incoming edges).
 * Ranks candidates by alignment with user's pull direction and proximity to segment.
 */
export function evaluateIntersectionCandidates(vNode: NodeId, pointerLatLng: LatLng, graph: RoadGraph, railIndex: RailGraphIndex, fromNode?: NodeId): IntersectionCandidate[] {
  const vCoord = graph.coords.get(vNode);
  if (!vCoord) return [];

  const pullVec = getVector(vCoord, pointerLatLng);
  const outgoingEdges = graph.adj.get(vNode) ?? [];
  const incomingEdges = railIndex.incomingByNode.get(vNode) ?? [];

  const candidates: IntersectionCandidate[] = [];

  // 1. Evaluate outgoing edges from vNode
  for (const outEdge of outgoingEdges) {
    const outCoord = graph.coords.get(outEdge.to);
    if (!outCoord) continue;

    const edgeVec = getVector(vCoord, outCoord);
    const proj = projectPointOnSegment(pointerLatLng, vCoord, outCoord);

    let dot = 0;
    if (pullVec.len > 0 && edgeVec.len > 0) {
      dot = (pullVec.dx * edgeVec.dx + pullVec.dy * edgeVec.dy) / (pullVec.len * edgeVec.len);
    }

    let kind: IntersectionCandidate["kind"] = "OUTGOING_ALLOWED";
    if (fromNode !== undefined && !isTurnAllowed(graph, fromNode, vNode, outEdge.to)) {
      kind = "BLOCKED_TURN";
    } else if (outEdge.noMotorVehicle) {
      kind = "BLOCKED_NO_MOTOR_VEHICLE";
    }

    // Alignment is primary; allowed routes receive preference over blocks
    const score = dot * 2.5 - proj.distance / 50.0 + (proj.t > 0.05 ? 0.4 : 0) + (kind === "OUTGOING_ALLOWED" ? 0.5 : 0);

    candidates.push({
      kind,
      to: outEdge.to,
      edge: outEdge,
      dot,
      projDistance: proj.distance,
      projT: proj.t,
      projPoint: proj.point,
      score,
    });
  }

  // 2. Evaluate incoming one-way edges (contramão)
  for (const inc of incomingEdges) {
    // Exclude the street segment we just came from
    if (fromNode !== undefined && inc.from === fromNode) continue;

    // Exclude pedestrian paths, sidewalks, footways, steps, cycleways (calçadas)
    if (inc.edge.noMotorVehicle) continue;
    if (inc.edge.highway === "footway" || inc.edge.highway === "pedestrian" || inc.edge.highway === "steps" || inc.edge.highway === "path" || inc.edge.highway === "cycleway") {
      continue;
    }

    // If reverse edge exists, street is bidirectional: not a one-way violation
    const hasReverse = outgoingEdges.some((e) => e.to === inc.from);
    if (hasReverse) continue;

    const incFromCoord = graph.coords.get(inc.from);
    if (!incFromCoord) continue;

    // Vector pointing back into the one-way street (v -> inc.from)
    const wrongWayVec = getVector(vCoord, incFromCoord);
    const proj = projectPointOnSegment(pointerLatLng, vCoord, incFromCoord);

    let dot = 0;
    if (pullVec.len > 0 && wrongWayVec.len > 0) {
      dot = (pullVec.dx * wrongWayVec.dx + pullVec.dy * wrongWayVec.dy) / (pullVec.len * wrongWayVec.len);
    }

    const score = dot * 2.0 - proj.distance / 50.0 + (proj.t > 0.05 ? 0.3 : 0);

    candidates.push({
      kind: "WRONG_WAY",
      to: inc.from,
      edge: inc.edge,
      dot,
      projDistance: proj.distance,
      projT: proj.t,
      projPoint: proj.point,
      score,
    });
  }

  // Sort descending by score
  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

/**
 * Selects best candidate with intelligent preference for allowed streets aligned with the user's pull quadrant.
 */
export function selectBestCandidate(candidates: IntersectionCandidate[]): IntersectionCandidate | null {
  if (candidates.length === 0) return null;

  const allowed = candidates.filter((c) => c.kind === "OUTGOING_ALLOWED");
  const bestAllowed = allowed[0];
  const bestOverall = candidates[0];

  if (bestAllowed && bestAllowed.dot > 0.15) {
    if (bestOverall && bestOverall.kind !== "OUTGOING_ALLOWED") {
      // Prohibited candidate is only chosen if it has much stronger direct alignment (pulling purely against flow)
      if (bestOverall.dot - bestAllowed.dot < 0.4) {
        return bestAllowed;
      }
    } else {
      return bestAllowed;
    }
  }

  return bestOverall ?? null;
}

interface EntranceSelection {
  entry: IntersectionCandidate;
  intent: IntersectionCandidate;
  distance: number;
}

function candidateGuideDistance(candidate: IntersectionCandidate, distanceToNode: number): number {
  return candidate.projT >= 1 && candidate.dot > 0 ? distanceToNode * Math.sqrt(Math.max(0, 1 - candidate.dot * candidate.dot)) : candidate.projDistance;
}

/** Match the intended road beyond short junction connectors, without traversing forbidden edges. */
function selectEntrance(fromNode: NodeId, junction: NodeId, pointer: LatLng, graph: RoadGraph, index: RailGraphIndex, radius: number, maxHops: number): EntranceSelection | null {
  const origin = graph.coords.get(junction);
  if (!origin) return null;
  const rootCandidates = evaluateIntersectionCandidates(junction, pointer, graph, index, fromNode);
  const direct = selectBestCandidate(rootCandidates);
  let selected: EntranceSelection | null = direct ? { entry: direct, intent: direct, distance: candidateGuideDistance(direct, haversine(origin, pointer)) } : null;
  const queue: Array<{ previous: NodeId; node: NodeId; first: IntersectionCandidate | null; distance: number; depth: number; nodes: NodeId[] }> = [
    { previous: fromNode, node: junction, first: null, distance: 0, depth: 0, nodes: [fromNode, junction] },
  ];
  const arrivals = new Map<NodeId, Set<NodeId>>();

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;
    if (current.depth >= maxHops || arrivals.get(current.node)?.has(current.previous)) continue;
    let incoming = arrivals.get(current.node);
    if (!incoming) {
      incoming = new Set();
      arrivals.set(current.node, incoming);
    }
    incoming.add(current.previous);
    const coord = graph.coords.get(current.node);
    if (!coord) continue;
    const candidates = current.depth === 0 ? rootCandidates : evaluateIntersectionCandidates(current.node, pointer, graph, index, current.previous);

    for (const candidate of candidates) {
      if (candidate.kind !== "OUTGOING_ALLOWED" || current.nodes.includes(candidate.to)) continue;
      // A downstream road must actually be nearby. Extrapolating a tiny dead-end
      // connector's ray would invent a road beyond it; only direct movement uses that ray.
      const distance = current.first ? candidate.projDistance : candidateGuideDistance(candidate, haversine(coord, pointer));
      if (candidate.projT > 0 && candidate.dot > 0.05 && distance <= radius && (!selected || candidate.score > selected.intent.score)) {
        selected = {
          entry: current.first ?? candidate,
          intent: candidate,
          distance,
        };
      }
      const next = graph.coords.get(candidate.to);
      if (!next || current.depth + 1 >= maxHops) continue;
      const connectorDistance = current.distance + haversine(coord, next);
      if (connectorDistance > radius) continue;
      queue.push({
        previous: current.node,
        node: candidate.to,
        first: current.first ?? { ...candidate, projT: 1, projPoint: next },
        distance: connectorDistance,
        depth: current.depth + 1,
        nodes: [...current.nodes, candidate.to],
      });
    }
  }
  return selected;
}

/**
 * Advance or retract the rail cursor state given pointer position on screen/map.
 */
export function stepRailCursor(state: RailCursorState, pointerLatLng: LatLng, graph: RoadGraph, railIndex: RailGraphIndex, options?: RailStepOptions): RailCursorState {
  if (!state.activeEdge) return state;

  const leashRadius = options?.leashRadiusMeters ?? 35;
  // Preserve the existing cornering margin, shared by both approach and exit checks.
  const cornerLeash = leashRadius * 1.5;
  const maxHops = options?.maxHopsPerFrame ?? 6;
  const startAnchor = state.startAnchor ?? options?.startAnchor;
  const initialT = state.initialT;
  let currentEdge = { ...state.activeEdge };
  const committed = [...state.committedPath];

  const makeResult = (status: RailFeedbackStatus, blockedAttemptVector: RailCursorState["blockedAttemptVector"] = null): RailCursorState => ({
    committedPath: committed,
    activeEdge: currentEdge,
    status,
    blockedAttemptVector,
    startAnchor,
    initialT,
  });
  const block = (status: RailFeedbackStatus, reasonLabel: string): RailCursorState =>
    makeResult(status, {
      dLat: pointerLatLng.lat - currentEdge.point.lat,
      dLng: pointerLatLng.lng - currentEdge.point.lng,
      reasonLabel,
    });

  for (let hops = 0; hops < maxHops; hops++) {
    const fromCoord = graph.coords.get(currentEdge.from);
    const toCoord = graph.coords.get(currentEdge.to);
    if (!fromCoord || !toCoord) break;

    const proj = projectPointOnSegment(pointerLatLng, fromCoord, toCoord);
    const distToNode = haversine(toCoord, pointerLatLng);
    const remainingApproach = haversine(proj.point, toCoord);
    // Retain the acquired corner margin near the exit's entry, not along the whole street.
    const currentLeash = committed.length > 0 && haversine(fromCoord, proj.point) <= cornerLeash ? cornerLeash : leashRadius;
    const movingBack = proj.t < currentEdge.t - 0.01;
    const entrance = remainingApproach <= cornerLeash ? selectEntrance(currentEdge.from, currentEdge.to, pointerLatLng, graph, railIndex, cornerLeash, maxHops - hops) : null;
    const best = entrance?.entry ?? null;
    const intent = entrance?.intent ?? null;
    // Connectors follow the intended road's heading, not their own tiny lateral offset.
    const prefersExit =
      entrance !== null && intent !== null && intent.projT > 0 && intent.dot > 0.05 && entrance.distance <= cornerLeash && (intent.projDistance < proj.distance || proj.distance > currentLeash);

    // Compare actual geometry, not a percentage of the previous street's length.
    // An even closer exit can win at a short, tightly spaced pair of junctions.
    if (committed.length > 0) {
      const lastSeg = committed[committed.length - 1]!;
      const prevFromCoord = graph.coords.get(lastSeg.from);
      if (prevFromCoord) {
        const prevProj = projectPointOnSegment(pointerLatLng, prevFromCoord, fromCoord);
        if (
          prevProj.t < 1 &&
          prevProj.distance <= cornerLeash &&
          prevProj.distance < proj.distance &&
          (prevProj.distance <= leashRadius || movingBack) &&
          (!prefersExit || !intent || prevProj.distance < intent.projDistance)
        ) {
          committed.pop();
          let t = prevProj.t;
          let point = prevProj.point;
          if (committed.length === 0 && startAnchor) {
            const anchor = projectPointOnSegment(startAnchor, prevFromCoord, fromCoord);
            // Numerical membership check only: do not treat a resumed checkpoint on
            // another edge as the origin of this edge. This is not a snapping radius.
            if (anchor.distance < 1e-6 && t < anchor.t) {
              t = anchor.t;
              point = startAnchor;
            }
          }
          currentEdge = { from: lastSeg.from, to: lastSeg.to, t, point, wayId: lastSeg.wayId, wayName: lastSeg.wayName };
          return makeResult("RETRACTING");
        }
      }
    }

    // One transition path for near, laterally offset and overshooting pointer events.
    // Eligibility remains the directed graph's decision; proximity never overrides it.
    if (prefersExit && best) {
      if (best.kind === "OUTGOING_ALLOWED") {
        committed.push({
          from: currentEdge.from,
          to: currentEdge.to,
          wayId: currentEdge.wayId,
          wayName: currentEdge.wayName,
          distanceMeters: Math.round(haversine(committed.length === 0 && startAnchor ? startAnchor : fromCoord, toCoord)),
        });
        currentEdge = {
          from: currentEdge.to,
          to: best.to,
          t: Math.max(0, best.projT),
          point: best.projPoint,
          wayId: best.edge.wayId,
          wayName: best.edge.wayName,
        };
        if (best.projT < 0.99) return makeResult("ADVANCING");
        continue;
      }
      currentEdge.t = 1;
      currentEdge.point = toCoord;
      if (best.kind === "WRONG_WAY") return block("BLOCKED_WRONG_WAY", "Contramão");
      if (best.kind === "BLOCKED_TURN") return block("BLOCKED_TURN", "Conversão proibida");
      return block("BLOCKED_NO_MOTOR_VEHICLE", "Acesso fechado a veículos");
    }

    // No exit intent: remain on or retract along the current edge.
    if (committed.length === 0 && initialT !== undefined && proj.t < initialT) {
      currentEdge.t = initialT;
      currentEdge.point = startAnchor ?? currentEdge.point;
      return makeResult("IDLE");
    }
    if (movingBack) {
      currentEdge.t = proj.t;
      currentEdge.point = proj.point;
      return makeResult("RETRACTING");
    }
    if (proj.t >= 0.999) {
      currentEdge.t = 1;
      currentEdge.point = toCoord;
      if (distToNode <= 3) return makeResult("IDLE");
      return block("BLOCKED_CURB", "Fora da via");
    }
    if (proj.distance > currentLeash) return block("BLOCKED_CURB", "Fora da via");
    currentEdge.t = proj.t;
    currentEdge.point = proj.point;
    return makeResult("ADVANCING");
  }
  return makeResult("ADVANCING");
}
