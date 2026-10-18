/**
 * providers/timeAwareAStar.ts - A* por tempo sobre o grafo dirigido do OSM (TASK-SPIKE-006, prototipo).
 *
 * Problema canonico: fastest path with turn costs. O custo de cada passo e em segundos:
 * - deslocamento: comprimento da aresta / velocidade da classe da via;
 * - conversao, so em cruzamento (mais de duas ruas no no) ou retorno: sigmoide do perfil de carro do
 *   OSRM (car.lua, process_turn), +2 s quando cruza o fluxo (esquerda com mao direita), 20 s no retorno;
 * - semaforo: espera ao entrar em no com semaforo; nos a menos de 30 m formam um so semaforo.
 *
 * Todos os valores sao ESTIMATIVAS de partida (DEFAULT_TIME_COSTS), nao medicoes, e ajustaveis por rodada
 * (catalogo em providers/timeCostSettings.ts, TASK-RF-101). O estado da busca e
 * (no, no anterior, ultimo grupo de semaforos), para a conversao e a deduplicacao do semaforo
 * dependerem do caminho sem perder o otimo. Heuristica: distancia geodesica / maior velocidade, que
 * nunca superestima o tempo. O A* do app (src/utils/routing/aStar.ts) nao muda.
 */

import type { NodeId, RoadGraph } from "../../../src/utils/routing/graph";
import { advanceWayRestriction, isTurnAllowed } from "../../../src/utils/routing/graph";
import { NO_MOTOR_VEHICLE_PENALTY_METERS, turnAngle, U_TURN_MIN_ANGLE, U_TURN_PENALTY_METERS } from "../../../src/utils/routing/aStar";
import type { LatLng } from "../../../src/types/routing";
import { haversine } from "../../../src/utils/routing/geo";
import { MinHeap } from "../../../src/utils/routing/minHeap";
import type { TimeBreakdown, TimeComponent, TimeEvent } from "../core/types";

export interface TimeCosts {
  /** Velocidade (km/h) por classe `highway` do OSM (TASK-RF-101). */
  readonly classSpeedsKmH: Readonly<Record<string, number>>;
  /** Velocidade (km/h) de classe sem velocidade propria; tambem converte metros de protecao em segundos. */
  readonly otherRoadSpeedKmH: number;
  /** Teto da sigmoide de conversao (OSRM `turn_penalty`). */
  readonly turnPenaltySeconds: number;
  /** Vies da sigmoide para o lado sem fluxo contrario (OSRM `turn_bias`). */
  readonly turnBias: number;
  /** Segundos por cruzar o fluxo contrario (OSRM `oncoming_turn_penalty`). */
  readonly oncomingTurnSeconds: number;
  /** Segundos do retorno (OSRM `u_turn_penalty`). */
  readonly uTurnSeconds: number;
  /** Angulo a partir do qual a conversao e retorno. */
  readonly uTurnAngleDegrees: number;
  /** Angulo abaixo do qual a passagem pelo cruzamento conta como seguir reto. */
  readonly straightMaxAngleDegrees: number;
  /** Espera media estimada por semaforo. */
  readonly signalSeconds: number;
  /** Semaforos a menos desta distancia sao o mesmo cruzamento. */
  readonly signalClusterMeters: number;
  /** Longe disto do ultimo grupo de semaforos, a busca esquece o grupo. */
  readonly signalForgetMeters: number;
  /** Curva acima deste angulo paga a protecao (so na escolha do caminho, fora do tempo). */
  readonly protectionTurnAngleDegrees: number;
  /** Peso, em metros na velocidade de outras vias, da curva protegida. */
  readonly protectionTurnMeters: number;
  /** Peso, em metros na velocidade de outras vias, da via que o OSM fecha para carro. */
  readonly protectionNoMotorVehicleMeters: number;
}

/**
 * Estimativas de partida. Velocidades urbanas: residencial 25 km/h, servico 15, living_street 10 (as do
 * OSRM); as classes altas foram reduzidas dos valores de rodovia do OSRM para cidade. Ate a TASK-RF-101
 * eram 25 km/h vezes um fator por classe; os valores em km/h sao os mesmos. As protecoes sao as do A* do app.
 */
