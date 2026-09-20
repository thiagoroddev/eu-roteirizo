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

export type BudgetExhaustedReason = "maxOperations" | "maxSteps" | "timeoutMs";

export class BudgetExhaustedError extends Error {
  public readonly reason: BudgetExhaustedReason;

  constructor(reason: BudgetExhaustedReason, message: string) {
    super(message);
    this.name = "BudgetExhaustedError";
    this.reason = reason;
  }
}

export class ExecutionCancelledError extends Error {
  constructor(message = "Execução cancelada pelo usuário.") {
    super(message);
    this.name = "ExecutionCancelledError";
  }
}

export class BudgetController {
  private operations = 0;
  private steps = 0;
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

  /**
   * Consome uma ou mais operações lógicas.
   * Lança ExecutionCancelledError se cancelado ou BudgetExhaustedError se exceder limite.
   */
  public consumeOperations(count = 1): void {
    this.checkCancelled();

    this.operations += count;
    if (this.operations > this.maxOperations) {
      throw new BudgetExhaustedError("maxOperations", `Orçamento de operações lógicas esgotado (${this.operations} > ${this.maxOperations}).`);
    }

    if (this.timeoutMs < Infinity && Date.now() - this.startTime > this.timeoutMs) {
      throw new BudgetExhaustedError("timeoutMs", `Tempo limite excedido (${Date.now() - this.startTime}ms > ${this.timeoutMs}ms).`);
    }
  }

  /**
   * Registra um passo ou iteração de algoritmo (ex.: uma iteração 2-opt).
   */
  public recordStep(count = 1): void {
    this.checkCancelled();

    this.steps += count;
    if (this.steps > this.maxSteps) {
      throw new BudgetExhaustedError("maxSteps", `Limite de passos de busca atingido (${this.steps} > ${this.maxSteps}).`);
    }
  }

  /**
   * Checa se o cancelamento foi solicitado.
   */
  public checkCancelled(): void {
    if (this.abortSignal?.aborted) {
      throw new ExecutionCancelledError(typeof this.abortSignal.reason === "string" ? this.abortSignal.reason : "Execução cancelada cooperativamente.");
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
