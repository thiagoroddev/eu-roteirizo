/**
 * node/localGraph.ts - Malha OSM local do laboratorio, sem Overpass (TASK-BG-088).
 *
 * Le um extrato do OSM no disco (`osmExtract.py`, com pyosmium) e grava a malha da area de um romaneio no
 * formato que o laboratorio ja carrega (`eu-roteirizo/routing-graph-snapshot/v1`, TASK-BG-089), com os
 * semaforos do A* por tempo. A malha sai do mesmo `buildGraph` e da mesma lista de vias da consulta da
 * Overpass, e a area e a da tela: as entregas com 600 m de margem. So os dados mudam: a data e a do extrato.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildGraph, type OsmElement } from "../../../src/utils/routing/graph";
import { NAVIGABLE_HIGHWAYS, bboxFromPoints, type BBox } from "../../../src/utils/routing/osm";
import { toGraphSnapshot, type GraphSnapshotFile } from "../browser/graphSnapshot";
import { parseRawSpreadsheet, parseScenarioJson } from "../browser/scenarioImport";

/** Margem da area, a mesma da tela ao baixar a malha da Overpass (LaboratoryPage). */
export const LOCAL_GRAPH_MARGIN_METERS = 600;

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "osmExtract.py");

const USAGE =
  "npm run lab:malha-local -- --pbf <extrato.osm.pbf> (--romaneio <arquivo.xlsx|.json> | --bbox sul,oeste,norte,leste) [--margem 600] --saida <malha.json> [--python <exe>]\n" +
  "npm run lab:malha-local -- recortar --pbf <extrato grande> --bbox sul,oeste,norte,leste --saida <recorte.osm.pbf> [--python <exe>]\n" +
  "Python: --python ou ROUTING_LAB_PYTHON, com pyosmium (osmium==4.3.1). Codigo 0 = malha gravada; 2 = entrada invalida, area fora do extrato ou falha do Python.";

/** O que `osmExtract.py extrair` devolve. */
export interface LocalExtract {
  readonly source: { readonly file: string; readonly sha256: string; readonly bbox: readonly [number, number, number, number] | null };
  readonly elements: readonly OsmElement[];
  readonly trafficSignals: readonly number[];
}

export interface LocalGraphSummary {
  readonly nodes: number;
  readonly edges: number;
  readonly turnRestrictions: number;
  readonly trafficSignals: number;
  readonly bbox: BBox;
}

/** Malha e arquivo a partir do extrato: puro, para testar sem Python. */
export function snapshotFromExtract(extract: LocalExtract, bbox: BBox, capturedAt: Date = new Date()): { snapshot: GraphSnapshotFile; summary: LocalGraphSummary } {
  const graph = buildGraph([...extract.elements]);
  const fileName = extract.source.file.split(/[\\/]/).pop() ?? extract.source.file;
  const snapshot = toGraphSnapshot(
    graph,
    { routingEngine: "local-time", trafficSignals: { source: `osm-local:${fileName}@${extract.source.sha256.slice(0, 12)}`, ids: [...extract.trafficSignals] } },
    capturedAt
  );
  const restrictions = graph.turnRestrictions ? graph.turnRestrictions.byNode.size + graph.turnRestrictions.byViaWay.size : 0;
  return {
    snapshot,
    summary: {
      nodes: graph.coords.size,
      edges: [...graph.adj.values()].reduce((sum, list) => sum + list.length, 0),
      turnRestrictions: restrictions,
      trafficSignals: extract.trafficSignals.length,
      bbox,
    },
  };
}

/** A area esta inteira dentro do extrato? Sem area no cabecalho, nao da para saber e segue. */
export function bboxInsideExtract(bbox: BBox, extractBbox: readonly [number, number, number, number] | null): boolean {
  if (!extractBbox) return true;
  const [south, west, north, east] = extractBbox;
  return bbox.south >= south && bbox.west >= west && bbox.north <= north && bbox.east <= east;
}

const parseBbox = (text: string): BBox => {
  const [south, west, north, east] = text.split(",").map(Number);
  if (![south, west, north, east].every(Number.isFinite) || !(south < north && west < east)) throw new Error(`--bbox invalido: "${text}" (use sul,oeste,norte,leste)`);
  return { south, west, north, east };
};

