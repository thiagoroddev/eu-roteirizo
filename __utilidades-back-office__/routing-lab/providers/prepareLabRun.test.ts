import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExportedRouteReference, ScenarioEndpoints } from "../core/types";
import { createIndividualScenario } from "../core/scenario";
import { resolveExecutionConfiguration } from "../core/executionConfiguration";
import { LocalRoadProvider } from "./localRoadProvider";
import { prepareLabRun } from "./prepareLabRun";
import { TimeAwareRoadProvider } from "./timeAwareRoadProvider";
import { ValhallaRoadProvider, ValhallaWalkingProvider } from "./valhallaProvider";
import type { RoadGraph } from "../../../src/utils/routing/graph";

afterEach(() => vi.restoreAllMocks());

describe("providers/prepareLabRun", () => {
  it("prepara Valhalla com endereços, extremos e referência, sem confundir pacotes com pontos", async () => {
    const scenario = createIndividualScenario({
      id: "provider-prep-five-packages",
      title: "Cinco pacotes em três endereços",
      deliveries: [
        { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }, { id: "k2" }] },
        { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 }, packages: [{ id: "k3" }, { id: "k4" }] },
        { pointId: "p3", coordinate: { lat: -22.97, lng: -43.21 }, packages: [{ id: "k5" }] },
      ],
    });
    const endpoints: ScenarioEndpoints = {
      start: { kind: "externalCoordinate", externalCoordinate: { lat: -22.94, lng: -43.18 } },
      end: { kind: "externalCoordinate", externalCoordinate: { lat: -22.98, lng: -43.22 } },
    };
    const deliveryIds = scenario.deliveries.map((delivery) => delivery.id);
    const reference: ExportedRouteReference = {
      routeName: "Rota humana",
      stops: [{ id: "reference-stop", anchor: { position: { lat: -22.955, lng: -43.195 } }, deliveryIds, packageCount: 5, kind: "grouped" }],
      sequence: deliveryIds,
      coverage: {
        plannedDeliveryIds: deliveryIds,
        unplannedDeliveryIds: [],
        isComplete: true,
        isPartial: false,
        isEmpty: false,
        universeDeliveryCount: 3,
        plannedDeliveryCount: 3,
        unknownUniverse: false,
      },
    };
    const expectedPoints = [
      { lat: -22.95, lng: -43.19 },
      { lat: -22.96, lng: -43.2 },
      { lat: -22.97, lng: -43.21 },
      { lat: -22.94, lng: -43.18 },
      { lat: -22.98, lng: -43.22 },
      { lat: -22.955, lng: -43.195 },
    ];
    const prepareRoad = vi.spyOn(ValhallaRoadProvider.prototype, "preparar").mockResolvedValue();
    const prepareWalking = vi.spyOn(ValhallaWalkingProvider.prototype, "preparar").mockResolvedValue();
    const configuration = resolveExecutionConfiguration({
      recipeIds: ["imported-order-individual"],
      routingEngine: "valhalla",
      endpoints,
      assumptions: { valhallaAdvanced: { auto: { top_speed: 54 } } },
    });

    const prepared = await prepareLabRun({ scenario, configuration, reference });

    expect(prepareRoad).toHaveBeenCalledWith(expectedPoints, undefined);
    expect(prepareWalking).toHaveBeenCalledWith(expectedPoints, undefined);
    expect(prepared.valhallaPoints).toEqual(expectedPoints);
    expect(prepared.roadGraphFingerprint).toBe("valhalla:local");
    expect(prepared.scenario.deliveries).toHaveLength(3);
    expect(prepared.scenario.deliveries.reduce((sum, delivery) => sum + delivery.packages.length, 0)).toBe(5);
  });

  it("usa o mesmo ramo local com malha e respeita sinais fornecidos sem rede", async () => {
    const scenario = createIndividualScenario({
      id: "provider-prep-local",
      title: "Malha local",
      deliveries: [
        { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } },
        { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 } },
      ],
    });
    const graph: RoadGraph = {
      coords: new Map([
        [1, { lat: -22.95, lng: -43.19 }],
        [2, { lat: -22.96, lng: -43.2 }],
      ]),
      adj: new Map([
        [1, [{ to: 2, weight: 100, wayName: "Rua A" }]],
        [2, [{ to: 1, weight: 100, wayName: "Rua A" }]],
      ]),
    };
    const config = (routingEngine: "local" | "local-time") => resolveExecutionConfiguration({ recipeIds: ["imported-order-individual"], routingEngine, endpoints: scenario.endpoints });

    const local = await prepareLabRun({ scenario, roadGraph: graph, configuration: config("local") });
    const localTime = await prepareLabRun({ scenario, roadGraph: graph, configuration: config("local-time"), trafficSignals: new Set([2]) });

    expect(local.hasGraph).toBe(true);
    expect(local.roadProvider).toBeInstanceOf(LocalRoadProvider);
    expect(local.roadGraphFingerprint).toMatch(/^[a-f\d]{64}$/);
    expect(localTime.roadProvider).toBeInstanceOf(TimeAwareRoadProvider);
    expect(localTime.trafficSignals).toEqual({ ids: new Set([2]), source: "injected" });
    expect(localTime.roadGraphFingerprint).toBe(`${local.roadGraphFingerprint}:time`);
  });

  it("custos da configuração chegam ao A* por tempo", async () => {
    const scenario = createIndividualScenario({
      id: "provider-prep-time-costs",
      title: "Custos do A* por tempo",
      deliveries: [
        { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } },
        { pointId: "p2", coordinate: { lat: -22.951, lng: -43.19 } },
      ],
    });
    const graph: RoadGraph = {
      coords: new Map([
        [1, { lat: -22.95, lng: -43.19 }],
        [2, { lat: -22.951, lng: -43.19 }],
      ]),
      adj: new Map([
        [1, [{ to: 2, weight: 111, wayName: "Rua A", highway: "residential" }]],
        [2, [{ to: 1, weight: 111, wayName: "Rua A", highway: "residential" }]],
      ]),
    };
    const prepare = async (timeCosts?: Record<string, unknown>) =>
      prepareLabRun({
        scenario,
        roadGraph: graph,
        trafficSignals: new Set(),
        configuration: resolveExecutionConfiguration({ recipeIds: ["imported-order-individual"], routingEngine: "local-time", assumptions: timeCosts ? { timeCosts } : undefined }),
      });
    const [from, to] = scenario.deliveries.map((d) => d.coordinate);

    const standard = await prepare();
    const slower = await prepare({ classSpeedsKmH: { residential: 12.5 } });

    expect(slower.roadProvider.profileId).not.toBe(standard.roadProvider.profileId);
    expect(slower.roadProvider.findRoute(from, to).durationSeconds).toBeCloseTo(2 * standard.roadProvider.findRoute(from, to).durationSeconds, 6);
    await expect(prepare({ classSpeedsKmH: { residential: -1 } })).rejects.toThrow(/classSpeedsKmH\.residential/);
  });

  it("calcula o retângulo de uma malha grande sem exceder o limite de argumentos", async () => {
    const coords = new Map<number, { lat: number; lng: number }>();
    for (let index = 0; index < 150_000; index++) {
      coords.set(index, { lat: (index % 1_000) / 1_000, lng: Math.floor(index / 1_000) / 1_000 });
    }
    const graph: RoadGraph = { coords, adj: new Map() };
    const scenario = createIndividualScenario({ id: "large-local-time-graph", title: "Malha grande", deliveries: [] });
    const configuration = resolveExecutionConfiguration({ recipeIds: ["imported-order-individual"], routingEngine: "local-time" });
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ elements: [] }), { status: 200 }));

    const prepared = await prepareLabRun({ scenario, roadGraph: graph, roadGraphFingerprint: "large-fixture", configuration });

    expect(prepared.roadProvider).toBeInstanceOf(TimeAwareRoadProvider);
    expect(fetch).toHaveBeenCalledOnce();
    expect(decodeURIComponent(String(fetch.mock.calls[0][1]?.body))).toContain("(0,0,0.999,0.149)");
  });

  it("sem caminho na malha não há trecho estimado (TASK-BG-093)", async () => {
    // Duas ruas sem ligação entre si: a malha não cobre o caminho de uma para a outra.
    const graph: RoadGraph = {
      coords: new Map([
        [1, { lat: -22.95, lng: -43.19 }],
        [2, { lat: -22.95, lng: -43.189 }],
        [3, { lat: -22.96, lng: -43.19 }],
        [4, { lat: -22.96, lng: -43.189 }],
      ]),
      adj: new Map([
        [1, [{ to: 2, weight: 100, wayName: "Rua A", highway: "residential" }]],
        [2, [{ to: 1, weight: 100, wayName: "Rua A", highway: "residential" }]],
        [3, [{ to: 4, weight: 100, wayName: "Rua B", highway: "residential" }]],
        [4, [{ to: 3, weight: 100, wayName: "Rua B", highway: "residential" }]],
      ]),
    };
    const scenario = createIndividualScenario({ id: "provider-prep-gap", title: "Malha partida", deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.1895 } }] });
    const config = (routingEngine: "local" | "local-time") => resolveExecutionConfiguration({ recipeIds: ["imported-order-individual"], routingEngine });
    const from = { lat: -22.95, lng: -43.1895 };
    const to = { lat: -22.96, lng: -43.1895 };

    for (const engine of ["local", "local-time"] as const) {
      const prepared = await prepareLabRun({ scenario, roadGraph: graph, configuration: config(engine), trafficSignals: new Set() });
      const leg = prepared.roadProvider.findRoute(from, to);
      expect(leg.isConnected).toBe(false);
      expect(leg.evidence?.source).not.toBe("fallback");
      const walk = prepared.walkingProvider.findWalkingCircuit(from, [to]);
      expect(walk.isConnected).toBe(false);
    }
  });

  it("usa o motor sintético quando a malha está ausente", async () => {
    const scenario = createIndividualScenario({ id: "provider-prep-no-graph", title: "Sem malha", deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } }] });
    const configuration = resolveExecutionConfiguration({ recipeIds: ["imported-order-individual"], routingEngine: "local" });

    const prepared = await prepareLabRun({ scenario, roadGraph: null, configuration });

    expect(prepared.hasGraph).toBe(false);
    expect(prepared.roadGraphFingerprint).toBe("synthetic_geodesic_v1");
  });
});
