import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { classifyAggregationControl, classifyAuditReport, nearestRankPercentile, parseBenchmarkSeriesArgs, runBenchmarkSeries, summarizeMetric } from "./benchmarkSeries";
import type { BenchmarkResult } from "./benchmarkOrtools";
import type { BenchmarkOptions } from "./benchmarkOrtools";
import { enumerateMinimum } from "./oracles";
import type { AuditReport } from "./audit";
import type { CampaignLogger } from "./campaignLogger";

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const silentLogger: CampaignLogger = { info: () => undefined, error: () => undefined };
const testOutputPrefix = join(process.cwd(), ".mentor-saidas/routing-lab/TASK-TEST-011/test-artifacts-");

function sample(runId: string, value: number): BenchmarkResult {
  return {
    summary: {
      runId,
      generatedAt: "2026-10-11T12:00:00.000Z",
      scenarioName: "synthetic",
      deliveryCount: 2,
      packageCount: 2,
      motor: "local",
      formulaName: "time",
      formulaUnit: "seconds",
      matrixBuildMs: 7,
      commonPreparationMs: 9,
      matrixDurationsMs: { deliveries: 7, stops: null },
      serviceBaseUrl: "http://127.0.0.1:5050",
      solverHealth: { available: true, version: "test" },
      attempts: [
        {
          recipeId: "nearest-neighbor-road-v1",
          recipeName: "Nearest Neighbor",
          category: "baseline",
          groupingMode: "individual",
          status: "completed",
          score: value,
          vehicleDistanceMeters: value * 2,
          vehicleTravelSeconds: value,
          walkingDistanceMeters: 0,
          walkingSeconds: 0,
          totalModeledTimeSeconds: value,
          operationsUsed: 2,
          executionDurationMs: 4,
          solveDurationMs: null,
          solverStatus: "HEURÍSTICA LOCAL",
          isViable: true,
          deltaScorePercentVsBestBaseline: 0,
          deltaDistancePercentVsBestBaseline: 0,
          deltaDurationPercentVsBestBaseline: 0,
          diagnostics: [],
        },
      ],
    },
    manifest: {
      schemaVersion: 2,
      runId,
      scenarioFingerprint: "same-scenario",
      roadGraphFingerprint: "same-graph",
      formulaFingerprint: "same-formula",
      commonPreparationMs: 9,
      status: "completed",
      attempts: [],
    },
    matrices: [{ matrixId: "deliveries", durationMs: 7, rows: [] }],
    jsonReportPath: "",
    mdReportPath: "",
  } as unknown as BenchmarkResult;
}

