/**
 * browser/graphSnapshot.ts - Malha viária da rodada em arquivo (TASK-BG-089).
 *
 * Formato `eu-roteirizo/routing-graph-snapshot/v1`: os `Map` da malha viram listas de pares, e o perfil
 * leva o que a rodada usou junto com ela (motor, premissas, custos de tempo e semáforos). Salvar e
 * carregar o arquivo permite calcular sem a Overpass.
 */

import type { LatLng } from "../../../src/types/routing";
import type { Edge, NodeId, NodeTurnRule, RoadGraph, WayTurnRule } from "../../../src/utils/routing/graph";
import { haversine } from "../../../src/utils/routing/geo";
import { computeRoadGraphFingerprint } from "../core/manifest";

export const GRAPH_SNAPSHOT_FORMAT = "eu-roteirizo/routing-graph-snapshot/v1";

export interface GraphSnapshotProfile {
  readonly routingEngine?: string;
  readonly assumptions?: unknown;
  readonly timeCosts?: unknown;
  readonly trafficSignals?: { readonly source: string; readonly ids: readonly number[] };
}

export interface GraphSnapshotFile {
  readonly format: typeof GRAPH_SNAPSHOT_FORMAT;
  readonly capturedAt: string;
  readonly roadGraphFingerprint: string;
  readonly coords: readonly (readonly [NodeId, LatLng])[];
  readonly adj: readonly (readonly [NodeId, readonly Edge[]])[];
  readonly turnRestrictions?: {
    readonly byNode: readonly (readonly [NodeId, readonly NodeTurnRule[]])[];
    readonly byViaWay: readonly (readonly [number, readonly WayTurnRule[]])[];
  };
  readonly profile: GraphSnapshotProfile;
}

export type ParsedGraphSnapshot =
  | {
      readonly ok: true;
      readonly graph: RoadGraph;
      /** Impressão digital calculada da malha lida. */
      readonly fingerprint: string;
      /** A gravada no arquivo; difere da calculada quando o arquivo foi editado ou veio de outra versão. */
      readonly recordedFingerprint: string | null;
      readonly fingerprintMatches: boolean;
      readonly trafficSignalIds: number[] | null;
      readonly capturedAt: string | null;
      readonly profile: GraphSnapshotProfile;
    }
  | { readonly ok: false; readonly error: string };

export const toGraphSnapshot = (graph: RoadGraph, profile: GraphSnapshotProfile, capturedAt: Date = new Date()): GraphSnapshotFile => ({
  format: GRAPH_SNAPSHOT_FORMAT,
  capturedAt: capturedAt.toISOString(),
  roadGraphFingerprint: computeRoadGraphFingerprint(graph),
  coords: [...graph.coords.entries()],
  adj: [...graph.adj.entries()],
  ...(graph.turnRestrictions ? { turnRestrictions: { byNode: [...graph.turnRestrictions.byNode.entries()], byViaWay: [...graph.turnRestrictions.byViaWay.entries()] } } : {}),
  profile,
});

const isNodeId = (value: unknown): value is NodeId => typeof value === "number" || typeof value === "string";
const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isPairList = (value: unknown): value is [unknown, unknown][] => Array.isArray(value) && value.every((pair) => Array.isArray(pair) && pair.length === 2);

const fail = (error: string): ParsedGraphSnapshot => ({ ok: false, error });

export const parseGraphSnapshot = (text: string): ParsedGraphSnapshot => {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail("O arquivo não é um JSON válido.");
  }
  if (!raw || typeof raw !== "object") return fail("O arquivo não contém uma malha.");
  const file = raw as Record<string, unknown>;
  if (file.format !== GRAPH_SNAPSHOT_FORMAT) return fail(`Formato não reconhecido: esperado ${GRAPH_SNAPSHOT_FORMAT}.`);
  if (!isPairList(file.coords) || !isPairList(file.adj)) return fail("A malha precisa das listas coords e adj.");
  if (file.coords.length === 0) return fail("A malha do arquivo não tem nós.");

  const coords = new Map<NodeId, LatLng>();
  for (const [id, coord] of file.coords) {
    const point = coord as Partial<LatLng> | null;
    if (!isNodeId(id) || !point || !isFiniteNumber(point.lat) || !isFiniteNumber(point.lng)) return fail(`Nó com coordenada inválida: ${String(id)}.`);
    coords.set(id, { lat: point.lat, lng: point.lng });
  }
  const adj = new Map<NodeId, Edge[]>();
  for (const [id, edges] of file.adj) {
    if (!isNodeId(id) || !coords.has(id) || !Array.isArray(edges)) return fail(`Lista de arestas inválida no nó ${String(id)}.`);
    for (const edge of edges as Partial<Edge>[]) {
      if (!edge || !isNodeId(edge.to) || !coords.has(edge.to) || !isFiniteNumber(edge.weight)) return fail(`Aresta inválida saindo do nó ${String(id)}.`);
    }
    adj.set(id, edges as Edge[]);
  }

  const graph: RoadGraph = { coords, adj };
  const restrictions = file.turnRestrictions as { byNode?: unknown; byViaWay?: unknown } | undefined;
  if (restrictions !== undefined) {
    if (!restrictions || !isPairList(restrictions.byNode) || !isPairList(restrictions.byViaWay)) return fail("Restrições de conversão em formato inválido.");
    graph.turnRestrictions = {
      byNode: new Map(restrictions.byNode as [NodeId, NodeTurnRule[]][]),
      byViaWay: new Map(restrictions.byViaWay as [number, WayTurnRule[]][]),
    };
  }

  const profile = (file.profile && typeof file.profile === "object" ? file.profile : {}) as GraphSnapshotProfile;
  const signalIds = profile.trafficSignals?.ids;
  const fingerprint = computeRoadGraphFingerprint(graph);
  const recordedFingerprint = typeof file.roadGraphFingerprint === "string" ? file.roadGraphFingerprint : null;
  return {
    ok: true,
    graph,
    fingerprint,
    recordedFingerprint,
    fingerprintMatches: recordedFingerprint === fingerprint,
    trafficSignalIds: Array.isArray(signalIds) && signalIds.every(isFiniteNumber) ? [...signalIds] : null,
    capturedAt: typeof file.capturedAt === "string" ? file.capturedAt : null,
    profile,
  };
};

/** Quantos pontos ficam fora do retângulo dos nós da malha, alargado pela margem em metros. */
export const countPointsOutsideGraph = (graph: RoadGraph, points: readonly LatLng[], marginMeters: number): number => {
  let south = Infinity;
  let west = Infinity;
  let north = -Infinity;
  let east = -Infinity;
  for (const { lat, lng } of graph.coords.values()) {
    south = Math.min(south, lat);
    north = Math.max(north, lat);
    west = Math.min(west, lng);
    east = Math.max(east, lng);
  }
  return points.filter((point) => {
    const lat = Math.min(Math.max(point.lat, south), north);
    const lng = Math.min(Math.max(point.lng, west), east);
    return haversine(point, { lat, lng }) > marginMeters;
  }).length;
};
