/**
 * browser/lab.worker.ts - Web Worker dedicado para execução em segundo plano do routing-lab.
 *
 * Executa as rodadas do laboratório sem concorrer com a renderização da interface gráfica,
 * mantendo o mapa interativo e os controles fluidos mesmo em instâncias complexas.
 */

import { evaluateReferenceRun, executeLabRun, prepareWalkingCircuits, reEvaluateRunManifest } from "../core/runner";
import { resolveReferenceStops } from "../core/referenceEvaluation";
import { LabRegistry } from "../core/registry";
import { resolveExecutionConfiguration, type ExecutionConfigurationInput } from "../core/executionConfiguration";
import { enrichAttemptWithValhallaRoutes } from "../providers/valhallaProvider";
import { prepareLabRun } from "../providers/prepareLabRun";
import { isValidWorkerRequest, type LabWorkerRequest, type LabWorkerResponse } from "./workerProtocol";
import { ExecutionCancelledError } from "../core/budget";
import { computeRoadGraphFingerprint, createLabRunManifest, type LabRunAttempt, type LabRunManifest } from "../core/manifest";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { getStoredTrafficSignals, putStoredTrafficSignals } from "./trafficSignalsStore";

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

let customPostMessage: ((response: LabWorkerResponse) => void) | null = null;

export function setPostMessageForTest(fn: ((response: LabWorkerResponse) => void) | null): void {
  customPostMessage = fn;
}

function postToMain(response: LabWorkerResponse): void {
  if (customPostMessage) {
    customPostMessage(response);
    return;
  }
  if (typeof self !== "undefined" && typeof self.postMessage === "function") {
    self.postMessage(response);
  }
}

import { collectScenarioPoints } from "../core/scenario";

/**
 * Semáforos guardados para a malha (TASK-BG-089): com eles o A* por tempo não consulta a Overpass.
 * A chave é a impressão digital da malha, porque os semáforos valem para os nós dela.
 */
const storedTrafficSignals = async (roadGraph: RoadGraph | null | undefined, routingEngine: string | undefined): Promise<{ fingerprint: string | null; ids?: ReadonlySet<number> }> => {
  if (routingEngine !== "local-time" || !roadGraph || roadGraph.coords.size === 0) return { fingerprint: null };
  const fingerprint = computeRoadGraphFingerprint(roadGraph);
  const ids = await getStoredTrafficSignals(fingerprint);
  return ids ? { fingerprint, ids: new Set(ids) } : { fingerprint };
};

/** Guarda os semáforos que vieram da Overpass, para a próxima rodada na mesma malha não depender dela. */
const keepFetchedTrafficSignals = async (fingerprint: string | null, fetched: { readonly source: string; readonly ids: ReadonlySet<number> } | undefined): Promise<void> => {
  if (fingerprint && fetched?.source === "overpass") await putStoredTrafficSignals(fingerprint, fetched.ids);
};
export { collectScenarioPoints };

