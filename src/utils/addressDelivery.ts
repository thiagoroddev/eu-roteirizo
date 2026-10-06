/**
 * utils/addressDelivery.ts - Handover time per delivery unit of an address (TASK-BG-052, F1 of TASK-BG-049).
 *
 * A delivery unit belongs to ONE address (RF-007.2 rule, now keyed by the canonical address
 * instead of the coordinate): residential and indefinite packages of an address are one hand-off;
 * commercial packages split by complement. Each unit costs the base time and every extra package
 * of the same unit costs the per-package time. Two houses at the same coordinate are two units.
 */

import type { RoutingConfig } from "../types/routing";
import { ICON_KEYS } from "../constants";
import { normalizeComplement } from "./complement";
import type { ImportedAddress } from "./addressImport";

export type DeliveryTimeConfig = Pick<RoutingConfig, "deliveryBaseSeconds" | "deliveryPerPackageSeconds">;

const isCommercialType = (type: string): boolean => type === ICON_KEYS.OFFICE || type === ICON_KEYS.OFFICE_CORRECTED;

/**
 * Delivery-unit key of one package of an address.
 * @param addressId - Canonical address id (`utils/addressImport.ts`)
 * @param locationType - ICON_KEYS type of the package
 * @param complement - Complement parsed from the address text
 * @returns `<addressId>#res` or `<addressId>#com:<complement>`
 */
export const addressDeliveryUnitKey = (addressId: string, locationType: string, complement: string): string =>
  isCommercialType(locationType) ? `${addressId}#com:${normalizeComplement(complement.replace(/\s+/g, " "))}` : `${addressId}#res`;

/** One unit key per package (repeated keys = extra packages of the same unit). */
export const addressDeliveryUnits = (addresses: readonly ImportedAddress[]): string[] =>
  addresses.flatMap((address) => address.occurrences.map((occurrence) => addressDeliveryUnitKey(address.id, occurrence.locationType, occurrence.complement)));

/**
 * Handover seconds of a set of addresses: base per unit + per-package time for each extra package.
 * @param addresses - Addresses delivered together (one stop, or a whole route)
 * @param config - Base and per-package seconds
 * @returns Total handover seconds
 */
export const addressDeliverySeconds = (addresses: readonly ImportedAddress[], config: DeliveryTimeConfig): number => {
  const keys = addressDeliveryUnits(addresses);
  const units = new Set(keys).size;
  return units * config.deliveryBaseSeconds + (keys.length - units) * config.deliveryPerPackageSeconds;
};
