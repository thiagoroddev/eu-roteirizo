/**
 * Testes de integridade do mentor-agent no projeto e das correções locais ainda abertas.
 *
 * Conforme a regra em docs-mentor/melhorias-do-pacote.md:
 * "Quando uma versão do pacote trouxer a correção, a tarefa que atualizar o mentor-agent
 * remove a entrada daqui e o teste dela."
 *
 * A v0.17.0 trouxe todas as correções da TASK-CHORE-044 à TASK-CHORE-073; os testes delas vivem
 * no pacote (testes/correcoes-de-campo-0-17.test.ts) e saíram daqui na TASK-CHORE-076. Fica o que
 * confere este projeto: a versão instalada e a configuração de habilidades do contexto.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { digestDoCodigo, escopoDaTarefa, estadoDaRevisao, selecionarCarga } from "../.mentor/scripts/cmd-revisar.ts";
import { baseDoEscopoDaTarefa, problemasDaDiscordancia, problemasDoCatalogoDeCasos } from "../.mentor/scripts/cmd-tarefa.ts";
import { escopoExclusivoDoMentor, nomesAlteradosLocais } from "../.mentor/scripts/cobertura-incremental.ts";
import type { Tarefa } from "../.mentor/scripts/tipos.ts";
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
  it("o pacote instalado e manifesto correspondem a versao v0.17.0", () => {
    const pkg = JSON.parse(ler("node_modules/mentor-agent/package.json"));
    expect(pkg.version).toBe("0.17.0");

    const manifesto = JSON.parse(ler(".mentor/manifesto.json"));
    expect(manifesto.versao).toBe("0.17.0");
  });

  it("nenhum patch local fora do registro depois da v0.17.0", () => {
    const res = mentor("patch", "listar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("versao base 0.17.0");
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

describe("TASK-DOC-006: validacao do catalogo de casos no fechamento", () => {
  it("D006-1: lista no campo casos produz impedimento legivel, sem falha de path.resolve", () => {
    const problemas = problemasDoCatalogoDeCasos(
      ["cenário A", "cenário B"],
      "/projeto",
    );
    expect(problemas).toEqual([
      "meio_de_validacao.casos invalido: esperado caminho textual do catalogo; recebido lista de cenarios",
    ]);
  });

  it("D006-2: caminho textual relativo continua validado contra a raiz do projeto", () => {
    const caminhos: string[] = [];
    const problemas = problemasDoCatalogoDeCasos("docs/casos.json", "/projeto", (caminho) => {
      caminhos.push(caminho);
      return true;
    });
    expect(caminhos).toEqual(["/projeto/docs/casos.json"]);
    expect(problemas).toEqual([]);
  });
});

describe("TASK-DOC-006: validacao das chaves da discordancia", () => {
  it("D006-3: aceita as tres chaves canonicas e 'Nada a objetar'", () => {
    expect(problemasDaDiscordancia("completo", {
      o_que_faria_diferente: "Nada a objetar",
      o_que_preocupa: "Nada a objetar",
      o_que_existe_pronto_80_porcento: "Nada conhecido",
    })).toEqual([]);
  });

  it("D006-4: identifica a chave canonica quando a variante com underscore e enviada", () => {
    expect(problemasDaDiscordancia("completo", {
      o_que_faria_diferente: "Diferente",
      o_que_preocupa: "Preocupa",
      o_que_existe_pronto_80_por_cento: "Existe algo pronto",
    })).toEqual([
      'plano sem secao "discordancia" completa; campos ausentes ou vazios: o_que_existe_pronto_80_porcento',
    ]);
  });

  it("D006-5: trata uma secao ausente como incompleta e preserva a dispensa do perfil compacto", () => {
    expect(problemasDaDiscordancia("completo", undefined)).toEqual([
      'plano sem secao "discordancia" completa; campos ausentes ou vazios: o_que_faria_diferente, o_que_preocupa, o_que_existe_pronto_80_porcento',
    ]);
    expect(problemasDaDiscordancia("compacto", undefined)).toEqual([]);
  });
});

describe("TASK-BG-095: finalizar e revisao medem a tarefa desde o merge-base depois de trazer a main", () => {
  const g = (cwd: string, ...args: string[]) => {
    const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const commitar = (raiz: string, arquivo: string, texto: string) => {
    mkdirSync(join(raiz, arquivo, ".."), { recursive: true });
    writeFileSync(join(raiz, arquivo), texto);
    g(raiz, "add", "-A");
    g(raiz, "commit", "-q", "-m", arquivo);
  };
  // Caso real de 18/10/26: a TASK-CHORE-076 so atualizava o mentor e o finalizar contou a UI da RF-105, vinda da main.
  const cenario = (comMerge: boolean) => {
    const base = mkdtempSync(join(tmpdir(), "bg-095-"));
    const principal = join(base, "principal");
    mkdirSync(principal);
    g(principal, "init", "-q", "-b", "main");
    commitar(principal, "inicio.ts", "1\n");
    const inicio = g(principal, "rev-parse", "HEAD");
    const wt = join(base, "wt");
    g(principal, "worktree", "add", "-q", wt, "-b", "task/x", "main");
    commitar(principal, "src/outra-tarefa.ts", "export const outra = 1\n");
    if (comMerge) g(wt, "merge", "-q", "main");
    mkdirSync(join(wt, ".mentor/scripts"), { recursive: true });
    writeFileSync(join(wt, ".mentor/scripts/x.ts"), "export const x = 1\n");
    const tarefa = { id: "TASK-X", commit_base: inicio, revisao_de_task: null } as unknown as Tarefa;
    return { base, principal, wt, inicio, tarefa, limpar: () => rmSync(base, { recursive: true, force: true }) };
  };

  it("C095-1: com a main trazida, a tarefa so de .mentor/ segue melhoria do Mentor e a revisao nao ve o codigo da outra", () => {
    const c = cenario(true);
    try {
      const baseDaTarefa = baseDoEscopoDaTarefa(c.wt, c.inicio, "main");
      expect(baseDaTarefa).not.toBe(c.inicio);
      expect(escopoExclusivoDoMentor(nomesAlteradosLocais(c.wt, baseDaTarefa))).toBe(true);
      const escopo = escopoDaTarefa(c.wt, baseDaTarefa);
      expect(escopo.map((a) => a.caminho)).toEqual([".mentor/scripts/x.ts"]);
      expect(escopoDaTarefa(c.wt, c.inicio).map((a) => a.caminho)).toContain("src/outra-tarefa.ts");
      // Revisao registrada sobre o escopo da tarefa: com a base antiga ela saia vencida.
      const revisada = { ...c.tarefa, revisao_de_task: { digest_do_codigo: digestDoCodigo(c.wt, escopo), achados: [] } } as unknown as Tarefa;
      expect(estadoDaRevisao(c.wt, revisada, "main").situacao).toBe("atual");
    } finally {
      c.limpar();
    }
  });

  it("C095-2: sem trazer a main, e na pasta principal, a base continua o commit_base", () => {
    const c = cenario(false);
    try {
      expect(baseDoEscopoDaTarefa(c.wt, c.inicio, "main")).toBe(c.inicio);
      expect(baseDoEscopoDaTarefa(c.principal, c.inicio, "main")).toBe(c.inicio);
    } finally {
      c.limpar();
    }
  });
});
