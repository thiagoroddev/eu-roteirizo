import { describe, expect, it, vi } from "vitest";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import type { LocalWalkingProvider } from "../providers/localWalkingProvider";
import { computeDeliveryServiceSeconds, evaluateGroupedSolution } from "./evaluateGrouped";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "./types";
import { parseScenarioJson } from "../browser/scenarioImport";
import { normalizeAddressImport } from "../../../src/utils/addressImport";
import { pointDeliverySeconds } from "../../../src/utils/routing/estimates";
import { COLUMN_NAMES } from "../../../src/constants";
import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";
import type { LabStop, NormalizedDelivery, Scenario, ScenarioEndpoints } from "./types";

const createMockDelivery = (id: string, lat: number, lng: number, accessMeters = 5, packages: Array<{ id: string; deliveryUnitKey?: string }> = [{ id: `${id}-p1` }]): NormalizedDelivery => ({
  id,
  pointId: `pt-${id}`,
  coordinate: { lat, lng },
  roadProjection: { position: { lat, lng } },
  estimatedAccessMeters: accessMeters,
  packages: packages.map((p, idx) => ({
    id: p.id,
    originalIndex: idx,
    deliveryUnitKey: p.deliveryUnitKey,
  })),
  importedSequence: 1,
});

const createMockScenario = (deliveries: NormalizedDelivery[], endpoints?: ScenarioEndpoints): Scenario => ({
  id: "mock-grouped-scen",
  revision: 1,
  title: "Cenário de Teste Agrupado",
  importedAt: new Date().toISOString(),
  deliveries,
  importedOrder: deliveries.map((d) => d.id),
  endpoints: endpoints ?? {
    start: { kind: "free" },
    end: { kind: "free" },
  },
});

