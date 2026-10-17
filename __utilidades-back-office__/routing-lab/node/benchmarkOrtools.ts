/**
 * node/benchmarkOrtools.ts - Harness CLI e gerador de benchmark comparativo OR-Tools.
 *
 * Executa rodadas comparativas controladas entre heurísticas clássicas locais
 * (Nearest Neighbor, Cheapest Insertion, Relocate) e a metaheurística Google OR-Tools
 * (Individual e Paradas Agrupadas), variando métrica objetivo (duração vs distância)
 * e limites de tempo computacional (ex.: 2s, 5s, 10s).
 *
 * Princípios Metodológicos:
 * 1. Protocolo comum rigoroso: mesmo cenário, matriz viária dirigida, âncoras e fórmula de avaliação.
 * 2. Isolamento estrito de tempos: separa o tempo de cálculo da matriz viária (matrixBuildMs)
 *    do tempo de busca combinatória do solver (solveDurationMs) e do overhead da receita (executionDurationMs).
 * 3. Discriminação de status: status ROUTING_SUCCESS reportado como solução viável, sem rotular
 *    viabilidade heurística como garantia matemática de ótimo global.
 * 4. Exportação estruturada: gera .mentor-saidas/benchmark-ortools/resultado.json e resumo.md.
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { executeLabRun } from "../core/runner";
import { LabRegistry } from "../core/registry";
import { cloneRecipe, type Recipe, type RecipeSnapshot } from "../core/recipe";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { createSyntheticScenario, loadScenarioFromJson } from "./corpusAdapter";
import { computeRoadGraphFingerprint, loadRoadGraphFromJson } from "./snapshotAdapter";
import { assignVehicleAnchors } from "../core/vehicleAnchor";
import { collectScenarioPoints } from "../core/scenario";
import type { LabAttemptStatus } from "../core/manifest";
import type { LabRunManifest } from "../core/manifest";
import type { LabRunEventPayload, MatrixRowSnapshot } from "../core/runEvents";
import type { RoutingEngineId, Scenario } from "../core/types";
import type { FormulaDefinition } from "../formulas/definition";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { LocalRoadProvider, type RoadRoutingProvider } from "../providers/localRoadProvider";
import { LocalWalkingProvider, type WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { SyntheticRoadProvider } from "../providers/syntheticRoadProvider";
import { TimeAwareRoadProvider } from "../providers/timeAwareRoadProvider";
import { ValhallaClient, ValhallaRoadProvider, ValhallaWalkingProvider } from "../providers/valhallaProvider";
import { checkOrtoolsServiceHealth, DEFAULT_ORTOOLS_SERVICE_URL } from "../providers/ortoolsClient";
import { runOrtoolsIndividual, runOrtoolsGrouped, type OrtoolsRecipeParameters } from "../algorithms/ortoolsRecipe";

export interface BenchmarkOptions {
  readonly runId?: string;
  readonly scenarioPath?: string;
  readonly scenario?: Scenario;
  readonly roadGraphPath?: string;
  readonly roadGraph?: RoadGraph | null;
  readonly motor?: RoutingEngineId;
  readonly formulaId?: string;
  readonly formula?: FormulaDefinition;
  readonly serviceBaseUrl?: string;
  readonly syntheticPointCount?: number;
  readonly timeLimitsSec?: readonly number[];
  readonly costMetrics?: readonly ("duration" | "distance")[];
  readonly includeIndividual?: boolean;
  readonly includeGrouped?: boolean;
  readonly customRecipes?: readonly RecipeSnapshot[];
  readonly outputDir?: string;
  readonly quiet?: boolean;
}

export interface BenchmarkAttemptSummary {
  readonly recipeId: string;
  readonly recipeName: string;
  readonly category: "baseline" | "ortools";
  readonly groupingMode: "individual" | "grouped";
  readonly costMetric?: "duration" | "distance";
  readonly timeLimitSec?: number;
  readonly status: LabAttemptStatus;
  readonly score: number | null;
  readonly vehicleDistanceMeters: number | null;
  readonly vehicleTravelSeconds: number | null;
  readonly walkingDistanceMeters: number | null;
  readonly walkingSeconds: number | null;
  readonly totalModeledTimeSeconds: number | null;
  readonly operationsUsed: number;
  readonly executionDurationMs: number;
  readonly solveDurationMs: number | null;
  readonly solverStatus: string;
  readonly isViable: boolean;
  readonly deltaScorePercentVsBestBaseline: number | null;
  readonly deltaDistancePercentVsBestBaseline: number | null;
  readonly deltaDurationPercentVsBestBaseline: number | null;
  readonly diagnostics: readonly string[];
}

export interface BenchmarkRunSummary {
  readonly runId: string;
  readonly generatedAt: string;
  readonly scenarioName: string;
  readonly deliveryCount: number;
  readonly packageCount: number;
  readonly motor: string;
  readonly formulaName: string;
  readonly formulaUnit: string;
  /** Soma dos tempos medidos entre matrix.started e matrix.completed. */
  readonly matrixBuildMs: number;
  readonly matrixDurationsMs: Readonly<Partial<Record<"deliveries" | "stops", number>>>;
  /** Preparação comum integral do runner; inclui trabalho além da matriz. */
  readonly commonPreparationMs: number;
  readonly serviceBaseUrl: string;
  readonly solverHealth: {
    readonly available: boolean;
    readonly version?: string;
    readonly error?: string;
  };
  readonly attempts: readonly BenchmarkAttemptSummary[];
  readonly bestBaselineIndividual?: BenchmarkAttemptSummary;
  readonly bestBaselineGrouped?: BenchmarkAttemptSummary;
  readonly bestOrtoolsIndividual?: BenchmarkAttemptSummary;
  readonly bestOrtoolsGrouped?: BenchmarkAttemptSummary;
}

