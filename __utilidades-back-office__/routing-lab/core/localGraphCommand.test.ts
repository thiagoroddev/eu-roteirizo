import { describe, expect, it } from "vitest";
import { buildLocalGraphCliCommand, DEFAULT_LOCAL_GRAPH_PBF, DEFAULT_LOCAL_GRAPH_PYTHON } from "./localGraphCommand";
import type { Scenario } from "./types";

const makeScenario = (partial: Partial<Scenario> = {}): Scenario => ({
  id: "scen-test",
  revision: 1,
  title: "Cenário de Teste",
  importedAt: "2026-10-21T18:00:00Z",
  deliveries: [],
  importedOrder: [],
  endpoints: {
    start: { kind: "free" },
    end: { kind: "free" },
  },
  ...partial,
});

describe("buildLocalGraphCliCommand", () => {
  it("retorna comando com --romaneio quando scenario tem sourceFileName (.xlsx)", () => {
    const scenario = makeScenario({
      sourceFileName: "19-11-2025.xlsx",
    });

    const command = buildLocalGraphCliCommand(scenario);
    expect(command).toBe(
      `npm run lab:malha-local -- --pbf ${DEFAULT_LOCAL_GRAPH_PBF} --romaneio ./__utilidades-back-office__/romaneios/19-11-2025.xlsx --saida ./__utilidades-back-office__/valhalla/.local/malha-romaneio-19-11-2025.json --python ${DEFAULT_LOCAL_GRAPH_PYTHON}`
    );
  });

  it("retorna comando com --romaneio quando sourceFileName está em referenceRoute (.json)", () => {
    const scenario = makeScenario({
      referenceRoute: {
        routeName: "Minha rota",
        stops: [],
        sequence: [],
        coverage: { plannedDeliveryIds: [], unplannedDeliveryIds: [], isComplete: true, isPartial: false, isEmpty: false, universeDeliveryCount: 0, plannedDeliveryCount: 0, unknownUniverse: false },
        sourceFileName: "06-07-2026.json",
      },
    });

    const command = buildLocalGraphCliCommand(scenario);
    expect(command).toBe(
      `npm run lab:malha-local -- --pbf ${DEFAULT_LOCAL_GRAPH_PBF} --romaneio ./__utilidades-back-office__/romaneios/06-07-2026.json --saida ./__utilidades-back-office__/valhalla/.local/malha-romaneio-06-07-2026.json --python ${DEFAULT_LOCAL_GRAPH_PYTHON}`
    );
  });

  it("remove diretórios do sourceFileName se vier com caminho relativo ou absoluto", () => {
    const scenario = makeScenario({
      sourceFileName: "/home/user/uploads/19-11-2025.xlsx",
    });

    const command = buildLocalGraphCliCommand(scenario);
    expect(command).toContain("--romaneio ./__utilidades-back-office__/romaneios/19-11-2025.xlsx");
    expect(command).toContain("--saida ./__utilidades-back-office__/valhalla/.local/malha-romaneio-19-11-2025.json");
  });

  it("retorna comando com --bbox quando não há sourceFileName, calculando bbox das entregas", () => {
    const scenario = makeScenario({
      deliveries: [
        {
          id: "del_1",
          pointId: "p1",
          coordinate: { lat: -22.9822, lng: -43.2069 },
          roadProjection: { position: { lat: -22.9822, lng: -43.2069 } },
          estimatedAccessMeters: 0,
          packages: [],
          importedSequence: 1,
        },
        {
          id: "del_2",
          pointId: "p2",
          coordinate: { lat: -22.9845, lng: -43.2071 },
          roadProjection: { position: { lat: -22.9845, lng: -43.2071 } },
          estimatedAccessMeters: 0,
          packages: [],
          importedSequence: 2,
        },
      ],
    });

    const command = buildLocalGraphCliCommand(scenario);
    expect(command).toContain("npm run lab:malha-local -- --pbf");
    expect(command).toContain("--bbox ");
    expect(command).toContain("--saida ./__utilidades-back-office__/valhalla/.local/malha-recorte.json");
  });

  it("permite customizar opções de PBF e Python", () => {
    const scenario = makeScenario({
      sourceFileName: "teste.xlsx",
    });

    const command = buildLocalGraphCliCommand(scenario, {
      pbfPath: "./custom.osm.pbf",
      pythonPath: "python3",
    });

    expect(command).toBe(
      "npm run lab:malha-local -- --pbf ./custom.osm.pbf --romaneio ./__utilidades-back-office__/romaneios/teste.xlsx --saida ./__utilidades-back-office__/valhalla/.local/malha-romaneio-teste.json --python python3"
    );
  });

  it("retorna null quando scenario é nulo ou vazio sem entregas nem arquivo", () => {
    expect(buildLocalGraphCliCommand(null)).toBeNull();
    expect(buildLocalGraphCliCommand(undefined)).toBeNull();
    expect(buildLocalGraphCliCommand(makeScenario())).toBeNull();
  });
});
