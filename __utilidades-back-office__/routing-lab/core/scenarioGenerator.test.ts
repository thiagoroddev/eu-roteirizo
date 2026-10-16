import { shortestPath } from "../node/oracles";
import { LocalRoadProvider } from "../providers/localRoadProvider";
import { describe, expect, it } from "vitest";
import { generateScenario, parseGeneratedArtifact, parseGeneratorConfig, GENERATOR_CONFIG_FORMAT, type GeneratorConfig } from "./scenarioGenerator";
export const config: GeneratorConfig = {
  format: GENERATOR_CONFIG_FORMAT,
  coordinateFormat: "lat-lng",
  coordinateUnits: "degrees",
  distanceUnits: "meters",
  id: "custom_control",
  title: "Cinco pacotes / três endereços",
  seed: 42,
  layout: { kind: "grid", addressCount: 3, packageCount: 5, origin: { lat: -22.98, lng: -43.2 }, spacingMeters: 100 },
  graph: { direction: "forward" },
};
describe("deterministic fixture generation", () => {
  it("matches an independent shortest path on the generated one-way graph, including unreachable reverse", () => {
    const graph = generateScenario({ ...config, layout: { ...config.layout!, kind: "line" } }).graph!;
    const provider = new LocalRoadProvider(graph, { fallbackOnUnreachable: false });
    const forward = shortestPath(graph, "1", "3");
    expect(forward.status).toBe("optimal");
    expect(forward.path).toEqual(["1", "2", "3"]);
    const real = provider.findRoute(graph.coords.get("1")!, graph.coords.get("3")!);
    expect(real.isConnected).toBe(true);
    expect(real.distanceMeters).toBeCloseTo(forward.distanceMeters!, 6);
    expect(shortestPath(graph, "3", "1").status).toBe("unreachable");
    expect(provider.findRoute(graph.coords.get("3")!, graph.coords.get("1")!).isConnected).toBe(false);
  });
  it("conserves address/package identities over a fixed small factorial design", () => {
    for (const kind of ["grid", "line", "random"] as const)
      for (const seed of [0, 42, 0xffffffff])
        for (const count of [1, 3, 7]) {
          const input = { ...config, seed, layout: { ...config.layout!, kind, addressCount: count, packageCount: count * 3, coincidentEvery: 2 } };
          const artifact = generateScenario(input).artifact;
          const s = artifact.scenario;
          expect(s.deliveries).toHaveLength(count);
          expect(s.deliveries.flatMap((d) => d.packages)).toHaveLength(count * 3);
          expect(new Set(s.deliveries.flatMap((d) => d.packages.map((p) => p.id))).size).toBe(count * 3);
          expect(parseGeneratedArtifact(JSON.parse(JSON.stringify(artifact))).scenario).toEqual(JSON.parse(JSON.stringify(s)));
        }
  });
  it("repeats the complete fixture for fixed input, even when wall clock changes", () => {
    const first = generateScenario(config);
    expect(generateScenario(JSON.parse(JSON.stringify(config)))).toEqual(first);
    expect(first.artifact.scenario.importedAt).toBe("2000-01-01T00:00:00.000Z");
    expect(first.artifact.scenario.deliveries).toHaveLength(3);
    expect(first.artifact.scenario.deliveries.flatMap((d) => d.packages).map((p) => p.trackingNumber)).toEqual(["BRCR0000001", "BRCR0000002", "BRCR0000003", "BRCR0000004", "BRCR0000005"]);
  });
  it("random layout changes with seed and repeats with the same seed", () => {
    const input = { ...config, layout: { ...config.layout!, kind: "random" } };
    expect(generateScenario(input)).toEqual(generateScenario(input));
    expect(generateScenario(input).artifact.scenario.deliveries.map((d) => d.coordinate)).not.toEqual(generateScenario({ ...input, seed: 43 }).artifact.scenario.deliveries.map((d) => d.coordinate));
  });
  it("produces forward, both and disconnected graphs with discriminating fingerprints", () => {
    const forward = generateScenario(config);
    const both = generateScenario({ ...config, graph: { direction: "both" } });
    const none = generateScenario({ ...config, graph: { direction: "none" } });
    expect(forward.graph!.adj.get("1")!.map((e) => e.to)).toEqual(["2"]);
    expect(forward.graph!.adj.get("2")!.map((e) => e.to)).toEqual(["3"]);
    expect(forward.graph!.adj.get("3")).toEqual([]);
    expect(both.graph!.adj.get("2")!.map((e) => e.to)).toEqual(["1", "3"]);
    expect([...none.graph!.adj.values()].flat()).toEqual([]);
    expect(new Set([forward, both, none].map((x) => x.artifact.scenario.snapshotHash)).size).toBe(3);
    const closed = generateScenario({ ...config, graph: { direction: "forward", noMotorVehicle: true } });
    expect([...closed.graph!.adj.values()].flat().every((e) => e.noMotorVehicle)).toBe(true);
    expect(closed.artifact.scenario.snapshotHash).not.toBe(forward.artifact.scenario.snapshotHash);
  });
  it("keeps three different addresses with coincident pins, explicit access and return endpoint", () => {
    const input = {
      ...config,
      layout: { ...config.layout!, spacingMeters: 0, estimatedAccessMeters: 15 },
      endpoints: { start: { kind: "fixedDelivery", deliveryId: "del_1" }, end: { kind: "returnToOrigin" } },
    };
    const s = generateScenario(input).artifact.scenario;
    expect(s.deliveries).toHaveLength(3);
    expect(new Set(s.deliveries.map((d) => JSON.stringify(d.coordinate))).size).toBe(1);
    expect(s.deliveries.every((d) => d.estimatedAccessMeters === 15)).toBe(true);
    expect(parseGeneratedArtifact(JSON.parse(JSON.stringify(generateScenario(input).artifact))).scenario.endpoints).toEqual(input.endpoints);
  });
  it("supports zero/one address and interval coincidence controls", () => {
    for (const count of [0, 1]) expect(generateScenario({ ...config, layout: { ...config.layout!, addressCount: count, packageCount: count } }).artifact.scenario.deliveries).toHaveLength(count);
    const s = generateScenario({ ...config, layout: { ...config.layout!, coincidentEvery: 2 } }).artifact.scenario;
    expect(s.deliveries[2].coordinate).toEqual(s.deliveries[1].coordinate);
    expect(s.deliveries).toHaveLength(3);
  });
  it.each([
    { coordinateUnits: "radians" },
    { coordinateFormat: undefined },
    { unexpected: 1 },
    { seed: -1 },
    { seed: 1.5 },
    { layout: { ...config.layout!, packageCount: 2 } },
    { layout: { ...config.layout!, addressCount: 1001 } },
    { layout: { ...config.layout!, spacingMeters: "100" } },
    { graph: { direction: "unknown" } },
    { layout: { ...config.layout!, origin: { lat: 89, lng: 0 } } },
    { endpoints: { start: { kind: "unknown" }, end: { kind: "free" } } },
  ])("rejects invalid or ambiguous configuration: %j", (patch) => {
    expect(() => generateScenario({ ...config, ...patch })).toThrow();
  });
  it("rejects loss/tampering in saved generated JSON, tolerates object key reordering", () => {
    const saved = JSON.parse(JSON.stringify(generateScenario(config).artifact));
    expect(parseGeneratedArtifact(saved).scenario.deliveries).toHaveLength(3);
    const reordered = { ...saved, scenario: Object.fromEntries(Object.entries(saved.scenario).reverse()) };
    expect(parseGeneratedArtifact(reordered).scenario).toEqual(saved.scenario);
    saved.scenario.deliveries[0].packages.pop();
    expect(() => parseGeneratedArtifact(saved)).toThrow(/diverge/);
    expect(() => parseGeneratorConfig({ ...config, points: [] })).toThrow(/OU/);
  });
});
