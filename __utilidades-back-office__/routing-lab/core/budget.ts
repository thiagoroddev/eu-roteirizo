/**
 * Controlador de orçamento determinístico e cancelamento cooperativo do laboratório.
 * Permite limitar execuções por operações lógicas invariantes ao hardware (reprodutibilidade),
 * passos de busca local, tempo máximo e cancelamento cooperativo via AbortSignal.
 */

export interface BudgetOptions {
  /** Limite máximo de operações lógicas determinísticas */
  maxOperations?: number;
  /** Limite de passos/iterações de busca */
  maxSteps?: number;
  /** Tempo máximo em milissegundos */
  timeoutMs?: number;
  /** Sinal de aborto cooperativo vindo da UI ou Worker */
  abortSignal?: AbortSignal;
}

export type BudgetPhase = "preparation" | "grouping" | "matrix" | "search" | "evaluation";

export type BudgetExhaustedReason = "maxOperations" | "maxSteps" | "timeoutMs";

export class BudgetExhaustedError extends Error {
  public readonly reason: BudgetExhaustedReason;
  public readonly phase?: BudgetPhase;

  constructor(reason: BudgetExhaustedReason, message: string, phase?: BudgetPhase) {
    super(message);
    this.name = "BudgetExhaustedError";
    this.reason = reason;
    this.phase = phase;
  }
}

export class ExecutionCancelledError extends Error {
  public readonly phase?: BudgetPhase;

  constructor(message = "Execução cancelada pelo usuário.", phase?: BudgetPhase) {
    super(message);
    this.name = "ExecutionCancelledError";
    this.phase = phase;
  }
}

/**
 * Cede o controle ao event loop do JavaScript permitindo que macrotarefas e
 * mensagens recebidas (ex.: postMessage de CANCEL_RUN no Web Worker) sejam processadas.
 */
export function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export class BudgetController {
  private operations = 0;
  private steps = 0;
  private currentPhase: BudgetPhase = "preparation";
  private readonly phaseOperations: Record<BudgetPhase, number> = {
    preparation: 0,
    grouping: 0,
    matrix: 0,
    search: 0,
    evaluation: 0,
  };
  private readonly startTime: number;
  private readonly maxOperations: number;
  private readonly maxSteps: number;
  private readonly timeoutMs: number;
  private readonly abortSignal?: AbortSignal;

  constructor(options: BudgetOptions = {}) {
    this.maxOperations = options.maxOperations ?? Infinity;
    this.maxSteps = options.maxSteps ?? Infinity;
    this.timeoutMs = options.timeoutMs ?? Infinity;
    this.abortSignal = options.abortSignal;
    this.startTime = Date.now();
  }

  public setPhase(phase: BudgetPhase): void {
    this.currentPhase = phase;
  }

  public get phase(): BudgetPhase {
    return this.currentPhase;
  }

  public getPhaseOperations(phase: BudgetPhase): number {
    return this.phaseOperations[phase] ?? 0;
  }

  /**
   * Consome uma ou mais operações lógicas.
   * Lança ExecutionCancelledError se cancelado ou BudgetExhaustedError se exceder limite.
   */
  public consumeOperations(count = 1): void {
    this.checkCancelled();

    this.phaseOperations[this.currentPhase] = (this.phaseOperations[this.currentPhase] ?? 0) + count;
    this.operations += count;
    if (this.operations > this.maxOperations) {
      throw new BudgetExhaustedError("maxOperations", `Orçamento de operações lógicas esgotado na fase "${this.currentPhase}" (${this.operations} > ${this.maxOperations}).`, this.currentPhase);
    }

    if (this.timeoutMs < Infinity && Date.now() - this.startTime > this.timeoutMs) {
      throw new BudgetExhaustedError("timeoutMs", `Tempo limite excedido na fase "${this.currentPhase}" (${Date.now() - this.startTime}ms > ${this.timeoutMs}ms).`, this.currentPhase);
    }
  }

  /**
   * Registra um passo ou iteração de algoritmo (ex.: uma iteração 2-opt).
   */
  public recordStep(count = 1): void {
    this.checkCancelled();

    this.steps += count;
    if (this.steps > this.maxSteps) {
      throw new BudgetExhaustedError("maxSteps", `Limite de passos de busca atingido na fase "${this.currentPhase}" (${this.steps} > ${this.maxSteps}).`, this.currentPhase);
    }
  }

  /**
   * Checa se o cancelamento foi solicitado.
   */
  public checkCancelled(): void {
    if (this.abortSignal?.aborted) {
      throw new ExecutionCancelledError(typeof this.abortSignal.reason === "string" ? this.abortSignal.reason : "Execução cancelada cooperativamente.", this.currentPhase);
    }
  }

  public get operationsUsed(): number {
    return this.operations;
  }

  public get stepsUsed(): number {
    return this.steps;
  }

  public get elapsedMs(): number {
    return Date.now() - this.startTime;
  }

  public isExhausted(): boolean {
    return this.operations >= this.maxOperations || this.steps >= this.maxSteps || Date.now() - this.startTime >= this.timeoutMs;
  }

  public isCancelled(): boolean {
    return Boolean(this.abortSignal?.aborted);
  }
}
