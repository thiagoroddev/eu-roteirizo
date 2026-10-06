import { describe, it, expect } from "vitest";
import { stopWalkEstimate, plannedRouteTotals, stopLegs, pointDeliverySeconds } from "../../../utils/routing/estimates";
import { haversine } from "../../../utils/routing/geo";
import { pedestrianGraph } from "../../../utils/routing/pedestrian";
import { footCircuitPath } from "../../../utils/routing/routePath";
import { squareGraph, COORDS, A, B, C, D } from "./__fixtures__/syntheticGraph";
import { DEFAULT_ROUTING_CONFIG } from "../../../types/routing";
import { COLUMN_NAMES } from "../../../constants";
import type { DeliveryPoint, LatLng, PlannedRoute } from "../../../types/routing";
import { cornerGraph } from "./__fixtures__/cornerGraph";
import { addressFront } from "../../../utils/routing/vehicleStop";
import { normalizeAddressImport } from "../../../utils/addressImport";
import { buildDeliveryPoints } from "../../../utils/routing/points";
import type { RowData } from "../../../types";

const ADDR = COLUMN_NAMES.DESTINATION_ADDRESS;
/** A residential package at the given full address (drives type/complement). */
const resPkg = (id: string, address: string) => ({ id, rawData: { [ADDR]: address } });
/** N residential packages at the same address (all fold to ONE delivery unit). */
const pt = (id: string, lat: number, lng: number, packageCount = 1): DeliveryPoint => ({
  id,
  lat,
  lng,
  address: id,
  packageCount,
  packages: Array.from({ length: packageCount }, (_, i) => resPkg(`${id}-${i}`, `${id}, 10, Apt ${i + 1}`)),
});
/** A point whose packages are exactly the given full addresses (type + complement). */
const pointWith = (addresses: string[]): DeliveryPoint => ({
  id: addresses[0] ?? "p",
  lat: -22.98,
  lng: -43.2,
  address: addresses[0] ?? "",
  packageCount: addresses.length,
  packages: addresses.map((a, i) => resPkg(`${i}`, a)),
});

const anchor: LatLng = { lat: -22.98, lng: -43.2 };
/** A point a hair off a fixture node, so matching lands it on the street. */
const nearNode = (n: number): LatLng => ({ lat: COORDS[n as keyof typeof COORDS].lat + 0.00002, lng: COORDS[n as keyof typeof COORDS].lng + 0.00002 });

describe("stopWalkEstimate (coarse — TASK-RF-006.4.1; RF-007 refines)", () => {
  it("measures the walking CIRCUIT (anchor → points in order → back)", () => {
    const a = pt("a", -22.9795, -43.2); // ~56 m north
    const b = pt("b", -22.9795, -43.199); // ~102 m east of a
    const { meters } = stopWalkEstimate(anchor, [a, b], DEFAULT_ROUTING_CONFIG);
    const expected = haversine(anchor, a) + haversine(a, b) + haversine(b, anchor);
    expect(meters).toBeCloseTo(expected, 3);
  });

  it("tempo de entrega de um endereço = base + (N−1)×extra, somado à caminhada (RF-007.1)", () => {
    const a = pt("a", -22.9795, -43.2, 3);
    const { meters, walkMinutes, deliveryMinutes, minutes } = stopWalkEstimate(anchor, [a], DEFAULT_ROUTING_CONFIG);
    const expectedWalk = (meters / 1000 / DEFAULT_ROUTING_CONFIG.walkingSpeedKmh) * 60;
    const expectedDeliverySeconds = DEFAULT_ROUTING_CONFIG.deliveryBaseSeconds + 2 * DEFAULT_ROUTING_CONFIG.deliveryPerPackageSeconds;
    expect(walkMinutes).toBeCloseTo(expectedWalk, 6);
    expect(deliveryMinutes).toBeCloseTo(expectedDeliverySeconds / 60, 6);
    expect(minutes).toBe(Math.ceil(expectedWalk + expectedDeliverySeconds / 60));
  });

  it("tempo de entrega é POR ENDEREÇO (dois endereços de 1 pacote = 2×base), RF-007.1", () => {
    const a = pt("a", -22.9795, -43.2, 1);
    const b = pt("b", -22.9795, -43.199, 1);
    const { deliveryMinutes } = stopWalkEstimate(anchor, [a, b], DEFAULT_ROUTING_CONFIG);
    expect(deliveryMinutes).toBeCloseTo((2 * DEFAULT_ROUTING_CONFIG.deliveryBaseSeconds) / 60, 6);
  });

  it("returns zeros with no points", () => {
    expect(stopWalkEstimate(anchor, [], DEFAULT_ROUTING_CONFIG)).toEqual({ meters: 0, walkMinutes: 0, deliveryMinutes: 0, minutes: 0 });
  });

  it("com o grafo pedestre, mede o circuito pelas RUAS — mais longo que o haversine (RF-006.7)", () => {
    const walk = pedestrianGraph(squareGraph);
    const anchorA = nearNode(A);
    const p = pt("p", COORDS[D].lat, COORDS[D].lng); // canto diagonalmente oposto → rua faz L, reta é a diagonal
    const graphEstimate = stopWalkEstimate(anchorA, [p], DEFAULT_ROUTING_CONFIG, walk);
    const coarseEstimate = stopWalkEstimate(anchorA, [p], DEFAULT_ROUTING_CONFIG);
    expect(graphEstimate.meters).toBeCloseTo(footCircuitPath(walk, anchorA, [p]).distanceMeters, 6); // usa o circuito de rua
    expect(graphEstimate.meters).toBeGreaterThan(coarseEstimate.meters); // L da rua > diagonal reta
  });
});

