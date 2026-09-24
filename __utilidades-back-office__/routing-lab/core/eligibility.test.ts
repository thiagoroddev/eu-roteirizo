import { describe, expect, it } from "vitest";
import { evaluateAttemptEligibility, getWinningAttemptId, rankLabAttempts } from "./eligibility";
import type { LabRunAttempt } from "./manifest";
import type { CanonicalRouteMetrics, RouteLeg } from "./types";

const mockMetrics: CanonicalRouteMetrics = {
  vehicleDistanceMeters: 5000,
  vehicleTravelSeconds: 600,
  walkStreetMeters: 100,
  estimatedAccessMeters: 20,
  walkingSeconds: 100,
  serviceSeconds: 300,
  stopOverheadSeconds: 150,
  stopCount: 5,
  deliveryCount: 5,
  packageCount: 5,
  waitSeconds: 0,
  totalModeledTimeSeconds: 1170,
};

const createMockAttempt = (overrides: Partial<LabRunAttempt> = {}): LabRunAttempt => ({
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
    expect(evaluateAttemptEligibility(nanAttempt).isEligible).toBe(false);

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

  it("rankLabAttempts ordena elegíveis por menor score e isola inelegíveis", () => {
    const completeWorst = createMockAttempt({ attemptId: "worst", score: 2000 });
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