export interface BenchmarkResult {
  readonly summary: BenchmarkRunSummary;
  readonly manifest: LabRunManifest;
  readonly matrices: readonly BenchmarkMatrixCapture[];
  readonly jsonReportPath: string;
  readonly mdReportPath: string;
}

export interface BenchmarkMatrixCapture {
  readonly matrixId: "deliveries" | "stops";
  readonly durationMs: number | null;
  readonly rows: readonly MatrixRowSnapshot[];
}

const DEFAULT_SCENARIOS = [
  "__utilidades-back-office__/romaneios/06-07-26/dadas/2026-07-06-V6CY-IPANEMA.json",
  "__utilidades-back-office__/romaneios/25-09-26/2026-09-25-9D6V-IPANEMA.json",
  "__utilidades-back-office__/romaneios/29-09-26/2026-09-29-ES9Q-IPANEMA.json",
];

/**
 * Extrai o tempo isolado do solver OR-Tools dos diagnósticos da tentativa.
 */
export function extractSolverDurationMs(diagnostics: readonly string[]): number | null {
  for (const diag of diagnostics) {
    const match = diag.match(/Tempo de resolução \(solver\):\s*(\d+)\s*ms/);
    if (match) {
      return Number(match[1]);
    }
  }
  return null;
}

/**
 * Classifica e discrimina o status reportado pelo solver ou algoritmo local.
 */
export function classifySolverStatus(recipeId: string, status: string, diagnostics: readonly string[], validity?: string): { solverStatus: string; isViable: boolean } {
  const isOrtools = recipeId.includes("ortools");

  if (!isOrtools) {
    const isBaselineViable = status === "completed" && (validity === undefined || validity === "valid");
    return {
      solverStatus: isBaselineViable ? "HEURÍSTICA LOCAL" : "FALHA / INCOMPLETO",
      isViable: isBaselineViable,
    };
  }

  const allText = diagnostics.join(" ");

  if (allText.includes("TIMEOUT") || allText.includes("ROUTING_FAIL_TIMEOUT")) {
    return {
      solverStatus: "TIMEOUT (ROUTING_FAIL_TIMEOUT)",
      isViable: false,
    };
  }

  if (allText.includes("inacessível") || allText.includes("offline") || allText.includes("falhou") || allText.includes("FAILED") || allText.includes("SERVICE_UNAVAILABLE")) {
    return {
      solverStatus: "FALHA / SERVIÇO INDISPONÍVEL",
      isViable: false,
    };
  }

  if (allText.includes("ROUTING_SUCCESS") && status === "completed" && (validity === undefined || validity === "valid")) {
    return {
      solverStatus: "VIÁVEL (ROUTING_SUCCESS)",
      isViable: true,
    };
  }

  const isViable = status === "completed" && (validity === undefined || validity === "valid");
  return {
    solverStatus: isViable ? "VIÁVEL (OR-Tools)" : `NÃO VIÁVEL (${validity ?? status})`,
    isViable,
  };
}

/**
 * Formata o resumo do benchmark em Markdown analítico e discriminatório.
 */
