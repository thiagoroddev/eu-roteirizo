/**
 * providers/ortoolsClient.ts - Cliente TypeScript para consumo do serviço local OR-Tools.
 *
 * Princípios de Resiliência:
 * 1. Health check não-bloqueante: timeout padrão ultrarrápido (250ms) para não atrasar a UI.
 * 2. Fallback explicável: se o serviço local estiver desligado, não lança exceção não-tratada;
 *    retorna status "FAILED" com mensagem clara orientando o operador a iniciar o servidor Python.
 * 3. Cancelamento cooperativo: aceita AbortSignal para interromper buscas longas.
 */

import { validateOrtoolsRequest, type OrtoolsSolveRequest, type OrtoolsSolveResponse } from "../spikes/ortools/contracts";
import { sha256 } from "../core/manifest";
import { LabRunEventSinkError, type LabRunEventPublisher } from "../core/runEvents";

export const DEFAULT_ORTOOLS_SERVICE_URL = "http://127.0.0.1:5050";

export interface OrtoolsServiceHealthResult {
  readonly available: boolean;
  readonly version?: string;
  readonly error?: string;
}

export interface SolveClientOptions {
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  readonly attemptId?: string;
  readonly onEvent?: LabRunEventPublisher;
}

/**
 * Consulta a saúde do serviço local Python OR-Tools.
 */
export async function checkOrtoolsServiceHealth(baseUrl = DEFAULT_ORTOOLS_SERVICE_URL, timeoutMs = 250): Promise<OrtoolsServiceHealthResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/health`, {
      method: "GET",
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      return {
        available: false,
        error: `Serviço respondeu com código HTTP ${res.status}.`,
      };
    }

    const data = await res.json();
    return {
      available: Boolean(data.ortoolsAvailable),
      version: data.version,
    };
  } catch (err) {
    clearTimeout(timer);
    const msg = err instanceof Error ? err.message : String(err);
    return {
      available: false,
      error: `Serviço local inacessível: ${msg}`,
    };
  }
}

/**
 * Envia uma requisição de otimização ao serviço local OR-Tools.
 */
let nextSolveRequestSequence = 0;

function sanitizeSolverMessage(message: string, baseUrl: string): string {
  const withoutUrls = message.replace(/https?:\/\/[^\s"'<>]+/gi, "[solver-endpoint]");
  return (baseUrl ? withoutUrls.split(baseUrl).join("[solver-endpoint]") : withoutUrls).slice(0, 500);
}

function solverRequestPath(url: string): string {
  try {
    return new URL(url).pathname || "/solve";
  } catch {
    return "/solve";
  }
}

/**
 * Envia uma requisição de otimização ao serviço local Python OR-Tools.
 * A captura é opcional e não altera o request ou a resposta normalizada.
 */
export async function solveWithOrtoolsService(request: OrtoolsSolveRequest, options: SolveClientOptions = {}): Promise<OrtoolsSolveResponse> {
  const baseUrl = options.baseUrl ?? DEFAULT_ORTOOLS_SERVICE_URL;
  const timeoutMs = options.timeoutMs ?? ((request.timeLimitSeconds ?? 10) + 5) * 1000;

  // 1. Validação defensiva prévia
  const validation = validateOrtoolsRequest(request);
  if (!validation.isValid) {
    return {
      status: "FAILED",
      rawStatusName: "INVALID_REQUEST",
      sequence: [],
      orderIndices: [],
      vehicleCost: 0,
      serviceCost: 0,
      ...(request.vehicleMetric === "duration" || request.vehicleMetric === "distance" ? { vehicleMetric: request.vehicleMetric } : {}),
      solveDurationMs: 0,
      solverVersion: "none",
      diagnostics: validation.errors,
    };
  }

  const url = `${baseUrl}/solve`;
  const requestBody = JSON.stringify(request);
  const requestId = options.attemptId ?? `ortools-solve-${++nextSolveRequestSequence}`;
  if (options.onEvent) {
    options.onEvent({
      type: "provider.request",
      data: {
        providerId: "ortools",
        requestId,
        ...(options.attemptId ? { attemptId: options.attemptId } : {}),
        method: "POST",
        path: solverRequestPath(url),
        requestHash: sha256(requestBody),
        requestBody,
      },
    });
  }

  // 2. Controle de timeout e cancelamento
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (options.signal?.aborted) {
    controller.abort(options.signal.reason);
  } else if (options.signal) {
    options.signal.addEventListener("abort", () => controller.abort(options.signal?.reason), { once: true });
  }

  const startTime = Date.now();

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: requestBody,
      signal: controller.signal,
    });

    clearTimeout(timer);

    let responseBody: string | undefined;
    if (options.onEvent && typeof res.clone === "function") {
      try {
        responseBody = await res.clone().text();
      } catch (error) {
        throw new LabRunEventSinkError("Não foi possível capturar o corpo da resposta OR-Tools.", { cause: error });
      }
    }
    options.onEvent?.({
      type: "provider.response",
      data: {
        providerId: "ortools",
        requestId,
        ...(options.attemptId ? { attemptId: options.attemptId } : {}),
        status: Number.isFinite(res.status) ? res.status : 0,
        ok: res.ok,
        durationMs: Math.max(0, Date.now() - startTime),
        responseHash: responseBody === undefined ? null : sha256(responseBody),
        responseBodyCaptured: responseBody !== undefined,
        ...(responseBody !== undefined ? { responseBody } : {}),
      },
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => "");
      return {
        status: "FAILED",
        rawStatusName: `HTTP_${res.status}`,
        sequence: [],
        orderIndices: [],
        vehicleCost: 0,
        serviceCost: 0,
        ...(request.vehicleMetric ? { vehicleMetric: request.vehicleMetric } : {}),
        solveDurationMs: Date.now() - startTime,
        solverVersion: "none",
        diagnostics: [`Erro no servidor local HTTP ${res.status}: ${errorText}`],
      };
    }

    return (await res.json()) as OrtoolsSolveResponse;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof LabRunEventSinkError) throw err;

    const safeMessage = sanitizeSolverMessage(err instanceof Error ? err.message : String(err), baseUrl);
    options.onEvent?.({
      type: "provider.error",
      data: {
        providerId: "ortools",
        requestId,
        ...(options.attemptId ? { attemptId: options.attemptId } : {}),
        durationMs: Math.max(0, Date.now() - startTime),
        errorClass: err instanceof Error ? err.name : "UnknownError",
        message: safeMessage,
      },
    });

    const isAborted = controller.signal.aborted;
    return {
      status: isAborted ? "TIMEOUT" : "FAILED",
      rawStatusName: isAborted ? "CLIENT_ABORT_TIMEOUT" : "SERVICE_UNAVAILABLE",
      sequence: [],
      orderIndices: [],
      vehicleCost: 0,
      serviceCost: 0,
      ...(request.vehicleMetric ? { vehicleMetric: request.vehicleMetric } : {}),
      solveDurationMs: Date.now() - startTime,
      solverVersion: "none",
      diagnostics: [
        isAborted ? `Operação cancelada ou excedeu o limite de tempo (${timeoutMs}ms).` : `Serviço local OR-Tools offline. Inicie o servidor local para resolver via OR-Tools (${safeMessage}).`,
      ],
    };
  }
}