describe("pointDeliverySeconds (RF-007.2 — entregas por tipo + complemento)", () => {
  const base = DEFAULT_ROUTING_CONFIG.deliveryBaseSeconds;
  const extra = DEFAULT_ROUTING_CONFIG.deliveryPerPackageSeconds;

  it("residencial no mesmo endereço = 1 entrega (complemento ignorado): base + extra", () => {
    // 2 residenciais, complementos DIFERENTES → ainda 1 entrega.
    const p = pointWith(["Rua X, 100, Apt 402", "Rua X, 100, Apt 919"]);
    expect(pointDeliverySeconds(p, DEFAULT_ROUTING_CONFIG)).toBe(base + extra);
  });

  it("comercial com complementos DIFERENTES = entregas separadas: 2×base (sem adicional)", () => {
    const p = pointWith(["Rua X, 100, Sala 210", "Rua X, 100, Sala 305"]);
    expect(pointDeliverySeconds(p, DEFAULT_ROUTING_CONFIG)).toBe(2 * base);
  });

  it("comercial com MESMO complemento = 1 entrega: base + extra", () => {
    const p = pointWith(["Rua X, 100, Sala 210", "Rua X, 100, Sala 210"]);
    expect(pointDeliverySeconds(p, DEFAULT_ROUTING_CONFIG)).toBe(base + extra);
  });

  it("tipos diferentes no mesmo endereço = entregas separadas (residencial + comercial): 2×base", () => {
    const p = pointWith(["Rua X, 100, Apt 402", "Rua X, 100, Sala 210"]);
    expect(pointDeliverySeconds(p, DEFAULT_ROUTING_CONFIG)).toBe(2 * base);
  });
});

describe("stopLegs (RF-006.10 — perna a pé entre endereços consecutivos)", () => {
  const p1 = pt("p1", -22.9795, -43.2);
  const p2 = pt("p2", -22.9795, -43.199); // ~102 m a leste de p1
  const p3 = pt("p3", -22.979, -43.199); // ~56 m ao norte de p2

  it("perna de cada endereço até o PRÓXIMO; o último é null; reta sem grafo", () => {
    const legs = stopLegs([p1, p2, p3]);
    expect(legs).toHaveLength(3);
    expect(legs[0]).toMatchObject({ viaStreets: false });
    expect(legs[0]?.meters).toBeCloseTo(haversine(p1, p2), 3);
    expect(legs[1]?.meters).toBeCloseTo(haversine(p2, p3), 3);
    expect(legs[2]).toBeNull(); // último não anda para lugar nenhum
  });

  it("0 ou 1 ponto → sem perna de saída", () => {
    expect(stopLegs([])).toEqual([]);
    expect(stopLegs([p1])).toEqual([null]);
  });

  it("com malha, a perna sai e chega pela frente dos endereços (TASK-BG-050)", () => {
    const walk = pedestrianGraph(cornerGraph);
    const q1: DeliveryPoint = { ...pt("q1", -22.9804, -43.2), address: "Rua Visconde de Pirajá, 100" };
    const q2: DeliveryPoint = { ...pt("q2", -22.9804, -43.1996), address: "Rua Visconde de Pirajá, 120" };
    const f1 = addressFront(walk, q1);
    const f2 = addressFront(walk, q2);
    const legs = stopLegs([q1, q2], walk);
    expect(legs[0]?.viaStreets).toBe(true);
    expect(legs[0]?.meters).toBeCloseTo(haversine(q1, f1) + haversine(f1, f2) + haversine(f2, q2), 1);
  });

  it("com o grafo pedestre, a perna vira distância de RUA (viaStreets)", () => {
    const walk = pedestrianGraph(squareGraph);
    const a2 = pt("a2", nearNode(A).lat, nearNode(A).lng);
    const d2 = pt("d2", nearNode(D).lat, nearNode(D).lng);
    const legs = stopLegs([a2, d2], walk);
    expect(legs[0]?.viaStreets).toBe(true);
  });
});

