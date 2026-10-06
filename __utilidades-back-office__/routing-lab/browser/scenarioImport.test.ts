import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { convertDeliveryPointsToScenario, parseScenarioFile, parseScenarioJson } from "./scenarioImport";
import { deliveryPointForPresentation } from "./referencePresentation";
import { projectExecutableScenario } from "../core/scenario";
import { pointDominantType } from "../../../src/utils/markers/roteiroModels";
import { dominantType } from "../../../src/utils/markers/stopGrouping";
import type { RowData } from "../../../src/types";
import { COLUMN_NAMES } from "../../../src/constants";
import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
import { exportExperimentPackage, LAB_EXPERIMENT_PACKAGE_FORMAT } from "./importExport";
import { createIndividualScenario } from "../core/scenario";
import { canonicalJsonStringify, createLabRunManifest, sha256 } from "../core/manifest";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { computeDeliveryServiceSeconds } from "../core/evaluateGrouped";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "../core/types";
import { normalizeAddressImport } from "../../../src/utils/addressImport";
import { buildDeliveryPoints } from "../../../src/utils/routing/points";
import { createRouteExportPayload, serializeRouteExport } from "../../../src/services/routeExport";
import { migrateAddressRoute } from "../../../src/utils/routing/migrateAddressRoute";
import { DEFAULT_ROUTING_CONFIG, type PlannedRoute } from "../../../src/types/routing";

