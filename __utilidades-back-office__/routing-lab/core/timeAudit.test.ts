import { describe, expect, it } from "vitest";
import type { RouteLeg, TimeBreakdown } from "./types";
import { signalsLoadedOf, sumTimeBreakdown, timeBreakdownLines, VALHALLA_SIGNALS_NOTE } from "./timeAudit";

const component = (count: number, seconds: number) => ({ count, seconds });
const breakdown = (signals: number, left: number): TimeBreakdown => ({
  travel: component(1, 100),
  straight: component(0, 0),
  rightTurns: component(1, 2),
  leftTurns: component(left, left * 7),
  uTurns: component(0, 0),
  signals: component(signals, signals * 15),
  protections: component(0, 0),
});
const leg = (b?: TimeBreakdown, profileId = "time:speed=25:signals=239"): RouteLeg => ({
  fromDeliveryId: "a",
  toDeliveryId: "b",
  vehiclePathCoordinates: [],
  vehicleDistanceMeters: 100,
  vehicleDurationSeconds: 100,
  walkDistanceMeters: 0,
  status: "connected",
  streetNames: [],
  timeBreakdown: b,
  evidence: { source: "network", category: "network", providerId: "local-road-time", profileId, isNetworkProven: true, isCoincident: false },
});

describe("core/timeAudit.ts - soma das parcelas do motor por tempo (TASK-RF-091)", () => {
  it("soma as parcelas da tentativa e detecta rodada sem semaforos", () => {
    const total = sumTimeBreakdown([leg(breakdown(2, 1)), leg(breakdown(1, 0))]);

    expect(total?.signals).toEqual({ count: 3, seconds: 45 });
    expect(total?.leftTurns).toEqual({ count: 1, seconds: 7 });
    expect(total?.travel.seconds).toBe(200);
    expect(sumTimeBreakdown([leg(undefined, "speed=25")])).toBeNull();
    expect(signalsLoadedOf([leg(breakdown(0, 0), "time:speed=25:signals=0")])).toBe(0);
    expect(signalsLoadedOf([leg(breakdown(0, 0))])).toBe(239);
    expect(signalsLoadedOf([leg(undefined, "speed=25")])).toBeNull();
  });

  it("semaforos do Valhalla nao somam tempo (TASK-BG-063)", () => {
    const valhalla = { ...breakdown(2, 1), signals: component(2, 0), source: "valhalla" as const };
    const total = sumTimeBreakdown([leg(valhalla), leg(valhalla)]);
    expect(total?.source).toBe("valhalla");
    expect(timeBreakdownLines(total!)).toContain(`Semáforos: 4 (${VALHALLA_SIGNALS_NOTE})`);
    // Trechos mistos (Valhalla + A* por tempo) não se dizem Valhalla.
    expect(sumTimeBreakdown([leg(valhalla), leg(breakdown(1, 0))])?.source).toBeUndefined();
  });
});
