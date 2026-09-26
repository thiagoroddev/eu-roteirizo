import { afterEach, describe, expect, it } from "vitest";
import { checkMetricOverlap, getAllMetricDescriptors, getMetricDescriptor, isMetricRegistered, registerCustomMetricDescriptor, resetMetricCatalog, type MetricDescriptor } from "./metrics";

describe("formulas/metrics.ts - Catálogo Técnico de Métricas", () => {
  afterEach(() => {
    resetMetricCatalog();
  });

  it("contém todas as métricas canônicas com suas unidades e classificações corretas", () => {
    const descriptors = getAllMetricDescriptors();
    expect(descriptors.length).toBeGreaterThanOrEqual(11);

    const vehicleDist = getMetricDescriptor("vehicleDistanceMeters");
    expect(vehicleDist).toBeDefined();
    expect(vehicleDist?.unit).toBe("meters");
    expect(vehicleDist?.kind).toBe("component");

    const travelSec = getMetricDescriptor("vehicleTravelSeconds");
    expect(travelSec).toBeDefined();
    expect(travelSec?.unit).toBe("seconds");
    expect(travelSec?.kind).toBe("component");
    expect(travelSec?.partOfAggregate).toBe("totalModeledTimeSeconds");

    const totalTime = getMetricDescriptor("totalModeledTimeSeconds");
    expect(totalTime).toBeDefined();
    expect(totalTime?.unit).toBe("seconds");
    expect(totalTime?.kind).toBe("aggregate");
    expect(totalTime?.aggregatedFrom).toContain("vehicleTravelSeconds");
    expect(totalTime?.aggregatedFrom).toContain("walkingSeconds");
  });

  it("detecta sobreposição de agregados e componentes elementares", () => {
    // Sobreposição explícita: tempo total agregado + tempo de condução componente
    const overlap1 = checkMetricOverlap(["totalModeledTimeSeconds", "vehicleTravelSeconds"]);
    expect(overlap1.hasOverlap).toBe(true);
    expect(overlap1.overlappingPairs).toEqual([["totalModeledTimeSeconds", "vehicleTravelSeconds"]]);

    // Sem sobreposição: apenas componentes independentes
    const clean = checkMetricOverlap(["vehicleDistanceMeters", "stopCount"]);
    expect(clean.hasOverlap).toBe(false);
    expect(clean.overlappingPairs).toHaveLength(0);

    // Sobreposição de caminhada: totalWalkMeters + walkStreetMeters
    const overlapWalk = checkMetricOverlap(["totalWalkMeters", "walkStreetMeters"]);
    expect(overlapWalk.hasOverlap).toBe(true);
    expect(overlapWalk.overlappingPairs).toEqual([["totalWalkMeters", "walkStreetMeters"]]);
  });

  it("métrica registrada é avaliada sem whitelist por receita", () => {
    const customMetricId = "customTrafficDelaySeconds";
    expect(isMetricRegistered(customMetricId)).toBe(false);

    const customDesc: MetricDescriptor = {
      id: customMetricId,
      name: "Atraso de Tráfego Sintético",
      description: "Tempo adicional decorrente de congestionamentos simulados.",
      unit: "seconds",
      kind: "component",
      scope: "solution",
      partOfAggregate: "totalModeledTimeSeconds",
    };

    registerCustomMetricDescriptor(customDesc);

    expect(isMetricRegistered(customMetricId)).toBe(true);
    const retrieved = getMetricDescriptor(customMetricId);
    expect(retrieved).toBeDefined();
    expect(retrieved?.name).toBe("Atraso de Tráfego Sintético");
    expect(retrieved?.unit).toBe("seconds");

    // Tentativa de registro duplicado deve disparar erro
    expect(() => registerCustomMetricDescriptor(customDesc)).toThrow(/já está registrada/);
  });
});
