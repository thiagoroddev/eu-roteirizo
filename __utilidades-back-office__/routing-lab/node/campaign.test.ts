import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseCampaignArgs, runCampaign } from "./campaign";

const directories: string[] = [];
afterEach(() => directories.splice(0).forEach((directory) => rmSync(directory, { recursive: true, force: true })));

describe("CLI offline de campanhas", () => {
  it("lê seed, limite de casos e caminho de replay", () => {
    expect(parseCampaignArgs(["--seed", "750075", "--runs", "12", "--replay", "case.json"])).toEqual({
      seed: 750075,
      runs: 12,
      replayPath: "case.json",
    });
    expect(parseCampaignArgs(["--family", "topology", "--seed", "750079", "--runs", "12"])).toMatchObject({
      family: "topology",
      seed: 750079,
      runs: 12,
    });
  });

  it("executa offline, reproduz saída para a mesma seed e não inclui nome ou CPF", async () => {
    const outputDir = mkdtempSync(join(tmpdir(), "routing-campaign-e1-"));
    directories.push(outputDir);
    const options = { seed: 750075, runs: 20, outputDir };
    const first = await runCampaign(options);
    const manifestPath = join(outputDir, "manifest.json");
    const firstBytes = readFileSync(manifestPath, "utf8");
    const second = await runCampaign(options);
    expect(readFileSync(manifestPath, "utf8")).toBe(firstBytes);
    expect(second).toEqual(first);
    expect(firstBytes).not.toMatch(/destinat[aá]rio|cpf/i);
    expect(readFileSync(join(outputDir, "counterexample.json"), "utf8")).toContain("counterexample");
  });

  it("reproduz o contraexemplo exportado pela campanha", async () => {
    const outputDir = mkdtempSync(join(tmpdir(), "routing-campaign-replay-"));
    directories.push(outputDir);
    const first = await runCampaign({ seed: 750075, runs: 10, outputDir: join(outputDir, "first") });
    const replay = await runCampaign({ seed: 1, runs: 10, outputDir: join(outputDir, "replay"), replayPath: join(outputDir, "first", "counterexample.json") });
    const originalControl = (first.controls as Record<string, Record<string, unknown>>).injectedFault;
    const replayedControl = (replay.controls as Record<string, Record<string, unknown>>).injectedFault;
    expect(replayedControl.counterexample).toEqual(originalControl.counterexample);
    expect(replayedControl.path).toBe(originalControl.path);
  });

  it("executa e reproduz a família topológica com seed/caminho, fingerprint e saída estruturada", async () => {
    const outputDir = mkdtempSync(join(tmpdir(), "routing-campaign-e2-"));
    directories.push(outputDir);
    const first = await runCampaign({ seed: 750079, runs: 20, family: "topology", outputDir: join(outputDir, "first") });
    expect(first.campaign).toBe("routing-lab-e2-topology");
    expect(first.properties).toHaveProperty("topologyLegality");
    expect(first.controls).toHaveProperty("topologyFault");
    const firstControls = first.controls as Record<string, Record<string, unknown>>;
    const firstFault = firstControls.topologyFault;
    const fixtures = firstControls.topologyFixtures as Record<string, { passed: boolean; details: Record<string, unknown> }>;
    expect(firstFault).toMatchObject({ failed: true, replayed: true, classification: "fault-control-detected" });
    expect(Object.keys(fixtures)).toEqual(["oneway-reverse", "node-no", "node-only", "via-way-no", "via-way-only", "unrestricted"]);
    expect(fixtures["oneway-reverse"]).toMatchObject({
      passed: true,
      details: { astarReachable: false, oracleReachable: false, forwardControlRoute: { astarPath: ["s", "g"], pathLegal: true } },
    });
    expect(fixtures["node-no"]).toMatchObject({
      passed: true,
      details: { blockedControlPath: ["s", "a", "g"], blockedControlRestrictedLegal: false, blockedControlUnrestrictedLegal: true },
    });
    expect(fixtures["via-way-no"]).toMatchObject({
      passed: true,
      details: { blockedControlPath: ["s", "a", "b", "g"], blockedControlRestrictedLegal: false, blockedControlUnrestrictedLegal: true },
    });
    expect(typeof first.campaignCodeFingerprint).toBe("string");

    const replay = await runCampaign({
      seed: 1,
      runs: 1,
      family: "topology",
      outputDir: join(outputDir, "replay"),
      replayPath: join(outputDir, "first", "counterexample.json"),
    });
    const replayedFault = (replay.controls as Record<string, Record<string, unknown>>).topologyFault;
    expect(replayedFault).toMatchObject({ replayed: true, path: firstFault.path });
    expect(replayedFault.counterexample).toEqual(firstFault.counterexample);
    expect(readFileSync(join(outputDir, "replay", "manifest.json"), "utf8")).not.toMatch(/destinat[aá]rio|cpf/i);

    const cliReplayDirectory = join(outputDir, "cli-replay");
    const execution = spawnSync(
      process.execPath,
      [
        resolve("node_modules/tsx/dist/cli.mjs"),
        resolve("__utilidades-back-office__/routing-lab/node/campaign.ts"),
        "--replay",
        join(outputDir, "first", "counterexample.json"),
        "--output",
        cliReplayDirectory,
      ],
      { cwd: process.cwd(), encoding: "utf8" }
    );
    expect(execution.error).toBeUndefined();
    expect(execution.status).toBe(0);
    expect(JSON.parse(execution.stdout)).toMatchObject({ campaign: "routing-lab-e2-topology", family: "topology", seed: 750079 });
    const events = execution.stderr
      .trim()
      .split(/\r?\n/)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(events[0]).toMatchObject({ event: "campaign.started", seed: 750079, family: "topology", replay: true });
    expect(events[1]).toMatchObject({ event: "campaign.completed", seed: 750079, family: "topology" });
  });

  it("CLI real mantém stdout JSON e envia início/conclusão estruturados a stderr", () => {
    const outputDir = mkdtempSync(join(tmpdir(), "routing-campaign-cli-"));
    directories.push(outputDir);
    const execution = spawnSync(
      process.execPath,
      [resolve("node_modules/tsx/dist/cli.mjs"), resolve("__utilidades-back-office__/routing-lab/node/campaign.ts"), "--seed", "750075", "--runs", "1", "--family", "topology", "--output", outputDir],
      { cwd: process.cwd(), encoding: "utf8" }
    );
    expect(execution.error).toBeUndefined();
    expect(execution.status).toBe(0);
    expect(JSON.parse(execution.stdout)).toMatchObject({ campaign: "routing-lab-e2-topology", family: "topology", seed: 750075, runs: 1 });
    expect(execution.stdout).not.toContain("campaign.started");
    const events = execution.stderr
      .trim()
      .split(/\r?\n/)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(events.map((event) => [event.level, event.event, event.msg])).toEqual([
      [30, "campaign.started", "campaign.started"],
      [30, "campaign.completed", "campaign.completed"],
    ]);
    expect(events[0]).toMatchObject({ category: "routingLab.campaign", seed: 750075, runs: 1, family: "topology", replay: false });
    expect(events[1]).toMatchObject({ category: "routingLab.campaign", classification: "normal", family: "topology" });
    expect(typeof events[1]?.fingerprint).toBe("string");
    expect(execution.stderr).not.toMatch(/destinat[aá]rio|cpf/i);
  });

  it("falha de I/O sai com código 1 e não inclui caminho nem mensagem no log", () => {
    const outputDir = mkdtempSync(join(tmpdir(), "routing-campaign-cli-failure-"));
    directories.push(outputDir);
    const privateReplayPath = join(outputDir, "synthetic-private-value.json");
    const execution = spawnSync(
      process.execPath,
      [resolve("node_modules/tsx/dist/cli.mjs"), resolve("__utilidades-back-office__/routing-lab/node/campaign.ts"), "--replay", privateReplayPath, "--output", join(outputDir, "report")],
      { cwd: process.cwd(), encoding: "utf8" }
    );
    expect(execution.error).toBeUndefined();
    expect(execution.status).toBe(1);
    expect(execution.stdout).toBe("");
    const events = execution.stderr
      .trim()
      .split(/\r?\n/)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(events.map((event) => [event.level, event.event, event.msg])).toEqual([
      [30, "campaign.started", "campaign.started"],
      [50, "campaign.failed", "campaign.failed"],
    ]);
    expect(events[1]).toMatchObject({ category: "routingLab.campaign", errorType: "Error" });
    expect(execution.stderr).not.toContain(privateReplayPath);
    expect(execution.stderr).not.toContain("synthetic-private-value");
  });
});
