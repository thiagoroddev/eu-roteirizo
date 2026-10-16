import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generateCli } from "./generate";
import { loadScenarioFromJson } from "./corpusAdapter";
import { loadRoadGraphFromJson } from "./snapshotAdapter";
import { generateScenario, GENERATOR_CONFIG_FORMAT } from "../core/scenarioGenerator";
import { parseRawSpreadsheet, parseScenarioJson } from "../browser/scenarioImport";
const dirs: string[] = [];
afterEach(() => {
  dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }));
});
function fixture(patch: Record<string, unknown> = {}) {
  const root = mkdtempSync(join(tmpdir(), "rf095-"));
  dirs.push(root);
  const config = {
    format: GENERATOR_CONFIG_FORMAT,
    coordinateFormat: "lat-lng",
    coordinateUnits: "degrees",
    distanceUnits: "meters",
    id: "custom_cli",
    title: "CLI",
    seed: 17,
    points: [
      {
        lat: -22.98,
        lng: -43.2,
        address: "Rua Alfa, 10, Loja 1",
        estimatedAccessMeters: 12,
        roadProjection: { position: { lat: -22.981, lng: -43.2 } },
        packages: [
          { id: "p1", trackingNumber: "T1", addressRaw: "Rua Alfa, 10, Loja 1", locationType: "OFFICE" },
          { id: "p2", trackingNumber: "T2", addressRaw: "Rua Alfa, 10, Apto 2", locationType: "HOME" },
        ],
      },
      { lat: -22.982, lng: -43.202, address: "Rua Beta, 20, Apto 1" },
    ],
    endpoints: { start: { kind: "externalCoordinate", externalCoordinate: { lat: -22.983, lng: -43.203 } }, end: { kind: "fixedDelivery", deliveryId: "del_2" } },
    graph: { direction: "both" },
    ...patch,
  };
  const file = join(root, "config.json");
  writeFileSync(file, JSON.stringify(config));
  return { root, file, config, output: join(root, "generated") };
}
describe("generation CLI", () => {
  it("runs in an actual Node process without browser globals", () => {
    const f = fixture();
    const result = spawnSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "--tsconfig", "tsconfig.app.json", "__utilidades-back-office__/routing-lab/node/generate.ts", "--config", f.file, "--output-dir", f.output],
      { encoding: "utf8", timeout: 15000 }
    );
    expect(result.stderr, result.stdout).not.toContain("ReferenceError");
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout).exitCode).toBe(0);
  });
  it("writes replayable JSON, XLSX, graph and hashes; browser and Node import identical operational input", () => {
    const f = fixture();
    const result = generateCli(["--config", f.file, "--output-dir", f.output]);
    expect(result.exitCode).toBe(0);
    const json = readFileSync(join(f.output, "scenario.json"), "utf8");
    const expected = JSON.parse(JSON.stringify(generateScenario(f.config).artifact.scenario));
    expect(loadScenarioFromJson(join(f.output, "scenario.json"))).toEqual(expected);
    expect(parseScenarioJson(json).scenario).toEqual(expected);
    const imported = parseRawSpreadsheet(readFileSync(join(f.output, "romaneio.xlsx"))).scenario;
    expect(imported.deliveries).toHaveLength(2);
    expect(imported.deliveries.flatMap((d) => d.packages.map((p) => p.trackingNumber))).toEqual(["T1", "T2", "BRCR0000002"]);
    expect(
      loadRoadGraphFromJson(join(f.output, "graph.json"))
        .adj.get("1")!
        .map((e) => e.to)
    ).toEqual(["2"]);
    const summary = JSON.parse(readFileSync(join(f.output, "summary.json"), "utf8"));
    expect(summary.files).toHaveLength(3);
    const repeat = join(f.root, "repeat");
    expect(generateCli(["--config", f.file, "--output-dir", repeat]).exitCode).toBe(0);
    expect(JSON.parse(readFileSync(join(repeat, "summary.json"), "utf8")).files).toEqual(summary.files);
    expect(summary.files.every((file: { sha256: string }) => /^[a-f0-9]{64}$/.test(file.sha256))).toBe(true);
  });
  it("refuses overwrite, unknown flags, invalid coordinates, missing units and duplicate IDs", () => {
    const f = fixture();
    expect(generateCli(["--config", f.file, "--output-dir", f.output]).exitCode).toBe(0);
    expect(generateCli(["--config", f.file, "--output-dir", f.output]).exitCode).toBe(2);
    expect(generateCli(["--config", f.file, "--surprise", "x"]).exitCode).toBe(2);
    for (const patch of [{ coordinateUnits: undefined }, { points: [{ lat: "-22.98", lng: -43.2 }] }, { points: [{ lat: -22.98, lng: -43.2, packages: [{ id: "a" }, { id: "a" }] }] }]) {
      const invalid = fixture(patch);
      expect(generateCli(["--config", invalid.file, "--output-dir", invalid.output]).exitCode).toBe(2);
      expect(readdirSync(invalid.root)).toEqual(["config.json"]);
    }
  });
  it("requires JSON-only outside the spreadsheet operational area instead of silently changing identity", () => {
    const f = fixture({ points: [{ lat: 0, lng: 0, address: "Rua Sintética, 1" }], endpoints: { start: { kind: "free" }, end: { kind: "free" } } });
    expect(generateCli(["--config", f.file, "--output-dir", f.output]).exitCode).toBe(2);
    expect(readdirSync(f.root)).toEqual(["config.json"]);
    expect(generateCli(["--config", f.file, "--output-dir", f.output, "--json-only"]).exitCode).toBe(0);
    expect(readdirSync(f.output).sort()).toEqual(["graph.json", "scenario.json", "summary.json"]);
    expect(loadScenarioFromJson(join(f.output, "scenario.json")).deliveries[0].coordinate).toEqual({ lat: 0, lng: 0 });
  });
  it("records a valid empty fixture without inventing an XLSX package", () => {
    const f = fixture({ points: [], endpoints: { start: { kind: "free" }, end: { kind: "free" } }, graph: undefined });
    expect(generateCli(["--config", f.file, "--output-dir", f.output]).exitCode).toBe(0);
    expect(readdirSync(f.output).sort()).toEqual(["scenario.json", "summary.json"]);
    expect(parseScenarioJson(readFileSync(join(f.output, "scenario.json"), "utf8")).scenario.deliveries).toEqual([]);
  });
});