describe("benchmark series statistics and protocol", () => {
  it("uses nearest-rank p95 and marks fewer than 20 observations as insufficient", () => {
    expect(
      nearestRankPercentile(
        Array.from({ length: 20 }, (_, i) => i + 1),
        0.95
      )
    ).toBe(19);
    expect(summarizeMetric([1, 2, 3, null], 4)).toMatchObject({ n: 3, attempted: 4, missing: 1, p50: 2, p95: null, p95Comparable: false, min: 1, max: 3 });
    expect(
      summarizeMetric(
        Array.from({ length: 20 }, (_, i) => i + 1),
        20
      )
    ).toMatchObject({ n: 20, p95: 19, p95Comparable: true });
  });

  it("parses repeated scenarios and rejects invalid series sizes", () => {
    expect(parseBenchmarkSeriesArgs(["--runs", "30", "--scenario", "a.json", "--scenario", "b.json", "--time-limit-sec", "1", "--road-graph", "none", "--road-graph", "graph.json"])).toMatchObject({
      runs: 30,
      scenarioPaths: ["a.json", "b.json"],
      timeLimitSec: 1,
      roadGraphPaths: [null, "graph.json"],
    });
    expect(() => parseBenchmarkSeriesArgs(["--runs", "0", "--scenario", "a.json"])).toThrow(/runs/);
    expect(() => parseBenchmarkSeriesArgs(["--scenario", "a.json", "--surprise"])).toThrow(/Opção desconhecida/);
  });

  it("executes samples serially with stable unique ids and stores each raw manifest and matrix", async () => {
    const outputDir = mkdtempSync(testOutputPrefix);
    dirs.push(outputDir);
    let active = 0;
    let peak = 0;
    const runBenchmark = vi.fn(async (options: BenchmarkOptions) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active--;
      return sample(options.runId!, 100 + runBenchmark.mock.calls.length);
    });

    const result = await runBenchmarkSeries({
      seriesId: "stable-series",
      runs: 3,
      scenarioPaths: ["scenario-a.json", "scenario-b.json"],
      timeLimitSec: 1,
      outputDir,
      runBenchmark,
      logger: silentLogger,
    });

    expect(peak).toBe(1);
    expect(runBenchmark).toHaveBeenCalledTimes(6);
    const ids = result.samples.map((entry) => entry.runId);
    expect(new Set(ids).size).toBe(6);
    expect(result.samples.map((entry) => entry.scenarioFingerprint)).toEqual(Array(6).fill("same-scenario"));
    expect(result.aggregates.every((aggregate) => aggregate.fingerprintStable)).toBe(true);
    expect(result.preparationAggregates).toContainEqual(expect.objectContaining({ scenarioIndex: 1, phase: "commonPreparationMs", metrics: expect.objectContaining({ p50: 9, attempted: 3 }) }));
    expect(result.preparationAggregates).toContainEqual(expect.objectContaining({ scenarioIndex: 1, phase: "matrix:deliveries", metrics: expect.objectContaining({ p50: 7, attempted: 3 }) }));
    expect(ids).toEqual(["stable-series-s01-r01", "stable-series-s01-r02", "stable-series-s01-r03", "stable-series-s02-r01", "stable-series-s02-r02", "stable-series-s02-r03"]);
    const manifestFiles = readdirSync(join(outputDir, "samples"), { recursive: true }).filter((name) => String(name).endsWith("/manifest.json"));
    expect(manifestFiles).toHaveLength(6);
    const manifestPath = String(manifestFiles[0]);
    const raw = JSON.parse(readFileSync(join(outputDir, "samples", manifestPath), "utf8"));
    expect(raw.scenarioFingerprint).toBe("same-scenario");
    expect(readFileSync(join(outputDir, "samples", manifestPath.replace("manifest.json", "matrices.json")), "utf8")).toContain('"matrixId": "deliveries"');
    expect(result.reportPath).toContain("report.md");
  });

  it("retains a thrown sample and keeps it in the requested denominator", async () => {
    const outputDir = mkdtempSync(testOutputPrefix);
    dirs.push(outputDir);
    const runBenchmark = vi.fn(async (options: BenchmarkOptions) => {
      if (options.runId?.endsWith("r02")) throw new Error("service reset");
      return sample(options.runId!, 10);
    });
    const result = await runBenchmarkSeries({ seriesId: "failure-series", runs: 3, scenarioPaths: ["scenario.json"], outputDir, runBenchmark, logger: silentLogger });
    expect(result.samples.map((entry) => entry.status)).toEqual(["completed", "failed", "completed"]);
    expect(readFileSync(join(outputDir, "samples", "s01-r02", "error.json"), "utf8")).toContain("service reset");
    expect(result.aggregates[0]).toMatchObject({ attempted: 3, failedAttempts: 1, metrics: { score: { n: 2, attempted: 3, missing: 1, p95: null } } });
  });

  it("applies a graph only to its aligned scenario and records provider provenance", async () => {
    const outputDir = mkdtempSync(testOutputPrefix);
    dirs.push(outputDir);
    const runBenchmark = vi.fn(async (options: BenchmarkOptions) => sample(options.runId!, 10));
    await runBenchmarkSeries({
      seriesId: "graph-series",
      runs: 1,
      scenarioPaths: ["synthetic.json", "control.json"],
      roadGraphPaths: [null, "control-graph.json"],
      outputDir,
      runBenchmark,
      logger: silentLogger,
    });
    expect(runBenchmark.mock.calls.map(([options]) => options.roadGraphPath)).toEqual([undefined, "control-graph.json"]);
    const configuration = JSON.parse(readFileSync(join(outputDir, "configuration.json"), "utf8"));
    expect(configuration.providerByScenario).toEqual(["SyntheticRoadProvider", "LocalRoadProvider"]);
  });

  it("splits attempts with changed fingerprints and marks each resulting comparison inconclusive", async () => {
    const outputDir = mkdtempSync(testOutputPrefix);
    dirs.push(outputDir);
    let call = 0;
    const runBenchmark = vi.fn(async (options: BenchmarkOptions) => {
      call++;
      const result = sample(options.runId!, 10 + call);
      return { ...result, manifest: { ...result.manifest, scenarioFingerprint: call === 1 ? "scenario-a" : "scenario-b" } };
    });
    const result = await runBenchmarkSeries({ seriesId: "fingerprint-series", runs: 2, scenarioPaths: ["scenario.json"], outputDir, runBenchmark, logger: silentLogger });
    expect(result.aggregates).toHaveLength(2);
    expect(result.aggregates.map((aggregate) => aggregate.fingerprints.scenario).sort()).toEqual(["scenario-a", "scenario-b"]);
    expect(result.aggregates.every((aggregate) => !aggregate.fingerprintStable && aggregate.incomparableAttempts === 1 && aggregate.classification === "inconclusivo")).toBe(true);
    expect(result.aggregates.every((aggregate) => aggregate.metrics.score.n === 1 && aggregate.metrics.score.p95 === null)).toBe(true);
    expect(result.preparationAggregates.filter((aggregate) => aggregate.phase === "commonPreparationMs")).toHaveLength(2);
    expect(result.preparationAggregates.every((aggregate) => !aggregate.fingerprintStable && aggregate.metrics.p95 === null)).toBe(true);
  });

  it("emits structured lifecycle and sanitized sample failure events", async () => {
    const outputDir = mkdtempSync(testOutputPrefix);
    dirs.push(outputDir);
    const info = vi.fn();
    const error = vi.fn();
    const logger: CampaignLogger = { info, error };
    const runBenchmark = vi.fn(async (options: BenchmarkOptions) => {
      if (options.runId?.endsWith("r02")) throw new Error("private path should not enter the log");
      return sample(options.runId!, 10);
    });

    await runBenchmarkSeries({ seriesId: "logged-series", runs: 2, scenarioPaths: ["scenario.json"], outputDir, runBenchmark, logger });

    expect(info.mock.calls.map(([fields]) => fields.event)).toEqual(["benchmarkSeries.started", "benchmarkSeries.completed"]);
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0]?.[0]).toMatchObject({ event: "benchmarkSeries.sample-failed", runId: "logged-series-s01-r02", repetition: 2, errorType: "Error" });
    expect(JSON.stringify(error.mock.calls)).not.toContain("private path");
  });

  it("classifies the three-address/five-package control as normal aggregation when audit passes", () => {
    expect(classifyAggregationControl({ deliveryCount: 3, packageCount: 5 }, { exitCode: 0, findings: [] })).toBe("comportamento normal");
    expect(classifyAggregationControl({ deliveryCount: 3, packageCount: 5 }, { exitCode: 1, findings: [{ classification: "contract-violation" }] })).toBe("defeito demonstrado");
    expect(classifyAggregationControl({ deliveryCount: 3, packageCount: 5 }, { exitCode: 2, findings: [] })).toBe("inconclusivo");
  });

  it("keeps the exact oracle within eight individual deliveries and quality gaps are not defects", () => {
    const ids = Array.from({ length: 8 }, (_, index) => `delivery-${index + 1}`);
    const matrix = ids.flatMap((fromId) => ids.map((toId) => ({ fromId, toId, distanceMeters: fromId === toId ? 0 : 1, durationSeconds: fromId === toId ? 0 : 1, isConnected: true })));
    const endpoints = { start: { kind: "free" as const }, end: { kind: "free" as const } };
    expect(enumerateMinimum(ids, endpoints, matrix).status).toBe("optimal");
    expect(enumerateMinimum([...ids, "delivery-9"], endpoints, matrix).status).toBe("limit");
    expect(classifyAuditReport({ exitCode: 0, findings: [{ classification: "quality" }] } as unknown as AuditReport)).toBe("inconclusivo");
    expect(classifyAuditReport({ exitCode: 1, findings: [{ classification: "contract-violation" }] } as unknown as AuditReport)).toBe("defeito demonstrado");
  });

  it("uses the static eight-delivery fixture without personal identifiers", () => {
    const fixturePath = "__utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json";
    const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as { deliveries: unknown[] };
    expect(fixture.deliveries).toHaveLength(8);
    expect(readFileSync(fixturePath, "utf8")).not.toMatch(/recipientName|phone|cpf|documentNumber/i);
  });
});
