/**
 * Tipos fundamentais e canônicos do Laboratório de Roteirização Experimental (routing-lab).
 *
 * Contratos puros de dados sem dependência de React, DOM, IndexedDB ou Node fs.
 */

import type { DeliveryPoint, PlannedRoute } from "../../../src/types/routing";
import type { TimeCostsInput } from "../providers/timeCostSettings";

export interface Coordinate {
  readonly lat: number;
  readonly lng: number;
}

export interface PathEndpoint {
  readonly position: Coordinate;
  readonly segment?: readonly [Coordinate, Coordinate];
  readonly streetName?: string;
}

export interface NormalizedPackage {
  readonly id: string;
  readonly trackingNumber?: string;
  readonly sequence?: number;
  readonly addressRaw?: string;
  /** Coluna "Location Type" da planilha, como veio. Só apresentação: é o fallback de resolveLocationType do app normal. */
  readonly locationType?: string;
  readonly originalIndex?: number;
  readonly deliveryUnitKey?: string;
}

export interface NormalizedDelivery {
  readonly id: string;
  readonly pointId: string;
  readonly coordinate: Coordinate;
  readonly roadProjection: PathEndpoint;
  readonly estimatedAccessMeters: number;
  readonly packages: readonly NormalizedPackage[];
  readonly importedSequence: number;
  readonly notes?: string;
}

export type LabStopKind = "singleton" | "grouped";

export interface LabStop {
  readonly id: string;
  readonly anchor: PathEndpoint;
  readonly deliveryIds: readonly string[];
  readonly packageCount: number;
  readonly kind: LabStopKind;
  readonly importedSequence?: number;
  readonly notes?: string;
}

export interface RouteReferenceCoverage {
  readonly plannedDeliveryIds: readonly string[];
  readonly unplannedDeliveryIds: readonly string[];
  readonly isComplete: boolean;
  readonly isPartial: boolean;
  readonly isEmpty: boolean;
  readonly universeDeliveryCount: number;
  readonly plannedDeliveryCount: number;
  readonly unknownUniverse: boolean;
}

export interface ExportedRouteReference {
  readonly routeName: string;
  readonly stops: readonly LabStop[];
  readonly sequence: readonly string[];
  readonly coverage: RouteReferenceCoverage;
  readonly startEndpoint?: EndpointPolicy;
  readonly sourceFileName?: string;
  readonly exportedAt?: string;
  readonly orderSource?: "rows" | "points";
  readonly sourceRoute?: PlannedRoute;
  readonly sourcePoints?: readonly DeliveryPoint[];
  /** Problemas de cobertura: impedem a referência de ser completa. */
  readonly diagnostics?: readonly string[];
  /**
   * Ajustes da conversão para endereços canônicos (TASK-BG-055): mesmo prédio em duas paradas, parada que
   * ficou vazia, planejado e ignorado. São avisos: não tiram a completude.
   */
  readonly migrationWarnings?: readonly string[];
}

export type EndpointPolicyKind = "free" | "fixedDelivery" | "externalCoordinate" | "returnToOrigin";

export interface EndpointPolicy {
  readonly kind: EndpointPolicyKind;
  readonly deliveryId?: string;
  readonly externalCoordinate?: Coordinate;
  readonly roadProjection?: PathEndpoint;
}

export interface ScenarioEndpoints {
  readonly start: EndpointPolicy;
  readonly end: EndpointPolicy;
}

export type ExecutionState = "queued" | "running" | "completed" | "failed" | "cancelled" | "timedOut";

export type TechnicalValidity = "valid" | "invalid" | "incomplete" | "unsupported";

export type HumanConclusion = "pending" | "accepted" | "rejected";

export type PathQualityCategory = "network" | "estimated" | "unavailable";

export type PathEvidenceSource = "network" | "synthetic" | "fallback" | "unavailable" | "coincident";

export interface PathEvidence {
  readonly source: PathEvidenceSource;
  readonly category: PathQualityCategory;
  readonly providerId: string;
  readonly profileId?: string;
  readonly reason?: string;
  readonly isNetworkProven: boolean;
  readonly isCoincident: boolean;
}

