import { describe, expect, it } from "vitest";
import { parseScenarioJson } from "./scenarioImport";
import { deliveryPointForPresentation, rawPresentationModels, referenceImportNotices } from "./referencePresentation";
import { pointDominantType } from "../../../src/utils/markers/roteiroModels";
import { locationTypeLabel } from "../../../src/utils/markers/markerModels";
import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
import { COLUMN_NAMES, ICON_KEYS } from "../../../src/constants";
import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";

// Coordenadas no Rio: a importação usa os limites do app (TASK-BG-055), e o app nunca exporta ponto fora deles.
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
          lat: -22.98,
          lng: -43.2,
          address: "Rua A, 1, casa",
          packageCount: 1,
          packages: [{ id: "p1", rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A, 1, casa", [COLUMN_NAMES.LOCATION_TYPE]: ICON_KEYS.HOME } }],
        },
        {
          id: "b",
          lat: -22.98,
          lng: -43.199,
          address: "Rua B, 2, loja",
          packageCount: 1,
          packages: [{ id: "p2", rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua B, 2, loja", [COLUMN_NAMES.LOCATION_TYPE]: ICON_KEYS.OFFICE } }],
        },
      ],
      route: {
        id: "human",
        createdAt: "2026-09-28",
        startPoint: { lat: -22.98, lng: -43.201 },
        config: { ...DEFAULT_ROUTING_CONFIG, deliveryBaseSeconds: 90 },
        ignoredPointIds: [],
        stops: [{ id: "group", order: 1, vehicleStop: { lat: -22.98, lng: -43.1995 }, pointIds: ["b", "a"], radiusMeters: 80, reversed: true, vehicleStopIsDefault: false }],
      },
    })
  ).scenario;
}

describe("independent human reference presentation", () => {
  it("só sobrevivem as funções do bruto; a referência passa a ser tentativa avaliada", async () => {
    const module = await import("./referencePresentation");
    expect(Object.keys(module).sort()).toEqual(["addressPackagesHtml", "deliveryPointForPresentation", "rawPresentationModels", "referenceImportNotices"]);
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

describe("referenceImportNotices (TASK-BG-055)", () => {
  it("distinguishes migration warnings from missing coverage", () => {
    const coverage = {
      plannedDeliveryIds: ["d1"],
      unplannedDeliveryIds: [],
      isComplete: true,
      isPartial: false,
      isEmpty: false,
      universeDeliveryCount: 1,
      plannedDeliveryCount: 1,
      unknownUniverse: false,
    };
    const converted = { routeName: "R", stops: [], sequence: [], coverage, diagnostics: [], migrationWarnings: ["1 parada ficou vazia na conversao e saiu: s2"] };
    expect(referenceImportNotices(converted)).toEqual({ warnings: ["1 parada ficou vazia na conversao e saiu: s2"], problems: [] });

    const broken = { ...converted, coverage: { ...coverage, isComplete: false, isPartial: true }, diagnostics: ["Ponto da referência sem endereço localizado: pt_x"], migrationWarnings: undefined };
    expect(referenceImportNotices(broken)).toEqual({ warnings: [], problems: ["Ponto da referência sem endereço localizado: pt_x"] });
  });
});
