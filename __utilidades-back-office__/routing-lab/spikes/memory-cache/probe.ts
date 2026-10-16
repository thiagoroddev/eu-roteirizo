/**
 * Disposable memory/cache experiment for TASK-SPIKE-008.
 * Each campaign sample owns a fresh Node worker and Python OR-Tools service.
 */

import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { arch, cpus, platform, release } from "node:os";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import type { ChildProcess } from "node:child_process";

export interface ProcStatusSnapshot {
  readonly pid: number | null;
  readonly vmHwmKiB: number | null;
  readonly vmRssKiB: number | null;
}

interface WorkerMemorySample {
  readonly pid: number;
  readonly unit: "KiB";
  readonly baselinePeakKiB: number;
  readonly peakKiB: number;
  readonly peakDeltaKiB: number;
  readonly vmHwmKiB: number | null;
  readonly vmRssKiB: number | null;
  readonly observerOverheadUs: number;
}

interface WorkerResult {
  readonly runId: string;
  readonly scenarioFingerprint: string;
  readonly roadGraphFingerprint: string;
  readonly formulaFingerprint: string;
  readonly benchmarkStatus: string;
  readonly solverHealth: { readonly available: boolean; readonly version?: string };
  readonly deliveryCount: number;
  readonly packageCount: number;
  readonly attempts: readonly {
    readonly recipeId: string;
    readonly status: string;
    readonly solverStatus: string;
    readonly isViable: boolean;
  }[];
  readonly memory: WorkerMemorySample;
  readonly executionMs: number;
}

interface CampaignCase {
  readonly id: string;
  readonly title: string;
  readonly scenarioPath: string;
  readonly roadGraphPath: string | null;
  readonly expectedDeliveryCount: number;
  readonly expectedPackageCount: number;
  readonly domainClassification: "comportamento normal" | "inconclusivo";
  readonly domainNote: string;
}

interface CampaignSample {
  readonly caseId: string;
  readonly repetition: number;
  readonly runId: string;
  readonly status: "completed" | "inconclusivo";
  readonly pythonPid: number | null;
  readonly pythonBaselineVmHwmKiB: number | null;
  readonly pythonVmHwmKiB: number | null;
  readonly pythonVmRssKiB: number | null;
  readonly pythonVmHwmDeltaKiB: number | null;
  readonly pythonObserverOverheadUs: number | null;
  readonly pythonVersion: string;
  readonly ortoolsVersion: string | null;
  readonly worker: WorkerResult | null;
  readonly error?: string;
}

const MINIMUM_DELTA_KIB = 48 * 1024;
const MAX_CROSS_CHECK_DELTA_KIB = 16 * 1024;
const PYTHON_SERVER_BOOTSTRAP = [
  "import importlib.util,sys",
  "spec=importlib.util.spec_from_file_location('routing_lab_server_probe',sys.argv[1])",
  "module=importlib.util.module_from_spec(spec)",
  "spec.loader.exec_module(module)",
  "module.run_server(port=int(sys.argv[2]),host='127.0.0.1')",
].join(";");

export function parseProcStatus(text: string): ProcStatusSnapshot {
  let pid: number | null = null;
  let vmHwmKiB: number | null = null;
  let vmRssKiB: number | null = null;

  for (const line of text.split(String.fromCharCode(10))) {
    const [key, remainder] = line.split(":", 2);
    if (!key || remainder === undefined) continue;
    const parts = remainder.trim().split(/\s+/);
    const value = Number(parts[0]);
    if (!Number.isSafeInteger(value)) continue;
    if (key === "Pid") pid = value;
    if (key === "VmHWM" && parts[1]?.toLowerCase() === "kb") vmHwmKiB = value;
    if (key === "VmRSS" && parts[1]?.toLowerCase() === "kb") vmRssKiB = value;
  }

  return { pid, vmHwmKiB, vmRssKiB };
}

export function readProcStatus(pid: number): ProcStatusSnapshot {
  if (process.platform !== "linux") return { pid, vmHwmKiB: null, vmRssKiB: null };
  try {
    return parseProcStatus(readFileSync("/proc/" + pid + "/status", "utf8"));
  } catch {
    return { pid, vmHwmKiB: null, vmRssKiB: null };
  }
}

