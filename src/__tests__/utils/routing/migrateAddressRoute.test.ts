import { describe, it, expect } from "vitest";
import { normalizeAddressImport, type AddressImportResult } from "../../../utils/addressImport";
import { buildDeliveryPoints } from "../../../utils/routing/points";
import { migrateAddressRoute } from "../../../utils/routing/migrateAddressRoute";
import { nearestFirstOrder } from "../../../utils/routing/walkOrder";
import { COLUMN_NAMES } from "../../../constants";
import type { RowData } from "../../../types";
import { DEFAULT_ROUTING_CONFIG, type LatLng, type PlannedRoute, type RouteStop } from "../../../types/routing";

// Synthetic fixtures (TASK-BG-053): no real address, tracking or coordinate from a real romaneio.
const BASE: LatLng = { lat: -22.9841234, lng: -43.2012345 };
const METERS_PER_DEGREE = 111_320;

/** A coordinate `north` meters north and `east` meters east of BASE (7 decimals, like SPX). */
const at = (north: number, east = 0): LatLng => ({
  lat: Number((BASE.lat + north / METERS_PER_DEGREE).toFixed(7)),
  lng: Number((BASE.lng + east / (METERS_PER_DEGREE * Math.cos((BASE.lat * Math.PI) / 180))).toFixed(7)),
});

let trackingSeq = 0;
const row = (address: string, coord: LatLng | null): RowData => ({
  [COLUMN_NAMES.DESTINATION_ADDRESS]: address,
  [COLUMN_NAMES.LATITUDE]: coord ? coord.lat : "",
  [COLUMN_NAMES.LONGITUDE]: coord ? coord.lng : "",
  [COLUMN_NAMES.SPX_TN]: `BRMIGR${String(++trackingSeq).padStart(4, "0")}`,
});

/** The legacy (per-coordinate) point id of a coordinate. */
const legacyIdAt = (legacy: ReturnType<typeof buildDeliveryPoints>, coord: LatLng): string => legacy.find((p) => p.lat === coord.lat && p.lng === coord.lng)!.id;

/** The canonical address id whose display text starts with `text`. */
const addressId = (imported: AddressImportResult, text: string): string => imported.addresses.find((a) => a.displayAddress.startsWith(text))!.id;

const stop = (over: Partial<RouteStop> & Pick<RouteStop, "id" | "order" | "pointIds">): RouteStop => ({
  vehicleStop: at(0, -20),
  radiusMeters: 30,
  ...over,
});

const legacyRoute = (stops: RouteStop[], ignoredPointIds?: string[]): PlannedRoute => ({
  id: "route_legacy",
  startPoint: at(-50),
  stops,
  config: DEFAULT_ROUTING_CONFIG,
  createdAt: "2026-07-06T08:00:00.000Z",
  ...(ignoredPointIds ? { ignoredPointIds } : {}),
});