export interface RouteLeg {
  readonly fromDeliveryId: string | null;
  readonly toDeliveryId: string | null;
  readonly vehiclePathCoordinates: readonly Coordinate[];
  readonly vehicleDistanceMeters: number;
  readonly vehicleDurationSeconds: number;
  readonly walkDistanceMeters: number;
  /** Trecho final até o pino do endereço de chegada, como a conta usa (ida e volta pela política); fora de walkDistanceMeters (TASK-BG-043). */
  readonly accessWalkMeters?: number;
  readonly status: "connected" | "missing" | "estimatedAccess";
  readonly streetNames: readonly string[];
  readonly evidence?: PathEvidence;
  /** Parcelas do tempo do veiculo no trecho (motor A* por tempo; Valhalla lido do trace_attributes, TASK-BG-063). */
  readonly timeBreakdown?: TimeBreakdown;
  /** Eventos do trecho, na ordem (A* por tempo; Valhalla, com semaforo em 0 s). */
  readonly timeEvents?: readonly TimeEvent[];
}

/** A manually entered field measurement tied to a specific displayed vehicle path. */
export interface ObservedTravelSample {
  readonly measurementId: string;
  readonly durationSeconds: number;
  readonly observedAt: string;
  readonly followedDisplayedPath: true;
  readonly vehicleProfile?: string;
  readonly conditionsNotes?: string;
}

/** A directed route geometry and its independent observed travel samples. */
export interface ObservedTravelPath {
  readonly schemaVersion: 1;
  readonly fingerprint: string;
  readonly fromDeliveryId: string | null;
  readonly toDeliveryId: string | null;
  readonly coordinates: readonly Coordinate[];
  readonly samples: readonly ObservedTravelSample[];
}

/** Quantidade e segundos de um tipo de parcela do tempo do veiculo (motor A* por tempo). */
export interface TimeComponent {
  count: number;
  seconds: number;
}

/** Parcelas do tempo de um trecho no motor A* por tempo (TASK-SPIKE-006, TASK-RF-091). */
export interface TimeBreakdown {
  readonly travel: TimeComponent;
  /** Cruzamentos atravessados em frente (custo quase zero, contados para a auditoria). */
  readonly straight: TimeComponent;
  readonly rightTurns: TimeComponent;
  readonly leftTurns: TimeComponent;
  readonly uTurns: TimeComponent;
  readonly signals: TimeComponent;
  /**
   * Protecao contra conversao proibida paga no caminho escolhido (curva acima de 110 graus, via fechada
   * para carro; TASK-BG-019). Pesa so na escolha do caminho: NAO entra no tempo do trecho.
   */
  readonly protections: TimeComponent;
  /**
   * De onde vieram as parcelas: ausente = estimadas pelo A* por tempo; "valhalla" = segundos que o Valhalla somou
   * em cada cruzamento (trace_attributes; semaforo nao soma tempo nele, TASK-BG-063).
   */
  readonly source?: "valhalla";
}

export type TimeEventKind = "signal" | "right" | "left" | "uTurn";

/** Um evento que somou tempo no trecho, na ordem do caminho (linha do tempo da TASK-RF-091). */
export interface TimeEvent {
  readonly kind: TimeEventKind;
  /** Segundos que o evento somou. */
  readonly seconds: number;
  /** Metros percorridos no trecho ate o evento. */
  readonly atMeters: number;
  /** Segundos decorridos no trecho ate o evento (antes de somar o proprio evento). */
  readonly atSeconds: number;
  readonly position: Coordinate;
  /** Rua de chegada e de saida (conversao) ou rua do semaforo. */
  readonly fromStreet?: string;
  readonly toStreet?: string;
}

export interface CanonicalRouteMetrics {
  readonly vehicleDistanceMeters: number;
  readonly vehicleTravelSeconds: number;
  readonly walkStreetMeters: number;
  readonly estimatedAccessMeters: number;
  readonly walkingSeconds: number;
  readonly serviceSeconds: number;
  readonly stopOverheadSeconds: number;
  readonly stopCount: number;
  readonly deliveryCount: number;
  readonly packageCount: number;
  readonly waitSeconds: number;
  readonly totalModeledTimeSeconds: number;
}

export type ServiceTimeModel = "app_profile" | "per_point_and_package" | "legacy_constant";

/** "local-time": A* por tempo, prototipo da TASK-SPIKE-006. */
export type RoutingEngineId = "local" | "valhalla" | "local-time";

