import { describe, expect, it } from "vitest";
import { parseScenarioJson } from "./scenarioImport";
import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
import { LAB_EXPERIMENT_PACKAGE_FORMAT } from "./importExport";

describe("scenarioImport.ts", () => {
  it("importa com sucesso um roteiro exportado de rota única do app (formato HWGA)", () => {
    const exportedRoute = {
      schema: ROUTE_EXPORT_SCHEMA_V1,
      version: 1,
      exportedAt: "2026-09-20T00:00:00.000Z",
      manifestId: "man_hwga_123",
      routeName: "Rota Única HWGA",
      points: [
        {
          id: "pt_1",
          lat: -22.965,
          lng: -43.185,
          address: "Rua Barata Ribeiro, 100",
          packageCount: 2,
          packages: [
            { id: "pkg_1", rawData: {} },
            { id: "pkg_2", rawData: {} },
          ],
        },
        {
          id: "pt_2",
          lat: -22.97,
          lng: -43.188,
          address: "Av. Atlântica, 500",
          packageCount: 1,
          packages: [{ id: "pkg_3", rawData: {} }],
        },
      ],
      route: {
        stops: [
          {
            id: "stop_2",
            order: 1,
            vehicleStop: { lat: -22.97, lng: -43.188 },
            pointIds: ["pt_2"],
            points: [],
          },
          {
            id: "stop_1",
            order: 2,
            vehicleStop: { lat: -22.965, lng: -43.185 },
            pointIds: ["pt_1"],
            points: [],
          },
        ],
      },
    };

    const result = parseScenarioJson(JSON.stringify(exportedRoute));

    expect(result.formatDetected).toBe("eu-roteirizo/roteiro/v1");
    expect(result.scenario.deliveries).toHaveLength(2);
    expect(result.scenario.deliveries[0].pointId).toBe("pt_2");
    expect(result.scenario.deliveries[1].pointId).toBe("pt_1");
    expect(result.scenario.importedOrder).toEqual(["del_pt_2", "del_pt_1"]);
    expect(result.scenario.deliveries[1].packages).toHaveLength(2);
  });

  it("importa pacote exportado do laboratório", () => {
    const labPkg = {
      format: LAB_EXPERIMENT_PACKAGE_FORMAT,
      exportedAt: "2026-09-20T01:00:00.000Z",
      checksum: "abc123hash",
      scenario: {
        id: "scen_lab_001",
        revision: 1,
        title: "Cenário Lab",
        importedAt: "2026-09-20T01:00:00.000Z",
        deliveries: [
          {
            id: "del_1",
            pointId: "p1",
            coordinate: { lat: -22.95, lng: -43.19 },
            packages: [{ id: "pkg_1" }],
            importedSequence: 1,
          },
        ],
        importedOrder: ["del_1"],
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      },
    };

    const result = parseScenarioJson(JSON.stringify(labPkg));

    expect(result.formatDetected).toBe(LAB_EXPERIMENT_PACKAGE_FORMAT);
    expect(result.scenario.id).toBe("scen_lab_001");
  });

  it("importa JSON de cenário direto com array 'deliveries'", () => {
    const directJson = {
      title: "Cenário Direto",
      deliveries: [
        {
          pointId: "P_01",
          coordinate: { lat: -22.95, lng: -43.19 },
          packages: [{ id: "pkg_A" }],
        },
      ],
    };

    const result = parseScenarioJson(JSON.stringify(directJson));

    expect(result.formatDetected).toBe("scenario-json");
    expect(result.scenario.deliveries).toHaveLength(1);
    expect(result.scenario.deliveries[0].pointId).toBe("P_01");
  });

  it("importa romaneio bruto a partir de um array JSON com colunas variantes e coordenadas com vírgula", () => {
    const rawArray = [
      {
        Latitude: "-22,9500",
        Longitude: "-43,1900",
        Endereço: "Rua das Flores, 123",
        Tracking: "BR123456",
      },
      {
        lat: -22.96,
        lng: -43.2,
        notes: "Av Principal, 456",
        id: "PT_02",
      },
    ];

    const result = parseScenarioJson(JSON.stringify(rawArray), "romaneio_bruto.json");

    expect(result.formatDetected).toBe("romaneio-bruto");
    expect(result.scenario.deliveries).toHaveLength(2);
    expect(result.scenario.deliveries[0].coordinate.lat).toBe(-22.95);
    expect(result.scenario.deliveries[0].coordinate.lng).toBe(-43.19);
    expect(result.scenario.deliveries[0].notes).toBe("Rua das Flores, 123");
    expect(result.scenario.deliveries[0].packages[0].id).toBe("BR123456");
    expect(result.scenario.deliveries[1].pointId).toBe("PT_02");
    expect(result.scenario.importedOrder).toEqual(["del_BR123456", "del_PT_02"]);
  });

  it("importa romaneio bruto em formato de planilha XLSX via parseRawSpreadsheet", async () => {
    const XLSX = await import("xlsx");
    const rows = [
      { Latitude: -22.95, Longitude: -43.19, Endereço: "Rua das Laranjeiras, 50", Pedido: "PED_001" },
      { Latitude: -22.96, Longitude: -43.2, Endereço: "Rua do Catete, 120", Pedido: "PED_002" },
      { Latitude: -22.97, Longitude: -43.21, Endereço: "Praia de Botafogo, 300", Pedido: "PED_003" },
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Entregas");
    const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" });

    const { parseRawSpreadsheet } = await import("./scenarioImport");
    const result = parseRawSpreadsheet(buffer, "romaneio_transportadora.xlsx");

    expect(result.formatDetected).toBe("romaneio-bruto");
    expect(result.scenario.deliveries).toHaveLength(3);
    expect(result.scenario.deliveries[0].notes).toBe("Rua das Laranjeiras, 50");
    expect(result.scenario.deliveries[2].pointId).toBe("PED_003");
  });

  it("importa planilha real Shopee (19-06-2026.xlsx) preservando 85 pacotes, código AT e nome do arquivo", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const filePath = path.resolve(process.cwd(), "__utilidades-back-office__/romaneios/19-06-2026.xlsx");
    const buffer = fs.readFileSync(filePath);

    const { parseRawSpreadsheet } = await import("./scenarioImport");
    const result = parseRawSpreadsheet(buffer, "19-06-2026.xlsx");

    expect(result.formatDetected).toBe("romaneio-bruto");
    // Verifica que não colapsou em 1 única parada (todas as paradas físicas geolocalizadas são mantidas)
    expect(result.scenario.deliveries.length).toBeGreaterThan(50);
    // Verifica que o total de pacotes consolidados soma exatamente os 85 pacotes da planilha
    const totalPackages = result.scenario.deliveries.reduce((sum, d) => sum + d.packages.length, 0);
    expect(totalPackages).toBe(85);
    // Preserva o nome do arquivo original
    expect(result.scenario.sourceFileName).toBe("19-06-2026.xlsx");
    // Identifica e extrai o código AT da planilha real
    expect(result.scenario.atCodes).toBeDefined();
    expect(result.scenario.atCodes!.length).toBeGreaterThan(0);
    expect(result.scenario.atCodes![0]).toMatch(/^AT/i);
    // Extremos neutros por padrão
    expect(result.scenario.endpoints.start.kind).toBe("free");
    expect(result.scenario.endpoints.end.kind).toBe("free");
  });

  it("extractAtCodesFromRows extrai códigos AT únicos com múltiplas colunas e formatos", async () => {
    const { extractAtCodesFromRows } = await import("./scenarioImport");
    const rows = [
      { "Planned AT": "AT20251114001", Endereço: "Rua A" },
      { "AT ID": "AT20251114001", Endereço: "Rua B" }, // duplicado, deve consolidar
      { "Manifest Number": "AT20251114002", Endereço: "Rua C" },
      { "Outra Coluna": "remessa_normal", Endereço: "Rua D" },
      { Notas: "pacote AT2025999", Endereço: "Rua E" }, // formato AT detectado
    ];

    const codes = extractAtCodesFromRows(rows);
    expect(codes).toContain("AT20251114001");
    expect(codes).toContain("AT20251114002");
    expect(codes).toContain("AT2025999");
    expect(codes.filter((c) => c === "AT20251114001")).toHaveLength(1);
  });

  it("rejeita com mensagem amigável quando JSON não corresponde a nenhum formato", () => {
    expect(() => parseScenarioJson(JSON.stringify({ foo: "bar" }))).toThrowError(/Formato de arquivo não reconhecido/);
  });
});
