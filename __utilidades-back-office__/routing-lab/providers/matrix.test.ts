import { describe, expect, it, vi } from "vitest";
import type { RoadRoutingProvider, RoadRouteSegment } from "./localRoadProvider";
import { buildDirectedDistanceMatrix, makeCoordPairKey } from "./matrix";

describe("matrix.ts - Matriz Dirigida e Assimétrica de Distâncias", () => {
  const pA = { id: "A", coordinate: { lat: -23.55, lng: -46.63 } };
  const pB = { id: "B", coordinate: { lat: -23.551, lng: -46.63 } };
  const pC = { id: "C", coordinate: { lat: -23.552, lng: -46.63 } };

  it("gera matriz N x N com diagonal nula para N pontos", () => {
    const mockProvider: RoadRoutingProvider = {
      findRoute: vi.fn().mockReturnValue({
        distanceMeters: 100,
        durationSeconds: 15,
        path: [],
        streetNames: ["Rua Teste"],
        isConnected: true,
      }),
    };

    const matrix = buildDirectedDistanceMatrix([pA, pB, pC], mockProvider);

    expect(matrix.size).toBe(3);
    expect(matrix.pointIds).toEqual(["A", "B", "C"]);

    // Diagonal
    expect(matrix.getDistance("A", "A")).toBe(0);
    expect(matrix.getDuration("B", "B")).toBe(0);
    expect(matrix.isConnected("C", "C")).toBe(true);

    // Conexões externas
    expect(matrix.getDistance("A", "B")).toBe(100);
    expect(matrix.getDuration("A", "B")).toBe(15);
  });

  it("preserva assimetria viária quando fornecida pelo provedor", () => {
    const mockProvider: RoadRoutingProvider = {
      findRoute: vi.fn((from, to) => {
        // Se A -> B: 120m. Se B -> A (contrafluxo com desvio): 450m
        if (from.lat === pA.coordinate.lat && to.lat === pB.coordinate.lat) {
          return {
            distanceMeters: 120,
            durationSeconds: 18,
            path: [],
            streetNames: ["Rua A->B"],
            isConnected: true,
          };
        }
        if (from.lat === pB.coordinate.lat && to.lat === pA.coordinate.lat) {
          return {
            distanceMeters: 450,
            durationSeconds: 65,
            path: [],
            streetNames: ["Rua Desvio", "Av Retorno"],
            isConnected: true,
          };
        }
        return {
          distanceMeters: 200,
          durationSeconds: 30,
          path: [],
          streetNames: [],
          isConnected: true,
        };
      }),
    };

    const matrix = buildDirectedDistanceMatrix([pA, pB], mockProvider);

    expect(matrix.getDistance("A", "B")).toBe(120);
    expect(matrix.getDistance("B", "A")).toBe(450);
    expect(matrix.getDistance("A", "B")).not.toBe(matrix.getDistance("B", "A"));
  });

  it("reutiliza o cache em memória para pernas idênticas e evita chamadas redundantes", () => {
    const findRouteSpy = vi.fn().mockReturnValue({
      distanceMeters: 150,
      durationSeconds: 20,
      path: [],
      streetNames: [],
      isConnected: true,
    });
    const mockProvider: RoadRoutingProvider = { findRoute: findRouteSpy };
    const sharedCache = new Map<string, RoadRouteSegment>();

    // Primeira construção de matriz
    buildDirectedDistanceMatrix([pA, pB], mockProvider, sharedCache);
    expect(findRouteSpy).toHaveBeenCalledTimes(2); // A->B e B->A

    const pairKey = makeCoordPairKey(pA.coordinate, pB.coordinate);
    expect(sharedCache.has(pairKey)).toBe(true);

    // Segunda construção com os mesmos pontos usando o mesmo cache
    findRouteSpy.mockClear();
    const secondMatrix = buildDirectedDistanceMatrix([pA, pB], mockProvider, sharedCache);

    expect(findRouteSpy).not.toHaveBeenCalled();
    expect(secondMatrix.getDistance("A", "B")).toBe(150);
  });

  it("registra pernas desconectadas com isConnected: false e distância infinita", () => {
    const mockProvider: RoadRoutingProvider = {
      findRoute: vi.fn((from, to) => {
        if (from.lat === pA.coordinate.lat && to.lat === pB.coordinate.lat) {
          return {
            distanceMeters: Infinity,
            durationSeconds: Infinity,
            path: [],
            streetNames: [],
            isConnected: false,
          };
        }
        return {
          distanceMeters: 50,
          durationSeconds: 10,
          path: [],
          streetNames: [],
          isConnected: true,
        };
      }),
    };

    const matrix = buildDirectedDistanceMatrix([pA, pB], mockProvider);

    expect(matrix.isConnected("A", "B")).toBe(false);
    expect(matrix.getDistance("A", "B")).toBe(Infinity);
    expect(matrix.getDuration("A", "B")).toBe(Infinity);
  });

  it("lança erro descritivo ao buscar par não registrado na matriz", () => {
    const mockProvider: RoadRoutingProvider = {
      findRoute: vi.fn().mockReturnValue({
        distanceMeters: 10,
        durationSeconds: 2,
        path: [],
        streetNames: [],
        isConnected: true,
      }),
    };

    const matrix = buildDirectedDistanceMatrix([pA, pB], mockProvider);

    expect(() => matrix.getDistance("A", "X_INEXISTENTE")).toThrow('Entrada não encontrada na matriz para o par ("A" -> "X_INEXISTENTE")');
  });
});
