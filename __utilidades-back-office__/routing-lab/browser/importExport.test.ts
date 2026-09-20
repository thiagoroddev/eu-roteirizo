import { describe, it, expect } from "vitest";
import { exportExperimentPackage, importExperimentPackage, LAB_EXPERIMENT_PACKAGE_FORMAT } from "./importExport";
import { createIndividualScenario } from "../core/scenario";
import { createLabRunManifest } from "../core/manifest";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";

describe("browser/importExport.ts - Intercâmbio de Pacotes Offline", () => {
  const scenario = createIndividualScenario({
    id: "scen_pkg_1",
    title: "Cenário de Exportação",
    deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } }],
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
    expect(jsonString).toContain("run_pkg_001");

    const reimported = importExperimentPackage(jsonString);
    expect(reimported.manifest.runId).toBe(manifest.runId);
    expect(reimported.scenario.title).toBe(scenario.title);
    expect(reimported.manifest.attempts).toHaveLength(1);
    expect(reimported.manifest.attempts[0].recipeId).toBe("imported-order-individual");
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

    // Adulteração intencional
    parsed.scenario.title = "Cenário Adulterado";
    const corruptedJson = JSON.stringify(parsed);

    expect(() => importExperimentPackage(corruptedJson)).toThrow("Checksum inválido");
  });
});
