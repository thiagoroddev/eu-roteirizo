/** Repetições seriais e auditáveis do benchmark comparativo do routing-lab. */

import { createHash } from "node:crypto";
import { cpus, arch, platform, release } from "node:os";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createCampaignLogger, type CampaignLogger } from "./campaignLogger";
import { auditArtifact, type AuditReport } from "./audit";
import { runOrtoolsBenchmark, type BenchmarkAttemptSummary, type BenchmarkOptions, type BenchmarkResult } from "./benchmarkOrtools";
import type { MatrixRowSnapshot } from "../core/runEvents";
import type { Scenario } from "../core/types";
import type { RoutingEngineId } from "../core/types";

const DEFAULT_RUNS = 30;
const DEFAULT_TIME_LIMIT_SEC = 1;
const DEFAULT_OUTPUT_DIR = ".mentor-saidas/routing-lab/TASK-TEST-011/baseline-series";
const METRICS = ["score", "vehicleDistanceMeters", "vehicleTravelSeconds", "operationsUsed", "executionDurationMs", "solveDurationMs"] as const;
type MetricName = (typeof METRICS)[number];
export type ResultClassification = "defeito demonstrado" | "comportamento normal" | "inconclusivo";

export interface MetricSummary {
  readonly n: number;
  readonly attempted: number;
  readonly missing: number;
  readonly p50: number | null;
  readonly p95: number | null;
  readonly p95Comparable: boolean;
  readonly min: number | null;
  readonly max: number | null;
}

export interface BenchmarkSeriesOptions {
  readonly seriesId?: string;
  readonly runs?: number;
  readonly scenarioPaths: readonly string[];
  readonly roadGraphPath?: string;
  /** An aligned null selects the deterministic synthetic road provider for that scenario. */
  readonly roadGraphPaths?: readonly (string | null)[];
  readonly outputDir?: string;
  readonly timeLimitSec?: number;
  readonly serviceBaseUrl?: string;
  readonly motor?: RoutingEngineId;
  readonly formulaId?: string;
  readonly costMetrics?: readonly ("duration" | "distance")[];
  readonly includeIndividual?: boolean;
  readonly includeGrouped?: boolean;
  readonly logger?: CampaignLogger;
  /** Injection seam for deterministic tests; production uses the existing OR-Tools harness. */
  readonly runBenchmark?: (options: BenchmarkOptions) => Promise<BenchmarkResult>;
}

export interface BenchmarkSeriesSample {
  readonly scenarioIndex: number;
  readonly repetition: number;
  readonly runId: string;
  readonly scenarioPath: string;
  readonly status: "completed" | "failed";
  readonly scenarioFingerprint?: string;
  readonly roadGraphFingerprint?: string;
  readonly formulaFingerprint?: string;
  readonly commonPreparationMs?: number;
  readonly matrixDurationsMs?: Readonly<Partial<Record<"deliveries" | "stops", number>>>;
  readonly solverHealth?: BenchmarkResult["summary"]["solverHealth"];
  readonly attemptCount: number;
  readonly failedAttemptCount: number;
  readonly classification: ResultClassification;
  readonly artifacts: Readonly<{ manifest: string; matrices: string; summary: string; audit: string }>;
  readonly error?: string;
}

export interface RecipeAggregate {
  readonly scenarioIndex: number;
  readonly scenarioPath: string;
  readonly recipeId: string;
  readonly recipeName: string;
  readonly category: "baseline" | "ortools";
  readonly groupingMode: "individual" | "grouped";
  readonly attempted: number;
  readonly failedAttempts: number;
  readonly incomparableAttempts: number;
  readonly fingerprintStable: boolean;
  readonly fingerprints: Readonly<{ scenario: string | null; roadGraph: string | null; formula: string | null }>;
  readonly classification: ResultClassification;
  readonly metrics: Readonly<Record<MetricName, MetricSummary>>;
}

export interface PreparationAggregate {
  readonly scenarioIndex: number;
  readonly scenarioPath: string;
  readonly phase: "commonPreparationMs" | "matrix:deliveries" | "matrix:stops";
  readonly fingerprintStable: boolean;
  readonly incomparableAttempts: number;
  readonly fingerprints: Readonly<{ scenario: string | null; roadGraph: string | null; formula: string | null }>;
  readonly metrics: MetricSummary;
}

