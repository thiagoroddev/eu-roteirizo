/**
 * Tests for routeStorage (TASK-RF-008) — persistence of planned routes.
 * Runs over fake-indexeddb; RN-21 ("one roteiro per rota") is the store's own
 * compound key, so the overwrite test IS the rule's test.
 */
import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { openDB } from "idb";

import {
  saveRoteiro,
  getRoteiro,
  deleteRoteiro,
  listRoteiroKeys,
  deleteManifestRoteiros,
  clearRoteiros,
  saveRoteiroSummary,
  getRoteiroSummary,
  listRoteiroSummaries,
  saveMigratedRoteiro,
  getRoteiroBackup,
  restoreRoteiroBackup,
} from "../../services/routeStorage";
import { clearManifests, getManifestUsageMap } from "../../services/manifestStorage";
import { DEFAULT_ROUTING_CONFIG, type PlannedRoute, type RoteiroSummary } from "../../types/routing";

const route = (overrides: Partial<PlannedRoute> = {}): PlannedRoute => ({
  id: "route_a",
  startPoint: { lat: -22.95, lng: -43.19 },
  stops: [{ id: "stop_1", order: 1, vehicleStop: { lat: -22.951, lng: -43.191 }, pointIds: ["p1", "p2"], radiusMeters: 30 }],
  config: DEFAULT_ROUTING_CONFIG,
  createdAt: "2026-07-10T10:00:00.000Z",
  ...overrides,
});

beforeEach(async () => {
  await clearRoteiros();
  await clearManifests();
});

