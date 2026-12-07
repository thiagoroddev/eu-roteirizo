/**
 * utils/routing/gestureCapture.ts - Magnetic group capture and anchor projection along rail.
 *
 * Part of TASK-RF-115 (Gesture Routing Prototype).
 * Bridges lasso-clustered groups and the graph-constrained rail cursor:
 * - Detects groups within magnetic capture radius (default 60m) of traversed edges.
 * - Projects vehicle stop (anchor) onto the traversed street edge minimizing walking distance.
 * - Derives optimal walking sequence from the anchor via nearestFirstOrder.
 * - Automatically un-captures and re-numbers groups upon rail retraction.
 * Zero DOM / Leaflet / React dependencies: 100% portable to React Native.
 */

import type { DeliveryPoint, LatLng } from "../../types/routing";
import type { LassoGroup } from "./gestureLasso";
import type { RailCursorState } from "./gestureRail";
import type { RoadGraph, NodeId } from "./graph";
import { projectPointOnSegment, nearestEdge } from "./match";
import { nearestFirstOrder } from "./walkOrder";
import { haversine } from "./geo";
import { isSameStreetName } from "./streets";
import { addressFront } from "./vehicleStop";

export interface CapturedGroup {
  groupId: string;
  order: number; // 1-based (P1, P2...)
  seedPointId: string;
  pointIds: string[];
  vehicleStop: LatLng;
  radiusMeters: number;
  colorIndex?: number;
  pendingSequence?: boolean;
  /** Identifies the rail edge / segment where this group was captured */
  capturedAtEdge: {
    from: NodeId;
    to: NodeId;
    segmentIndex: number;
  };
  /** Street the car was on when this door was captured. */
  streetName?: string;
  /** Side of the door relative to the car's direction of travel. */
  travelSide?: "left" | "right" | "center";
}

export interface CaptureRailOptions {
  /** Maximum distance in meters from a traversed rail edge to capture a group or orphan point (default: 18) */
  captureRadiusMeters?: number;
  /** Unassigned delivery points not belonging to any lasso group */
  freePoints?: DeliveryPoint[];
  /** Âncoras fictícias pré-calculadas na via em frente a cada endereço avulso */
  virtualAnchors?: Map<string, LatLng>;
  /** Offset added to sequential stop numbering (e.g. when appending to existing stops) */
  orderOffset?: number;
}

const DEFAULT_CAPTURE_RADIUS_METERS = 18;

/** Consecutive doors on the same sidewalk join under these gaps, in order. The sum is the longest stop. */
export const STREET_GROUP_GAPS_METERS = [30, 15, 5] as const;

/**
 * Door-to-door to the opposite sidewalk.
 * Under 30 m it joins the current stop. A wider gap starts a new one.
 */
export const OPPOSITE_SIDE_JOIN_METERS = 30;

const SIDE_CENTER_METERS = 3;
const METERS_PER_DEGREE = 111_320;

/**
 * Which side of the driven segment the door sits on.
 * A door within a few meters of the centerline is "center" so GPS noise does not split the stop.
 */
export const travelSideOf = (from: LatLng, to: LatLng, point: LatLng): "left" | "right" | "center" => {
  const cos = Math.cos((((from.lat + to.lat) / 2) * Math.PI) / 180);
  const dx = (to.lng - from.lng) * cos * METERS_PER_DEGREE;
  const dy = (to.lat - from.lat) * METERS_PER_DEGREE;
  const px = (point.lng - from.lng) * cos * METERS_PER_DEGREE;
  const py = (point.lat - from.lat) * METERS_PER_DEGREE;
  const length = Math.hypot(dx, dy);
  if (length < 0.5) return "center";
  const lateral = (dx * py - dy * px) / length;
  if (Math.abs(lateral) < SIDE_CENTER_METERS) return "center";
  return lateral > 0 ? "left" : "right";
};

const isDoorCapture = (capture: CapturedGroup): boolean => capture.groupId.startsWith("point_") || capture.groupId.startsWith("stop_point_");

interface OpenChain {
  capture: CapturedGroup;
  /** Last door on the sidewalk the ladder walks. An even number across the street does not replace it. */
  sameSideTipId: string;
  /** How many doors on that sidewalk are already in the stop, including the first. */
  sameSideCount: number;
  streetName?: string;
  side?: "left" | "right";
}

const noteStreet = (chain: OpenChain, capture: CapturedGroup) => {
  if (capture.streetName) chain.streetName = capture.streetName;
};

