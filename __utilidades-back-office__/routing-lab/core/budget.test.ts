import { describe, it, expect } from "vitest";
import { BudgetController, BudgetExhaustedError, ExecutionCancelledError } from "./budget";

describe("core/budget.ts - Controlador de Orçamento e Cancelamento", () => {
  it("rastreia operações consumidas e passos dentro do limite", () => {
    const budget = new BudgetController({ maxOperations: 100, maxSteps: 10 });
    expect(budget.operationsUsed).toBe(0);
    expect(budget.stepsUsed).toBe(0);
    expect(budget.isExhausted()).toBe(false);

    budget.consumeOperations(25);
    budget.recordStep(2);

    expect(budget.operationsUsed).toBe(25);
    expect(budget.stepsUsed).toBe(2);
    expect(budget.isExhausted()).toBe(false);
  });

  it("lança BudgetExhaustedError quando operações excedem o limite", () => {
    const budget = new BudgetController({ maxOperations: 50 });
    budget.consumeOperations(30);

    expect(() => budget.consumeOperations(21)).toThrow(BudgetExhaustedError);
    expect(budget.operationsUsed).toBe(51);
  });

  it("lança BudgetExhaustedError quando passos excedem o limite", () => {
    const budget = new BudgetController({ maxSteps: 5 });
    budget.recordStep(4);

    expect(() => budget.recordStep(2)).toThrow(BudgetExhaustedError);
    expect(budget.stepsUsed).toBe(6);
  });

  it("interrompe cooperativamente quando AbortSignal é acionado", () => {
    const controller = new AbortController();
    const budget = new BudgetController({
      maxOperations: 1000,
      abortSignal: controller.signal,
    });

    budget.consumeOperations(10);
    expect(budget.isCancelled()).toBe(false);

    controller.abort("Cancelado para teste");

    expect(budget.isCancelled()).toBe(true);
    expect(() => budget.consumeOperations(1)).toThrow(ExecutionCancelledError);
    expect(() => budget.checkCancelled()).toThrow(ExecutionCancelledError);
  });

  it("lança timeout quando o tempo limite é excedido", async () => {
    const budget = new BudgetController({ timeoutMs: 15 });
    budget.consumeOperations(1);

    await new Promise((r) => setTimeout(r, 25));

    expect(() => budget.consumeOperations(1)).toThrow(BudgetExhaustedError);
  });

  it("contabiliza operações por fase e detecta exaustão", () => {
    const budget = new BudgetController({ maxOperations: 100 });

    budget.setPhase("preparation");
    budget.consumeOperations(20);

    budget.setPhase("grouping");
    budget.consumeOperations(30);

    budget.setPhase("matrix");
    budget.consumeOperations(40);

    expect(budget.getPhaseOperations("preparation")).toBe(20);
    expect(budget.getPhaseOperations("grouping")).toBe(30);
    expect(budget.getPhaseOperations("matrix")).toBe(40);
    expect(budget.getPhaseOperations("search")).toBe(0);
    expect(budget.operationsUsed).toBe(90);

    // Na fase de busca, 15 operações ultrapassam o limite global de 100
    budget.setPhase("search");
    let caught: BudgetExhaustedError | null = null;
    try {
      budget.consumeOperations(15);
    } catch (err) {
      if (err instanceof BudgetExhaustedError) {
        caught = err;
      }
    }

    expect(caught).not.toBeNull();
    expect(caught?.reason).toBe("maxOperations");
    expect(caught?.phase).toBe("search");
    expect(budget.operationsUsed).toBe(105);
  });
});
