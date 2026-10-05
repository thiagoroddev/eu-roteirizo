/**
 * Esquina para a caminhada pela frente do endereco (TASK-BG-050).
 *
 * A rua do endereco corre de oeste a leste; a transversal cruza no no 11, a ~10 m a oeste do pino.
 * O pino fica a ~17 m da rua do endereco e a ~10 m da transversal: a rua mais proxima e a
 * transversal, mas a frente do endereco (regra da parada do veiculo, RN-23) e na rua do endereco.
 *
 *                     31 (lat -22.98000)
 *                      |  Rua Farme de Amoedo
 *                      |   📍 pino (-22.98040, -43.20000)
 *   10 ───────────── 11 ───────────── 12   Rua Visconde de Piraja (lat -22.98055)
 *   lng -43.201        |  lng -43.2001     lng -43.199
 *                     30 (lat -22.98100)
 */

import type { OsmElement } from "../../../../utils/routing/graph";
import { buildGraph } from "../../../../utils/routing/graph";

export const ADDRESS_LAT = -22.98055;
export const CROSS_LNG = -43.2001;

const way = (nodes: number[], geometry: { lat: number; lon: number }[], tags: Record<string, string>): OsmElement => ({ type: "way", nodes, geometry, tags });

export const cornerGraph = buildGraph([
  way(
    [10, 11, 12],
    [
      { lat: ADDRESS_LAT, lon: -43.201 },
      { lat: ADDRESS_LAT, lon: CROSS_LNG },
      { lat: ADDRESS_LAT, lon: -43.199 },
    ],
    { highway: "residential", name: "Rua Visconde de Pirajá" }
  ),
  way(
    [30, 11, 31],
    [
      { lat: -22.981, lon: CROSS_LNG },
      { lat: ADDRESS_LAT, lon: CROSS_LNG },
      { lat: -22.98, lon: CROSS_LNG },
    ],
    { highway: "residential", name: "Rua Farme de Amoedo" }
  ),
]);