const leavesTheStreet = (chain: OpenChain, capture: CapturedGroup): boolean => {
  if (chain.streetName && capture.streetName && !isSameStreetName(chain.streetName, capture.streetName)) return true;
  return false;
};

const isOppositeSide = (chain: OpenChain, capture: CapturedGroup): boolean => {
  const side = capture.travelSide;
  if (!chain.side || (side !== "left" && side !== "right")) return false;
  return chain.side !== side;
};

const openChain = (capture: CapturedGroup): OpenChain => {
  const side = capture.travelSide === "left" || capture.travelSide === "right" ? capture.travelSide : undefined;
  const chain: OpenChain = {
    capture: { ...capture, pointIds: [...capture.pointIds] },
    sameSideTipId: capture.seedPointId || capture.pointIds[capture.pointIds.length - 1] || "",
    sameSideCount: 1,
    side,
  };
  noteStreet(chain, capture);
  return chain;
};

/**
 * Joins consecutive door captures along the street.
 * The first gap must be under 30 m, the next under 15 m, the next under 5 m.
 * The opposite sidewalk joins when the gap to the last same-side door is under 30 m.
 * That crossing does not spend a ladder step and does not become the door the next same-side number is measured from.
 * A street change, or a wider crossing, starts a new stop and the next gap is 30 m again.
 * The car stays at the first door. Lasso groups are left untouched and break the chain.
 */
export const foldAddressCaptures = (captures: CapturedGroup[], pointsById: Map<string, DeliveryPoint>): CapturedGroup[] => {
  const chains: OpenChain[] = [];
  for (const capture of captures) {
    const doorId = capture.seedPointId || capture.pointIds[0];
    const door = doorId ? pointsById.get(doorId) : undefined;
    const current = chains[chains.length - 1];
    const opposite = current ? isOppositeSide(current, capture) : false;
    const tip = current ? pointsById.get(current.sameSideTipId) : undefined;
    const gap = tip && door ? haversine(tip, door) : Number.POSITIVE_INFINITY;
    const gapLimit = opposite ? OPPOSITE_SIDE_JOIN_METERS : STREET_GROUP_GAPS_METERS[current ? current.sameSideCount - 1 : 0];
    const join = current && door && gapLimit !== undefined && isDoorCapture(current.capture) && isDoorCapture(capture) && gap < gapLimit && !leavesTheStreet(current, capture);
    if (!current || !join || !door) {
      chains.push(openChain(capture));
      continue;
    }
    const ids = [...current.capture.pointIds, door.id];
    const members = ids.map((id) => pointsById.get(id)).filter((point): point is DeliveryPoint => point !== undefined);
    current.capture.pointIds = nearestFirstOrder(current.capture.vehicleStop, members, false, current.capture.seedPointId);
    let radius = current.capture.radiusMeters;
    for (const member of members) radius = Math.max(radius, haversine(current.capture.vehicleStop, member));
    current.capture.radiusMeters = Math.round(radius);
    noteStreet(current, capture);
    if (!opposite) {
      current.sameSideTipId = door.id;
      current.sameSideCount += 1;
      if (capture.travelSide === "left" || capture.travelSide === "right") current.side = capture.travelSide;
    }
  }
  const firstOrder = captures.find((capture) => capture.order > 0)?.order ?? 1;
  return chains.map((chain, index) => ({ ...chain.capture, order: firstOrder + index }));
};

interface TraversedSegment {
  from: NodeId;
  to: NodeId;
  fromCoord: LatLng;
  toCoord: LatLng;
  segmentIndex: number;
  wayName?: string;
}

/**
 * Builds list of traversed segments from committedPath and activeEdge.
 */
function buildTraversedSegments(railState: RailCursorState, graph: RoadGraph): TraversedSegment[] {
  const segments: TraversedSegment[] = [];

  for (let i = 0; i < railState.committedPath.length; i++) {
    const seg = railState.committedPath[i]!;
    const fromCoord = i === 0 && railState.startAnchor ? railState.startAnchor : graph.coords.get(seg.from);
    const toCoord = graph.coords.get(seg.to);
    if (fromCoord && toCoord) {
      segments.push({
        from: seg.from,
        to: seg.to,
        fromCoord,
        toCoord,
        segmentIndex: i,
        wayName: seg.wayName,
      });
    }
  }

  if (railState.activeEdge) {
    const fromCoord = railState.committedPath.length === 0 && railState.startAnchor ? railState.startAnchor : graph.coords.get(railState.activeEdge.from);
    if (fromCoord) {
      segments.push({
        from: railState.activeEdge.from,
        to: railState.activeEdge.to,
        fromCoord,
        toCoord: railState.activeEdge.point,
        segmentIndex: railState.committedPath.length,
        wayName: railState.activeEdge.wayName,
      });
    }
  }

  return segments;
}

