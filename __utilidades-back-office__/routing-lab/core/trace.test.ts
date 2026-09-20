import { describe, it, expect } from "vitest";
import { buildStepRationale, formatDecisionTraceSummary, type StepDecisionTrace } from "./trace";

describe("core/trace.ts - Trilha de Decisão e Explicabilidade", () => {
  it("constrói justificativa clara comparando melhor opção com segunda colocada", () => {
    const rationale = buildStepRationale(
      "Entrega #1",
      {
        deliveryId: "del_2",
        pointId: "Rua B, 200",
        distanceMeters: 60,
        cost: 60,
        chosen: true,
        rank: 1,
      },
      {
        deliveryId: "del_3",
        pointId: "Rua C, 300",
        distanceMeters: 240,
        cost: 240,
        chosen: false,
        rank: 2,
        deltaMeters: 180,
      },
      45
    );

    expect(rationale).toContain("Partindo de Entrega #1.");
    expect(rationale).toContain("Dentre 45 candidatas não visitadas");
    expect(rationale).toContain("escolheu Rua B, 200 com menor distância viária (60m)");
    expect(rationale).toContain("A 2ª melhor opção (Rua C, 300) estava a 240m (+180m / +300%)");
  });

  it("formata resumo legível da trilha em tabela Markdown para IAs", () => {
    const traces: StepDecisionTrace[] = [
      {
        stepIndex: 1,
        fromDeliveryId: "del_1",
        chosenDeliveryId: "del_2",
        candidatesEvaluated: [
          { deliveryId: "del_2", distanceMeters: 100, cost: 100, chosen: true, rank: 1 },
          { deliveryId: "del_3", distanceMeters: 250, cost: 250, chosen: false, rank: 2, deltaMeters: 150 },
        ],
        rationale: "Menor distância",
      },
      {
        stepIndex: 2,
        fromDeliveryId: "del_2",
        chosenDeliveryId: "del_3",
        candidatesEvaluated: [{ deliveryId: "del_3", distanceMeters: 120, cost: 120, chosen: true, rank: 1 }],
        rationale: "Única opção restante",
      },
    ];

    const summary = formatDecisionTraceSummary(traces);
    expect(summary).toContain("Passo | Origem -> Destino | Distância | Candidatos Avaliados | Justificativa");
    expect(summary).toContain("1 | 1 ➔ 2 | 100m | 2 opções | Menor distância");
    expect(summary).toContain("2 | 2 ➔ 3 | 120m | 1 opções | Única opção restante");
  });
});
