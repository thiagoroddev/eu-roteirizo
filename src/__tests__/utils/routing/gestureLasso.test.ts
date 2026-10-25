import { describe, it, expect } from "vitest";
import { isPointInPolygon, simplifyLassoPolygon, isLassoClosed, clusterLassoPoints, type ScreenPoint } from "../../../utils/routing/gestureLasso";
import type { DeliveryPoint, LatLng } from "../../../types/routing";

describe("gestureLasso · isPointInPolygon (Ray-Casting puro)", () => {
  // Quadrado unitário em volta da origem: (-1,-1) até (1,1)
  const square: LatLng[] = [
    { lat: -1, lng: -1 },
    { lat: 1, lng: -1 },
    { lat: 1, lng: 1 },
    { lat: -1, lng: 1 },
  ];

  it("identifica ponto estritamente interno", () => {
    expect(isPointInPolygon({ lat: 0, lng: 0 }, square)).toBe(true);
    expect(isPointInPolygon({ lat: 0.5, lng: -0.5 }, square)).toBe(true);
  });

  it("identifica ponto estritamente externo", () => {
    expect(isPointInPolygon({ lat: 2, lng: 0 }, square)).toBe(false);
    expect(isPointInPolygon({ lat: 0, lng: -2 }, square)).toBe(false);
    expect(isPointInPolygon({ lat: 5, lng: 5 }, square)).toBe(false);
  });

  it("funciona com polígono côncavo (formato em L)", () => {
    // Formato L:
    // (0,2) -- (1,2)
    //   |        |
    // (0,0) -- (2,0) -- (2,1) -- (1,1)
    const lShape: LatLng[] = [
      { lat: 0, lng: 0 },
      { lat: 2, lng: 0 },
      { lat: 2, lng: 1 },
      { lat: 1, lng: 1 },
      { lat: 1, lng: 2 },
      { lat: 0, lng: 2 },
    ];

    // Dentro do braço vertical
    expect(isPointInPolygon({ lat: 0.5, lng: 1.5 }, lShape)).toBe(true);
    // Dentro do braço horizontal
    expect(isPointInPolygon({ lat: 1.5, lng: 0.5 }, lShape)).toBe(true);
    // Na reentrância do L (externo)
    expect(isPointInPolygon({ lat: 1.5, lng: 1.5 }, lShape)).toBe(false);
  });

  it("retorna false para polígono vazio ou com menos de 3 vértices", () => {
    expect(isPointInPolygon({ lat: 0, lng: 0 }, [])).toBe(false);
    expect(isPointInPolygon({ lat: 0, lng: 0 }, [{ lat: 1, lng: 1 }])).toBe(false);
    expect(
      isPointInPolygon({ lat: 0, lng: 0 }, [
        { lat: 1, lng: 1 },
        { lat: 2, lng: 2 },
      ])
    ).toBe(false);
  });
});

describe("gestureLasso · simplifyLassoPolygon & isLassoClosed", () => {
  it("simplifica pontos adjacentes muito próximos pela tolerância em pixels", () => {
    const rawPoints: ScreenPoint[] = [
      { x: 10, y: 10 },
      { x: 11, y: 11 }, // Distância ~1.4px < 4px -> deve descartar
      { x: 12, y: 10 }, // Distância ~1.4px < 4px -> deve descartar
      { x: 25, y: 25 }, // Distância ~18px > 4px -> deve manter
      { x: 26, y: 25 }, // Descarta
      { x: 50, y: 50 }, // Mantém
    ];

    const simplified = simplifyLassoPolygon(rawPoints, 4);
    expect(simplified).toHaveLength(3);
    expect(simplified[0]).toEqual({ x: 10, y: 10 });
    expect(simplified[1]).toEqual({ x: 25, y: 25 });
    expect(simplified[2]).toEqual({ x: 50, y: 50 });
  });

  it("detecta fechamento de laço quando a ponta final fica dentro do limiar do início", () => {
    const closedPoints: ScreenPoint[] = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 200, y: 200 },
      { x: 100, y: 200 },
      { x: 110, y: 105 }, // Distância até (100,100) = sqrt(10^2 + 5^2) ≈ 11.18px <= 40px
    ];

    expect(isLassoClosed(closedPoints, 40)).toBe(true);
  });

  it("rejeita fechamento se a ponta final estiver longe do início", () => {
    const openPoints: ScreenPoint[] = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 200, y: 200 },
      { x: 180, y: 200 }, // Longe do (100,100)
    ];

    expect(isLassoClosed(openPoints, 40)).toBe(false);
  });

  it("rejeita fechamento para menos de 3 pontos", () => {
    expect(
      isLassoClosed(
        [
          { x: 10, y: 10 },
          { x: 11, y: 11 },
        ],
        40
      )
    ).toBe(false);
  });
});

describe("gestureLasso · clusterLassoPoints", () => {
  const polygon: LatLng[] = [
    { lat: -22.98, lng: -43.2 },
    { lat: -22.98, lng: -43.19 },
    { lat: -22.99, lng: -43.19 },
    { lat: -22.99, lng: -43.2 },
  ];

  const deliveries: DeliveryPoint[] = [
    {
      id: "del_1",
      lat: -22.985,
      lng: -43.195, // Dentro
      address: "Rua A, 10",
      packageCount: 1,
      packages: [],
    },
    {
      id: "del_2",
      lat: -22.987,
      lng: -43.192, // Dentro
      address: "Rua A, 20",
      packageCount: 2,
      packages: [],
    },
    {
      id: "del_outside",
      lat: -22.995,
      lng: -43.205, // Fora
      address: "Rua B, 100",
      packageCount: 1,
      packages: [],
    },
  ];

  it("engloba apenas pontos dentro do laço e calcula o centroide médio", () => {
    const res = clusterLassoPoints(polygon, deliveries);
    expect(res.enclosedIds).toEqual(["del_1", "del_2"]);
    expect(res.center.lat).toBeCloseTo((-22.985 + -22.987) / 2, 5);
    expect(res.center.lng).toBeCloseTo((-43.195 + -43.192) / 2, 5);
  });

  it("retorna lista vazia se nenhum ponto for cercado", () => {
    const res = clusterLassoPoints(
      [
        { lat: 0, lng: 0 },
        { lat: 1, lng: 0 },
        { lat: 1, lng: 1 },
        { lat: 0, lng: 1 },
      ],
      deliveries
    );
    expect(res.enclosedIds).toHaveLength(0);
  });
});
