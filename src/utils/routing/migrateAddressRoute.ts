/**
 * utils/routing/migrateAddressRoute.ts - Saved roteiros onto the canonical address identity (TASK-BG-053, F2a of TASK-BG-049).
 *
 * A route saved before the address identity references points made one per source coordinate
 * (`buildDeliveryPoints`). This rewrites its `pointIds`/`ignoredPointIds` to canonical address ids
 * through the legacy aliases of `normalizeAddressImport`, and reports every change: nothing is
 * dropped silently. The first stop (by `order`) that plans an address keeps it; planned wins over
 * ignored. Anchors, sense, stop ids and timestamps survive.
 *
 * Pure and inactive in F2a: F2b calls it before HYDRATE and the Summary, and saves the result with
 * `saveMigratedRoteiro`, which keeps the legacy record as a recovery copy.
 */

import type { AddressImportResult } from "../addressImport";
import type { PlannedRoute, RouteStop } from "../../types/routing";
import { nearestFirstOrder } from "./walkOrder";

export const ADDRESS_IDENTITY_VERSION = 1;

/** unknown = no alias and no address with that id; unlocated = the address has no pin under the new rule. */
export type UnresolvedReason = "unknown" | "unlocated";

export interface AddressRouteMigrationReport {
  /** Stops whose members changed beyond a 1:1 rename (merged, expanded or lost an address): re-swept. */
  changedStopIds: string[];
  /** Stops left without addresses, with their order before the migration. */
  removedStops: { id: string; order: number }[];
  /** An address planned again in a later stop: the earlier stop keeps it. */
  duplicatePlanned: { addressId: string; keptInStopId: string; droppedFromStopId: string }[];
  /** Addresses that were both planned and ignored: they stay planned. */
  plannedAndIgnored: string[];
  /** Legacy references that no located address resolves (stopId null = from the ignored list). */
  unresolved: { stopId: string | null; pointId: string; reason: UnresolvedReason }[];
}

export interface AddressRouteMigration {
  /** current = already on the address identity, returned untouched. */
  status: "current" | "migrated";
  route: PlannedRoute;
  report: AddressRouteMigrationReport;
}

const emptyReport = (): AddressRouteMigrationReport => ({ changedStopIds: [], removedStops: [], duplicatePlanned: [], plannedAndIgnored: [], unresolved: [] });

/**
 * Migrates one saved route to the canonical address identity.
 * @param route - The saved route (legacy, or already migrated)
 * @param imported - `normalizeAddressImport` of the route's romaneio, with its legacy aliases
 * @returns The migrated route and what changed; the input is never mutated
 */
export const migrateAddressRoute = (route: PlannedRoute, imported: AddressImportResult): AddressRouteMigration => {
  if (route.addressIdentityVersion === ADDRESS_IDENTITY_VERSION) return { status: "current", route, report: emptyReport() };

  const report = emptyReport();
  const pointsById = new Map(imported.points.map((point) => [point.id, point]));
  const addressIds = new Set(imported.addresses.map((address) => address.id));

  /** Located addresses of a legacy reference; whatever does not resolve goes to the report. */
  const resolve = (pointId: string, stopId: string | null): string[] => {
    const targets = imported.aliases[pointId] ?? (addressIds.has(pointId) ? [pointId] : []);
    if (targets.length === 0) {
      report.unresolved.push({ stopId, pointId, reason: "unknown" });
      return [];
    }
    const located = targets.filter((id) => pointsById.has(id));
    if (located.length < targets.length) report.unresolved.push({ stopId, pointId, reason: "unlocated" });
    return located;
  };

  // `order` decides who plans an address first; the saved position breaks ties.
  const ordered = route.stops
    .map((stop, index) => ({ stop, index }))
    .sort((a, b) => a.stop.order - b.stop.order || a.index - b.index)
    .map(({ stop }) => stop);

  const plannedIn = new Map<string, string>();
  const stops: RouteStop[] = [];
  for (const stop of ordered) {
    const kept: string[] = [];
    let renamedOneToOne = true;
    for (const pointId of stop.pointIds) {
      const unresolvedBefore = report.unresolved.length;
      const targets = resolve(pointId, stop.id);
      if (targets.length !== 1 || report.unresolved.length > unresolvedBefore) renamedOneToOne = false;
      for (const addressId of targets) {
        const owner = plannedIn.get(addressId);
        if (owner !== undefined) {
          renamedOneToOne = false;
          if (owner !== stop.id) report.duplicatePlanned.push({ addressId, keptInStopId: owner, droppedFromStopId: stop.id });
          continue;
        }
        plannedIn.set(addressId, stop.id);
        kept.push(addressId);
      }
    }

    if (kept.length === 0) {
      report.removedStops.push({ id: stop.id, order: stop.order });
      continue;
    }
    if (renamedOneToOne) {
      stops.push({ ...stop, pointIds: kept });
      continue;
    }
    // Same rule as the builder when a stop gains a point (builder.ts, ADD_POINT_TO_STOP).
    report.changedStopIds.push(stop.id);
    const anchorPointId = stop.vehicleStopIsDefault !== false ? kept[0] : undefined;
    const pointIds = nearestFirstOrder(
      stop.vehicleStop,
      kept.map((id) => pointsById.get(id)!),
      stop.reversed ?? false,
      anchorPointId
    );
    stops.push({ ...stop, pointIds });
  }

  const ignored: string[] = [];
  for (const pointId of route.ignoredPointIds ?? []) {
    for (const addressId of resolve(pointId, null)) {
      if (plannedIn.has(addressId)) {
        if (!report.plannedAndIgnored.includes(addressId)) report.plannedAndIgnored.push(addressId);
      } else if (!ignored.includes(addressId)) {
        ignored.push(addressId);
      }
    }
  }

  return {
    status: "migrated",
    route: {
      ...route,
      stops: stops.map((stop, index) => (stop.order === index + 1 ? stop : { ...stop, order: index + 1 })),
      ...(route.ignoredPointIds ? { ignoredPointIds: ignored } : {}),
      addressIdentityVersion: ADDRESS_IDENTITY_VERSION,
    },
    report,
  };
};
