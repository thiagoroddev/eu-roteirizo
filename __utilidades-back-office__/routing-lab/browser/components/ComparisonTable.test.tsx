import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ComparisonTable } from "./ComparisonTable";
import type { LabRunAttempt } from "../../core/manifest";
import type { FormulaDefinition } from "../../formulas/definition";

describe("ComparisonTable component", () => {
  const mockFormula: FormulaDefinition = {
    id: "formula_test",
    revision: 1,
    name: "Fórmula Teste",
    description: "Fórmula de teste para ComparisonTable",
    unit: "points",
    terms: [],
  };

  const attemptBaseline: LabRunAttempt = {
    attemptId: "att_baseline",
    recipeId: "imported-order-individual",
    recipeName: "Ordem Original",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 1000,
    durationMs: 50,
    operationsUsed: 10,
    stepsUsed: 5,
  };

  const attemptNN: LabRunAttempt = {
    attemptId: "att_nn",
    recipeId: "nearest-neighbor-road-v1",
    recipeName: "Vizinho Mais Próximo",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 800,
    durationMs: 30,
    operationsUsed: 25,
    stepsUsed: 5,
  };

  const attemptTwoOpt: LabRunAttempt = {
    attemptId: "att_two_opt",
    recipeId: "two-opt-directed-v1",
    recipeName: "2-Opt Refinado",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 750,
    durationMs: 80,
    operationsUsed: 100,
    stepsUsed: 10,
  };

  it("renderiza mensagem amigável quando não há tentativas", () => {
    render(<ComparisonTable attempts={[]} formula={mockFormula} onSelectAttempt={() => {}} />);
    expect(screen.getByText(/Nenhuma tentativa executada nesta rodada/i)).toBeDefined();
  });

  it("identifica baseline padrão pela receita canônica imported-order-individual concluída", () => {
    render(<ComparisonTable attempts={[attemptNN, attemptBaseline]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // Header e linha exibem Ordem Original
    expect(screen.getAllByText("Ordem Original")).toHaveLength(2);
    expect(screen.getByText("BASELINE")).toBeDefined();

    // Delta da baseline é 0.0% e do NN é -20.0%
    expect(screen.getByText("0.0%")).toBeDefined();
    expect(screen.getByText("-20.0%")).toBeDefined();
  });

  it("baseline ausente não é substituída pela primeira tentativa", () => {
    // Quando a rodada contém apenas heurísticas sem a receita baseline imported-order-individual
    render(<ComparisonTable attempts={[attemptNN, attemptTwoOpt]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // A baseline de comparação deve indicar explicitamente "Nenhum"
    const baselineIndicator = screen.getByText(/Baseline de comparação:/i);
    expect(baselineIndicator.parentElement?.textContent).toContain("Nenhum");

    // Nenhuma das tentativas concluídas deve ser arbitrariamente promovida a BASELINE
    expect(screen.queryByText("BASELINE")).toBeNull();

    // Como não há baseline, não calcula deltas percentuais arbitrários (exibe "—")
    const deltaCells = screen.getAllByText("—");
    expect(deltaCells.length).toBeGreaterThanOrEqual(2);
  });

  it("permite definir manualmente outra tentativa como baseline ao clicar em Definir Base", () => {
    render(<ComparisonTable attempts={[attemptNN, attemptTwoOpt]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // Clica no botão "Definir Base" da tentativa NN
    const setBaseButtons = screen.getAllByRole("button", { name: /Definir Base/i });
    expect(setBaseButtons.length).toBe(2);
    fireEvent.click(setBaseButtons[0]);

    // Agora Vizinho Mais Próximo vira a baseline
    expect(screen.getByText("BASELINE")).toBeDefined();
    expect(screen.getByText("0.0%")).toBeDefined();

    // 2-Opt agora tem delta calculado contra o NN: (750 - 800) / 800 = -6.25% -> -6.3%
    expect(screen.getByText("-6.3%")).toBeDefined();
  });
});
