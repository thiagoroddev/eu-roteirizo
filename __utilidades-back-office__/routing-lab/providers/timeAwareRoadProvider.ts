/**
 * providers/timeAwareRoadProvider.ts - Provedor viario "A* por tempo" do laboratorio (TASK-SPIKE-006, prototipo).
 *
 * Mesmo contrato e mesmo map-matching do LocalRoadProvider, mas o caminho e a duracao saem do
 * timeAwareAStar: deslocamento por classe de via, conversoes e semaforos. A duracao entra na matriz, e
 * com a formula de tempo modelado as receitas passam a decidir caminho e ordem pelo menor tempo.
 */

import type { LatLng } from "../../../src/types/routing";
import type { NodeId, RoadGraph } from "../../../src/utils/routing/graph";
import { pathToLatLngs } from "../../../src/utils/routing/graph";
import { matchToGraph } from "../../../src/utils/routing/match";
import { haversine } from "../../../src/utils/routing/geo";
import type { Coordinate } from "../core/types";
import type { RoadRouteSegment, RoadRoutingProvider } from "./localRoadProvider";
import { prepareTimeSearch, timeAwareAStar, timeAwareOneToMany, timeAwareSequence, type TimeAwareAStarResult, type TimeCosts, type TimeSearchContext } from "./timeAwareAStar";
import { resolveTimeCosts, timeCostsId, type TimeCostsInput } from "./timeCostSettings";

/** Chave de coordenada para o cache da matriz preparada (~1 cm). */
const coordKey = (c: Coordinate): string => `${c.lat.toFixed(7)},${c.lng.toFixed(7)}`;

export interface TimeAwareRoadProviderOptions {
  /** Ids OSM dos nos com semaforo. Vazio: o motor roda sem semaforos (e diz isso no profileId). */
  readonly signals?: ReadonlySet<NodeId>;
  /** Custos parciais sobre os padroes (premissas da rodada, TASK-RF-101). */
  readonly costs?: TimeCostsInput;
  /** Se verdadeiro, usa estimativa urbana finita quando o par e inacessivel no grafo OSM. */
  readonly fallbackOnUnreachable?: boolean;
}

export class TimeAwareRoadProvider implements RoadRoutingProvider {
  public readonly providerId: string = "local-road-time";
  public readonly profileId: string;
  private readonly graph: RoadGraph | null;
  private readonly signals: ReadonlySet<NodeId>;
  private readonly costs: TimeCosts;
  private readonly context: TimeSearchContext;
  private readonly fallbackOnUnreachable: boolean;
  /** Trechos calculados por `preparar`, por par de coordenadas. */
  private readonly prepared = new Map<string, RoadRouteSegment>();
  /** Pares respondidos pelo cache preparado e pares calculados um a um (para a medicao). */
  public readonly stats = { preparedHits: 0, pairwiseSearches: 0 };
  /** Malha já com os pontos da matriz encaixados, para a mesma busca em Rust. */
  private preparedSnapshot: { graph: RoadGraph; points: readonly Coordinate[]; nodeOf: ReadonlyMap<string, NodeId> } | null = null;

  constructor(graph: RoadGraph | null, options?: TimeAwareRoadProviderOptions) {
    this.graph = graph;
    this.signals = options?.signals ?? new Set();
    // A velocidade da bancada (A* normal) nao entra: com 45 km/h a avenida ia a 72 km/h (TASK-RF-091).
    this.costs = resolveTimeCosts(options?.costs);
    this.context = graph ? prepareTimeSearch(graph, this.signals, this.costs) : { junctions: new Set(), clusterOf: new Map(), centroids: [] };
    this.fallbackOnUnreachable = options?.fallbackOnUnreachable ?? false;
    const c = this.costs;
    // costs= identifica todos os custos (chave do cache da matriz); os outros campos sao para leitura humana.
    this.profileId = `time:costs=${timeCostsId(c)}:speed=${c.classSpeedsKmH.residential ?? c.otherRoadSpeedKmH}:turn=${c.turnPenaltySeconds}:uturn=${c.uTurnSeconds}:signal=${c.signalSeconds}:signals=${this.signals.size}:fallback=${this.fallbackOnUnreachable}`;
  }

