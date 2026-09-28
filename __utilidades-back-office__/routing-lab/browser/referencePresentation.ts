/** Pure presentation of imported routes. It never creates an executable attempt. */
import type { Scenario, NormalizedDelivery } from "../core/types";
import type { DeliveryPoint, PlannedRoute } from "../../../src/types/routing";
import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";
import { COLUMN_NAMES } from "../../../src/constants";
import { computeRoteiroMarkerModels, pointDominantType } from "../../../src/utils/markers/roteiroModels";
import { locationTypeLabel, type MarkerModel } from "../../../src/utils/markers/markerModels";
import { plannedRouteTotals, type PlannedRouteTotals } from "../../../src/utils/routing/estimates";
import { footCircuitPath, vehicleRoutePath } from "../../../src/utils/routing/routePath";
import { escapeHtml } from "../../../src/utils/escapeHtml";

export interface ReferencePresentation {
  readonly role: "human-reference";
  readonly routeName: string;
  readonly route: PlannedRoute;
  readonly points: DeliveryPoint[];
  readonly coverage: NonNullable<Scenario["referenceRoute"]>["coverage"];
  readonly totals: PlannedRouteTotals | null;
  readonly estimateLabel: string;
  readonly diagnostics: readonly string[];
}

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

export function buildReferencePresentation(scenario: Scenario): ReferencePresentation | null {
  const reference = scenario.referenceRoute;
  if (!reference) return null;
  const diagnostics = [...(reference.diagnostics ?? [])];
  const points =
    reference.sourcePoints?.map((point) => ({ ...point, packageCount: point.packages.length, packages: point.packages.map((pkg) => ({ ...pkg, rawData: { ...pkg.rawData } })) })) ??
    scenario.deliveries.map(deliveryPointForPresentation);
  const source = reference.sourceRoute;
  const route: PlannedRoute = source
    ? {
        ...source,
        startPoint: source.startPoint ?? null,
        config: { ...source.config },
        stops: source.stops.map((stop) => ({ ...stop, vehicleStop: { ...stop.vehicleStop }, pointIds: [...stop.pointIds] })),
        ignoredPointIds: source.ignoredPointIds ? [...source.ignoredPointIds] : undefined,
      }
    : {
        id: "legacy-reference",
        createdAt: reference.exportedAt ?? "",
        startPoint: reference.startEndpoint?.externalCoordinate ?? null,
        config: { ...DEFAULT_ROUTING_CONFIG },
        stops: reference.stops.map((stop, index) => ({
          id: stop.id,
          order: stop.importedSequence ?? index + 1,
          vehicleStop: { ...stop.anchor.position },
          pointIds: [...stop.deliveryIds],
          radiusMeters: 0,
        })),
      };
  if (!source) diagnostics.push("Perfil original indisponível no legado; indicadores N/D.");
  const byId = new Map(points.map((point) => [point.id, point]));
  const unknownMembers = route.stops.some((stop) => stop.pointIds.some((id) => !byId.has(id)));
  if (unknownMembers) diagnostics.push("Há membros do roteiro sem dados de endereço; indicadores N/D.");
  const configValid = Object.values(route.config).every((value) => Number.isFinite(value) && value >= 0) && route.config.walkingSpeedKmh > 0 && route.config.vehicleSpeedKmh > 0;
  if (!configValid) diagnostics.push("Perfil inválido; indicadores N/D.");
  const totals = source && route.stops.length && !unknownMembers && !diagnostics.length && configValid ? plannedRouteTotals(route, points) : null;
  return {
    role: "human-reference",
    routeName: reference.routeName,
    route,
    points,
    coverage: reference.coverage,
    totals,
    estimateLabel: "Estimativa em linha reta · perfil do roteiro importado",
    diagnostics,
  };
}

export function referencePresentationModels(reference: ReferencePresentation, expandedStopId?: string | null): MarkerModel[] {
  return computeRoteiroMarkerModels(reference.points, reference.route.stops, { expandedStopId, ignoredPointIds: reference.route.ignoredPointIds });
}

export function referencePresentationPaths(reference: ReferencePresentation) {
  const byId = new Map(reference.points.map((point) => [point.id, point]));
  return {
    vehicle: vehicleRoutePath(
      null,
      reference.route.startPoint,
      reference.route.stops.map((stop) => stop.vehicleStop)
    ).path,
    walking: reference.route.stops.map((stop) => ({
      stopId: stop.id,
      path: footCircuitPath(
        null,
        stop.vehicleStop,
        stop.pointIds.map((id) => byId.get(id)).filter((point): point is DeliveryPoint => !!point)
      ).path,
    })),
  };
}
