/**
 * node/run.ts - Executor de linha de comando (CLI) do routing-lab.
 *
 * Executa benchmarks e testes de regressão de forma autônoma e determinística,
 * gravando manifestos e relatórios estruturados em '.mentor-saidas/routing-lab/<runId>/'.
 */

import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { executeLabRun } from "../core/runner";
import { BudgetExhaustedError, ExecutionCancelledError } from "../core/budget";
import { createLabRunEventPublisher, LabRunEventSinkError, toJsonNumber } from "../core/runEvents";
import { resolveExecutionConfiguration, type ExecutionConfigurationInput } from "../core/executionConfiguration";
import type { RecipeSnapshot } from "../core/recipe";
import { createSyntheticScenario, loadScenarioFromJson } from "./corpusAdapter";
import { loadRoadGraphFromJson } from "./snapshotAdapter";
import type { LabRunManifest } from "../core/manifest";
import type { ExportedRouteReference, OperationalAssumptions, RoutingEngineId, Scenario } from "../core/types";
import { changedTimeCostKeys, validateTimeCosts } from "../providers/timeCostSettings";
import type { FormulaDefinition } from "../formulas/definition";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { prepareLabRun } from "../providers/prepareLabRun";

export interface LabCliOptions extends ExecutionConfigurationInput {
  readonly runId?: string;
  readonly scenarioPath?: string;
  readonly scenario?: Scenario;
  readonly roadGraphPath?: string;
  readonly roadGraph?: RoadGraph | null;
  readonly recipeIds?: readonly string[];
  readonly customRecipes?: readonly RecipeSnapshot[];
  readonly formulaId?: string;
  readonly formula?: FormulaDefinition;
  readonly maxOperations?: number;
  readonly outputDir?: string;
  readonly seed?: number;
  readonly motor?: RoutingEngineId;
  readonly routingEngine?: RoutingEngineId;
  /** Nos com semaforo para o motor "local-time"; ausente, busca na Overpass pelo retangulo da malha. */
  readonly trafficSignals?: ReadonlySet<number>;
  readonly assumptions?: Partial<OperationalAssumptions>;
  readonly valhallaUrl?: string;
  readonly reference?: ExportedRouteReference;
}

export type LabRunEventFileWriter = (fd: number, bytes: Buffer, offset: number, length: number) => number;

const CLI_OPTION_KEYS = new Set([
  "runId",
  "scenarioPath",
  "scenario",
  "roadGraphPath",
  "roadGraph",
  "recipeIds",
  "customRecipes",
  "formulaId",
  "formula",
  "endpoints",
  "groupingConfig",
  "assumptions",
  "budget",
  "seed",
  "routingEngine",
  "captureDecisionTrace",
  "maxOperations",
  "outputDir",
  "motor",
  "trafficSignals",
  "valhallaUrl",
  "reference",
]);

