/**
 * utils/addressImport.ts - Shared address identity for an imported romaneio (TASK-BG-052, F1 of TASK-BG-049).
 *
 * One rule for the route, the Original map and the routing lab: the BUILDING is the normalized
 * street plus the building number, within one romaneio. Every row (package) is kept: a row
 * without a usable coordinate is reported, never dropped. Each address gets ONE pin, the source
 * coordinate holding most of ITS OWN packages; coordinates are never averaged or invented.
 *
 * Pure and inactive in F1: no current consumer calls it yet (activation is F2b/F3/F4a).
 * Proximity never merges identity: two streets with the same number stay two addresses.
 */

import type { RowData } from "../types";
import type { DeliveryPackage, DeliveryPoint, LatLng } from "../types/routing";
import { COLUMN_NAMES, ICON_KEYS } from "../constants";
import { parseCoordinate, isWithinRioBounds } from "./coordinates";
import { resolveLocationTypeFromComplement } from "./inferLocationType";
import { haversine } from "./routing/geo";
import { buildDeliveryPoints } from "./routing/points";

/** confirmed = street + number; unconfirmed = street without number (S/n); unidentified = no usable text. */
export type AddressIdentity = "confirmed" | "unconfirmed" | "unidentified";
export type CoordinateStatus = "valid" | "missing" | "invalid" | "outside_area";

export interface ParsedAddress {
  /** Street without accents, case, punctuation and leading street type ("rua", "av"…). */
  streetKey: string;
  /** Building number with its letter suffix ("611a"), or null when none is recognized. */
  number: string | null;
  /** Complement segments as written, joined by ", " ("" when absent). */
  complement: string;
}

/** One row of the romaneio = one package, kept verbatim. */
export interface AddressOccurrence {
  /** Position of the row in the imported list. */
  index: number;
  row: RowData;
  /** Unique per occurrence: the tracking number, or tracking/row + index when it repeats or is absent. */
  packageId: string;
  tracking?: string;
  complement: string;
  /** ICON_KEYS type resolved from the parsed complement (column as fallback). */
  locationType: string;
  coordinateStatus: CoordinateStatus;
  coordinate: LatLng | null;
}

export interface PinCandidate extends LatLng {
  /** Packages of THIS address at this exact source coordinate. */
  packageCount: number;
  hasCommercial: boolean;
  hasResidential: boolean;
  firstIndex: number;
  distanceToPinMeters: number;
}

export interface ImportedAddress {
  /** Derived from the identity, never from the winning pin, so it is stable across re-imports. */
  id: string;
  identity: AddressIdentity;
  streetKey: string;
  number: string | null;
  /** Address text of the first occurrence, as written. */
  displayAddress: string;
  occurrences: AddressOccurrence[];
  /** Winning source coordinate; null when no occurrence has a valid one. */
  pin: LatLng | null;
  /** Every source coordinate of the address, winner first. */
  pinCandidates: PinCandidate[];
  pendingReason: Exclude<CoordinateStatus, "valid"> | null;
}

export type AddressDiagnosticKind = "same_number_nearby_street" | "shared_source_coordinate" | "unconfirmed_identity" | "unidentified_address" | "unlocated_address";

/** Opaque ids and distances only: no row text, so diagnostics are safe to log. */
export interface AddressDiagnostic {
  kind: AddressDiagnosticKind;
  addressIds: string[];
  distanceMeters?: number;
}

export interface AddressImportResult {
  /** Every address, in first-seen order. */
  addresses: ImportedAddress[];
  /** One DeliveryPoint per LOCATED address, on its pin, with all its packages. */
  points: DeliveryPoint[];
  /** Addresses without a valid coordinate (shown as pending, never dropped). */
  pending: ImportedAddress[];
  /** Legacy point id (one per coordinate, `buildDeliveryPoints`) → the addresses it held. */
  aliases: Record<string, string[]>;
  diagnostics: AddressDiagnostic[];
}

/** Same number on different streets closer than this is reported as a possible text divergence. */
const NEARBY_SAME_NUMBER_METERS = 5;

