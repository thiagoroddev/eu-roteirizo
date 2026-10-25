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

/**
 * Advance or retract the rail cursor state given pointer position on screen/map.
 */
export function stepRailCursor(state: RailCursorState, pointerLatLng: LatLng, graph: RoadGraph, railIndex: RailGraphIndex, options?: RailStepOptions): RailCursorState {
  if (!state.activeEdge) return state;

  const leashRadius = options?.leashRadiusMeters ?? 35;
  const maxHops = options?.maxHopsPerFrame ?? 6;

  let currentEdge = { ...state.activeEdge };
  const committed = [...state.committedPath];
  let hops = 0;

  while (hops < maxHops) {
    hops++;

    const fromCoord = graph.coords.get(currentEdge.from);
    const toCoord = graph.coords.get(currentEdge.to);
    if (!fromCoord || !toCoord) break;

    const vNode = currentEdge.to;
    const proj = projectPointOnSegment(pointerLatLng, fromCoord, toCoord);
    const distToNode = haversine(toCoord, pointerLatLng);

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

    // 2. Sliding along the current segment (0 <= t < 0.999)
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

      // 2a. Pointer is outside the lateral leash: check cornering into upcoming intersection or block at curb
      if (proj.distance > leashRadius) {
        if (distToNode <= 55 && proj.t >= 0.35) {
          const candidates = evaluateIntersectionCandidates(vNode, pointerLatLng, graph, railIndex, currentEdge.from);
          const best = selectBestCandidate(candidates);

          if (best && distToNode <= 65) {
            const isAligned = best.dot > 0.05 || best.projDistance <= leashRadius * 1.5 || (proj.distance > leashRadius && best.projDistance < proj.distance * 1.5);

            if (isAligned) {
              if (best.kind === "OUTGOING_ALLOWED") {
                committed.push({
                  from: currentEdge.from,
                  to: currentEdge.to,
                  wayId: currentEdge.wayId,
                  wayName: currentEdge.wayName,
                  distanceMeters: Math.round(haversine(fromCoord, toCoord)),
                });

                currentEdge = {
                  from: vNode,
                  to: best.to,
                  t: Math.max(0, best.projT),
                  point: best.projPoint,
                  wayId: best.edge.wayId,
                  wayName: best.edge.wayName,
                };

                if (best.projT < 0.99) {
                  return {
                    committedPath: committed,
                    activeEdge: currentEdge,
                    status: "ADVANCING",
                    blockedAttemptVector: null,
                  };
                }
                continue; // Next hop if pointer already overshot into next segment
              }

              if (best.kind === "WRONG_WAY" && (best.dot > 0.25 || distToNode <= 35)) {
                currentEdge.t = 1;
                currentEdge.point = toCoord;
                return {
                  committedPath: committed,
                  activeEdge: currentEdge,
                  status: "BLOCKED_WRONG_WAY",
                  blockedAttemptVector: {
                    dLat: pointerLatLng.lat - toCoord.lat,
                    dLng: pointerLatLng.lng - toCoord.lng,
                    reasonLabel: "Contramão",
                  },
                };
              }

              if (best.kind === "BLOCKED_TURN" && (best.dot > 0.25 || distToNode <= 35)) {
                currentEdge.t = 1;
                currentEdge.point = toCoord;
                return {
                  committedPath: committed,
                  activeEdge: currentEdge,
                  status: "BLOCKED_TURN",
                  blockedAttemptVector: {
                    dLat: pointerLatLng.lat - toCoord.lat,
                    dLng: pointerLatLng.lng - toCoord.lng,
                    reasonLabel: "Conversão proibida",
                  },
                };
              }

              if (best.kind === "BLOCKED_NO_MOTOR_VEHICLE" && (best.dot > 0.25 || distToNode <= 35)) {
                currentEdge.t = 1;
                currentEdge.point = toCoord;
                return {
                  committedPath: committed,
                  activeEdge: currentEdge,
                  status: "BLOCKED_NO_MOTOR_VEHICLE",
                  blockedAttemptVector: {
                    dLat: pointerLatLng.lat - toCoord.lat,
                    dLng: pointerLatLng.lng - toCoord.lng,
                    reasonLabel: "Acesso fechado a veículos",
                  },
                };
              }
            }
          }
        }

        // Pointer is outside leash and not in a valid turn: block at curb!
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

      // 2b. Pointer is within leash: check if reaching intersection near the end of quadra
      if (proj.t >= 0.85 && distToNode <= 45) {
        const candidates = evaluateIntersectionCandidates(vNode, pointerLatLng, graph, railIndex, currentEdge.from);
        const best = selectBestCandidate(candidates);

        if (best && (best.dot > 0.05 || best.projDistance <= leashRadius * 1.5)) {
          if (best.kind === "OUTGOING_ALLOWED") {
            committed.push({
              from: currentEdge.from,
              to: currentEdge.to,
              wayId: currentEdge.wayId,
              wayName: currentEdge.wayName,
              distanceMeters: Math.round(haversine(fromCoord, toCoord)),
            });

            currentEdge = {
              from: vNode,
              to: best.to,
              t: Math.max(0, best.projT),
              point: best.projPoint,
              wayId: best.edge.wayId,
              wayName: best.edge.wayName,
            };

            if (best.projT < 0.99) {
              return {
                committedPath: committed,
                activeEdge: currentEdge,
                status: "ADVANCING",
                blockedAttemptVector: null,
              };
            }
            continue;
          }

          if (best.kind === "WRONG_WAY" && (best.dot > 0.25 || distToNode <= 35)) {
            currentEdge.t = 1;
            currentEdge.point = toCoord;
            return {
              committedPath: committed,
              activeEdge: currentEdge,
              status: "BLOCKED_WRONG_WAY",
              blockedAttemptVector: {
                dLat: pointerLatLng.lat - toCoord.lat,
                dLng: pointerLatLng.lng - toCoord.lng,
                reasonLabel: "Contramão",
              },
            };
          }

          if (best.kind === "BLOCKED_TURN" && (best.dot > 0.25 || distToNode <= 35)) {
            currentEdge.t = 1;
            currentEdge.point = toCoord;
            return {
              committedPath: committed,
              activeEdge: currentEdge,
              status: "BLOCKED_TURN",
              blockedAttemptVector: {
                dLat: pointerLatLng.lat - toCoord.lat,
                dLng: pointerLatLng.lng - toCoord.lng,
                reasonLabel: "Conversão proibida",
              },
            };
          }

          if (best.kind === "BLOCKED_NO_MOTOR_VEHICLE" && (best.dot > 0.25 || distToNode <= 35)) {
            currentEdge.t = 1;
            currentEdge.point = toCoord;
            return {
              committedPath: committed,
              activeEdge: currentEdge,
              status: "BLOCKED_NO_MOTOR_VEHICLE",
              blockedAttemptVector: {
                dLat: pointerLatLng.lat - toCoord.lat,
                dLng: pointerLatLng.lng - toCoord.lng,
                reasonLabel: "Acesso fechado a veículos",
              },
            };
          }
        }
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

    // 3. Pointer reached or passed the end of current edge (t >= 0.999)
    const candidates = evaluateIntersectionCandidates(vNode, pointerLatLng, graph, railIndex, currentEdge.from);
    const best = selectBestCandidate(candidates);

    if (distToNode <= 3 && (!best || best.kind !== "OUTGOING_ALLOWED" || best.dot <= 0.05)) {
      currentEdge.t = 1;
      currentEdge.point = toCoord;
      return {
        committedPath: committed,
        activeEdge: currentEdge,
        status: "IDLE",
        blockedAttemptVector: null,
      };
    }

    if (best && (best.dot > 0.05 || best.projDistance <= leashRadius * 1.8)) {
      if (best.kind === "OUTGOING_ALLOWED") {
        committed.push({
          from: currentEdge.from,
          to: currentEdge.to,
          wayId: currentEdge.wayId,
          wayName: currentEdge.wayName,
          distanceMeters: Math.round(haversine(fromCoord, toCoord)),
        });

        currentEdge = {
          from: vNode,
          to: best.to,
          t: Math.max(0, best.projT),
          point: best.projPoint,
          wayId: best.edge.wayId,
          wayName: best.edge.wayName,
        };

        if (best.projT < 0.99) {
          return {
            committedPath: committed,
            activeEdge: currentEdge,
            status: "ADVANCING",
            blockedAttemptVector: null,
          };
        }
        continue;
      }

      if (best.kind === "WRONG_WAY") {
        currentEdge.t = 1;
        currentEdge.point = toCoord;
        return {
          committedPath: committed,
          activeEdge: currentEdge,
          status: "BLOCKED_WRONG_WAY",
          blockedAttemptVector: {
            dLat: pointerLatLng.lat - toCoord.lat,
            dLng: pointerLatLng.lng - toCoord.lng,
            reasonLabel: "Contramão",
          },
        };
      }

      if (best.kind === "BLOCKED_TURN") {
        currentEdge.t = 1;
        currentEdge.point = toCoord;
        return {
          committedPath: committed,
          activeEdge: currentEdge,
          status: "BLOCKED_TURN",
          blockedAttemptVector: {
            dLat: pointerLatLng.lat - toCoord.lat,
            dLng: pointerLatLng.lng - toCoord.lng,
            reasonLabel: "Conversão proibida",
          },
        };
      }

      if (best.kind === "BLOCKED_NO_MOTOR_VEHICLE") {
        currentEdge.t = 1;
        currentEdge.point = toCoord;
        return {
          committedPath: committed,
          activeEdge: currentEdge,
          status: "BLOCKED_NO_MOTOR_VEHICLE",
          blockedAttemptVector: {
            dLat: pointerLatLng.lat - toCoord.lat,
            dLng: pointerLatLng.lng - toCoord.lng,
            reasonLabel: "Acesso fechado a veículos",
          },
        };
      }
    }

    // If neither outgoing nor wrong-way was aligned, user pulled off-road at intersection
    currentEdge.t = 1;
    currentEdge.point = toCoord;
    return {
      committedPath: committed,
      activeEdge: currentEdge,
      status: "BLOCKED_CURB",
      blockedAttemptVector: {
        dLat: pointerLatLng.lat - toCoord.lat,
        dLng: pointerLatLng.lng - toCoord.lng,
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