describe("routeStorage (RF-008)", () => {
  it("round-trips a PlannedRoute by manifest+rota", async () => {
    const result = await saveRoteiro("m1", "A-1", route());
    expect(result.status).toBe("saved");

    const loaded = await getRoteiro("m1", "A-1");
    expect(loaded).toEqual(route());
  });

  it("RF-007.1: config antigo (sem os campos de entrega) é hidratado com defaults ao ler", async () => {
    // Um registro salvo antes da RF-007.1: tinha walkingMinutesPerDelivery e NÃO os campos de entrega.
    const oldConfig = { walkingSpeedKmh: 4, walkingMinutesPerDelivery: 2, vehicleSpeedKmh: 30, autoRadiusMeters: 50 } as unknown as PlannedRoute["config"];
    await saveRoteiro("m1", "A-1", route({ config: oldConfig }));

    const loaded = await getRoteiro("m1", "A-1");
    // campos novos preenchidos com defaults
    expect(loaded?.config.deliveryBaseSeconds).toBe(DEFAULT_ROUTING_CONFIG.deliveryBaseSeconds);
    expect(loaded?.config.deliveryPerPackageSeconds).toBe(DEFAULT_ROUTING_CONFIG.deliveryPerPackageSeconds);
    // campos existentes preservados
    expect(loaded?.config.walkingSpeedKmh).toBe(4);
    expect(loaded?.config.vehicleSpeedKmh).toBe(30);
    expect(loaded?.config.autoRadiusMeters).toBe(50);
  });

  it("misses degrade to null (unknown route / other manifest)", async () => {
    await saveRoteiro("m1", "A-1", route());
    expect(await getRoteiro("m1", "B-2")).toBeNull();
    expect(await getRoteiro("m2", "A-1")).toBeNull();
  });

  it("RN-21: saving the same rota again OVERWRITES — never a second record", async () => {
    await saveRoteiro("m1", "A-1", route());
    await saveRoteiro("m1", "A-1", route({ startPoint: null, stops: [] }));

    const loaded = await getRoteiro("m1", "A-1");
    expect(loaded?.startPoint).toBeNull();
    expect(loaded?.stops).toHaveLength(0);

    const keys = await listRoteiroKeys();
    expect(keys.get("m1")?.size).toBe(1);
  });

  it("listRoteiroKeys groups route names per manifest (the chips' one call)", async () => {
    await saveRoteiro("m1", "A-1", route());
    await saveRoteiro("m1", "B-2", route({ id: "route_b" }));
    await saveRoteiro("m2", "Minha rota", route({ id: "route_c" }));

    const keys = await listRoteiroKeys();
    expect(keys.get("m1")).toEqual(new Set(["A-1", "B-2"]));
    expect(keys.get("m2")).toEqual(new Set(["Minha rota"]));
  });

  it("deleteRoteiro removes ONE route; the manifest's siblings survive", async () => {
    await saveRoteiro("m1", "A-1", route());
    await saveRoteiro("m1", "B-2", route({ id: "route_b" }));

    await deleteRoteiro("m1", "A-1");
    expect(await getRoteiro("m1", "A-1")).toBeNull();
    expect(await getRoteiro("m1", "B-2")).not.toBeNull();
  });

  it("deleteManifestRoteiros cascades over the manifest WITHOUT touching neighbours", async () => {
    await saveRoteiro("m1", "A-1", route());
    await saveRoteiro("m1", "B-2", route({ id: "route_b" }));
    await saveRoteiro("m2", "A-1", route({ id: "route_c" }));

    await deleteManifestRoteiros("m1");
    expect(await getRoteiro("m1", "A-1")).toBeNull();
    expect(await getRoteiro("m1", "B-2")).toBeNull();
    expect(await getRoteiro("m2", "A-1")).not.toBeNull();
  });

  it("saveRoteiro atualiza o timestamp de uso do romaneio pai", async () => {
    const result = await saveRoteiro("m1", "A-1", route());
    expect(result.status).toBe("saved");

    const usageMap = await getManifestUsageMap();
    expect(usageMap.has("m1")).toBe(true);
    expect(Number.isNaN(Date.parse(usageMap.get("m1")!))).toBe(false);
  });

  it("saveRoteiroSummary persiste e recupera o resumo do roteiro", async () => {
    await saveRoteiro("m1", "A-1", route());

    const summary: RoteiroSummary = {
      stops: 1,
      vehicleMeters: 1200,
      walkMeters: 350,
      totalMinutes: 18,
      progressRatio: 1,
      computedAt: "2026-09-17T20:00:00.000Z",
    };

    const res = await saveRoteiroSummary("m1", "A-1", summary);
    expect(res.status).toBe("saved");

    const loaded = await getRoteiroSummary("m1", "A-1");
    expect(loaded).toEqual(summary);

    const missingRes = await saveRoteiroSummary("m1", "rota-inexistente", summary);
    expect(missingRes.status).toBe("error");
  });

  it("listRoteiroSummaries lista os resumos indexados por manifesto e rota", async () => {
    const s1: RoteiroSummary = {
      stops: 1,
      vehicleMeters: 1000,
      walkMeters: 200,
      totalMinutes: 15,
      progressRatio: 0.5,
      computedAt: "2026-09-17T20:01:00.000Z",
    };
    const s2: RoteiroSummary = {
      stops: 3,
      vehicleMeters: 4500,
      walkMeters: 800,
      totalMinutes: 42,
      progressRatio: 1,
      computedAt: "2026-09-17T20:02:00.000Z",
    };

    await saveRoteiro("m1", "A-1", route());
    await saveRoteiroSummary("m1", "A-1", s1);

    await saveRoteiro("m1", "B-2", route({ id: "route_b" })); // sem summary

    await saveRoteiro("m2", "C-3", route({ id: "route_c" }));
    await saveRoteiroSummary("m2", "C-3", s2);

    const summaries = await listRoteiroSummaries();
    expect(summaries.get("m1")?.get("A-1")).toEqual(s1);
    expect(summaries.get("m1")?.has("B-2")).toBe(false);
    expect(summaries.get("m2")?.get("C-3")).toEqual(s2);
    expect(summaries.has("m3")).toBe(false);
  });

  it("saveRoteiro preserva summary existente quando as paradas nao mudaram", async () => {
    await saveRoteiro("m1", "A-1", route());

    const summary: RoteiroSummary = {
      stops: 1,
      vehicleMeters: 1200,
      walkMeters: 350,
      totalMinutes: 18,
      progressRatio: 1,
      computedAt: "2026-09-17T20:00:00.000Z",
    };
    await saveRoteiroSummary("m1", "A-1", summary);

    // Salvar novamente com config alterada, mas paradas idênticas
    await saveRoteiro("m1", "A-1", route({ config: { ...DEFAULT_ROUTING_CONFIG, vehicleSpeedKmh: 45 } }));

    const preserved = await getRoteiroSummary("m1", "A-1");
    expect(preserved).toEqual(summary);

    // Salvar com paradas modificadas (ex: stops vazio) invalida o summary anterior
    await saveRoteiro("m1", "A-1", route({ stops: [] }));
    const invalidated = await getRoteiroSummary("m1", "A-1");
    expect(invalidated).toBeNull();
  });
});