export function formatBenchmarkMarkdown(summary: BenchmarkRunSummary): string {
  const lines: string[] = [
    `# Relatório de Benchmark Comparativo: Google OR-Tools vs Heurísticas`,
    "",
    `- **ID da Rodada:** \`${summary.runId}\``,
    `- **Gerado em:** ${summary.generatedAt}`,
    `- **Cenário:** ${summary.scenarioName} (${summary.deliveryCount} entregas, ${summary.packageCount} pacotes)`,
    `- **Motor de Rotas:** \`${summary.motor}\``,
    `- **Fórmula da Bancada (Juiz Comum):** ${summary.formulaName} (${summary.formulaUnit})`,
    `- **Tempo medido das matrizes viárias:** **${summary.matrixBuildMs} ms** (soma de matrix.started/completed)`,
    `- **Preparação comum integral:** **${summary.commonPreparationMs} ms** (inclui etapas além da matriz)`,
    ...Object.entries(summary.matrixDurationsMs).map(([id, duration]) => `- **Matriz ${id}:** ${duration} ms`),
    `- **Servidor OR-Tools:** ${summary.serviceBaseUrl} (${summary.solverHealth.available ? `Online · v${summary.solverHealth.version ?? "desconhecida"}` : `Offline/Indisponível: ${summary.solverHealth.error ?? "sem resposta"}`})`,
    "",
    "## 1 · Isolamento Metodológico e Garantia de Solução",
    "",
    "> [!IMPORTANT]",
    "> **Isolamento de Tempos Computacionais:**",
    "> - **Tempo da matriz:** intervalo medido pelos eventos `matrix.started` e `matrix.completed`; a matriz dirigida é compartilhada pelas receitas da rodada.",
    "> - **Preparação comum (`commonPreparationMs`):** inclui a construção das matrizes e demais preparação, como agrupamento; não deve ser chamada de tempo da matriz.",
    "> - **Tempo do Solver (solveDurationMs):** Tempo de processamento interno da biblioteca C++ OR-Tools, medido no processo Python e isolado de latência de IPC ou overhead de preparação.",
    "> - **Duração Total da Receita (executionDurationMs):** Tempo total consumido no ciclo de vida da receita pelo runner.",
    "",
    "> [!NOTE]",
    "> **Discriminação de Status Heurístico vs Ótimo Global:**",
    "> O status `ROUTING_SUCCESS` gerado pelo Google OR-Tools atesta que uma **solução viável** (respeitando todas as restrições de trânsito e fluxo) foi alcançada pelo algoritmo Guided Local Search dentro do orçamento de tempo concedido. **Não equivale a uma prova matemática de ótimo global** (que exigiria Branch-and-Cut exaustivo). A qualidade relativa é aferida de forma neutra e uniforme pelo score da bancada.",
    "",
    "## 2 · Tabela Comparativa de Resultados",
    "",
    "| Receita | Categoria | Métrica Solver | Limite | Status | Score | Dist. Veículo (m) | Tempo Veículo (s) | Tempo a Pé (s) | Solver (ms) | Total (ms) | Δ Score vs Base |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
  ];

  for (const a of summary.attempts) {
    const metricLabel = a.costMetric ? (a.costMetric === "duration" ? "Duração" : "Distância") : "-";
    const limitLabel = a.timeLimitSec ? `${a.timeLimitSec}s` : "-";
    const scoreStr = a.score != null ? a.score.toFixed(1) : "-";
    const distStr = a.vehicleDistanceMeters != null ? Math.round(a.vehicleDistanceMeters).toString() : "-";
    const timeVehStr = a.vehicleTravelSeconds != null ? Math.round(a.vehicleTravelSeconds).toString() : "-";
    const timeWalkStr = a.walkingSeconds != null ? Math.round(a.walkingSeconds).toString() : "-";
    const solveMsStr = a.solveDurationMs != null ? `${a.solveDurationMs} ms` : "-";
    const execMsStr = `${a.executionDurationMs} ms`;

    let deltaStr = "-";
    if (a.deltaScorePercentVsBestBaseline != null) {
      const sign = a.deltaScorePercentVsBestBaseline <= 0 ? "" : "+";
      const bold = a.deltaScorePercentVsBestBaseline < 0 ? "**" : "";
      deltaStr = `${bold}${sign}${a.deltaScorePercentVsBestBaseline.toFixed(1)}%${bold}`;
    }

    lines.push(
      `| ${a.recipeName} | ${a.category} (${a.groupingMode}) | ${metricLabel} | ${limitLabel} | ${a.solverStatus} | ${scoreStr} | ${distStr} | ${timeVehStr} | ${timeWalkStr} | ${solveMsStr} | ${execMsStr} | ${deltaStr} |`
    );
  }

  lines.push("");
  lines.push("## 3 · Destaques Comparativos e Conclusões");
  lines.push("");

  // Destaques Individual
  if (summary.bestBaselineIndividual && summary.bestOrtoolsIndividual) {
    const base = summary.bestBaselineIndividual;
    const ort = summary.bestOrtoolsIndividual;
    const scoreDelta = ort.deltaScorePercentVsBestBaseline != null ? `${ort.deltaScorePercentVsBestBaseline.toFixed(1)}%` : "N/A";
    const distDelta = ort.deltaDistancePercentVsBestBaseline != null ? `${ort.deltaDistancePercentVsBestBaseline.toFixed(1)}%` : "N/A";
    lines.push(`### Modalidade Individual (Entregas Independentes)`);
    lines.push(`- **Melhor Baseline:** \`${base.recipeName}\` (Score: ${base.score?.toFixed(1) ?? "-"}, Distância: ${Math.round(base.vehicleDistanceMeters ?? 0)} m)`);
    lines.push(
      `- **Melhor OR-Tools:** \`${ort.recipeName}\` (Score: ${ort.score?.toFixed(1) ?? "-"}, Distância: ${Math.round(ort.vehicleDistanceMeters ?? 0)} m, Solver: ${ort.solveDurationMs ?? "-"} ms)`
    );
    lines.push(`- **Impacto no Score:** ${scoreDelta} | **Impacto na Distância:** ${distDelta}`);
    lines.push("");
  }

  // Destaques Agrupado
  if (summary.bestBaselineGrouped && summary.bestOrtoolsGrouped) {
    const base = summary.bestBaselineGrouped;
    const ort = summary.bestOrtoolsGrouped;
    const scoreDelta = ort.deltaScorePercentVsBestBaseline != null ? `${ort.deltaScorePercentVsBestBaseline.toFixed(1)}%` : "N/A";
    const distDelta = ort.deltaDistancePercentVsBestBaseline != null ? `${ort.deltaDistancePercentVsBestBaseline.toFixed(1)}%` : "N/A";
    lines.push(`### Modalidade Paradas Agrupadas`);
    lines.push(`- **Melhor Baseline:** \`${base.recipeName}\` (Score: ${base.score?.toFixed(1) ?? "-"}, Distância: ${Math.round(base.vehicleDistanceMeters ?? 0)} m)`);
    lines.push(
      `- **Melhor OR-Tools:** \`${ort.recipeName}\` (Score: ${ort.score?.toFixed(1) ?? "-"}, Distância: ${Math.round(ort.vehicleDistanceMeters ?? 0)} m, Solver: ${ort.solveDurationMs ?? "-"} ms)`
    );
    lines.push(`- **Impacto no Score:** ${scoreDelta} | **Impacto na Distância:** ${distDelta}`);
    lines.push("");
  }

  lines.push("---");
  lines.push(`*Gerado automaticamente pelo harness CLI do routing-lab (\`benchmarkOrtools.ts\`)*`);

  return lines.join("\n") + "\n";
}

