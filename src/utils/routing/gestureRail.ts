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
}

export interface RailGraphIndex {
  /** Index of incoming edges: target NodeId -> list of { from, edge } */
  incomingByNode: Map<NodeId, Array<{ from: NodeId; edge: Edge }>>;
}

export interface RailStepOptions {
  leashRadiusMeters?: number;
  maxHopsPerFrame?: number;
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
 * Initializes a rail cursor snapping to the closest graph edge to startCoord.
 */
export function initRailCursor(startCoord: LatLng, graph: RoadGraph): RailCursorState {
  let bestEdge: { from: NodeId; edge: Edge; t: number; point: LatLng; dist: number } | null = null;

  for (const [fromNode, edges] of graph.adj.entries()) {
    const fromCoord = graph.coords.get(fromNode);
    if (!fromCoord) continue;

    for (const edge of edges) {
      const toCoord = graph.coords.get(edge.to);
      if (!toCoord) continue;

      const proj = projectPointOnSegment(startCoord, fromCoord, toCoord);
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

  if (!bestEdge) {
    return {
      committedPath: [],
      activeEdge: null,
      status: "IDLE",
      blockedAttemptVector: null,
    };
  }

  return {
    committedPath: [],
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
  };
}

/**
 * Helper to compute equirectangular 2D direction vector between two coordinates.
 */
function getVector(from: LatLng, to: LatLng): { dx: number; dy: number; len: number } {
  const cosLat = Math.cos(from.lat * DEG_TO_RAD);
  const dx = (to.lng - from.lng) * cosLat;
  const dy = to.lat - from.lat;
  const len = Math.sqrt(dx * dx + dy * dy);
  return { dx, dy, len };
}

/**
 * Advance or retract the rail cursor state given pointer position on screen/map.
 */
export function stepRailCursor(state: RailCursorState, pointerLatLng: LatLng, graph: RoadGraph, railIndex: RailGraphIndex, options?: RailStepOptions): RailCursorState {
  if (!state.activeEdge) return state;

  const leashRadius = options?.leashRadiusMeters ?? 25;
  const maxHops = options?.maxHopsPerFrame ?? 6;

  let currentEdge = { ...state.activeEdge };
  const committed = [...state.committedPath];
  let hops = 0;

  while (hops < maxHops) {
    hops++;

    const fromCoord = graph.coords.get(currentEdge.from);
    const toCoord = graph.coords.get(currentEdge.to);
    if (!fromCoord || !toCoord) break;

    const proj = projectPointOnSegment(pointerLatLng, fromCoord, toCoord);

    // 1. Check for RETRACTION into committed path if pointer is pulling backwards
    if (committed.length > 0) {
      const lastSeg = committed[committed.length - 1]!;
      const prevFromCoord = graph.coords.get(lastSeg.from);
      if (prevFromCoord) {
        const prevProj = projectPointOnSegment(pointerLatLng, prevFromCoord, fromCoord);
        // If pointer is closer to the previous segment or pulling back across node
        if (prevProj.t < 0.95 && prevProj.distance <= leashRadius * 1.5) {
          committed.pop();
          currentEdge = {
            from: lastSeg.from,
            to: lastSeg.to,
            t: prevProj.t,
            point: prevProj.point,
            wayId: lastSeg.wayId,
            wayName: lastSeg.wayName,
          };
          return {
            committedPath: committed,
            activeEdge: currentEdge,
            status: "RETRACTING",
            blockedAttemptVector: null,
          };
        }
      }
    }

    // 2. Sliding along the current segment (0 <= t < 1)
    if (proj.t < 0.999) {
      // If moving backwards on current segment
      if (proj.t < currentEdge.t - 0.01) {
        currentEdge.t = proj.t;
        currentEdge.point = proj.point;
        return {
          committedPath: committed,
          activeEdge: currentEdge,
          status: "RETRACTING",
          blockedAttemptVector: null,
        };
      }

      // Check lateral leash (curb blocking)
      if (proj.distance > leashRadius) {
        return {
          committedPath: committed,
          activeEdge: currentEdge,
          status: "BLOCKED_CURB",
          blockedAttemptVector: {
            dLat: pointerLatLng.lat - currentEdge.point.lat,
            dLng: pointerLatLng.lng - currentEdge.point.lng,
            reasonLabel: "Fora da via",
          },
        };
      }

      currentEdge.t = proj.t;
      currentEdge.point = proj.point;
      return {
        committedPath: committed,
        activeEdge: currentEdge,
        status: "ADVANCING",
        blockedAttemptVector: null,
      };
    }

    // 3. Pointer reached or passed the end of current edge (t === 1 at toCoord)
    const vNode = currentEdge.to;
    const vCoord = toCoord;

    const pullVec = getVector(vCoord, pointerLatLng);
    const distFromV = haversine(vCoord, pointerLatLng);

    // If pointer is basically resting at node V
    if (distFromV <= 3) {
      currentEdge.t = 1;
      currentEdge.point = vCoord;
      return {
        committedPath: committed,
        activeEdge: currentEdge,
        status: "IDLE",
        blockedAttemptVector: null,
      };
    }

    // Evaluate outgoing edges vs forbidden incoming edges (one-ways)
    const outgoingEdges = graph.adj.get(vNode) ?? [];
    const incomingEdges = railIndex.incomingByNode.get(vNode) ?? [];

    let bestOutgoing: {
      edge: Edge;
      to: NodeId;
      dot: number;
    } | null = null;

    for (const outEdge of outgoingEdges) {
      const outCoord = graph.coords.get(outEdge.to);
      if (!outCoord) continue;
      const edgeVec = getVector(vCoord, outCoord);
      if (edgeVec.len === 0 || pullVec.len === 0) continue;

      const dot = (pullVec.dx * edgeVec.dx + pullVec.dy * edgeVec.dy) / (pullVec.len * edgeVec.len);
      if (!bestOutgoing || dot > bestOutgoing.dot) {
        bestOutgoing = { edge: outEdge, to: outEdge.to, dot };
      }
    }

    let bestWrongWay: {
      from: NodeId;
      edge: Edge;
      dot: number;
    } | null = null;

    for (const inc of incomingEdges) {
      // A forbidden wrong-way exists if there is an edge into v from 'from',
      // but NO outgoing edge from v to 'from'.
      const hasReverse = outgoingEdges.some((e) => e.to === inc.from);
      if (hasReverse) continue;

      const incFromCoord = graph.coords.get(inc.from);
      if (!incFromCoord) continue;

      // Vector pointing back into the one-way street (v -> inc.from)
      const wrongWayVec = getVector(vCoord, incFromCoord);
      if (wrongWayVec.len === 0 || pullVec.len === 0) continue;

      const dot = (pullVec.dx * wrongWayVec.dx + pullVec.dy * wrongWayVec.dy) / (pullVec.len * wrongWayVec.len);
      if (!bestWrongWay || dot > bestWrongWay.dot) {
        bestWrongWay = { from: inc.from, edge: inc.edge, dot };
      }
    }

    // Check if wrong-way is the dominant aligned direction
    const WRONG_WAY_CONE_COS = Math.cos(55 * DEG_TO_RAD); // ~0.57
    if (bestWrongWay && bestWrongWay.dot >= WRONG_WAY_CONE_COS && (!bestOutgoing || bestWrongWay.dot > bestOutgoing.dot)) {
      currentEdge.t = 1;
      currentEdge.point = vCoord;
      return {
        committedPath: committed,
        activeEdge: currentEdge,
        status: "BLOCKED_WRONG_WAY",
        blockedAttemptVector: {
          dLat: pointerLatLng.lat - vCoord.lat,
          dLng: pointerLatLng.lng - vCoord.lng,
          reasonLabel: "Contramão",
        },
      };
    }

    // Check if best outgoing edge is sufficiently aligned
    const OUTGOING_CONE_COS = 0.45;
    if (bestOutgoing && bestOutgoing.dot >= OUTGOING_CONE_COS) {
      // Check turn restriction
      const allowedTurn = isTurnAllowed(graph, currentEdge.from, vNode, bestOutgoing.to);
      if (!allowedTurn) {
        currentEdge.t = 1;
        currentEdge.point = vCoord;
        return {
          committedPath: committed,
          activeEdge: currentEdge,
          status: "BLOCKED_TURN",
          blockedAttemptVector: {
            dLat: pointerLatLng.lat - vCoord.lat,
            dLng: pointerLatLng.lng - vCoord.lng,
            reasonLabel: "Conversão proibida",
          },
        };
      }

      // Check vehicle access restriction
      if (bestOutgoing.edge.noMotorVehicle) {
        currentEdge.t = 1;
        currentEdge.point = vCoord;
        return {
          committedPath: committed,
          activeEdge: currentEdge,
          status: "BLOCKED_NO_MOTOR_VEHICLE",
          blockedAttemptVector: {
            dLat: pointerLatLng.lat - vCoord.lat,
            dLng: pointerLatLng.lng - vCoord.lng,
            reasonLabel: "Acesso fechado a veículos",
          },
        };
      }

      // Advance into next edge: commit previous segment
      committed.push({
        from: currentEdge.from,
        to: currentEdge.to,
        wayId: currentEdge.wayId,
        wayName: currentEdge.wayName,
        distanceMeters: Math.round(haversine(fromCoord, toCoord)),
      });

      const nextToCoord = graph.coords.get(bestOutgoing.to)!;
      const nextProj = projectPointOnSegment(pointerLatLng, vCoord, nextToCoord);

      currentEdge = {
        from: vNode,
        to: bestOutgoing.to,
        t: nextProj.t,
        point: nextProj.point,
        wayId: bestOutgoing.edge.wayId,
        wayName: bestOutgoing.edge.wayName,
      };

      // If pointer is still further along within this frame, loop to next hop
      if (nextProj.t < 0.99) {
        return {
          committedPath: committed,
          activeEdge: currentEdge,
          status: "ADVANCING",
          blockedAttemptVector: null,
        };
      }
      continue;
    }

    // If neither outgoing nor wrong-way was aligned, user pulled off-road at intersection
    currentEdge.t = 1;
    currentEdge.point = vCoord;
    return {
      committedPath: committed,
      activeEdge: currentEdge,
      status: "BLOCKED_CURB",
      blockedAttemptVector: {
        dLat: pointerLatLng.lat - vCoord.lat,
        dLng: pointerLatLng.lng - vCoord.lng,
        reasonLabel: "Fora da via",
      },
    };
  }

  return {
    committedPath: committed,
    activeEdge: currentEdge,
    status: "ADVANCING",
    blockedAttemptVector: null,
  };
}
