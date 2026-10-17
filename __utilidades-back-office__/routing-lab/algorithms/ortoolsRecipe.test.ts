import { describe, expect, it, vi, beforeEach } from "vitest";
import { runOrtoolsIndividual, runOrtoolsGrouped, UNREACHABLE_ARC_COST } from "./ortoolsRecipe";
import type { RecipeExecutionContext } from "../core/recipe";
import type { DirectedDistanceMatrix } from "../providers/matrix";
import type { Scenario, LabStop } from "../core/types";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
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

  function bestOpenOrderWithFixedStart(matrix: readonly (readonly number[])[], startIndex: number): number[] {
    const remaining = matrix.map((_, index) => index).filter((index) => index !== startIndex);
    const orders: number[][] = [];
    const permute = (prefix: number[], values: number[]) => {
      if (values.length === 0) {
        orders.push([startIndex, ...prefix]);
        return;
      }
      values.forEach((value, index) =>
        permute(
          [...prefix, value],
          values.filter((_, candidate) => candidate !== index)
        )
      );
    };
    permute([], remaining);
    return orders.reduce((best, candidate) => {
      const cost = (order: readonly number[]) => order.slice(1).reduce((sum, to, index) => sum + matrix[order[index]][to], 0);
      return cost(candidate) < cost(best) ? candidate : best;
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("runOrtoolsIndividual", () => {
    it("par sem caminho na malha vai ao solver com custo finito e proibitivo (TASK-BG-093)", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["d1", "d3", "d2"],
        orderIndices: [0, 2, 1],
        vehicleCost: 250,
        serviceCost: 270,
        totalCost: 520,
        solveDurationMs: 45,
        solverVersion: "9.15.6755",
        diagnostics: [],
      });
      // d1 -> d2 sem caminho: o infinito virava null no JSON e o solver devolvia rota vazia.
      const gapMatrix: DirectedDistanceMatrix = {
        ...mockMatrix,
        isConnected: (from, to) => !(from === "d1" && to === "d2"),
        getDistance: (from, to) => (from === "d1" && to === "d2" ? Infinity : mockMatrix.getDistance(from, to)),
      };
      await runOrtoolsIndividual({ scenario: mockScenario, matrix: gapMatrix, formula: PRESET_VEHICLE_DISTANCE, endpoints: { start: { kind: "free" }, end: { kind: "free" } } }, { timeLimitSec: 5 });

      const sent = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0].matrix;
      expect(sent[0][1]).toBe(UNREACHABLE_ARC_COST);
      expect(sent.flat().every((value) => Number.isFinite(value))).toBe(true);
      // Os demais pares seguem com o custo da malha.
      expect(sent[1][0]).toBe(1100);
    });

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
      expect((callArg as typeof callArg & { vehicleMetric?: string }).vehicleMetric).toBe("distance");
      expect(callArg.matrix).toEqual([
        [0, 1050, 1100],
        [1100, 0, 1200],
        [1200, 1250, 0],
      ]);
      expect(callArg.serviceTimesSeconds).toBeDefined();
      expect(callArg.startIndex).toBeNull();
      expect(callArg.endIndex).toBeNull();
      expect(callArg.timeLimitSeconds).toBe(5);
    });

    it("preserva a métrica local escolhida mesmo quando a régua global usa outra unidade", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["d1", "d2", "d3"],
        orderIndices: [0, 1, 2],
        vehicleCost: 3300,
        serviceCost: 270,
        totalCost: 3570,
        solveDurationMs: 10,
        solverVersion: "9.15.6755",
        diagnostics: [],
      });
      const ctx: RecipeExecutionContext = {
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: PRESET_MODELED_TIME,
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      };

      const result = await runOrtoolsIndividual(ctx, { costMetric: "distance" });

      expect(result.incompatibleReason).toBeUndefined();
      const request = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0] as { vehicleMetric?: string; matrix: readonly (readonly number[])[] };
      expect(request.vehicleMetric).toBe("distance");
      expect(request.matrix[0][1]).toBe(1050);
      expect(result.diagnostics.join(" ")).toContain("distância");
    });

    it("escolhe rotas distintas pela métrica local, com ótimos exatos diferentes em matriz dirigida", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService)
        .mockResolvedValueOnce({
          status: "SUCCESS",
          rawStatusName: "ROUTING_SUCCESS",
          sequence: ["d1", "d2", "d3"],
          orderIndices: [0, 1, 2],
          vehicleMetric: "distance",
          vehicleCost: 2,
          serviceCost: 0,
          solveDurationMs: 1,
          solverVersion: "9.15.6755",
          diagnostics: [],
        })
        .mockResolvedValueOnce({
          status: "SUCCESS",
          rawStatusName: "ROUTING_SUCCESS",
          sequence: ["d1", "d3", "d2"],
          orderIndices: [0, 2, 1],
          vehicleMetric: "duration",
          vehicleCost: 2,
          serviceCost: 0,
          solveDurationMs: 1,
          solverVersion: "9.15.6755",
          diagnostics: [],
        });
      const distanceMatrix = [
        [0, 1, 10],
        [10, 0, 1],
        [10, 10, 0],
      ];
      const durationMatrix = [
        [0, 10, 1],
        [10, 0, 10],
        [10, 1, 0],
      ];
      const indexById: Record<string, number> = { d1: 0, d2: 1, d3: 2 };
      const metricMatrix: DirectedDistanceMatrix = {
        ...mockMatrix,
        getDistance: (from, to) => distanceMatrix[indexById[from]][indexById[to]],
        getDuration: (from, to) => durationMatrix[indexById[from]][indexById[to]],
      };
      const endpoints: RecipeExecutionContext["endpoints"] = {
        start: { kind: "fixedDelivery", deliveryId: "d1" },
        end: { kind: "free" },
      };

      await runOrtoolsIndividual({ scenario: mockScenario, matrix: metricMatrix, formula: PRESET_MODELED_TIME, endpoints }, { costMetric: "distance" });
      await runOrtoolsIndividual({ scenario: mockScenario, matrix: metricMatrix, formula: PRESET_VEHICLE_DISTANCE, endpoints }, { costMetric: "duration" });

      const requests = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls.map(([request]) => request);
      expect(requests[0].matrix).toEqual(distanceMatrix);
      expect(requests[1].matrix).toEqual(durationMatrix);
      expect(bestOpenOrderWithFixedStart(requests[0].matrix, 0)).toEqual([0, 1, 2]);
      expect(bestOpenOrderWithFixedStart(requests[1].matrix, 0)).toEqual([0, 2, 1]);
    });

    it("projeta tempo quando a fórmula efetiva é a única fonte de objetivo", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["d1", "d2", "d3"],
        orderIndices: [0, 1, 2],
        vehicleCost: 330,
        serviceCost: 270,
        totalCost: 600,
        solveDurationMs: 10,
        solverVersion: "9.15.6755",
        diagnostics: [],
      });
      const formula = {
        ...PRESET_MODELED_TIME,
        terms: [{ metric: "vehicleTravelSeconds", weight: 1, enabled: true }],
      };

      await runOrtoolsIndividual({
        scenario: mockScenario,
        matrix: mockMatrix,
        formula,
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      });

      const request = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0];
      expect((request as typeof request & { vehicleMetric?: string }).vehicleMetric).toBe("duration");
      expect(request.matrix[0][1]).toBe(105);
    });

    it("recusa fórmula não projetável sem métrica local explícita antes da rede", async () => {
      const formula = {
        ...PRESET_VEHICLE_DISTANCE,
        terms: [
          { metric: "vehicleDistanceMeters", weight: 1, enabled: true },
          { metric: "vehicleTravelSeconds", weight: 1, enabled: true },
        ],
      };

      const result = await runOrtoolsIndividual({
        scenario: mockScenario,
        matrix: mockMatrix,
        formula,
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      });

      expect(result.sequence).toEqual([]);
      expect(result.incompatibleReason).toContain("métrica local");
      expect(ortoolsClient.solveWithOrtoolsService).not.toHaveBeenCalled();
    });

    it.each([
      {
        label: "espera dependente da ordem",
        terms: [
          { metric: "vehicleDistanceMeters", weight: 1, enabled: true },
          { metric: "waitSeconds", weight: 1, enabled: true },
        ],
      },
      {
        label: "métrica desconhecida",
        terms: [
          { metric: "vehicleDistanceMeters", weight: 1, enabled: true },
          { metric: "unmodeledMetric", weight: 1, enabled: true },
        ],
      },
      {
        label: "peso veicular não positivo",
        terms: [{ metric: "vehicleDistanceMeters", weight: -1, enabled: true }],
      },
    ])("recusa $label sem métrica local explícita", async ({ terms }) => {
      const result = await runOrtoolsIndividual({
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: { ...PRESET_VEHICLE_DISTANCE, terms },
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      });

      expect(result.incompatibleReason).toBeTruthy();
      expect(ortoolsClient.solveWithOrtoolsService).not.toHaveBeenCalled();
    });

    it("recusa valor de costMetric não reconhecido em vez de cair para a fórmula global", async () => {
      const result = await runOrtoolsIndividual(
        {
          scenario: mockScenario,
          matrix: mockMatrix,
          formula: PRESET_VEHICLE_DISTANCE,
          endpoints: { start: { kind: "free" }, end: { kind: "free" } },
        },
        { costMetric: "meters" as "distance" }
      );

      expect(result.incompatibleReason).toContain("Métrica local inválida");
      expect(ortoolsClient.solveWithOrtoolsService).not.toHaveBeenCalled();
    });

    it.each([
      ["individual", runOrtoolsIndividual],
      ["agrupada", runOrtoolsGrouped],
    ])("recusa resposta do bridge com métrica divergente e preserva consumo na receita %s", async (_mode, runRecipe) => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["d1", "d2", "d3"],
        orderIndices: [0, 1, 2],
        vehicleMetric: "duration",
        vehicleCost: 330,
        serviceCost: 270,
        solveDurationMs: 10,
        solverVersion: "9.15.6755",
        diagnostics: [],
      });

      const result = await runRecipe(
        {
          scenario: mockScenario,
          matrix: mockMatrix,
          formula: PRESET_MODELED_TIME,
          endpoints: { start: { kind: "free" }, end: { kind: "free" } },
        },
        { costMetric: "distance" }
      );

      expect(result.sequence).toEqual([]);
      expect(result.incompatibleReason).toContain('bridge OR-Tools declarou a métrica "duration"');
      expect(result.operationsCount).toBe(100);
      expect(result.budgetExhausted).toBe(false);
    });

    it("usa as premissas operacionais efetivas para o tempo de atendimento reportado", async () => {
      vi.mocked(ortoolsClient.solveWithOrtoolsService).mockResolvedValueOnce({
        status: "SUCCESS",
        rawStatusName: "ROUTING_SUCCESS",
        sequence: ["d1", "d2", "d3"],
        orderIndices: [0, 1, 2],
        vehicleCost: 3300,
        serviceCost: 190,
        totalCost: 3490,
        solveDurationMs: 10,
        solverVersion: "9.15.6755",
        diagnostics: [],
      });
      const result = await runOrtoolsIndividual({
        scenario: mockScenario,
        matrix: mockMatrix,
        formula: PRESET_VEHICLE_DISTANCE,
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
        assumptions: {
          version: "test",
          walkingSpeedMps: 1,
          stopOverheadSeconds: 0,
          serviceTimeModel: "legacy_constant",
          baseDeliverySeconds: 45,
          additionalPackageSeconds: 5,
          accessPolicy: "one_way",
        },
      });

      const request = vi.mocked(ortoolsClient.solveWithOrtoolsService).mock.calls[0][0];
      expect(request.serviceTimesSeconds).toEqual([45, 45, 45]);
      expect(result.diagnostics.join(" ")).toContain("atendimento");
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