/** A comma segment that is just a building number: "547", "611a", "462 B". */
const BUILDING_NUMBER_SEGMENT = /^(\d+)\s*([a-z])?$/i;
/** "S/n", "s/nº", "sn": explicitly no number. */
const NO_NUMBER_SEGMENT = /^s\s*\/?\s*n\s*[º°o.]?$/i;
/** A number glued to the street inside the first segment: " 547", " 611a" (suffix only when attached). */
const GLUED_NUMBER = /\s(\d+)([a-z])?(?=\s|$)/gi;
/** Words that make a number part of the street name: "7 de Setembro", "1 de Março". */
const NAME_CONNECTOR = /^(?:de|da|do|das|dos|e)\b/i;
/** A number after "km" is a road marker, not a building number. */
const KM_MARKER = /\bkm\.?$/i;
/** Street type, removed only at the START of the street name. */
const STREET_TYPE_PREFIX = /^(?:rua|r|avenida|av|travessa|tv|alameda|al|praca|pc|estrada|est|rodovia|rod|largo|lgo|beco|via)\s+/;

const asString = (value: unknown): string => (value === null || value === undefined ? "" : String(value).trim());

/** Accents, case, punctuation and repeated spaces removed. */
const foldText = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const normalizeStreetKey = (street: string): string => foldText(street).replace(STREET_TYPE_PREFIX, "").trim();

const normalizeNumber = (digits: string, suffix: string | undefined): string => `${digits}${(suffix ?? "").toLowerCase()}`;

interface GluedNumber {
  street: string;
  number: string;
  rest: string;
}

/** First number in the first segment that is a building number (not part of the name, not a km marker). */
const findGluedNumber = (segment: string): GluedNumber | null => {
  for (const match of segment.matchAll(GLUED_NUMBER)) {
    const start = match.index ?? 0;
    const street = segment.slice(0, start).trim();
    const rest = segment.slice(start + match[0].length).trim();
    if (!street || KM_MARKER.test(street) || NAME_CONNECTOR.test(rest)) continue;
    return { street, number: normalizeNumber(match[1], match[2]), rest };
  }
  return null;
};

/** Drops a segment equal to the previous one ("lj L, Lj L") and a leading repeat of the number ("547, 547"). */
const cleanComplementSegments = (segments: string[], number: string | null): string[] => {
  const kept: string[] = [];
  for (const segment of segments) {
    if (!segment) continue;
    if (kept.length === 0 && number !== null && normalizeNumberSegment(segment) === number) continue;
    if (kept.length > 0 && foldText(kept[kept.length - 1]) === foldText(segment)) continue;
    kept.push(segment);
  }
  return kept;
};

const normalizeNumberSegment = (segment: string): string | null => {
  const match = BUILDING_NUMBER_SEGMENT.exec(segment);
  return match ? normalizeNumber(match[1], match[2]) : null;
};

/**
 * Splits an SPX address into street, building number and complement. Accepts the number in its
 * own comma segment ("Rua X, 547, sala 1"), glued to the street ("Rua X 547 lj L, Lj L") and
 * repeated ("Rua X 547, 547, sala 702"). Never guesses: an unrecognized number stays null.
 * @param text - "Destination Address" as written
 * @returns The parsed parts
 */
export const parseAddress = (text: string): ParsedAddress => {
  const segments = text.split(",").map((part) => part.trim());
  const [first = "", second = ""] = segments;

  const ownSegmentNumber = normalizeNumberSegment(second);
  if (ownSegmentNumber !== null) {
    const glued = findGluedNumber(first);
    const street = glued && glued.number === ownSegmentNumber && !glued.rest ? glued.street : first;
    return {
      streetKey: normalizeStreetKey(street),
      number: ownSegmentNumber,
      complement: cleanComplementSegments(segments.slice(2), ownSegmentNumber).join(", "),
    };
  }

  if (NO_NUMBER_SEGMENT.test(second)) {
    return { streetKey: normalizeStreetKey(first), number: null, complement: cleanComplementSegments(segments.slice(2), null).join(", ") };
  }

  const glued = findGluedNumber(first);
  if (glued) {
    return {
      streetKey: normalizeStreetKey(glued.street),
      number: glued.number,
      complement: cleanComplementSegments([glued.rest, ...segments.slice(1)], glued.number).join(", "),
    };
  }

  return { streetKey: normalizeStreetKey(first), number: null, complement: cleanComplementSegments(segments.slice(1), null).join(", ") };
};

const isBlankCell = (value: unknown): boolean => value === null || value === undefined || String(value).trim() === "";

const readCoordinate = (row: RowData): { status: CoordinateStatus; coordinate: LatLng | null } => {
  const rawLat = row[COLUMN_NAMES.LATITUDE];
  const rawLng = row[COLUMN_NAMES.LONGITUDE];
  if (isBlankCell(rawLat) || isBlankCell(rawLng)) return { status: "missing", coordinate: null };
  const lat = parseCoordinate(rawLat);
  const lng = parseCoordinate(rawLng);
  if (lat === undefined || lng === undefined) return { status: "invalid", coordinate: null };
  if (!isWithinRioBounds(lat, lng)) return { status: "outside_area", coordinate: null };
  return { status: "valid", coordinate: { lat, lng } };
};

