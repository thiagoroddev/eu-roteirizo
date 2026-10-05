import { describe, expect, it } from "vitest";
import { haversine } from "../../../src/utils/routing/geo";
import type { Coordinate, Scenario } from "../core/types";
import { createIndividualScenario } from "../core/scenario";
import { createDefaultGroupingConfig, validateGroupingPartition } from "../core/grouping";
import type { LocalWalkingProvider } from "../providers/localWalkingProvider";
import { buildPreRoutingGroups, buildPreRoutingGroupsAsync } from "./preRouting";
import { DEFAULT_GROUPING_STRATEGY_ID, GROUPING_STRATEGIES, describeGroupingStrategy, getGroupingStrategy, SEQUENTIAL_GROUPING_ID } from "./strategies";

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

describe("grouping/strategies.ts - catalogo de receitas de agrupamento inicial (TASK-BG-046)", () => {
  it("catalogo com ids unicos, padrao hierarquico e legado; valor antigo usa o padrao", () => {
    const ids = GROUPING_STRATEGIES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const strategy of GROUPING_STRATEGIES) {
      expect(strategy.name.length).toBeGreaterThan(0);
      expect(strategy.description.length).toBeGreaterThan(0);
    }
    expect(ids).toContain(DEFAULT_GROUPING_STRATEGY_ID);
    expect(ids).toContain(SEQUENTIAL_GROUPING_ID);
    expect(getGroupingStrategy("nao-existe").id).toBe(DEFAULT_GROUPING_STRATEGY_ID);
    expect(createDefaultGroupingConfig({ strategy: "density" }).strategy).toBe(DEFAULT_GROUPING_STRATEGY_ID);
    expect(createDefaultGroupingConfig({}).strategy).toBe(DEFAULT_GROUPING_STRATEGY_ID);
    // Rodada salva antes do catálogo foi agrupada pelo guloso: o dossiê diz isso.
    expect(describeGroupingStrategy("density")).toContain(getGroupingStrategy(SEQUENTIAL_GROUPING_ID).name);
    expect(describeGroupingStrategy(DEFAULT_GROUPING_STRATEGY_ID)).toBe(getGroupingStrategy(DEFAULT_GROUPING_STRATEGY_ID).name);
  });

  for (const strategy of GROUPING_STRATEGIES) {
    it(`toda receita do catalogo respeita limites, extremos e conservacao: ${strategy.id}`, async () => {
      // Seis endereços próximos, com pacotes variados, e um fixado como início da rota.
      const points = [at(0, 0), at(15, 0), at(30, 0), at(0, 20), at(15, 20), at(30, 20)];
      const packages = [8, 8, 1, 2, 3, 1];
      const raw = createIndividualScenario({
        id: "scen-catalogo",
        title: "Catalogo",
        deliveries: points.map((coordinate, i) => ({
          pointId: `K${i + 1}`,
          coordinate,
          packages: Array.from({ length: packages[i] }, (_, k) => ({ id: `pkgK${i + 1}_${k + 1}` })),
          importedSequence: i + 1,
        })),
      });
      const fixedId = raw.deliveries[5].id;
      const scenario: Scenario = { ...raw, endpoints: { start: { kind: "fixedDelivery", deliveryId: fixedId }, end: { kind: "free" } } };
      const config = { enabled: true, strategy: strategy.id, maxPackagesPerStop: 15, maxWalkFromStopMeters: 1000, maxLoopStreetMeters: 1000 };
      for (const result of [buildPreRoutingGroups(scenario, walking(), config), await buildPreRoutingGroupsAsync(scenario, walking(), config)]) {
        const validation = validateGroupingPartition(scenario, result.stops);
        expect(validation.isValid && validation.isComplete).toBe(true);
        // Sacola: nenhuma parada agrupada passa de 15 pacotes (8 + 8 nunca juntos).
        for (const stop of result.stops.filter((s) => s.deliveryIds.length > 1)) expect(stop.packageCount).toBeLessThanOrEqual(15);
        // Entrega fixada como início fica sozinha.
        expect(result.stops.find((s) => s.deliveryIds.includes(fixedId))?.deliveryIds).toEqual([fixedId]);
      }
    });

    it(`cancelamento interrompe toda receita: ${strategy.id}`, async () => {
      const scenario = createIndividualScenario({
        id: "scen-cancelado",
        title: "Cancelado",
        deliveries: [at(0, 0), at(20, 0), at(40, 0)].map((coordinate, i) => ({ pointId: `X${i + 1}`, coordinate, packages: [{ id: `pkgX${i + 1}` }], importedSequence: i + 1 })),
      });
      const abort = new AbortController();
      abort.abort("Cancelado pelo teste");
      await expect(buildPreRoutingGroupsAsync(scenario, walking(), { enabled: true, strategy: strategy.id, budget: { signal: abort.signal } })).rejects.toThrow("Cancelado pelo teste");
    });

    it(`limite de circuito conta o trecho final em toda receita: ${strategy.id}`, async () => {
      // Pontos em frente a 40 m um do outro e pinos 30 m para dentro: circuito 80 m + 120 m de trecho final = 200 m.
      const curbA = at(0, 0);
      const curbB = at(40, 0);
      const scenario = createIndividualScenario({
        id: "scen-circuito-catalogo",
        title: "Circuito",
        deliveries: [curbA, curbB].map((curb, i) => ({
          pointId: `C${i + 1}`,
          coordinate: { lat: curb.lat + 30 / 111_195, lng: curb.lng },
          roadProjection: { position: curb },
          estimatedAccessMeters: 30,
          packages: [{ id: `pkgC${i + 1}` }],
          importedSequence: i + 1,
        })),
      });
      const sizes = async (loop: number) => {
        const config = { enabled: true, strategy: strategy.id, maxWalkFromStopMeters: 1000, maxLoopStreetMeters: loop };
        return [buildPreRoutingGroups(scenario, walking(), config), await buildPreRoutingGroupsAsync(scenario, walking(), config)].map((r) => r.stops.map((s) => s.deliveryIds.length).sort());
      };
      expect(await sizes(150)).toEqual([
        [1, 1],
        [1, 1],
      ]);
      expect(await sizes(200)).toEqual([[2], [2]]);
    });
  }
});
