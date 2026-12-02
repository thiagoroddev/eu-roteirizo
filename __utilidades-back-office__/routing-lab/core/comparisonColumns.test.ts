import { describe, it, expect } from "vitest";
import { buildComparisonMatrix, recipeShortName } from "./comparisonColumns";
import type { LabRunAttempt } from "./manifest";
import type { CanonicalRouteMetrics } from "./types";
import { PRESET_MODELED_TIME } from "../formulas/presets";

const metrics = (over: Partial<CanonicalRouteMetrics> = {}): CanonicalRouteMetrics => ({
  vehicleDistanceMeters: 1000,
  vehicleTravelSeconds: 100,
  walkStreetMeters: 300,
  estimatedAccessMeters: 0,
  walkingSeconds: 200,
  serviceSeconds: 600,
  stopOverheadSeconds: 90,
  stopCount: 3,
  deliveryCount: 3,
  packageCount: 3,
  waitSeconds: 0,
  totalModeledTimeSeconds: 990,
  ...over,
});

const attempt = (id: string, over: Partial<CanonicalRouteMetrics> = {}, extra: Partial<LabRunAttempt> = {}): LabRunAttempt =>
  ({
    attemptId: id,
    recipeId: "two-opt-grouped-v1",
    recipeName: id,
    recipeVersion: "1.0.0",
    status: "completed",
    executionMode: "grouped",
    score: 100,
    durationMs: 1,
    operationsUsed: 10,
    stepsUsed: 1,
    metrics: metrics(over),
    ...extra,
  }) as LabRunAttempt;

const reference = (over: Partial<CanonicalRouteMetrics> = {}) => attempt("ref", over, { comparisonRole: "reference", recipeName: "Referência" });
const row = (attempts: readonly LabRunAttempt[], id: string, options = {}) => buildComparisonMatrix(attempts, { formula: PRESET_MODELED_TIME, ...options }).rows.find((r) => r.id === id)!;

