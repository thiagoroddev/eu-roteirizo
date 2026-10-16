/**
 * browser/hooks/useLabRunner.ts - Hook React para orquestração da execução no Web Worker.
 *
 * Conecta a UI aos eventos tipados de streaming de progresso, emissão incremental
 * de tentativas e cancelamento cooperativo sem travar a thread de renderização.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import type { LabRunManifest, LabRunAttempt } from "../../core/manifest";
import { createLabRunManifest } from "../../core/manifest";
import { reEvaluateRunManifest, rescoreAttempt, type LabAttemptProgress } from "../../core/runner";
import type { FormulaDefinition } from "../../formulas/definition";
import type { EvaluateReferencePayload, StartRunPayload, LabWorkerRequest, LabWorkerResponse } from "../workerProtocol";

export type LabRunnerStatus = "idle" | "running" | "completed" | "cancelled" | "failed";

export type ReferenceEvaluationStatus = "idle" | "evaluating" | "ready" | "failed";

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
  /** Roteiro humano avaliado fora de rodada (importação, malha pronta, parâmetros ou extremos novos). */
  readonly referenceAttempt: LabRunAttempt | null;
  readonly referenceStatus: ReferenceEvaluationStatus;
  readonly referenceError: string | null;
  readonly evaluateReference: (payload: Omit<EvaluateReferencePayload, "requestId">) => void;
  readonly clearReference: () => void;
}