function captureNodeMemory(): { peakKiB: number; proc: ProcStatusSnapshot; overheadUs: number } {
  const started = process.hrtime.bigint();
  const peakKiB = process.resourceUsage().maxRSS;
  const proc = readProcStatus(process.pid);
  const overheadUs = Number((process.hrtime.bigint() - started) / 1000n);
  return { peakKiB, proc, overheadUs };
}

function runSelfTest(bufferMiB: number): number {
  const baseline = captureNodeMemory();
  const sizeBytes = bufferMiB * 1024 * 1024;
  const allocation = Buffer.alloc(sizeBytes);
  for (let offset = 0; offset < sizeBytes; offset += 4096) allocation[offset] = 1;
  const peak = captureNodeMemory();
  const peakDeltaKiB = peak.peakKiB - baseline.peakKiB;
  const vmHwmDeltaKiB = peak.proc.vmHwmKiB !== null && baseline.proc.vmHwmKiB !== null ? peak.proc.vmHwmKiB - baseline.proc.vmHwmKiB : null;
  const crossCheckDeltaKiB = peak.proc.vmHwmKiB === null ? null : Math.abs(peak.peakKiB - peak.proc.vmHwmKiB);
  const controlPassed =
    process.platform === "linux" &&
    peak.proc.pid === process.pid &&
    peakDeltaKiB >= MINIMUM_DELTA_KIB &&
    vmHwmDeltaKiB !== null &&
    vmHwmDeltaKiB >= MINIMUM_DELTA_KIB &&
    crossCheckDeltaKiB !== null &&
    crossCheckDeltaKiB <= MAX_CROSS_CHECK_DELTA_KIB;

  process.stdout.write(
    JSON.stringify({
      process: "node",
      pid: process.pid,
      nodeVersion: process.version,
      platform: process.platform,
      measurementSource: "process.resourceUsage().maxRSS",
      unit: "KiB",
      bufferMiB,
      baselinePeakKiB: baseline.peakKiB,
      peakKiB: peak.peakKiB,
      peakDeltaKiB,
      baselineVmHwmKiB: baseline.proc.vmHwmKiB,
      vmHwmKiB: peak.proc.vmHwmKiB,
      vmRssKiB: peak.proc.vmRssKiB,
      vmHwmDeltaKiB,
      crossCheckDeltaKiB,
      observerOverheadUs: baseline.overheadUs + peak.overheadUs,
      controlPassed,
    }) + "\n"
  );
  void allocation;
  return controlPassed ? 0 : 2;
}

function parseOptions(args: readonly string[]): Map<string, string> {
  const options = new Map<string, string>();
  for (let index = 0; index < args.length; index++) {
    const key = args[index];
    if (!key?.startsWith("--")) throw new Error("Invalid option: " + String(key));
    if (key === "--self-test" || key === "--campaign" || key === "--sample-worker" || key === "--render-report") {
      options.set(key, "true");
      continue;
    }
    const value = args[index + 1];
    if (!value || value.startsWith("--")) throw new Error("Missing value for " + key);
    options.set(key, value);
    index++;
  }
  return options;
}

function required(options: Map<string, string>, name: string): string {
  const value = options.get(name);
  if (!value) throw new Error("Missing required option " + name);
  return value;
}

