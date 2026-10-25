/**
 * utils/routing/gestureLasso.ts - Pure geometric module for lasso clustering.
 *
 * Part of TASK-RF-114 (Gesture Routing Prototype).
 * Zero DOM / Leaflet / React dependencies: 100% portable to React Native.
 */

import type { DeliveryPoint, LatLng } from "../../types/routing";

/** 2D point in screen coordinates (pixels). */
export interface ScreenPoint {
  x: number;
  y: number;
}

/** Represents a clustered group of delivery points created via lasso. */
export interface LassoGroup {
  id: string;
  pointIds: string[];
  polygon: LatLng[];
  center: LatLng;
  colorIndex?: number;
  vehicleStop?: LatLng;
}

type PointLike = LatLng | ScreenPoint;

const getCoords = (p: PointLike): { x: number; y: number } => {
  if ("lat" in p && "lng" in p) {
    return { x: p.lng, y: p.lat };
  }
  return { x: p.x, y: p.y };
};

/**
 * Standard Ray-Casting algorithm for point-in-polygon testing.
 * Works with both LatLng (x=lng, y=lat) and ScreenPoint (x=x, y=y).
 *
 * @param point - The point to test.
 * @param polygon - Vertices of the polygon in order.
 * @returns True if point is strictly inside or on the boundary.
 */
export function isPointInPolygon(point: PointLike, polygon: PointLike[]): boolean {
  if (polygon.length < 3) return false;

  const { x, y } = getCoords(point);
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const pi = getCoords(polygon[i]!);
    const pj = getCoords(polygon[j]!);

    const intersect = pi.y > y !== pj.y > y && x < ((pj.x - pi.x) * (y - pi.y)) / (pj.y - pi.y + Number.EPSILON) + pi.x;

    if (intersect) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Simplifies a sequence of screen points by discarding adjacent samples
 * closer than a distance tolerance (in pixels).
 */
export function simplifyLassoPolygon(points: ScreenPoint[], tolerancePx = 4): ScreenPoint[] {
  if (points.length <= 2) return [...points];

  const tolSq = tolerancePx * tolerancePx;
  const simplified: ScreenPoint[] = [points[0]!];

  for (let i = 1; i < points.length; i++) {
    const curr = points[i]!;
    const last = simplified[simplified.length - 1]!;
    const dx = curr.x - last.x;
    const dy = curr.y - last.y;

    if (dx * dx + dy * dy >= tolSq) {
      simplified.push(curr);
    }
  }

  return simplified;
}

/**
 * Detects whether a drawn gesture represents a closed lasso polygon.
 *
 * @param points - Sequence of points sampled during pointer drag.
 * @param closeThresholdPx - Maximum distance between start and end point to consider closed.
 */
export function isLassoClosed(points: ScreenPoint[], closeThresholdPx = 40): boolean {
  if (points.length < 3) return false;

  const first = points[0]!;
  const last = points[points.length - 1]!;

  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const distSq = dx * dx + dy * dy;

  return distSq <= closeThresholdPx * closeThresholdPx;
}

/**
 * Identifies which delivery points are enclosed within a lasso polygon and
 * computes the centroid center of the cluster.
 */
export function clusterLassoPoints(lassoPolygon: LatLng[], orphanDeliveries: DeliveryPoint[]): { enclosedIds: string[]; center: LatLng } {
  const enclosed = orphanDeliveries.filter((d) => isPointInPolygon({ lat: d.lat, lng: d.lng }, lassoPolygon));

  if (enclosed.length === 0) {
    // If no points are enclosed, fallback to polygon centroid if available
    if (lassoPolygon.length > 0) {
      const sum = lassoPolygon.reduce((acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }), { lat: 0, lng: 0 });
      return {
        enclosedIds: [],
        center: {
          lat: sum.lat / lassoPolygon.length,
          lng: sum.lng / lassoPolygon.length,
        },
      };
    }
    return { enclosedIds: [], center: { lat: 0, lng: 0 } };
  }

  const sum = enclosed.reduce((acc, d) => ({ lat: acc.lat + d.lat, lng: acc.lng + d.lng }), { lat: 0, lng: 0 });

  return {
    enclosedIds: enclosed.map((d) => d.id),
    center: {
      lat: sum.lat / enclosed.length,
      lng: sum.lng / enclosed.length,
    },
  };
}
