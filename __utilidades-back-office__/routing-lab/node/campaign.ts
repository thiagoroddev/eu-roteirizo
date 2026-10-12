import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runCampaignProperties } from "./campaignProperties";
import { createCampaignLogger, type CampaignLogger } from "./campaignLogger";

export interface CampaignCliOptions {
  readonly seed: number;
  readonly runs: number;
  readonly family?: "all" | "topology" | "node-identity";
  readonly outputDir?: string;
  /** File containing the seed and fast-check counterexample path. */
  readonly replayPath?: string;
}

const DEFAULT_SEED = 750075;
const DEFAULT_RUNS = 100;

function integer(value: string | undefined, option: string): number {
  if (!value || !/^-?\d+$/.test(value)) throw new Error("Valor inteiro inválido para " + option + ".");
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error("Valor fora do limite seguro para " + option + ".");
  return parsed;
}

export function parseCampaignArgs(args: readonly string[]): CampaignCliOptions {
  let seed = DEFAULT_SEED;
  let runs = DEFAULT_RUNS;
  let family: "all" | "topology" | "node-identity" | undefined;
  let outputDir: string | undefined;
  let replayPath: string | undefined;
  for (let index = 0; index < args.length; index++) {
    const option = args[index];
    const value = args[index + 1];
    if (option === "--seed") {
      seed = integer(value, option);
      index++;
    } else if (option === "--family") {
      if (value !== "all" && value !== "topology" && value !== "node-identity") {
        throw new Error("--family deve ser all, topology ou node-identity.");
      }
      family = value;
      index++;
    } else if (option === "--runs") {
      runs = integer(value, option);
      index++;
    } else if (option === "--output") {
      if (!value) throw new Error("Informe o caminho de --output.");
      outputDir = value;
      index++;
    } else if (option === "--replay") {
      if (!value) throw new Error("Informe o arquivo de --replay.");
      replayPath = value;
      index++;
    } else {
      throw new Error("Opção desconhecida: " + option);
    }
  }
  if (runs < 1 || runs > 10000) throw new Error("--runs deve ficar entre 1 e 10000.");
  return { seed, runs, ...(family ? { family } : {}), ...(outputDir ? { outputDir } : {}), ...(replayPath ? { replayPath } : {}) };
}

interface ReplayTarget {
  readonly seed: number;
  readonly path: string;
}

interface ReplayFile {
  readonly campaignSeed: number;
  readonly family: "all" | "topology" | "node-identity";
  readonly packageFault?: ReplayTarget;
  readonly topologyProperty?: ReplayTarget;
  readonly topologyFault?: ReplayTarget;
  readonly nodeIdentityProperty?: ReplayTarget;
}

function replayTarget(value: unknown): ReplayTarget | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const data = value as Record<string, unknown>;
  return typeof data.seed === "number" && Number.isSafeInteger(data.seed) && typeof data.path === "string" && data.path ? { seed: data.seed, path: data.path } : undefined;
}

function loadReplay(path: string): ReplayFile {
  const value: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Replay precisa ser um objeto JSON.");
  const data = value as Record<string, unknown>;
  const oldFault = data.faultControl && typeof data.faultControl === "object" ? (data.faultControl as Record<string, unknown>) : data;
  const oldPath = oldFault.path ?? oldFault.counterexamplePath;
  const packageFault = typeof oldFault.seed === "number" && Number.isSafeInteger(oldFault.seed) && typeof oldPath === "string" && oldPath ? { seed: oldFault.seed, path: oldPath } : undefined;
  const topologyFault = replayTarget(data.topologyFault ?? data.topologyFaultControl);
  const topologyProperty = replayTarget(data.topologyProperty);
  const nodeIdentityProperty = replayTarget(data.nodeIdentityProperty);
  const rawCampaignSeed = data.seed ?? packageFault?.seed ?? topologyProperty?.seed ?? topologyFault?.seed ?? nodeIdentityProperty?.seed;
  if (typeof rawCampaignSeed !== "number" || !Number.isSafeInteger(rawCampaignSeed)) {
    throw new Error("Replay precisa conter seed e caminho de contraexemplo válido.");
  }
  const family =
    data.family === "node-identity"
      ? "node-identity"
      : data.family === "topology"
        ? "topology"
        : data.family === "all"
          ? "all"
          : nodeIdentityProperty
            ? "node-identity"
            : topologyFault || topologyProperty
              ? "topology"
              : "all";
  if (family === "all" && !packageFault) throw new Error("Replay E1 precisa conter seed e path do controle de falha.");
  if (family === "topology" && !topologyFault && !topologyProperty) throw new Error("Replay E2 precisa conter seed e path topológicos.");
  if (family === "node-identity" && !nodeIdentityProperty) throw new Error("Replay E3 precisa conter seed e path de identidade dos nós.");
  return {
    campaignSeed: rawCampaignSeed,
    family,
    ...(packageFault ? { packageFault } : {}),
    ...(topologyProperty ? { topologyProperty } : {}),
    ...(topologyFault ? { topologyFault } : {}),
    ...(nodeIdentityProperty ? { nodeIdentityProperty } : {}),
  };
}

function campaignCodeFingerprint(): string {
  const hash = createHash("sha256");
  const paths = [
    "__utilidades-back-office__/routing-lab/node/campaign.ts",
    "__utilidades-back-office__/routing-lab/node/campaignProperties.ts",
    "__utilidades-back-office__/routing-lab/node/campaignLogger.ts",
    "__utilidades-back-office__/routing-lab/node/campaignCases.ts",
    "__utilidades-back-office__/routing-lab/node/oracles.ts",
    "src/utils/routing/aStar.ts",
    "src/utils/routing/graph.ts",
    "package.json",
    "package-lock.json",
  ];
  for (const path of paths) {
    hash.update(path);
    hash.update("\0");
    hash.update(readFileSync(resolve(path), "utf8"));
    hash.update("\0");
  }
  return hash.digest("hex");
}

