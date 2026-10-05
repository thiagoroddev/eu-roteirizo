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

function mentor(...args: string[]): { status: number; saida: string } {
  const res = spawnSync("node", ["mentor.mjs", ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, MENTOR_GATE_TIMEOUT_MS: "30000" },
  });
  return { status: res.status ?? 1, saida: (res.stdout ?? "") + (res.stderr ?? "") };
}

describe("integridade do mentor-agent no projeto piloto", () => {
  it("o pacote instalado e manifesto correspondem a versao v0.16.0", () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "node_modules", "mentor-agent", "package.json"), "utf8"));
    expect(pkg.version).toBe("0.16.0");

    const manifesto = JSON.parse(readFileSync(join(process.cwd(), ".mentor", "manifesto.json"), "utf8"));
    expect(manifesto.versao).toBe("0.16.0");
  });

  it("nenhum patch local nem divergencia do pacote depois da v0.16.0", () => {
    const res = mentor("patch", "listar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("versao base 0.16.0");
    expect(res.saida).toContain("Nenhum patch local registrado e nenhuma divergencia do pacote detectada.");
  });

  it("node mentor.mjs verificar aprova marcadores, tetos, integridade referencial e carregamento", () => {
    const res = mentor("verificar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("APROVADO");
    expect(res.saida).toContain("Cinco familias");
  }, 30_000);

  it("node mentor.mjs doctor roda em modo somente leitura com saida 0", () => {
    const res = mentor("doctor");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("SAUDE DO PROJETO");
  }, 60_000);
});
