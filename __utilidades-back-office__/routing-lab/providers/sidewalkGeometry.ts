import type { Coordinate, WalkingDisplayGeometry, WalkingDisplayPart } from "../core/types";

const METERS_PER_DEGREE = (6371000 * Math.PI) / 180;
const OFFSET_METERS = 3.5;
const EPSILON = 1e-7;
type Vector = { x: number; y: number };
const add = (a: Vector, b: Vector): Vector => ({ x: a.x + b.x, y: a.y + b.y });
const subtract = (a: Vector, b: Vector): Vector => ({ x: a.x - b.x, y: a.y - b.y });
const scale = (v: Vector, factor: number): Vector => ({ x: v.x * factor, y: v.y * factor });
const dot = (a: Vector, b: Vector) => a.x * b.x + a.y * b.y;
const cross = (a: Vector, b: Vector) => a.x * b.y - a.y * b.x;
const length = (v: Vector) => Math.hypot(v.x, v.y);
const unit = (v: Vector) => scale(v, 1 / length(v));
const normal = (v: Vector): Vector => ({ x: -v.y, y: v.x });

export interface SidewalkGeometryOptions {
  readonly previousSidewalkPosition?: Coordinate;
  /** Street tangent when both addresses project to the very same node. */
  readonly tangent?: readonly [Coordinate, Coordinate];
  /** Untraversed road arms at path nodes; only arms crossing the chosen curb count. */
  readonly junctions?: readonly { index: number; branches: readonly Coordinate[] }[];
  /**
   * Pinos dos endereços de origem e destino: decidem o lado da calçada quando `from`/`to` são os pontos da
   * rede em frente aos endereços, no eixo da rua; com referência, o trecho começa/termina na calçada em
   * frente ao endereço, sem ir ao eixo (TASK-BG-041).
   */
  readonly sideReference?: { readonly from?: Coordinate; readonly to?: Coordinate };
}

/**
 * Metric offset at neighborhood scale. Joins use intersecting offset lines,
 * bounded bevels for acute angles, and physical-side continuity on U turns.
 * Accesses, estimated crossing windows and side changes remain separate parts.
 */
