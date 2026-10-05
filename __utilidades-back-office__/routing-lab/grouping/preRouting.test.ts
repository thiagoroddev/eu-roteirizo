import { describe, expect, it, vi } from "vitest";
import { haversine } from "../../../src/utils/routing/geo";
import type { Coordinate, NormalizedDelivery, Scenario } from "../core/types";
import { at, blockGraph } from "../core/__fixtures__/blockGraph";
import { createIndividualScenario } from "../core/scenario";
import { assignVehicleAnchors } from "../core/vehicleAnchor";
import { LocalWalkingProvider, type WalkingCircuitResult, type WalkingRouteSegment } from "../providers/localWalkingProvider";
import { buildPreRoutingGroups, buildPreRoutingGroupsAsync } from "./preRouting";
import { SEQUENTIAL_GROUPING_ID } from "./strategies";

const makeDelivery = (id: string, lat: number, lng: number, pkgCount = 1, accessMeters = 5, seq = 1): NormalizedDelivery => ({
  id: `del_${id}`,
  pointId: id,
  coordinate: { lat, lng },
  roadProjection: { position: { lat, lng } },
  estimatedAccessMeters: accessMeters,
  packages: Array.from({ length: pkgCount }, (_, i) => ({ id: `pkg_${id}_${i + 1}` })),
  importedSequence: seq,
});

