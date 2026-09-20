/**
 * browser/lab.worker.ts - Web Worker dedicado para execução em segundo plano do routing-lab.
 *
 * Executa as rodadas do laboratório sem concorrer com a renderização da interface gráfica,
 * mantendo o mapa interativo e os controles fluidos mesmo em instâncias complexas.
 */

import { executeLabRun } from "../core/runner";
import { LabRegistry } from "../core/registry";
import { evaluateFormula } from "../formulas/evaluate";
import { LocalRoadProvider } from "../providers/localRoadProvider";
import { isValidWorkerRequest, type LabWorkerRequest, type LabWorkerResponse } from "./workerProtocol";

const registry = new LabRegistry();
let currentAbortController: AbortController | null = null;
let currentRunId: string | null = null;

function postToMain(response: LabWorkerResponse): void {
  if (typeof self !== "undefined" && typeof self.postMessage === "function") {
    self.postMessage(response);
  }
}

export async function handleWorkerMessage(request: LabWorkerRequest): Promise<void> {
  switch (request.type) {
    case "PREPARE_RUN": {
      // Pré-validação rápida ou noop
      break;
    }

    case "START_RUN": {
      const { runId, scenario, roadGraphFingerprint, recipeIds, formula, endpoints, budget, seed } = request.payload;
      currentRunId = runId;
      currentAbortController = new AbortController();

      postToMain({ type: "RUN_STARTED", runId });

      try {
        const recipes = recipeIds.map((id) => registry.getRecipe(id)).filter((r): r is NonNullable<typeof r> => r !== undefined);

        if (recipes.length === 0) {
          throw new Error("Nenhuma receita válida encontrada para execução.");
        }

        // Provedor viário local em modo fallback ou vazio se não fornecido
        const roadProvider = new LocalRoadProvider(null);

        const manifest = await executeLabRun({
          runId,
          scenario,
          roadProvider,
          roadGraphFingerprint,
          recipes,
          formula,
          endpoints,
          budget: {
            ...budget,
            abortSignal: currentAbortController.signal,
          },
          seed,
          onAttemptProgress: (progress) => {
            postToMain({ type: "PROGRESS", progress });
          },
          onAttemptComplete: (attempt) => {
            postToMain({ type: "ATTEMPT_COMPLETED", attempt });
          },
        });

        if (manifest.status === "cancelled") {
          postToMain({ type: "RUN_CANCELLED", runId, manifest });
        } else {
          postToMain({ type: "RUN_COMPLETED", manifest });
        }
      } catch (err) {
        postToMain({
          type: "ERROR",
          runId,
          error: err instanceof Error ? err.message : String(err),
        });
      } finally {
        if (currentRunId === runId) {
          currentAbortController = null;
          currentRunId = null;
        }
      }
      break;
    }

    case "CANCEL_RUN": {
      const { runId, reason } = request.payload;
      if (currentRunId === runId && currentAbortController) {
        currentAbortController.abort(reason ?? "Cancelamento solicitado pelo usuário.");
      }
      break;
    }

    case "REEVALUATE_RUN": {
      const { manifest, newFormula } = request.payload;
      try {
        const updatedAttempts = manifest.attempts.map((attempt) => {
          if (!attempt.metrics || attempt.status !== "completed") {
            return attempt;
          }
          const formulaRes = evaluateFormula(attempt.metrics, newFormula);
          return {
            ...attempt,
            score: formulaRes.score,
            scoreBreakdown: formulaRes,
          };
        });

        const reevaluatedManifest = {
          ...manifest,
          formula: newFormula,
          attempts: updatedAttempts,
        };

        postToMain({ type: "REEVALUATION_COMPLETED", manifest: reevaluatedManifest });
      } catch (err) {
        postToMain({
          type: "ERROR",
          runId: manifest.runId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      break;
    }
  }
}

// Registro do handler no ambiente Web Worker real
if (typeof self !== "undefined" && typeof self.addEventListener === "function") {
  self.addEventListener("message", (event: MessageEvent) => {
    if (isValidWorkerRequest(event.data)) {
      void handleWorkerMessage(event.data);
    }
  });
}
