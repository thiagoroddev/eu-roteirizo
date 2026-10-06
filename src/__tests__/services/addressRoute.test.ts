/**
 * Tests for addressRoute (TASK-BG-054): the one way the map and the Summary open a saved roteiro —
 * migrated to the address identity and saved with its recovery copy BEFORE the screen sees it.
 * Runs over fake-indexeddb with the real routeStorage (only the migration save can be forced to fail).
 */
import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../services/routeStorage", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../services/routeStorage")>();
  return { ...real, saveMigratedRoteiro: vi.fn(real.saveMigratedRoteiro) };
});

import { openAddressRoute } from "../../services/addressRoute";
import { clearRoteiros, getRoteiro, getRoteiroBackup, saveMigratedRoteiro, saveRoteiro } from "../../services/routeStorage";
import { clearManifests, getRouteRows } from "../../services/manifestStorage";
import { createRouteExportPayload, importRoutePayload, parseAndValidateRouteJson, serializeRouteExport } from "../../services/routeExport";
import { normalizeAddressImport } from "../../utils/addressImport";
import { buildDeliveryPoints } from "../../utils/routing/points";
import { COLUMN_NAMES } from "../../constants";
import type { RowData } from "../../types";
import { DEFAULT_ROUTING_CONFIG, type LatLng, type PlannedRoute } from "../../types/routing";

// Synthetic romaneio: the 547 building written two ways at two pins, plus one plain address.
const P547A: LatLng = { lat: -22.9841234, lng: -43.2012345 };
const P547B: LatLng = { lat: -22.9841684, lng: -43.2012345 };
const PZ10: LatLng = { lat: -22.9846234, lng: -43.2012345 };
let seq = 0;
const row = (address: string, at: LatLng): RowData => ({
  [COLUMN_NAMES.DESTINATION_ADDRESS]: address,
  [COLUMN_NAMES.LATITUDE]: at.lat,
  [COLUMN_NAMES.LONGITUDE]: at.lng,
  [COLUMN_NAMES.SPX_TN]: `BROPEN${String(++seq).padStart(4, "0")}`,
  [COLUMN_NAMES.SEQUENCE]: seq,
});
const ROWS = [row("Rua Visconde Teste, 547, sala 1", P547A), row("Rua Visconde Teste 547 lj L", P547B), row("Rua Zeta, 10", PZ10)];
const LEGACY_POINTS = buildDeliveryPoints(ROWS);
const legacyId = (at: LatLng) => LEGACY_POINTS.find((p) => p.lat === at.lat && p.lng === at.lng)!.id;

/** A roteiro saved before the address identity: one stop holding both 547 pins, Zeta 10 ignored. */
const legacyRoute = (): PlannedRoute => ({
  id: "route_legacy",
  startPoint: null,
  stops: [{ id: "s1", order: 1, vehicleStop: { lat: -22.9842, lng: -43.2013 }, pointIds: [legacyId(P547A), legacyId(P547B)], radiusMeters: 30 }],
  config: DEFAULT_ROUTING_CONFIG,
  createdAt: "2026-07-06T08:00:00.000Z",
  ignoredPointIds: [legacyId(PZ10)],
});

const imported = normalizeAddressImport(ROWS);
const a547 = imported.addresses.find((a) => a.number === "547")!.id;
const aZ10 = imported.addresses.find((a) => a.number === "10")!.id;

beforeEach(async () => {
  await clearRoteiros();
  await clearManifests();
  vi.mocked(saveMigratedRoteiro).mockClear();
});

