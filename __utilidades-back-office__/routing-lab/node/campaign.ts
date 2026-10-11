import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runCampaignProperties } from "./campaignProperties";
import { createCampaignLogger, type CampaignLogger } from "./campaignLogger";

export interface CampaignCliOptions {
  readonly seed: number;
  readonly runs: number;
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
  let outputDir: string | undefined;
  let replayPath: string | undefined;
  for (let index = 0; index < args.length; index++) {
    const option = args[index];
    const value = args[index + 1];
    if (option === "--seed") {
      seed = integer(value, option);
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
  return { seed, runs, ...(outputDir ? { outputDir } : {}), ...(replayPath ? { replayPath } : {}) };
}

interface ReplayFile {
  readonly campaignSeed: number;
  readonly faultSeed: number;
  readonly path: string;
}

function loadReplay(path: string): ReplayFile {
  const value: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Replay precisa ser um objeto JSON.");
  const data = value as Record<string, unknown>;
  const fault = data.faultControl && typeof data.faultControl === "object" ? (data.faultControl as Record<string, unknown>) : data;
  const faultSeed = fault.seed;
  const campaignSeed = data.seed ?? faultSeed;
  const replayPath = fault.path ?? fault.counterexamplePath;
  if (typeof campaignSeed !== "number" || !Number.isSafeInteger(campaignSeed) || typeof faultSeed !== "number" || !Number.isSafeInteger(faultSeed) || typeof replayPath !== "string" || !replayPath) {
    throw new Error("Replay precisa conter seed e path do contraexemplo.");
  }
  return { campaignSeed, faultSeed, path: replayPath };
}

function campaignCodeFingerprint(): string {
  const hash = createHash("sha256");
  const paths = [
    "__utilidades-back-office__/routing-lab/node/campaign.ts",
    "__utilidades-back-office__/routing-lab/node/campaignProperties.ts",
    "__utilidades-back-office__/routing-lab/node/campaignLogger.ts",
    "__utilidades-back-office__/routing-lab/node/campaignCases.ts",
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
  const result = await runCampaignProperties({
    seed: effectiveSeed,
    runs: options.runs,
    ...(replay ? { replayPath: replay.path, replaySeed: replay.faultSeed } : {}),
  });
  const outputDir = resolve(options.outputDir ?? resolve(".mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/seed-" + effectiveSeed));
  mkdirSync(outputDir, { recursive: true });
  const faultControl = (result.controls as Record<string, unknown>).injectedFault;
  const auditFinding = (result.controls as Record<string, unknown>).auditFinding;
  const manifest = {
    ...result,
    campaignCodeFingerprint: campaignCodeFingerprint(),
    outputDirectory: outputDir,
    replay: replay ?? null,
  };
  writeFileSync(resolve(outputDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  writeFileSync(resolve(outputDir, "counterexample.json"), JSON.stringify({ seed: effectiveSeed, faultControl, auditFinding }, null, 2) + "\n");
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
    logger.info({ event: "campaign.started", seed: options.seed, runs: options.runs, replay: Boolean(options.replayPath) }, "campaign.started");
    const result = await runCampaign(options);
    logger.info(
      {
        event: "campaign.completed",
        seed: options.seed,
        runs: options.runs,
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
