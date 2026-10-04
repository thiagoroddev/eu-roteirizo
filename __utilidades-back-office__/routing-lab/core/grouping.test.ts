import { describe, expect, it } from "vitest";
import { createDefaultGroupingConfig, createSingletonStops, validateGroupingPartition } from "./grouping";
import type { NormalizedDelivery, Scenario } from "./types";

const makeDelivery = (id: string, lat: number, lng: number, pkgCount = 1): NormalizedDelivery => ({
  id: `del_${id}`,
  pointId: id,
  coordinate: { lat, lng },
  roadProjection: { position: { lat, lng } },
  estimatedAccessMeters: 5,
  packages: Array.from({ length: pkgCount }, (_, i) => ({ id: `pkg_${id}_${i + 1}` })),
  importedSequence: 1,
});

describe("core/grouping.ts - Contratos e Invariantes de Agrupamento", () => {
  it("raio e caminhada são configuração e não identidade da entrega", () => {
    const delivery = makeDelivery("p1", -22.95, -43.18, 2);

    const configA = createDefaultGroupingConfig({
      maxWalkingRadiusMeters: 80,
      enabled: true,
    });

    const configB = createDefaultGroupingConfig({
      maxWalkingRadiusMeters: 200,
      enabled: false,
    });

    // A configuração do estágio de agrupamento altera parâmetros de busca e clustering
    expect(configA.maxWalkingRadiusMeters).toBe(80);
    expect(configB.maxWalkingRadiusMeters).toBe(200);

    // No entanto, a identidade intrínseca da entrega permanece imutável e desacoplada
    expect(delivery.id).toBe("del_p1");
    expect(delivery.pointId).toBe("p1");
    expect(delivery.coordinate).toEqual({ lat: -22.95, lng: -43.18 });
    expect(delivery.packages).toHaveLength(2);
  });

  it("cria paradas singletons preservando IDs, âncoras e pacotes", () => {
    const d1 = makeDelivery("p1", -22.95, -43.18, 2);
    const d2 = makeDelivery("p2", -22.96, -43.19, 1);

    const singletons = createSingletonStops([d1, d2]);

    expect(singletons).toHaveLength(2);
    expect(singletons[0].id).toBe("stop_p1");
    expect(singletons[0].kind).toBe("singleton");
    expect(singletons[0].deliveryIds).toEqual(["del_p1"]);
    expect(singletons[0].packageCount).toBe(2);
    expect(singletons[0].anchor.position).toEqual({ lat: -22.95, lng: -43.18 });

    expect(singletons[1].id).toBe("stop_p2");
    expect(singletons[1].deliveryIds).toEqual(["del_p2"]);
    expect(singletons[1].packageCount).toBe(1);
  });

  it("valida partição completa e acusa entregas não cobertas ou duplicadas", () => {
    const d1 = makeDelivery("p1", -22.95, -43.18, 1);
    const d2 = makeDelivery("p2", -22.96, -43.19, 2);
    const d3 = makeDelivery("p3", -22.97, -43.2, 1);

    const scenario: Scenario = {
      id: "scen_test",
      revision: 1,
      title: "Cenário de Teste",
      importedAt: "2026-09-24T00:00:00.000Z",
      deliveries: [d1, d2, d3],
      importedOrder: [d1.id, d2.id, d3.id],
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
    };

    // Partição completa válida
    const stopsValid = createSingletonStops([d1, d2, d3]);
    const resValid = validateGroupingPartition(scenario, stopsValid);
    expect(resValid.isValid).toBe(true);
    expect(resValid.isComplete).toBe(true);
    expect(resValid.missingDeliveryIds).toEqual([]);
    expect(resValid.totalPackagesExpected).toBe(4);
    expect(resValid.totalPackagesInStops).toBe(4);

    // Partição parcial (faltou d3)
    const stopsPartial = createSingletonStops([d1, d2]);
    const resPartial = validateGroupingPartition(scenario, stopsPartial);
    expect(resPartial.isValid).toBe(true);
    expect(resPartial.isComplete).toBe(false);
    expect(resPartial.missingDeliveryIds).toEqual(["del_p3"]);

    // Paradas com entrega sobreposta/duplicada
    const stopsDuplicate = [
      {
        id: "stop_group_1",
        anchor: d1.roadProjection,
        deliveryIds: ["del_p1", "del_p2"],
        packageCount: 3,
        kind: "grouped" as const,
      },
      {
        id: "stop_group_2",
        anchor: d2.roadProjection,
        deliveryIds: ["del_p2", "del_p3"], // del_p2 repetido!
        packageCount: 3,
        kind: "grouped" as const,
      },
    ];
    const resDup = validateGroupingPartition(scenario, stopsDuplicate);
    expect(resDup.isValid).toBe(false);
    expect(resDup.duplicateDeliveryIds).toEqual(["del_p2"]);
    expect(resDup.errors[0]).toContain("Entregas sobrepostas em múltiplas paradas");
  });

  it("valores fora dos presets permanecem efetivos", () => {
    // Valores arbitrários fora dos presets típicos (ex: 150m, 300m, etc.)
    const customConfig = createDefaultGroupingConfig({
      searchRadiusMeters: 42,
      maxWalkFromStopMeters: 85,
      maxLoopStreetMeters: 220,
      maxTotalWalkMeters: 285,
      maxDeliveriesPerStop: 7,
      maxPackagesPerStop: 14,
      strategy: "pre-routing",
      walkingSpeedMetersPerSecond: 1.25,
    });

    expect(customConfig.searchRadiusMeters).toBe(42);
    expect(customConfig.maxWalkingRadiusMeters).toBe(42);
    expect(customConfig.maxWalkFromStopMeters).toBe(85);
    expect(customConfig.maxLoopStreetMeters).toBe(220);
    expect(customConfig.maxTotalWalkMeters).toBe(285);
    expect(customConfig.maxDeliveriesPerStop).toBe(7);
    expect(customConfig.maxPackagesPerStop).toBe(14);
    expect(customConfig.strategy).toBe("pre-routing");
    expect(customConfig.walkingSpeedMetersPerSecond).toBe(1.25);
  });
});

describe("core/grouping.ts - limites do card aplicados (TASK-BG-038)", () => {
  it("preenche os limites que o card mostra quando nao foram editados", () => {
    const config = createDefaultGroupingConfig({ enabled: true });
    expect(config.maxWalkFromStopMeters).toBe(60);
    expect(config.maxLoopStreetMeters).toBe(120);
  });

  it("preserva o valor editado no card", () => {
    const config = createDefaultGroupingConfig({ enabled: true, maxWalkFromStopMeters: 45, maxLoopStreetMeters: 300 });
    expect(config.maxWalkFromStopMeters).toBe(45);
    expect(config.maxLoopStreetMeters).toBe(300);
  });
});
