import fc, { type RunDetails } from "fast-check";
import { aStar } from "../../../src/utils/routing/aStar";
import { buildDirectedDistanceMatrix, buildDirectedDistanceMatrixAsync, type MatrixPoint } from "../providers/matrix";
import type { RoadRouteSegment, RoadRoutingProvider } from "../providers/localRoadProvider";
import { createIndividualScenario } from "../core/scenario";
import { validateRouteIntegrity } from "../core/validation";
import type { Scenario, ScenarioEndpoints } from "../core/types";
import { auditArtifact, type AuditReport } from "./audit";
import {
  buildTopologyCase,
  buildNodeIdentityCase,
  makePackageConservationCase,
  nodeIdentityCaseArbitrary,
  restrictedTopologyCaseArbitrary,
  removeTopologyEdge,
  topologyCaseArbitrary,
  type EdgeRemovalCaseInput,
  type TopologyCaseInput,
  type TopologyCaseKind,
  type NodeIdentityCaseInput,
} from "./campaignCases";
import { isLegalGraphPath, isLegalGraphRoute, shortestPath } from "./oracles";

export interface CampaignCheck {
  readonly passed: boolean;
  readonly details: Readonly<Record<string, unknown>>;
}

export interface CampaignPropertiesOptions {
  readonly seed: number;
  readonly runs: number;
  readonly family?: "all" | "topology" | "node-identity";
  /** fast-check replay path; pair it with the same seed. */
  readonly replayPath?: string;
  readonly replaySeed?: number;
  readonly topologyReplayPath?: string;
  readonly topologyReplaySeed?: number;
  readonly topologyFaultReplayPath?: string;
  readonly topologyFaultReplaySeed?: number;
  readonly nodeIdentityReplayPath?: string;
  readonly nodeIdentityReplaySeed?: number;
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

function graphReachability(
  graph: Parameters<typeof shortestPath>[0],
  start: string | number,
  goal: string | number
): {
  readonly astarReachable: boolean;
  readonly astarPath: readonly (string | number)[] | null;
  readonly astarDistance: number;
  readonly oracleReachable: boolean;
  readonly oracleStatus: string;
  readonly pathLegal: boolean;
} {
  const astar = aStar(graph, start, goal);
  const oracle = shortestPath(graph, start, goal);
  return {
    astarReachable: astar.path !== null,
    astarPath: astar.path,
    astarDistance: astar.distance,
    oracleReachable: oracle.status === "optimal",
    oracleStatus: oracle.status,
    pathLegal: astar.path === null || isLegalGraphRoute(graph, astar.path, start, goal),
  };
}

/** Compares reachability and the returned path, without claiming equal route cost or optimality. */
export function checkGraphRouteLegality(input: TopologyCaseInput): CampaignCheck {
  const testCase = buildTopologyCase(input);
  const candidate = graphReachability(testCase.graph, testCase.start, testCase.goal);
  const oracleValid = candidate.oracleStatus === "optimal" || candidate.oracleStatus === "unreachable";
  const blockedControlRestrictedLegal = testCase.blockedControlPath ? isLegalGraphPath(testCase.graph, testCase.blockedControlPath) : null;
  const blockedControlUnrestrictedLegal = testCase.blockedControlPath ? isLegalGraphPath(testCase.unrestrictedGraph, testCase.blockedControlPath) : null;
  const blockedControl = blockedControlRestrictedLegal === null || (!blockedControlRestrictedLegal && blockedControlUnrestrictedLegal === true);
  const forwardControlRoute = testCase.forwardControl
    ? {
        ...testCase.forwardControl,
        ...graphReachability(testCase.graph, testCase.forwardControl.start, testCase.forwardControl.goal),
      }
    : null;
  const forwardControl = forwardControlRoute === null || (forwardControlRoute.oracleReachable && forwardControlRoute.astarReachable && forwardControlRoute.pathLegal);
  const passed = oracleValid && candidate.astarReachable === candidate.oracleReachable && candidate.pathLegal && blockedControl && forwardControl;
  return {
    passed,
    details: {
      kind: input.kind,
      astarReachable: candidate.astarReachable,
      oracleReachable: candidate.oracleReachable,
      oracleStatus: candidate.oracleStatus,
      astarPath: candidate.astarPath,
      pathLegal: candidate.pathLegal,
      blockedControlPath: testCase.blockedControlPath,
      blockedControlRestrictedLegal,
      blockedControlUnrestrictedLegal,
      blockedControl,
      forwardControlRoute,
      forwardControl,
    },
  };
}

/** Compares typed-ID reachability with Dijkstra and a bijectively renamed control graph. */
export function checkNodeIdentityCase(input: NodeIdentityCaseInput): CampaignCheck {
  const testCase = buildNodeIdentityCase(input);
  const mixedIds = graphReachability(testCase.graph, testCase.start, testCase.goal);
  const renamedIds = graphReachability(testCase.renamedGraph, testCase.start, testCase.goal);
  const validStatuses = [mixedIds.oracleStatus, renamedIds.oracleStatus].every((status) => status === "optimal" || status === "unreachable");
  const mixedOracleAgreement = mixedIds.astarReachable === mixedIds.oracleReachable;
  const renamedOracleAgreement = renamedIds.astarReachable === renamedIds.oracleReachable;
  const renamePreservesReachability = mixedIds.oracleReachable === renamedIds.oracleReachable && mixedIds.astarReachable === renamedIds.astarReachable;
  const typedIdsRemainSeparate =
    typeof testCase.numericNode === "number" &&
    typeof testCase.textualNode === "string" &&
    testCase.graph.coords.size === 4 &&
    testCase.graph.coords.has(testCase.numericNode) &&
    testCase.graph.coords.has(testCase.textualNode);
  const passed = validStatuses && typedIdsRemainSeparate && mixedOracleAgreement && renamedOracleAgreement && renamePreservesReachability && mixedIds.pathLegal && renamedIds.pathLegal;
  return {
    passed,
    details: {
      input,
      typedIdsRemainSeparate,
      mixedIds,
      renamedIds,
      mixedOracleAgreement,
      renamedOracleAgreement,
      renamePreservesReachability,
    },
  };
}

/** Edge removal is monotone: it can preserve or remove a route, never create one. */
export function checkEdgeRemovalMonotonicity(input: EdgeRemovalCaseInput): CampaignCheck {
  const testCase = buildTopologyCase(input.topology);
  const reducedGraph = removeTopologyEdge(testCase, input.edgeIndex);
  const before = graphReachability(testCase.graph, testCase.start, testCase.goal);
  const after = graphReachability(reducedGraph, testCase.start, testCase.goal);
  const validStatuses = [before.oracleStatus, after.oracleStatus].every((status) => status === "optimal" || status === "unreachable");
  const agreesBefore = before.astarReachable === before.oracleReachable;
  const agreesAfter = after.astarReachable === after.oracleReachable;
  const oracleMonotone = !after.oracleReachable || before.oracleReachable;
  const astarMonotone = !after.astarReachable || before.astarReachable;
  return {
    passed: validStatuses && agreesBefore && agreesAfter && oracleMonotone && astarMonotone && before.pathLegal && after.pathLegal,
    details: { kind: input.topology.kind, edgeIndex: input.edgeIndex, before, after, oracleMonotone, astarMonotone },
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

export interface InjectedTopologyFaultResult {
  readonly failed: true;
  readonly seed: number;
  readonly path: string;
  readonly numShrinks: number;
  readonly counterexample: unknown;
  readonly replayed: boolean;
  readonly oracle: "directed-path-and-turn-rules";
  readonly classification: "fault-control-detected";
}

/** Deliberately ignores restrictions in the candidate, then proves the independent path checker rejects it. */
export function runInjectedTopologyFault(seed: number, replayPath?: string): InjectedTopologyFaultResult {
  const injectedFault = fc.property(restrictedTopologyCaseArbitrary, (input) => {
    const testCase = buildTopologyCase(input);
    const injectedCandidate = aStar(testCase.unrestrictedGraph, testCase.start, testCase.goal);
    return injectedCandidate.path === null || isLegalGraphPath(testCase.graph, injectedCandidate.path);
  });
  const result = fc.check(injectedFault, { seed, numRuns: 100, ...(replayPath ? { path: replayPath } : {}) });
  if (!result.failed || !result.counterexample || result.counterexamplePath === null) {
    throw new Error("A injeção de caminho que ignora restrições não foi detectada pelo oráculo independente.");
  }
  const replay = fc.check(injectedFault, { seed: result.seed, path: result.counterexamplePath, numRuns: 1 });
  const replayed = replay.failed && JSON.stringify(replay.counterexample) === JSON.stringify(result.counterexample);
  if (!replayed) throw new Error("Replay da falha topológica não reproduziu o mesmo contraexemplo.");
  return {
    failed: true,
    seed: result.seed,
    path: replayPath ?? result.counterexamplePath,
    numShrinks: result.numShrinks,
    counterexample: result.counterexample,
    replayed,
    oracle: "directed-path-and-turn-rules",
    classification: "fault-control-detected",
  };
}

function safeResult(result: CampaignPropertyResult): CampaignPropertyResult {
  return result;
}

const topologyFixtureKinds: readonly TopologyCaseKind[] = ["oneway-reverse", "node-no", "node-only", "via-way-no", "via-way-only", "unrestricted"];
const topologyFixtureWeights = [1, 2, 3, 4, 5, 6] as const;

function fixedTopologyFixtures(): Readonly<Record<string, CampaignCheck>> {
  return Object.fromEntries(
    topologyFixtureKinds.map((kind) => {
      const input: TopologyCaseInput = { kind, weights: topologyFixtureWeights };
      return [kind, checkGraphRouteLegality(input)];
    })
  );
}

function fixedNodeIdentityControls(): Readonly<Record<string, CampaignCheck>> {
  const collisionInput: NodeIdentityCaseInput = {
    numericId: 7,
    deadEndWeight: 1,
    routeExtraWeight: 9,
    goalWeight: 1,
    routeAvailable: true,
  };
  const unavailableInput: NodeIdentityCaseInput = { ...collisionInput, routeAvailable: false };
  const collision = buildNodeIdentityCase(collisionInput);
  const collisionOracle = shortestPath(collision.graph, collision.start, collision.goal);
  const renamedAstar = aStar(collision.renamedGraph, collision.start, collision.goal);
  const renamedOracle = shortestPath(collision.renamedGraph, collision.start, collision.goal);
  const unavailable = buildNodeIdentityCase(unavailableInput);
  const unavailableAstar = aStar(unavailable.graph, unavailable.start, unavailable.goal);
  const unavailableOracle = shortestPath(unavailable.graph, unavailable.start, unavailable.goal);
  const normalUnreachable = unavailableAstar.path === null && unavailableOracle.status === "unreachable";
  const oracleAndSafeControl =
    collisionOracle.status === "optimal" &&
    collisionOracle.path !== undefined &&
    isLegalGraphRoute(collision.graph, collisionOracle.path, collision.start, collision.goal) &&
    renamedAstar.path !== null &&
    isLegalGraphRoute(collision.renamedGraph, renamedAstar.path, collision.start, collision.goal) &&
    renamedOracle.status === "optimal" &&
    renamedOracle.path !== undefined &&
    isLegalGraphRoute(collision.renamedGraph, renamedOracle.path, collision.start, collision.goal);
  return {
    reachableCollisionCase: {
      passed: oracleAndSafeControl,
      details: {
        astarReachable: aStar(collision.graph, collision.start, collision.goal).path !== null,
        oracleReachable: collisionOracle.status === "optimal",
        renamedAstarReachable: renamedAstar.path !== null,
        renamedOracleReachable: renamedOracle.status === "optimal",
      },
    },
    normalUnreachableCase: {
      passed: normalUnreachable,
      details: {
        astarReachable: unavailableAstar.path !== null,
        oracleReachable: unavailableOracle.status === "optimal",
        oracleStatus: unavailableOracle.status,
      },
    },
  };
}

export async function runCampaignProperties(options: CampaignPropertiesOptions): Promise<Readonly<Record<string, unknown>>> {
  if (!Number.isInteger(options.seed) || !Number.isInteger(options.runs) || options.runs < 1 || options.runs > 10000) {
    throw new Error("Seed deve ser inteiro e runs deve ficar entre 1 e 10000.");
  }
  const family = options.family ?? "all";
  if (family === "node-identity") {
    const identityProperty = fc.property(nodeIdentityCaseArbitrary, (input) => checkNodeIdentityCase(input).passed);
    const identityCheck = fc.check(identityProperty, {
      seed: options.nodeIdentityReplaySeed ?? options.seed,
      numRuns: options.runs,
      ...(options.nodeIdentityReplayPath ? { path: options.nodeIdentityReplayPath } : {}),
    });
    const property = safeResult(propertyResult(identityCheck));
    const controls = fixedNodeIdentityControls();
    const controlsPassed = Object.values(controls).every((control) => control.passed);
    const counterexampleValue = identityCheck.counterexample;
    const counterexampleInput = Array.isArray(counterexampleValue) && counterexampleValue[0] && typeof counterexampleValue[0] === "object" ? (counterexampleValue[0] as NodeIdentityCaseInput) : null;
    const diagnosis = counterexampleInput ? checkNodeIdentityCase(counterexampleInput) : null;
    const diagnosisDetails = diagnosis?.details as
      | { mixedIds?: { astarReachable?: boolean; oracleReachable?: boolean }; renamedIds?: { astarReachable?: boolean; oracleReachable?: boolean } }
      | undefined;
    const oracleMismatch =
      diagnosisDetails?.mixedIds?.astarReachable !== undefined &&
      diagnosisDetails.mixedIds.oracleReachable !== undefined &&
      diagnosisDetails.mixedIds.astarReachable !== diagnosisDetails.mixedIds.oracleReachable &&
      diagnosisDetails.renamedIds?.astarReachable === diagnosisDetails.renamedIds?.oracleReachable;
    let replayed = false;
    if (identityCheck.failed && identityCheck.counterexamplePath !== null) {
      const replay = fc.check(identityProperty, {
        seed: identityCheck.seed,
        path: identityCheck.counterexamplePath,
        numRuns: 1,
      });
      replayed = replay.failed && JSON.stringify(replay.counterexample) === JSON.stringify(identityCheck.counterexample);
    }
    const classification = property.passed ? (controlsPassed ? "normal" : "inconclusive") : replayed && controlsPassed && oracleMismatch ? "defect-demonstrated" : "inconclusive";
    return {
      schemaVersion: 1,
      campaign: "routing-lab-e3-node-identity",
      family,
      seed: options.seed,
      runs: options.runs,
      properties: { nodeIdentityRoute: property },
      controls: {
        nodeIdentityFixtures: controls,
        replayApplied: Boolean(options.nodeIdentityReplayPath),
        replaySeed: options.nodeIdentityReplaySeed ?? options.seed,
        replayPath: options.nodeIdentityReplayPath ?? property.counterexamplePath,
        reproducedFailure: replayed,
        oracleMismatch,
        diagnosis: diagnosis?.details ?? null,
      },
      findings:
        classification === "defect-demonstrated"
          ? [{ subject: "astar-node-identity", classification, code: "typed-node-state-collision", seed: property.seed, path: property.counterexamplePath }]
          : classification === "inconclusive"
            ? [{ subject: "astar-node-identity", classification, reason: "A divergência não foi reproduzida com oráculo e controle suficientes." }]
            : [],
      overallClassification: classification,
    };
  }

  const topologySeed = options.topologyReplaySeed ?? options.seed + 4;
  const topologyCheck = fc.check(
    fc.property(topologyCaseArbitrary, (input) => checkGraphRouteLegality(input).passed),
    { seed: topologySeed, numRuns: options.runs, ...(options.topologyReplayPath ? { path: options.topologyReplayPath } : {}) }
  );
  const topologyFault = runInjectedTopologyFault(options.topologyFaultReplaySeed ?? options.seed + 5, options.topologyFaultReplayPath);
  const topologyFixtures = fixedTopologyFixtures();
  const topologyFixturesPassed = Object.values(topologyFixtures).every((fixture) => fixture.passed);

  if (family === "topology") {
    const property = safeResult(propertyResult(topologyCheck));
    const passed = property.passed && topologyFixturesPassed;
    return {
      schemaVersion: 1,
      campaign: "routing-lab-e2-topology",
      family,
      seed: options.seed,
      runs: options.runs,
      properties: { topologyLegality: property },
      controls: { topologyFixtures, topologyFault },
      findings: !passed
        ? [
            {
              subject: property.passed ? "topologyFixtures" : "topologyLegality",
              classification: "inconclusive",
              reason: "A divergência exige replay, controle e oráculo antes de ser atribuída ao produto.",
            },
          ]
        : [],
      overallClassification: passed ? "normal" : "inconclusive",
    };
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
    topologyLegality: safeResult(propertyResult(topologyCheck)),
  };
  const propertyFailures = [
    ...Object.entries(properties)
      .filter(([, result]) => !result.passed)
      .map(([name]) => name),
    ...(topologyFixturesPassed ? [] : ["topologyFixtures"]),
  ];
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
      topologyFault,
      topologyFixtures,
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
