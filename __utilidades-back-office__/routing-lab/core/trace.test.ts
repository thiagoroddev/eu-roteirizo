import { describe, it, expect } from "vitest";
import { buildStepRationale, createObservedDecisionTrace, formatDecisionTraceSummary, generateSequenceDecisionTraces, type StepDecisionTrace } from "./trace";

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

  it("generateSequenceDecisionTraces inclui deslocamento do veículo e retorno à base", () => {
    const sequence = ["del_1", "del_2"];
    const deliveries = [
      { id: "del_1", pointId: "P1", coordinate: { lat: -23.55, lng: -46.63 } },
      { id: "del_2", pointId: "P2", coordinate: { lat: -23.56, lng: -46.64 } },
    ];
    const mockMatrix = {
      getDistance: (from: string, to: string) => {
        if (from === "start-external" && to === "del_1") return 500;
        if (from === "del_1" && to === "del_2") return 1000;
        if (from === "del_2" && to === "start-external") return 1200;
        return 800;
      },
      getDuration: () => 60,
    };
    const endpoints = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -23.54, lng: -46.62 } },
      end: { kind: "returnToOrigin" as const },
    };

    const traces = generateSequenceDecisionTraces(sequence, deliveries, mockMatrix, "Otimizado", endpoints);

    // 1 salto do veículo + 1 salto entre entregas + 1 salto de retorno = 3 passos
    expect(traces).toHaveLength(3);
    expect(traces[0].stepIndex).toBe(1);
    expect(traces[0].fromDeliveryId).toBe("start-external");
    expect(traces[0].chosenDeliveryId).toBe("del_1");
    expect(traces[0].rationale).toContain("Ponto de Partida do Veículo 🚗");

    expect(traces[1].stepIndex).toBe(2);
    expect(traces[1].fromDeliveryId).toBe("del_1");
    expect(traces[1].chosenDeliveryId).toBe("del_2");

    expect(traces[2].stepIndex).toBe(3);
    expect(traces[2].fromDeliveryId).toBe("del_2");
    expect(traces[2].chosenDeliveryId).toBe("start-external");
    expect(traces[2].rationale).toContain("Retorno");
  });

  it("diferencia eventos observados e reconstrução da solução final", () => {
    // 1. Trilha reconstruída a posteriori para navegação da sequência
    const reconstructedTraces = generateSequenceDecisionTraces(
      ["del_1", "del_2"],
      [
        { id: "del_1", pointId: "P1", coordinate: { lat: -23.55, lng: -46.63 } },
        { id: "del_2", pointId: "P2", coordinate: { lat: -23.56, lng: -46.64 } },
      ],
      {
        getDistance: () => 100,
        getDuration: () => 10,
      }
    );
    expect(reconstructedTraces).toHaveLength(1);
    expect(reconstructedTraces[0].kind).toBe("reconstructed_sequence");

    // 2. Trilha observada durante o processo de busca local / heurística
    const observedTrace = createObservedDecisionTrace({
      stepIndex: 1,
      fromDeliveryId: "del_1",
      chosenDeliveryId: "del_2",
      candidatesEvaluated: [{ deliveryId: "del_2", distanceMeters: 100, cost: 10, chosen: true, rank: 1 }],
      rationale: "Movimento 2-opt aceito: redução de objetivo em 15.00 unidades.",
    });
    expect(observedTrace.kind).toBe("observed_decision");
    expect(observedTrace.rationale).toContain("2-opt aceito");
    expect(observedTrace.candidatesEvaluated).toHaveLength(1);
  });

  it("com metrica de tempo ordena e explica em segundos", () => {
    // Caso real do mantenedor (romaneio de teste, passo 7): de stop_8, stop_10 a 418 m/34 s foi escolhida
    // e stop_9 a 339 m/37 s ficou; o texto antigo dizia "preterido para otimizar o percurso global".
    const deliveries = [{ id: "stop_8" }, { id: "stop_10" }, { id: "stop_9" }];
    const table: Record<string, [number, number]> = { "stop_8>stop_10": [418, 34], "stop_8>stop_9": [339, 37], "stop_10>stop_9": [908, 96] };
    const matrix = { getDistance: (a: string, b: string) => table[`${a}>${b}`]?.[0] ?? 1000, getDuration: (a: string, b: string) => table[`${a}>${b}`]?.[1] ?? 100 };

    const [step] = generateSequenceDecisionTraces(["stop_8", "stop_10", "stop_9"], deliveries, matrix, "Vizinho mais próximo", undefined, "duration");

    const [first, second] = step.candidatesEvaluated;
    expect(first).toMatchObject({ deliveryId: "stop_10", chosen: true, rank: 1, cost: 34, decisionMetric: "duration" });
    expect(second).toMatchObject({ deliveryId: "stop_9", deltaSeconds: 3 });
    expect(second.reason).toBe("+3 s em relação à opção escolhida");
    expect(step.rationale).not.toContain("percurso global");
    expect(step.rationale).toContain("34 s");
  });
});
