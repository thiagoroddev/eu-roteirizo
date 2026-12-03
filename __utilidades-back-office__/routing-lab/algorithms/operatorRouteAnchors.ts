/**
 * algorithms/operatorRouteAnchors.ts - Receita "Âncoras na Rota do Operador" (TASK-BG-082).
 *
 * Reproduz as regras com que o operador monta o roteiro de moto, deduzidas dos testes A e E
 * (`__utilidades-back-office__/romaneios/testes/analise-raciocinio-A-E.md`):
 *
 * - R2: endereço numa transversal é atendido a pé a partir de outra rua só até o próximo cruzamento
 *   daquela transversal; na mesma rua, a caminhada não atravessa cruzamento;
 * - R3: a âncora pode ficar na rua que a rota já percorre, não só em frente ao pino;
 * - R6: nunca parar dentro do cruzamento;
 * - R7: a decisão é pelo tempo total (veículo + caminhada + parada), comparando a hipótese a pé com a de
 *   entrar com o veículo, com a ordem livre.
 *
 * O problema é um Covering Tour com escolha de ponto de parada e sub-rotas a pé (park-and-loop). A busca é
 * local iterada (dois inícios, movimentos com melhora estrita e perturbações com semente), determinística, e
 * não promete ótimo global.
 *
 * Pura: sem fetch, DOM ou IndexedDB.
 */

import type { NodeId, RoadGraph } from "../../../src/utils/routing/graph";
import { haversine } from "../../../src/utils/routing/geo";
import { nearestEdge } from "../../../src/utils/routing/match";
import { connectDividedRoadWalkways } from "../../../src/utils/routing/pedestrian";
import { BudgetExhaustedError } from "../core/budget";
import type { Coordinate, LabStop, NormalizedDelivery, OperationalAssumptions, Scenario, ScenarioEndpoints } from "../core/types";
import { walkTarget } from "../core/vehicleAnchor";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import type { WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { buildDirectedDistanceMatrix, type DirectedDistanceMatrix, type MatrixPoint } from "../providers/matrix";
import { findJunctions } from "../providers/timeAwareAStar";
import { describeUnservedAddresses, type UnservedAddress } from "../core/networkGaps";
import { searchAnchorsRust } from "./rustAnchorSearch";
import { measureTimeMatrixRust } from "./rustTimeMatrix";
import { buildWalkMeters } from "./rustWalkMatrix";

export interface OperatorRouteAnchorsParameters {
  /**
   * Caminhada máxima, pela malha, da âncora até a frente do endereço: a "Distância Máxima a Pé desde a Parada" do
   * card, sem o trecho final até o pino. Chamava-se `searchRadiusMeters` até a TASK-BG-092, mas não é raio.
   */
  readonly maxWalkFromStopMeters?: number;
  /** Passo da amostragem de âncoras ao longo das ruas. */
  readonly sampleStepMeters?: number;
  /** R6: distância mínima entre a âncora e um nó de cruzamento. Estimativa, sem número do operador. */
  readonly junctionClearanceMeters?: number;
  /** R2: cruzamentos que a caminhada pode atravessar quando a âncora está em outra rua (a esquina). */
  readonly maxCrossStreetJunctions?: number;
  /** R2: distância máxima a pé na mesma rua para autorizar a travessia de cruzamento (TASK-BG-096). */
  readonly maxSameStreetCrossingWalkMeters?: number;
  /** R2: cruzamentos que a caminhada pode atravessar na mesma rua dentro da distância curta (TASK-BG-096). */
  readonly maxSameStreetJunctions?: number;
  /** Distância máxima para travessia a pé de canteiro central em pistas paralelas do mesmo logradouro (TASK-BG-097). */
  readonly maxMedianCrossingMeters?: number;
  /** Âncoras a pé por endereço que entram na busca, além da padrão. */
  readonly maxWalkOptionsPerDelivery?: number;
  /** Avaliações de solução da busca local. */
  readonly maxMoveEvaluations?: number;
  /** Rodadas de perturbação e nova busca local depois dos dois inícios. */
  readonly perturbationRounds?: number;
}

export const DEFAULT_OPERATOR_ROUTE_ANCHORS_PARAMETERS: Required<OperatorRouteAnchorsParameters> = Object.freeze({
  maxWalkFromStopMeters: 60,
  sampleStepMeters: 5,
  junctionClearanceMeters: 8,
  maxCrossStreetJunctions: 1,
  maxSameStreetCrossingWalkMeters: 40,
  maxSameStreetJunctions: 1,
  maxMedianCrossingMeters: 30,
  maxWalkOptionsPerDelivery: 3,
  maxMoveEvaluations: 200_000,
  perturbationRounds: 60,
});

/** Parâmetros como as variantes salvas antes da TASK-BG-092 os gravaram, com o nome antigo da caminhada máxima. */
export type StoredOperatorRouteAnchorsParameters = OperatorRouteAnchorsParameters & { readonly searchRadiusMeters?: number };

/** Troca o nome antigo `searchRadiusMeters` por `maxWalkFromStopMeters`; o nome novo vence se os dois existirem. */
export const normalizeOperatorRouteAnchorsParameters = (parameters?: Readonly<Record<string, unknown>> | StoredOperatorRouteAnchorsParameters): Record<string, unknown> => {
  const { searchRadiusMeters, ...rest } = (parameters ?? {}) as Readonly<Record<string, unknown>>;
  return searchRadiusMeters !== undefined && rest.maxWalkFromStopMeters === undefined ? { maxWalkFromStopMeters: searchRadiusMeters, ...rest } : rest;
};

/** Valores com que a receita roda: os padrões completados pelos da variante, já com o nome novo. */
export const resolveOperatorRouteAnchorsParameters = (parameters?: Readonly<Record<string, unknown>> | StoredOperatorRouteAnchorsParameters): Required<OperatorRouteAnchorsParameters> => ({
  ...DEFAULT_OPERATOR_ROUTE_ANCHORS_PARAMETERS,
  ...(normalizeOperatorRouteAnchorsParameters(parameters) as OperatorRouteAnchorsParameters),
});

export interface OperatorRouteAnchorsInput {
  readonly graph: RoadGraph | null;
  readonly scenario: Scenario;
  readonly endpoints: ScenarioEndpoints;
  readonly roadProvider: RoadRoutingProvider;
  readonly walkingProvider: WalkingRoutingProvider;
  readonly assumptions: OperationalAssumptions;
  readonly parameters?: StoredOperatorRouteAnchorsParameters;
  /** Semente das perturbações: mesma semente, mesmo resultado. */
  readonly seed?: number;
  /** `typescript` repete a conta original. Ausente ou `rust` usa o WASM. */
  readonly solver?: "typescript" | "rust";
  readonly signal?: AbortSignal;
  /** Chamado a cada avaliação; pode lançar `BudgetExhaustedError` (orçamento da rodada) ou cancelamento. */
  readonly onOperation?: () => void;
}

/** Uma posição de parada do veículo possível para um endereço. */
export interface AnchorCandidate {
  readonly key: string;
  readonly position: Coordinate;
  readonly streetName: string;
  /** A parada padrão do app: o veículo vai até a frente do endereço. */
  readonly isDefault: boolean;
  /** Caminhada, só ida, da âncora até a frente do endereço pela malha de ruas. */
  readonly walkMeters: number;
  /** Cruzamentos atravessados nessa caminhada. */
  readonly junctionCrossings: number;
  /** Distância até o nó de cruzamento mais próximo. */
  readonly junctionDistanceMeters: number;
}

export interface OperatorRouteAnchorsResult {
  readonly stops: readonly LabStop[];
  readonly sequence: readonly string[];
  readonly operationsCount: number;
  readonly budgetExhausted: boolean;
  /** Veículo + caminhada + parada, em segundos, como a busca mediu (sem o atendimento, igual em toda solução). */
  readonly objectiveSeconds: number;
  readonly diagnostics: readonly string[];
  /** Paradas candidatas sem caminho na malha, descartadas antes da busca, por endereço (TASK-BG-093). */
  readonly warnings: readonly string[];
  /** Duração de veículo entre paradas, na matriz desta execução. Extremo ausente vale 0. */
  readonly travelSeconds: (fromId: string | null, toId: string | null) => number | null;
}

const DRIVABLE = new Set([
  "motorway",
  "motorway_link",
  "trunk",
  "trunk_link",
  "primary",
  "primary_link",
  "secondary",
  "secondary_link",
  "tertiary",
  "tertiary_link",
  "residential",
  "unclassified",
  "living_street",
  "service",
]);
const EPSILON = 1e-6;
const START_ID = "start-external";
const END_ID = "end-external";

const positionKey = (p: Coordinate): string => `${p.lat.toFixed(7)},${p.lng.toFixed(7)}`;
const lerp = (a: Coordinate, b: Coordinate, t: number): Coordinate => ({ lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) });
const nodeKey = (id: NodeId): string => `${typeof id}:${id}`;

