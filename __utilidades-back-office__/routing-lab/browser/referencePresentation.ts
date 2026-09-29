/** Pure presentation of imported routes. It never creates an executable attempt. */
import type { Scenario, NormalizedDelivery } from "../core/types";
import type { DeliveryPoint } from "../../../src/types/routing";
import { COLUMN_NAMES } from "../../../src/constants";
import { computeRoteiroMarkerModels, pointDominantType } from "../../../src/utils/markers/roteiroModels";
import { locationTypeLabel, type MarkerModel } from "../../../src/utils/markers/markerModels";
import { escapeHtml } from "../../../src/utils/escapeHtml";

export function deliveryPointForPresentation(delivery: NormalizedDelivery): DeliveryPoint {
  const address = delivery.notes ?? delivery.packages[0]?.addressRaw ?? "";
  return {
    id: delivery.id,
    ...delivery.coordinate,
    address,
    packageCount: delivery.packages.length,
    // Linha equivalente à da planilha: resolveLocationType (app normal) infere pelo endereço e cai na coluna original.
    packages: delivery.packages.map((pkg) => ({
      id: pkg.id,
      tracking: pkg.trackingNumber,
      rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: pkg.addressRaw ?? address, [COLUMN_NAMES.LOCATION_TYPE]: pkg.locationType ?? "" },
    })),
  };
}

export function rawPresentationModels(scenario: Scenario): MarkerModel[] {
  const points = scenario.deliveries.map(deliveryPointForPresentation);
  const byId = new Map(points.map((point) => [point.id, point]));
  return computeRoteiroMarkerModels(points, []).map((model) => ({
    ...model,
    tooltipHtml: `${model.tooltipHtml ?? ""}<span>${escapeHtml(locationTypeLabel(pointDominantType(byId.get(model.key)!)))}</span>`,
  }));
}
