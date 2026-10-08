/**
 * Malhas sinteticas com restricoes de conversao do OSM (TASK-BG-019), em metros (x = leste, y = norte)
 * perto de Ipanema. Cada uma tem um caminho curto que a restricao proibe e um contorno legal.
 */
import type { OsmElement } from "../../../../utils/routing/graph";

const LAT0 = -22.984;
const LNG0 = -43.2;
const M_PER_DEG_LAT = 111_320;
const M_PER_DEG_LNG = M_PER_DEG_LAT * Math.cos((LAT0 * Math.PI) / 180);

export type Pts = Record<number, [number, number]>;

export const way = (pts: Pts, id: number, nodes: number[], tags: Record<string, string> = {}): OsmElement => ({
  type: "way",
  id,
  nodes,
  geometry: nodes.map((n) => ({ lat: LAT0 + pts[n][1] / M_PER_DEG_LAT, lon: LNG0 + pts[n][0] / M_PER_DEG_LNG })),
  tags: { highway: "residential", ...tags },
});

export const restriction = (id: number, tags: Record<string, string>, from: number, via: { type: "node" | "way"; ref: number }, to: number): OsmElement => ({
  type: "relation",
  id,
  tags: { type: "restriction", ...tags },
  members: [
    { type: "way", ref: from, role: "from" },
    { type: via.type, ref: via.ref, role: "via" },
    { type: "way", ref: to, role: "to" },
  ],
});

/**
 * Cruzamento X (2). Chega-se de S (1) pelo sul, via 10. A oeste, G (3) pela via 20 (curto, conversao a
 * esquerda). Contorno: em frente pela via 30 ate Y (4), oeste ate Z (5) e sul ate G pela via 40.
 */
export const CROSSING_PTS: Pts = { 1: [0, -100], 2: [0, 0], 3: [-100, 0], 4: [0, 100], 5: [-100, 100] };
export const CROSSING_WAYS: OsmElement[] = [way(CROSSING_PTS, 10, [1, 2]), way(CROSSING_PTS, 20, [2, 3]), way(CROSSING_PTS, 30, [2, 4]), way(CROSSING_PTS, 40, [4, 5, 3])];

/**
 * Avenida de pista dupla: norte 1 -> 2 -> 3 (via 100), sul 6 -> 5 -> 4 (via 200), canteiro 2 -> 5 (via
 * 300, 10 m a oeste) e contorno da quadra 3 -> 7 -> 6 (via 400). Retorno pelo canteiro: 1, 2, 5, 4.
 */
export const MEDIAN_PTS: Pts = { 1: [0, -100], 2: [0, 0], 3: [0, 100], 4: [-10, -100], 5: [-10, 0], 6: [-10, 100], 7: [-5, 140] };
export const MEDIAN_WAYS: OsmElement[] = [
  way(MEDIAN_PTS, 100, [1, 2, 3], { oneway: "yes", highway: "primary" }),
  way(MEDIAN_PTS, 200, [6, 5, 4], { oneway: "yes", highway: "primary" }),
  way(MEDIAN_PTS, 300, [2, 5], { oneway: "yes", highway: "primary_link" }),
  way(MEDIAN_PTS, 400, [3, 7, 6], { oneway: "yes", highway: "secondary" }),
];