export async function runCampaign(options: CampaignCliOptions): Promise<Readonly<Record<string, unknown>>> {
  if (!Number.isInteger(options.seed) || !Number.isInteger(options.runs) || options.runs < 1 || options.runs > 10000) {
    throw new Error("Seed deve ser inteiro e runs deve ficar entre 1 e 10000.");
  }
  const replay = options.replayPath ? loadReplay(options.replayPath) : undefined;
  const effectiveSeed = replay?.campaignSeed ?? options.seed;
  const family = options.family ?? replay?.family ?? "all";
  if (replay && options.family && options.family !== replay.family) throw new Error("--family precisa corresponder à família do arquivo de replay.");
  const result = await runCampaignProperties({
    seed: effectiveSeed,
    runs: options.runs,
    family,
    ...(replay?.packageFault ? { replayPath: replay.packageFault.path, replaySeed: replay.packageFault.seed } : {}),
    ...(replay?.topologyProperty ? { topologyReplayPath: replay.topologyProperty.path, topologyReplaySeed: replay.topologyProperty.seed } : {}),
    ...(replay?.topologyFault ? { topologyFaultReplayPath: replay.topologyFault.path, topologyFaultReplaySeed: replay.topologyFault.seed } : {}),
    ...(replay?.nodeIdentityProperty ? { nodeIdentityReplayPath: replay.nodeIdentityProperty.path, nodeIdentityReplaySeed: replay.nodeIdentityProperty.seed } : {}),
  });
  const defaultOutput =
    family === "node-identity"
      ? ".mentor-saidas/routing-lab/TASK-TEST-010/campaign-e3-node-identity/seed-" + effectiveSeed
      : family === "topology"
        ? ".mentor-saidas/routing-lab/TASK-TEST-009/campaign-e2-topology/seed-" + effectiveSeed
        : ".mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/seed-" + effectiveSeed;
  const outputDir = resolve(options.outputDir ?? resolve(defaultOutput));
  mkdirSync(outputDir, { recursive: true });
  const faultControl = (result.controls as Record<string, unknown>).injectedFault;
  const topologyFault = (result.controls as Record<string, unknown>).topologyFault;
  const topologyFixtures = (result.controls as Record<string, unknown>).topologyFixtures;
  const auditFinding = (result.controls as Record<string, unknown>).auditFinding;
  const topologyProperty = (result.properties as Record<string, Record<string, unknown>>).topologyLegality;
  const nodeIdentityProperty = (result.properties as Record<string, Record<string, unknown>>).nodeIdentityRoute;
  const manifest = {
    ...result,
    campaignCodeFingerprint: campaignCodeFingerprint(),
    outputDirectory: outputDir,
    replay: replay ?? null,
  };
  writeFileSync(resolve(outputDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  writeFileSync(
    resolve(outputDir, "counterexample.json"),
    JSON.stringify(
      {
        seed: effectiveSeed,
        family,
        faultControl,
        topologyFault,
        topologyFixtures,
        topologyProperty: topologyProperty ? { seed: topologyProperty.seed, path: topologyProperty.counterexamplePath, counterexample: topologyProperty.counterexample } : null,
        nodeIdentityProperty: replay?.nodeIdentityProperty
          ? {
              seed: replay.nodeIdentityProperty.seed,
              path: replay.nodeIdentityProperty.path,
              counterexample: nodeIdentityProperty?.counterexample ?? null,
            }
          : nodeIdentityProperty
            ? { seed: nodeIdentityProperty.seed, path: nodeIdentityProperty.counterexamplePath, counterexample: nodeIdentityProperty.counterexample }
            : null,
        replay: replay ?? null,
        auditFinding,
      },
      null,
      2
    ) + "\n"
  );
  return manifest;
}

export interface CampaignCliDependencies {
  readonly logger?: CampaignLogger;
  readonly stdout?: { write(chunk: string): unknown };
}

export async function mainCampaign(args = process.argv.slice(2), dependencies: CampaignCliDependencies = {}): Promise<number> {
  const logger = dependencies.logger ?? createCampaignLogger();
  try {
    const options = parseCampaignArgs(args);
    let startedSeed = options.seed;
    let startedFamily: CampaignCliOptions["family"] = options.family ?? "all";
    if (options.replayPath) {
      try {
        const identity = loadReplay(options.replayPath);
        startedSeed = identity.campaignSeed;
        startedFamily = options.family ?? identity.family;
      } catch {
        // Preserve the started/failed event pair without leaking replay path or parse details.
      }
    }
    logger.info({ event: "campaign.started", seed: startedSeed, runs: options.runs, family: startedFamily, replay: Boolean(options.replayPath) }, "campaign.started");
    const result = await runCampaign(options);
    const resultSeed = typeof result.seed === "number" ? result.seed : startedSeed;
    const resultFamily = result.family === "topology" || result.family === "node-identity" ? result.family : startedFamily;
    logger.info(
      {
        event: "campaign.completed",
        seed: resultSeed,
        runs: options.runs,
        family: resultFamily,
        classification: result.overallClassification,
        fingerprint: result.campaignCodeFingerprint,
      },
      "campaign.completed"
    );
    (dependencies.stdout ?? process.stdout).write(JSON.stringify(result, null, 2) + "\n");
    return 0;
  } catch (error) {
    logger.error({ event: "campaign.failed", errorType: error instanceof Error ? "Error" : "UnknownError" }, "campaign.failed");
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  void mainCampaign().then(
    (exitCode) => {
      process.exitCode = exitCode;
    },
    () => {
      process.exitCode = 1;
    }
  );
}
