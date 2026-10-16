import { describe, it, expect } from "vitest";
import { sha256, computeScenarioFingerprint, computeEndpointsFingerprint, computeRoadGraphFingerprint, createLabRunManifest, resolveRunRoutingEngine } from "./manifest";
import { createIndividualScenario } from "./scenario";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import type { Edge, NodeTurnRule, RoadGraph } from "../../../src/utils/routing/graph";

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

  it("identifica topologia dirigida e restrições sem depender da ordem de inserção", () => {
    const makeGraph = (reverseInsertion = false, changeEdge = false, changeRestriction = false): RoadGraph => {
      const coordinates: [number, { lat: number; lng: number }][] = [
        [1, { lat: -22.9, lng: -43.2 }],
        [2, { lat: -22.91, lng: -43.21 }],
        [3, { lat: -22.92, lng: -43.22 }],
      ];
      const edges: [number, Edge[]][] = [
        [
          1,
          [
            { to: changeEdge ? 3 : 2, weight: 10, wayName: "Rua Árvore", wayId: 10 },
            { to: 3, weight: 11, wayName: "Rua Céu", wayId: 11 },
          ],
        ],
        [2, [{ to: 3, weight: 12, wayName: "Rua Brisa", wayId: 20 }]],
        [3, []],
      ];
      const restrictions: [number, NodeTurnRule[]][] = [
        [
          2,
          [
            { fromWay: 10, toWay: changeRestriction ? 30 : 20, only: false },
            { fromWay: 11, toWay: 20, only: true },
          ],
        ],
      ];
      const orderedEdges: [number, Edge[]][] = reverseInsertion ? [...edges].reverse().map(([from, outgoing]) => [from, [...outgoing].reverse()]) : edges;
      const orderedRestrictions: [number, NodeTurnRule[]][] = reverseInsertion ? [...restrictions].reverse().map(([via, rules]) => [via, [...rules].reverse()]) : restrictions;
      return {
        coords: new Map(reverseInsertion ? [...coordinates].reverse() : coordinates),
        adj: new Map(orderedEdges),
        turnRestrictions: {
          byNode: new Map(orderedRestrictions),
          byViaWay: new Map(),
        },
      };
    };

    const baseline = computeRoadGraphFingerprint(makeGraph());
    const historicalV1 = sha256("road-graph-v1:1:-22.900000,-43.200000;2:-22.910000,-43.210000;3:-22.920000,-43.220000");
    expect(baseline).toHaveLength(64);
    expect(baseline).not.toBe(historicalV1);
    expect(computeRoadGraphFingerprint(makeGraph(true))).toBe(baseline);
    expect(computeRoadGraphFingerprint(makeGraph(false, true))).not.toBe(baseline);
    expect(computeRoadGraphFingerprint(makeGraph(false, false, true))).not.toBe(baseline);
    const reversedDirection = makeGraph();
    reversedDirection.adj.set(
      1,
      reversedDirection.adj.get(1)!.filter((edge) => edge.to !== 2)
    );
    reversedDirection.adj.set(2, [{ to: 1, weight: 10, wayName: "Rua Árvore", wayId: 10 }, ...reversedDirection.adj.get(2)!]);
    expect(computeRoadGraphFingerprint(reversedDirection)).not.toBe(baseline);
    const viaWayGraph = makeGraph();
    viaWayGraph.turnRestrictions?.byViaWay.set(40, [{ fromWay: 10, viaWay: 40, toWay: 20, only: true }]);
    expect(computeRoadGraphFingerprint(viaWayGraph)).not.toBe(baseline);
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

  it("mudanças semânticas invalidam assinatura e ordem de chaves não a altera", () => {
    // 1. Ordem de chaves diferente em endpoints não altera a assinatura (canônica)
    const endpointsA = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -22.9, lng: -43.1 } },
      end: { kind: "returnToOrigin" as const },
    };
    const endpointsB = {
      end: { kind: "returnToOrigin" as const },
      start: { externalCoordinate: { lng: -43.1, lat: -22.9 }, kind: "externalCoordinate" as const },
    };
    const hashEndpointsA = computeEndpointsFingerprint(endpointsA);
    const hashEndpointsB = computeEndpointsFingerprint(endpointsB);
    expect(hashEndpointsA).toBe(hashEndpointsB);

    // Mudança semântica em endpoint altera a assinatura
    const endpointsC = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -22.900001, lng: -43.1 } },
      end: { kind: "returnToOrigin" as const },
    };
    expect(computeEndpointsFingerprint(endpointsC)).not.toBe(hashEndpointsA);

    // 2. Mudança semântica em paradas de cenário invalida a assinatura
    const deliveries = [
      { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } },
      { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 } },
    ];
    const scenarioWithoutStops = createIndividualScenario({ id: "s1", title: "C", deliveries });
    const scenarioWithStops1 = {
      ...scenarioWithoutStops,
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.95, lng: -43.19 } },
          deliveryIds: ["del_p1", "del_p2"],
          packageCount: 2,
          kind: "grouped" as const,
        },
      ],
    };
    const scenarioWithStops2 = {
      ...scenarioWithoutStops,
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.95, lng: -43.19 } },
          deliveryIds: ["del_p1"], // Mudança semântica de membros da parada
          packageCount: 1,
          kind: "singleton" as const,
        },
        {
          id: "stop_2",
          anchor: { position: { lat: -22.96, lng: -43.2 } },
          deliveryIds: ["del_p2"],
          packageCount: 1,
          kind: "singleton" as const,
        },
      ],
    };

    const hashNoStops = computeScenarioFingerprint(scenarioWithoutStops);
    const hashStops1 = computeScenarioFingerprint(scenarioWithStops1);
    const hashStops2 = computeScenarioFingerprint(scenarioWithStops2);

    expect(hashNoStops).not.toBe(hashStops1);
    expect(hashStops1).not.toBe(hashStops2);
  });

  describe("resolveRunRoutingEngine (TASK-BG-069)", () => {
    const attemptWith = (legs: unknown[]) => ({ attemptId: "a", legs }) as never;
    it("lê o motor gravado no fingerprint antes da seleção da tela", () => {
      expect(resolveRunRoutingEngine({ roadGraphFingerprint: "abc:time", selected: "local" })).toBe("local-time");
      expect(resolveRunRoutingEngine({ roadGraphFingerprint: "valhalla:local", selected: "local-time" })).toBe("valhalla");
      expect(resolveRunRoutingEngine({ roadGraphFingerprint: "synthetic_geodesic_v1", selected: "valhalla" })).toBe("synthetic");
      expect(resolveRunRoutingEngine({ roadGraphFingerprint: "abc", selected: "local-time" })).toBe("local");
    });
    it("sem fingerprint usa a prova dos trechos e, sem prova, a seleção ou o fallback", () => {
      expect(resolveRunRoutingEngine({ attempts: [attemptWith([{ evidence: { providerId: "valhalla" } }])], selected: "local" })).toBe("valhalla");
      expect(resolveRunRoutingEngine({ attempts: [attemptWith([{ timeBreakdown: {} }])], selected: "local" })).toBe("local-time");
      expect(resolveRunRoutingEngine({ selected: "local-time" })).toBe("local-time");
      expect(resolveRunRoutingEngine({ fallback: "synthetic" })).toBe("synthetic");
    });
  });
});
