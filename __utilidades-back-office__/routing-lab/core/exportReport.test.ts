import { describe, it, expect } from "vitest";
import { timeLegFixture } from "./__fixtures__/timeLeg";
import { valhallaTimeLegFixture } from "./__fixtures__/valhallaTraceAttributes";
import { generateFullLabReport, generateComparisonReport, generateSequenceReport, generateStepTraceReport, generateLegInspectionReport } from "./exportReport";
import type { Scenario, RouteLeg, ScenarioEndpoints } from "./types";
import type { LabRunAttempt, LabRunManifest } from "./manifest";
import type { FormulaDefinition } from "../formulas/definition";
import type { StepDecisionTrace } from "./trace";
import { fixtureCandidate, fixtureReferenceAttempt, fixtureScenario } from "../browser/__fixtures__/referenceAttempt";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import { addObservedTravelSample } from "./observedTravelTime";
import { HIERARCHICAL_GROUPING_ID, getGroupingStrategy } from "../grouping/strategies";
import { DEFAULT_SYNTHETIC_DETOUR_FACTOR } from "../providers/syntheticRoadProvider";

describe("core/exportReport.ts - Geração de Dossiê Analítico para IA", () => {
  it("seção de referência avaliada", () => {
    const reference = fixtureReferenceAttempt();
    const candidate = fixtureCandidate(reference);
    const manifest = {
      runId: "run_fixture",
      createdAt: "2026-09-28T12:00:00.000Z",
      scenarioFingerprint: "s",
      scenarioName: fixtureScenario.title,
      deliveryCount: 3,
      packageCount: 3,
      roadGraphFingerprint: "synthetic_geodesic_v1",
      endpoints: fixtureScenario.endpoints,
      formula: PRESET_MODELED_TIME,
      status: "completed",
      commonPreparationMs: 1,
      totalDurationMs: 1,
      attempts: [candidate, reference],
      winningAttemptId: candidate.attemptId,
    } as LabRunManifest;
    const report = generateFullLabReport({ manifest, scenario: fixtureScenario, formula: PRESET_MODELED_TIME, attempts: manifest.attempts });
    expect(report).toContain("## Referência humana avaliada");
    expect(report).toContain("Minha rota");
    expect(report).toContain("Avaliação geodésica");
    expect(report).toContain("Perfil exportado pelo app");
    expect(report).toContain('"radiusMeters": 45');
    expect(report).toContain("Delta vs referência");
    expect(report).toContain("Rodada sem malha viária");
    expect(report).not.toContain("Estimativa em linha reta");
    expect(report).not.toContain("Referência humana apenas visual");
    expect(report).not.toContain("NaN");
  });
  const mockScenario: Scenario = {
    id: "scen_rio_sul",
    revision: 1,
    importedAt: "2026-09-22T04:20:00.000Z",
    importedOrder: ["del_1", "del_2", "del_3"],
    endpoints: { start: { kind: "free" }, end: { kind: "free" } },
    title: "Romaneio Zona Sul (14-11-2025)",
    sourceFileName: "14-11-2025.xlsx",
    atCodes: ["AT20251114001"],
    deliveries: [
      {
        id: "del_1",
        pointId: "101",
        coordinate: { lat: -22.9845, lng: -43.2045 },
        roadProjection: { position: { lat: -22.9845, lng: -43.2045 } },
        estimatedAccessMeters: 0,
        packages: [{ id: "pkg_1" }, { id: "pkg_2" }],
        importedSequence: 1,
        notes: "Rua Visconde de Pirajá, 150",
      },
      {
        id: "del_2",
        pointId: "102",
        coordinate: { lat: -22.9855, lng: -43.2055 },
        roadProjection: { position: { lat: -22.9855, lng: -43.2055 } },
        estimatedAccessMeters: 0,
        packages: [{ id: "pkg_3" }],
        importedSequence: 2,
        notes: "Rua Garcia D'Ávila, 80",
      },
      {
        id: "del_3",
        pointId: "103",
        coordinate: { lat: -22.9865, lng: -43.2065 },
        roadProjection: { position: { lat: -22.9865, lng: -43.2065 } },
        estimatedAccessMeters: 0,
        packages: [{ id: "pkg_4" }, { id: "pkg_5" }, { id: "pkg_6" }],
        importedSequence: 3,
        notes: "Rua Aníbal de Mendonça, 40",
      },
    ],
  };

  const mockFormula: FormulaDefinition = {
    id: "distancia_pura_v1",
    revision: 1,
    name: "Distância Pura em Metros",
    description: "Minimiza exclusivamente a quilometragem do veículo",
    unit: "meters",
    terms: [
      { metric: "vehicleDistanceMeters", weight: 1.0, unitLabel: "m" },
      { metric: "vehicleTravelSeconds", weight: 0.1, unitLabel: "s" },
    ],
    constantTerm: 50,
  };

  const mockAttempts: LabRunAttempt[] = [
    {
      attemptId: "att_nn",
      recipeId: "nearest-neighbor-road-v1",
      recipeName: "Vizinho Mais Próximo Viário",
      recipeVersion: "1.0.0",
      status: "completed",
      score: 1850.5,
      scoreBreakdown: {
        score: 1850.5,
        unit: "meters",
        status: "available",
        terms: [
          { metric: "vehicleDistanceMeters", rawValue: 1800, weight: 1.0, enabled: true, contribution: 1800, status: "available" },
          { metric: "vehicleTravelSeconds", rawValue: 5.0, weight: 0.1, enabled: true, contribution: 0.5, status: "available" },
        ],
        constantContribution: 50,
      },
      durationMs: 42,
      operationsUsed: 15,
      stepsUsed: 3,
      metrics: {
        vehicleDistanceMeters: 1800,
        vehicleTravelSeconds: 360,
        walkStreetMeters: 0,
        estimatedAccessMeters: 0,
        walkingSeconds: 0,
        serviceSeconds: 0,
        stopOverheadSeconds: 0,
        stopCount: 3,
        waitSeconds: 0,
        deliveryCount: 3,
        packageCount: 6,
        totalModeledTimeSeconds: 360,
      },
      routeSequence: ["del_1", "del_2", "del_3"],
      legs: [
        {
          fromDeliveryId: "del_1",
          toDeliveryId: "del_2",
          vehicleDistanceMeters: 600,
          vehicleDurationSeconds: 120,
          walkDistanceMeters: 0,
          vehiclePathCoordinates: [
            { lat: -22.9845, lng: -43.2045 },
            { lat: -22.9855, lng: -43.2055 },
          ],
          streetNames: ["Rua Visconde de Pirajá", "Rua Garcia D'Ávila"],
          status: "connected",
        },
        {
          fromDeliveryId: "del_2",
          toDeliveryId: "del_3",
          vehicleDistanceMeters: 1200,
          vehicleDurationSeconds: 240,
          walkDistanceMeters: 0,
          vehiclePathCoordinates: [
            { lat: -22.9855, lng: -43.2055 },
            { lat: -22.9865, lng: -43.2065 },
          ],
          streetNames: ["Rua Garcia D'Ávila", "Rua Aníbal de Mendonça"],
          status: "connected",
        },
      ],
    },
  ];

  it("generateComparisonReport gera tabela com receitas, métricas e breakdown de pesos", () => {
    const report = generateComparisonReport(mockAttempts, mockFormula);

    expect(report).toContain("### Resultados Comparativos da Rodada");
    expect(report).toContain("Vizinho Mais Próximo Viário");
    expect(report).toContain("`1850.50 meters`");
    expect(report).toContain("1.80 km");
    expect(report).toContain("42 ms");
    expect(report).toContain("Decomposição das Variáveis de Cálculo");
    expect(report).toContain("`vehicleDistanceMeters`: valor bruto = **1800**");
  });

  it("duração total inclui todas as parcelas", () => {
    const attemptWithMetrics: LabRunAttempt = {
      attemptId: "att_multi_metrics",
      recipeId: "test-multi",
      recipeName: "Teste Multi Parcelas",
      recipeVersion: "1.0.0",
      status: "completed",
      score: 100,
      durationMs: 10,
      operationsUsed: 1,
      stepsUsed: 1,
      metrics: {
        vehicleDistanceMeters: 500,
        vehicleTravelSeconds: 100,
        walkStreetMeters: 50,
        estimatedAccessMeters: 0,
        walkingSeconds: 20,
        serviceSeconds: 300,
        stopOverheadSeconds: 60,
        waitSeconds: 0,
        stopCount: 1,
        deliveryCount: 1,
        packageCount: 1,
        totalModeledTimeSeconds: 480, // 100 + 20 + 300 + 60 + 0 = 480 s = 8 min
      },
      routeSequence: ["del_1"],
    };

    const report = generateComparisonReport([attemptWithMetrics], mockFormula);
    // Duração total deve formatar 480s (8 min), não apenas os 100s (1min 40s) de condução veicular
    // A linha do total soma todas as parcelas (480 s), não só o veículo (100 s, que tem linha própria).
    expect(report).toContain("| Total da rota | 8 min |");
    expect(report).toContain("| Veículo | 1min 40s |");
  });

  it("dossie mostra a distancia a pe com o trecho final", () => {
    // A conta soma rede + trecho final; o dossiê mostra o mesmo total, com as duas parcelas (TASK-BG-043).
    const attempt: LabRunAttempt = {
      attemptId: "att_final_leg",
      recipeId: "test-final-leg",
      recipeName: "Teste Trecho Final",
      recipeVersion: "1.0.0",
      status: "completed",
      score: 100,
      scoreBreakdown: {
        score: 500,
        unit: "meters",
        status: "available",
        terms: [{ metric: "vehicleDistanceMeters", rawValue: 500, weight: 1.0, enabled: true, contribution: 500, status: "available" }],
        constantContribution: 0,
      },
      durationMs: 10,
      operationsUsed: 1,
      stepsUsed: 1,
      metrics: {
        vehicleDistanceMeters: 500,
        vehicleTravelSeconds: 100,
        walkStreetMeters: 300,
        estimatedAccessMeters: 120,
        walkingSeconds: 420,
        serviceSeconds: 300,
        stopOverheadSeconds: 60,
        waitSeconds: 0,
        stopCount: 1,
        deliveryCount: 1,
        packageCount: 1,
        totalModeledTimeSeconds: 880,
      },
      routeSequence: ["del_1"],
    };

    const report = generateComparisonReport([attempt], mockFormula);
    expect(report).toContain("| A pé (rede + trecho final) | 420 m |");
    expect(report).toContain("Distância de Caminhada (rede + trecho final): **420 m** (pela rede 300 m + trecho final 120 m; tempo a pé: 7 min)");
    expect(report).not.toContain("Distância a Pé (malha viária)");
  });

  it("generateSequenceReport numera paradas e inclui partida e retorno em circuito fechado", () => {
    const circularEndpoints: ScenarioEndpoints = {
      start: { kind: "externalCoordinate", externalCoordinate: { lat: -22.98, lng: -43.2 } },
      end: { kind: "returnToOrigin" },
    };

    const report = generateSequenceReport(mockScenario, ["del_1", "del_2", "del_3"], mockAttempts[0].legs, circularEndpoints);

    expect(report).toContain("### Sequência Completa de Paradas (5 paradas/pontos)");
    expect(report).toContain("Circuito Fechado 🔄");
    expect(report).toContain("Ponto de Partida do Veículo");
    expect(report).toContain("Rua Visconde de Pirajá, 150");
    expect(report).toContain("Retorno ao Ponto de Partida / Base");
  });

  it("generateStepTraceReport documenta decisões algorítmicas e candidatos avaliados com desvios", () => {
    const mockTraces: StepDecisionTrace[] = [
      {
        stepIndex: 1,
        fromDeliveryId: "start-external",
        chosenDeliveryId: "del_1",
        rationale: "Menor custo viário a partir do veículo",
        cumulativeDistanceMeters: 650,
        cumulativeDurationSeconds: 130,
        candidatesEvaluated: [
          {
            deliveryId: "del_1",
            pointId: "101",
            distanceMeters: 650,
            straightLineDistanceMeters: 500,
            durationSeconds: 130,
            cost: 650,
            chosen: true,
            rank: 1,
            deltaMeters: 0,
            reason: "Candidato mais próximo da base",
          },
          {
            deliveryId: "del_2",
            pointId: "102",
            distanceMeters: 1200,
            straightLineDistanceMeters: 900,
            durationSeconds: 240,
            cost: 1200,
            chosen: false,
            rank: 2,
            deltaMeters: 550,
            reason: "Distância viária 550m superior ao escolhido",
          },
        ],
      },
    ];

    const report = generateStepTraceReport(mockTraces, "Vizinho Mais Próximo");

    expect(report).toContain("### Explicabilidade Algorítmica Passo a Passo (Vizinho Mais Próximo)");
    expect(report).toContain("Passo #1: De `start-external` ➔ Para `del_1`");
    expect(report).toContain("⭐ **ESCOLHIDO**");
    expect(report).toContain("❌ Descartado");
    expect(report).toContain("1.30x"); // 650 / 500
    expect(report).toContain("+550 m");
    expect(report).toContain("Distância viária 550m superior ao escolhido");
  });

  it("generateLegInspectionReport resume um trecho viário inspecionado", () => {
    const leg: RouteLeg = mockAttempts[0].legs![0];
    const report = generateLegInspectionReport(leg, 0);

    expect(report).toContain("### Inspeção do Trecho #1");
    expect(report).toContain("`del_1`");
    expect(report).toContain("`del_2`");
    expect(report).toContain("600 m");
    expect(report).toContain("Rua Visconde de Pirajá ➔ Rua Garcia D'Ávila");
    expect(report).toContain("2 coordenadas");
    expect(report).toContain("- **Comparativo a Pé (Apenas Consulta)**:");
  });

  it("deve incluir comparativo a pe consultivo no relatorio de inspecao de trecho", () => {
    const leg: RouteLeg = {
      fromDeliveryId: "del_1",
      toDeliveryId: "del_2",
      vehiclePathCoordinates: [
        { lat: -22.982227, lng: -43.206975 },
        { lat: -22.9824, lng: -43.2072 },
      ],
      vehicleDistanceMeters: 31,
      vehicleDurationSeconds: 4,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: ["Rua Barão da Torre"],
    };

    const report = generateLegInspectionReport(leg, 1, { walkingSpeedMps: 1.0, stopOverheadSeconds: 60 });
    expect(report).toContain("### Inspeção do Trecho #2");
    expect(report).toContain("- **Comparativo a Pé (Apenas Consulta)**:");
    expect(report).toContain("contínuo");
    expect(report).toContain("ida e volta");
    expect(report).toContain("a pé seria 4 s mais rápido");
    expect(report).toContain("- **Tempo de Trânsito do Veículo**: 4 s (+60 s de parada veicular = Total 1min 4s)");
  });

  it("generateFullLabReport consolida todas as variáveis do experimento em um documento único", () => {
    const mockManifest: LabRunManifest = {
      runId: "run_test_123",
      createdAt: "2026-09-22T04:20:00.000Z",
      scenarioFingerprint: "fingerprint_scen",
      scenarioName: mockScenario.title,
      deliveryCount: 3,
      packageCount: 6,
      roadGraphFingerprint: "fingerprint_road_osm",
      endpoints: {
        start: { kind: "externalCoordinate", externalCoordinate: { lat: -22.98, lng: -43.2 } },
        end: { kind: "returnToOrigin" },
      },
      formula: mockFormula,
      status: "completed",
      commonPreparationMs: 15,
      totalDurationMs: 120,
      attempts: mockAttempts,
    };

    const fullReport = generateFullLabReport({
      manifest: mockManifest,
      scenario: mockScenario,
      endpoints: mockManifest.endpoints,
      formula: mockFormula,
      attempts: mockAttempts,
      focusedAttemptId: "att_nn",
      roadGraphInfo: {
        nodeCount: 1500,
        edgeCount: 2200,
        bbox: { minLat: -23.0, minLng: -43.3, maxLat: -22.9, maxLng: -43.1 },
        durationMs: 400,
      },
      roadGraphStatus: "ready",
    });

    expect(fullReport).toContain("# Dossiê Analítico de Roteirização · Relatório Completo para IA");
    expect(fullReport).toContain("run_test_123");
    expect(fullReport).toContain("Romaneio Zona Sul (14-11-2025)");
    expect(fullReport).toContain("- **Arquivo Importado**: `14-11-2025.xlsx`");
    expect(fullReport).toContain("- **Código(s) AT / Manifesto**: `AT20251114001`");
    expect(fullReport).toContain("- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.980000, -43.200000`)");
    expect(fullReport).toContain("- **Modalidade do Circuito**: **Rota Circular Fechada 🔄**");
    expect(fullReport).toContain("**3** entregas");
    expect(fullReport).toContain("**6** pacotes");
    expect(fullReport).toContain("**1500** nós viários e **2200** arestas");
    expect(fullReport).toContain("fingerprint_road_osm");
    expect(fullReport).toContain("Rota Circular Fechada 🔄");
    expect(fullReport).toContain("Distância Pura em Metros");
    expect(fullReport).toContain("### 2.4 Configurações de Agrupamento de Paradas");
    expect(fullReport).toContain("Desativado (Singletons / Paradas Individuais)");
    expect(fullReport).toContain("Vizinho Mais Próximo Viário");
    expect(fullReport).toContain("Itinerário Detalhado da Receita em Foco: Vizinho Mais Próximo Viário");
    expect(fullReport).toContain("Relação de Trechos Viários e Vias Percorridas");
  });

  it("dossie mostra a receita de agrupamento inicial", () => {
    // TASK-BG-046: o modo de agrupamento vem do catálogo de receitas de agrupamento.
    const report = generateFullLabReport({
      scenario: mockScenario,
      formula: mockFormula,
      attempts: mockAttempts,
      groupingConfig: { enabled: true, strategy: HIERARCHICAL_GROUPING_ID, maxWalkingRadiusMeters: 150, searchRadiusMeters: 150 },
    });
    expect(report).toContain(`- **Modo de Agrupamento**: **${getGroupingStrategy(HIERARCHICAL_GROUPING_ID).name}**`);
    expect(report).not.toContain("Densidade Urbana");
  });

  it("generateFullLabReport documenta parâmetros de agrupamento quando cluster-first está ativo", () => {
    const mockManifest: LabRunManifest = {
      runId: "run_grouped_test",
      createdAt: "2026-09-22T04:20:00.000Z",
      scenarioFingerprint: "fingerprint_scen",
      scenarioName: mockScenario.title,
      deliveryCount: 3,
      packageCount: 6,
      roadGraphFingerprint: "fingerprint_road_osm",
      endpoints: {
        start: { kind: "free" },
        end: { kind: "free" },
      },
      formula: mockFormula,
      groupingConfig: {
        enabled: true,
        strategy: "pre-routing",
        searchRadiusMeters: 60,
        maxWalkingRadiusMeters: 60,
        maxWalkFromStopMeters: 120,
        maxLoopStreetMeters: 240,
        maxPackagesPerStop: 10,
      },
      status: "completed",
      commonPreparationMs: 15,
      totalDurationMs: 120,
      attempts: mockAttempts,
    };

    const fullReport = generateFullLabReport({
      manifest: mockManifest,
      scenario: mockScenario,
      endpoints: mockManifest.endpoints,
      formula: mockFormula,
      attempts: mockAttempts,
    });

    expect(fullReport).toContain("### 2.4 Configurações de Agrupamento de Paradas");
    // Rodada de antes do catálogo ("pre-routing") foi agrupada pelo sequencial (TASK-BG-046).
    expect(fullReport).toContain("Sequencial pela ordem do romaneio (legado) (rodada anterior ao catálogo)");
    expect(fullReport).toContain("**60 m**");
    expect(fullReport).toContain("**120 m**");
    expect(fullReport).toContain("**240 m**");
    // O limite de entregas saiu: a capacidade da parada e em pacotes (TASK-BG-045).
    expect(fullReport).not.toContain("Máximo de Entregas por Parada");
    expect(fullReport).toContain("**10 pacotes**");
  });

  it("generateFullLabReport documenta premissas operacionais da vida real", () => {
    const fullReport = generateFullLabReport({
      scenario: mockScenario,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: mockFormula,
      attempts: mockAttempts,
      assumptions: {
        vehicleSpeedKmH: 30,
        walkingSpeedMps: 1.5,
        baseDeliverySeconds: 120,
        additionalPackageSeconds: 45,
        stopOverheadSeconds: 40,
      },
    });

    expect(fullReport).toContain("### 2.5 Premissas Operacionais da Vida Real (Calibração do Tempo)");
    expect(fullReport).toContain("**30.0 km/h**");
    expect(fullReport).toContain("**5.4 km/h** (1.50 m/s)");
    expect(fullReport).toContain("**120 s**");
    expect(fullReport).toContain("**45 s** por pacote extra no mesmo local");
    expect(fullReport).toContain("**40 s** por parada");
  });

  it("report agrees with operational dossier", () => {
    const endpoints = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -23.54, lng: -46.62 } },
      end: { kind: "free" as const },
    };
    const comparisonContext = {
      version: 1 as const,
      runId: "run",
      protocolFingerprint: "same",
      formulaFingerprint: "formula",
      endpoints,
      deliveries: ["del_1", "del_2", "del_3"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    };
    const createLeg = (fromDeliveryId: string | null, toDeliveryId: string | null): RouteLeg => ({
      fromDeliveryId,
      toDeliveryId,
      vehiclePathCoordinates: [],
      vehicleDistanceMeters: 1,
      vehicleDurationSeconds: 1,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: [],
      evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
    });
    const legs: RouteLeg[] = [createLeg(null, "del_1"), createLeg("del_1", "del_2"), createLeg("del_2", "del_3")];
    const attemptIndividual: LabRunAttempt = {
      comparisonRole: "candidate",
      executionMode: "individual",
      comparisonContext,
      legs,
      routeSequence: ["del_1", "del_2", "del_3"],
      attemptId: "att_ind",
      recipeId: "nearest-neighbor-road-v1",
      recipeName: "Vizinho Individual",
      recipeVersion: "1.0.0",
      status: "completed",
      score: 500,
      durationMs: 20,
      operationsUsed: 10,
      stepsUsed: 3,
      metrics: {
        vehicleDistanceMeters: 4000,
        vehicleTravelSeconds: 400,
        walkStreetMeters: 0,
        estimatedAccessMeters: 0,
        walkingSeconds: 0,
        serviceSeconds: 180,
        stopOverheadSeconds: 90,
        stopCount: 3,
        deliveryCount: 3,
        packageCount: 3,
        waitSeconds: 0,
        totalModeledTimeSeconds: 670,
      },
    };

    const attemptGrouped: LabRunAttempt = {
      comparisonRole: "candidate",
      executionMode: "grouped",
      comparisonContext,
      legs: [createLeg(null, "del_1")],
      routeSequence: ["stop_1"],
      stopMetrics: [
        {
          stopId: "stop_1",
          walkStreetMeters: 300,
          estimatedAccessMeters: 0,
          totalWalkMeters: 300,
          walkingSeconds: 150,
          serviceSeconds: 180,
          overheadSeconds: 30,
          totalStopSeconds: 360,
          deliveryCount: 3,
          packageCount: 3,
          deliveryUnitCount: 3,
          walkSegments: [
            {
              distanceMeters: 300,
              durationSeconds: 150,
              path: [],
              streetNames: [],
              isConnected: true,
              evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
            },
          ],
        },
      ],
      attemptId: "att_grp",
      recipeId: "two-opt-stops-adapted-v1",
      recipeName: "2-Opt Multimodal",
      recipeVersion: "1.0.0",
      status: "completed",
      score: 380,
      durationMs: 30,
      operationsUsed: 30,
      stepsUsed: 2,
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -23.55, lng: -46.63 } },
          deliveryIds: ["del_1", "del_2", "del_3"],
          packageCount: 3,
          kind: "grouped",
        },
      ],
      metrics: {
        vehicleDistanceMeters: 1800,
        vehicleTravelSeconds: 180,
        walkStreetMeters: 300,
        estimatedAccessMeters: 0,
        walkingSeconds: 150,
        serviceSeconds: 180,
        stopOverheadSeconds: 30,
        stopCount: 1,
        deliveryCount: 3,
        packageCount: 3,
        waitSeconds: 0,
        totalModeledTimeSeconds: 540,
      },
    };

    const report = generateComparisonReport([attemptIndividual, attemptGrouped], mockFormula);

    expect(report).toContain("#### Dossiê de Reconciliação Multimodal (Trade-off Individual vs Agrupada)");
    expect(report).toContain("Melhor Receita Individual");
    expect(report).toContain("Melhor Receita Agrupada");
    expect(report).toContain("Economia de **2.20 km** (-55.0%)");
    expect(report).toContain("+300 m");
    expect(report).toContain("**-2 paradas** (-67%)");
    expect(report).toContain("O agrupamento multimodal venceu");
    expect(report).toContain("🚶📦 Agrupada");
    expect(report).toContain("🚗 Individual");
    expect(report).toContain("sem promoção automática");
    const partial = generateComparisonReport([{ ...attemptGrouped, comparisonRole: "reference", validity: "incomplete", recipeName: "Humana parcial" }, attemptIndividual], mockFormula);
    expect(partial).toContain("Referência humana apenas visual");
    expect(partial).not.toContain("O agrupamento multimodal venceu");
  });

  it("generateSequenceReport resolve coordenadas reais e contagem de pacotes para paradas agrupadas sem N/D", () => {
    const stops = [
      {
        id: "stop_1",
        anchor: { position: { lat: -22.9845, lng: -43.2045 }, streetName: "Rua Visconde de Pirajá" },
        deliveryIds: ["del_1", "del_2"],
        packageCount: 3,
        kind: "grouped" as const,
      },
      {
        id: "stop_2",
        anchor: { position: { lat: -22.9865, lng: -43.2065 } },
        deliveryIds: ["del_3"],
        packageCount: 3,
        kind: "singleton" as const,
      },
    ];

    const report = generateSequenceReport(mockScenario, ["stop_1", "stop_2"], undefined, undefined, stops);

    expect(report).toContain("### Sequência Completa de Paradas (2 paradas/pontos)");
    expect(report).toContain("🚶📦 Parada Agrupada");
    expect(report).toContain("`-22.984500, -43.204500`");
    expect(report).toContain("2 endereços a pé (📦 3 pacotes)");
    expect(report).toContain("Âncora: Rua Visconde de Pirajá");
    expect(report).toContain("📦 Parada");
    expect(report).toContain("`-22.986500, -43.206500`");
    expect(report).not.toContain("Coordenadas: N/D");
    expect(report).not.toContain("`N/D`");
  });

  it("dossiê distingue o objetivo local OR-Tools do motor A* e da fórmula comum", () => {
    const makeOrtoolsAttempt = (version: string, costMetric: unknown, score: number, vehicleDistanceMeters: number, vehicleTravelSeconds: number): LabRunAttempt => ({
      attemptId: `att_ortools_v${version}`,
      recipeId: `ortools-grouped-v${version}`,
      recipeName: "Google OR-Tools (Paradas Agrupadas)",
      recipeVersion: version,
      status: "completed",
      recipeSnapshot: {
        id: `ortools-grouped-v${version}`,
        name: "Google OR-Tools (Paradas Agrupadas)",
        description: "",
        revision: Number(version),
        groupingMode: "adapted",
        capabilities: {} as NonNullable<LabRunAttempt["recipeSnapshot"]>["capabilities"],
        parameters: { costMetric, timeLimitSec: 10 },
      } as NonNullable<LabRunAttempt["recipeSnapshot"]>,
      score,
      scoreBreakdown: {
        score,
        unit: "seconds",
        status: "available",
        terms: [{ metric: "vehicleTravelSeconds", rawValue: vehicleTravelSeconds, weight: 1, enabled: true, contribution: vehicleTravelSeconds, status: "available" }],
        constantContribution: 0,
      },
      durationMs: 10_000,
      operationsUsed: 0,
      stepsUsed: 3,
      metrics: {
        vehicleDistanceMeters,
        vehicleTravelSeconds,
        walkStreetMeters: 0,
        estimatedAccessMeters: 0,
        walkingSeconds: 0,
        serviceSeconds: 0,
        stopOverheadSeconds: 0,
        stopCount: 3,
        waitSeconds: 0,
        deliveryCount: 3,
        packageCount: 6,
        totalModeledTimeSeconds: vehicleTravelSeconds,
      },
    });
    const attempts = [makeOrtoolsAttempt("1", "duration", 900, 1_000, 900), makeOrtoolsAttempt("2", "distance", 950, 900, 950)];

    const report = generateFullLabReport({
      scenario: mockScenario,
      formula: PRESET_MODELED_TIME,
      routingEngine: "local-time",
      attempts,
    });

    expect(report).toContain("- **Motor de Roteamento**: **A* por tempo (protótipo)**");
    expect(report).toContain("Objetivo local OR-Tools (snapshot da receita)**: **Tempo** — `vehicleTravelSeconds` (segundos; `costMetric=duration`)");
    expect(report).toContain("Objetivo local OR-Tools (snapshot da receita)**: **Distância** — `vehicleDistanceMeters` (metros; `costMetric=distance`)");
    expect(report).toContain(`- **Fórmula de Avaliação**: ${PRESET_MODELED_TIME.name}`);
    expect(report).toContain("Score da Avaliação Comum: `900.00 seconds`");
    expect(report).toContain("Score da Avaliação Comum: `950.00 seconds`");
    expect(report).toContain("Distância de Veículo (malha viária): **1.00 km** (1000.0 m)");
    expect(report).toContain("Tempo de Trânsito do Veículo: **15 min** (900.0 s)");
    expect(report).toContain("Distância de Veículo (malha viária): **900 m** (900.0 m)");
    expect(report).toContain("(950.0 s)");
    expect(report).not.toContain("Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_");
  });

  it("dossiê não infere métrica OR-Tools ausente ou desconhecida", () => {
    const makeOrtoolsAttempt = (attemptId: string, parameters: Readonly<Record<string, unknown>>): LabRunAttempt => ({
      attemptId,
      recipeId: "ortools-grouped-v1",
      recipeName: "Google OR-Tools (Paradas Agrupadas)",
      recipeVersion: "1",
      status: "completed",
      recipeSnapshot: {
        id: "ortools-grouped-v1",
        name: "Google OR-Tools (Paradas Agrupadas)",
        description: "",
        revision: 1,
        groupingMode: "adapted",
        capabilities: {} as NonNullable<LabRunAttempt["recipeSnapshot"]>["capabilities"],
        parameters,
      } as NonNullable<LabRunAttempt["recipeSnapshot"]>,
      score: 900,
      scoreBreakdown: { score: 900, unit: "seconds", status: "available", terms: [], constantContribution: 0 },
      durationMs: 10,
      operationsUsed: 0,
      stepsUsed: 3,
    });
    const failedAttempt: LabRunAttempt = {
      attemptId: "att_failed_ortools",
      recipeId: "ortools-grouped-v3",
      recipeName: "Google OR-Tools Falha",
      recipeVersion: "3",
      status: "failed",
      recipeSnapshot: {
        id: "ortools-grouped-v3",
        name: "Google OR-Tools Falha",
        description: "",
        revision: 3,
        groupingMode: "adapted",
        capabilities: {} as NonNullable<LabRunAttempt["recipeSnapshot"]>["capabilities"],
        parameters: { costMetric: "distance" },
      } as NonNullable<LabRunAttempt["recipeSnapshot"]>,
      durationMs: 10,
      operationsUsed: 0,
      stepsUsed: 0,
      error: "timeout",
    };
    const report = generateFullLabReport({
      scenario: mockScenario,
      formula: PRESET_MODELED_TIME,
      attempts: [makeOrtoolsAttempt("att_missing_metric", {}), makeOrtoolsAttempt("att_unknown_metric", { costMetric: "energy" })],
    });
    const failedReport = generateFullLabReport({
      scenario: mockScenario,
      formula: PRESET_MODELED_TIME,
      attempts: [failedAttempt],
    });

    expect(report).toContain("#### Objetivos locais OR-Tools por tentativa");
    expect(report).toContain("Objetivo local OR-Tools (snapshot da receita)**: não registrado.");
    expect(report).toContain("Objetivo local OR-Tools (snapshot da receita)**: métrica desconhecida — valor `energy`; unidade não identificada.");
    expect(report).not.toContain("Objetivo local OR-Tools (snapshot da receita)**: **Tempo**");
    expect(report).not.toContain("Objetivo local OR-Tools (snapshot da receita)**: **Distância**");

    expect(failedReport).toContain("#### Objetivos locais OR-Tools por tentativa");
    expect(failedReport).toContain("**Google OR-Tools Falha (v3)** · status `failed`");
    expect(failedReport).toContain("Objetivo local OR-Tools (snapshot da receita)**: **Distância** — `vehicleDistanceMeters` (metros; `costMetric=distance`)");
  });

  it("generateFullLabReport identifica o A* por tempo (TASK-SPIKE-006) e nao o confunde com o geodesico", () => {
    const report = generateFullLabReport({
      scenario: mockScenario,
      formula: PRESET_MODELED_TIME,
      routingEngine: "local-time",
      attempts: [],
    });

    expect(report).toContain("- **Motor de Roteamento**: **A* por tempo (protótipo)**");
    expect(report).not.toContain("Geodésico (Sintético)");
  });

  it("generateFullLabReport documenta o motor Valhalla (Local) nos metadados e topologia", () => {
    const report = generateFullLabReport({
      scenario: mockScenario,
      formula: PRESET_MODELED_TIME,
      routingEngine: "valhalla",
      attempts: [],
    });

    expect(report).toContain("- **Motor de Roteamento**: **Valhalla (Local)** (motor C++ local via http://127.0.0.1:8002)");
    expect(report).toContain("### 2.2 Malha Viária e Topologia Urbana");
    expect(report).toContain("- **Motor / Provedor**: **Valhalla (Local)**");
    expect(report).toContain("- **Serviço de Roteamento**: Valhalla C++ HTTP Service (`http://127.0.0.1:8002`)");
    expect(report).toContain("- **Modo de Operação**: Matriz N×N pré-calculada");
    expect(report).toContain("#### Parâmetros de Custo de Roteamento (Valhalla costing_options)");
    expect(report).toContain("`traffic_signal_penalty`");
    expect(report).toContain("`crossing_penalty`");
  });

  it("generateFullLabReport respeita valhallaAdvanced customizado nas costing_options", () => {
    const report = generateFullLabReport({
      scenario: mockScenario,
      formula: PRESET_MODELED_TIME,
      routingEngine: "valhalla",
      assumptions: {
        valhallaAdvanced: {
          auto: {
            top_speed: 70,
            use_highways: 0.2,
            traffic_signal_penalty: 35,
            maneuver_penalty: 12,
            service_penalty: 25,
          },
          pedestrian: {
            walking_speed: 4.8,
            step_penalty: 40,
            crossing_penalty: 18,
            use_hills: 0.1,
          },
        },
      },
      attempts: [],
    });

    expect(report).toContain("| `auto` | `top_speed` | **70 km/h** |");
    expect(report).toContain("| `auto` | `traffic_signal_penalty` | **35 s** |");
    expect(report).toContain("| `pedestrian` | `step_penalty` | **40 s** |");
    expect(report).toContain("| `pedestrian` | `crossing_penalty` | **18 s** |");
  });

  it("log e dossie trazem as parcelas do motor por tempo (TASK-RF-091)", () => {
    const comTempo = mockAttempts.map((a) => ({ ...a, legs: [timeLegFixture(239, 2), timeLegFixture(239, 1)] }));

    const log = generateComparisonReport(comTempo, mockFormula);
    const dossie = generateFullLabReport({ scenario: mockScenario, formula: PRESET_MODELED_TIME, routingEngine: "local-time", attempts: comTempo });

    expect(log).toContain("Parcelas do Tempo do Veículo (A* por tempo)");
    expect(log).toContain("Semáforos: 3 (45 s)");
    expect(log).toContain("Proteções pagas: 2 (fora do tempo)");
    expect(dossie).toContain("Tabela de Custos do A* por Tempo");
    expect(dossie).toContain("| Semáforos | Conversões |");
    // Segundos por tipo em cada trecho (TASK-BG-073): direita 2,1 s, esquerda 7,3 s, sem retorno.
    expect(dossie).toContain("↱1 (2 s) · ↰1 (7 s) · ↺0 (0 s)");
  });

  it("dossiê do A* por tempo com custos personalizados (TASK-RF-101)", () => {
    const comTempo = mockAttempts.map((a) => ({ ...a, legs: [timeLegFixture(239, 2)] }));
    const assumptions = { vehicleSpeedKmH: 45, timeCosts: { signalSeconds: 25, classSpeedsKmH: { residential: 20 } } };

    const dossie = generateFullLabReport({ scenario: mockScenario, formula: PRESET_MODELED_TIME, routingEngine: "local-time", attempts: comTempo, assumptions });
    const padrao = generateFullLabReport({ scenario: mockScenario, formula: PRESET_MODELED_TIME, routingEngine: "local-time", attempts: comTempo, assumptions: { vehicleSpeedKmH: 45 } });
    const local = generateFullLabReport({ scenario: mockScenario, formula: PRESET_MODELED_TIME, routingEngine: "local", attempts: mockAttempts, assumptions });

    expect(dossie).toContain("| Grupo | Item | Valor da rodada | Padrão |");
    expect(dossie).toContain("| Velocidade por tipo de via | Residencial (`residential`) | **20 km/h** · alterado | 25 km/h |");
    expect(dossie).toContain("| Semáforos | Espera por semáforo | **25 s** · alterado | 15 s |");
    expect(dossie).toContain("| Velocidade por tipo de via | Principal (`primary`) | 40 km/h | 40 km/h |");
    expect(dossie).toContain("- Custos alterados: 2 (classSpeedsKmH.residential, signalSeconds)");
    expect(dossie).toMatch(/- Identificador dos custos: `[0-9a-f]{12}`/);
    expect(dossie).toContain("**Velocidade Média do Veículo**: não usada pelo A* por tempo (45.0 km/h configurada; o motor usa a velocidade de cada tipo de via, seção 2.2)");
    expect(padrao).toContain("- Custos alterados: nenhum (todos no padrão)");
    expect(local).not.toContain("| Grupo | Item | Valor da rodada | Padrão |");
    expect(local).toContain("**Velocidade Média do Veículo**: **45.0 km/h**");
  });

  it("delta da explicabilidade sai com sinal certo, em segundos quando a decisao e por tempo", () => {
    const trace = {
      kind: "reconstructed_sequence" as const,
      stepIndex: 1,
      fromDeliveryId: "a",
      chosenDeliveryId: "b",
      rationale: "r",
      candidatesEvaluated: [
        { deliveryId: "b", distanceMeters: 418, durationSeconds: 34, cost: 34, chosen: true, rank: 1, deltaMeters: 0, deltaSeconds: 0, decisionMetric: "duration" as const },
        { deliveryId: "c", distanceMeters: 339, durationSeconds: 37, cost: 37, chosen: false, rank: 2, deltaMeters: -79, deltaSeconds: 3, decisionMetric: "duration" as const },
        { deliveryId: "d", distanceMeters: 300, durationSeconds: 50, cost: 300, chosen: false, rank: 3, deltaMeters: -118, decisionMetric: "distance" as const },
      ],
    };

    const report = generateStepTraceReport([trace as never]);

    expect(report).toContain("| +3 s |");
    expect(report).toContain("| -118 m |");
    expect(report).not.toContain("+-");
  });

  it("distancia total soma veiculo e caminhada (TASK-BG-061 item 1)", () => {
    const metrics = {
      ...mockAttempts[0].metrics!,
      vehicleDistanceMeters: 7860,
      walkStreetMeters: 3000,
      estimatedAccessMeters: 460,
    };

    const report = generateSequenceReport(mockScenario, ["del_1", "del_2", "del_3"], mockAttempts[0].legs, undefined, undefined, metrics);

    // 7,86 km de veículo + 3,46 km de caminhada (rede 3000 m + trecho final 460 m) = 11,32 km,
    // com a decomposição explícita, em vez de mostrar só o veículo.
    expect(report).toContain("Distância Total Percorrida (veículo + caminhada)");
    expect(report).toContain("11.32 km (veículo 7.86 km + caminhada 3.46 km)");
  });

  it("trechos numerados pela posicao na rota (TASK-BG-061 item 2)", () => {
    const report = generateSequenceReport(mockScenario, ["del_1", "del_2", "del_3"], mockAttempts[0].legs);

    expect(report).toContain("`Parada #1`");
    expect(report).toContain("`Parada #2`");
    expect(report).toContain("`Parada #3`");
    // não identifica o trecho pelo id interno del_/pt_
    expect(report).not.toContain("`del_1`");
    expect(report).not.toContain("del_pt");
  });

  it("dossiê mostra falha detalhada e avisos (TASK-BG-093)", () => {
    const failedError =
      'Sem caminho na malha para o veículo (A* por tempo, malha OSM de 855 nós). A receita não foi calculada: 1 ponto(s) obrigatório(s) sem caminho.\n- Parada de "Clube, S/n" (-22.970000, -43.210000): não há caminho da partida até ela dentro da malha.\n\nO que fazer: carregue uma malha maior.';
    const failed: LabRunAttempt = {
      attemptId: "att_fail",
      recipeId: "nearest-neighbor-road-v1",
      recipeName: "Vizinho Mais Próximo",
      recipeVersion: "1",
      status: "failed",
      validity: "invalid",
      durationMs: 1,
      operationsUsed: 0,
      stepsUsed: 0,
      error: failedError,
    };
    const warned: LabRunAttempt = {
      attemptId: "att_warn",
      recipeId: "operator-route-anchors-v1",
      recipeName: "Âncoras na Rota do Operador",
      recipeVersion: "1",
      status: "completed",
      score: 100,
      durationMs: 1,
      operationsUsed: 1,
      stepsUsed: 1,
      warnings: ['Endereço "Rua A, 10": 2 de 4 paradas candidatas descartadas por falta de caminho na malha.'],
    };

    const report = generateComparisonReport([failed, warned], mockFormula);

    expect(report).toContain("#### Falhas e avisos das receitas");
    expect(report).toContain("- **Vizinho Mais Próximo (v1)** · ❌ falhou:");
    // O texto inteiro, com cada linha, para a IA e o operador lerem sem abrir a tela.
    expect(report).toContain('    > - Parada de "Clube, S/n" (-22.970000, -43.210000): não há caminho da partida até ela dentro da malha.');
    expect(report).toContain("    > O que fazer: carregue uma malha maior.");
    expect(report).toContain("- **Âncoras na Rota do Operador (v1)** · ⚠️ 1 aviso(s):");
    expect(report).toContain('    - Endereço "Rua A, 10": 2 de 4 paradas candidatas descartadas por falta de caminho na malha.');
  });

  it("dossie mostra limite violado e parada por receita (TASK-BG-061 item 3)", () => {
    const attempt: LabRunAttempt = {
      attemptId: "att_inelegivel",
      recipeId: "grouped-walk-v1",
      recipeName: "Agrupada Caminhada Longa",
      recipeVersion: "1.0.0",
      status: "completed",
      score: 999,
      scoreBreakdown: {
        score: 999,
        unit: "meters",
        status: "available",
        terms: [{ metric: "vehicleDistanceMeters", rawValue: 999, weight: 1, enabled: true, contribution: 999, status: "available" }],
        constantContribution: 0,
      },
      durationMs: 10,
      operationsUsed: 1,
      stepsUsed: 1,
      executionMode: "grouped",
      routeSequence: ["stop_a", "stop_b"],
      eligibility: {
        isEligible: false,
        profile: "strict",
        reasons: ["Limite de caminhada individual violado ou não comprovado."],
        hasEstimates: false,
        isComplete: true,
        isValid: true,
      },
      comparisonContext: {
        version: 1 as const,
        runId: "run",
        protocolFingerprint: "p",
        formulaFingerprint: "f",
        deliveries: [],
        limits: { enabled: true, maxWalkingRadiusMeters: 150, maxTotalWalkMeters: 200 },
      },
      stopMetrics: [
        {
          stopId: "stop_a",
          walkStreetMeters: 120,
          estimatedAccessMeters: 0,
          totalWalkMeters: 120,
          walkingSeconds: 60,
          serviceSeconds: 60,
          overheadSeconds: 10,
          totalStopSeconds: 130,
          deliveryCount: 1,
          packageCount: 1,
          deliveryUnitCount: 1,
        },
        {
          stopId: "stop_b",
          walkStreetMeters: 350,
          estimatedAccessMeters: 0,
          totalWalkMeters: 350,
          walkingSeconds: 150,
          serviceSeconds: 60,
          overheadSeconds: 10,
          totalStopSeconds: 220,
          deliveryCount: 2,
          packageCount: 2,
          deliveryUnitCount: 2,
        },
      ],
    };

    const report = generateComparisonReport([attempt], mockFormula);

    expect(report).toContain("Elegibilidade");
    expect(report).toContain("Motivo: Limite de caminhada individual violado ou não comprovado.");
    // stop_b (posição 2 na rota) estourou o limite de caminhada total; stop_a (120 m) está dentro.
    expect(report).toContain("Parada #2: caminhada total 350 m > limite 200 m");
    expect(report).not.toContain("Parada #1: caminhada total");
  });

  it("explicabilidade numera paradas por posicao na rota (TASK-BG-065)", () => {
    const rotulos = new Map<string, string>([
      ["stop_g2", "Parada #1"],
      ["stop_addr:x|10", "Parada #2"],
    ]);
    const traces = [
      {
        stepIndex: 2,
        fromDeliveryId: "stop_g2",
        chosenDeliveryId: "stop_addr:x|10",
        rationale: "Partindo de stop_g2. Seguiu para Parada stop_addr:x|10 (30 s, 90m).",
        candidatesEvaluated: [
          { deliveryId: "stop_addr:x|10", distanceMeters: 90, durationSeconds: 30, cost: 30, chosen: true, rank: 1 },
          { deliveryId: "stop_g2", distanceMeters: 200, durationSeconds: 60, cost: 60, chosen: false, rank: 2 },
        ],
        cumulativeDistanceMeters: 90,
        cumulativeDurationSeconds: 30,
      },
    ];

    const report = generateStepTraceReport(traces as never, "Receita X", rotulos);

    // cabecalho e tabela de candidatos por "Parada #N", sem id cru
    expect(report).toContain("De `Parada #1` ➔ Para `Parada #2`");
    expect(report).toContain("| `Parada #2` |");
    expect(report).toContain("| `Parada #1` |");
    expect(report).not.toContain("stop_g2");
    expect(report).not.toContain("stop_addr:x|10");
  });

  it("candidato da explicabilidade sai com o endereco legivel, sem o identificador cru (TASK-BG-063)", () => {
    const traces = [
      {
        stepIndex: 1,
        fromDeliveryId: null,
        chosenDeliveryId: "del_addr:x|10",
        rationale: "Trecho #1.",
        candidatesEvaluated: [{ deliveryId: "del_addr:x|10", pointId: "addr:x|10", distanceMeters: 90, durationSeconds: 30, cost: 30, chosen: true, rank: 1 }],
        cumulativeDistanceMeters: 90,
        cumulativeDurationSeconds: 30,
      },
    ];
    const report = generateStepTraceReport(traces as never, "OR-Tools", new Map([["del_addr:x|10", "Parada #1"]]), new Map([["del_addr:x|10", "Rua X, 10, Portaria"]]));
    expect(report).toContain("| `Parada #1 · Rua X, 10, Portaria` |");
    expect(report).not.toContain("addr:x|10");
  });

  it("rationale usa Parada #N sem duplicar prefixo (TASK-BG-065)", () => {
    const rotulos = new Map<string, string>([
      ["stop_g2", "Parada #1"],
      ["stop_addr:x|10", "Parada #2"],
    ]);
    const traces = [
      {
        stepIndex: 2,
        fromDeliveryId: "stop_g2",
        chosenDeliveryId: "stop_addr:x|10",
        rationale: "Partindo de stop_g2. Seguiu para Parada stop_addr:x|10 (30 s, 90m). Esta era também a opção não visitada mais rápida.",
        candidatesEvaluated: [],
        cumulativeDistanceMeters: 90,
        cumulativeDurationSeconds: 30,
      },
    ];

    const report = generateStepTraceReport(traces as never, "Receita X", rotulos);

    expect(report).toContain("Partindo de Parada #1. Seguiu para Parada #2 (30 s, 90m)");
    expect(report).not.toContain("Parada Parada");
    expect(report).not.toContain("Parada #Parada");
    expect(report).not.toContain("stop_addr:x|10");
    // a guarda numerica nao corrompe distancias como "90m"
    expect(report).toContain("90m");
  });

  it("secao 6 anota Parada #N com endereco (TASK-BG-065)", () => {
    const report = generateFullLabReport({ scenario: mockScenario, formula: mockFormula, attempts: mockAttempts, focusedAttemptId: "att_nn" });

    expect(report).toContain("Relação de Trechos Viários e Vias Percorridas");
    expect(report).toContain("Parada #1 · Rua Visconde de Pirajá, 150");
    expect(report).toContain("Parada #2 · Rua Garcia D'Ávila, 80");
    expect(report).toContain("Parada #3 · Rua Aníbal de Mendonça, 40");
    // a tabela de trechos nao mostra mais o id cru de entrega
    expect(report).not.toContain("`del_1`");
  });

  it("o motor do dossie vem da rodada, nao da selecao atual da tela (TASK-BG-069)", () => {
    const manifest = { runId: "run_bg069", roadGraphFingerprint: "abc:time", attempts: [], endpoints: mockScenario.endpoints, formula: PRESET_MODELED_TIME } as never;
    const report = generateFullLabReport({ manifest, scenario: mockScenario, formula: PRESET_MODELED_TIME, routingEngine: "local" });
    expect(report).toContain("- **Motor de Roteamento**: **A* por tempo (protótipo)**");
    expect(report).not.toContain("**Local (A*)**");
  });

  describe("caminhada da âncora até cada endereço (TASK-BG-068)", () => {
    const evidenceAttempt = (): LabRunAttempt =>
      ({
        attemptId: "att_anchor",
        recipeId: "grouped-walk-v1",
        recipeName: "Agrupada Ancora",
        recipeVersion: "1.0.0",
        status: "completed",
        score: 500,
        scoreBreakdown: { score: 500, unit: "meters", status: "available", terms: [], constantContribution: 0 },
        durationMs: 1,
        operationsUsed: 1,
        stepsUsed: 1,
        executionMode: "grouped",
        routeSequence: ["stop_a"],
        stops: [{ id: "stop_a", anchor: { position: { lat: -22.9845, lng: -43.2045 } }, deliveryIds: ["del_1", "del_2"], packageCount: 3, kind: "grouped" }],
        eligibility: { isEligible: false, profile: "strict", reasons: ["Limite de caminhada individual violado ou não comprovado."], hasEstimates: false, isComplete: true, isValid: true },
        comparisonContext: {
          version: 1,
          runId: "run",
          protocolFingerprint: "p",
          formulaFingerprint: "f",
          deliveries: [],
          limits: { enabled: true, maxWalkingRadiusMeters: 150, maxWalkFromStopMeters: 200 },
        },
        stopMetrics: [
          {
            stopId: "stop_a",
            walkStreetMeters: 250,
            estimatedAccessMeters: 30,
            totalWalkMeters: 280,
            walkingSeconds: 200,
            serviceSeconds: 120,
            overheadSeconds: 30,
            totalStopSeconds: 350,
            deliveryCount: 2,
            packageCount: 3,
            deliveryUnitCount: 2,
          },
        ],
        constraintEvidence: [
          {
            stopId: "stop_a",
            maxWalkFromAnchorMeters: 230,
            networkProven: true,
            addresses: [
              { deliveryId: "del_1", label: "Rua Visconde de Pirajá, 150", networkMeters: 20, finalLegMeters: 30, totalMeters: 50, walkingSeconds: 36, networkProven: true },
              { deliveryId: "del_2", label: "Rua Garcia D'Ávila, 80", networkMeters: 200, finalLegMeters: 30, totalMeters: 230, walkingSeconds: 166, networkProven: true },
            ],
          },
        ],
      }) as LabRunAttempt;

    it("o dossiê lista a distância de cada endereço até a âncora por parada", () => {
      const attempt = evidenceAttempt();
      const report = generateFullLabReport({ scenario: mockScenario, formula: mockFormula, attempts: [attempt], focusedAttemptId: attempt.attemptId });
      expect(report).toContain("### Caminhada da âncora até cada endereço (pela rede + trecho final)");
      expect(report).toContain("- **Parada #1** · maior: 230 m > limite 200 m");
      expect(report).toContain("  - Rua Garcia D'Ávila, 80: **230 m** (rede 200 m + trecho final 30 m) · 2min 46s");
      expect(report).toContain("  - Rua Visconde de Pirajá, 150: **50 m** (rede 20 m + trecho final 30 m) · 36 s");
    });

    it("as paradas seguem a ordem da rota, não a ordem da evidência (TASK-BG-071)", () => {
      const base = evidenceAttempt();
      const [stopA] = base.stops!;
      const [evidenceA] = base.constraintEvidence!;
      const attempt = {
        ...base,
        routeSequence: ["stop_b", "stop_a"],
        stops: [stopA, { ...stopA, id: "stop_b", deliveryIds: ["del_3"], packageCount: 1, kind: "singleton" as const }],
        constraintEvidence: [
          evidenceA,
          {
            stopId: "stop_b",
            maxWalkFromAnchorMeters: 12,
            networkProven: true,
            addresses: [{ deliveryId: "del_3", label: "Rua Redentor, 191", networkMeters: 0, finalLegMeters: 12, totalMeters: 12, walkingSeconds: 9, networkProven: true }],
          },
        ],
      };
      const report = generateFullLabReport({ scenario: mockScenario, formula: mockFormula, attempts: [attempt], focusedAttemptId: attempt.attemptId });
      const first = report.indexOf("- **Parada #1** · maior: 12 m");
      const second = report.indexOf("- **Parada #2** · maior: 230 m");
      expect(first).toBeGreaterThan(-1);
      expect(second).toBeGreaterThan(first);
    });

    it("dossiê da receita que forma as próprias paradas com o card desligado (TASK-BG-092)", () => {
      // Valores que ficaram no card desligado, como na rodada de 17/10/26; a variante tem o nome antigo da chave.
      const cardOff = { enabled: false, maxWalkingRadiusMeters: 10, searchRadiusMeters: 10, maxWalkFromStopMeters: 11, maxLoopStreetMeters: 12, maxPackagesPerStop: 13 };
      const attemptOf = (formsOwnStops: boolean): LabRunAttempt => {
        const base = evidenceAttempt();
        return {
          ...base,
          recipeName: "Âncoras na Rota do Operador (v2)",
          recipeSnapshot: {
            id: "custom-operator-route-anchors-v1-v2",
            name: "Âncoras na Rota do Operador (v2)",
            description: "",
            revision: 1,
            groupingMode: "native",
            capabilities: { grouping: "native", formsOwnStops } as never,
            parameters: { searchRadiusMeters: 90, sampleStepMeters: 15 },
          },
          comparisonContext: { ...base.comparisonContext!, limits: cardOff },
        };
      };
      const reportOf = (attempt: LabRunAttempt) =>
        generateFullLabReport({ scenario: mockScenario, formula: mockFormula, attempts: [attempt], focusedAttemptId: attempt.attemptId, groupingConfig: cardOff });

      const own = reportOf(attemptOf(true));
      expect(own).not.toContain("> limite 11 m");
      expect(own).not.toContain("> limite 12 m");
      expect(own).toContain("- **Parada #1** · maior: 230 m");
      expect(own).toContain("Distância Máxima a Pé desde a Parada (receita, 90 m)");
      // 2.4: a receita forma as próprias paradas com os parâmetros dela, não é "atendida direto pelo veículo".
      expect(own).toContain("Âncoras na Rota do Operador (v2)");
      expect(own).toContain("`maxWalkFromStopMeters`: 90");
      expect(own).toContain("`sampleStepMeters`: 15");
      expect(own).toContain("`junctionClearanceMeters`: 8");
      expect(own).not.toContain("`searchRadiusMeters`");

      // Discriminação: outra receita agrupada com o mesmo card continua com as violações do card.
      const other = reportOf(attemptOf(false));
      expect(other).toContain("> limite 11 m");
      expect(other).toContain("circuito a pé 280 m > limite 12 m");
    });

    it("rodada agrupada sem a medida por endereço diz por quê", () => {
      const attempt = { ...evidenceAttempt(), constraintEvidence: undefined };
      const report = generateFullLabReport({ scenario: mockScenario, formula: mockFormula, attempts: [attempt], focusedAttemptId: attempt.attemptId });
      expect(report).toContain("Sem medida por endereço: rodada gravada antes de a medida por endereço existir");
    });

    it("a receita inelegível aponta o endereço que estourou o limite de distância a pé da parada", () => {
      const report = generateComparisonReport([evidenceAttempt()], mockFormula);
      expect(report).toContain("Parada #1: Rua Garcia D'Ávila, 80 a 230 m da âncora pela rede > limite 200 m");
      expect(report).not.toContain("Rua Visconde de Pirajá, 150 a 50 m da âncora");
    });
  });

  it("dossie traz as parcelas do Valhalla e o efeito medido das opcoes (TASK-BG-063)", () => {
    const comValhalla = mockAttempts.map((a) => ({ ...a, legs: [valhallaTimeLegFixture()] }));
    const log = generateComparisonReport(comValhalla, mockFormula);
    expect(log).toContain("Parcelas do Tempo do Veículo (Valhalla: segundos que ele somou em cada cruzamento)");
    expect(log).toContain("Semáforos: 1 (não somam tempo no Valhalla)");
    expect(log).toContain("Conversões à esquerda: 1 (2 s)");
    // A soma das parcelas (do /route) e o tempo do veículo (matriz) lado a lado, com o porquê da diferença.
    expect(log).toMatch(/Soma das parcelas: \d+ s · tempo do veículo: \d+ s \(as parcelas vêm do \/route; o tempo do veículo vem da matriz do Valhalla, que arredonda cada trecho\)/);
    const dossie = generateFullLabReport({ scenario: mockScenario, formula: PRESET_MODELED_TIME, routingEngine: "valhalla", attempts: comValhalla });
    expect(dossie).toContain("Sem efeito no Valhalla 3.9 (medido em 08/10/26: semáforo não soma tempo nem custo)");
    expect(dossie).toContain("Só na escolha do caminho (custo); não entra no tempo.");
    expect(dossie).toContain("1 (0 s no Valhalla)");
  });
  describe("política de roteamento e status dos trechos dizem o que a rodada usou (TASK-BG-094)", () => {
    const linhaDaPolitica = (report: string) => report.split("\n").find((linha) => linha.startsWith("- **Política de Roteamento**")) ?? "";

    it("política de roteamento com malha ou Valhalla: sem estimativa (TASK-BG-094)", () => {
      for (const routingEngine of ["local", "local-time", "valhalla"] as const) {
        const report = generateFullLabReport({ scenario: mockScenario, formula: PRESET_MODELED_TIME, routingEngine, attempts: [] });
        const politica = linhaDaPolitica(report);
        expect(politica, routingEngine).toContain("par sem caminho na malha não é estimado");
        expect(politica, routingEngine).toContain("a tentativa falha e diz o motivo");
        expect(report, routingEngine).not.toContain("fallback haversine");
        expect(report, routingEngine).not.toContain("1.35");
      }
    });

    it("política de roteamento sem malha: tudo estimado pelo fator do provedor sintético (TASK-BG-094)", () => {
      expect(DEFAULT_SYNTHETIC_DETOUR_FACTOR).toBe(1.25);
      const reference = fixtureReferenceAttempt();
      const manifest = {
        runId: "run_sintetico",
        createdAt: "2026-10-19T10:00:00.000Z",
        scenarioFingerprint: "s",
        scenarioName: fixtureScenario.title,
        deliveryCount: 3,
        packageCount: 3,
        roadGraphFingerprint: "synthetic_geodesic_v1",
        endpoints: fixtureScenario.endpoints,
        formula: PRESET_MODELED_TIME,
        status: "completed",
        commonPreparationMs: 1,
        totalDurationMs: 1,
        attempts: [reference],
      } as unknown as LabRunManifest;
      const report = generateFullLabReport({ manifest, scenario: fixtureScenario, formula: PRESET_MODELED_TIME, attempts: manifest.attempts });
      const politica = linhaDaPolitica(report);
      expect(politica).toContain("sem malha, todo trecho é estimado");
      expect(politica).toContain("veículo pela linha reta × 1.25");
      expect(politica).toContain("caminhada pela linha reta");
      expect(report).toContain("fator urbano 1.25x");
      expect(report).not.toContain("1.35");
    });

    it("status viário da seção 6 pela evidência do trecho (TASK-BG-094)", () => {
      // Caso real: dossiê de 19/10/26 08:10, trechos 1 e 33 da referência sem caminho, marcados "Estimado".
      const [base] = mockAttempts;
      const [primeiro, segundo] = base!.legs!;
      const semCaminho: RouteLeg = {
        ...primeiro!,
        vehicleDistanceMeters: Infinity,
        vehicleDurationSeconds: Infinity,
        vehiclePathCoordinates: [],
        streetNames: [],
        status: "missing",
        evidence: { source: "unavailable", category: "unavailable", providerId: "local-road-time", reason: "unreachable-no-network-path", isNetworkProven: false, isCoincident: false },
      };
      const estimado: RouteLeg = {
        ...segundo!,
        evidence: { source: "fallback", category: "estimated", providerId: "local-road", reason: "unreachable-fallback-urban-estimate", isNetworkProven: false, isCoincident: false },
      };
      const report = generateFullLabReport({
        scenario: mockScenario,
        formula: PRESET_MODELED_TIME,
        routingEngine: "local",
        attempts: [{ ...base!, legs: [semCaminho, estimado] }],
      });
      const linha = (n: number) => report.split("\n").find((l) => l.startsWith(`| ${n} | \``)) ?? "";
      expect(linha(1)).toContain("| Sem caminho |");
      expect(linha(1)).not.toContain("Estimado");
      expect(linha(2)).toContain("| Estimado |");

      const conectado = generateFullLabReport({ scenario: mockScenario, formula: PRESET_MODELED_TIME, routingEngine: "local", attempts: mockAttempts });
      expect(conectado.split("\n").find((l) => l.startsWith("| 1 | `")) ?? "").toContain("| Conectado |");
    });
  });
});

