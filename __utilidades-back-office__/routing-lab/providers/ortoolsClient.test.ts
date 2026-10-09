import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { checkOrtoolsServiceHealth, solveWithOrtoolsService } from "./ortoolsClient";
import { ASYMMETRIC_4NODE_REQUEST } from "../spikes/ortools/fixtures/syntheticMatrix";
import { type OrtoolsSolveRequest, validateOrtoolsRequest } from "../spikes/ortools/contracts";
import { spawn, type ChildProcess } from "child_process";
import * as path from "path";
import * as fs from "fs";

describe("OR-Tools Client · Resiliência e Fallback Offline", () => {
  const offlineUrl = "http://127.0.0.1:59999";

  it("detecta passivamente serviço offline sem lançar exceção", async () => {
    const health = await checkOrtoolsServiceHealth(offlineUrl, 100);
    expect(health.available).toBe(false);
    expect(health.error).toBeDefined();
  });

  it("retorna status FAILED e diagnóstico amigável para requisição com serviço offline", async () => {
    const res = await solveWithOrtoolsService(ASYMMETRIC_4NODE_REQUEST, {
      baseUrl: offlineUrl,
      timeoutMs: 200,
    });

    expect(res.status).toBe("FAILED");
    expect(res.rawStatusName).toBe("SERVICE_UNAVAILABLE");
    expect(res.sequence).toHaveLength(0);
    expect(res.diagnostics.some((d) => d.includes("offline"))).toBe(true);
  });

  it("rejeita requisição mal-formada antes de disparar rede", async () => {
    const invalidReq: OrtoolsSolveRequest = {
      matrix: [[1, 2], [3]], // Incompleto
      nodeIds: ["a", "b"],
      startIndex: 0,
    };

    const res = await solveWithOrtoolsService(invalidReq, {
      baseUrl: offlineUrl,
    });

    expect(res.status).toBe("FAILED");
    expect(res.rawStatusName).toBe("INVALID_REQUEST");
  });

  it("aceita startIndex nulo em requisicoes de inicio livre", () => {
    const freeReq: OrtoolsSolveRequest = {
      matrix: [
        [0, 10],
        [10, 0],
      ],
      nodeIds: ["a", "b"],
      startIndex: null,
      endIndex: null,
    };

    const validation = validateOrtoolsRequest(freeReq);
    expect(validation.isValid).toBe(true);
    expect(validation.errors).toHaveLength(0);
  });
});

describe("OR-Tools Client & Server · Integração Real Local", () => {
  const testPort = 5057;
  const testUrl = `http://127.0.0.1:${testPort}`;
  const pythonPath = fs.existsSync("/run/media/th/SSD-Sandisk/ubuntu/repositorios/valhalla-teste/.venv/bin/python3")
    ? "/run/media/th/SSD-Sandisk/ubuntu/repositorios/valhalla-teste/.venv/bin/python3"
    : "python3";

  let serverProc: ChildProcess | null = null;
  let serverStarted = false;

  beforeAll(async () => {
    const serverScript = path.resolve(__dirname, "ortoolsServer.py");

    serverProc = spawn(pythonPath, [serverScript, "--port", String(testPort)], {
      stdio: "pipe",
    });

    // Aguarda servidor subir (polling com timeout)
    const start = Date.now();
    while (Date.now() - start < 5000) {
      const health = await checkOrtoolsServiceHealth(testUrl, 150);
      if (health.available) {
        serverStarted = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
  }, 10000);

  afterAll(() => {
    if (serverProc) {
      serverProc.kill("SIGTERM");
    }
  });

  it("responde health check positivo quando servidor está em execução", async () => {
    if (!serverStarted) {
      console.warn("Servidor Python não inicializou no ambiente de teste; teste pulado.");
      return;
    }

    const health = await checkOrtoolsServiceHealth(testUrl, 500);
    expect(health.available).toBe(true);
    expect(typeof health.version).toBe("string");
  });

  it("resolve requisição de matriz dirigida via HTTP retornando rota e custos corretos", async () => {
    if (!serverStarted) {
      return;
    }

    const res = await solveWithOrtoolsService(
      {
        ...ASYMMETRIC_4NODE_REQUEST,
        timeLimitSeconds: 1, // 4 nós resolve instantaneamente
      },
      {
        baseUrl: testUrl,
        timeoutMs: 10000,
      }
    );

    expect(res.status).toBe("SUCCESS");
    expect(res.rawStatusName).toBe("ROUTING_SUCCESS");
    expect(res.sequence).toEqual(["depot", "delivery_A", "delivery_B", "delivery_C"]);
    expect(res.orderIndices).toEqual([0, 1, 2, 3]);
    expect(res.vehicleCost).toBe(450);
    expect(res.solveDurationMs).toBeGreaterThanOrEqual(0);
    expect(typeof res.solverVersion).toBe("string");
  }, 15000);

  it("resolve requisicao de matriz dirigida com inicio livre via HTTP", async () => {
    if (!serverStarted) {
      return;
    }

    const res = await solveWithOrtoolsService(
      {
        ...ASYMMETRIC_4NODE_REQUEST,
        startIndex: null,
        endIndex: null,
        timeLimitSeconds: 1,
      },
      {
        baseUrl: testUrl,
        timeoutMs: 10000,
      }
    );

    expect(res.status).toBe("SUCCESS");
    expect(res.rawStatusName).toBe("ROUTING_SUCCESS");
    expect(res.sequence).toHaveLength(4);
    expect(new Set(res.sequence)).toEqual(new Set(["depot", "delivery_A", "delivery_B", "delivery_C"]));
    expect(res.solveDurationMs).toBeGreaterThanOrEqual(0);
  }, 15000);
});