interface StreetEdge {
  readonly u: NodeId;
  readonly v: NodeId;
  readonly a: Coordinate;
  readonly b: Coordinate;
  readonly lengthMeters: number;
  readonly streetName: string;
  readonly drivable: boolean;
}

interface StreetNetwork {
  readonly edges: readonly StreetEdge[];
  /** Vizinhos sem sentido: o pedestre não respeita a mão da rua. */
  readonly neighbors: ReadonlyMap<NodeId, readonly { node: NodeId; meters: number }[]>;
  readonly junctions: ReadonlySet<NodeId>;
  readonly junctionDistance: (p: Coordinate) => number;
}

/** Arestas sem sentido (uma por par de nós) e cruzamentos indexados numa grade, para medir a folga da R6. */
const buildStreetNetwork = (graph: RoadGraph, maxMedianCrossingMeters = 30): StreetNetwork => {
  const walkingGraph = maxMedianCrossingMeters > 0 ? connectDividedRoadWalkways(graph, maxMedianCrossingMeters) : graph;
  const edges = new Map<string, StreetEdge>();
  const neighbors = new Map<NodeId, { node: NodeId; meters: number }[]>();
  const link = (from: NodeId, to: NodeId, meters: number): void => {
    const list = neighbors.get(from) ?? [];
    if (!list.some((n) => n.node === to)) list.push({ node: to, meters });
    neighbors.set(from, list);
  };
  for (const [from, list] of walkingGraph.adj) {
    const a = walkingGraph.coords.get(from);
    if (!a) continue;
    for (const edge of list) {
      const b = walkingGraph.coords.get(edge.to);
      if (!b || from === edge.to) continue;
      link(from, edge.to, edge.weight);
      link(edge.to, from, edge.weight);
      const [u, v] = nodeKey(from) <= nodeKey(edge.to) ? [from, edge.to] : [edge.to, from];
      const id = `${nodeKey(u)}|${nodeKey(v)}`;
      const drivable = (!edge.highway || DRIVABLE.has(edge.highway)) && !edge.noMotorVehicle;
      const existing = edges.get(id);
      if (existing) {
        if (drivable && !existing.drivable) edges.set(id, { ...existing, drivable: true });
        continue;
      }
      edges.set(id, { u, v, a: walkingGraph.coords.get(u)!, b: walkingGraph.coords.get(v)!, lengthMeters: haversine(a, b), streetName: edge.wayName, drivable });
    }
  }

  const junctions = findJunctions(graph);
  const CELL_DEG = 0.0005;
  const cellOf = (p: Coordinate): [number, number] => [Math.floor(p.lat / CELL_DEG), Math.floor(p.lng / CELL_DEG)];
  const grid = new Map<string, Coordinate[]>();
  for (const id of junctions) {
    const p = graph.coords.get(id);
    if (!p) continue;
    const [i, j] = cellOf(p);
    const key = `${i},${j}`;
    grid.set(key, [...(grid.get(key) ?? []), p]);
  }
  const junctionDistance = (p: Coordinate): number => {
    const [i, j] = cellOf(p);
    let best = Infinity;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const q of grid.get(`${i + di},${j + dj}`) ?? []) best = Math.min(best, haversine(p, q));
    return best;
  };

  return { edges: [...edges.values()].sort((x, y) => (`${nodeKey(x.u)}|${nodeKey(x.v)}` < `${nodeKey(y.u)}|${nodeKey(y.v)}` ? -1 : 1)), neighbors, junctions, junctionDistance };
};

interface WalkReach {
  readonly meters: number;
  readonly crossings: number;
}

interface DeliveryWalks {
  readonly front: Coordinate;
  readonly frontEdge: { readonly u: NodeId; readonly v: NodeId; readonly streetName: string } | null;
  readonly reach: ReadonlyMap<NodeId, WalkReach>;
}

/**
 * Caminho a pé mais curto da frente do endereço até cada nó próximo, pela malha sem sentido, contando os
 * cruzamentos atravessados (o próprio nó conta quando é cruzamento). Dijkstra limitado ao raio.
 */
