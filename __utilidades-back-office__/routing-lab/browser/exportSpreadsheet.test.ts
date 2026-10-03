import { describe, expect, it } from "vitest";
import { exportScenarioToRawSpreadsheet, getExportSpreadsheetFileName, isScenarioExportable } from "./exportSpreadsheet";
import { parseRawSpreadsheet } from "./scenarioImport";
import { createIndividualScenario } from "../core/scenario";
import { DEFAULT_DEMO_SCENARIO } from "./demoScenario";

describe("exportSpreadsheet", () => {
  const dummyScenario = createIndividualScenario({
    id: "scenario_custom_test_1",
    title: "Romaneio Criado - Copacabana",
    atCodes: ["AT-ES9Q"],
    deliveries: [
      {
        pointId: "P1",
        coordinate: { lat: -22.9711, lng: -43.1852 },
        notes: "Rua Barata Ribeiro, 100, Apto 201, Copacabana",
        packages: [{ id: "PKG1", trackingNumber: "SPXBR1111111", addressRaw: "Rua Barata Ribeiro, 100, Apto 201, Copacabana" }],
      },
      {
        pointId: "P2",
        coordinate: { lat: -22.9722, lng: -43.1863 },
        notes: "Rua Santa Clara, 50, Loja 3, Copacabana",
        packages: [{ id: "PKG2", trackingNumber: "SPXBR2222222", addressRaw: "Rua Santa Clara, 50, Loja 3, Copacabana", locationType: "COMMERCIAL" }],
      },
    ],
  });

  it("generates valid SPX spreadsheet with all mandatory columns and deliveries", () => {
    const bytes = exportScenarioToRawSpreadsheet(dummyScenario);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(100);
  });

  it("passes round-trip validation through parseRawSpreadsheet intact", () => {
    const bytes = exportScenarioToRawSpreadsheet(dummyScenario);
    const parsed = parseRawSpreadsheet(bytes, "romaneio-exportado.xlsx");

    expect(parsed.scenario.deliveries).toHaveLength(2);
    expect(parsed.scenario.deliveries[0].coordinate.lat).toBeCloseTo(-22.9711, 4);
    expect(parsed.scenario.deliveries[0].coordinate.lng).toBeCloseTo(-43.1852, 4);
    expect(parsed.scenario.deliveries[1].coordinate.lat).toBeCloseTo(-22.9722, 4);
    expect(parsed.scenario.deliveries[1].coordinate.lng).toBeCloseTo(-43.1863, 4);
    expect(parsed.scenario.atCodes).toContain("AT-ES9Q");
  });

  it("throws error when attempting to export scenario without deliveries", () => {
    const emptyScenario = { ...dummyScenario, deliveries: [] };
    expect(() => exportScenarioToRawSpreadsheet(emptyScenario)).toThrow(/sem entregas/i);
  });

  it("isScenarioExportable evaluates visibility correctly", () => {
    // Untouched demo is not exportable
    expect(isScenarioExportable(DEFAULT_DEMO_SCENARIO)).toBe(false);

    // Raw imported without edits is not exportable
    const rawImported = createIndividualScenario({
      id: "raw_123",
      title: "19-11-2025.xlsx",
      deliveries: dummyScenario.deliveries,
    });
    expect(isScenarioExportable(rawImported)).toBe(false);

    // Edited scenario is exportable
    const editedScenario = {
      ...rawImported,
      parentScenarioId: "raw_123",
      title: "19-11-2025.xlsx (Editado - 10 paradas)",
    };
    expect(isScenarioExportable(editedScenario)).toBe(true);

    // Custom created scenario is exportable
    expect(isScenarioExportable(dummyScenario)).toBe(true);
  });

  it("generates descriptive and sanitized file name", () => {
    const fileName = getExportSpreadsheetFileName(dummyScenario);
    expect(fileName).toMatch(/^romaneio-romaneio-criado-copacabana-ates9q-2-paradas\.xlsx$/);
  });
});
