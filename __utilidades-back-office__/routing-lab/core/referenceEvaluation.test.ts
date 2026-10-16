import { describe, expect, it } from "vitest";
import {
  HUMAN_REFERENCE_RECIPE_ID,
  canCompareWithReference,
  describeParameterSources,
  evaluateReferenceAttempt,
  isReferenceAttempt,
  mapAppRoutingConfigToAssumptions,
  resolveReferenceStops,
  summarizeEvidenceGaps,
  type ReferenceEvaluationInput,
} from "./referenceEvaluation";
import { createIndividualScenario } from "./scenario";
import { executeLabRun } from "./runner";
import { LabRegistry } from "./registry";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS, type ExportedRouteReference, type LabStop } from "./types";
import type { LabRunAttempt } from "./manifest";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import { SyntheticRoadProvider } from "../providers/syntheticRoadProvider";
import { LocalWalkingProvider } from "../providers/localWalkingProvider";
import { plannedRouteTotals } from "../../../src/utils/routing/estimates";
import { parseScenarioJson } from "../browser/scenarioImport";
import { buildDeliveryPoints } from "../../../src/utils/routing/points";
import { createRouteExportPayload, serializeRouteExport } from "../../../src/services/routeExport";
import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";
import { COLUMN_NAMES } from "../../../src/constants";
import type { DeliveryPoint, PlannedRoute, RoutingConfig } from "../../../src/types/routing";

// Caminhada a 3,6 km/h = 1,0 m/s da bancada: o oráculo do app e o laboratório usam o mesmo ritmo (TASK-BG-087).
const APP_CONFIG: RoutingConfig = { walkingSpeedKmh: 3.6, deliveryBaseSeconds: 120, deliveryPerPackageSeconds: 30, vehicleSpeedKmh: 25, autoRadiusMeters: 30 };

// Três endereços residenciais; a parada humana "z-primeira" vem antes de "a-segunda" apesar dos ids.
const COORDS = [
  { lat: -22.98, lng: -43.2 },
  { lat: -22.9808, lng: -43.2011 },
  { lat: -22.9841, lng: -43.2062 },
];
const scenario = createIndividualScenario({
  id: "ref_eval",
  title: "Referência",
  deliveries: COORDS.map((coordinate, index) => ({ pointId: `p${index + 1}`, coordinate, packages: [{ id: `pkg${index + 1}`, addressRaw: `Rua Teste, ${index + 1}, casa` }] })),
});
const [d1, d2, d3] = scenario.deliveries.map((d) => d.id);
const ANCHOR_A = { lat: -22.9803, lng: -43.2004 };
const ANCHOR_B = { lat: -22.9838, lng: -43.2058 }; // âncora humana deslocada do pino da parada de um membro

const humanStops: LabStop[] = [
  { id: "z-primeira", anchor: { position: ANCHOR_A }, deliveryIds: [d2, d1], packageCount: 2, kind: "grouped", importedSequence: 1 },
  { id: "a-segunda", anchor: { position: ANCHOR_B }, deliveryIds: [d3], packageCount: 1, kind: "singleton", importedSequence: 2 },
];

const reference = (stops: LabStop[] = humanStops, extra: Partial<ExportedRouteReference> = {}): ExportedRouteReference => {
  const planned = stops.flatMap((s) => s.deliveryIds);
  return {
    routeName: "Minha rota",
    stops,
    sequence: planned,
    coverage: {
      plannedDeliveryIds: planned,
      unplannedDeliveryIds: scenario.deliveries.map((d) => d.id).filter((id) => !planned.includes(id)),
      isComplete: planned.length === scenario.deliveries.length,
      isPartial: planned.length > 0 && planned.length < scenario.deliveries.length,
      isEmpty: stops.length === 0,
      universeDeliveryCount: scenario.deliveries.length,
      plannedDeliveryCount: planned.length,
      unknownUniverse: false,
    },
    sourceRoute: {
      id: "human",
      createdAt: "2026-09-28",
      startPoint: null,
      config: APP_CONFIG,
      stops: stops.map((s, i) => ({ id: s.id, order: i + 1, vehicleStop: s.anchor.position, pointIds: [...s.deliveryIds], radiusMeters: 40 + i })),
    },
    ...extra,
  };
};

