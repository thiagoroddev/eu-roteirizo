/**
 * Tests for groupRowsByStop — the Stop → Address → packages grouping (RF-020.2, ADR-008).
 *
 * Pure logic (no Leaflet/DOM). Coordinates must fall inside MAP_CONFIG.RIO_BOUNDS
 * (lat -23.02..-22.74, lng -43.42..-43.08) to be plottable.
 */

import { describe, it, expect } from "vitest";
import { groupRowsByStop, dominantType } from "../../../utils/markers/stopGrouping";
import { COLUMN_NAMES, ICON_KEYS } from "../../../constants";
import type { RowData } from "../../../types";

/** Builds a row with sensible defaults; address text drives the inferred type. */
const row = (over: Partial<Record<string, unknown>>): RowData => ({
  [COLUMN_NAMES.LATITUDE]: -22.9,
  [COLUMN_NAMES.LONGITUDE]: -43.2,
  [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Sem Complemento, 50",
  ...over,
});

describe("groupRowsByStop", () => {
  it("groups packages at the same building into one address (circle, packages badge)", () => {
    const rows = [row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 7, [COLUMN_NAMES.SPX_TN]: "BR1" }), row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 9, [COLUMN_NAMES.SPX_TN]: "BR2" })];
    const stops = groupRowsByStop(rows);
    expect(stops).toHaveLength(1);
    expect(stops[0].addresses).toHaveLength(1);
    expect(stops[0].addresses[0].rows).toHaveLength(2); // two packages, one building
  });

  it("merges same-building packages (different complement / slightly different coords) into one address", () => {
    const rows = [
      row({
        [COLUMN_NAMES.STOP]: 7,
        [COLUMN_NAMES.SEQUENCE]: 1,
        [COLUMN_NAMES.LATITUDE]: -22.9,
        [COLUMN_NAMES.LONGITUDE]: -43.2,
        [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua X, 47, Apt 202",
        [COLUMN_NAMES.SPX_TN]: "P1",
      }),
      row({
        [COLUMN_NAMES.STOP]: 7,
        [COLUMN_NAMES.SEQUENCE]: 2,
        [COLUMN_NAMES.LATITUDE]: -22.90001,
        [COLUMN_NAMES.LONGITUDE]: -43.20001,
        [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua X, 47, Loja 1",
        [COLUMN_NAMES.SPX_TN]: "P2",
      }),
    ];
    const stops = groupRowsByStop(rows);
    expect(stops[0].addresses).toHaveLength(1); // one building → one icon
    expect(stops[0].addresses[0].rows).toHaveLength(2); // both packages on it (popup lists each)
  });

  it("treats distinct buildings (street + number) as distinct addresses", () => {
    const rows = [
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 7, [COLUMN_NAMES.LATITUDE]: -22.9, [COLUMN_NAMES.LONGITUDE]: -43.2, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Um, 10" }),
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 9, [COLUMN_NAMES.LATITUDE]: -22.91, [COLUMN_NAMES.LONGITUDE]: -43.21, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Dois, 20" }),
    ];
    const stops = groupRowsByStop(rows);
    expect(stops).toHaveLength(1);
    expect(stops[0].addresses).toHaveLength(2);
  });

  it("picks the representative as the lowest sequence among VALID-coordinate addresses", () => {
    const rows = [
      // Lowest sequence (1) but invalid coordinate → dropped, must NOT be the representative.
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 1, [COLUMN_NAMES.LATITUDE]: "invalid", [COLUMN_NAMES.LONGITUDE]: null, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Inval, 1" }),
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 5, [COLUMN_NAMES.LATITUDE]: -22.9, [COLUMN_NAMES.LONGITUDE]: -43.2, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Cinco, 5" }),
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 2, [COLUMN_NAMES.LATITUDE]: -22.91, [COLUMN_NAMES.LONGITUDE]: -43.21, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Dois, 2" }),
    ];
    const stops = groupRowsByStop(rows);
    expect(stops).toHaveLength(1);
    expect(stops[0].addresses).toHaveLength(2); // invalid one dropped
    expect(stops[0].representative.minSequence).toBe(2);
  });

  it("applies 'commercial wins' to the stop type", () => {
    const rows = [
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 7, [COLUMN_NAMES.LATITUDE]: -22.9, [COLUMN_NAMES.LONGITUDE]: -43.2, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A, 10, Apt 30" }),
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 9, [COLUMN_NAMES.LATITUDE]: -22.91, [COLUMN_NAMES.LONGITUDE]: -43.21, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua B, 20, Loja 5" }),
    ];
    const stops = groupRowsByStop(rows);
    expect(stops[0].type).toBe(ICON_KEYS.OFFICE_CORRECTED);
  });

  it("makes each empty/absent Stop row its own marker with no number", () => {
    const rows = [
      row({ [COLUMN_NAMES.SEQUENCE]: 1, [COLUMN_NAMES.LATITUDE]: -22.9, [COLUMN_NAMES.LONGITUDE]: -43.2 }), // no Stop
      row({ [COLUMN_NAMES.STOP]: "", [COLUMN_NAMES.SEQUENCE]: 2, [COLUMN_NAMES.LATITUDE]: -22.91, [COLUMN_NAMES.LONGITUDE]: -43.21 }), // blank Stop
    ];
    const stops = groupRowsByStop(rows);
    expect(stops).toHaveLength(2);
    expect(stops.every((s) => s.hasStop === false)).toBe(true);
    expect(stops.every((s) => s.addresses.length === 1)).toBe(true);
  });

  it("flags a dispersed stop (representative > 100 m from a far address)", () => {
    const rows = [
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 1, [COLUMN_NAMES.LATITUDE]: -22.9, [COLUMN_NAMES.LONGITUDE]: -43.2, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Perto, 1" }),
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 2, [COLUMN_NAMES.LATITUDE]: -22.92, [COLUMN_NAMES.LONGITUDE]: -43.2, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Longe, 2" }), // ~2.2 km away, distinct building
    ];
    const stops = groupRowsByStop(rows);
    expect(stops[0].maxDispersionMeters).toBeGreaterThan(100);
  });

  it("keeps two stops at nearby coordinates as two separate markers (cluster click safety)", () => {
    const rows = [
      row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.SEQUENCE]: 7, [COLUMN_NAMES.LATITUDE]: -22.9, [COLUMN_NAMES.LONGITUDE]: -43.2 }),
      row({ [COLUMN_NAMES.STOP]: 8, [COLUMN_NAMES.SEQUENCE]: 8, [COLUMN_NAMES.LATITUDE]: -22.9001, [COLUMN_NAMES.LONGITUDE]: -43.2001 }),
    ];
    const stops = groupRowsByStop(rows);
    expect(stops).toHaveLength(2);
    expect(stops.map((s) => s.stop)).toEqual(["7", "8"]);
  });

  it("drops a stop entirely when all its rows have invalid coordinates", () => {
    const rows = [row({ [COLUMN_NAMES.STOP]: 7, [COLUMN_NAMES.LATITUDE]: "x", [COLUMN_NAMES.LONGITUDE]: "y" })];
    expect(groupRowsByStop(rows)).toHaveLength(0);
  });
});

