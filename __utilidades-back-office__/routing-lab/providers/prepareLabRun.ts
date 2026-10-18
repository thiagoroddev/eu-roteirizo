import type { ExportedRouteReference, OperationalAssumptions, RoutingEngineId, Scenario } from "../core/types";
import type { Coordinate } from "../core/types";
import type { LabRunEventPublisher } from "../core/runEvents";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { resolveExecutionConfiguration } from "../core/executionConfiguration";
import { collectScenarioPoints } from "../core/scenario";
import { assignVehicleAnchors } from "../core/vehicleAnchor";
import { computeRoadGraphFingerprint } from "../core/manifest";
import { LocalRoadProvider, type RoadRoutingProvider } from "./localRoadProvider";
import { LocalWalkingProvider, type WalkingRoutingProvider } from "./localWalkingProvider";
import { SyntheticRoadProvider } from "./syntheticRoadProvider";
import { TimeAwareRoadProvider } from "./timeAwareRoadProvider";
import { fetchTrafficSignals, type TrafficSignalsResult } from "./trafficSignals";
import { ValhallaClient, ValhallaRoadProvider, ValhallaWalkingProvider } from "./valhallaProvider";

type EffectiveProviderConfiguration = Pick<ReturnType<typeof resolveExecutionConfiguration>, "assumptions" | "budget" | "endpoints" | "routingEngine">;

export interface PrepareLabRunOptions {
  readonly scenario: Scenario;
  readonly roadGraph?: RoadGraph | null;
  readonly configuration: EffectiveProviderConfiguration;
  readonly reference?: ExportedRouteReference;
  /** Worker receives the fingerprint computed by the UI; CLI derives the same value here. */
  readonly roadGraphFingerprint?: string;
  readonly trafficSignals?: ReadonlySet<number>;
  readonly valhallaUrl?: string;
  readonly signal?: AbortSignal;
  readonly onEvent?: LabRunEventPublisher;
}

export interface PreparedLabRun {
  readonly scenario: Scenario;
  readonly anchorDiagnostics: readonly string[];
  readonly hasGraph: boolean;
  readonly roadProvider: RoadRoutingProvider;
  readonly walkingProvider: WalkingRoutingProvider;
  readonly roadGraphFingerprint: string;
  readonly valhallaClient?: ValhallaClient;
  readonly valhallaPoints?: readonly Coordinate[];
  readonly timeProviderStats: TimeAwareRoadProvider["stats"] | null;
  readonly trafficSignals?: TrafficSignalsResult | { readonly ids: ReadonlySet<number>; readonly source: "injected" };
}

function fingerprintFor(engine: RoutingEngineId, graph: RoadGraph | null | undefined, hasGraph: boolean): string {
  if (engine === "valhalla") return "valhalla:local";
  if (!hasGraph) return "synthetic_geodesic_v1";
  return `${computeRoadGraphFingerprint(graph!)}${engine === "local-time" ? ":time" : ""}`;
}

