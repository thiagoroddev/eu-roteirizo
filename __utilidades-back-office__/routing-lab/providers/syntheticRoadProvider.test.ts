import { describe, expect, it } from "vitest";
import { SyntheticRoadProvider } from "./syntheticRoadProvider";

describe("SyntheticRoadProvider", () => {
  it("retorna distância e duração zero para pontos idênticos", () => {
    const provider = new SyntheticRoadProvider();
    const coord = { lat: -22.965, lng: -43.185 };

    const result = provider.findRoute(coord, coord);

    expect(result.isConnected).toBe(true);
    expect(result.distanceMeters).toBe(0);
    expect(result.durationSeconds).toBe(0);
    expect(result.path).toHaveLength(1);
  });

  it("calcula distância de haversine com fator de desvio urbano para pontos distintos", () => {
    const provider = new SyntheticRoadProvider({ detourFactor: 1.25, vehicleSpeedKmH: 36 }); // 36 km/h = 10 m/s
    const from = { lat: -22.965, lng: -43.185 };
    const to = { lat: -22.975, lng: -43.185 }; // ~1111 metros ao sul

    const result = provider.findRoute(from, to);

    expect(result.isConnected).toBe(true);
    expect(result.distanceMeters).toBeGreaterThan(1100);
    expect(result.distanceMeters).toBeLessThan(1500);
    expect(result.durationSeconds).toBe(Math.round(result.distanceMeters / 10));
    expect(result.path).toEqual([from, to]);
    expect(result.streetNames).toHaveLength(1);
  });
});
