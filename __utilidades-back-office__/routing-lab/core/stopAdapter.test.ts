import { describe, expect, it, vi } from "vitest";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import type { LocalWalkingProvider } from "../providers/localWalkingProvider";
import { evaluateGroupedSolution } from "./evaluateGrouped";
import { isPedestrianCostInvariant, prepareStopSequenceAdapter, reconstructGroupedSolution } from "./stopAdapter";
import type { LabStop, NormalizedDelivery, Scenario } from "./types";

const createMockDelivery = (id: string, lat: number, lng: number, accessMeters = 5, projLat = lat, projLng = lng): NormalizedDelivery => ({
  id,
  pointId: `pt-${id}`,
  coordinate: { lat, lng },
  roadProjection: { position: { lat: projLat, lng: projLng } },
  estimatedAccessMeters: accessMeters,
  packages: [{ id: `${id}-pkg1` }],
  importedSequence: 1,
});

const createMockScenario = (deliveries: NormalizedDelivery[]): Scenario => ({
  id: "scenario-stop-adapter-test",
  revision: 1,
  title: "Cenário de Teste Stop Adapter",
  importedAt: new Date().toISOString(),
  deliveries,
  importedOrder: deliveries.map((d) => d.id),
  endpoints: {
    start: { kind: "free" },
    end: { kind: "free" },
  },
});

