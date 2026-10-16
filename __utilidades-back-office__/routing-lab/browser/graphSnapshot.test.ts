import { describe, expect, it } from "vitest";
import type { Edge, NodeId, NodeTurnRule, RoadGraph, WayTurnRule } from "../../../src/utils/routing/graph";
import { computeRoadGraphFingerprint } from "../core/manifest";
import { GRAPH_SNAPSHOT_FORMAT, countPointsOutsideGraph, parseGraphSnapshot, toGraphSnapshot } from "./graphSnapshot";

/** Two-way street a—b—c plus a one-way spur c→d, with one node rule and one via-way rule. */
const restrictedGraph = (): RoadGraph => ({
  coords: new Map<NodeId, { lat: number; lng: number }>([
    [1, { lat: -22.983, lng: -43.209 }],
    [2, { lat: -22.983, lng: -43.208 }],
    [3, { lat: -22.982, lng: -43.208 }],
    ["v:4", { lat: -22.982, lng: -43.207 }],
  ]),
  adj: new Map<NodeId, Edge[]>([
    [1, [{ to: 2, weight: 102.4, wayName: "Rua A", highway: "residential", wayId: 10 }]],
    [
      2,
      [
        { to: 1, weight: 102.4, wayName: "Rua A", highway: "residential", wayId: 10 },
        { to: 3, weight: 111.2, wayName: "Rua B", highway: "secondary", wayId: 20 },
      ],
    ],
    [
      3,
      [
        { to: 2, weight: 111.2, wayName: "Rua B", highway: "secondary", wayId: 20 },
        { to: "v:4", weight: 102.3, wayName: "Rua C", wayId: 30, noMotorVehicle: true },
      ],
    ],
    ["v:4", []],
  ]),
  turnRestrictions: {
    byNode: new Map<NodeId, NodeTurnRule[]>([[2, [{ fromWay: 10, toWay: 20, only: false }]]]),
    byViaWay: new Map<number, WayTurnRule[]>([[20, [{ fromWay: 10, viaWay: 20, toWay: 30, only: true }]]]),
  },
});

const profile = { routingEngine: "local-time", assumptions: { walkingSpeedMps: 1 }, timeCosts: { signalSeconds: 15 }, trafficSignals: { source: "overpass", ids: [2, 3] } };

describe("graphSnapshot (eu-roteirizo/routing-graph-snapshot/v1)", () => {
  it("ida e volta devolve a mesma malha, com a mesma impressão digital", () => {
    const graph = restrictedGraph();
    const text = JSON.stringify(toGraphSnapshot(graph, profile, new Date("2026-10-16T12:00:00Z")));
    const parsed = parseGraphSnapshot(text);
    if (!parsed.ok) throw new Error(parsed.error);

    expect(JSON.parse(text).format).toBe(GRAPH_SNAPSHOT_FORMAT);
    expect(parsed.fingerprint).toBe(computeRoadGraphFingerprint(graph));
    expect(parsed.fingerprintMatches).toBe(true);
    expect(parsed.graph.coords).toEqual(graph.coords);
    expect(parsed.graph.adj).toEqual(graph.adj);
    expect(parsed.graph.turnRestrictions?.byNode).toEqual(graph.turnRestrictions?.byNode);
    expect(parsed.graph.turnRestrictions?.byViaWay).toEqual(graph.turnRestrictions?.byViaWay);
    expect(parsed.trafficSignalIds).toEqual([2, 3]);
    expect(parsed.capturedAt).toBe("2026-10-16T12:00:00.000Z");
  });

  it("malha sem restrições de conversão continua sem elas", () => {
    const graph: RoadGraph = { coords: restrictedGraph().coords, adj: restrictedGraph().adj };
    const parsed = parseGraphSnapshot(JSON.stringify(toGraphSnapshot(graph, {})));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.graph.turnRestrictions).toBeUndefined();
    expect(parsed.fingerprintMatches).toBe(true);
    expect(parsed.trafficSignalIds).toBeNull();
  });

  it.each([
    ["texto que não é JSON", "{malha"],
    ["outro formato", JSON.stringify({ format: "outro/v1", coords: [], adj: [] })],
    ["sem nós", JSON.stringify({ format: GRAPH_SNAPSHOT_FORMAT, coords: [], adj: [] })],
    ["coordenada inválida", JSON.stringify({ format: GRAPH_SNAPSHOT_FORMAT, coords: [[1, { lat: "x", lng: 0 }]], adj: [[1, []]] })],
    ["aresta para nó inexistente", JSON.stringify({ format: GRAPH_SNAPSHOT_FORMAT, coords: [[1, { lat: 0, lng: 0 }]], adj: [[1, [{ to: 9, weight: 1, wayName: "x" }]]] })],
  ])("recusa %s", (_label, text) => {
    const parsed = parseGraphSnapshot(text);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error.length).toBeGreaterThan(0);
  });

  it("avisa quando a impressão digital gravada não confere com a malha", () => {
    const snapshot = toGraphSnapshot(restrictedGraph(), profile);
    const parsed = parseGraphSnapshot(JSON.stringify({ ...snapshot, roadGraphFingerprint: "0".repeat(64) }));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.fingerprintMatches).toBe(false);
    expect(parsed.recordedFingerprint).toBe("0".repeat(64));
    expect(parsed.fingerprint).toBe(computeRoadGraphFingerprint(restrictedGraph()));
  });

  it("conta os pontos fora da área da malha, com margem", () => {
    const graph = restrictedGraph();
    expect(countPointsOutsideGraph(graph, [{ lat: -22.9825, lng: -43.2085 }], 50)).toBe(0);
    // ~110 m ao norte do nó mais ao norte: fora com margem de 50 m, dentro com 200 m.
    expect(countPointsOutsideGraph(graph, [{ lat: -22.981, lng: -43.208 }], 50)).toBe(1);
    expect(countPointsOutsideGraph(graph, [{ lat: -22.981, lng: -43.208 }], 200)).toBe(0);
  });
});