export async function runLabCli(options: LabCliOptions = {}, writeEventBytes: LabRunEventFileWriter = (fd, bytes, offset, length) => writeSync(fd, bytes, offset, length)): Promise<LabRunManifest> {
  for (const key of Object.keys(options)) if (!CLI_OPTION_KEYS.has(key)) throw new Error(`Opção desconhecida: ${key}`);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const runId = options.runId ?? `cli_run_${timestamp}`;
  if (options.motor && options.routingEngine && options.motor !== options.routingEngine) throw new Error("Motores conflitantes.");
  if (options.maxOperations !== undefined && options.budget?.maxOperations !== undefined && options.maxOperations !== options.budget.maxOperations) throw new Error("Orçamentos conflitantes.");
  if (options.budget !== undefined && (!options.budget || typeof options.budget !== "object" || Array.isArray(options.budget))) throw new Error("Orçamento inválido.");
  const config = resolveExecutionConfiguration({
    recipeIds: options.recipeIds ?? (options.customRecipes?.length ? undefined : ["imported-order-individual", "nearest-neighbor-road-v1", "two-opt-directed-v1"]),
    customRecipes: options.customRecipes,
    formulaId: options.formulaId,
    formula: options.formula,
    endpoints: options.endpoints,
    groupingConfig: options.groupingConfig,
    assumptions: options.assumptions,
    budget: { ...options.budget, maxOperations: options.maxOperations ?? options.budget?.maxOperations },
    seed: options.seed,
    routingEngine: options.motor ?? options.routingEngine,
    captureDecisionTrace: options.captureDecisionTrace,
  });

  // 1. Cenário
  let scenario: Scenario;
  if (options.scenario) {
    scenario = options.scenario;
  } else if (options.scenarioPath) {
    if (!existsSync(options.scenarioPath)) {
      throw new Error(`Arquivo de cenário não encontrado: "${options.scenarioPath}"`);
    }
    scenario = loadScenarioFromJson(options.scenarioPath);
  } else {
    // Cenário sintético padrão de 15 pontos se não especificado
    scenario = createSyntheticScenario(15, { id: "default_cli_scenario", title: "Cenário Padrão CLI (15 pontos)" });
  }

  // 2. Malha viária (OSM)
  let roadGraph: RoadGraph | null = options.roadGraph ?? null;
  let fileTrafficSignals: ReadonlySet<number> | undefined;
  if (options.roadGraphPath) {
    if (!existsSync(options.roadGraphPath)) {
      throw new Error(`Arquivo de malha viária não encontrado: "${options.roadGraphPath}"`);
    }
    roadGraph = loadRoadGraphFromJson(options.roadGraphPath);
    // Malha em arquivo que traz os semaforos (TASK-BG-089, TASK-BG-088): o A* por tempo usa os do arquivo, sem Overpass.
    const ids = (JSON.parse(readFileSync(options.roadGraphPath, "utf8")) as { profile?: { trafficSignals?: { ids?: unknown } } }).profile?.trafficSignals?.ids;
    if (Array.isArray(ids)) fileTrafficSignals = new Set(ids.filter((id): id is number => typeof id === "number"));
  }

  const reference = options.reference !== undefined ? options.reference : scenario.referenceRoute;
  const { recipes: resolvedRecipes, formula, routingEngine: engine } = config;
  const outDir = options.outputDir ?? join(process.cwd(), ".mentor-saidas", "routing-lab", runId);
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

  const eventFd = openSync(join(outDir, "events.ndjson"), "w");
  let eventSinkFailed = false;
  let eventSinkCause: unknown;
  const publishEvent = createLabRunEventPublisher(runId, (event) => {
    if (eventSinkFailed) throw new LabRunEventSinkError("O diário de eventos não pôde continuar sendo gravado.", { cause: eventSinkCause });
    try {
      const bytes = Buffer.from(`${JSON.stringify(event)}\n`, "utf8");
      let offset = 0;
      while (offset < bytes.length) offset += writeEventBytes(eventFd, bytes, offset, bytes.length - offset);
    } catch (cause) {
      eventSinkFailed = true;
      eventSinkCause = cause;
      throw new LabRunEventSinkError("Falha ao gravar events.ndjson.", { cause });
    }
  });

  let manifest: LabRunManifest | undefined;
  let runError: unknown;
  let hasRunError = false;
  let summaryArtifactsMayExist = false;
  let terminalStatus: "complete" | "partial" | "cancelled" | "failed" | "budget-exhausted" = "failed";
  try {
    publishEvent({
      type: "run.started",
      data: {
        scenarioId: scenario.id,
        deliveryCount: scenario.deliveries.length,
        packageCount: scenario.deliveries.reduce((sum, delivery) => sum + delivery.packages.length, 0),
        engine,
        recipeIds: resolvedRecipes.map((recipe) => recipe.id),
        formulaId: formula.id,
        captureCoverage: ["valhalla-http", "ortools-http", "directed-matrix", "attempt-boundaries"],
        captureLimitations: ["overpass-http", "worker-events", "solver-internal-decisions"],
      },
    });

    let phaseStartedAt = Date.now();
    publishEvent({ type: "phase.started", data: { phase: "provider-preparation" } });
    const prepared = await prepareLabRun({
      scenario,
      roadGraph,
      configuration: config,
      reference,
      trafficSignals: options.trafficSignals ?? fileTrafficSignals,
      valhallaUrl: options.valhallaUrl,
      onEvent: publishEvent,
    });
    publishEvent({ type: "phase.completed", data: { phase: "provider-preparation", durationMs: Date.now() - phaseStartedAt } });
    scenario = prepared.scenario;
    prepared.anchorDiagnostics.forEach((message) => console.info(`[routing-lab/cli] ${message}`));
    if (prepared.trafficSignals?.source === "unavailable") console.warn(`[routing-lab/cli] A* por tempo sem semaforos: ${prepared.trafficSignals.error}`);
    if (engine === "local-time") {
      const changed = changedTimeCostKeys(config.assumptions.timeCosts);
      console.info(`[routing-lab/cli] A* por tempo: ${changed.length === 0 ? "custos padrao" : `${changed.length} custo(s) alterado(s): ${changed.join(", ")}`}.`);
    }
    const { roadProvider, walkingProvider, roadGraphFingerprint, timeProviderStats } = prepared;

    const effectiveAssumptions: Partial<OperationalAssumptions> = {
      ...config.assumptions,
      routingEngine: engine,
    };

    phaseStartedAt = Date.now();
    publishEvent({ type: "phase.started", data: { phase: "execution" } });
    manifest = await executeLabRun({
      runId,
      scenario,
      roadProvider,
      walkingProvider,
      roadGraphFingerprint,
      // Receitas que formam as próprias paradas escolhem âncoras na malha (TASK-BG-082).
      roadGraph,
      reference,
      recipes: resolvedRecipes,
      formula,
      assumptions: effectiveAssumptions,
      endpoints: config.endpoints,
      groupingConfig: config.groupingConfig,
      budget: config.budget,
      seed: config.seed,
      captureDecisionTrace: config.captureDecisionTrace,
      onEvent: publishEvent,
      onAttemptProgress: (progress) =>
        publishEvent({
          type: "attempt.started",
          data: { recipeId: progress.recipeId, index: progress.currentRecipeIndex, total: progress.totalRecipes, operationsUsed: progress.operationsUsed },
        }),
      onAttemptComplete: (attempt) =>
        publishEvent({
          type: "attempt.completed",
          data: {
            attemptId: attempt.attemptId,
            recipeId: attempt.recipeId,
            status: attempt.status,
            ...(attempt.validity ? { validity: attempt.validity } : {}),
            operationsUsed: attempt.operationsUsed,
            stepsUsed: attempt.stepsUsed,
            durationMs: attempt.durationMs,
            ...(attempt.metrics?.vehicleDistanceMeters !== undefined ? { vehicleDistanceMeters: toJsonNumber(attempt.metrics.vehicleDistanceMeters) } : {}),
            ...(attempt.metrics?.totalModeledTimeSeconds !== undefined ? { totalModeledTimeSeconds: toJsonNumber(attempt.metrics.totalModeledTimeSeconds) } : {}),
            ...(attempt.score !== undefined ? { score: toJsonNumber(attempt.score) } : {}),
          },
        }),
    });
    publishEvent({ type: "phase.completed", data: { phase: "execution", durationMs: Date.now() - phaseStartedAt } });
    if (timeProviderStats) console.info(`[routing-lab/cli] A* por tempo: ${timeProviderStats.preparedHits} pares do cache preparado, ${timeProviderStats.pairwiseSearches} buscas par a par.`);

    phaseStartedAt = Date.now();
    publishEvent({ type: "phase.started", data: { phase: "artifact-write" } });
    summaryArtifactsMayExist = true;
    writeFileSync(join(outDir, "summary.json"), JSON.stringify(manifest, null, 2), "utf8");

    const mdLines = [
      `# Relatório de Rodada de Laboratório: ${runId}`,
      "",
      `- **Cenário:** ${manifest.scenarioName} (${manifest.deliveryCount} entregas, ${manifest.packageCount} pacotes)`,
      `- **Fórmula:** ${manifest.formula.name} (${manifest.formula.unit})`,
      `- **Motor:** ${effectiveAssumptions.routingEngine ?? "local"}`,
      `- **Status:** ${manifest.status}`,
      `- **Duração Total:** ${manifest.totalDurationMs}ms (Preparação: ${manifest.commonPreparationMs}ms)`,
      "",
      "## Resultados por Receita",
      "",
      "| Receita | Status | Score | Distância (m) | Tempo (s) | Operações | Duração (ms) |",
      "|---|---|---|---|---|---|---|",
    ];

    for (const attempt of manifest.attempts) {
      const distance = attempt.metrics?.vehicleDistanceMeters != null ? attempt.metrics.vehicleDistanceMeters.toFixed(1) : "-";
      const time = attempt.metrics?.totalModeledTimeSeconds != null ? attempt.metrics.totalModeledTimeSeconds.toFixed(1) : "-";
      const score = attempt.score != null ? attempt.score.toFixed(1) : "-";
      mdLines.push(`| ${attempt.recipeName} | ${attempt.status} | ${score} | ${distance} | ${time} | ${attempt.operationsUsed} | ${attempt.durationMs}ms |`);
    }
    writeFileSync(join(outDir, "summary.md"), mdLines.join("\n") + "\n", "utf8");
    publishEvent({ type: "phase.completed", data: { phase: "artifact-write", durationMs: Date.now() - phaseStartedAt } });

    terminalStatus = manifest.status === "completed" ? "complete" : manifest.status === "cancelled" ? "cancelled" : manifest.status === "budget-exhausted" ? "budget-exhausted" : "failed";
  } catch (error) {
    hasRunError = true;
    runError = error;
    terminalStatus = eventSinkFailed
      ? "partial"
      : error instanceof ExecutionCancelledError || (error instanceof Error && error.name === "AbortError")
        ? "cancelled"
        : error instanceof BudgetExhaustedError
          ? "budget-exhausted"
          : "failed";
  }

  let finalizationError: unknown;
  try {
    if (!eventSinkFailed) {
      publishEvent({
        type: "run.terminal",
        data: {
          status: terminalStatus,
          ...(manifest ? { manifestStatus: manifest.status } : {}),
          ...(hasRunError && runError instanceof Error ? { errorClass: runError.name } : {}),
        },
      });
    }
  } catch (error) {
    finalizationError = error;
  }
  try {
    fsyncSync(eventFd);
  } catch (error) {
    finalizationError ??= error;
  }
  try {
    closeSync(eventFd);
  } catch (error) {
    finalizationError ??= error;
  }

  // A complete summary without a durable terminal event is contradictory evidence.
  // Remove files from this run if event persistence or finalization failed.
  if (summaryArtifactsMayExist && (hasRunError || finalizationError)) {
    for (const artifactPath of [join(outDir, "summary.json"), join(outDir, "summary.md")]) {
      try {
        unlinkSync(artifactPath);
      } catch (error) {
        if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) finalizationError ??= error;
      }
    }
  }

  if (hasRunError) throw runError;
  if (finalizationError) throw finalizationError;
  if (!manifest) throw new Error("A rodada terminou sem manifesto.");
  return manifest;
}