export function buildSidewalkGeometry(streetPath: readonly Coordinate[], from: Coordinate, to: Coordinate, options: SidewalkGeometryOptions = {}): WalkingDisplayGeometry | undefined {
  if (streetPath.length === 0 || ![from, to, ...streetPath, ...(options.tangent ?? [])].every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))) return undefined;
  const origin = streetPath[0];
  const longitudeScale = METERS_PER_DEGREE * Math.cos((origin.lat * Math.PI) / 180);
  if (Math.abs(longitudeScale) < EPSILON) return undefined;
  const project = (p: Coordinate): Vector => ({ x: (p.lng - origin.lng) * longitudeScale, y: (p.lat - origin.lat) * METERS_PER_DEGREE });
  const unproject = (p: Vector): Coordinate => ({ lat: origin.lat + p.y / METERS_PER_DEGREE, lng: origin.lng + p.x / longitudeScale });
  const clean = streetPath
    .map((coordinate, index) => ({ point: project(coordinate), index }))
    .filter((item, index, all) => index === 0 || length(subtract(item.point, all[index - 1].point)) > EPSILON);
  const points = clean.map((item) => item.point);
  if (points.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y))) return undefined;
  const directions = points.slice(1).map((point, index) => unit(subtract(point, points[index])));
  if (directions.length === 0) {
    if (!options.tangent) return undefined;
    const tangent = subtract(project(options.tangent[1]), project(options.tangent[0]));
    if (length(tangent) < EPSILON) return undefined;
    directions.push(unit(tangent));
  }
  // A dead band prevents centimeter-scale coordinate noise inventing a street side.
  const sideOf = (point: Vector, at: Vector, direction: Vector) => {
    const signedMeters = cross(direction, subtract(point, at));
    return Math.abs(signedMeters) < 0.25 ? 0 : Math.sign(signedMeters);
  };
  const firstDirection = directions[0];
  const lastDirection = directions.at(-1)!;
  const sideFrom = options.sideReference?.from;
  const sideTo = options.sideReference?.to;
  const fromSide = sideOf(project(sideFrom && Number.isFinite(sideFrom.lat) ? sideFrom : from), points[0], firstDirection);
  const toSide = sideOf(project(sideTo && Number.isFinite(sideTo.lat) ? sideTo : to), points.at(-1)!, lastDirection);
  const inheritedSide = options.previousSidewalkPosition ? sideOf(project(options.previousSidewalkPosition), points[0], firstDirection) : 0;
  const reversalSign = directions.slice(1).reduce((sign, direction, index) => (dot(directions[index], direction) < -0.95 ? -sign : sign), 1);
  let currentSide = fromSide || inheritedSide || toSide * reversalSign || 1;
  const sides = directions.map((direction, index) => {
    if (index > 0 && dot(directions[index - 1], direction) < -0.95) currentSide *= -1;
    return currentSide;
  });
  const offset = (point: Vector, direction: Vector, side: number) => add(point, scale(normal(direction), side * OFFSET_METERS));
  const curb: Vector[] = [offset(points[0], firstDirection, sides[0])];
  const curbIndices = [0];
  for (let i = 1; i < points.length - 1; i++) {
    const before = offset(points[i], directions[i - 1], sides[i - 1]);
    const after = offset(points[i], directions[i], sides[i]);
    const denominator = cross(directions[i - 1], directions[i]);
    const join = Math.abs(denominator) > EPSILON ? add(before, scale(directions[i - 1], cross(subtract(after, before), directions[i]) / denominator)) : before;
    if (length(subtract(join, points[i])) <= OFFSET_METERS * 2 && length(subtract(before, after)) < OFFSET_METERS * 2 + EPSILON) {
      curb.push(join);
      curbIndices.push(i);
    } else {
      curb.push(before, after);
      curbIndices.push(i, i);
    }
  }
  if (points.length > 1) {
    curb.push(offset(points.at(-1)!, lastDirection, sides.at(-1)!));
    curbIndices.push(points.length - 1);
  }
  const curbVertices = curb.map((point, index) => ({ point, index: curbIndices[index] })).filter((item, index) => index === 0 || length(subtract(item.point, curb[index - 1])) > EPSILON);
  const curbPoints = curbVertices.map((item) => item.point);
  const cumulative = [0];
  for (let i = 1; i < curbPoints.length; i++) cumulative.push(cumulative[i - 1] + length(subtract(curbPoints[i], curbPoints[i - 1])));
  const totalLength = cumulative.at(-1)!;
  const cleanIndices = new Map(clean.map((item, index) => [item.index, index]));
  const segmentsByVertex = new Map<number, number[]>();
  for (let i = 1; i < curbVertices.length; i++) {
    for (const index of new Set([curbVertices[i - 1].index, curbVertices[i].index])) {
      const segments = segmentsByVertex.get(index) ?? [];
      segments.push(i);
      segmentsByVertex.set(index, segments);
    }
  }
  const events: number[] = [];
  for (const junction of options.junctions ?? []) {
    const junctionIndex = cleanIndices.get(junction.index);
    if (junctionIndex === undefined) continue;
    const source = project(streetPath[junction.index]);
    const localSegments = segmentsByVertex.get(junctionIndex) ?? [];
    for (const branch of junction.branches) {
      const ray = subtract(project(branch), source);
      for (const i of localSegments) {
        const segment = subtract(curbPoints[i], curbPoints[i - 1]);
        const denominator = cross(segment, ray);
        if (Math.abs(denominator) < EPSILON) continue;
        const difference = subtract(source, curbPoints[i - 1]);
        const t = cross(difference, ray) / denominator;
        const rayT = cross(difference, segment) / denominator;
        if (t >= -EPSILON && t <= 1 + EPSILON && rayT > 0 && rayT <= 1) events.push(cumulative[i - 1] + Math.max(0, Math.min(1, t)) * length(segment));
      }
    }
  }
  const intervals: Array<{ start: number; end: number }> = [];
  for (const position of events.sort((a, b) => a - b)) {
    const start = Math.max(0, position - OFFSET_METERS);
    const end = Math.min(totalLength, position + OFFSET_METERS);
    const previous = intervals.at(-1);
    if (previous && start <= previous.end) previous.end = Math.max(previous.end, end);
    else intervals.push({ start, end });
  }
  const pointAt = (distance: number): Vector => {
    for (let i = 1; i < cumulative.length; i++) {
      if (distance <= cumulative[i] + EPSILON) return add(curbPoints[i - 1], scale(subtract(curbPoints[i], curbPoints[i - 1]), (distance - cumulative[i - 1]) / (cumulative[i] - cumulative[i - 1])));
    }
    return curbPoints.at(-1)!;
  };
  const slice = (start: number, end: number) => [pointAt(start), ...curbPoints.filter((_, i) => cumulative[i] > start + EPSILON && cumulative[i] < end - EPSILON), pointAt(end)];
  const parts: WalkingDisplayPart[] = [];
  const append = (kind: WalkingDisplayPart["kind"], path: readonly Coordinate[], reason?: WalkingDisplayPart["reason"]) => {
    const unique = path.filter((point, i) => i === 0 || length(subtract(project(point), project(path[i - 1]))) > EPSILON);
    if (unique.length >= 2) parts.push({ kind, path: unique, ...(reason ? { reason } : {}) });
  };
  if (!sideFrom) append("access", [from, unproject(curbPoints[0])]);
  let cursor = 0;
  for (const interval of intervals) {
    append("sidewalk", slice(cursor, interval.start).map(unproject));
    append("crossing", slice(interval.start, interval.end).map(unproject), "intersection");
    cursor = interval.end;
  }
  append("sidewalk", slice(cursor, totalLength).map(unproject));
  let destinationCurb = unproject(curbPoints.at(-1)!);
  if (toSide && toSide !== sides.at(-1)) {
    const opposite = unproject(offset(points.at(-1)!, lastDirection, toSide));
    append("crossing", [destinationCurb, opposite], "side-change");
    destinationCurb = opposite;
  }
  if (!sideTo) append("access", [destinationCurb, to]);
  const path = parts.flatMap((part, i) => (i === 0 ? part.path : part.path.slice(1)));
  return { path, parts, offsetMeters: OFFSET_METERS, approximate: true, sideInferred: !fromSide || !toSide };
}
