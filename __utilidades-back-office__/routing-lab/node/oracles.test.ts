import { describe, expect, it } from "vitest";
import { expectedArcs, sumRouteCost, enumerateMinimum, shortestPath, isLegalGraphPath, isLegalGraphRoute } from "./oracles";
import type { ScenarioEndpoints } from "../core/types";
import type { RoadGraph } from "../../../src/utils/routing/graph";

const open: ScenarioEndpoints = { start: { kind: "fixedDelivery", deliveryId: "a" }, end: { kind: "free" } };
const matrix = [
  { fromId: "a", toId: "b", distanceMeters: 1, durationSeconds: 1, isConnected: true },
  { fromId: "a", toId: "c", distanceMeters: 50, durationSeconds: 50, isConnected: true },
  { fromId: "b", toId: "a", distanceMeters: 10, durationSeconds: 10, isConnected: true },
  { fromId: "b", toId: "c", distanceMeters: 1, durationSeconds: 1, isConnected: true },
  { fromId: "c", toId: "a", distanceMeters: 10, durationSeconds: 10, isConnected: true },
  { fromId: "c", toId: "b", distanceMeters: 10, durationSeconds: 10, isConnected: true },
];

describe("independent route cost oracle", () => {
  it("includes the real fixed destination and the closing arc without a second delivery", () => {
    const fixed = { ...open, end: { kind: "fixedDelivery", deliveryId: "c" } } as const;
    expect(sumRouteCost(expectedArcs(["a", "b", "c"], fixed), matrix)).toMatchObject({ status: "complete", distanceMeters: 2, durationSeconds: 2 });
    const returning = { ...open, end: { kind: "returnToOrigin" } } as const;
    const arcs = expectedArcs(["a", "b", "c"], returning);
    expect(arcs.at(-1)).toMatchObject({ fromId: "c", toId: null, costToId: "a" });
    expect(sumRouteCost(arcs, matrix)).toMatchObject({ status: "complete", durationSeconds: 12 });
    expect(expectedArcs(["a", "b", "c"], { ...open, end: open.start })).toHaveLength(3);
  });

  it("handles external endpoints independently, including return to external origin", () => {
    const endpoints: ScenarioEndpoints = { start: { kind: "externalCoordinate", externalCoordinate: { lat: 0, lng: 0 } }, end: { kind: "returnToOrigin" } };
    expect(expectedArcs(["a"], endpoints)).toEqual([
      { fromId: null, toId: "a", costFromId: "start-external", costToId: "a" },
      { fromId: "a", toId: null, costFromId: "a", costToId: "start-external" },
    ]);
    expect(expectedArcs([], open)).toEqual([]);
  });

  it("distinguishes missing, disconnected and corrupt entries from zero cost", () => {
    const arcs = expectedArcs(["a", "b"], open);
    expect(sumRouteCost(arcs, []).status).toBe("missing");
    expect(sumRouteCost(arcs, [{ ...matrix[0], isConnected: false }]).status).toBe("unavailable");
    expect(sumRouteCost(arcs, [{ ...matrix[0], durationSeconds: -1 }]).status).toBe("invalid");
    expect(sumRouteCost(arcs, [{ ...matrix[0], durationSeconds: NaN }]).status).toBe("invalid");
    expect(sumRouteCost(arcs, [{ ...matrix[0], distanceMeters: 0, durationSeconds: 0 }])).toMatchObject({ status: "complete", durationSeconds: 0 });
  });

  it("finds the exact minimum of the asymmetric matrix under each endpoint policy", () => {
    expect(enumerateMinimum(["a", "b", "c"], open, matrix)).toMatchObject({ status: "optimal", sequence: ["a", "b", "c"], cost: 2 });
    expect(enumerateMinimum(["a", "b", "c"], { ...open, end: { kind: "returnToOrigin" } }, matrix)).toMatchObject({ status: "optimal", cost: 12 });
    expect(enumerateMinimum(["a", "b", "c"], { start: { kind: "free" }, end: { kind: "fixedDelivery", deliveryId: "a" } }, matrix)).toMatchObject({ status: "optimal", cost: 11 });
  });

  it("does not certify an optimum with absent evidence or above the finite limit", () => {
    expect(enumerateMinimum(["a", "b", "c"], open, matrix.slice(0, 2)).status).toBe("missing-matrix");
    expect(
      enumerateMinimum(
        Array.from({ length: 9 }, (_, i) => String(i)),
        { start: { kind: "free" }, end: { kind: "free" } },
        []
      ).status
    ).toBe("limit");
    expect(enumerateMinimum(["a", "a"], open, matrix).status).toBe("invalid");
    expect(enumerateMinimum(["a"], open, [])).toMatchObject({ status: "optimal", cost: 0 });
  });
});

const restrictedGraph = (): RoadGraph => ({
  coords: new Map(["a", "b", "c", "d"].map((id) => [id, { lat: 0, lng: 0 }])),
  adj: new Map([
    ["a", [{ to: "b", weight: 1, wayId: 10, wayName: "in" }]],
    [
      "b",
      [
        { to: "c", weight: 1, wayId: 20, wayName: "prohibited" },
        { to: "d", weight: 2, wayId: 30, wayName: "detour" },
      ],
    ],
    ["d", [{ to: "c", weight: 2, wayId: 40, wayName: "out" }]],
    ["c", []],
  ]),
  turnRestrictions: { byNode: new Map([["b", [{ fromWay: 10, toWay: 20, only: false }]]]), byViaWay: new Map() },
});