async function runSampleWorker(options: Map<string, string>): Promise<WorkerResult> {
  const scenarioPath = required(options, "--scenario");
  const runId = required(options, "--run-id");
  const serviceBaseUrl = required(options, "--url");
  const roadGraphPath = options.get("--road-graph");
  const started = performance.now();
  const baseline = captureNodeMemory();
  const outputDir = mkdtempSync(join(tmpdir(), "routing-lab-memory-cache-"));

  try {
    const [{ runOrtoolsBenchmark }, { computeFormulaFingerprint }] = await Promise.all([import("../../node/benchmarkOrtools"), import("../../core/manifest")]);
    const result = await runOrtoolsBenchmark({
      runId,
      scenarioPath,
      ...(roadGraphPath ? { roadGraphPath } : {}),
      serviceBaseUrl,
      motor: "local",
      formulaId: "preset-modeled-time",
      timeLimitsSec: [1],
      costMetrics: ["duration"],
      includeIndividual: false,
      includeGrouped: true,
      outputDir,
      quiet: true,
    });
    const peak = captureNodeMemory();
    return {
      runId,
      scenarioFingerprint: result.manifest.scenarioFingerprint,
      roadGraphFingerprint: result.manifest.roadGraphFingerprint,
      formulaFingerprint: computeFormulaFingerprint(result.manifest.formula),
      benchmarkStatus: result.manifest.status,
      solverHealth: result.summary.solverHealth,
      deliveryCount: result.summary.deliveryCount,
      packageCount: result.summary.packageCount,
      attempts: result.summary.attempts.map((attempt) => ({
        recipeId: attempt.recipeId,
        status: attempt.status,
        solverStatus: attempt.solverStatus,
        isViable: attempt.isViable,
      })),
      memory: {
        pid: process.pid,
        unit: "KiB",
        baselinePeakKiB: baseline.peakKiB,
        peakKiB: peak.peakKiB,
        peakDeltaKiB: Math.max(0, peak.peakKiB - baseline.peakKiB),
        vmHwmKiB: peak.proc.vmHwmKiB,
        vmRssKiB: peak.proc.vmRssKiB,
        observerOverheadUs: baseline.overheadUs + peak.overheadUs,
      },
      executionMs: performance.now() - started,
    };
  } finally {
    rmSync(outputDir, { recursive: true, force: true });
  }
}

async function reservePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolveListen);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Unable to reserve a local port.");
  const port = address.port;
  await new Promise<void>((resolveClose, reject) => server.close((error) => (error ? reject(error) : resolveClose())));
  return port;
}

