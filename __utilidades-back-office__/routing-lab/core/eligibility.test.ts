import { describe, expect, it } from "vitest";
import { evaluateAttemptEligibility, getWinningAttemptId, rankLabAttempts } from "./eligibility";
import { groupingLimitsApply } from "./grouping";
import type { LabRunAttempt } from "./manifest";
import type { RecipeSnapshot } from "./recipe";
import type { CanonicalRouteMetrics, RouteLeg } from "./types";

const mockMetrics: CanonicalRouteMetrics = {
  vehicleDistanceMeters: 5000,
  vehicleTravelSeconds: 600,
  walkStreetMeters: 0,
  estimatedAccessMeters: 20,
  walkingSeconds: 100,
  serviceSeconds: 300,
  stopOverheadSeconds: 150,
  stopCount: 5,
  deliveryCount: 5,
  packageCount: 5,
  waitSeconds: 0,
  totalModeledTimeSeconds: 1150,
};

const freeEndpoints = { start: { kind: "free" as const }, end: { kind: "free" as const } };
const createMockLeg = (fromDeliveryId: string, toDeliveryId: string): RouteLeg => ({
  fromDeliveryId,
  toDeliveryId,
  vehiclePathCoordinates: [],
  vehicleDistanceMeters: 1000,
  vehicleDurationSeconds: 120,
  walkDistanceMeters: 0,
  status: "connected",
  streetNames: [],
  evidence: { source: "network", category: "network", providerId: "local-graph", isNetworkProven: true, isCoincident: false },
});
const createCompleteLegChain = (ids: readonly string[]) => ids.slice(1).map((toId, index) => createMockLeg(ids[index], toId));