describe("openAddressRoute (TASK-BG-054)", () => {
  it("migrates and saves with a recovery copy before handing the route to the screen", async () => {
    expect(await openAddressRoute("m1", "A-1", imported)).toEqual({ status: "none" });

    await saveRoteiro("m1", "A-1", legacyRoute());
    const opened = await openAddressRoute("m1", "A-1", imported);

    expect(opened.status).toBe("ready");
    if (opened.status !== "ready") return;
    expect(opened.migrated).toBe(true);
    expect(opened.route.addressIdentityVersion).toBe(1);
    expect(opened.route.stops.map((s) => s.pointIds)).toEqual([[a547]]);
    expect(opened.route.ignoredPointIds).toEqual([aZ10]);
    expect(opened.report.changedStopIds).toEqual(["s1"]);
    // Saved before the screen sees it: the store already holds the conversion and the copy.
    expect(await getRoteiro("m1", "A-1")).toEqual(opened.route);
    expect((await getRoteiroBackup("m1", "A-1"))?.route).toEqual(legacyRoute());

    // Opening again finds it current: nothing is written.
    const again = await openAddressRoute("m1", "A-1", imported);
    expect(again).toMatchObject({ status: "ready", migrated: false, route: opened.route });
    expect(saveMigratedRoteiro).toHaveBeenCalledTimes(1);
  });

  it("does not hand a route over when the migration cannot be saved", async () => {
    await saveRoteiro("m1", "A-1", legacyRoute());
    vi.mocked(saveMigratedRoteiro).mockResolvedValueOnce({ status: "error", reason: "quota" });

    expect(await openAddressRoute("m1", "A-1", imported)).toEqual({ status: "error", reason: "quota" });
    expect(await getRoteiro("m1", "A-1")).toEqual(legacyRoute());

    // Rows not loaded yet (empty import): converting would empty the roteiro, so it is refused before any write.
    vi.mocked(saveMigratedRoteiro).mockClear();
    expect((await openAddressRoute("m1", "A-1", normalizeAddressImport([]))).status).toBe("error");
    expect(saveMigratedRoteiro).not.toHaveBeenCalled();
    expect(await getRoteiro("m1", "A-1")).toEqual(legacyRoute());
  });

  it("round trips canonical v1 routes and migrates legacy aliases from rows or packages", async () => {
    // Opens a JSON exactly as the Home import does, then as the map does (rows read back from the manifest).
    const importAndOpen = async (json: string, manifestId: string) => {
      const parsed = parseAndValidateRouteJson(json);
      if (!parsed.ok) throw new Error(parsed.error);
      expect((await importRoutePayload(parsed.payload)).ok).toBe(true);
      const rows = (await getRouteRows(manifestId, "A-1")) ?? [];
      return openAddressRoute(manifestId, "A-1", normalizeAddressImport(rows));
    };

    // Exported after the migration: reopens identical, without migrating again.
    await saveRoteiro("m1", "A-1", legacyRoute());
    const migrated = await openAddressRoute("m1", "A-1", imported);
    if (migrated.status !== "ready") throw new Error("expected ready");
    const canonicalJson = serializeRouteExport(createRouteExportPayload("m2", "A-1", migrated.route, imported.points, ROWS));
    expect(await importAndOpen(canonicalJson, "m2")).toMatchObject({ status: "ready", migrated: false, route: migrated.route });

    // Old JSON with rows, and old JSON with only points/packages (rawData): both migrate through the aliases.
    const withRows = serializeRouteExport(createRouteExportPayload("m3", "A-1", legacyRoute(), LEGACY_POINTS, ROWS));
    const onlyPackages = JSON.parse(serializeRouteExport(createRouteExportPayload("m4", "A-1", legacyRoute(), LEGACY_POINTS, ROWS)));
    delete onlyPackages.rows;
    delete onlyPackages.routes;
    for (const [json, manifestId] of [
      [withRows, "m3"],
      [JSON.stringify(onlyPackages), "m4"],
    ] as const) {
      const opened = await importAndOpen(json, manifestId);
      expect(opened).toMatchObject({ status: "ready", migrated: true });
      if (opened.status !== "ready") continue;
      expect(opened.route.stops.map((s) => s.pointIds)).toEqual([[a547]]);
      expect(opened.route.ignoredPointIds).toEqual([aZ10]);
    }
  });
});