export const DEFAULT_TIME_COSTS: TimeCosts = Object.freeze({
  classSpeedsKmH: Object.freeze({
    motorway: 60,
    motorway_link: 40,
    trunk: 50,
    trunk_link: 35,
    primary: 40,
    primary_link: 30,
    secondary: 35,
    secondary_link: 30,
    tertiary: 30,
    tertiary_link: 25,
    unclassified: 25,
    residential: 25,
    service: 15,
    living_street: 10,
  }),
  otherRoadSpeedKmH: 25,
  turnPenaltySeconds: 7.5,
  turnBias: 1.075,
  oncomingTurnSeconds: 2.0,
  uTurnSeconds: 20,
  uTurnAngleDegrees: 160,
  straightMaxAngleDegrees: 30,
  signalSeconds: 15,
  signalClusterMeters: 30,
  signalForgetMeters: 60,
  protectionTurnAngleDegrees: U_TURN_MIN_ANGLE,
  protectionTurnMeters: U_TURN_PENALTY_METERS,
  protectionNoMotorVehicleMeters: NO_MOTOR_VEHICLE_PENALTY_METERS,
});

export interface TimeAwareAStarOptions {
  /** Ids dos nos com semaforo (`highway=traffic_signals` ou `crossing=traffic_signals`). */
  readonly signals: ReadonlySet<NodeId>;
  readonly costs?: TimeCosts;
  /** `false` vira Dijkstra (heuristica zero): referencia de otimalidade nos testes. */
  readonly heuristic?: boolean;
  /** Nos de cruzamento ja calculados (o provedor calcula uma vez por malha). */
  readonly junctions?: ReadonlySet<NodeId>;
  /** Cruzamentos e grupos de semaforos ja calculados; sem ele, cada busca recalcula. */
  readonly context?: TimeSearchContext;
}

// Os tipos das parcelas e dos eventos sao do dominio (core/types.ts, TASK-RF-091): o trecho da rota os carrega.
export type { TimeBreakdown, TimeComponent, TimeEvent } from "../core/types";

export interface TimeAwareAStarResult {
  readonly path: NodeId[] | null;
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly breakdown: TimeBreakdown;
  /** Eventos que somaram tempo, na ordem do caminho (linha do tempo da TASK-RF-091). */
  readonly events: TimeEvent[];
}

type TurnKind = "straight" | "right" | "left" | "uTurn";

const DEG_TO_RAD = Math.PI / 180;

/** Angulo assinado entre a chegada p1->p2 e a saida p2->p3: positivo a direita, negativo a esquerda. */
export const signedTurnAngle = (p1: LatLng, p2: LatLng, p3: LatLng): number => {
  const v1x = (p2.lng - p1.lng) * Math.cos(p1.lat * DEG_TO_RAD);
  const v1y = p2.lat - p1.lat;
  const v2x = (p3.lng - p2.lng) * Math.cos(p2.lat * DEG_TO_RAD);
  const v2y = p3.lat - p2.lat;
  if (Math.hypot(v1x, v1y) === 0 || Math.hypot(v2x, v2y) === 0) return 0;
  const cross = v1x * v2y - v1y * v2x;
  const dot = v1x * v2x + v1y * v2y;
  // atan2(cross, dot) e anti-horario positivo (esquerda); o OSRM usa direita positiva.
  return -(Math.atan2(cross, dot) * 180) / Math.PI;
};

/** Segundos e tipo de uma conversao, pelo process_turn do OSRM (mao direita). */
export const turnSeconds = (angle: number, isJunction: boolean, involvesRoundabout: boolean, costs: TimeCosts): { seconds: number; kind: TurnKind } | null => {
  const abs = Math.abs(angle);
  const isUTurn = abs >= costs.uTurnAngleDegrees;
  if (!isJunction && !isUTurn) return null;
  const bias = costs.turnBias;
  let seconds =
    angle >= 0 ? costs.turnPenaltySeconds / (1 + Math.exp(-((13 / bias) * (angle / 180) - 6.5 * bias))) : costs.turnPenaltySeconds / (1 + Math.exp(-(13 * bias * (-angle / 180) - 6.5 / bias)));
  if (involvesRoundabout && !isUTurn) seconds = 0;
  const crossesOncoming = angle < 0;
  if (crossesOncoming && !isUTurn && isJunction && !involvesRoundabout) {
    seconds += costs.oncomingTurnSeconds / (1 + Math.exp(-((13 * abs) / 180 - 3.25)));
  }
  if (isUTurn) seconds += costs.uTurnSeconds;
  const kind: TurnKind = isUTurn ? "uTurn" : abs < costs.straightMaxAngleDegrees ? "straight" : angle > 0 ? "right" : "left";
  return { seconds, kind };
};

