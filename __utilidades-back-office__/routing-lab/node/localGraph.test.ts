import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { OsmElement } from "../../../src/utils/routing/graph";
import { parseGraphSnapshot } from "../browser/graphSnapshot";
import { bboxInsideExtract, LOCAL_GRAPH_MARGIN_METERS, localGraphCli, snapshotFromExtract, type LocalExtract } from "./localGraph";

/**
 * Malha OSM local (TASK-BG-088). A parte pura recebe os elementos que o `osmExtract.py` devolve; a
 * integracao roda o script no extrato minimo, com o Python de ROUTING_LAB_PYTHON (pyosmium). Sem ele, a
 * integracao falha com o diagnostico: nunca passa em silencio.
 */
const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "__fixtures__", "extrato-minimo.osm");
const AREA = "-22.990,-43.205,-22.980,-43.195";
const BBOX = { south: -22.99, west: -43.205, north: -22.98, east: -43.195 };

const way = (id: number, nodes: [number, number, number][], tags: Record<string, string>): OsmElement => ({
  type: "way",
  id,
  nodes: nodes.map(([n]) => n),
  geometry: nodes.map(([, lat, lon]) => ({ lat, lon })),
  tags,
});

const EXTRACT: LocalExtract = {
  source: { file: "/discos/rio.osm.pbf", sha256: "a".repeat(64), bbox: [-23, -43.3, -22.9, -43] },
  elements: [
    way(
      10,
      [
        [1, -22.985, -43.204],
        [2, -22.985, -43.2],
        [3, -22.985, -43.196],
      ],
      { highway: "residential" }
    ),
    way(
      20,
      [
        [3, -22.985, -43.196],
        [4, -22.982, -43.196],
      ],
      { highway: "primary", oneway: "yes" }
    ),
    way(
      30,
      [
        [2, -22.985, -43.2],
        [5, -22.988, -43.2],
      ],
      { highway: "residential" }
    ),
    {
      type: "relation",
      id: 100,
      tags: { type: "restriction", restriction: "no_left_turn" },
      members: [
        { type: "way", ref: 10, role: "from" },
        { type: "node", ref: 2, role: "via" },
        { type: "way", ref: 30, role: "to" },
      ],
    },
  ],
  trafficSignals: [3, 6],
};