export interface ValhallaAutoOptions {
  /** Velocidade máxima permitida para o veículo em km/h (corta vias de trânsito rápido). */
  readonly top_speed?: number;
  /** Penalidade em segundos adicionada a cruzamentos controlados por semáforo. */
  readonly traffic_signal_penalty?: number;
  /** Penalidade em segundos adicionada a conversões e manobras na via. */
  readonly maneuver_penalty?: number;
  /** Fator de preferência por rodovias/vias expressas (0.0 a 1.0). */
  readonly use_highways?: number;
  /** Fator de preferência por vias com pedágio (0.0 a 1.0). */
  readonly use_tolls?: number;
  /** Penalidade em segundos adicionada ao acessar vias de serviço residenciais ou comerciais. */
  readonly service_penalty?: number;
  /** Penalidade em segundos para travessia entre países/fronteiras. */
  readonly country_crossing_penalty?: number;
}

export interface ValhallaPedestrianOptions {
  /** Velocidade de caminhada do entregador a pé em km/h. */
  readonly walking_speed?: number;
  /** Penalidade em segundos para subir ou descer escadarias/degraus mapeados. */
  readonly step_penalty?: number;
  /** Penalidade em segundos para travessia de faixas de pedestre e cruzamentos viários a pé. */
  readonly crossing_penalty?: number;
  /** Fator de tolerância a subidas/declives acentuados (0.0 a 1.0). */
  readonly use_hills?: number;
  /** Penalidade em segundos para entrar em passagens de serviço a pé. */
  readonly service_penalty?: number;
}

export interface ValhallaAdvancedOptions {
  readonly auto?: ValhallaAutoOptions;
  readonly pedestrian?: ValhallaPedestrianOptions;
}

export const DEFAULT_VALHALLA_ADVANCED_OPTIONS: ValhallaAdvancedOptions = {
  auto: {
    top_speed: 50,
    traffic_signal_penalty: 15,
    maneuver_penalty: 5,
    use_highways: 0.5,
    use_tolls: 0.0,
    service_penalty: 15,
  },
  pedestrian: {
    walking_speed: 3.6,
    step_penalty: 10,
    crossing_penalty: 15,
    use_hills: 0.5,
    service_penalty: 0,
  },
};

export interface OperationalAssumptions {
  readonly version: string;
  readonly routingEngine?: RoutingEngineId;
  readonly walkingSpeedMps: number;
  readonly vehicleSpeedKmH?: number;
  readonly stopOverheadSeconds: number;
  readonly serviceTimeModel: ServiceTimeModel;
  readonly baseDeliverySeconds: number;
  readonly additionalPackageSeconds: number;
  readonly accessPolicy: "round_trip" | "one_way";
  readonly valhallaAdvanced?: ValhallaAdvancedOptions;
  /** Custos do A* por tempo que diferem do padrao (TASK-RF-101); catalogo em providers/timeCostSettings.ts. */
  readonly timeCosts?: TimeCostsInput;
}

export const DEFAULT_OPERATIONAL_ASSUMPTIONS: OperationalAssumptions = {
  version: "1.0.0",
  routingEngine: "local",
  walkingSpeedMps: 1.0,
  stopOverheadSeconds: 30,
  serviceTimeModel: "app_profile",
  baseDeliverySeconds: 120,
  additionalPackageSeconds: 30,
  accessPolicy: "round_trip",
  valhallaAdvanced: DEFAULT_VALHALLA_ADVANCED_OPTIONS,
};

/** Display approximation over a centerline, never evidence of a mapped sidewalk. */
export interface WalkingDisplayPart {
  readonly kind: "sidewalk" | "crossing" | "access";
  readonly path: readonly Coordinate[];
  readonly reason?: "side-change" | "intersection";
}

export interface WalkingDisplayGeometry {
  readonly path: readonly Coordinate[];
  readonly parts: readonly WalkingDisplayPart[];
  readonly offsetMeters: number;
  readonly approximate: true;
  readonly sideInferred: boolean;
}

export interface WalkingRouteSegment {
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly path: readonly Coordinate[];
  readonly streetNames: readonly string[];
  readonly isConnected: boolean;
  readonly evidence: PathEvidence;
  /** Optional display-only geometry; path and costs retain the routing baseline. */
  readonly sidewalkGeometry?: WalkingDisplayGeometry;
}

