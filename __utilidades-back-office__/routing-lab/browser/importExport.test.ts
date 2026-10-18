import { describe, it, expect } from "vitest";
import { exportExperimentPackage, importExperimentPackage, LAB_EXPERIMENT_PACKAGE_FORMAT, LAB_EXPERIMENT_PACKAGE_V1_FORMAT, LAB_EXPERIMENT_PACKAGE_V2_FORMAT } from "./importExport";
import { createIndividualScenario, projectExecutableScenario } from "../core/scenario";
import { parseScenarioJson } from "./scenarioImport";
import { canonicalJsonStringify, createLabRunManifest, sha256 } from "../core/manifest";
import { fingerprintObservedTravelPath } from "../core/observedTravelTime";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { FormulaDefinition } from "../formulas/definition";
import type { LabStop } from "../core/types";

describe("browser/importExport.ts - Intercâmbio de Pacotes Offline", () => {
  it.each([LAB_EXPERIMENT_PACKAGE_V1_FORMAT, LAB_EXPERIMENT_PACKAGE_V2_FORMAT])("retains optional visual origin through %s checksums", (format) => {
    const visual = createIndividualScenario({
      id: "reference-roundtrip",
      title: "Reference",
      importOrigin: "configured-route",
      deliveries: [{ pointId: "a", coordinate: { lat: 0, lng: 0 } }],
      referenceRoute: {
        routeName: "Human",
        stops: [],
        sequence: [],
        orderSource: "points",
        diagnostics: [],
        coverage: {
          plannedDeliveryIds: [],
          unplannedDeliveryIds: ["del_a"],
          isComplete: false,
          isPartial: false,
          isEmpty: true,
          universeDeliveryCount: 1,
          plannedDeliveryCount: 0,
          unknownUniverse: false,
        },
      },
    });
    const manifest = createLabRunManifest({
      runId: "reference-package",
      scenario: visual,
      roadGraphFingerprint: "g",
      endpoints: visual.endpoints,
      formula: PRESET_VEHICLE_DISTANCE,
      status: "completed",
      attempts: [],
    });
    const json = exportExperimentPackage(manifest, visual, { format });
    expect(importExperimentPackage(json).scenario).toEqual(JSON.parse(JSON.stringify(visual)));
    const changed = JSON.parse(json);
    changed.scenario.referenceRoute.routeName = "Tampered";
    expect(() => importExperimentPackage(JSON.stringify(changed))).toThrow();
  });
  it.each([LAB_EXPERIMENT_PACKAGE_V1_FORMAT, LAB_EXPERIMENT_PACKAGE_V2_FORMAT])("preserves legacy operational partitions but isolates explicit human origins through %s", (format) => {
    const stops: LabStop[] = [{ id: "fixed", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_a"], packageCount: 1, kind: "singleton" }];
    const legacy = createIndividualScenario({
      id: "legacy-fixed",
      title: "Legacy",
      deliveries: [{ pointId: "a", coordinate: { lat: 0, lng: 0 } }],
      stops,
      referenceRoute: {
        routeName: "Visual",
        stops,
        sequence: ["del_a"],
        coverage: {
          plannedDeliveryIds: ["del_a"],
          unplannedDeliveryIds: [],
          isComplete: true,
          isPartial: false,
          isEmpty: false,
          universeDeliveryCount: 1,
          plannedDeliveryCount: 1,
          unknownUniverse: false,
        },
      },
    });
    for (const origin of [undefined, "configured-route"] as const) {
      const source = { ...legacy, importOrigin: origin };
      const manifest = createLabRunManifest({
        runId: "partition-roundtrip",
        scenario: source,
        roadGraphFingerprint: "g",
        endpoints: source.endpoints,
        formula: PRESET_VEHICLE_DISTANCE,
        status: "completed",
        attempts: [],
      });
      const parsed = parseScenarioJson(exportExperimentPackage(manifest, source, { format })).scenario;
      expect(parsed.importOrigin).toBe(origin ?? "lab-experiment");
      expect(projectExecutableScenario(parsed).stops).toEqual(origin ? undefined : stops);
      expect(projectExecutableScenario(parsed).referenceRoute).toBeUndefined();
    }
  });
  const scenario = createIndividualScenario({
    id: "scen_pkg_1",
    title: "Cenário de Exportação",
    deliveries: [
      { pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } },
      { pointId: "p2", coordinate: { lat: -22.96, lng: -43.2 } },
    ],
  });

  const manifest = createLabRunManifest({
    runId: "run_pkg_001",
    scenario,
    roadGraphFingerprint: "graph_pkg_123",
    endpoints: {
      start: { kind: "free" },
      end: { kind: "free" },
    },
    formula: PRESET_VEHICLE_DISTANCE,
    status: "completed",
    attempts: [
      {
        attemptId: "run_pkg_001_imported",
        recipeId: "imported-order-individual",
        recipeName: "Ordem Importada",
        recipeVersion: "1.0.0",
        status: "completed",
        validity: "valid",
        routeSequence: ["del_p1", "del_p2"],
        score: 100,
        operationsUsed: 1,
        stepsUsed: 0,
        durationMs: 2,
      },
    ],
  });

  it("exporta e reimporta um pacote completo em round-trip fiel", () => {
    const jsonString = exportExperimentPackage(manifest, scenario);
    expect(jsonString).toContain(LAB_EXPERIMENT_PACKAGE_FORMAT);
    expect(jsonString).toContain(LAB_EXPERIMENT_PACKAGE_V2_FORMAT);
    expect(jsonString).toContain("run_pkg_001");

    const reimported = importExperimentPackage(jsonString);
    expect(reimported.manifest.runId).toBe(manifest.runId);
    expect(reimported.scenario.title).toBe(scenario.title);
    expect(reimported.manifest.attempts).toHaveLength(1);
    expect(reimported.manifest.attempts[0].recipeId).toBe("imported-order-individual");
  });

  it("exporta em formato v1 legado quando explicitamente solicitado", () => {
    const jsonV1 = exportExperimentPackage(manifest, scenario, { format: LAB_EXPERIMENT_PACKAGE_V1_FORMAT });
    expect(jsonV1).toContain(LAB_EXPERIMENT_PACKAGE_V1_FORMAT);
    const reimportedV1 = importExperimentPackage(jsonV1);
    expect(reimportedV1.manifest.runId).toBe(manifest.runId);
  });

  it("rejeita pacote com formato inválido ou desconhecido", () => {
    const invalidPkg = JSON.stringify({
      format: "outro-formato/v9",
      exportedAt: new Date().toISOString(),
      scenario,
      manifest,
      checksum: "fake",
    });

    expect(() => importExperimentPackage(invalidPkg)).toThrow("desconhecido ou incompatível");
  });

  it("rejeita pacote adulterado com checksum divergente", () => {
    const jsonString = exportExperimentPackage(manifest, scenario);
    const parsed = JSON.parse(jsonString);

    // Adulteração intencional do título
    parsed.scenario.title = "Cenário Adulterado";
    const corruptedJson = JSON.stringify(parsed);

    expect(() => importExperimentPackage(corruptedJson)).toThrow("Checksum inválido");
  });

  it("round-trip preserva objetivos distintos e avaliação comum sem alias entre receitas", () => {
    const objectiveFormulaA: FormulaDefinition = {
      id: "obj-a",
      revision: 1,
      name: "Objetivo A",
      description: "Foco em veículo",
      unit: "meters",
      terms: [{ metric: "vehicleDistanceMeters", weight: 2.5, enabled: true }],
    };

    const objectiveFormulaB: FormulaDefinition = {
      id: "obj-b",
      revision: 1,
      name: "Objetivo B",
      description: "Foco em pedestre",
      unit: "seconds",
      terms: [{ metric: "walkingSeconds", weight: 5.0, enabled: true }],
    };

    const commonEvaluationFormula: FormulaDefinition = {
      ...PRESET_MODELED_TIME,
      id: "common-eval",
      name: "Régua Comum de Avaliação",
    };

    const multiRecipeManifest = createLabRunManifest({
      runId: "run_multi_obj",
      scenario,
      roadGraphFingerprint: "graph_123",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: commonEvaluationFormula,
      status: "completed",
      attempts: [
        {
          attemptId: "att_a",
          recipeId: "recipe-a",
          recipeName: "Receita A",
          recipeVersion: "1.0",
          status: "completed",
          validity: "valid",
          routeSequence: ["del_p1", "del_p2"],
          recipeSnapshot: {
            id: "recipe-a",
            name: "Receita A",
            description: "",
            revision: 1,
            groupingMode: "none",
            capabilities: {
              grouping: "none",
              startPolicyKinds: ["free"],
              endPolicyKinds: ["free"],
              supportsFormulas: true,
              supportsBudgets: true,
              deterministic: true,
            },
            parameters: {},
            objectiveFormula: objectiveFormulaA,
          },
          operationsUsed: 1,
          stepsUsed: 1,
          durationMs: 10,
        },
        {
          attemptId: "att_b",
          recipeId: "recipe-b",
          recipeName: "Receita B",
          recipeVersion: "1.0",
          status: "completed",
          validity: "valid",
          routeSequence: ["del_p1", "del_p2"],
          recipeSnapshot: {
            id: "recipe-b",
            name: "Receita B",
            description: "",
            revision: 1,
            groupingMode: "none",
            capabilities: {
              grouping: "none",
              startPolicyKinds: ["free"],
              endPolicyKinds: ["free"],
              supportsFormulas: true,
              supportsBudgets: true,
              deterministic: true,
            },
            parameters: {},
            objectiveFormula: objectiveFormulaB,
          },
          operationsUsed: 2,
          stepsUsed: 2,
          durationMs: 12,
        },
      ],
    });

    const json = exportExperimentPackage(multiRecipeManifest, scenario);
    const { manifest: importedManifest } = importExperimentPackage(json);

    // 1. Verifica integridade das fórmulas
    expect(importedManifest.formula.id).toBe("common-eval");
    const attA = importedManifest.attempts[0];
    const attB = importedManifest.attempts[1];
    expect(attA.recipeSnapshot?.objectiveFormula?.id).toBe("obj-a");
    expect(attA.recipeSnapshot?.objectiveFormula?.terms[0].weight).toBe(2.5);

    expect(attB.recipeSnapshot?.objectiveFormula?.id).toBe("obj-b");
    expect(attB.recipeSnapshot?.objectiveFormula?.terms[0].weight).toBe(5.0);

    // 2. Garante ausência estrita de alias em memória (modificar um não afeta os outros)
    expect(attA.recipeSnapshot?.objectiveFormula).not.toBe(attB.recipeSnapshot?.objectiveFormula);
    expect(attA.recipeSnapshot?.objectiveFormula).not.toBe(importedManifest.formula);
  });

  it("v2 preserva grupos parâmetros e métricas indisponíveis", () => {
    const stops: LabStop[] = [
      {
        id: "stop_1",
        anchor: { position: { lat: -22.95, lng: -43.19 } },
        deliveryIds: ["del_p1", "del_p2"],
        packageCount: 2,
        kind: "grouped",
        importedSequence: 1,
      },
    ];

    const groupedScenario = {
      ...scenario,
      stops,
    };

    const groupedManifest = createLabRunManifest({
      runId: "run_grouped_pkg",
      scenario: groupedScenario,
      roadGraphFingerprint: "graph_123",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      status: "completed",
      attempts: [
        {
          attemptId: "att_g1",
          recipeId: "two-opt-grouped-v1",
          recipeName: "2-opt Agrupado",
          recipeVersion: "1.0",
          status: "completed",
          validity: "valid",
          routeSequence: ["stop_1"],
          diagnostics: ["Circuito pedestre indisponível: malha OSM incompleta"],
          metrics: {
            vehicleDistanceMeters: 1200,
            vehicleTravelSeconds: 180,
            walkStreetMeters: 0,
            estimatedAccessMeters: 0,
            walkingSeconds: 0,
            serviceSeconds: 0,
            stopOverheadSeconds: 0,
            stopCount: 1,
            deliveryCount: 2,
            packageCount: 2,
            waitSeconds: 0,
            totalModeledTimeSeconds: 180,
          },
          operationsUsed: 10,
          stepsUsed: 2,
          durationMs: 15,
        },
      ],
    });

    const json = exportExperimentPackage(groupedManifest, groupedScenario);
    const { scenario: reimportedScenario, manifest: reimportedManifest } = importExperimentPackage(json);

    expect(reimportedScenario.stops).toHaveLength(1);
    expect(reimportedScenario.stops![0].id).toBe("stop_1");
    expect(reimportedScenario.stops![0].kind).toBe("grouped");
    expect(reimportedScenario.stops![0].deliveryIds).toEqual(["del_p1", "del_p2"]);

    const attempt = reimportedManifest.attempts[0];
    expect(attempt.diagnostics).toContain("Circuito pedestre indisponível: malha OSM incompleta");
    expect(attempt.metrics?.vehicleDistanceMeters).toBe(1200);
  });

  it("rejeita pacote adulterado estruturalmente mesmo com checksum recalculado", () => {
    const jsonString = exportExperimentPackage(manifest, scenario);
    const parsed = JSON.parse(jsonString);

    // Adulteração estrutural intencional: remove uma entrega da rota de uma tentativa válida,
    // quebrando a cobertura do cenário (deveria ter 2 entregas, ficou só com 1)
    parsed.manifest.attempts[0].routeSequence = ["del_p1"];

    // Recalcula o checksum canônico para que passe pela checagem de hash SHA-256
    const payloadToHash = canonicalJsonStringify({
      scenario: parsed.scenario,
      manifest: parsed.manifest,
    });
    parsed.checksum = sha256(payloadToHash);

    const forgedJson = JSON.stringify(parsed);

    // A validação de fronteira estrutural deve capturar a violação e rejeitar o pacote
    expect(() => importExperimentPackage(forgedJson)).toThrow("Estrutura inválida no pacote");
  });

  it("round-trip conserva ativação peso e métrica registrada adicional", () => {
    const customFormula: FormulaDefinition = {
      id: "formula-custom-terms",
      revision: 1,
      name: "Fórmula Customizada com Desativação",
      description: "Testa retenção de termos desativados e métrica adicional",
      unit: "points",
      terms: [
        { metric: "vehicleDistanceMeters", weight: 1.0, enabled: true },
        { metric: "walkingSeconds", weight: 3.5, enabled: false },
        { metric: "customQualityPenalty", weight: 0.8, enabled: true },
      ],
    };

    const customManifest = createLabRunManifest({
      runId: "run_terms_retention",
      scenario,
      roadGraphFingerprint: "graph_123",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: customFormula,
      status: "completed",
      attempts: [],
    });

    const json = exportExperimentPackage(customManifest, scenario);
    const { manifest: reimportedManifest } = importExperimentPackage(json);

    const reimportedTerms = reimportedManifest.formula.terms;
    expect(reimportedTerms).toHaveLength(3);

    const disabledTerm = reimportedTerms.find((t) => t.metric === "walkingSeconds");
    expect(disabledTerm).toBeDefined();
    expect(disabledTerm?.enabled).toBe(false);
    expect(disabledTerm?.weight).toBe(3.5);

    const additionalTerm = reimportedTerms.find((t) => t.metric === "customQualityPenalty");
    expect(additionalTerm).toBeDefined();
    expect(additionalTerm?.metric).toBe("customQualityPenalty");
    expect(additionalTerm?.weight).toBe(0.8);
    expect(additionalTerm?.enabled).toBe(true);
  });
});

describe("browser/importExport.ts - tentativas agrupadas e referência avaliada (TASK-BG-032)", () => {
  const grouped = createIndividualScenario({
    id: "grouped-package",
    title: "Agrupado",
    deliveries: ["a", "b", "c"].map((pointId, i) => ({ pointId, coordinate: { lat: -22.95 - i * 0.001, lng: -43.19 }, packages: [{ id: `k${pointId}` }] })),
  });
  const [da, db, dc] = grouped.importedOrder;
  const stop = (id: string, deliveryIds: string[]): LabStop => ({
    id,
    anchor: { position: { lat: -22.95, lng: -43.19 } },
    deliveryIds,
    packageCount: deliveryIds.length,
    kind: deliveryIds.length > 1 ? "grouped" : "singleton",
  });
  const attempt = (recipeId: string, stops: LabStop[], comparisonRole: "candidate" | "reference") => ({
    attemptId: `run_${recipeId}`,
    recipeId,
    recipeName: recipeId,
    recipeVersion: "1",
    status: "completed" as const,
    validity: "valid" as const,
    comparisonRole,
    executionMode: "grouped" as const,
    routeSequence: stops.map((s) => s.id),
    stops,
    operationsUsed: 0,
    stepsUsed: 0,
    durationMs: 0,
  });
  const manifest = createLabRunManifest({
    runId: "grouped-package",
    scenario: grouped,
    roadGraphFingerprint: "g",
    endpoints: grouped.endpoints,
    formula: PRESET_MODELED_TIME,
    status: "completed",
    attempts: [attempt("nearest-neighbor-grouped-v1", [stop("s1", [da, db]), stop("s2", [dc])], "candidate"), attempt("human-reference", [stop("h1", [db, da, dc])], "reference")],
  });

  it("reimporta tentativa agrupada e referência; rejeita adulteração", () => {
    const json = exportExperimentPackage(manifest, grouped);
    expect(importExperimentPackage(json).manifest.attempts).toHaveLength(2);

    const forged = JSON.parse(json);
    forged.manifest.attempts[0].stops[1].deliveryIds = [];
    forged.checksum = sha256(canonicalJsonStringify({ scenario: forged.scenario, manifest: forged.manifest }));
    expect(() => importExperimentPackage(JSON.stringify(forged))).toThrow("Estrutura inválida no pacote");

    const duplicated = JSON.parse(json);
    duplicated.manifest.attempts[1].stops[0].deliveryIds = [db, db, dc];
    duplicated.checksum = sha256(canonicalJsonStringify({ scenario: duplicated.scenario, manifest: duplicated.manifest }));
    expect(() => importExperimentPackage(JSON.stringify(duplicated))).toThrow("Estrutura inválida no pacote");
  });
});

describe("browser/importExport.ts - tempos observados", () => {
  const packageScenario = createIndividualScenario({
    id: "scenario-observed-package",
    title: "Cenário observado",
    deliveries: [
      { pointId: "a", coordinate: { lat: -22.95, lng: -43.19 } },
      { pointId: "b", coordinate: { lat: -22.96, lng: -43.2 } },
    ],
  });
  const coordinates = [
    { lat: -22.95, lng: -43.19 },
    { lat: -22.96, lng: -43.2 },
  ];
  const measuredScenario = {
    ...packageScenario,
    observedTravelPaths: [
      {
        schemaVersion: 1 as const,
        fingerprint: fingerprintObservedTravelPath(coordinates)!,
        fromDeliveryId: null,
        toDeliveryId: packageScenario.deliveries[0].id,
        coordinates,
        samples: [
          {
            measurementId: "package-measurement",
            durationSeconds: 42.5,
            observedAt: "2026-10-18T12:00:00.000Z",
            followedDisplayedPath: true as const,
            vehicleProfile: "Honda CG 160; piloto 70 kg",
          },
        ],
      },
    ],
  };
  const measuredManifest = createLabRunManifest({
    runId: "observed-package",
    scenario: measuredScenario,
    roadGraphFingerprint: "graph_observed",
    endpoints: packageScenario.endpoints,
    formula: PRESET_VEHICLE_DISTANCE,
    status: "completed",
    attempts: [],
  });
  const legacyManifest = createLabRunManifest({
    runId: "legacy-observed-package",
    scenario: packageScenario,
    roadGraphFingerprint: "graph_legacy",
    endpoints: packageScenario.endpoints,
    formula: PRESET_VEHICLE_DISTANCE,
    status: "completed",
    attempts: [],
  });

  it.each([LAB_EXPERIMENT_PACKAGE_V1_FORMAT, LAB_EXPERIMENT_PACKAGE_V2_FORMAT])("mantém tempos observados e checksum em round-trip %s", (format) => {
    const json = exportExperimentPackage(measuredManifest, measuredScenario, { format });

    expect(importExperimentPackage(json).scenario.observedTravelPaths).toEqual(measuredScenario.observedTravelPaths);
    expect(importExperimentPackage(exportExperimentPackage(legacyManifest, packageScenario, { format })).scenario.observedTravelPaths).toBeUndefined();
  });

  it.each([LAB_EXPERIMENT_PACKAGE_V1_FORMAT, LAB_EXPERIMENT_PACKAGE_V2_FORMAT])("rejeita tempo observado malformado com checksum recalculado em %s", (format) => {
    const forged = JSON.parse(exportExperimentPackage(measuredManifest, measuredScenario, { format }));
    forged.scenario.observedTravelPaths[0].samples[0].durationSeconds = 0;
    const payload = { scenario: forged.scenario, manifest: forged.manifest };
    forged.checksum = format === LAB_EXPERIMENT_PACKAGE_V1_FORMAT ? sha256(JSON.stringify(payload)) : sha256(canonicalJsonStringify(payload));

    expect(() => importExperimentPackage(JSON.stringify(forged))).toThrow(/observad|duraç|duracao/i);
  });
});
