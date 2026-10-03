/**
 * core/__fixtures__/blockGraph.ts - Quarteirão sintético para testes de âncora na malha (TASK-BG-035).
 *
 * A rua nomeada corre de oeste a leste em y=0, de x=0 a x=800 m, com nós a cada 100 m. Dois acessos
 * de serviço sem nome entram nos lotes em x=100 e x=600, até y=40. Um pino em (100, 30) tem o acesso
 * como aresta MAIS PRÓXIMA, mas o acesso não é endereço de ninguém: a âncora do app fica na rua
 * nomeada, em (100, 0) (RN-23, TASK-BG-016).
 */

import type { Edge, NodeId, RoadGraph } from "../../../../src/utils/routing/graph";
import { haversine } from "../../../../src/utils/routing/geo";
import type { Coordinate } from "../types";

export const BLOCK_STREET_NAME = "Rua Visconde de Pirajá";

const BASE = { lat: -22.984, lng: -43.205 };
const METERS_PER_DEG_LAT = (6371000 * Math.PI) / 180;

/** Ponto a `x` metros a leste e `y` metros ao norte da base do quarteirão. */
export const at = (x: number, y: number): Coordinate => ({
  lat: BASE.lat + y / METERS_PER_DEG_LAT,
  lng: BASE.lng + x / (METERS_PER_DEG_LAT * Math.cos((BASE.lat * Math.PI) / 180)),
});

export const blockGraph = (): RoadGraph => {
  const coords = new Map<NodeId, Coordinate>();
  const adj = new Map<NodeId, Edge[]>();
  const add = (from: NodeId, to: NodeId, wayName: string, highway: string): void => {
    const edges = adj.get(from) ?? [];
    edges.push({ to, weight: haversine(coords.get(from)!, coords.get(to)!), wayName, highway });
    adj.set(from, edges);
  };
  const twoWay = (a: NodeId, b: NodeId, wayName: string, highway: string): void => {
    add(a, b, wayName, highway);
    add(b, a, wayName, highway);
  };

  for (let x = 0; x <= 800; x += 100) coords.set(`R${x}`, at(x, 0));
  for (let x = 0; x < 800; x += 100) twoWay(`R${x}`, `R${x + 100}`, BLOCK_STREET_NAME, "secondary");

  for (const x of [100, 600]) {
    coords.set(`S${x}`, at(x, 40));
    twoWay(`R${x}`, `S${x}`, "service", "service");
  }

  return { coords, adj };
};