export interface BenchmarkSeriesResult {
  readonly seriesId: string;
  readonly samples: readonly BenchmarkSeriesSample[];
  readonly aggregates: readonly RecipeAggregate[];
  readonly preparationAggregates: readonly PreparationAggregate[];
  readonly control: Readonly<{ deliveryCount: number; packageCount: number; classification: ResultClassification }> | null;
  readonly seriesPath: string;
  readonly reportPath: string;
}

interface AttemptObservation {
  readonly scenarioIndex: number;
  readonly repetition: number;
  readonly summary: BenchmarkAttemptSummary;
  readonly classification: ResultClassification;
  readonly fingerprintKey: string;
  readonly fingerprints: Readonly<{ scenario: string | null; roadGraph: string | null; formula: string | null }>;
}

function integer(value: string | undefined, option: string): number {
  if (!value || !/^\d+$/.test(value)) throw new Error(`Valor inteiro inválido para ${option}.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valor fora do limite seguro para ${option}.`);
  return parsed;
}

export type BenchmarkSeriesCliOptions = Omit<BenchmarkSeriesOptions, "runBenchmark" | "logger">;

export function parseBenchmarkSeriesArgs(args: readonly string[]): BenchmarkSeriesCliOptions {
  let runs = DEFAULT_RUNS;
  let timeLimitSec = DEFAULT_TIME_LIMIT_SEC;
  let outputDir: string | undefined;
  let roadGraphPath: string | undefined;
  const roadGraphValues: (string | null)[] = [];
  let serviceBaseUrl: string | undefined;
  let motor: RoutingEngineId | undefined;
  let formulaId: string | undefined;
  let includeIndividual: boolean | undefined;
  let includeGrouped: boolean | undefined;
  let costMetrics: ("duration" | "distance")[] | undefined;
  const scenarioPaths: string[] = [];
  for (let index = 0; index < args.length; index++) {
    const option = args[index];
    const value = args[index + 1];
    if (option === "--runs") {
      runs = integer(value, option);
      index++;
    } else if (option === "--scenario") {
      if (!value) throw new Error("Informe um caminho para --scenario.");
      scenarioPaths.push(value);
      index++;
    } else if (option === "--road-graph") {
      if (!value) throw new Error("Informe um caminho para --road-graph.");
      roadGraphValues.push(value === "none" ? null : value);
      index++;
    } else if (option === "--out-dir") {
      if (!value) throw new Error("Informe um caminho para --out-dir.");
      outputDir = value;
      index++;
    } else if (option === "--time-limit-sec") {
      if (!value || !/^\d+(\.\d+)?$/.test(value)) throw new Error("--time-limit-sec precisa ser positivo.");
      timeLimitSec = Number(value);
      index++;
    } else if (option === "--url") {
      if (!value) throw new Error("Informe a URL para --url.");
      serviceBaseUrl = value;
      index++;
    } else if (option === "--motor") {
      if (value !== "local" && value !== "valhalla" && value !== "local-time") throw new Error("--motor deve ser local, local-time ou valhalla.");
      motor = value;
      index++;
    } else if (option === "--formula") {
      if (!value) throw new Error("Informe a fórmula para --formula.");
      formulaId = value;
      index++;
    } else if (option === "--metrics") {
      const parsed = value
        ?.split(",")
        .map((item) => item.trim())
        .filter((item): item is "duration" | "distance" => item === "duration" || item === "distance");
      if (!parsed?.length || parsed.length !== value?.split(",").length) throw new Error("--metrics aceita duration, distance ou ambos separados por vírgula.");
      costMetrics = [...new Set(parsed)];
      index++;
    } else if (option === "--only-individual") {
      includeIndividual = true;
      includeGrouped = false;
    } else if (option === "--only-grouped") {
      includeIndividual = false;
      includeGrouped = true;
    } else {
      throw new Error(`Opção desconhecida: ${String(option)}.`);
    }
  }
  if (runs < 1 || runs > 10000) throw new Error("--runs deve ficar entre 1 e 10000.");
  if (!Number.isFinite(timeLimitSec) || timeLimitSec <= 0) throw new Error("--time-limit-sec precisa ser positivo.");
  if (!scenarioPaths.length) throw new Error("Informe ao menos um --scenario.");
  if (includeIndividual === false && includeGrouped === false) throw new Error("Selecione ao menos uma modalidade.");
  if (roadGraphValues.length > 1 && roadGraphValues.length !== scenarioPaths.length)
    throw new Error("Quando --road-graph se repete, informe um valor por cenário; use 'none' para o provedor sintético.");
  if (roadGraphValues.length === 1 && roadGraphValues[0] !== null) roadGraphPath = roadGraphValues[0];
  const roadGraphPaths = roadGraphValues.length > 1 ? roadGraphValues : roadGraphValues.length === 1 ? scenarioPaths.map(() => roadGraphValues[0]!) : undefined;
  return {
    runs,
    scenarioPaths,
    timeLimitSec,
    ...(roadGraphPath ? { roadGraphPath } : {}),
    ...(roadGraphPaths ? { roadGraphPaths } : {}),
    ...(outputDir ? { outputDir } : {}),
    ...(serviceBaseUrl ? { serviceBaseUrl } : {}),
    ...(motor ? { motor } : {}),
    ...(formulaId ? { formulaId } : {}),
    ...(costMetrics ? { costMetrics } : {}),
    ...(includeIndividual !== undefined ? { includeIndividual } : {}),
    ...(includeGrouped !== undefined ? { includeGrouped } : {}),
  };
}