const isCommercialType = (type: string): boolean => type === ICON_KEYS.OFFICE || type === ICON_KEYS.OFFICE_CORRECTED;
const isResidentialType = (type: string): boolean => type === ICON_KEYS.HOME || type === ICON_KEYS.HOME_CORRECTED;

const coordinateKey = (coordinate: LatLng): string => `${coordinate.lat},${coordinate.lng}`;

/** Identity-derived id: confirmed by street+number, unconfirmed by text+coordinate, unidentified by row. */
const addressIdOf = (parsed: ParsedAddress, text: string, coordinate: LatLng | null, index: number): { id: string; identity: AddressIdentity } => {
  if (!parsed.streetKey) return { id: `addr!:${index}`, identity: "unidentified" };
  if (parsed.number === null) return { id: `addr?:${foldText(text)}@${coordinate ? coordinateKey(coordinate) : "none"}`, identity: "unconfirmed" };
  return { id: `addr:${parsed.streetKey}|${parsed.number}`, identity: "confirmed" };
};

/** Most own packages, then commercial, then residential, then the earliest row. */
const choosePin = (occurrences: AddressOccurrence[]): PinCandidate[] => {
  const byCoordinate = new Map<string, PinCandidate>();
  for (const occurrence of occurrences) {
    if (!occurrence.coordinate) continue;
    const key = coordinateKey(occurrence.coordinate);
    const candidate = byCoordinate.get(key) ?? {
      ...occurrence.coordinate,
      packageCount: 0,
      hasCommercial: false,
      hasResidential: false,
      firstIndex: occurrence.index,
      distanceToPinMeters: 0,
    };
    candidate.packageCount += 1;
    candidate.hasCommercial ||= isCommercialType(occurrence.locationType);
    candidate.hasResidential ||= isResidentialType(occurrence.locationType);
    byCoordinate.set(key, candidate);
  }
  const ranked = [...byCoordinate.values()].sort(
    (a, b) => b.packageCount - a.packageCount || Number(b.hasCommercial) - Number(a.hasCommercial) || Number(b.hasResidential) - Number(a.hasResidential) || a.firstIndex - b.firstIndex
  );
  const [winner] = ranked;
  return ranked.map((candidate) => ({ ...candidate, distanceToPinMeters: winner ? haversine(winner, candidate) : 0 }));
};

/**
 * The pin the address rule picks for a subset of occurrences (TASK-BG-056): the Original mode places an
 * address of one spreadsheet stop at the pin of ITS rows in that stop, by the same rule as the canonical pin.
 * @param occurrences - Occurrences of one address (any subset)
 * @returns The winning source coordinate, or null when none is valid
 */
export const pinOf = (occurrences: AddressOccurrence[]): LatLng | null => {
  const [winner] = choosePin(occurrences);
  return winner ? { lat: winner.lat, lng: winner.lng } : null;
};

const toDeliveryPoint = (address: ImportedAddress, pin: LatLng): DeliveryPoint => ({
  id: address.id,
  lat: pin.lat,
  lng: pin.lng,
  address: address.displayAddress,
  packageCount: address.occurrences.length,
  packages: address.occurrences.map((occurrence) => {
    const pkg: DeliveryPackage = { id: occurrence.packageId, rawData: occurrence.row };
    if (occurrence.tracking) pkg.tracking = occurrence.tracking;
    return pkg;
  }),
});

const buildDiagnostics = (addresses: ImportedAddress[]): AddressDiagnostic[] => {
  const diagnostics: AddressDiagnostic[] = [];
  for (const address of addresses) {
    if (address.identity === "unconfirmed") diagnostics.push({ kind: "unconfirmed_identity", addressIds: [address.id] });
    if (address.identity === "unidentified") diagnostics.push({ kind: "unidentified_address", addressIds: [address.id] });
    if (!address.pin) diagnostics.push({ kind: "unlocated_address", addressIds: [address.id] });
  }

  const addressesAtCoordinate = new Map<string, string[]>();
  for (const address of addresses) {
    for (const candidate of address.pinCandidates) {
      const ids = addressesAtCoordinate.get(coordinateKey(candidate)) ?? [];
      if (!ids.includes(address.id)) ids.push(address.id);
      addressesAtCoordinate.set(coordinateKey(candidate), ids);
    }
  }
  for (const ids of addressesAtCoordinate.values()) {
    if (ids.length > 1) diagnostics.push({ kind: "shared_source_coordinate", addressIds: ids });
  }

  const locatedByNumber = new Map<string, ImportedAddress[]>();
  for (const address of addresses) {
    if (address.identity !== "confirmed" || !address.pin || address.number === null) continue;
    locatedByNumber.set(address.number, [...(locatedByNumber.get(address.number) ?? []), address]);
  }
  for (const group of locatedByNumber.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const distanceMeters = haversine(group[i].pin!, group[j].pin!);
        if (distanceMeters < NEARBY_SAME_NUMBER_METERS) {
          diagnostics.push({ kind: "same_number_nearby_street", addressIds: [group[i].id, group[j].id], distanceMeters });
        }
      }
    }
  }
  return diagnostics;
};

