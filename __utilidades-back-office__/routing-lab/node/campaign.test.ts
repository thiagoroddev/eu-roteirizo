import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { mainCampaign, parseCampaignArgs, runCampaign } from "./campaign";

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
    expect(parseCampaignArgs(["--family", "node-identity", "--seed", "750085", "--runs", "12"])).toMatchObject({
      family: "node-identity",
      seed: 750085,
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
    const cliEvents: Array<{ fields: Readonly<Record<string, unknown>>; message: string }> = [];
    let cliStdout = "";
    const cliExitCode = await mainCampaign(["--replay", join(outputDir, "first", "counterexample.json"), "--output", cliReplayDirectory], {
      logger: {
        info: (fields, message) => cliEvents.push({ fields, message }),
        error: (fields, message) => cliEvents.push({ fields, message }),
      },
      stdout: {
        write: (chunk) => {
          cliStdout += String(chunk);
          return true;
        },
      },
    });
    expect(cliExitCode).toBe(0);
    expect(JSON.parse(cliStdout)).toMatchObject({ campaign: "routing-lab-e2-topology", family: "topology", seed: 750079 });
    expect(cliEvents[0]?.fields).toMatchObject({ event: "campaign.started", seed: 750079, family: "topology", replay: true });
    expect(cliEvents[1]?.fields).toMatchObject({ event: "campaign.completed", seed: 750079, family: "topology" });
  });

  it("CLI mantém stdout JSON e envia início/conclusão estruturados ao logger", async () => {
    const outputDir = mkdtempSync(join(tmpdir(), "routing-campaign-cli-"));
    directories.push(outputDir);
    const events: Array<{ fields: Readonly<Record<string, unknown>>; message: string }> = [];
    let stdout = "";
    const exitCode = await mainCampaign(["--seed", "750075", "--runs", "1", "--family", "topology", "--output", outputDir], {
      logger: {
        info: (fields, message) => events.push({ fields, message }),
        error: (fields, message) => events.push({ fields, message }),
      },
      stdout: {
        write: (chunk) => {
          stdout += String(chunk);
          return true;
        },
      },
    });
    expect(exitCode).toBe(0);
    expect(JSON.parse(stdout)).toMatchObject({ campaign: "routing-lab-e2-topology", family: "topology", seed: 750075, runs: 1 });
    expect(stdout).not.toContain("campaign.started");
    expect(events.map((event) => [event.fields.event, event.message])).toEqual([
      ["campaign.started", "campaign.started"],
      ["campaign.completed", "campaign.completed"],
    ]);
    expect(events[0]?.fields).toMatchObject({ event: "campaign.started", seed: 750075, runs: 1, family: "topology", replay: false });
    expect(events[1]?.fields).toMatchObject({ event: "campaign.completed", classification: "normal", family: "topology" });
    expect(typeof events[1]?.fields.fingerprint).toBe("string");
    expect(JSON.stringify(events)).not.toMatch(/destinat[aá]rio|cpf/i);
  });

  it("executa a campanha E3, reproduz o contraexemplo pré-correção e confirma-o após a correção", async () => {
    const outputDir = mkdtempSync(join(tmpdir(), "routing-campaign-e3-"));
    directories.push(outputDir);
    const baselineDir = resolve(".mentor-saidas/routing-lab/TASK-TEST-010/campaign-e3-node-identity/before-fix");
    const baseline = JSON.parse(readFileSync(join(baselineDir, "manifest.json"), "utf8")) as Record<string, unknown>;
    const baselineCounterexample = JSON.parse(readFileSync(join(baselineDir, "counterexample.json"), "utf8")) as Record<string, unknown>;
    const baselineTarget = baselineCounterexample.nodeIdentityProperty as { seed: number; path: string; counterexample: unknown };
    expect(baseline).toMatchObject({ campaign: "routing-lab-e3-node-identity", family: "node-identity", overallClassification: "defect-demonstrated" });
    expect(baselineTarget).toMatchObject({ seed: 750085 });
    expect(typeof baselineTarget.path).toBe("string");
    expect(baselineTarget.counterexample).toBeDefined();

    const first = await runCampaign({
      seed: 750085,
      runs: 100,
      family: "node-identity",
      outputDir: join(outputDir, "first"),
    });
    expect(first).toMatchObject({
      campaign: "routing-lab-e3-node-identity",
      family: "node-identity",
      seed: 750085,
      overallClassification: "normal",
    });
    const firstProperties = first.properties as Record<string, Record<string, unknown>>;
    expect(firstProperties.nodeIdentityRoute).toMatchObject({ passed: true, numRuns: 100, seed: 750085 });
    const fixtures = (first.controls as Record<string, unknown>).nodeIdentityFixtures as Record<string, { passed: boolean; details: Record<string, unknown> }>;
    expect(fixtures.reachableCollisionCase?.passed).toBe(true);
    expect(fixtures.normalUnreachableCase).toMatchObject({ passed: true, details: { astarReachable: false, oracleReachable: false } });

    const replay = await runCampaign({
      seed: 1,
      runs: 1,
      family: "node-identity",
      outputDir: join(outputDir, "replay"),
      replayPath: join(baselineDir, "counterexample.json"),
    });
    expect(replay).toMatchObject({ campaign: "routing-lab-e3-node-identity", family: "node-identity", overallClassification: "normal" });
    expect(replay.replay).toMatchObject({
      campaignSeed: 750085,
      family: "node-identity",
      nodeIdentityProperty: { seed: baselineTarget.seed, path: baselineTarget.path },
    });
    const replayProperties = replay.properties as Record<string, Record<string, unknown>>;
    expect(replayProperties.nodeIdentityRoute).toMatchObject({ passed: true, seed: baselineTarget.seed });
    expect(replay.controls).toMatchObject({
      replayApplied: true,
      replaySeed: baselineTarget.seed,
      replayPath: baselineTarget.path,
      reproducedFailure: false,
    });
    const replayRecord = JSON.parse(readFileSync(join(outputDir, "replay", "counterexample.json"), "utf8")) as Record<string, unknown>;
    expect(replayRecord.nodeIdentityProperty).toMatchObject({ seed: baselineTarget.seed, path: baselineTarget.path });
    expect(JSON.stringify(replayRecord)).not.toMatch(/destinat[aá]rio|cpf/i);
    expect(first.campaignCodeFingerprint).not.toBe(baseline.campaignCodeFingerprint);

    const events: Array<{ fields: Readonly<Record<string, unknown>>; message: string }> = [];
    let stdout = "";
    const cliOutputDir = join(outputDir, "cli");
    const exitCode = await mainCampaign(["--family", "node-identity", "--seed", "750085", "--runs", "3", "--output", cliOutputDir], {
      logger: {
        info: (fields, message) => events.push({ fields, message }),
        error: (fields, message) => events.push({ fields, message }),
      },
      stdout: {
        write: (chunk) => {
          stdout += String(chunk);
          return true;
        },
      },
    });
    expect(exitCode).toBe(0);
    expect(JSON.parse(stdout)).toMatchObject({ campaign: "routing-lab-e3-node-identity", family: "node-identity", seed: 750085 });
    expect(events[0]?.fields).toMatchObject({ event: "campaign.started", seed: 750085, family: "node-identity" });
    expect(events[1]?.fields).toMatchObject({ event: "campaign.completed", family: "node-identity", classification: "normal" });
    expect(events.map((event) => event.message)).toEqual(["campaign.started", "campaign.completed"]);
  });

  it("falha de I/O sai com código 1 e não inclui caminho nem mensagem no log", async () => {
    const outputDir = mkdtempSync(join(tmpdir(), "routing-campaign-cli-failure-"));
    directories.push(outputDir);
    const privateReplayPath = join(outputDir, "synthetic-private-value.json");
    const events: Array<{ fields: Readonly<Record<string, unknown>>; message: string }> = [];
    let stdout = "";
    const exitCode = await mainCampaign(["--replay", privateReplayPath, "--output", join(outputDir, "report")], {
      logger: {
        info: (fields, message) => events.push({ fields, message }),
        error: (fields, message) => events.push({ fields, message }),
      },
      stdout: {
        write: (chunk) => {
          stdout += String(chunk);
          return true;
        },
      },
    });
    expect(exitCode).toBe(1);
    expect(stdout).toBe("");
    expect(events.map((event) => [event.fields.level, event.fields.event, event.message])).toEqual([
      [undefined, "campaign.started", "campaign.started"],
      [undefined, "campaign.failed", "campaign.failed"],
    ]);
    expect(events[1]?.fields).toMatchObject({ event: "campaign.failed", errorType: "Error" });
    expect(JSON.stringify(events)).not.toContain(privateReplayPath);
    expect(JSON.stringify(events)).not.toContain("synthetic-private-value");
  });
});
