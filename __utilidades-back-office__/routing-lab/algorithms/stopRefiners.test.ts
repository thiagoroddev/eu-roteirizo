import { describe, it, expect } from "vitest";
import { runTwoOptStops, runRelocateStops, runSpikeGroupedLab, type StopRefinerContext } from "./stopRefiners";
import { createEffectiveObjectiveEvaluator } from "../core/objective";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { LabStop, ScenarioEndpoints } from "../core/types";
import type { DirectedDistanceMatrix, MatrixEntry } from "../providers/matrix";

function createMockMatrix(entries: Record<string, { distance: number; duration: number }>): DirectedDistanceMatrix {
  return {
    pointIds: [],
    size: 0,
    getEntry: (from: string, to: string): MatrixEntry => {
      const e = entries[`${from}->${to}`];
      return {
        fromId: from,
        toId: to,
        distanceMeters: e?.distance ?? 1000,
        durationSeconds: e?.duration ?? 60,
        isConnected: true,
        path: [],
        streetNames: [],
      };
    },
    getDistance: (from: string, to: string) => entries[`${from}->${to}`]?.distance ?? 1000,
    getDuration: (from: string, to: string) => entries[`${from}->${to}`]?.duration ?? 60,
    isConnected: () => true,
    getAllEntries: () => new Map<string, MatrixEntry>(),
  };
}

