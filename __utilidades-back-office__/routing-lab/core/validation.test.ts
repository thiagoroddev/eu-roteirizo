import { describe, expect, it } from "vitest";
import type { NormalizedDelivery, RouteLeg, Scenario, ScenarioEndpoints } from "./types";
import { validateRouteIntegrity } from "./validation";

const createMockDelivery = (id: string): NormalizedDelivery => ({
  id,
  pointId: `pt-${id}`,
  coordinate: { lat: -23.55, lng: -46.63 },
  roadProjection: { position: { lat: -23.55, lng: -46.63 } },
  estimatedAccessMeters: 5,
  packages: [{ id: `pkg-${id}` }],
  importedSequence: 1,
});

const createMockScenario = (deliveries: NormalizedDelivery[], endpoints?: ScenarioEndpoints): Scenario => ({
  id: "test-scenario",
  revision: 1,
  title: "Cenário de Teste",
  importedAt: new Date().toISOString(),
  deliveries,
  importedOrder: deliveries.map((d) => d.id),
  endpoints: endpoints ?? {
    start: { kind: "free" },
    end: { kind: "free" },
  },
});

describe("validation.ts - Validação de Integridade da Rota", () => {
  const d1 = createMockDelivery("D1");
  const d2 = createMockDelivery("D2");
  const d3 = createMockDelivery("D3");
  const scenario = createMockScenario([d1, d2, d3]);

  it("aprova rota com cobertura exata e sem pernas faltantes", () => {
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3"]);

    expect(res.isValid).toBe(true);
    expect(res.validity).toBe("valid");
    expect(res.errors).toHaveLength(0);
    expect(res.missingDeliveries).toHaveLength(0);
    expect(res.duplicateDeliveries).toHaveLength(0);
  });

  it("rejeita rota com entregas omitidas/órfãs e classifica como incomplete", () => {
    const res = validateRouteIntegrity(scenario, ["D1", "D3"]);

    expect(res.isValid).toBe(false);
    expect(res.validity).toBe("incomplete");
    expect(res.missingDeliveries).toEqual(["D2"]);
    expect(res.errors[0]).toContain("A rota omitiu entregas obrigatórias do cenário: D2");
  });

  it("rejeita rota com entregas duplicadas e classifica como invalid", () => {
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D2", "D3"]);

    expect(res.isValid).toBe(false);
    expect(res.validity).toBe("invalid");
    expect(res.duplicateDeliveries).toEqual(["D2"]);
    expect(res.errors[0]).toContain("A rota contém entregas duplicadas: D2");
  });

  it("rejeita rota contendo entregas estranhas não pertencentes ao cenário", () => {
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3", "DX_EXTRA"]);

    expect(res.isValid).toBe(false);
    expect(res.validity).toBe("invalid");
    expect(res.unknownDeliveries).toEqual(["DX_EXTRA"]);
    expect(res.errors[0]).toContain("fora do cenário: DX_EXTRA");
  });

  it("valida conformidade de entrega fixa no início", () => {
    const endpoints: ScenarioEndpoints = {
      start: { kind: "fixedDelivery", deliveryId: "D2" },
      end: { kind: "free" },
    };
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3"], endpoints);

    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.includes('não iniciou na entrega fixa configurada "D2"'))).toBe(true);
  });

  it("valida conformidade de entrega fixa no término", () => {
    const endpoints: ScenarioEndpoints = {
      start: { kind: "free" },
      end: { kind: "fixedDelivery", deliveryId: "D2" },
    };
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3"], endpoints);

    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.includes('não terminou na entrega fixa configurada "D2"'))).toBe(true);
  });

  it("detecta pernas viárias com status missing ou distância infinita", () => {
    const brokenLeg: RouteLeg = {
      fromDeliveryId: "D1",
      toDeliveryId: "D2",
      vehiclePathCoordinates: [],
      vehicleDistanceMeters: Infinity,
      vehicleDurationSeconds: Infinity,
      walkDistanceMeters: 0,
      status: "missing",
      streetNames: [],
    };

    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3"], undefined, [brokenLeg]);

    expect(res.isValid).toBe(false);
    expect(res.missingLegs).toHaveLength(1);
    expect(res.missingLegs[0]).toEqual({ fromDeliveryId: "D1", toDeliveryId: "D2" });
    expect(res.errors.some((e) => e.includes('Perna desconectada ou inválida entre "D1" e "D2"'))).toBe(true);
  });
});