describe("evaluateGrouped.ts - Avaliador de Soluções Agrupadas", () => {
  const dummyRoadProvider: RoadRoutingProvider = {
    findRoute: vi.fn((from, to) => ({
      distanceMeters: 200,
      durationSeconds: 20,
      path: [from, to],
      streetNames: ["Avenida Principal"],
      isConnected: true,
    })),
  };

  it("circuito fecha na âncora sem duplicar acesso ou atendimento", () => {
    // Oráculo numérico do contrato:
    // Rede com âncora–A=10 m, A–B=15 m, B–âncora=20 m (total rede = 45m)
    // Acessos fora da rede: A = 3m, B = 4m por sentido (ida e volta = 6m + 8m = 14m)
    // Total de caminhada = 45 + 14 = 59m; a 1.0 m/s = 59s
    const dA = createMockDelivery("dA", -22.95, -43.19, 3);
    const dB = createMockDelivery("dB", -22.951, -43.19, 4);
    const scenario = createMockScenario([dA, dB]);

    const stop1: LabStop = {
      id: "stop_1",
      anchor: { position: { lat: -22.949, lng: -43.19 } },
      deliveryIds: ["dA", "dB"],
      packageCount: 2,
      kind: "grouped",
    };

    const mockWalkingProvider = {
      findWalkingCircuit: vi.fn(() => ({
        distanceMeters: 45, // 10 + 15 + 20
        durationSeconds: 45,
        path: [stop1.anchor.position, dA.coordinate, dB.coordinate, stop1.anchor.position],
        segments: [],
        isConnected: true,
        evidence: {
          source: "network" as const,
          category: "network" as const,
          providerId: "mock",
          isNetworkProven: true,
          isCoincident: false,
        },
      })),
      findWalkingSegment: vi.fn(),
    } as unknown as LocalWalkingProvider;

    const result = evaluateGroupedSolution(scenario, [stop1], dummyRoadProvider, mockWalkingProvider, {
      assumptions: {
        walkingSpeedMps: 1.0,
        accessPolicy: "round_trip",
        baseDeliverySeconds: 60,
        additionalPackageSeconds: 10,
        stopOverheadSeconds: 30,
      },
    });

    expect(result.validity).toBe("valid");
    expect(result.stopMetrics).toHaveLength(1);

    const m = result.stopMetrics[0];
    expect(m.walkStreetMeters).toBe(45);
    expect(m.estimatedAccessMeters).toBe(14); // 2 * 3 + 2 * 4
    expect(m.totalWalkMeters).toBe(59);
    expect(m.walkingSeconds).toBe(59);

    // Atendimento: 2 entregas de 1 pacote cada -> 2 * 60 = 120s (sem duplicar no retorno)
    expect(m.serviceSeconds).toBe(120);
    expect(m.overheadSeconds).toBe(30);
    expect(m.totalStopSeconds).toBe(59 + 120 + 30); // 209s

    // Métricas canônicas globais
    expect(result.metrics.walkStreetMeters).toBe(45);
    expect(result.metrics.estimatedAccessMeters).toBe(14);
    expect(result.metrics.walkingSeconds).toBe(59);
    expect(result.metrics.serviceSeconds).toBe(120);
    expect(result.metrics.stopOverheadSeconds).toBe(30);
    expect(result.metrics.stopCount).toBe(1);
    expect(result.metrics.deliveryCount).toBe(2);
  });

  it("perfil do app preserva unidades e pacotes adicionais sem apagar atendimento", () => {
    // Base 120s e adicional 30s:
    // dRes: 2 pacotes residenciais no ponto (mesma unidade "res") -> 1*120 + 1*30 = 150s
    // dCom: 2 pacotes comerciais com complementos distintos ("com:sala 101", "com:sala 102") -> 2*120 + 0 = 240s
    const dRes = createMockDelivery("dRes", -22.95, -43.19, 0, [
      { id: "pkg-r1", deliveryUnitKey: "res" },
      { id: "pkg-r2", deliveryUnitKey: "res" },
    ]);

    const dCom = createMockDelivery("dCom", -22.951, -43.19, 0, [
      { id: "pkg-c1", deliveryUnitKey: "com:sala 101" },
      { id: "pkg-c2", deliveryUnitKey: "com:sala 102" },
    ]);

    const scenario = createMockScenario([dRes, dCom]);

    // Cenário Agrupado: ambos na mesma parada stop_grouped
    const stopGrouped: LabStop = {
      id: "stop_grouped",
      anchor: { position: { lat: -22.95, lng: -43.19 } },
      deliveryIds: ["dRes", "dCom"],
      packageCount: 4,
      kind: "grouped",
    };

    const mockWalkingProvider = {
      findWalkingCircuit: vi.fn(() => ({
        distanceMeters: 50,
        durationSeconds: 50,
        path: [],
        segments: [],
        isConnected: true,
        evidence: {
          source: "network" as const,
          category: "network" as const,
          providerId: "mock",
          isNetworkProven: true,
          isCoincident: false,
        },
      })),
    } as unknown as LocalWalkingProvider;

    const result = evaluateGroupedSolution(scenario, [stopGrouped], dummyRoadProvider, mockWalkingProvider, {
      assumptions: {
        serviceTimeModel: "app_profile",
        baseDeliverySeconds: 120,
        additionalPackageSeconds: 30,
        stopOverheadSeconds: 40,
      },
    });

    const m = result.stopMetrics[0];
    // dRes (150s) + dCom (240s) = 390s de atendimento
    expect(m.serviceSeconds).toBe(390);
    expect(m.deliveryUnitCount).toBe(3); // 1 residencial + 2 comerciais
    expect(m.overheadSeconds).toBe(40);

    // Fixture de compatibilidade: base 30s e adicional 10s:
    // 2 pacotes em 1 unidade = 40s; 2 pacotes em 2 unidades = 60s
    const resultCompat = evaluateGroupedSolution(scenario, [stopGrouped], dummyRoadProvider, mockWalkingProvider, {
      assumptions: {
        serviceTimeModel: "app_profile",
        baseDeliverySeconds: 30,
        additionalPackageSeconds: 10,
        stopOverheadSeconds: 20,
      },
    });

    // 1 unidade com 2 pacotes (40s) + 2 unidades com 2 pacotes (60s) = 100s
    expect(resultCompat.metrics.serviceSeconds).toBe(100);
  });

  it("oráculo numérico do contrato: serviço 300 s nas duas partições, overhead 120 s vs 60 s", () => {
    // 4 pontos, 6 pacotes; 60 s/ponto, 10 s/pacote, 30 s/parada
    // P1 (2 pacotes), P2 (1 pacote), P3 (1 pacote), P4 (2 pacotes) = 4 pontos, 6 pacotes
    const p1 = createMockDelivery("P1", -22.95, -43.19, 0, [{ id: "p1a" }, { id: "p1b" }]);
    const p2 = createMockDelivery("P2", -22.951, -43.19, 0, [{ id: "p2a" }]);
    const p3 = createMockDelivery("P3", -22.952, -43.19, 0, [{ id: "p3a" }]);
    const p4 = createMockDelivery("P4", -22.953, -43.19, 0, [{ id: "p4a" }, { id: "p4b" }]);
    const scenario = createMockScenario([p1, p2, p3, p4]);

    const mockWalkingProvider = {
      findWalkingCircuit: vi.fn(() => ({
        distanceMeters: 0,
        durationSeconds: 0,
        path: [],
        segments: [],
        isConnected: true,
        evidence: {
          source: "network" as const,
          category: "network" as const,
          providerId: "mock",
          isNetworkProven: true,
          isCoincident: true,
        },
      })),
    } as unknown as LocalWalkingProvider;

    const commonAssumptions = {
      serviceTimeModel: "per_point_and_package" as const,
      baseDeliverySeconds: 60,
      additionalPackageSeconds: 10,
      stopOverheadSeconds: 30,
    };

    // Partição A: 4 singletons (4 paradas)
    const stops4: LabStop[] = [
      { id: "s1", anchor: p1.roadProjection, deliveryIds: ["P1"], packageCount: 2, kind: "singleton" },
      { id: "s2", anchor: p2.roadProjection, deliveryIds: ["P2"], packageCount: 1, kind: "singleton" },
      { id: "s3", anchor: p3.roadProjection, deliveryIds: ["P3"], packageCount: 1, kind: "singleton" },
      { id: "s4", anchor: p4.roadProjection, deliveryIds: ["P4"], packageCount: 2, kind: "singleton" },
    ];
    const resA = evaluateGroupedSolution(scenario, stops4, dummyRoadProvider, mockWalkingProvider, {
      assumptions: commonAssumptions,
    });

    // Partição B: 2 paradas agrupadas (2 pontos em cada)
    const stops2: LabStop[] = [
      { id: "sg1", anchor: p1.roadProjection, deliveryIds: ["P1", "P2"], packageCount: 3, kind: "grouped" },
      { id: "sg2", anchor: p3.roadProjection, deliveryIds: ["P3", "P4"], packageCount: 3, kind: "grouped" },
    ];
    const resB = evaluateGroupedSolution(scenario, stops2, dummyRoadProvider, mockWalkingProvider, {
      assumptions: commonAssumptions,
    });

    // Serviço 300 s nas DUAS partições (4*60 + 6*10 = 300s)
    expect(resA.metrics.serviceSeconds).toBe(300);
    expect(resB.metrics.serviceSeconds).toBe(300);

    // Overhead: 120 s em 4 paradas (4 * 30s) e 60 s em 2 paradas (2 * 30s)
    expect(resA.metrics.stopOverheadSeconds).toBe(120);
    expect(resB.metrics.stopOverheadSeconds).toBe(60);
  });

  it("singleton com acesso de 8 m por sentido, rede zero e 1 m/s resulta em 16 m / 16 s", () => {
    const dSingle = createMockDelivery("DSingle", -22.95, -43.19, 8);
    const scenario = createMockScenario([dSingle]);

    const stopSingle: LabStop = {
      id: "stop_single",
      anchor: dSingle.roadProjection,
      deliveryIds: ["DSingle"],
      packageCount: 1,
      kind: "singleton",
    };

    const mockWalkingProvider = {
      findWalkingCircuit: vi.fn(() => ({
        distanceMeters: 0, // rede zero
        durationSeconds: 0,
        path: [],
        segments: [],
        isConnected: true,
        evidence: {
          source: "network" as const,
          category: "network" as const,
          providerId: "mock",
          isNetworkProven: true,
          isCoincident: true,
        },
      })),
    } as unknown as LocalWalkingProvider;

    const res = evaluateGroupedSolution(scenario, [stopSingle], dummyRoadProvider, mockWalkingProvider, {
      assumptions: {
        walkingSpeedMps: 1.0,
        accessPolicy: "round_trip",
      },
    });

    // Acesso de 8 m por sentido (ida e volta) = 16 m
    // Rede = 0 m -> Total a pé = 16 m; a 1 m/s = 16 s
    expect(res.metrics.walkStreetMeters).toBe(0);
    expect(res.metrics.estimatedAccessMeters).toBe(16);
    expect(res.metrics.walkingSeconds).toBe(16);
  });

  it("circuito vai pela rede ate o meio-fio e soma o trecho final", () => {
    // Dois endereços no fundo do lote: o ponto da rede em frente a cada um fica 30 m do pino (TASK-BG-043).
    const curbA = { lat: -22.95, lng: -43.19 };
    const curbB = { lat: -22.95, lng: -43.1896 };
    const withCurb = (id: string, curb: { lat: number; lng: number }): NormalizedDelivery => ({
      ...createMockDelivery(id, curb.lat + 0.00027, curb.lng, 30),
      roadProjection: { position: curb },
    });
    const scenario = createMockScenario([withCurb("A", curbA), withCurb("B", curbB)]);
    const stop: LabStop = { id: "stop_fundo", anchor: { position: curbA }, deliveryIds: ["A", "B"], packageCount: 2, kind: "grouped" };
    const walkingProvider = {
      findWalkingCircuit: vi.fn((anchor: { lat: number; lng: number }, members: readonly { lat: number; lng: number }[]) => ({
        distanceMeters: 80,
        durationSeconds: 80,
        path: [anchor, ...members, anchor],
        segments: [],
        isConnected: true,
        evidence: { source: "network" as const, category: "network" as const, providerId: "mock", isNetworkProven: true, isCoincident: false },
      })),
    } as unknown as LocalWalkingProvider;

    const res = evaluateGroupedSolution(scenario, [stop], dummyRoadProvider, walkingProvider, { assumptions: { walkingSpeedMps: 1.0, accessPolicy: "round_trip" } });

    // A rede vai até o ponto em frente a cada endereço, não até o pino.
    expect(walkingProvider.findWalkingCircuit).toHaveBeenCalledWith(curbA, [curbA, curbB], expect.anything());
    // Rede 80 m + trecho final 30 m ida e volta em cada endereço (120 m) = 200 m a pé, 200 s a 1 m/s.
    expect(res.stopMetrics[0]).toMatchObject({ walkStreetMeters: 80, estimatedAccessMeters: 120, totalWalkMeters: 200, walkingSeconds: 200 });
  });

  it("circuito recebe os pinos como referencia de lado e a caminhada nao muda", () => {
    // TASK-BG-041: a calçada é desenhada do lado do pino; a conta é a mesma.
    const curbA = { lat: -22.95, lng: -43.19 };
    const curbB = { lat: -22.95, lng: -43.1896 };
    const withCurb = (id: string, curb: { lat: number; lng: number }): NormalizedDelivery => ({ ...createMockDelivery(id, curb.lat + 0.0002, curb.lng, 20), roadProjection: { position: curb } });
    const scenario = createMockScenario([withCurb("A", curbA), withCurb("B", curbB)]);
    const stop: LabStop = { id: "stop_lado", anchor: { position: curbA }, deliveryIds: ["A", "B"], packageCount: 2, kind: "grouped" };
    const walkingProvider = {
      findWalkingCircuit: vi.fn((anchor: { lat: number; lng: number }, members: readonly { lat: number; lng: number }[]) => ({
        distanceMeters: 80,
        durationSeconds: 80,
        path: [anchor, ...members, anchor],
        segments: [],
        isConnected: true,
        evidence: { source: "network" as const, category: "network" as const, providerId: "mock", isNetworkProven: true, isCoincident: false },
      })),
    } as unknown as LocalWalkingProvider;
    const res = evaluateGroupedSolution(scenario, [stop], dummyRoadProvider, walkingProvider, { assumptions: { walkingSpeedMps: 1.0, accessPolicy: "round_trip" } });
    expect(walkingProvider.findWalkingCircuit).toHaveBeenCalledWith(curbA, [curbA, curbB], { sideHints: scenario.deliveries.map((d) => d.coordinate) });
    expect(res.stopMetrics[0]).toMatchObject({ walkStreetMeters: 80, estimatedAccessMeters: 80, totalWalkMeters: 160 });
  });

  it("grava os trechos a pe com rede e trecho final e a soma bate com a parada", () => {
    // Mapa, card e dossiê leem estes trechos; a soma tem de ser a caminhada da conta (TASK-BG-043).
    const curbA = { lat: -22.95, lng: -43.19 };
    const curbB = { lat: -22.95, lng: -43.1896 };
    const withCurb = (id: string, curb: { lat: number; lng: number }, access: number): NormalizedDelivery => ({
      ...createMockDelivery(id, curb.lat + 0.0002, curb.lng, access),
      roadProjection: { position: curb },
    });
    const scenario = createMockScenario([withCurb("A", curbA, 10), withCurb("B", curbB, 26)]);
    const stop: LabStop = { id: "stop_trechos", anchor: { position: curbA }, deliveryIds: ["A", "B"], packageCount: 2, kind: "grouped" };
    const segment = (distanceMeters: number) => ({
      distanceMeters,
      durationSeconds: distanceMeters,
      path: [curbA, curbB],
      streetNames: [],
      isConnected: true,
      evidence: { source: "network" as const, category: "network" as const, providerId: "mock", isNetworkProven: true, isCoincident: false },
    });
    const walkingProvider = {
      findWalkingCircuit: vi.fn(() => ({
        distanceMeters: 99,
        durationSeconds: 99,
        path: [curbA, curbB, curbA],
        segments: [segment(40), segment(9), segment(50)],
        isConnected: true,
        evidence: { source: "network" as const, category: "network" as const, providerId: "mock", isNetworkProven: true, isCoincident: false },
      })),
    } as unknown as LocalWalkingProvider;

    const res = evaluateGroupedSolution(scenario, [stop], dummyRoadProvider, walkingProvider, { assumptions: { walkingSpeedMps: 1.0, accessPolicy: "round_trip" } });
    const metric = res.stopMetrics[0];

    expect(metric.walkLegs).toEqual([
      { networkMeters: 40, finalLegFromMeters: 0, finalLegToMeters: 10, totalMeters: 50, totalSeconds: 50 },
      { networkMeters: 9, finalLegFromMeters: 10, finalLegToMeters: 26, totalMeters: 45, totalSeconds: 45 },
      { networkMeters: 50, finalLegFromMeters: 26, finalLegToMeters: 0, totalMeters: 76, totalSeconds: 76 },
    ]);
    const legsTotal = metric.walkLegs!.reduce((sum, leg) => sum + leg.totalMeters, 0);
    expect(legsTotal).toBe(metric.totalWalkMeters);
    expect(Math.round(metric.walkLegs!.reduce((sum, leg) => sum + leg.totalSeconds, 0))).toBe(metric.walkingSeconds);
  });

  it("preserva walkCircuitPath e walkSegments em StopMetrics para traçado da caminhada", () => {
    const dA = createMockDelivery("dA", -22.95, -43.19, 2);
    const dB = createMockDelivery("dB", -22.951, -43.191, 2);
    const scenario = createMockScenario([dA, dB]);

    const stop: LabStop = {
      id: "stop_1",
      anchor: { position: { lat: -22.949, lng: -43.19 } },
      deliveryIds: ["dA", "dB"],
      packageCount: 2,
      kind: "grouped",
    };

    const mockSegments = [
      {
        distanceMeters: 25,
        durationSeconds: 25,
        path: [stop.anchor.position, dA.coordinate],
        sidewalkGeometry: {
          path: [stop.anchor.position, dA.coordinate],
          parts: [{ kind: "sidewalk" as const, path: [stop.anchor.position, dA.coordinate] }],
          offsetMeters: 3.5,
          approximate: true as const,
          sideInferred: true,
        },
        streetNames: ["Rua A"],
        isConnected: true,
        evidence: { source: "network" as const, category: "network" as const, providerId: "mock", isNetworkProven: true, isCoincident: false },
      },
      {
        distanceMeters: 30,
        durationSeconds: 30,
        path: [dA.coordinate, dB.coordinate],
        streetNames: ["Rua B"],
        isConnected: true,
        evidence: { source: "network" as const, category: "network" as const, providerId: "mock", isNetworkProven: true, isCoincident: false },
      },
    ];

    const mockWalkingProvider = {
      findWalkingCircuit: vi.fn(() => ({
        distanceMeters: 55,
        durationSeconds: 55,
        path: [stop.anchor.position, dA.coordinate, dB.coordinate, stop.anchor.position],
        segments: mockSegments,
        isConnected: true,
        evidence: { source: "network" as const, category: "network" as const, providerId: "mock", isNetworkProven: true, isCoincident: false },
      })),
    } as unknown as LocalWalkingProvider;

    const res = evaluateGroupedSolution(scenario, [stop], dummyRoadProvider, mockWalkingProvider);
    expect(res.stopMetrics).toHaveLength(1);
    const m = res.stopMetrics[0];
    expect(m.walkCircuitPath).toHaveLength(4);
    expect(m.walkSegments).toHaveLength(2);
    expect(m.walkSegments![0].streetNames).toEqual(["Rua A"]);
    expect(m.walkSegments![0].sidewalkGeometry).toEqual(mockSegments[0].sidewalkGeometry);
  });
});

