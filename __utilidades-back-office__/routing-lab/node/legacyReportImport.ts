import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface LegacyStrategyResult {
  readonly strategy: string;
  readonly file: string;
  readonly sha256: string;
  readonly status: string;
  readonly vehicleDistanceMeters: number;
  readonly modeledTimeSeconds: number;
  readonly startPointId: string;
}

export interface LegacyReportSummary {
  readonly runId: string;
  readonly routeNumber: string;
  readonly evaluatedCaseId: string;
  readonly workbook: string;
  readonly results: readonly LegacyStrategyResult[];
  readonly summaryMarkdown?: string;
}

/**
 * Lê e estrutura um relatório de execução histórica legado de auto-fundamentals.
 * Operação puramente de leitura em disco; sem efeitos colaterais.
 */
export function loadLegacyReport(runDirPath: string): LegacyReportSummary | null {
  if (!existsSync(runDirPath)) {
    return null;
  }

  const manifestPath = join(runDirPath, "manifest.json");
  if (!existsSync(manifestPath)) {
    return null;
  }

  try {
    const rawManifest = JSON.parse(readFileSync(manifestPath, "utf-8"));
    const results: LegacyStrategyResult[] = (rawManifest.files || []).map((f: Record<string, unknown>) => ({
      strategy: String(f.strategy || ""),
      file: String(f.file || ""),
      sha256: String(f.sha256 || ""),
      status: String(f.status || ""),
      vehicleDistanceMeters: Number(f.vehicleDistanceMeters || 0),
      modeledTimeSeconds: Number(f.modeledTimeSeconds || 0),
      startPointId: String(f.startPointId || ""),
    }));

    let summaryMarkdown: string | undefined;
    const summaryPath = join(runDirPath, "summary.md");
    if (existsSync(summaryPath)) {
      summaryMarkdown = readFileSync(summaryPath, "utf-8");
    }

    return {
      runId: String(rawManifest.runId || ""),
      routeNumber: String(rawManifest.routeNumber || ""),
      evaluatedCaseId: String(rawManifest.evaluatedCase?.caseId || ""),
      workbook: String(rawManifest.evaluatedCase?.workbook || ""),
      results,
      summaryMarkdown,
    };
  } catch {
    return null;
  }
}

/**
 * Lista os identificadores de todas as rodadas legadas salvas no diretório base.
 */
export function listLegacyRuns(baseOutputDir = ".mentor-saidas/auto-fundamentals"): string[] {
  if (!existsSync(baseOutputDir)) {
    return [];
  }

  return readdirSync(baseOutputDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}
