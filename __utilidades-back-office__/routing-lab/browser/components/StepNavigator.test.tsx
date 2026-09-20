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
});
