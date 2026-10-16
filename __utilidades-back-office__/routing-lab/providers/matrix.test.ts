import { describe, expect, it, vi } from "vitest";
import type { RoadRoutingProvider, RoadRouteSegment } from "./localRoadProvider";
import { buildDirectedDistanceMatrix, buildDirectedDistanceMatrixAsync, makeCoordPairKey } from "./matrix";
import { timeLegFixture } from "../core/__fixtures__/timeLeg";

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
    const rows: Array<{ cells: readonly { fromId: string; toId: string; normalized: { distanceMeters: number | string } }[] }> = [];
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

    const matrix = buildDirectedDistanceMatrix([pA, pB], mockProvider, { onRowComplete: (row) => rows.push(row) });

    expect(matrix.getDistance("A", "B")).toBe(120);
    expect(matrix.getDistance("B", "A")).toBe(450);
    expect(matrix.getDistance("A", "B")).not.toBe(matrix.getDistance("B", "A"));
    expect(rows[0].cells[1].normalized.distanceMeters).toBe(120);
    expect(rows[1].cells[0].normalized.distanceMeters).toBe(450);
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

  it("conserva qualidade e direção de cada par", () => {
    const asymmetricProvider: RoadRoutingProvider = {
      providerId: "test-road",
      profileId: "strict",
      findRoute: vi.fn((from, to) => {
        if (from.lat === pA.coordinate.lat && to.lat === pB.coordinate.lat) {
          return {
            distanceMeters: 100,
            durationSeconds: 15,
            path: [],
            streetNames: ["Rua A->B"],
            isConnected: true,
            evidence: {
              source: "network" as const,
              category: "network" as const,
              providerId: "test-road",
              profileId: "strict",
              reason: "osm-graph-astar",
              isNetworkProven: true,
              isCoincident: false,
            },
          };
        }
        // Retorno B -> A é inacessível na malha
        return {
          distanceMeters: Infinity,
          durationSeconds: Infinity,
          path: [],
          streetNames: [],
          isConnected: false,
          evidence: {
            source: "unavailable" as const,
            category: "unavailable" as const,
            providerId: "test-road",
            profileId: "strict",
            reason: "unreachable-no-network-path",
            isNetworkProven: false,
            isCoincident: false,
          },
        };
      }),
    };

    const matrix = buildDirectedDistanceMatrix([pA, pB], asymmetricProvider);

    const forwardEntry = matrix.getEntry("A", "B");
    expect(forwardEntry.isConnected).toBe(true);
    expect(forwardEntry.evidence?.source).toBe("network");
    expect(forwardEntry.evidence?.category).toBe("network");
    expect(forwardEntry.evidence?.isNetworkProven).toBe(true);
    expect(forwardEntry.evidence?.isCoincident).toBe(false);

    const reverseEntry = matrix.getEntry("B", "A");
    expect(reverseEntry.isConnected).toBe(false);
    expect(reverseEntry.distanceMeters).toBe(Infinity);
    expect(reverseEntry.evidence?.source).toBe("unavailable");
    expect(reverseEntry.evidence?.category).toBe("unavailable");
    expect(reverseEntry.evidence?.isNetworkProven).toBe(false);
  });

  it("não reutiliza custo de perfil incompatível", () => {
    const sharedCache = new Map<string, RoadRouteSegment>();

    const providerUrban25: RoadRoutingProvider = {
      providerId: "local-road",
      profileId: "speed=25:fallback=false",
      findRoute: vi.fn().mockReturnValue({
        distanceMeters: 1000,
        durationSeconds: 144, // 1000m a ~25 km/h
        path: [],
        streetNames: ["Via 25kmh"],
        isConnected: true,
        evidence: {
          source: "network" as const,
          category: "network" as const,
          providerId: "local-road",
          profileId: "speed=25:fallback=false",
          isNetworkProven: true,
          isCoincident: false,
        },
      }),
    };

    const providerFast50: RoadRoutingProvider = {
      providerId: "local-road",
      profileId: "speed=50:fallback=false",
      findRoute: vi.fn().mockReturnValue({
        distanceMeters: 1000,
        durationSeconds: 72, // 1000m a ~50 km/h
        path: [],
        streetNames: ["Via 50kmh"],
        isConnected: true,
        evidence: {
          source: "network" as const,
          category: "network" as const,
          providerId: "local-road",
          profileId: "speed=50:fallback=false",
          isNetworkProven: true,
          isCoincident: false,
        },
      }),
    };

    // 1. Gera matriz com perfil de 25 km/h usando o cache
    const matrix25 = buildDirectedDistanceMatrix([pA, pB], providerUrban25, sharedCache);
    expect(matrix25.getDuration("A", "B")).toBe(144);
    expect(providerUrban25.findRoute).toHaveBeenCalled();

    // 2. Gera matriz com perfil de 50 km/h usando o mesmo cache compartilhado
    const matrix50 = buildDirectedDistanceMatrix([pA, pB], providerFast50, sharedCache);

    // O provedor de 50 km/h deve ter sido chamado e retornado seu próprio custo,
    // em vez de reutilizar a duração incorreta de 144s do perfil anterior
    expect(providerFast50.findRoute).toHaveBeenCalled();
    expect(matrix50.getDuration("A", "B")).toBe(72);
    expect(matrix50.getEntry("A", "B").evidence?.profileId).toBe("speed=50:fallback=false");
  });

  it("controle de coordenadas coincidentes: distância zero sem perder a qualidade agregada da solução", () => {
    const mockProvider: RoadRoutingProvider = {
      providerId: "test-provider",
      profileId: "test-profile",
      findRoute: vi.fn().mockReturnValue({
        distanceMeters: 50,
        durationSeconds: 10,
        path: [],
        streetNames: [],
        isConnected: true,
      }),
    };

    // Diagonal da matriz
    const matrix = buildDirectedDistanceMatrix([pA, pB], mockProvider);
    const diagA = matrix.getEntry("A", "A");
    expect(diagA.distanceMeters).toBe(0);
    expect(diagA.durationSeconds).toBe(0);
    expect(diagA.isConnected).toBe(true);
    expect(diagA.evidence?.source).toBe("coincident");
    expect(diagA.evidence?.category).toBe("network");
    expect(diagA.evidence?.isCoincident).toBe(true);
    expect(diagA.evidence?.isNetworkProven).toBe(true);

    // Dois pontos distintos com exatamente a mesma coordenada geográfica
    const p1Same = { id: "P1", coordinate: { lat: -23.55, lng: -46.63 } };
    const p2Same = { id: "P2", coordinate: { lat: -23.55, lng: -46.63 } };
    const coincidentProvider: RoadRoutingProvider = {
      providerId: "coincident-provider",
      findRoute: vi.fn((from) => ({
        distanceMeters: 0,
        durationSeconds: 0,
        path: [from],
        streetNames: [],
        isConnected: true,
        evidence: {
          source: "coincident" as const,
          category: "network" as const,
          providerId: "coincident-provider",
          reason: "coincident-coordinates",
          isNetworkProven: true,
          isCoincident: true,
        },
      })),
    };

    const matrixCoincident = buildDirectedDistanceMatrix([p1Same, p2Same], coincidentProvider);
    const entryBetweenCoincident = matrixCoincident.getEntry("P1", "P2");
    expect(entryBetweenCoincident.distanceMeters).toBe(0);
    expect(entryBetweenCoincident.durationSeconds).toBe(0);
    expect(entryBetweenCoincident.isConnected).toBe(true);
    expect(entryBetweenCoincident.evidence?.source).toBe("coincident");
    expect(entryBetweenCoincident.evidence?.isCoincident).toBe(true);
    expect(entryBetweenCoincident.evidence?.isNetworkProven).toBe(true);
  });

  it("preparação interrompida não publica cache completo", async () => {
    const abortController = new AbortController();
    const publishedCache = {
      isComplete: false,
      entries: new Map(),
    };

    let callCount = 0;
    const slowProvider: RoadRoutingProvider = {
      findRoute: vi.fn(() => {
        callCount++;
        if (callCount >= 2) {
          abortController.abort("Cancelado no meio da matriz");
        }
        return {
          distanceMeters: 100,
          durationSeconds: 15,
          path: [],
          streetNames: [],
          isConnected: true,
        };
      }),
    };

    await expect(
      buildDirectedDistanceMatrixAsync([pA, pB, pC], slowProvider, {
        signal: abortController.signal,
        publishedCache,
        chunkSize: 1,
      })
    ).rejects.toThrow("Cancelado no meio da matriz");

    // O cache não pode ser publicado como completo se a preparação foi interrompida
    expect(publishedCache.isComplete).toBe(false);
    expect(publishedCache.entries.size).toBe(0);
  });

  it("notifica progresso para todas as células da matriz, inclusive a diagonal", async () => {
    const progress: Array<[number, number]> = [];
    const provider: RoadRoutingProvider = {
      findRoute: vi.fn().mockReturnValue({
        distanceMeters: 100,
        durationSeconds: 15,
        path: [],
        streetNames: [],
        isConnected: true,
      }),
    };

    const matrix = await buildDirectedDistanceMatrixAsync([pA, pB], provider, {
      chunkSize: 100,
      onProgress: (completed, total) => progress.push([completed, total]),
    });

    expect(matrix.size).toBe(2);
    expect(progress).toEqual([
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 4],
    ]);
  });

  it("notifica a única célula da matriz unitária sem chamar o provedor", async () => {
    const progress: Array<[number, number]> = [];
    const rows: number[] = [];
    const provider: RoadRoutingProvider = { findRoute: vi.fn() };

    const matrix = await buildDirectedDistanceMatrixAsync([pA], provider, {
      onProgress: (completed, total) => progress.push([completed, total]),
      onRowComplete: (row) => rows.push(row.completedPairs),
    });

    expect(matrix.getDistance("A", "A")).toBe(0);
    expect(provider.findRoute).not.toHaveBeenCalled();
    expect(progress).toEqual([[1, 1]]);
    expect(rows).toEqual([1]);
  });

  it("emite cada linha ordenada com valores do provedor e valores normalizados, preservando infinito", async () => {
    const rows: Array<{ rowIndex: number; cells: readonly { fromId: string; toId: string; provider: { distanceMeters: number | string } | null; normalized: { distanceMeters: number | string } }[] }> =
      [];
    const provider: RoadRoutingProvider = {
      findRoute: vi.fn((from, to) => ({
        distanceMeters: from.lat === pA.coordinate.lat && to.lat === pB.coordinate.lat ? 120 : Infinity,
        durationSeconds: from.lat === pA.coordinate.lat && to.lat === pB.coordinate.lat ? 18 : Infinity,
        path: [],
        streetNames: [],
        isConnected: from.lat === pA.coordinate.lat && to.lat === pB.coordinate.lat,
      })),
    };

    await buildDirectedDistanceMatrixAsync([pA, pB], provider, {
      chunkSize: 100,
      onRowComplete: (row) => rows.push(row),
    });

    expect(rows).toHaveLength(2);
    expect(rows[0].cells.map(({ fromId, toId }) => [fromId, toId])).toEqual([
      ["A", "A"],
      ["A", "B"],
    ]);
    expect(rows[0].cells[0].provider).toBeNull();
    expect(rows[0].cells[1].provider?.distanceMeters).toBe(120);
    expect(rows[0].cells[1].normalized.distanceMeters).toBe(120);
    expect(rows[1].cells[0].provider?.distanceMeters).toBe("Infinity");
    expect(rows[1].cells[0].normalized.distanceMeters).toBe("Infinity");
    expect(JSON.parse(JSON.stringify(rows[1].cells[0].normalized)).distanceMeters).toBe("Infinity");
  });

  it("mantém pares dirigidos distintos quando IDs diferentes compartilham a mesma coordenada", async () => {
    const samePlace = { id: "A2", coordinate: pA.coordinate };
    const rows: Array<{ cells: readonly { fromId: string; toId: string; normalized: { distanceMeters: number | string } }[] }> = [];
    const provider: RoadRoutingProvider = {
      findRoute: vi.fn(() => ({
        distanceMeters: 17,
        durationSeconds: 4,
        path: [],
        streetNames: [],
        isConnected: true,
      })),
    };

    const matrix = await buildDirectedDistanceMatrixAsync([pA, samePlace], provider, { onRowComplete: (row) => rows.push(row) });

    expect(rows).toHaveLength(2);
    expect(rows.flatMap((row) => row.cells.map(({ fromId, toId }) => [fromId, toId]))).toEqual([
      ["A", "A"],
      ["A", "A2"],
      ["A2", "A"],
      ["A2", "A2"],
    ]);
    expect(matrix.getDistance("A", "A2")).toBe(17);
    expect(matrix.getDistance("A2", "A")).toBe(17);
    expect(provider.findRoute).toHaveBeenCalledTimes(1);
  });

  it("preserva parcelas e eventos do provedor no caminho assíncrono do runner", async () => {
    const leg = timeLegFixture(17, 2);
    const provider: RoadRoutingProvider = {
      findRoute: vi.fn(() => ({
        distanceMeters: leg.vehicleDistanceMeters,
        durationSeconds: leg.vehicleDurationSeconds,
        path: leg.vehiclePathCoordinates,
        streetNames: leg.streetNames,
        isConnected: true,
        evidence: leg.evidence,
        timeBreakdown: leg.timeBreakdown,
        timeEvents: leg.timeEvents,
      })),
    };
    const rows: Array<{ cells: readonly { normalized: { timeBreakdown?: unknown; timeEvents?: unknown } }[] }> = [];

    const matrix = await buildDirectedDistanceMatrixAsync([pA, pB], provider, { onRowComplete: (row) => rows.push(row) });

    expect(matrix.getEntry("A", "B").timeBreakdown).toEqual(leg.timeBreakdown);
    expect(matrix.getEntry("A", "B").timeEvents).toEqual(leg.timeEvents);
    expect(rows[0].cells[1].normalized.timeBreakdown).toEqual(leg.timeBreakdown);
    expect(rows[0].cells[1].normalized.timeEvents).toEqual(leg.timeEvents);
  });
});