const appAssumptions = { ...mapAppRoutingConfigToAssumptions(APP_CONFIG, { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, stopOverheadSeconds: 0 }).assumptions };
const geodesic = () => ({
  roadProvider: new SyntheticRoadProvider({ detourFactor: 1, vehicleSpeedKmH: 25 }),
  walkingProvider: new LocalWalkingProvider(null, { fallbackOnUnreachable: true, walkingSpeedMps: DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps }),
});
const context = {
  version: 1 as const,
  runId: "run_ref",
  protocolFingerprint: "proto",
  formulaFingerprint: "formula",
  deliveries: scenario.deliveries.map((d) => ({ id: d.id, packageIds: d.packages.map((p) => p.id) })),
};

const evaluate = (overrides: Partial<ReferenceEvaluationInput> = {}) =>
  evaluateReferenceAttempt({
    attemptId: "run_ref_human-reference",
    scenario,
    reference: reference(),
    ...geodesic(),
    assumptions: appAssumptions,
    endpoints: { start: { kind: "free" }, end: { kind: "free" } },
    formula: PRESET_MODELED_TIME,
    comparisonContext: context,
    ...overrides,
  });

describe("core/referenceEvaluation.ts - roteiro humano avaliado pelo motor do laboratório", () => {
  it("avalia a partição e a ordem humanas sem reordenar nem reancorar", () => {
    const attempt = evaluate();
    expect(isReferenceAttempt(attempt)).toBe(true);
    expect(attempt.recipeId).toBe(HUMAN_REFERENCE_RECIPE_ID);
    expect(attempt.comparisonRole).toBe("reference");
    expect(attempt.executionMode).toBe("grouped");
    expect(attempt.status).toBe("completed");
    expect(attempt.validity).toBe("valid");
    expect(attempt.routeSequence).toEqual(["z-primeira", "a-segunda"]);
    expect(attempt.stops?.map((s) => s.deliveryIds)).toEqual([[d2, d1], [d3]]);
    expect(attempt.stops?.[1].anchor.position).toEqual(ANCHOR_B);
    expect(attempt.eligibility?.isEligible).toBe(false);

    // Oráculo independente: o estimador do próprio app sobre o mesmo roteiro, sem malha.
    const points: DeliveryPoint[] = scenario.deliveries.map((d) => ({
      id: d.id,
      ...d.coordinate,
      address: d.packages[0].addressRaw!,
      packageCount: 1,
      packages: [{ id: d.packages[0].id, rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: d.packages[0].addressRaw } }],
    }));
    const route: PlannedRoute = {
      ...reference().sourceRoute!,
      stops: humanStops.map((s, i) => ({ id: s.id, order: i + 1, vehicleStop: s.anchor.position, pointIds: [...s.deliveryIds], radiusMeters: 40 })),
    };
    const app = plannedRouteTotals(route, points);
    const m = attempt.metrics!;
    expect(m.vehicleDistanceMeters).toBeCloseTo(app.distanceVehicleKm * 1000, -1);
    expect(m.walkStreetMeters).toBeCloseTo(app.distanceWalkKm * 1000, -1);
    expect(m.serviceSeconds).toBe(app.timeDeliveryMin * 60);
    expect(Math.abs(m.totalModeledTimeSeconds - app.timeTotalMin * 60)).toBeLessThan(5);
  });

  it("referência grava a caminhada da âncora até cada endereço, como as receitas (TASK-BG-070)", () => {
    const attempt = evaluate();
    expect(attempt.constraintEvidence?.map((e) => e.stopId)).toEqual(["z-primeira", "a-segunda"]);
    const first = attempt.constraintEvidence![0];
    expect(first.addresses?.map((a) => a.deliveryId)).toEqual([d2, d1]);
    for (const address of first.addresses!) {
      expect(address.totalMeters).toBeCloseTo(address.networkMeters + address.finalLegMeters, 6);
      expect(address.walkingSeconds).toBeGreaterThan(0);
    }
    expect(first.maxWalkFromAnchorMeters).toBeCloseTo(Math.max(...first.addresses!.map((a) => a.totalMeters)), 6);
  });

  it("referência parcial vira tentativa incompleta com diagnóstico, sem lançar nem fabricar entregas", () => {
    const partial = evaluate({ reference: reference([humanStops[0], { ...humanStops[1], deliveryIds: ["unresolved_ponto-x"] }]) });
    expect(partial.status).toBe("completed");
    expect(partial.validity).toBe("incomplete");
    expect(partial.referenceProvenance.coverage.missingDeliveryIds).toEqual([d3]);
    expect(partial.referenceProvenance.coverage.droppedMemberCount).toBe(1);
    expect(partial.stops?.map((s) => s.id)).toEqual(["z-primeira"]);
    expect(partial.diagnostics?.join(" ")).toMatch(/fora do universo/);

    const duplicated = evaluate({ reference: reference([humanStops[0], { ...humanStops[1], deliveryIds: [d3, d1] }]) });
    expect(duplicated.validity).toBe("invalid");
    expect(duplicated.stops?.[1].deliveryIds).toEqual([d3]);
    expect(duplicated.referenceProvenance.coverage.duplicateMemberIds).toEqual([d1]);

    const empty = evaluate({ reference: reference([]) });
    expect(empty.status).toBe("incompatible");
    expect(empty.metrics).toBeUndefined();
    expect(scenario.deliveries).toHaveLength(3);
  });

  it("extremos da bancada aplicados à referência", () => {
    const hub = { lat: -22.975, lng: -43.195 };
    const withHub = evaluate({ endpoints: { start: { kind: "externalCoordinate", externalCoordinate: hub }, end: { kind: "free" } } });
    expect(withHub.legs?.[0].vehiclePathCoordinates[0]).toEqual(hub);
    expect(withHub.metrics!.vehicleDistanceMeters).toBeGreaterThan(evaluate().metrics!.vehicleDistanceMeters);

    const wrongStart = evaluate({ endpoints: { start: { kind: "fixedDelivery", deliveryId: d3 }, end: { kind: "free" } } });
    expect(wrongStart.status).toBe("incompatible");
    expect(wrongStart.error).toMatch(/primeiro endereço do roteiro humano/);
    expect(evaluate({ endpoints: { start: { kind: "fixedDelivery", deliveryId: d2 }, end: { kind: "free" } } }).status).toBe("completed");

    const humanStart = { lat: -22.979, lng: -43.199 };
    const informed = evaluate({ reference: reference(humanStops, { startEndpoint: { kind: "externalCoordinate", externalCoordinate: humanStart } }) });
    expect(informed.referenceProvenance.humanStart).toEqual(humanStart);
    expect(informed.referenceProvenance.humanStartLeg?.distanceMeters).toBeGreaterThan(0);
    expect(informed.metrics!.vehicleDistanceMeters).toBe(evaluate().metrics!.vehicleDistanceMeters);
    expect(informed.referenceProvenance.stopRadiusMeters).toEqual({ "z-primeira": 40, "a-segunda": 41 });
  });

  it("mapeia route.config para OperationalAssumptions", () => {
    const bench = { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, stopOverheadSeconds: 60, accessPolicy: "one_way" as const };
    // O JSON do app sempre traz a velocidade a pé padrão (o app não tem campo para editá-la): a bancada mantém a dela (TASK-BG-087).
    const mapped = mapAppRoutingConfigToAssumptions({ ...APP_CONFIG, walkingSpeedKmh: 5, deliveryBaseSeconds: 150, deliveryPerPackageSeconds: 20, vehicleSpeedKmh: 30 }, bench);
    expect(mapped.assumptions).toEqual({ ...bench, vehicleSpeedKmH: 30, baseDeliverySeconds: 150, additionalPackageSeconds: 20 });
    expect(mapped.assumptions.walkingSpeedMps).toBe(DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps);
    expect(mapped.applied).toEqual(["vehicleSpeedKmH", "baseDeliverySeconds", "additionalPackageSeconds"]);
    expect(mapped.unmapped).toEqual([
      { key: "walkingSpeedKmh", value: 5 },
      { key: "autoRadiusMeters", value: 30 },
    ]);
    expect(mapped.issues).toEqual([]);

    const invalid = mapAppRoutingConfigToAssumptions({ ...APP_CONFIG, walkingSpeedKmh: 0, vehicleSpeedKmh: Number.NaN }, bench);
    expect(invalid.assumptions.walkingSpeedMps).toBe(bench.walkingSpeedMps);
    expect(invalid.assumptions.vehicleSpeedKmH).toBe(bench.vehicleSpeedKmH);
    expect(invalid.issues).toHaveLength(1);
    expect(invalid.unmapped.map((p) => p.key)).toEqual(["autoRadiusMeters"]);
    expect(mapAppRoutingConfigToAssumptions(null, bench).assumptions).toEqual(bench);

    const sources = describeParameterSources(APP_CONFIG, mapped.assumptions);
    expect(sources.find((s) => s.key === "stopOverheadSeconds")?.source).toBe("laboratory");
    expect(sources.find((s) => s.key === "walkingSpeedMps")?.source).toBe("laboratory");
    expect(sources.find((s) => s.key === "vehicleSpeedKmH")?.source).toBe("laboratory"); // 30 no banco, 25 no JSON
    expect(sources.find((s) => s.key === "baseDeliverySeconds")?.source).toBe("laboratory"); // 150 no banco, 120 no JSON
  });

  it("canCompareWithReference", async () => {
    const registry = new LabRegistry();
    const manifest = await executeLabRun({
      runId: "run_cmp",
      scenario,
      ...geodesic(),
      roadGraphFingerprint: "g",
      recipes: [registry.getRecipe("nearest-neighbor-grouped-v1")!],
      formula: PRESET_MODELED_TIME,
      assumptions: appAssumptions,
    });
    const candidate = manifest.attempts[0];
    const sameRun = evaluate({ comparisonContext: candidate.comparisonContext!, assumptions: appAssumptions });
    expect(canCompareWithReference(sameRun, candidate)).toBe(true);
    expect(canCompareWithReference(candidate, sameRun)).toBe(true);

    const limited = { ...candidate.comparisonContext!, limits: { enabled: true, maxWalkingRadiusMeters: 150, searchRadiusMeters: 150, maxTotalWalkMeters: 1 } };
    const violatesLimits = evaluate({ comparisonContext: limited });
    expect(canCompareWithReference(violatesLimits, candidate)).toBe(true);

    const partial = evaluate({ comparisonContext: candidate.comparisonContext!, reference: reference([humanStops[0]]) });
    expect(canCompareWithReference(partial, candidate)).toBe(false);
    expect(canCompareWithReference(evaluate(), candidate)).toBe(false); // avulsa: outra rodada
    expect(canCompareWithReference(candidate, candidate)).toBe(false);
  });

  it("summarizeEvidenceGaps", () => {
    const withoutGraph = summarizeEvidenceGaps(evaluate());
    expect(withoutGraph.withoutRoadGraph).toBe(true);
    expect(withoutGraph.vehicleLegs.unproven).toBe(withoutGraph.vehicleLegs.total);

    const proven = { source: "network" as const, category: "network" as const, providerId: "local-road", isNetworkProven: true, isCoincident: false };
    const attempt = {
      attemptId: "x",
      recipeId: "r",
      recipeName: "r",
      recipeVersion: "1",
      status: "completed",
      operationsUsed: 0,
      stepsUsed: 0,
      durationMs: 0,
      legs: [
        {
          fromDeliveryId: "a",
          toDeliveryId: "b",
          vehiclePathCoordinates: [],
          vehicleDistanceMeters: 100,
          vehicleDurationSeconds: 10,
          walkDistanceMeters: 0,
          status: "connected",
          streetNames: ["Rua Secreta"],
          evidence: proven,
        },
        {
          fromDeliveryId: "b",
          toDeliveryId: "c",
          vehiclePathCoordinates: [],
          vehicleDistanceMeters: 250,
          vehicleDurationSeconds: 30,
          walkDistanceMeters: 0,
          status: "connected",
          streetNames: [],
          evidence: { ...proven, source: "fallback", category: "estimated", isNetworkProven: false, reason: "sem caminho dirigido" },
        },
      ],
      stopMetrics: [
        {
          stopId: "s",
          walkStreetMeters: 80,
          estimatedAccessMeters: 0,
          totalWalkMeters: 80,
          walkingSeconds: 60,
          serviceSeconds: 120,
          overheadSeconds: 0,
          totalStopSeconds: 180,
          deliveryCount: 2,
          packageCount: 2,
          deliveryUnitCount: 2,
          walkSegments: [
            {
              distanceMeters: 80,
              durationSeconds: 60,
              path: [],
              streetNames: [],
              isConnected: true,
              evidence: { ...proven, providerId: "local-walking", source: "fallback", category: "estimated", isNetworkProven: false },
            },
          ],
        },
      ],
    } as LabRunAttempt;
    const gaps = summarizeEvidenceGaps(attempt);
    expect(gaps.withoutRoadGraph).toBe(false);
    expect(gaps.vehicleLegs).toMatchObject({ total: 2, unproven: 1 });
    expect(gaps.vehicleLegs.items[0]).toEqual({ index: 1, source: "fallback", reason: "sem caminho dirigido", providerId: "local-road", distanceMeters: 250 });
    expect(gaps.walkSegments).toMatchObject({ total: 1, unproven: 1 });
    expect(JSON.stringify(gaps)).not.toContain("Rua Secreta");
  });
});