function startPythonServer(python: string, serverPath: string, port: number): { process: ChildProcess; output: () => string } {
  const child = spawn(python, ["-u", "-c", PYTHON_SERVER_BOOTSTRAP, serverPath, String(port)], {
    cwd: process.cwd(),
    env: { ...process.env, PYTHONUNBUFFERED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let captured = "";
  const append = (chunk: Buffer) => {
    captured = (captured + chunk.toString("utf8")).slice(-4000);
  };
  child.stdout?.on("data", append);
  child.stderr?.on("data", append);
  return { process: child, output: () => captured };
}

async function waitForHealth(baseUrl: string, child: ChildProcess): Promise<{ version: string | null }> {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw new Error("Python service exited early: " + String(child.exitCode));
    try {
      const response = await fetch(baseUrl + "/health", { signal: AbortSignal.timeout(500) });
      if (response.ok) {
        const body = (await response.json()) as { ortoolsAvailable?: boolean; version?: string };
        if (!body.ortoolsAvailable) throw new Error("OR-Tools is unavailable in the local Python service.");
        return { version: body.version ?? null };
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes("OR-Tools is unavailable")) throw error;
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  throw new Error("Timed out waiting for the local Python service health endpoint.");
}

async function stopPythonServer(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) return;
  const exited = once(child, "exit").then(() => true);
  child.kill("SIGTERM");
  const timeout = new Promise<boolean>((resolveTimeout) => {
    const timer = setTimeout(() => resolveTimeout(false), 3000);
    timer.unref();
  });
  if (!(await Promise.race([exited, timeout]))) child.kill("SIGKILL");
}

function parseWorkerOutput(stdout: string): WorkerResult {
  const lines = stdout.trim().split(/\r?\n/);
  const lastLine = lines[lines.length - 1];
  if (!lastLine) throw new Error("Node worker returned no JSON output.");
  return JSON.parse(lastLine) as WorkerResult;
}

export function summarize(values: readonly number[]): {
  readonly n: number;
  readonly p50: number | null;
  readonly p95: number | null;
  readonly min: number | null;
  readonly max: number | null;
} {
  const sorted = values.filter(Number.isFinite).sort((left, right) => left - right);
  if (!sorted.length) return { n: 0, p50: null, p95: null, min: null, max: null };
  const nearestRank = (percentile: number) => sorted[Math.ceil(percentile * sorted.length) - 1] ?? null;
  return {
    n: sorted.length,
    p50: nearestRank(0.5),
    p95: nearestRank(0.95),
    min: sorted[0] ?? null,
    max: sorted[sorted.length - 1] ?? null,
  };
}

function formatSummary(summary: ReturnType<typeof summarize>): string {
  return (
    String(summary.min ?? "indisponível") +
    "/" +
    String(summary.p50 ?? "indisponível") +
    "/" +
    String(summary.p95 ?? "indisponível") +
    "/" +
    String(summary.max ?? "indisponível") +
    " (n=" +
    summary.n +
    ")"
  );
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function formatReport(input: {
  readonly cases: readonly CampaignCase[];
  readonly samples: readonly CampaignSample[];
  readonly environment: Record<string, unknown>;
  readonly calibration: { readonly node: Record<string, unknown> | null; readonly python: Record<string, unknown> | null };
  readonly expectedRuns: number;
  readonly startedAt: string;
  readonly finishedAt: string;
}): string {
  const nodeCalibrationPassed = input.calibration.node?.controlPassed === true;
  const pythonCalibrationPassed = input.calibration.python?.controlPassed === true;
  const calibrationPassed = nodeCalibrationPassed && pythonCalibrationPassed;
  const lines = [
    "# TASK-SPIKE-008 — Medição de memória e cache",
    "",
    "## Resultado do instrumento",
    "",
    "Calibração no host atual: " + (calibrationPassed ? "passou nos controles Node e Python." : "inconclusiva; pelo menos um controle não passou."),
    "Cada amostra usa processos Node e Python separados. O pico de cada processo é reportado por seu PID; os valores não são somados. A coorte mede processos novos por amostra, não uma inicialização fria do cache de páginas do sistema.",
    "",
    "## Ambiente",
    "",
    ...Object.entries(input.environment).map(([key, value]) => "- **" + key + ":** " + String(value)),
    "",
    "## Calibração dos contadores",
    "",
    "- Node: controle " +
      String(nodeCalibrationPassed ? "passou" : "inconclusivo") +
      "; delta do high-water " +
      String(input.calibration.node?.peakDeltaKiB ?? "indisponível") +
      " KiB; diferença para VmHWM " +
      String(input.calibration.node?.crossCheckDeltaKiB ?? "indisponível") +
      " KiB.",
    "- Python: controle " +
      String(pythonCalibrationPassed ? "passou" : "inconclusivo") +
      "; delta de ru_maxrss " +
      String(input.calibration.python?.peakDeltaKiB ?? "indisponível") +
      " KiB; diferença para VmHWM " +
      String(input.calibration.python?.crossCheckDeltaKiB ?? "indisponível") +
      " KiB.",
    "",
    "## Coortes",
    "",
    "| Caso | Esperado | Amostras n/válidas/falhas | Fingerprints | Node min/p50/p95/max KiB | Python VmHWM min/p50/p95/max KiB |",
    "|---|---:|---:|---|---:|---:|",
  ];
  const cohortNotes: string[] = [];
  for (const fixture of input.cases) {
    const samples = input.samples.filter((sample) => sample.caseId === fixture.id);
    const valid = samples.filter((sample) => sample.status === "completed");
    const node = summarize(valid.map((sample) => sample.worker?.memory.peakKiB ?? NaN));
    const python = summarize(valid.map((sample) => sample.pythonVmHwmKiB ?? NaN));
    const nodeOverhead = summarize(valid.map((sample) => sample.worker?.memory.observerOverheadUs ?? NaN));
    const pythonOverhead = summarize(valid.map((sample) => sample.pythonObserverOverheadUs ?? NaN));
    const fingerprintKeys = ["scenarioFingerprint", "roadGraphFingerprint", "formulaFingerprint"] as const;
    const fingerprintsStable =
      valid.length === input.expectedRuns &&
      samples.length === input.expectedRuns &&
      fingerprintKeys.every((key) => valid.every((sample) => Boolean(sample.worker?.[key])) && new Set(valid.map((sample) => sample.worker?.[key])).size === 1);
    lines.push(
      "| " +
        fixture.id +
        " | " +
        fixture.expectedDeliveryCount +
        " entregas / " +
        fixture.expectedPackageCount +
        " pacotes | " +
        samples.length +
        "/" +
        valid.length +
        "/" +
        (samples.length - valid.length) +
        " | " +
        (fingerprintsStable ? "estáveis" : "inconclusivo") +
        " | " +
        formatSummary(node) +
        " | " +
        formatSummary(python) +
        " |"
    );
    cohortNotes.push(
      "",
      "Falhas em " + fixture.id + ": " + (samples.length - valid.length) + " de " + samples.length + " amostras; as tentativas inconclusivas continuam em metrics.json.",
      "Overhead de observação em " + fixture.id + " (µs, min/p50/p95/max): Node " + formatSummary(nodeOverhead) + "; leitura procfs Python " + formatSummary(pythonOverhead) + "."
    );
  }
  lines.push(
    ...cohortNotes,
    "",
    "## Cache",
    "",
    "Regime aplicado: processo novo por amostra, com estado de aplicação vazio. O benchmark cria provedores por execução; o serviço Python mantém HTTP, mas executa o solver por requisição e não mantém cache de rota/solução. Portanto não há coorte aquecida de cache de aplicação neste ciclo. JIT, cache de páginas do sistema e ruído do host não foram controlados e não são chamados de cache de rota.",
    "",
    "## Classificação de domínio",
    "",
    ...input.cases.map((fixture) => "- **" + fixture.id + " — " + fixture.domainClassification + ":** " + fixture.domainNote),
    "",
    "A campanha mede memória e não executa auditoria de qualidade da rota. Ela não demonstra defeito funcional nem ótimo. A agregação canônica do controle permanece normal; endereço e número sem dado que identifique pessoa continuam visíveis.",
    "",
    "## Falhas e dados brutos",
    "",
    "metrics.json preserva cada tentativa, PID, fonte, fingerprint, delta, resultado do solver, versão e overhead. cases.json declara fixtures, configuração e regime. O intervalo da campanha foi " +
      input.startedAt +
      " a " +
      input.finishedAt +
      ".",
    "",
    "## Limites",
    "",
    "O high-water é acumulado durante a vida do processo; o isolamento limita cada processo a uma amostra. Procfs é específico de Linux. A medição não cobre consumo agregado da árvore, cache frio do sistema, referência humana, uso em campo, qualidade de rota ou desempenho operacional.",
    ""
  );
  return lines.join("\n");
}

async function renderReport(outputDirectory?: string): Promise<void> {
  const { createCampaignLogger } = await import("../../node/campaignLogger");
  const logger = createCampaignLogger();
  const outputDir = resolve(outputDirectory ?? ".mentor-saidas/routing-lab/TASK-SPIKE-008");
  const casesArtifact = JSON.parse(readFileSync(join(outputDir, "cases.json"), "utf8")) as {
    readonly seriesId: string;
    readonly runsPerCase: number;
    readonly cases: CampaignCase[];
  };
  const metrics = JSON.parse(readFileSync(join(outputDir, "metrics.json"), "utf8")) as {
    readonly seriesId: string;
    readonly state: string;
    readonly startedAt: string;
    readonly finishedAt: string | null;
    readonly environment: Record<string, unknown>;
    readonly calibration: { readonly node: Record<string, unknown> | null; readonly python: Record<string, unknown> | null };
    readonly samples: CampaignSample[];
  };
  if (metrics.state !== "completed" || metrics.finishedAt === null || metrics.seriesId !== casesArtifact.seriesId) {
    throw new Error("Cannot render report: cases and completed metrics must belong to the same campaign.");
  }
  const report = formatReport({
    cases: casesArtifact.cases,
    samples: metrics.samples,
    environment: metrics.environment,
    calibration: metrics.calibration,
    expectedRuns: casesArtifact.runsPerCase,
    startedAt: metrics.startedAt,
    finishedAt: metrics.finishedAt,
  });
  writeFileSync(join(outputDir, "report.md"), report, "utf8");
  logger.info({ event: "campaign.completed", mode: "report-render", seriesId: metrics.seriesId }, "campaign.completed");
}

async function runCampaign(runs: number, outputDirectory?: string): Promise<void> {
  const { createCampaignLogger } = await import("../../node/campaignLogger");
  const logger = createCampaignLogger();
  if (process.platform !== "linux") throw new Error("This SPIKE campaign requires Linux procfs.");
  const outputDir = resolve(outputDirectory ?? ".mentor-saidas/routing-lab/TASK-SPIKE-008");
  mkdirSync(outputDir, { recursive: true });
  const fixtures: CampaignCase[] = [
    {
      id: "synthetic-quality-8",
      title: "Synthetic baseline quality control (8 deliveries)",
      scenarioPath: resolve("__utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json"),
      roadGraphPath: null,
      expectedDeliveryCount: 8,
      expectedPackageCount: 8,
      domainClassification: "inconclusivo",
      domainNote: "A fixture sintética de oito entregas continua inconclusiva para qualidade ótima conforme F1; esta campanha não reavalia sua rota.",
    },
    {
      id: "rf095-control-3-addresses-5-packages",
      title: "Controle local RF-095",
      scenarioPath: resolve(".mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json"),
      roadGraphPath: resolve(".mentor-saidas/routing-lab/TASK-RF-095/control/graph.json"),
      expectedDeliveryCount: 3,
      expectedPackageCount: 5,
      domainClassification: "comportamento normal",
      domainNote: "Três endereços canônicos com cinco pacotes são o controle de agregação normal; menor contagem de pontos não significa perda.",
    },
  ];
  for (const fixture of fixtures) {
    if (!existsSync(fixture.scenarioPath)) throw new Error("Scenario not found: " + fixture.scenarioPath);
    if (fixture.roadGraphPath && !existsSync(fixture.roadGraphPath)) throw new Error("Road graph not found: " + fixture.roadGraphPath);
  }

  const python = process.env.ROUTING_LAB_PYTHON ?? "python3";
  const pythonVersionResult = spawnSync(python, ["--version"], { encoding: "utf8", timeout: 10_000 });
  if (pythonVersionResult.error || pythonVersionResult.status !== 0) {
    throw new Error("Cannot execute the configured Python runtime: " + String(pythonVersionResult.error ?? pythonVersionResult.stderr));
  }
  const pythonVersion = (pythonVersionResult.stdout || pythonVersionResult.stderr).trim();
  const startedAt = new Date().toISOString();
  const seriesId = "memory-cache-" + startedAt.replace(/[:.]/g, "-");
  logger.info({ event: "campaign.started", seriesId, runsPerCase: runs, cases: fixtures.length }, "campaign.started");
  const casesPath = join(outputDir, "cases.json");
  const metricsPath = join(outputDir, "metrics.json");
  const reportPath = join(outputDir, "report.md");
  const casesArtifact = {
    schemaVersion: 1,
    seriesId,
    runsPerCase: runs,
    comparison: {
      motor: "local",
      formulaId: "preset-modeled-time",
      timeLimitSeconds: 1,
      groupingMode: "grouped",
      costMetric: "duration",
    },
    cacheRegime: {
      id: "fresh-process",
      applicationCache: "empty at each sample",
      osPageCache: "uncontrolled",
      warmCohort: "not applicable unless a persistent application route/solution cache is found",
    },
    cases: fixtures,
  };
  writeJson(casesPath, casesArtifact);

  const metrics: {
    schemaVersion: number;
    seriesId: string;
    state: "running" | "completed";
    startedAt: string;
    finishedAt: string | null;
    environment: Record<string, unknown>;
    calibration: { node: Record<string, unknown> | null; python: Record<string, unknown> | null };
    samples: CampaignSample[];
  } = {
    schemaVersion: 1,
    seriesId,
    state: "running",
    startedAt,
    finishedAt: null,
    environment: {
      nodeVersion: process.version,
      pythonVersion,
      kernel: release(),
      platform: platform(),
      architecture: arch(),
      logicalCpus: cpus().length,
      cacheRegime: "fresh process per sample; OS page cache uncontrolled",
    },
    calibration: { node: null, python: null },
    samples: [],
  };
  writeJson(metricsPath, metrics);

  const probeDirectory = resolve("__utilidades-back-office__/routing-lab/spikes/memory-cache");
  const nodeProbe = resolve(probeDirectory, "probe.ts");
  const pythonProbe = resolve(probeDirectory, "probe.py");
  const nodeProbeExecutable = resolve(process.cwd(), "node_modules/.bin/tsx");
  const serverPath = resolve("__utilidades-back-office__/routing-lab/providers/ortoolsServer.py");
  const calibrationNode = spawnSync(process.execPath, [nodeProbeExecutable, nodeProbe, "--self-test", "--buffer-mib", "64"], {
    cwd: process.cwd(),
    encoding: "utf8",
    timeout: 30_000,
  });
  const calibrationPython = spawnSync(python, [pythonProbe, "--self-test", "--buffer-mib", "64"], {
    cwd: process.cwd(),
    encoding: "utf8",
    timeout: 30_000,
  });
  if (calibrationNode.status === 0) metrics.calibration.node = JSON.parse(calibrationNode.stdout.trim()) as Record<string, unknown>;
  if (calibrationPython.status === 0) metrics.calibration.python = JSON.parse(calibrationPython.stdout.trim()) as Record<string, unknown>;
  writeJson(metricsPath, metrics);

  for (const fixture of fixtures) {
    for (let repetition = 1; repetition <= runs; repetition++) {
      const runId = seriesId + "-" + fixture.id + "-r" + String(repetition).padStart(2, "0");
      let server: ReturnType<typeof startPythonServer> | null = null;
      let sample: CampaignSample;
      try {
        const port = await reservePort();
        server = startPythonServer(python, serverPath, port);
        const baseUrl = "http://127.0.0.1:" + port;
        const health = await waitForHealth(baseUrl, server.process);
        const pythonPid = server.process.pid ?? null;
        if (pythonPid === null) throw new Error("Python server did not expose a PID.");
        const baselineStarted = performance.now();
        const pythonBaseline = readProcStatus(pythonPid);
        const baselineObserverOverheadUs = Math.round((performance.now() - baselineStarted) * 1000);
        if (pythonBaseline.pid !== pythonPid || pythonBaseline.vmHwmKiB === null) {
          throw new Error("Unable to read the live Python service high-water from procfs.");
        }

        const workerResult = spawnSync(
          process.execPath,
          [
            nodeProbeExecutable,
            nodeProbe,
            "--sample-worker",
            "--scenario",
            fixture.scenarioPath,
            "--run-id",
            runId,
            "--url",
            baseUrl,
            ...(fixture.roadGraphPath ? ["--road-graph", fixture.roadGraphPath] : []),
          ],
          { cwd: process.cwd(), encoding: "utf8", timeout: 120_000, maxBuffer: 8 * 1024 * 1024 }
        );
        if (workerResult.error) throw workerResult.error;
        if (workerResult.status !== 0) {
          throw new Error("Node worker failed: " + (workerResult.stderr || workerResult.stdout).slice(-3000));
        }
        const worker = parseWorkerOutput(workerResult.stdout);
        const afterStarted = performance.now();
        const pythonAfter = readProcStatus(pythonPid);
        const afterObserverOverheadUs = Math.round((performance.now() - afterStarted) * 1000);
        if (pythonAfter.pid !== pythonPid || pythonAfter.vmHwmKiB === null) {
          throw new Error("Unable to read the Python service high-water after the benchmark.");
        }
        const pythonDelta = pythonAfter.vmHwmKiB - pythonBaseline.vmHwmKiB!;
        const solverAvailable = worker.solverHealth.available;
        const hasViableOrtoolsAttempt = worker.attempts.some((attempt) => attempt.recipeId.includes("ortools") && attempt.isViable);
        const measurementComplete = solverAvailable && hasViableOrtoolsAttempt;
        sample = {
          caseId: fixture.id,
          repetition,
          runId,
          status: measurementComplete ? "completed" : "inconclusivo",
          pythonPid,
          pythonBaselineVmHwmKiB: pythonBaseline.vmHwmKiB,
          pythonVmHwmKiB: pythonAfter.vmHwmKiB,
          pythonVmRssKiB: pythonAfter.vmRssKiB,
          pythonVmHwmDeltaKiB: Math.max(0, pythonDelta),
          pythonObserverOverheadUs: baselineObserverOverheadUs + afterObserverOverheadUs,
          pythonVersion,
          ortoolsVersion: health.version,
          worker,
          ...(!measurementComplete ? { error: solverAvailable ? "No viable OR-Tools attempt completed." : "OR-Tools service health was unavailable." } : {}),
        };
      } catch (error) {
        sample = {
          caseId: fixture.id,
          repetition,
          runId,
          status: "inconclusivo",
          pythonPid: server?.process.pid ?? null,
          pythonBaselineVmHwmKiB: null,
          pythonVmHwmKiB: null,
          pythonVmRssKiB: null,
          pythonVmHwmDeltaKiB: null,
          pythonObserverOverheadUs: null,
          pythonVersion,
          ortoolsVersion: null,
          worker: null,
          error: (error instanceof Error ? error.message : String(error)) + (server?.output() ? "\n" + server.output() : ""),
        };
      } finally {
        if (server) await stopPythonServer(server.process);
      }
      metrics.samples.push(sample);
      writeJson(metricsPath, metrics);
      logger.info(
        {
          event: "campaign.sample",
          caseId: fixture.id,
          repetition,
          runsPerCase: runs,
          status: sample.status,
          nodePid: sample.worker?.memory.pid ?? null,
          pythonPid: sample.pythonPid,
        },
        "campaign.sample"
      );
    }
  }

  const finishedAt = new Date().toISOString();
  metrics.state = "completed";
  metrics.finishedAt = finishedAt;
  writeJson(metricsPath, metrics);
  writeFileSync(
    reportPath,
    formatReport({ cases: fixtures, samples: metrics.samples, environment: metrics.environment, calibration: metrics.calibration, expectedRuns: runs, startedAt, finishedAt }),
    "utf8"
  );
  logger.info(
    { event: "campaign.completed", seriesId, samples: metrics.samples.length, failedSamples: metrics.samples.filter((sample) => sample.status !== "completed").length },
    "campaign.completed"
  );
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options = parseOptions(args);
  if (options.has("--self-test")) {
    const bufferMiB = Number(options.get("--buffer-mib") ?? "64");
    if (!Number.isSafeInteger(bufferMiB) || bufferMiB < 48 || bufferMiB > 1024) throw new Error("--buffer-mib must be 48..1024.");
    process.exitCode = runSelfTest(bufferMiB);
    return;
  }
  if (options.has("--sample-worker")) {
    const result = await runSampleWorker(options);
    process.stdout.write(JSON.stringify(result) + "\n");
    return;
  }
  if (options.has("--render-report")) {
    await renderReport(options.get("--out-dir"));
    return;
  }
  if (options.has("--campaign")) {
    const runs = Number(options.get("--runs") ?? "30");
    if (!Number.isSafeInteger(runs) || runs < 1 || runs > 100) throw new Error("--runs must be 1..100.");
    await runCampaign(runs, options.get("--out-dir"));
    return;
  }
  throw new Error("Use --self-test, --sample-worker, --campaign, or --render-report.");
}

const currentFile = fileURLToPath(import.meta.url);
if (resolve(process.argv[1] ?? "") === currentFile) {
  main().catch(async (error: unknown) => {
    const { createCampaignLogger } = await import("../../node/campaignLogger");
    createCampaignLogger().error({ event: "campaign.failed", errorType: error instanceof Error ? "Error" : "UnknownError" }, "campaign.failed");
    process.exitCode = 1;
  });
}
