import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseProcStatus, summarize } from "./probe";

const probeDirectory = resolve(process.cwd(), "__utilidades-back-office__/routing-lab/spikes/memory-cache");
const nodeProbe = resolve(probeDirectory, "probe.ts");
const pythonProbe = resolve(probeDirectory, "probe.py");
const tsx = resolve(process.cwd(), "node_modules/.bin/tsx");
const python = process.env.ROUTING_LAB_PYTHON ?? "python3";
const allocationMiB = 64;
const minimumDeltaKiB = 48 * 1024;
const maxCrossCheckDeltaKiB = 16 * 1024;

function runJson(command: string, args: string[]): Record<string, unknown> {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    encoding: "utf8",
    timeout: 60_000,
    maxBuffer: 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited ${result.status}: ${result.stderr}`);
  return JSON.parse(result.stdout.trim()) as Record<string, unknown>;
}

describe("memory-cache process probes", () => {
  it("summarizes sample count and nearest-rank percentiles with min and max", () => {
    expect(summarize([300, 100, 200])).toEqual({ n: 3, p50: 200, p95: 300, min: 100, max: 300 });
  });
  it("parses Linux high-water and resident memory fields in KiB", () => {
    const status = ["Name: python", "Pid: 42", "VmHWM: 71234 kB", "VmRSS: 65120 kB", ""].join(String.fromCharCode(10));
    expect(parseProcStatus(status)).toEqual({
      pid: 42,
      vmHwmKiB: 71_234,
      vmRssKiB: 65_120,
    });
  });

  it("detects a known allocation in a fresh Node process and cross-checks its PID", () => {
    const sample = runJson(process.execPath, [tsx, nodeProbe, "--self-test", "--buffer-mib", String(allocationMiB)]);
    expect(sample.process).toBe("node");
    expect(sample.pid).toEqual(expect.any(Number));
    expect(sample.peakDeltaKiB).toBeGreaterThanOrEqual(minimumDeltaKiB);
    expect(Math.abs(Number(sample.peakKiB) - Number(sample.vmHwmKiB))).toBeLessThanOrEqual(maxCrossCheckDeltaKiB);
    expect(sample.controlPassed).toBe(true);
  });

  it("detects a known allocation in a fresh Python process and cross-checks ru_maxrss with procfs", () => {
    const sample = runJson(python, [pythonProbe, "--self-test", "--buffer-mib", String(allocationMiB)]);
    expect(sample.process).toBe("python");
    expect(sample.pid).toEqual(expect.any(Number));
    expect(sample.peakDeltaKiB).toBeGreaterThanOrEqual(minimumDeltaKiB);
    expect(Math.abs(Number(sample.peakKiB) - Number(sample.vmHwmKiB))).toBeLessThanOrEqual(maxCrossCheckDeltaKiB);
    expect(sample.controlPassed).toBe(true);
  });
});