describe("core/comparisonColumns.ts - matriz do comparativo (TASK-BG-067)", () => {
  it("referência fica na primeira coluna mesmo vindo por último", () => {
    const { columns } = buildComparisonMatrix([attempt("a"), attempt("b"), reference()], { formula: PRESET_MODELED_TIME });
    expect(columns[0]!.attempt.attemptId).toBe("ref");
    expect(columns[0]!.isReference).toBe(true);
    expect(columns[0]!.rank).toBeNull();
  });

  it("mescla a linha de contexto igual em todas e não mescla com uma receita só", () => {
    const merged = row([attempt("a"), attempt("b")], "distance-walk");
    expect(merged.merge).toMatchObject({ scope: "all", text: "300 m", start: 0, span: 2 });
    expect(row([attempt("a")], "distance-walk").merge).toBeNull();
  });

  it("mescla só as receitas quando a referência difere e mantém a célula dela", () => {
    const attempts = [attempt("a"), attempt("b"), reference({ walkStreetMeters: 900 })];
    const walk = row(attempts, "distance-walk");
    expect(walk.merge?.scope).toBe("recipes");
    expect(walk.merge?.count).toBe(2);
    expect(walk.cells[0]!.text).toBe("900 m");
  });

  it("não mescla métrica de comparação mesmo quando coincide", () => {
    expect(row([attempt("a"), attempt("b")], "distance-vehicle").merge).toBeNull();
  });

  it("destaca o menor valor dos totais entre as receitas; empate destaca todos; referência não concorre", () => {
    const attempts = [
      attempt("a", { vehicleDistanceMeters: 1000 }),
      attempt("b", { vehicleDistanceMeters: 800 }),
      attempt("c", { vehicleDistanceMeters: 800 }),
      reference({ vehicleDistanceMeters: 500 }),
    ];
    const { columns, rows } = buildComparisonMatrix(attempts, { formula: PRESET_MODELED_TIME });
    const vehicle = rows.find((r) => r.id === "distance-vehicle")!;
    const best = columns.filter((_, i) => vehicle.cells[i]!.best).map((c) => c.attempt.attemptId);
    expect(best.sort()).toEqual(["b", "c"]);
    // linha mesclada não recebe destaque
    expect(rows.find((r) => r.id === "distance-walk")!.cells.every((c) => !c.best)).toBe(true);
  });

  it("detalha a entrega só quando a conta fecha com o atendimento medido", () => {
    const summary = { serviceTimeModel: "app_profile" as const, baseCount: 3, baseSeconds: 120, extraCount: 8, extraSeconds: 30, totalSeconds: 600 };
    expect(row([attempt("a"), attempt("b")], "time-service", { serviceSummary: summary }).hint).toBe("3 × 2 min + 8 extras × 30 s");
    expect(row([attempt("a"), attempt("b")], "time-service", { serviceSummary: { ...summary, totalSeconds: 999 } }).hint).toBeUndefined();
  });

  it("parada mostra paradas × tempo com singular correto", () => {
    expect(row([attempt("a", { stopCount: 1, stopOverheadSeconds: 30 })], "time-stop").cells[0]!.detail).toBe("1 parada × 30 s");
    expect(row([attempt("a", { stopCount: 3, stopOverheadSeconds: 90 })], "time-stop").cells[0]!.detail).toBe("3 paradas × 30 s");
  });

  it("nome curto vem do registro e, sem ele, encurta o nome", () => {
    expect(recipeShortName(attempt("x", {}, { recipeId: "cheapest-insertion-grouped-v1" }))).toBe("Inserção");
    const longo = recipeShortName(attempt("x", {}, { recipeId: "receita-desconhecida", recipeName: "Receita Experimental Muito Longa (v2)" }));
    expect(longo.endsWith("…")).toBe(true);
    expect(longo.length).toBeLessThanOrEqual(14);
  });

  it("separa na execução o milissegundo do motor e o da receita", () => {
    const clock = "Relógio da receita: preparar do motor 152 ms; preparar da caminhada 840 ms; matriz 3 ms; busca local 1400 ms.";
    const withClock = attempt("a", {}, { diagnostics: [clock], operationsUsed: 200000, durationMs: 65439 });
    const motor = row([withClock], "execution-motor");
    const recipe = row([withClock], "execution-recipe");
    const ops = row([withClock], "execution-ops");
    expect(motor.cells[0]).toMatchObject({ text: "152 ms", value: 152 });
    expect(recipe.cells[0]).toMatchObject({ text: "2.243 ms", value: 2243 });
    expect(recipe.cells[0]!.detail).toBe("caminhada 840 ms · matriz 3 ms · busca 1.400 ms");
    expect(ops.cells[0]!.detail).toBeUndefined();
    expect(row([attempt("a")], "execution-motor").cells[0]!.text).toBe("—");
    expect(row([attempt("a", {}, { durationMs: 40 })], "execution-ops").cells[0]!.detail).toBeUndefined();
    expect(row([attempt("a", {}, { durationMs: 40 })], "execution-duration").cells[0]).toMatchObject({ text: "40 ms", value: 40 });
  });

  it("cálculo fica no fim da execução", () => {
    const fast = attempt("rapida", {}, { durationMs: 1000, operationsUsed: 10 });
    const slow = attempt("lenta", {}, { durationMs: 70799, operationsUsed: 200_000 });
    const missing = attempt("sem", {}, { durationMs: undefined, operationsUsed: 0 });
    const human = reference();
    const matrix = buildComparisonMatrix([slow, fast, missing, human], { formula: PRESET_MODELED_TIME });
    const execution = matrix.rows.filter((r) => r.section === "execution").map((r) => r.id);
    expect(execution.at(-1)).toBe("execution-duration");

    const cellOf = (id: string, attemptId: string) => {
      const rowIndex = matrix.rows.findIndex((r) => r.id === id);
      const columnIndex = matrix.columns.findIndex((c) => c.attempt.attemptId === attemptId);
      return matrix.rows[rowIndex]!.cells[columnIndex]!;
    };

    expect(cellOf("execution-duration", "lenta")).toMatchObject({ text: "70.799 ms (1min 11s)", best: false });
    expect(cellOf("execution-duration", "rapida")).toMatchObject({ text: "1.000 ms (1 s)", best: true });
    expect(cellOf("execution-duration", "sem").text).toBe("—");
    expect(cellOf("execution-duration", "ref")).toMatchObject({ text: "1 ms", best: false });
    expect(cellOf("execution-ops", "lenta").text).toBe("200.000 ops");
    expect(cellOf("execution-ops", "lenta").detail).toBeUndefined();
  });

  it("receita que falhou (sem valor) não impede a mescla das demais iguais", () => {
    const failed = attempt("z", {}, { status: "failed", metrics: undefined, score: undefined });
    const { columns, rows } = buildComparisonMatrix([attempt("a"), attempt("b"), failed], { formula: PRESET_MODELED_TIME });
    const walk = rows.find((r) => r.id === "distance-walk")!;
    const failedIndex = columns.findIndex((c) => c.attempt.attemptId === "z");
    expect(walk.merge).toMatchObject({ scope: "recipes", text: "300 m", span: 2 });
    expect(failedIndex).toBe(2);
    expect(walk.cells[failedIndex]!.text).toBe("—");
  });
});
