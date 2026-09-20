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
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { createSyntheticScenario, loadScenarioFromJson } from "./corpusAdapter";
import { computeRoadGraphFingerprint } from "./snapshotAdapter";
import type { LabRunManifest } from "../core/manifest";
import type { Scenario } from "../core/types";

import { SyntheticRoadProvider } from "../providers/syntheticRoadProvider";

export interface LabCliOptions {
  readonly runId?: string;
  readonly scenarioPath?: string;
  readonly scenario?: Scenario;
  readonly recipeIds?: readonly string[];
  readonly formulaId?: string;
  readonly maxOperations?: number;
  readonly outputDir?: string;
}

export async function runLabCli(options: LabCliOptions = {}): Promise<LabRunManifest> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const runId = options.runId ?? `cli_run_${timestamp}`;
  const registry = new LabRegistry();

  // 1. Cenário
  let scenario: Scenario;
  if (options.scenario) {
    scenario = options.scenario;
  } else if (options.scenarioPath && existsSync(options.scenarioPath)) {
    scenario = loadScenarioFromJson(options.scenarioPath);
  } else {
    // Cenário sintético padrão de 15 pontos se não especificado
    scenario = createSyntheticScenario(15, { id: "default_cli_scenario", title: "Cenário Padrão CLI (15 pontos)" });
  }

  // 2. Receitas
  const defaultRecipeIds = ["imported-order-individual", "nearest-neighbor-road-v1", "two-opt-directed-v1"];
  const targetRecipeIds = options.recipeIds ?? defaultRecipeIds;
  const recipes = targetRecipeIds.map((id) => registry.getRecipe(id)).filter((r): r is NonNullable<typeof r> => r !== undefined);

  if (recipes.length === 0) {
    throw new Error(`Nenhuma receita válida encontrada entre: ${targetRecipeIds.join(", ")}`);
  }

  // 3. Fórmula
  let formula = PRESET_MODELED_TIME;
  if (options.formulaId === "preset-vehicle-distance") {
    formula = PRESET_VEHICLE_DISTANCE;
  } else if (options.formulaId) {
    const found = registry.getFormula(options.formulaId);
    if (found) formula = found;
  }

  // 4. Provedor viário (usa provedor sintético/geodésico se nenhum grafo for fornecido)
  const roadProvider = new SyntheticRoadProvider();
  const roadGraphFingerprint = computeRoadGraphFingerprint(null);

  // 5. Execução
  const manifest = await executeLabRun({
    runId,
    scenario,
    roadProvider,
    roadGraphFingerprint,
    recipes,
    formula,
    budget: {
      maxOperations: options.maxOperations,
    },
    captureDecisionTrace: true,
  });

  // 6. Gravação de artefatos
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