/** Nos com mais de dois vizinhos distintos, contando arestas nos dois sentidos. */
export const findJunctions = (graph: RoadGraph): Set<NodeId> => {
  const neighbors = new Map<NodeId, Set<NodeId>>();
  const link = (a: NodeId, b: NodeId): void => {
    const set = neighbors.get(a);
    if (set) set.add(b);
    else neighbors.set(a, new Set([b]));
  };
  for (const [from, edges] of graph.adj) {
    for (const e of edges) {
      link(from, e.to);
      link(e.to, from);
    }
  }
  const junctions = new Set<NodeId>();
  for (const [id, set] of neighbors) if (set.size > 2) junctions.add(id);
  return junctions;
};

interface SignalClusters {
  readonly clusterOf: Map<NodeId, number>;
  readonly centroids: LatLng[];
}

/** Agrupa semaforos a menos de `clusterMeters` (componentes conexas por distancia). */
const clusterSignals = (graph: RoadGraph, signals: ReadonlySet<NodeId>, clusterMeters: number): SignalClusters => {
  const ids = [...signals].filter((id) => graph.coords.has(id));
  const parent = ids.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if (haversine(graph.coords.get(ids[i])!, graph.coords.get(ids[j])!) < clusterMeters) parent[find(i)] = find(j);
    }
  }
  const rootToCluster = new Map<number, number>();
  const sums: { lat: number; lng: number; n: number }[] = [];
  const clusterOf = new Map<NodeId, number>();
  ids.forEach((id, i) => {
    const root = find(i);
    let c = rootToCluster.get(root);
    if (c === undefined) {
      c = sums.length;
      rootToCluster.set(root, c);
      sums.push({ lat: 0, lng: 0, n: 0 });
    }
    const p = graph.coords.get(id)!;
    sums[c].lat += p.lat;
    sums[c].lng += p.lng;
    sums[c].n += 1;
    clusterOf.set(id, c);
  });
  return { clusterOf, centroids: sums.map((s) => ({ lat: s.lat / s.n, lng: s.lng / s.n })) };
};

const speedMps = (highway: string | undefined, costs: TimeCosts): number => ((costs.classSpeedsKmH[highway ?? ""] ?? costs.otherRoadSpeedKmH) * 1000) / 3600;

interface Step {
  /** Segundos reais do passo (entram na duracao e nas parcelas). */
  readonly seconds: number;
  /**
   * Penalidade so de busca, a mesma rede de seguranca do A* do app (TASK-BG-013/BG-019): curva acima de
   * 110 graus e via fechada para carro. Escolhe o caminho; nunca entra no tempo mostrado.
   */
  readonly searchPenalty: number;
  readonly meters: number;
  readonly travelSeconds: number;
  readonly turn: { seconds: number; kind: TurnKind } | null;
  readonly signalCharged: boolean;
  readonly nextCluster: number | null;
  /** Protecoes pagas no passo (curva acima de 110 graus, via fechada para carro). */
  readonly protections: number;
}

const emptyBreakdown = (): TimeBreakdown => ({
  travel: { count: 0, seconds: 0 },
  straight: { count: 0, seconds: 0 },
  rightTurns: { count: 0, seconds: 0 },
  leftTurns: { count: 0, seconds: 0 },
  uTurns: { count: 0, seconds: 0 },
  signals: { count: 0, seconds: 0 },
  protections: { count: 0, seconds: 0 },
});

/** O que nao depende da busca: cruzamentos e grupos de semaforos, calculados uma vez por malha. */
export interface TimeSearchContext {
  readonly junctions: ReadonlySet<NodeId>;
  readonly clusterOf: ReadonlyMap<NodeId, number>;
  readonly centroids: readonly LatLng[];
}

export const prepareTimeSearch = (graph: RoadGraph, signals: ReadonlySet<NodeId>, costs: TimeCosts = DEFAULT_TIME_COSTS): TimeSearchContext => ({
  junctions: findJunctions(graph),
  ...clusterSignals(graph, signals, costs.signalClusterMeters),
});

const NO_PATH = (): TimeAwareAStarResult => ({ path: null, distanceMeters: Infinity, durationSeconds: Infinity, breakdown: emptyBreakdown(), events: [] });

