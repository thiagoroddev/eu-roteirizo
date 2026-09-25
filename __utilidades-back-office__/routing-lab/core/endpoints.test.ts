import { describe, expect, it } from "vitest";
import { deliveryToPhysicalEndpoint, externalCoordinateToPhysicalEndpoint, resolveRouteEndpoints, validateEndpoints } from "./endpoints";
import type { NormalizedDelivery, Scenario, ScenarioEndpoints } from "./types";

const createMockDelivery = (id: string, lat: number, lng: number): NormalizedDelivery => ({
  id,
  pointId: `pt-${id}`,
  coordinate: { lat, lng },
  roadProjection: { position: { lat, lng } },
  estimatedAccessMeters: 5,
  packages: [{ id: `pkg-${id}` }],
  importedSequence: 1,
});

const createMockScenario = (deliveries: NormalizedDelivery[], endpoints: ScenarioEndpoints): Scenario => ({
  id: "test-scenario",
  revision: 1,
  title: "Cenário de Teste",
  importedAt: new Date().toISOString(),
  deliveries,
  importedOrder: deliveries.map((d) => d.id),
  endpoints,
});

describe("endpoints.ts - Validação e Resolução de Extremos", () => {
  const d1 = createMockDelivery("D1", -23.55, -46.63);
  const d2 = createMockDelivery("D2", -23.56, -46.64);
  const d3 = createMockDelivery("D3", -23.57, -46.65);

  describe("validateEndpoints", () => {
    it("valida com sucesso extremos livres (free / free)", () => {
      const endpoints: ScenarioEndpoints = {
        start: { kind: "free" },
        end: { kind: "free" },
      };
      const scenario = createMockScenario([d1, d2], endpoints);
      const res = validateEndpoints(endpoints, scenario);

      expect(res.valid).toBe(true);
      expect(res.errors).toHaveLength(0);
    });

    it("valida com sucesso início e fim fixados em entregas distintas", () => {
      const endpoints: ScenarioEndpoints = {
        start: { kind: "fixedDelivery", deliveryId: "D1" },
        end: { kind: "fixedDelivery", deliveryId: "D2" },
      };
      const scenario = createMockScenario([d1, d2], endpoints);
      const res = validateEndpoints(endpoints, scenario);

      expect(res.valid).toBe(true);
      expect(res.errors).toHaveLength(0);
    });

    it("valida com sucesso início e fim fixados na mesma entrega como circuito circular", () => {
      const endpoints: ScenarioEndpoints = {
        start: { kind: "fixedDelivery", deliveryId: "D1" },
        end: { kind: "fixedDelivery", deliveryId: "D1" },
      };
      const scenario = createMockScenario([d1, d2, d3], endpoints);
      const res = validateEndpoints(endpoints, scenario);

      expect(res.valid).toBe(true);
      expect(res.errors).toHaveLength(0);
    });

    it('rejeita "returnToOrigin" como política de partida', () => {
      const endpoints: ScenarioEndpoints = {
        start: { kind: "returnToOrigin" },
        end: { kind: "free" },
      };
      const scenario = createMockScenario([d1, d2], endpoints);
      const res = validateEndpoints(endpoints, scenario);

      expect(res.valid).toBe(false);
      expect(res.errors[0]).toContain('"returnToOrigin" não é uma política válida para o ponto de partida');
    });

    it("rejeita deliveryId inexistente em fixedDelivery", () => {
      const endpoints: ScenarioEndpoints = {
        start: { kind: "fixedDelivery", deliveryId: "D999" },
        end: { kind: "free" },
      };
      const scenario = createMockScenario([d1, d2], endpoints);
      const res = validateEndpoints(endpoints, scenario);

      expect(res.valid).toBe(false);
      expect(res.errors[0]).toContain("não existe no cenário");
    });

    it("valida coordenadas externas e retorno à origem", () => {
      const endpoints: ScenarioEndpoints = {
        start: {
          kind: "externalCoordinate",
          externalCoordinate: { lat: -23.5, lng: -46.6 },
        },
        end: { kind: "returnToOrigin" },
      };
      const scenario = createMockScenario([d1, d2], endpoints);
      const res = validateEndpoints(endpoints, scenario);

      expect(res.valid).toBe(true);
      expect(res.errors).toHaveLength(0);
    });

    it("rejeita externalCoordinate com valores inválidos ou nulos", () => {
      const endpoints: ScenarioEndpoints = {
        start: {
          kind: "externalCoordinate",
          externalCoordinate: { lat: NaN, lng: -46.6 },
        },
        end: { kind: "free" },
      };
      const scenario = createMockScenario([d1, d2], endpoints);
      const res = validateEndpoints(endpoints, scenario);

      expect(res.valid).toBe(false);
      expect(res.errors[0]).toContain("valores numéricos inválidos");
    });
  });

  describe("resolveRouteEndpoints", () => {
    it("resolve extremos livres para a primeira e última entrega da sequência", () => {
      const endpoints: ScenarioEndpoints = {
        start: { kind: "free" },
        end: { kind: "free" },
      };
      const resolved = resolveRouteEndpoints(endpoints, [d2, d1, d3]);

      expect(resolved.start.deliveryId).toBe("D2");
      expect(resolved.start.isExternal).toBe(false);
      expect(resolved.end.deliveryId).toBe("D3");
      expect(resolved.end.isExternal).toBe(false);
    });

    it("resolve extremos com galpão externo de início e retorno à origem", () => {
      const endpoints: ScenarioEndpoints = {
        start: {
          kind: "externalCoordinate",
          externalCoordinate: { lat: -23.5, lng: -46.6 },
        },
        end: { kind: "returnToOrigin" },
      };
      const resolved = resolveRouteEndpoints(endpoints, [d1, d2]);

      expect(resolved.start.isExternal).toBe(true);
      expect(resolved.start.coordinate).toEqual({ lat: -23.5, lng: -46.6 });
      expect(resolved.end.isExternal).toBe(true);
      expect(resolved.end.coordinate).toEqual({ lat: -23.5, lng: -46.6 });
      expect(resolved.end.id).toContain("return");
    });

    it("resolve retorno à primeira entrega quando o início é livre", () => {
      const endpoints: ScenarioEndpoints = {
        start: { kind: "free" },
        end: { kind: "returnToOrigin" },
      };
      const resolved = resolveRouteEndpoints(endpoints, [d3, d1, d2]);

      expect(resolved.start.deliveryId).toBe("D3");
      expect(resolved.end.deliveryId).toBe("D3");
      expect(resolved.end.coordinate).toEqual(d3.coordinate);
    });

    it("converte entrega e coordenada externa diretamente em extremos físicos", () => {
      const p1 = deliveryToPhysicalEndpoint(d1);
      expect(p1.id).toBe("D1");
      expect(p1.isExternal).toBe(false);
      expect(p1.deliveryId).toBe("D1");

      const pExt = externalCoordinateToPhysicalEndpoint("ext-1", { lat: -23.5, lng: -46.6 }, undefined, "Depósito Central");
      expect(pExt.id).toBe("ext-1");
      expect(pExt.isExternal).toBe(true);
      expect(pExt.label).toBe("Depósito Central");
    });

    it("uma entrega com retorno conta serviço uma única vez", async () => {
      const { evaluateGroupedSolution } = await import("./evaluateGrouped");
      const endpoints: ScenarioEndpoints = {
        start: { kind: "fixedDelivery", deliveryId: "D1" },
        end: { kind: "returnToOrigin" },
      };
      const resolved = resolveRouteEndpoints(endpoints, [d1]);

      expect(resolved.start.deliveryId).toBe("D1");
      expect(resolved.start.isExternal).toBe(false);
      expect(resolved.end.deliveryId).toBe("D1");
      expect(resolved.end.id).toContain("return");

      const mockRoadProvider = {
        findRoute: () => ({
          distanceMeters: 50,
          durationSeconds: 10,
          path: [],
          streetNames: [],
          isConnected: true,
        }),
      };
      const mockWalkingProvider = {
        findWalkingCircuit: () => ({
          distanceMeters: 0,
          durationSeconds: 0,
          path: [],
          segments: [],
          isConnected: true,
          evidence: {
            source: "network" as const,
            category: "network" as const,
            providerId: "mock",
            isNetworkProven: true,
            isCoincident: true,
          },
        }),
        findWalkingSegment: () => ({
          distanceMeters: 0,
          durationSeconds: 0,
          path: [],
          streetNames: [],
          isConnected: true,
          evidence: {
            source: "network" as const,
            category: "network" as const,
            providerId: "mock",
            isNetworkProven: true,
            isCoincident: true,
          },
        }),
      };

      const scenario = createMockScenario([d1], endpoints);
      const stop1 = {
        id: "stop_1",
        anchor: d1.roadProjection,
        deliveryIds: ["D1"],
        packageCount: 1,
        kind: "singleton" as const,
      };

      const evalRes = evaluateGroupedSolution(
        scenario,
        [stop1],
        mockRoadProvider as unknown as Parameters<typeof evaluateGroupedSolution>[2],
        mockWalkingProvider as unknown as Parameters<typeof evaluateGroupedSolution>[3],
        {
          assumptions: {
            baseDeliverySeconds: 60,
            stopOverheadSeconds: 30,
          },
        }
      );

      // Serviço computado EXATAMENTE uma vez (60s), nunca duplicado pelo retorno ao início
      expect(evalRes.metrics.serviceSeconds).toBe(60);
      expect(evalRes.metrics.deliveryCount).toBe(1);
      expect(evalRes.metrics.stopCount).toBe(1);
    });
  });
});