describe("node/localGraph.ts - malha OSM local sem Overpass (TASK-BG-088)", () => {
  it("monta a malha com mao unica, restricao e semaforos no formato que o laboratorio carrega", () => {
    const { snapshot, summary } = snapshotFromExtract(EXTRACT, BBOX, new Date("2026-10-17T00:00:00Z"));
    const parsed = parseGraphSnapshot(JSON.stringify(snapshot));

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.fingerprintMatches).toBe(true);
    const to = (from: number) => (parsed.graph.adj.get(from) ?? []).map((e) => e.to);
    expect(to(3)).toContain(4);
    expect(to(4)).not.toContain(3); // mao unica
    expect(parsed.graph.turnRestrictions?.byNode.get(2)).toBeDefined();
    expect(parsed.trafficSignalIds).toEqual([3, 6]);
    expect(snapshot.profile.routingEngine).toBe("local-time");
    expect(snapshot.profile.trafficSignals?.source).toBe("osm-local:rio.osm.pbf@aaaaaaaaaaaa");
    expect(summary).toMatchObject({ nodes: 5, turnRestrictions: 1, trafficSignals: 2 });
  });

  it("recusa area que sai do extrato", () => {
    expect(bboxInsideExtract(BBOX, [-23, -43.3, -22.9, -43])).toBe(true);
    expect(bboxInsideExtract({ ...BBOX, west: -43.5 }, [-23, -43.3, -22.9, -43])).toBe(false);
    expect(bboxInsideExtract(BBOX, null)).toBe(true);
  });

  it("le o extrato com o pyosmium e grava a malha da area (integracao)", () => {
    const dir = mkdtempSync(join(tmpdir(), "malha-local-"));
    try {
      const output = join(dir, "malha.json");
      const result = localGraphCli(["--pbf", FIXTURE, "--bbox", AREA, "--saida", output]);
      expect(result.error).toBeUndefined();
      expect(result.exitCode).toBe(0);

      const parsed = parseGraphSnapshot(readFileSync(output, "utf8"));
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) return;
      const nodes = [...parsed.graph.coords.keys()];
      // Vias de carro da area e a que a atravessa sem no dentro (60); a calcada (40) e a via distante (50) ficam fora.
      expect(nodes).toEqual(expect.arrayContaining([1, 2, 3, 4, 5, 11, 12]));
      expect(nodes).not.toContain(6);
      expect(nodes).not.toContain(7);
      expect((parsed.graph.adj.get(4) ?? []).map((e) => e.to)).not.toContain(3);
      expect(parsed.graph.turnRestrictions?.byNode.get(2)).toBeDefined();
      // Semaforos da area, inclusive o da travessia; o de fora (9) nao.
      expect(parsed.trafficSignalIds).toEqual([3, 6]);
      expect(result.summary).toMatchObject({ trafficSignals: 2, turnRestrictions: 1 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("calcula a area pelas entregas do romaneio com a margem da tela", () => {
    const dir = mkdtempSync(join(tmpdir(), "malha-local-"));
    try {
      const romaneio = join(dir, "romaneio.json");
      writeFileSync(
        romaneio,
        JSON.stringify([
          { lat: -22.985, lng: -43.2, endereco: "Rua Um, 1" },
          { lat: -22.986, lng: -43.199, endereco: "Rua Tres, 2" },
        ])
      );
      const result = localGraphCli(["--pbf", FIXTURE, "--romaneio", romaneio, "--saida", join(dir, "malha.json")]);
      expect(result.error).toBeUndefined();
      expect(result.summary!.bbox.south).toBeLessThan(-22.986 - LOCAL_GRAPH_MARGIN_METERS / 120_000);
      expect(result.summary!.bbox.north).toBeGreaterThan(-22.985 + LOCAL_GRAPH_MARGIN_METERS / 120_000);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("recorta uma area do extrato e grava a area ao lado; a extracao recusa o que sai dela (integracao)", () => {
    const dir = mkdtempSync(join(tmpdir(), "malha-local-"));
    try {
      const cut = join(dir, "recorte.osm.pbf");
      const result = localGraphCli(["recortar", "--pbf", FIXTURE, "--bbox", AREA, "--saida", cut]);
      expect(result.error).toBeUndefined();
      expect(result.cut).toEqual({ vias: 4, restricoes: 1, semaforos: 2 });
      expect(JSON.parse(readFileSync(`${cut}.area.json`, "utf8")).bbox).toEqual([-22.99, -43.205, -22.98, -43.195]);

      const inside = localGraphCli(["--pbf", cut, "--bbox", "-22.988,-43.203,-22.982,-43.197", "--saida", join(dir, "malha.json")]);
      expect(inside.exitCode).toBe(0);
      const outside = localGraphCli(["--pbf", cut, "--bbox", "-22.995,-43.203,-22.982,-43.197", "--saida", join(dir, "fora.json")]);
      expect(outside).toMatchObject({ exitCode: 2, error: expect.stringContaining("sai do extrato") });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("entrada invalida sai com codigo 2 e a mensagem", () => {
    expect(localGraphCli(["--pbf", FIXTURE, "--saida", "x.json"])).toMatchObject({ exitCode: 2, error: expect.stringContaining("--romaneio ou --bbox") });
    expect(localGraphCli(["--pbf", "/nao/existe.pbf", "--bbox", AREA, "--saida", "x.json"])).toMatchObject({ exitCode: 2, error: expect.stringContaining("--pbf") });
    expect(localGraphCli(["--pbf", FIXTURE, "--bbox", "-43,-22,-44,-21", "--saida", "x.json"])).toMatchObject({ exitCode: 2, error: expect.stringContaining("--bbox invalido") });
  });
});
