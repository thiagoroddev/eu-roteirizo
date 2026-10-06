/**
 * services/routeStorage.ts - Local persistence of planned routes (TASK-RF-008).
 *
 * Saves the Meu roteiro construction per route so leaving the map never loses
 * work (RF-33: saving is free — an incomplete draft persists too). Identity is
 * RN-21 made structural: the record key IS the pair `[manifestId, routeName]`,
 * so "one roteiro per rota" is enforced by the store itself (saving again
 * overwrites).
 *
 * What is stored is the serializable `PlannedRoute` (start + stops + config),
 * NOT the builder state: the open edit draft is deliberately outside — the
 * caller pauses auto-save while a draft is open, because `REOPEN_STOP` moves
 * the stop out of `stops` and a mid-edit snapshot would lose it.
 *
 * Error policy (same as manifestStorage — this is user data, not a cache):
 * reads degrade (miss/failure → null/empty), writes REPORT via a discriminated
 * result. Nothing here throws.
 */

import { openDB, type IDBPDatabase } from "idb";
import type { PlannedRoute, RoteiroSummary, RouteStop } from "../types/routing";
import { normalizeRoutingConfig } from "../types/routing";
import { touchManifestUsage } from "./manifestStorage";

export type { RoteiroSummary } from "../types/routing";

const DB_NAME = "eu-roteirizo-roteiros";
/** Bump (with an upgrade path) if the RoteiroRecord shape ever changes. */
const DB_VERSION = 1;
const STORE = "roteiros";

/** One saved roteiro; the compound key [manifestId, routeName] is RN-21. */
export interface RoteiroRecord {
  manifestId: string;
  routeName: string;
  route: PlannedRoute;
  /** ISO timestamp of the last (auto-)save. */
  updatedAt: string;
  /** Summary calculated with road graph (RF-61 / TASK-RF-047). */
  summary?: RoteiroSummary;
}

/** Outcome of a save — a write failure must reach the user, not vanish. */
export type SaveRoteiroResult = { status: "saved" } | { status: "error"; reason: string };

/**
 * Recovery copy of a roteiro taken right before its address identity migration (TASK-BG-053, ADR-011).
 * It lives in the SAME store, so DB_VERSION does not change: the second key part is an array
 * (`["identity-backup-v1", routeName]`), which can never collide with a route name (always a string)
 * and sorts after every string, outside the `[id, ""]..[id, "\uffff"]` range of the routes.
 */
interface RoteiroBackupRecord {
  manifestId: string;
  routeName: [typeof BACKUP_TAG, string];
  kind: "identity-backup";
  originalRouteName: string;
  /** The record exactly as it was before the first migration, summary included. */
  record: RoteiroRecord;
  savedAt: string;
}

const BACKUP_TAG = "identity-backup-v1";
const backupKey = (manifestId: string, routeName: string): [string, [typeof BACKUP_TAG, string]] => [manifestId, [BACKUP_TAG, routeName]];
const isRouteRecord = (record: RoteiroRecord | RoteiroBackupRecord): record is RoteiroRecord => typeof record.routeName === "string";

/** Checks if two sets of stops are structurally identical (anchors and points). */
const areStopsEquivalent = (a: RouteStop[], b: RouteStop[]): boolean => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const stopA = a[i];
    const stopB = b[i];
    if (
      stopA.id !== stopB.id ||
      stopA.vehicleStop.lat !== stopB.vehicleStop.lat ||
      stopA.vehicleStop.lng !== stopB.vehicleStop.lng ||
      stopA.pointIds.length !== stopB.pointIds.length ||
      stopA.pointIds.some((id, idx) => id !== stopB.pointIds[idx])
    ) {
      return false;
    }
  }
  return true;
};

/** Lazily-opened DB connection, cached for the module's lifetime. */
let dbPromise: Promise<IDBPDatabase> | null = null;

const getDb = (): Promise<IDBPDatabase> => {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: ["manifestId", "routeName"] });
      },
    });
  }
  return dbPromise;
};

