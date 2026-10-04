import { describe, expect, it } from "vitest";
import { buildStopWalkLegs, countedFinalLegMeters } from "./walkBreakdown";
import type { NormalizedDelivery } from "./types";

const member = (id: string, accessMeters: number): NormalizedDelivery => ({
  id,
  pointId: `pt-${id}`,
  coordinate: { lat: -22.98, lng: -43.2 },
  roadProjection: { position: { lat: -22.9802, lng: -43.2 } },
  estimatedAccessMeters: accessMeters,
  packages: [{ id: `${id}-p1`, originalIndex: 0 }],
  importedSequence: 1,
});

describe("walkBreakdown.ts - caminhada por trecho da parada (TASK-BG-043)", () => {
  it("os trechos somam a caminhada da parada com o trecho final", () => {
    // Âncora -> 1 -> 2 -> âncora: rede 40, 9 e 50 m; trecho final 10 m no endereço 1 e 26 m no 2.
    const legs = buildStopWalkLegs([40, 9, 50], [member("A", 10), member("B", 26)], { walkingSpeedMps: 1, accessPolicy: "round_trip" });

    expect(legs).toEqual([
      { networkMeters: 40, finalLegFromMeters: 0, finalLegToMeters: 10, totalMeters: 50, totalSeconds: 50 },
      { networkMeters: 9, finalLegFromMeters: 10, finalLegToMeters: 26, totalMeters: 45, totalSeconds: 45 },
      { networkMeters: 50, finalLegFromMeters: 26, finalLegToMeters: 0, totalMeters: 76, totalSeconds: 76 },
    ]);
    // Soma = rede 99 + trecho final ida e volta (10 + 26) x 2 = 171 m, igual à conta da parada.
    const total = legs.reduce((sum, leg) => sum + leg.totalMeters, 0);
    expect(total).toBe(99 + countedFinalLegMeters(member("A", 10), { accessPolicy: "round_trip" }) + countedFinalLegMeters(member("B", 26), { accessPolicy: "round_trip" }));
    expect(total).toBe(171);

    // Só ida: cada endereço entra uma vez, na chegada.
    const oneWay = buildStopWalkLegs([40, 9, 50], [member("A", 10), member("B", 26)], { walkingSpeedMps: 2, accessPolicy: "one_way" });
    expect(oneWay.map((leg) => [leg.finalLegFromMeters, leg.finalLegToMeters])).toEqual([
      [0, 10],
      [0, 26],
      [0, 0],
    ]);
    expect(oneWay.reduce((sum, leg) => sum + leg.totalMeters, 0)).toBe(99 + 36);
    expect(oneWay[1].totalSeconds).toBe(17.5);
  });

  it("devolve vazio quando a rede nao tem um trecho por perna do circuito", () => {
    expect(buildStopWalkLegs([], [member("A", 10)], { walkingSpeedMps: 1, accessPolicy: "round_trip" })).toEqual([]);
  });
});
