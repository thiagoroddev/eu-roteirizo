/**
 * stopGrouping - Groups delivery rows into stops for the Original-mode map (ADR-008, RF-020.2).
 *
 * The official app shows ONE marker per stop (Stop column), not one per row. This
 * pure helper turns the flat rows into that hierarchy: Stop → Address → packages.
 *
 * Decisions (locked with the human):
 * - **Address identity = the canonical address of the app** (`utils/addressImport.ts`: normalized
 *   street + number, TASK-BG-056), so the same building written in different ways, with different
 *   complements or geocoded pins, is ONE address inside a stop. The spreadsheet's STOPS never change.
 * - **Address pin inside a stop = the pin of ITS rows in that stop** (same rule as the canonical pin,
 *   decision of 05/10/26): the Original keeps the raw spreadsheet reading, and the distance to the
 *   canonical pin used by the roteiro and the lab is kept to warn about it.
 * - **Representative = lowest sequence among addresses WITH a valid coordinate** —
 *   so a stop is never lost just because its first address has a bad coordinate.
 * - **Empty/absent Stop → its own marker** (one StopGroup per such row, no number).
 * - **Stop type "commercial wins"**: a stop with ≥1 commercial address is commercial.
 *
 * Rows without a valid, in-bounds coordinate are not plottable and are dropped here
 * (the caller still counts them for its DEV "discarded points" warning).
 *
 * No Leaflet/DOM. Reuses parseCoordinate/isWithinRioBounds, resolveLocationType and
 * haversine (utils/routing/geo.ts).
 */

import type { RowData } from "../../types";
import type { LatLng } from "../../types/routing";
import { COLUMN_NAMES, ICON_KEYS } from "../../constants";
import { parseCoordinate, isWithinRioBounds } from "../coordinates";
import { resolveLocationType } from "../inferLocationType";
import { haversine } from "../routing/geo";
import { normalizeAddressImport, pinOf, type AddressOccurrence, type ImportedAddress } from "../addressImport";

/** One address within a stop, at the pin of its rows in that stop, with all its packages there. */
export interface AddressGroup {
  /** Canonical address id within the stop (or the rounded coordinate for a row without Stop). */
  key: string;
  /** Pin of this address's rows IN THIS STOP (TASK-BG-056). */
  lat: number;
  lng: number;
  rows: RowData[];
  /** Canonical address id (`utils/addressImport.ts`), shared with the roteiro and the lab. */
  addressId: string;
  /** Packages of the address in the whole romaneio (it may span several stops). */
  addressPackageCount: number;
  /** The address's pin in the roteiro and the lab. */
  canonicalPin: LatLng;
  /** Distance (m) from this stop's pin to the canonical one; 0 when they are the same coordinate. */
  pinDivergenceMeters: number;
  /** Lowest delivery sequence among this address's packages. */
  minSequence: number;
  /** Location type (ICON_KEYS) for coloring; commercial wins among the address's rows. */
  type: string;
}

/** A stop (Stop column) = one map marker, holding one or more addresses. */
export interface StopGroup {
  stop: string;
  hasStop: boolean;
  /** Plottable addresses (valid coordinate) within the stop, at least one. */
  addresses: AddressGroup[];
  /** Collapsed-marker position = lowest-sequence valid address. */
  representative: AddressGroup;
  /** Stop-level type (ICON_KEYS) for the marker color; commercial wins. */
  type: string;
  /** Greatest distance (m) from the representative to any address — drives the DEV dispersion warning. */
  maxDispersionMeters: number;
}

const COORD_PRECISION = 6;

/** Below this, two pins differ only by coordinate rounding, not by location (TASK-BG-056). */
export const PIN_DIVERGENCE_MIN_METERS = 1;

/** Canonical ICON_KEYS per bucket, so the result feeds `colorForLocationType` directly. */
const CANONICAL = {
  commercial: ICON_KEYS.OFFICE_CORRECTED,
  residential: ICON_KEYS.HOME_CORRECTED,
  indefinite: ICON_KEYS.INDEFINITE,
} as const;

const sequenceOf = (row: RowData): number => {
  const n = Number(row[COLUMN_NAMES.SEQUENCE]);
  return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY;
};

/** "Commercial wins" reduction over a set of rows → a canonical ICON_KEYS type.
 *  Exported since RF-006.4: the roteiro mode colors committed stops with it too
 *  (decision 26/06 — color = type in BOTH modes). */
export const dominantType = (rows: RowData[]): string => {
  let hasResidential = false;
  for (const row of rows) {
    const type = resolveLocationType(row);
    if (type === ICON_KEYS.OFFICE || type === ICON_KEYS.OFFICE_CORRECTED) return CANONICAL.commercial;
    if (type === ICON_KEYS.HOME || type === ICON_KEYS.HOME_CORRECTED) hasResidential = true;
  }
  return hasResidential ? CANONICAL.residential : CANONICAL.indefinite;
};

