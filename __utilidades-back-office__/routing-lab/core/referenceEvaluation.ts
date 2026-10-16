/**
 * core/referenceEvaluation.ts - Avalia o roteiro humano importado como solução fixa.
 *
 * A referência passa pelo MESMO avaliador agrupado das receitas (malha, tempos e velocidades
 * da bancada, fórmula ativa), sem otimizar: partição, ordem, âncoras e membros são os do
 * roteiro humano. Ela nunca é entrada de receita e nunca disputa campeão; só serve de base
 * de comparação (prática de benchmark: a solução de referência é recalculada, não comparada
 * pelos números que trouxe).
 */

import type { Coordinate, ExportedRouteReference, LabStop, OperationalAssumptions, Scenario, ScenarioEndpoints } from "./types";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "./types";
import type { RoutingConfig } from "../../../src/types/routing";
import type { FormulaDefinition } from "../formulas/definition";
import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import type { WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { computeStopsFingerprint, type ComparisonContext, type LabRunAttempt } from "./manifest";
import { evaluateGroupedSolution } from "./evaluateGrouped";
import { evaluateFormula } from "../formulas/evaluate";
import { areAttemptsComparable, evaluateAttemptEligibility } from "./eligibility";
import { validateEndpoints } from "./endpoints";
import { measureAnchorWalk } from "./walkBreakdown";

export const HUMAN_REFERENCE_RECIPE_ID = "human-reference";

type MappedKey = "vehicleSpeedKmH" | "baseDeliverySeconds" | "additionalPackageSeconds";
export type BenchParameterKey = MappedKey | "walkingSpeedMps" | "stopOverheadSeconds" | "accessPolicy" | "serviceTimeModel";

/** Parâmetros do app com par na bancada. Os demais parâmetros da bancada são só do laboratório. */
const APP_TO_BENCH: readonly { readonly app: keyof RoutingConfig; readonly bench: MappedKey; readonly convert: (value: number) => number; readonly positive: boolean }[] = [
  { app: "vehicleSpeedKmh", bench: "vehicleSpeedKmH", convert: (kmh) => kmh, positive: true },
  { app: "deliveryBaseSeconds", bench: "baseDeliverySeconds", convert: (seconds) => seconds, positive: false },
  { app: "deliveryPerPackageSeconds", bench: "additionalPackageSeconds", convert: (seconds) => seconds, positive: false },
];

/**
 * A velocidade a pé é da bancada (TASK-BG-087): o app não tem campo para editá-la, então o valor no JSON é
 * sempre o padrão do app, nunca o ritmo declarado pelo operador.
 */
const LAB_ONLY_KEYS: readonly BenchParameterKey[] = ["walkingSpeedMps", "stopOverheadSeconds", "accessPolicy", "serviceTimeModel"];

/** Parâmetros do app sem efeito na bancada, mostrados como "não aplicados". */
const APP_NOT_APPLIED: readonly { readonly key: keyof RoutingConfig; readonly positive: boolean }[] = [
  { key: "walkingSpeedKmh", positive: true },
  { key: "autoRadiusMeters", positive: false },
];

export interface UnmappedAppParameter {
  readonly key: keyof RoutingConfig;
  readonly value: number;
}

export interface AppAssumptionsMapping {
  readonly assumptions: OperationalAssumptions;
  readonly applied: readonly MappedKey[];
  /**
   * `walkingSpeedKmh` é o padrão do app, sem campo de edição; `autoRadiusMeters` é o raio sugerido ao criar parada
   * à mão no app, não o limite de agrupamento das receitas.
   */
  readonly unmapped: readonly UnmappedAppParameter[];
  readonly issues: readonly string[];
}

export interface ParameterSourceEntry {
  readonly key: BenchParameterKey;
  readonly value: number | string | undefined;
  readonly source: "app" | "laboratory";
}

const validAppValue = (value: unknown, positive: boolean): value is number => typeof value === "number" && Number.isFinite(value) && (positive ? value > 0 : value >= 0);

/** Leva o perfil exportado pelo app para a bancada, sem tocar nos parâmetros só do laboratório. */
export function mapAppRoutingConfigToAssumptions(config: Partial<RoutingConfig> | null | undefined, bench: OperationalAssumptions): AppAssumptionsMapping {
  if (!config) return { assumptions: bench, applied: [], unmapped: [], issues: ["Roteiro sem perfil do app; bancada mantida."] };
  const assumptions: { -readonly [K in keyof OperationalAssumptions]: OperationalAssumptions[K] } = { ...bench };
  const applied: MappedKey[] = [];
  const issues: string[] = [];
  for (const { app, bench: key, convert, positive } of APP_TO_BENCH) {
    const value = config[app];
    if (value === undefined) continue;
    if (!validAppValue(value, positive)) {
      issues.push(`${app} inválido no JSON (${String(value)}); mantido o valor da bancada.`);
      continue;
    }
    assumptions[key] = convert(value);
    applied.push(key);
  }
  const unmapped = APP_NOT_APPLIED.flatMap(({ key, positive }) => {
    const value = config[key];
    return validAppValue(value, positive) ? [{ key, value }] : [];
  });
  return { assumptions, applied, unmapped, issues };
}

/** Para cada parâmetro da bancada, diz se o valor em uso veio do JSON do app ou é do laboratório. */
export function describeParameterSources(appConfig: Partial<RoutingConfig> | null | undefined, assumptions: OperationalAssumptions): ParameterSourceEntry[] {
  const mapped = APP_TO_BENCH.map(({ app, bench: key, convert, positive }): ParameterSourceEntry => {
    const appValue = appConfig?.[app];
    const current = assumptions[key];
    const fromApp = validAppValue(appValue, positive) && typeof current === "number" && Math.abs(convert(appValue) - current) < 1e-9;
    return { key, value: current, source: fromApp ? "app" : "laboratory" };
  });
  return [...mapped, ...LAB_ONLY_KEYS.map((key): ParameterSourceEntry => ({ key, value: assumptions[key as keyof OperationalAssumptions] as number | string | undefined, source: "laboratory" }))];
}

export interface ResolvedReferenceStops {
  readonly stops: readonly LabStop[];
  readonly diagnostics: readonly string[];
  readonly missingDeliveryIds: readonly string[];
  readonly unknownMemberIds: readonly string[];
  readonly duplicateMemberIds: readonly string[];
  readonly droppedMemberCount: number;
  readonly isComplete: boolean;
}

/**
 * Lê as paradas humanas na ordem do roteiro (campo `order`, estável), com âncoras e membros como
 * vieram. Só descarta o que não pode ser avaliado: membro fora do universo e repetição (fica a
 * primeira ocorrência). Nunca completa, reagrupa, reordena membros nem cria entregas.
 */
export function resolveReferenceStops(scenario: Scenario, reference: ExportedRouteReference): ResolvedReferenceStops {
  const universe = new Map(scenario.deliveries.map((d) => [d.id, d]));
  const ordered = reference.stops.map((stop, index) => ({ stop, index })).sort((a, b) => (a.stop.importedSequence ?? a.index + 1) - (b.stop.importedSequence ?? b.index + 1) || a.index - b.index);
  const seen = new Set<string>();
  const unknown: string[] = [];
  const duplicates: string[] = [];
  const diagnostics: string[] = [];
  let droppedMemberCount = 0;
  const stops: LabStop[] = [];
  for (const { stop } of ordered) {
    const members: string[] = [];
    for (const id of stop.deliveryIds) {
      if (!universe.has(id)) {
        unknown.push(id);
        droppedMemberCount++;
      } else if (seen.has(id)) {
        if (!duplicates.includes(id)) duplicates.push(id);
        droppedMemberCount++;
      } else {
        seen.add(id);
        members.push(id);
      }
    }
    if (members.length === 0) {
      diagnostics.push(`Parada "${stop.id}" sem endereço avaliável no universo; fora da avaliação.`);
      continue;
    }
    stops.push({
      ...stop,
      anchor: { ...stop.anchor, position: { ...stop.anchor.position } },
      deliveryIds: members,
      packageCount: members.reduce((sum, id) => sum + Math.max(1, universe.get(id)!.packages.length), 0),
      kind: members.length > 1 ? "grouped" : "singleton",
    });
  }
  if (unknown.length) diagnostics.push(`${unknown.length} membro(s) do roteiro fora do universo importado; não avaliados.`);
  if (duplicates.length) diagnostics.push(`${duplicates.length} endereço(s) repetido(s) no roteiro; mantida a primeira ocorrência.`);
  const missingDeliveryIds = scenario.deliveries.map((d) => d.id).filter((id) => !seen.has(id));
  if (missingDeliveryIds.length) diagnostics.push(`${missingDeliveryIds.length} endereço(s) do universo fora do roteiro humano.`);
  return {
    stops,
    diagnostics,
    missingDeliveryIds,
    unknownMemberIds: unknown,
    duplicateMemberIds: duplicates,
    droppedMemberCount,
    isComplete: missingDeliveryIds.length === 0 && unknown.length === 0 && duplicates.length === 0,
  };
}

export interface ReferenceProvenance {
  readonly routeName: string;
  readonly sourceFileName?: string;
  readonly exportedAt?: string;
  readonly coverage: {
    readonly universeDeliveryCount: number;
    readonly plannedDeliveryCount: number;
    readonly missingDeliveryIds: readonly string[];
    readonly unknownMemberIds: readonly string[];
    readonly duplicateMemberIds: readonly string[];
    readonly droppedMemberCount: number;
    readonly isComplete: boolean;
  };
  /** Perfil exportado pelo app (arquivos antigos não provam os tempos ativos da engrenagem). */
  readonly appConfig?: RoutingConfig;
  /** Current nondefault vehicle anchors, inferred from legacy files too. */
  readonly hasEditedAnchors: boolean;
  readonly parameterSources: readonly ParameterSourceEntry[];
  readonly unmapped: readonly UnmappedAppParameter[];
  readonly stopRadiusMeters: Readonly<Record<string, number>>;
  /** Início configurado no app; informativo, a avaliação usa os extremos da bancada. */
  readonly humanStart?: Coordinate;
  readonly humanStartLeg?: { readonly distanceMeters: number; readonly durationSeconds: number; readonly isNetworkProven: boolean };
  readonly partitionFingerprint: string;
  readonly evaluationSource: "network" | "geodesic";
}

export type ReferenceRunAttempt = LabRunAttempt & {
  readonly comparisonRole: "reference";
  readonly executionMode: "grouped";
  readonly referenceProvenance: ReferenceProvenance;
};

export function isReferenceAttempt(attempt: LabRunAttempt | null | undefined): attempt is ReferenceRunAttempt {
  return !!attempt && attempt.comparisonRole === "reference" && attempt.recipeId === HUMAN_REFERENCE_RECIPE_ID && "referenceProvenance" in attempt;
}

export interface ReferenceEvaluationInput {
  readonly attemptId: string;
  /** Universo executável (projetado): o mesmo que as receitas recebem. */
  readonly scenario: Scenario;
  readonly reference: ExportedRouteReference;
  readonly roadProvider: RoadRoutingProvider;
  readonly walkingProvider: WalkingRoutingProvider;
  readonly assumptions?: Partial<OperationalAssumptions>;
  readonly endpoints?: ScenarioEndpoints;
  readonly formula: FormulaDefinition;
  readonly comparisonContext: ComparisonContext;
  readonly evaluationSource?: "network" | "geodesic";
}

export function evaluateReferenceAttempt(input: ReferenceEvaluationInput): ReferenceRunAttempt {
  const startedAt = Date.now();
  const assumptions: OperationalAssumptions = { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, ...input.assumptions };
  const endpoints = input.endpoints ?? input.scenario.endpoints;
  const { reference } = input;
  const resolved = resolveReferenceStops(input.scenario, reference);
  const appConfig = reference.sourceRoute?.config;
  const resolvedIds = new Set(resolved.stops.map((s) => s.id));
  const stopRadiusMeters = Object.fromEntries((reference.sourceRoute?.stops ?? []).filter((s) => resolvedIds.has(s.id) && Number.isFinite(s.radiusMeters)).map((s) => [s.id, s.radiusMeters]));
  const humanStart = reference.startEndpoint?.kind === "externalCoordinate" ? reference.startEndpoint.externalCoordinate : undefined;
  let humanStartLeg: ReferenceProvenance["humanStartLeg"];
  if (humanStart && resolved.stops.length) {
    try {
      const leg = input.roadProvider.findRoute(humanStart, resolved.stops[0].anchor.position);
      humanStartLeg = { distanceMeters: leg.distanceMeters, durationSeconds: leg.durationSeconds, isNetworkProven: leg.isConnected && leg.evidence?.isNetworkProven === true };
    } catch {
      humanStartLeg = undefined;
    }
  }
  const referenceProvenance: ReferenceProvenance = {
    routeName: reference.routeName,
    sourceFileName: reference.sourceFileName,
    exportedAt: reference.exportedAt,
    coverage: {
      universeDeliveryCount: input.scenario.deliveries.length,
      plannedDeliveryCount: resolved.stops.reduce((sum, s) => sum + s.deliveryIds.length, 0),
      missingDeliveryIds: resolved.missingDeliveryIds,
      unknownMemberIds: resolved.unknownMemberIds,
      duplicateMemberIds: resolved.duplicateMemberIds,
      droppedMemberCount: resolved.droppedMemberCount,
      isComplete: resolved.isComplete,
    },
    appConfig,
    hasEditedAnchors: reference.sourceRoute?.stops.some((stop) => stop.vehicleStopIsDefault === false) ?? false,
    parameterSources: describeParameterSources(appConfig, assumptions),
    unmapped: mapAppRoutingConfigToAssumptions(appConfig, assumptions).unmapped,
    stopRadiusMeters,
    humanStart,
    humanStartLeg,
    partitionFingerprint: computeStopsFingerprint(resolved.stops),
    evaluationSource: input.evaluationSource ?? (input.roadProvider.providerId === "synthetic-road" ? "geodesic" : "network"),
  };
  const base = {
    attemptId: input.attemptId,
    recipeId: HUMAN_REFERENCE_RECIPE_ID,
    recipeName: `Referência humana · ${reference.routeName}`,
    recipeVersion: "1",
    comparisonRole: "reference" as const,
    executionMode: "grouped" as const,
    comparisonContext: input.comparisonContext,
    diagnostics: resolved.diagnostics,
    stops: resolved.stops,
    operationsUsed: 0,
    stepsUsed: 0,
    referenceProvenance,
  };
  const withEligibility = (attempt: ReferenceRunAttempt): ReferenceRunAttempt => ({ ...attempt, eligibility: evaluateAttemptEligibility(attempt, { profile: "strict" }) });
  const notEvaluated = (status: "incompatible" | "failed", error: string): ReferenceRunAttempt =>
    withEligibility({ ...base, status, validity: status === "incompatible" ? "unsupported" : "invalid", error, durationMs: Date.now() - startedAt });

  if (!resolved.stops.length) return notEvaluated("incompatible", "Roteiro de referência sem paradas avaliáveis no universo importado.");
  const endpointCheck = validateEndpoints(endpoints, input.scenario);
  if (!endpointCheck.valid) return notEvaluated("incompatible", endpointCheck.errors.join(" "));
  const firstMember = resolved.stops[0].deliveryIds[0];
  const lastStop = resolved.stops[resolved.stops.length - 1];
  const lastMember = lastStop.deliveryIds[lastStop.deliveryIds.length - 1];
  if (endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId !== firstMember) {
    return notEvaluated("incompatible", "O início fixo da bancada não é o primeiro endereço do roteiro humano.");
  }
  const circular = endpoints.start.kind === "fixedDelivery" && endpoints.end.kind === "fixedDelivery" && endpoints.start.deliveryId === endpoints.end.deliveryId;
  if (endpoints.end.kind === "fixedDelivery" && !circular && endpoints.end.deliveryId !== lastMember) {
    return notEvaluated("incompatible", "O término fixo da bancada não é o último endereço do roteiro humano.");
  }

  const deliveriesById = new Map(input.scenario.deliveries.map((d) => [d.id, d]));
  let evaluation: ReturnType<typeof evaluateGroupedSolution>;
  try {
    evaluation = evaluateGroupedSolution(input.scenario, resolved.stops, input.roadProvider, input.walkingProvider, { endpoints, assumptions });
  } catch (err) {
    return notEvaluated("failed", err instanceof Error ? err.message : String(err));
  }
  const validity = evaluation.validity === "invalid" || resolved.duplicateMemberIds.length > 0 ? "invalid" : resolved.isComplete ? "valid" : "incomplete";
  const formulaResult = evaluateFormula(evaluation.metrics, input.formula);
  return withEligibility({
    ...base,
    status: "completed",
    validity,
    validityErrors: evaluation.validityErrors,
    routeSequence: resolved.stops.map((s) => s.id),
    metrics: evaluation.metrics,
    score: formulaResult.score,
    scoreBreakdown: formulaResult,
    legs: evaluation.legs,
    stopMetrics: evaluation.stopMetrics,
    // A pé da âncora até cada endereço, pela mesma medida das receitas: o mapa e o dossiê mostram (TASK-BG-070).
    constraintEvidence: resolved.stops.map((stop) => measureAnchorWalk(stop, deliveriesById, input.walkingProvider, assumptions.walkingSpeedMps)),
    durationMs: Date.now() - startedAt,
  });
}

/**
 * Deltas entre a referência e uma candidata: mesma rodada e protocolo, referência completa e
 * válida, candidata elegível no perfil permissivo. Limites opcionais de agrupamento restringem
 * as receitas, não o roteiro humano, e por isso não bloqueiam a comparação.
 */
export function canCompareWithReference(a: LabRunAttempt, b: LabRunAttempt): boolean {
  const reference = isReferenceAttempt(a) ? a : isReferenceAttempt(b) ? b : null;
  const other = reference === a ? b : a;
  if (!reference || isReferenceAttempt(other) || !areAttemptsComparable(reference, other)) return false;
  const referenceOk =
    reference.status === "completed" && reference.validity === "valid" && reference.referenceProvenance.coverage.isComplete && Number.isFinite(reference.metrics?.totalModeledTimeSeconds);
  return referenceOk && evaluateAttemptEligibility({ ...other, comparisonRole: "candidate" }, { profile: "permissive" }).isEligible;
}

export interface EvidenceGapItem {
  readonly index: number;
  readonly source: string;
  readonly reason?: string;
  readonly providerId: string;
  readonly distanceMeters: number;
}

export interface EvidenceGapSummary {
  /** Pernas de veículo do provedor sintético: a rodada rodou sem malha viária. */
  readonly withoutRoadGraph: boolean;
  readonly vehicleLegs: { readonly total: number; readonly unproven: number; readonly items: readonly EvidenceGapItem[] };
  readonly walkSegments: { readonly total: number; readonly unproven: number; readonly items: readonly (EvidenceGapItem & { readonly stopIndex: number })[] };
}

const gapItem = (index: number, evidence: { source?: string; reason?: string; providerId?: string } | undefined, distanceMeters: number): EvidenceGapItem => ({
  index,
  source: evidence?.source ?? "unavailable",
  ...(evidence?.reason ? { reason: evidence.reason } : {}),
  providerId: evidence?.providerId ?? "desconhecido",
  distanceMeters: Number.isFinite(distanceMeters) ? Math.round(distanceMeters) : distanceMeters,
});

/** Trechos sem prova de malha, só com índices e distâncias (sem endereço nem nome de rua). */
export function summarizeEvidenceGaps(attempt: LabRunAttempt): EvidenceGapSummary {
  const legs = attempt.legs ?? [];
  const legItems = legs.flatMap((leg, index) => (leg.status !== "connected" || leg.evidence?.isNetworkProven !== true ? [gapItem(index, leg.evidence, leg.vehicleDistanceMeters)] : []));
  const segments = (attempt.stopMetrics ?? []).flatMap((stop, stopIndex) => (stop.walkSegments ?? []).map((segment, index) => ({ segment, index, stopIndex })));
  const walkItems = segments
    .filter(({ segment }) => !segment.isConnected || segment.evidence?.isNetworkProven !== true)
    .map(({ segment, index, stopIndex }) => ({ stopIndex, ...gapItem(index, segment.evidence, segment.distanceMeters) }));
  return {
    withoutRoadGraph: legs.some((leg) => leg.evidence?.providerId === "synthetic-road"),
    vehicleLegs: { total: legs.length, unproven: legItems.length, items: legItems },
    walkSegments: { total: segments.length, unproven: walkItems.length, items: walkItems },
  };
}
