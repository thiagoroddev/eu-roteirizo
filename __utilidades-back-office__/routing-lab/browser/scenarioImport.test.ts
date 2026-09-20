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

  it("rejeita com mensagem amigável quando JSON não corresponde a nenhum formato", () => {
    expect(() => parseScenarioJson(JSON.stringify({ foo: "bar" }))).toThrowError(/Formato de arquivo não reconhecido/);
  });
});