export interface StopMetrics {
  readonly stopId: string;
  readonly walkStreetMeters: number;
  readonly estimatedAccessMeters: number;
  readonly totalWalkMeters: number;
  readonly walkingSeconds: number;
  readonly serviceSeconds: number;
  readonly overheadSeconds: number;
  readonly totalStopSeconds: number;
  readonly deliveryCount: number;
  readonly packageCount: number;
  readonly deliveryUnitCount: number;
  readonly walkCircuitPath?: readonly Coordinate[];
  readonly walkSegments?: readonly WalkingRouteSegment[];
  /** Caminhada de cada trecho de walkSegments com o trecho final; os trechos somam totalWalkMeters (TASK-BG-043). */
  readonly walkLegs?: readonly WalkLegBreakdown[];
}

/** Um trecho a pé da parada: rede + trecho final de saída (pino -> rua) + de chegada (rua -> pino). */
export interface WalkLegBreakdown {
  readonly networkMeters: number;
  readonly finalLegFromMeters: number;
  readonly finalLegToMeters: number;
  readonly totalMeters: number;
  readonly totalSeconds: number;
}

export interface GroupedSolution {
  readonly stops: readonly LabStop[];
  readonly stopSequence: readonly string[];
  readonly stopMetrics?: readonly StopMetrics[];
  readonly metrics: CanonicalRouteMetrics;
  readonly legs: readonly RouteLeg[];
  readonly validity: TechnicalValidity;
  readonly validityErrors?: readonly string[];
}

export type EligibilityProfile = "strict" | "approximate" | "permissive";

export interface AttemptEligibility {
  readonly isEligible: boolean;
  readonly profile: EligibilityProfile;
  readonly reasons: readonly string[];
  readonly hasEstimates: boolean;
  readonly isComplete: boolean;
  readonly isValid: boolean;
}

export interface AttemptResult {
  readonly attemptId: string;
  readonly recipeId: string;
  readonly startDeliveryId: string | null;
  readonly sequence: readonly string[];
  readonly legs: readonly RouteLeg[];
  readonly metrics: CanonicalRouteMetrics;
  readonly score: number;
  readonly scoreUnit: string;
  readonly executionState: ExecutionState;
  readonly validity: TechnicalValidity;
  readonly validityErrors?: readonly string[];
  readonly eligibility?: AttemptEligibility;
  readonly durationMs: number;
  readonly operationsEvaluated: number;
  readonly limitReached: boolean;
  readonly diagnostics: readonly string[];
}

export type ComparisonScopeMode = "universe" | "reference_subset";

export interface ComparisonScope {
  readonly mode: ComparisonScopeMode;
  readonly sourceScenarioId: string;
  readonly deliveryIds: readonly string[];
  readonly referenceRouteName?: string;
  readonly label?: string;
}

export interface Scenario {
  readonly id: string;
  readonly revision: number;
  readonly title: string;
  readonly importedAt: string;
  readonly deliveries: readonly NormalizedDelivery[];
  readonly importedOrder: readonly string[];
  readonly endpoints: ScenarioEndpoints;
  readonly snapshotId?: string;
  readonly snapshotHash?: string;
  readonly atCodes?: readonly string[];
  readonly sourceFileName?: string;
  readonly referenceRoute?: ExportedRouteReference;
  readonly stops?: readonly LabStop[];
  readonly parentScenarioId?: string;
  readonly comparisonScope?: ComparisonScope;
  readonly importOrigin?: "raw-manifest" | "configured-route" | "lab-experiment" | "synthetic";
  /** Packages of the import without a usable coordinate, kept out of the deliveries (TASK-BG-057). Absent = none. */
  readonly unlocatedPackageCount?: number;
  /** Local field measurements, kept separate from solver estimates and operational inputs. */
  readonly observedTravelPaths?: readonly ObservedTravelPath[];
}

export interface RunManifest {
  readonly runId: string;
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly scenarioId: string;
  readonly scenarioRevision: number;
  readonly snapshotHash: string | null;
  readonly recipesConfigured: readonly string[];
  readonly formulaRevisionId: string;
  readonly seed: number;
  readonly budgetMaxOperations?: number;
  readonly budgetTimeoutMs?: number;
  readonly gitCommit: string | null;
  readonly isCleanWorkingTree: boolean;
}

export interface LabExperiment {
  readonly manifest: RunManifest;
  readonly scenario: Scenario;
  readonly attempts: readonly AttemptResult[];
  readonly winningAttemptId: string | null;
  readonly humanConclusion: HumanConclusion;
  readonly humanNotes?: string;
}
