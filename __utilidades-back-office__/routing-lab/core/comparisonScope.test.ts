import { describe, expect, it } from "vitest";
import { deriveScenarioSubset, isScopeEligibleForTarget } from "./comparisonScope";
import { createIndividualScenario } from "./scenario";
import type { Scenario } from "./types";

describe("core/comparisonScope.ts - Escopo Comparável e Derivação de Subcenários", () => {
  const baseScenario: Scenario = createIndividualScenario({
    id: "scen_universe_5",
    title: "Cenário Universo 5 Entregas",
    deliveries: [
      { pointId: "PT_1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "pkg_1" }] },
      { pointId: "PT_2", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "pkg_2" }] },
      { pointId: "PT_3", coordinate: { lat: -22.97, lng: -43.21 }, packages: [{ id: "pkg_3" }] },
      { pointId: "PT_4", coordinate: { lat: -22.98, lng: -43.22 }, packages: [{ id: "pkg_4" }] },
      { pointId: "PT_5", coordinate: { lat: -22.99, lng: -43.23 }, packages: [{ id: "pkg_5" }] },
    ],
    endpoints: {
      start: {
        kind: "externalCoordinate",
        externalCoordinate: { lat: -22.94, lng: -43.18 },
      },
      end: { kind: "returnToOrigin" },
    },
    referenceRoute: {
      routeName: "Roteiro Parcial",
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.95, lng: -43.19 } },
          deliveryIds: ["del_PT_1", "del_PT_2"],
          packageCount: 2,
          kind: "grouped",
          importedSequence: 1,
        },
      ],
      sequence: ["del_PT_1", "del_PT_2"],
      coverage: {
        plannedDeliveryIds: ["del_PT_1", "del_PT_2"],
        unplannedDeliveryIds: ["del_PT_3", "del_PT_4", "del_PT_5"],
        isComplete: false,
        isPartial: true,
        isEmpty: false,
        universeDeliveryCount: 5,
        plannedDeliveryCount: 2,
        unknownUniverse: false,
      },
      startEndpoint: {
        kind: "externalCoordinate",
        externalCoordinate: { lat: -22.94, lng: -43.18 },
      },
    },
  });

  it("deriva recorte sem mutar universo nem referência", () => {
    const plannedIds = ["del_PT_1", "del_PT_2"];
    const derived = deriveScenarioSubset(baseScenario, plannedIds);

    // 1. Cenário derivado possui exatamente as entregas do recorte
    expect(derived.deliveries.length).toBe(2);
    expect(derived.deliveries.map((d) => d.id)).toEqual(plannedIds);
    expect(derived.importedOrder).toEqual(plannedIds);
    expect(derived.parentScenarioId).toBe(baseScenario.id);
    expect(derived.comparisonScope).toBeDefined();
    expect(derived.comparisonScope?.mode).toBe("reference_subset");
    expect(derived.comparisonScope?.deliveryIds).toEqual(plannedIds);

    // 2. Extremos independentes (externalCoordinate e returnToOrigin) são preservados
    expect(derived.endpoints.start.kind).toBe("externalCoordinate");
    expect(derived.endpoints.start.externalCoordinate).toEqual({ lat: -22.94, lng: -43.18 });
    expect(derived.endpoints.end.kind).toBe("returnToOrigin");

    // 3. Referência no cenário derivado agora é completa para aquele universo restrito
    expect(derived.referenceRoute).toBeDefined();
    expect(derived.referenceRoute?.coverage.isComplete).toBe(true);
    expect(derived.referenceRoute?.coverage.isPartial).toBe(false);
    expect(derived.referenceRoute?.coverage.universeDeliveryCount).toBe(2);
    expect(derived.referenceRoute?.coverage.plannedDeliveryCount).toBe(2);

    // 4. Cenário de origem permanece 100% intacto e imutável
    expect(baseScenario.deliveries.length).toBe(5);
    expect(baseScenario.referenceRoute?.coverage.isPartial).toBe(true);
    expect(baseScenario.referenceRoute?.coverage.universeDeliveryCount).toBe(5);
  });

  it("extremo fora do recorte exige decisão explícita", () => {
    // Cenário onde o início é fixado na entrega PT_5
    const scenWithFixedStart: Scenario = {
      ...baseScenario,
      endpoints: {
        start: { kind: "fixedDelivery", deliveryId: "del_PT_5" },
        end: { kind: "free" },
      },
    };

    // Recorte que só contempla PT_1 e PT_2 (PT_5 ficou de fora)
    const plannedIds = ["del_PT_1", "del_PT_2"];

    expect(() => deriveScenarioSubset(scenWithFixedStart, plannedIds)).toThrow(/Extremo inicial fixado na entrega "del_PT_5" não pertence ao recorte selecionado/i);
  });

  it("cobertura parcial é válida mas não elegível ao universo completo", () => {
    const plannedIds = ["del_PT_1", "del_PT_2"];
    const derived = deriveScenarioSubset(baseScenario, plannedIds);

    // A tentativa rodada no subcenário possui escopo reference_subset
    const derivedScope = derived.comparisonScope;
    expect(derivedScope).toBeDefined();

    // 1. Não é elegível para competir pelo ranking do universo completo (5 entregas)
    const eligibleForUniverse = isScopeEligibleForTarget(derivedScope, "universe", 5);
    expect(eligibleForUniverse).toBe(false);

    // 2. É perfeitamente válida e elegível para competir com outras receitas no mesmo recorte de 2 entregas
    const eligibleForSubset = isScopeEligibleForTarget(derivedScope, "reference_subset", 2);
    expect(eligibleForSubset).toBe(true);

    // 3. Não é elegível para outro recorte com quantidade diferente de entregas (ex: 3 entregas)
    const eligibleForOtherSubset = isScopeEligibleForTarget(derivedScope, "reference_subset", 3);
    expect(eligibleForOtherSubset).toBe(false);
  });

  it("rejeita recorte vazio ou com IDs desconhecidos", () => {
    expect(() => deriveScenarioSubset(baseScenario, [])).toThrow(/O recorte de comparação não pode ser vazio/i);

    expect(() => deriveScenarioSubset(baseScenario, ["del_PT_999"])).toThrow(/inexistente\(s\) no cenário de origem/i);
  });
});
