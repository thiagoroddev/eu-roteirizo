import { describe, expect, it, vi } from "vitest";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import { buildDirectedDistanceMatrix } from "../providers/matrix";
import { evaluateRoute } from "./evaluate";
import type { NormalizedDelivery, Scenario, ScenarioEndpoints } from "./types";

const createMockDelivery = (id: string, lat: number, lng: number, packagesCount = 1): NormalizedDelivery => ({
  id,
  pointId: `pt-${id}`,
  coordinate: { lat, lng },
  roadProjection: { position: { lat, lng } },
  estimatedAccessMeters: 12,
  packages: Array.from({ length: packagesCount }, (_, i) => ({ id: `${id}-pkg-${i}` })),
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

describe("evaluate.ts - Avaliador Independente de Rotas", () => {
  const d1 = createMockDelivery("D1", -23.55, -46.63, 2);
  const d2 = createMockDelivery("D2", -23.551, -46.63, 1);
  const d3 = createMockDelivery("D3", -23.552, -46.63, 3);
  const scenario = createMockScenario([d1, d2, d3]);

  const mockProvider: RoadRoutingProvider = {
    findRoute: vi.fn((from, to) => {
      // 100 metros e 10 segundos para cada salto
      return {
        distanceMeters: 100,
        durationSeconds: 10,
        path: [from, to],
        streetNames: ["Rua Padrão"],
        isConnected: true,
      };
    }),
  };

  it("avalia rota livre (free / free) sem duplicidade de tempos de serviço ou extremos", () => {
    const res = evaluateRoute(scenario, ["D1", "D2", "D3"], mockProvider, {
      serviceSecondsPerDelivery: 60,
      stopOverheadSecondsPerStop: 30,
      walkSpeedMetersPerSec: 1.2,
    });

    expect(res.integrity.isValid).toBe(true);
    expect(res.sequence).toEqual(["D1", "D2", "D3"]);

    // Extremos livres com 3 entregas geram exatamente 2 pernas: D1->D2 e D2->D3
    expect(res.legs).toHaveLength(2);
    expect(res.legs[0].fromDeliveryId).toBe("D1");
    expect(res.legs[0].toDeliveryId).toBe("D2");
    expect(res.legs[1].fromDeliveryId).toBe("D2");
    expect(res.legs[1].toDeliveryId).toBe("D3");

    // Métricas
    expect(res.metrics.deliveryCount).toBe(3);
    expect(res.metrics.stopCount).toBe(3);
    expect(res.metrics.packageCount).toBe(6); // 2 + 1 + 3
    expect(res.metrics.vehicleDistanceMeters).toBe(200); // 100 + 100
    expect(res.metrics.vehicleTravelSeconds).toBe(20); // 10 + 10

    // Caminhada: 3 entregas * 12 metros = 36 metros. Tempo = 36 / 1.2 = 30 segundos
    expect(res.metrics.estimatedAccessMeters).toBe(36);
    expect(res.metrics.walkingSeconds).toBe(30);

    // Serviço: 3 * 60 = 180s
    expect(res.metrics.serviceSeconds).toBe(180);
    // Overhead de parada: 3 * 30 = 90s
    expect(res.metrics.stopOverheadSeconds).toBe(90);

    // Total: 20s viagem + 30s caminhada + 180s servico + 90s overhead = 320 segundos
    expect(res.metrics.totalModeledTimeSeconds).toBe(320);
  });

  it("avalia circuito fechado com retorno à origem (returnToOrigin)", () => {
    const endpoints: ScenarioEndpoints = {
      start: { kind: "free" },
      end: { kind: "returnToOrigin" },
    };
    const closedScenario = createMockScenario([d1, d2, d3], endpoints);

    const res = evaluateRoute(closedScenario, ["D1", "D2", "D3"], mockProvider);

    // Deve conter 3 pernas: D1->D2, D2->D3 e D3->retorno (mesma posição de D1)
    expect(res.legs).toHaveLength(3);
    expect(res.legs[0].fromDeliveryId).toBe("D1");
    expect(res.legs[0].toDeliveryId).toBe("D2");
    expect(res.legs[1].fromDeliveryId).toBe("D2");
    expect(res.legs[1].toDeliveryId).toBe("D3");
    expect(res.legs[2].fromDeliveryId).toBe("D3");
    expect(res.legs[2].toDeliveryId).toBe(null); // perna de retorno ao depósito/origem

    expect(res.metrics.vehicleDistanceMeters).toBe(300);
    expect(res.metrics.vehicleTravelSeconds).toBe(30);
  });

  it("avalia percurso partindo de base externa e chegando em destino externo", () => {
    const endpoints: ScenarioEndpoints = {
      start: {
        kind: "externalCoordinate",
        externalCoordinate: { lat: -23.54, lng: -46.62 },
      },
      end: {
        kind: "externalCoordinate",
        externalCoordinate: { lat: -23.56, lng: -46.64 },
      },
    };
    const externalScenario = createMockScenario([d1, d2], endpoints);

    const res = evaluateRoute(externalScenario, ["D1", "D2"], mockProvider);

    // Pernas: base->D1, D1->D2, D2->destino (3 pernas)
    expect(res.legs).toHaveLength(3);
    expect(res.legs[0].fromDeliveryId).toBe(null);
    expect(res.legs[0].toDeliveryId).toBe("D1");
    expect(res.legs[1].fromDeliveryId).toBe("D1");
    expect(res.legs[1].toDeliveryId).toBe("D2");
    expect(res.legs[2].fromDeliveryId).toBe("D2");
    expect(res.legs[2].toDeliveryId).toBe(null);
  });

  it("avalia com sucesso consumindo uma DirectedDistanceMatrix", () => {
    const matrix = buildDirectedDistanceMatrix(
      [
        { id: "D1", coordinate: d1.coordinate },
        { id: "D2", coordinate: d2.coordinate },
        { id: "D3", coordinate: d3.coordinate },
      ],
      mockProvider
    );

    const res = evaluateRoute(scenario, ["D1", "D2", "D3"], matrix);

    expect(res.integrity.isValid).toBe(true);
    expect(res.metrics.vehicleDistanceMeters).toBe(200);
  });

  it("sinaliza distância infinita e invalida rota quando há perna sem malha (missing)", () => {
    const providerWithHole: RoadRoutingProvider = {
      findRoute: vi.fn((from, to) => {
        // Perna D2 -> D3 desconectada
        if (from.lat === d2.coordinate.lat && to.lat === d3.coordinate.lat) {
          return {
            distanceMeters: Infinity,
            durationSeconds: Infinity,
            path: [],
            streetNames: [],
            isConnected: false,
          };
        }
        return {
          distanceMeters: 80,
          durationSeconds: 8,
          path: [from, to],
          streetNames: [],
          isConnected: true,
        };
      }),
    };

    const res = evaluateRoute(scenario, ["D1", "D2", "D3"], providerWithHole);

    expect(res.integrity.isValid).toBe(false);
    expect(res.legs[1].status).toBe("missing");
    expect(res.metrics.vehicleDistanceMeters).toBe(Infinity);
    expect(res.metrics.vehicleTravelSeconds).toBe(Infinity);
    expect(res.metrics.totalModeledTimeSeconds).toBe(Infinity);
  });

  it("calcula atendimento detalhado e overhead por parada quando assumptions personalizadas são fornecidas", () => {
    // D1: 2 pacotes, D2: 1 pacote, D3: 3 pacotes.
    // Com app_profile e base 100s + extra 20s:
    // D1: 100 + 1*20 = 120s
    // D2: 100 + 0*20 = 100s
    // D3: 100 + 2*20 = 140s
    // Total serviço = 360s
    // Overhead = 3 paradas * 45s = 135s
    const res = evaluateRoute(scenario, ["D1", "D2", "D3"], mockProvider, {
      assumptions: {
        serviceTimeModel: "app_profile",
        baseDeliverySeconds: 100,
        additionalPackageSeconds: 20,
        stopOverheadSeconds: 45,
      },
    });

    expect(res.integrity.isValid).toBe(true);
    expect(res.metrics.serviceSeconds).toBe(360);
    expect(res.metrics.stopOverheadSeconds).toBe(135);
  });
});