describe("atendimento igual ao do app (TASK-BG-055)", () => {
  it("matches canonical app delivery seconds for the shared service profile", () => {
    let seq = 0;
    const row = (address: string, lat: number) => ({
      [COLUMN_NAMES.DESTINATION_ADDRESS]: address,
      [COLUMN_NAMES.LATITUDE]: lat,
      [COLUMN_NAMES.LONGITUDE]: -43.2012345,
      [COLUMN_NAMES.SPX_TN]: `BRSRV${++seq}`,
    });
    const rows = [
      row("Rua Teste, 10, Apt 1", -22.9841),
      row("Rua Teste, 12, Apt 2", -22.9841),
      row("Rua Visconde Teste, 547, apto 1", -22.9845),
      row("Rua Visconde Teste 547 lj L, Lj L", -22.9845),
      row("Rua Barao Teste, 444, Apt 307", -22.985),
      row("Rua Barao Teste, 444, Apto 307 - fundos", -22.985),
      row("Rua Barao Teste, 444, Loja 127", -22.9849),
      row("Rua Barao Teste, 437, Sala 305", -22.9849),
    ];
    const profile = {
      ...DEFAULT_OPERATIONAL_ASSUMPTIONS,
      serviceTimeModel: "app_profile" as const,
      baseDeliverySeconds: DEFAULT_ROUTING_CONFIG.deliveryBaseSeconds,
      additionalPackageSeconds: DEFAULT_ROUTING_CONFIG.deliveryPerPackageSeconds,
    };

    const { scenario } = parseScenarioJson(JSON.stringify(rows), "atendimento.json");
    const app = normalizeAddressImport(rows).points;
    const appSeconds = new Map(app.map((point) => [point.id, pointDeliverySeconds(point, DEFAULT_ROUTING_CONFIG)]));
    const labSeconds = new Map(scenario.deliveries.map((delivery) => [delivery.pointId, computeDeliveryServiceSeconds(delivery, profile).serviceSeconds]));

    expect(labSeconds).toEqual(appSeconds);
    expect([...labSeconds.values()].reduce((a, b) => a + b, 0)).toBe(4 * DEFAULT_ROUTING_CONFIG.deliveryBaseSeconds + 390);
  });
});

