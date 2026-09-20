import { describe, it, expect, afterAll } from "vitest";
import { runLabCli } from "./run";
import { mkdtempSync, existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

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
});
