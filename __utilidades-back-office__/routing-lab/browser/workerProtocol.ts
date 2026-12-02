/**
 * browser/workerProtocol.ts - Protocolo tipado de comunicação entre a UI e o Web Worker do laboratório.
 *
 * Desacopla a interface gráfica da execução pesada de heurísticas e A*,
 * provendo streaming de progresso, emissão incremental de tentativas e cancelamento responsivo.
 */

import type { ExportedRouteReference, Scenario, ScenarioEndpoints, OperationalAssumptions, RoutingEngineId } from "../core/types";
import type { FormulaDefinition } from "../formulas/definition";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import type { ExecutionConfigurationInput } from "../core/executionConfiguration";
import type { LabAttemptProgress } from "../core/runner";
import type { LabRunAttempt, LabRunManifest } from "../core/manifest";
import type { GroupingConfig } from "../core/grouping";

export type LabWorkerRequestType = "PREPARE_RUN" | "START_RUN" | "CANCEL_RUN" | "REEVALUATE_RUN" | "EVALUATE_REFERENCE";

export interface PrepareRunPayload {
  readonly runId: string;
  readonly scenario: Scenario;
  readonly roadGraphFingerprint: string;
  readonly endpoints?: ScenarioEndpoints;
}

export interface StartRunPayload extends ExecutionConfigurationInput {
  readonly runId: string;
  readonly scenario: Scenario;
  readonly roadGraphFingerprint: string;
  readonly formula: FormulaDefinition;
  readonly roadGraph?: RoadGraph | null;
  /** Human reference evaluated separately from the executable scenario. */
  readonly reference?: ExportedRouteReference;
  /** Conta da receita Âncoras: TypeScript original ou Rust. */
  readonly anchorSolver?: "typescript" | "rust";
}

/** Avaliação só da referência (importação, malha pronta, parâmetros ou extremos novos). */
export interface EvaluateReferencePayload {
  readonly requestId: string;
  readonly scenario: Scenario;
  readonly reference: ExportedRouteReference;
  readonly roadGraphFingerprint: string;
  readonly roadGraph?: RoadGraph | null;
  readonly formula: FormulaDefinition;
  readonly endpoints?: ScenarioEndpoints;
  readonly assumptions?: Partial<OperationalAssumptions>;
  readonly routingEngine?: RoutingEngineId;
  readonly groupingConfig?: GroupingConfig;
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
  | { readonly type: "REEVALUATE_RUN"; readonly payload: ReevaluateRunPayload }
  | { readonly type: "EVALUATE_REFERENCE"; readonly payload: EvaluateReferencePayload };

export type LabWorkerResponseType =
  | "RUN_STARTED"
  | "PROGRESS"
  | "ATTEMPT_COMPLETED"
  | "RUN_COMPLETED"
  | "RUN_CANCELLED"
  | "REEVALUATION_COMPLETED"
  | "REFERENCE_EVALUATED"
  | "REFERENCE_FAILED"
  | "ERROR";

export type LabWorkerResponse =
  | { readonly type: "RUN_STARTED"; readonly runId: string }
  | { readonly type: "PROGRESS"; readonly progress: LabAttemptProgress }
  | { readonly type: "ATTEMPT_COMPLETED"; readonly attempt: LabRunAttempt; readonly runId?: string }
  | { readonly type: "RUN_COMPLETED"; readonly manifest: LabRunManifest }
  | { readonly type: "RUN_CANCELLED"; readonly runId: string; readonly manifest: LabRunManifest }
  | { readonly type: "REEVALUATION_COMPLETED"; readonly manifest: LabRunManifest }
  | { readonly type: "REFERENCE_EVALUATED"; readonly requestId: string; readonly attempt: LabRunAttempt }
  | { readonly type: "REFERENCE_FAILED"; readonly requestId: string; readonly error: string }
  | { readonly type: "ERROR"; readonly runId?: string; readonly error: string };

/**
 * Validador de tipo para requisições recebidas pelo Web Worker.
 */
export function isValidWorkerRequest(msg: unknown): msg is LabWorkerRequest {
  if (!msg || typeof msg !== "object") return false;
  const m = msg as Record<string, unknown>;
  if (typeof m.type !== "string") return false;

  const validTypes: LabWorkerRequestType[] = ["PREPARE_RUN", "START_RUN", "CANCEL_RUN", "REEVALUATE_RUN", "EVALUATE_REFERENCE"];
  if (!validTypes.includes(m.type as LabWorkerRequestType)) return false;

  if (!m.payload || typeof m.payload !== "object") return false;

  if (m.type === "START_RUN") {
    const p = m.payload as Partial<StartRunPayload>;
    const allowedPayloadKeys = [
      "runId",
      "scenario",
      "roadGraphFingerprint",
      "formula",
      "roadGraph",
      "reference",
      "recipeIds",
      "customRecipes",
      "formulaId",
      "endpoints",
      "groupingConfig",
      "assumptions",
      "budget",
      "seed",
      "routingEngine",
      "captureDecisionTrace",
      "anchorSolver",
    ];
    if (Object.keys(p).some((key) => !allowedPayloadKeys.includes(key))) return false;
    if (p.anchorSolver !== undefined && p.anchorSolver !== "typescript" && p.anchorSolver !== "rust") return false;
    if (typeof p.runId !== "string" || !p.scenario || !p.formula) return false;
    const hasRecipeIds = Array.isArray(p.recipeIds) && p.recipeIds.length > 0;
    const hasCustomRecipes = Array.isArray(p.customRecipes) && p.customRecipes.length > 0;
    if (!hasRecipeIds && !hasCustomRecipes) return false;
  }

  if (m.type === "EVALUATE_REFERENCE") {
    const p = m.payload as Partial<EvaluateReferencePayload>;
    if (typeof p.requestId !== "string" || !p.scenario || !p.formula || !Array.isArray(p.reference?.stops)) return false;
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

  const validTypes: LabWorkerResponseType[] = [
    "RUN_STARTED",
    "PROGRESS",
    "ATTEMPT_COMPLETED",
    "RUN_COMPLETED",
    "RUN_CANCELLED",
    "REEVALUATION_COMPLETED",
    "REFERENCE_EVALUATED",
    "REFERENCE_FAILED",
    "ERROR",
  ];
  return validTypes.includes(m.type as LabWorkerResponseType);
}
