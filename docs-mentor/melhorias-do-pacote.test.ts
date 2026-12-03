/**
 * Testes de integridade do mentor-agent no projeto e das correções locais ainda abertas.
 *
 * Conforme a regra em docs-mentor/melhorias-do-pacote.md:
 * "Quando uma versão do pacote trouxer a correção, a tarefa que atualizar o mentor-agent
 * remove a entrada daqui e o teste dela."
 *
 * A v0.17.0 trouxe as correções da TASK-CHORE-044 à TASK-CHORE-073; os testes delas saíram daqui
 * na TASK-CHORE-076. A v0.18.0 trouxe TASK-DOC-006, TASK-BG-097 e TASK-BG-095; os testes delas
 * saíram daqui na TASK-CHORE-077 e vivem no pacote. Fica o que confere este projeto: a versão
 * instalada e a configuração de habilidades do contexto.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { selecionarCarga } from "../.mentor/scripts/cmd-revisar.ts";
import { tabelaDasAreasDeRevisao } from "../.mentor/scripts/revisao-incremental.ts";

function mentor(...args: string[]): { status: number; saida: string } {
  const res = spawnSync("node", ["mentor.mjs", ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, MENTOR_GATE_TIMEOUT_MS: "30000" },
  });
  return { status: res.status ?? 1, saida: (res.stdout ?? "") + (res.stderr ?? "") };
}

const ler = (caminho: string) => readFileSync(join(process.cwd(), caminho), "utf8");

describe("integridade do mentor-agent no projeto piloto", () => {
  it("o pacote instalado e manifesto correspondem a versao v0.18.0", () => {
    const pkg = JSON.parse(ler("node_modules/mentor-agent/package.json"));
    expect(pkg.version).toBe("0.18.0");

    const manifesto = JSON.parse(ler(".mentor/manifesto.json"));
    expect(manifesto.versao).toBe("0.18.0");
  });

  it("nenhum patch local fora do registro depois da v0.18.0", () => {
    const res = mentor("patch", "listar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("versao base 0.18.0");
    expect(res.saida).not.toContain("Sem Registro de Patch");
    expect(res.saida).not.toContain("Modificacao Alem do Registrado");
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

describe("configuracao de habilidades do projeto (TASK-CHORE-059/060)", () => {
  it("C059-2: revisão seleciona skills de domínio por caminhos específicos", () => {
    // Desde a TASK-CHORE-060 o gatilho vem do contexto do projeto (revisao_de_task.habilidades), nao do pacote.
    const sinais = (JSON.parse(ler("docs-mentor/contexto.json")) as { revisao_de_task: { habilidades: Record<string, { arquivos: string[] }> } }).revisao_de_task.habilidades;
    const carregar = (caminho: string) => selecionarCarga(process.cwd(), [{ caminho, novo: true, linhas: [[1, 1]] }], { plano: undefined as never }, [], [], {}, sinais);
    const nomes = (caminho: string) => carregar(caminho).habilidades.map((h) => h.nome);

    expect(nomes("src/utils/routing/geo.ts")).toContain("roteirizacao-geoespacial");
    expect(nomes("src/utils/routing/aStar.ts")).toEqual(expect.arrayContaining(["roteirizacao-geoespacial", "avaliacao-algoritmos-de-rota"]));
    expect(nomes("src/__tests__/utils/routing/aStar.test.ts")).toContain("avaliacao-algoritmos-de-rota");
    expect(nomes("src/__tests__/utils/routing/minHeap.test.ts")).toContain("avaliacao-algoritmos-de-rota");
    expect(nomes("src/components/RouteTable.tsx")).not.toEqual(expect.arrayContaining(["roteirizacao-geoespacial", "avaliacao-algoritmos-de-rota"]));
    expect(ler(".mentor/processos/revisao.md")).toContain(tabelaDasAreasDeRevisao());
  });
});