/** Estado da busca: a conversao, o semaforo e a restricao em andamento dependem de como se chegou ao no. */
interface SearchState {
  readonly node: NodeId;
  readonly fromNode: NodeId | null;
  readonly cluster: number | null;
  readonly inboundRoundabout: boolean;
  /** Restricao do OSM com via por uma via em andamento (TASK-BG-019). */
  readonly pending: string | null;
}

/** Partida da busca com o custo ja acumulado (a chegada a parada anterior, na sequencia). */
interface SearchSource {
  readonly state: SearchState;
  readonly g: number;
}

/** Um jeito de chegar a um destino: o estado, o custo de busca e o trecho desde a partida usada. */
interface Arrival {
  readonly state: SearchState;
  /** Custo de busca acumulado: segundos mais as protecoes (o que a busca minimiza). */
  readonly g: number;
  /** Indice da partida (em `sources`) de onde o trecho saiu. */
  readonly source: number;
  readonly path: NodeId[];
  readonly steps: Step[];
}

const keyOf = (s: SearchState): string => `${s.node}|${s.fromNode ?? ""}|${s.cluster ?? ""}|${s.pending ?? ""}`;

const startState = (node: NodeId, context: TimeSearchContext): SearchState => ({ node, fromNode: null, cluster: context.clusterOf.get(node) ?? null, inboundRoundabout: false, pending: null });

/**
 * Parcelas, eventos e totais de um trecho ja escolhido. `prevNode` e o no de onde o veiculo chegou ao
 * inicio do trecho (a parada anterior, na sequencia): so da nome a rua da primeira conversao.
 */
const summarize = (graph: RoadGraph, costs: TimeCosts, path: NodeId[], steps: readonly Step[], prevNode: NodeId | null): TimeAwareAStarResult => {
  const { coords, adj } = graph;
  const breakdown = emptyBreakdown();
  let distanceMeters = 0;
  let durationSeconds = 0;
  const turnBucket: Record<TurnKind, TimeComponent> = { straight: breakdown.straight, right: breakdown.rightTurns, left: breakdown.leftTurns, uTurn: breakdown.uTurns };
  const events: TimeEvent[] = [];
  const streetOf = (a: NodeId | null | undefined, b: NodeId | undefined): string | undefined =>
    a === undefined || a === null || b === undefined ? undefined : adj.get(a)?.find((e) => e.to === b)?.wayName;
  steps.forEach((s, i) => {
    // O passo i sai de path[i] para path[i + 1]: a conversao acontece em path[i], o semaforo em path[i + 1].
    if (s.turn) {
      turnBucket[s.turn.kind].count += 1;
      turnBucket[s.turn.kind].seconds += s.turn.seconds;
      if (s.turn.kind !== "straight") {
        events.push({
          kind: s.turn.kind,
          seconds: s.turn.seconds,
          atMeters: distanceMeters,
          atSeconds: durationSeconds,
          position: coords.get(path[i])!,
          fromStreet: streetOf(i === 0 ? prevNode : path[i - 1], path[i]),
          toStreet: streetOf(path[i], path[i + 1]),
        });
      }
    }
    distanceMeters += s.meters;
    breakdown.travel.count += 1;
    breakdown.travel.seconds += s.travelSeconds;
    if (s.signalCharged) {
      breakdown.signals.count += 1;
      breakdown.signals.seconds += costs.signalSeconds;
      events.push({
        kind: "signal",
        seconds: costs.signalSeconds,
        atMeters: distanceMeters,
        atSeconds: durationSeconds + s.seconds - costs.signalSeconds,
        position: coords.get(path[i + 1])!,
        toStreet: streetOf(path[i], path[i + 1]),
      });
    }
    breakdown.protections.count += s.protections;
    breakdown.protections.seconds += s.searchPenalty;
    durationSeconds += s.seconds;
  });
  return { path, distanceMeters, durationSeconds, breakdown, events };
};

/**
 * Busca por tempo a partir de `sources` ate os `goals`. Com `heuristicGoal`, A* guiado por ele (um destino
 * so); sem, Dijkstra um-para-muitos.
 *
 * `allArrivals` falso: so a melhor chegada de cada destino, e a busca para quando todos sairam da fila.
 * Verdadeiro (um destino so): guarda a melhor chegada por estado de chegada (no anterior, restricao em
 * andamento e semaforo) e segue ate cada rua que entra no destino ter chegado ou a fila acabar. E o que a sequencia
 * precisa: a chegada mais barata pode deixar o trecho seguinte mais caro (TASK-BG-085).
 */
