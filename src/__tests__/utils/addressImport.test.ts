import { describe, it, expect } from "vitest";
import { normalizeAddressImport, parseAddress, type ImportedAddress } from "../../utils/addressImport";
import { buildDeliveryPoints } from "../../utils/routing/points";
import { resolveLocationType } from "../../utils/inferLocationType";
import { haversine } from "../../utils/routing/geo";
import { COLUMN_NAMES, ICON_KEYS } from "../../constants";
import type { RowData } from "../../types";
import type { LatLng } from "../../types/routing";

// Synthetic fixtures shaped like the SPX romaneio (street, number and complement with or
// without commas). No real address, tracking or coordinate from a real romaneio.
const BASE: LatLng = { lat: -22.9841234, lng: -43.2012345 };
const METERS_PER_DEGREE = 111_320;

/** A coordinate `north` meters north and `east` meters east of BASE (7 decimals, like SPX). */
const at = (north: number, east = 0): LatLng => ({
  lat: Number((BASE.lat + north / METERS_PER_DEGREE).toFixed(7)),
  lng: Number((BASE.lng + east / (METERS_PER_DEGREE * Math.cos((BASE.lat * Math.PI) / 180))).toFixed(7)),
});

let trackingSeq = 0;
const row = (address: string, coord: LatLng | null = BASE, over: Record<string, unknown> = {}): RowData => ({
  [COLUMN_NAMES.DESTINATION_ADDRESS]: address,
  [COLUMN_NAMES.LATITUDE]: coord ? coord.lat : "",
  [COLUMN_NAMES.LONGITUDE]: coord ? coord.lng : "",
  [COLUMN_NAMES.SPX_TN]: `BRTEST${String(++trackingSeq).padStart(4, "0")}`,
  ...over,
});

const byNumber = (addresses: ImportedAddress[], number: string): ImportedAddress[] => addresses.filter((a) => a.number === number);

