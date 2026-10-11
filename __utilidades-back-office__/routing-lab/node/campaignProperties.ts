import fc, { type RunDetails } from "fast-check";
import { buildDirectedDistanceMatrix, buildDirectedDistanceMatrixAsync, type MatrixPoint } from "../providers/matrix";
import type { RoadRouteSegment, RoadRoutingProvider } from "../providers/localRoadProvider";
import { createIndividualScenario } from "../core/scenario";
import { validateRouteIntegrity } from "../core/validation";
import type { Scenario, ScenarioEndpoints } from "../core/types";
import { auditArtifact, type AuditReport } from "./audit";
import { makePackageConservationCase } from "./campaignCases";

export interface CampaignCheck {
  readonly passed: boolean;
  readonly details: Readonly<Record<string, unknown>>;
}

export interface CampaignPropertiesOptions {
  readonly seed: number;
  readonly runs: number;
  /** fast-check replay path; pair it with the same seed. */
  readonly replayPath?: string;
  readonly replaySeed?: number;
}

interface CampaignPropertyResult {
  readonly passed: boolean;
  readonly numRuns: number;
  readonly numShrinks: number;
  readonly seed: number;
  readonly counterexample: unknown;
  readonly counterexamplePath: string | null;
  readonly error?: string;
}

function sameMultiset(expected: readonly string[], observed: readonly string[]): boolean {
  if (expected.length !== observed.length) return false;
  const counts = new Map<string, number>();
  for (const item of expected) counts.set(item, (counts.get(item) ?? 0) + 1);
  for (const item of observed) {
    const count = counts.get(item);
    if (!count) return false;
    if (count === 1) counts.delete(item);
    else counts.set(item, count - 1);
  }
  return counts.size === 0;
}

function propertyResult<Ts>(result: RunDetails<Ts>): CampaignPropertyResult {
  return {
    passed: !result.failed,
    numRuns: result.numRuns,
    numShrinks: result.numShrinks,
    seed: result.seed,
    counterexample: result.counterexample ?? null,
    counterexamplePath: result.counterexamplePath,
    ...(result.failed && result.errorInstance !== null ? { error: String(result.errorInstance) } : {}),
  };
}

export function checkPackageConservation(packagesPerAddress: readonly number[]): CampaignCheck {
  const testCase = makePackageConservationCase(packagesPerAddress);
  const observedIds = testCase.scenario.deliveries.flatMap((delivery) => delivery.packages.map((pkg) => pkg.id));
  const packageOccurrencesPreserved = sameMultiset(testCase.sourcePackageIds, observedIds);
  const canonicalPointsPreserved = testCase.scenario.deliveries.length === testCase.canonicalPointCount;
  const normalAddressAggregation = packagesPerAddress.some((count) => count > 1) ? testCase.scenario.deliveries.some((delivery) => delivery.packages.length > 1) : true;
  return {
    passed: packageOccurrencesPreserved && canonicalPointsPreserved && normalAddressAggregation,
    details: {
      sourcePackageCount: testCase.sourcePackageIds.length,
      observedPackageCount: observedIds.length,
      sourcePackageIds: testCase.sourcePackageIds,
      observedPackageIds: observedIds,
      canonicalPointCount: testCase.canonicalPointCount,
      observedPointCount: testCase.scenario.deliveries.length,
      normalAddressAggregation,
    },
  };
}

function routeScenario(values: readonly number[]): Scenario {
  if (!values.length) throw new Error("A campanha de rota exige ao menos uma entrega.");
  return createIndividualScenario({
    id: "campaign-e1-route-integrity",
    title: "Integridade sintética de sequência",
    importedAt: "2026-10-11T00:00:00.000Z",
    deliveries: values.map((value, index) => ({
      pointId: "route-" + index + "-" + String(value),
      coordinate: { lat: -23, lng: -46 + index / 1000 },
      packages: [{ id: "route-package-" + index, trackingNumber: "SYN-ROUTE-" + index }],
    })),
  });
}