describe("dominantType (exported since RF-006.4 — roteiro stop color)", () => {
  it("commercial wins over residential; empty rows read indefinite", () => {
    const home: RowData = { [COLUMN_NAMES.LOCATION_TYPE]: "Home", [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A, 1" };
    const office: RowData = { [COLUMN_NAMES.LOCATION_TYPE]: "Office", [COLUMN_NAMES.DESTINATION_ADDRESS]: "Av B, 2" };
    expect(dominantType([home, office])).toBe(ICON_KEYS.OFFICE_CORRECTED);
    expect(dominantType([home])).toBe(ICON_KEYS.HOME_CORRECTED);
    expect(dominantType([])).toBe(ICON_KEYS.INDEFINITE);
  });
});

// The 550 of the real romaneio, synthetic (TASK-BG-056): 6 packages in stop 10 at pin A, 2 in stop 11 at pin B
// (~95 m away), and the 547 written three ways at three pins, all in stop 11.
const PIN_A = { lat: -22.9841, lng: -43.2012 };
const PIN_B = { lat: Number((-22.9841 + 95 / 111_320).toFixed(7)), lng: -43.2012 };
const at547 = (north: number) => ({ lat: Number((-22.9845 + north / 111_320).toFixed(7)), lng: -43.2014 });
let seq550 = 0;
const row550 = (stop: number, address: string, pin: { lat: number; lng: number }): RowData => ({
  [COLUMN_NAMES.STOP]: stop,
  [COLUMN_NAMES.SEQUENCE]: ++seq550,
  [COLUMN_NAMES.LATITUDE]: pin.lat,
  [COLUMN_NAMES.LONGITUDE]: pin.lng,
  [COLUMN_NAMES.DESTINATION_ADDRESS]: address,
  [COLUMN_NAMES.SPX_TN]: `BRORIG${String(seq550).padStart(3, "0")}`,
});
const rows550 = (): RowData[] => {
  seq550 = 0;
  return [
    ...Array.from({ length: 6 }, (_, i) => row550(10, `Rua Visconde Teste, 550, sala ${i + 1}`, PIN_A)),
    row550(11, "Rua Visconde Teste, 550, sala 9", PIN_B),
    row550(11, "Rua Visconde Teste, 550, sala 10", PIN_B),
    row550(11, "Rua Visconde Teste, 547, sala 1", at547(0)),
    row550(11, "Rua Visconde Teste 547 lj L, Lj L", at547(5)),
    row550(11, "Rua Visconde Teste, 547, 547, sala 702", at547(10)),
  ];
};

describe("groupRowsByStop over the canonical address identity (TASK-BG-056)", () => {
  it("preserves original stops and separates occurrence packages from address totals", () => {
    const rows = rows550();
    const stops = groupRowsByStop(rows);

    // The spreadsheet's stops stay as they are: 10 and 11, in order, with their representatives.
    expect(stops.map((stop) => stop.stop)).toEqual(["10", "11"]);
    expect(stops[1].representative.rows[0][COLUMN_NAMES.SEQUENCE]).toBe(7);

    // Stop 10: the 550 with its 6 packages, of the 8 the address has; its pin IS the canonical one.
    const [a550in10] = stops[0].addresses;
    expect(a550in10).toMatchObject({ addressId: "addr:visconde teste|550", addressPackageCount: 8, lat: PIN_A.lat, lng: PIN_A.lng });
    expect(a550in10.rows).toHaveLength(6);
    expect(a550in10.pinDivergenceMeters).toBe(0);

    // Stop 11: the 547 written three ways is ONE address; the 550 keeps the stop's own pin, ~95 m from the canonical.
    expect(stops[1].addresses.map((address) => address.addressId)).toEqual(["addr:visconde teste|550", "addr:visconde teste|547"]);
    const [a550in11, a547] = stops[1].addresses;
    expect(a550in11).toMatchObject({ addressPackageCount: 8, lat: PIN_B.lat, lng: PIN_B.lng, canonicalPin: PIN_A });
    expect(a550in11.rows).toHaveLength(2);
    expect(a550in11.pinDivergenceMeters).toBeGreaterThan(90);
    expect(a550in11.pinDivergenceMeters).toBeLessThan(100);
    expect(a547.rows).toHaveLength(3);
    expect(a547.addressPackageCount).toBe(3);
    expect(a547.pinDivergenceMeters).toBe(0);

    // No package is lost.
    expect(stops.flatMap((stop) => stop.addresses.flatMap((address) => address.rows))).toHaveLength(rows.length);
  });
});
