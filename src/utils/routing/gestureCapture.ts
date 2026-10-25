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
import { projectPointOnSegment } from "./match";
import { nearestFirstOrder } from "./walkOrder";
import { haversine } from "./geo";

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
}

export interface CaptureRailOptions {
  /** Maximum distance in meters from a traversed rail edge to capture a group (default: 60) */
  captureRadiusMeters?: number;
}

const DEFAULT_CAPTURE_RADIUS_METERS = 60;

interface TraversedSegment {
  from: NodeId;
  to: NodeId;
  fromCoord: LatLng;
  toCoord: LatLng;
  segmentIndex: number;
}

/**
 * Builds list of traversed segments from committedPath and activeEdge.
 */
function buildTraversedSegments(railState: RailCursorState, graph: RoadGraph): TraversedSegment[] {
  const segments: TraversedSegment[] = [];

  for (let i = 0; i < railState.committedPath.length; i++) {
    const seg = railState.committedPath[i]!;
    const fromCoord = graph.coords.get(seg.from);
    const toCoord = graph.coords.get(seg.to);
    if (fromCoord && toCoord) {
      segments.push({
        from: seg.from,
        to: seg.to,
        fromCoord,
        toCoord,
        segmentIndex: i,
      });
    }
  }

  if (railState.activeEdge) {
    const fromCoord = graph.coords.get(railState.activeEdge.from);
    if (fromCoord) {
      segments.push({
        from: railState.activeEdge.from,
        to: railState.activeEdge.to,
        fromCoord,
        toCoord: railState.activeEdge.point,
        segmentIndex: railState.committedPath.length,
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

        const fromCoord = graph.coords.get(railState.activeEdge.from);
        if (!fromCoord) {
          continue;
        }

        // Check if the seed point is still within capture radius of the active segment
        const seedPoint = pointsById.get(cap.seedPointId);
        if (!seedPoint) {
          continue;
        }

        const proj = projectPointOnSegment(seedPoint, fromCoord, railState.activeEdge.point);
        if (proj.distance > captureRadius) {
          continue;
        }
      }

      surviving.push({ ...cap });
    }

    // Renumber surviving captures
    return surviving.map((c, index) => ({
      ...c,
      order: index + 1,
    }));
  }

  // 2. Handle ADVANCING or IDLE: preserve existing and check for new captures
  const result: CapturedGroup[] = previousCaptures.map((c) => ({ ...c }));
  const capturedGroupIds = new Set(result.map((c) => c.groupId));
  const traversedSegments = buildTraversedSegments(railState, graph);

  for (const group of groups) {
    if (capturedGroupIds.has(group.id)) {
      continue;
    }
    if (group.pointIds.length === 0) {
      continue;
    }

    const groupPoints: DeliveryPoint[] = [];
    for (const id of group.pointIds) {
      const pt = pointsById.get(id);
      if (pt) {
        groupPoints.push(pt);
      }
    }
    if (groupPoints.length === 0) {
      continue;
    }

    const seed = groupPoints[0]!;

    // Check each traversed segment in order
    for (const seg of traversedSegments) {
      // Check if any point of the group is within capture radius of the segment
      let isNear = false;
      for (const pt of groupPoints) {
        const proj = projectPointOnSegment(pt, seg.fromCoord, seg.toCoord);
        if (proj.distance <= captureRadius) {
          isNear = true;
          break;
        }
      }

      if (isNear) {
        // Project seed onto the street segment to determine vehicle stop
        const seedProj = projectPointOnSegment(seed, seg.fromCoord, seg.toCoord);
        const vehicleStop = seedProj.point;

        // Derive walking visit order starting from vehicleStop
        const walkingPointIds = nearestFirstOrder(vehicleStop, groupPoints, false, seed.id);

        // Calculate radius covering all points in group from vehicleStop
        let maxDist = 30;
        for (const pt of groupPoints) {
          const d = haversine(vehicleStop, pt);
          if (d > maxDist) {
            maxDist = d;
          }
        }

        result.push({
          groupId: group.id,
          order: result.length + 1,
          seedPointId: seed.id,
          pointIds: walkingPointIds,
          vehicleStop,
          radiusMeters: Math.round(maxDist),
          colorIndex: group.colorIndex,
          pendingSequence: false,
          capturedAtEdge: {
            from: seg.from,
            to: seg.to,
            segmentIndex: seg.segmentIndex,
          },
        });

        capturedGroupIds.add(group.id);
        break; // Group captured, move to next group
      }
    }
  }

  // Renumber to ensure contiguous 1..n order
  return result.map((c, index) => ({
    ...c,
    order: index + 1,
  }));
}