describe("parseAddress and normalizeAddressImport (TASK-BG-052)", () => {
  it("normalizes building variants without consuming street numbers or unit numbers", () => {
    // Same building written three ways: number glued to the street, number repeated, plain.
    expect(parseAddress("Rua Barão da Torre 547 lj L, Lj L")).toEqual({ streetKey: "barao da torre", number: "547", complement: "lj L" });
    expect(parseAddress("Rua Barão da Torre 547, 547, sala 702 ou recepção")).toEqual({
      streetKey: "barao da torre",
      number: "547",
      complement: "sala 702 ou recepção",
    });
    expect(parseAddress("Rua Barão da Torre, 547, Perfumaria Central-Loja C").number).toBe("547");
    // Missing prefix, lower case and no accent are the same street.
    expect(parseAddress("barao da torre, 580, Loja 302").streetKey).toBe("barao da torre");
    expect(parseAddress("Rua Barão da Torre 580, 580, Sala 224 - centro").number).toBe("580");
    // The suite number after the building number is not the building number.
    expect(parseAddress("Rua Barão da Torre 547 sala 702")).toEqual({ streetKey: "barao da torre", number: "547", complement: "sala 702" });
    // Suffix belongs to the number, with or without space; a different suffix is another building.
    expect(parseAddress("Rua Farme de Amoedo, 611a").number).toBe("611a");
    expect(parseAddress("Rua Farme de Amoedo, 611A").number).toBe("611a");
    expect(parseAddress("Rua Farme de Amoedo, 462 B, Loja Azul").number).toBe("462b");
    expect(parseAddress("Rua Farme de Amoedo, 611").number).toBe("611");
    // A number that is part of the street name is not the building number.
    expect(parseAddress("Rua 7 de Setembro, 100")).toEqual({ streetKey: "7 de setembro", number: "100", complement: "" });
    expect(parseAddress("Rua 7 de Setembro 100 sala 3")).toEqual({ streetKey: "7 de setembro", number: "100", complement: "sala 3" });
    expect(parseAddress("Rua 7 de Setembro, apto 2").number).toBeNull();

    const result = normalizeAddressImport([
      row("Rua Barão da Torre 547 lj L, Lj L", at(0)),
      row("Rua Barão da Torre 547, 547, sala 702 ou recepção", at(12)),
      row("Rua Barão da Torre, 547, Perfumaria Central-Loja C", at(-6)),
      row("barao da torre, 580, Loja 302", at(40)),
      row("Rua Barão da Torre 580, 580, Sala 224 - centro", at(45)),
      row("Rua Farme de Amoedo, 611a", at(100)),
      row("Rua Farme de Amoedo, 611A", at(100)),
      row("Rua Farme de Amoedo, 611", at(110)),
    ]);

    expect(byNumber(result.addresses, "547")).toHaveLength(1);
    expect(byNumber(result.addresses, "547")[0].occurrences).toHaveLength(3);
    expect(byNumber(result.addresses, "580")).toHaveLength(1);
    expect(byNumber(result.addresses, "611a")[0].occurrences).toHaveLength(2);
    expect(byNumber(result.addresses, "611")).toHaveLength(1);
    expect(result.addresses).toHaveLength(4);
    expect(result.addresses.every((a) => a.identity === "confirmed")).toBe(true);
  });

  it("keeps distinct and unidentified addresses separate without fuzzy matching", () => {
    const result = normalizeAddressImport([
      row("Rua Rio, 10", at(0)),
      row("Rua Rio Branco, 10", at(0)), // one name contains the other: still another street
      row("Rua Barão da Torres, 10", at(30)), // possible typo: never merged by proximity
      row("Rua Barão da Torre, 10", at(32)),
      row("", at(60)),
      row("", at(80)),
    ]);

    const tens = byNumber(result.addresses, "10");
    expect(tens.map((a) => a.streetKey).sort()).toEqual(["barao da torre", "barao da torres", "rio", "rio branco"]);
    const unidentified = result.addresses.filter((a) => a.identity === "unidentified");
    expect(unidentified).toHaveLength(2);
    expect(new Set(unidentified.map((a) => a.id)).size).toBe(2);
    // Same number on different streets within 5 m is reported, not fused.
    const nearby = result.diagnostics.filter((d) => d.kind === "same_number_nearby_street");
    expect(nearby.map((d) => d.addressIds.length)).toEqual([2, 2]);
  });

  it("extracts a single complement with and without commas", () => {
    expect(parseAddress("Rua Barão da Torre 547 lj L, Lj L").complement).toBe("lj L");
    expect(parseAddress("Rua Barão da Torre, 547, Sala 1, Sala 1").complement).toBe("Sala 1");
    expect(parseAddress("Rua Barão da Torre, 547, 547, Sala 1").complement).toBe("Sala 1");
    expect(parseAddress("Rua Barão da Torre, 547").complement).toBe("");
    expect(parseAddress("Rua Barão da Torre 547").complement).toBe("");
    expect(parseAddress("Rua Barão da Torre, 547, Bloco 2, apto 301").complement).toBe("Bloco 2, apto 301");
  });

  it("classifies each package from the parsed complement when there is no second comma", () => {
    const shop = row("Rua Barão da Torre 547 lj L, Lj L");
    const home = row("Rua Barão da Torre, 12", at(50), { [COLUMN_NAMES.LOCATION_TYPE]: "Home" });

    // Today the type only reads the text after the 2nd comma, so this shop is indefinite.
    expect(resolveLocationType(shop)).toBe(ICON_KEYS.INDEFINITE);

    const result = normalizeAddressImport([shop, home]);
    const occurrenceOf = (r: RowData) => result.addresses.flatMap((a) => a.occurrences).find((o) => o.row === r);
    expect(occurrenceOf(shop)?.locationType).toBe(ICON_KEYS.OFFICE_CORRECTED);
    // No complement: the Location Type column stays the fallback.
    expect(occurrenceOf(home)?.locationType).toBe(ICON_KEYS.HOME);
  });

  it("chooses the pin using only its address packages and stable tie breakers", () => {
    const P1 = at(0);
    const P2 = at(20);
    const result = normalizeAddressImport([
      row("Rua Barão da Torre, 550, apto 101", P1),
      row("Rua Barão da Torre, 550, apto 102", P1),
      row("Rua Barão da Torre, 550, apto 103", P1),
      row("Rua Barão da Torre, 550, Loja 2", P2),
      // Another building at P2 with more packages must not drag 550 to P2.
      ...[1, 2, 3, 4, 5].map((n) => row(`Rua Barão da Torre, 540, apto ${n}`, P2)),
      // Ties of one package: commercial wins over residential, then the first row.
      row("Rua Garcia d'Ávila, 30, apto 1", at(200)),
      row("Rua Garcia d'Ávila, 30, Sala 4", at(210)),
      row("Rua Garcia d'Ávila, 70, Sala 1", at(300)),
      row("Rua Garcia d'Ávila, 70, Sala 2", at(310)),
    ]);

    const [a550] = byNumber(result.addresses, "550");
    expect(a550.pin).toEqual(P1);
    expect(a550.pinCandidates).toHaveLength(2);
    const loser = a550.pinCandidates.find((c) => c.lat === P2.lat && c.lng === P2.lng);
    expect(loser?.packageCount).toBe(1);
    expect(loser?.distanceToPinMeters).toBeCloseTo(haversine(P1, P2), 1);

    expect(byNumber(result.addresses, "30")[0].pin).toEqual(at(210));
    expect(byNumber(result.addresses, "70")[0].pin).toEqual(at(300));

    // The point of the address sits on its pin and carries every package of the address.
    const point = result.points.find((p) => p.id === a550.id);
    expect(point).toMatchObject({ lat: P1.lat, lng: P1.lng, packageCount: 4 });
  });

  it("preserves every occurrence and reports unlocated or unconfirmed addresses", () => {
    const rows = [
      row("Avenida Epitácio Pessoa, S/n, Clube Náutico", at(0)),
      row("Avenida Epitácio Pessoa, S/n, Clube Náutico", at(0)),
      row("Rua Barão da Torre, 20", null),
      row("Rua Barão da Torre, 21", { lat: Number.NaN, lng: Number.NaN }, { [COLUMN_NAMES.LATITUDE]: "abc", [COLUMN_NAMES.LONGITUDE]: "xyz" }),
      row("Rua Barão da Torre, 22", { lat: -10.1234567, lng: -43.2012345 }),
      row("Rua Barão da Torre, 23", at(40), { [COLUMN_NAMES.SPX_TN]: "BRDUP0001" }),
      row("Rua Barão da Torre, 23", at(40), { [COLUMN_NAMES.SPX_TN]: "BRDUP0001" }),
    ];
    const result = normalizeAddressImport(rows);

    const occurrences = result.addresses.flatMap((a) => a.occurrences);
    expect(occurrences).toHaveLength(rows.length);
    expect(new Set(occurrences.map((o) => o.packageId)).size).toBe(rows.length);

    const clube = result.addresses.find((a) => a.streetKey === "epitacio pessoa");
    expect(clube).toMatchObject({ identity: "unconfirmed", number: null });
    expect(clube?.occurrences).toHaveLength(2);

    const reasons = Object.fromEntries(result.pending.map((a) => [a.number, a.pendingReason]));
    expect(reasons).toEqual({ "20": "missing", "21": "invalid", "22": "outside_area" });
    expect(result.points.map((p) => p.id)).not.toContain(result.pending[0].id);
    expect(byNumber(result.addresses, "23")[0].occurrences).toHaveLength(2);
    expect(result.diagnostics.filter((d) => d.kind === "unlocated_address")).toHaveLength(3);
    expect(result.diagnostics.some((d) => d.kind === "unconfirmed_identity" && d.addressIds.includes(clube!.id))).toBe(true);
  });

  it("keeps coincident addresses distinct and expands legacy aliases", () => {
    const shared = at(0);
    const home = at(11);
    const rows = [
      row("Rua Barão da Torre, 444, Apt 307", home),
      row("Rua Barão da Torre, 444, Apto 307 - fundos", home),
      row("Rua Barão da Torre, 444, Loja 127", shared),
      row("Rua Barão da Torre, 437, Sala 305", shared),
    ];
    const result = normalizeAddressImport(rows);

    const [a444] = byNumber(result.addresses, "444");
    const [a437] = byNumber(result.addresses, "437");
    expect(a444.pin).toEqual(home);
    expect(a437.pin).toEqual(shared);
    expect(result.points).toHaveLength(2);
    expect(result.diagnostics).toContainEqual({ kind: "shared_source_coordinate", addressIds: [a444.id, a437.id] });

    // The legacy app point (one per coordinate) maps to every address it held.
    const legacy = buildDeliveryPoints(rows);
    const legacyShared = legacy.find((p) => p.lat === shared.lat)!;
    const legacyHome = legacy.find((p) => p.lat === home.lat)!;
    expect(result.aliases[legacyShared.id]).toEqual([a444.id, a437.id]);
    expect(result.aliases[legacyHome.id]).toEqual([a444.id]);
    // Canonical ids depend on identity, not on which coordinate won the pin.
    const moved = normalizeAddressImport([...rows].reverse());
    expect(byNumber(moved.addresses, "444")[0].id).toBe(a444.id);
  });
});