/** Prepares the same anchored scenario and providers for the Node CLI and browser worker. */
export async function prepareLabRun(options: PrepareLabRunOptions): Promise<PreparedLabRun> {
  const { configuration } = options;
  const engine = configuration.routingEngine;
  const roadGraph = options.roadGraph;
  const hasGraph = !!roadGraph?.coords && roadGraph.coords.size > 0;
  const anchorAssignment = assignVehicleAnchors(options.scenario, hasGraph ? roadGraph : null);
  const scenario = anchorAssignment.scenario;
  const signal = options.signal ?? configuration.budget?.abortSignal;
  const roadGraphFingerprint = options.roadGraphFingerprint ?? fingerprintFor(engine, roadGraph, hasGraph);

  if (engine === "valhalla") {
    const client = new ValhallaClient(options.valhallaUrl, { onEvent: options.onEvent });
    const assumptions = configuration.assumptions;
    const walkingSpeedMps = assumptions.walkingSpeedMps > 0 ? assumptions.walkingSpeedMps : 1.0;
    const roadProvider = new ValhallaRoadProvider(client, {
      autoOptions: assumptions.valhallaAdvanced?.auto,
      valhallaAdvanced: assumptions.valhallaAdvanced,
    });
    const walkingProvider = new ValhallaWalkingProvider(client, {
      walkingSpeedMps,
      pedestrianOptions: assumptions.valhallaAdvanced?.pedestrian,
      valhallaAdvanced: assumptions.valhallaAdvanced,
      roadGraph: hasGraph ? roadGraph : null,
    });
    const valhallaPoints = collectScenarioPoints(scenario, configuration.endpoints, options.reference);
    if (valhallaPoints.length > 0) {
      await roadProvider.preparar(valhallaPoints, signal);
      await walkingProvider.preparar(valhallaPoints, signal);
    }
    return {
      scenario,
      anchorDiagnostics: anchorAssignment.diagnostics,
      hasGraph,
      roadProvider,
      walkingProvider,
      roadGraphFingerprint,
      valhallaClient: client,
      valhallaPoints,
      timeProviderStats: null,
    };
  }

  const assumptions = configuration.assumptions as Partial<OperationalAssumptions>;
  const vehicleSpeedKmH = assumptions.vehicleSpeedKmH !== undefined && Number.isFinite(assumptions.vehicleSpeedKmH) && assumptions.vehicleSpeedKmH > 0 ? assumptions.vehicleSpeedKmH : undefined;
  const walkingSpeedMps = assumptions.walkingSpeedMps !== undefined && Number.isFinite(assumptions.walkingSpeedMps) && assumptions.walkingSpeedMps > 0 ? assumptions.walkingSpeedMps : undefined;
  const graphForProviders = hasGraph ? roadGraph! : null;
  // Com malha, par sem caminho não é estimado (TASK-BG-093); sem malha (modo sintético) tudo é estimativa de propósito.

  if (engine === "local-time" && hasGraph) {
    let south = Infinity;
    let west = Infinity;
    let north = -Infinity;
    let east = -Infinity;
    for (const coord of roadGraph!.coords.values()) {
      south = Math.min(south, coord.lat);
      west = Math.min(west, coord.lng);
      north = Math.max(north, coord.lat);
      east = Math.max(east, coord.lng);
    }
    const fetchedSignals = options.trafficSignals ? undefined : await fetchTrafficSignals({ south, west, north, east }, { signal });
    const signalIds = options.trafficSignals ?? fetchedSignals?.ids ?? new Set<number>();
    // Sem estimativa: par sem caminho na malha volta como sem caminho e a receita falha com o motivo (TASK-BG-093).
    // Custos do A* por tempo das premissas (TASK-RF-101); validados em resolveExecutionConfiguration.
    const timeProvider = new TimeAwareRoadProvider(roadGraph!, { signals: signalIds, costs: assumptions.timeCosts });
    timeProvider.preparar(collectScenarioPoints(scenario, configuration.endpoints, options.reference));
    return {
      scenario,
      anchorDiagnostics: anchorAssignment.diagnostics,
      hasGraph,
      roadProvider: timeProvider,
      walkingProvider: new LocalWalkingProvider(graphForProviders, { fallbackOnUnreachable: !hasGraph, walkingSpeedMps }),
      roadGraphFingerprint,
      timeProviderStats: timeProvider.stats,
      trafficSignals: fetchedSignals ?? (options.trafficSignals ? { ids: options.trafficSignals, source: "injected" } : undefined),
    };
  }

  return {
    scenario,
    anchorDiagnostics: anchorAssignment.diagnostics,
    hasGraph,
    roadProvider: hasGraph ? new LocalRoadProvider(graphForProviders, { vehicleSpeedKmH }) : new SyntheticRoadProvider({ vehicleSpeedKmH }),
    walkingProvider: new LocalWalkingProvider(graphForProviders, { fallbackOnUnreachable: !hasGraph, walkingSpeedMps }),
    roadGraphFingerprint,
    timeProviderStats: null,
  };
}
