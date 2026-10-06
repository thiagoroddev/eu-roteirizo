/**
 * services/addressRoute.ts - Opening a saved roteiro on the address identity (TASK-BG-054, F2b of TASK-BG-049).
 *
 * The ONE way the map and the Summary read a saved roteiro: a legacy one (points per coordinate) is
 * migrated with `migrateAddressRoute` and saved with its recovery copy (`saveMigratedRoteiro`,
 * ADR-011) BEFORE the screen sees it. So no screen ever hydrates legacy ids over canonical points, and
 * the two screens can never convert the same roteiro differently.
 *
 * A failure hands NO route over: the screen shows the error and must not auto-save, because saving
 * its empty state would overwrite (or delete) the roteiro that could not be converted.
 */

import type { PlannedRoute } from "../types/routing";
import type { AddressImportResult } from "../utils/addressImport";
import { migrateAddressRoute, type AddressRouteMigrationReport } from "../utils/routing/migrateAddressRoute";
import { getRoteiro, saveMigratedRoteiro } from "./routeStorage";

export type OpenAddressRouteResult = { status: "none" } | { status: "ready"; route: PlannedRoute; report: AddressRouteMigrationReport; migrated: boolean } | { status: "error"; reason: string };

/**
 * Loads one route's roteiro on the address identity, migrating and saving it first when needed.
 * @param manifestId - Romaneio id
 * @param routeName - Route name
 * @param imported - `normalizeAddressImport` of the route's CURRENT rows (never an empty import of rows still loading)
 * @returns The roteiro ready for the screen, none saved, or why it cannot be opened
 */
export const openAddressRoute = async (manifestId: string, routeName: string, imported: AddressImportResult): Promise<OpenAddressRouteResult> => {
  const saved = await getRoteiro(manifestId, routeName);
  if (!saved) return { status: "none" };

  const migration = migrateAddressRoute(saved, imported);
  if (migration.status === "current") return { status: "ready", route: migration.route, report: migration.report, migrated: false };

  // Converting against no rows would resolve nothing and save an empty roteiro over the real one.
  if (imported.addresses.length === 0) return { status: "error", reason: `Romaneio ${manifestId} sem linhas para a rota ${routeName}.` };

  const result = await saveMigratedRoteiro(manifestId, routeName, migration.route);
  if (result.status === "error") return { status: "error", reason: result.reason };
  return { status: "ready", route: migration.route, report: migration.report, migrated: true };
};