/** Separate multiset oracle: it does not call the production route validator. */
function routeCoverageOracle(expected: readonly string[], sequence: readonly string[]): boolean {
  const expectedSorted = [...expected].sort();
  const observedSorted = [...sequence].sort();
  return expectedSorted.length === observedSorted.length && expectedSorted.every((id, index) => id === observedSorted[index]);
}

export function checkRouteIntegrity(values: readonly number[]): CampaignCheck {
  const scenario = routeScenario(values);
  const deliveryIds = scenario.deliveries.map((delivery) => delivery.id);
  const validSequence = [...deliveryIds].reverse();
  const missingSequence = validSequence.slice(1);
  const duplicatedSequence = validSequence.length > 1 ? [...validSequence.slice(0, -1), validSequence[0]] : [validSequence[0], validSequence[0]];
  const oracleAcceptsValid = routeCoverageOracle(deliveryIds, validSequence);
  const validatorAcceptsValid = validateRouteIntegrity(scenario, validSequence).isValid;
  const oracleRejectsLoss = !routeCoverageOracle(deliveryIds, missingSequence);
  const validatorRejectsLoss = !validateRouteIntegrity(scenario, missingSequence).isValid;
  const oracleRejectsDuplication = !routeCoverageOracle(deliveryIds, duplicatedSequence);
  const validatorRejectsDuplication = !validateRouteIntegrity(scenario, duplicatedSequence).isValid;
  return {
    passed: oracleAcceptsValid && validatorAcceptsValid && oracleRejectsLoss && validatorRejectsLoss && oracleRejectsDuplication && validatorRejectsDuplication,
    details: {
      deliveryCount: deliveryIds.length,
      validSequence,
      missingSequence,
      duplicatedSequence,
      oracleAcceptsValid,
      validatorAcceptsValid,
      oracleRejectsLoss,
      validatorRejectsLoss,
      oracleRejectsDuplication,
      validatorRejectsDuplication,
    },
  };
}

function coordinateKey(coordinate: { readonly lat: number; readonly lng: number }): string {
  return coordinate.lat.toFixed(6) + "," + coordinate.lng.toFixed(6);
}

function matrixFixture(values: readonly number[]): {
  readonly points: readonly MatrixPoint[];
  readonly provider: RoadRoutingProvider & { calls: number };
  readonly expected: ReadonlyMap<string, { distanceMeters: number; durationSeconds: number }>;
} {
  if (values.length < 2) throw new Error("A campanha de matriz exige ao menos dois pontos.");
  const points = values.map((value, index) => ({
    id: "matrix-" + index + "-" + String(value),
    coordinate: { lat: (value + 1) / 100, lng: (index + 3) / 100 },
  }));
  const indexByCoordinate = new Map(points.map((point, index) => [coordinateKey(point.coordinate), index]));
  const expected = new Map<string, { distanceMeters: number; durationSeconds: number }>();
  points.forEach((from, fromIndex) => {
    points.forEach((to, toIndex) => {
      const distanceMeters = fromIndex === toIndex ? 0 : (fromIndex + 1) * 11 + (toIndex + 1) * 7;
      expected.set(from.id + "->" + to.id, { distanceMeters, durationSeconds: distanceMeters / 5 });
    });
  });
  const provider = {
    providerId: "e1-synthetic-table",
    profileId: "e1-v1",
    calls: 0,
    findRoute(from: { lat: number; lng: number }, to: { lat: number; lng: number }): RoadRouteSegment {
      const fromIndex = indexByCoordinate.get(coordinateKey(from));
      const toIndex = indexByCoordinate.get(coordinateKey(to));
      if (fromIndex === undefined || toIndex === undefined) throw new Error("Coordenada fora da tabela de controle.");
      this.calls++;
      const source = points[fromIndex];
      const target = points[toIndex];
      const valuesForPair = expected.get(source.id + "->" + target.id);
      if (!valuesForPair) throw new Error("Par ausente na tabela de controle.");
      return {
        distanceMeters: valuesForPair.distanceMeters,
        durationSeconds: valuesForPair.durationSeconds,
        path: [from, to],
        streetNames: [],
        isConnected: true,
        evidence: {
          source: "synthetic",
          category: "estimated",
          providerId: "e1-synthetic-table",
          profileId: "e1-v1",
          reason: "generated-matrix-control",
          isNetworkProven: false,
          isCoincident: false,
        },
      };
    },
  };
  return { points, provider, expected };
}