/**
 * Executa o benchmark completo comparativo do OR-Tools.
 */
export async function runOrtoolsBenchmark(options: BenchmarkOptions = {}): Promise<BenchmarkResult> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const runId = options.runId ?? `benchmark_ortools_${timestamp}`;
  const registry = new LabRegistry();
  const serviceBaseUrl = options.serviceBaseUrl ?? process.env.ORTOOLS_SERVICE_URL ?? DEFAULT_ORTOOLS_SERVICE_URL;

  // 1. Verificação de Saúde do Servidor OR-Tools
  const health = await checkOrtoolsServiceHealth(serviceBaseUrl, 1500);
  if (!options.quiet) {
    if (health.available) {
      console.info(`[benchmarkOrtools] Servidor OR-Tools conectado: ${serviceBaseUrl} (v${health.version ?? "desconhecida"})`);
    } else {
      console.warn(`[benchmarkOrtools] AVISO: Servidor OR-Tools inacessível em ${serviceBaseUrl}: ${health.error ?? "desconectado"}`);
    }
  }

  // 2. Resolução do Cenário
  let scenario: Scenario;
  if (options.scenario) {
    scenario = options.scenario;
  } else if (options.scenarioPath) {
    if (!existsSync(options.scenarioPath)) {
      throw new Error(`Cenário não encontrado: "${options.scenarioPath}"`);
    }
    scenario = loadScenarioFromJson(options.scenarioPath);
  } else if (options.syntheticPointCount) {
    scenario = createSyntheticScenario(options.syntheticPointCount, {
      id: `synthetic_${options.syntheticPointCount}`,
      title: `Cenário Sintético (${options.syntheticPointCount} entregas)`,
    });
  } else {
    // Procura por um dos romaneios padrão ou recai para sintético
    let defaultScenario: Scenario | undefined;
    for (const cand of DEFAULT_SCENARIOS) {
      const fullPath = resolve(process.cwd(), cand);
      if (existsSync(fullPath)) {
        defaultScenario = loadScenarioFromJson(fullPath);
        break;
      }
    }
    scenario =
      defaultScenario ??
      createSyntheticScenario(15, {
        id: "default_benchmark_synthetic_15",
        title: "Cenário Sintético Benchmark (15 entregas)",
      });
  }

  // 3. Resolução da Malha Viária
  let roadGraph: RoadGraph | null = options.roadGraph ?? null;
  if (!roadGraph && options.roadGraphPath) {
    if (existsSync(options.roadGraphPath)) {
      roadGraph = loadRoadGraphFromJson(options.roadGraphPath);
    }
  }

  // 3.1 Projeção e Âncoras Veiculares
  const anchored = assignVehicleAnchors(scenario, roadGraph);
  scenario = anchored.scenario;

  // 4. Provedores
  const engine: RoutingEngineId = options.motor ?? "local";
  let roadProvider: RoadRoutingProvider;
  let walkingProvider: WalkingRoutingProvider;
  let roadGraphFingerprint: string;

  if (engine === "valhalla") {
    const valhallaClient = new ValhallaClient();
    const vRoad = new ValhallaRoadProvider(valhallaClient);
    const vWalk = new ValhallaWalkingProvider(valhallaClient, { roadGraph });
    const points = collectScenarioPoints(scenario);
    if (points.length > 0) {
      await vRoad.preparar(points);
      await vWalk.preparar(points);
    }
    roadProvider = vRoad;
    walkingProvider = vWalk;
    roadGraphFingerprint = "valhalla:local";
  } else if (engine === "local-time" && roadGraph) {
    const timeProvider = new TimeAwareRoadProvider(roadGraph, { fallbackOnUnreachable: true });
    timeProvider.preparar(collectScenarioPoints(scenario));
    roadProvider = timeProvider;
    walkingProvider = new LocalWalkingProvider(roadGraph, { fallbackOnUnreachable: true });
    roadGraphFingerprint = `${computeRoadGraphFingerprint(roadGraph)}:time`;
  } else {
    roadProvider = roadGraph ? new LocalRoadProvider(roadGraph, { fallbackOnUnreachable: true }) : new SyntheticRoadProvider();
    walkingProvider = new LocalWalkingProvider(roadGraph ? roadGraph : null, { fallbackOnUnreachable: true });
    roadGraphFingerprint = computeRoadGraphFingerprint(roadGraph);
  }

  // 5. Fórmula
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

  // 6. Composição das Receitas a Competir
  const recipesToRun: Recipe[] = [];

  const includeIndividual = options.includeIndividual ?? true;
  const includeGrouped = options.includeGrouped ?? true;
  const timeLimits = options.timeLimitsSec && options.timeLimitsSec.length > 0 ? options.timeLimitsSec : [5];
  const costMetrics = options.costMetrics && options.costMetrics.length > 0 ? options.costMetrics : (["duration", "distance"] as const);

  // Baselines Individuais
  if (includeIndividual) {
    const baselineIndIds = ["nearest-neighbor-road-v1", "cheapest-insertion-road-v1", "relocate-v1"];
    for (const id of baselineIndIds) {
      const r = registry.getRecipe(id);
      if (r) recipesToRun.push(r);
    }
  }

  // Baselines Agrupados
  if (includeGrouped) {
    const baselineGrpIds = ["nearest-neighbor-grouped-v1", "cheapest-insertion-grouped-v1", "relocate-grouped-v1"];
    for (const id of baselineGrpIds) {
      const r = registry.getRecipe(id);
      if (r) recipesToRun.push(r);
    }
  }

  // Receitas Base OR-Tools do Registry
  const baseOrtoolsInd = registry.getRecipe("ortools-individual-v1");
  const baseOrtoolsGrp = registry.getRecipe("ortools-grouped-v1");

  // Variações OR-Tools Individual
  if (includeIndividual && baseOrtoolsInd) {
    for (const timeLimitSec of timeLimits) {
      for (const costMetric of costMetrics) {
        const variantId = `ortools-ind-${costMetric}-${timeLimitSec}s`;
        const metricName = costMetric === "duration" ? "Tempo" : "Distância";
        const variantName = `OR-Tools Ind (${metricName} ${timeLimitSec}s)`;
        const params: OrtoolsRecipeParameters = {
          costMetric,
          timeLimitSec,
          serviceBaseUrl,
          firstSolutionStrategy: "PATH_CHEAPEST_ARC",
          localSearchMetaheuristic: "GUIDED_LOCAL_SEARCH",
        };

        const cloned = cloneRecipe(baseOrtoolsInd, variantId, {
          name: variantName,
          description: `OR-Tools individual otimizando ${costMetric} com limite de ${timeLimitSec}s`,
          parameters: params as unknown as Record<string, unknown>,
          execute: (ctx) => runOrtoolsIndividual(ctx, params),
        });
        recipesToRun.push(cloned);
      }
    }
  }

  // Variações OR-Tools Agrupado
  if (includeGrouped && baseOrtoolsGrp) {
    for (const timeLimitSec of timeLimits) {
      for (const costMetric of costMetrics) {
        const variantId = `ortools-grp-${costMetric}-${timeLimitSec}s`;
        const metricName = costMetric === "duration" ? "Tempo" : "Distância";
        const variantName = `OR-Tools Grp (${metricName} ${timeLimitSec}s)`;
        const params: OrtoolsRecipeParameters = {
          costMetric,
          timeLimitSec,
          serviceBaseUrl,
          firstSolutionStrategy: "PATH_CHEAPEST_ARC",
          localSearchMetaheuristic: "GUIDED_LOCAL_SEARCH",
        };

        const cloned = cloneRecipe(baseOrtoolsGrp, variantId, {
          name: variantName,
          description: `OR-Tools agrupado otimizando ${costMetric} com limite de ${timeLimitSec}s`,
          groupingMode: "adapted",
          parameters: params as unknown as Record<string, unknown>,
          execute: (ctx) => runOrtoolsGrouped(ctx, params),
        });
        recipesToRun.push(cloned);
      }
    }
  }

  // Receitas customizadas adicionais passadas pelo chamador
  if (options.customRecipes) {
    for (const snap of options.customRecipes) {
      const base = registry.getRecipe(snap.templateId ?? snap.id);
      if (base) {
        recipesToRun.push(
          cloneRecipe(base, snap.id, {
            name: snap.name,
            parameters: snap.parameters,
          })
        );
      }
    }
  }

  if (!options.quiet) {
    console.info(`[benchmarkOrtools] Executando rodada "${runId}" com ${recipesToRun.length} receitas...`);
  }

  // 7. Execução do Runner da Bancada
  const matrixCaptures = new Map<string, { startedAt?: number; durationMs: number | null; rows: MatrixRowSnapshot[] }>();
  const manifest = await executeLabRun({
    runId,
    scenario,
    roadProvider,
    walkingProvider,
    roadGraphFingerprint,
    recipes: recipesToRun,
    formula,
    assumptions: { routingEngine: engine },
    captureDecisionTrace: false,
    onEvent: (event: LabRunEventPayload) => {
      if (event.type === "matrix.started") {
        matrixCaptures.set(event.data.matrixId, { startedAt: performance.now(), durationMs: null, rows: [] });
      } else if (event.type === "matrix.row") {
        matrixCaptures.get(event.data.matrixId)?.rows.push(event.data.row);
      } else if (event.type === "matrix.completed") {
        const capture = matrixCaptures.get(event.data.matrixId);
        if (capture?.startedAt !== undefined) capture.durationMs = Math.max(0, performance.now() - capture.startedAt);
      }
    },
  });

  const matrices: BenchmarkMatrixCapture[] = [...matrixCaptures].map(([matrixId, capture]) => ({
    matrixId: matrixId as "deliveries" | "stops",
    durationMs: capture.durationMs,
    rows: capture.rows,
  }));
  const matrixDurationsMs = Object.fromEntries(
    matrices.filter((matrix): matrix is BenchmarkMatrixCapture & { durationMs: number } => matrix.durationMs !== null).map((matrix) => [matrix.matrixId, matrix.durationMs])
  ) as Partial<Record<"deliveries" | "stops", number>>;
  const matrixBuildMs = Object.values(matrixDurationsMs).reduce((total, duration) => total + duration, 0);

  // 8. Processamento dos Resultados e Discriminação
  const parsedAttempts: BenchmarkAttemptSummary[] = [];

  for (const attempt of manifest.attempts) {
    const isOrtools = attempt.recipeId.includes("ortools");
    const isGrouped = attempt.recipeId.includes("grouped") || attempt.recipeId.includes("grp");
    const groupingMode: "individual" | "grouped" = isGrouped ? "grouped" : "individual";
    const category: "baseline" | "ortools" = isOrtools ? "ortools" : "baseline";

    // Extração de parâmetros
    let costMetric: "duration" | "distance" | undefined;
    let timeLimitSec: number | undefined;

    if (attempt.recipeId.includes("duration")) costMetric = "duration";
    else if (attempt.recipeId.includes("distance")) costMetric = "distance";

    const timeMatch = attempt.recipeId.match(/(\d+)s/);
    if (timeMatch) timeLimitSec = Number(timeMatch[1]);

    const solveDurationMs = extractSolverDurationMs(attempt.diagnostics ?? []);
    // A falha da receita guarda o que o solver disse no erro, não nos diagnósticos (TASK-BG-093).
    const reported = [...(attempt.diagnostics ?? []), ...(attempt.error ? [attempt.error] : [])];
    const { solverStatus, isViable } = classifySolverStatus(attempt.recipeId, attempt.status, reported, attempt.validity);

    parsedAttempts.push({
      recipeId: attempt.recipeId,
      recipeName: attempt.recipeName,
      category,
      groupingMode,
      costMetric,
      timeLimitSec,
      status: attempt.status,
      score: attempt.score ?? null,
      vehicleDistanceMeters: attempt.metrics?.vehicleDistanceMeters ?? null,
      vehicleTravelSeconds: attempt.metrics?.vehicleTravelSeconds ?? null,
      walkingDistanceMeters: attempt.metrics ? attempt.metrics.walkStreetMeters + attempt.metrics.estimatedAccessMeters : null,
      walkingSeconds: attempt.metrics?.walkingSeconds ?? null,
      totalModeledTimeSeconds: attempt.metrics?.totalModeledTimeSeconds ?? null,
      operationsUsed: attempt.operationsUsed,
      executionDurationMs: attempt.durationMs,
      solveDurationMs,
      solverStatus,
      isViable,
      deltaScorePercentVsBestBaseline: null,
      deltaDistancePercentVsBestBaseline: null,
      deltaDurationPercentVsBestBaseline: null,
      diagnostics: attempt.diagnostics ?? [],
    });
  }

  // 9. Cálculo de Campeões e Deltas vs Melhores Baselines
  const viableBaselinesInd = parsedAttempts.filter((a) => a.category === "baseline" && a.groupingMode === "individual" && a.isViable && a.score != null);
  const viableBaselinesGrp = parsedAttempts.filter((a) => a.category === "baseline" && a.groupingMode === "grouped" && a.isViable && a.score != null);

  const bestBaselineIndividual = viableBaselinesInd.reduce<BenchmarkAttemptSummary | undefined>((best, curr) => {
    if (!best || (curr.score != null && best.score != null && curr.score < best.score)) return curr;
    return best;
  }, undefined);

  const bestBaselineGrouped = viableBaselinesGrp.reduce<BenchmarkAttemptSummary | undefined>((best, curr) => {
    if (!best || (curr.score != null && best.score != null && curr.score < best.score)) return curr;
    return best;
  }, undefined);

  const finalAttempts: BenchmarkAttemptSummary[] = parsedAttempts.map((attempt) => {
    const referenceBaseline = attempt.groupingMode === "individual" ? bestBaselineIndividual : bestBaselineGrouped;

    let deltaScorePercentVsBestBaseline: number | null = null;
    let deltaDistancePercentVsBestBaseline: number | null = null;
    let deltaDurationPercentVsBestBaseline: number | null = null;

    if (referenceBaseline && referenceBaseline.score != null && attempt.score != null && referenceBaseline.score > 0) {
      deltaScorePercentVsBestBaseline = Number((((attempt.score - referenceBaseline.score) / referenceBaseline.score) * 100).toFixed(2));
    }

    if (referenceBaseline && referenceBaseline.vehicleDistanceMeters != null && attempt.vehicleDistanceMeters != null && referenceBaseline.vehicleDistanceMeters > 0) {
      deltaDistancePercentVsBestBaseline = Number((((attempt.vehicleDistanceMeters - referenceBaseline.vehicleDistanceMeters) / referenceBaseline.vehicleDistanceMeters) * 100).toFixed(2));
    }

    if (referenceBaseline && referenceBaseline.totalModeledTimeSeconds != null && attempt.totalModeledTimeSeconds != null && referenceBaseline.totalModeledTimeSeconds > 0) {
      deltaDurationPercentVsBestBaseline = Number((((attempt.totalModeledTimeSeconds - referenceBaseline.totalModeledTimeSeconds) / referenceBaseline.totalModeledTimeSeconds) * 100).toFixed(2));
    }

    return {
      ...attempt,
      deltaScorePercentVsBestBaseline,
      deltaDistancePercentVsBestBaseline,
      deltaDurationPercentVsBestBaseline,
    };
  });

  const bestOrtoolsIndividual = finalAttempts
    .filter((a) => a.category === "ortools" && a.groupingMode === "individual" && a.isViable && a.score != null)
    .reduce<BenchmarkAttemptSummary | undefined>((best, curr) => {
      if (!best || (curr.score != null && best.score != null && curr.score < best.score)) return curr;
      return best;
    }, undefined);

  const bestOrtoolsGrouped = finalAttempts
    .filter((a) => a.category === "ortools" && a.groupingMode === "grouped" && a.isViable && a.score != null)
    .reduce<BenchmarkAttemptSummary | undefined>((best, curr) => {
      if (!best || (curr.score != null && best.score != null && curr.score < best.score)) return curr;
      return best;
    }, undefined);

  // 10. Montagem do Sumário Final
  const summary: BenchmarkRunSummary = {
    runId,
    generatedAt: new Date().toISOString(),
    scenarioName: manifest.scenarioName,
    deliveryCount: manifest.deliveryCount,
    packageCount: manifest.packageCount,
    motor: engine,
    formulaName: manifest.formula.name,
    formulaUnit: manifest.formula.unit,
    matrixBuildMs,
    matrixDurationsMs,
    commonPreparationMs: manifest.commonPreparationMs,
    serviceBaseUrl,
    solverHealth: {
      available: health.available,
      version: health.version,
      error: health.error,
    },
    attempts: finalAttempts,
    bestBaselineIndividual,
    bestBaselineGrouped,
    bestOrtoolsIndividual,
    bestOrtoolsGrouped,
  };

  // 11. Gravação de Artefatos
  const outputDir = options.outputDir ?? join(process.cwd(), ".mentor-saidas", "benchmark-ortools");
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  const jsonReportPath = join(outputDir, "resultado.json");
  const mdReportPath = join(outputDir, "resumo.md");

  writeFileSync(jsonReportPath, JSON.stringify(summary, null, 2), "utf8");
  writeFileSync(mdReportPath, formatBenchmarkMarkdown(summary), "utf8");

  if (!options.quiet) {
    console.info(`[benchmarkOrtools] Concluído com sucesso!`);
    console.info(`[benchmarkOrtools] Relatório JSON: ${jsonReportPath}`);
    console.info(`[benchmarkOrtools] Relatório Markdown: ${mdReportPath}`);
  }

  return {
    summary,
    manifest,
    matrices,
    jsonReportPath,
    mdReportPath,
  };
}