describe("plannedRouteTotals (RF-008 — o 'Info Meu Roteiro' do Sumário)", () => {
  const a = pt("a", -22.9795, -43.2);
  const b = pt("b", -22.9795, -43.199);
  const anchor2: LatLng = { lat: -22.978, lng: -43.198 };
  const saved: PlannedRoute = {
    id: "route_x",
    startPoint: { lat: -22.981, lng: -43.201 },
    stops: [
      { id: "s1", order: 1, vehicleStop: anchor, pointIds: ["a"], radiusMeters: 30 },
      { id: "s2", order: 2, vehicleStop: anchor2, pointIds: ["b"], radiusMeters: 30 },
    ],
    config: DEFAULT_ROUTING_CONFIG,
    createdAt: "2026-07-10T10:00:00.000Z",
  };

  it("soma as pernas de veículo (início → âncoras, reta) e os circuitos a pé", () => {
    const totals = plannedRouteTotals(saved, [a, b]);
    expect(totals.vehicleStops).toBe(2);
    expect(totals.walkPoints).toBe(2);

    const vehicleMeters = haversine(saved.startPoint!, anchor) + haversine(anchor, anchor2);
    expect(totals.distanceVehicleKm).toBeCloseTo(vehicleMeters / 1000, 6);
    const walkMeters = stopWalkEstimate(anchor, [a], DEFAULT_ROUTING_CONFIG).meters + stopWalkEstimate(anchor2, [b], DEFAULT_ROUTING_CONFIG).meters;
    expect(totals.distanceWalkKm).toBeCloseTo(walkMeters / 1000, 6);
    expect(totals.distanceTotalKm).toBeCloseTo((vehicleMeters + walkMeters) / 1000, 6);
    expect(totals.timeTotalMin).toBeCloseTo(totals.timeVehicleMin + totals.timeWalkMin + totals.timeDeliveryMin, 6);
  });

  it("sem início, a 1ª perna de veículo não existe (só âncora → âncora)", () => {
    const totals = plannedRouteTotals({ ...saved, startPoint: null }, [a, b]);
    expect(totals.distanceVehicleKm).toBeCloseTo(haversine(anchor, anchor2) / 1000, 6);
  });

  it("pontos que a planilha atual não tem são pulados (espelha o HYDRATE defensivo)", () => {
    const totals = plannedRouteTotals(saved, [a]); // "b" sumiu da planilha
    expect(totals.walkPoints).toBe(1);
    expect(totals.vehicleStops).toBe(2); // a parada continua contada; só o ponto órfão sai
  });

  // RF-006.7: com os grafos, os totais viram distância REAL pelas ruas — a função
  // continua pura (o CALLER decide se passa grafos ou não; os testes acima são a
  // prova de que a chamada sem grafos continua haversine, inalterada). Quem chama
  // com/sem grafo é coberto em SummaryPage.test.tsx e MapPage.test.tsx (TASK-BG-014).
  it("com os grafos, a perna de veículo respeita mão única (detour) — difere do haversine (RF-006.7)", () => {
    const walk = pedestrianGraph(squareGraph);
    const p = pt("pc", COORDS[C].lat, COORDS[C].lng);
    // Início em B, âncora em A: B→A é proibido (mão única A→B) → o veículo desvia B→D→C→A.
    const route: PlannedRoute = {
      id: "r",
      startPoint: nearNode(B),
      stops: [{ id: "s", order: 1, vehicleStop: nearNode(A), pointIds: ["pc"], radiusMeters: 30 }],
      config: DEFAULT_ROUTING_CONFIG,
      createdAt: "2026-07-17T00:00:00.000Z",
    };
    const graphTotals = plannedRouteTotals(route, [p], { graph: squareGraph, pedGraph: walk });
    const coarseTotals = plannedRouteTotals(route, [p]);
    expect(graphTotals.distanceVehicleKm).toBeGreaterThan(coarseTotals.distanceVehicleKm); // desvio da mão única
  });

  it("usa o vehicleMetersOverride em vez de recomputar a perna de veículo (RF-006.7)", () => {
    const totals = plannedRouteTotals(saved, [a, b], { vehicleMetersOverride: 1234 });
    expect(totals.distanceVehicleKm).toBeCloseTo(1234 / 1000, 6);
    // o tempo de veículo deriva do override; o total soma o a pé
    expect(totals.timeVehicleMin).toBeCloseTo((1234 / 1000 / DEFAULT_ROUTING_CONFIG.vehicleSpeedKmh) * 60, 6);
  });
});