const walksFrom = (graph: RoadGraph, network: StreetNetwork, delivery: NormalizedDelivery, radiusMeters: number): DeliveryWalks => {
  const front = walkTarget(delivery);
  const match = nearestEdge(graph, front);
  const reach = new Map<NodeId, WalkReach>();
  if (!match) return { front, frontEdge: null, reach };
  const edgeName = (graph.adj.get(match.from) ?? []).find((e) => e.to === match.to)?.wayName ?? "";

  const frontier: { node: NodeId; meters: number; crossings: number }[] = [];
  const push = (node: NodeId, meters: number, crossings: number): void => {
    const current = reach.get(node);
    if (current && (current.meters < meters - EPSILON || (Math.abs(current.meters - meters) <= EPSILON && current.crossings <= crossings))) return;
    reach.set(node, { meters, crossings });
    frontier.push({ node, meters, crossings });
  };
  for (const node of [match.from, match.to]) {
    const p = graph.coords.get(node)!;
    push(node, haversine(front, p), network.junctions.has(node) ? 1 : 0);
  }
  while (frontier.length) {
    frontier.sort((x, y) => x.meters - y.meters || x.crossings - y.crossings || (nodeKey(x.node) < nodeKey(y.node) ? -1 : 1));
    const { node, meters, crossings } = frontier.shift()!;
    const settled = reach.get(node)!;
    if (settled.meters !== meters || settled.crossings !== crossings) continue;
    for (const next of network.neighbors.get(node) ?? []) {
      const nextMeters = meters + next.meters;
      if (nextMeters > radiusMeters * 2) continue;
      push(next.node, nextMeters, crossings + (network.junctions.has(next.node) ? 1 : 0));
    }
  }
  const [u, v] = nodeKey(match.from) <= nodeKey(match.to) ? [match.from, match.to] : [match.to, match.from];
  return { front, frontEdge: { u, v, streetName: edgeName }, reach };
};

interface GlobalAnchor {
  readonly key: string;
  readonly position: Coordinate;
  readonly streetName: string;
  readonly edge: StreetEdge | null;
}

/** A caminhada da âncora sobre `edge` até a frente do endereço, se a R2 e o raio permitirem. */
const walkFromAnchor = (anchor: { position: Coordinate; edge: StreetEdge | null; streetName: string }, walks: DeliveryWalks, params: Required<OperatorRouteAnchorsParameters>): WalkReach | null => {
  if (!anchor.edge || !walks.frontEdge) return null;
  const { edge } = anchor;
  const sameEdge = edge.u === walks.frontEdge.u && edge.v === walks.frontEdge.v;
  let best: WalkReach | null = sameEdge ? { meters: haversine(anchor.position, walks.front), crossings: 0 } : null;
  if (!sameEdge) {
    for (const [node, end] of [
      [edge.u, edge.a],
      [edge.v, edge.b],
    ] as const) {
      const r = walks.reach.get(node);
      if (!r) continue;
      const meters = haversine(anchor.position, end) + r.meters;
      if (!best || meters < best.meters - EPSILON || (Math.abs(meters - best.meters) <= EPSILON && r.crossings < best.crossings)) best = { meters, crossings: r.crossings };
    }
    if (anchor.streetName && walks.frontEdge.streetName && anchor.streetName === walks.frontEdge.streetName) {
      const directMeters = haversine(anchor.position, walks.front);
      if (directMeters <= params.maxMedianCrossingMeters && (!best || directMeters < best.meters - EPSILON)) {
        best = { meters: directMeters, crossings: 0 };
      }
    }
  }
  if (!best || best.meters > params.maxWalkFromStopMeters + EPSILON) return null;
  const sameStreet = anchor.streetName === walks.frontEdge.streetName;
  let allowed = params.maxCrossStreetJunctions;
  if (sameStreet) {
    const isShortWalk = best.meters <= params.maxSameStreetCrossingWalkMeters + EPSILON;
    allowed = isShortWalk ? params.maxSameStreetJunctions : 0;
  }
  return best.crossings <= allowed ? best : null;
};

interface CandidateSet {
  readonly network: StreetNetwork;
  readonly walks: ReadonlyMap<string, DeliveryWalks>;
  readonly perDelivery: ReadonlyMap<string, readonly AnchorCandidate[]>;
  readonly anchors: readonly GlobalAnchor[];
  readonly diagnostics: readonly string[];
}

const collectCandidates = (graph: RoadGraph, scenario: Scenario, params: Required<OperatorRouteAnchorsParameters>): CandidateSet => {
  const network = buildStreetNetwork(graph, params.maxMedianCrossingMeters);
  const walks = new Map<string, DeliveryWalks>();
  const perDelivery = new Map<string, AnchorCandidate[]>();
  const anchors = new Map<string, GlobalAnchor>();
  const diagnostics: string[] = [];
  const edgeOfFront = (w: DeliveryWalks): StreetEdge | null => network.edges.find((e) => w.frontEdge && e.u === w.frontEdge.u && e.v === w.frontEdge.v) ?? null;

  for (const delivery of scenario.deliveries) {
    const w = walksFrom(graph, network, delivery, params.maxWalkFromStopMeters);
    walks.set(delivery.id, w);
    const list: AnchorCandidate[] = [];
    const frontEdge = edgeOfFront(w);
    const defaultClearance = network.junctionDistance(w.front);
    const defaultValid = defaultClearance >= params.junctionClearanceMeters;
    const defaultCandidate: AnchorCandidate = {
      key: positionKey(w.front),
      position: w.front,
      streetName: w.frontEdge?.streetName ?? "",
      isDefault: true,
      walkMeters: 0,
      junctionCrossings: 0,
      junctionDistanceMeters: defaultClearance,
    };
    if (defaultValid) {
      list.push(defaultCandidate);
      anchors.set(defaultCandidate.key, { key: defaultCandidate.key, position: w.front, streetName: defaultCandidate.streetName, edge: frontEdge });
    }

    // Melhor ponto a pé de cada rua amostrada. A aresta da própria frente só entra quando a padrão cai no cruzamento.
    const bestPerEdge: { candidate: AnchorCandidate; edge: StreetEdge }[] = [];
    for (const edge of network.edges) {
      if (!edge.drivable) continue;
      if (defaultValid && frontEdge && edge === frontEdge) continue;
      if (Math.min(haversine(w.front, edge.a), haversine(w.front, edge.b)) - edge.lengthMeters > params.maxWalkFromStopMeters) continue;
      let best: AnchorCandidate | null = null;
      const steps = Math.max(1, Math.floor(edge.lengthMeters / params.sampleStepMeters));
      for (let i = 0; i <= steps; i++) {
        const position = lerp(edge.a, edge.b, Math.min(1, (i * params.sampleStepMeters) / Math.max(edge.lengthMeters, EPSILON)));
        const clearance = network.junctionDistance(position);
        if (clearance < params.junctionClearanceMeters) continue;
        const reach = walkFromAnchor({ position, edge, streetName: edge.streetName }, w, params);
        if (!reach) continue;
        const candidate: AnchorCandidate = {
          key: positionKey(position),
          position,
          streetName: edge.streetName,
          isDefault: false,
          walkMeters: reach.meters,
          junctionCrossings: reach.crossings,
          junctionDistanceMeters: clearance,
        };
        if (!best || candidate.walkMeters < best.walkMeters - EPSILON) best = candidate;
      }
      if (best) bestPerEdge.push({ candidate: best, edge });
    }
    bestPerEdge.sort((x, y) => x.candidate.walkMeters - y.candidate.walkMeters || (x.candidate.key < y.candidate.key ? -1 : 1));
    for (const { candidate, edge } of bestPerEdge.slice(0, params.maxWalkOptionsPerDelivery)) {
      if (candidate.key === defaultCandidate.key && defaultValid) continue;
      list.push(candidate);
      if (!anchors.has(candidate.key)) anchors.set(candidate.key, { key: candidate.key, position: candidate.position, streetName: candidate.streetName, edge });
    }

    if (list.length === 0) {
      // Sem âncora que respeite as regras: fica a padrão, para o endereço não sumir da rota.
      list.push(defaultCandidate);
      if (!anchors.has(defaultCandidate.key)) anchors.set(defaultCandidate.key, { key: defaultCandidate.key, position: w.front, streetName: defaultCandidate.streetName, edge: frontEdge });
      diagnostics.push(`${delivery.id}: nenhuma âncora fora do cruzamento a até ${params.maxWalkFromStopMeters} m; usada a parada padrão.`);
    }
    perDelivery.set(delivery.id, list);
  }

  const ordered = [...anchors.values()].sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  return { network, walks, perDelivery, anchors: ordered, diagnostics };
};