const searchFrom = (
  graph: RoadGraph,
  sources: readonly SearchSource[],
  goals: ReadonlySet<NodeId>,
  costs: TimeCosts,
  context: TimeSearchContext,
  heuristicGoal: LatLng | null,
  allArrivals: boolean
): Map<NodeId, Arrival[]> => {
  const { coords, adj } = graph;
  const { junctions, clusterOf, centroids } = context;
  const maxSpeed = (Math.max(costs.otherRoadSpeedKmH, ...Object.values(costs.classSpeedsKmH)) * 1000) / 3600;
  const heuristic = (id: NodeId): number => {
    if (!heuristicGoal) return 0;
    const c = coords.get(id);
    return c ? haversine(c, heuristicGoal) / maxSpeed : 0;
  };

  /** Custo de sair de `node` (chegando de `fromNode`) pela aresta, com o grupo de semaforos vigente. */
  const step = (
    fromNode: NodeId | null,
    node: NodeId,
    edge: { to: NodeId; weight: number; highway?: string; isRoundabout?: boolean; noMotorVehicle?: boolean },
    cluster: number | null,
    inboundRoundabout: boolean
  ): Step => {
    const travelSeconds = edge.weight / speedMps(edge.highway, costs);
    let turn: Step["turn"] = null;
    const fromCoord = fromNode !== null ? coords.get(fromNode) : undefined;
    const curCoord = coords.get(node);
    const nextCoord = coords.get(edge.to);
    if (fromCoord && curCoord && nextCoord) {
      const angle = fromNode === edge.to ? 180 : signedTurnAngle(fromCoord, curCoord, nextCoord);
      turn = turnSeconds(angle, junctions.has(node), inboundRoundabout || edge.isRoundabout === true, costs);
    }
    let nextCluster = cluster;
    if (nextCluster !== null && nextCoord && haversine(nextCoord, centroids[nextCluster]) > costs.signalForgetMeters) nextCluster = null;
    const signalCluster = clusterOf.get(edge.to);
    let signalCharged = false;
    if (signalCluster !== undefined && signalCluster !== nextCluster) {
      signalCharged = true;
      nextCluster = signalCluster;
    } else if (signalCluster !== undefined) {
      nextCluster = signalCluster;
    }
    const seconds = travelSeconds + (turn?.seconds ?? 0) + (signalCharged ? costs.signalSeconds : 0);
    const metersToSearchSeconds = 1 / speedMps(undefined, costs);
    let searchPenalty = 0;
    let protections = 0;
    if (fromCoord && curCoord && nextCoord && !edge.isRoundabout && turnAngle(fromCoord, curCoord, nextCoord) > costs.protectionTurnAngleDegrees) {
      searchPenalty += costs.protectionTurnMeters * metersToSearchSeconds;
      protections++;
    }
    if (edge.noMotorVehicle) {
      searchPenalty += costs.protectionNoMotorVehicleMeters * metersToSearchSeconds;
      protections++;
    }
    return { seconds, searchPenalty, meters: edge.weight, travelSeconds, turn, signalCharged, nextCluster, protections };
  };

  interface Frontier extends SearchState {
    readonly priority: number;
  }

  const results = new Map<NodeId, Arrival[]>();
  const pending = new Set([...goals].filter((g) => coords.has(g)));
  const gScore = new Map<string, number>();
  /** Partida de cada chave de estado inicial; duas partidas no mesmo estado ficam com a mais barata. */
  const sourceOf = new Map<string, number>();
  const open = new MinHeap<Frontier>((a, b) => a.priority - b.priority);
  sources.forEach((source, index) => {
    if (!coords.has(source.state.node)) return;
    const key = keyOf(source.state);
    if (source.g >= (gScore.get(key) ?? Infinity)) return;
    gScore.set(key, source.g);
    sourceOf.set(key, index);
    open.push({ ...source.state, priority: source.g + heuristic(source.state.node) });
  });
  if (open.size === 0) return results;
  const cameFrom = new Map<string, { prev: SearchState; step: Step }>();
  const settled = new Set<string>();

  // So no modo de todas as chegadas: as ruas que entram no destino e as que ja chegaram.
  const goal = allArrivals ? [...pending][0] : undefined;
  const entering = new Set<NodeId>();
  if (goal !== undefined) for (const [from, edges] of adj) if (edges.some((e) => e.to === goal)) entering.add(from);
  const arrived = new Set<NodeId>();
  const arrivalKeys = new Set<string>();

  const trace = (best: SearchState, g: number): Arrival => {
    const path: NodeId[] = [best.node];
    const steps: Step[] = [];
    let cursor: SearchState = best;
    for (;;) {
      const link = cameFrom.get(keyOf(cursor));
      if (!link) break;
      steps.unshift(link.step);
      path.unshift(link.prev.node);
      cursor = link.prev;
    }
    return { state: best, g, source: sourceOf.get(keyOf(cursor)) ?? 0, path, steps };
  };

  while (open.size > 0 && pending.size > 0) {
    const current = open.pop();
    if (!current) break;
    const curKey = keyOf(current);
    if (settled.has(curKey)) continue;
    settled.add(curKey);
    const curG = gScore.get(curKey) ?? Infinity;
    if (pending.has(current.node)) {
      if (!allArrivals) {
        results.set(current.node, [trace(current, curG)]);
        pending.delete(current.node);
        if (pending.size === 0) break;
      } else {
        // O estado inteiro de chegada (rotatoria sai do no anterior): a saida depende de todos eles.
        const arrivalKey = `${current.fromNode ?? ""}|${current.pending ?? ""}|${current.cluster ?? ""}`;
        if (!arrivalKeys.has(arrivalKey)) {
          arrivalKeys.add(arrivalKey);
          results.set(current.node, [...(results.get(current.node) ?? []), trace(current, curG)]);
          if (current.fromNode !== null) arrived.add(current.fromNode);
          if ([...entering].every((n) => arrived.has(n))) break;
        }
      }
    }

    for (const edge of adj.get(current.node) ?? []) {
      if (!coords.has(edge.to)) continue;
      // Conversao proibida pelo OSM (TASK-BG-019): a transicao nao existe.
      if (!isTurnAllowed(graph, current.fromNode, current.node, edge.to)) continue;
      const wayStep = advanceWayRestriction(graph, current.pending, current.fromNode, current.node, edge.to);
      if (!wayStep.allowed) continue;
      const s = step(current.fromNode, current.node, edge, current.cluster, current.inboundRoundabout);
      const next: SearchState = { node: edge.to, fromNode: current.node, cluster: s.nextCluster, inboundRoundabout: edge.isRoundabout === true, pending: wayStep.pending };
      const nextKey = keyOf(next);
      if (settled.has(nextKey)) continue;
      const tentative = curG + s.seconds + s.searchPenalty;
      if (tentative < (gScore.get(nextKey) ?? Infinity)) {
        gScore.set(nextKey, tentative);
        cameFrom.set(nextKey, { prev: current, step: s });
        open.push({ ...next, priority: tentative + heuristic(edge.to) });
      }
    }
  }
  return results;
};

