import { describe, it, expect } from "vitest";
import { createEffectiveObjectiveEvaluator } from "./objective";
import { PRESET_VEHICLE_DISTANCE, PRESET_MODELED_TIME, PRESET_SPIKE003_HYPOTHESIS } from "../formulas/presets";
import type { DirectedDistanceMatrix, MatrixEntry } from "../providers/matrix";

// Criação de matriz mock para oráculo determinístico
function createMockDirectedMatrix(entries: Record<string, { distance: number; duration: number }>): DirectedDistanceMatrix {
  return {
    pointIds: [],
    size: 0,
    getEntry: (from: string, to: string): MatrixEntry => {
      const e = entries[`${from}->${to}`];
      return {
        fromId: from,
        toId: to,
        distanceMeters: e?.distance ?? Infinity,
        durationSeconds: e?.duration ?? Infinity,
        isConnected: true,
        path: [],
        streetNames: [],
      };
    },
    getDistance: (from: string, to: string) => entries[`${from}->${to}`]?.distance ?? Infinity,
    getDuration: (from: string, to: string) => entries[`${from}->${to}`]?.duration ?? Infinity,
    isConnected: () => true,
    getAllEntries: () => new Map<string, MatrixEntry>(),
  };
}

describe("core/objective.ts - Avaliador de Objetivo Efetivo", () => {
  it("dois objetivos locais divergem e mudar só avaliação comum preserva a busca", () => {
    // Matriz onde o trajeto A->B é mais curto em distância, mas mais lento em tempo
    const matrix = createMockDirectedMatrix({
      "start->A": { distance: 1000, duration: 300 },
      "start->B": { distance: 1500, duration: 120 },
      "A->B": { distance: 2000, duration: 100 },
      "B->A": { distance: 2000, duration: 100 },
    });

    const distanceEvaluator = createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE);
    const timeEvaluator = createEffectiveObjectiveEvaluator(PRESET_MODELED_TIME);

    const costSeq1Dist = distanceEvaluator.evaluateSequenceCost(["start", "A", "B"], matrix);
    const costSeq2Dist = distanceEvaluator.evaluateSequenceCost(["start", "B", "A"], matrix);

    const costSeq1Time = timeEvaluator.evaluateSequenceCost(["start", "A", "B"], matrix);
    const costSeq2Time = timeEvaluator.evaluateSequenceCost(["start", "B", "A"], matrix);

    // Na avaliação de distância: Seq1 ([start, A, B]) é melhor (3000m < 3500m)
    expect(costSeq1Dist).toBe(3000);
    expect(costSeq2Dist).toBe(3500);
    expect(costSeq1Dist < costSeq2Dist).toBe(true);

    // Na avaliação de tempo: Seq2 ([start, B, A]) é melhor (220s < 400s)
    expect(costSeq1Time).toBe(400);
    expect(costSeq2Time).toBe(220);
    expect(costSeq2Time < costSeq1Time).toBe(true);

    // Simula a régua de avaliação comum da rodada (independente dos objetivos locais)
    const commonReporterEvaluator = createEffectiveObjectiveEvaluator(PRESET_SPIKE003_HYPOTHESIS);
    const commonScoreSeq1 = commonReporterEvaluator.evaluateSequenceCost(["start", "A", "B"], matrix);
    const commonScoreSeq2 = commonReporterEvaluator.evaluateSequenceCost(["start", "B", "A"], matrix);

    // Mudar ou aplicar a avaliação comum da rodada não afeta os custos locais de busca
    expect(distanceEvaluator.evaluateSequenceCost(["start", "A", "B"], matrix)).toBe(3000);
    expect(timeEvaluator.evaluateSequenceCost(["start", "B", "A"], matrix)).toBe(220);
    expect(commonScoreSeq1).toBeGreaterThan(0);
    expect(commonScoreSeq2).toBeGreaterThan(0);
  });

  it("tempo e distância escolhem ordens distintas", () => {
    // Oráculo O-A-B versus O-B-A:
    // O -> A: 1000m, 300s (tráfego intenso)
    // A -> B: 2000m, 100s
    // O -> B: 1500m, 120s (via rápida)
    // B -> A: 2000m, 100s
    const matrix = createMockDirectedMatrix({
      "O->A": { distance: 1000, duration: 300 },
      "A->B": { distance: 2000, duration: 100 },
      "O->B": { distance: 1500, duration: 120 },
      "B->A": { distance: 2000, duration: 100 },
    });

    const seqOAB = ["O", "A", "B"];
    const seqOBA = ["O", "B", "A"];

    const distEval = createEffectiveObjectiveEvaluator(PRESET_VEHICLE_DISTANCE);
    const timeEval = createEffectiveObjectiveEvaluator(PRESET_MODELED_TIME);

    const distOAB = distEval.evaluateSequenceCost(seqOAB, matrix);
    const distOBA = distEval.evaluateSequenceCost(seqOBA, matrix);

    const timeOAB = timeEval.evaluateSequenceCost(seqOAB, matrix);
    const timeOBA = timeEval.evaluateSequenceCost(seqOBA, matrix);

    // Distância: O-A-B (3000m) vence O-B-A (3500m)
    expect(distOAB).toBe(3000);
    expect(distOBA).toBe(3500);
    const winningByDistance = distOAB < distOBA ? seqOAB : seqOBA;
    expect(winningByDistance).toEqual(["O", "A", "B"]);

    // Tempo: O-B-A (220s) vence O-A-B (400s)
    expect(timeOAB).toBe(400);
    expect(timeOBA).toBe(220);
    const winningByTime = timeOBA < timeOAB ? seqOBA : seqOAB;
    expect(winningByTime).toEqual(["O", "B", "A"]);

    // Demonstra que tempo e distância escolhem ordens distintas
    expect(winningByDistance).not.toEqual(winningByTime);
  });
});