  private fallback(from: Coordinate, to: Coordinate): RoadRouteSegment {
    if (!this.fallbackOnUnreachable) {
      return {
        distanceMeters: Infinity,
        durationSeconds: Infinity,
        path: [],
        streetNames: [],
        isConnected: false,
        evidence: {
          source: "unavailable",
          category: "unavailable",
          providerId: this.providerId,
          profileId: this.profileId,
          reason: "unreachable-no-network-path",
          isNetworkProven: false,
          isCoincident: false,
        },
      };
    }
    const distanceMeters = Math.max(10, Math.round(haversine(from as LatLng, to as LatLng) * 1.35));
    const durationSeconds = Math.max(2, Math.round(distanceMeters / ((this.costs.otherRoadSpeedKmH * 1000) / 3600)));
    return {
      distanceMeters,
      durationSeconds,
      path: [from, to],
      streetNames: ["Conexão Urbana Estimada"],
      isConnected: true,
      evidence: {
        source: "fallback",
        category: "estimated",
        providerId: this.providerId,
        profileId: this.profileId,
        reason: "unreachable-fallback-urban-estimate",
        isNetworkProven: false,
        isCoincident: false,
      },
    };
  }

  public findRoute(from: Coordinate, to: Coordinate): RoadRouteSegment {
    if (from.lat === to.lat && from.lng === to.lng) {
      return {
        distanceMeters: 0,
        durationSeconds: 0,
        path: [from],
        streetNames: [],
        isConnected: true,
        evidence: { source: "coincident", category: "network", providerId: this.providerId, profileId: this.profileId, reason: "coincident-coordinates", isNetworkProven: true, isCoincident: true },
      };
    }
    const cached = this.prepared.get(`${coordKey(from)}->${coordKey(to)}`);
    if (cached) {
      this.stats.preparedHits++;
      return cached;
    }
    if (!this.graph || this.graph.coords.size === 0) return this.fallback(from, to);
    const fromMatch = matchToGraph(this.graph, from as LatLng);
    if (!fromMatch) return this.fallback(from, to);
    const toMatch = matchToGraph(fromMatch.graph, to as LatLng);
    if (!toMatch) return this.fallback(from, to);

    this.stats.pairwiseSearches++;
    const result = timeAwareAStar(toMatch.graph, fromMatch.node, toMatch.node, { signals: this.signals, costs: this.costs, context: this.context });
    return this.toSegment(from, to, toMatch.graph, result);
  }

  /** Encaixa os pontos na malha, sem calcular caminhos. A busca em Rust usa este encaixe. */
  public encaixar(points: readonly Coordinate[]): void {
    this.preparedSnapshot = null;
    this.prepared.clear();
    if (!this.graph || this.graph.coords.size === 0) return;
    const unique = [...new Map(points.map((p) => [coordKey(p), p])).values()];
    let graph = this.graph;
    const nodeOf = new Map<string, NodeId>();
    for (const p of unique) {
      const match = matchToGraph(graph, p as LatLng);
      if (!match) continue;
      graph = match.graph;
      nodeOf.set(coordKey(p), match.node);
    }
    this.preparedSnapshot = { graph, points: unique, nodeOf };
  }

