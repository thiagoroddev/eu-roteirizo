/** Versioned, runtime-neutral events emitted by a single routing-lab run. */
import type { LabAttemptStatus, LabRunStatus } from "./manifest";
import type { PathEvidence, TimeBreakdown, TimeEvent } from "./types";

export const LAB_RUN_EVENT_SCHEMA_VERSION = 1 as const;

export type JsonNumber = number | "Infinity" | "-Infinity" | "NaN";

export interface MatrixValueSnapshot {
  readonly distanceMeters: JsonNumber;
  readonly durationSeconds: JsonNumber;
  readonly isConnected: boolean;
  readonly evidence?: PathEvidence;
  readonly timeBreakdown?: TimeBreakdown;
  readonly timeEvents?: readonly TimeEvent[];
}

export interface MatrixCellSnapshot {
  readonly fromId: string;
  readonly toId: string;
  /** Provider value before the matrix adapter copies/normalizes it; null for synthetic diagonal cells. */
  readonly provider: MatrixValueSnapshot | null;
  /** Exact value consumed by recipes/evaluation after matrix construction. */
  readonly normalized: MatrixValueSnapshot;
}

export interface MatrixRowSnapshot {
  readonly rowIndex: number;
  readonly fromId: string;
  readonly pointCount: number;
  readonly completedPairs: number;
  readonly totalPairs: number;
  readonly cells: readonly MatrixCellSnapshot[];
}

export interface LabRunEventEnvelope {
  readonly schemaVersion: typeof LAB_RUN_EVENT_SCHEMA_VERSION;
  readonly runId: string;
  /** Starts at 1 and increases once for each successfully persisted event. */
  readonly sequence: number;
  readonly emittedAt: string;
}

export type LabRunEventPayload =
  | {
      readonly type: "run.started";
      readonly data: {
        readonly scenarioId: string;
        readonly deliveryCount: number;
        readonly packageCount: number;
        readonly engine: string;
        readonly recipeIds: readonly string[];
        readonly formulaId: string;
        readonly captureCoverage: readonly string[];
        readonly captureLimitations: readonly string[];
      };
    }
  | {
      readonly type: "phase.started";
      readonly data: { readonly phase: "provider-preparation" | "execution" | "artifact-write" };
    }
  | {
      readonly type: "phase.completed";
      readonly data: { readonly phase: "provider-preparation" | "execution" | "artifact-write"; readonly durationMs: number };
    }
  | {
      readonly type: "provider.request";
      readonly data: {
        readonly providerId: "valhalla" | "ortools";
        readonly requestId: string;
        readonly attemptId?: string;
        readonly method: string;
        readonly path: string;
        readonly requestHash: string | null;
        readonly requestBody?: string;
      };
    }
  | {
      readonly type: "provider.response";
      readonly data: {
        readonly providerId: "valhalla" | "ortools";
        readonly requestId: string;
        readonly attemptId?: string;
        readonly status: number;
        readonly ok: boolean;
        readonly durationMs: number;
        readonly responseHash: string | null;
        readonly responseBodyCaptured: boolean;
        readonly responseBody?: string;
      };
    }
  | {
      readonly type: "provider.error";
      readonly data: {
        readonly providerId: "valhalla" | "ortools";
        readonly requestId: string;
        readonly attemptId?: string;
        readonly durationMs: number;
        readonly errorClass: string;
        readonly message: string;
      };
    }
  | {
      readonly type: "matrix.started";
      readonly data: { readonly matrixId: "deliveries" | "stops"; readonly pointCount: number; readonly totalPairs: number };
    }
  | {
      readonly type: "matrix.progress";
      readonly data: { readonly matrixId: "deliveries" | "stops"; readonly completedPairs: number; readonly totalPairs: number };
    }
  | {
      readonly type: "matrix.row";
      readonly data: { readonly matrixId: "deliveries" | "stops"; readonly row: MatrixRowSnapshot };
    }
  | {
      readonly type: "matrix.completed";
      readonly data: { readonly matrixId: "deliveries" | "stops"; readonly pointCount: number; readonly totalPairs: number };
    }
  | {
      readonly type: "attempt.started";
      readonly data: { readonly recipeId: string; readonly index: number; readonly total: number; readonly operationsUsed: number };
    }
  | {
      readonly type: "attempt.completed";
      readonly data: {
        readonly attemptId: string;
        readonly recipeId: string;
        readonly status: LabAttemptStatus;
        readonly validity?: string;
        readonly operationsUsed: number;
        readonly stepsUsed: number;
        readonly durationMs: number;
        readonly vehicleDistanceMeters?: JsonNumber;
        readonly totalModeledTimeSeconds?: JsonNumber;
        readonly score?: JsonNumber;
      };
    }
  | {
      readonly type: "run.terminal";
      readonly data: {
        readonly status: "complete" | "partial" | "cancelled" | "failed" | "budget-exhausted";
        readonly manifestStatus?: LabRunStatus;
        readonly errorClass?: string;
      };
    };

export type LabRunEvent = LabRunEventEnvelope & LabRunEventPayload;
export type LabRunEventPublisher = (payload: LabRunEventPayload) => void;
export type LabRunEventWriter = (event: LabRunEvent) => void;

export class LabRunEventSinkError extends Error {
  public constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "LabRunEventSinkError";
  }
}

export function toJsonNumber(value: number): JsonNumber {
  if (Number.isNaN(value)) return "NaN";
  if (value === Number.POSITIVE_INFINITY) return "Infinity";
  if (value === Number.NEGATIVE_INFINITY) return "-Infinity";
  return value;
}

export function createLabRunEventPublisher(runId: string, writer: LabRunEventWriter, now: () => string = () => new Date().toISOString()): LabRunEventPublisher {
  let sequence = 0;
  return (payload) => {
    const event = Object.freeze({
      schemaVersion: LAB_RUN_EVENT_SCHEMA_VERSION,
      runId,
      sequence: sequence + 1,
      emittedAt: now(),
      ...payload,
    }) as LabRunEvent;
    writer(event);
    sequence++;
  };
}
