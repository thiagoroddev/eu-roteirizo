import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { checkOrtoolsServiceHealth, solveWithOrtoolsService } from "./ortoolsClient";
import { createLabRunEventPublisher, LabRunEventSinkError, type LabRunEvent } from "../core/runEvents";
import { sha256 } from "../core/manifest";
import { ASYMMETRIC_4NODE_REQUEST } from "../spikes/ortools/fixtures/syntheticMatrix";
import { type OrtoolsSolveRequest, validateOrtoolsRequest } from "../spikes/ortools/contracts";
import { spawn, type ChildProcess } from "child_process";
import * as path from "path";

afterEach(() => vi.unstubAllGlobals());

const SOLVE_RESPONSE = {
  status: "SUCCESS",
  rawStatusName: "ROUTING_SUCCESS",
  sequence: ["depot", "delivery_A", "delivery_B", "delivery_C"],
  orderIndices: [0, 1, 2, 3],
  vehicleMetric: "distance",
  vehicleCost: 450,
  serviceCost: 0,
  totalCost: 450,
  solveDurationMs: 3,
  solverVersion: "9.15.6755",
  diagnostics: [],
};

describe("OR-Tools Client · Eventos de evidência", () => {
  it("captura request e response reais com hashes e correlação da tentativa", async () => {
    const events: LabRunEvent[] = [];
    const requestWithAddressIds: OrtoolsSolveRequest = {
      ...ASYMMETRIC_4NODE_REQUEST,
      vehicleMetric: "distance",
      nodeIds: ["del_addr:rua alfa|10", "del_addr:rua beta|20", "del_addr:rua gama|30", "del_addr:rua delta|40"],
    };
    const requestBody = JSON.stringify(requestWithAddressIds);
    const responseWithAddressIds = { ...SOLVE_RESPONSE, sequence: [...requestWithAddressIds.nodeIds] };
    const responseBody = JSON.stringify(responseWithAddressIds);
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(input).toBe("https://solver.example.test/solve");
      expect(init).toMatchObject({ method: "POST", body: requestBody });
      return new Response(responseBody, { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const result = await solveWithOrtoolsService(requestWithAddressIds, {
      baseUrl: "https://solver.example.test",
      timeoutMs: 1000,
      attemptId: "run-1_ortools-individual-v1",
      onEvent: createLabRunEventPublisher("run-1", (event) => events.push(event)),
    });

    expect(result).toEqual(responseWithAddressIds);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toBe("https://solver.example.test/solve");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST", body: requestBody });
    expect(events.map((event) => event.type)).toEqual(["provider.request", "provider.response"]);
    const request = events[0];
    const response = events[1];
    expect(request).toMatchObject({ runId: "run-1", sequence: 1, type: "provider.request" });
    expect(response).toMatchObject({ runId: "run-1", sequence: 2, type: "provider.response" });
    if (request.type !== "provider.request" || response.type !== "provider.response") throw new Error("Eventos de solver ausentes.");
    expect(request.data).toMatchObject({
      providerId: "ortools",
      requestId: "run-1_ortools-individual-v1",
      attemptId: "run-1_ortools-individual-v1",
      method: "POST",
      path: "/solve",
      requestHash: sha256(requestBody),
      requestBody,
    });
    expect(response.data).toMatchObject({
      providerId: "ortools",
      requestId: "run-1_ortools-individual-v1",
      attemptId: "run-1_ortools-individual-v1",
      status: 200,
      ok: true,
      responseHash: sha256(responseBody),
      responseBodyCaptured: true,
      responseBody,
      durationMs: expect.any(Number),
    });
    expect(JSON.stringify(events)).toContain("del_addr:rua alfa|10");
    expect(JSON.stringify(events)).toContain("del_addr:rua delta|40");
    expect(response.data.durationMs).toBeGreaterThanOrEqual(0);
    expect(response.data.responseBody).toContain('"solveDurationMs":3');
  });

  it("captura HTTP não-2xx e sanitiza host, credenciais e query também no diagnóstico persistível", async () => {
    const events: LabRunEvent[] = [];
    const errorBody = "falha em del_addr:rua privada|999";
    const fetchMock = vi.fn(async () => new Response(errorBody, { status: 503 })) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchMock);
    const baseUrl = "https://user:secret@solver.example.test?token=query-secret";

    const result = await solveWithOrtoolsService(ASYMMETRIC_4NODE_REQUEST, {
      baseUrl,
      timeoutMs: 1000,
      attemptId: "run-2_ortools-grouped-v1",
      onEvent: createLabRunEventPublisher("run-2", (event) => events.push(event)),
    });

    expect(result.rawStatusName).toBe("HTTP_503");
    expect(events.map((event) => event.type)).toEqual(["provider.request", "provider.response"]);
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain("solver.example.test");
    expect(serialized).not.toContain("secret");
    expect(serialized).not.toContain("query-secret");
    expect(result.diagnostics.join(" ")).not.toContain("solver.example.test");
    expect(result.diagnostics.join(" ")).not.toContain("secret");
    expect(result.diagnostics.join(" ")).not.toContain("query-secret");
    expect(result.diagnostics.join(" ")).toContain("rua privada");
    const response = events[1];
    if (response.type !== "provider.response") throw new Error("Resposta HTTP não capturada.");
    expect(response.data).toMatchObject({ providerId: "ortools", status: 503, ok: false, responseBodyCaptured: true, responseBody: errorBody, responseHash: sha256(errorBody) });
    expect(JSON.stringify(events)).toContain("rua privada");
  });

  it("registra falha de transporte sanitizada sem vazar a URL no evento ou diagnóstico", async () => {
    const events: LabRunEvent[] = [];
    const fetchMock = vi.fn(async () => {
      throw new TypeError("fetch failed https://user:secret@solver.example.test/solve?token=query-secret");
    }) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchMock);

    const result = await solveWithOrtoolsService(ASYMMETRIC_4NODE_REQUEST, {
      baseUrl: "https://user:secret@solver.example.test?token=query-secret",
      timeoutMs: 1000,
      attemptId: "run-3_ortools-individual-v1",
      onEvent: createLabRunEventPublisher("run-3", (event) => events.push(event)),
    });

    expect(result.rawStatusName).toBe("SERVICE_UNAVAILABLE");
    expect(events.map((event) => event.type)).toEqual(["provider.request", "provider.error"]);
    const serialized = JSON.stringify(events) + result.diagnostics.join(" ");
    expect(serialized).not.toContain("solver.example.test");
    expect(serialized).not.toContain("secret");
    expect(serialized).not.toContain("query-secret");
    const failure = events[1];
    if (failure.type !== "provider.error") throw new Error("Erro de transporte não capturado.");
    expect(failure.data).toMatchObject({ providerId: "ortools", requestId: "run-3_ortools-individual-v1", attemptId: "run-3_ortools-individual-v1", errorClass: "TypeError" });
  });

  it("propaga falha do event sink em vez de classificar a tentativa como serviço offline", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(SOLVE_RESPONSE), { status: 200 })) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchMock);
    const publisher = createLabRunEventPublisher("run-4", (event) => {
      if (event.type === "provider.response") throw new LabRunEventSinkError("disk full");
    });

    await expect(solveWithOrtoolsService(ASYMMETRIC_4NODE_REQUEST, { onEvent: publisher, attemptId: "run-4_attempt" })).rejects.toBeInstanceOf(LabRunEventSinkError);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("registra cancelamento já solicitado como erro do provedor, sem declarar chamada concluída", async () => {
    const events: LabRunEvent[] = [];
    const controller = new AbortController();
    controller.abort("cancelado antes do POST");
    const fetchMock = vi.fn(async (...[, init]: Parameters<typeof fetch>) => {
      if ((init?.signal as AbortSignal | undefined)?.aborted) throw new DOMException("Aborted", "AbortError");
      return new Response(JSON.stringify(SOLVE_RESPONSE), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const result = await solveWithOrtoolsService(ASYMMETRIC_4NODE_REQUEST, {
      signal: controller.signal,
      timeoutMs: 1000,
      attemptId: "run-abort_attempt",
      onEvent: createLabRunEventPublisher("run-abort", (event) => events.push(event)),
    });

    expect(result.rawStatusName).toBe("CLIENT_ABORT_TIMEOUT");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(events.map((event) => event.type)).toEqual(["provider.request", "provider.error"]);
  });

  it("mantém resposta idêntica quando observador está ausente ou presente", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(SOLVE_RESPONSE), { status: 200 })) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchMock);
    const withoutCapture = await solveWithOrtoolsService(ASYMMETRIC_4NODE_REQUEST, { timeoutMs: 1000 });
    const events: LabRunEvent[] = [];
    const withCapture = await solveWithOrtoolsService(ASYMMETRIC_4NODE_REQUEST, {
      timeoutMs: 1000,
      onEvent: createLabRunEventPublisher("run-5", (event) => events.push(event)),
      attemptId: "run-5_attempt",
    });
    expect(withCapture).toEqual(withoutCapture);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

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
      vehicleMetric: "distance",
    };

    const res = await solveWithOrtoolsService(invalidReq, {
      baseUrl: offlineUrl,
    });

    expect(res.status).toBe("FAILED");
    expect(res.rawStatusName).toBe("INVALID_REQUEST");
    expect(res.vehicleMetric).toBe("distance");
  });

  it("valida a unidade declarada para a matriz antes de disparar rede", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);
    const invalidMetricRequest = {
      ...ASYMMETRIC_4NODE_REQUEST,
      vehicleMetric: "time",
    } as unknown as OrtoolsSolveRequest;

    const res = await solveWithOrtoolsService(invalidMetricRequest, { baseUrl: "https://solver.example.test" });

    expect(res.status).toBe("FAILED");
    expect(res.rawStatusName).toBe("INVALID_REQUEST");
    expect(res.diagnostics.some((message) => message.includes("vehicleMetric inválida"))).toBe(true);
    expect(res.vehicleMetric).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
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
  const pythonPath = process.env.ROUTING_LAB_PYTHON ?? "python3";

  let serverProc: ChildProcess | null = null;
  let serverError: Error | undefined;
  let serverExited = false;
  let serverOutput = "";

  beforeAll(async () => {
    const serverScript = path.resolve(__dirname, "ortoolsServer.py");

    serverProc = spawn(pythonPath, ["-u", serverScript, "--port", String(testPort)], {
      stdio: "pipe",
    });
    serverProc.stdout?.on("data", (data) => (serverOutput += data.toString()));
    serverProc.stderr?.on("data", (data) => (serverOutput += data.toString()));
    serverProc.on("error", (error) => (serverError = error));
    serverProc.on("exit", () => (serverExited = true));

    // O anúncio ocorre após bind: não aceita health de outro processo na porta.
    const start = Date.now();
    while (Date.now() - start < 5000) {
      if (serverError || serverExited) break;
      if (serverOutput.includes("OR-Tools Local Bridge ouvindo em")) {
        const health = await checkOrtoolsServiceHealth(testUrl, 150);
        if (health.available) return;
        if (health.version === "none") break;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error(`Servidor OR-Tools indisponível com ${pythonPath}. Configure ROUTING_LAB_PYTHON e instale routing-lab/requirements-ortools.txt.\n${serverError?.message ?? ""}\n${serverOutput}`);
  }, 10000);

  afterAll(async () => {
    const child = serverProc;
    if (!child || serverError || serverExited) return;
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("Servidor OR-Tools não encerrou após SIGTERM."));
      }, 2000);
      child.once("close", () => {
        clearTimeout(timeout);
        resolve();
      });
      child.kill("SIGTERM");
    });
  });

  it("responde health check positivo quando servidor está em execução", async () => {
    const health = await checkOrtoolsServiceHealth(testUrl, 500);
    expect(health.available).toBe(true);
    expect(typeof health.version).toBe("string");
  });

  it("resolve requisição de matriz dirigida via HTTP retornando rota e custos corretos", async () => {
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