export function nearestRankPercentile(values: readonly number[], percentile: number): number | null {
  if (!Number.isFinite(percentile) || percentile <= 0 || percentile > 1) throw new Error("Percentil deve estar no intervalo (0, 1].");
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return sorted[Math.ceil(percentile * sorted.length) - 1] ?? null;
}

export function summarizeMetric(values: readonly (number | null)[], attempted: number): MetricSummary {
  if (!Number.isSafeInteger(attempted) || attempted < values.length) throw new Error("attempted não pode ser menor que as observações fornecidas.");
  const finite = values.filter((value): value is number => value !== null && Number.isFinite(value));
  const p95Comparable = attempted >= 20 && finite.length >= 20;
  return {
    n: finite.length,
    attempted,
    missing: attempted - finite.length,
    p50: nearestRankPercentile(finite, 0.5),
    p95: p95Comparable ? nearestRankPercentile(finite, 0.95) : null,
    p95Comparable,
    min: finite.length ? Math.min(...finite) : null,
    max: finite.length ? Math.max(...finite) : null,
  };
}

export function classifyAggregationControl(
  control: { readonly deliveryCount: number; readonly packageCount: number },
  audit: { readonly exitCode: number; readonly findings: readonly { readonly classification: string }[] }
): ResultClassification {
  if (audit.findings.some((finding) => finding.classification === "contract-violation")) return "defeito demonstrado";
  if (control.deliveryCount !== 3 || control.packageCount !== 5 || audit.exitCode !== 0) return "inconclusivo";
  return "comportamento normal";
}

export function classifyAuditReport(audit: AuditReport): ResultClassification {
  if (audit.findings.some((finding) => finding.classification === "contract-violation")) return "defeito demonstrado";
  if (audit.exitCode !== 0 || audit.findings.some((finding) => finding.classification === "quality" || finding.classification === "insufficient-evidence" || finding.classification === "environment"))
    return "inconclusivo";
  return "comportamento normal";
}

function matrixHasOnlyZeroTravel(capture: BenchmarkResult["matrices"][number]): boolean {
  const cells = capture.rows.flatMap((row) => row.cells).filter((cell) => cell.fromId !== cell.toId);
  return cells.length > 0 && cells.every((cell) => cell.normalized.isConnected && cell.normalized.distanceMeters === 0 && cell.normalized.durationSeconds === 0);
}

function nonFiniteEvidence(value: number | string): unknown {
  if (typeof value === "number") return value;
  if (value === "Infinity" || value === "-Infinity" || value === "NaN") return { nonFinite: value };
  return Number.NaN;
}

function matrixEntries(rows: readonly MatrixRowSnapshot[]): unknown[] {
  return rows.flatMap((row) =>
    row.cells.map((cell) => ({
      fromId: cell.fromId,
      toId: cell.toId,
      distanceMeters: nonFiniteEvidence(cell.normalized.distanceMeters),
      durationSeconds: nonFiniteEvidence(cell.normalized.durationSeconds),
      isConnected: cell.normalized.isConnected,
      ...(cell.normalized.evidence ? { evidence: cell.normalized.evidence } : {}),
      ...(cell.normalized.timeBreakdown ? { timeBreakdown: cell.normalized.timeBreakdown } : {}),
    }))
  );
}

