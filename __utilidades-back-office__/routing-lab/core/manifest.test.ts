import { describe, it, expect } from "vitest";
import { sha256, computeScenarioFingerprint, computeEndpointsFingerprint, createLabRunManifest } from "./manifest";
import { createIndividualScenario } from "./scenario";
import { PRESET_MODELED_TIME } from "../formulas/presets";

describe("core/manifest.ts - Manifesto e Hashes Determinísticos", () => {
  it("computa SHA-256 correto para vetores de teste NIST conhecidos", () => {
    // String vazia
    expect(sha256("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");

    // hello world
    expect(sha256("hello world")).toBe("b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9");

    // Caracteres acentuados UTF-8
    expect(sha256("Laboratório de Roteirização")).toBeDefined();
    expect(sha256("Laboratório de Roteirização")).toHaveLength(64);
  });

  it("calcula fingerprint idêntico para cenários com linhas em ordem diferente", () => {
    const rawA = [
      { pointId: "pt_2", coordinate: { lat: -22.98, lng: -43.2 } },
      { pointId: "pt_1", coordinate: { lat: -22.95, lng: -43.19 } },
    ];
    const rawB = [
      { pointId: "pt_1", coordinate: { lat: -22.95, lng: -43.19 } },
      { pointId: "pt_2", coordinate: { lat: -22.98, lng: -43.2 } },
    ];

    const scenarioA = createIndividualScenario({
      id: "scen_a",
      title: "Cenário A",
      deliveries: rawA,
    });
    const scenarioB = createIndividualScenario({
      id: "scen_b",
      title: "Cenário B",
      deliveries: rawB,
    });

    const hashA = computeScenarioFingerprint(scenarioA);
    const hashB = computeScenarioFingerprint(scenarioB);

    expect(hashA).toBe(hashB);
  });

  it("calcula fingerprint diferente quando uma coordenada ou contagem muda", () => {
    const rawA = [{ pointId: "pt_1", coordinate: { lat: -22.95, lng: -43.19 } }];
    const rawB = [{ pointId: "pt_1", coordinate: { lat: -22.950001, lng: -43.19 } }];

    const scenarioA = createIndividualScenario({ id: "scen_a", title: "A", deliveries: rawA });
    const scenarioB = createIndividualScenario({ id: "scen_b", title: "B", deliveries: rawB });

    expect(computeScenarioFingerprint(scenarioA)).not.toBe(computeScenarioFingerprint(scenarioB));
  });

  it("cria manifesto completo com tentativas e metadados estruturados", () => {
    const raw = [
      { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } },
      { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 } },
    ];
    const scenario = createIndividualScenario({ id: "scen_1", title: "Cenário Teste", deliveries: raw });
    const formula = PRESET_MODELED_TIME;

    const manifest = createLabRunManifest({
      runId: "run_2026-09-19_001",
      scenario,
      roadGraphFingerprint: "graph_sha_abc123",
      endpoints: {
        start: { kind: "free" },
        end: { kind: "free" },
      },
      formula,
      status: "completed",
      commonPreparationMs: 45,
      totalDurationMs: 120,
      attempts: [
        {
          attemptId: "run_2026-09-19_001_imported",
          recipeId: "imported-order",
          recipeName: "Ordem Importada",
          recipeVersion: "1.0.0",
          status: "completed",
          routeSequence: ["p1", "p2"],
          score: 1500,
          operationsUsed: 2,
          stepsUsed: 0,
          durationMs: 5,
        },
      ],
    });

    expect(manifest.runId).toBe("run_2026-09-19_001");
    expect(manifest.scenarioName).toBe("Cenário Teste");
    expect(manifest.deliveryCount).toBe(2);
    expect(manifest.packageCount).toBe(2);
    expect(manifest.attempts).toHaveLength(1);
    expect(manifest.attempts[0].recipeId).toBe("imported-order");
    expect(manifest.attempts[0].status).toBe("completed");
    expect(computeEndpointsFingerprint(manifest.endpoints)).toBeDefined();
  });

  it("manifesto registra winningAttemptId e metadados de elegibilidade", () => {
    const raw = [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } }];
    const scenario = createIndividualScenario({ id: "scen_1", title: "Cenário Teste", deliveries: raw });

    const manifest = createLabRunManifest({
      runId: "run_winner_test",
      scenario,
      roadGraphFingerprint: "graph_123",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      status: "completed",
      winningAttemptId: "run_winner_test_att1",
      attempts: [
        {
          attemptId: "run_winner_test_att1",
          recipeId: "rec1",
          recipeName: "Receita 1",
          recipeVersion: "1.0",
          status: "completed",
          validity: "valid",
          validityErrors: [],
          eligibility: {
            isEligible: true,
            profile: "strict",
            reasons: [],
            hasEstimates: false,
            isComplete: true,
            isValid: true,
          },
          score: 100,
          operationsUsed: 1,
          stepsUsed: 1,
          durationMs: 2,
        },
      ],
    });

    expect(manifest.winningAttemptId).toBe("run_winner_test_att1");
    expect(manifest.attempts[0].validity).toBe("valid");
    expect(manifest.attempts[0].eligibility?.isEligible).toBe(true);
  });
});