/**
 * Monitors the rail cursor's progression along RoadGraph edges and captures or un-captures
 * lasso groups as the rail moves forward or retracts.
 *
 * @param groups - Array of available lasso groups.
 * @param railState - Current state of the rail cursor.
 * @param graph - RoadGraph instance.
 * @param pointsById - Lookup map of DeliveryPoint by id.
 * @param previousCaptures - Captures from the previous step.
 * @param options - Config options (e.g. capture radius).
 */
export function captureGroupsAlongRail(
  groups: LassoGroup[],
  railState: RailCursorState,
  graph: RoadGraph,
  pointsById: Map<string, DeliveryPoint>,
  previousCaptures: CapturedGroup[] = [],
  options?: CaptureRailOptions
): CapturedGroup[] {
  const captureRadius = options?.captureRadiusMeters ?? DEFAULT_CAPTURE_RADIUS_METERS;

  // 1. Handle RETRACTION: un-capture groups on retracted segments
  if (railState.status === "RETRACTING") {
    const surviving: CapturedGroup[] = [];

    for (const cap of previousCaptures) {
      const segIdx = cap.capturedAtEdge.segmentIndex;

      // If captured on a committed segment that was popped, it is uncaptured
      if (segIdx > railState.committedPath.length) {
        continue;
      }

      // If captured on the edge that is currently the activeEdge
      if (segIdx === railState.committedPath.length) {
        if (!railState.activeEdge) {
          continue;
        }
        if (railState.activeEdge.from !== cap.capturedAtEdge.from || railState.activeEdge.to !== cap.capturedAtEdge.to) {
          continue;
        }

        const fromCoord = segIdx === 0 && railState.startAnchor ? railState.startAnchor : graph.coords.get(railState.activeEdge.from);
        if (!fromCoord) {
          continue;
        }

        // Confere se a parada/âncora ainda está dentro do raio de captura do segmento ativo
        const testAnchor = cap.vehicleStop ?? pointsById.get(cap.seedPointId);
        if (!testAnchor) {
          continue;
        }

        const proj = projectPointOnSegment(testAnchor, fromCoord, railState.activeEdge.point);
        if (proj.distance > captureRadius) {
          continue;
        }
      }

      surviving.push({ ...cap });
    }

    const baseOrder = options?.orderOffset ?? 0;
    // Renumber surviving captures
    return surviving.map((c, index) => ({
      ...c,
      order: baseOrder + index + 1,
    }));
  }

  // 2. Handle ADVANCING or IDLE: preserve existing and check for new captures
  const result: CapturedGroup[] = previousCaptures.map((c) => ({ ...c }));
  const capturedGroupIds = new Set(result.map((c) => c.groupId));
  const capturedPointIds = new Set<string>();
  for (const c of result) {
    for (const pid of c.pointIds) capturedPointIds.add(pid);
  }

  const traversedSegments = buildTraversedSegments(railState, graph);

  interface CandidateCapture {
    groupId: string;
    seedPointId: string;
    pointIds: string[];
    groupPoints: DeliveryPoint[];
    colorIndex?: number;
    existingVehicleStop?: LatLng;
    isOrphan: boolean;
  }

  const candidates: CandidateCapture[] = [];

  // 2a. Add lasso groups
  for (const group of groups) {
    if (capturedGroupIds.has(group.id)) continue;
    if (group.pointIds.length === 0) continue;

    const groupPoints: DeliveryPoint[] = [];
    for (const id of group.pointIds) {
      const pt = pointsById.get(id);
      if (pt) groupPoints.push(pt);
    }
    if (groupPoints.length === 0) continue;

    candidates.push({
      groupId: group.id,
      seedPointId: groupPoints[0]!.id,
      pointIds: group.pointIds,
      groupPoints,
      colorIndex: group.colorIndex,
      existingVehicleStop: group.vehicleStop,
      isOrphan: false,
    });
  }

  // 2b. Add free orphan points (not in any lasso group and not already captured)
  const groupedPointIds = new Set<string>();
  for (const g of groups) {
    for (const id of g.pointIds) groupedPointIds.add(id);
  }

  for (const freePt of options?.freePoints ?? []) {
    const candidateId = `point_${freePt.id}`;
    if (capturedGroupIds.has(candidateId) || capturedPointIds.has(freePt.id)) continue;
    if (groupedPointIds.has(freePt.id)) continue;

    // Âncora fictícia na rua do endereço bem em frente ao pino (TASK-BG-050 / addressFront)
    const virtualAnchor = options?.virtualAnchors?.get(freePt.id) ?? addressFront(graph, freePt);

    candidates.push({
      groupId: candidateId,
      seedPointId: freePt.id,
      pointIds: [freePt.id],
      groupPoints: [freePt],
      existingVehicleStop: virtualAnchor,
      isOrphan: true,
    });
  }

  interface NewCaptureWithProgress {
    capture: CapturedGroup;
    linearProgress: number;
  }

  const newlyCaptured: NewCaptureWithProgress[] = [];

  for (const candidate of candidates) {
    const seed = candidate.groupPoints[0]!;

    for (const seg of traversedSegments) {
      if (!candidate.isOrphan) {
        // Para grupo de laço: verifica a proximidade do trilho com a âncora do grupo
        const anchor = candidate.existingVehicleStop ?? seed;
        const proj = projectPointOnSegment(anchor, seg.fromCoord, seg.toCoord);

        if (proj.distance <= captureRadius) {
          // Mantém a âncora original do grupo na via correta; não a desloca para outra rua
          const vehicleStop = candidate.existingVehicleStop ?? proj.point;
          const walkingPointIds = nearestFirstOrder(vehicleStop, candidate.groupPoints, false, seed.id);

          let maxDist = 20;
          for (const pt of candidate.groupPoints) {
            const d = haversine(vehicleStop, pt);
            if (d > maxDist) maxDist = d;
          }

          newlyCaptured.push({
            capture: {
              groupId: candidate.groupId,
              order: 0,
              seedPointId: seed.id,
              pointIds: walkingPointIds,
              vehicleStop,
              radiusMeters: Math.round(maxDist),
              colorIndex: candidate.colorIndex,
              pendingSequence: false,
              capturedAtEdge: {
                from: seg.from,
                to: seg.to,
                segmentIndex: seg.segmentIndex,
              },
            },
            linearProgress: seg.segmentIndex + proj.t,
          });

          capturedGroupIds.add(candidate.groupId);
          for (const pid of candidate.pointIds) capturedPointIds.add(pid);
          break; // Grupo capturado
        }
      } else {
        // Para endereço avulso: usa a âncora fictícia na via em frente ao pino
        const anchor = candidate.existingVehicleStop ?? seed;
        const proj = projectPointOnSegment(anchor, seg.fromCoord, seg.toCoord);

        if (proj.distance <= captureRadius) {
          // Confere se a via percorrida é compatível com a rua da âncora fictícia
          const match = nearestEdge(graph, anchor);
          if (match && seg.wayName) {
            const edge = graph.adj.get(match.from)?.find((e) => e.to === match.to);
            if (edge?.wayName) {
              const sameWay = isSameStreetName(seg.wayName, edge.wayName);
              const sameEdge = match.from === seg.from && match.to === seg.to;
              // Se a via de acesso do endereço for outra rua diferente (ex: Redentor vs Nascimento Silva), não captura
              if (!sameWay && !sameEdge && proj.distance > 8) {
                continue;
              }
            }
          }

          const vehicleStop = candidate.existingVehicleStop ?? proj.point;

          newlyCaptured.push({
            capture: {
              groupId: candidate.groupId,
              order: 0,
              seedPointId: seed.id,
              pointIds: [seed.id],
              vehicleStop,
              radiusMeters: Math.round(Math.max(10, proj.distance)),
              colorIndex: candidate.colorIndex,
              pendingSequence: false,
              streetName: seg.wayName,
              travelSide: travelSideOf(seg.fromCoord, seg.toCoord, seed),
              capturedAtEdge: {
                from: seg.from,
                to: seg.to,
                segmentIndex: seg.segmentIndex,
              },
            },
            linearProgress: seg.segmentIndex + proj.t,
          });

          capturedGroupIds.add(candidate.groupId);
          capturedPointIds.add(seed.id);
          break; // Endereço capturado
        }
      }
    }
  }

  // Sort newly captured by traversal order along the rail
  newlyCaptured.sort((a, b) => a.linearProgress - b.linearProgress);
  for (const item of newlyCaptured) {
    result.push(item.capture);
  }

  const baseOrder = options?.orderOffset ?? 0;
  // Renumber to ensure contiguous order starting after baseOrder
  return result.map((c, index) => ({
    ...c,
    order: baseOrder + index + 1,
  }));
}