describe("migrateAddressRoute (TASK-BG-053)", () => {
  it("preserves coverage anchors and sense while resolving repeated planned and ignored addresses", () => {
    const p547a = at(0);
    const p547b = at(5);
    const shared = at(40);
    const home = at(51);
    const pZ10 = at(80);
    const pZ20 = at(90);
    const pZ30 = at(20, 30);
    const rows = [
      row("Rua Visconde Teste, 547, sala 1", p547a),
      row("Rua Visconde Teste 547 lj L", p547b),
      row("Rua Barao Teste, 444, Loja 1", shared),
      row("Rua Barao Teste, 437, Sala 2", shared),
      row("Rua Barao Teste, 444, Apt 3", home),
      row("Rua Barao Teste, 444, Apt 4", home),
      row("Rua Zeta, 10", pZ10),
      row("Rua Zeta, 20", pZ20),
      row("Rua Zeta, 30", pZ30),
    ];
    const legacy = buildDeliveryPoints(rows);
    const imported = normalizeAddressImport(rows, legacy);
    const [ptA, ptB, ptS, ptH, ptC, ptD, ptE] = [p547a, p547b, shared, home, pZ10, pZ20, pZ30].map((c) => legacyIdAt(legacy, c));
    const a547 = addressId(imported, "Rua Visconde Teste, 547");
    const a444 = addressId(imported, "Rua Barao Teste, 444");
    const a437 = addressId(imported, "Rua Barao Teste, 437");
    const aZ10 = addressId(imported, "Rua Zeta, 10");
    const aZ20 = addressId(imported, "Rua Zeta, 20");
    const aZ30 = addressId(imported, "Rua Zeta, 30");

    const manualAnchor = at(10, 25);
    // Saved out of order on purpose: `order` decides who plans an address first.
    const route = legacyRoute(
      [
        stop({ id: "stop_b", order: 2, pointIds: [ptB, ptE], vehicleStop: manualAnchor, reversed: true, vehicleStopIsDefault: false }),
        stop({ id: "stop_a", order: 1, pointIds: [ptA, ptS] }),
        stop({ id: "stop_c", order: 3, pointIds: [ptC] }),
        stop({ id: "stop_d", order: 4, pointIds: [ptB, ptH] }),
      ],
      [ptC, ptD]
    );
    const snapshot = structuredClone(route);

    const result = migrateAddressRoute(route, imported);

    expect(route).toEqual(snapshot);
    expect(result.status).toBe("migrated");
    const migrated = result.route;
    expect(migrated.addressIdentityVersion).toBe(1);
    expect({ id: migrated.id, createdAt: migrated.createdAt, startPoint: migrated.startPoint, config: migrated.config }).toEqual({
      id: route.id,
      createdAt: route.createdAt,
      startPoint: route.startPoint,
      config: route.config,
    });

    // stop_d lost both its addresses to earlier stops: removed, and the order is renumbered.
    expect(migrated.stops.map((s) => [s.id, s.order])).toEqual([
      ["stop_a", 1],
      ["stop_b", 2],
      ["stop_c", 3],
    ]);
    const [stopA, stopB, stopC] = migrated.stops;
    const pointsOf = (ids: string[]) => imported.points.filter((p) => ids.includes(p.id));

    // The 444/437 pin expands into two addresses; a changed stop is re-swept like the builder does.
    expect(new Set(stopA.pointIds)).toEqual(new Set([a547, a444, a437]));
    expect(stopA.pointIds).toEqual(nearestFirstOrder(stopA.vehicleStop, pointsOf([a547, a444, a437]), false, a547));

    // Manual anchor and counter-clockwise sense survive; the repeated 547 stays in stop_a.
    expect(stopB).toMatchObject({ vehicleStop: manualAnchor, reversed: true, vehicleStopIsDefault: false, pointIds: [aZ30] });
    // A 1:1 rename keeps the saved order and is not reported as changed.
    expect(stopC.pointIds).toEqual([aZ10]);

    // Planned + ignored stays planned (with a warning); only-ignored stays ignored.
    expect(migrated.ignoredPointIds).toEqual([aZ20]);
    expect(result.report).toEqual({
      changedStopIds: ["stop_a", "stop_b"],
      removedStops: [{ id: "stop_d", order: 4 }],
      duplicatePlanned: [
        { addressId: a547, keptInStopId: "stop_a", droppedFromStopId: "stop_b" },
        { addressId: a547, keptInStopId: "stop_a", droppedFromStopId: "stop_d" },
        { addressId: a444, keptInStopId: "stop_a", droppedFromStopId: "stop_d" },
      ],
      plannedAndIgnored: [aZ10],
      unresolved: [],
    });
  });

  it("is idempotent and reports unresolved references instead of discarding them", () => {
    const pZ10 = at(0);
    const pZ20 = at(30);
    const z10 = row("Rua Zeta, 10", pZ10);
    const z20 = row("Rua Zeta, 20", null);
    // The route was saved when Z 20 still had a coordinate: same tracking, now without location.
    const legacy = buildDeliveryPoints([z10, { ...z20, [COLUMN_NAMES.LATITUDE]: pZ20.lat, [COLUMN_NAMES.LONGITUDE]: pZ20.lng }]);
    const imported = normalizeAddressImport([z10, z20], legacy);
    const ptC = legacyIdAt(legacy, pZ10);
    const ptD = legacyIdAt(legacy, pZ20);
    const aZ10 = addressId(imported, "Rua Zeta, 10");

    const route = legacyRoute([stop({ id: "s1", order: 1, pointIds: [ptC, ptD, "pt_gone"] })], ["pt_old"]);
    const first = migrateAddressRoute(route, imported);

    expect(first.route.stops.map((s) => s.pointIds)).toEqual([[aZ10]]);
    expect(first.route.ignoredPointIds).toEqual([]);
    expect(first.report.unresolved).toEqual([
      { stopId: "s1", pointId: ptD, reason: "unlocated" },
      { stopId: "s1", pointId: "pt_gone", reason: "unknown" },
      { stopId: null, pointId: "pt_old", reason: "unknown" },
    ]);
    expect(first.report.changedStopIds).toEqual(["s1"]);

    const again = migrateAddressRoute(first.route, imported);
    expect(again.status).toBe("current");
    expect(again.route).toEqual(first.route);
    expect(again.report).toEqual({ changedStopIds: [], removedStops: [], duplicatePlanned: [], plannedAndIgnored: [], unresolved: [] });
  });
});