describe("scenarioImport.ts", () => {
  it("conta unidades comerciais por complemento como o app, sem perder pacotes", () => {
    const row = (type: string, complement: string, number = 10) => ({
      [COLUMN_NAMES.DESTINATION_ADDRESS]: `Rua Exemplo, ${number}, ${complement}`,
      [COLUMN_NAMES.LOCATION_TYPE]: type,
    });
    const { scenario } = convertDeliveryPointsToScenario(
      [
        {
          id: "com",
          lat: -22.98,
          lng: -43.2,
          address: "Rua Exemplo, 10",
          packageCount: 2,
          packages: [
            { id: "c1", tracking: "C1", rawData: row("OFFICE", "Sala 1") },
            { id: "c2", tracking: "C2", rawData: row("OFFICE", "Sala 2") },
          ],
        },
        {
          id: "res",
          lat: -22.981,
          lng: -43.201,
          address: "Rua Exemplo, 20",
          packageCount: 2,
          packages: [
            { id: "r1", tracking: "R1", rawData: row("HOME", "Apto 1", 20) },
            { id: "r2", tracking: "R2", rawData: row("HOME", "Apto 2", 20) },
          ],
        },
      ],
      "unidades"
    );
    expect(scenario.deliveries).toHaveLength(2);
    expect(scenario.deliveries.flatMap((delivery) => delivery.packages)).toHaveLength(4);
    const assumptions = { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, serviceTimeModel: "app_profile" as const, baseDeliverySeconds: 120, additionalPackageSeconds: 35 };
    expect(computeDeliveryServiceSeconds(scenario.deliveries[0], assumptions)).toEqual({ serviceSeconds: 240, unitCount: 2 });
    expect(computeDeliveryServiceSeconds(scenario.deliveries[1], assumptions)).toEqual({ serviceSeconds: 155, unitCount: 1 });
  });

  describe("endereço como unidade, igual ao app (TASK-BG-042)", () => {
    const appProfile = { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, serviceTimeModel: "app_profile" as const, baseDeliverySeconds: 120, additionalPackageSeconds: 35 };
    const row = (address: string, type = "HOME") => ({ [COLUMN_NAMES.DESTINATION_ADDRESS]: address, [COLUMN_NAMES.LOCATION_TYPE]: type });
    const piraja = (complement: string) => `Rua Visconde de Pirajá, 414, ${complement}`;
    type PointPackage = { id: string; rawData: Record<string, string> };
    const point = (id: string, lat: number, lng: number, packages: PointPackage[]) => ({
      id,
      lat,
      lng,
      address: packages[0].rawData[COLUMN_NAMES.DESTINATION_ADDRESS],
      packageCount: packages.length,
      packages,
    });

    it("mesmo predio vira um endereco com todos os pacotes", () => {
      const { scenario } = convertDeliveryPointsToScenario(
        [
          point("pino_a", -22.984, -43.2, [
            { id: "a1", rawData: row(piraja("apto 101")) },
            { id: "a2", rawData: row(piraja("apto 101")) },
          ]),
          point("vizinho", -22.9841, -43.2001, [{ id: "v1", rawData: row("Rua Maria Quitéria, 10") }]),
          // Mesma rua e número com outra grafia, outro complemento e outro pino.
          point("pino_b", -22.9845, -43.2005, [{ id: "b1", rawData: row("RUA VISCONDE DE PIRAJA, 414, sala 3", "OFFICE") }]),
          // Dois prédios geocodificados no mesmo ponto continuam dois endereços.
          point("centro", -22.99, -43.21, [
            { id: "c1", rawData: row("Rua Sem Saída, 5") },
            { id: "c2", rawData: row("Rua Sem Saída, 7") },
          ]),
          // Sem rua e número, a coordenada decide.
          point("praca_1", -22.995, -43.215, [{ id: "p1", rawData: row("Praça") }]),
          point("praca_2", -22.996, -43.216, [{ id: "p2", rawData: row("Praça") }]),
        ],
        "predios"
      );

      expect(scenario.deliveries.map((delivery) => delivery.packages.map((pkg) => pkg.id))).toEqual([["a1", "a2", "b1"], ["v1"], ["c1"], ["c2"], ["p1"], ["p2"]]);
      // Id do endereço canônico do app (TASK-BG-055); o pino é o do ponto com mais pacotes do endereço.
      expect(scenario.deliveries[0]).toMatchObject({ pointId: "addr:visconde de piraja|414", coordinate: { lat: -22.984, lng: -43.2 } });
      expect(new Set(scenario.deliveries.map((delivery) => delivery.id)).size).toBe(6);
      expect(scenario.importedOrder).toEqual(scenario.deliveries.map((delivery) => delivery.id));

      // Romaneio bruto em JSON, com a coluna do app: as linhas do mesmo prédio também viram um endereço.
      const raw = parseScenarioJson(
        JSON.stringify([
          { Latitude: -22.984, Longitude: -43.2, "Destination Address": piraja("apto 101"), "SPX TN": "R1" },
          { Latitude: -22.9845, Longitude: -43.2005, "Destination Address": piraja("sala 3"), "SPX TN": "R2" },
        ]),
        "bruto.json"
      ).scenario;
      expect(raw.deliveries.map((delivery) => delivery.packages.map((pkg) => pkg.id))).toEqual([["R1", "R2"]]);
      expect(raw.deliveries[0].packages.map((pkg) => pkg.addressRaw)).toEqual([piraja("apto 101"), piraja("sala 3")]);
    });

    it("endereco misto conta uma entrega por unidade no atendimento", () => {
      const serviceOf = (points: ReturnType<typeof point>[]) => {
        const { scenario } = convertDeliveryPointsToScenario(points, "atendimento");
        expect(scenario.deliveries).toHaveLength(1);
        return computeDeliveryServiceSeconds(scenario.deliveries[0], appProfile);
      };

      // 1 residencial + 1 comercial no mesmo prédio: duas entregas, nenhum pacote extra.
      expect(
        serviceOf([point("res", -22.984, -43.2, [{ id: "r1", rawData: row(piraja("apto 101"), "HOME") }]), point("com", -22.9845, -43.2005, [{ id: "c1", rawData: row(piraja("sala 3"), "OFFICE") }])])
      ).toEqual({
        serviceSeconds: 240,
        unitCount: 2,
      });
      // Residenciais em apartamentos diferentes: uma entrega e um pacote extra.
      expect(
        serviceOf([point("r_a", -22.984, -43.2, [{ id: "r1", rawData: row(piraja("apto 101"), "HOME") }]), point("r_b", -22.9845, -43.2005, [{ id: "r2", rawData: row(piraja("apto 102"), "HOME") }])])
      ).toEqual({
        serviceSeconds: 155,
        unitCount: 1,
      });
      // Comerciais: mesma sala soma pacote extra, outra sala é outra entrega.
      expect(
        serviceOf([
          point("c_a", -22.984, -43.2, [{ id: "c1", rawData: row(piraja("sala 3"), "OFFICE") }]),
          point("c_b", -22.9845, -43.2005, [
            { id: "c2", rawData: row(piraja("sala 3"), "OFFICE") },
            { id: "c3", rawData: row(piraja("sala 4"), "OFFICE") },
          ]),
        ])
      ).toEqual({ serviceSeconds: 275, unitCount: 2 });
    });

    it("referencia liga pontos do mesmo predio ao mesmo endereco", () => {
      const points = [
        { id: "a", lat: -22.984, lng: -43.2, address: piraja("apto 101"), packageCount: 1, packages: [{ id: "pa" }] },
        { id: "b", lat: -22.9845, lng: -43.2005, address: piraja("sala 3"), packageCount: 1, packages: [{ id: "pb" }] },
        { id: "c", lat: -22.99, lng: -43.21, address: "Rua Maria Quitéria, 10", packageCount: 1, packages: [{ id: "pc" }] },
      ];
      const stop = (id: string, order: number, pointIds: string[]) => ({ id, order, vehicleStop: { lat: -22.984, lng: -43.2 }, pointIds });
      const payload = (stops: ReturnType<typeof stop>[]) => ({ schema: ROUTE_EXPORT_SCHEMA_V1, version: 1, manifestId: "predio", routeName: "Predio", points, route: { stops } });

      // Pontos do mesmo prédio na mesma parada: um endereço, sem aviso.
      const together = parseScenarioJson(JSON.stringify(payload([stop("s1", 1, ["a", "b"]), stop("s2", 2, ["c"])]))).scenario;
      expect(together.deliveries.map((delivery) => delivery.packages.map((pkg) => pkg.id))).toEqual([["pa", "pb"], ["pc"]]);
      const [building, neighbor] = together.deliveries.map((delivery) => delivery.id);
      expect(together.referenceRoute?.stops.map((s) => s.deliveryIds)).toEqual([[building], [neighbor]]);
      expect(together.referenceRoute?.stops[0].packageCount).toBe(2);
      expect(together.referenceRoute?.diagnostics).toEqual([]);
      expect(together.referenceRoute?.coverage.isComplete).toBe(true);

      // O mesmo prédio em duas paradas (TASK-BG-055): fica na 1ª, e a junção é aviso, não problema de cobertura.
      const split = parseScenarioJson(JSON.stringify(payload([stop("s1", 1, ["a"]), stop("s2", 2, ["b", "c"])]))).scenario;
      expect(split.referenceRoute?.stops[0].deliveryIds).toEqual([building]);
      expect(split.referenceRoute?.stops[1].deliveryIds).toEqual([neighbor]);
      expect(split.referenceRoute?.diagnostics).toEqual([]);
      expect(split.referenceRoute?.migrationWarnings).toEqual(["Mesmo prédio em mais de uma parada: mantido na parada s1, retirado da s2."]);
      expect(split.referenceRoute?.coverage.isComplete).toBe(true);

      // Com as linhas originais, os ids do app não batem com os do lab: o vínculo vai pela localização.
      const rows = points.map((pt) => ({ Latitude: pt.lat, Longitude: pt.lng, "Destination Address": pt.address, "SPX TN": pt.packages[0].id }));
      const withRows = parseScenarioJson(JSON.stringify({ ...payload([stop("s1", 1, ["a", "b"]), stop("s2", 2, ["c"])]), rows })).scenario;
      expect(withRows.deliveries.map((delivery) => delivery.packages.map((pkg) => pkg.id))).toEqual([["pa", "pb"], ["pc"]]);
      expect(withRows.referenceRoute?.stops.map((s) => s.deliveryIds)).toEqual(withRows.deliveries.map((delivery) => [delivery.id]));
      expect(withRows.referenceRoute?.diagnostics).toEqual([]);
    });
  });

  it("normalizes the real JSON and spreadsheet pair without logging personal payloads", async () => {
    const dir = "__utilidades-back-office__/romaneios/25-09-26/";
    const json = parseScenarioJson(readFileSync(dir + "2026-09-25-9D6V-IPANEMA.json", "utf8")).scenario;
    const fileName = "25-09-2026 THIAGO SILVA RODRIGUES.xlsx";
    const bytes = readFileSync(dir + fileName);
    const raw = (await parseScenarioFile(new File([new Uint8Array(bytes)], fileName))).scenario;
    // Comparing digests avoids exposing addresses and tracking codes on CI assertion failure.
    const fingerprint = (s: typeof json) => sha256(canonicalJsonStringify({ deliveries: s.deliveries, importedOrder: s.importedOrder, endpoints: s.endpoints }));
    expect(fingerprint(json)).toBe(fingerprint(raw));
    expect(raw.importOrigin).toBe("raw-manifest");
    expect(raw.referenceRoute).toBeUndefined();
    expect(json.referenceRoute?.sourceRoute?.stops).toHaveLength(13);

    // Paridade de classificação: os endereços canônicos do app (TASK-BG-055) sobre as linhas do roteiro são o
    // oráculo; bruto e JSON devem dar o mesmo tipo por endereço, no pino do endereço.
    const key = (lat: number, lng: number) => `${lat.toFixed(5)},${lng.toFixed(5)}`;
    const labTypes = (s: typeof json) => s.deliveries.map((d) => `${key(d.coordinate.lat, d.coordinate.lng)}:${pointDominantType(deliveryPointForPresentation(d))}`).sort();
    const exported = JSON.parse(readFileSync(dir + "2026-09-25-9D6V-IPANEMA.json", "utf8")) as { rows: RowData[] };
    const appTypes = normalizeAddressImport(exported.rows)
      .addresses.filter((address) => address.pin)
      .map((address) => `${key(address.pin!.lat, address.pin!.lng)}:${dominantType(address.occurrences.map((occurrence) => occurrence.row))}`)
      .sort();
    expect(sha256(labTypes(raw).join("|"))).toBe(sha256(appTypes.join("|")));
    expect(sha256(labTypes(json).join("|"))).toBe(sha256(appTypes.join("|")));
  });

  it("preserva endereço e Location Type de cada pacote, sem alterar o universo executável", () => {
    const row = (address: string, type: string) => ({ [COLUMN_NAMES.DESTINATION_ADDRESS]: address, [COLUMN_NAMES.LOCATION_TYPE]: type });
    const { scenario } = convertDeliveryPointsToScenario(
      [
        {
          id: "p1",
          lat: -22.98,
          lng: -43.2,
          address: "Rua Sem Pista, 10",
          packageCount: 2,
          packages: [
            { id: "k1", tracking: "T1", rawData: row("Rua Sem Pista, 10", "HOME") },
            { id: "k2", tracking: "T2", rawData: row("Rua Sem Pista, 10, sala 2", "") },
          ],
        },
      ],
      "tipos"
    );
    const [first, second] = scenario.deliveries[0].packages;
    // Id do pacote = rastreio, como no app (TASK-BG-055).
    expect(first).toMatchObject({ id: "T1", addressRaw: "Rua Sem Pista, 10", locationType: "HOME" });
    expect(second).toMatchObject({ id: "T2", addressRaw: "Rua Sem Pista, 10, sala 2" });
    expect(second).not.toHaveProperty("locationType");
    expect(projectExecutableScenario(scenario).deliveries[0].packages).toHaveLength(2);
  });
  it("keeps configured order and groups out of the executable universe", () => {
    const payload = {
      schema: ROUTE_EXPORT_SCHEMA_V1,
      version: 1,
      manifestId: "isolated",
      routeName: "Reference",
      points: [
        { id: "a", lat: -22.95, lng: -43.19, address: "Casa", packageCount: 1, packages: [{ id: "pa" }] },
        { id: "b", lat: -22.96, lng: -43.2, address: "Loja", packageCount: 1, packages: [{ id: "pb" }] },
      ],
      route: { startPoint: { lat: -22.94, lng: -43.18 }, stops: [{ id: "human", order: 1, vehicleStop: { lat: -22.94, lng: -43.18 }, pointIds: ["b", "a"], reversed: true, radiusMeters: 80 }] },
    };
    const scenario = parseScenarioJson(JSON.stringify(payload)).scenario;
    const [casa, loja] = scenario.deliveries.map((delivery) => delivery.id);
    expect(scenario.deliveries.map((delivery) => delivery.notes)).toEqual(["Casa", "Loja"]);
    expect(scenario.importedOrder).toEqual([casa, loja]);
    expect(scenario.stops).toBeUndefined();
    expect(scenario.endpoints).toEqual({ start: { kind: "free" }, end: { kind: "free" } });
    expect(scenario.referenceRoute?.sequence).toEqual([loja, casa]);
    expect(scenario.importOrigin).toBe("configured-route");
    expect(scenario.referenceRoute?.sourceRoute?.stops[0]).toMatchObject({ reversed: true, radiusMeters: 80, pointIds: ["b", "a"] });
    expect(scenario.referenceRoute?.orderSource).toBe("points");
  });

  it("uses original rows independently of reference membership and preserves all packages", () => {
    const rows = [
      { Latitude: -22.95, Longitude: -43.19, "Destination Address": "Casa", "SPX TN": "pa" },
      { Latitude: -22.95, Longitude: -43.19, "Destination Address": "Casa", "SPX TN": "pa2" },
      { Latitude: -22.96, Longitude: -43.2, "Destination Address": "Loja", "SPX TN": "pb" },
    ];
    const payload = {
      schema: ROUTE_EXPORT_SCHEMA_V1,
      version: 1,
      manifestId: "rows",
      routeName: "Rows",
      rows,
      points: [{ id: "human_b", lat: -22.96, lng: -43.2, address: "Loja", packages: [{ id: "pb" }] }],
      route: { stops: [{ id: "s", order: 1, vehicleStop: { lat: -22.96, lng: -43.2 }, pointIds: ["human_b"] }] },
    };
    const imported = parseScenarioJson(JSON.stringify(payload)).scenario;
    expect(imported.deliveries.map((d) => d.packages.map((p) => p.id))).toEqual([["pa", "pa2"], ["pb"]]);
    expect(imported.referenceRoute?.sequence).toEqual([imported.deliveries[1].id]);
    expect(imported.referenceRoute?.coverage.unplannedDeliveryIds).toEqual([imported.deliveries[0].id]);
    expect(imported.referenceRoute?.coverage.isPartial).toBe(true);
    expect(imported.referenceRoute?.orderSource).toBe("rows");
    const changed = parseScenarioJson(JSON.stringify({ ...payload, route: { ...payload.route, stops: [] } })).scenario;
    expect(changed.deliveries).toEqual(imported.deliveries);
    expect(changed.importedOrder).toEqual(imported.importedOrder);
    expect(changed.endpoints).toEqual(imported.endpoints);
  });

  it("diagnoses unknown and repeated reference members without inventing deliveries", () => {
    const payload = {
      schema: ROUTE_EXPORT_SCHEMA_V1,
      version: 1,
      manifestId: "invalid",
      routeName: "Invalid",
      points: [{ id: "a", lat: -22.95, lng: -43.19, address: "Casa", packages: [{ id: "pa" }] }],
      route: { stops: [{ id: "s", order: 1, vehicleStop: { lat: -22.95, lng: -43.19 }, pointIds: ["a", "a", "missing"] }] },
    };
    const imported = parseScenarioJson(JSON.stringify(payload)).scenario;
    expect(imported.deliveries).toHaveLength(1);
    expect(imported.referenceRoute?.coverage.isComplete).toBe(false);
    expect(imported.referenceRoute?.coverage.plannedDeliveryCount).toBe(1);
    expect(imported.referenceRoute?.diagnostics).toHaveLength(2);
    expect(imported.referenceRoute?.sourceRoute?.stops[0].pointIds).toEqual(["a", "a", "missing"]);
    expect(() => parseScenarioJson(JSON.stringify({ ...payload, route: { stops: [{ ...payload.route.stops[0], vehicleStop: { lat: null, lng: -43.19 } }] } }))).toThrow();
  });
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
    expect(result.scenario.deliveries[0].pointId).toBe("addr:barata ribeiro|100");
    expect(result.scenario.deliveries[1].pointId).toBe("addr:atlantica|500");
    expect(result.scenario.importedOrder).toEqual(result.scenario.deliveries.map((delivery) => delivery.id));
    expect(result.scenario.deliveries[0].packages).toHaveLength(2);
  });

  it("importa pacote exportado do laboratório", () => {
    const labScenario = createIndividualScenario({
      id: "scen_lab_001",
      title: "Cenário Lab",
      deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "pkg_1" }], importedSequence: 1 }],
    });
    const labManifest = createLabRunManifest({
      runId: "run_lab_001",
      scenario: labScenario,
      roadGraphFingerprint: "graph_001",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_VEHICLE_DISTANCE,
      status: "completed",
      attempts: [],
    });

    const validJsonString = exportExperimentPackage(labManifest, labScenario);
    const result = parseScenarioJson(validJsonString);

    expect(result.formatDetected).toBe(LAB_EXPERIMENT_PACKAGE_FORMAT);
    expect(result.scenario.id).toBe("scen_lab_001");
  });

  it("pacote não contorna validação extraindo apenas scenario", () => {
    // Pacote adulterado com checksum forjado que viola a integridade
    const bypassedPkg = {
      format: LAB_EXPERIMENT_PACKAGE_FORMAT,
      exportedAt: "2026-09-20T01:00:00.000Z",
      checksum: "checksum_adulterado_invalido_12345",
      scenario: {
        id: "scen_bypass_001",
        revision: 1,
        title: "Cenário Bypass",
        importedAt: "2026-09-20T01:00:00.000Z",
        deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "pkg_1" }], importedSequence: 1 }],
        importedOrder: ["del_p1"],
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      },
      manifest: {
        runId: "run_bypass_001",
        createdAt: "2026-09-20T01:00:00.000Z",
        scenarioFingerprint: "hash",
        scenarioName: "Cenário Bypass",
        deliveryCount: 1,
        packageCount: 1,
        roadGraphFingerprint: "graph",
        endpoints: { start: { kind: "free" }, end: { kind: "free" } },
        formula: { id: "f1", name: "F1", costUnit: "meters", terms: [] },
        status: "completed",
        commonPreparationMs: 0,
        totalDurationMs: 1,
        attempts: [],
      },
    };

    // Não deve aceitar extrair o scenario ignorando o checksum: deve lançar erro
    expect(() => parseScenarioJson(JSON.stringify(bypassedPkg))).toThrow("Checksum inválido");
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
    // Ids dos endereços canônicos do app (TASK-BG-055), não os da coluna de ponto do arquivo.
    expect(result.scenario.deliveries[1].pointId).toMatch(/^addr/);
    expect(result.scenario.importedOrder).toEqual(result.scenario.deliveries.map((delivery) => delivery.id));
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
    expect(result.scenario.deliveries[2].pointId).toBe("addr:praia de botafogo|300");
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

  it("mantém pontos não planejados fora do roteiro exportado de referência", () => {
    // Romaneio com 5 pontos no universo, mas o operador planejou paradas apenas para 2 deles
    const exportedWithPartialStops = {
      schema: ROUTE_EXPORT_SCHEMA_V1,
      version: 1,
      exportedAt: "2026-09-24T18:00:00.000Z",
      manifestId: "man_parcial_123",
      routeName: "Rota Parcial",
      points: [
        { id: "pt_1", lat: -22.95, lng: -43.18, address: "Rua 1", packageCount: 1, packages: [{ id: "pkg_1" }] },
        { id: "pt_2", lat: -22.96, lng: -43.19, address: "Rua 2", packageCount: 1, packages: [{ id: "pkg_2" }] },
        { id: "pt_3", lat: -22.97, lng: -43.2, address: "Rua 3", packageCount: 1, packages: [{ id: "pkg_3" }] },
        { id: "pt_4", lat: -22.98, lng: -43.21, address: "Rua 4", packageCount: 1, packages: [{ id: "pkg_4" }] },
        { id: "pt_5", lat: -22.99, lng: -43.22, address: "Rua 5", packageCount: 1, packages: [{ id: "pkg_5" }] },
      ],
      route: {
        startPoint: { lat: -22.94, lng: -43.17 },
        stops: [
          {
            id: "stop_1",
            order: 1,
            vehicleStop: { lat: -22.95, lng: -43.18 },
            pointIds: ["pt_1"],
          },
          {
            id: "stop_2",
            order: 2,
            vehicleStop: { lat: -22.96, lng: -43.19 },
            pointIds: ["pt_2"],
          },
        ],
      },
    };

    const res = parseScenarioJson(JSON.stringify(exportedWithPartialStops));

    // Universo total conhecido de entregas permanece completo
    expect(res.scenario.deliveries).toHaveLength(5);

    // Referência do roteiro exportado mantém exatamente as 2 paradas planejadas
    expect(res.scenario.referenceRoute).toBeDefined();
    const ref = res.scenario.referenceRoute!;
    expect(ref.stops).toHaveLength(2);
    expect(ref.stops[0].id).toBe("stop_1");
    expect(ref.stops[1].id).toBe("stop_2");

    // Cobertura discrimina explicitamente os 2 planejados dos 3 não planejados
    const ids = res.scenario.deliveries.map((delivery) => delivery.id);
    expect(ref.coverage.plannedDeliveryIds).toEqual(ids.slice(0, 2));
    expect(ref.coverage.unplannedDeliveryIds).toEqual(ids.slice(2));
    expect(ref.coverage.universeDeliveryCount).toBe(5);
    expect(ref.coverage.plannedDeliveryCount).toBe(2);
    expect(ref.coverage.isComplete).toBe(false);
    expect(ref.coverage.isPartial).toBe(true);
    expect(ref.coverage.isEmpty).toBe(false);
  });

  it("preserva início na referência sem configurar extremos das receitas", () => {
    const exportedWithStart = {
      schema: ROUTE_EXPORT_SCHEMA_V1,
      version: 1,
      exportedAt: "2026-09-24T18:00:00.000Z",
      routeName: "Rota com Ponto de Partida",
      points: [{ id: "pt_A", lat: -22.95, lng: -43.18, address: "Rua A", packageCount: 1, packages: [{ id: "pkg_A" }] }],
      route: {
        startPoint: { lat: -22.91, lng: -43.15 },
        stops: [
          {
            id: "stop_A",
            order: 1,
            vehicleStop: { lat: -22.95, lng: -43.18 },
            pointIds: ["pt_A"],
          },
        ],
      },
    };

    const res = parseScenarioJson(JSON.stringify(exportedWithStart));

    // O ponto de partida é preservado na referência
    expect(res.scenario.referenceRoute?.startEndpoint).toBeDefined();
    expect(res.scenario.referenceRoute?.startEndpoint?.kind).toBe("externalCoordinate");
    expect(res.scenario.referenceRoute?.startEndpoint?.externalCoordinate).toEqual({ lat: -22.91, lng: -43.15 });

    // Executable endpoints remain neutral, independently of the human start.
    expect(res.scenario.endpoints.start.kind).toBe("free");
    expect(res.scenario.endpoints.start.externalCoordinate).toBeUndefined();
  });
});