export function useLabRunner(options: UseLabRunnerOptions = {}): UseLabRunnerReturn {
  const [status, setStatus] = useState<LabRunnerStatus>("idle");
  const [manifest, setManifest] = useState<LabRunManifest | null>(null);
  const [progress, setProgress] = useState<LabAttemptProgress | null>(null);
  const [completedAttempts, setCompletedAttempts] = useState<readonly LabRunAttempt[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [referenceAttempt, setReferenceAttempt] = useState<LabRunAttempt | null>(null);
  const [referenceStatus, setReferenceStatus] = useState<ReferenceEvaluationStatus>("idle");
  const [referenceError, setReferenceError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const activeRunIdRef = useRef<string | null>(null);
  const activePayloadRef = useRef<StartRunPayload | null>(null);
  const completedAttemptsRef = useRef<LabRunAttempt[]>([]);
  const hardCancelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runStartTimeRef = useRef<string | null>(null);
  const runStartTimestampRef = useRef<number | null>(null);
  // Worker próprio da referência: nunca cruza a guarda de runId da rodada.
  const referenceWorkerRef = useRef<Worker | null>(null);
  const referenceSequenceRef = useRef(0);
  const currentReferenceRequestRef = useRef<string | null>(null);

  const cleanupWorker = useCallback(() => {
    if (hardCancelTimeoutRef.current) {
      clearTimeout(hardCancelTimeoutRef.current);
      hardCancelTimeoutRef.current = null;
    }
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    activeRunIdRef.current = null;
    activePayloadRef.current = null;
  }, []);

  const stopReferenceWorker = useCallback(() => {
    referenceWorkerRef.current?.terminate();
    referenceWorkerRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupWorker();
      stopReferenceWorker();
    };
  }, [cleanupWorker, stopReferenceWorker]);

  const instantiateWorker = useCallback((): Worker => {
    if (options.workerFactory) return options.workerFactory();
    if (typeof Worker === "undefined") throw new Error("Ambiente não suporta Web Workers.");
    return new Worker(new URL("../lab.worker.ts", import.meta.url), { type: "module" });
  }, [options]);

  const handleWorkerMessage = useCallback(
    (event: MessageEvent<LabWorkerResponse>) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;

      const activeRunId = activeRunIdRef.current;

      // Reavaliações podem acontecer sem rodada ativa
      if (msg.type === "REEVALUATION_COMPLETED") {
        setManifest(msg.manifest);
        setCompletedAttempts(msg.manifest.attempts);
        completedAttemptsRef.current = [...msg.manifest.attempts];
        setStatus("completed");
        return;
      }

      // Proteção contra mensagens tardias de workers antigos ou rodadas já finalizadas/descartadas
      if (!activeRunId) {
        return;
      }

      if ("runId" in msg && msg.runId && msg.runId !== activeRunId) {
        console.warn(`[useLabRunner] Mensagem tardia com runId diferente descartada: recebido="${msg.runId}", ativo="${activeRunId}"`);
        return;
      }
      if (msg.type === "PROGRESS" && msg.progress.runId !== activeRunId) {
        return;
      }
      if (msg.type === "RUN_COMPLETED" && msg.manifest.runId !== activeRunId) {
        return;
      }
      if (msg.type === "RUN_CANCELLED" && msg.manifest.runId !== activeRunId) {
        return;
      }

      switch (msg.type) {
        case "RUN_STARTED":
          setStatus("running");
          setError(null);
          setProgress(null);
          setCompletedAttempts([]);
          completedAttemptsRef.current = [];
          break;

        case "PROGRESS":
          setProgress(msg.progress);
          break;

        case "ATTEMPT_COMPLETED": {
          const attempt = msg.attempt;
          setCompletedAttempts((prev) => {
            const existingIndex = prev.findIndex((a) => a.attemptId === attempt.attemptId);
            const next = existingIndex >= 0 ? prev.map((a, i) => (i === existingIndex ? attempt : a)) : [...prev, attempt];
            completedAttemptsRef.current = next;
            return next;
          });
          options.onAttemptCompleted?.(attempt);
          break;
        }

        case "RUN_COMPLETED":
          if (hardCancelTimeoutRef.current) {
            clearTimeout(hardCancelTimeoutRef.current);
            hardCancelTimeoutRef.current = null;
          }
          console.info(`[useLabRunner] Rodada concluída com sucesso (runId="${msg.manifest.runId}"). ${msg.manifest.attempts.length} tentativas recebidas do Worker.`);
          setManifest(msg.manifest);
          setStatus("completed");
          setProgress(null);
          options.onRunCompleted?.(msg.manifest);
          cleanupWorker();
          break;

        case "RUN_CANCELLED":
          if (hardCancelTimeoutRef.current) {
            clearTimeout(hardCancelTimeoutRef.current);
            hardCancelTimeoutRef.current = null;
          }
          setManifest(msg.manifest);
          setStatus("cancelled");
          setProgress(null);
          cleanupWorker();
          break;

        case "ERROR":
          if (hardCancelTimeoutRef.current) {
            clearTimeout(hardCancelTimeoutRef.current);
            hardCancelTimeoutRef.current = null;
          }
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
      activePayloadRef.current = payload;
      completedAttemptsRef.current = [];
      runStartTimeRef.current = new Date().toISOString();
      runStartTimestampRef.current = Date.now();
      setStatus("running");
      setError(null);
      setProgress(null);
      setCompletedAttempts([]);
      setManifest(null);

      let worker: Worker;
      try {
        worker = instantiateWorker();
      } catch (err) {
        const msg = `Falha ao instanciar Web Worker: ${err instanceof Error ? err.message : String(err)}`;
        console.error("[useLabRunner]", msg, err);
        setError(msg);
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
          `[useLabRunner] Despachando START_RUN para Worker (motor="${payload.routingEngine ?? "local"}", runId="${payload.runId}", receitas=${(payload.recipeIds ?? payload.customRecipes ?? []).length}, entregas=${payload.scenario.deliveries.length}, grafo=${payload.roadGraph?.coords ? `${payload.roadGraph.coords.size} nós` : "nenhum"})...`
        );
        worker.postMessage(request);
      } catch (postErr) {
        console.error("[useLabRunner] Erro síncrono no postMessage:", postErr);
        setError(`Falha ao despachar mensagem para o Worker: ${postErr instanceof Error ? postErr.message : String(postErr)}`);
        setStatus("failed");
        cleanupWorker();
      }
    },
    [cleanupWorker, handleWorkerMessage, instantiateWorker]
  );

  const cancelRun = useCallback((reasonInput?: string) => {
    const worker = workerRef.current;
    const activeRunId = activeRunIdRef.current;
    if (!worker || !activeRunId) return;
    // Só texto atravessa o postMessage: um evento do DOM repassado por engano lançava DataCloneError (TASK-BG-083).
    const reason = typeof reasonInput === "string" && reasonInput.trim() ? reasonInput : "Cancelado pelo usuário";

    // Barreira 1: Cancelamento cooperativo (envia evento de CANCEL_RUN para o Worker)
    const request: LabWorkerRequest = {
      type: "CANCEL_RUN",
      payload: {
        runId: activeRunId,
        reason,
      },
    };
    try {
      worker.postMessage(request);
    } catch (postErr) {
      // A barreira 2 abaixo ainda encerra o worker: a falha no envio não pode manter a rodada viva.
      console.error("[useLabRunner] Falha ao enviar CANCEL_RUN ao Worker; seguindo para a terminação forçada:", postErr);
    }

    // Barreira 2: Hard Fallback no Host (timeout de 250ms caso o Worker esteja bloqueado síncronamente)
    if (hardCancelTimeoutRef.current) {
      clearTimeout(hardCancelTimeoutRef.current);
    }

    hardCancelTimeoutRef.current = setTimeout(() => {
      // Se após 250ms o Worker não respondeu cooperativamente:
      if (workerRef.current && activeRunIdRef.current === activeRunId) {
        console.warn(`[useLabRunner] Worker não respondeu ao CANCEL_RUN após 250ms. Executando terminação forçada (terminate) para rodada "${activeRunId}".`);
        workerRef.current.terminate();
        workerRef.current = null;

        const payload = activePayloadRef.current;
        if (payload) {
          const endpointsToUse = payload.endpoints ?? payload.scenario.endpoints;
          const cancelledManifest: LabRunManifest = {
            runId: activeRunId,
            createdAt: runStartTimeRef.current || new Date().toISOString(),
            completedAt: new Date().toISOString(),
            scenarioFingerprint: createLabRunManifest({
              runId: activeRunId,
              scenario: payload.scenario,
              roadGraphFingerprint: payload.roadGraphFingerprint,
              endpoints: endpointsToUse,
              formula: payload.formula,
            }).scenarioFingerprint,
            scenarioName: payload.scenario.title,
            deliveryCount: payload.scenario.deliveries.length,
            packageCount: payload.scenario.deliveries.reduce((sum, d) => sum + d.packages.length, 0),
            scenario: payload.scenario,
            roadGraphFingerprint: payload.roadGraphFingerprint,
            endpoints: endpointsToUse,
            formula: payload.formula,
            status: "cancelled",
            commonPreparationMs: 0,
            totalDurationMs: runStartTimestampRef.current ? Math.max(0, Date.now() - runStartTimestampRef.current) : 250,
            attempts: [...completedAttemptsRef.current],
            winningAttemptId: null,
          };
          setManifest(cancelledManifest);
        }

        setStatus("cancelled");
        setProgress(null);
        activeRunIdRef.current = null;
        activePayloadRef.current = null;
      }
    }, 250);
  }, []);

  const evaluateReference = useCallback(
    (payload: Omit<EvaluateReferencePayload, "requestId">) => {
      const requestId = `ref_${++referenceSequenceRef.current}`;
      currentReferenceRequestRef.current = requestId;
      stopReferenceWorker();
      setReferenceAttempt(null);
      setReferenceError(null);
      setReferenceStatus("evaluating");
      let worker: Worker;
      try {
        worker = instantiateWorker();
      } catch (err) {
        setReferenceError(err instanceof Error ? err.message : String(err));
        setReferenceStatus("failed");
        return;
      }
      referenceWorkerRef.current = worker;
      const isCurrent = () => currentReferenceRequestRef.current === requestId;
      const finish = () => {
        if (referenceWorkerRef.current === worker) stopReferenceWorker();
      };
      worker.onmessage = (event: MessageEvent<LabWorkerResponse>) => {
        const msg = event.data;
        // Resposta de avaliação superada (outro arquivo, malha ou parâmetro) é descartada.
        if (!msg || (msg.type !== "REFERENCE_EVALUATED" && msg.type !== "REFERENCE_FAILED") || msg.requestId !== requestId || !isCurrent()) return;
        if (msg.type === "REFERENCE_EVALUATED") {
          setReferenceAttempt(msg.attempt);
          setReferenceStatus("ready");
        } else {
          setReferenceError(msg.error);
          setReferenceStatus("failed");
        }
        finish();
      };
      worker.onerror = (err) => {
        if (!isCurrent()) return;
        setReferenceError(err.message || "Erro no Worker ao avaliar a referência.");
        setReferenceStatus("failed");
        finish();
      };
      const request: LabWorkerRequest = { type: "EVALUATE_REFERENCE", payload: { ...payload, requestId } };
      worker.postMessage(request);
    },
    [instantiateWorker, stopReferenceWorker]
  );

  const clearReference = useCallback(() => {
    currentReferenceRequestRef.current = null;
    stopReferenceWorker();
    setReferenceAttempt(null);
    setReferenceError(null);
    setReferenceStatus("idle");
  }, [stopReferenceWorker]);

  const reevaluateRun = useCallback(
    (newFormula: FormulaDefinition) => {
      // Fórmula nova só reescora: métricas físicas da referência avulsa ficam como estão.
      setReferenceAttempt((previous) => (previous ? rescoreAttempt(previous, newFormula) : previous));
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
        // Mesmo caminho do Worker: score, impressão digital da fórmula, elegibilidade e vencedores.
        const updated = reEvaluateRunManifest(manifest, newFormula);
        setManifest(updated);
        setCompletedAttempts(updated.attempts);
      }
    },
    [manifest]
  );

  const resetRun = useCallback(() => {
    cleanupWorker();
    completedAttemptsRef.current = [];
    runStartTimeRef.current = null;
    runStartTimestampRef.current = null;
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
    referenceAttempt,
    referenceStatus,
    referenceError,
    evaluateReference,
    clearReference,
  };
}
