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
import { SyntheticRoadProvider } from "../providers/syntheticRoadProvider";
import { isValidWorkerRequest, type LabWorkerRequest, type LabWorkerResponse } from "./workerProtocol";

if (typeof self !== "undefined") {
  console.info("[routing-lab/worker] Script lab.worker.ts carregado e avaliado com sucesso.");
  self.addEventListener("error", (ev) => {
    console.error("[routing-lab/worker] Erro não capturado dentro do Worker (self.onerror):", ev.message, ev.filename, ev.lineno, ev.error);
  });
  self.addEventListener("unhandledrejection", (ev) => {
    console.error("[routing-lab/worker] Rejeição de Promise não tratada dentro do Worker:", ev.reason);
  });
}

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
      const { runId, scenario, roadGraphFingerprint, recipeIds, formula, endpoints, budget, seed, roadGraph } = request.payload;
      currentRunId = runId;
      currentAbortController = new AbortController();

      console.info(`[routing-lab/worker] Iniciando rodada "${runId}" com ${recipeIds.length} receita(s) e ${scenario.deliveries.length} entrega(s)...`);
      postToMain({ type: "RUN_STARTED", runId });

      try {
        const recipes = recipeIds.map((id) => registry.getRecipe(id)).filter((r): r is NonNullable<typeof r> => r !== undefined);

        if (recipes.length === 0) {
          throw new Error("Nenhuma receita válida encontrada para execução.");
        }

        // Provedor viário: usa malha viária real com resiliência urbana se fornecida, ou provedor sintético/geodésico
        const roadProvider = roadGraph && roadGraph.coords && roadGraph.coords.size > 0 ? new LocalRoadProvider(roadGraph, { fallbackOnUnreachable: true }) : new SyntheticRoadProvider();

        if (roadGraph && roadGraph.coords && roadGraph.coords.size > 0) {
          console.info(`[routing-lab/worker] Malha viária OSM carregada com ${roadGraph.coords.size} nós.`);
        } else {
          console.info("[routing-lab/worker] Malha OSM não fornecida; utilizando provedor sintético geodésico (haversine corrigido 1.25x).");
        }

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
            console.info(
              `[routing-lab/worker] Receita "${attempt.recipeName}" (${attempt.recipeId}) concluída: status=${attempt.status}, score=${attempt.score ?? "n/a"}, operações=${attempt.operationsUsed}, tempo=${attempt.durationMs}ms`
            );
            postToMain({ type: "ATTEMPT_COMPLETED", attempt });
          },
        });

        if (manifest.status === "cancelled") {
          console.warn(`[routing-lab/worker] Rodada "${runId}" foi cancelada.`);
          postToMain({ type: "RUN_CANCELLED", runId, manifest });
        } else {
          console.info(`[routing-lab/worker] Rodada "${runId}" finalizada com sucesso. ${manifest.attempts.length} tentativas geradas.`);
          postToMain({ type: "RUN_COMPLETED", manifest });
        }
      } catch (err) {
        console.error(`[routing-lab/worker] Erro na rodada "${runId}":`, err);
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
    } else {
      console.warn("[routing-lab/worker] Mensagem recebida no Worker ignorada por não validar no workerProtocol:", event.data);
    }
  });
}
