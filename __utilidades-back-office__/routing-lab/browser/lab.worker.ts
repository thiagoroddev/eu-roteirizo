/**
 * browser/lab.worker.ts - Web Worker dedicado para execução em segundo plano do routing-lab.
 *
 * Executa as rodadas do laboratório sem concorrer com a renderização da interface gráfica,
 * mantendo o mapa interativo e os controles fluidos mesmo em instâncias complexas.
 */

import { evaluateReferenceRun, executeLabRun, prepareWalkingCircuits, reEvaluateRunManifest } from "../core/runner";
import { resolveReferenceStops } from "../core/referenceEvaluation";
import { LabRegistry } from "../core/registry";
import { cloneRecipe, type Recipe } from "../core/recipe";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import { LocalRoadProvider } from "../providers/localRoadProvider";
import { LocalWalkingProvider, type WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { SyntheticRoadProvider } from "../providers/syntheticRoadProvider";
import { TimeAwareRoadProvider } from "../providers/timeAwareRoadProvider";
import { fetchTrafficSignals } from "../providers/trafficSignals";
import { ValhallaClient, ValhallaRoadProvider, ValhallaWalkingProvider, enrichAttemptWithValhallaRoutes } from "../providers/valhallaProvider";
import { isValidWorkerRequest, type LabWorkerRequest, type LabWorkerResponse } from "./workerProtocol";
import { ExecutionCancelledError } from "../core/budget";
import { createLabRunManifest, type LabRunAttempt, type LabRunManifest } from "../core/manifest";
import type { Coordinate, OperationalAssumptions, RoutingEngineId, Scenario } from "../core/types";
import { assignVehicleAnchors } from "../core/vehicleAnchor";
import type { RoadGraph } from "../../../src/utils/routing/graph";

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
export { collectScenarioPoints };

/**
 * Âncora do veículo na via em frente a cada pino, pela regra do app (TASK-BG-035). Sempre pela malha
 * OSM local, nos dois motores: trocar de motor não muda onde o carro para.
 */
function anchorOnRoad(scenario: Scenario, roadGraph: RoadGraph | null | undefined): Scenario {
  const { scenario: anchored, diagnostics } = assignVehicleAnchors(scenario, roadGraph);
  diagnostics.forEach((message) => console.info(`[routing-lab/worker] ${message}`));
  return anchored;
}

/** Provedores viário e pedestre com as velocidades da bancada; Valhalla, malha real ou geodésico. */
async function createProviders(
  roadGraph: RoadGraph | null | undefined,
  assumptions: Partial<OperationalAssumptions> | undefined,
  routingEngine?: RoutingEngineId,
  pointsForValhalla?: readonly Coordinate[],
  signal?: AbortSignal
): Promise<{
  hasGraph: boolean;
  roadProvider: RoadRoutingProvider;
  walkingProvider: WalkingRoutingProvider;
  valhallaClient?: ValhallaClient;
}> {
  if (routingEngine === "valhalla") {
    const valhallaClient = new ValhallaClient();
    const walkingSpeedMps = assumptions?.walkingSpeedMps !== undefined && Number.isFinite(assumptions.walkingSpeedMps) && assumptions.walkingSpeedMps > 0 ? assumptions.walkingSpeedMps : 1.0;
    const roadProvider = new ValhallaRoadProvider(valhallaClient, {
      autoOptions: assumptions?.valhallaAdvanced?.auto,
      valhallaAdvanced: assumptions?.valhallaAdvanced,
    });
    const walkingProvider = new ValhallaWalkingProvider(valhallaClient, {
      walkingSpeedMps,
      pedestrianOptions: assumptions?.valhallaAdvanced?.pedestrian,
      valhallaAdvanced: assumptions?.valhallaAdvanced,
      // Cruzamentos da malha local viram travessias na calçada desenhada (TASK-BG-041)
      roadGraph,
    });
    if (pointsForValhalla && pointsForValhalla.length > 0) {
      console.info(`[routing-lab/worker] Preparando matrizes veicular e pedestre do Valhalla para ${pointsForValhalla.length} pontos...`);
      const t0 = performance.now();
      await roadProvider.preparar(pointsForValhalla, signal);
      await walkingProvider.preparar(pointsForValhalla, signal);
      const elapsedMs = Math.round(performance.now() - t0);
      console.info(`[routing-lab/worker] Matrizes do Valhalla carregadas em ${elapsedMs}ms (${pointsForValhalla.length}x${pointsForValhalla.length} pares em cache O(1)).`);
    }
    return {
      hasGraph: true,
      roadProvider,
      walkingProvider,
      valhallaClient,
    };
  }

  const hasGraph = !!roadGraph && !!roadGraph.coords && roadGraph.coords.size > 0;
  const vehicleSpeedKmH = assumptions?.vehicleSpeedKmH !== undefined && Number.isFinite(assumptions.vehicleSpeedKmH) && assumptions.vehicleSpeedKmH > 0 ? assumptions.vehicleSpeedKmH : undefined;
  const walkingSpeedMps = assumptions?.walkingSpeedMps !== undefined && Number.isFinite(assumptions.walkingSpeedMps) && assumptions.walkingSpeedMps > 0 ? assumptions.walkingSpeedMps : undefined;
  if (routingEngine === "local-time" && hasGraph && roadGraph) {
    // A* por tempo (TASK-SPIKE-006): semaforos do OSM no retangulo da malha; sem eles, roda e avisa.
    let south = Infinity,
      west = Infinity,
      north = -Infinity,
      east = -Infinity;
    for (const c of roadGraph.coords.values()) {
      south = Math.min(south, c.lat);
      north = Math.max(north, c.lat);
      west = Math.min(west, c.lng);
      east = Math.max(east, c.lng);
    }
    const signals = await fetchTrafficSignals({ south, west, north, east }, { signal });
    if (signals.source === "unavailable") console.warn(`[routing-lab/worker] A* por tempo sem semaforos (Overpass indisponivel): ${signals.error}`);
    else console.info(`[routing-lab/worker] A* por tempo com ${signals.ids.size} nos de semaforo do OSM.`);
    const timeProvider = new TimeAwareRoadProvider(roadGraph, { fallbackOnUnreachable: true, vehicleSpeedKmH, signals: signals.ids });
    if (pointsForValhalla && pointsForValhalla.length > 0) {
      const t0 = performance.now();
      timeProvider.preparar(pointsForValhalla);
      console.info(`[routing-lab/worker] Matriz do A* por tempo em ${Math.round(performance.now() - t0)}ms (${pointsForValhalla.length} pontos, uma busca por origem).`);
    }
    return {
      hasGraph,
      roadProvider: timeProvider,
      walkingProvider: new LocalWalkingProvider(roadGraph, { fallbackOnUnreachable: true, walkingSpeedMps }),
    };
  }
  return {
    hasGraph,
    roadProvider: hasGraph ? new LocalRoadProvider(roadGraph ?? null, { fallbackOnUnreachable: true, vehicleSpeedKmH }) : new SyntheticRoadProvider({ vehicleSpeedKmH }),
    walkingProvider: new LocalWalkingProvider(hasGraph ? (roadGraph ?? null) : null, { fallbackOnUnreachable: true, walkingSpeedMps }),
  };
}

export async function handleWorkerMessage(request: LabWorkerRequest): Promise<void> {
  switch (request.type) {
    case "PREPARE_RUN": {
      // Pré-validação rápida ou noop
      break;
    }

    case "START_RUN": {
      const { runId, roadGraphFingerprint, recipeIds, customRecipes, groupingConfig, formula, endpoints, budget, seed, roadGraph, assumptions, reference, routingEngine } = request.payload;
      const scenario = anchorOnRoad(request.payload.scenario, roadGraph);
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

      const resolvedRecipes: Recipe[] = [];
      const seenRecipeIds = new Set<string>();

      // 1. Resolver receitas personalizadas com parâmetros e fórmulas específicos
      if (customRecipes && customRecipes.length > 0) {
        for (const snapshot of customRecipes) {
          // Se recipeIds foi fornecido, executa estritamente as receitas selecionadas pelo usuário
          if (recipeIds && recipeIds.length > 0 && !recipeIds.includes(snapshot.id)) {
            continue;
          }
          const templateId = snapshot.templateId ?? snapshot.id;
          let baseRecipe = registry.getRecipe(templateId) ?? registry.getRecipe(snapshot.id);
          if (!baseRecipe && snapshot.id.includes("-grouped")) {
            baseRecipe = registry.getRecipe(snapshot.id.replace(/-grouped$/, ""));
          }
          if (baseRecipe) {
            const cloned = cloneRecipe(baseRecipe, snapshot.id, {
              name: snapshot.name,
              description: snapshot.description,
              revision: snapshot.revision,
              templateId: snapshot.templateId,
              parameters: snapshot.parameters,
              objectiveFormula: snapshot.objectiveFormula,
              groupingMode: snapshot.groupingMode,
              stages: snapshot.stages,
            });
            resolvedRecipes.push(cloned);
            seenRecipeIds.add(snapshot.id);
          }
        }
      }

      // 2. Resolver receitas por ID de catálogo que não foram customizadas
      if (recipeIds && recipeIds.length > 0) {
        for (const id of recipeIds) {
          if (!seenRecipeIds.has(id)) {
            const recipe = registry.getRecipe(id);
            if (recipe) {
              resolvedRecipes.push(recipe);
              seenRecipeIds.add(id);
            }
          }
        }
      }

      if (resolvedRecipes.length === 0) {
        postToMain({
          type: "ERROR",
          runId,
          error: "Nenhuma receita válida encontrada para execução.",
        });
        return;
      }

      console.info(`[routing-lab/worker] Iniciando rodada "${runId}" com ${resolvedRecipes.length} receita(s) e ${scenario.deliveries.length} entrega(s)...`);
      postToMain({ type: "RUN_STARTED", runId });

      try {
        const universePoints = routingEngine === "valhalla" ? collectScenarioPoints(scenario, endpoints, reference) : undefined;
        const { hasGraph, roadProvider, walkingProvider, valhallaClient } = await createProviders(roadGraph, assumptions, routingEngine, universePoints, currentAbortController.signal);

        if (routingEngine === "valhalla") {
          console.info(`[routing-lab/worker] Motor Valhalla ativo com ${universePoints?.length ?? 0} pontos preparados.`);
        } else if (hasGraph && roadGraph) {
          console.info(`[routing-lab/worker] Malha viária OSM carregada com ${roadGraph.coords.size} nós.`);
        } else {
          console.info("[routing-lab/worker] Malha OSM não fornecida; utilizando provedor sintético geodésico.");
        }

        const manifest = await executeLabRun({
          runId,
          scenario,
          roadProvider,
          walkingProvider,
          roadGraphFingerprint,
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
          onAttemptProgress: (progress) => {
            postToMain({ type: "PROGRESS", progress });
          },
          onAttemptComplete: (attempt) => {
            console.info(
              `[routing-lab/worker] Receita "${attempt.recipeName}" (${attempt.recipeId}) concluída: status=${attempt.status}, score=${attempt.score ?? "n/a"}, operações=${attempt.operationsUsed}, tempo=${attempt.durationMs}ms`
            );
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
        const scenario = anchorOnRoad(request.payload.scenario, roadGraph);
        const universePoints = routingEngine === "valhalla" ? collectScenarioPoints(scenario, endpoints, reference) : undefined;
        const { roadProvider, walkingProvider, valhallaClient } = await createProviders(roadGraph, assumptions, routingEngine, universePoints);
        // A referência avulsa também anda pelo traçado do motor (TASK-BG-040)
        await prepareWalkingCircuits(walkingProvider, resolveReferenceStops(scenario, reference).stops, scenario);
        let attempt = evaluateReferenceRun({ requestId, scenario, reference, roadProvider, walkingProvider, roadGraphFingerprint, formula, endpoints, assumptions, groupingConfig });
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
      console.warn("[routing-lab/worker] Mensagem recebida no Worker ignorada por não validar no workerProtocol:", event.data);
    }
  });
}
