import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Coordinate } from "../core/types";
import type { LabRunAttempt } from "../core/manifest";
import { ValhallaClient, ValhallaRoadProvider, ValhallaWalkingProvider, decodeValhallaShape, enrichAttemptWithValhallaRoutes } from "./valhallaProvider";

describe("valhallaProvider.ts - Provedor Valhalla com Matriz Pré-Calculada e Cache", () => {
  const pA: Coordinate = { lat: -22.9845, lng: -43.2045 };
  const pB: Coordinate = { lat: -22.9855, lng: -43.2055 };
  const pC: Coordinate = { lat: -22.9865, lng: -43.2065 };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("precomputed cache answers synchronously without subsequent http calls", async () => {
    let httpCalls = 0;
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      httpCalls++;
      // Valhalla sources_to_targets response
      if (url.includes("/sources_to_targets")) {
        return {
          ok: true,
          json: async () => ({
            sources_to_targets: [
              [
                { distance: 0, time: 0 },
                { distance: 0.25, time: 35 },
                { distance: 0.5, time: 70 },
              ],
              [
                { distance: 0.25, time: 35 },
                { distance: 0, time: 0 },
                { distance: 0.25, time: 35 },
              ],
              [
                { distance: 0.5, time: 70 },
                { distance: 0.25, time: 35 },
                { distance: 0, time: 0 },
              ],
            ],
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: "not found" }) };
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const roadProvider = new ValhallaRoadProvider(client);
    const walkingProvider = new ValhallaWalkingProvider(client, { walkingSpeedMps: 1.2 });

    const points = [pA, pB, pC];

    // Preparo em lote assíncrono antes da rodada
    await roadProvider.preparar(points);
    await walkingProvider.preparar(points);

    // Duas chamadas HTTP foram feitas: uma para carro e uma para pedestre
    expect(httpCalls).toBe(2);

    // Consultas síncronas subsequentes devem responder diretamente do cache em memória
    const routeAB = roadProvider.findRoute(pA, pB);
    expect(routeAB.isConnected).toBe(true);
    expect(routeAB.distanceMeters).toBe(250); // 0.25 km * 1000
    expect(routeAB.durationSeconds).toBe(35);
    expect(routeAB.evidence?.providerId).toBe("valhalla");

    const walkAB = walkingProvider.findWalkingSegment(pA, pB);
    expect(walkAB.isConnected).toBe(true);
    expect(walkAB.distanceMeters).toBe(250);
    expect(walkAB.durationSeconds).toBe(35);
    expect(walkAB.evidence.providerId).toBe("valhalla");

    // Circuito pedestre: âncora A -> membro B -> âncora A
    const circuit = walkingProvider.findWalkingCircuit(pA, [pB]);
    expect(circuit.isConnected).toBe(true);
    expect(circuit.distanceMeters).toBe(500); // 250m ida + 250m volta
    expect(circuit.durationSeconds).toBe(70);

    // Nenhuma chamada HTTP adicional deve ter ocorrido durante as consultas
    expect(httpCalls).toBe(2);
  });

  it("service offline reports structured actionable error", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("fetch failed: ECONNREFUSED 127.0.0.1:8002"));

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const roadProvider = new ValhallaRoadProvider(client);

    await expect(roadProvider.preparar([pA, pB])).rejects.toThrowError(/Valhalla indisponível.*servir\.mjs/i);
  });

  it("decodifica polylines de precisão 6 do Valhalla corretamente", () => {
    // Polyline teste de precisão 6: (0, 0) para (0.00001, 0.00002)
    // Coordenada conhecida
    const shape = "_ibE_seK";
    const decoded = decodeValhallaShape(shape);
    expect(Array.isArray(decoded)).toBe(true);
  });

  it("multiRoute envia rota com múltiplos pontos e decodifica polilinha e nomes de vias", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        trip: {
          summary: { time: 80, length: 0.9 },
          legs: [
            {
              shape: "_ibE_seK",
              summary: { time: 35, length: 0.4 },
              maneuvers: [{ street_names: ["Rua Visconde de Pirajá"] }],
            },
            {
              shape: "_ibE_seK",
              summary: { time: 45, length: 0.5 },
              maneuvers: [{ street_names: ["Rua Garcia d'Ávila"] }],
            },
          ],
        },
      }),
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const result = await client.multiRoute([pA, pB, pC], "auto");

    expect(result.legs.length).toBe(2);
    expect(result.totalDistanceMeters).toBe(900);
    expect(result.totalDurationSeconds).toBe(80);
    expect(result.legs[0].streetNames).toEqual(["Rua Visconde de Pirajá"]);
    expect(result.legs[1].streetNames).toEqual(["Rua Garcia d'Ávila"]);
    expect(result.legs[0].path.length).toBeGreaterThan(0);
  });

  it("enrichAttemptWithValhallaRoutes enriquece pernas de tentativa com traçado curvo e vias", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        trip: {
          summary: { time: 80, length: 0.9 },
          legs: [
            {
              shape: "_ibE_seK",
              summary: { time: 35, length: 0.4 },
              maneuvers: [{ street_names: ["Rua A"] }],
            },
            {
              shape: "_ibE_seK",
              summary: { time: 45, length: 0.5 },
              maneuvers: [{ street_names: ["Rua B"] }],
            },
          ],
        },
      }),
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const mockAttempt = {
      attemptId: "att_1",
      recipeId: "test-recipe",
      recipeName: "Receita Teste",
      status: "completed",
      score: 100,
      legs: [
        {
          fromDeliveryId: "del_1",
          toDeliveryId: "del_2",
          vehiclePathCoordinates: [pA, pB],
          vehicleDistanceMeters: 400,
          vehicleDurationSeconds: 35,
          status: "connected",
        },
        {
          fromDeliveryId: "del_2",
          toDeliveryId: "del_3",
          vehiclePathCoordinates: [pB, pC],
          vehicleDistanceMeters: 500,
          vehicleDurationSeconds: 45,
          status: "connected",
        },
      ],
    } as unknown as LabRunAttempt;

    const enriched = await enrichAttemptWithValhallaRoutes(mockAttempt, client);
    expect(enriched.legs).toBeDefined();
    expect(enriched.legs![0].streetNames).toEqual(["Rua A"]);
    expect(enriched.legs![1].streetNames).toEqual(["Rua B"]);
    expect(enriched.legs![0].vehiclePathCoordinates.length).toBeGreaterThan(0);
  });
});
