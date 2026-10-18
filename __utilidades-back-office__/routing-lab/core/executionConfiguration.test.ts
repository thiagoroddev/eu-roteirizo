import { describe, expect, it } from "vitest";
import { resolveExecutionConfiguration } from "./executionConfiguration";
import { LabRegistry } from "./registry";
import { createRecipeSnapshot } from "./recipe";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "./types";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";

const input = { recipeIds: ["imported-order-individual"] };
const registry = new LabRegistry();
const variant = { ...createRecipeSnapshot(registry.getRecipe(input.recipeIds[0])!), id: "custom", templateId: input.recipeIds[0], revision: 7 };

describe("shared execution configuration", () => {
  it("materializes the same explicit default assumptions and trace policy", () => {
    const resolved = resolveExecutionConfiguration(input);
    expect(resolved.routingEngine).toBe("local");
    expect(resolved.assumptions).toMatchObject({ routingEngine: "local", walkingSpeedMps: 1, accessPolicy: "round_trip", serviceTimeModel: "app_profile" });
    expect(resolved.formula).toEqual(PRESET_MODELED_TIME);
    expect(resolved.captureDecisionTrace).toBe(false);
    expect(resolved.recipes[0].revision).toBe(registry.getRecipe(input.recipeIds[0])!.revision);
  });
  it("selection order is authoritative and preserves local formula and template", () => {
    const second = { ...variant, id: "second", revision: 9 };
    const local = { ...PRESET_VEHICLE_DISTANCE, constantTerm: 11 };
    const resolved = resolveExecutionConfiguration({ ...input, recipeIds: [second.id, variant.id], customRecipes: [{ ...variant, objectiveFormula: local }, second] });
    expect(resolved.recipes.map((r) => [r.id, r.revision, r.templateId])).toEqual([
      [second.id, 9, variant.templateId],
      [variant.id, 7, variant.templateId],
    ]);
    expect(resolved.recipes[1].objectiveFormula).toEqual(local);
    expect(resolved.formula).toEqual(PRESET_MODELED_TIME);
  });
  it("explicit motor selection overrides a previous saved assumption", () => {
    const resolved = resolveExecutionConfiguration({ ...input, routingEngine: "valhalla", assumptions: DEFAULT_OPERATIONAL_ASSUMPTIONS });
    expect(resolved.routingEngine).toBe("valhalla");
    expect(resolved.assumptions.routingEngine).toBe("valhalla");
  });
  it("aceita os custos parciais do A* por tempo e os guarda como vieram (TASK-RF-101)", () => {
    const timeCosts = { signalSeconds: 25, classSpeedsKmH: { residential: 20 } };
    const resolved = resolveExecutionConfiguration({ ...input, routingEngine: "local-time", assumptions: { timeCosts } });
    expect(resolved.assumptions.timeCosts).toEqual(timeCosts);
    expect(resolved.assumptions.timeCosts).not.toBe(timeCosts);
  });
  it("keeps inputs and registry isolated from mutation of resolved data", () => {
    const custom = { ...variant, parameters: { nested: { n: 5 } } };
    const resolved = resolveExecutionConfiguration({ customRecipes: [custom], formula: PRESET_VEHICLE_DISTANCE });
    (resolved.recipes[0].parameters.nested as { n: number }).n = 9;
    expect(custom.parameters.nested.n).toBe(5);
    expect(resolved.formula).not.toBe(PRESET_VEHICLE_DISTANCE);
  });
  it.each([
    { recipeIds: [] },
    { recipeIds: ["unknown"] },
    { recipeIds: [input.recipeIds[0], "unknown"] },
    { recipeIds: [input.recipeIds[0], input.recipeIds[0]] },
    { formulaId: "typo" },
    { seed: 42, seedd: 9 },
    { formula: PRESET_MODELED_TIME, formulaId: PRESET_VEHICLE_DISTANCE.id },
    { formula: { ...PRESET_MODELED_TIME, constantTerm: Infinity } },
    { formula: { ...PRESET_MODELED_TIME, terms: [{ metric: "typo", weight: 1 }] } },
    { formula: { ...PRESET_MODELED_TIME, terms: [{ metric: "vehicleTravelSeconds", weight: NaN }] } },
    { routingEngine: "unknown" },
    { assumptions: { routingEngine: "unknown" as never } },
    { budget: { maxOperations: -1 } },
    { budget: { maxSteps: 0.2 } },
    { budget: { timeoutMs: Infinity } },
    { seed: -1 },
    { seed: 2 ** 32 },
    { assumptions: { walkingSpeedMps: 0 } },
    { assumptions: { vehicleSpeedKmH: -2 } },
    { assumptions: { baseDeliverySeconds: NaN } },
    { assumptions: { accessPolicy: "unknown" } },
    { assumptions: { valhallaAdvanced: { auto: { use_tolls: 2 } } } },
    { groupingConfig: { enabled: true, maxWalkingRadiusMeters: -1 } },
    { groupingConfig: { enabled: true, maxWalkingRadiusMeters: 1, strategy: "unknown" } },
    { customRecipes: [variant, variant], recipeIds: [variant.id] },
    { customRecipes: [{ ...variant, templateId: "unknown" }], recipeIds: [variant.id] },
    { customRecipes: [{ ...variant, revision: NaN }], recipeIds: [variant.id] },
    { customRecipes: [{ ...variant, parameters: { n: Infinity } }], recipeIds: [variant.id] },
    { assumptions: { walkingSpeedMps: undefined } },
    { assumptions: { stopOverheadSecond: 7 } },
    { budget: { maxOperation: 7 } },
    { budget: { abortSignal: {} } },
    { groupingConfig: { enabled: true } },
    { groupingConfig: { enabled: true, maxWalkingRadiusMeters: 0, walkingSpeedMetersPerSecond: 0 } },
    { assumptions: { valhallaAdvanced: { auto: { typographical_penalty: 1 } } } },
    { assumptions: { valhallaAdvanced: null } },
    { assumptions: { timeCosts: null } },
    { assumptions: { timeCosts: { semaforo: 10 } } },
    { assumptions: { timeCosts: { signalSeconds: -1 } } },
    { assumptions: { timeCosts: { classSpeedsKmH: { residential: 0 } } } },
    { budget: { abortSignal: null } },
    { formula: null },
    { routingEngine: null },
    { assumptions: null },
    { budget: null },
    { groupingConfig: null },
    { customRecipes: [{ ...variant, objectiveFormula: null }], recipeIds: [variant.id] },
    { customRecipes: [{ ...variant, stages: null }], recipeIds: [variant.id] },
    { customRecipes: [{ ...variant, stages: [{ stage: "sequencing", strategy: "x", parameters: "x" }] }], recipeIds: [variant.id] },
    { captureDecisionTrace: "yes" },
  ])("rejects invalid requested configuration (%j)", (invalid) => {
    expect(() => resolveExecutionConfiguration({ ...input, ...invalid } as never)).toThrow();
  });
  it("accepts zero budgets and zero grouping limits, and honors explicit trace", () => {
    const resolved = resolveExecutionConfiguration({
      ...input,
      seed: 0,
      budget: { maxOperations: 0, maxSteps: 0, timeoutMs: 0 },
      groupingConfig: { enabled: false, maxWalkingRadiusMeters: 0, maxPackagesPerStop: 0 },
      captureDecisionTrace: true,
    });
    expect(resolved.budget?.maxOperations).toBe(0);
    expect(resolved.groupingConfig?.maxPackagesPerStop).toBe(0);
    expect(resolved.seed).toBe(0);
    expect(resolved.captureDecisionTrace).toBe(true);
  });
});