/** Busca de um no de partida, sem historia: a melhor chegada de cada destino ja com parcelas e eventos. */
const searchByTime = (graph: RoadGraph, startId: NodeId, goals: ReadonlySet<NodeId>, costs: TimeCosts, context: TimeSearchContext, heuristicGoal: LatLng | null): Map<NodeId, TimeAwareAStarResult> => {
  const results = new Map<NodeId, TimeAwareAStarResult>();
  for (const [node, [best]] of searchFrom(graph, [{ state: startState(startId, context), g: 0 }], goals, costs, context, heuristicGoal, false)) {
    results.set(node, summarize(graph, costs, best.path, best.steps, null));
  }
  return results;
};

/**
 * Caminho mais rapido de `startId` a `goalId`, com custo em segundos e as parcelas do tempo.
 * Sem caminho (ou ponta fora da malha): `{ path: null, durationSeconds: Infinity }`.
 */
export const timeAwareAStar = (graph: RoadGraph, startId: NodeId, goalId: NodeId, options: TimeAwareAStarOptions): TimeAwareAStarResult => {
  const costs = options.costs ?? DEFAULT_TIME_COSTS;
  const goal = graph.coords.get(goalId);
  if (!graph.coords.has(startId) || !goal) return NO_PATH();
  const context = options.context ?? prepareTimeSearch(graph, options.signals, costs);
  const result = searchByTime(graph, startId, new Set([goalId]), costs, { ...context, junctions: options.junctions ?? context.junctions }, options.heuristic === false ? null : goal);
  return result.get(goalId) ?? NO_PATH();
};

