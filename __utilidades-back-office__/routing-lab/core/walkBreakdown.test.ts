import { describe, expect, it } from "vitest";
import { anchorEvidenceFor, anchorWalkFor, buildStopWalkLegs, countedFinalLegMeters, measureAnchorWalk } from "./walkBreakdown";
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

describe("walkBreakdown.ts - caminhada da âncora até cada endereço (TASK-BG-068/070)", () => {
  // Rede fixa: 12 m até o ponto em frente a qualquer endereço; o tempo do motor (10 s) não entra, vale distância / velocidade.
  const walker = {
    findWalkingSegment: () => ({ distanceMeters: 12, durationSeconds: 10, path: [], streetNames: [], isConnected: true, evidence: { source: "network", category: "network", isNetworkProven: true } }),
  } as unknown as Parameters<typeof measureAnchorWalk>[2];
  const stop = { id: "stop_1", anchor: { position: { lat: -22.98, lng: -43.2 } }, deliveryIds: ["A", "B", "fantasma"] };
  const byId = new Map([member("A", 30), member("B", 4)].map((d) => [d.id, d]));

  it("mede cada endereço pela rede + trecho final e guarda o maior", () => {
    let calls = 0;
    const evidence = measureAnchorWalk(stop, byId, walker, 2, () => calls++);
    expect(calls).toBe(3);
    expect(evidence.addresses?.map((a) => [a.deliveryId, a.networkMeters, a.finalLegMeters, a.totalMeters, a.walkingSeconds])).toEqual([
      ["A", 12, 30, 42, 21],
      ["B", 12, 4, 16, 8],
    ]);
    expect(evidence.maxWalkFromAnchorMeters).toBe(42);
    // Endereço que não está no cenário: não mede e não comprova a rede.
    expect(evidence.networkProven).toBe(false);
  });

  it("acha a medida de um endereço e a evidência da parada na tentativa", () => {
    const attempt = { constraintEvidence: [measureAnchorWalk(stop, byId, walker, 2), { stopId: "antiga", maxWalkFromAnchorMeters: 5, networkProven: true }] };
    expect(anchorWalkFor(attempt, "B")?.totalMeters).toBe(16);
    expect(anchorWalkFor(attempt, "fantasma")).toBeUndefined();
    expect(anchorWalkFor(undefined, "B")).toBeUndefined();
    expect(anchorEvidenceFor(attempt, "stop_1")?.maxWalkFromAnchorMeters).toBe(42);
    // Rodada anterior à medida por endereço: sem evidência utilizável.
    expect(anchorEvidenceFor(attempt, "antiga")).toBeUndefined();
  });
});
