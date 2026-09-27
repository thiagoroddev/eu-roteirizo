/**
 * browser/workerProtocol.ts - Protocolo tipado de comunicação entre a UI e o Web Worker do laboratório.
 *
 * Desacopla a interface gráfica da execução pesada de heurísticas e A*,
 * provendo streaming de progresso, emissão incremental de tentativas e cancelamento responsivo.
 */

import type { Scenario, ScenarioEndpoints, OperationalAssumptions } from "../core/types";
import type { FormulaDefinition } from "../formulas/definition";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import type { BudgetOptions } from "../core/budget";
import type { LabAttemptProgress } from "../core/runner";
import type { LabRunAttempt, LabRunManifest } from "../core/manifest";
import type { RecipeSnapshot } from "../core/recipe";
import type { GroupingConfig } from "../core/grouping";

export type LabWorkerRequestType = "PREPARE_RUN" | "START_RUN" | "CANCEL_RUN" | "REEVALUATE_RUN";

export interface PrepareRunPayload {
  readonly runId: string;
  readonly scenario: Scenario;
  readonly roadGraphFingerprint: string;
  readonly endpoints?: ScenarioEndpoints;
}

export interface StartRunPayload {
  readonly runId: string;
  readonly scenario: Scenario;
  readonly roadGraphFingerprint: string;
  readonly recipeIds?: readonly string[];
  readonly customRecipes?: readonly RecipeSnapshot[];
  readonly formula: FormulaDefinition;
  readonly endpoints?: ScenarioEndpoints;
  readonly groupingConfig?: GroupingConfig;
  readonly budget?: BudgetOptions;
  readonly seed?: number;
  readonly roadGraph?: RoadGraph | null;
  readonly assumptions?: Partial<OperationalAssumptions>;
}

export interface CancelRunPayload {
  readonly runId: string;
  readonly reason?: string;
}

export interface ReevaluateRunPayload {
  readonly manifest: LabRunManifest;
  readonly newFormula: FormulaDefinition;
}

export type LabWorkerRequest =
  | { readonly type: "PREPARE_RUN"; readonly payload: PrepareRunPayload }
  | { readonly type: "START_RUN"; readonly payload: StartRunPayload }
  | { readonly type: "CANCEL_RUN"; readonly payload: CancelRunPayload }
  | { readonly type: "REEVALUATE_RUN"; readonly payload: ReevaluateRunPayload };

export type LabWorkerResponseType = "RUN_STARTED" | "PROGRESS" | "ATTEMPT_COMPLETED" | "RUN_COMPLETED" | "RUN_CANCELLED" | "REEVALUATION_COMPLETED" | "ERROR";

export type LabWorkerResponse =
  | { readonly type: "RUN_STARTED"; readonly runId: string }
  | { readonly type: "PROGRESS"; readonly progress: LabAttemptProgress }
  | { readonly type: "ATTEMPT_COMPLETED"; readonly attempt: LabRunAttempt; readonly runId?: string }
  | { readonly type: "RUN_COMPLETED"; readonly manifest: LabRunManifest }
  | { readonly type: "RUN_CANCELLED"; readonly runId: string; readonly manifest: LabRunManifest }
  | { readonly type: "REEVALUATION_COMPLETED"; readonly manifest: LabRunManifest }
  | { readonly type: "ERROR"; readonly runId?: string; readonly error: string };

/**
 * Validador de tipo para requisições recebidas pelo Web Worker.
 */
export function isValidWorkerRequest(msg: unknown): msg is LabWorkerRequest {
  if (!msg || typeof msg !== "object") return false;
  const m = msg as Record<string, unknown>;
  if (typeof m.type !== "string") return false;

  const validTypes: LabWorkerRequestType[] = ["PREPARE_RUN", "START_RUN", "CANCEL_RUN", "REEVALUATE_RUN"];
  if (!validTypes.includes(m.type as LabWorkerRequestType)) return false;

  if (!m.payload || typeof m.payload !== "object") return false;

  if (m.type === "START_RUN") {
    const p = m.payload as Partial<StartRunPayload>;
    if (typeof p.runId !== "string" || !p.scenario || !p.formula) return false;
    const hasRecipeIds = Array.isArray(p.recipeIds) && p.recipeIds.length > 0;
    const hasCustomRecipes = Array.isArray(p.customRecipes) && p.customRecipes.length > 0;
    if (!hasRecipeIds && !hasCustomRecipes) return false;
  }

  return true;
}

/**
 * Validador de tipo para respostas emitidas pelo Web Worker para a thread principal.
 */
export function isValidWorkerResponse(msg: unknown): msg is LabWorkerResponse {
  if (!msg || typeof msg !== "object") return false;
  const m = msg as Record<string, unknown>;
  if (typeof m.type !== "string") return false;

  const validTypes: LabWorkerResponseType[] = ["RUN_STARTED", "PROGRESS", "ATTEMPT_COMPLETED", "RUN_COMPLETED", "RUN_CANCELLED", "REEVALUATION_COMPLETED", "ERROR"];
  return validTypes.includes(m.type as LabWorkerResponseType);
}
