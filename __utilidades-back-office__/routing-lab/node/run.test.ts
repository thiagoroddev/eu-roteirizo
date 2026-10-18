import { describe, it, expect, afterAll, vi } from "vitest";
import { parseCliArgs, runLabCli } from "./run";
import { mkdtempSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createIndividualScenario } from "../core/scenario";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { handleWorkerMessage, setPostMessageForTest } from "../browser/lab.worker";
import type { LabWorkerResponse } from "../browser/workerProtocol";
import { at, blockGraph } from "../core/__fixtures__/blockGraph";
import { assignVehicleAnchors } from "../core/vehicleAnchor";
import { fakeValhallaFetch } from "../providers/__fixtures__/fakeValhalla";
import { haversine } from "../../../src/utils/routing/geo";

describe("node/run.ts - Executor de Linha de Comando (CLI)", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "routing-lab-cli-test-"));

  afterAll(() => {
    try {
      rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // noop
    }
  });

  it("executa rodada completa via CLI e gera summary.json e summary.md", async () => {
    const manifest = await runLabCli({
      runId: "test_cli_run_001",
      outputDir: tempDir,
      recipeIds: ["imported-order-individual", "nearest-neighbor-road-v1"],
      maxOperations: 500,
    });

    expect(manifest.runId).toBe("test_cli_run_001");
    expect(manifest.status).toBe("completed");
    expect(manifest.attempts).toHaveLength(2);

    const jsonPath = join(tempDir, "summary.json");
    const mdPath = join(tempDir, "summary.md");

    expect(existsSync(jsonPath)).toBe(true);
    expect(existsSync(mdPath)).toBe(true);

    const savedJson = JSON.parse(readFileSync(jsonPath, "utf8"));
    expect(savedJson.runId).toBe("test_cli_run_001");
    expect(savedJson.attempts).toHaveLength(2);

    const savedMd = readFileSync(mdPath, "utf8");
    expect(savedMd).toContain("# Relatório de Rodada de Laboratório: test_cli_run_001");
    expect(savedMd).toContain("Ordem Original de Importação");
    expect(savedMd).toContain("Vizinho Mais Próximo");
  });

  it("persiste eventos NDJSON antes da primeira chamada e mantém o resultado da CLI", async () => {
    const outDir = join(tempDir, "event-stream-success");
    mkdirSync(outDir, { recursive: true });
    const scenario = createIndividualScenario({
      id: "scenario_event_stream",
      title: "Captura incremental",
      deliveries: [
        { pointId: "event_a", coordinate: { lat: -22.951, lng: -43.191 }, packages: [{ id: "event_pkg_a" }] },
        { pointId: "event_b", coordinate: { lat: -22.958, lng: -43.198 }, packages: [{ id: "event_pkg_b" }] },
      ],
    });
    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(existsSync(join(outDir, "events.ndjson"))).toBe(true);
      const firstLine = readFileSync(join(outDir, "events.ndjson"), "utf8").split("\n")[0];
      expect(JSON.parse(firstLine).type).toBe("run.started");
      const requestBody = JSON.parse(String(init?.body)) as { sources: unknown[] };
      const count = requestBody.sources.length;
      const matrix = Array.from({ length: count }, (_, from) => Array.from({ length: count }, (_, to) => ({ distance: from === to ? 0 : 0.1, time: from === to ? 0 : 10 })));
      expect(new URL(String(input)).pathname).toBe("/sources_to_targets");
      return new Response(JSON.stringify({ sources_to_targets: matrix }), { status: 200, headers: { "content-type": "application/json" } });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const manifest = await runLabCli({
        runId: "event_stream_success",
        outputDir: outDir,
        scenario,
        recipeIds: ["nearest-neighbor-road-v1"],
        motor: "valhalla",
      });
      const lines = readFileSync(join(outDir, "events.ndjson"), "utf8").trimEnd().split("\n");
      const events = lines.map((line) => JSON.parse(line) as { sequence: number; type: string; data: Record<string, unknown> });

      expect(manifest.status).toBe("completed");
      // A preparação compartilhada calcula as matrizes de carro e caminhada.
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(events[0]?.type).toBe("run.started");
      expect(events.at(-1)?.type).toBe("run.terminal");
      expect(events.at(-1)?.data.status).toBe("complete");
      expect(events.map((event) => event.sequence)).toEqual(events.map((_, index) => index + 1));
      expect(events.some((event) => event.type === "provider.request")).toBe(true);
      expect(events.some((event) => event.type === "provider.response")).toBe(true);
      expect(events.some((event) => event.type === "matrix.row")).toBe(true);
      expect(events.some((event) => event.type === "matrix.progress")).toBe(true);
      expect(events.some((event) => event.type === "attempt.started")).toBe(true);
      expect(events.some((event) => event.type === "attempt.completed")).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("correlaciona request e response do OR-Tools à tentativa no events.ndjson", async () => {
    const outDir = join(tempDir, "event-stream-ortools-success");
    mkdirSync(outDir, { recursive: true });
    const scenario = createIndividualScenario({
      id: "scenario_ortools_event_stream",
      title: "Captura solver incremental",
      deliveries: [
        { pointId: "solver_a", coordinate: { lat: -22.951, lng: -43.191 }, packages: [{ id: "solver_pkg_a" }] },
        { pointId: "solver_b", coordinate: { lat: -22.958, lng: -43.198 }, packages: [{ id: "solver_pkg_b" }] },
      ],
    });
    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe("/solve");
      const request = JSON.parse(String(init?.body)) as { nodeIds: string[] };
      return new Response(
        JSON.stringify({
          status: "SUCCESS",
          rawStatusName: "ROUTING_SUCCESS",
          sequence: request.nodeIds,
          orderIndices: request.nodeIds.map((_, index) => index),
          vehicleCost: 123,
          serviceCost: 0,
          totalCost: 123,
          solveDurationMs: 2,
          solverVersion: "fake-9.15",
          diagnostics: [],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const manifest = await runLabCli({
        runId: "event_ortools_capture",
        outputDir: outDir,
        scenario,
        recipeIds: ["ortools-individual-v1", "ortools-grouped-v1"],
        motor: "local",
      });
      const events = readFileSync(join(outDir, "events.ndjson"), "utf8")
        .trimEnd()
        .split("\n")
        .map((line) => JSON.parse(line) as { sequence: number; type: string; data: Record<string, unknown> });
      const runStarted = events[0];
      const providerRequests = events.filter((event) => event.type === "provider.request");
      const providerResponses = events.filter((event) => event.type === "provider.response");
      const attemptsComplete = events.filter((event) => event.type === "attempt.completed");

      expect(manifest.status).toBe("completed");
      expect(manifest.attempts).toHaveLength(2);
      expect(manifest.attempts[0]?.routeSequence).toEqual(scenario.deliveries.map((delivery) => delivery.id));
      expect(runStarted?.data.captureCoverage).toContain("ortools-http");
      expect(runStarted?.data.captureLimitations).not.toContain("ortools-http");
      expect(providerRequests).toHaveLength(2);
      expect(providerResponses).toHaveLength(2);
      for (const attempt of manifest.attempts) {
        expect(
          providerRequests.some(
            (event) => event.data.requestId === attempt.attemptId && event.data.attemptId === attempt.attemptId && event.data.providerId === "ortools" && event.data.path === "/solve"
          )
        ).toBe(true);
        expect(
          providerResponses.some(
            (event) => event.data.requestId === attempt.attemptId && event.data.attemptId === attempt.attemptId && event.data.providerId === "ortools" && event.data.status === 200
          )
        ).toBe(true);
        expect(attemptsComplete.some((event) => event.data.attemptId === attempt.attemptId)).toBe(true);
      }
      expect(events.at(-1)?.type).toBe("run.terminal");
      expect(events.map((event) => event.sequence)).toEqual(events.map((_, index) => index + 1));
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it.skipIf(process.platform !== "linux" || !existsSync("/dev/full"))("falha do diário impede iniciar o provedor e publicar uma rodada completa", async () => {
    const outDir = join(tempDir, "event-stream-write-failure");
    mkdirSync(outDir, { recursive: true });
    symlinkSync("/dev/full", join(outDir, "events.ndjson"));
    const fetchMock = vi.fn();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      await expect(runLabCli({ runId: "event_stream_failure", outputDir: outDir, motor: "valhalla" })).rejects.toThrow(/events\.ndjson/);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(existsSync(join(outDir, "summary.json"))).toBe(false);
      expect(existsSync(join(outDir, "summary.md"))).toBe(false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("remove summaries se a escrita do marcador terminal falhar", async () => {
    const outDir = join(tempDir, "event-stream-terminal-write-failure");
    mkdirSync(outDir, { recursive: true });
    const failTerminalWrite = (fd: number, bytes: Buffer, offset: number, length: number): number => {
      const text = bytes.toString("utf8", offset, offset + length);
      if (text.includes('"type":"run.terminal"')) throw Object.assign(new Error("disk full"), { code: "ENOSPC" });
      return writeSync(fd, bytes, offset, length);
    };

    await expect(
      runLabCli(
        {
          runId: "event_terminal_failure",
          outputDir: outDir,
          recipeIds: ["imported-order-individual"],
        },
        failTerminalWrite
      )
    ).rejects.toThrow(/events\.ndjson/);
    expect(existsSync(join(outDir, "summary.json"))).toBe(false);
    expect(existsSync(join(outDir, "summary.md"))).toBe(false);
    const lines = readFileSync(join(outDir, "events.ndjson"), "utf8").trimEnd().split("\n");
    expect(JSON.parse(lines.at(-1)!).type).toBe("phase.completed");
    expect(lines.some((line) => JSON.parse(line).type === "run.terminal")).toBe(false);
  });

  it("fecha com status failed quando o provedor responde erro HTTP", async () => {
    const outDir = join(tempDir, "event-stream-provider-failure");
    mkdirSync(outDir, { recursive: true });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ error: "service unavailable" }), { status: 503 })) as unknown as typeof fetch;

    try {
      await expect(runLabCli({ runId: "event_provider_failure", outputDir: outDir, motor: "valhalla" })).rejects.toThrow(/HTTP 503/);
      const events = readFileSync(join(outDir, "events.ndjson"), "utf8")
        .trimEnd()
        .split("\n")
        .map((line) => JSON.parse(line) as { type: string; data: Record<string, unknown> });
      expect(events.some((event) => event.type === "provider.response" && event.data.status === 503)).toBe(true);
      expect(events.at(-1)?.type).toBe("run.terminal");
      expect(events.at(-1)?.data.status).toBe("failed");
      expect(existsSync(join(outDir, "summary.json"))).toBe(false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("fecha com status cancelled quando o sinal é abortado durante a preparação", async () => {
    const outDir = join(tempDir, "event-stream-cancelled");
    mkdirSync(outDir, { recursive: true });
    const scenario = createIndividualScenario({
      id: "scenario_event_cancel",
      title: "Cancelamento durante preparação",
      deliveries: [
        { pointId: "cancel_a", coordinate: { lat: -22.951, lng: -43.191 }, packages: [{ id: "cancel_pkg_a" }] },
        { pointId: "cancel_b", coordinate: { lat: -22.958, lng: -43.198 }, packages: [{ id: "cancel_pkg_b" }] },
      ],
    });
    const controller = new AbortController();
    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const { sources } = JSON.parse(String(init?.body)) as { sources: unknown[] };
      const count = sources.length;
      const matrix = Array.from({ length: count }, (_, from) => Array.from({ length: count }, (_, to) => ({ distance: from === to ? 0 : 0.1, time: from === to ? 0 : 10 })));
      if (fetchMock.mock.calls.length === 2) controller.abort("Teste cancelou depois das matrizes");
      return new Response(JSON.stringify({ sources_to_targets: matrix }), { status: 200, headers: { "content-type": "application/json" } });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const manifest = await runLabCli({
        runId: "event_cancelled",
        outputDir: outDir,
        scenario,
        recipeIds: ["nearest-neighbor-road-v1"],
        motor: "valhalla",
        budget: { abortSignal: controller.signal },
      });
      const events = readFileSync(join(outDir, "events.ndjson"), "utf8")
        .trimEnd()
        .split("\n")
        .map((line) => JSON.parse(line) as { type: string; data: Record<string, unknown> });
      expect(manifest.status).toBe("cancelled");
      expect(events.at(-1)?.type).toBe("run.terminal");
      expect(events.at(-1)?.data.status).toBe("cancelled");
      expect(existsSync(join(outDir, "summary.json"))).toBe(true);
      expect(JSON.parse(readFileSync(join(outDir, "summary.json"), "utf8")).status).toBe("cancelled");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  // Critério 7: Worker e CLI reproduzem mesmo caso sobre o mesmo snapshot
  it("Worker e CLI reproduzem mesmo caso sobre o mesmo snapshot", async () => {
    const scenario = createIndividualScenario({
      id: "scen_parity_test",
      title: "Cenário de Paridade Determinística",
      deliveries: [
        { pointId: "pt_a", coordinate: { lat: -22.951, lng: -43.191 }, packages: [{ id: "pa" }] },
        { pointId: "pt_b", coordinate: { lat: -22.958, lng: -43.198 }, packages: [{ id: "pb" }] },
        { pointId: "pt_c", coordinate: { lat: -22.965, lng: -43.205 }, packages: [{ id: "pc" }] },
      ],
    });

    const recipeIds = ["imported-order-individual", "nearest-neighbor-road-v1"];
    const seed = 42;

    // 1. Executa no CLI
    const cliManifest = await runLabCli({
      runId: "parity_cli",
      outputDir: tempDir,
      scenario,
      recipeIds,
      formula: PRESET_VEHICLE_DISTANCE,
      seed,
    });

    // 2. Executa no Worker com os mesmos insumos
    const workerResponses: LabWorkerResponse[] = [];
    setPostMessageForTest((res) => workerResponses.push(res));

    try {
      await handleWorkerMessage({
        type: "START_RUN",
        payload: {
          runId: "parity_worker",
          scenario,
          roadGraphFingerprint: cliManifest.roadGraphFingerprint,
          recipeIds,
          formula: PRESET_VEHICLE_DISTANCE,
          seed,
        },
      });
    } finally {
      setPostMessageForTest(null);
    }

    const workerCompleted = workerResponses.find((r) => r.type === "RUN_COMPLETED");
    expect(workerCompleted).toBeDefined();

    if (workerCompleted && workerCompleted.type === "RUN_COMPLETED") {
      const workerManifest = workerCompleted.manifest;

      expect(cliManifest.attempts).toHaveLength(2);
      expect(workerManifest.attempts).toHaveLength(2);

      for (let i = 0; i < cliManifest.attempts.length; i++) {
        const cliAtt = cliManifest.attempts[i];
        const wrkAtt = workerManifest.attempts[i];

        expect(cliAtt.recipeId).toBe(wrkAtt.recipeId);
        expect(cliAtt.status).toBe(wrkAtt.status);
        expect(cliAtt.validity).toBe(wrkAtt.validity);

        // Paridade estrita de sequência
        expect(cliAtt.routeSequence).toEqual(wrkAtt.routeSequence);

        // Paridade estrita de métricas físicas
        expect(cliAtt.metrics?.vehicleDistanceMeters).toBe(wrkAtt.metrics?.vehicleDistanceMeters);
        expect(cliAtt.metrics?.walkingSeconds).toBe(wrkAtt.metrics?.walkingSeconds);
        expect(cliAtt.metrics?.deliveryCount).toBe(wrkAtt.metrics?.deliveryCount);

        // Paridade estrita de score
        expect(cliAtt.score).toBe(wrkAtt.score);
        expect(cliAtt.eligibility?.isEligible).toBe(wrkAtt.eligibility?.isEligible);
      }

      // Paridade estrita de vencedor
      const cliWinnerRecipe = cliManifest.winningAttemptId?.split("_").slice(2).join("_");
      const wrkWinnerRecipe = workerManifest.winningAttemptId?.split("_").slice(2).join("_");
      expect(cliWinnerRecipe).toBe(wrkWinnerRecipe);
    }
  });

  // Critério 8: grafo solicitado ausente não ativa provedor sintético
  it("grafo solicitado ausente não ativa provedor sintético", async () => {
    const missingGraphPath = join(tempDir, "arquivo_grafo_inexistente.json");
    expect(existsSync(missingGraphPath)).toBe(false);

    await expect(
      runLabCli({
        runId: "test_missing_graph",
        roadGraphPath: missingGraphPath,
      })
    ).rejects.toThrow(`Arquivo de malha viária não encontrado: "${missingGraphPath}"`);
  });

  it("parseCliArgs interpreta flags corretamente", () => {
    const args = [
      "--motor",
      "valhalla",
      "--scenario",
      "/path/to/scenario.json",
      "--road-graph",
      "/path/to/graph.json",
      "--run-id",
      "custom_run_123",
      "--formula",
      "preset-vehicle-distance",
      "--max-ops",
      "1000",
      "--out-dir",
      "/tmp/out",
      "--top-speed",
      "75",
      "--traffic-signal-penalty",
      "22",
      "--maneuver-penalty",
      "12",
      "--crossing-penalty",
      "18",
    ];
    const parsed = parseCliArgs(args);
    expect(parsed.motor).toBe("valhalla");
    expect(parsed.scenarioPath).toBe("/path/to/scenario.json");
    expect(parsed.roadGraphPath).toBe("/path/to/graph.json");
    expect(parsed.runId).toBe("custom_run_123");
    expect(parsed.formulaId).toBe("preset-vehicle-distance");
    expect(parsed.maxOperations).toBe(1000);
    expect(parsed.outputDir).toBe("/tmp/out");
    expect(parsed.assumptions?.valhallaAdvanced?.auto?.top_speed).toBe(75);
    expect(parsed.assumptions?.valhallaAdvanced?.auto?.traffic_signal_penalty).toBe(22);
    expect(parsed.assumptions?.valhallaAdvanced?.auto?.maneuver_penalty).toBe(12);
    expect(parsed.assumptions?.valhallaAdvanced?.pedestrian?.crossing_penalty).toBe(18);
  });

  it("--time-costs lê custos parciais do A* por tempo de um arquivo JSON (TASK-RF-101)", () => {
    const file = join(tempDir, "custos.json");
    writeFileSync(file, JSON.stringify({ signalSeconds: 25, classSpeedsKmH: { residential: 20 } }));
    const parsed = parseCliArgs(["--motor", "local-time", "--time-costs", file, "--top-speed", "70"]);
    expect(parsed.assumptions?.timeCosts).toEqual({ signalSeconds: 25, classSpeedsKmH: { residential: 20 } });
    expect(parsed.assumptions?.valhallaAdvanced?.auto?.top_speed).toBe(70);

    const broken = join(tempDir, "custos-quebrado.json");
    writeFileSync(broken, "{ nao e json");
    expect(() => parseCliArgs(["--time-costs", broken])).toThrow(/--time-costs/);
    expect(() => parseCliArgs(["--time-costs", join(tempDir, "nao-existe.json")])).toThrow(/--time-costs/);
    writeFileSync(broken, JSON.stringify({ semaforo: 1 }));
    expect(() => parseCliArgs(["--time-costs", broken])).toThrow(/semaforo/);
  });

  // Critério C6: executor CLI suporta flag --motor valhalla
  it("executa rodada CLI com motor valhalla gravando manifesto e markdown", async () => {
    const scenario = createIndividualScenario({
      id: "scen_valhalla_cli",
      title: "Cenário de Teste Valhalla CLI",
      deliveries: [
        { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }] },
        { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "k2" }] },
      ],
    });

    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("/sources_to_targets")) {
        return {
          ok: true,
          json: async () => ({
            sources_to_targets: [
              [
                { distance: 0, time: 0 },
                { distance: 0.1, time: 15 },
                { distance: 0.2, time: 30 },
                { distance: 0.3, time: 45 },
              ],
              [
                { distance: 0.1, time: 15 },
                { distance: 0, time: 0 },
                { distance: 0.1, time: 15 },
                { distance: 0.2, time: 30 },
              ],
              [
                { distance: 0.2, time: 30 },
                { distance: 0.1, time: 15 },
                { distance: 0, time: 0 },
                { distance: 0.1, time: 15 },
              ],
              [
                { distance: 0.3, time: 45 },
                { distance: 0.2, time: 30 },
                { distance: 0.1, time: 15 },
                { distance: 0, time: 0 },
              ],
            ],
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: "not found" }) };
    });

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const manifest = await runLabCli({
        runId: "test_cli_valhalla",
        outputDir: tempDir,
        scenario,
        recipeIds: ["nearest-neighbor-road-v1"],
        motor: "valhalla",
      });

      expect(manifest.status).toBe("completed");
      expect(manifest.roadGraphFingerprint).toBe("valhalla:local");
      expect(manifest.assumptions?.routingEngine).toBe("valhalla");
      expect(manifest.attempts[0]?.legs?.[0]?.evidence?.providerId).toBe("valhalla");

      const mdPath = join(tempDir, "summary.md");
      const mdContent = readFileSync(mdPath, "utf8");
      expect(mdContent).toContain("- **Motor:** valhalla");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe("node/run.ts - caminhada pelo tracado do Valhalla (TASK-BG-040)", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "routing-lab-cli-tracado-"));

  it("CLI com valhalla usa o tracado na caminhada", async () => {
    // Dois endereços a ~40 m: a parada agrupada anda pelo /route pedestre, que vira a esquina (1,5x a reta).
    const scenario = createIndividualScenario({
      id: "scen_cli_tracado",
      title: "Tracado na CLI",
      deliveries: [
        { pointId: "q1", coordinate: { lat: -22.984, lng: -43.21 }, packages: [{ id: "q1k" }] },
        { pointId: "q2", coordinate: { lat: -22.984, lng: -43.2096 }, packages: [{ id: "q2k" }] },
      ],
    });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fakeValhallaFetch({ detour: 1.5 }) as unknown as typeof fetch;
    try {
      const manifest = await runLabCli({ runId: "cli_tracado", outputDir: tempDir, scenario, recipeIds: ["imported-order-grouped"], motor: "valhalla" });
      const attempt = manifest.attempts[0];
      expect(attempt.stops?.some((stop) => stop.deliveryIds.length === 2)).toBe(true);
      const metric = attempt.stopMetrics!.find((m) => m.deliveryCount === 2)!;
      const moving = metric.walkSegments!.filter((s) => s.distanceMeters > 0);
      expect(moving.length).toBeGreaterThan(0);
      for (const segment of moving) {
        expect(segment.path.length).toBe(3);
        expect(segment.streetNames).toEqual(["Rua do Traçado"]);
        expect(segment.evidence.reason).toBe("valhalla-route");
        expect(segment.distanceMeters).toBe(Math.round(haversine(segment.path[0], segment.path[2]) * 1.5));
      }
      expect(metric.walkStreetMeters).toBe(moving.reduce((sum, s) => sum + s.distanceMeters, 0));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe("node/run.ts - preparação Valhalla compartilhada", () => {
  it("inclui extremos e roteiro de referência nas matrizes e preserva costing_options", async () => {
    const scenario = createIndividualScenario({
      id: "cli_provider_prep_reference",
      title: "Preparação CLI com referência",
      deliveries: [
        { pointId: "a", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "a1" }, { id: "a2" }] },
        { pointId: "b", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "b1" }] },
      ],
    });
    const [d1, d2] = scenario.importedOrder;
    const reference = {
      routeName: "Rota humana de controle",
      stops: [{ id: "human", anchor: { position: { lat: -22.955, lng: -43.195 } }, deliveryIds: [d1, d2], packageCount: 3, kind: "grouped" as const }],
      sequence: [d1, d2],
      coverage: {
        plannedDeliveryIds: [d1, d2],
        unplannedDeliveryIds: [],
        isComplete: true,
        isPartial: false,
        isEmpty: false,
        universeDeliveryCount: 2,
        plannedDeliveryCount: 2,
        unknownUniverse: false,
      },
    };
    const endpoints = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -22.94, lng: -43.18 } },
      end: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -22.97, lng: -43.21 } },
    };
    const outputDir = mkdtempSync(join(tmpdir(), "routing-lab-cli-provider-prep-"));
    const originalFetch = globalThis.fetch;
    const fetchMock = fakeValhallaFetch();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    try {
      await runLabCli({
        runId: "cli_provider_prep_reference",
        outputDir,
        scenario,
        reference,
        endpoints,
        recipeIds: ["imported-order-individual"],
        routingEngine: "valhalla",
        assumptions: { valhallaAdvanced: { auto: { top_speed: 54 }, pedestrian: { walking_speed: 4.2 } } },
      });

      const matrixBodies = fetchMock.mock.calls
        .filter(([url]) => url.includes("/sources_to_targets"))
        .map(
          ([, init]) =>
            JSON.parse(init?.body ?? "{}") as {
              costing: string;
              costing_options?: { auto?: { top_speed?: number }; pedestrian?: { walking_speed?: number } };
              sources: { lat: number; lon: number }[];
              targets: { lat: number; lon: number }[];
            }
        );
      const coordinates = new Set(matrixBodies.flatMap((body) => [...body.sources, ...body.targets].map((point) => `${point.lat},${point.lon}`)));
      const expected = [
        [-22.95, -43.19],
        [-22.96, -43.2],
        [-22.94, -43.18],
        [-22.97, -43.21],
        [-22.955, -43.195],
      ].map(([lat, lon]) => `${lat},${lon}`);

      expect(matrixBodies.length).toBeGreaterThanOrEqual(2);
      expect(expected.every((point) => coordinates.has(point))).toBe(true);
      expect(matrixBodies.find((body) => body.costing === "auto")?.costing_options?.auto?.top_speed).toBe(54);
      expect(matrixBodies.find((body) => body.costing === "pedestrian")?.costing_options?.pedestrian?.walking_speed).toBe(4.2);
    } finally {
      globalThis.fetch = originalFetch;
      rmSync(outputDir, { recursive: true, force: true });
    }
  });
});

describe("node/run.ts - âncora do veículo na malha (TASK-BG-035)", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "routing-lab-cli-anchor-"));

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("CLI atribui as mesmas ancoras do worker", async () => {
    const graph = blockGraph();
    const scenario = createIndividualScenario({
      id: "scen_cli_anchor",
      title: "Âncora na malha (CLI)",
      deliveries: [
        { pointId: "p1", coordinate: at(100, 30), packages: [{ id: "pkg1" }] },
        { pointId: "p2", coordinate: at(600, 30), packages: [{ id: "pkg2" }] },
      ],
    });
    const recipeIds = ["imported-order-individual"];

    const cliManifest = await runLabCli({ runId: "anchor_cli", outputDir: tempDir, scenario, roadGraph: graph, recipeIds, formula: PRESET_VEHICLE_DISTANCE });

    const workerResponses: LabWorkerResponse[] = [];
    setPostMessageForTest((res) => workerResponses.push(res));
    try {
      await handleWorkerMessage({
        type: "START_RUN",
        payload: { runId: "anchor_worker", scenario, roadGraph: graph, roadGraphFingerprint: cliManifest.roadGraphFingerprint, recipeIds, formula: PRESET_VEHICLE_DISTANCE },
      });
    } finally {
      setPostMessageForTest(null);
    }
    const workerCompleted = workerResponses.find((r) => r.type === "RUN_COMPLETED");
    expect(workerCompleted?.type).toBe("RUN_COMPLETED");
    if (workerCompleted?.type !== "RUN_COMPLETED") return;

    const expected = assignVehicleAnchors(scenario, graph).scenario.deliveries.map((d) => d.roadProjection);
    const anchorsOf = (deliveries: typeof scenario.deliveries) => deliveries.map((d) => d.roadProjection);
    expect(anchorsOf(cliManifest.scenario!.deliveries)).toEqual(expected);
    expect(anchorsOf(workerCompleted.manifest.scenario!.deliveries)).toEqual(expected);
    // Nenhuma âncora ficou no pino do endereço.
    cliManifest.scenario!.deliveries.forEach((d, i) => expect(d.roadProjection.position).not.toEqual(scenario.deliveries[i].coordinate));
    expect(cliManifest.attempts[0].metrics).toEqual(workerCompleted.manifest.attempts[0].metrics);
  });

  it("CLI executa ortools-individual-v1 com mock de serviço local", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (typeof url === "string" && url.includes("/solve")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            status: "SUCCESS",
            rawStatusName: "ROUTING_SUCCESS",
            sequence: ["del_p1", "del_p2"],
            orderIndices: [0, 1],
            vehicleCost: 50,
            serviceCost: 60,
            totalCost: 110,
            solveDurationMs: 15,
            solverVersion: "9.15.6755",
            diagnostics: [],
          }),
        } as unknown as Response;
      }
      return { ok: false, status: 404, json: async () => ({}) } as unknown as Response;
    });

    try {
      const scenario = createIndividualScenario({
        id: "scen_cli_ortools",
        title: "Cenário OR-Tools CLI",
        deliveries: [
          { pointId: "p1", coordinate: at(100, 30), packages: [{ id: "pkg1" }] },
          { pointId: "p2", coordinate: at(600, 30), packages: [{ id: "pkg2" }] },
        ],
      });
      const manifest = await runLabCli({
        runId: "cli_ortools_test",
        outputDir: tempDir,
        scenario,
        recipeIds: ["ortools-individual-v1"],
        formula: PRESET_VEHICLE_DISTANCE,
      });

      expect(manifest.status).toBe("completed");
      expect(manifest.attempts).toHaveLength(1);
      const attempt = manifest.attempts[0];
      expect(attempt.recipeId).toBe("ortools-individual-v1");
      expect(attempt.status).toBe("completed");
      if (attempt.validity !== "valid") {
        console.error("VALIDITY ERRORS:", attempt.validityErrors, "DIAGNOSTICS:", attempt.diagnostics);
      }
      expect(attempt.validity).toBe("valid");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

// C1: assertions exercise both real adapters before changing their resolution logic.
describe("C1 execution configuration boundary", () => {
  it.each([
    { recipeIds: ["imported-order-individual", "unknown-recipe"] },
    { formulaId: "unknown-formula" },
    { motor: "unknown-engine" as never },
    { maxOperations: NaN },
    { seedd: 42 },
    { assumptions: { walkingSpeedMps: 0 } },
  ])("rejects invalid selection/configuration before writing (%j)", async (invalid) => {
    const out = mkdtempSync(join(tmpdir(), "c1-invalid-"));
    try {
      await expect(runLabCli({ outputDir: out, ...invalid })).rejects.toThrow();
      expect(existsSync(join(out, "summary.json"))).toBe(false);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  it("preserves the selected custom revision and all calculation configuration in CLI and worker", async () => {
    const { LabRegistry } = await import("../core/registry");
    const { createRecipeSnapshot } = await import("../core/recipe");
    const scenario = createIndividualScenario({
      id: "c1-parity",
      title: "C1",
      deliveries: [
        { pointId: "a", coordinate: at(0, 0), packages: [{ id: "pa" }] },
        { pointId: "b", coordinate: at(50, 0), packages: [{ id: "pb" }] },
        { pointId: "c", coordinate: at(100, 0), packages: [{ id: "pc" }] },
      ],
    });
    const template = new LabRegistry().getRecipe("imported-order-individual")!;
    const custom = { ...createRecipeSnapshot(template), id: "custom-selected", templateId: template.id, revision: 7 };
    const other = { ...custom, id: "custom-not-selected", revision: 8 };
    const shared = {
      scenario,
      recipeIds: [custom.id],
      customRecipes: [other, custom],
      formula: PRESET_VEHICLE_DISTANCE,
      endpoints: { start: { kind: "fixedDelivery" as const, deliveryId: scenario.deliveries[2].id }, end: { kind: "returnToOrigin" as const } },
      assumptions: { walkingSpeedMps: 1.5, serviceTimeModel: "per_point_and_package" as const, baseDeliverySeconds: 17, stopOverheadSeconds: 4 },
      groupingConfig: { enabled: false, maxWalkingRadiusMeters: 0 },
      budget: { maxOperations: 500, maxSteps: 20, timeoutMs: 10000 },
      seed: 42,
    };
    const out = mkdtempSync(join(tmpdir(), "c1-parity-"));
    const responses: LabWorkerResponse[] = [];
    try {
      const cli = await runLabCli({ ...shared, runId: "c1-cli", outputDir: out });
      setPostMessageForTest((r) => responses.push(r));
      await handleWorkerMessage({ type: "START_RUN", payload: { ...shared, runId: "c1-worker", roadGraphFingerprint: cli.roadGraphFingerprint } });
      const completed = responses.find((r) => r.type === "RUN_COMPLETED");
      expect(completed?.type).toBe("RUN_COMPLETED");
      if (completed?.type !== "RUN_COMPLETED") throw new Error(JSON.stringify(responses));
      expect(cli.attempts).toHaveLength(1);
      expect(cli.attempts[0].recipeSnapshot?.revision).toBe(7);
      expect(cli.attempts[0].recipeSnapshot).toEqual(completed.manifest.attempts[0].recipeSnapshot);
      expect(cli.endpoints).toEqual(shared.endpoints);
      expect(cli.groupingConfig).toEqual(completed.manifest.groupingConfig);
      expect(cli.attempts[0].metrics).toEqual(completed.manifest.attempts[0].metrics);
      expect(cli.attempts[0].routeSequence).toEqual(completed.manifest.attempts[0].routeSequence);
      expect(cli.attempts[0].decisionTrace).toEqual(completed.manifest.attempts[0].decisionTrace);
    } finally {
      setPostMessageForTest(null);
      rmSync(out, { recursive: true, force: true });
    }
  });

  it.each([["--motor", "typo"], ["--max-ops", "NaN"], ["--scenario"], ["--unknown", "x"], ["--seed", "-1"]])("rejects invalid CLI arguments %j", (...args) => {
    expect(() => parseCliArgs(args)).toThrow();
  });
});