describe("core/exportReport.ts - calibração por medições atuais", () => {
  it("inclui observações atuais no relatório histórico sem substituir o snapshot", () => {
    const leg: RouteLeg = {
      fromDeliveryId: "a",
      toDeliveryId: "b",
      vehiclePathCoordinates: [
        { lat: -22.98, lng: -43.2 },
        { lat: -22.979, lng: -43.199 },
      ],
      vehicleDistanceMeters: 100,
      vehicleDurationSeconds: 40,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: ["Rua de teste"],
      evidence: { source: "network", category: "network", providerId: "fixture", isNetworkProven: true, isCoincident: false },
    };
    const observedTravelPaths = addObservedTravelSample(undefined, leg, {
      measurementId: "current-observation",
      durationSeconds: 50,
      observedAt: "2026-10-18T12:00:00.000Z",
      followedDisplayedPath: true,
      vehicleProfile: "Honda CG 160",
      conditionsNotes: "Pista seca",
    });
    const attempt: LabRunAttempt = {
      attemptId: "historical-attempt",
      recipeId: "nearest-neighbor-road-v1",
      recipeName: "Vizinho Mais Próximo",
      recipeVersion: "1",
      status: "completed",
      comparisonRole: "candidate",
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      legs: [leg],
    };
    const manifest = {
      runId: "historical-run",
      createdAt: "2026-10-18T11:00:00.000Z",
      scenarioFingerprint: "historical-scenario",
      scenarioName: fixtureScenario.title,
      deliveryCount: 3,
      packageCount: 3,
      roadGraphFingerprint: "fixture-road-graph",
      endpoints: fixtureScenario.endpoints,
      formula: PRESET_MODELED_TIME,
      status: "completed",
      commonPreparationMs: 1,
      totalDurationMs: 1,
      scenario: fixtureScenario,
      attempts: [attempt],
    } as LabRunManifest;

    const report = generateFullLabReport({
      manifest,
      scenario: fixtureScenario,
      formula: PRESET_MODELED_TIME,
      attempts: [attempt],
      observedTravelPaths,
    });

    expect(report).toContain("## Calibração com tempos observados");
    expect(report).toContain("Observações atuais da sessão");
    expect(report).toContain("Honda CG 160");
    expect(report).toContain("50 s");
    expect(report).toContain("absoluto 10 s (20%)");
    expect(report).toContain("Amostra insuficiente para MAE/MAPE");
    expect(manifest.scenario?.observedTravelPaths).toBeUndefined();
  });
});
