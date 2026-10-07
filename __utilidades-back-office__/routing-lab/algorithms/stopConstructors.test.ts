import { describe, it, expect } from "vitest";
import { runImportedStopsOrder, runCheapestInsertionStops, runNearestNeighborStops } from "./stopConstructors";
import { createEffectiveObjectiveEvaluator } from "../core/objective";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { LabStop, NormalizedDelivery, ScenarioEndpoints } from "../core/types";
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

describe("algorithms/stopConstructors.ts - Construtores sobre Paradas", () => {
  it("baseline agrupada deriva ordem dos membros explicitamente", () => {
    const deliveries: NormalizedDelivery[] = [
      { id: "del_1", pointId: "p1", coordinate: { lat: 0, lng: 0 }, roadProjection: { position: { lat: 0, lng: 0 } }, estimatedAccessMeters: 0, packages: [], importedSequence: 20 },
      { id: "del_2", pointId: "p2", coordinate: { lat: 0, lng: 0 }, roadProjection: { position: { lat: 0, lng: 0 } }, estimatedAccessMeters: 0, packages: [], importedSequence: 5 },
      { id: "del_3", pointId: "p3", coordinate: { lat: 0, lng: 0 }, roadProjection: { position: { lat: 0, lng: 0 } }, estimatedAccessMeters: 0, packages: [], importedSequence: 10 },
      { id: "del_4", pointId: "p4", coordinate: { lat: 0, lng: 0 }, roadProjection: { position: { lat: 0, lng: 0 } }, estimatedAccessMeters: 0, packages: [], importedSequence: 15 },
      { id: "del_5", pointId: "p5", coordinate: { lat: 0, lng: 0 }, roadProjection: { position: { lat: 0, lng: 0 } }, estimatedAccessMeters: 0, packages: [], importedSequence: 8 },
    ];

    const stops: LabStop[] = [
      { id: "stop_A", kind: "grouped", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_3", "del_4"], packageCount: 2 }, // min sequence = 10
      { id: "stop_B", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_1"], packageCount: 1 }, // min sequence = 20
      { id: "stop_C", kind: "grouped", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_2", "del_5"], packageCount: 2 }, // min sequence = 5
    ];

    const matrix = createMockMatrix({});
    const endpoints: ScenarioEndpoints = { start: { kind: "free" }, end: { kind: "free" } };
    const objective = createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE);

    const result = runImportedStopsOrder({
      stops,
      matrix,
      endpoints,
      objective,
      deliveries,
    });

    // Ordem esperada pela menor posição ordinal de seus membros:
    // stop_C (5) -> stop_A (10) -> stop_B (20)
    expect(result.stopSequence).toEqual(["stop_C", "stop_A", "stop_B"]);
    expect(result.operationsCount).toBe(1);
    expect(result.budgetExhausted).toBe(false);
  });

  it("inserção usa custo adicional do objetivo e respeita fim fixo", () => {
    // Paradas: stop_start, stop_X, stop_Y, stop_end
    // stop_end deve ser reservado estritamente no final
    const stops: LabStop[] = [
      { id: "stop_start", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_start"], packageCount: 1 },
      { id: "stop_X", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_X"], packageCount: 1 },
      { id: "stop_Y", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_Y"], packageCount: 1 },
      { id: "stop_end", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_end"], packageCount: 1 },
    ];

    // Matriz onde X está mais próximo de start do que Y
    const matrix = createMockMatrix({
      "stop_start->stop_X": { distance: 100, duration: 10 },
      "stop_X->stop_Y": { distance: 200, duration: 20 },
      "stop_Y->stop_end": { distance: 150, duration: 15 },
      "stop_start->stop_Y": { distance: 500, duration: 50 },
      "stop_X->stop_end": { distance: 600, duration: 60 },
      "stop_start->stop_end": { distance: 1000, duration: 100 },
    });

    const endpoints: ScenarioEndpoints = {
      start: { kind: "fixedDelivery", deliveryId: "del_start" },
      end: { kind: "fixedDelivery", deliveryId: "del_end" },
    };

    const objective = createEffectiveObjectiveEvaluator(PRESET_MODELED_TIME);

    const result = runCheapestInsertionStops({
      stops,
      matrix,
      endpoints,
      objective,
    });

    // O início deve ser stop_start e o fim fixo deve ser stop_end
    expect(result.stopSequence[0]).toBe("stop_start");
    expect(result.stopSequence[result.stopSequence.length - 1]).toBe("stop_end");
    expect(result.stopSequence).toContain("stop_X");
    expect(result.stopSequence).toContain("stop_Y");
    expect(result.stopSequence.length).toBe(4);
    expect(result.operationsCount).toBeGreaterThan(0);
    expect(result.budgetExhausted).toBe(false);
  });

  it("nearest neighbor sobre paradas respeita início fixo e fim fixo", () => {
    const stops: LabStop[] = [
      { id: "s1", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d1"], packageCount: 1 },
      { id: "s2", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d2"], packageCount: 1 },
      { id: "s3", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d3"], packageCount: 1 },
    ];

    const matrix = createMockMatrix({
      "s1->s2": { distance: 100, duration: 10 },
      "s2->s3": { distance: 100, duration: 10 },
      "s1->s3": { distance: 50, duration: 5 }, // s3 é mais perto de s1, mas s3 é o fim fixo!
    });

    const endpoints: ScenarioEndpoints = {
      start: { kind: "fixedDelivery", deliveryId: "d1" },
      end: { kind: "fixedDelivery", deliveryId: "d3" },
    };

    const objective = createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE);

    const result = runNearestNeighborStops({
      stops,
      matrix,
      endpoints,
      objective,
    });

    // Como s3 é o fim fixo, s3 deve ficar por último, mesmo sendo mais perto de s1
    expect(result.stopSequence).toEqual(["s1", "s2", "s3"]);
  });

  it("nearest neighbor agrupado usa o custo da partida externa e preserva o fim fixo", () => {
    const stops: LabStop[] = [
      { id: "stop_far", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_far"], packageCount: 1 },
      { id: "stop_near", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_near"], packageCount: 1 },
      { id: "stop_end", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_end"], packageCount: 1 },
    ];
    const matrix = createMockMatrix({
      "start-external->stop_far": { distance: 800, duration: 80 },
      "start-external->stop_near": { distance: 100, duration: 10 },
      "start-external->stop_end": { distance: 900, duration: 90 },
      "stop_near->stop_far": { distance: 50, duration: 5 },
    });
    const endpoints: ScenarioEndpoints = {
      start: { kind: "externalCoordinate", externalCoordinate: { lat: 0, lng: 0 } },
      end: { kind: "fixedDelivery", deliveryId: "del_end" },
    };

    const result = runNearestNeighborStops({
      stops,
      matrix,
      endpoints,
      objective: createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE),
    });

    expect(result.stopSequence).toEqual(["stop_near", "stop_far", "stop_end"]);
  });

  it("inserção agrupada considera start-external na semente e no delta da cabeça", () => {
    const stops: LabStop[] = [
      { id: "stop_a", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_a"], packageCount: 1 },
      { id: "stop_b", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_b"], packageCount: 1 },
      { id: "stop_c", kind: "singleton", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_c"], packageCount: 1 },
    ];
    const matrix = createMockMatrix({
      "start-external->stop_a": { distance: 10, duration: 1 },
      "start-external->stop_b": { distance: 500, duration: 50 },
      "start-external->stop_c": { distance: 2000, duration: 200 },
      "stop_a->stop_b": { distance: 100, duration: 10 },
      "stop_a->stop_c": { distance: 500, duration: 50 },
      "stop_b->stop_c": { distance: 100, duration: 10 },
      "stop_c->stop_a": { distance: 1, duration: 1 },
      "stop_c->stop_b": { distance: 500, duration: 50 },
      "stop_b->stop_a": { distance: 900, duration: 90 },
    });
    const endpoints: ScenarioEndpoints = {
      start: { kind: "externalCoordinate", externalCoordinate: { lat: 0, lng: 0 } },
      end: { kind: "free" },
    };

    const result = runCheapestInsertionStops({
      stops,
      matrix,
      endpoints,
      objective: createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE),
    });

    expect(result.stopSequence).toEqual(["stop_a", "stop_b", "stop_c"]);
  });
});