const createMockAttempt = (overrides: Partial<LabRunAttempt> = {}): LabRunAttempt => ({
  comparisonRole: "candidate",
  executionMode: "individual",
  comparisonContext: {
    version: 1,
    runId: "run",
    protocolFingerprint: "same",
    formulaFingerprint: "formula",
    endpoints: freeEndpoints,
    deliveries: ["d1", "d2", "d3", "d4", "d5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
  },
  attemptId: "att_1",
  recipeId: "recipe_1",
  recipeName: "Receita 1",
  recipeVersion: "1.0",
  status: "completed",
  validity: "valid",
  validityErrors: [],
  routeSequence: ["d1", "d2", "d3", "d4", "d5"],
  score: 1500,
  metrics: mockMetrics,
  operationsUsed: 100,
  stepsUsed: 5,
  durationMs: 25,
  legs: createCompleteLegChain(["d1", "d2", "d3", "d4", "d5"]),
  ...overrides,
});

describe("RF-073 operational comparison", () => {
  const context = {
    version: 1,
    runId: "run",
    protocolFingerprint: "same",
    formulaFingerprint: "formula",
    endpoints: freeEndpoints,
    deliveries: ["d1", "d2", "d3", "d4", "d5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
  };
  const candidate = (id: string, vehicle: number, walk: number, score: number) =>
    ({
      ...createMockAttempt({ attemptId: id, score, metrics: { ...mockMetrics, vehicleTravelSeconds: vehicle, walkingSeconds: walk, totalModeledTimeSeconds: vehicle + walk + 450 } }),
      comparisonRole: "candidate",
      executionMode: "individual",
      comparisonContext: context,
    }) as LabRunAttempt;
  it("operational ranking uses complete total time", () => {
    const a = candidate("a", 100, 120, 1);
    const b = candidate("b", 150, 20, 999);
    expect(getWinningAttemptId([a, b])).toBe("b");
    expect(getWinningAttemptId([{ ...b, comparisonRole: "reference" } as LabRunAttempt])).toBeNull();
    expect(getWinningAttemptId([{ ...b, metrics: { ...b.metrics!, serviceSeconds: undefined } } as unknown as LabRunAttempt])).toBeNull();
  });
  it("cohorts profiles and ties", () => {
    const a = candidate("a", 100, 120, 1);
    const b = { ...candidate("b", 150, 20, 1), comparisonContext: { ...context, protocolFingerprint: "other" } } as LabRunAttempt;
    expect(getWinningAttemptId([a, b])).toBeNull();
    const estimated = {
      ...a,
      legs: a.legs!.map((leg, index) => (index === 0 ? { ...leg, evidence: { ...leg.evidence!, isNetworkProven: false } } : leg)),
      eligibility: { isEligible: true, profile: "approximate", reasons: [], hasEstimates: true, isComplete: true, isValid: true },
    } as LabRunAttempt;
    expect(getWinningAttemptId([estimated], { profile: "strict" })).toBeNull();
    expect(getWinningAttemptId([candidate("z", 100, 120, 1), a])).toBe("a");
  });

  it("checks exact coverage, common formula and operational limits", () => {
    const a = candidate("a", 100, 120, 1);
    const b = candidate("b", 150, 20, 999);
    expect(rankLabAttempts([a, b], { ruler: "experimental" }).winner?.attemptId).toBe("a");
    expect(rankLabAttempts([a, { ...b, comparisonContext: { ...context, formulaFingerprint: "other" } } as LabRunAttempt], { ruler: "experimental" }).winner).toBeNull();
    expect(getWinningAttemptId([{ ...a, routeSequence: ["d1", "d2", "d3", "d4", "unknown"] }])).toBeNull();
    expect(getWinningAttemptId([{ ...a, routeSequence: ["d1", "d2", "d3", "d4", "d4"] }])).toBeNull();
    // Limite operacional que vale na individual: caminhada total sem comprovacao. (O de pacotes so vale ao juntar enderecos, TASK-BG-045.)
    expect(getWinningAttemptId([{ ...a, comparisonContext: { ...context, limits: { enabled: true, maxWalkingRadiusMeters: 150, maxTotalWalkMeters: 10 } } } as LabRunAttempt])).toBeNull();
    expect(getWinningAttemptId([{ ...a, metrics: { ...a.metrics!, totalModeledTimeSeconds: 1 } }])).toBeNull();
    expect(getWinningAttemptId([{ ...a, comparisonContext: undefined }])).toBeNull();
  });
});

describe("core/eligibility.ts - Avaliação de Elegibilidade e Ranking", () => {
  it("retira do ranking uma tentativa com arco intermediário removido e rótulos antigos válidos", () => {
    const ids = ["d1", "d2", "d3", "d4"];
    const context = {
      version: 1 as const,
      runId: "b07",
      protocolFingerprint: "same",
      formulaFingerprint: "formula",
      endpoints: freeEndpoints,
      deliveries: ids.map((id) => ({ id, packageIds: [`${id}_pkg`] })),
    };
    const complete = createMockAttempt({
      attemptId: "b07-complete",
      comparisonContext: context,
      routeSequence: ids,
      legs: createCompleteLegChain(ids),
      metrics: { ...mockMetrics, stopCount: 4, deliveryCount: 4, packageCount: 4 },
    });
    const injected = {
      ...complete,
      attemptId: "b07-middle-leg-removed",
      legs: complete.legs!.filter((_, index) => index !== 1),
      validity: "valid" as const,
      validityErrors: [],
      eligibility: { isEligible: true, profile: "strict" as const, reasons: [], hasEstimates: false, isComplete: true, isValid: true },
    };

    const eligibility = evaluateAttemptEligibility(injected, { profile: "strict" });
    const ranking = rankLabAttempts([injected], { profile: "strict" });

    expect(eligibility.isValid).toBe(false);
    expect(eligibility.isEligible).toBe(false);
    expect(eligibility.reasons.join(" ")).toMatch(/cadeia de pernas viárias diverge/i);
    expect(ranking.winner).toBeNull();
    expect(ranking.ineligible.map((attempt) => attempt.attemptId)).toEqual(["b07-middle-leg-removed"]);
  });

  it("não certifica no perfil estrito histórico sem política de extremos", () => {
    const historical = createMockAttempt({ comparisonContext: { ...createMockAttempt().comparisonContext!, endpoints: undefined } });
    const result = evaluateAttemptEligibility(historical, { profile: "strict" });

    expect(result.isValid).toBe(false);
    expect(result.isEligible).toBe(false);
    expect(result.reasons.join(" ")).toMatch(/política de extremos ausente/i);
  });

  it("preserva a cadeia interna histórica no perfil aproximado com extremos desconhecidos", () => {
    const historical = createMockAttempt({
      comparisonContext: { ...createMockAttempt().comparisonContext!, endpoints: undefined },
      legs: [
        { ...createMockLeg("d1", "d2"), fromDeliveryId: null, toDeliveryId: "d1" },
        ...createCompleteLegChain(["d1", "d2", "d3", "d4", "d5"]),
        { ...createMockLeg("d4", "d5"), fromDeliveryId: "d5", toDeliveryId: null },
      ],
    });

    const approximate = evaluateAttemptEligibility(historical, { profile: "approximate" });
    const strict = evaluateAttemptEligibility(historical, { profile: "strict" });

    expect(approximate.isEligible).toBe(true);
    expect(approximate.isValid).toBe(true);
    expect(strict.isEligible).toBe(false);
    expect(strict.reasons.join(" ")).toMatch(/política de extremos ausente/i);
  });

  it("continua rejeitando arco interno omitido entre extremos históricos desconhecidos", () => {
    const completeChain = createCompleteLegChain(["d1", "d2", "d3", "d4", "d5"]);
    const historical = createMockAttempt({
      comparisonContext: { ...createMockAttempt().comparisonContext!, endpoints: undefined },
      legs: [
        { ...createMockLeg("d1", "d2"), fromDeliveryId: null, toDeliveryId: "d1" },
        ...completeChain.filter((_, index) => index !== 1),
        { ...createMockLeg("d4", "d5"), fromDeliveryId: "d5", toDeliveryId: null },
      ],
    });

    const result = evaluateAttemptEligibility(historical, { profile: "approximate" });

    expect(result.isValid).toBe(false);
    expect(result.isEligible).toBe(false);
    expect(result.reasons.join(" ")).toMatch(/cadeia de pernas viárias diverge/i);
  });

  it("mantém três pontos e dois arcos para cinco pacotes agrupados em três endereços", () => {
    const deliveries = [
      { id: "d1", packageIds: ["d1_a", "d1_b"] },
      { id: "d2", packageIds: ["d2_a", "d2_b"] },
      { id: "d3", packageIds: ["d3_a"] },
    ];
    const grouped = createMockAttempt({
      executionMode: "grouped",
      comparisonContext: { ...createMockAttempt().comparisonContext!, deliveries },
      routeSequence: ["s1", "s2", "s3"],
      stops: [
        { id: "s1", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d1"], packageCount: 2, kind: "singleton" },
        { id: "s2", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d2"], packageCount: 2, kind: "singleton" },
        { id: "s3", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d3"], packageCount: 1, kind: "singleton" },
      ],
      legs: [createMockLeg("d1", "d2"), createMockLeg("d2", "d3")],
      metrics: { ...mockMetrics, stopCount: 3, deliveryCount: 3, packageCount: 5 },
    });
    const result = evaluateAttemptEligibility(grouped, { profile: "strict" });

    expect(result.isEligible).toBe(true);
    expect(grouped.stops).toHaveLength(3);
    expect(grouped.legs).toHaveLength(2);
    expect(grouped.comparisonContext?.deliveries.reduce((count, delivery) => count + delivery.packageIds.length, 0)).toBe(5);
  });

  it("aprova tentativa completa, válida e com pernas comprovadas no perfil estrito", () => {
    const attempt = createMockAttempt();
    const res = evaluateAttemptEligibility(attempt, { profile: "strict" });

    expect(res.isEligible).toBe(true);
    expect(res.isValid).toBe(true);
    expect(res.isComplete).toBe(true);
    expect(res.hasEstimates).toBe(false);
    expect(res.reasons).toHaveLength(0);
  });

  it("orçamento esgotado admite somente solução completa validada", () => {
    // 1. Orçamento esgotado COM solução completa e validada -> ELEGÍVEL
    const completeBudgetAttempt = createMockAttempt({
      attemptId: "att_budget_complete",
      status: "budget-exhausted",
      validity: "valid",
      routeSequence: ["d1", "d2", "d3", "d4", "d5"],
    });
    const resComplete = evaluateAttemptEligibility(completeBudgetAttempt, { profile: "strict" });
    expect(resComplete.isEligible).toBe(true);
    expect(resComplete.isValid).toBe(true);

    // 2. Orçamento esgotado COM solução incompleta -> INELEGÍVEL
    const incompleteBudgetAttempt = createMockAttempt({
      attemptId: "att_budget_incomplete",
      status: "budget-exhausted",
      validity: "incomplete",
      routeSequence: ["d1", "d2"], // atendeu apenas 2 de 5 entregas
    });
    const resIncomplete = evaluateAttemptEligibility(incompleteBudgetAttempt, { profile: "strict" });
    expect(resIncomplete.isEligible).toBe(false);
    expect(resIncomplete.isComplete).toBe(false);
    expect(resIncomplete.reasons.some((r) => r.includes("Orçamento esgotado sem alcançar uma solução completa"))).toBe(true);
  });

  it("estimativa não disputa perfil estrito", () => {
    const estimatedLeg: RouteLeg = {
      fromDeliveryId: "d2",
      toDeliveryId: "d3",
      vehiclePathCoordinates: [],
      vehicleDistanceMeters: 1200,
      vehicleDurationSeconds: 150,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: [],
      evidence: {
        source: "fallback",
        category: "estimated",
        providerId: "haversine-estimate",
        isNetworkProven: false,
        isCoincident: false,
        reason: "Sem conexão direta na malha viária",
      },
    };

    const attemptWithEstimates = createMockAttempt({
      attemptId: "att_estimated",
      legs: createCompleteLegChain(["d1", "d2", "d3", "d4", "d5"]).map((leg) => (leg.fromDeliveryId === estimatedLeg.fromDeliveryId ? estimatedLeg : leg)),
    });

    // No perfil estrito: REJEITADO
    const resStrict = evaluateAttemptEligibility(attemptWithEstimates, { profile: "strict" });
    expect(resStrict.isEligible).toBe(false);
    expect(resStrict.hasEstimates).toBe(true);
    expect(resStrict.reasons.some((r) => r.includes("não disputam o perfil operacional estrito"))).toBe(true);

    // No perfil aproximado: ADMITIDO
    const resApprox = evaluateAttemptEligibility(attemptWithEstimates, { profile: "approximate" });
    expect(resApprox.isEligible).toBe(true);
    expect(resApprox.hasEstimates).toBe(true);
    expect(resApprox.reasons).toHaveLength(0);
  });

  it("rejeita tentativa incompleta mesmo com score baixo", () => {
    const incompleteAttempt = createMockAttempt({
      attemptId: "att_incomplete",
      validity: "incomplete",
      score: 100, // score artificialmente muito baixo por ter andado quase nada
    });

    const res = evaluateAttemptEligibility(incompleteAttempt);
    expect(res.isEligible).toBe(false);
    expect(res.isComplete).toBe(false);
    expect(res.reasons.some((r) => r.includes("incompleta e omitiu entregas"))).toBe(true);
  });

  it("rejeita tentativa com métricas ou score não finitos", () => {
    const nanAttempt = createMockAttempt({
      score: NaN,
    });
    expect(evaluateAttemptEligibility(nanAttempt, { ruler: "experimental" }).isEligible).toBe(false);

    const infAttempt = createMockAttempt({
      metrics: {
        ...mockMetrics,
        vehicleDistanceMeters: Infinity,
      },
    });
    expect(evaluateAttemptEligibility(infAttempt).isEligible).toBe(false);
  });

  it("rejeita tentativas com status failed, cancelled ou incompatible", () => {
    expect(evaluateAttemptEligibility(createMockAttempt({ status: "failed" })).isEligible).toBe(false);
    expect(evaluateAttemptEligibility(createMockAttempt({ status: "cancelled" })).isEligible).toBe(false);
    expect(evaluateAttemptEligibility(createMockAttempt({ status: "incompatible", error: "Não suporta extremos" })).isEligible).toBe(false);
  });

  it("rankLabAttempts ordena elegíveis por menor tempo total e isola inelegíveis", () => {
    const completeWorst = createMockAttempt({ attemptId: "worst", score: 2000, metrics: { ...mockMetrics, vehicleTravelSeconds: 700, totalModeledTimeSeconds: 1250 } });
    const completeBest = createMockAttempt({ attemptId: "best", score: 1000 });
    const incompleteTiny = createMockAttempt({ attemptId: "tiny_incomplete", score: 50, validity: "incomplete" });

    const ranking = rankLabAttempts([completeWorst, incompleteTiny, completeBest]);

    expect(ranking.winner?.attemptId).toBe("best");
    expect(ranking.rankedEligible.map((a) => a.attemptId)).toEqual(["best", "worst"]);
    expect(ranking.ineligible.map((a) => a.attemptId)).toEqual(["tiny_incomplete"]);
  });

  it("getWinningAttemptId retorna null se nenhuma tentativa for elegível", () => {
    const incomplete1 = createMockAttempt({ attemptId: "inc1", validity: "incomplete", score: 10 });
    const incomplete2 = createMockAttempt({ attemptId: "inc2", validity: "incomplete", score: 20 });

    expect(getWinningAttemptId([incomplete1, incomplete2])).toBeNull();
  });
});

describe("core/eligibility.ts - limites do card e parada unitaria (TASK-BG-038)", () => {
  const limits = { enabled: true, maxWalkingRadiusMeters: 150, maxWalkFromStopMeters: 60, maxLoopStreetMeters: 120 };
  const stopMetric = (stopId: string, walkStreetMeters: number, deliveryCount: number) => ({
    stopId,
    walkStreetMeters,
    estimatedAccessMeters: 0,
    totalWalkMeters: walkStreetMeters,
    walkingSeconds: walkStreetMeters,
    serviceSeconds: 0,
    overheadSeconds: 0,
    totalStopSeconds: walkStreetMeters,
    deliveryCount,
    packageCount: deliveryCount,
    deliveryUnitCount: deliveryCount,
  });
  const groupedAttempt = (groupedWalk: number, groupedFromAnchor: number) =>
    createMockAttempt({
      executionMode: "grouped",
      comparisonContext: {
        version: 1,
        runId: "run",
        protocolFingerprint: "same",
        formulaFingerprint: "formula",
        endpoints: freeEndpoints,
        deliveries: ["d1", "d2", "d3"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
        limits,
      },
      routeSequence: ["s1", "s2"],
      legs: [createMockLeg("d1", "d2")],
      stops: [
        { id: "s1", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d1"], packageCount: 1, kind: "singleton" },
        { id: "s2", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d2", "d3"], packageCount: 2, kind: "grouped" },
      ],
      metrics: { ...mockMetrics, deliveryCount: 3, packageCount: 3, stopCount: 2 },
      // A parada de um endereco so anda 300 m (acesso longo, inevitavel) e esta a 150 m da ancora.
      stopMetrics: [stopMetric("s1", 300, 1), stopMetric("s2", groupedWalk, 2)],
      constraintEvidence: [
        { stopId: "s1", maxWalkFromAnchorMeters: 150, networkProven: true },
        { stopId: "s2", maxWalkFromAnchorMeters: groupedFromAnchor, networkProven: true },
      ],
    }) as LabRunAttempt;

  it("parada unitaria fica isenta dos limites de agrupamento", () => {
    const reasons = evaluateAttemptEligibility(groupedAttempt(100, 50), { profile: "strict" }).reasons.join(" | ");
    expect(reasons).not.toMatch(/limites operacionais|desde a âncora/);
  });

  it("parada agrupada acima do limite continua reprovando", () => {
    expect(evaluateAttemptEligibility(groupedAttempt(200, 50), { profile: "strict" }).reasons.join(" | ")).toMatch(/limites operacionais/);
    expect(evaluateAttemptEligibility(groupedAttempt(100, 80), { profile: "strict" }).reasons.join(" | ")).toMatch(/desde a âncora/);
  });

  it("limite de circuito confere a caminhada total com o trecho final", () => {
    // Rede 100 m cabe no limite de 120 m, mas com 60 m de trecho final a parada anda 160 m (TASK-BG-043).
    const attempt = groupedAttempt(100, 50);
    const withFinalLeg = {
      ...attempt,
      stopMetrics: attempt.stopMetrics!.map((m) => (m.stopId === "s2" ? { ...m, estimatedAccessMeters: 60, totalWalkMeters: 160, walkingSeconds: 160 } : m)),
    } as LabRunAttempt;
    expect(evaluateAttemptEligibility(withFinalLeg, { profile: "strict" }).reasons.join(" | ")).toMatch(/limites operacionais/);
  });

  it("limite de pacotes vale para parada agrupada e nao para endereco sozinho", () => {
    // Capacidade da sacola (TASK-BG-045): limita quem entra no grupo, nao o endereco que nao tem como dividir.
    const packagesOf = (id: string, count: number) => ({ id, packageIds: Array.from({ length: count }, (_, i) => `${id}_pkg${i}`) });
    const withPackages = (alone: number, grouped: readonly [number, number]) => {
      const deliveries = [packagesOf("d1", alone), packagesOf("d2", grouped[0]), packagesOf("d3", grouped[1])];
      const total = alone + grouped[0] + grouped[1];
      return createMockAttempt({
        executionMode: "grouped",
        comparisonContext: {
          version: 1,
          runId: "run",
          protocolFingerprint: "same",
          formulaFingerprint: "formula",
          endpoints: freeEndpoints,
          deliveries,
          limits: { ...limits, maxPackagesPerStop: 15 },
        },
        routeSequence: ["s1", "s2"],
        legs: [createMockLeg("d1", "d2")],
        stops: [
          { id: "s1", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d1"], packageCount: alone, kind: "singleton" },
          { id: "s2", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d2", "d3"], packageCount: grouped[0] + grouped[1], kind: "grouped" },
        ],
        metrics: { ...mockMetrics, deliveryCount: 3, packageCount: total, stopCount: 2 },
        stopMetrics: [stopMetric("s1", 40, 1), stopMetric("s2", 100, 2)],
        constraintEvidence: [
          { stopId: "s1", maxWalkFromAnchorMeters: 20, networkProven: true },
          { stopId: "s2", maxWalkFromAnchorMeters: 50, networkProven: true },
        ],
      }) as LabRunAttempt;
    };
    const reasonsOf = (attempt: LabRunAttempt) => evaluateAttemptEligibility(attempt, { profile: "strict" }).reasons.join(" | ");

    // Predio com 20 pacotes sozinho e parada agrupada com 8 + 7 = 15, no limite: nada viola.
    expect(reasonsOf(withPackages(20, [8, 7]))).not.toMatch(/limites operacionais/);
    // Parada agrupada com 8 + 8 = 16 passou da sacola.
    expect(reasonsOf(withPackages(1, [8, 8]))).toMatch(/limites operacionais/);

    // Modalidade individual: toda entrega e um endereco sozinho.
    const individual = createMockAttempt({
      comparisonContext: {
        version: 1,
        runId: "run",
        protocolFingerprint: "same",
        formulaFingerprint: "formula",
        endpoints: freeEndpoints,
        deliveries: [packagesOf("d1", 20), ...["d2", "d3", "d4", "d5"].map((id) => packagesOf(id, 1))],
        limits: { ...limits, maxPackagesPerStop: 15 },
      },
      metrics: { ...mockMetrics, packageCount: 24 },
    });
    expect(reasonsOf(individual)).not.toMatch(/limites operacionais/);
  });
});

describe("core/eligibility.ts - limites do card desligado e receita que forma as próprias paradas (TASK-BG-092)", () => {
  // Valores que ficaram nos campos do card desligado, como na rodada de 48 entregas de 17/10/26.
  const cardOff = { enabled: false, maxWalkingRadiusMeters: 10, searchRadiusMeters: 10, maxWalkFromStopMeters: 11, maxLoopStreetMeters: 12, maxPackagesPerStop: 13 };
  const snapshotOf = (formsOwnStops: boolean): RecipeSnapshot =>
    ({
      id: formsOwnStops ? "operator-route-anchors-v1" : "cheapest-insertion-grouped-v1",
      name: "Receita",
      description: "",
      revision: 1,
      groupingMode: formsOwnStops ? "native" : "adapted",
      capabilities: formsOwnStops ? { grouping: "native", formsOwnStops: true } : { grouping: "adapted" },
      parameters: {},
    }) as unknown as RecipeSnapshot;
  const attemptOf = (limits: Record<string, unknown>, formsOwnStops: boolean) =>
    createMockAttempt({
      executionMode: "grouped",
      recipeSnapshot: snapshotOf(formsOwnStops),
      comparisonContext: {
        version: 1,
        runId: "run",
        protocolFingerprint: "same",
        formulaFingerprint: "formula",
        endpoints: freeEndpoints,
        deliveries: ["d1", "d2", "d3"].map((id) => ({ id, packageIds: [id + "_a", id + "_b", id + "_c", id + "_d", id + "_e"] })),
        limits: limits as never,
      },
      routeSequence: ["s1", "s2"],
      legs: [createMockLeg("d1", "d2")],
      stops: [
        { id: "s1", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d1"], packageCount: 5, kind: "singleton" },
        { id: "s2", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d2", "d3"], packageCount: 10, kind: "grouped" },
      ],
      metrics: { ...mockMetrics, deliveryCount: 3, packageCount: 15, stopCount: 2 },
      stopMetrics: [
        {
          stopId: "s1",
          walkStreetMeters: 0,
          estimatedAccessMeters: 18,
          totalWalkMeters: 18,
          walkingSeconds: 18,
          serviceSeconds: 0,
          overheadSeconds: 0,
          totalStopSeconds: 18,
          deliveryCount: 1,
          packageCount: 5,
          deliveryUnitCount: 1,
        },
        {
          stopId: "s2",
          walkStreetMeters: 100,
          estimatedAccessMeters: 46,
          totalWalkMeters: 146,
          walkingSeconds: 146,
          serviceSeconds: 0,
          overheadSeconds: 0,
          totalStopSeconds: 146,
          deliveryCount: 2,
          packageCount: 10,
          deliveryUnitCount: 2,
        },
      ],
      constraintEvidence: [
        { stopId: "s1", maxWalkFromAnchorMeters: 18, networkProven: true },
        { stopId: "s2", maxWalkFromAnchorMeters: 42, networkProven: true },
      ],
    }) as LabRunAttempt;
  const reasonsOf = (attempt: LabRunAttempt) => evaluateAttemptEligibility(attempt, { profile: "strict" }).reasons.join(" | ");

  it("groupingLimitsApply só desliga os limites para receita que forma as próprias paradas com o card desligado", () => {
    expect(groupingLimitsApply(cardOff, { formsOwnStops: true })).toBe(false);
    expect(groupingLimitsApply({ ...cardOff, enabled: true }, { formsOwnStops: true })).toBe(true);
    expect(groupingLimitsApply(cardOff, { formsOwnStops: false })).toBe(true);
    expect(groupingLimitsApply(cardOff, undefined)).toBe(true);
    expect(groupingLimitsApply(undefined, { formsOwnStops: true })).toBe(false);
  });

  it("limites do card não valem para receita que forma as próprias paradas com o card desligado", () => {
    const off = attemptOf(cardOff, true);
    expect(reasonsOf(off)).not.toMatch(/limites operacionais|desde a âncora/);
    expect(evaluateAttemptEligibility(off, { profile: "strict" }).isEligible).toBe(true);
    // Discriminação: com o card ligado e os mesmos números, a mesma tentativa reprova.
    const on = attemptOf({ ...cardOff, enabled: true }, true);
    expect(reasonsOf(on)).toMatch(/limites operacionais/);
    expect(reasonsOf(on)).toMatch(/desde a âncora/);
  });

  it("demais receitas seguem com os limites do card", () => {
    expect(reasonsOf(attemptOf(cardOff, false))).toMatch(/limites operacionais/);
    expect(reasonsOf(attemptOf(cardOff, false))).toMatch(/desde a âncora/);
  });
});
