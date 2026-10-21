import { describe, it, expect } from "vitest";
import { computeRulerBreakdown, DEFAULT_RULER_CALIBRATION } from "./rulerBreakdown";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import type { Coordinate } from "./types";

const createMockRoadGraph = (): RoadGraph => {
  const coords = new Map<number | string, { lat: number; lng: number }>([
    [1, { lat: -22.98, lng: -43.2 }],
    [2, { lat: -22.981, lng: -43.2 }],
  ]);
  const adj = new Map([
    [
      1,
      [
        {
          to: 2,
          weight: 111,
          wayName: "Rua Visconde de Pirajá",
          highway: "primary",
        },
      ],
    ],
    [
      2,
      [
        {
          to: 1,
          weight: 111,
          wayName: "Rua Visconde de Pirajá",
          highway: "primary",
        },
      ],
    ],
  ]);
  return { coords, adj };
};

describe("computeRulerBreakdown", () => {
  it("computes segment breakdown with street name and road class speed", () => {
    const graph = createMockRoadGraph();
    const points: Coordinate[] = [
      { lat: -22.9801, lng: -43.20005 },
      { lat: -22.9808, lng: -43.20005 },
    ];

    const result = computeRulerBreakdown(points, graph);
    expect(result).not.toBeNull();
    expect(result?.segments).toHaveLength(1);

    const seg = result!.segments[0];
    expect(seg.fromLabel).toBe("A");
    expect(seg.toLabel).toBe("B");
    expect(seg.streetName).toBe("Rua Visconde de Pirajá");
    expect(seg.highwayClass).toBe("primary");
    expect(seg.vehicleSpeedKmH).toBe(40);
    expect(seg.distanceMeters).toBeGreaterThan(0);
  });

  it("calculates walk and vehicle drive time per segment and in total", () => {
    // 2 segments: A -> B and B -> C
    const points: Coordinate[] = [
      { lat: -22.98, lng: -43.2 },
      { lat: -22.9809, lng: -43.2 }, // ~100m
      { lat: -22.9818, lng: -43.2 }, // ~100m
    ];

    const result = computeRulerBreakdown(points, null, {
      walkingSpeedMps: 1.0,
      classSpeedsKmH: { residential: 36 }, // 36 km/h = 10 m/s
      stopOverheadSeconds: 30,
    });

    expect(result).not.toBeNull();
    expect(result!.segments).toHaveLength(2);

    const seg1 = result!.segments[0];
    expect(seg1.fromLabel).toBe("A");
    expect(seg1.toLabel).toBe("B");
    expect(seg1.distanceMeters).toBe(100);
    expect(seg1.walkSeconds).toBe(100); // 100m / 1m/s
    expect(seg1.vehicleDriveSeconds).toBe(10); // 100m / 10m/s

    const seg2 = result!.segments[1];
    expect(seg2.fromLabel).toBe("B");
    expect(seg2.toLabel).toBe("C");
    expect(seg2.distanceMeters).toBe(100);
    expect(seg2.walkSeconds).toBe(100);
    expect(seg2.vehicleDriveSeconds).toBe(10);

    expect(result!.totalDistanceMeters).toBe(200);
    expect(result!.totalWalkSeconds).toBe(200);
    expect(result!.totalVehicleDriveSeconds).toBe(20);
  });

  it("includes vehicle stop overhead in total vehicle time", () => {
    const points: Coordinate[] = [
      { lat: -22.98, lng: -43.2 },
      { lat: -22.9809, lng: -43.2 }, // ~100m
    ];

    const result = computeRulerBreakdown(points, null, {
      walkingSpeedMps: 1.0,
      classSpeedsKmH: { residential: 36 }, // 10 m/s -> 10s drive
      stopOverheadSeconds: 30,
    });

    expect(result).not.toBeNull();
    expect(result!.totalVehicleDriveSeconds).toBe(10);
    expect(result!.stopOverheadSeconds).toBe(30);
    expect(result!.totalVehicleSeconds).toBe(40); // 10s drive + 30s stop
  });

  it("evaluates trade-off advantage between walk and vehicle", () => {
    // Caso 1: Trecho muito curto (~20m) -> andar é mais rápido porque veículo paga 30s de parada
    const shortPoints: Coordinate[] = [
      { lat: -22.98, lng: -43.2 },
      { lat: -22.98018, lng: -43.2 }, // ~20m
    ];

    const walkWins = computeRulerBreakdown(shortPoints, null, {
      walkingSpeedMps: 1.0,
      classSpeedsKmH: { residential: 36 }, // 10 m/s -> 2s drive + 30s stop = 32s vs 20s walk
      stopOverheadSeconds: 30,
    });

    expect(walkWins).not.toBeNull();
    expect(walkWins!.advantage).toBe("walk");
    expect(walkWins!.timeDifferenceSeconds).toBe(12); // 32s - 20s = 12s

    // Caso 2: Trecho longo (~500m) -> veículo é mais rápido mesmo com 30s de parada
    const longPoints: Coordinate[] = [
      { lat: -22.98, lng: -43.2 },
      { lat: -22.9845, lng: -43.2 }, // ~500m
    ];

    const vehicleWins = computeRulerBreakdown(longPoints, null, {
      walkingSpeedMps: 1.0,
      classSpeedsKmH: { residential: 36 }, // 10 m/s -> 50s drive + 30s stop = 80s vs 500s walk
      stopOverheadSeconds: 30,
    });

    expect(vehicleWins).not.toBeNull();
    expect(vehicleWins!.advantage).toBe("vehicle");
    expect(vehicleWins!.timeDifferenceSeconds).toBe(420); // 500s - 80s = 420s
  });

  it("falls back gracefully when road graph is null or empty", () => {
    const points: Coordinate[] = [
      { lat: -22.98, lng: -43.2 },
      { lat: -22.9805, lng: -43.2 },
    ];

    // Com roadGraph = null
    const resultNull = computeRulerBreakdown(points, null);
    expect(resultNull).not.toBeNull();
    expect(resultNull!.segments[0].streetName).toBe("Traçado livre");
    expect(resultNull!.segments[0].highwayClass).toBe("residential");
    expect(resultNull!.segments[0].vehicleSpeedKmH).toBe(25);

    // Com roadGraph vazio
    const emptyGraph: RoadGraph = { coords: new Map(), adj: new Map() };
    const resultEmpty = computeRulerBreakdown(points, emptyGraph);
    expect(resultEmpty).not.toBeNull();
    expect(resultEmpty!.segments[0].streetName).toBe("Traçado livre");
    expect(resultEmpty!.segments[0].highwayClass).toBe("residential");

    // Menos de 2 pontos retorna null
    expect(computeRulerBreakdown([], null)).toBeNull();
    expect(computeRulerBreakdown([points[0]], null)).toBeNull();
  });

  it("exports DEFAULT_RULER_CALIBRATION with canonical operational values", () => {
    expect(DEFAULT_RULER_CALIBRATION).toEqual({
      walkingSpeedMps: 1.0,
      stopOverheadSeconds: 30,
      includeReturnToStart: false,
    });
  });

  it("computes walk return to start point A when includeReturnToStart is true", () => {
    // 2 pontos alinhados: A e B distantes ~100m
    const points: Coordinate[] = [
      { lat: -22.98, lng: -43.2 },
      { lat: -22.9809, lng: -43.2 },
    ];

    // Sem retorno:
    const withoutReturn = computeRulerBreakdown(points, null, {
      walkingSpeedMps: 1.0,
      includeReturnToStart: false,
    });
    expect(withoutReturn).not.toBeNull();
    expect(withoutReturn!.includeReturnToStart).toBe(false);
    expect(withoutReturn!.returnDistanceMeters).toBe(0);
    expect(withoutReturn!.returnWalkSeconds).toBe(0);
    expect(withoutReturn!.totalWalkSeconds).toBe(100);

    // Com retorno: volta B -> A = 100m a 1m/s = 100s adicionais
    const withReturn = computeRulerBreakdown(points, null, {
      walkingSpeedMps: 1.0,
      includeReturnToStart: true,
    });
    expect(withReturn).not.toBeNull();
    expect(withReturn!.includeReturnToStart).toBe(true);
    expect(withReturn!.returnDistanceMeters).toBe(100);
    expect(withReturn!.returnWalkSeconds).toBe(100);
    expect(withReturn!.totalWalkSeconds).toBe(200); // 100s ida + 100s volta
    expect(withReturn!.totalDistanceMeters).toBe(100); // distância medida do percurso
  });

  it("calibrates walk speed and stop overhead dynamically", () => {
    const points: Coordinate[] = [
      { lat: -22.98, lng: -43.2 },
      { lat: -22.9809, lng: -43.2 }, // 100m
    ];

    // A 2.0 m/s (caminhada rápida/trote), 100m leva 50s
    // Com stopOverhead de 60s, veículo leva 10s deslocamento + 60s parada = 70s
    const calibrated = computeRulerBreakdown(points, null, {
      walkingSpeedMps: 2.0,
      stopOverheadSeconds: 60,
      classSpeedsKmH: { residential: 36 }, // 10 m/s
    });

    expect(calibrated).not.toBeNull();
    expect(calibrated!.totalWalkSeconds).toBe(50);
    expect(calibrated!.stopOverheadSeconds).toBe(60);
    expect(calibrated!.totalVehicleSeconds).toBe(70);
    expect(calibrated!.advantage).toBe("walk");
    expect(calibrated!.timeDifferenceSeconds).toBe(20); // 70s - 50s
  });

  it("supports custom point labels such as delivery sequence numbers (#1, #2...)", () => {
    const points: Coordinate[] = [
      { lat: -22.98, lng: -43.2 },
      { lat: -22.9809, lng: -43.2 },
      { lat: -22.9818, lng: -43.2 },
    ];

    const breakdown = computeRulerBreakdown(points, null, {
      pointLabels: ["#1", "#2", "#3"],
    });

    expect(breakdown).not.toBeNull();
    expect(breakdown!.segments).toHaveLength(2);
    expect(breakdown!.segments[0].fromLabel).toBe("#1");
    expect(breakdown!.segments[0].toLabel).toBe("#2");
    expect(breakdown!.segments[1].fromLabel).toBe("#2");
    expect(breakdown!.segments[1].toLabel).toBe("#3");
  });
});
