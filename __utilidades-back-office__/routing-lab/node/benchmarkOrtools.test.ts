import { describe, it, expect, vi, afterAll, afterEach } from "vitest";
import { mkdtempSync, existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseBenchmarkCliArgs, extractSolverDurationMs, classifySolverStatus, formatBenchmarkMarkdown, runOrtoolsBenchmark, type BenchmarkRunSummary } from "./benchmarkOrtools";
import type { OrtoolsSolveResponse } from "../spikes/ortools/contracts";

describe("benchmarkOrtools.ts - Benchmark comparativo OR-Tools", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "benchmark-ortools-test-"));
  const originalFetch = globalThis.fetch;

  afterAll(() => {
    try {
      rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // noop
    }
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("1. Parsing de argumentos CLI (parseBenchmarkCliArgs)", () => {
    it("faz o parsing correto de parâmetros de tempo, métricas, cenários e modos", () => {
      const args = [
        "--scenario",
        "caminho/cenario.json",
        "--synthetic",
        "20",
        "--motor",
        "local-time",
        "--formula",
        "preset-modeled-time",
        "--url",
        "http://127.0.0.1:5050",
        "--time-limits",
        "2,5,10",
        "--metrics",
        "duration,distance",
        "--out-dir",
        "/tmp/saida",
        "--only-individual",
      ];

      const opts = parseBenchmarkCliArgs(args);

      expect(opts.scenarioPath).toBe("caminho/cenario.json");
      expect(opts.syntheticPointCount).toBe(20);
      expect(opts.motor).toBe("local-time");
      expect(opts.formulaId).toBe("preset-modeled-time");
      expect(opts.serviceBaseUrl).toBe("http://127.0.0.1:5050");
      expect(opts.timeLimitsSec).toEqual([2, 5, 10]);
      expect(opts.costMetrics).toEqual(["duration", "distance"]);
      expect(opts.outputDir).toBe("/tmp/saida");
      expect(opts.includeIndividual).toBe(true);
      expect(opts.includeGrouped).toBe(false);
    });
  });

  describe("2. Isolamento de tempos (extractSolverDurationMs)", () => {
    it("extrai o tempo isolado do solver OR-Tools dos diagnósticos", () => {
      const diagnostics = ["Google OR-Tools v9.11.4210 [ROUTING_SUCCESS]", "Custo calculado pelo solver: 1250 (veículo: 1250, serviço: 0)", "Tempo de resolução (solver): 142 ms"];

      const duration = extractSolverDurationMs(diagnostics);
      expect(duration).toBe(142);
    });

    it("retorna null quando a receita não é OR-Tools ou não possui a métrica", () => {
      const diagnostics = ["Heurística do Vizinho Mais Próximo concluída com sucesso."];
      const duration = extractSolverDurationMs(diagnostics);
      expect(duration).toBeNull();
    });
  });

  describe("3. Discriminação rigorosa de status (classifySolverStatus)", () => {
    it("classifica ROUTING_SUCCESS como viável, sem alegar ótimo global", () => {
      const diagnostics = ["Google OR-Tools v9.11.4210 [ROUTING_SUCCESS]", "Solução encontrada em 50ms"];

      const res = classifySolverStatus("ortools-individual-v1", "completed", diagnostics);
      expect(res.isViable).toBe(true);
      expect(res.solverStatus).toBe("VIÁVEL (ROUTING_SUCCESS)");
    });

    it("classifica timeout (ROUTING_FAIL_TIMEOUT) como inviável", () => {
      const diagnostics = ["Google OR-Tools falhou ou não encontrou rota viável [ROUTING_FAIL_TIMEOUT]"];

      const res = classifySolverStatus("ortools-individual-v1", "failed", diagnostics);
      expect(res.isViable).toBe(false);
      expect(res.solverStatus).toBe("TIMEOUT (ROUTING_FAIL_TIMEOUT)");
    });

    it("classifica serviço indisponível ou offline", () => {
      const diagnostics = ["Serviço local inacessível: Connection refused"];

      const res = classifySolverStatus("ortools-individual-v1", "failed", diagnostics);
      expect(res.isViable).toBe(false);
      expect(res.solverStatus).toBe("FALHA / SERVIÇO INDISPONÍVEL");
    });

    it("classifica baseline local como heurística local", () => {
      const res = classifySolverStatus("nearest-neighbor-road-v1", "completed", []);
      expect(res.isViable).toBe(true);
      expect(res.solverStatus).toBe("HEURÍSTICA LOCAL");
    });
  });

  describe("4. Formatação de relatório Markdown (formatBenchmarkMarkdown)", () => {
    it("inclui isolamento de tempos e nota explícita sobre ausência de garantia de ótimo global", () => {
      const mockSummary: BenchmarkRunSummary = {
        runId: "bench_test_01",
        generatedAt: "2026-10-08T12:00:00Z",
        scenarioName: "Cenário Teste",
        deliveryCount: 10,
        packageCount: 10,
        motor: "local",
        formulaName: "Tempo Total Modelado",
        formulaUnit: "segundos",
        matrixBuildMs: 35,
        matrixDurationsMs: { deliveries: 35 },
        commonPreparationMs: 41,
        serviceBaseUrl: "http://127.0.0.1:5050",
        solverHealth: { available: true, version: "9.11.4210" },
        attempts: [
          {
            recipeId: "nearest-neighbor-road-v1",
            recipeName: "Vizinho Mais Próximo",
            category: "baseline",
            groupingMode: "individual",
            status: "completed",
            score: 1500,
            vehicleDistanceMeters: 4500,
            vehicleTravelSeconds: 600,
            walkingDistanceMeters: 0,
            walkingSeconds: 0,
            totalModeledTimeSeconds: 1500,
            operationsUsed: 10,
            executionDurationMs: 12,
            solveDurationMs: null,
            solverStatus: "HEURÍSTICA LOCAL",
            isViable: true,
            deltaScorePercentVsBestBaseline: 0,
            deltaDistancePercentVsBestBaseline: 0,
            deltaDurationPercentVsBestBaseline: 0,
            diagnostics: [],
          },
          {
            recipeId: "ortools-ind-duration-5s",
            recipeName: "OR-Tools Ind (Tempo 5s)",
            category: "ortools",
            groupingMode: "individual",
            costMetric: "duration",
            timeLimitSec: 5,
            status: "completed",
            score: 1350,
            vehicleDistanceMeters: 4100,
            vehicleTravelSeconds: 520,
            walkingDistanceMeters: 0,
            walkingSeconds: 0,
            totalModeledTimeSeconds: 1350,
            operationsUsed: 50,
            executionDurationMs: 120,
            solveDurationMs: 95,
            solverStatus: "VIÁVEL (ROUTING_SUCCESS)",
            isViable: true,
            deltaScorePercentVsBestBaseline: -10.0,
            deltaDistancePercentVsBestBaseline: -8.89,
            deltaDurationPercentVsBestBaseline: -10.0,
            diagnostics: ["Tempo de resolução (solver): 95 ms"],
          },
        ],
        bestBaselineIndividual: {
          recipeId: "nearest-neighbor-road-v1",
          recipeName: "Vizinho Mais Próximo",
          category: "baseline",
          groupingMode: "individual",
          status: "completed",
          score: 1500,
          vehicleDistanceMeters: 4500,
          vehicleTravelSeconds: 600,
          walkingDistanceMeters: 0,
          walkingSeconds: 0,
          totalModeledTimeSeconds: 1500,
          operationsUsed: 10,
          executionDurationMs: 12,
          solveDurationMs: null,
          solverStatus: "HEURÍSTICA LOCAL",
          isViable: true,
          deltaScorePercentVsBestBaseline: 0,
          deltaDistancePercentVsBestBaseline: 0,
          deltaDurationPercentVsBestBaseline: 0,
          diagnostics: [],
        },
      };

      const md = formatBenchmarkMarkdown(mockSummary);

      expect(md).toContain("# Relatório de Benchmark Comparativo: Google OR-Tools vs Heurísticas");
      expect(md).toContain("Tempo medido das matrizes viárias:** **35 ms**");
      expect(md).toContain("Preparação comum integral:** **41 ms**");
      expect(md).toContain("Discriminação de Status Heurístico vs Ótimo Global");
      expect(md).toContain("Não equivale a uma prova matemática de ótimo global");
      expect(md).toContain("ROUTING_SUCCESS");
      expect(md).toContain("Vizinho Mais Próximo");
      expect(md).toContain("OR-Tools Ind (Tempo 5s)");
      expect(md).toContain("95 ms");
      expect(md).toContain("-10.0%");
    });
  });

  describe("5. Execução ponta a ponta com mock do solver (runOrtoolsBenchmark)", () => {
    it("executa benchmark comparativo completo isolando tempos e gerando artefatos", async () => {
      // Mock de fetch simulando resposta do servidor OR-Tools local
      globalThis.fetch = vi.fn().mockImplementation(async (url: string | URL, init?: RequestInit) => {
        const urlStr = String(url);
        if (urlStr.includes("/health")) {
          return {
            ok: true,
            json: async () => ({ ortoolsAvailable: true, version: "9.11.4210" }),
          } as Response;
        }

        if (urlStr.includes("/solve")) {
          let nodeIds = ["del_syn_pt_001", "del_syn_pt_002", "del_syn_pt_003"];
          try {
            if (typeof init?.body === "string") {
              const body = JSON.parse(init.body);
              if (Array.isArray(body.nodeIds) && body.nodeIds.length > 0) {
                nodeIds = body.nodeIds;
              }
            }
          } catch {
            // noop
          }

          const fakeResponse: OrtoolsSolveResponse = {
            status: "SUCCESS",
            rawStatusName: "ROUTING_SUCCESS",
            sequence: nodeIds,
            orderIndices: nodeIds.map((_, i) => i),
            vehicleCost: 500,
            serviceCost: 300,
            totalCost: 800,
            solveDurationMs: 45,
            solverVersion: "9.11.4210",
            diagnostics: ["Tempo de resolução (solver): 45 ms"],
          };

          return {
            ok: true,
            json: async () => fakeResponse,
          } as Response;
        }

        return {
          ok: false,
          status: 404,
          json: async () => ({ error: "Not found" }),
        } as Response;
      });

      const outDir = join(tempDir, "run_e2e");

      const result = await runOrtoolsBenchmark({
        runId: "bench_e2e_test",
        syntheticPointCount: 3,
        timeLimitsSec: [2],
        costMetrics: ["duration"],
        includeIndividual: true,
        includeGrouped: false,
        outputDir: outDir,
        quiet: true,
      });

      expect(result.summary.runId).toBe("bench_e2e_test");
      expect(result.summary.deliveryCount).toBe(3);
      expect(typeof result.summary.matrixBuildMs).toBe("number");
      expect(typeof result.summary.commonPreparationMs).toBe("number");
      expect(result.matrices).toEqual([expect.objectContaining({ matrixId: "deliveries", durationMs: expect.any(Number), rows: expect.any(Array) })]);
      expect(result.matrices[0]?.rows.length).toBe(3);
      expect(result.summary.solverHealth.available).toBe(true);

      // Verifica arquivos gerados
      expect(existsSync(result.jsonReportPath)).toBe(true);
      expect(existsSync(result.mdReportPath)).toBe(true);

      const jsonContent = JSON.parse(readFileSync(result.jsonReportPath, "utf8"));
      expect(jsonContent.runId).toBe("bench_e2e_test");

      // Verifica tentativa OR-Tools
      const ortAttempt = result.summary.attempts.find((a) => a.recipeId.includes("ortools"));
      expect(ortAttempt).toBeDefined();
      expect(ortAttempt?.solveDurationMs).toBe(45);
      expect(ortAttempt?.solverStatus).toBe("VIÁVEL (ROUTING_SUCCESS)");
      expect(ortAttempt?.isViable).toBe(true);

      // Verifica baseline (Nearest Neighbor)
      const nnAttempt = result.summary.attempts.find((a) => a.recipeId.includes("nearest-neighbor"));
      expect(nnAttempt).toBeDefined();
      expect(nnAttempt?.solveDurationMs).toBeNull();
      expect(nnAttempt?.solverStatus).toBe("HEURÍSTICA LOCAL");
    });

    it("mantém resiliência e reporta status adequado quando servidor OR-Tools está offline", async () => {
      globalThis.fetch = vi.fn().mockImplementation(async () => {
        throw new Error("Connection refused");
      });

      const outDir = join(tempDir, "run_offline");

      const result = await runOrtoolsBenchmark({
        runId: "bench_offline_test",
        syntheticPointCount: 3,
        timeLimitsSec: [2],
        costMetrics: ["duration"],
        includeIndividual: true,
        includeGrouped: false,
        outputDir: outDir,
        quiet: true,
      });

      expect(result.summary.solverHealth.available).toBe(false);

      const ortAttempt = result.summary.attempts.find((a) => a.recipeId.includes("ortools"));
      expect(ortAttempt).toBeDefined();
      expect(ortAttempt?.isViable).toBe(false);
      expect(ortAttempt?.solverStatus).toContain("FALHA");

      // Baselines continuam funcionando
      const nnAttempt = result.summary.attempts.find((a) => a.recipeId.includes("nearest-neighbor"));
      expect(nnAttempt?.isViable).toBe(true);
    });
  });
});