describe("pernas da sequência inteira quando o motor oferece (TASK-BG-085)", () => {
  const deliveries = [createMockDelivery("d1", -22.95, -43.19, 0), createMockDelivery("d2", -22.951, -43.19, 0), createMockDelivery("d3", -22.952, -43.19, 0)];
  const scenario = createMockScenario(deliveries);
  const stops: LabStop[] = deliveries.map((d, i) => ({ id: `s${i + 1}`, anchor: { position: d.coordinate }, deliveryIds: [d.id], packageCount: 1, kind: "singleton" }));
  const walking = {
    findWalkingCircuit: vi.fn((anchor) => ({
      distanceMeters: 0,
      durationSeconds: 0,
      path: [anchor, anchor],
      segments: [],
      isConnected: true,
      evidence: { source: "network" as const, category: "network" as const, providerId: "mock", isNetworkProven: true, isCoincident: true },
    })),
    findWalkingSegment: vi.fn(),
  } as unknown as LocalWalkingProvider;
  const leg = (durationSeconds: number) => ({ distanceMeters: 100, durationSeconds, path: [], streetNames: [], isConnected: true });

  it("usa os trechos da sequência e não pede os pares", () => {
    const findRoute = vi.fn(() => leg(20));
    const findSequence = vi.fn((points: readonly unknown[]) => points.slice(1).map((_, i) => leg(i === 0 ? 30 : 50)));
    const result = evaluateGroupedSolution(scenario, stops, { findRoute, findSequence }, walking, { assumptions: DEFAULT_OPERATIONAL_ASSUMPTIONS });

    expect(findSequence).toHaveBeenCalledTimes(1);
    expect(findSequence.mock.calls[0][0]).toEqual(stops.map((s) => s.anchor.position));
    expect(findRoute).not.toHaveBeenCalled();
    expect(result.legs.map((l) => l.vehicleDurationSeconds)).toEqual([30, 50]);
    expect(result.metrics.vehicleTravelSeconds).toBe(80);
  });

  it("volta aos pares quando a sequência não responde, e motor sem ela segue por pares", () => {
    const findRoute = vi.fn(() => leg(20));
    const semResposta = evaluateGroupedSolution(scenario, stops, { findRoute, findSequence: () => null }, walking, { assumptions: DEFAULT_OPERATIONAL_ASSUMPTIONS });
    expect(findRoute).toHaveBeenCalledTimes(2);
    expect(semResposta.metrics.vehicleTravelSeconds).toBe(40);

    const porPares = evaluateGroupedSolution(scenario, stops, { findRoute: vi.fn(() => leg(20)) }, walking, { assumptions: DEFAULT_OPERATIONAL_ASSUMPTIONS });
    expect(porPares.metrics.vehicleTravelSeconds).toBe(40);
  });
});