describe("algorithms/stopRefiners.ts - Refinadores sobre Paradas", () => {
  it("refinamento usa objetivo local sem herdar pesos de outra receita ou da comparação", () => {
    // Paradas: A, B, C, D
    const stops: LabStop[] = [
      { id: "A", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d_A"], packageCount: 1 },
      { id: "B", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d_B"], packageCount: 1 },
      { id: "C", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d_C"], packageCount: 1 },
      { id: "D", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d_D"], packageCount: 1 },
    ];

    // Matriz onde ordem [A, B, C, D] é melhor em distância, mas [A, C, B, D] é muito mais rápida em tempo
    const matrix = createMockMatrix({
      "A->B": { distance: 100, duration: 1000 },
      "B->C": { distance: 100, duration: 1000 },
      "C->D": { distance: 100, duration: 1000 },

      // Rota com Relocate de C: A -> C -> B -> D
      "A->C": { distance: 300, duration: 10 },
      "C->B": { distance: 300, duration: 10 },
      "B->D": { distance: 300, duration: 10 },
    });

    const endpoints: ScenarioEndpoints = {
      start: { kind: "fixedDelivery", deliveryId: "d_A" },
      end: { kind: "fixedDelivery", deliveryId: "d_D" },
    };

    // 1. Refinador com objetivo de tempo modelado: deve preferir [A, C, B, D]
    const objTime = createEffectiveObjectiveEvaluator(PRESET_MODELED_TIME);
    const resTime = runRelocateStops(["A", "B", "C", "D"], {
      stops,
      matrix,
      endpoints,
      objective: objTime,
    });
    expect(resTime.sequence).toEqual(["A", "C", "B", "D"]);

    // 2. Refinador com objetivo de distância: deve manter [A, B, C, D] (300m vs 900m)
    const objDist = createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE);
    const resDist = runRelocateStops(["A", "B", "C", "D"], {
      stops,
      matrix,
      endpoints,
      objective: objDist,
    });
    expect(resDist.sequence).toEqual(["A", "B", "C", "D"]);
  });

  it("2-opt em matriz assimétrica reavalia arcos invertidos", () => {
    // Paradas: P0, P1, P2, P3
    const stops: LabStop[] = [
      { id: "P0", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d0"], packageCount: 1 },
      { id: "P1", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d1"], packageCount: 1 },
      { id: "P2", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d2"], packageCount: 1 },
      { id: "P3", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d3"], packageCount: 1 },
    ];

    // Matriz assimétrica simulando mão única severa:
    // Sequência atual: P0 -> P1 -> P2 -> P3:
    // P0->P1 (100m), P1->P2 (50m), P2->P3 (100m) = Total 250m
    // Se invertêssemos [P1, P2] para [P0, P2, P1, P3]:
    // Pontas: P0->P2 (80m, menor que 100), P1->P3 (80m, menor que 100) -> pareceria uma economia de 40m nas pontas!
    // Porém o arco interno invertido P2->P1 é uma contramão que custa 5000m!
    const matrix = createMockMatrix({
      "P0->P1": { distance: 100, duration: 10 },
      "P1->P2": { distance: 50, duration: 5 },
      "P2->P3": { distance: 100, duration: 10 },
      // Pontas invertidas tentadoras
      "P0->P2": { distance: 80, duration: 8 },
      "P1->P3": { distance: 80, duration: 8 },
      // Arco interno invertido proibitivo (mão única)
      "P2->P1": { distance: 5000, duration: 500 },
    });

    const endpoints: ScenarioEndpoints = {
      start: { kind: "fixedDelivery", deliveryId: "d0" },
      end: { kind: "fixedDelivery", deliveryId: "d3" },
    };

    const objective = createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE);

    const result = runTwoOptStops(["P0", "P1", "P2", "P3"], {
      stops,
      matrix,
      endpoints,
      objective,
    });

    // O 2-opt dirigido reavalia o arco interno P2->P1 e rejeita a falsa melhoria,
    // mantendo estritamente a sequência original [P0, P1, P2, P3]
    expect(result.sequence).toEqual(["P0", "P1", "P2", "P3"]);
  });

  it("não aceita melhora aparente que viola extremo ou cobertura", () => {
    const stops: LabStop[] = [
      { id: "S_START", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d_start"], packageCount: 1 },
      { id: "S1", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d1"], packageCount: 1 },
      { id: "S2", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d2"], packageCount: 1 },
      { id: "S_END", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d_end"], packageCount: 1 },
    ];

    // Matriz onde mover o S_START ou S_END para o centro daria menor custo em certas arestas
    const matrix = createMockMatrix({
      "S1->S_START": { distance: 5, duration: 1 },
      "S_START->S2": { distance: 5, duration: 1 },
      "S_END->S1": { distance: 5, duration: 1 },
    });

    const endpoints: ScenarioEndpoints = {
      start: { kind: "fixedDelivery", deliveryId: "d_start" },
      end: { kind: "fixedDelivery", deliveryId: "d_end" },
    };

    const objective = createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE);
    const context: StopRefinerContext = { stops, matrix, endpoints, objective };

    // 1. Testa 2-opt
    const resTwoOpt = runTwoOptStops(["S_START", "S1", "S2", "S_END"], context);
    expect(resTwoOpt.sequence[0]).toBe("S_START");
    expect(resTwoOpt.sequence[resTwoOpt.sequence.length - 1]).toBe("S_END");
    expect(resTwoOpt.sequence).toHaveLength(4);

    // 2. Testa Relocate
    const resRelocate = runRelocateStops(["S_START", "S1", "S2", "S_END"], context);
    expect(resRelocate.sequence[0]).toBe("S_START");
    expect(resRelocate.sequence[resRelocate.sequence.length - 1]).toBe("S_END");
    expect(resRelocate.sequence).toHaveLength(4);
    expect(new Set(resRelocate.sequence).size).toBe(4);
  });

  it("interrupção por operações mantém última incumbente completa", () => {
    const stops: LabStop[] = [
      { id: "S0", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d0"], packageCount: 1 },
      { id: "S1", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d1"], packageCount: 1 },
      { id: "S2", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d2"], packageCount: 1 },
      { id: "S3", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d3"], packageCount: 1 },
      { id: "S4", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d4"], packageCount: 1 },
      { id: "S5", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d5"], packageCount: 1 },
    ];

    const matrix = createMockMatrix({});
    const endpoints: ScenarioEndpoints = { start: { kind: "free" }, end: { kind: "free" } };
    const objective = createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE);

    // Orçamento muito apertado: apenas 2 operações permitidas
    const context: StopRefinerContext = {
      stops,
      matrix,
      endpoints,
      objective,
      budget: { maxOperations: 2 },
    };

    const initialTour = ["S0", "S1", "S2", "S3", "S4", "S5"];
    const result = runTwoOptStops(initialTour, context);

    expect(result.budgetExhausted).toBe(true);
    expect(result.operationsCount).toBe(2);
    // Deve retornar a incumbente completa com todas as 6 paradas, sem truncamento
    expect(result.sequence).toHaveLength(6);
    expect(new Set(result.sequence).size).toBe(6);
  });

  it("partição fixa conserva membros e custos internos", () => {
    // Paradas com múltiplos membros e pacotes (agrupamento de D1)
    const stops: LabStop[] = [
      { id: "grp_1", kind: "grouped", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_A", "del_B"], packageCount: 3 },
      { id: "grp_2", kind: "grouped", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_C", "del_D", "del_E"], packageCount: 4 },
      { id: "sing_3", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_F"], packageCount: 1 },
    ];

    const matrix = createMockMatrix({
      "grp_1->grp_2": { distance: 500, duration: 50 },
      "grp_2->sing_3": { distance: 500, duration: 50 },
      "grp_1->sing_3": { distance: 100, duration: 10 },
      "sing_3->grp_2": { distance: 100, duration: 10 },
    });

    const endpoints: ScenarioEndpoints = { start: { kind: "free" }, end: { kind: "free" } };
    const objective = createEffectiveObjectiveEvaluator(PRESET_MODELED_TIME);

    const result = runSpikeGroupedLab({
      stops,
      matrix,
      endpoints,
      objective,
    });

    // Verifica que a rota gerada contém exatamente as 3 paradas da partição
    expect(result.sequence).toHaveLength(3);
    expect(result.sequence).toContain("grp_1");
    expect(result.sequence).toContain("grp_2");
    expect(result.sequence).toContain("sing_3");

    // Verifica que nenhuma alteração na partição de membros ou pacotes ocorreu
    const stopMap = new Map(stops.map((s) => [s.id, s]));
    expect(stopMap.get("grp_1")?.deliveryIds).toEqual(["del_A", "del_B"]);
    expect(stopMap.get("grp_2")?.deliveryIds).toEqual(["del_C", "del_D", "del_E"]);
    expect(stopMap.get("grp_1")?.packageCount).toBe(3);
    expect(stopMap.get("grp_2")?.packageCount).toBe(4);
  });

  it("SPIKE agrupado prioriza partidas pelo custo externo antes do limite multi-start", () => {
    const stops: LabStop[] = [
      { id: "stop_first_in_input", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_first"], packageCount: 1 },
      { id: "stop_nearest_external", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_nearest"], packageCount: 1 },
    ];
    const matrix = createMockMatrix({
      "start-external->stop_first_in_input": { distance: 500, duration: 50 },
      "start-external->stop_nearest_external": { distance: 10, duration: 1 },
      "stop_first_in_input->stop_nearest_external": { distance: 100, duration: 10 },
      "stop_nearest_external->stop_first_in_input": { distance: 100, duration: 10 },
    });
    const context: StopRefinerContext = {
      stops,
      matrix,
      endpoints: {
        start: { kind: "externalCoordinate", externalCoordinate: { lat: 0, lng: 0 } },
        end: { kind: "free" },
      },
      objective: createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE),
    };

    const result = runSpikeGroupedLab(context, { multiStartAttempts: 1 });

    expect(result.sequence[0]).toBe("stop_nearest_external");
  });
});