/** Legacy (per-coordinate) point id → addresses of its packages, matched by row, then by tracking. */
const buildAliases = (addresses: ImportedAddress[], legacyPoints: DeliveryPoint[]): Record<string, string[]> => {
  const byRow = new Map<RowData, string>();
  const byTracking = new Map<string, string>();
  for (const address of addresses) {
    for (const occurrence of address.occurrences) {
      byRow.set(occurrence.row, address.id);
      if (occurrence.tracking && occurrence.packageId === occurrence.tracking) byTracking.set(occurrence.tracking, address.id);
    }
  }
  const aliases: Record<string, string[]> = {};
  for (const point of legacyPoints) {
    const ids: string[] = [];
    for (const pkg of point.packages) {
      const id = byRow.get(pkg.rawData) ?? (pkg.tracking ? byTracking.get(pkg.tracking) : undefined);
      if (id && !ids.includes(id)) ids.push(id);
    }
    if (ids.length > 0) aliases[point.id] = ids;
  }
  return aliases;
};

/**
 * Builds the canonical addresses of one imported romaneio.
 * @param rows - Spreadsheet rows, in file order
 * @param legacyPoints - Per-coordinate points of saved routes; defaults to `buildDeliveryPoints(rows)`
 * @returns Addresses, located points, pending addresses, legacy aliases and diagnostics
 */
export const normalizeAddressImport = (rows: RowData[], legacyPoints: DeliveryPoint[] = buildDeliveryPoints(rows)): AddressImportResult => {
  const trackingCount = new Map<string, number>();
  for (const row of rows) {
    const tracking = asString(row[COLUMN_NAMES.SPX_TN]);
    if (tracking) trackingCount.set(tracking, (trackingCount.get(tracking) ?? 0) + 1);
  }

  const byId = new Map<string, ImportedAddress>();
  rows.forEach((row, index) => {
    const text = asString(row[COLUMN_NAMES.DESTINATION_ADDRESS]);
    const parsed = parseAddress(text);
    const { status, coordinate } = readCoordinate(row);
    const tracking = asString(row[COLUMN_NAMES.SPX_TN]);
    const { id, identity } = addressIdOf(parsed, text, coordinate, index);

    const occurrence: AddressOccurrence = {
      index,
      row,
      packageId: tracking && trackingCount.get(tracking) === 1 ? tracking : `${tracking || "row"}#${index}`,
      complement: parsed.complement,
      // The classifier reads segments joined by spaces, as it does after the 2nd comma.
      locationType: resolveLocationTypeFromComplement(row, parsed.complement.replace(/,\s*/g, " ")),
      coordinateStatus: status,
      coordinate,
    };
    if (tracking) occurrence.tracking = tracking;

    const address = byId.get(id) ?? {
      id,
      identity,
      streetKey: parsed.streetKey,
      number: parsed.number,
      displayAddress: text,
      occurrences: [],
      pin: null,
      pinCandidates: [],
      pendingReason: null,
    };
    address.occurrences.push(occurrence);
    byId.set(id, address);
  });

  const addresses = [...byId.values()];
  for (const address of addresses) {
    address.pinCandidates = choosePin(address.occurrences);
    const [winner] = address.pinCandidates;
    address.pin = winner ? { lat: winner.lat, lng: winner.lng } : null;
    address.pendingReason = winner ? null : (address.occurrences.find((o) => o.coordinateStatus !== "valid")?.coordinateStatus as ImportedAddress["pendingReason"]);
  }

  return {
    addresses,
    points: addresses.filter((a) => a.pin).map((a) => toDeliveryPoint(a, a.pin!)),
    pending: addresses.filter((a) => !a.pin),
    aliases: buildAliases(addresses, legacyPoints),
    diagnostics: buildDiagnostics(addresses),
  };
};
