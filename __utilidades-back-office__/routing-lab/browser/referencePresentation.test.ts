import { describe, expect, it } from "vitest";
import { parseScenarioJson } from "./scenarioImport";
import { buildReferencePresentation, deliveryPointForPresentation, rawPresentationModels, referencePresentationModels, referencePresentationPaths } from "./referencePresentation";
import { pointDominantType } from "../../../src/utils/markers/roteiroModels";
import { locationTypeLabel } from "../../../src/utils/markers/markerModels";
import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
import { COLUMN_NAMES, ICON_KEYS } from "../../../src/constants";
import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";
import { plannedRouteTotals } from "../../../src/utils/routing/estimates";

function referenceScenarioFixture() {
  return parseScenarioJson(
    JSON.stringify({
      schema: ROUTE_EXPORT_SCHEMA_V1,
      version: 1,
      manifestId: "fixture",
      routeName: "Human reference",
      points: [
        {
          id: "a",
          lat: 0,
          lng: 0,
          address: "Rua A, 1, casa",
          packageCount: 1,
          packages: [{ id: "p1", rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A, 1, casa", [COLUMN_NAMES.LOCATION_TYPE]: ICON_KEYS.HOME } }],
        },
        {
          id: "b",
          lat: 0,
          lng: 0.001,
          address: "Rua B, 2, loja",
          packageCount: 1,
          packages: [{ id: "p2", rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua B, 2, loja", [COLUMN_NAMES.LOCATION_TYPE]: ICON_KEYS.OFFICE } }],
        },
      ],
      route: {
        id: "human",
        createdAt: "2026-09-28",
        startPoint: { lat: 0, lng: -0.001 },
        config: { ...DEFAULT_ROUTING_CONFIG, deliveryBaseSeconds: 90 },
        ignoredPointIds: [],
        stops: [{ id: "group", order: 1, vehicleStop: { lat: 0, lng: 0.0005 }, pointIds: ["b", "a"], radiusMeters: 80, reversed: true, vehicleStopIsDefault: false }],
      },
    })
  ).scenario;
}

describe("independent human reference presentation", () => {
  it("preserves the saved route and uses the normal app estimator without fabricating an attempt", () => {
    const scenario = referenceScenarioFixture();
    const before = JSON.stringify(scenario);
    const reference = buildReferencePresentation(scenario)!;
    expect(reference.route).toEqual(scenario.referenceRoute!.sourceRoute);
    expect(reference.totals).toEqual(plannedRouteTotals(reference.route, reference.points));
    expect(reference.totals!.timeDeliveryMin).toBe(3);
    expect(reference).not.toHaveProperty("score");
    expect(reference).not.toHaveProperty("attemptId");
    expect(JSON.stringify(scenario)).toBe(before);
    const paths = referencePresentationPaths(reference);
    expect(paths.vehicle[0]).toEqual(reference.route.startPoint);
    expect(paths.walking[0].path[1]).toMatchObject({ lng: 0.001 });
    expect(paths.walking[0].path.at(-1)).toEqual(reference.route.stops[0].vehicleStop);
    expect(referencePresentationModels(reference)[0].iconProps.number).toBe("P1");
    expect(referencePresentationModels(reference, "group").filter((model) => model.kind === "address")).toHaveLength(2);
  });
  it("shows N/D for missing legacy profiles, empty routes and unresolved members", () => {
    const scenario = referenceScenarioFixture();
    const reference = scenario.referenceRoute!;
    expect(buildReferencePresentation({ ...scenario, referenceRoute: { ...reference, sourceRoute: undefined } })!.totals).toBeNull();
    expect(buildReferencePresentation({ ...scenario, referenceRoute: { ...reference, sourceRoute: { ...reference.sourceRoute!, stops: [] } } })!.totals).toBeNull();
    expect(buildReferencePresentation({ ...scenario, referenceRoute: { ...reference, sourcePoints: [] } })!.totals).toBeNull();
    expect(buildReferencePresentation({ ...scenario, referenceRoute: undefined })).toBeNull();
  });
  it("creates free raw markers with all three types and safely escaped addresses", () => {
    const scenario = referenceScenarioFixture();
    const deliveries = ["Rua X, 1, sala 2", "Rua X, 2, apto 3", '<img src=x onerror="bad()">'].map((notes, index) => ({
      ...scenario.deliveries[0],
      id: String(index),
      notes,
      packages: [{ id: String(index), addressRaw: notes }],
    }));
    const models = rawPresentationModels({ ...scenario, deliveries, referenceRoute: undefined });
    expect(models.every((model) => model.kind === "address" && model.iconProps.number == null)).toBe(true);
    expect(new Set(models.map((model) => model.iconProps.color.top)).size).toBe(3);
    expect(models.map((model) => model.tooltipHtml).join(" ")).toContain("Indefinido");
    expect(models[2].tooltipHtml).toContain("&lt;img");
    expect(models[2].tooltipHtml).not.toContain("<img");
  });
  it("classifica como o app normal: complemento manda, coluna Location Type é fallback, comercial vence no ponto", () => {
    const scenario = referenceScenarioFixture();
    const delivery = (id: string, packages: { addressRaw: string; locationType?: string }[]) => ({
      ...scenario.deliveries[0],
      id,
      notes: packages[0].addressRaw,
      packages: packages.map((pkg, index) => ({ id: `${id}-${index}`, ...pkg })),
    });
    const label = (d: ReturnType<typeof delivery>) => pointDominantType(deliveryPointForPresentation(d));
    expect(locationTypeLabel(label(delivery("sem-pista-home", [{ addressRaw: "Rua Sem Pista, 10", locationType: ICON_KEYS.HOME }])))).toBe("Residencial");
    expect(locationTypeLabel(label(delivery("sem-pista", [{ addressRaw: "Rua Sem Pista, 10" }])))).toBe("Indefinido");
    // O complemento manda sobre a coluna (decisão TASK-RF-016 do app normal).
    expect(locationTypeLabel(label(delivery("sala", [{ addressRaw: "Rua X, 1, sala 2", locationType: ICON_KEYS.HOME }])))).toBe("Comercial");
    // Cada pacote pelo próprio endereço: um pacote comercial torna o ponto comercial.
    expect(locationTypeLabel(label(delivery("misto", [{ addressRaw: "Rua X, 1", locationType: ICON_KEYS.HOME }, { addressRaw: "Rua X, 1, sala 2" }])))).toBe("Comercial");
  });
});
