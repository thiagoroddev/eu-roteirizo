import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { shortestPath } from "./oracles";
import { LocalRoadProvider } from "../providers/localRoadProvider";
import { loadRoadGraphFromJson } from "./snapshotAdapter";

const restrictedGraphPath = resolve(process.cwd(), ".mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/restricted-graph.json");
const temporaryDirectories: string[] = [];

afterEach(() => {
  temporaryDirectories.splice(0).forEach((path) => rmSync(path, { recursive: true, force: true }));
});

function writeSnapshot(snapshot: unknown): string {
  const directory = mkdtempSync(join(tmpdir(), "routing-lab-snapshot-"));
  temporaryDirectories.push(directory);
  const path = join(directory, "graph.json");
  writeFileSync(path, JSON.stringify(snapshot));
  return path;
}

describe("loadRoadGraphFromJson", () => {
  it("preserva restrições byNode e mantém a rota no caminho legal do snapshot científico", () => {
    const serialized = JSON.parse(readFileSync(restrictedGraphPath, "utf8"));
    const graph = loadRoadGraphFromJson(restrictedGraphPath);

    expect(graph.turnRestrictions?.byNode).toBeInstanceOf(Map);
    expect(graph.turnRestrictions?.byNode.get("B")).toEqual([{ fromWay: 10, toWay: 20, only: false }]);
    expect(graph.turnRestrictions?.byViaWay).toBeInstanceOf(Map);
    expect(graph.turnRestrictions?.byViaWay.size).toBe(0);
    expect([...graph.coords.entries()]).toEqual(serialized.coords);
    expect([...graph.adj.entries()]).toEqual(serialized.adj);

    const oracle = shortestPath(graph, "A", "C");
    expect(oracle.status).toBe("optimal");
    expect(oracle.path).toEqual(["A", "B", "D", "C"]);
    expect(oracle.distanceMeters).toBeCloseTo(341.4216, 2);

    // The control without the restriction demonstrates the tempting but illegal 200 m shortcut.
    const unrestricted = shortestPath({ ...graph, turnRestrictions: undefined }, "A", "C");
    expect(unrestricted.path).toEqual(["A", "B", "C"]);
    expect(unrestricted.distanceMeters).toBeCloseTo(200, 0);

    const from = graph.coords.get("A")!;
    const to = graph.coords.get("C")!;
    const route = new LocalRoadProvider(graph, { fallbackOnUnreachable: false }).findRoute(from, to);
    expect(route.isConnected).toBe(true);
    expect(route.streetNames).toEqual(["Test 10", "Test 30", "Test 40"]);
    expect(route.streetNames).not.toContain("Test 20");
    expect(route.distanceMeters).toBeCloseTo(oracle.distanceMeters!, 2);
  });

  it("reconstrói byViaWay como Map e mantém o tipo numérico das chaves OSM", () => {
    const path = writeSnapshot({
      coords: [["A", { lat: 0, lng: 0 }]],
      adj: [["A", []]],
      turnRestrictions: {
        byNode: { A: [{ fromWay: 5, toWay: 10, only: false }] },
        byViaWay: { "40": [{ fromWay: 10, viaWay: 40, toWay: 20, only: true }] },
      },
    });

    const graph = loadRoadGraphFromJson(path);

    expect(graph.turnRestrictions?.byNode).toBeInstanceOf(Map);
    expect(graph.turnRestrictions?.byNode.get("A")).toEqual([{ fromWay: 5, toWay: 10, only: false }]);
    expect(graph.turnRestrictions?.byViaWay).toBeInstanceOf(Map);
    expect(graph.turnRestrictions?.byViaWay.get(40)).toEqual([{ fromWay: 10, viaWay: 40, toWay: 20, only: true }]);
    expect([...graph.turnRestrictions!.byViaWay.keys()]).toEqual([40]);
  });

  it("continua aceitando snapshots legados sem restrições de conversão", () => {
    const path = writeSnapshot({
      coords: [["A", { lat: 0, lng: 0 }]],
      adj: [["A", []]],
    });

    const graph = loadRoadGraphFromJson(path);

    expect(graph.turnRestrictions).toBeUndefined();
    expect(graph.coords.get("A")).toEqual({ lat: 0, lng: 0 });
    expect(graph.adj.get("A")).toEqual([]);
  });
});
