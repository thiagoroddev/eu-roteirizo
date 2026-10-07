/**
 * node/run.ts - Executor de linha de comando (CLI) do routing-lab.
 *
 * Executa benchmarks e testes de regressão de forma autônoma e determinística,
 * gravando manifestos e relatórios estruturados em '.mentor-saidas/routing-lab/<runId>/'.
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { executeLabRun } from "../core/runner";
import { LabRegistry } from "../core/registry";
import { cloneRecipe, type Recipe, type RecipeSnapshot } from "../core/recipe";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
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

export interface LabCliOptions {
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

export async function runLabCli(options: LabCliOptions = {}): Promise<LabRunManifest> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const runId = options.runId ?? `cli_run_${timestamp}`;
  const registry = new LabRegistry();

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

  // 3. Receitas
  const resolvedRecipes: Recipe[] = [];
  const seenIds = new Set<string>();

  if (options.customRecipes && options.customRecipes.length > 0) {
    for (const snapshot of options.customRecipes) {
      const templateId = snapshot.templateId ?? snapshot.id;
      let baseRecipe = registry.getRecipe(templateId) ?? registry.getRecipe(snapshot.id);
      if (!baseRecipe && snapshot.id.includes("-grouped")) {
        baseRecipe = registry.getRecipe(snapshot.id.replace(/-grouped$/, ""));
      }
      if (baseRecipe) {
        resolvedRecipes.push(
          cloneRecipe(baseRecipe, snapshot.id, {
            name: snapshot.name,
            description: snapshot.description,
            parameters: snapshot.parameters,
            objectiveFormula: snapshot.objectiveFormula,
            groupingMode: snapshot.groupingMode,
            stages: snapshot.stages,
          })
        );
        seenIds.add(snapshot.id);
      }
    }
  }

  const defaultRecipeIds = ["imported-order-individual", "nearest-neighbor-road-v1", "two-opt-directed-v1"];
  const targetRecipeIds = options.recipeIds ?? (options.customRecipes ? [] : defaultRecipeIds);

  for (const id of targetRecipeIds) {
    if (!seenIds.has(id)) {
      const r = registry.getRecipe(id);
      if (r) {
        resolvedRecipes.push(r);
        seenIds.add(id);
      }
    }
  }

  if (resolvedRecipes.length === 0) {
    throw new Error(`Nenhuma receita válida encontrada para execução.`);
  }

  // 4. Fórmula
  let formula: FormulaDefinition;
  if (options.formula) {
    formula = options.formula;
  } else if (options.formulaId === "preset-vehicle-distance") {
    formula = PRESET_VEHICLE_DISTANCE;
  } else if (options.formulaId) {
    const found = registry.getFormula(options.formulaId);
    formula = found ?? PRESET_MODELED_TIME;
  } else {
    formula = PRESET_MODELED_TIME;
  }

  // 5. Provedores viário e pedestre
  const engine: RoutingEngineId = options.motor ?? options.routingEngine ?? "local";
  let roadProvider: RoadRoutingProvider;
  let walkingProvider: WalkingRoutingProvider;
  let roadGraphFingerprint: string;
  let timeProviderStats: TimeAwareRoadProvider["stats"] | null = null;

  if (engine === "valhalla") {
    const valhallaClient = new ValhallaClient(options.valhallaUrl);
    const walkingSpeedMps =
      options.assumptions?.walkingSpeedMps !== undefined && Number.isFinite(options.assumptions.walkingSpeedMps) && options.assumptions.walkingSpeedMps > 0 ? options.assumptions.walkingSpeedMps : 1.0;
    const vRoad = new ValhallaRoadProvider(valhallaClient, {
      autoOptions: options.assumptions?.valhallaAdvanced?.auto,
      valhallaAdvanced: options.assumptions?.valhallaAdvanced,
    });
    const vWalk = new ValhallaWalkingProvider(valhallaClient, {
      walkingSpeedMps,
      pedestrianOptions: options.assumptions?.valhallaAdvanced?.pedestrian,
      valhallaAdvanced: options.assumptions?.valhallaAdvanced,
      // Cruzamentos da malha local viram travessias na calçada desenhada (TASK-BG-041)
      roadGraph,
    });
    const points = collectScenarioPoints(scenario);
    if (points.length > 0) {
      await vRoad.preparar(points);
      await vWalk.preparar(points);
    }
    roadProvider = vRoad;
    walkingProvider = vWalk;
    roadGraphFingerprint = "valhalla:local";
  } else {
    const vehicleSpeedKmH =
      options.assumptions?.vehicleSpeedKmH !== undefined && Number.isFinite(options.assumptions.vehicleSpeedKmH) && options.assumptions.vehicleSpeedKmH > 0
        ? options.assumptions.vehicleSpeedKmH
        : undefined;
    const walkingSpeedMps =
      options.assumptions?.walkingSpeedMps !== undefined && Number.isFinite(options.assumptions.walkingSpeedMps) && options.assumptions.walkingSpeedMps > 0
        ? options.assumptions.walkingSpeedMps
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
      const timeProvider = new TimeAwareRoadProvider(roadGraph, { fallbackOnUnreachable: true, vehicleSpeedKmH, signals });
      timeProvider.preparar(collectScenarioPoints(scenario));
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
    ...options.assumptions,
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
    budget: {
      maxOperations: options.maxOperations,
    },
    seed: options.seed,
    captureDecisionTrace: true,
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
  const options: Record<string, unknown> = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--motor" && args[i + 1]) {
      const val = args[++i];
      if (val === "local" || val === "valhalla" || val === "local-time") {
        options.motor = val;
      }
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
  const parsed = parseCliArgs(process.argv.slice(2));
  void runLabCli(parsed).then((m) => {
    console.log(`Rodada ${m.runId} concluída com status: ${m.status}`);
  });
}
