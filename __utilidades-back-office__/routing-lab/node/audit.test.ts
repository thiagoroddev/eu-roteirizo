import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { auditArtifact, auditCli, parseAuditArgs } from "./audit";
import type { LabRunManifest } from "../core/manifest";
import type { Scenario } from "../core/types";
import type { MatrixEntry } from "../providers/matrix";

const evidence = resolve(".mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z");
const load = <T>(name: string): T => JSON.parse(readFileSync(join(evidence, name), "utf8")) as T;
const example = (id = "normal-open") => {
  const manifest = load<LabRunManifest>(`probe-local-${id}.json`);
  return { scenario: manifest.scenario!, manifest: { ...manifest, attempts: manifest.attempts.slice(0, 1) } };
};
const matrix = (id = "normal-open") => load<MatrixEntry[]>(`matrix-local-${id}.json`);
const codes = (result: ReturnType<typeof auditArtifact>) => result.findings.map((finding) => finding.code);
const directories: string[] = [];
afterEach(() => directories.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

describe("offline audit with normal controls and injected counterexamples", () => {
  it("accepts multiple packages at the same point and complete small-run evidence", () => {
    const artifact = example("multi-package");
    const result = auditArtifact(artifact, { matrix: matrix("multi-package") });
    expect(artifact.scenario.deliveries).toHaveLength(3);
    expect(result.exitCode).toBe(0);
    expect(result.findings.filter((finding) => finding.classification === "contract-violation")).toEqual([]);
    expect(result.coverage).toContainEqual(expect.objectContaining({ scope: "matrix-cost", status: "checked" }));
  });

  it("detects deletion, inversion and duplicate legs even if the old validator accepted them", () => {
    for (const change of ["delete", "reverse", "duplicate"] as const) {
      const artifact = example();
      const attempt = artifact.manifest.attempts[0];
      const legs = [...attempt.legs!];
      if (change === "delete") legs.splice(1, 1);
      if (change === "reverse") legs.reverse();
      if (change === "duplicate") legs.push(legs[0]);
      artifact.manifest = { ...artifact.manifest, attempts: [{ ...attempt, legs }] };
      const result = auditArtifact(artifact, { matrix: matrix() });
      expect(codes(result)).toContain("leg-sequence-mismatch");
      expect(result.exitCode).toBe(1);
    }
  });

  it("detects a missing delivery, unknown ID, duplicate visit and fake package count", () => {
    const artifact = example();
    const attempt = artifact.manifest.attempts[0];
    for (const sequence of [attempt.routeSequence!.slice(0, -1), [...attempt.routeSequence!, "unknown"], [...attempt.routeSequence!, attempt.routeSequence![0]]]) {
      const result = auditArtifact({ ...artifact, manifest: { ...artifact.manifest, attempts: [{ ...attempt, routeSequence: sequence }] } });
      expect(codes(result)).toContain("delivery-coverage-mismatch");
    }
    expect(codes(auditArtifact({ ...artifact, manifest: { ...artifact.manifest, attempts: [{ ...attempt, metrics: { ...attempt.metrics!, packageCount: 999 } }] } }))).toContain(
      "metric-count-mismatch"
    );
  });

  it("compares package identities across export without comparing marker counts", () => {
    const artifact = example("multi-package");
    const exported = structuredClone(artifact.scenario);
    const deliveries = exported.deliveries.map((delivery) => ({ ...delivery, id: `reimport-${delivery.id}`, packages: delivery.packages.slice(0, 1) }));
    const result = auditArtifact(artifact, { matrix: matrix("multi-package"), exportedScenario: { ...exported, deliveries } });
    expect(codes(result)).toContain("export-package-identity-mismatch");
    const normalized = { ...exported, deliveries: exported.deliveries.map((delivery) => ({ ...delivery, id: `reimport-${delivery.id}` })) };
    expect(codes(auditArtifact(artifact, { matrix: matrix("multi-package"), exportedScenario: normalized }))).not.toContain("export-package-identity-mismatch");
  });

  it("detects loss of one duplicate tracking occurrence using a multiset", () => {
    const artifact = example("multi-package");
    const source = { ...artifact.scenario, deliveries: artifact.scenario.deliveries.map((d, i) => (i ? d : { ...d, packages: d.packages.map((p) => ({ ...p, trackingNumber: "duplicate" })) })) };
    const exported = { ...source, deliveries: source.deliveries.map((d, i) => (i ? d : { ...d, packages: d.packages.slice(0, 2) })) };
    expect(codes(auditArtifact({ ...artifact, scenario: source }, { exportedScenario: exported }))).toContain("export-package-identity-mismatch");
  });

  it("checks fixed endpoints and the complete closing arc independently of totals", () => {
    const fixed = example("fixed-end");
    const attempt = fixed.manifest.attempts[0];
    expect(codes(auditArtifact({ ...fixed, manifest: { ...fixed.manifest, attempts: [{ ...attempt, routeSequence: [...attempt.routeSequence!].reverse() }] } }))).toContain("endpoint-mismatch");
    const returning = example("closed-return");
    const closedAttempt = returning.manifest.attempts[0];
    const leg = closedAttempt.legs!.at(-1)!;
    const metrics = {
      ...closedAttempt.metrics!,
      vehicleTravelSeconds: closedAttempt.metrics!.vehicleTravelSeconds - leg.vehicleDurationSeconds,
      totalModeledTimeSeconds: closedAttempt.metrics!.totalModeledTimeSeconds - leg.vehicleDurationSeconds,
    };
    const result = auditArtifact({ ...returning, manifest: { ...returning.manifest, attempts: [{ ...closedAttempt, metrics }] } }, { matrix: matrix("closed-return") });
    expect(codes(result)).toContain("vehicle-cost-mismatch");
    expect(result.exitCode).toBe(1);
  });

  it("detects non-finite and negative metrics rather than treating them as zero", () => {
    const artifact = example();
    const attempt = artifact.manifest.attempts[0];
    for (const value of [NaN, Infinity, -1, null]) {
      const result = auditArtifact({ ...artifact, manifest: { ...artifact.manifest, attempts: [{ ...attempt, metrics: { ...attempt.metrics!, serviceSeconds: value } }] } });
      expect(codes(result)).toContain("invalid-metric");
    }
  });

  it("reports incomplete evidence and respects reference-only and cancelled attempts", () => {
    const artifact = example();
    const result = auditArtifact(artifact);
    expect(result.exitCode).toBe(2);
    expect(codes(result)).toContain("matrix-evidence-missing");
    const attempt = artifact.manifest.attempts[0];
    const reference = auditArtifact({ ...artifact, manifest: { ...artifact.manifest, attempts: [{ ...attempt, comparisonRole: "reference", routeSequence: [] }] } });
    expect(reference.findings.some((finding) => finding.classification === "contract-violation")).toBe(false);
    const cancelled = auditArtifact({
      ...artifact,
      manifest: {
        ...artifact.manifest,
        attempts: [{ ...attempt, status: "cancelled", eligibility: { ...attempt.eligibility!, isEligible: false }, routeSequence: undefined, metrics: undefined, legs: undefined }],
      },
    });
    expect(cancelled.findings.some((finding) => finding.classification === "contract-violation")).toBe(false);
    expect(codes(cancelled)).toContain("attempt-not-completed");
    expect(codes(auditArtifact({ ...artifact, manifest: { ...artifact.manifest, attempts: [{ ...attempt, status: "cancelled" }] } }))).toContain("invalid-attempt-ranked");
  });

  it("reports a heuristic gap as quality and cannot claim optimality above eight points", () => {
    const artifact = example();
    const used = new Set(artifact.manifest.attempts[0].legs!.map((leg) => JSON.stringify([leg.fromDeliveryId, leg.toDeliveryId])));
    const improved = matrix().map((entry) => (used.has(JSON.stringify([entry.fromId, entry.toId])) ? entry : { ...entry, durationSeconds: 0 }));
    const result = auditArtifact(artifact, { matrix: improved });
    expect(result.findings).toContainEqual(expect.objectContaining({ code: "exact-sequence-gap", classification: "quality" }));
    expect(result.exitCode).toBe(0);
    expect(result.limitations.join(" ")).toContain("oito");
  });

  it("detects compensating per-leg errors that preserve the total", () => {
    const artifact = example();
    const attempt = artifact.manifest.attempts[0];
    const legs = attempt.legs!.map((leg, i) => ({ ...leg, vehicleDurationSeconds: leg.vehicleDurationSeconds + (i === 0 ? 1 : i === 1 ? -1 : 0) }));
    const result = auditArtifact({ ...artifact, manifest: { ...artifact.manifest, attempts: [{ ...attempt, legs }] } }, { matrix: matrix() });
    expect(codes(result)).toContain("leg-matrix-cost-mismatch");
    expect(codes(result)).not.toContain("vehicle-cost-mismatch");
    expect(result.exitCode).toBe(1);
  });

  it("detects erased temporal breakdown using matching matrix evidence", () => {
    const manifest = load<LabRunManifest>("probe-local-time-normal-open.json");
    const result = auditArtifact({ manifest, scenario: manifest.scenario }, { matrix: load<MatrixEntry[]>("matrix-local-time-normal-open.json") });
    expect(codes(result)).toContain("time-breakdown-missing");
  });

  it("keeps Valhalla route parcels separate from rounded matrix timing", () => {
    const artifact = example();
    const attempt = artifact.manifest.attempts[0];
    const legs = attempt.legs!.map((leg) => ({
      ...leg,
      timeBreakdown: {
        source: "valhalla",
        travel: { count: 1, seconds: 99 },
        straight: { count: 0, seconds: 0 },
        rightTurns: { count: 0, seconds: 0 },
        leftTurns: { count: 0, seconds: 0 },
        uTurns: { count: 0, seconds: 0 },
        signals: { count: 0, seconds: 0 },
        protections: { count: 0, seconds: 1000 },
      },
    }));
    const result = auditArtifact({ ...artifact, manifest: { ...artifact.manifest, attempts: [{ ...attempt, legs }] } }, { matrix: matrix() });
    expect(result.findings.some((finding) => finding.code === "time-parcels-mismatch" && finding.classification === "contract-violation")).toBe(false);
    expect(codes(result)).toContain("valhalla-parcels-source");
  });

  it("checks the visited grouped partition but does not apply individual IDs to stop sequence", () => {
    const artifact = example("multi-package");
    const manifest = load<LabRunManifest>("probe-local-multi-package.json");
    const grouped = manifest.attempts.find((attempt) => attempt.recipeId === "imported-order-grouped")!;
    const result = auditArtifact({ scenario: artifact.scenario, manifest: { ...manifest, attempts: [grouped] } });
    expect(codes(result)).not.toContain("delivery-coverage-mismatch");
    const stops = grouped.stops!.map((stop, i) => (i ? stop : { ...stop, deliveryIds: [...stop.deliveryIds, stop.deliveryIds[0]] }));
    expect(codes(auditArtifact({ scenario: artifact.scenario, manifest: { ...manifest, attempts: [{ ...grouped, stops }] } }))).toContain("delivery-coverage-mismatch");
  });
});

describe("file boundary and CLI replay", () => {
  it("rejects malformed input, future schema versions and unknown flags", () => {
    expect(() => auditArtifact({ manifest: {} })).toThrow();
    const artifact = example();
    expect(() => auditArtifact({ ...artifact, manifest: { ...artifact.manifest, schemaVersion: 999 } })).toThrow();
    expect(() => parseAuditArgs(["--recpie", "typo"])).toThrow();
    expect(() => parseAuditArgs(["--file"])).toThrow();
    expect(() => parseAuditArgs(["--file", "a", "--file", "b"])).toThrow();
    const source: Scenario = artifact.scenario;
    expect(() => auditArtifact({ ...artifact, scenario: { ...source, deliveries: "wrong" } })).toThrow();
  });

  it("writes JSON and Markdown with input hashes and distinct result codes", () => {
    const dir = mkdtempSync(join(tmpdir(), "lab-audit-test-"));
    directories.push(dir);
    const file = join(dir, "artifact.json");
    writeFileSync(file, JSON.stringify(example()));
    const result = auditCli(["--file", file, "--matrix", join(evidence, "matrix-local-normal-open.json"), "--out-dir", join(dir, "output")]);
    expect(result.exitCode).toBe(0);
    const report = loadFromPath(join(dir, "output/findings.json"));
    expect(report).toMatchObject({ schemaVersion: 1, exitCode: 0, inputs: expect.arrayContaining([expect.objectContaining({ sha256: expect.stringMatching(/^[0-9a-f]{64}$/) })]) });
    expect(readFileSync(join(dir, "output/report.md"), "utf8")).toContain("Escopo");
    expect(auditCli(["--file", file, "--out-dir", join(dir, "incomplete")]).exitCode).toBe(2);
    expect(auditCli(["--unknown"]).exitCode).toBe(2);
    expect(auditCli(["--file", file, "--matrix", join(evidence, "matrix-local-normal-open.json"), "--out-dir", join(dir, "output")]).exitCode).toBe(2);
  });
});

function loadFromPath(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}