describe("grouping/preRouting.ts - Agrupador Inicial Reutilizável", () => {
  it("cadeia próxima não viola raio máximo da âncora", () => {
    // Ponto A (âncora)
    const delA = makeDelivery("A", -23.55, -46.63, 1, 5, 1);

    // Ponto B: ~80m ao norte de A (0.000720 deg lat ≈ 80m)
    const delB = makeDelivery("B", -23.55072, -46.63, 1, 5, 2);

    // Ponto C: ~80m ao norte de B, mas ~160m de A (0.001440 deg lat ≈ 160m)
    const delC = makeDelivery("C", -23.55144, -46.63, 1, 5, 3);

    // Verifica distâncias geográficas haversine reais
    const distAB = haversine(delA.coordinate, delB.coordinate);
    const distBC = haversine(delB.coordinate, delC.coordinate);
    const distAC = haversine(delA.coordinate, delC.coordinate);

    expect(distAB).toBeLessThan(100);
    expect(distBC).toBeLessThan(100);
    expect(distAC).toBeGreaterThan(150);

    const scenario: Scenario = {
      id: "scen-chain",
      revision: 1,
      title: "Cadeia Transitiva",
      importedAt: new Date().toISOString(),
      deliveries: [delA, delB, delC],
      importedOrder: [delA.id, delB.id, delC.id],
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
    };

    // Provedor que conecta qualquer ponto baseado em haversine
    const walkingProvider = {
      findWalkingCircuit: vi.fn((anchor: Coordinate, waypoints: readonly Coordinate[]) => {
        let total = 0;
        let prev = anchor;
        for (const wp of waypoints) {
          total += haversine(prev, wp);
          prev = wp;
        }
        total += haversine(prev, anchor);
        return {
          distanceMeters: Math.round(total),
          durationSeconds: Math.round(total),
          path: [anchor, ...waypoints, anchor],
          segments: [],
          isConnected: true,
          evidence: {
            source: "network" as const,
            category: "network" as const,
            providerId: "test-walking",
            profileId: "test",
            reason: "test",
            isNetworkProven: true,
            isCoincident: false,
          },
        } as WalkingCircuitResult;
      }),
      findWalkingSegment: vi.fn(
        (from: Coordinate, to: Coordinate) =>
          ({
            distanceMeters: Math.round(haversine(from, to)),
            durationSeconds: Math.round(haversine(from, to)),
            path: [from, to],
            streetNames: [],
            isConnected: true,
            evidence: {
              source: "network" as const,
              category: "network" as const,
              providerId: "test-walking",
              profileId: "test",
              reason: "test",
              isNetworkProven: true,
              isCoincident: false,
            },
          }) as WalkingRouteSegment
      ),
    } as unknown as LocalWalkingProvider;

    // Com searchRadiusMeters = 100:
    // A é semente do grupo 1.
    // B está a ~80m de A (<= 100m) -> aceito no grupo de A.
    // C está a ~80m de B, MAS a ~160m de A (> 100m da âncora) -> REJEITADO no grupo de A!
    const result = buildPreRoutingGroups(scenario, walkingProvider, {
      enabled: true,
      // Testa o funcionamento interno do agrupamento legado (TASK-BG-046).
      strategy: SEQUENTIAL_GROUPING_ID,
      searchRadiusMeters: 100,
      // Isola a regra do raio: os limites a pe do card (padrao 60/120, TASK-BG-038) ficam folgados aqui.
      maxWalkFromStopMeters: 1000,
      maxLoopStreetMeters: 1000,
    });

    // Deve produzir 2 paradas: stop_g1 (com A e B) e stop_C (singleton com C)
    expect(result.stops).toHaveLength(2);

    const groupWithA = result.stops.find((s) => s.deliveryIds.includes("del_A"));
    expect(groupWithA).toBeDefined();
    expect(groupWithA?.deliveryIds).toHaveLength(2);
    expect(groupWithA?.deliveryIds).toContain("del_A");
    expect(groupWithA?.deliveryIds).toContain("del_B");
    expect(groupWithA?.kind).toBe("grouped");

    const groupWithC = result.stops.find((s) => s.deliveryIds.includes("del_C"));
    expect(groupWithC).toBeDefined();
    expect(groupWithC?.deliveryIds).toEqual(["del_C"]);
    expect(groupWithC?.kind).toBe("singleton");

    // Registro formal da exclusão de C por raio
    expect(result.exclusionReasons["del_C"]).toBeDefined();
    expect(result.exclusionReasons["del_C"][0]).toContain("exceeded_search_radius");
  });

  it("circuito longo rejeita membro mesmo dentro do raio", () => {
    const delA = makeDelivery("A", -23.55, -46.63, 1, 5, 1);
    // Ponto D está a apenas 60m geograficamente de A
    const delD = makeDelivery("D", -23.55054, -46.63, 1, 5, 2);

    const distAD = haversine(delA.coordinate, delD.coordinate);
    expect(distAD).toBeLessThan(70);

    const scenario: Scenario = {
      id: "scen-long-circuit",
      revision: 1,
      title: "Circuito Longo",
      importedAt: new Date().toISOString(),
      deliveries: [delA, delD],
      importedOrder: [delA.id, delD.id],
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
    };

    // Provedor que simula um desvio viário: para atender D a pé, o circuito tem 350m
    const walkingProvider = {
      findWalkingCircuit: vi.fn((anchor: Coordinate, waypoints: readonly Coordinate[]) => {
        const isWithD = waypoints.some((w: Coordinate) => w.lat === delD.coordinate.lat);
        const dist = isWithD && waypoints.length > 1 ? 350 : 20;
        return {
          distanceMeters: dist,
          durationSeconds: dist,
          path: [anchor, ...waypoints, anchor],
          segments: [],
          isConnected: true,
          evidence: {
            source: "network" as const,
            category: "network" as const,
            providerId: "test-walking",
            profileId: "test",
            reason: "test",
            isNetworkProven: true,
            isCoincident: false,
          },
        } as WalkingCircuitResult;
      }),
      findWalkingSegment: vi.fn(
        () =>
          ({
            distanceMeters: 50,
            durationSeconds: 50,
            path: [],
            streetNames: [],
            isConnected: true,
            evidence: {
              source: "network" as const,
              category: "network" as const,
              providerId: "test-walking",
              profileId: "test",
              reason: "test",
              isNetworkProven: true,
              isCoincident: false,
            },
          }) as WalkingRouteSegment
      ),
    } as unknown as LocalWalkingProvider;

    // Raio de 100m permitiria D geograficamente, mas maxLoopStreetMeters de 200m deve barrar D
    const result = buildPreRoutingGroups(scenario, walkingProvider, {
      enabled: true,
      // Testa o funcionamento interno do agrupamento legado (TASK-BG-046).
      strategy: SEQUENTIAL_GROUPING_ID,
      searchRadiusMeters: 100,
      maxLoopStreetMeters: 200, // circuito de 350m excede 200m!
    });

    expect(result.stops).toHaveLength(2);
    expect(result.stops[0].deliveryIds).toEqual(["del_A"]);
    expect(result.stops[1].deliveryIds).toEqual(["del_D"]);

    expect(result.exclusionReasons["del_D"]).toBeDefined();
    expect(result.exclusionReasons["del_D"][0]).toContain("exceeded_max_loop_street");
  });

  it("conserva cada ponto e pacote exatamente uma vez sem referência humana", () => {
    const d1 = makeDelivery("1", -23.55, -46.63, 2, 5, 1);
    const d2 = makeDelivery("2", -23.5504, -46.63, 3, 5, 2); // ~44m de 1 -> agrupa com 1
    const d3 = makeDelivery("3", -23.5508, -46.63, 1, 5, 3); // ~88m de 1 -> agrupa com 1
    const d4 = makeDelivery("4", -23.57, -46.65, 4, 10, 4); // distante -> novo grupo
    const d5 = makeDelivery("5", -23.5703, -46.65, 2, 10, 5); // ~33m de 4 -> agrupa com 4

    const deliveries = [d1, d2, d3, d4, d5];
    const totalExpectedPackages = 2 + 3 + 1 + 4 + 2; // 12 pacotes

    const scenario: Scenario = {
      id: "scen-full-universe",
      revision: 1,
      title: "Conservação de Universo",
      importedAt: new Date().toISOString(),
      deliveries,
      importedOrder: deliveries.map((d) => d.id),
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
    };

    const walkingProvider = {
      findWalkingCircuit: vi.fn(
        (anchor: Coordinate, waypoints: readonly Coordinate[]) =>
          ({
            distanceMeters: waypoints.length * 40,
            durationSeconds: waypoints.length * 40,
            path: [anchor, ...waypoints, anchor],
            segments: [],
            isConnected: true,
            evidence: {
              source: "network" as const,
              category: "network" as const,
              providerId: "test-walking",
              profileId: "test",
              reason: "test",
              isNetworkProven: true,
              isCoincident: false,
            },
          }) as WalkingCircuitResult
      ),
      findWalkingSegment: vi.fn(
        () =>
          ({
            distanceMeters: 20,
            durationSeconds: 20,
            path: [],
            streetNames: [],
            isConnected: true,
            evidence: {
              source: "network" as const,
              category: "network" as const,
              providerId: "test-walking",
              profileId: "test",
              reason: "test",
              isNetworkProven: true,
              isCoincident: false,
            },
          }) as WalkingRouteSegment
      ),
    } as unknown as LocalWalkingProvider;

    const result = buildPreRoutingGroups(scenario, walkingProvider, {
      enabled: true,
      searchRadiusMeters: 100,
      maxPackagesPerStop: 15,
      // Folgado: o teste confere a conservação. Com o trecho final o circuito de [1, 2, 3] anda 150 m (TASK-BG-043).
      maxLoopStreetMeters: 200,
    });

    // Deve agrupar em 2 grupos: [1, 2, 3] e [4, 5]
    expect(result.stops).toHaveLength(2);
    expect(result.stops[0].kind).toBe("grouped");
    expect(result.stops[1].kind).toBe("grouped");

    // Conservação exata de todos os pacotes
    const totalActualPackages = result.stops.reduce((sum, s) => sum + s.packageCount, 0);
    expect(totalActualPackages).toBe(totalExpectedPackages);

    // Todas as entregas mapeadas exatamente uma vez
    const allDeliveryIds = result.stops.flatMap((s) => s.deliveryIds);
    expect(allDeliveryIds.sort()).toEqual(deliveries.map((d) => d.id).sort());

    // Assinatura gerada e consistente
    expect(result.partitionSignature).toBeDefined();
    expect(result.partitionSignature).toHaveLength(64);
  });

  it("fixedDelivery de início e fim permanecem em singletons dedicados", () => {
    // Entregas muito próximas geograficamente (distância de apenas ~10m)
    const delStart = makeDelivery("start", -23.55, -46.63, 1, 5, 1);
    const delNeighbor = makeDelivery("neighbor", -23.55009, -46.63, 2, 5, 2);
    const delEnd = makeDelivery("end", -23.55018, -46.63, 1, 5, 3);

    const scenario: Scenario = {
      id: "scen-fixed-endpoints",
      revision: 1,
      title: "Extremos Fixados",
      importedAt: new Date().toISOString(),
      deliveries: [delStart, delNeighbor, delEnd],
      importedOrder: [delStart.id, delNeighbor.id, delEnd.id],
      endpoints: {
        start: { kind: "fixedDelivery", deliveryId: delStart.id },
        end: { kind: "fixedDelivery", deliveryId: delEnd.id },
      },
    };

    const walkingProvider = {
      findWalkingCircuit: vi.fn(
        (anchor: Coordinate, waypoints: readonly Coordinate[]) =>
          ({
            distanceMeters: 20,
            durationSeconds: 20,
            path: [anchor, ...waypoints, anchor],
            segments: [],
            isConnected: true,
            evidence: {
              source: "network" as const,
              category: "network" as const,
              providerId: "test-walking",
              profileId: "test",
              reason: "test",
              isNetworkProven: true,
              isCoincident: false,
            },
          }) as WalkingCircuitResult
      ),
      findWalkingSegment: vi.fn(
        () =>
          ({
            distanceMeters: 10,
            durationSeconds: 10,
            path: [],
            streetNames: [],
            isConnected: true,
            evidence: {
              source: "network" as const,
              category: "network" as const,
              providerId: "test-walking",
              profileId: "test",
              reason: "test",
              isNetworkProven: true,
              isCoincident: false,
            },
          }) as WalkingRouteSegment
      ),
    } as unknown as LocalWalkingProvider;

    // Mesmo com raio amplo de 150m (que abarcaria todas juntas):
    // delStart e delEnd são fixedDelivery, logo DEVEM permanecer como singletons dedicados!
    const result = buildPreRoutingGroups(scenario, walkingProvider, {
      enabled: true,
      searchRadiusMeters: 150,
    });

    // Cada uma das 3 entregas deve ser uma parada singleton dedicada
    expect(result.stops).toHaveLength(3);

    const stopStart = result.stops.find((s) => s.deliveryIds.includes(delStart.id));
    expect(stopStart?.kind).toBe("singleton");
    expect(stopStart?.deliveryIds).toEqual([delStart.id]);

    const stopEnd = result.stops.find((s) => s.deliveryIds.includes(delEnd.id));
    expect(stopEnd?.kind).toBe("singleton");
    expect(stopEnd?.deliveryIds).toEqual([delEnd.id]);

    const stopNeighbor = result.stops.find((s) => s.deliveryIds.includes(delNeighbor.id));
    expect(stopNeighbor?.kind).toBe("singleton");
    expect(stopNeighbor?.deliveryIds).toEqual([delNeighbor.id]);
  });

  it("bloco cancelado não publica partição incompleta como válida", async () => {
    const del1 = makeDelivery("1", -23.55, -46.63, 1, 5, 1);
    const del2 = makeDelivery("2", -23.5501, -46.6301, 1, 5, 2);
    const del3 = makeDelivery("3", -23.5502, -46.6302, 1, 5, 3);

    const scenario: Scenario = {
      id: "scen-cancel",
      revision: 1,
      title: "Cenário Cancelamento",
      importedAt: new Date().toISOString(),
      deliveries: [del1, del2, del3],
      importedOrder: [del1.id, del2.id, del3.id],
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
    };

    const abortController = new AbortController();
    let circuitCalls = 0;
    const walkingProvider = {
      findWalkingCircuit: vi.fn(() => {
        circuitCalls++;
        if (circuitCalls >= 1) {
          abortController.abort("Cancelado durante agrupamento");
        }
        return {
          distanceMeters: 50,
          durationSeconds: 30,
          path: [],
          streetNames: [],
          isConnected: true,
          evidence: {
            source: "network" as const,
            category: "network" as const,
            providerId: "mock",
            reason: "test",
            isNetworkProven: true,
            isCoincident: false,
          },
        };
      }),
    } as unknown as LocalWalkingProvider;

    await expect(
      buildPreRoutingGroupsAsync(scenario, walkingProvider, {
        enabled: true,
        // Testa o funcionamento interno do agrupamento legado (TASK-BG-046).
        strategy: SEQUENTIAL_GROUPING_ID,
        budget: { signal: abortController.signal },
        chunkSize: 1,
      })
    ).rejects.toThrow("Cancelado durante agrupamento");
  });

  it("ancora da parada agrupada fica na malha fora dos enderecos", async () => {
    // Dois pinos dentro dos lotes, a ~100 m um do outro: viram uma parada só, e o carro para na rua.
    const graph = blockGraph();
    const raw = createIndividualScenario({
      id: "scen-anchor-on-road",
      title: "Âncora na malha",
      deliveries: [
        { pointId: "A", coordinate: at(100, 30), packages: [{ id: "pkg_A" }], importedSequence: 1 },
        { pointId: "B", coordinate: at(200, 25), packages: [{ id: "pkg_B" }], importedSequence: 2 },
      ],
    });
    const { scenario } = assignVehicleAnchors(raw, graph);
    const walkingProvider = new LocalWalkingProvider(graph, { fallbackOnUnreachable: true });

    // Isola a regra da ancora na malha: B esta a ~100 m a pe, acima do padrao de 60 m do card (TASK-BG-038).
    const folgado = { maxWalkFromStopMeters: 1000, maxLoopStreetMeters: 1000 };
    for (const result of [buildPreRoutingGroups(scenario, walkingProvider, folgado), await buildPreRoutingGroupsAsync(scenario, walkingProvider, folgado)]) {
      expect(result.stops).toHaveLength(1);
      const [stop] = result.stops;
      expect(stop.kind).toBe("grouped");
      expect([...stop.deliveryIds].sort()).toEqual(["del_A", "del_B"]);
      // A âncora é a parada do veículo da semente, na rua nomeada (y=0), e nenhum endereço coincide com ela.
      expect(haversine(stop.anchor.position, at(100, 0))).toBeLessThan(0.5);
      for (const delivery of scenario.deliveries) {
        expect(haversine(stop.anchor.position, delivery.coordinate)).toBeGreaterThan(20);
      }
    }
  });

  describe("limites do card aplicados (TASK-BG-038)", () => {
    const METERS_PER_DEG = 111_195;
    const north = (base: Coordinate, meters: number): Coordinate => ({ lat: base.lat + meters / METERS_PER_DEG, lng: base.lng });
    const scenarioOf = (points: readonly Coordinate[]): Scenario =>
      createIndividualScenario({
        id: "scen-limites",
        title: "Limites do card",
        deliveries: points.map((coordinate, i) => ({ pointId: `P${i + 1}`, coordinate, packages: [{ id: `pkg${i + 1}` }], importedSequence: i + 1 })),
      });
    /** Caminhada pela rede = linha reta x fatorSegmento (o circuito usa a linha reta). */
    const walking = (fatorSegmento = 1) =>
      ({
        findWalkingSegment: (from: Coordinate, to: Coordinate) => {
          const d = Math.round(haversine(from, to) * fatorSegmento);
          return {
            distanceMeters: d,
            durationSeconds: d,
            path: [from, to],
            streetNames: [],
            isConnected: true,
            evidence: { source: "network", category: "network", providerId: "t", isNetworkProven: true, isCoincident: false },
          };
        },
        findWalkingCircuit: (anchor: Coordinate, waypoints: readonly Coordinate[]) => {
          let total = 0;
          let prev = anchor;
          for (const wp of waypoints) {
            total += haversine(prev, wp);
            prev = wp;
          }
          total += haversine(prev, anchor);
          return {
            distanceMeters: Math.round(total),
            durationSeconds: Math.round(total),
            path: [anchor, ...waypoints, anchor],
            segments: [],
            isConnected: true,
            evidence: { source: "network", category: "network", providerId: "t", isNetworkProven: true, isCoincident: false },
          };
        },
      }) as unknown as LocalWalkingProvider;

    it("aplica os limites padrao do card sem edicao", async () => {
      // B a 55 m de A cabe no circuito de 120 m (A-B-A = 110 m); C a 58 m do outro lado nao cabe (> 220 m).
      const a = { lat: -22.984, lng: -43.205 };
      const scenario = scenarioOf([a, north(a, 55), north(a, -58)]);
      const result = await buildPreRoutingGroupsAsync(scenario, walking(), { enabled: true });
      const partition = result.stops.map((s) => [...s.deliveryIds].sort());
      expect(partition).toContainEqual(["del_P1", "del_P2"]);
      expect(partition).toContainEqual(["del_P3"]);
      expect(result.config.maxLoopStreetMeters).toBe(120);
      expect(result.config.maxWalkFromStopMeters).toBe(200);
    });

    it("limite de pacotes fecha a parada antes de estourar a sacola", async () => {
      // Capacidade da sacola, 15 pacotes por padrao (TASK-BG-045): so vale ao juntar enderecos. O candidato
      // entra se os pacotes da parada mais os dele nao passarem do limite; o endereco sozinho nunca e barrado.
      const folgado = { enabled: true, searchRadiusMeters: 500, maxWalkingRadiusMeters: 500, maxWalkFromStopMeters: 1000, maxLoopStreetMeters: 10_000 };
      const a = { lat: -22.984, lng: -43.205 };
      const partitionOf = async (packages: readonly number[]) => {
        const scenario = createIndividualScenario({
          id: "scen-sacola",
          title: "Sacola",
          deliveries: packages.map((count, i) => ({
            pointId: `P${i + 1}`,
            coordinate: north(a, i * 10),
            packages: Array.from({ length: count }, (_, k) => ({ id: `pkg${i + 1}_${k + 1}` })),
            importedSequence: i + 1,
          })),
        });
        const results = [buildPreRoutingGroups(scenario, walking(), folgado), await buildPreRoutingGroupsAsync(scenario, walking(), folgado)];
        for (const result of results) expect(result.config.maxPackagesPerStop).toBe(15);
        return results.map((result) => result.stops.map((stop) => stop.packageCount).sort((x, y) => x - y));
      };

      // 8 + 7 = 15: cabe exatamente na sacola.
      expect(await partitionOf([8, 7])).toEqual([[15], [15]]);
      // 8 + 8 = 16: o segundo endereco nao entra.
      expect(await partitionOf([8, 8])).toEqual([
        [8, 8],
        [8, 8],
      ]);
      // Parada que ja passou do limite com um endereco so nao recebe mais ninguem, e o endereco segue no roteiro.
      expect(await partitionOf([20, 1])).toEqual([
        [1, 20],
        [1, 20],
      ]);
    });

    it("distancia desde a parada soma o trecho final ate o pino", async () => {
      // TASK-BG-043: a rede vai até o ponto em frente ao endereço e o trecho final até o pino conta como caminhada.
      const east = (base: Coordinate, meters: number): Coordinate => ({ lat: base.lat, lng: base.lng + meters / (METERS_PER_DEG * Math.cos((base.lat * Math.PI) / 180)) });
      const curbA = { lat: -22.984, lng: -43.205 };
      const curbB = east(curbA, 40);
      // Pinos 30 m para dentro do lote: em linha reta B fica a 50 m da âncora de A; a pé são 40 m de rua + 30 m.
      const scenario = createIndividualScenario({
        id: "scen-fundo",
        title: "Fundo do lote",
        deliveries: [curbA, curbB].map((curb, i) => ({
          pointId: `F${i + 1}`,
          coordinate: north(curb, 30),
          roadProjection: { position: curb },
          estimatedAccessMeters: 30,
          packages: [{ id: `pkgF${i + 1}` }],
          importedSequence: i + 1,
        })),
      });

      const strict = { enabled: true, maxWalkFromStopMeters: 60, maxLoopStreetMeters: 1000 };
      for (const result of [buildPreRoutingGroups(scenario, walking(), strict), await buildPreRoutingGroupsAsync(scenario, walking(), strict)]) {
        expect(result.stops.map((s) => s.deliveryIds.length)).toEqual([1, 1]);
      }

      // O mantenedor não pediu esse limite: padrão alto de 200 m, que junta os dois.
      const byDefault = { enabled: true, maxLoopStreetMeters: 1000 };
      for (const result of [buildPreRoutingGroups(scenario, walking(), byDefault), await buildPreRoutingGroupsAsync(scenario, walking(), byDefault)]) {
        expect(result.config.maxWalkFromStopMeters).toBe(200);
        expect(result.stops.map((s) => s.deliveryIds.length)).toEqual([2]);
      }
    });

    it("limite de circuito conta o trecho final ate o pino", async () => {
      // TASK-BG-043: rede âncora -> A -> B -> âncora = 80 m, mais 30 m de trecho final em cada endereço, ida e
      // volta (120 m): o circuito anda 200 m. O limite confere esse total, não só a rede.
      const east = (base: Coordinate, meters: number): Coordinate => ({ lat: base.lat, lng: base.lng + meters / (METERS_PER_DEG * Math.cos((base.lat * Math.PI) / 180)) });
      const curbA = { lat: -22.984, lng: -43.205 };
      const scenario = createIndividualScenario({
        id: "scen-circuito",
        title: "Circuito com trecho final",
        deliveries: [curbA, east(curbA, 40)].map((curb, i) => ({
          pointId: `C${i + 1}`,
          coordinate: north(curb, 30),
          roadProjection: { position: curb },
          estimatedAccessMeters: 30,
          packages: [{ id: `pkgC${i + 1}` }],
          importedSequence: i + 1,
        })),
      });
      const sizesOf = async (options: Record<string, unknown>) =>
        [buildPreRoutingGroups(scenario, walking(), options), await buildPreRoutingGroupsAsync(scenario, walking(), options)].map((result) => result.stops.map((s) => s.deliveryIds.length));

      const base = { enabled: true, maxWalkFromStopMeters: 1000 };
      // Rede 80 m < 150 m, mas o total de 200 m passa: não agrupa.
      expect(await sizesOf({ ...base, maxLoopStreetMeters: 150 })).toEqual([
        [1, 1],
        [1, 1],
      ]);
      expect(await sizesOf({ ...base, maxLoopStreetMeters: 200 })).toEqual([[2], [2]]);
      // Só ida: 80 m + 60 m = 140 m, cabe em 150 m.
      expect(await sizesOf({ ...base, maxLoopStreetMeters: 150, accessPolicy: "one_way" })).toEqual([[2], [2]]);
    });

    it("distancia a pe pela rede barra membro que a linha reta deixaria passar", async () => {
      // B esta a 40 m em linha reta, mas a 160 m a pe pela rede: passa do limite de 60 m desde a parada.
      const a = { lat: -22.984, lng: -43.205 };
      const scenario = scenarioOf([a, north(a, 40)]);
      for (const result of [
        await buildPreRoutingGroupsAsync(scenario, walking(4), { enabled: true, maxWalkFromStopMeters: 60, maxLoopStreetMeters: 1000 }),
        buildPreRoutingGroups(scenario, walking(4), { enabled: true, maxWalkFromStopMeters: 60, maxLoopStreetMeters: 1000 }),
      ]) {
        expect(result.stops.map((s) => s.deliveryIds.length)).toEqual([1, 1]);
      }
    });
  });
});