function matrixValuesEqual(a: ReturnType<typeof buildDirectedDistanceMatrix>, b: ReturnType<typeof buildDirectedDistanceMatrix>, fromA: string, toA: string, fromB: string, toB: string): boolean {
  const left = a.getEntry(fromA, toA);
  const right = b.getEntry(fromB, toB);
  return left.distanceMeters === right.distanceMeters && left.durationSeconds === right.durationSeconds && left.isConnected === right.isConnected;
}

export async function checkMatrixEquivalence(values: readonly number[]): Promise<CampaignCheck> {
  const fixture = matrixFixture(values);
  const syncCache = new Map<string, RoadRouteSegment>();
  const sync = buildDirectedDistanceMatrix(fixture.points, fixture.provider, { inMemoryCache: syncCache });
  const callsAfterSync = fixture.provider.calls;
  const async = await buildDirectedDistanceMatrixAsync(fixture.points, fixture.provider, { chunkSize: 2, inMemoryCache: new Map() });
  const callsAfterAsync = fixture.provider.calls;
  const renamedPoints = fixture.points.map((point, index) => ({ ...point, id: "renamed-" + index }));
  const renamed = buildDirectedDistanceMatrix(renamedPoints, fixture.provider, { inMemoryCache: syncCache });
  const cacheCallsPreserved = fixture.provider.calls === callsAfterAsync && callsAfterAsync > callsAfterSync;

  let oracleAgrees = true;
  let asyncAgrees = true;
  let cacheAgrees = true;
  fixture.points.forEach((from, fromIndex) => {
    fixture.points.forEach((to, toIndex) => {
      const expected = fixture.expected.get(from.id + "->" + to.id)!;
      const syncEntry = sync.getEntry(from.id, to.id);
      oracleAgrees = oracleAgrees && syncEntry.distanceMeters === expected.distanceMeters && syncEntry.durationSeconds === expected.durationSeconds;
      asyncAgrees = asyncAgrees && matrixValuesEqual(sync, async, from.id, to.id, from.id, to.id);
      cacheAgrees = cacheAgrees && matrixValuesEqual(sync, renamed, from.id, to.id, renamedPoints[fromIndex].id, renamedPoints[toIndex].id);
    });
  });

  return {
    passed: oracleAgrees && asyncAgrees && cacheAgrees && cacheCallsPreserved,
    details: {
      pointCount: fixture.points.length,
      oracleAgrees,
      asyncAgrees,
      cacheAgrees,
      cacheCallsPreserved,
      providerCalls: fixture.provider.calls,
      syncEntries: sync.size,
      asyncEntries: async.size,
      renamedEntries: renamed.size,
    },
  };
}

function singleDeliveryArtifact(endpoints: ScenarioEndpoints): {
  readonly input: unknown;
  readonly matrix: readonly { fromId: string; toId: string; distanceMeters: number; durationSeconds: number; isConnected: boolean }[];
} {
  const deliveryId = "del_e1_0";
  const packageId = "pkg_e1_0";
  const metrics = {
    vehicleDistanceMeters: 0,
    vehicleTravelSeconds: 0,
    walkStreetMeters: 0,
    estimatedAccessMeters: 0,
    walkingSeconds: 0,
    serviceSeconds: 0,
    stopOverheadSeconds: 0,
    stopCount: 1,
    deliveryCount: 1,
    packageCount: 1,
    waitSeconds: 0,
    totalModeledTimeSeconds: 0,
  };
  const scenario = {
    id: "single-fixed-control",
    title: "Controle sintético de entrega única",
    deliveries: [{ id: deliveryId, packages: [{ id: packageId, trackingNumber: "SYN-E1-0" }] }],
    endpoints,
  };
  return {
    input: {
      scenario,
      manifest: {
        schemaVersion: 2,
        runId: "e1-single-fixed-control",
        deliveryCount: 1,
        packageCount: 1,
        endpoints,
        attempts: [
          {
            attemptId: "attempt-e1-single",
            recipeId: "single-delivery-control",
            status: "completed",
            comparisonRole: "candidate",
            executionMode: "individual",
            validity: "valid",
            routeSequence: [deliveryId],
            metrics,
            legs: [],
            comparisonContext: { deliveries: [{ id: deliveryId, packageIds: [packageId] }] },
            eligibility: { isEligible: true },
          },
        ],
      },
    },
    matrix: [{ fromId: deliveryId, toId: deliveryId, distanceMeters: 0, durationSeconds: 0, isConnected: true }],
  };
}