const romaneioBbox = (path: string, marginMeters: number): BBox => {
  const imported = extname(path).toLowerCase() === ".json" ? parseScenarioJson(readFileSync(path, "utf8"), path) : parseRawSpreadsheet(readFileSync(path), path);
  const bbox = bboxFromPoints(
    imported.scenario.deliveries.map((d) => ({ lat: d.coordinate.lat, lng: d.coordinate.lng })),
    marginMeters
  );
  if (!bbox) throw new Error(`O romaneio "${path}" nao tem entregas com coordenadas.`);
  return bbox;
};

const runPython = (python: string, args: readonly string[]): string => {
  const result = spawnSync(python, [SCRIPT, ...args], { encoding: "utf8", maxBuffer: 1024 * 1024 * 1024 });
  if (result.error) throw new Error(`Python nao iniciou (${python}): ${result.error.message}. Use --python ou ROUTING_LAB_PYTHON com pyosmium (osmium==4.3.1).`);
  if (result.status !== 0) throw new Error((result.stderr || `osmExtract.py saiu com codigo ${result.status}`).trim());
  return result.stdout;
};

const optionsOf = (argv: readonly string[]): Map<string, string> => {
  const options = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i];
    if (!name.startsWith("--")) continue;
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) throw new Error(`${name} sem valor.`);
    options.set(name.slice(2), value);
    i++;
  }
  return options;
};

export function localGraphCli(argv: readonly string[]): { exitCode: number; help?: string; error?: string; summary?: LocalGraphSummary; output?: string; cut?: unknown } {
  if (argv.length === 0 || argv.includes("--help")) return { exitCode: argv.length === 0 ? 2 : 0, help: USAGE };
  try {
    const recortar = argv[0] === "recortar";
    const options = optionsOf(recortar ? argv.slice(1) : argv);
    const pbf = options.get("pbf");
    const output = options.get("saida");
    if (!pbf || !existsSync(pbf)) throw new Error(`--pbf ausente ou inexistente: ${pbf ?? "(vazio)"}`);
    if (!output) throw new Error("--saida e obrigatorio.");
    const python = options.get("python") ?? process.env.ROUTING_LAB_PYTHON ?? "python3";

    if (recortar) {
      const bbox = options.get("bbox");
      if (!bbox) throw new Error("recortar exige --bbox.");
      parseBbox(bbox);
      mkdirSync(dirname(resolve(output)), { recursive: true });
      const cut = JSON.parse(runPython(python, ["recortar", "--pbf", pbf, `--bbox=${bbox}`, "--saida", output]));
      return { exitCode: 0, output, cut };
    }

    const romaneio = options.get("romaneio");
    const bboxText = options.get("bbox");
    if (Boolean(romaneio) === Boolean(bboxText)) throw new Error("Informe --romaneio ou --bbox (um dos dois).");
    const margin = options.has("margem") ? Number(options.get("margem")) : LOCAL_GRAPH_MARGIN_METERS;
    if (!Number.isFinite(margin) || margin < 0) throw new Error("--margem deve ser um numero de metros >= 0.");
    const bbox = romaneio ? romaneioBbox(romaneio, margin) : parseBbox(bboxText!);
    const area = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
    const extract = JSON.parse(runPython(python, ["extrair", "--pbf", pbf, `--bbox=${area}`, "--highways", NAVIGABLE_HIGHWAYS])) as LocalExtract;
    if (!bboxInsideExtract(bbox, extract.source.bbox)) {
      throw new Error(`A area ${area} sai do extrato (${extract.source.bbox?.join(",")}): a malha ficaria cortada. Use um extrato maior.`);
    }
    const { snapshot, summary } = snapshotFromExtract(extract, bbox);
    if (summary.nodes === 0) throw new Error(`Nenhuma via de carro na area ${area}.`);
    mkdirSync(dirname(resolve(output)), { recursive: true });
    writeFileSync(output, JSON.stringify(snapshot));
    return { exitCode: 0, output, summary };
  } catch (error) {
    return { exitCode: 2, error: error instanceof Error ? error.message : String(error) };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = localGraphCli(process.argv.slice(2));
  console.log(result.help ?? JSON.stringify(result, null, 2));
  process.exitCode = result.exitCode;
}
