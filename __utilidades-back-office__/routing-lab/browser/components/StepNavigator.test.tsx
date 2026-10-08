import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { StepNavigator } from "./StepNavigator";
import type { StepDecisionTrace } from "../../core/trace";

describe("StepNavigator component", () => {
  const mockTraces: StepDecisionTrace[] = [
    {
      stepIndex: 1,
      fromDeliveryId: "del_A",
      chosenDeliveryId: "del_B",
      rationale: "Partindo da Parada A. Menor distância viária para Parada B (500m).",
      cumulativeDistanceMeters: 500,
      cumulativeDurationSeconds: 120,
      candidatesEvaluated: [
        {
          deliveryId: "del_B",
          pointId: "B",
          distanceMeters: 500,
          cost: 500,
          chosen: true,
          rank: 1,
          deltaMeters: 0,
          reason: "Menor distância viária",
        },
        {
          deliveryId: "del_C",
          pointId: "C",
          distanceMeters: 850,
          cost: 850,
          chosen: false,
          rank: 2,
          deltaMeters: 350,
          reason: "+350m em relação à opção escolhida",
        },
      ],
    },
    {
      stepIndex: 2,
      fromDeliveryId: "del_B",
      chosenDeliveryId: "del_C",
      rationale: "Partindo da Parada B. Seguiu para Parada C.",
      cumulativeDistanceMeters: 1200,
      cumulativeDurationSeconds: 300,
      candidatesEvaluated: [
        {
          deliveryId: "del_C",
          pointId: "C",
          distanceMeters: 700,
          cost: 700,
          chosen: true,
          rank: 1,
          deltaMeters: 0,
        },
      ],
    },
  ];

  it("renderiza mensagem amigável quando não há trilha de decisão", () => {
    render(<StepNavigator traces={[]} currentStepIndex={1} onStepChange={() => {}} showDiscardedCandidates={true} onToggleDiscardedCandidates={() => {}} />);

    expect(screen.getByText(/Nenhuma trilha de decisão/i)).toBeDefined();
  });

  it("renderiza o passo atual e permite avançar e recuar", () => {
    const handleStepChange = vi.fn();
    const handleToggleDiscarded = vi.fn();

    render(<StepNavigator traces={mockTraces} currentStepIndex={1} onStepChange={handleStepChange} showDiscardedCandidates={true} onToggleDiscardedCandidates={handleToggleDiscarded} />);

    expect(screen.getByText("Passo 1 de 2")).toBeDefined();
    expect(screen.getByText(/Partindo da Parada A/i)).toBeDefined();
    expect(screen.getByText("+350 m")).toBeDefined();

    // Clica no botão Próximo
    const nextBtn = screen.getByTitle("Próximo passo");
    fireEvent.click(nextBtn);
    expect(handleStepChange).toHaveBeenCalledWith(2);

    // Alterna o checkbox de opções descartadas
    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes.length).toBe(2);
    fireEvent.click(checkboxes[0]);
    expect(handleToggleDiscarded).toHaveBeenCalledWith(false);
  });

  it("renderiza trilha sintetizada de fallback de forma fluida e sem bloqueio", () => {
    const singleTrace: StepDecisionTrace[] = [
      {
        stepIndex: 1,
        fromDeliveryId: "del_A",
        chosenDeliveryId: "del_B",
        rationale: "Trecho #1: De Parada #A ➔ Para Parada #B (500 m).",
        cumulativeDistanceMeters: 500,
        cumulativeDurationSeconds: 120,
        candidatesEvaluated: [
          {
            deliveryId: "del_B",
            pointId: "B",
            distanceMeters: 500,
            cost: 500,
            chosen: true,
            rank: 1,
            deltaMeters: 0,
            reason: "Sequência percorrida na rodada da receita",
          },
        ],
      },
    ];

    render(<StepNavigator traces={singleTrace} currentStepIndex={1} onStepChange={() => {}} />);

    expect(screen.getByText("Passo 1 de 1")).toBeDefined();
    expect(screen.getByText("Trecho Percorrido na Rota:")).toBeDefined();
    expect(screen.getByText(/Trilha sequencial estruturada a partir dos trechos da rota/i)).toBeDefined();
    expect(screen.getByText("500 m")).toBeDefined();
  });

  it("distingue sequência explicada de decisão observada", () => {
    const observedTraces: StepDecisionTrace[] = [
      {
        kind: "observed_decision",
        stepIndex: 1,
        fromDeliveryId: "del_A",
        chosenDeliveryId: "del_B",
        rationale: "Busca gulosa escolheu B com menor custo.",
        candidatesEvaluated: [
          { deliveryId: "del_B", distanceMeters: 100, cost: 100, chosen: true, rank: 1 },
          { deliveryId: "del_C", distanceMeters: 200, cost: 200, chosen: false, rank: 2 },
        ],
      },
    ];

    const { rerender } = render(<StepNavigator traces={observedTraces} currentStepIndex={1} onStepChange={() => {}} />);

    // Na decisão observada, o cabeçalho e badge destacam a busca algorítmica
    expect(screen.getByText("Decisão Observada")).toBeDefined();
    expect(screen.getByText(/Opções Avaliadas pelo Algoritmo/i)).toBeDefined();

    const explainedTraces: StepDecisionTrace[] = [
      {
        kind: "reconstructed_sequence",
        stepIndex: 1,
        fromDeliveryId: "del_A",
        chosenDeliveryId: "del_B",
        rationale: "Trecho #1: De Parada #A ➔ Para Parada #B (100 m).",
        candidatesEvaluated: [{ deliveryId: "del_B", distanceMeters: 100, cost: 100, chosen: true, rank: 1, reason: "Sequência da rota" }],
      },
    ];

    rerender(<StepNavigator traces={explainedTraces} currentStepIndex={1} onStepChange={() => {}} />);

    // Na sequência explicada, o cabeçalho e aviso deixam claro que se trata de reconstrução a posteriori
    expect(screen.getByText("Sequência Explicada")).toBeDefined();
    expect(screen.getByText(/não representa busca heurística/i)).toBeDefined();
    expect(screen.queryByText(/Opções Avaliadas pelo Algoritmo/i)).toBeNull();
  });

  it("migração de botões para Button shadcn e acessibilidade", () => {
    const { rerender } = render(<StepNavigator traces={mockTraces} currentStepIndex={1} onStepChange={() => {}} />);

    const prevBtn = screen.getByRole("button", { name: "Passo anterior" });
    const nextBtn = screen.getByRole("button", { name: "Próximo passo" });
    const copyBtn = screen.getByRole("button", { name: /copiar trilha/i });

    expect(prevBtn).toBeDefined();
    expect(nextBtn).toBeDefined();
    expect(copyBtn).toBeDefined();

    // No primeiro passo, o botão anterior está desabilitado
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).not.toBeDisabled();

    // No último passo, o botão próximo está desabilitado
    rerender(<StepNavigator traces={mockTraces} currentStepIndex={2} onStepChange={() => {}} />);
    expect(prevBtn).not.toBeDisabled();
    expect(nextBtn).toBeDisabled();
  });

  it("copiar trilha para a área de transferência", async () => {
    const copySpy = vi.spyOn(await import("../exportUtils"), "copyToClipboard").mockResolvedValue(true);

    render(<StepNavigator traces={mockTraces} currentStepIndex={1} onStepChange={() => {}} />);

    const copyBtn = screen.getByRole("button", { name: /copiar trilha/i });
    fireEvent.click(copyBtn);

    expect(copySpy).toHaveBeenCalled();
    expect(await screen.findByText("Copiado!")).toBeDefined();

    copySpy.mockRestore();
  });
});
