/**
 * core/localGraphCommand.ts - Gerador do comando CLI para extração de malha local OSM (TASK-RF-112).
 *
 * Constrói o comando do terminal para executar `npm run lab:malha-local` a partir do romaneio ativo
 * ou da bounding box das entregas com margem de 600m, permitindo ao operador copiar com um clique
 * quando a Overpass pública estiver indisponível (HTTP 502) ou em modo sintético.
 */

import { bboxFromPoints } from "../../../src/utils/routing/osm";
import type { Scenario } from "./types";

export interface LocalGraphCommandOptions {
  readonly pbfPath?: string;
  readonly pythonPath?: string;
  readonly marginMeters?: number;
}

export const DEFAULT_LOCAL_GRAPH_PBF = "./__utilidades-back-office__/valhalla/.local/rio-municipio.osm.pbf";
export const DEFAULT_LOCAL_GRAPH_PYTHON = "/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/.venv-ortools/bin/python";
export const DEFAULT_LOCAL_GRAPH_MARGIN_METERS = 600;

/**
 * Constrói o comando CLI pronto para copiar e colar no terminal.
 * Retorna null se não houver cenário ou se não houver nem arquivo nem coordenadas de entregas.
 */
export function buildLocalGraphCliCommand(scenario: Scenario | null | undefined, options?: LocalGraphCommandOptions): string | null {
  if (!scenario) return null;

  const pbf = options?.pbfPath ?? DEFAULT_LOCAL_GRAPH_PBF;
  const python = options?.pythonPath ?? DEFAULT_LOCAL_GRAPH_PYTHON;
  const rawFileName = scenario.sourceFileName || scenario.referenceRoute?.sourceFileName;

  if (rawFileName) {
    const cleanFileName = rawFileName.replace(/^.*[\\/]/, "");
    const baseName = cleanFileName.replace(/\.[^.]+$/, "");
    const romaneioPath = `./__utilidades-back-office__/romaneios/${cleanFileName}`;
    const saidaPath = `./__utilidades-back-office__/valhalla/.local/malha-romaneio-${baseName}.json`;
    return `npm run lab:malha-local -- --pbf ${pbf} --romaneio ${romaneioPath} --saida ${saidaPath} --python ${python}`;
  }

  const coords = (scenario.deliveries ?? []).map((d) => d.coordinate).filter((c) => c && Number.isFinite(c.lat) && Number.isFinite(c.lng));

  if (coords.length === 0) return null;

  const bbox = bboxFromPoints(coords, options?.marginMeters ?? DEFAULT_LOCAL_GRAPH_MARGIN_METERS);
  if (!bbox) return null;

  const bboxArg = `${bbox.south.toFixed(6)},${bbox.west.toFixed(6)},${bbox.north.toFixed(6)},${bbox.east.toFixed(6)}`;
  const saidaPath = `./__utilidades-back-office__/valhalla/.local/malha-recorte.json`;
  return `npm run lab:malha-local -- --pbf ${pbf} --bbox ${bboxArg} --saida ${saidaPath} --python ${python}`;
}
