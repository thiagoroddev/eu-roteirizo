import { describe, expect, it, vi, beforeEach } from "vitest";
import { runOrtoolsIndividual, runOrtoolsGrouped } from "./ortoolsRecipe";
import type { RecipeExecutionContext } from "../core/recipe";
import type { DirectedDistanceMatrix } from "../providers/matrix";
import type { Scenario, LabStop } from "../core/types";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import * as ortoolsClient from "../providers/ortoolsClient";

vi.mock("../providers/ortoolsClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../providers/ortoolsClient")>();
  return {
    ...actual,
    solveWithOrtoolsService: vi.fn(),
  };
});

describe("ortoolsRecipe", () => {
  const mockScenario: Scenario = {
    id: "scen_test",
    revision: 1,
    title: "Cenário de Teste OR-Tools",
    importedAt: "2026-10-08T00:00:00.000Z",
    importedOrder: ["d1", "d2", "d3"],
    endpoints: {
      start: { kind: "free" },
      end: { kind: "free" },
    },
    deliveries: [
      {
        id: "d1",
        pointId: "p1",
        coordinate: { lat: -23.55, lng: -46.63 },
        roadProjection: { position: { lat: -23.55, lng: -46.63 } },
        packages: [{ id: "pkg1" }],
        estimatedAccessMeters: 10,
        importedSequence: 0,
      },
      {
        id: "d2",
        pointId: "p2",
        coordinate: { lat: -23.56, lng: -46.64 },
        roadProjection: { position: { lat: -23.56, lng: -46.64 } },
        packages: [{ id: "pkg2" }, { id: "pkg2_b" }],
        estimatedAccessMeters: 15,
        importedSequence: 1,
      },
      {
        id: "d3",
        pointId: "p3",
        coordinate: { lat: -23.57, lng: -46.65 },
        roadProjection: { position: { lat: -23.57, lng: -46.65 } },
        packages: [{ id: "pkg3" }],
        estimatedAccessMeters: 20,
        importedSequence: 2,
      },
    ],
  };

  const mockMatrix: DirectedDistanceMatrix = {
    pointIds: ["d1", "d2", "d3"],
    size: 3,
    getDuration: (from: string, to: string) => {
      const map: Record<string, number> = { d1: 0, d2: 1, d3: 2, stop1: 0, stop2: 1 };
      const fromIdx = map[from] ?? 0;
      const toIdx = map[to] ?? 0;
      return fromIdx === toIdx ? 0 : 100 + fromIdx * 10 + toIdx * 5;
    },
    getDistance: (from: string, to: string) => {
      const map: Record<string, number> = { d1: 0, d2: 1, d3: 2, stop1: 0, stop2: 1 };
      const fromIdx = map[from] ?? 0;
      const toIdx = map[to] ?? 0;
      return fromIdx === toIdx ? 0 : 1000 + fromIdx * 100 + toIdx * 50;
    },
    isConnected: () => true,
    getEntry: (from: string, to: string) => ({
      fromId: from,
      toId: to,
      distanceMeters: 1000,
      durationSeconds: 100,
      isConnected: true,
      path: [],
      streetNames: [],
    }),
    getAllEntries: () => new Map(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("runOrtoolsIndividual", () => {
    it("envia startIndex nulo para inicio livre permitindo que o solver otimize o ponto de partida", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["d2", "d1", "d3"],
        orderIndices: [1, 0, 2],
        vehicleCost: 250,
        serviceCost: 270,
        totalCost: 520,
        solveDurationMs: 45,
        solverVersion: "9.15.6755",
        diagnostics: ["Solução viável encontrada."],
      });

      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: {
          start: { kind: "free" },
          end: { kind: "free" },
        },
      };

      const res = await runOrtoolsIndividual(ctx, { timeLimitSec: 5 });

      expect(res.sequence).toEqual(["d2", "d1", "d3"]);
      expect(res.budgetExhausted).toBe(false);
      expect(res.diagnostics.some((d) => d.includes("ROUTING_SUCCESS"))).toBe(true);

      expect(ortoolsClient.solveWithOrtoolsService).toHaveBeenCalledTimes(1);
      const callArg = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0];
      expect(callArg.nodeIds).toEqual(["d1", "d2", "d3"]);
      expect(callArg.serviceTimesSeconds).toBeDefined();
      expect(callArg.startIndex).toBeNull();
      expect(callArg.endIndex).toBeNull();
      expect(callArg.timeLimitSeconds).toBe(5);
    });

    it("respeita fixedDelivery de início e término nos índices", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["d1", "d3", "d2"],
        orderIndices: [0, 2, 1],
        vehicleCost: 310,
        serviceCost: 270,
        totalCost: 580,
        solveDurationMs: 30,
        solverVersion: "9.15.6755",
        diagnostics: [],
      });

      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: {
          start: { kind: "fixedDelivery", deliveryId: "d1" },
          end: { kind: "fixedDelivery", deliveryId: "d2" },
        },
      };

      const res = await runOrtoolsIndividual(ctx);
      expect(res.sequence).toEqual(["d1", "d3", "d2"]);

      const callArg = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0];
      expect(callArg.startIndex).toBe(0); // d1 é index 0
      expect(callArg.endIndex).toBe(1); // d2 é index 1
    });

    it("inclui start-external na matriz e escolhe a primeira parada otima a partir do veiculo", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["start-external", "d2", "d1", "d3"],
        orderIndices: [0, 2, 1, 3],
        vehicleCost: 280,
        serviceCost: 270,
        totalCost: 550,
        solveDurationMs: 35,
        solverVersion: "9.15.6755",
        diagnostics: ["Solução com partida veicular encontrada."],
      });

      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: {
          start: {
            kind: "externalCoordinate",
            externalCoordinate: { lat: -23.5, lng: -46.6 },
          },
          end: { kind: "free" },
        },
      };

      const res = await runOrtoolsIndividual(ctx);

      // A sequência retornada para o laboratório NÃO deve conter "start-external"
      expect(res.sequence).toEqual(["d2", "d1", "d3"]);
      expect(res.sequence).not.toContain("start-external");

      expect(ortoolsClient.solveWithOrtoolsService).toHaveBeenCalledTimes(1);
      const callArg = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0];
      expect(callArg.nodeIds).toEqual(["start-external", "d1", "d2", "d3"]);
      expect(callArg.startIndex).toBe(0);
      expect(callArg.endIndex).toBeNull();
      // start-external tem tempo de serviço 0
      expect(callArg.serviceTimesSeconds?.[0]).toBe(0);
      // Custo de retorno ao veículo em rota aberta é proibitivo (1e9)
      expect(callArg.matrix[1][0]).toBe(1e9);
    });

    it("lida defensivamente com serviço offline sem lançar erro", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "FAILED",
        rawStatusName: "SERVICE_UNAVAILABLE",
        sequence: [],
        orderIndices: [],
        vehicleCost: 0,
        serviceCost: 0,
        totalCost: 0,
        solveDurationMs: 10,
        solverVersion: "none",
        diagnostics: ["Serviço local OR-Tools offline em http://127.0.0.1:5050."],
      });

      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      };

      const res = await runOrtoolsIndividual(ctx);
      expect(res.sequence).toEqual([]);
      expect(res.budgetExhausted).toBe(false);
      expect(res.diagnostics.some((d) => d.includes("SERVICE_UNAVAILABLE"))).toBe(true);
    });

    it("lida com timeout marcando budgetExhausted", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "TIMEOUT",
        rawStatusName: "ROUTING_FAIL_TIMEOUT",
        sequence: [],
        orderIndices: [],
        vehicleCost: 0,
        serviceCost: 0,
        totalCost: 0,
        solveDurationMs: 5000,
        solverVersion: "9.15.6755",
        diagnostics: ["Tempo limite atingido."],
      });

      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      };

      const res = await runOrtoolsIndividual(ctx);
      expect(res.budgetExhausted).toBe(true);
    });
  });

  describe("runOrtoolsGrouped", () => {
    const mockStops: readonly LabStop[] = [
      {
        id: "stop1",
        anchor: { position: { lat: -23.55, lng: -46.63 } },
        deliveryIds: ["d1", "d2"],
        packageCount: 2,
        kind: "grouped",
      },
      {
        id: "stop2",
        anchor: { position: { lat: -23.57, lng: -46.65 } },
        deliveryIds: ["d3"],
        packageCount: 1,
        kind: "singleton",
      },
    ];

    it("resolve com sucesso sobre a partição de paradas agrupadas", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["stop2", "stop1"],
        orderIndices: [1, 0],
        vehicleCost: 180,
        serviceCost: 270,
        totalCost: 450,
        solveDurationMs: 25,
        solverVersion: "9.15.6755",
        diagnostics: [],
      });

      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        stops: mockStops,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: {
          start: { kind: "free" },
          end: { kind: "free" },
        },
      };

      const res = await runOrtoolsGrouped(ctx);
      expect(res.sequence).toEqual(["stop2", "stop1"]);

      const callArg = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0];
      expect(callArg.nodeIds).toEqual(["stop1", "stop2"]);
      expect(callArg.startIndex).toBeNull();
      expect(callArg.endIndex).toBeNull();
    });

    it("runOrtoolsGrouped inclui start-external e preserva ancoras agrupadas", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["start-external", "stop1", "stop2"],
        orderIndices: [0, 1, 2],
        vehicleCost: 190,
        serviceCost: 270,
        totalCost: 460,
        solveDurationMs: 25,
        solverVersion: "9.15.6755",
        diagnostics: [],
      });

      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        stops: mockStops,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: {
          start: {
            kind: "externalCoordinate",
            externalCoordinate: { lat: -23.5, lng: -46.6 },
          },
          end: { kind: "free" },
        },
      };

      const res = await runOrtoolsGrouped(ctx);
      expect(res.sequence).toEqual(["stop1", "stop2"]);
      expect(res.sequence).not.toContain("start-external");

      const callArg = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0];
      expect(callArg.nodeIds).toEqual(["start-external", "stop1", "stop2"]);
      expect(callArg.startIndex).toBe(0);
      expect(callArg.endIndex).toBeNull();
      expect(callArg.serviceTimesSeconds?.[0]).toBe(0);
    });

    it("identifica parada inicial quando fixedDelivery é membro de cluster", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["stop1", "stop2"],
        orderIndices: [0, 1],
        vehicleCost: 180,
        serviceCost: 270,
        totalCost: 450,
        solveDurationMs: 20,
        solverVersion: "9.15.6755",
        diagnostics: [],
      });

      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        stops: mockStops,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: {
          start: { kind: "fixedDelivery", deliveryId: "d2" }, // d2 está em stop1
          end: { kind: "fixedDelivery", deliveryId: "d3" }, // d3 está em stop2
        },
      };

      const res = await runOrtoolsGrouped(ctx);
      expect(res.sequence).toEqual(["stop1", "stop2"]);

      const callArg = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0];
      expect(callArg.startIndex).toBe(0); // stop1
      expect(callArg.endIndex).toBe(1); // stop2
    });
  });

  describe.each([
    ["individual", runOrtoolsIndividual],
    ["grouped", runOrtoolsGrouped],
  ] as const)("partial OR-Tools search status · %s", (_name, runRecipe) => {
    it("keeps the returned feasible sequence without claiming optimality", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "PARTIAL_SUCCESS",
        rawStatusName: "ROUTING_PARTIAL_SUCCESS_LOCAL_OPTIMUM_NOT_REACHED",
        sequence: ["d1", "d2", "d3"],
        orderIndices: [0, 1, 2],
        vehicleCost: 300,
        serviceCost: 270,
        totalCost: 570,
        solveDurationMs: 1000,
        solverVersion: "9.15.6755",
        diagnostics: ["Busca interrompida com solução viável."],
      });
      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      };

      const result = await runRecipe(ctx);

      expect(result.sequence).toEqual(["d1", "d2", "d3"]);
      expect(result.budgetExhausted).toBe(true);
      expect(result.diagnostics.some((entry) => entry.includes("ROUTING_PARTIAL_SUCCESS_LOCAL_OPTIMUM_NOT_REACHED"))).toBe(true);
      expect(result.diagnostics.some((entry) => entry.includes("ROUTING_OPTIMAL"))).toBe(false);
      expect(result.diagnostics.some((entry) => entry.includes("Custo retornado pelo bridge"))).toBe(true);
      if (_name === "individual") {
        const chosenCandidate = result.decisionTrace?.[0]?.candidatesEvaluated.find((candidate) => candidate.chosen);
        expect(chosenCandidate?.reason).toContain("Sequência retornada pelo Google OR-Tools");
        expect(chosenCandidate?.reason).not.toContain("Sequência otimizada");
      }
    });

    it("accepts an explicitly optimal solution", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "OPTIMAL",
        rawStatusName: "ROUTING_OPTIMAL",
        sequence: ["d1", "d2", "d3"],
        orderIndices: [0, 1, 2],
        vehicleCost: 300,
        serviceCost: 270,
        totalCost: 570,
        solveDurationMs: 1000,
        solverVersion: "9.15.6755",
        diagnostics: ["Ótimo global comprovado pelo solver."],
      });
      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      };

      const result = await runRecipe(ctx);

      expect(result.sequence).toEqual(["d1", "d2", "d3"]);
      expect(result.diagnostics.some((entry) => entry.includes("ROUTING_OPTIMAL"))).toBe(true);
    });
  });
});
