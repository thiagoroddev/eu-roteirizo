/** Pure presentation of imported routes. It never creates an executable attempt. */
import type { ExportedRouteReference, Scenario, NormalizedDelivery } from "../core/types";
import type { DeliveryPoint } from "../../../src/types/routing";
import { COLUMN_NAMES, ICON_KEYS } from "../../../src/constants";
import { computeRoteiroMarkerModels, pointDominantType } from "../../../src/utils/markers/roteiroModels";
import { locationTypeLabel, type MarkerModel } from "../../../src/utils/markers/markerModels";
import { escapeHtml } from "../../../src/utils/escapeHtml";
import { dominantType } from "../../../src/utils/markers/stopGrouping";
import { normalizeComplement, rowComplement } from "../../../src/utils/complement";

/**
 * Avisos da conversão x problemas de cobertura da referência importada (TASK-BG-055). Avisos contam o que a
 * junção de endereços ajustou; problemas são o que falta para a referência ser completa.
 */
export function referenceImportNotices(reference: Pick<ExportedRouteReference, "diagnostics" | "migrationWarnings">): { readonly warnings: readonly string[]; readonly problems: readonly string[] } {
  return { warnings: reference.migrationWarnings ?? [], problems: reference.diagnostics ?? [] };
}

export function deliveryPointForPresentation(delivery: NormalizedDelivery): DeliveryPoint {
  const primaryPkg = delivery.packages[0];
  const address = primaryPkg?.addressRaw || delivery.notes || "";
  const rawLocType = (primaryPkg?.locationType || "").toUpperCase();
  const canonicalLocType =
    rawLocType === "COMMERCIAL" || rawLocType === "OFFICE"
      ? "OFFICE"
      : rawLocType === "RESIDENTIAL" || rawLocType === "HOME"
        ? "HOME"
        : delivery.notes?.toLowerCase().includes("loja")
          ? "OFFICE"
          : delivery.notes?.toLowerCase().includes("apto")
            ? "HOME"
            : rawLocType;

  return {
    id: delivery.id,
    ...delivery.coordinate,
    address,
    packageCount: delivery.packages.length,
    // Linha equivalente à da planilha: resolveLocationType (app normal) infere pelo endereço e cai na coluna original.
    packages: delivery.packages.map((pkg) => {
      const pkgType = (pkg.locationType || "").toUpperCase();
      const mappedType = pkgType === "COMMERCIAL" || pkgType === "OFFICE" ? "OFFICE" : pkgType === "RESIDENTIAL" || pkgType === "HOME" ? "HOME" : canonicalLocType || "";

      return {
        id: pkg.id,
        tracking: pkg.trackingNumber,
        rawData: {
          [COLUMN_NAMES.DESTINATION_ADDRESS]: pkg.addressRaw || address,
          [COLUMN_NAMES.LOCATION_TYPE]: mappedType,
        },
      };
    }),
  };
}

const PACKAGE_TYPE_LABELS = [
  [ICON_KEYS.HOME_CORRECTED, "residencial", "residenciais"],
  [ICON_KEYS.OFFICE_CORRECTED, "comercial", "comerciais"],
  [ICON_KEYS.INDEFINITE, "indefinido", "indefinidos"],
] as const;

/**
 * Detalhe do endereço para os popups (TASK-BG-042): quantos pacotes de cada tipo, pela mesma classificação
 * por linha do app, e os complementos distintos. O ícone continua com um tipo só ("comercial vence").
 */
function addressPackageDetails(delivery: NormalizedDelivery): { readonly typesText: string; readonly complementsHtml: string } {
  const rows = deliveryPointForPresentation(delivery).packages.map((pkg) => pkg.rawData);
  const counts = new Map<string, number>();
  const complements: string[] = [];
  for (const row of rows) {
    const type = dominantType([row]);
    counts.set(type, (counts.get(type) ?? 0) + 1);
    const complement = rowComplement(row);
    if (complement && !complements.some((seen) => normalizeComplement(seen) === normalizeComplement(complement))) complements.push(complement);
  }
  const typesText = PACKAGE_TYPE_LABELS.filter(([type]) => counts.has(type))
    .map(([type, singular, plural]) => {
      const count = counts.get(type) ?? 0;
      return `${count} ${count === 1 ? singular : plural}`;
    })
    .join(", ");
  return { typesText, complementsHtml: complements.length ? `Complementos: ${escapeHtml(complements.join(" · "))}` : "" };
}

/** Linha de pacotes dos popups de endereço: total, tipos e complementos. */
export function addressPackagesHtml(delivery: NormalizedDelivery): string {
  const { typesText, complementsHtml } = addressPackageDetails(delivery);
  return `📦 Pacotes: <strong>${delivery.packages.length}</strong>${typesText ? ` (${typesText})` : ""}${complementsHtml ? `<br/>${complementsHtml}` : ""}`;
}

export function rawPresentationModels(scenario: Scenario): MarkerModel[] {
  const points = scenario.deliveries.map(deliveryPointForPresentation);
  const byId = new Map(points.map((point) => [point.id, point]));
  const deliveryById = new Map(scenario.deliveries.map((delivery) => [delivery.id, delivery]));
  return computeRoteiroMarkerModels(points, []).map((model) => {
    const delivery = deliveryById.get(model.key);
    const details = delivery ? addressPackageDetails(delivery) : undefined;
    return {
      ...model,
      tooltipHtml:
        `${model.tooltipHtml ?? ""}<span>${escapeHtml(locationTypeLabel(pointDominantType(byId.get(model.key)!)))}</span>` +
        (details?.typesText ? `<br/><span>${escapeHtml(details.typesText)}</span>` : "") +
        (details?.complementsHtml ? `<br/><span>${details.complementsHtml}</span>` : ""),
    };
  });
}