describe("core/stopAdapter.ts - Adaptador Canônico de Paradas", () => {
  const dummyRoadProvider = {
    findRoute: vi.fn((from, to) => ({
      distanceMeters: 300,
      durationSeconds: 30,
      path: [from, to],
      streetNames: ["Rua A"],
      isConnected: true,
    })),
  } as unknown as RoadRoutingProvider;

  const dummyWalkingProvider = {
    findWalkingCircuit: vi.fn((anchor, waypoints) => ({
      distanceMeters: 50,
      durationSeconds: 50,
      path: [anchor, ...waypoints, anchor],
      segments: [],
      isConnected: true,
      evidence: {
        source: "network" as const,
        category: "network" as const,
        providerId: "test-walking",
        isNetworkProven: true,
        isCoincident: false,
      },
    })),
    findWalkingSegment: vi.fn(),
  } as unknown as LocalWalkingProvider;

  it("ordenar duas paradas conserva todos os membros e circuitos", () => {
    const dA = createMockDelivery("dA", -23.551, -46.631, 3);
    const dB = createMockDelivery("dB", -23.552, -46.632, 4);
    const dC = createMockDelivery("dC", -23.561, -46.641, 5);
    const scenario = createMockScenario([dA, dB, dC]);

    const stop1: LabStop = {
      id: "stop_1",
      anchor: { position: { lat: -23.55, lng: -46.63 } },
      deliveryIds: ["dA", "dB"],
      packageCount: 2,
      kind: "grouped",
    };

    const stop2: LabStop = {
      id: "stop_2",
      anchor: { position: { lat: -23.56, lng: -46.64 } },
      deliveryIds: ["dC"],
      packageCount: 1,
      kind: "singleton",
    };

    const adapter = prepareStopSequenceAdapter([stop1, stop2], scenario);
    expect(adapter.totalDeliveriesCovered).toBe(3);
    expect(adapter.totalPackagesCovered).toBe(3);
    expect(adapter.nodes).toHaveLength(2);

    // Recompõe na ordem invertida: [stop_2, stop_1]
    const result = reconstructGroupedSolution(["stop_2", "stop_1"], adapter, scenario, dummyRoadProvider, dummyWalkingProvider);

    expect(result.stopSequence).toEqual(["stop_2", "stop_1"]);
    expect(result.stops).toHaveLength(2);

    // Confere que todos os membros e pacotes permanecem intactos
    const reconstructedDlvIds = result.stops.flatMap((s) => s.deliveryIds);
    expect(reconstructedDlvIds).toContain("dA");
    expect(reconstructedDlvIds).toContain("dB");
    expect(reconstructedDlvIds).toContain("dC");
    expect(result.metrics.deliveryCount).toBe(3);
    expect(result.metrics.packageCount).toBe(3);
    expect(result.validity).toBe("valid");
  });

  it("singleton conserva acesso pedestre e não herda âncora de grupo humano", () => {
    // Entrega com projeção própria e acesso de 12 metros
    const dSingle = createMockDelivery("dSingle", -23.55, -46.63, 12, -23.5501, -46.6301);
    const scenario = createMockScenario([dSingle]);

    // Simula uma parada singleton configurada inadvertidamente com a âncora de um grupo humano antigo
    const foreignHumanAnchor = { position: { lat: -23.599, lng: -46.699 } };
    const singletonStop: LabStop = {
      id: "stop_singleton",
      anchor: foreignHumanAnchor, // âncora estranha
      deliveryIds: ["dSingle"],
      packageCount: 1,
      kind: "singleton",
    };

    const adapter = prepareStopSequenceAdapter([singletonStop], scenario);
    const adaptedStop = adapter.stops[0];

    // O singleton não deve herdar a âncora alheia; deve adotar a sua projeção viária própria
    expect(adaptedStop.anchor.position.lat).toBe(-23.5501);
    expect(adaptedStop.anchor.position.lng).toBe(-46.6301);
    expect(adaptedStop.anchor.position).not.toEqual(foreignHumanAnchor.position);

    // O acesso pedestre original (12m) é mantido nas entregas associadas
    const associatedDeliveries = adapter.stopToDeliveriesMap.get("stop_singleton");
    expect(associatedDeliveries).toHaveLength(1);
    expect(associatedDeliveries![0].estimatedAccessMeters).toBe(12);
  });

  it("mantém a âncora movida de parada unitária quando a receita forma as próprias paradas", () => {
    const delivery = createMockDelivery("dMoved", -23.55, -46.63, 12, -23.5501, -46.6301);
    const movedAnchor = { position: { lat: -23.5503, lng: -46.6299 }, streetName: "Rua do Laço" };
    const stop: LabStop = { id: "stop_moved", anchor: movedAnchor, deliveryIds: ["dMoved"], packageCount: 1, kind: "singleton" };

    expect(prepareStopSequenceAdapter([stop], createMockScenario([delivery]), { preserveSingletonAnchors: true }).stops[0].anchor).toEqual(movedAnchor);
    // Sem a opção, continua valendo a projeção própria do endereço.
    expect(prepareStopSequenceAdapter([stop], createMockScenario([delivery])).stops[0].anchor.position).toEqual({ lat: -23.5501, lng: -46.6301 });
  });

  it("solução nativa e adaptada idênticas recebem a mesma avaliação física", () => {
    const d1 = createMockDelivery("d1", -23.551, -46.631, 4);
    const d2 = createMockDelivery("d2", -23.552, -46.632, 4);
    const scenario = createMockScenario([d1, d2]);

    const stopA: LabStop = {
      id: "stop_A",
      anchor: { position: { lat: -23.55, lng: -46.63 } },
      deliveryIds: ["d1", "d2"],
      packageCount: 2,
      kind: "grouped",
    };

    // 1. Avaliação direta nativa (como emitida por um solver nativo com paradas)
    const nativeEval = evaluateGroupedSolution(scenario, [stopA], dummyRoadProvider, dummyWalkingProvider);

    // 2. Avaliação via Stop Adapter
    const adapter = prepareStopSequenceAdapter([stopA], scenario);
    const adaptedEval = reconstructGroupedSolution(["stop_A"], adapter, scenario, dummyRoadProvider, dummyWalkingProvider);

    // 3. Devem produzir exatamente a mesma avaliação física em todas as grandezas
    expect(adaptedEval.metrics.vehicleDistanceMeters).toBe(nativeEval.metrics.vehicleDistanceMeters);
    expect(adaptedEval.metrics.vehicleTravelSeconds).toBe(nativeEval.metrics.vehicleTravelSeconds);
    expect(adaptedEval.metrics.walkStreetMeters).toBe(nativeEval.metrics.walkStreetMeters);
    expect(adaptedEval.metrics.estimatedAccessMeters).toBe(nativeEval.metrics.estimatedAccessMeters);
    expect(adaptedEval.metrics.walkingSeconds).toBe(nativeEval.metrics.walkingSeconds);
    expect(adaptedEval.metrics.serviceSeconds).toBe(nativeEval.metrics.serviceSeconds);
    expect(adaptedEval.metrics.stopOverheadSeconds).toBe(nativeEval.metrics.stopOverheadSeconds);
    expect(adaptedEval.metrics.totalModeledTimeSeconds).toBe(nativeEval.metrics.totalModeledTimeSeconds);
    expect(adaptedEval.validity).toBe(nativeEval.validity);
  });

  it("permutação preserva custo constante e alteração de âncora invalida a reutilização", () => {
    const d1 = createMockDelivery("d1", -23.55, -46.63, 5);
    const d2 = createMockDelivery("d2", -23.56, -46.64, 5);
    const scenario = createMockScenario([d1, d2]);

    const stop1: LabStop = {
      id: "stop_1",
      anchor: { position: { lat: -23.55, lng: -46.63 } },
      deliveryIds: ["d1"],
      packageCount: 1,
      kind: "singleton",
    };
    const stop2: LabStop = {
      id: "stop_2",
      anchor: { position: { lat: -23.56, lng: -46.64 } },
      deliveryIds: ["d2"],
      packageCount: 1,
      kind: "singleton",
    };

    const adapter = prepareStopSequenceAdapter([stop1, stop2], scenario);

    // 1. Permutação das paradas: a partição e as âncoras são as mesmas, logo o custo interno é invariante
    const permutedStops: LabStop[] = [stop2, stop1];
    expect(isPedestrianCostInvariant(adapter, permutedStops)).toBe(true);

    // 2. Alteração de âncora: move a âncora de stop_1
    const alteredAnchorStops: LabStop[] = [
      {
        ...stop1,
        anchor: { position: { lat: -23.5599, lng: -46.6399 } }, // alterou coordenada!
      },
      stop2,
    ];
    expect(isPedestrianCostInvariant(adapter, alteredAnchorStops)).toBe(false);

    // 3. Alteração de membro: troca os membros das paradas
    const alteredMemberStops: LabStop[] = [
      { ...stop1, deliveryIds: ["d2"] },
      { ...stop2, deliveryIds: ["d1"] },
    ];
    expect(isPedestrianCostInvariant(adapter, alteredMemberStops)).toBe(false);
  });
});