/** Saves (or overwrites — RN-21) the roteiro of one route. Never throws. */
export const saveRoteiro = async (manifestId: string, routeName: string, route: PlannedRoute, summary?: RoteiroSummary): Promise<SaveRoteiroResult> => {
  try {
    const db = await getDb();
    const existing = (await db.get(STORE, [manifestId, routeName])) as RoteiroRecord | undefined;
    const effectiveSummary = summary !== undefined ? summary : existing?.summary && areStopsEquivalent(existing.route.stops, route.stops) ? existing.summary : undefined;

    const record: RoteiroRecord = {
      manifestId,
      routeName,
      route,
      updatedAt: new Date().toISOString(),
      ...(effectiveSummary !== undefined ? { summary: effectiveSummary } : {}),
    };
    await db.put(STORE, record);
    // Editing a route updates the parent manifest's usage timestamp (TASK-RF-046 / RF-60).
    void touchManifestUsage(manifestId);
    return { status: "saved" };
  } catch (err) {
    return { status: "error", reason: err instanceof Error ? err.message : String(err) };
  }
};

/**
 * Saves or updates just the mesh-calculated summary of an existing roteiro (RF-61 / TASK-RF-047).
 * Avoids re-writing if numerical and ratio fields are identical. Never throws.
 */
export const saveRoteiroSummary = async (manifestId: string, routeName: string, summary: RoteiroSummary): Promise<SaveRoteiroResult> => {
  try {
    const db = await getDb();
    const existing = (await db.get(STORE, [manifestId, routeName])) as RoteiroRecord | undefined;
    if (!existing) {
      return { status: "error", reason: `Roteiro ${routeName} do romaneio ${manifestId} nao encontrado.` };
    }

    if (
      existing.summary &&
      existing.summary.stops === summary.stops &&
      existing.summary.vehicleMeters === summary.vehicleMeters &&
      existing.summary.walkMeters === summary.walkMeters &&
      existing.summary.totalMinutes === summary.totalMinutes &&
      existing.summary.progressRatio === summary.progressRatio
    ) {
      return { status: "saved" };
    }

    const updated: RoteiroRecord = {
      ...existing,
      summary,
    };
    await db.put(STORE, updated);
    return { status: "saved" };
  } catch (err) {
    return { status: "error", reason: err instanceof Error ? err.message : String(err) };
  }
};

/** Loads one route's mesh summary. `null` on miss, failure, or if summary wasn't calculated yet. */
export const getRoteiroSummary = async (manifestId: string, routeName: string): Promise<RoteiroSummary | null> => {
  try {
    const db = await getDb();
    const record = (await db.get(STORE, [manifestId, routeName])) as RoteiroRecord | undefined;
    return record?.summary ?? null;
  } catch {
    return null;
  }
};

/**
 * Lists all available mesh summaries for saved routes across manifests:
 * `manifestId → (routeName → RoteiroSummary)`.
 * Enables RoutesPage (TASK-RF-048) to show summary stats without loading full routes.
 */
export const listRoteiroSummaries = async (): Promise<Map<string, Map<string, RoteiroSummary>>> => {
  const map = new Map<string, Map<string, RoteiroSummary>>();
  try {
    const db = await getDb();
    const records = (await db.getAll(STORE)) as (RoteiroRecord | RoteiroBackupRecord)[];
    for (const record of records) {
      if (isRouteRecord(record) && record.summary) {
        const routeMap = map.get(record.manifestId) ?? new Map<string, RoteiroSummary>();
        routeMap.set(record.routeName, record.summary);
        map.set(record.manifestId, routeMap);
      }
    }
    return map;
  } catch {
    return map;
  }
};

/** Loads one route's roteiro. `null` on miss or storage failure (read degrades).
 *  The config is normalized (RF-007.1) so routes saved with the old config shape
 *  come back with the delivery-time fields filled from defaults. */
export const getRoteiro = async (manifestId: string, routeName: string): Promise<PlannedRoute | null> => {
  try {
    const db = await getDb();
    const record = (await db.get(STORE, [manifestId, routeName])) as RoteiroRecord | undefined;
    if (!record) return null;
    return { ...record.route, config: normalizeRoutingConfig(record.route.config) };
  } catch {
    return null;
  }
};

/** Deletes one route's roteiro and its recovery copy (auto-save calls this when the builder empties). Never throws. */
export const deleteRoteiro = async (manifestId: string, routeName: string): Promise<void> => {
  try {
    const db = await getDb();
    const tx = db.transaction(STORE, "readwrite");
    await Promise.all([tx.store.delete([manifestId, routeName]), tx.store.delete(backupKey(manifestId, routeName)), tx.done]);
  } catch {
    // best-effort
  }
};

/**
 * Which routes have a saved roteiro, for the whole list screen in ONE call:
 * `manifestId → Set<routeName>` (lights the RouteChip `hasRoteiro`). Degrades
 * to an empty map on storage failure.
 */
