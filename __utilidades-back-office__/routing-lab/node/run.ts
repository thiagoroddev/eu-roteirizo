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
import type { LabRunManifest } from "../core/manifest";
import type { Scenario } from "../core/types";
import type { FormulaDefinition } from "../formulas/definition";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { LocalRoadProvider } from "../providers/localRoadProvider";
import { LocalWalkingProvider } from "../providers/localWalkingProvider";
import { SyntheticRoadProvider } from "../providers/syntheticRoadProvider";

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
  const roadProvider = roadGraph ? new LocalRoadProvider(roadGraph, { fallbackOnUnreachable: true }) : new SyntheticRoadProvider();
  const walkingProvider = roadGraph ? new LocalWalkingProvider(roadGraph, { fallbackOnUnreachable: true }) : new LocalWalkingProvider(null, { fallbackOnUnreachable: true });
  const roadGraphFingerprint = computeRoadGraphFingerprint(roadGraph);

  // 6. Execução
  const manifest = await executeLabRun({
    runId,
    scenario,
    roadProvider,
    walkingProvider,
    roadGraphFingerprint,
    recipes: resolvedRecipes,
    formula,
    budget: {
      maxOperations: options.maxOperations,
    },
    seed: options.seed,
    captureDecisionTrace: true,
  });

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

// Execução direta via CLI se chamado como script principal
if (process.argv[1]?.endsWith("run.ts")) {
  void runLabCli().then((m) => {
    console.log(`Rodada ${m.runId} concluída com status: ${m.status}`);
  });
}