/**
 * Âncoras candidatas de cada endereço que entram na busca: a padrão (entrar com o veículo) e as melhores a
 * pé, já filtradas pela R2 e pela R6.
 */
export const buildAnchorCandidates = (input: OperatorRouteAnchorsInput): ReadonlyMap<string, readonly AnchorCandidate[]> => {
  if (!input.graph) return new Map();
  return collectCandidates(input.graph, input.scenario, resolveOperatorRouteAnchorsParameters(input.parameters)).perDelivery;
};

/** Provedor que aceita preparar um lote de pontos antes das consultas (A* por tempo, Valhalla). */
interface PreparableProvider {
  preparar?(points: readonly Coordinate[], signal?: AbortSignal): void | Promise<void>;
}

interface Stop {
  readonly anchor: number;
  readonly members: readonly string[];
}

class SearchStopped extends Error {}

/**
 * Executa a receita: candidatas, matriz de tempo, solução inicial por inserção mais econômica com as âncoras
 * padrão, e busca local com melhora estrita (trocar âncora e posição, mover endereço entre paradas, separar,
 * inverter trecho).
 */
/** Matriz só de duração, na ordem dos pontos. A geometria da rota escolhida continua saindo do provedor. */
const durationMatrix = (points: readonly MatrixPoint[], duration: Float64Array): DirectedDistanceMatrix => {
  const pointIds = points.map((point) => point.id);
  const entry = (fromId: string, toId: string) => {
    const from = pointIds.indexOf(fromId);
    const to = pointIds.indexOf(toId);
    const seconds = from === to ? 0 : duration[from * points.length + to];
    const connected = from >= 0 && to >= 0 && Number.isFinite(seconds);
    return { fromId, toId, distanceMeters: connected ? 0 : Number.POSITIVE_INFINITY, durationSeconds: connected ? seconds : Number.POSITIVE_INFINITY, isConnected: connected, path: [], streetNames: [] };
  };
  return {
    pointIds,
    size: points.length,
    getEntry: entry,
    getDistance: (fromId, toId) => entry(fromId, toId).distanceMeters,
    getDuration: (fromId, toId) => entry(fromId, toId).durationSeconds,
    isConnected: (fromId, toId) => entry(fromId, toId).isConnected,
    getAllEntries: () => new Map(),
  };
};

