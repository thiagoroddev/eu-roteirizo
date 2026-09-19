import { describe, expect, it } from "vitest";
import { listLegacyRuns, loadLegacyReport } from "./legacyReportImport";

describe("node/legacyReportImport - Leitura de Relatórios Legados da Spike", () => {
  it("lista rodadas legadas presentes em .mentor-saidas/auto-fundamentals", () => {
    const runs = listLegacyRuns();
    expect(runs.length).toBeGreaterThan(0);
    expect(runs).toContain("roteiro-1-2026-09-12T20-53-48-880Z");
  });

  it("carrega manifest e summary da rodada final do Caso 1", () => {
    const reportPath = ".mentor-saidas/auto-fundamentals/roteiro-1-2026-09-12T20-53-48-880Z";
    const report = loadLegacyReport(reportPath);

    expect(report).not.toBeNull();
    expect(report!.routeNumber).toBe("1");
    expect(report!.evaluatedCaseId).toBe("case-003");
    expect(report!.results).toHaveLength(3);

    const individual = report!.results.find((r) => r.strategy === "individual");
    expect(individual).toBeDefined();
    expect(individual!.file).toBe("1-r60-c120-sem-agrupamento.json");
    expect(individual!.status).toBe("complete");
    expect(individual!.vehicleDistanceMeters).toBeCloseTo(11514.75, 1);
    expect(individual!.modeledTimeSeconds).toBeCloseTo(8923.38, 1);

    expect(report!.summaryMarkdown).toContain("Otimização multi-início");
  });

  it("retorna null para diretórios inexistentes ou inválidos", () => {
    const report = loadLegacyReport(".mentor-saidas/diretorio-inexistente-xyz");
    expect(report).toBeNull();
  });
});