describe("routeStorage recovery copy of the address identity migration (TASK-BG-053)", () => {
  const legacy = route();
  const migrated = (pointIds: string[]): PlannedRoute => route({ stops: [{ ...legacy.stops[0], pointIds }], addressIdentityVersion: 1 });
  const summary: RoteiroSummary = { stops: 1, vehicleMeters: 900, walkMeters: 200, totalMinutes: 14, progressRatio: 1, computedAt: "2026-07-10T11:00:00.000Z" };

  it("creates one immutable recovery copy and aborts conversion on write failure", async () => {
    await saveRoteiro("m1", "A-1", legacy);
    await saveRoteiroSummary("m1", "A-1", summary);

    expect(await saveMigratedRoteiro("m1", "A-1", migrated(["addr:a|1"]))).toEqual({ status: "saved" });
    expect(await getRoteiro("m1", "A-1")).toEqual(migrated(["addr:a|1"]));
    // The old summary was computed over the legacy points: it does not survive the conversion.
    expect(await getRoteiroSummary("m1", "A-1")).toBeNull();
    const copy = await getRoteiroBackup("m1", "A-1");
    expect(copy?.route).toEqual(legacy);
    expect(copy?.summary).toEqual(summary);

    // Converting again never replaces the first copy.
    expect(await saveMigratedRoteiro("m1", "A-1", migrated(["addr:b|2"]))).toEqual({ status: "saved" });
    expect((await getRoteiroBackup("m1", "A-1"))?.route).toEqual(legacy);

    // A failed write (a value IndexedDB cannot clone) leaves neither the copy nor the conversion behind.
    await saveRoteiro("m1", "B-2", legacy);
    const unclonable = { ...migrated(["addr:c|3"]), hook: () => undefined } as PlannedRoute;
    expect((await saveMigratedRoteiro("m1", "B-2", unclonable)).status).toBe("error");
    expect(await getRoteiro("m1", "B-2")).toEqual(legacy);
    expect(await getRoteiroBackup("m1", "B-2")).toBeNull();

    // No database upgrade: the copy lives in the same store, DB_VERSION stays 1.
    const db = await openDB("eu-roteirizo-roteiros");
    expect(db.version).toBe(1);
    db.close();
  });

  it("restores legacy data and excludes or deletes backup records with their owner", async () => {
    await saveRoteiro("m1", "A-1", legacy);
    await saveRoteiroSummary("m1", "A-1", summary);
    await saveRoteiro("m1", "B-2", legacy);
    await saveRoteiro("m10", "A-1", legacy);
    await saveMigratedRoteiro("m1", "A-1", migrated(["addr:a|1"]));
    await saveMigratedRoteiro("m1", "B-2", migrated(["addr:b|2"]));

    // Copies never show up as roteiros or summaries.
    const keys = await listRoteiroKeys();
    expect([...(keys.get("m1") ?? [])].sort()).toEqual(["A-1", "B-2"]);
    expect([...(keys.get("m10") ?? [])]).toEqual(["A-1"]);
    expect((await listRoteiroSummaries()).has("m1")).toBe(false);

    // Restoring brings the legacy route back, without the summary, and keeps the copy.
    expect(await restoreRoteiroBackup("m1", "A-1")).toEqual({ status: "saved" });
    expect(await getRoteiro("m1", "A-1")).toEqual(legacy);
    expect(await getRoteiroSummary("m1", "A-1")).toBeNull();
    expect(await getRoteiroBackup("m1", "A-1")).not.toBeNull();
    expect((await restoreRoteiroBackup("m1", "Z-9")).status).toBe("error");

    // Deleting a roteiro deletes its copy: no invisible leftover after an explicit delete.
    await deleteRoteiro("m1", "A-1");
    expect(await getRoteiro("m1", "A-1")).toBeNull();
    expect(await getRoteiroBackup("m1", "A-1")).toBeNull();

    // Deleting a manifest reaches roteiros and copies of that manifest only (not "m10").
    await deleteManifestRoteiros("m1");
    expect(await getRoteiro("m1", "B-2")).toBeNull();
    expect(await getRoteiroBackup("m1", "B-2")).toBeNull();
    expect(await getRoteiro("m10", "A-1")).toEqual(legacy);
  });
});
