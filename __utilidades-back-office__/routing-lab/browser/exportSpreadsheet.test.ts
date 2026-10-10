import * as XLSX from "xlsx";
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

describe("package conservation (B04)", () => {
  const source = createIndividualScenario({
    id: "custom_multi",
    title: "Cinco pacotes, três endereços",
    atCodes: ["AT-CONTROL"],
    deliveries: [
      {
        pointId: "a",
        coordinate: { lat: -22.98, lng: -43.2 },
        packages: [
          { id: "a1", trackingNumber: "A1", addressRaw: "Rua Alfa, 10, Apto 1", locationType: "HOME" },
          { id: "a2", trackingNumber: "A2", addressRaw: "Rua Alfa, 10, Loja 2", locationType: "OFFICE" },
          { id: "a3", trackingNumber: "A3", addressRaw: "Rua Alfa, 10, Apto 3", locationType: "HOME" },
        ],
      },
      { pointId: "b", coordinate: { lat: -22.981, lng: -43.201 }, packages: [{ id: "b1", trackingNumber: "B1", addressRaw: "Rua Beta, 20, Loja 1", locationType: "OFFICE" }] },
      { pointId: "c", coordinate: { lat: -22.982, lng: -43.202 }, packages: [{ id: "c1", trackingNumber: "C1", addressRaw: "Rua Gama, 30, Apto 1", locationType: "HOME" }] },
    ],
  });

  it("exports one row per package; reimports three points with all five identities and metadata", () => {
    const bytes = exportScenarioToRawSpreadsheet(source);
    const wb = XLSX.read(bytes, { type: "array" });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
    expect(rows).toHaveLength(5);
    expect(rows.map((r) => r["SPX TN"])).toEqual(["A1", "A2", "A3", "B1", "C1"]);
    expect(rows.map((r) => r.Stop)).toEqual([1, 1, 1, 2, 3]);
    const imported = parseRawSpreadsheet(bytes).scenario;
    expect(imported.deliveries).toHaveLength(3);
    expect(imported.deliveries.flatMap((d) => d.packages.map((p) => [p.trackingNumber, p.addressRaw, p.locationType]))).toEqual(
      source.deliveries.flatMap((d) => d.packages.map((p) => [p.trackingNumber, p.addressRaw, p.locationType]))
    );
    expect(imported.atCodes).toEqual(["AT-CONTROL"]);
  });

  it("preserves the scenario AT set and duplicate tracking occurrences", () => {
    const input = { ...source, atCodes: ["AT-A", "AT-B"], deliveries: [{ ...source.deliveries[0], packages: source.deliveries[0].packages.map((pkg) => ({ ...pkg, trackingNumber: "SAME" })) }] };
    const imported = parseRawSpreadsheet(exportScenarioToRawSpreadsheet(input)).scenario;
    expect(imported.atCodes).toEqual(["AT-A", "AT-B"]);
    expect(imported.deliveries).toHaveLength(1);
    expect(imported.deliveries[0].packages.map((pkg) => pkg.trackingNumber)).toEqual(["SAME", "SAME", "SAME"]);
    expect(new Set(imported.deliveries[0].packages.map((pkg) => pkg.id)).size).toBe(3);
  });

  it("uses package identity when tracking is absent; never substitutes the same point for several packages", () => {
    const input = { ...source, deliveries: [{ ...source.deliveries[0], packages: [{ id: "unique_1" }, { id: "unique_2" }] }] };
    const imported = parseRawSpreadsheet(exportScenarioToRawSpreadsheet(input)).scenario;
    expect(imported.deliveries).toHaveLength(1);
    expect(imported.deliveries[0].packages.map((p) => p.trackingNumber)).toEqual(["unique_1", "unique_2"]);
  });
});