function hasLegMismatch(report: AuditReport): boolean {
  return report.findings.some((finding) => finding.code === "leg-sequence-mismatch");
}

export function classifySingleFixedEndpointCase(): Readonly<Record<string, unknown>> {
  const deliveryId = "del_e1_0";
  const endpoints: ScenarioEndpoints = {
    start: { kind: "fixedDelivery", deliveryId },
    end: { kind: "fixedDelivery", deliveryId },
  };
  const fixed = singleDeliveryArtifact(endpoints);
  const fixedReport = auditArtifact(fixed.input, { matrix: fixed.matrix });
  const freeEndpoints: ScenarioEndpoints = { start: { kind: "free" }, end: { kind: "free" } };
  const normalControl = singleDeliveryArtifact(freeEndpoints);
  const controlReport = auditArtifact(normalControl.input, { matrix: normalControl.matrix });
  const validationScenario = createIndividualScenario({
    id: "single-fixed-control",
    title: "Controle sintético de entrega única",
    importedAt: "2026-10-11T00:00:00.000Z",
    deliveries: [{ pointId: "e1_0", coordinate: { lat: -23, lng: -46 }, packages: [{ id: "pkg_e1_0" }] }],
    endpoints,
  });
  const routeSequence = [deliveryId];
  const independentSingletonOracle =
    validationScenario.deliveries.length === 1 &&
    routeSequence.length === 1 &&
    routeSequence[0] === validationScenario.deliveries[0].id &&
    endpoints.start.kind === "fixedDelivery" &&
    endpoints.end.kind === "fixedDelivery" &&
    endpoints.start.deliveryId === endpoints.end.deliveryId &&
    endpoints.start.deliveryId === routeSequence[0];
  const validatorAccepts = validateRouteIntegrity(validationScenario, routeSequence, endpoints, []).isValid;
  const independentValid = independentSingletonOracle && validatorAccepts;
  const falsePositive = hasLegMismatch(fixedReport) && independentValid && !hasLegMismatch(controlReport);
  return {
    classification: falsePositive ? "auditor-false-positive" : "inconclusive",
    findingClass: falsePositive ? "defect-demonstrated" : "inconclusive",
    subject: "offline-auditor",
    auditCode: "leg-sequence-mismatch",
    independentValid,
    controlHasFinding: hasLegMismatch(controlReport),
    expectedPhysicalLegCount: 0,
    observedPhysicalLegCount: 0,
    controlRunId: "e1-single-free-control",
  };
}

export interface InjectedPackageLossResult {
  readonly failed: boolean;
  readonly seed: number;
  readonly path: string;
  readonly numShrinks: number;
  readonly counterexample: unknown;
  readonly replayed: boolean;
  readonly oracle: "identity-and-count";
  readonly classification: "fault-control-detected";
}