export function parseBenchmarkCliArgs(args: readonly string[]): BenchmarkOptions {
  const options: Record<string, unknown> = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--scenario" && args[i + 1]) {
      options.scenarioPath = args[++i];
    } else if (arg === "--synthetic" && args[i + 1]) {
      options.syntheticPointCount = Number(args[++i]);
    } else if (arg === "--motor" && args[i + 1]) {
      const val = args[++i];
      if (val === "local" || val === "valhalla" || val === "local-time") {
        options.motor = val;
      }
    } else if (arg === "--formula" && args[i + 1]) {
      options.formulaId = args[++i];
    } else if (arg === "--url" && args[i + 1]) {
      options.serviceBaseUrl = args[++i];
    } else if (arg === "--out-dir" && args[i + 1]) {
      options.outputDir = args[++i];
    } else if (arg === "--time-limits" && args[i + 1]) {
      const raw = args[++i];
      options.timeLimitsSec = raw
        .split(",")
        .map((v) => Number(v.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
    } else if (arg === "--metrics" && args[i + 1]) {
      const raw = args[++i];
      options.costMetrics = raw
        .split(",")
        .map((v) => v.trim())
        .filter((m): m is "duration" | "distance" => m === "duration" || m === "distance");
    } else if (arg === "--only-individual") {
      options.includeIndividual = true;
      options.includeGrouped = false;
    } else if (arg === "--only-grouped") {
      options.includeIndividual = false;
      options.includeGrouped = true;
    }
  }

  return options as BenchmarkOptions;
}

if (process.argv[1]?.endsWith("benchmarkOrtools.ts")) {
  const parsed = parseBenchmarkCliArgs(process.argv.slice(2));
  void runOrtoolsBenchmark(parsed).catch((err) => {
    console.error("[benchmarkOrtools] Erro fatal durante execução:", err);
    process.exit(1);
  });
}