export async function handleWorkerMessage(request: LabWorkerRequest): Promise<void> {
  switch (request.type) {
    case "PREPARE_RUN": {
      // Pré-validação rápida ou noop
      break;
    }

    case "START_RUN": {
      const rawRequest: unknown = request;
      if (!isValidWorkerRequest(rawRequest)) {
        const payload = rawRequest && typeof rawRequest === "object" && "payload" in rawRequest ? rawRequest.payload : undefined;
        const runId = payload && typeof payload === "object" && "runId" in payload && typeof payload.runId === "string" ? payload.runId : undefined;
        postToMain({ type: "ERROR", runId, error: "Pedido de execução inválido no protocolo do worker." });
        return;
      }
      const { runId, roadGraphFingerprint, reference, roadGraph } = request.payload;
      let config: ReturnType<typeof resolveExecutionConfiguration>;
      try {
        const configInput: ExecutionConfigurationInput = {
          recipeIds: request.payload.recipeIds,
          customRecipes: request.payload.customRecipes,
          formulaId: request.payload.formulaId,
          formula: request.payload.formula,
          endpoints: request.payload.endpoints,
          groupingConfig: request.payload.groupingConfig,
          assumptions: request.payload.assumptions,
          budget: request.payload.budget,
          seed: request.payload.seed,
          routingEngine: request.payload.routingEngine,
          captureDecisionTrace: request.payload.captureDecisionTrace,
        };
        config = resolveExecutionConfiguration(configInput, registry);
      } catch (error) {
        postToMain({ type: "ERROR", runId, error: error instanceof Error ? error.message : String(error) });
        return;
      }
      const { recipes: resolvedRecipes, groupingConfig, formula, endpoints, budget, seed, assumptions, routingEngine, captureDecisionTrace } = config;
      let scenario = request.payload.scenario;
      currentRunId = runId;
      currentAbortController = new AbortController();

      if (budget?.abortSignal) {
        if (budget.abortSignal.aborted) {
          currentAbortController.abort(budget.abortSignal.reason);
        } else {
          budget.abortSignal.addEventListener(
            "abort",
            () => {
              currentAbortController?.abort(budget.abortSignal?.reason);
            },
            { once: true }
          );
        }
      }

      console.info(`[routing-lab/worker] Iniciando rodada "${runId}" com ${resolvedRecipes.length} receita(s) e ${scenario.deliveries.length} entrega(s)...`);
      postToMain({ type: "RUN_STARTED", runId });

      try {
        const signals = await storedTrafficSignals(roadGraph, config.routingEngine);
        const prepared = await prepareLabRun({
          scenario,
          roadGraph,
          configuration: config,
          reference,
          roadGraphFingerprint,
          signal: currentAbortController.signal,
          trafficSignals: signals.ids,
        });
        await keepFetchedTrafficSignals(signals.fingerprint, prepared.trafficSignals);
        scenario = prepared.scenario;
        prepared.anchorDiagnostics.forEach((message) => console.info(`[routing-lab/worker] ${message}`));
        const { hasGraph, roadProvider, walkingProvider, valhallaClient } = prepared;

        if (routingEngine === "valhalla") {
          console.info(`[routing-lab/worker] Motor Valhalla ativo com ${prepared.valhallaPoints?.length ?? 0} pontos preparados.`);
        } else if (hasGraph && roadGraph) {
          console.info(`[routing-lab/worker] Malha viária OSM carregada com ${roadGraph.coords.size} nós.`);
        } else {
          console.info("[routing-lab/worker] Malha OSM não fornecida; utilizando provedor sintético geodésico.");
        }
        if (prepared.trafficSignals?.source === "unavailable") console.warn(`[routing-lab/worker] A* por tempo sem semaforos (Overpass indisponivel): ${prepared.trafficSignals.error}`);
        else if (prepared.trafficSignals) console.info(`[routing-lab/worker] A* por tempo com ${prepared.trafficSignals.ids.size} nos de semaforo do OSM.`);

        const manifest = await executeLabRun({
          runId,
          scenario,
          roadProvider,
          walkingProvider,
          roadGraphFingerprint: prepared.roadGraphFingerprint,
          // Receitas que formam as próprias paradas escolhem âncoras na malha (TASK-BG-082).
          roadGraph: hasGraph ? roadGraph : null,
          recipes: resolvedRecipes,
          formula,
          groupingConfig,
          endpoints,
          assumptions,
          reference,
          budget: {
            ...budget,
            abortSignal: currentAbortController.signal,
          },
          seed,
          captureDecisionTrace,
          anchorSolver: request.payload.anchorSolver,
          onAttemptProgress: (progress) => {
            postToMain({ type: "PROGRESS", progress });
          },
          onAttemptComplete: (attempt) => {
            console.info(
              `[routing-lab/worker] Receita "${attempt.recipeName}" (${attempt.recipeId}) concluída: status=${attempt.status}, score=${attempt.score ?? "n/a"}, operações=${attempt.operationsUsed}, tempo=${attempt.durationMs}ms`
            );
            // Falha e avisos não passam em silêncio (TASK-BG-093): ex. malha sem caminho, parada candidata descartada.
            attempt.warnings?.forEach((warning) => console.warn(`[routing-lab/worker] Receita "${attempt.recipeName}": aviso: ${warning}`));
            if (attempt.status === "failed" && attempt.error) console.error(`[routing-lab/worker] Receita "${attempt.recipeName}" falhou:\n${attempt.error}`);
            postToMain({ type: "ATTEMPT_COMPLETED", attempt, runId });
          },
        });

        if (manifest.status === "cancelled") {
          console.warn(`[routing-lab/worker] Rodada "${runId}" foi cancelada.`);
          postToMain({ type: "RUN_CANCELLED", runId, manifest });
        } else {
          let finalManifest = manifest;
          if (valhallaClient && manifest.attempts.length > 0) {
            console.info(`[routing-lab/worker] Enriquecendo traçados viários via Valhalla /route para ${manifest.attempts.length} tentativa(s)...`);
            const enrichedAttempts: LabRunAttempt[] = [];
            for (const att of manifest.attempts) {
              if (att.status === "completed") {
                const t0 = performance.now();
                const costingOptions = assumptions?.valhallaAdvanced
                  ? {
                      auto: assumptions.valhallaAdvanced.auto,
                      pedestrian: assumptions.valhallaAdvanced.pedestrian,
                    }
                  : undefined;
                const enr = await enrichAttemptWithValhallaRoutes(att, valhallaClient, {
                  signal: currentAbortController?.signal,
                  costingOptions,
                });
                const totalVertices = enr.legs?.reduce((sum, l) => sum + (l.vehiclePathCoordinates?.length ?? 0), 0) ?? 0;
                const elapsedMs = Math.round(performance.now() - t0);
                console.info(`[routing-lab/worker] Traçados da receita "${att.recipeName}" enriquecidos: ${totalVertices} vértices viários em ${enr.legs?.length ?? 0} pernas (${elapsedMs}ms).`);
                postToMain({ type: "ATTEMPT_COMPLETED", attempt: enr, runId });
                enrichedAttempts.push(enr);
              } else {
                enrichedAttempts.push(att);
              }
            }
            finalManifest = {
              ...manifest,
              attempts: enrichedAttempts,
            };
          }
          console.info(`[routing-lab/worker] Rodada "${runId}" finalizada com sucesso. ${finalManifest.attempts.length} tentativas geradas.`);
          postToMain({ type: "RUN_COMPLETED", manifest: finalManifest });
        }
      } catch (err) {
        if (err instanceof ExecutionCancelledError || currentAbortController?.signal.aborted) {
          console.warn(`[routing-lab/worker] Rodada "${runId}" cancelada cooperativamente:`, err);
          const endpointsToUse = endpoints ?? scenario.endpoints;
          const cancelledManifest: LabRunManifest = {
            runId,
            createdAt: new Date().toISOString(),
            completedAt: new Date().toISOString(),
            scenarioFingerprint: createLabRunManifest({
              runId,
              scenario,
              roadGraphFingerprint,
              endpoints: endpointsToUse,
              formula,
            }).scenarioFingerprint,
            scenarioName: scenario.title,
            deliveryCount: scenario.deliveries.length,
            packageCount: scenario.deliveries.reduce((sum, d) => sum + d.packages.length, 0),
            scenario,
            roadGraphFingerprint,
            endpoints: endpointsToUse,
            formula,
            groupingConfig,
            status: "cancelled",
            commonPreparationMs: 0,
            totalDurationMs: 0,
            attempts: [],
            winningAttemptId: null,
          };
          postToMain({ type: "RUN_CANCELLED", runId, manifest: cancelledManifest });
        } else {
          console.error(`[routing-lab/worker] Erro na rodada "${runId}":`, err);
          postToMain({
            type: "ERROR",
            runId,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      } finally {
        if (currentRunId === runId) {
          currentAbortController = null;
          currentRunId = null;
        }
      }
      break;
    }

    case "EVALUATE_REFERENCE": {
      // Independente da rodada: não toca em currentRunId nem no cancelamento dela.
      const { requestId, reference, roadGraphFingerprint, roadGraph, formula, endpoints, assumptions, groupingConfig, routingEngine } = request.payload;
      try {
        const configuration = resolveExecutionConfiguration({ recipeIds: ["imported-order-individual"], formula, endpoints, assumptions, groupingConfig, routingEngine });
        const signals = await storedTrafficSignals(roadGraph, configuration.routingEngine);
        const prepared = await prepareLabRun({
          scenario: request.payload.scenario,
          roadGraph,
          configuration,
          reference,
          roadGraphFingerprint,
          trafficSignals: signals.ids,
        });
        await keepFetchedTrafficSignals(signals.fingerprint, prepared.trafficSignals);
        const { scenario, roadProvider, walkingProvider, valhallaClient } = prepared;
        prepared.anchorDiagnostics.forEach((message) => console.info(`[routing-lab/worker] ${message}`));
        // A referência avulsa também anda pelo traçado do motor (TASK-BG-040)
        await prepareWalkingCircuits(walkingProvider, resolveReferenceStops(scenario, reference).stops, scenario);
        let attempt = evaluateReferenceRun({
          requestId,
          scenario,
          reference,
          roadProvider,
          walkingProvider,
          roadGraphFingerprint: prepared.roadGraphFingerprint,
          formula,
          endpoints,
          assumptions,
          groupingConfig,
        });
        if (valhallaClient && attempt.status === "completed") {
          console.info(`[routing-lab/worker] Enriquecendo traçados viários da referência humana "${attempt.recipeName}" via Valhalla /route...`);
          const costingOptions = assumptions?.valhallaAdvanced
            ? {
                auto: assumptions.valhallaAdvanced.auto,
                pedestrian: assumptions.valhallaAdvanced.pedestrian,
              }
            : undefined;
          attempt = (await enrichAttemptWithValhallaRoutes(attempt, valhallaClient, {
            costingOptions,
          })) as typeof attempt;
          const totalVertices = attempt.legs?.reduce((sum, l) => sum + (l.vehiclePathCoordinates?.length ?? 0), 0) ?? 0;
          console.info(`[routing-lab/worker] Traçados da referência humana enriquecidos: ${totalVertices} vértices viários em ${attempt.legs?.length ?? 0} pernas.`);
        }
        postToMain({ type: "REFERENCE_EVALUATED", requestId, attempt });
      } catch (err) {
        postToMain({ type: "REFERENCE_FAILED", requestId, error: err instanceof Error ? err.message : String(err) });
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
        const reevaluatedManifest = reEvaluateRunManifest(manifest, newFormula);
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
      const message: unknown = event.data;
      if (message && typeof message === "object" && "type" in message && message.type === "START_RUN") {
        const payload = "payload" in message ? message.payload : undefined;
        const runId = payload && typeof payload === "object" && "runId" in payload && typeof payload.runId === "string" ? payload.runId : undefined;
        postToMain({ type: "ERROR", runId, error: "Pedido de execução inválido no protocolo do worker." });
      } else console.warn("[routing-lab/worker] Mensagem inválida no protocolo do worker.");
    }
  });
}