describe("independent directed graph oracle", () => {
  it("accepts only directed paths present in the graph", () => {
    const graph: RoadGraph = {
      coords: new Map([
        ["a", { lat: 0, lng: 0 }],
        ["b", { lat: 0, lng: 0 }],
      ]),
      adj: new Map([
        ["a", [{ to: "b", weight: 1, wayId: 10, wayName: "one-way" }]],
        ["b", []],
      ]),
    };
    expect(isLegalGraphPath(graph, ["a", "b"])).toBe(true);
    expect(isLegalGraphPath(graph, ["b", "a"])).toBe(false);
    expect(isLegalGraphRoute(graph, ["a", "b"], "a", "b")).toBe(true);
    expect(isLegalGraphRoute(graph, ["a", "b"], "b", "a")).toBe(false);
    expect(isLegalGraphPath(graph, ["a", "b", "a"])).toBe(false);
  });

  it("checks pedestrian edge direction while ignoring vehicle turn restrictions", () => {
    const graph = restrictedGraph();
    graph.isPedestrian = true;
    expect(isLegalGraphPath(graph, ["a", "b", "c"])).toBe(true);
    expect(isLegalGraphPath(graph, ["c", "b", "a"])).toBe(false);
  });

  it("respects a forbidden node turn and shows the discriminatory unrestrained control", () => {
    const graph = restrictedGraph();
    expect(shortestPath(graph, "a", "c")).toMatchObject({ status: "optimal", path: ["a", "b", "d", "c"], distanceMeters: 5 });
    expect(isLegalGraphPath(graph, ["a", "b", "d", "c"])).toBe(true);
    expect(isLegalGraphPath(graph, ["a", "b", "c"])).toBe(false);
    expect(shortestPath({ ...graph, turnRestrictions: undefined }, "a", "c")).toMatchObject({ status: "optimal", path: ["a", "b", "c"], distanceMeters: 2 });
    expect(shortestPath(graph, "c", "a").status).toBe("unreachable");
    expect(shortestPath(graph, "a", "a")).toMatchObject({ status: "optimal", distanceMeters: 0 });
  });

  it("keeps the incoming way in the search state for only-turn constraints", () => {
    const graph = restrictedGraph();
    graph.turnRestrictions!.byNode.set("b", [{ fromWay: 10, toWay: 30, only: true }]);
    expect(shortestPath(graph, "a", "c")).toMatchObject({ path: ["a", "b", "d", "c"], distanceMeters: 5 });
    expect(isLegalGraphPath(graph, ["a", "b", "d", "c"])).toBe(true);
    expect(isLegalGraphPath(graph, ["a", "b", "c"])).toBe(false);
  });

  it("preserves a via-way restriction across intermediate nodes", () => {
    const graph = restrictedGraph();
    graph.turnRestrictions = { byNode: new Map(), byViaWay: new Map([[20, [{ fromWay: 10, viaWay: 20, toWay: 40, only: false }]]]) };
    graph.adj.set("c", [{ to: "e", weight: 1, wayId: 40, wayName: "exit" }]);
    graph.coords.set("e", { lat: 0, lng: 0 });
    expect(shortestPath(graph, "a", "e")).toMatchObject({ path: ["a", "b", "d", "c", "e"], distanceMeters: 6 });
    expect(isLegalGraphPath(graph, ["a", "b", "c", "e"])).toBe(false);
    expect(isLegalGraphPath(graph, ["a", "b", "d", "c", "e"])).toBe(true);
  });

  it("enforces only-via-way exits and accepts the same path when the rule is removed", () => {
    const graph = restrictedGraph();
    graph.turnRestrictions = {
      byNode: new Map(),
      byViaWay: new Map([[20, [{ fromWay: 10, viaWay: 20, toWay: 40, only: true }]]]),
    };
    graph.adj.set("c", [
      { to: "e", weight: 1, wayId: 40, wayName: "allowed-exit" },
      { to: "f", weight: 1, wayId: 50, wayName: "blocked-exit" },
    ]);
    graph.coords.set("e", { lat: 0, lng: 0 });
    graph.coords.set("f", { lat: 0, lng: 0 });
    const allowed = ["a", "b", "c", "e"];
    const prohibited = ["a", "b", "c", "f"];
    expect(isLegalGraphPath(graph, allowed)).toBe(true);
    expect(isLegalGraphPath(graph, prohibited)).toBe(false);
    expect(isLegalGraphPath({ ...graph, turnRestrictions: undefined }, prohibited)).toBe(true);
  });

  it("rejects invalid weights and distinguishes a search cap from no path", () => {
    const graph = restrictedGraph();
    expect(shortestPath(graph, "a", "c", 1).status).toBe("limit");
    graph.adj.set("a", [{ to: "b", weight: -1, wayName: "invalid" }]);
    expect(shortestPath(graph, "a", "c").status).toBe("invalid");
  });
});
