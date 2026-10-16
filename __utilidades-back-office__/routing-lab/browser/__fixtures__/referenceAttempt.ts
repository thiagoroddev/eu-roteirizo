/**
 * Fixture compartilhada da referência avaliada (TASK-BG-033). Fica fora dos arquivos `.test` para
 * poder ser importada pelos testes da página, do mapa, da tabela e do dossiê. É gerada pelo
 * avaliador real, sem malha (provedores geodésicos), para ter o formato exato de uma tentativa.
 */
import { createIndividualScenario } from "../../core/scenario";
import { evaluateReferenceAttempt, type ReferenceRunAttempt } from "../../core/referenceEvaluation";
import { SyntheticRoadProvider } from "../../providers/syntheticRoadProvider";
import { LocalWalkingProvider } from "../../providers/localWalkingProvider";
import { PRESET_MODELED_TIME } from "../../formulas/presets";
import { computeFormulaFingerprint, type ComparisonContext, type LabRunAttempt } from "../../core/manifest";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS, type ExportedRouteReference, type LabStop } from "../../core/types";

export const fixtureScenario = createIndividualScenario({
  id: "fixture_reference",
  title: "Roteiro: Fixture (3 entregas)",
  deliveries: [
    { pointId: "a", coordinate: { lat: -22.98, lng: -43.2 }, notes: "Rua A, 1, sala 2", packages: [{ id: "ka", addressRaw: "Rua A, 1, sala 2" }] },
    { pointId: "b", coordinate: { lat: -22.9808, lng: -43.2011 }, notes: "Rua B, 2, casa", packages: [{ id: "kb", addressRaw: "Rua B, 2, casa" }] },
    { pointId: "c", coordinate: { lat: -22.9841, lng: -43.2062 }, notes: "Rua C, 3", packages: [{ id: "kc", addressRaw: "Rua C, 3" }] },
  ],
});

const [a, b, c] = fixtureScenario.importedOrder;

/** Parada de dois membros e parada de um membro, ambas com âncora humana deslocada dos pinos. */
export const fixtureHumanStops: LabStop[] = [
  { id: "P1", anchor: { position: { lat: -22.9803, lng: -43.2004 } }, deliveryIds: [b, a], packageCount: 2, kind: "grouped", importedSequence: 1 },
  { id: "P2", anchor: { position: { lat: -22.9838, lng: -43.2058 } }, deliveryIds: [c], packageCount: 1, kind: "singleton", importedSequence: 2 },
];

export const fixtureAppConfig = { walkingSpeedKmh: 5, deliveryBaseSeconds: 120, deliveryPerPackageSeconds: 30, vehicleSpeedKmh: 25, autoRadiusMeters: 30 };
export const fixtureHumanStart = { lat: -22.979, lng: -43.199 };

export const fixtureReference: ExportedRouteReference = {
  routeName: "Minha rota",
  stops: fixtureHumanStops,
  sequence: [b, a, c],
  coverage: { plannedDeliveryIds: [b, a, c], unplannedDeliveryIds: [], isComplete: true, isPartial: false, isEmpty: false, universeDeliveryCount: 3, plannedDeliveryCount: 3, unknownUniverse: false },
  startEndpoint: { kind: "externalCoordinate", externalCoordinate: fixtureHumanStart, roadProjection: { position: fixtureHumanStart } },
  sourceFileName: "Minha rota.json",
  sourceRoute: {
    id: "human",
    createdAt: "2026-09-28",
    startPoint: fixtureHumanStart,
    config: fixtureAppConfig,
    stops: fixtureHumanStops.map((s, i) => ({ id: s.id, order: i + 1, vehicleStop: s.anchor.position, pointIds: [...s.deliveryIds], radiusMeters: i === 0 ? 45 : 30 })),
  },
};

export const fixtureContext: ComparisonContext = {
  version: 1,
  runId: "run_fixture",
  protocolFingerprint: "proto_fixture",
  formulaFingerprint: computeFormulaFingerprint(PRESET_MODELED_TIME),
  endpoints: { start: { kind: "free" }, end: { kind: "free" } },
  deliveries: fixtureScenario.deliveries.map((d) => ({ id: d.id, packageIds: d.packages.map((p) => p.id) })),
};

export function fixtureReferenceAttempt(reference: ExportedRouteReference = fixtureReference, context: ComparisonContext = fixtureContext): ReferenceRunAttempt {
  return evaluateReferenceAttempt({
    attemptId: `${context.runId}_human-reference`,
    scenario: fixtureScenario,
    reference,
    roadProvider: new SyntheticRoadProvider({ vehicleSpeedKmH: 25 }),
    walkingProvider: new LocalWalkingProvider(null, { fallbackOnUnreachable: true, walkingSpeedMps: 5 / 3.6 }),
    assumptions: { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, walkingSpeedMps: 5 / 3.6, vehicleSpeedKmH: 25 },
    formula: PRESET_MODELED_TIME,
    comparisonContext: context,
  });
}

/** Referência parcial: a parada P2 fica fora, e o endereço c não é planejado. */
export const fixturePartialReference: ExportedRouteReference = { ...fixtureReference, stops: [fixtureHumanStops[0]], sequence: [b, a] };

/** Candidata agrupada completa da mesma coorte, com custo maior que a referência. */
export function fixtureCandidate(reference: ReferenceRunAttempt = fixtureReferenceAttempt()): LabRunAttempt {
  const { referenceProvenance, ...base } = reference;
  void referenceProvenance;
  const metrics = base.metrics!;
  const slower = {
    ...metrics,
    vehicleDistanceMeters: metrics.vehicleDistanceMeters * 1.5,
    vehicleTravelSeconds: metrics.vehicleTravelSeconds + metrics.totalModeledTimeSeconds * 0.2,
    totalModeledTimeSeconds: metrics.totalModeledTimeSeconds * 1.2,
  };
  return {
    ...base,
    attemptId: `${fixtureContext.runId}_nearest-neighbor-grouped-v1`,
    recipeId: "nearest-neighbor-grouped-v1",
    recipeName: "Vizinho Mais Próximo sobre Paradas",
    comparisonRole: "candidate",
    metrics: slower,
    score: (reference.score ?? 0) * 1.2,
    eligibility: { isEligible: true, profile: "strict", reasons: [], hasEstimates: false, isComplete: true, isValid: true },
    diagnostics: [],
  } as LabRunAttempt;
}