describe("referencia convertida para enderecos (TASK-BG-055)", () => {
  it("evaluates canonical coverage without counting conversion warnings as invalidity", () => {
    // O 550 com dois pinos em duas paradas: no formato antigo, o mesmo predio repetido deixava a referencia invalida.
    const rows = [
      { [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Visconde Teste, 550, sala 1", [COLUMN_NAMES.LATITUDE]: -22.9841, [COLUMN_NAMES.LONGITUDE]: -43.2012, [COLUMN_NAMES.SPX_TN]: "BREVAL1" },
      { [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Visconde Teste, 550, sala 2", [COLUMN_NAMES.LATITUDE]: -22.9849, [COLUMN_NAMES.LONGITUDE]: -43.2012, [COLUMN_NAMES.SPX_TN]: "BREVAL2" },
      { [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua Zeta, 10", [COLUMN_NAMES.LATITUDE]: -22.9855, [COLUMN_NAMES.LONGITUDE]: -43.2012, [COLUMN_NAMES.SPX_TN]: "BREVAL3" },
    ];
    const legacy = buildDeliveryPoints(rows);
    const stop = (id: string, order: number, pointIds: string[]) => ({ id, order, vehicleStop: { lat: -22.9845, lng: -43.2014 }, pointIds, radiusMeters: 30 });
    const route = {
      id: "r",
      startPoint: null,
      config: DEFAULT_ROUTING_CONFIG,
      createdAt: "2026-07-06T08:00:00.000Z",
      stops: [stop("s10", 1, [legacy[0].id]), stop("s11", 2, [legacy[1].id, legacy[2].id])],
    };
    const { scenario } = parseScenarioJson(serializeRouteExport(createRouteExportPayload("m1", "A-1", route, legacy, rows)));
    const reference = scenario.referenceRoute!;

    const resolved = resolveReferenceStops(scenario, reference);
    expect(reference.migrationWarnings?.length).toBeGreaterThan(0);
    expect(resolved).toMatchObject({ isComplete: true, duplicateMemberIds: [], unknownMemberIds: [], missingDeliveryIds: [] });

    // Repeticao num roteiro que nao passou pela conversao continua sendo repeticao.
    const repeated = { ...reference, stops: [reference.stops[0], { ...reference.stops[1], deliveryIds: [...reference.stops[1].deliveryIds, reference.stops[0].deliveryIds[0]] }] };
    expect(resolveReferenceStops(scenario, repeated)).toMatchObject({ isComplete: false, duplicateMemberIds: [reference.stops[0].deliveryIds[0]] });
  });
});