/** Working accumulator before pin, sequence and type are computed. */
interface AddressDraft {
  key: string;
  lat: number;
  lng: number;
  rows: RowData[];
  address: ImportedAddress | undefined;
  occurrences: AddressOccurrence[];
}

const finalizeAddress = (draft: AddressDraft): AddressGroup => {
  const pin = pinOf(draft.occurrences) ?? { lat: draft.lat, lng: draft.lng };
  const canonicalPin = draft.address?.pin ?? pin;
  return {
    key: draft.key,
    lat: pin.lat,
    lng: pin.lng,
    rows: draft.rows,
    addressId: draft.address?.id ?? draft.key,
    addressPackageCount: draft.address?.occurrences.length ?? draft.rows.length,
    canonicalPin,
    pinDivergenceMeters: haversine(pin, canonicalPin),
    minSequence: draft.rows.reduce((min, row) => Math.min(min, sequenceOf(row)), Number.POSITIVE_INFINITY),
    type: dominantType(draft.rows),
  };
};

const buildStop = (stop: string, hasStop: boolean, addresses: AddressGroup[]): StopGroup => {
  // Representative = lowest minSequence; ties keep the earlier address (stable).
  const representative = addresses.reduce((best, addr) => (addr.minSequence < best.minSequence ? addr : best), addresses[0]);
  const repPoint: LatLng = { lat: representative.lat, lng: representative.lng };
  const maxDispersionMeters = addresses.reduce((max, addr) => Math.max(max, haversine(repPoint, { lat: addr.lat, lng: addr.lng })), 0);
  return {
    stop,
    hasStop,
    addresses,
    representative,
    type: dominantType(addresses.flatMap((addr) => addr.rows)),
    maxDispersionMeters,
  };
};

/**
 * Groups rows into stops (one marker per stop). See module doc for the rules.
 * @param rows - All deliveries for the selected route.
 * @returns Stops in first-appearance order; empty-Stop rows become their own single-address stops.
 */
export function groupRowsByStop(rows: RowData[]): StopGroup[] {
  // Each row is one occurrence of a canonical address (TASK-BG-056).
  const ownerOf = new Map<RowData, { address: ImportedAddress; occurrence: AddressOccurrence }>();
  for (const address of normalizeAddressImport(rows).addresses) {
    for (const occurrence of address.occurrences) ownerOf.set(occurrence.row, { address, occurrence });
  }
  const byStop = new Map<string, Map<string, AddressDraft>>();
  const stopOrder: string[] = [];
  const noStop: AddressDraft[] = [];

  for (const row of rows) {
    const lat = parseCoordinate(row[COLUMN_NAMES.LATITUDE]);
    const lng = parseCoordinate(row[COLUMN_NAMES.LONGITUDE]);
    // Not plottable → dropped (caller warns on the count).
    if (lat === undefined || lng === undefined || !isWithinRioBounds(lat, lng)) continue;

    const stop = String(row[COLUMN_NAMES.STOP] ?? "").trim();
    const owner = ownerOf.get(row);
    const occurrences = owner ? [owner.occurrence] : [];

    if (!stop) {
      // Empty Stop → its own marker (do not merge with anything).
      noStop.push({ key: `geo:${lat.toFixed(COORD_PRECISION)},${lng.toFixed(COORD_PRECISION)}`, lat, lng, rows: [row], address: owner?.address, occurrences });
      continue;
    }

    // Same canonical address → one address within the stop, whatever its text or pin.
    const addrKey = owner?.address.id ?? `geo:${lat.toFixed(COORD_PRECISION)},${lng.toFixed(COORD_PRECISION)}`;
    let addresses = byStop.get(stop);
    if (!addresses) {
      addresses = new Map();
      byStop.set(stop, addresses);
      stopOrder.push(stop);
    }
    const existing = addresses.get(addrKey);
    if (existing) {
      existing.rows.push(row);
      existing.occurrences.push(...occurrences);
    } else {
      addresses.set(addrKey, { key: addrKey, lat, lng, rows: [row], address: owner?.address, occurrences });
    }
  }

  const result: StopGroup[] = [];
  for (const stop of stopOrder) {
    const drafts = byStop.get(stop);
    if (!drafts) continue;
    const addresses = [...drafts.values()].map(finalizeAddress);
    if (addresses.length > 0) result.push(buildStop(stop, true, addresses));
  }
  for (const draft of noStop) {
    result.push(buildStop("", false, [finalizeAddress(draft)]));
  }
  return result;
}