/** Caminhos mais rapidos de `startId` ate todos os `goals` numa busca so (Dijkstra um-para-muitos). */
export const timeAwareOneToMany = (graph: RoadGraph, startId: NodeId, goals: ReadonlySet<NodeId>, options: TimeAwareAStarOptions): Map<NodeId, TimeAwareAStarResult> => {
  const costs = options.costs ?? DEFAULT_TIME_COSTS;
  const context = options.context ?? prepareTimeSearch(graph, options.signals, costs);
  return searchByTime(graph, startId, goals, costs, context, null);
};

/**
 * Sequencia de paradas avaliada de uma vez (TASK-BG-085). Cada trecho parte de como o veiculo chegou a
 * parada anterior: sair no sentido contrario paga o retorno, e a conversao proibida num cruzamento onde a
 * parada cai continua proibida. Programacao dinamica sobre o estado de chegada: cada parada guarda a melhor
 * chegada por rua de chegada, o trecho seguinte parte de todas, e no fim vence o menor total, mesmo que
 * uma chegada mais cara num trecho torne o seguinte mais barato.
 *
 * Devolve um resultado por trecho (`nodes.length - 1`), na ordem; paradas iguais em seguida dao trecho
 * vazio. Trecho sem caminho volta sem caminho (`path: null`) e so ele: a sequencia recomeca na parada
 * seguinte sem direcao de chegada, para um trecho desligado nao desfazer a continuidade dos outros.
 * Ponta fora da malha: `null` (quem chama decide voltar aos pares).
 */
export const timeAwareSequence = (graph: RoadGraph, nodes: readonly NodeId[], options: TimeAwareAStarOptions): TimeAwareAStarResult[] | null => {
  if (nodes.some((n) => !graph.coords.has(n))) return null;
  if (nodes.length < 2) return [];
  const costs = options.costs ?? DEFAULT_TIME_COSTS;
  const prepared = options.context ?? prepareTimeSearch(graph, options.signals, costs);
  const context = { ...prepared, junctions: options.junctions ?? prepared.junctions };

  interface Entry {
    readonly state: SearchState;
    readonly g: number;
    /** Trecho que chegou aqui e a entrada da camada anterior de onde saiu. */
    readonly back: { readonly prev: number; readonly path: NodeId[]; readonly steps: Step[]; readonly prevNode: NodeId | null } | null;
  }
  const legs: TimeAwareAStarResult[] = new Array(nodes.length - 1);
  /** Camadas da cadeia em curso; a camada i e a parada `chainStart + i`. */
  let layers: Entry[][] = [[{ state: startState(nodes[0], context), g: 0, back: null }]];
  let chainStart = 0;
  /** Fecha a cadeia em curso: a melhor chegada a ultima parada e, de tras para frente, os trechos dela. */
  const closeChain = (): void => {
    const last = layers[layers.length - 1];
    let index = last.reduce((best, e, i) => (e.g < last[best].g ? i : best), 0);
    for (let i = layers.length - 1; i > 0; i--) {
      const back = layers[i][index].back!;
      legs[chainStart + i - 1] = summarize(graph, costs, back.path, back.steps, back.prevNode);
      index = back.prev;
    }
  };

  for (let k = 1; k < nodes.length; k++) {
    const previous = layers[layers.length - 1];
    if (nodes[k] === nodes[k - 1]) {
      layers.push(previous.map((e, i) => ({ state: e.state, g: e.g, back: { prev: i, path: [nodes[k]], steps: [], prevNode: e.state.fromNode } })));
      continue;
    }
    const arrivals =
      searchFrom(
        graph,
        previous.map((e) => ({ state: e.state, g: e.g })),
        new Set([nodes[k]]),
        costs,
        context,
        graph.coords.get(nodes[k])!,
        true
      ).get(nodes[k]) ?? [];
    if (arrivals.length === 0) {
      closeChain();
      legs[k - 1] = NO_PATH();
      layers = [[{ state: startState(nodes[k], context), g: 0, back: null }]];
      chainStart = k;
      continue;
    }
    layers.push(arrivals.map((a) => ({ state: a.state, g: a.g, back: { prev: a.source, path: a.path, steps: a.steps, prevNode: previous[a.source].state.fromNode } })));
  }
  closeChain();
  return legs;
};
