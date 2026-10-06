import { describe, it, expect } from "vitest";
import { addressDeliverySeconds, addressDeliveryUnitKey, addressDeliveryUnits } from "../../utils/addressDelivery";
import { normalizeAddressImport } from "../../utils/addressImport";
import { COLUMN_NAMES, ICON_KEYS } from "../../constants";
import type { RowData } from "../../types";

// Synthetic fixtures; expected seconds computed by hand with base 120 s and 30 s per extra package.
const CONFIG = { deliveryBaseSeconds: 120, deliveryPerPackageSeconds: 30 };
const SAME_SPOT = { lat: -22.9841234, lng: -43.2012345 };
const OTHER_SPOT = { lat: -22.9840234, lng: -43.2012345 };

let seq = 0;
const row = (address: string, coord = SAME_SPOT, over: Record<string, unknown> = {}): RowData => ({
  [COLUMN_NAMES.DESTINATION_ADDRESS]: address,
  [COLUMN_NAMES.LATITUDE]: coord.lat,
  [COLUMN_NAMES.LONGITUDE]: coord.lng,
  [COLUMN_NAMES.SPX_TN]: `BRUNIT${++seq}`,
  ...over,
});

const secondsOf = (rows: RowData[]) => addressDeliverySeconds(normalizeAddressImport(rows).addresses, CONFIG);

describe("addressDelivery (TASK-BG-052)", () => {
  it("charges base per address unit and extras within the same unit", () => {
    // Residential and indefinite: one unit per address, whatever the apartment.
    expect(secondsOf([row("Rua Barão da Torre, 10, apto 101"), row("Rua Barão da Torre, 10, apto 202"), row("Rua Barão da Torre, 10")])).toBe(120 + 2 * 30);
    // Commercial: one unit per complement; case and repeated spaces do not split a unit.
    expect(secondsOf([row("Rua Barão da Torre, 20, Sala 224"), row("Rua Barão da Torre, 20, sala  224 "), row("Rua Barão da Torre, 20, Sala 224 - clinica")])).toBe(2 * 120 + 30);
    // Mixed building: residential and commercial units coexist; a shop does not turn the building commercial.
    expect(
      secondsOf([
        row("Rua Barão da Torre, 30, apto 1"),
        row("Rua Barão da Torre, 30, apto 2"),
        row("Rua Barão da Torre, 30, Loja A"),
        row("Rua Barão da Torre, 30, Loja A"),
        row("Rua Barão da Torre, 30, Loja B"),
      ])
    ).toBe(3 * 120 + 2 * 30);
    // Two houses at the same coordinate are two hand-offs.
    expect(secondsOf([row("Rua Barão da Torre, 40, casa"), row("Rua Barão da Torre, 42, casa")])).toBe(2 * 120);
    // Same complement in different addresses: different units.
    expect(addressDeliveryUnitKey("addr:a|1", ICON_KEYS.OFFICE_CORRECTED, "Sala 1")).not.toBe(addressDeliveryUnitKey("addr:b|1", ICON_KEYS.OFFICE_CORRECTED, "Sala 1"));
    expect(addressDeliveryUnitKey("addr:a|1", ICON_KEYS.HOME, "apto 1")).toBe(addressDeliveryUnitKey("addr:a|1", ICON_KEYS.INDEFINITE, "apto 2"));
  });

  it("charges 390 seconds for distinct addresses sharing source coordinates", () => {
    const addresses = normalizeAddressImport([
      row("Rua Barão da Torre, 444, Apt 307", OTHER_SPOT),
      row("Rua Barão da Torre, 444, Apto 307 - fundos", OTHER_SPOT),
      row("Rua Barão da Torre, 444, Loja 127", SAME_SPOT),
      row("Rua Barão da Torre, 437, Sala 305", SAME_SPOT),
    ]).addresses;

    expect(new Set(addressDeliveryUnits(addresses)).size).toBe(3);
    expect(addressDeliverySeconds(addresses, CONFIG)).toBe(390);
  });
});