export function auditBenchmarkResult(result: BenchmarkResult): Array<{ recipeId: string; classification: ResultClassification; report: AuditReport }> {
  const scenario = result.manifest.scenario;
  if (!scenario) return result.summary.attempts.map((attempt) => ({ recipeId: attempt.recipeId, classification: "inconclusivo", report: { exitCode: 2, findings: [] } as unknown as AuditReport }));
  return result.summary.attempts.map((summary) => {
    const attempt = result.manifest.attempts.find((candidate) => candidate.recipeId === summary.recipeId);
    if (!attempt) return { recipeId: summary.recipeId, classification: "inconclusivo", report: { exitCode: 2, findings: [] } as unknown as AuditReport };
    const matrixId = summary.groupingMode === "grouped" ? "stops" : "deliveries";
    const captured = result.matrices.find((item) => item.matrixId === matrixId);
    try {
      let report = auditArtifact({ scenario, manifest: { ...result.manifest, attempts: [attempt] } }, captured ? { matrix: matrixEntries(captured.rows) as never } : {});
      if (
        captured &&
        scenario.deliveries.length > 1 &&
        new Set(scenario.deliveries.map((delivery) => `${delivery.coordinate.lat},${delivery.coordinate.lng}`)).size > 1 &&
        matrixHasOnlyZeroTravel(captured)
      ) {
        report = {
          ...report,
          exitCode: Math.max(report.exitCode, 2) as AuditReport["exitCode"],
          findings: [
            ...report.findings,
            {
              code: "zero-cost-matrix",
              classification: "insufficient-evidence",
              message: "Todos os pares distintos da matriz têm custo zero apesar de o cenário conter coordenadas distintas; esta rodada não discrimina qualidade de rota.",
            },
          ],
        };
      }
      return { recipeId: summary.recipeId, classification: classifyAuditReport(report), report };
    } catch (error) {
      return {
        recipeId: summary.recipeId,
        classification: "inconclusivo",
        report: { exitCode: 2, findings: [{ classification: "insufficient-evidence", message: error instanceof Error ? error.message : String(error) }] } as unknown as AuditReport,
      };
    }
  });
}

function sha256File(path: string | null | undefined): string | null {
  if (!path) return null;
  const absolute = resolve(path);
  if (!existsSync(absolute)) return null;
  return createHash("sha256").update(readFileSync(absolute)).digest("hex");
}

function nearestTimestampId(): string {
  return `benchmark-series-${new Date().toISOString().replace(/[:.]/g, "-")}`;
}

function mergeClassification(values: readonly ResultClassification[]): ResultClassification {
  if (values.includes("defeito demonstrado")) return "defeito demonstrado";
  if (values.includes("inconclusivo")) return "inconclusivo";
  return "comportamento normal";
}

