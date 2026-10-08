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
      totalCost: 0,
      solveDurationMs: 0,
      solverVersion: "none",
      diagnostics: validation.errors,
    };
  }

  // 2. Controle de timeout e cancelamento
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (options.signal) {
    options.signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  const startTime = Date.now();

  try {
    const res = await fetch(`${baseUrl}/solve`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      const errorText = await res.text().catch(() => "");
      return {
        status: "FAILED",
        rawStatusName: `HTTP_${res.status}`,
        sequence: [],
        orderIndices: [],
        vehicleCost: 0,
        serviceCost: 0,
        totalCost: 0,
        solveDurationMs: Date.now() - startTime,
        solverVersion: "none",
        diagnostics: [`Erro no servidor local HTTP ${res.status}: ${errorText}`],
      };
    }

    const json = (await res.json()) as OrtoolsSolveResponse;
    return json;
  } catch (err) {
    clearTimeout(timer);
    const isAborted = controller.signal.aborted;
    const msg = err instanceof Error ? err.message : String(err);

    return {
      status: isAborted ? "TIMEOUT" : "FAILED",
      rawStatusName: isAborted ? "CLIENT_ABORT_TIMEOUT" : "SERVICE_UNAVAILABLE",
      sequence: [],
      orderIndices: [],
      vehicleCost: 0,
      serviceCost: 0,
      totalCost: 0,
      solveDurationMs: Date.now() - startTime,
      solverVersion: "none",
      diagnostics: [
        isAborted ? `Operação cancelada ou excedeu o limite de tempo (${timeoutMs}ms).` : `Serviço local OR-Tools offline em ${baseUrl}. Inicie o servidor local para resolver via OR-Tools (${msg}).`,
      ],
    };
  }
}
