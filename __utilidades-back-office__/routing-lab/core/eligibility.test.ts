import { describe, expect, it } from "vitest";
import { evaluateAttemptEligibility, getWinningAttemptId, rankLabAttempts } from "./eligibility";
import type { LabRunAttempt } from "./manifest";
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

const createMockAttempt = (overrides: Partial<LabRunAttempt> = {}): LabRunAttempt => ({
  comparisonRole: "candidate",
  executionMode: "individual",
  comparisonContext: {
    version: 1,
    runId: "run",
    protocolFingerprint: "same",
    formulaFingerprint: "formula",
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
  legs: [
    {
      fromDeliveryId: "d1",
      toDeliveryId: "d2",
      vehiclePathCoordinates: [],
      vehicleDistanceMeters: 1000,
      vehicleDurationSeconds: 120,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: [],
      evidence: {
        source: "network",
        category: "network",
        providerId: "local-graph",
        isNetworkProven: true,
        isCoincident: false,
      },
    },
  ],
  ...overrides,
});

describe("RF-073 operational comparison", () => {
  const context = { version: 1, runId: "run", protocolFingerprint: "same", formulaFingerprint: "formula", deliveries: ["d1", "d2", "d3", "d4", "d5"].map((id) => ({ id, packageIds: [id + "_pkg"] })) };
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
      legs: [{ ...a.legs![0], evidence: { ...a.legs![0].evidence!, isNetworkProven: false } }],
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
      legs: [estimatedLeg],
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
        deliveries: ["d1", "d2", "d3"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
        limits,
      },
      routeSequence: ["s1", "s2"],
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
        comparisonContext: { version: 1, runId: "run", protocolFingerprint: "same", formulaFingerprint: "formula", deliveries, limits: { ...limits, maxPackagesPerStop: 15 } },
        routeSequence: ["s1", "s2"],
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
        deliveries: [packagesOf("d1", 20), ...["d2", "d3", "d4", "d5"].map((id) => packagesOf(id, 1))],
        limits: { ...limits, maxPackagesPerStop: 15 },
      },
      metrics: { ...mockMetrics, packageCount: 24 },
    });
    expect(reasonsOf(individual)).not.toMatch(/limites operacionais/);
  });
});
