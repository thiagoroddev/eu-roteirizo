import { describe, it, expect, afterAll } from "vitest";
import { runLabCli } from "./run";
import { mkdtempSync, existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createIndividualScenario } from "../core/scenario";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { handleWorkerMessage, setPostMessageForTest } from "../browser/lab.worker";
import type { LabWorkerResponse } from "../browser/workerProtocol";

describe("node/run.ts - Executor de Linha de Comando (CLI)", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "routing-lab-cli-test-"));

  afterAll(() => {
    try {
      rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // noop
    }
  });

  it("executa rodada completa via CLI e gera summary.json e summary.md", async () => {
    const manifest = await runLabCli({
      runId: "test_cli_run_001",
      outputDir: tempDir,
      recipeIds: ["imported-order-individual", "nearest-neighbor-road-v1"],
      maxOperations: 500,
    });

    expect(manifest.runId).toBe("test_cli_run_001");
    expect(manifest.status).toBe("completed");
    expect(manifest.attempts).toHaveLength(2);

    const jsonPath = join(tempDir, "summary.json");
    const mdPath = join(tempDir, "summary.md");

    expect(existsSync(jsonPath)).toBe(true);
    expect(existsSync(mdPath)).toBe(true);

    const savedJson = JSON.parse(readFileSync(jsonPath, "utf8"));
    expect(savedJson.runId).toBe("test_cli_run_001");
    expect(savedJson.attempts).toHaveLength(2);

    const savedMd = readFileSync(mdPath, "utf8");
    expect(savedMd).toContain("# Relatório de Rodada de Laboratório: test_cli_run_001");
    expect(savedMd).toContain("Ordem Original de Importação");
    expect(savedMd).toContain("Vizinho Mais Próximo");
  });

  // Critério 7: Worker e CLI reproduzem mesmo caso sobre o mesmo snapshot
  it("Worker e CLI reproduzem mesmo caso sobre o mesmo snapshot", async () => {
    const scenario = createIndividualScenario({
      id: "scen_parity_test",
      title: "Cenário de Paridade Determinística",
      deliveries: [
        { pointId: "pt_a", coordinate: { lat: -22.951, lng: -43.191 }, packages: [{ id: "pa" }] },
        { pointId: "pt_b", coordinate: { lat: -22.958, lng: -43.198 }, packages: [{ id: "pb" }] },
        { pointId: "pt_c", coordinate: { lat: -22.965, lng: -43.205 }, packages: [{ id: "pc" }] },
      ],
    });

    const recipeIds = ["imported-order-individual", "nearest-neighbor-road-v1"];
    const seed = 42;

    // 1. Executa no CLI
    const cliManifest = await runLabCli({
      runId: "parity_cli",
      outputDir: tempDir,
      scenario,
      recipeIds,
      formula: PRESET_VEHICLE_DISTANCE,
      seed,
    });

    // 2. Executa no Worker com os mesmos insumos
    const workerResponses: LabWorkerResponse[] = [];
    setPostMessageForTest((res) => workerResponses.push(res));

    try {
      await handleWorkerMessage({
        type: "START_RUN",
        payload: {
          runId: "parity_worker",
          scenario,
          roadGraphFingerprint: cliManifest.roadGraphFingerprint,
          recipeIds,
          formula: PRESET_VEHICLE_DISTANCE,
          seed,
        },
      });
    } finally {
      setPostMessageForTest(null);
    }

    const workerCompleted = workerResponses.find((r) => r.type === "RUN_COMPLETED");
    expect(workerCompleted).toBeDefined();

    if (workerCompleted && workerCompleted.type === "RUN_COMPLETED") {
      const workerManifest = workerCompleted.manifest;

      expect(cliManifest.attempts).toHaveLength(2);
      expect(workerManifest.attempts).toHaveLength(2);

      for (let i = 0; i < cliManifest.attempts.length; i++) {
        const cliAtt = cliManifest.attempts[i];
        const wrkAtt = workerManifest.attempts[i];

        expect(cliAtt.recipeId).toBe(wrkAtt.recipeId);
        expect(cliAtt.status).toBe(wrkAtt.status);
        expect(cliAtt.validity).toBe(wrkAtt.validity);

        // Paridade estrita de sequência
        expect(cliAtt.routeSequence).toEqual(wrkAtt.routeSequence);

        // Paridade estrita de métricas físicas
        expect(cliAtt.metrics?.vehicleDistanceMeters).toBe(wrkAtt.metrics?.vehicleDistanceMeters);
        expect(cliAtt.metrics?.walkingSeconds).toBe(wrkAtt.metrics?.walkingSeconds);
        expect(cliAtt.metrics?.deliveryCount).toBe(wrkAtt.metrics?.deliveryCount);

        // Paridade estrita de score
        expect(cliAtt.score).toBe(wrkAtt.score);
        expect(cliAtt.eligibility?.isEligible).toBe(wrkAtt.eligibility?.isEligible);
      }

      // Paridade estrita de vencedor
      const cliWinnerRecipe = cliManifest.winningAttemptId?.split("_").slice(2).join("_");
      const wrkWinnerRecipe = workerManifest.winningAttemptId?.split("_").slice(2).join("_");
      expect(cliWinnerRecipe).toBe(wrkWinnerRecipe);
    }
  });

  // Critério 8: grafo solicitado ausente não ativa provedor sintético
  it("grafo solicitado ausente não ativa provedor sintético", async () => {
    const missingGraphPath = join(tempDir, "arquivo_grafo_inexistente.json");
    expect(existsSync(missingGraphPath)).toBe(false);

    await expect(
      runLabCli({
        runId: "test_missing_graph",
        roadGraphPath: missingGraphPath,
      })
    ).rejects.toThrow(`Arquivo de malha viária não encontrado: "${missingGraphPath}"`);
  });
});