describe("pointDeliverySeconds over canonical addresses (TASK-BG-054)", () => {
  // Synthetic rows: two coordinates, each shared by two packages.
  const P = { lat: -22.9841234, lng: -43.2012345 };
  const Q = { lat: -22.9845234, lng: -43.2012345 };
  const S = { lat: -22.9849234, lng: -43.2012345 };
  const H = { lat: -22.9850234, lng: -43.2012345 };
  let seq = 0;
  const row = (address: string, at: LatLng): RowData => ({
    [COLUMN_NAMES.DESTINATION_ADDRESS]: address,
    [COLUMN_NAMES.LATITUDE]: at.lat,
    [COLUMN_NAMES.LONGITUDE]: at.lng,
    [COLUMN_NAMES.SPX_TN]: `BRDELV${String(++seq).padStart(4, "0")}`,
  });
  const total = (points: DeliveryPoint[]) => points.reduce((sum, point) => sum + pointDeliverySeconds(point, DEFAULT_ROUTING_CONFIG), 0);

  it("uses canonical address units without merging coincident addresses", () => {
    const rows = [
      // Two houses sharing one source coordinate: two addresses, two hand-offs.
      row("Rua Teste, 10, Apt 1", P),
      row("Rua Teste, 12, Apt 2", P),
      // Same building: a flat and a shop written without the 2nd comma (commercial by the shared parser).
      row("Rua Visconde Teste, 547, apto 1", Q),
      row("Rua Visconde Teste 547 lj L, Lj L", Q),
      // 444/437: three units, four packages, 390 s (TASK-BG-052).
      row("Rua Barao Teste, 444, Apt 307", H),
      row("Rua Barao Teste, 444, Apto 307 - fundos", H),
      row("Rua Barao Teste, 444, Loja 127", S),
      row("Rua Barao Teste, 437, Sala 305", S),
    ];
    const { base, extra } = { base: DEFAULT_ROUTING_CONFIG.deliveryBaseSeconds, extra: DEFAULT_ROUTING_CONFIG.deliveryPerPackageSeconds };
    const canonical = normalizeAddressImport(rows).points;
    const byText = (text: string) => canonical.filter((p) => p.address.startsWith(text));

    expect(total([...byText("Rua Teste, 10"), ...byText("Rua Teste, 12")])).toBe(2 * base);
    expect(total(byText("Rua Visconde Teste"))).toBe(2 * base);
    expect(total(byText("Rua Barao Teste"))).toBe(390);
    expect(total(canonical)).toBe(4 * base + 390);

    // Legacy per-coordinate points (routing lab until F3) keep the current rule.
    const legacy = buildDeliveryPoints(rows);
    const legacyAt = (at: LatLng) => legacy.filter((p) => p.lat === at.lat && p.lng === at.lng);
    expect(total(legacyAt(P))).toBe(base + extra);
    expect(total(legacyAt(Q))).toBe(base + extra);
  });
});