  /**
   * Matriz de uma vez: todos os pontos entram numa copia so da malha e cada origem roda uma busca
   * um-para-muitos (N buscas em vez de N²). `findRoute` passa a responder do cache para esses pares.
   */
  public preparar(points: readonly Coordinate[]): void {
    this.encaixar(points);
    const fitted = this.preparedSnapshot;
    if (!fitted) return;
    const { graph, nodeOf } = fitted;
    const unique = fitted.points;
    const targets = new Set(nodeOf.values());
    for (const from of unique) {
      const source = nodeOf.get(coordKey(from));
      if (source === undefined) continue;
      const results = timeAwareOneToMany(graph, source, targets, { signals: this.signals, costs: this.costs, context: this.context });
      for (const to of unique) {
        if (to === from) continue;
        const target = nodeOf.get(coordKey(to));
        const result = target === undefined ? undefined : results.get(target);
        if (result?.path) this.prepared.set(`${coordKey(from)}->${coordKey(to)}`, this.toSegment(from, to, graph, result));
      }
    }
  }

  /** O que o A* por tempo em Rust precisa para repetir a matriz desta preparação. */
  public matrixSnapshot(): { graph: RoadGraph; points: readonly Coordinate[]; nodeOf: ReadonlyMap<string, NodeId>; costs: TimeCosts; context: TimeSearchContext } | null {
    if (!this.preparedSnapshot) return null;
    return { ...this.preparedSnapshot, costs: this.costs, context: this.context };
  }

  /** Duração já guardada por `preparar`, sem disparar outra busca. */
  public preparedDuration(from: Coordinate, to: Coordinate): number | undefined {
    return this.prepared.get(`${coordKey(from)}->${coordKey(to)}`)?.durationSeconds;
  }

  /**
   * Trechos de uma sequencia inteira numa copia so da malha, cada um partindo de como o veiculo chegou a
   * parada anterior (TASK-BG-085): retorno na saida pago, restricao do cruzamento respeitada, chegada
   * escolhida pelo total. Trecho sem caminho vai sozinho por pares; ponto fora da malha: `null`, e o
   * avaliador volta aos pares em todos.
   */
  public findSequence(points: readonly Coordinate[]): RoadRouteSegment[] | null {
    if (points.length < 2) return [];
    if (!this.graph || this.graph.coords.size === 0) return null;
    let graph = this.graph;
    const nodeOf = new Map<string, NodeId>();
    for (const p of points) {
      if (nodeOf.has(coordKey(p))) continue;
      const match = matchToGraph(graph, p as LatLng);
      if (!match) return null;
      graph = match.graph;
      nodeOf.set(coordKey(p), match.node);
    }
    const legs = timeAwareSequence(
      graph,
      points.map((p) => nodeOf.get(coordKey(p))!),
      { signals: this.signals, costs: this.costs, context: this.context }
    );
    if (!legs) return null;
    return legs.map((leg, i) => {
      const from = points[i];
      const to = points[i + 1];
      // Ponto repetido ou trecho sem caminho na malha: so ele vai por pares (com a estimativa urbana, se ligada).
      if ((from.lat === to.lat && from.lng === to.lng) || !leg.path) return this.findRoute(from, to);
      return this.toSegment(from, to, graph, leg, "osm-graph-time-astar-sequence");
    });
  }

  private toSegment(from: Coordinate, to: Coordinate, graph: RoadGraph, result: TimeAwareAStarResult, reason = "osm-graph-time-astar"): RoadRouteSegment {
    if (!result.path) return this.fallback(from, to);
    const streetNames = new Set<string>();
    for (let i = 0; i < result.path.length - 1; i++) {
      const edge = (graph.adj.get(result.path[i]) ?? []).find((e) => e.to === result.path![i + 1]);
      if (edge?.wayName && edge.wayName !== "via") streetNames.add(edge.wayName);
    }

    return {
      distanceMeters: result.distanceMeters,
      durationSeconds: result.durationSeconds,
      path: [from, ...pathToLatLngs(graph, result.path), to],
      streetNames: Array.from(streetNames),
      isConnected: true,
      timeBreakdown: result.breakdown,
      timeEvents: result.events,
      evidence: { source: "network", category: "network", providerId: this.providerId, profileId: this.profileId, reason, isNetworkProven: true, isCoincident: false },
    };
  }
}
