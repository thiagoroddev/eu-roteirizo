import { describe, it, expect } from "vitest";
import { DEFAULT_TIME_COSTS } from "./timeAwareAStar";
import { TIME_COST_SETTINGS, changedTimeCostKeys, getTimeCostValue, resolveTimeCosts, setTimeCostValue, timeCostsId, validateTimeCosts } from "./timeCostSettings";

describe("providers/timeCostSettings.ts - catálogo dos custos do A* por tempo (TASK-RF-101)", () => {
  it("catálogo cobre todas as chaves e recusa valor inválido", () => {
    const scalarKeys = Object.keys(DEFAULT_TIME_COSTS)
      .filter((k) => k !== "classSpeedsKmH")
      .sort();
    const classKeys = Object.keys(DEFAULT_TIME_COSTS.classSpeedsKmH).map((k) => `classSpeedsKmH.${k}`);
    const catalogKeys = TIME_COST_SETTINGS.map((s) => s.key);

    expect(new Set(catalogKeys).size).toBe(catalogKeys.length);
    expect([...catalogKeys].sort()).toEqual([...scalarKeys, ...classKeys].sort());
    for (const setting of TIME_COST_SETTINGS) {
      expect(setting.defaultValue).toBe(getTimeCostValue(DEFAULT_TIME_COSTS, setting.key));
      expect(setting.min).toBeLessThanOrEqual(setting.defaultValue);
      expect(setting.max).toBeGreaterThanOrEqual(setting.defaultValue);
      expect(setting.label.length).toBeGreaterThan(0);
      expect(setting.help.length).toBeGreaterThan(0);
    }

    expect(() => validateTimeCosts({ signalSeconds: 20, classSpeedsKmH: { residential: 30 } })).not.toThrow();
    expect(() => validateTimeCosts({ semaforo: 10 })).toThrow(/semaforo/);
    expect(() => validateTimeCosts({ classSpeedsKmH: { trilha: 10 } })).toThrow(/classSpeedsKmH\.trilha/);
    expect(() => validateTimeCosts({ signalSeconds: "15" })).toThrow(/signalSeconds/);
    expect(() => validateTimeCosts({ signalSeconds: Number.NaN })).toThrow(/signalSeconds/);
    expect(() => validateTimeCosts({ classSpeedsKmH: { residential: 0 } })).toThrow(/classSpeedsKmH\.residential/);
    expect(() => validateTimeCosts({ uTurnSeconds: 10_000 })).toThrow(/uTurnSeconds/);
    expect(() => validateTimeCosts({ straightMaxAngleDegrees: 170, uTurnAngleDegrees: 160 })).toThrow(/straightMaxAngleDegrees/);
    expect(() => validateTimeCosts({ signalClusterMeters: 80, signalForgetMeters: 60 })).toThrow(/signalForgetMeters/);
    expect(() => validateTimeCosts([])).toThrow();
  });

  it("resolve custos parciais sobre os padrões sem mexer nos padrões", () => {
    const resolved = resolveTimeCosts({ signalSeconds: 25, classSpeedsKmH: { residential: 20 } });

    expect(resolved.signalSeconds).toBe(25);
    expect(resolved.classSpeedsKmH.residential).toBe(20);
    expect(resolved.classSpeedsKmH.primary).toBe(DEFAULT_TIME_COSTS.classSpeedsKmH.primary);
    expect(resolved.uTurnSeconds).toBe(DEFAULT_TIME_COSTS.uTurnSeconds);
    expect(DEFAULT_TIME_COSTS.classSpeedsKmH.residential).toBe(25);
    expect(resolveTimeCosts(undefined)).toEqual(DEFAULT_TIME_COSTS);
  });

  it("diz quais custos diferem do padrão e grava só o valor alterado", () => {
    let input = setTimeCostValue(undefined, "classSpeedsKmH.residential", 20);
    input = setTimeCostValue(input, "signalSeconds", 25);
    input = setTimeCostValue(input, "uTurnSeconds", DEFAULT_TIME_COSTS.uTurnSeconds);

    expect(input).toEqual({ signalSeconds: 25, classSpeedsKmH: { residential: 20 } });
    expect(changedTimeCostKeys(input)).toEqual(["classSpeedsKmH.residential", "signalSeconds"]);
    expect(changedTimeCostKeys(undefined)).toEqual([]);
    expect(setTimeCostValue(input, "classSpeedsKmH.residential", 25)).toEqual({ signalSeconds: 25 });
  });

  it("identificador muda com qualquer custo e é estável", () => {
    const base = timeCostsId(DEFAULT_TIME_COSTS);

    expect(base).toMatch(/^[0-9a-f]{12}$/);
    expect(timeCostsId(resolveTimeCosts({}))).toBe(base);
    for (const setting of TIME_COST_SETTINGS) {
      const changed = resolveTimeCosts(setTimeCostValue(undefined, setting.key, setting.defaultValue === setting.max ? setting.min : setting.max));
      expect(timeCostsId(changed), setting.key).not.toBe(base);
    }
  });
});
