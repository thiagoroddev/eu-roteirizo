/**
 * browser/hooks/useLabRunner.ts - Hook React para orquestração da execução no Web Worker.
 *
 * Conecta a UI aos eventos tipados de streaming de progresso, emissão incremental
 * de tentativas e cancelamento cooperativo sem travar a thread de renderização.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import type { LabRunManifest, LabRunAttempt } from "../../core/manifest";
import type { LabAttemptProgress } from "../../core/runner";
import type { FormulaDefinition } from "../../formulas/definition";
import type { StartRunPayload, LabWorkerRequest, LabWorkerResponse } from "../workerProtocol";
import { reevaluateManifestWithFormula } from "../../formulas/evaluate";

export type LabRunnerStatus = "idle" | "running" | "completed" | "cancelled" | "failed";

export interface UseLabRunnerOptions {
  readonly workerFactory?: () => Worker;
  readonly onAttemptCompleted?: (attempt: LabRunAttempt) => void;
  readonly onRunCompleted?: (manifest: LabRunManifest) => void;
}

export interface UseLabRunnerReturn {
  readonly status: LabRunnerStatus;
  readonly manifest: LabRunManifest | null;
  readonly progress: LabAttemptProgress | null;
  readonly completedAttempts: readonly LabRunAttempt[];
  readonly error: string | null;
  readonly startRun: (payload: StartRunPayload) => void;
  readonly cancelRun: (reason?: string) => void;
  readonly reevaluateRun: (newFormula: FormulaDefinition) => void;
  readonly resetRun: () => void;
  readonly setManifest: (manifest: LabRunManifest | null) => void;
}

export function useLabRunner(options: UseLabRunnerOptions = {}): UseLabRunnerReturn {
  const [status, setStatus] = useState<LabRunnerStatus>("idle");
  const [manifest, setManifest] = useState<LabRunManifest | null>(null);
  const [progress, setProgress] = useState<LabAttemptProgress | null>(null);
  const [completedAttempts, setCompletedAttempts] = useState<readonly LabRunAttempt[]>([]);
  const [error, setError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const activeRunIdRef = useRef<string | null>(null);

  const cleanupWorker = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    activeRunIdRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupWorker();
    };
  }, [cleanupWorker]);

  const handleWorkerMessage = useCallback(
    (event: MessageEvent<LabWorkerResponse>) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;

      switch (msg.type) {
        case "RUN_STARTED":
          setStatus("running");
          setError(null);
          setProgress(null);
          setCompletedAttempts([]);
          break;

        case "PROGRESS":
          setProgress(msg.progress);
          break;

        case "ATTEMPT_COMPLETED":
          setCompletedAttempts((prev) => [...prev, msg.attempt]);
          options.onAttemptCompleted?.(msg.attempt);
          break;

        case "RUN_COMPLETED":
          setManifest(msg.manifest);
          setStatus("completed");
          setProgress(null);
          options.onRunCompleted?.(msg.manifest);
          cleanupWorker();
          break;

        case "RUN_CANCELLED":
          setManifest(msg.manifest);
          setStatus("cancelled");
          setProgress(null);
          cleanupWorker();
          break;

        case "REEVALUATION_COMPLETED":
          setManifest(msg.manifest);
          setCompletedAttempts(msg.manifest.attempts);
          setStatus("completed");
          break;

        case "ERROR":
          console.error("[useLabRunner] Erro reportado pelo Worker:", msg.error);
          setError(msg.error);
          setStatus("failed");
          setProgress(null);
          cleanupWorker();
          break;
      }
    },
    [options, cleanupWorker]
  );

  const startRun = useCallback(
    (payload: StartRunPayload) => {
      cleanupWorker();
      activeRunIdRef.current = payload.runId;
      setStatus("running");
      setError(null);
      setProgress(null);
      setCompletedAttempts([]);
      setManifest(null);

      let worker: Worker | null = null;
      try {
        if (options.workerFactory) {
          worker = options.workerFactory();
        } else if (typeof Worker !== "undefined") {
          worker = new Worker(new URL("../lab.worker.ts", import.meta.url), {
            type: "module",
          });
        }
      } catch (err) {
        const msg = `Falha ao instanciar Web Worker: ${err instanceof Error ? err.message : String(err)}`;
        console.error("[useLabRunner]", msg, err);
        setError(msg);
        setStatus("failed");
        return;
      }

      if (!worker) {
        console.error("[useLabRunner] Ambiente não suporta Web Workers.");
        setError("Ambiente não suporta Web Workers.");
        setStatus("failed");
        return;
      }

      workerRef.current = worker;
      worker.onmessage = handleWorkerMessage;
      worker.onerror = (err) => {
        const errorMsg = err.message || (err.error instanceof Error ? err.error.message : "") || "Erro não capturado na execução do Web Worker";
        console.error("[useLabRunner] worker.onerror disparado:", {
          message: err.message,
          filename: err.filename,
          lineno: err.lineno,
          colno: err.colno,
          error: err.error,
        });
        setError(`Erro no Worker (${err.filename ? `${err.filename}:${err.lineno}` : "execução"}): ${errorMsg}`);
        setStatus("failed");
        cleanupWorker();
      };
      worker.onmessageerror = (ev) => {
        console.error("[useLabRunner] worker.onmessageerror disparado (erro de deserialização):", ev);
        setError("Erro ao deserializar mensagem do Web Worker (onmessageerror).");
        setStatus("failed");
        cleanupWorker();
      };

      const request: LabWorkerRequest = {
        type: "START_RUN",
        payload,
      };

      try {
        console.info(
          `[useLabRunner] Despachando START_RUN para Worker (runId="${payload.runId}", receitas=${(payload.recipeIds ?? payload.customRecipes ?? []).length}, entregas=${payload.scenario.deliveries.length}, grafo=${payload.roadGraph?.coords ? `${payload.roadGraph.coords.size} nós` : "nenhum"})...`
        );
        worker.postMessage(request);
      } catch (postErr) {
        console.error("[useLabRunner] Erro síncrono no postMessage:", postErr);
        setError(`Falha ao despachar mensagem para o Worker: ${postErr instanceof Error ? postErr.message : String(postErr)}`);
        setStatus("failed");
        cleanupWorker();
      }
    },
    [cleanupWorker, handleWorkerMessage, options]
  );

  const cancelRun = useCallback((reason = "Cancelado pelo usuário") => {
    if (!workerRef.current || !activeRunIdRef.current) return;

    const request: LabWorkerRequest = {
      type: "CANCEL_RUN",
      payload: {
        runId: activeRunIdRef.current,
        reason,
      },
    };

    workerRef.current.postMessage(request);
  }, []);

  const reevaluateRun = useCallback(
    (newFormula: FormulaDefinition) => {
      if (!manifest) return;

      if (workerRef.current) {
        const request: LabWorkerRequest = {
          type: "REEVALUATE_RUN",
          payload: {
            manifest,
            newFormula,
          },
        };
        workerRef.current.postMessage(request);
      } else {
        // Reavaliação síncrona/direta quando sem worker ativo
        const updated = reevaluateManifestWithFormula(manifest, newFormula);
        setManifest(updated);
        setCompletedAttempts(updated.attempts);
      }
    },
    [manifest]
  );

  const resetRun = useCallback(() => {
    cleanupWorker();
    setStatus("idle");
    setManifest(null);
    setProgress(null);
    setCompletedAttempts([]);
    setError(null);
  }, [cleanupWorker]);

  return {
    status,
    manifest,
    progress,
    completedAttempts,
    error,
    startRun,
    cancelRun,
    reevaluateRun,
    resetRun,
    setManifest,
  };
}
