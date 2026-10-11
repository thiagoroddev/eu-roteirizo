import { createIndividualScenario, type RawDeliveryInput } from "../core/scenario";
import type { Scenario } from "../core/types";

export interface PackageConservationCase {
  readonly scenario: Scenario;
  readonly sourcePackageIds: readonly string[];
  readonly canonicalPointCount: number;
}

export function makePackageConservationCase(packagesPerAddress: readonly number[]): PackageConservationCase {
  if (!packagesPerAddress.length || packagesPerAddress.some((count) => !Number.isInteger(count) || count < 1 || count > 50)) {
    throw new Error("Cada endereço precisa ter de 1 a 50 pacotes.");
  }

  const sourcePackageIds: string[] = [];
  const rawDeliveries: RawDeliveryInput[] = [];
  packagesPerAddress.forEach((count, addressIndex) => {
    const streetNumber = String(200 + addressIndex);
    const pointId = "rua-sintetica-" + (addressIndex + 1) + "-" + streetNumber;
    const coordinate = { lat: -23 + addressIndex / 1000, lng: -46 - addressIndex / 1000 };
    for (let packageIndex = 0; packageIndex < count; packageIndex++) {
      const packageId = "pkg-e1-" + (addressIndex + 1) + "-" + (packageIndex + 1);
      sourcePackageIds.push(packageId);
      rawDeliveries.push({
        pointId,
        coordinate,
        packages: [
          {
            id: packageId,
            trackingNumber: "SYN-E1-" + (addressIndex + 1) + "-" + (packageIndex + 1),
            addressRaw: "Rua Sintética " + (addressIndex + 1) + ", " + streetNumber,
            originalIndex: sourcePackageIds.length,
            deliveryUnitKey: pointId,
          },
        ],
      });
    }
  });

  const scenario = createIndividualScenario({
    id: "campaign-e1-package-conservation",
    title: "Conservação sintética por endereço canônico",
    importedAt: "2026-10-11T00:00:00.000Z",
    deliveries: rawDeliveries,
  });
  return {
    scenario,
    sourcePackageIds,
    canonicalPointCount: new Set(rawDeliveries.map((delivery) => delivery.pointId)).size,
  };
}