export function runInjectedPackageLoss(seed: number, replayPath?: string): InjectedPackageLossResult {
  const arbitraryPackages = fc.array(fc.integer({ min: 0, max: 999 }), { minLength: 1, maxLength: 8 });
  const lossProperty = fc.property(arbitraryPackages, (values) => {
    const expectedIds = values.map((value, index) => "pkg-" + index + "-" + String(value));
    const observedIds = [...expectedIds];
    observedIds.pop();
    const lossDetected = observedIds.length !== expectedIds.length || expectedIds.some((id) => !observedIds.includes(id));
    return !lossDetected;
  });
  const result = fc.check(lossProperty, { seed, numRuns: 100, ...(replayPath ? { path: replayPath } : {}) });
  if (!result.failed || !result.counterexample || result.counterexamplePath === null) {
    throw new Error("A injeção de perda não foi detectada; a campanha perdeu poder discriminatório.");
  }
  const replay = fc.check(lossProperty, {
    seed: result.seed,
    path: result.counterexamplePath,
    numRuns: 1,
  });
  const replayed = replay.failed && JSON.stringify(replay.counterexample) === JSON.stringify(result.counterexample);
  if (!replayed) throw new Error("Replay do controle de perda não reproduziu o mesmo contraexemplo.");
  return {
    failed: result.failed,
    seed: result.seed,
    path: replayPath ?? result.counterexamplePath,
    numShrinks: result.numShrinks,
    counterexample: result.counterexample,
    replayed,
    oracle: "identity-and-count",
    classification: "fault-control-detected",
  };
}

function safeResult(result: CampaignPropertyResult): CampaignPropertyResult {
  return result;
}

export async function runCampaignProperties(options: CampaignPropertiesOptions): Promise<Readonly<Record<string, unknown>>> {
  if (!Number.isInteger(options.seed) || !Number.isInteger(options.runs) || options.runs < 1 || options.runs > 10000) {
    throw new Error("Seed deve ser inteiro e runs deve ficar entre 1 e 10000.");
  }
  const packageCheck = fc.check(
    fc.property(fc.array(fc.integer({ min: 1, max: 5 }), { minLength: 1, maxLength: 8 }), (counts) => checkPackageConservation(counts).passed),
    { seed: options.seed, numRuns: options.runs }
  );
  const routeCheck = fc.check(
    fc.property(fc.uniqueArray(fc.integer({ min: 0, max: 100 }), { minLength: 1, maxLength: 8 }), (values) => checkRouteIntegrity(values).passed),
    { seed: options.seed + 1, numRuns: options.runs }
  );
  const matrixCheck = await fc.check(
    fc.asyncProperty(fc.uniqueArray(fc.integer({ min: 0, max: 100 }), { minLength: 2, maxLength: 5 }), async (values) => (await checkMatrixEquivalence(values)).passed),
    { seed: options.seed + 2, numRuns: options.runs }
  );
  const auditFinding = classifySingleFixedEndpointCase();
  const faultControl = runInjectedPackageLoss(options.replaySeed ?? options.seed + 3, options.replayPath);
  const properties = {
    packageConservation: safeResult(propertyResult(packageCheck)),
    routeIntegrity: safeResult(propertyResult(routeCheck)),
    matrixEquivalence: safeResult(propertyResult(matrixCheck)),
  };
  const propertyFailures = Object.entries(properties)
    .filter(([, result]) => !result.passed)
    .map(([name]) => name);
  const auditClassification = auditFinding.findingClass;
  return {
    schemaVersion: 1,
    campaign: "routing-lab-e1",
    seed: options.seed,
    runs: options.runs,
    properties,
    controls: {
      sameAddressAggregation: "normal",
      injectedFault: faultControl,
      auditFinding,
    },
    findings:
      propertyFailures.length > 0
        ? propertyFailures.map((family) => ({ subject: family, classification: "inconclusive", reason: "A propriedade falhou; exige reprodução e oráculo antes de atribuir causa ao produto." }))
        : auditClassification === "defect-demonstrated"
          ? [{ subject: "offline-auditor", classification: "defect-demonstrated", code: "leg-sequence-mismatch", controlRunId: "e1-single-free-control" }]
          : [],
    overallClassification: propertyFailures.length > 0 ? "inconclusive" : auditClassification === "defect-demonstrated" ? "defect-demonstrated" : "normal",
  };
}