export function parseCliArgs(args: readonly string[]): LabCliOptions {
  const allowed = new Set([
    "--motor",
    "--scenario",
    "--road-graph",
    "--run-id",
    "--formula",
    "--max-ops",
    "--out-dir",
    "--top-speed",
    "--traffic-signal-penalty",
    "--maneuver-penalty",
    "--crossing-penalty",
    "--seed",
    "--recipes",
    "--time-costs",
  ]);
  const seen = new Set<string>();
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i],
      value = args[i + 1];
    if (!allowed.has(flag) || seen.has(flag) || value === undefined || value.startsWith("--") || !value.trim()) throw new Error(`Argumento inválido/duplicado/sem valor: ${flag}`);
    seen.add(flag);
    if (flag === "--motor" && !["local", "local-time", "valhalla"].includes(value)) throw new Error(`Motor desconhecido: ${value}`);
    if (["--max-ops", "--seed", "--top-speed", "--traffic-signal-penalty", "--maneuver-penalty", "--crossing-penalty"].includes(flag)) {
      const number = Number(value);
      if (
        !Number.isFinite(number) ||
        number < 0 ||
        (["--max-ops", "--seed"].includes(flag) && !Number.isSafeInteger(number)) ||
        (flag === "--seed" && number > 0xffffffff) ||
        (flag === "--top-speed" && number === 0)
      )
        throw new Error(`Número inválido: ${flag}`);
    }
  }
  const options: Record<string, unknown> = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--motor" && args[i + 1]) {
      const val = args[++i];
      if (val === "local" || val === "valhalla" || val === "local-time") {
        options.motor = val;
      }
    } else if (arg === "--seed") {
      options.seed = Number(args[++i]);
    } else if (arg === "--recipes") {
      options.recipeIds = args[++i].split(",");
    } else if (arg === "--scenario" && args[i + 1]) {
      options.scenarioPath = args[++i];
    } else if (arg === "--road-graph" && args[i + 1]) {
      options.roadGraphPath = args[++i];
    } else if (arg === "--run-id" && args[i + 1]) {
      options.runId = args[++i];
    } else if (arg === "--formula" && args[i + 1]) {
      options.formulaId = args[++i];
    } else if (arg === "--max-ops" && args[i + 1]) {
      options.maxOperations = Number(args[++i]);
    } else if (arg === "--out-dir" && args[i + 1]) {
      options.outputDir = args[++i];
    } else if (arg === "--top-speed" && args[i + 1]) {
      const val = Number(args[++i]);
      if (!options.assumptions) options.assumptions = {};
      const ass = options.assumptions as { valhallaAdvanced?: { auto?: Record<string, number>; pedestrian?: Record<string, number> } };
      if (!ass.valhallaAdvanced) ass.valhallaAdvanced = { auto: {}, pedestrian: {} };
      if (!ass.valhallaAdvanced.auto) ass.valhallaAdvanced.auto = {};
      ass.valhallaAdvanced.auto.top_speed = val;
    } else if (arg === "--traffic-signal-penalty" && args[i + 1]) {
      const val = Number(args[++i]);
      if (!options.assumptions) options.assumptions = {};
      const ass = options.assumptions as { valhallaAdvanced?: { auto?: Record<string, number>; pedestrian?: Record<string, number> } };
      if (!ass.valhallaAdvanced) ass.valhallaAdvanced = { auto: {}, pedestrian: {} };
      if (!ass.valhallaAdvanced.auto) ass.valhallaAdvanced.auto = {};
      ass.valhallaAdvanced.auto.traffic_signal_penalty = val;
    } else if (arg === "--maneuver-penalty" && args[i + 1]) {
      const val = Number(args[++i]);
      if (!options.assumptions) options.assumptions = {};
      const ass = options.assumptions as { valhallaAdvanced?: { auto?: Record<string, number>; pedestrian?: Record<string, number> } };
      if (!ass.valhallaAdvanced) ass.valhallaAdvanced = { auto: {}, pedestrian: {} };
      if (!ass.valhallaAdvanced.auto) ass.valhallaAdvanced.auto = {};
      ass.valhallaAdvanced.auto.maneuver_penalty = val;
    } else if (arg === "--time-costs" && args[i + 1]) {
      // Custos parciais do A* por tempo (TASK-RF-101), no formato das premissas da tela.
      const file = args[++i];
      let timeCosts: unknown;
      try {
        timeCosts = JSON.parse(readFileSync(file, "utf8"));
      } catch (error) {
        throw new Error(`--time-costs: não foi possível ler ${file} como JSON (${error instanceof Error ? error.message : String(error)})`);
      }
      validateTimeCosts(timeCosts);
      if (!options.assumptions) options.assumptions = {};
      (options.assumptions as { timeCosts?: unknown }).timeCosts = timeCosts;
    } else if (arg === "--crossing-penalty" && args[i + 1]) {
      const val = Number(args[++i]);
      if (!options.assumptions) options.assumptions = {};
      const ass = options.assumptions as { valhallaAdvanced?: { auto?: Record<string, number>; pedestrian?: Record<string, number> } };
      if (!ass.valhallaAdvanced) ass.valhallaAdvanced = { auto: {}, pedestrian: {} };
      if (!ass.valhallaAdvanced.pedestrian) ass.valhallaAdvanced.pedestrian = {};
      ass.valhallaAdvanced.pedestrian.crossing_penalty = val;
    }
  }
  return options as LabCliOptions;
}

// Execução direta via CLI se chamado como script principal
if (process.argv[1]?.endsWith("run.ts")) {
  void (async () => {
    try {
      const manifest = await runLabCli(parseCliArgs(process.argv.slice(2)));
      console.log(`Rodada ${manifest.runId} concluída com status: ${manifest.status}`);
      if (manifest.status === "failed") process.exitCode = 1;
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 2;
    }
  })();
}
