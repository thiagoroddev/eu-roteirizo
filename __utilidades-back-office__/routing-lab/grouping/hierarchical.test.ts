import { describe, expect, it } from "vitest";
import { haversine } from "../../../src/utils/routing/geo";
import type { Coordinate, Scenario } from "../core/types";
import { createIndividualScenario } from "../core/scenario";
import type { LocalWalkingProvider } from "../providers/localWalkingProvider";
import { buildPreRoutingGroups, buildPreRoutingGroupsAsync } from "./preRouting";
import { HIERARCHICAL_GROUPING_ID, SEQUENTIAL_GROUPING_ID } from "./strategies";

// Caminhada pela rede = linha reta (o circuito soma os trechos), para o teste medir só a regra de agrupamento.
const walking = () =>
  ({
    findWalkingSegment: (from: Coordinate, to: Coordinate) => {
      const d = Math.round(haversine(from, to));
      return {
        distanceMeters: d,
        durationSeconds: d,
        path: [from, to],
        streetNames: [],
        isConnected: true,
        evidence: { source: "network", category: "network", providerId: "t", isNetworkProven: true, isCoincident: d === 0 },
      };
    },
    findWalkingCircuit: (anchor: Coordinate, waypoints: readonly Coordinate[]) => {
      const hops = [anchor, ...waypoints, anchor];
      const total = hops.slice(1).reduce((sum, to, i) => sum + Math.round(haversine(hops[i], to)), 0);
      return {
        distanceMeters: total,
        durationSeconds: total,
        path: hops,
        segments: [],
        isConnected: true,
        evidence: { source: "network", category: "network", providerId: "t", isNetworkProven: true, isCoincident: false },
      };
    },
  }) as unknown as LocalWalkingProvider;

const BASE = { lat: -22.984, lng: -43.205 };
const at = (east: number, north: number): Coordinate => ({ lat: BASE.lat + north / 111_195, lng: BASE.lng + east / (111_195 * Math.cos((BASE.lat * Math.PI) / 180)) });
const scenarioOf = (points: readonly Coordinate[], packages: readonly number[] = []): Scenario =>
  createIndividualScenario({
    id: "scen-hierarquico",
    title: "Hierarquico",
    deliveries: points.map((coordinate, i) => ({
      pointId: `H${i + 1}`,
      coordinate,
      packages: Array.from({ length: packages[i] ?? 1 }, (_, k) => ({ id: `pkgH${i + 1}_${k + 1}` })),
      importedSequence: i + 1,
    })),
  });
const reorder = (scenario: Scenario, order: readonly number[]): Scenario => {
  const deliveries = order.map((i, position) => ({ ...scenario.deliveries[i], importedSequence: position + 1 }));
  return { ...scenario, deliveries, importedOrder: deliveries.map((d) => d.id) };
};
const shape = (stops: readonly { id: string; anchor: { position: Coordinate }; deliveryIds: readonly string[] }[]) =>
  stops.map((s) => ({ id: s.id, anchor: s.anchor.position, members: [...s.deliveryIds].sort() })).sort((a, b) => a.id.localeCompare(b.id));

describe("grouping/hierarchical.ts - receita Hierarquico por proximidade (TASK-BG-046)", () => {
  it("mesma particao com o romaneio em qualquer ordem", async () => {
    // Dois aglomerados e dois isolados: a ordem da planilha não pode mudar paradas, âncoras nem membros.
    const scenario = scenarioOf([at(0, 0), at(30, 0), at(60, 0), at(30, 40), at(200, 0), at(230, 10), at(215, 50), at(120, 0), at(400, 0)]);
    const config = { enabled: true, strategy: HIERARCHICAL_GROUPING_ID, searchRadiusMeters: 150, maxWalkFromStopMeters: 100, maxLoopStreetMeters: 400 };
    const reference = shape(buildPreRoutingGroups(scenario, walking(), config).stops);
    const orders = [
      [8, 7, 6, 5, 4, 3, 2, 1, 0],
      [4, 0, 7, 2, 8, 6, 1, 5, 3],
      [3, 6, 0, 5, 2, 8, 4, 1, 7],
    ];
    for (const order of orders) {
      expect(shape(buildPreRoutingGroups(reorder(scenario, order), walking(), config).stops)).toEqual(reference);
      expect(shape((await buildPreRoutingGroupsAsync(reorder(scenario, order), walking(), config)).stops)).toEqual(reference);
    }
    // A receita legado depende da ordem: sinal de que o teste distingue as duas.
    const legacy = { ...config, strategy: SEQUENTIAL_GROUPING_ID };
    const legacyShapes = orders.map((order) => JSON.stringify(shape(buildPreRoutingGroups(reorder(scenario, order), walking(), legacy).stops)));
    expect(new Set(legacyShapes).size).toBeGreaterThan(1);
  });

  it("junta primeiro o par que menos aumenta a caminhada e ancora no melhor ponto", () => {
    // A, B e C numa linha (0, 30 e 50 m) e sacola de 2 pacotes: só cabem pares. B-C (20 m) aumenta menos que A-B (30 m).
    const pairs = scenarioOf([at(0, 0), at(30, 0), at(50, 0)]);
    const pairStops = buildPreRoutingGroups(pairs, walking(), {
      enabled: true,
      strategy: HIERARCHICAL_GROUPING_ID,
      maxPackagesPerStop: 2,
      maxWalkFromStopMeters: 1000,
      maxLoopStreetMeters: 1000,
    }).stops;
    expect(pairStops.map((s) => [...s.deliveryIds].sort())).toContainEqual(["del_H2", "del_H3"]);

    // A, B e C a 0, 40 e 80 m com no máximo 50 m a pé desde a parada: só a âncora em frente a B serve aos três.
    const line = scenarioOf([at(0, 0), at(40, 0), at(80, 0)]);
    const stops = buildPreRoutingGroups(line, walking(), { enabled: true, strategy: HIERARCHICAL_GROUPING_ID, maxWalkFromStopMeters: 50, maxLoopStreetMeters: 1000 }).stops;
    expect(stops).toHaveLength(1);
    expect(haversine(stops[0].anchor.position, line.deliveries[1].coordinate)).toBeLessThan(0.5);
  });
});