function metricValue(attempt: BenchmarkAttemptSummary, metric: MetricName): number | null {
  if (attempt.status !== "completed" || !attempt.isViable) return null;
  const value = attempt[metric];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function fingerprintKey(fingerprints: Readonly<{ scenario: string | null; roadGraph: string | null; formula: string | null }>): string {
  return JSON.stringify(fingerprints);
}

function makeAggregates(observations: readonly AttemptObservation[], samples: readonly BenchmarkSeriesSample[], scenarioPaths: readonly string[], runs: number): RecipeAggregate[] {
  const keys = new Map<string, AttemptObservation[]>();
  for (const observation of observations) {
    const key = `${observation.scenarioIndex}\0${observation.fingerprintKey}\0${observation.summary.recipeId}`;
    keys.set(key, [...(keys.get(key) ?? []), observation]);
  }
  return [...keys.entries()].map(([key, items]) => {
    const [scenarioText, observedFingerprintKey] = key.split("\0");
    const scenarioIndex = Number(scenarioText);
    const first = items[0]!.summary;
    const attempted = runs;
    const metrics = Object.fromEntries(
      METRICS.map((metric) => [
        metric,
        summarizeMetric(
          items.map((item) => metricValue(item.summary, metric)),
          attempted
        ),
      ])
    ) as Record<MetricName, MetricSummary>;
    const failedAttempts = items.filter((item) => item.summary.status !== "completed" || !item.summary.isViable).length + Math.max(0, runs - items.length);
    const cohortSamples = samples.filter((sample) => sample.scenarioIndex === scenarioIndex);
    const cohortKeys = cohortSamples
      .filter((sample) => sample.status === "completed")
      .map((sample) => fingerprintKey({ scenario: sample.scenarioFingerprint ?? null, roadGraph: sample.roadGraphFingerprint ?? null, formula: sample.formulaFingerprint ?? null }));
    const fingerprintStable = cohortKeys.length === runs && new Set(cohortKeys).size === 1 && cohortKeys[0] === observedFingerprintKey;
    const incomparableAttempts = cohortKeys.filter((cohortKey) => cohortKey !== observedFingerprintKey).length;
    const classification = mergeClassification([...items.map((item) => item.classification), ...(!fingerprintStable || failedAttempts > 0 ? (["inconclusivo"] as const) : [])]);
    return {
      scenarioIndex,
      scenarioPath: scenarioPaths[scenarioIndex - 1]!,
      recipeId: first.recipeId,
      recipeName: first.recipeName,
      category: first.category,
      groupingMode: first.groupingMode,
      attempted,
      failedAttempts,
      incomparableAttempts,
      fingerprintStable,
      fingerprints: items[0]!.fingerprints,
      classification,
      metrics,
    };
  });
}

function makePreparationAggregates(samples: readonly BenchmarkSeriesSample[], scenarioPaths: readonly string[], runs: number): PreparationAggregate[] {
  const result: PreparationAggregate[] = [];
  for (let scenarioIndex = 1; scenarioIndex <= scenarioPaths.length; scenarioIndex++) {
    const cohort = samples.filter((sample) => sample.scenarioIndex === scenarioIndex && sample.status === "completed");
    const groups = new Map<string, { fingerprints: { scenario: string | null; roadGraph: string | null; formula: string | null }; samples: BenchmarkSeriesSample[] }>();
    for (const sample of cohort) {
      const fingerprints = { scenario: sample.scenarioFingerprint ?? null, roadGraph: sample.roadGraphFingerprint ?? null, formula: sample.formulaFingerprint ?? null };
      const key = fingerprintKey(fingerprints);
      const group = groups.get(key) ?? { fingerprints, samples: [] };
      group.samples.push(sample);
      groups.set(key, group);
    }
    const allKeys = [...groups.keys()];
    for (const [key, group] of groups) {
      const fingerprintStable = cohort.length === runs && allKeys.length === 1 && allKeys[0] === key;
      const incomparableAttempts = cohort.filter(
        (sample) => fingerprintKey({ scenario: sample.scenarioFingerprint ?? null, roadGraph: sample.roadGraphFingerprint ?? null, formula: sample.formulaFingerprint ?? null }) !== key
      ).length;
      const phases: Array<{ phase: PreparationAggregate["phase"]; values: readonly (number | null)[] }> = [
        { phase: "commonPreparationMs", values: group.samples.map((sample) => sample.commonPreparationMs ?? null) },
        { phase: "matrix:deliveries", values: group.samples.map((sample) => sample.matrixDurationsMs?.deliveries ?? null) },
        { phase: "matrix:stops", values: group.samples.map((sample) => sample.matrixDurationsMs?.stops ?? null) },
      ];
      for (const item of phases) {
        result.push({
          scenarioIndex,
          scenarioPath: scenarioPaths[scenarioIndex - 1]!,
          phase: item.phase,
          fingerprintStable,
          incomparableAttempts,
          fingerprints: group.fingerprints,
          metrics: summarizeMetric(item.values, runs),
        });
      }
    }
  }
  return result;
}

function markdownReport(result: Omit<BenchmarkSeriesResult, "reportPath" | "seriesPath">, config: Record<string, unknown>): string {
  const lines = [
    `# Série de baseline ${result.seriesId}`,
    "",
    `- Repetições por cenário: ${config.runs}`,
    `- Orçamento OR-Tools: ${config.timeLimitSec} s`,
    `- Execução serial: sim · sem aquecimento descartado (todas as repetições entram no relatório)`,
    `- Ambiente: ${process.version} · ${platform()} ${release()} · ${arch()} · ${cpus()[0]?.model ?? "CPU não identificada"}`,
    "",
    "Falhas permanecem no denominador. `missing` inclui falhas ou métricas não aplicáveis; as falhas de tentativa são discriminadas em coluna própria. p95 só é liberado com pelo menos 20 observações válidas; os valores brutos ficam nos manifestos e matrizes de cada amostra.",
    "",
    "## Resultados por cenário, receita e modalidade",
    "",
    "| Cenário | Receita | Modalidade | Falhas | Incomparáveis | Operações p50/p95 | Score p50/p95 | Distância (m) p50/p95 | Tempo veículo (s) p50/p95 | Execução (ms) p50/p95 | Solver (ms) p50/p95 | Fingerprint estável | Classificação |",
    "|---|---|---|--:|--:|---:|---:|---:|---:|---:|---:|---|---|",
  ];
  for (const item of result.aggregates) {
    const show = (metric: MetricSummary) => `${metric.p50 ?? "—"} / ${metric.p95 ?? "—"}`;
    lines.push(
      `| ${item.scenarioPath} | ${item.recipeName} | ${item.groupingMode} | ${item.failedAttempts}/${item.attempted} | ${item.incomparableAttempts} | ${show(item.metrics.operationsUsed)} | ${show(item.metrics.score)} | ${show(item.metrics.vehicleDistanceMeters)} | ${show(item.metrics.vehicleTravelSeconds)} | ${show(item.metrics.executionDurationMs)} | ${show(item.metrics.solveDurationMs)} | ${item.fingerprintStable ? "sim" : "não"} | ${item.classification} |`
    );
  }
  lines.push(
    "",
    "## Preparação e matrizes",
    "",
    "p50/p95 nearest-rank em milissegundos, por cenário, fingerprint e fase:",
    "",
    "| Cenário | Fase | p50 | p95 | Mín. | Máx. | n/solicitadas | Incomparáveis | Fingerprint estável | p95 comparável |",
    "|---|---|---:|---:|---:|---:|---:|---:|---|---|"
  );
  for (const item of result.preparationAggregates) {
    const metric = item.metrics;
    lines.push(
      `| ${item.scenarioPath} | ${item.phase} | ${metric.p50 ?? "—"} | ${metric.p95 ?? "—"} | ${metric.min ?? "—"} | ${metric.max ?? "—"} | ${metric.n}/${metric.attempted} | ${item.incomparableAttempts} | ${item.fingerprintStable ? "sim" : "não"} | ${metric.p95Comparable ? "sim" : "não"} |`
    );
  }
  lines.push(
    "",
    "## Matrizes e auditoria",
    "",
    "Cada arquivo `samples/*/manifest.json` conserva fingerprints, fórmula, motor, tentativas e métricas. `matrices.json` contém as linhas dirigidas capturadas, com provedor e valor normalizado. Uma matriz de custo zero para coordenadas distintas ou um fingerprint variante torna a comparação inconclusiva, sem inferir defeito.",
    ""
  );
  for (const sample of result.samples) {
    lines.push(
      `- ${sample.runId}: ${sample.status}; ${sample.attemptCount} tentativas, ${sample.failedAttemptCount} falhas; ${sample.classification}. Evidência: ${sample.artifacts.manifest}, ${sample.artifacts.matrices}, ${sample.artifacts.audit}.`
    );
  }
  lines.push(
    "",
    "## Limites",
    "",
    "O oráculo exato só cobre tempo veicular individual com até oito entregas na matriz observada. Um gap de qualidade não é automaticamente defeito; agrupamento, dados de rua real e ausência de baseline humana histórica permanecem inconclusivos. Agregar pacotes no mesmo endereço canônico é normal quando o multiconjunto de pacotes passa na auditoria.",
    ""
  );
  if (result.control) lines.push(`Controle 3 endereços/5 pacotes: **${result.control.classification}** (agregação por endereço canônico não exige um marcador por pacote).`, "");
  return lines.join("\n");
}

export async function runBenchmarkSeries(options: BenchmarkSeriesOptions): Promise<BenchmarkSeriesResult> {
  const logger = options.logger ?? createCampaignLogger();
  const runs = options.runs ?? DEFAULT_RUNS;
  const timeLimitSec = options.timeLimitSec ?? DEFAULT_TIME_LIMIT_SEC;
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > 10000) throw new Error("runs deve ficar entre 1 e 10000.");
  if (!Number.isFinite(timeLimitSec) || timeLimitSec <= 0) throw new Error("timeLimitSec precisa ser positivo.");
  if (!options.scenarioPaths.length) throw new Error("Informe pelo menos um cenário.");
  if (options.roadGraphPaths && options.roadGraphPaths.length !== options.scenarioPaths.length) throw new Error("roadGraphPaths deve ter uma entrada por cenário.");

  const seriesId = options.seriesId ?? nearestTimestampId();
  logger.info({ event: "benchmarkSeries.started", seriesId, runs, scenarios: options.scenarioPaths.length, timeLimitSec }, "benchmarkSeries.started");
  const outputDir = resolve(options.outputDir ?? DEFAULT_OUTPUT_DIR);
  const samplesDir = join(outputDir, "samples");
  mkdirSync(samplesDir, { recursive: true });
  const config: Record<string, unknown> = {
    schemaVersion: 1,
    seriesId,
    createdAt: new Date().toISOString(),
    runs,
    timeLimitSec,
    scenarioPaths: options.scenarioPaths,
    scenarioSha256: options.scenarioPaths.map(sha256File),
    roadGraphPaths: options.roadGraphPaths ?? options.scenarioPaths.map(() => options.roadGraphPath ?? null),
    roadGraphSha256: (options.roadGraphPaths ?? options.scenarioPaths.map(() => options.roadGraphPath ?? null)).map(sha256File),
    providerByScenario: (options.roadGraphPaths ?? options.scenarioPaths.map(() => options.roadGraphPath ?? null)).map((path) => (path ? "LocalRoadProvider" : "SyntheticRoadProvider")),
    serviceBaseUrl: options.serviceBaseUrl ?? process.env.ORTOOLS_SERVICE_URL ?? "http://127.0.0.1:5050",
    motor: options.motor ?? "local",
    formulaId: options.formulaId ?? "preset-modeled-time",
    costMetrics: options.costMetrics ?? ["duration", "distance"],
    includeIndividual: options.includeIndividual ?? true,
    includeGrouped: options.includeGrouped ?? true,
    environment: { node: process.version, platform: platform(), release: release(), arch: arch(), cpu: cpus()[0]?.model ?? null, logicalCpuCount: cpus().length },
  };
  writeFileSync(join(outputDir, "configuration.json"), JSON.stringify(config, null, 2) + "\n", "utf8");

  const runner = options.runBenchmark ?? runOrtoolsBenchmark;
  const samples: BenchmarkSeriesSample[] = [];
  const observations: AttemptObservation[] = [];
  let control: BenchmarkSeriesResult["control"] = null;
  for (let scenarioIndex = 1; scenarioIndex <= options.scenarioPaths.length; scenarioIndex++) {
    const scenarioPath = options.scenarioPaths[scenarioIndex - 1]!;
    const scenarioRoadGraphPath = options.roadGraphPaths ? (options.roadGraphPaths[scenarioIndex - 1] ?? undefined) : options.roadGraphPath;
    for (let repetition = 1; repetition <= runs; repetition++) {
      const runId = `${seriesId}-s${String(scenarioIndex).padStart(2, "0")}-r${String(repetition).padStart(2, "0")}`;
      const sampleName = `s${String(scenarioIndex).padStart(2, "0")}-r${String(repetition).padStart(2, "0")}`;
      const sampleDir = join(samplesDir, sampleName);
      mkdirSync(sampleDir, { recursive: true });
      const artifacts = {
        manifest: relative(outputDir, join(sampleDir, "manifest.json")),
        matrices: relative(outputDir, join(sampleDir, "matrices.json")),
        summary: relative(outputDir, join(sampleDir, "summary.json")),
        audit: relative(outputDir, join(sampleDir, "audit.json")),
      };
      try {
        const result = await runner({
          runId,
          scenarioPath,
          roadGraphPath: scenarioRoadGraphPath,
          serviceBaseUrl: options.serviceBaseUrl,
          motor: options.motor ?? "local",
          formulaId: options.formulaId ?? "preset-modeled-time",
          timeLimitsSec: [timeLimitSec],
          costMetrics: options.costMetrics ?? ["duration", "distance"],
          includeIndividual: options.includeIndividual ?? true,
          includeGrouped: options.includeGrouped ?? true,
          outputDir: sampleDir,
          quiet: true,
        });
        const audits = auditBenchmarkResult(result);
        const failedAttemptCount = result.summary.attempts.filter((attempt) => attempt.status !== "completed" || !attempt.isViable).length;
        const sampleClassification = mergeClassification(audits.map((audit) => audit.classification));
        const fingerprints = {
          scenario: result.manifest.scenarioFingerprint ?? null,
          roadGraph: result.manifest.roadGraphFingerprint ?? null,
          formula: result.manifest.attempts.find((attempt) => attempt.comparisonContext)?.comparisonContext?.formulaFingerprint ?? null,
        };
        const sampleFingerprintKey = fingerprintKey(fingerprints);
        writeFileSync(join(sampleDir, "manifest.json"), JSON.stringify(result.manifest, null, 2) + "\n", "utf8");
        writeFileSync(join(sampleDir, "matrices.json"), JSON.stringify(result.matrices, null, 2) + "\n", "utf8");
        writeFileSync(join(sampleDir, "summary.json"), JSON.stringify(result.summary, null, 2) + "\n", "utf8");
        writeFileSync(join(sampleDir, "audit.json"), JSON.stringify(audits, null, 2) + "\n", "utf8");
        samples.push({
          scenarioIndex,
          repetition,
          runId,
          scenarioPath,
          status: "completed",
          scenarioFingerprint: result.manifest.scenarioFingerprint,
          roadGraphFingerprint: result.manifest.roadGraphFingerprint,
          formulaFingerprint: fingerprints.formula ?? undefined,
          commonPreparationMs: result.manifest.commonPreparationMs,
          matrixDurationsMs: result.summary.matrixDurationsMs,
          solverHealth: result.summary.solverHealth,
          attemptCount: result.summary.attempts.length,
          failedAttemptCount,
          classification: sampleClassification,
          artifacts,
        });
        result.summary.attempts.forEach((attempt) => {
          const audit = audits.find((item) => item.recipeId === attempt.recipeId);
          observations.push({ scenarioIndex, repetition, summary: attempt, classification: audit?.classification ?? "inconclusivo", fingerprintKey: sampleFingerprintKey, fingerprints });
        });
        const scenario = result.manifest.scenario as Scenario | undefined;
        if (!control && scenario && result.summary.deliveryCount === 3 && result.summary.packageCount === 5) {
          const allFindings = audits.flatMap((item) => item.report.findings);
          const hasSuccessfulAudit = audits.some((item) => item.report.exitCode === 0);
          const combinedAudit = { exitCode: allFindings.some((finding) => finding.classification === "contract-violation") ? 1 : hasSuccessfulAudit ? 0 : 2, findings: allFindings };
          control = {
            deliveryCount: result.summary.deliveryCount,
            packageCount: result.summary.packageCount,
            classification: classifyAggregationControl({ deliveryCount: result.summary.deliveryCount, packageCount: result.summary.packageCount }, combinedAudit),
          };
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logger.error({ event: "benchmarkSeries.sample-failed", runId, scenarioIndex, repetition, errorType: error instanceof Error ? "Error" : "UnknownError" }, "benchmarkSeries.sample-failed");
        writeFileSync(join(sampleDir, "error.json"), JSON.stringify({ runId, scenarioPath, error: message }, null, 2) + "\n", "utf8");
        writeFileSync(join(sampleDir, "audit.json"), JSON.stringify({ classification: "inconclusivo", reason: message }, null, 2) + "\n", "utf8");
        samples.push({ scenarioIndex, repetition, runId, scenarioPath, status: "failed", attemptCount: 0, failedAttemptCount: 0, classification: "inconclusivo", artifacts, error: message });
      }
    }
  }

  const aggregates = makeAggregates(observations, samples, options.scenarioPaths, runs);
  const preparationAggregates = makePreparationAggregates(samples, options.scenarioPaths, runs);
  const resultWithoutPaths = { seriesId, samples, aggregates, preparationAggregates, control };
  const seriesPath = join(outputDir, "series.json");
  const reportPath = join(outputDir, "report.md");
  const series = { schemaVersion: 1, ...resultWithoutPaths, configuration: config };
  writeFileSync(seriesPath, JSON.stringify(series, null, 2) + "\n", "utf8");
  writeFileSync(reportPath, markdownReport(resultWithoutPaths, config), "utf8");
  logger.info(
    {
      event: "benchmarkSeries.completed",
      seriesId,
      samples: samples.length,
      failedSamples: samples.filter((sample) => sample.status !== "completed").length,
      control: control?.classification ?? null,
    },
    "benchmarkSeries.completed"
  );
  return { ...resultWithoutPaths, seriesPath, reportPath };
}

export async function runBenchmarkSeriesCli(args: readonly string[], logger: CampaignLogger = createCampaignLogger()): Promise<BenchmarkSeriesResult> {
  try {
    return await runBenchmarkSeries({ ...parseBenchmarkSeriesArgs(args), logger });
  } catch (error) {
    logger.error({ event: "benchmarkSeries.failed", errorType: error instanceof Error ? "Error" : "UnknownError" }, "benchmarkSeries.failed");
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  void runBenchmarkSeriesCli(process.argv.slice(2))
    .then((result) => {
      console.info(`[benchmarkSeries] Série ${result.seriesId} concluída: ${result.samples.length} amostras.`);
      console.info(`[benchmarkSeries] Relatório: ${result.reportPath}`);
    })
    .catch(() => {
      process.exitCode = 1;
    });
}