export const listRoteiroKeys = async (): Promise<Map<string, Set<string>>> => {
  const map = new Map<string, Set<string>>();
  try {
    const db = await getDb();
    const keys = (await db.getAllKeys(STORE)) as [string, string | unknown[]][];
    for (const [manifestId, routeName] of keys) {
      if (typeof routeName !== "string") continue; // recovery copy, not a roteiro
      const set = map.get(manifestId) ?? new Set<string>();
      set.add(routeName);
      map.set(manifestId, set);
    }
    return map;
  } catch {
    return map;
  }
};

/** Cascade: deleting a manifest deletes its roteiros and their recovery copies — no invisible orphans. Never throws. */
export const deleteManifestRoteiros = async (manifestId: string): Promise<void> => {
  try {
    const db = await getDb();
    // Keys sort as arrays: [id] is below every [id, name], strings sort below arrays, and the copies'
    // ["identity-backup-v1", name] sorts below [[]]. So [id]..[id, [[]]] spans exactly this manifest.
    await db.delete(STORE, IDBKeyRange.bound([manifestId], [manifestId, [[]]]));
  } catch {
    // best-effort
  }
};

/** Clears all saved roteiros (maintenance / tests). Never throws. */
export const clearRoteiros = async (): Promise<void> => {
  try {
    const db = await getDb();
    await db.clear(STORE);
  } catch {
    // ignore
  }
};

/**
 * Saves a roteiro converted to the address identity (TASK-BG-053), keeping the record it replaces as
 * a recovery copy. One transaction: the copy is written only if none exists (re-running never
 * replaces the first one), the conversion is written without the old summary (it was computed over
 * the legacy points), and any failure aborts both. Never throws.
 */
export const saveMigratedRoteiro = async (manifestId: string, routeName: string, route: PlannedRoute): Promise<SaveRoteiroResult> => {
  const failure = (err: unknown): SaveRoteiroResult => ({ status: "error", reason: err instanceof Error ? err.message : String(err) });
  let db: IDBPDatabase;
  try {
    db = await getDb();
  } catch (err) {
    return failure(err);
  }
  const tx = db.transaction(STORE, "readwrite");
  try {
    const existing = (await tx.store.get([manifestId, routeName])) as RoteiroRecord | undefined;
    if (!existing) throw new Error(`Roteiro ${routeName} do romaneio ${manifestId} nao encontrado.`);
    const now = new Date().toISOString();
    if (!(await tx.store.getKey(backupKey(manifestId, routeName)))) {
      const backup: RoteiroBackupRecord = { manifestId, routeName: [BACKUP_TAG, routeName], kind: "identity-backup", originalRouteName: routeName, record: existing, savedAt: now };
      await tx.store.put(backup);
    }
    await tx.store.put({ manifestId, routeName, route, updatedAt: now } satisfies RoteiroRecord);
    await tx.done;
    return { status: "saved" };
  } catch (err) {
    // A put that throws synchronously (DataCloneError) does NOT abort the transaction: left alone it
    // would commit the copy without the conversion. Abort explicitly so nothing is written.
    try {
      tx.abort();
    } catch {
      // already finished
    }
    await tx.done.catch(() => undefined);
    return failure(err);
  }
};

/** The record a roteiro had before its address identity migration. `null` on miss or failure. */
export const getRoteiroBackup = async (manifestId: string, routeName: string): Promise<RoteiroRecord | null> => {
  try {
    const db = await getDb();
    const backup = (await db.get(STORE, backupKey(manifestId, routeName))) as RoteiroBackupRecord | undefined;
    return backup?.record ?? null;
  } catch {
    return null;
  }
};

/**
 * Puts the pre-migration route back as the active roteiro, without its summary, and keeps the copy.
 * The app migrates it again when it is opened; edits made after the migration are not converted back.
 * Never throws.
 */
export const restoreRoteiroBackup = async (manifestId: string, routeName: string): Promise<SaveRoteiroResult> => {
  try {
    const db = await getDb();
    const backup = (await db.get(STORE, backupKey(manifestId, routeName))) as RoteiroBackupRecord | undefined;
    if (!backup) return { status: "error", reason: `Copia de recuperacao do roteiro ${routeName} do romaneio ${manifestId} nao encontrada.` };
    await db.put(STORE, { manifestId, routeName, route: backup.record.route, updatedAt: new Date().toISOString() } satisfies RoteiroRecord);
    return { status: "saved" };
  } catch (err) {
    return { status: "error", reason: err instanceof Error ? err.message : String(err) };
  }
};