export const runOperatorRouteAnchors = async (input: OperatorRouteAnchorsInput): Promise<OperatorRouteAnchorsResult> => {
  const params = resolveOperatorRouteAnchorsParameters(input.parameters);
  if (!input.graph || input.graph.coords.size === 0) throw new Error("A receita Âncoras na Rota do Operador precisa da malha viária da rodada.");
  const graph = input.graph;
  const { scenario, assumptions } = input;
  const candidates = collectCandidates(graph, scenario, params);
  const anchors = candidates.anchors;
  const anchorIndex = new Map(anchors.map((a, i) => [a.key, i]));
  const deliveries = [...scenario.deliveries].sort((a, b) => a.importedSequence - b.importedSequence || (a.id < b.id ? -1 : 1));
  const deliveryById = new Map(deliveries.map((d) => [d.id, d]));

  // Validade de cada âncora global para cada endereço (a mesma regra das candidatas), para formar grupos.
  const validity = new Map<string, Map<number, number>>();
  for (const d of deliveries) {
    const w = candidates.walks.get(d.id)!;
    const valid = new Map<number, number>();
    for (const c of candidates.perDelivery.get(d.id) ?? []) valid.set(anchorIndex.get(c.key)!, c.walkMeters);
    anchors.forEach((anchor, i) => {
      if (valid.has(i)) return;
      if (anchor.edge && !anchor.edge.drivable) return;
      if (candidates.network.junctionDistance(anchor.position) < params.junctionClearanceMeters) return;
      const reach = walkFromAnchor(anchor, w, params);
      if (reach) valid.set(i, reach.meters);
    });
    validity.set(d.id, valid);
  }
  const validFor = (members: readonly string[]): number[] => anchors.map((_, i) => i).filter((i) => members.every((m) => validity.get(m)!.has(i)));

  // Matriz de tempo entre partida, âncoras e chegada, pelo motor da rodada.
  const points: MatrixPoint[] = anchors.map((a, i) => ({ id: `a${i}`, coordinate: a.position }));
  const startPoint = input.endpoints.start.kind === "externalCoordinate" ? (input.endpoints.start.roadProjection?.position ?? input.endpoints.start.externalCoordinate) : undefined;
  const endPoint =
    input.endpoints.end.kind === "externalCoordinate"
      ? (input.endpoints.end.roadProjection?.position ?? input.endpoints.end.externalCoordinate)
      : input.endpoints.end.kind === "returnToOrigin"
        ? startPoint
        : undefined;
  if (startPoint) points.push({ id: START_ID, coordinate: startPoint });
  if (endPoint) points.push({ id: END_ID, coordinate: endPoint });
  const useRust = input.solver !== "typescript";
  const timeProvider = input.roadProvider as {
    encaixar?: (points: readonly { lat: number; lng: number }[]) => void;
    matrixSnapshot?: () => Parameters<typeof measureTimeMatrixRust>[0] | null;
    preparedDuration?: (from: { lat: number; lng: number }, to: { lat: number; lng: number }) => number | undefined;
  };
  let motorMs = 0;
  let astarLine = useRust ? "Relógio Rust A*: não entrou (este motor não é o A* por tempo)." : "Relógio Rust A*: não entrou. A conta é a do TypeScript.";
  let astarMs: number | null = null;
  let astarMatched = false;
  let rustDuration: Float64Array | null = null;
  if (useRust && timeProvider.encaixar && timeProvider.matrixSnapshot && timeProvider.preparedDuration) {
    timeProvider.encaixar(points.map((point) => point.coordinate));
    const snapshot = timeProvider.matrixSnapshot();
    if (snapshot) {
      try {
        const astar = await measureTimeMatrixRust({ ...snapshot, preparedDuration: (from, to) => timeProvider.preparedDuration!(from, to) });
        astarMs = astar.milliseconds;
        astarMatched = !astar.compared || astar.matched;
        const coordKey = (coordinate: { lat: number; lng: number }): string => `${coordinate.lat.toFixed(7)},${coordinate.lng.toFixed(7)}`;
        const at = new Map(astar.points.map((point, index) => [coordKey(point), index]));
        const width = astar.points.length;
        rustDuration = new Float64Array(points.length * points.length);
        for (let from = 0; from < points.length; from++) {
          for (let to = 0; to < points.length; to++) {
            if (from === to) continue;
            const source = at.get(coordKey(points[from].coordinate));
            const target = at.get(coordKey(points[to].coordinate));
            rustDuration[from * points.length + to] = source === undefined || target === undefined ? Number.POSITIVE_INFINITY : astar.durations[source * width + target];
          }
        }
        astarLine = astar.compared
          ? `Relógio Rust A*: preparar ${Math.round(astar.milliseconds)} ms; ${astar.matched ? "durações coincidiram" : `durações divergiram (maior diferença ${astar.maxAbsDiffSeconds.toFixed(3)} s)`}; ${astar.pairs} pares.`
          : `Relógio Rust A*: preparar ${Math.round(astar.milliseconds)} ms; matriz usada na busca; ${astar.points.length} pontos.`;
        if (astar.compared && !astar.matched && import.meta.env.VITEST) throw new Error(astarLine);
      } catch (err) {
        if (import.meta.env.VITEST && err instanceof Error && err.message.startsWith("Relógio Rust A*:")) throw err;
        astarLine = `Relógio Rust A*: indisponível (${err instanceof Error ? err.message : String(err)}).`;
        rustDuration = null;
      }
    }
  }
  const tMotor = performance.now();
  if (!rustDuration) {
    // As âncoras são pontos novos para os provedores: o lote (A* por tempo um-para-muitos, matriz do Valhalla)
    // é preparado antes, senão cada par roda sozinho ou fica sem rota.
    await (input.roadProvider as PreparableProvider).preparar?.(
      points.map((p) => p.coordinate),
      input.signal
    );
  }
  motorMs = rustDuration && astarMs !== null ? astarMs : performance.now() - tMotor;
  const tWalkPrepare = performance.now();
  await (input.walkingProvider as PreparableProvider).preparar?.([...anchors.map((a) => a.position), ...deliveries.map((d) => walkTarget(d))], input.signal);
  const walkingGraph = (input.walkingProvider as { pedestrianGraph?: () => import("../../../src/utils/routing/graph").RoadGraph | null }).pedestrianGraph?.() ?? null;
  const walkPoints = [...anchors.map((anchor) => anchor.position), ...deliveries.map((delivery) => walkTarget(delivery))];
  let walkMeters: Float64Array | null = null;
  let walkLine = useRust ? "Relógio Rust caminhada: não entrou." : "Relógio Rust caminhada: não entrou. A conta é a do TypeScript.";
  if (useRust && walkingGraph && walkingGraph.coords.size > 0) {
    try {
      walkMeters = await buildWalkMeters(walkingGraph, walkPoints);
      walkLine = `Relógio Rust caminhada: matriz ${Math.round(performance.now() - tWalkPrepare)} ms; ${walkPoints.length} pontos.`;
    } catch (err) {
      walkLine = `Relógio Rust caminhada: indisponível (${err instanceof Error ? err.message : String(err)}).`;
    }
  }
  const walkPrepareMs = performance.now() - tWalkPrepare;
  const tMatrix = performance.now();
  const matrix: DirectedDistanceMatrix = rustDuration ? durationMatrix(points, rustDuration) : buildDirectedDistanceMatrix(points, input.roadProvider);
  const matrixMs = performance.now() - tMatrix;
  const legSeconds = (from: string, to: string): number => (matrix.isConnected(from, to) ? matrix.getDuration(from, to) : Infinity);

  // Parada candidata sem caminho na malha (TASK-BG-093): descartada antes da busca, nunca em silêncio. Um aviso por
  // endereço diz quantas e quais; endereço sem nenhuma parada alcançável faz a receita falhar com o motivo.
  const anchorIds = anchors.map((_, i) => `a${i}`);
  const unreachableReason = (i: number): string | null => {
    const id = anchorIds[i];
    if (startPoint) {
      if (!matrix.isConnected(START_ID, id)) return "não há caminho da partida até ela";
    } else if (!anchorIds.some((other) => other !== id && matrix.isConnected(other, id))) {
      return "nenhuma outra parada chega até ela";
    }
    if (endPoint && ![...anchorIds, END_ID].some((other) => other !== id && matrix.isConnected(id, other))) return "dela não há caminho para nenhuma outra parada nem para a chegada";
    return null;
  };
  const discarded = new Map<number, string>();
  anchors.forEach((_, i) => {
    const reason = unreachableReason(i);
    if (reason) discarded.set(i, reason);
  });
  const describeDiscarded = (c: AnchorCandidate): string =>
    `${c.streetName || "rua sem nome"} (${c.position.lat.toFixed(6)}, ${c.position.lng.toFixed(6)}${c.isDefault ? ", em frente ao endereço" : ""}): ${discarded.get(anchorIndex.get(c.key)!)}`;
  const warnings: string[] = [];
  const unserved: UnservedAddress[] = [];
  const reachableCandidates = new Map<string, readonly AnchorCandidate[]>();
  for (const d of deliveries) {
    // A mesma posição pode vir de duas ruas que se encontram: conta e descreve cada parada uma vez.
    const own = [...new Map((candidates.perDelivery.get(d.id) ?? []).map((c) => [c.key, c])).values()];
    const lost = own.filter((c) => discarded.has(anchorIndex.get(c.key)!));
    const kept = own.filter((c) => !discarded.has(anchorIndex.get(c.key)!));
    reachableCandidates.set(d.id, kept);
    const label = d.notes || d.pointId || d.id;
    if (kept.length === 0) unserved.push({ label, discarded: lost.map(describeDiscarded) });
    else if (lost.length > 0)
      warnings.push(`Endereço "${label}": ${lost.length} de ${own.length} parada(s) candidata(s) descartada(s) por falta de caminho na malha: ${lost.map(describeDiscarded).join("; ")}.`);
    for (const index of discarded.keys()) validity.get(d.id)!.delete(index);
  }
  if (unserved.length > 0) throw new Error(describeUnservedAddresses(unserved, { providerId: input.roadProvider.providerId, graphNodeCount: graph.coords.size }));

  // Caminhada de uma parada: circuito âncora -> frentes -> âncora, na melhor ordem dos membros (até 4).
  const walkCache = new Map<string, { seconds: number; order: readonly string[] }>();
  const permutations = (items: readonly string[]): string[][] =>
    items.length <= 1 ? [[...items]] : items.flatMap((item, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]));
  const stopWalk = (stop: Stop): { seconds: number; order: readonly string[] } => {
    const sorted = [...stop.members].sort();
    const key = `${stop.anchor}|${sorted.join(",")}`;
    const cached = walkCache.get(key);
    if (cached) return cached;
    const anchor = anchors[stop.anchor].position;
    const orders = sorted.length <= 4 ? permutations(sorted) : [sorted];
    let best = { seconds: Infinity, order: sorted as readonly string[] };
    for (const order of orders) {
      const circuit = input.walkingProvider.findWalkingCircuit(
        anchor,
        order.map((id) => walkTarget(deliveryById.get(id)!))
      );
      const seconds = circuit.isConnected ? circuit.distanceMeters / assumptions.walkingSpeedMps : Infinity;
      if (seconds < best.seconds - EPSILON) best = { seconds, order };
    }
    walkCache.set(key, best);
    return best;
  };

  const cost = (route: readonly Stop[]): number => {
    let total = route.length * assumptions.stopOverheadSeconds;
    let previous = startPoint ? START_ID : null;
    for (const stop of route) {
      const id = `a${stop.anchor}`;
      if (previous) total += legSeconds(previous, id);
      total += stopWalk(stop).seconds;
      previous = id;
    }
    if (endPoint && previous) total += legSeconds(previous, END_ID);
    return total;
  };

  // Construção: cada endereço sozinho numa âncora escolhida por `anchorOf`, por inserção mais econômica.
  const construct = (anchorOf: (id: string) => number): Stop[] => {
    let built: Stop[] = [];
    const pending = deliveries.map((d) => d.id);
    while (pending.length) {
      let best: { cost: number; at: number; pick: number } | null = null;
      pending.forEach((id, pick) => {
        const stop: Stop = { anchor: anchorOf(id), members: [id] };
        for (let at = 0; at <= built.length; at++) {
          const c = cost([...built.slice(0, at), stop, ...built.slice(at)]);
          if (!best || c < best.cost - EPSILON) best = { cost: c, at, pick };
        }
      });
      const chosen = best as unknown as { at: number; pick: number };
      const [id] = pending.splice(chosen.pick, 1);
      built = [...built.slice(0, chosen.at), { anchor: anchorOf(id), members: [id] }, ...built.slice(chosen.at)];
    }
    return built;
  };
  const ownCandidates = (id: string): readonly AnchorCandidate[] => reachableCandidates.get(id) ?? [];
  // Dois inícios: a melhor âncora própria (a padrão quando vale) e a melhor a pé (quando existe).
  const firstAnchor = (id: string): number => anchorIndex.get(ownCandidates(id)[0]!.key)!;
  const walkFirstAnchor = (id: string): number => anchorIndex.get((ownCandidates(id).find((c) => !c.isDefault) ?? ownCandidates(id)[0]!).key)!;

  let evaluations = 0;
  let improvements = 0;
  /** Orçamento da rodada esgotado: a tentativa sai marcada. */
  let budgetExhausted = false;
  /** Limite interno de avaliações: fim normal da busca, só vira diagnóstico. */
  let searchLimitReached = false;
  const stopped = (): boolean => budgetExhausted || searchLimitReached;
  const evaluate = (candidate: readonly Stop[]): number => {
    if (evaluations >= params.maxMoveEvaluations) {
      searchLimitReached = true;
      throw new SearchStopped();
    }
    evaluations++;
    try {
      input.onOperation?.();
    } catch (err) {
      if (err instanceof BudgetExhaustedError) {
        budgetExhausted = true;
        throw new SearchStopped();
      }
      throw err;
    }
    return cost(candidate);
  };

  const insertAll = (base: readonly Stop[], stop: Stop): Stop[][] => Array.from({ length: base.length + 1 }, (_, at) => [...base.slice(0, at), stop, ...base.slice(at)]);

  /**
   * Busca local por varreduras: cada parada recebe a melhor mudança da vizinhança (só melhora estrita) e a
   * varredura segue sem recomeçar; repete enquanto alguma varredura melhorar. Para no limite com a melhor até ali.
   */
  const localSearch = (initial: Stop[]): { route: Stop[]; cost: number } => {
    let route = initial;
    let current = cost(initial);
    /** Aplica a melhor das opções, se ela melhorar a rota. */
    const applyBest = (options: Iterable<Stop[]>): boolean => {
      let best: { route: Stop[]; cost: number } | null = null;
      for (const candidate of options) {
        const c = evaluate(candidate);
        if (c < (best?.cost ?? current) - EPSILON) best = { route: candidate, cost: c };
      }
      if (!best) return false;
      route = best.route;
      current = best.cost;
      improvements++;
      return true;
    };
    const without = (i: number, member: string): Stop[] =>
      route.map((s, k) => (k === i ? { anchor: s.anchor, members: s.members.filter((m) => m !== member) } : s)).filter((s) => s.members.length > 0);

    const sweep = (): boolean => {
      let improved = false;
      // 1. Trocar a âncora de uma parada e reposicioná-la na sequência (R3, R7, ordem livre).
      for (let i = 0; i < route.length; i++) {
        const stop = route[i];
        const rest = [...route.slice(0, i), ...route.slice(i + 1)];
        improved = applyBest(validFor(stop.members).flatMap((anchor) => insertAll(rest, { anchor, members: stop.members }))) || improved;
      }
      // 2. Mover um endereço para outra parada, com uma âncora válida para todos (R2, R4).
      for (let i = 0; i < route.length; i++) {
        for (const member of route[i]?.members ?? []) {
          const options: Stop[][] = [];
          route.forEach((target, j) => {
            if (j === i) return;
            const members = [...target.members, member];
            for (const anchor of validFor(members)) options.push(without(i, member).map((s) => (s === target ? { anchor, members } : s)));
          });
          if (applyBest(options)) {
            improved = true;
            break;
          }
        }
      }
      // 3. Separar um endereço numa parada própria.
      for (let i = 0; i < route.length; i++) {
        if (route[i].members.length < 2) continue;
        for (const member of route[i].members) {
          const rest = without(i, member);
          if (applyBest(validFor([member]).flatMap((anchor) => insertAll(rest, { anchor, members: [member] })))) {
            improved = true;
            break;
          }
        }
      }
      // 4. Mover um bloco de 2 ou 3 paradas seguidas (Or-opt).
      for (const size of [2, 3]) {
        for (let i = 0; i + size <= route.length; i++) {
          const block = route.slice(i, i + size);
          const rest = [...route.slice(0, i), ...route.slice(i + size)];
          const options = Array.from({ length: rest.length + 1 }, (_, at) => at)
            .filter((at) => at !== i)
            .map((at) => [...rest.slice(0, at), ...block, ...rest.slice(at)]);
          improved = applyBest(options) || improved;
        }
      }
      // 5. Inverter um trecho da sequência (2-opt dirigido).
      for (let i = 0; i < route.length - 1; i++) {
        const options = Array.from({ length: route.length - i - 1 }, (_, k) => i + 1 + k).map((j) => [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)]);
        improved = applyBest(options) || improved;
      }
      return improved;
    };
    try {
      while (sweep());
    } catch (err) {
      if (!(err instanceof SearchStopped)) throw err;
    }
    return { route, cost: current };
  };

  // Perturbação determinística (semente da rodada) para sair de ótimos locais: a melhora pode exigir mudar
  // a âncora de duas paradas e a ordem ao mesmo tempo (teste A).
  let seed = (input.seed ?? 1) >>> 0 || 1;
  const random = (): number => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const perturb = (base: readonly Stop[]): Stop[] => {
    let next = [...base];
    for (let k = 0; k < 2; k++) {
      const i = Math.floor(random() * next.length);
      const stop = next[i];
      const kind = Math.floor(random() * 3);
      if (kind === 0) {
        // Outra âncora válida, noutra posição.
        const rest = [...next.slice(0, i), ...next.slice(i + 1)];
        const options = insertAll(rest, { anchor: pick(validFor(stop.members)), members: stop.members });
        next = pick(options);
      } else if (kind === 1 && next.length > 1) {
        // Juntar um endereço a outra parada que tenha âncora válida para todos.
        const member = pick(stop.members);
        const targets = next.map((s, j) => ({ j, anchors: validFor([...s.members, member]) })).filter((t) => t.j !== i && t.anchors.length > 0);
        if (!targets.length) continue;
        const target = pick(targets);
        next = next
          .map((s, j) => (j === target.j ? { anchor: pick(target.anchors), members: [...s.members, member] } : j === i ? { anchor: s.anchor, members: s.members.filter((m) => m !== member) } : s))
          .filter((s) => s.members.length > 0);
      } else if (stop.members.length > 1) {
        // Separar um endereço numa parada própria.
        const member = pick(stop.members);
        const rest = next.map((s, j) => (j === i ? { anchor: s.anchor, members: s.members.filter((m) => m !== member) } : s));
        next = pick(insertAll(rest, { anchor: pick(validFor([member])), members: [member] }));
      } else {
        // Reposicionar a parada como está.
        const rest = [...next.slice(0, i), ...next.slice(i + 1)];
        next = pick(insertAll(rest, stop));
      }
    }
    return next;
  };

  let route: Stop[] | null = null;
  let current = Number.POSITIVE_INFINITY;
  let rounds = 0;
  let searchMs = 0;
  let rustLine = !useRust
    ? "Relógio Rust: não entrou. A conta é a do TypeScript."
    : budgetExhausted
      ? "Relógio Rust: não comparado, porque o orçamento da rodada já tinha interrompido a receita."
      : "Relógio Rust: indisponível.";
  let rustSearchMs: number | null = null;
  let rustSearchMatched = false;
  if (useRust && !budgetExhausted) {
    try {
      input.onOperation?.();
    } catch (err) {
      if (!(err instanceof BudgetExhaustedError)) throw err;
      budgetExhausted = true;
      rustLine = "Relógio Rust: não comparado, porque o orçamento da rodada já tinha interrompido a receita.";
    }
  }
  if (useRust && !budgetExhausted) {
    try {
    const pointIds = anchors.map((_, index) => `a${index}`);
    if (startPoint) pointIds.push(START_ID);
    if (endPoint) pointIds.push(END_ID);
    const duration = new Float64Array(pointIds.length * pointIds.length);
    for (let from = 0; from < pointIds.length; from++) {
      for (let to = 0; to < pointIds.length; to++) {
        duration[from * pointIds.length + to] = matrix.isConnected(pointIds[from], pointIds[to]) ? matrix.getDuration(pointIds[from], pointIds[to]) : Number.POSITIVE_INFINITY;
      }
    }
    const firstOf = new Uint16Array(deliveries.length);
    const walkFirstOf = new Uint16Array(deliveries.length);
    const validAnchors: number[] = [];
    const validOffsets = new Uint32Array(deliveries.length + 1);
    deliveries.forEach((delivery, index) => {
      const own = reachableCandidates.get(delivery.id) ?? [];
      firstOf[index] = anchorIndex.get(own[0].key)!;
      const walked = own.find((candidate) => !candidate.isDefault) ?? own[0];
      walkFirstOf[index] = anchorIndex.get(walked.key)!;
      for (let anchor = 0; anchor < anchors.length; anchor++) {
        if (validity.get(delivery.id)!.has(anchor)) validAnchors.push(anchor);
      }
      validOffsets[index + 1] = validAnchors.length;
    });
    const rust = await searchAnchorsRust({
      nAnchors: anchors.length,
      duration,
      hasStart: Boolean(startPoint),
      hasEnd: Boolean(endPoint),
      stopOverhead: assumptions.stopOverheadSeconds,
      maxEvaluations: params.maxMoveEvaluations,
      perturbationRounds: params.perturbationRounds,
      seed: (input.seed ?? 1) >>> 0 || 1,
      firstAnchor: firstOf,
      walkFirstAnchor: walkFirstOf,
      validityOffsets: validOffsets,
      validityAnchors: Uint16Array.from(validAnchors),
      ...(walkMeters ? { walkMeters, walkingSpeed: assumptions.walkingSpeedMps } : {}),
      walk: (anchor, members) => stopWalk({ anchor, members: members.map((member) => deliveries[member].id) }).seconds,
    });
    route = rust.stops.map((stop) => ({ anchor: stop.anchor, members: stop.members.map((member) => deliveries[member].id) }));
    current = rust.cost;
    evaluations = rust.evaluations;
    improvements = rust.improvements;
    rounds = rust.rounds;
    searchLimitReached = rust.budgetReached;
    searchMs = rust.milliseconds;
    rustSearchMs = rust.milliseconds;
    rustSearchMatched = true;
    rustLine = `Relógio Rust: busca local ${Math.round(rust.milliseconds)} ms; rota usada na tela; avaliações ${rust.evaluations}; custo ${rust.cost.toFixed(1)} s.`;
    } catch (err) {
      rustLine = `Relógio Rust: indisponível (${err instanceof Error ? err.message : String(err)}). A tela usou o TypeScript.`;
    }
  }

  if (!route) {
    if (budgetExhausted) {
      const start = construct(firstAnchor);
      route = start;
      current = cost(start);
    } else {
    let best: { route: Stop[]; cost: number } | null = null;
    const tSearch = performance.now();
    try {
      const starts = [construct(firstAnchor), construct(walkFirstAnchor)];
      for (const start of starts) {
        const found = localSearch(start);
        if (!best || found.cost < best.cost - EPSILON) best = found;
        if (stopped()) break;
      }
      for (; rounds < params.perturbationRounds && !stopped(); rounds++) {
        const found = localSearch(perturb(best!.route));
        if (found.cost < best!.cost - EPSILON) best = found;
      }
    } catch (err) {
      if (!(err instanceof SearchStopped)) throw err;
    }
    searchMs = performance.now() - tSearch;
    if (!best) {
      const start = construct(firstAnchor);
      best = { route: start, cost: cost(start) };
    }
    route = best.route;
    current = best.cost;
    rustSearchMatched = false;
    }
  }

  const stops: LabStop[] = route.map((stop) => {
    const order = stopWalk(stop).order;
    const anchor = anchors[stop.anchor];
    return {
      id: `op_${order.join("_")}`,
      anchor: { position: anchor.position, streetName: anchor.streetName },
      deliveryIds: order,
      packageCount: order.reduce((sum, id) => sum + Math.max(1, deliveryById.get(id)!.packages.length), 0),
      kind: order.length > 1 ? "grouped" : "singleton",
      importedSequence: Math.min(...order.map((id) => deliveryById.get(id)!.importedSequence)),
    };
  });

  const junctionText = (meters: number): string => (Number.isFinite(meters) ? `a ${meters.toFixed(0)} m do cruzamento` : "longe de cruzamento");
  const diagnostics = [
    `Candidatas: ${anchors.length} âncora(s) para ${deliveries.length} endereço(s); folga do cruzamento ${params.junctionClearanceMeters} m, caminhada até ${params.maxWalkFromStopMeters} m, ${params.maxCrossStreetJunctions} cruzamento(s) na transversal e até ${params.maxSameStreetJunctions} cruzamento(s) na mesma rua (até ${params.maxSameStreetCrossingWalkMeters} m).`,
    ...candidates.diagnostics,
    ...(discarded.size > 0 ? [`Paradas candidatas sem caminho na malha descartadas antes da busca: ${discarded.size} de ${anchors.length} (detalhes nos avisos).`] : []),
    `Busca local: ${evaluations} avaliação(ões), ${improvements} melhoria(s), ${rounds} perturbação(ões); tempo veículo + caminhada + paradas ${current.toFixed(1)} s.`,
    `Conta: ${useRust ? "Rust" : "TypeScript"}.`,
    `Relógio da receita: preparar do motor ${Math.round(motorMs)} ms; preparar da caminhada ${Math.round(walkPrepareMs)} ms; matriz ${Math.round(matrixMs)} ms; busca local ${Math.round(searchMs)} ms.`,
    astarLine,
    walkLine,
    rustLine,
    ...(astarMs !== null && rustSearchMs !== null && astarMatched && rustSearchMatched
      ? [`Relógio Rust (os dois): A* ${Math.round(astarMs)} ms + busca ${Math.round(rustSearchMs)} ms = ${Math.round(astarMs + rustSearchMs)} ms. A tela usou esta conta; a busca em TypeScript não rodou.`]
      : []),
    ...(budgetExhausted ? ["Orçamento da rodada atingido: devolvida a melhor solução encontrada até ali."] : []),
    ...(searchLimitReached ? [`Limite de ${params.maxMoveEvaluations} avaliações da busca atingido: devolvida a melhor solução encontrada.`] : []),
    ...route.map((stop, k) => {
      const anchor = anchors[stop.anchor];
      const isDefault = stop.members.length === 1 && positionKey(walkTarget(deliveryById.get(stop.members[0])!)) === anchor.key;
      return `Parada ${k + 1} (${stop.members.join(", ")}): âncora ${isDefault ? "padrão" : "movida"} na ${anchor.streetName || "via sem nome"}, ${junctionText(candidates.network.junctionDistance(anchor.position))}.`;
    }),
  ];

  const anchorOfStop = new Map(stops.map((stop, index) => [stop.id, `a${route[index].anchor}`]));
  const travelSeconds = (fromId: string | null, toId: string | null): number | null => {
    const from = fromId === null ? (startPoint ? START_ID : null) : anchorOfStop.get(fromId);
    const to = toId === null ? (endPoint ? END_ID : null) : anchorOfStop.get(toId);
    if (from === undefined || to === undefined) return null;
    if (from === null || to === null) return 0;
    if (from === to) return 0;
    if (!matrix.isConnected(from, to)) return null;
    return matrix.getDuration(from, to);
  };

  return { stops, sequence: stops.map((s) => s.id), operationsCount: evaluations, budgetExhausted, objectiveSeconds: current, diagnostics, warnings, travelSeconds };
};