describe("laboratorio sobre os enderecos canonicos do app (TASK-BG-055)", () => {
  // Romaneio sintetico: o 547 escrito de dois jeitos em dois pinos, o 444/437 num pino compartilhado, uma casa.
  const at = (north: number) => ({ lat: Number((-22.9841234 + north / 111_320).toFixed(7)), lng: -43.2012345 });
  let seq = 0;
  const row = (address: string, coord: { lat: number; lng: number }): RowData => ({
    [COLUMN_NAMES.DESTINATION_ADDRESS]: address,
    [COLUMN_NAMES.LATITUDE]: coord.lat,
    [COLUMN_NAMES.LONGITUDE]: coord.lng,
    [COLUMN_NAMES.SPX_TN]: `BRLAB${String(++seq).padStart(4, "0")}`,
    [COLUMN_NAMES.SEQUENCE]: seq,
  });
  const P547A = at(0);
  const P547B = at(5);
  const SHARED = at(40);
  const HOME = at(51);
  const PZ10 = at(90);
  const ROWS = [
    row("Rua Visconde Teste, 547, sala 1", P547A),
    row("Rua Visconde Teste 547 lj L, Lj L", P547B),
    row("Rua Barao Teste, 444, Loja 1", SHARED),
    row("Rua Barao Teste, 437, Sala 2", SHARED),
    row("Rua Barao Teste, 444, Apt 3", HOME),
    row("Rua Barao Teste, 444, Apt 4", HOME),
    row("Rua Zeta, 10", PZ10),
  ];
  const LEGACY = buildDeliveryPoints(ROWS);
  const legacyId = (coord: { lat: number; lng: number }) => LEGACY.find((p) => p.lat === coord.lat && p.lng === coord.lng)!.id;
  const APP = normalizeAddressImport(ROWS);
  const route = (stops: { id: string; order: number; pointIds: string[] }[], over: Partial<PlannedRoute> = {}): PlannedRoute => ({
    id: "route_ref",
    startPoint: at(-50),
    stops: stops.map((stop) => ({ ...stop, vehicleStop: at(20), radiusMeters: 30 })),
    config: DEFAULT_ROUTING_CONFIG,
    createdAt: "2026-07-06T08:00:00.000Z",
    ...over,
  });
  /** Endereco, pino e pacotes de cada entrega, para comparar com o app. */
  const universeOf = (deliveries: readonly { pointId: string; coordinate: { lat: number; lng: number }; packages: readonly { id: string }[] }[]) =>
    deliveries.map((delivery) => ({ id: delivery.pointId, pin: delivery.coordinate, packages: delivery.packages.map((pkg) => pkg.id) }));
  const APP_UNIVERSE = APP.addresses.filter((a) => a.pin).map((a) => ({ id: a.id, pin: a.pin, packages: a.occurrences.map((o) => o.packageId) }));

  it("imports the same canonical addresses from equivalent rows and exported routes", () => {
    const legacyRoute = route([{ id: "s1", order: 1, pointIds: [legacyId(P547A), legacyId(SHARED)] }]);
    const canonicalRoute = migrateAddressRoute(legacyRoute, APP).route;
    const withoutRows = JSON.parse(serializeRouteExport(createRouteExportPayload("m1", "A-1", legacyRoute, LEGACY, ROWS)));
    delete withoutRows.rows;
    delete withoutRows.routes;

    const sources = {
      linhas: parseScenarioJson(JSON.stringify(ROWS), "linhas.json"),
      antigoComRows: parseScenarioJson(serializeRouteExport(createRouteExportPayload("m1", "A-1", legacyRoute, LEGACY, ROWS))),
      antigoSoPackages: parseScenarioJson(JSON.stringify(withoutRows)),
      novo: parseScenarioJson(serializeRouteExport(createRouteExportPayload("m1", "A-1", canonicalRoute, APP.points, ROWS))),
    };
    for (const [source, { scenario }] of Object.entries(sources)) {
      expect(universeOf(scenario.deliveries), source).toEqual(APP_UNIVERSE);
    }
    // 547 (dois pinos) e 444/437 (um pino compartilhado): 4 enderecos, nao 5 pontos.
    expect(APP_UNIVERSE).toHaveLength(4);
  });

  it("keeps full reference coverage after canonical merging and reports emptied stops", () => {
    // O mesmo predio (547) em duas paradas: s2 so tinha o outro pino dele e fica vazia.
    const legacyRoute = route([
      { id: "s1", order: 1, pointIds: [legacyId(P547A), legacyId(PZ10)] },
      { id: "s2", order: 2, pointIds: [legacyId(P547B)] },
      { id: "s3", order: 3, pointIds: [legacyId(SHARED), legacyId(HOME)] },
    ]);
    const { scenario } = parseScenarioJson(serializeRouteExport(createRouteExportPayload("m1", "A-1", legacyRoute, LEGACY, ROWS)));
    const reference = scenario.referenceRoute!;
    const deliveryOf = (number: string) => scenario.deliveries.find((d) => d.pointId === APP.addresses.find((a) => a.number === number)!.id)!.id;

    expect(reference.stops.map((stop) => stop.id)).toEqual(["s1", "s3"]);
    expect(reference.stops[0].deliveryIds).toEqual(expect.arrayContaining([deliveryOf("547"), deliveryOf("10")]));
    expect(new Set(reference.stops[1].deliveryIds)).toEqual(new Set([deliveryOf("444"), deliveryOf("437")]));
    expect(reference.coverage).toMatchObject({ isComplete: true, isPartial: false, unplannedDeliveryIds: [] });
    // A juncao e um aviso, nao um problema de cobertura.
    expect(reference.diagnostics).toEqual([]);
    expect(reference.migrationWarnings).toHaveLength(2);
    // O retrato do roteiro humano continua como foi exportado.
    expect(reference.sourceRoute?.stops.map((stop) => stop.id)).toEqual(["s1", "s2", "s3"]);
  });
});
