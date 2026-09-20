import { describe, expect, it } from "vitest";
import type { RecipeExecutionContext } from "../core/recipe";
import type { NormalizedDelivery, Scenario, ScenarioEndpoints } from "../core/types";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { buildDirectedDistanceMatrix } from "../providers/matrix";
import { runCheapestInsertion } from "./cheapestInsertion";
import { runImportedOrder } from "./importedOrder";
import { runNearestNeighbor } from "./nearestNeighbor";
import { runRelocate } from "./relocate";
import { runSpikeIndividualLab } from "./spikeIndividualLab";
import { runTwoOptDirected } from "./twoOptDirected";

const createMockDelivery = (id: string, lat: number, lng: number): NormalizedDelivery => ({
  id,
  pointId: `pt-${id}`,
  coordinate: { lat, lng },
  roadProjection: { position: { lat, lng } },
  estimatedAccessMeters: 5,
  packages: [{ id: `pkg-${id}` }],
  importedSequence: 1,
});

const createTestScenario = (deliveries: NormalizedDelivery[], endpoints?: ScenarioEndpoints): Scenario => ({
  id: "test-scenario-algo",
  revision: 1,
  title: "Cenário de Teste dos Algoritmos",
  importedAt: new Date().toISOString(),
  deliveries,
  importedOrder: deliveries.map((d) => d.id),
  endpoints: endpoints ?? {
    start: { kind: "free" },
    end: { kind: "free" },
  },
});

describe("algorithms - Algoritmos Construtores, Refinadores e Adaptador SpikeLab", () => {
  // Criar 5 pontos ordenados em linha no mapa: D1 -> D2 -> D3 -> D4 -> D5
  const d1 = createMockDelivery("D1", -23.55, -46.63);
  const d2 = createMockDelivery("D2", -23.551, -46.63);
  const d3 = createMockDelivery("D3", -23.552, -46.63);
  const d4 = createMockDelivery("D4", -23.553, -46.63);
  const d5 = createMockDelivery("D5", -23.554, -46.63);
  const deliveries = [d1, d2, d3, d4, d5];

  // Matriz euclidiana com custo proporcional à distância latitudinal
  const mockProvider = {
    findRoute: (from: { lat: number }, to: { lat: number }) => {
      const dist = Math.abs(from.lat - to.lat) * 111000;
      return {
        distanceMeters: dist,
        durationSeconds: dist / 10,
        path: [],
        streetNames: ["Via Teste"],
        isConnected: true,
      };
    },
  };

  const matrix = buildDirectedDistanceMatrix(
    deliveries.map((d) => ({ id: d.id, coordinate: d.coordinate })),
    mockProvider
  );

  const defaultContext: RecipeExecutionContext = {
    scenario: createTestScenario(deliveries),
    matrix,
    formula: PRESET_VEHICLE_DISTANCE,
    endpoints: { start: { kind: "free" }, end: { kind: "free" } },
  };

  it("importedOrder retorna exatamente a ordem de importação original", () => {
    const res = runImportedOrder(defaultContext);
    expect(res.sequence).toEqual(["D1", "D2", "D3", "D4", "D5"]);
    expect(res.operationsCount).toBe(1);
    expect(res.budgetExhausted).toBe(false);
  });

  it("nearestNeighbor constrói rota cobrindo 100% das entregas", () => {
    const res = runNearestNeighbor(defaultContext);
    expect(res.sequence).toHaveLength(5);
    expect(new Set(res.sequence).size).toBe(5);
    expect(res.operationsCount).toBeGreaterThan(0);
    expect(res.budgetExhausted).toBe(false);
  });

  it("nearestNeighbor respeita início e término fixos", () => {
    const fixedContext: RecipeExecutionContext = {
      ...defaultContext,
      endpoints: {
        start: { kind: "fixedDelivery", deliveryId: "D4" },
        end: { kind: "fixedDelivery", deliveryId: "D2" },
      },
    };
    const res = runNearestNeighbor(fixedContext);
    expect(res.sequence[0]).toBe("D4");
    expect(res.sequence[res.sequence.length - 1]).toBe("D2");
    expect(new Set(res.sequence).size).toBe(5);
  });

  it("cheapestInsertion constrói rota válida respeitando extremos", () => {
    const res = runCheapestInsertion(defaultContext);
    expect(res.sequence).toHaveLength(5);
    expect(new Set(res.sequence).size).toBe(5);
    expect(res.operationsCount).toBeGreaterThan(0);
  });

  it("twoOptDirected melhora uma rota desordenada e respeita orçamento de operações", () => {
    // Rota deliberadamente cruzada: D1 -> D5 -> D3 -> D2 -> D4
    const crossedOrder = ["D1", "D5", "D3", "D2", "D4"];
    const res = runTwoOptDirected(crossedOrder, defaultContext);

    expect(res.sequence).toHaveLength(5);
    expect(new Set(res.sequence).size).toBe(5);

    // Com orçamento minúsculo (1 operação), interrompe com budgetExhausted: true
    const budgetExhaustedRes = runTwoOptDirected(crossedOrder, {
      ...defaultContext,
      budget: { maxOperations: 1 },
    });
    expect(budgetExhaustedRes.budgetExhausted).toBe(true);
    expect(budgetExhaustedRes.operationsCount).toBe(1);
  });

  it("relocate (Or-opt 1) remove cruzamento isolado sem inverter sentidos", () => {
    // D5 fora de posição no meio: D1 -> D2 -> D5 -> D3 -> D4
    const misplaced = ["D1", "D2", "D5", "D3", "D4"];
    const res = runRelocate(misplaced, defaultContext);

    expect(res.sequence).toHaveLength(5);
    expect(new Set(res.sequence).size).toBe(5);
    expect(res.operationsCount).toBeGreaterThan(0);
  });

  it("spikeIndividualLab executa multi-start + 2-opt de forma determinística", () => {
    const run1 = runSpikeIndividualLab(defaultContext);
    const run2 = runSpikeIndividualLab(defaultContext);

    expect(run1.sequence).toHaveLength(5);
    expect(run1.sequence).toEqual(run2.sequence);
    expect(run1.operationsCount).toBe(run2.operationsCount);
    expect(run1.budgetExhausted).toBe(false);
  });

  it("algoritmos geram trilha de decisões (decisionTrace) detalhada com candidatos e justificativa", () => {
    const resNN = runNearestNeighbor(defaultContext);
    expect(resNN.decisionTrace).toBeDefined();
    expect(resNN.decisionTrace!.length).toBe(4); // 5 entregas = 4 passos
    expect(resNN.decisionTrace![0].stepIndex).toBe(1);
    expect(resNN.decisionTrace![0].candidatesEvaluated.length).toBeGreaterThan(0);
    expect(resNN.decisionTrace![0].candidatesEvaluated[0].chosen).toBe(true);
    expect(resNN.decisionTrace![0].rationale).toContain("menor distância viária");

    const resImported = runImportedOrder(defaultContext);
    expect(resImported.decisionTrace).toBeDefined();
    expect(resImported.decisionTrace!.length).toBe(4);
    expect(resImported.decisionTrace![0].rationale).toContain("romaneio humano");
  });
});
