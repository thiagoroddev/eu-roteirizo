/**
 * node/run.ts - Executor de linha de comando (CLI) do routing-lab.
 *
 * Executa benchmarks e testes de regressão de forma autônoma e determinística,
 * gravando manifestos e relatórios estruturados em '.mentor-saidas/routing-lab/<runId>/'.
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { executeLabRun } from "../core/runner";
import { resolveExecutionConfiguration, type ExecutionConfigurationInput } from "../core/executionConfiguration";
import type { RecipeSnapshot } from "../core/recipe";
import { createSyntheticScenario, loadScenarioFromJson } from "./corpusAdapter";
import { computeRoadGraphFingerprint, loadRoadGraphFromJson } from "./snapshotAdapter";
import { collectScenarioPoints } from "../core/scenario";
import { assignVehicleAnchors } from "../core/vehicleAnchor";
import type { LabRunManifest } from "../core/manifest";
import type { OperationalAssumptions, RoutingEngineId, Scenario } from "../core/types";
import type { FormulaDefinition } from "../formulas/definition";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { LocalRoadProvider, type RoadRoutingProvider } from "../providers/localRoadProvider";
import { LocalWalkingProvider, type WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { SyntheticRoadProvider } from "../providers/syntheticRoadProvider";
import { ValhallaClient, ValhallaRoadProvider, ValhallaWalkingProvider } from "../providers/valhallaProvider";
import { TimeAwareRoadProvider } from "../providers/timeAwareRoadProvider";
import { fetchTrafficSignals } from "../providers/trafficSignals";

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
}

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
]);

export async function runLabCli(options: LabCliOptions = {}): Promise<LabRunManifest> {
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
  if (options.roadGraphPath) {
    if (!existsSync(options.roadGraphPath)) {
      throw new Error(`Arquivo de malha viária não encontrado: "${options.roadGraphPath}"`);
    }
    roadGraph = loadRoadGraphFromJson(options.roadGraphPath);
  }

  // 2.1 Âncora do veículo na via em frente a cada pino, pela regra do app e igual ao worker (TASK-BG-035)
  const anchored = assignVehicleAnchors(scenario, roadGraph);
  scenario = anchored.scenario;
  anchored.diagnostics.forEach((message) => console.info(`[routing-lab/cli] ${message}`));

  const { recipes: resolvedRecipes, formula, routingEngine: engine } = config;
  let roadProvider: RoadRoutingProvider;
  let walkingProvider: WalkingRoutingProvider;
  let roadGraphFingerprint: string;
  let timeProviderStats: TimeAwareRoadProvider["stats"] | null = null;

  if (engine === "valhalla") {
    const valhallaClient = new ValhallaClient(options.valhallaUrl);
    const walkingSpeedMps =
      config.assumptions?.walkingSpeedMps !== undefined && Number.isFinite(config.assumptions.walkingSpeedMps) && config.assumptions.walkingSpeedMps > 0 ? config.assumptions.walkingSpeedMps : 1.0;
    const vRoad = new ValhallaRoadProvider(valhallaClient, {
      autoOptions: config.assumptions?.valhallaAdvanced?.auto,
      valhallaAdvanced: config.assumptions?.valhallaAdvanced,
    });
    const vWalk = new ValhallaWalkingProvider(valhallaClient, {
      walkingSpeedMps,
      pedestrianOptions: config.assumptions?.valhallaAdvanced?.pedestrian,
      valhallaAdvanced: config.assumptions?.valhallaAdvanced,
      // Cruzamentos da malha local viram travessias na calçada desenhada (TASK-BG-041)
      roadGraph,
    });
    const points = collectScenarioPoints(scenario, config.endpoints);
    if (points.length > 0) {
      await vRoad.preparar(points);
      await vWalk.preparar(points);
    }
    roadProvider = vRoad;
    walkingProvider = vWalk;
    roadGraphFingerprint = "valhalla:local";
  } else {
    const vehicleSpeedKmH =
      config.assumptions?.vehicleSpeedKmH !== undefined && Number.isFinite(config.assumptions.vehicleSpeedKmH) && config.assumptions.vehicleSpeedKmH > 0
        ? config.assumptions.vehicleSpeedKmH
        : undefined;
    const walkingSpeedMps =
      config.assumptions?.walkingSpeedMps !== undefined && Number.isFinite(config.assumptions.walkingSpeedMps) && config.assumptions.walkingSpeedMps > 0
        ? config.assumptions.walkingSpeedMps
        : undefined;

    if (engine === "local-time" && roadGraph) {
      // A* por tempo (TASK-SPIKE-006).
      let signals = options.trafficSignals;
      if (!signals) {
        const lats = [...roadGraph.coords.values()].map((c) => c.lat);
        const lngs = [...roadGraph.coords.values()].map((c) => c.lng);
        const fetched = await fetchTrafficSignals({ south: Math.min(...lats), west: Math.min(...lngs), north: Math.max(...lats), east: Math.max(...lngs) });
        if (fetched.source === "unavailable") console.warn(`[routing-lab/cli] A* por tempo sem semaforos: ${fetched.error}`);
        signals = fetched.ids;
      }
      const timeProvider = new TimeAwareRoadProvider(roadGraph, { fallbackOnUnreachable: true, signals });
      timeProvider.preparar(collectScenarioPoints(scenario, config.endpoints));
      roadProvider = timeProvider;
      timeProviderStats = timeProvider.stats;
    } else {
      roadProvider = roadGraph ? new LocalRoadProvider(roadGraph, { fallbackOnUnreachable: true, vehicleSpeedKmH }) : new SyntheticRoadProvider({ vehicleSpeedKmH });
    }
    walkingProvider = new LocalWalkingProvider(roadGraph ? roadGraph : null, {
      fallbackOnUnreachable: true,
      walkingSpeedMps,
    });
    roadGraphFingerprint = `${computeRoadGraphFingerprint(roadGraph)}${engine === "local-time" && roadGraph ? ":time" : ""}`;
  }

  const effectiveAssumptions: Partial<OperationalAssumptions> = {
    ...config.assumptions,
    routingEngine: engine,
  };

  // 6. Execução
  const manifest = await executeLabRun({
    runId,
    scenario,
    roadProvider,
    walkingProvider,
    roadGraphFingerprint,
    recipes: resolvedRecipes,
    formula,
    assumptions: effectiveAssumptions,
    endpoints: config.endpoints,
    groupingConfig: config.groupingConfig,
    budget: config.budget,
    seed: config.seed,
    captureDecisionTrace: config.captureDecisionTrace,
  });
  if (timeProviderStats) console.info(`[routing-lab/cli] A* por tempo: ${timeProviderStats.preparedHits} pares do cache preparado, ${timeProviderStats.pairwiseSearches} buscas par a par.`);

  // 7. Gravação de artefatos
  const outDir = options.outputDir ?? join(process.cwd(), ".mentor-saidas", "routing-lab", runId);
  if (!existsSync(outDir)) {
    mkdirSync(outDir, { recursive: true });
  }

  writeFileSync(join(outDir, "summary.json"), JSON.stringify(manifest, null, 2), "utf8");

  // Relatório formatado em Markdown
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

  for (const a of manifest.attempts) {
    const dist = a.metrics && a.metrics.vehicleDistanceMeters != null ? a.metrics.vehicleDistanceMeters.toFixed(1) : "-";
    const time = a.metrics && a.metrics.totalModeledTimeSeconds != null ? a.metrics.totalModeledTimeSeconds.toFixed(1) : "-";
    const score = a.score != null ? a.score.toFixed(1) : "-";
    mdLines.push(`| ${a.recipeName} | ${a.status} | ${score} | ${dist} | ${time} | ${a.operationsUsed} | ${a.durationMs}ms |`);
  }

  writeFileSync(join(outDir, "summary.md"), mdLines.join("\n") + "\n", "utf8");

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
