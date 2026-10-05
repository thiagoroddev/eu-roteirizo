import { describe, expect, it } from "vitest";
import { haversine } from "../../../src/utils/routing/geo";
import type { Coordinate } from "../core/types";
import { buildSidewalkGeometry } from "./sidewalkGeometry";

// Independent metric oracle at the equator: east/west road, latitude = lateral distance.
const metersPerDegree = (6371000 * Math.PI) / 180;
const p = (x: number, y: number): Coordinate => ({ lat: y / metersPerDegree, lng: x / metersPerDegree });
const xy = (c: Coordinate) => [c.lng * metersPerDegree, c.lat * metersPerDegree];

describe("sidewalk geometry", () => {
  it("runs 3.5 m parallel on the physical address side without a crossing", () => {
    const geometry = buildSidewalkGeometry([p(0, 0), p(100, 0)], p(0, 8), p(100, 8))!;
    const sidewalk = geometry.parts.filter((part) => part.kind === "sidewalk");
    expect(sidewalk).toHaveLength(1);
    expect(sidewalk[0].path.map((c) => xy(c)[1])).toEqual([3.5, 3.5]);
    expect(geometry.parts.filter((part) => part.kind === "crossing")).toHaveLength(0);
    expect(geometry.path[0]).toEqual(p(0, 8));
    expect(geometry.path.at(-1)).toEqual(p(100, 8));
    expect(geometry.sideInferred).toBe(false);
  });

  it("lado da calcada pelo pino quando o ponto da rede esta no eixo", () => {
    // TASK-BG-041: a rede vai até o ponto em frente ao endereço, no eixo (y = 0); o lado vem do pino.
    const geometry = buildSidewalkGeometry([p(0, 0), p(100, 0)], p(0, 0), p(100, 0), { sideReference: { from: p(0, 20), to: p(100, -20) } })!;
    expect(geometry.parts.find((part) => part.kind === "sidewalk")!.path.map((c) => xy(c)[1])).toEqual([3.5, 3.5]);
    expect(geometry.parts.find((part) => part.reason === "side-change")).toBeDefined();
    // Começa e termina na calçada em frente ao endereço, sem ir ao eixo e voltar.
    expect(geometry.parts.some((part) => part.kind === "access")).toBe(false);
    const [startX, startY] = xy(geometry.path[0]);
    const [endX, endY] = xy(geometry.path.at(-1)!);
    expect(startX).toBeCloseTo(0, 6);
    expect(startY).toBeCloseTo(3.5, 6);
    expect(endX).toBeCloseTo(100, 6);
    expect(endY).toBeCloseTo(-3.5, 6);
    expect(geometry.sideInferred).toBe(false);
  });

  it("crosses perpendicular at the destination projection when sides differ", () => {
    const geometry = buildSidewalkGeometry([p(0, 0), p(100, 0)], p(0, 8), p(100, -8))!;
    const crossing = geometry.parts.find((part) => part.kind === "crossing")!;
    expect(crossing.reason).toBe("side-change");
    expect(crossing.path.map((c) => xy(c)[0])).toEqual([100, 100]);
    expect(haversine(crossing.path[0], crossing.path.at(-1)!)).toBeCloseTo(7, 4);
  });

  it("keeps the same physical sidewalk when direction is reversed", () => {
    const geometry = buildSidewalkGeometry([p(100, 0), p(0, 0)], p(100, 8), p(0, 8))!;
    expect(geometry.parts.find((part) => part.kind === "sidewalk")!.path.map((c) => xy(c)[1])).toEqual([3.5, 3.5]);
  });

  it("inherits the physical side at an ambiguous origin after a turnaround", () => {
    const geometry = buildSidewalkGeometry([p(100, 0), p(0, 0)], p(100, 0), p(0, 0), { previousSidewalkPosition: p(100, 3.5) })!;
    expect(geometry.parts.find((part) => part.kind === "sidewalk")!.path.every((c) => xy(c)[1] > 0)).toBe(true);
    expect(geometry.sideInferred).toBe(true);
  });

  it("connects a right angle on the offset lines without a diagonal across the corner", () => {
    const geometry = buildSidewalkGeometry([p(0, 0), p(100, 0), p(100, 100)], p(0, 8), p(92, 100))!;
    const path = geometry.parts.filter((part) => part.kind === "sidewalk").flatMap((part) => part.path);
    expect(path.some((c) => Math.abs(xy(c)[0] - 96.5) < 0.001 && Math.abs(xy(c)[1] - 3.5) < 0.001)).toBe(true);
    expect(geometry.parts.some((part) => part.kind === "crossing")).toBe(false);
  });

  it("marks an intersection crossing explicitly instead of treating every bend as a crossing", () => {
    const geometry = buildSidewalkGeometry([p(0, 0), p(50, 0), p(100, 0)], p(0, 8), p(100, 8), { junctions: [{ index: 1, branches: [p(50, 100)] }] })!;
    const crossing = geometry.parts.find((part) => part.kind === "crossing")!;
    expect(crossing.reason).toBe("intersection");
    expect(xy(crossing.path[0])[0]).toBeLessThan(50);
    expect(xy(crossing.path.at(-1)!)[0]).toBeGreaterThan(50);
    expect(crossing.path.every((c) => Math.abs(xy(c)[1] - 3.5) < 0.001)).toBe(true);
  });

  it("does not cross a T junction whose branch is on the other sidewalk", () => {
    const geometry = buildSidewalkGeometry([p(0, 0), p(50, 0), p(100, 0)], p(0, -8), p(100, -8), { junctions: [{ index: 1, branches: [p(50, 100)] }] })!;
    expect(geometry.parts.some((part) => part.kind === "crossing")).toBe(false);
  });

  it("handles opposite addresses projected to the same point using the street tangent", () => {
    const geometry = buildSidewalkGeometry([p(50, 0)], p(50, 8), p(50, -8), { tangent: [p(0, 0), p(100, 0)] })!;
    expect(geometry.parts.find((part) => part.kind === "crossing")!.path.map((c) => xy(c)[0])).toEqual([50, 50]);
  });

  it("removes duplicates and bounds acute joins and U turns", () => {
    for (const street of [
      [p(0, 0), p(0, 0), p(100, 0), p(1, 0.1)],
      [p(0, 0), p(100, 0), p(0, 0)],
    ]) {
      const geometry = buildSidewalkGeometry(street, p(0, 8), p(1, 8))!;
      expect(geometry.path.every((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng))).toBe(true);
      expect(geometry.path.every((c) => Math.abs(xy(c)[0]) < 110 && Math.abs(xy(c)[1]) < 20)).toBe(true);
    }
  });

  it("declares unknown side as inferred and cannot offset a path without a tangent", () => {
    expect(buildSidewalkGeometry([p(0, 0), p(100, 0)], p(0, 0), p(100, 0))!.sideInferred).toBe(true);
    expect(buildSidewalkGeometry([p(0, 0)], p(0, 8), p(0, -8))).toBeUndefined();
    expect(buildSidewalkGeometry([], p(0, 8), p(0, -8))).toBeUndefined();
  });
});
