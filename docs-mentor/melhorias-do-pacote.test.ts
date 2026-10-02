/**
 * Testes de integridade e correções do mentor-agent no projeto.
 *
 * Conforme a regra em docs-mentor/melhorias-do-pacote.md:
 * "Quando uma versão do pacote trouxer a correção, a tarefa que atualizar o mentor-agent
 * remove a entrada daqui e o teste dela."
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { arquivoEhCodigo } from "../.mentor/scripts/cmd-hooks.ts";

function mentor(...args: string[]): { status: number; saida: string } {
  const res = spawnSync("node", ["mentor.mjs", ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, MENTOR_GATE_TIMEOUT_MS: "30000" },
  });
  return { status: res.status ?? 1, saida: (res.stdout ?? "") + (res.stderr ?? "") };
}

describe("integridade do mentor-agent no projeto piloto", () => {
  it("o pacote instalado e manifesto correspondem a versao v0.14.0", () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "node_modules", "mentor-agent", "package.json"), "utf8"));
    expect(pkg.version).toBe("0.14.0");

    const manifesto = JSON.parse(readFileSync(join(process.cwd(), ".mentor", "manifesto.json"), "utf8"));
    expect(manifesto.versao).toBe("0.14.0");
  });

  it("docs-mentor/patches-do-pacote.json reconhece o patch local da TASK-CHORE-039", () => {
    const res = mentor("patch", "listar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("versao base 0.14.0");
    expect(res.saida).toContain(".mentor/scripts/cmd-hooks.ts (TASK-CHORE-039)");
  });

  it("node mentor.mjs verificar aprova marcadores, tetos, integridade referencial e carregamento", () => {
    const res = mentor("verificar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("APROVADO");
    expect(res.saida).toContain("Quatro familias");
  }, 30_000);

  it("node mentor.mjs doctor roda em modo somente leitura com saida 0", () => {
    const res = mentor("doctor");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("SAUDE DO PROJETO");
  }, 60_000);
});

describe("tolerancia a imagens e stdin sem TTY no pre-push (TASK-CHORE-039)", () => {
  it("arquivoEhCodigo ignora imagens e midia", () => {
    // Imagens e documentos comuns nao sao considerados codigo executavel
    expect(arquivoEhCodigo("public/logo.png")).toBe(false);
    expect(arquivoEhCodigo("src/assets/banner.jpg")).toBe(false);
    expect(arquivoEhCodigo("public/icone.svg")).toBe(false);
    expect(arquivoEhCodigo("docs/manual.pdf")).toBe(false);
    expect(arquivoEhCodigo("laboratorio/print.webp")).toBe(false);

    // Fontes continuam classificados como codigo
    expect(arquivoEhCodigo("src/main.tsx")).toBe(true);
    expect(arquivoEhCodigo("src/utils.ts")).toBe(true);
    expect(arquivoEhCodigo(".mentor/scripts/cmd-hooks.ts")).toBe(true);
  });

  it("pre-push nao trava sem pipe ativo de stdin", () => {
    // Execucao direta do hook via CLI sem pipe ativo do Git deve concluir rapidamente sem bloquear
    const inicio = Date.now();
    const res = mentor("hooks", "--pre-push");
    const duracaoMs = Date.now() - inicio;

    expect(duracaoMs).toBeLessThan(5_000);
    expect(res.saida).not.toContain("ETIMEDOUT");
  });
});
