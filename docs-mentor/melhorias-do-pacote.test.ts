/**
 * Testes de integridade e correções do mentor-agent no projeto.
 *
 * Conforme a regra em docs-mentor/melhorias-do-pacote.md:
 * "Quando uma versão do pacote trouxer a correção, a tarefa que atualizar o mentor-agent
 * remove a entrada daqui e o teste dela."
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { problemasDeFormaDoPlano, validarReferenciasDoContrato } from "../.mentor/scripts/cmd-plano.ts";
import { baseDoEscopoDaTarefa, descreverContrato, exigirVaga } from "../.mentor/scripts/cmd-tarefa.ts";
import { localizarArquivoDaTarefa } from "../.mentor/scripts/executor-gates.ts";
import type { Plano, Tarefa } from "../.mentor/scripts/tipos.ts";
import { montarIndicesDeConcluidas } from "../.mentor/scripts/vistas.ts";
import { adrQueResolve, lembreteDeRestricoes, validarRestricoesNoFechamento } from "../.mentor/scripts/restricoes.ts";
import { caminhos } from "../.mentor/scripts/arquivos.ts";
import { bloqueiosParaAbrir, bloqueiosParaPausar, exigirPastaPrincipal, lerPanorama, textoDoPanorama } from "../.mentor/scripts/panorama.ts";
import {
  arvoreDeIntegracao,
  conferirArvoreDeIntegracao,
  conferirMensagemDeCommit,
  encerrarProcessosDaPasta,
  integrarEEnviar,
  removerWorktreeIntegrado,
  trazerPrincipal,
} from "../.mentor/scripts/integracao.ts";
import { escopoExclusivoDoMentor } from "../.mentor/scripts/cobertura-incremental.ts";
import { diagnosticar, identidadeDoWorktree, liberar, liberarManualmente, listarReservas, migrar, pastaDePosse, registroIniciado, reservar } from "../.mentor/scripts/posse-de-execucao.ts";
import {
  escopoDaTarefa,
  estadoDaRevisao,
  faltasDaRevisao,
  filtrarLintPorLinhas,
  inventarioAgrupado,
  pacotesImportados,
  problemasDoRegistro,
  registrarRevisao,
  revisar,
  selecionarCarga,
} from "../.mentor/scripts/cmd-revisar.ts";
import { HABILIDADES_DE_REVISAO, tabelaDasAreasDeRevisao } from "../.mentor/scripts/revisao-incremental.ts";
// @ts-expect-error -- modulo .mjs sem tipos
import { sincronizarSkills } from "../.mentor/scripts/instalar.mjs";
import { anotar, PASTAS_DE_RASCUNHO, rascunhosForaDaEstrutura } from "../.mentor/scripts/cmd-anotar.ts";
import type { Contexto, Ferramenta, Requisito, Tarefa } from "../.mentor/scripts/tipos.ts";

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

  it("nenhum patch local fora do registro depois da v0.16.0", () => {
    const res = mentor("patch", "listar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("versao base 0.16.0");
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

describe("TASK-CHORE-044: correcoes locais do CLI vistas na TASK-BG-052", () => {
  it("C044-1: descreverContrato mostra a forma do contrato e nunca undefined", () => {
    const contrato = { forma: "normalizeAddressImport(rows)", tipo: "codigo" as const, onde_vive: "src/utils/addressImport.ts", fatia_que_cria: "TASK-BG-052" };
    expect(descreverContrato(contrato)).toBe("normalizeAddressImport(rows) [codigo] · vive em src/utils/addressImport.ts");
    expect(descreverContrato({ forma: null, tipo: null, onde_vive: null, fatia_que_cria: null, dados_compartilhados: "legado" })).toBe("legado");
    expect(descreverContrato({ forma: null, tipo: null, onde_vive: null, fatia_que_cria: null })).toBe("(forma nao declarada)");
  });

  it("C044-2: problemasDeFormaDoPlano recusa texto corrido e nomeia os campos que faltam", () => {
    const completo = {
      estado_da_arte: { implementacoes_consolidadas: ["libpostal"], motivo_descarte: "servidor", o_que_resta_construir: "pino" },
      custo_de_oportunidade: { o_que_existe_pronto: "libpostal", custo_estimado: "MIT", dependencias_ou_infra: "WASM", tempo_substituido: "3 dias" },
    } as unknown as Partial<Plano>;
    expect(problemasDeFormaDoPlano(completo, true)).toEqual([]);

    const emTexto = { estado_da_arte: "libpostal descartado", custo_de_oportunidade: "nao compensa" } as unknown as Partial<Plano>;
    const problemas = problemasDeFormaDoPlano(emTexto, false);
    expect(problemas).toHaveLength(2);
    expect(problemas[0]).toContain('"estado_da_arte" precisa ser um objeto com implementacoes_consolidadas, motivo_descarte, o_que_resta_construir, nao texto corrido');
    expect(problemas[1]).toContain("o_que_existe_pronto, custo_estimado, dependencias_ou_infra, tempo_substituido");

    const incompleto = { estado_da_arte: { implementacoes_consolidadas: "libpostal", motivo_descarte: "servidor", o_que_resta_construir: " " } } as unknown as Partial<Plano>;
    expect(problemasDeFormaDoPlano(incompleto, false)).toEqual(['secao "estado_da_arte" incompleta no plano: falta implementacoes_consolidadas, o_que_resta_construir']);

    expect(problemasDeFormaDoPlano({}, false)).toEqual([]);
    expect(problemasDeFormaDoPlano({}, true)).toHaveLength(2);
  });

  it("C044-3: localizarArquivoDaTarefa acha tarefa concluida com prefixo de data", () => {
    const raiz = mkdtempSync(join(tmpdir(), "chore-044-"));
    try {
      const abertas = join(raiz, "abertas");
      const concluidas = join(raiz, "concluidas");
      mkdirSync(abertas);
      mkdirSync(concluidas);
      writeFileSync(join(abertas, "TASK-RF-001.json"), "{}");
      writeFileSync(join(concluidas, "2026-10-05--22h16--TASK-BG-052.json"), "{}");
      writeFileSync(join(concluidas, "2026-10-05--22h16--TASK-BG-0520.json"), "{}");
      const pastas = { abertas, concluidas };

      expect(localizarArquivoDaTarefa("TASK-RF-001", pastas)).toBe(join(abertas, "TASK-RF-001.json"));
      expect(localizarArquivoDaTarefa("TASK-BG-052", pastas)).toBe(join(concluidas, "2026-10-05--22h16--TASK-BG-052.json"));
      expect(localizarArquivoDaTarefa("TASK-BG-999", pastas)).toBeNull();
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });
});

describe("TASK-CHORE-048: dever de ponderar tudo no nucleo", () => {
  const ler = (caminho: string) => readFileSync(join(process.cwd(), caminho), "utf8");

  it("C048-1: o nucleo traz o dever de ponderar e nao traz mais o dever de contrariar", () => {
    const nucleo = ler(".mentor/nucleo.md");
    expect(nucleo).toContain("8. **O dever de ponderar tudo.**");
    expect(nucleo).not.toContain("O dever de contrariar");
    const principio = nucleo.slice(nucleo.indexOf("8. **O dever de ponderar tudo.**"), nucleo.indexOf("## 4 ·")).replace(/\s+/g, " ");
    for (const trecho of [
      "inclusive ordens curtas, diretas, aparentemente simples ou mudanças de direção",
      "*este problema tem nome? Existe biblioteca ou ferramenta consolidada? Por que não estamos usando?*",
      "objetivos, restrições explícitas e decisões informadas devem ser respeitados",
      "distinguindo evidência, hipótese e preferência",
      "sua exposição é proporcional ao risco e não cria novo portão",
      "Não reabra decisão informada sem nova evidência ou mudança material",
    ]) {
      expect(principio).toContain(trecho);
    }
  });

  it("C048-2: o §2 trata pedido curto como hipotese a avaliar", () => {
    const nucleo = ler(".mentor/nucleo.md");
    expect(nucleo).toContain("Solução sugerida pelo humano, longa ou curta, é hipótese a avaliar antes de planejar ou agir. Pedido curto não dispensa esse crivo.");
    expect(nucleo).toContain("nova evidência ou mudança material exige apresentar a objeção antes de prosseguir");
    expect(nucleo).not.toContain("Solução sugerida pelo humano é hipótese, não especificação;");
  });

  it("C048-3: AGENTS.md e os textos normativos do mentor sem o nome antigo", () => {
    expect(ler("AGENTS.md")).toContain("8. **O dever de ponderar tudo.**");
    expect(ler("AGENTS.md")).not.toContain("O dever de contrariar");
    expect(ler(".mentor/processos/tarefa.md")).toContain("sem exercer o dever de ponderar");
    const busca = spawnSync("git", ["grep", "-n", "dever de contrariar", "--", ".mentor/*.md", ".mentor/**/*.md", ".mentor/tetos.json"], { encoding: "utf8" });
    expect(busca.stdout).toBe("");
  });
});

describe("TASK-CHORE-049: posse da vaga de execucao fora dos arquivos versionados", () => {
  const ambienteGit = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
  const g = (cwd: string, ...args: string[]) => {
    const r = spawnSync("git", args, { cwd, encoding: "utf8", env: ambienteGit });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout;
  };
  const tarefa = (raiz: string, id: string, estado: string) => writeFileSync(join(raiz, "docs-mentor", "tarefas", "abertas", `${id}.json`), JSON.stringify({ id, estado }));
  const commitar = (raiz: string, msg: string) => {
    g(raiz, "add", "-A");
    g(raiz, "commit", "-q", "-m", msg);
  };

  /** Repositorio com docs-mentor minimo; devolve a pasta principal e um criador de worktrees. */
  function repositorio(versionamento: Record<string, unknown> = {}) {
    const base = mkdtempSync(join(tmpdir(), "chore-049-"));
    const principal = join(base, "principal");
    mkdirSync(join(principal, "docs-mentor", "tarefas", "abertas"), { recursive: true });
    writeFileSync(join(principal, "docs-mentor", "contexto.json"), JSON.stringify({ limites: { em_execucao: 1, ciclo_tarefas: 12 }, versionamento }));
    writeFileSync(join(principal, "docs-mentor", "tarefas", "abertas", ".gitkeep"), "");
    g(principal, "init", "-q", "-b", "main");
    commitar(principal, "inicio");
    const worktree = (nome: string, ramo: string, de = "main") => {
      const caminho = join(base, nome);
      g(principal, "worktree", "add", "-q", caminho, "-b", ramo, de);
      return caminho;
    };
    return { base, principal, worktree, limpar: () => rmSync(base, { recursive: true, force: true }) };
  }

  const global1 = { limite: 1, porWorktree: false, operacao: "iniciar" as const };
  const porWorktree1 = { limite: 1, porWorktree: true, operacao: "iniciar" as const };

  it("C049-1: pausar libera a vaga para outro worktree que herdou A em-execucao", () => {
    const r = repositorio();
    try {
      tarefa(r.principal, "TASK-A", "aberta");
      tarefa(r.principal, "TASK-B", "aberta");
      commitar(r.principal, "tarefas");
      migrar(r.principal);
      const wtA = r.worktree("wt-a", "task/TASK-A");
      reservar(wtA, "TASK-A", global1);
      tarefa(wtA, "TASK-A", "em-execucao");
      commitar(wtA, "iniciar A");
      g(r.principal, "merge", "-q", "--ff-only", "task/TASK-A");
      const wtB = r.worktree("wt-b", "task/TASK-B");
      expect(readFileSync(join(wtB, "docs-mentor/tarefas/abertas/TASK-A.json"), "utf8")).toContain("em-execucao");

      expect(() => reservar(wtB, "TASK-B", global1)).toThrow(/limite 1/);
      tarefa(wtA, "TASK-A", "pausada");
      expect(liberar(wtA, "TASK-A")).toBe("liberada");
      expect(reservar(wtB, "TASK-B", global1).reaproveitada).toBe(false);

      const copias = diagnosticar(r.principal)!.copiasAntigas.map((c) => c.tarefa);
      expect(copias).toEqual(["TASK-A"]);
    } finally {
      r.limpar();
    }
  });

  it("C049-2: limite por worktree e disputa entre processos concorrentes", async () => {
    const r = repositorio();
    const modulo = join(process.cwd(), ".mentor", "scripts", "posse-de-execucao.ts");
    const tentar = (raiz: string, id: string, porWorktree: boolean) =>
      new Promise<string>((ok) => {
        const codigo = `import { reservar } from ${JSON.stringify(modulo)};
          try { reservar(${JSON.stringify(raiz)}, ${JSON.stringify(id)}, { limite: 1, porWorktree: ${porWorktree}, operacao: "iniciar" }); console.log("ok") }
          catch { console.log("recusa") }`;
        const p = spawn("node", ["--input-type=module", "-e", codigo], { encoding: "utf8" } as never);
        let saida = "";
        p.stdout.on("data", (d: Buffer) => {
          saida += String(d);
        });
        p.on("close", () => ok(saida.trim()));
      });
    try {
      migrar(r.principal);
      const wts = ["w1", "w2", "w3"].map((n) => r.worktree(n, `task/TASK-${n.toUpperCase()}`));

      const mesmaTarefa = await Promise.all(wts.map((w) => tentar(w, "TASK-MESMA", true)));
      expect(mesmaTarefa.filter((x) => x === "ok")).toHaveLength(1);
      for (const t of ["TASK-MESMA"]) rmSync(join(pastaDePosse(identidadeDoWorktree(r.principal)!), `${t}.json`));

      const mesmoWorktree = await Promise.all(["TASK-X", "TASK-Y", "TASK-Z"].map((t) => tentar(wts[0]!, t, true)));
      expect(mesmoWorktree.filter((x) => x === "ok")).toHaveLength(1);

      const cadaUmASua = await Promise.all(wts.slice(1).map((w, i) => tentar(w, `TASK-P${i}`, true)));
      expect(cadaUmASua).toEqual(["ok", "ok"]);
      expect(listarReservas(pastaDePosse(identidadeDoWorktree(r.principal)!))).toHaveLength(3);
    } finally {
      r.limpar();
    }
  }, 60_000);

  it("C049-3: migracao reconcilia worktrees e nao libera por ausencia", () => {
    const r = repositorio();
    try {
      expect(() => reservar(r.principal, "TASK-A", global1)).toThrow(/posse migrar/);
      const wtA = r.worktree("wt-a", "task/TASK-A");
      const wtR = r.worktree("wt-r", "task/TASK-R");
      const wtX = r.worktree("wt-x", "task/TASK-X");
      const wtY = r.worktree("wt-y", "task/TASK-Y");
      tarefa(wtA, "TASK-A", "em-execucao");
      tarefa(wtX, "TASK-A", "em-execucao");
      tarefa(wtR, "TASK-R", "pausada");
      tarefa(wtX, "TASK-R", "em-execucao");
      tarefa(wtX, "TASK-Z", "em-execucao");
      tarefa(wtY, "TASK-Z", "em-execucao");

      expect(() => migrar(r.principal)).toThrow(/TASK-Z.*--dono/);
      const pasta = pastaDePosse(identidadeDoWorktree(r.principal)!);
      expect(registroIniciado(pasta)).toBe(false);

      const resultado = migrar(r.principal, { "TASK-Z": wtY });
      expect(resultado.reservadas.map((x) => [x.tarefa, x.caminho])).toEqual([
        ["TASK-A", identidadeDoWorktree(wtA)!.caminho],
        ["TASK-Z", identidadeDoWorktree(wtY)!.caminho],
      ]);
      expect(resultado.copiasAntigas.map((c) => c.tarefa)).toEqual(["TASK-R"]);
      expect(registroIniciado(pasta)).toBe(true);
      expect(migrar(r.principal).jaIniciado).toBe(true);
    } finally {
      r.limpar();
    }
  });

  it("C049-4: reserva orfa e diagnosticada e so sai por liberacao explicita", () => {
    const r = repositorio();
    try {
      migrar(r.principal);
      const wtO = r.worktree("wt-o", "task/TASK-O");
      const wtP = r.worktree("wt-p", "task/TASK-P");
      reservar(wtO, "TASK-O", porWorktree1);
      reservar(wtP, "TASK-P", porWorktree1);
      tarefa(wtP, "TASK-P", "em-execucao");
      g(r.principal, "worktree", "remove", "--force", wtP);

      const d = diagnosticar(r.principal)!;
      expect(d.interrompidas.map((x) => x.tarefa)).toEqual(["TASK-O"]);
      expect(d.orfas.map((x) => x.tarefa)).toEqual(["TASK-P"]);

      expect(liberar(wtO, "TASK-P")).toBe("de-outro-worktree");
      expect(() => liberarManualmente(r.principal, "TASK-P", " ")).toThrow(/motivo/);
      liberarManualmente(r.principal, "TASK-P", "worktree apagado");
      const pasta = pastaDePosse(identidadeDoWorktree(r.principal)!);
      expect(listarReservas(pasta).map((x) => x.tarefa)).toEqual(["TASK-O"]);
      expect(readFileSync(join(pasta, "historico.jsonl"), "utf8")).toContain("worktree apagado");
    } finally {
      r.limpar();
    }
  });

  it("C049-5: iniciar recusa na arvore de integracao", () => {
    const r = repositorio({ worktree_por_tarefa: true });
    const antes = process.env["MENTOR_RAIZ"];
    try {
      migrar(r.principal);
      // Repositório sem remoto é bloqueado ao abrir tarefa (TASK-CHORE-070); aqui o assunto é a árvore de integração.
      g(r.base, "init", "-q", "--bare", "remoto.git");
      g(r.principal, "remote", "add", "origin", join(r.base, "remoto.git"));
      const wt = r.worktree("wt-a", "task/TASK-A");
      process.env["MENTOR_RAIZ"] = r.principal;
      expect(() => exigirVaga("TASK-A", "iniciar")).toThrow(/arvore de integracao/);
      process.env["MENTOR_RAIZ"] = wt;
      expect(() => exigirVaga("TASK-A", "iniciar")).not.toThrow();
      expect(existsSync(join(wt, "docs-mentor"))).toBe(true);
    } finally {
      if (antes === undefined) delete process.env["MENTOR_RAIZ"];
      else process.env["MENTOR_RAIZ"] = antes;
      r.limpar();
    }
  });
});

describe("TASK-CHORE-050: revisao de task, comando e pacote", () => {
  const ambienteGit = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
  const g = (cwd: string, ...args: string[]) => {
    const r = spawnSync("git", args, { cwd, encoding: "utf8", env: ambienteGit });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const escrever = (raiz: string, caminho: string, texto: string) => {
    mkdirSync(join(raiz, caminho, ".."), { recursive: true });
    writeFileSync(join(raiz, caminho), texto);
  };

  /** Repositorio com um commit base; devolve a raiz e o hash. */
  function repositorio(arquivos: Record<string, string>) {
    const raiz = mkdtempSync(join(tmpdir(), "chore-050-"));
    for (const [caminho, texto] of Object.entries(arquivos)) escrever(raiz, caminho, texto);
    g(raiz, "init", "-q", "-b", "main");
    g(raiz, "add", "-A");
    g(raiz, "commit", "-q", "-m", "base");
    return { raiz, base: g(raiz, "rev-parse", "HEAD"), limpar: () => rmSync(raiz, { recursive: true, force: true }) };
  }

  const skills = Object.fromEntries(["revisao", "ui-design", "test-design", "data-modeling"].map((n) => [`.mentor/skills/${n}/SKILL.md`, `# ${n}\n`]));
  const ferramenta = (nome: string, padrao: string | null, sinais: Ferramenta["sinais"], dispensa: string | null = null): Ferramenta => ({
    nome,
    papel: null,
    versao: null,
    padrao,
    dispensa_motivo: dispensa,
    adotada_em: null,
    adr: null,
    sinais,
  });
  const ferramentas = [
    ferramenta("React", "docs-mentor/padroes-de-stack/react.md", { pacotes: ["react", "react-dom"], arquivos: ["**/*.tsx"] }),
    ferramenta("Tailwind", "docs-mentor/padroes-de-stack/tailwind.md", { arquivos: ["**/*.tsx", "**/*.css"] }),
    ferramenta("Leaflet", null, { pacotes: ["leaflet", "react-leaflet"] }, "uso padrao"),
    ferramenta("Vitest", null, { pacotes: ["vitest", "@testing-library/*"] }, "uso padrao"),
  ];
  const pacoteJson = JSON.stringify({ dependencies: { react: "1", leaflet: "1", axios: "1" }, devDependencies: { vitest: "1" } });

  it("C050-1: escopo do diff da tarefa num repositorio git temporario", () => {
    const r = repositorio({ "src/a.ts": "export const a = 1\n", "README.md": "x\n", "docs-mentor/notas.ts": "x\n" });
    try {
      escrever(r.raiz, "src/a.ts", "export const a = 1\nexport const b = 2\nexport const c = 3\n");
      escrever(r.raiz, "src/novo.tsx", "export const N = () => null\n");
      escrever(r.raiz, "README.md", "y\n");
      escrever(r.raiz, "docs-mentor/notas.ts", "y\n");
      escrever(r.raiz, ".claude/skills/revisao/gerado.ts", "y\n");
      const escopo = escopoDaTarefa(r.raiz, r.base);
      expect(escopo).toEqual([
        { caminho: "src/a.ts", novo: false, linhas: [[2, 3]] },
        { caminho: "src/novo.tsx", novo: true, linhas: [[1, 1]] },
      ]);
    } finally {
      r.limpar();
    }
  });

  it("C053-1: escopo da revisao ignora arquivo apagado (remocao em massa nao estoura o buffer do diff)", () => {
    const grande = "x".repeat(1024 * 1024) + "\n";
    const arquivos: Record<string, string> = { "src/a.ts": "export const a = 1\n" };
    for (let i = 0; i < 70; i++) arquivos[`saidas/relatorio-${i}.ts`] = grande;
    const r = repositorio(arquivos);
    try {
      for (let i = 0; i < 70; i++) rmSync(join(r.raiz, `saidas/relatorio-${i}.ts`));
      escrever(r.raiz, "src/a.ts", "export const a = 1\nexport const b = 2\n");
      expect(escopoDaTarefa(r.raiz, r.base)).toEqual([{ caminho: "src/a.ts", novo: false, linhas: [[2, 2]] }]);
    } finally {
      r.limpar();
    }
  }, 60_000);

  it("C065-1: escopo da revisao com diff maior que o buffer do processo (integracao de epico com saidas grandes)", () => {
    const dezLinhas = Array.from({ length: 10 }, (_, i) => `export const v${i} = ${i}`).join("\n") + "\n";
    const arquivos: Record<string, string> = { "src/a.ts": "export const a = 1\n", "src/velho.ts": dezLinhas };
    for (let i = 0; i < 70; i++) arquivos[`saidas/serie-${i}.json`] = "{}\n";
    const r = repositorio(arquivos);
    try {
      const grande = "{}\n" + `"${"x".repeat(1024 * 1024)}"\n`;
      for (let i = 0; i < 70; i++) escrever(r.raiz, `saidas/serie-${i}.json`, grande);
      escrever(r.raiz, "src/a.ts", "export const a = 1\nexport const b = 2\n");
      spawnSync("git", ["mv", "src/velho.ts", "src/novo.ts"], { cwd: r.raiz });
      escrever(r.raiz, "src/novo.ts", dezLinhas + "export const extra = 1\n");
      const escopo = escopoDaTarefa(r.raiz, r.base);
      expect(escopo).toHaveLength(72);
      expect(escopo.find((t) => t.caminho === "src/a.ts")).toEqual({ caminho: "src/a.ts", novo: false, linhas: [[2, 2]] });
      // Renomeado continua pareado com a origem: so' a linha acrescentada entra, nao o arquivo inteiro.
      expect(escopo.find((t) => t.caminho === "src/novo.ts")).toEqual({ caminho: "src/novo.ts", novo: false, linhas: [[11, 11]] });
      expect(escopo.find((t) => t.caminho === "saidas/serie-0.json")).toEqual({ caminho: "saidas/serie-0.json", novo: false, linhas: [[2, 2]] });
    } finally {
      r.limpar();
    }
  }, 60_000);

  it("C050-2: filtro de mensagens do eslint json pelas linhas adicionadas", () => {
    const raiz = "/projeto";
    const escopo = [
      { caminho: "src/a.ts", novo: false, linhas: [[10, 12]] as Array<[number, number]> },
      { caminho: ".mentor/x.ts", novo: false, linhas: [[1, 5]] as Array<[number, number]> },
    ];
    const saida = JSON.stringify([
      {
        filePath: "/projeto/src/a.ts",
        messages: [
          { ruleId: "no-console", message: "legado", line: 3 },
          { ruleId: "no-unused-vars", message: "nova", line: 11 },
        ],
      },
      { filePath: "/projeto/.mentor/x.ts", messages: [{ ruleId: null, message: "File ignored because of a matching ignore pattern." }] },
      { filePath: "/projeto/src/fora.ts", messages: [{ ruleId: "x", message: "fora do escopo", line: 1 }] },
    ]);
    expect(filtrarLintPorLinhas(saida, escopo, raiz)).toEqual({
      violacoes: [{ arquivo: "src/a.ts", linha: 11, regra: "no-unused-vars", mensagem: "nova" }],
      naoConferidos: [{ arquivo: ".mentor/x.ts", motivo: "File ignored because of a matching ignore pattern." }],
    });
  });

  it("C050-3: selecao de habilidades e padroes pelas areas e ferramentas tocadas", () => {
    const r = repositorio({ ...skills, "package.json": pacoteJson });
    try {
      const carga = (caminho: string, texto = "") => {
        escrever(r.raiz, caminho, texto);
        return selecionarCarga(r.raiz, [{ caminho, novo: true, linhas: [[1, 1]] }], { plano: undefined as never }, ferramentas, []);
      };
      const tela = carga("src/components/Mapa.tsx", 'import { useState } from "react"\n');
      expect(tela.habilidades.map((h) => h.nome)).toEqual(["revisao", "ui-design"]);
      expect(tela.padroes.map((p) => [p.nome, p.motivo])).toEqual([
        ["React", "importa react"],
        ["Tailwind", "tocou src/components/Mapa.tsx"],
      ]);
      expect(carga("src/utils/x.test.ts", 'import { it } from "vitest"\n').habilidades.map((h) => h.nome)).toEqual(["revisao", "test-design"]);
      expect(carga("src/services/routeStorage.ts").habilidades.map((h) => h.nome)).toEqual(["revisao", "data-modeling", "seguranca-privacidade"]);
      expect(carga("src/utils/math.ts").habilidades.map((h) => h.nome)).toEqual(["revisao"]);
      expect(readFileSync(join(process.cwd(), ".mentor/processos/revisao.md"), "utf8")).toContain(tabelaDasAreasDeRevisao());
    } finally {
      r.limpar();
    }
  });

  it("C050-4: habilidades do plano somadas as da area", () => {
    const r = repositorio({ ...skills, "package.json": pacoteJson, "src/Tela.tsx": "" });
    try {
      const plano = {
        habilidades: {
          execucao: [
            { nome: "ui-design", motivo: "x" },
            { nome: "test-design", motivo: "y" },
          ],
        },
      };
      const carga = selecionarCarga(r.raiz, [{ caminho: "src/Tela.tsx", novo: true, linhas: [[1, 1]] }], { plano: plano as never }, [], []);
      expect(carga.habilidades.map((h) => h.nome)).toEqual(["revisao", "ui-design", "test-design"]);
      expect(carga.habilidades.find((h) => h.nome === "ui-design")!.motivo).toBe("tocou src/Tela.tsx; declarada no plano");
      expect(carga.sugestoes).toEqual([]);
    } finally {
      r.limpar();
    }
  });

  it("C050-5: o que falta vira sugestao de criacao com o comando", () => {
    const r = repositorio({ ...skills, "package.json": pacoteJson });
    try {
      escrever(r.raiz, "src/mapa.ts", 'import L from "leaflet"\nimport axios from "axios"\nimport { x } from "./local"\nimport fs from "node:fs"\n');
      const plano = { habilidades: { execucao: [{ nome: "inexistente", motivo: "z" }] } };
      const carga = selecionarCarga(r.raiz, [{ caminho: "src/mapa.ts", novo: true, linhas: [[1, 4]] }], { plano: plano as never }, ferramentas, []);
      expect(carga.sugestoes).toEqual([
        'habilidade "inexistente" (declarada no plano) nao existe em .mentor/skills/ nem em docs-mentor/skills/: crie docs-mentor/skills/inexistente/SKILL.md',
        'ferramenta "Leaflet" (importa leaflet) sem padrao escrito (dispensa declarada: uso padrao): node mentor.mjs stack "Leaflet"',
        'pacote "axios" importado nos arquivos tocados sem ferramenta em contexto.ferramentas que o cubra: declare a ferramenta (sinais.pacotes) e escreva o padrao (node mentor.mjs stack <nome>)',
      ]);
      expect(pacotesImportados('import a from "@radix-ui/react-dialog/x"\nconst b = require("lodash/fp")\nimport "@/alias"')).toEqual(["@radix-ui/react-dialog", "lodash"]);
    } finally {
      r.limpar();
    }
  });

  it("C050-6: RNF vigentes no pacote da revisao e camada mecanica nao declarada", () => {
    const requisitos = [
      { id: "RNF-1", tipo: "RNF", enunciado: "logs", status: "pendente" },
      { id: "RNF-2", tipo: "RNF", enunciado: "velho", status: "cancelado" },
      { id: "RF-1", tipo: "RF", enunciado: "tela", status: "implementado" },
    ];
    const r = repositorio({
      "src/a.ts": "export const a = 1\n",
      "docs-mentor/contexto.json": JSON.stringify({ ferramentas: [], limites: { em_execucao: 1, ciclo_tarefas: 12 } }),
      "docs-mentor/requisitos/requisitos.json": JSON.stringify(requisitos),
      "docs-mentor/tarefas/concluidas/.gitkeep": "",
    });
    const antes = process.env["MENTOR_RAIZ"];
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      escrever(r.raiz, "docs-mentor/tarefas/abertas/TASK-X.json", JSON.stringify({ id: "TASK-X", commit_base: r.base, plano: {} }));
      escrever(r.raiz, "src/a.ts", "export const a = 1\nexport const b = 2\n");
      process.env["MENTOR_RAIZ"] = r.raiz;
      expect(selecionarCarga(r.raiz, [], {} as never, [], requisitos as Requisito[]).rnf).toEqual([{ id: "RNF-1", enunciado: "logs" }]);
      expect(revisar("TASK-X")).toBe(0);
      const saida = log.mock.calls.map((c) => String(c[0])).join("\n");
      expect(saida).toContain("Nao declarada: contexto.revisao_de_task.lint_json ausente");
      expect(saida).toContain("- RNF-1: logs");
      expect(saida).not.toContain("RNF-2");
      expect(saida).toContain("`src/a.ts`: linhas 2");
    } finally {
      log.mockRestore();
      if (antes === undefined) delete process.env["MENTOR_RAIZ"];
      else process.env["MENTOR_RAIZ"] = antes;
      r.limpar();
    }
  });
});

describe("TASK-CHORE-051: revisao de task, registro e trava do fechamento", () => {
  const ambienteGit = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
  const g = (cwd: string, ...args: string[]) => {
    const r = spawnSync("git", args, { cwd, encoding: "utf8", env: ambienteGit });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const achado = (extra: Record<string, unknown> = {}) => ({
    nivel: "recomendacao",
    arquivo: "src/a.ts",
    linha: 2,
    problema: "duplica formatTime",
    sugestao: "reusar formatTime",
    destino: "corrigir",
    ...extra,
  });

  it("C051-1: validacao do registro da revisao", () => {
    expect(problemasDoRegistro({ achados: [] })).toEqual([]);
    expect(problemasDoRegistro({ achados: [achado(), achado({ nivel: "bloqueante", linha: null })] })).toEqual([]);
    expect(problemasDoRegistro({})).toEqual(['o registro precisa de "achados" (lista, pode ser vazia)']);
    expect(problemasDoRegistro({ achados: Array.from({ length: 6 }, () => achado()) })[0]).toContain("no maximo 5");
    expect(problemasDoRegistro({ achados: [achado({ nivel: "bloqueia" })] })).toEqual(["achado 1: nivel deve ser bloqueante, recomendacao, observacao"]);
    expect(problemasDoRegistro({ achados: [achado({ problema: " " })] })).toEqual(['achado 1: "problema" vazio']);
    expect(problemasDoRegistro({ achados: [achado({ linha: "2" })] })).toEqual(['achado 1: "linha" deve ser numero ou null']);
    expect(problemasDoRegistro({ achados: [achado({ destino: "depois" })] })).toEqual(["achado 1: destino deve ser corrigir, divida, tarefa, descartar"]);
    expect(problemasDoRegistro({ achados: [achado({ destino: "descartar" })] })).toEqual(['achado 1: descartar exige "motivo"']);
    expect(problemasDoRegistro({ achados: [achado({ destino: "descartar", motivo: "fora do escopo" })] })).toEqual([]);
  });

  it("C051-2: revisao gravada presa ao codigo e estado atual, vencida, ausente e sem codigo", () => {
    const raiz = mkdtempSync(join(tmpdir(), "chore-051-"));
    try {
      mkdirSync(join(raiz, "src"));
      writeFileSync(join(raiz, "src/a.ts"), "export const a = 1\n");
      g(raiz, "init", "-q", "-b", "main");
      g(raiz, "add", "-A");
      g(raiz, "commit", "-q", "-m", "base");
      const base = g(raiz, "rev-parse", "HEAD");
      const ctx = { ferramentas: [] } as unknown as Contexto;
      mkdirSync(join(raiz, "docs-mentor"));
      const caminho = join(raiz, "docs-mentor", "TASK-X.json");
      const tarefa = { id: "TASK-X", commit_base: base, plano: {} } as unknown as Tarefa;
      writeFileSync(caminho, JSON.stringify(tarefa));

      expect(estadoDaRevisao(raiz, tarefa).situacao).toBe("sem-codigo");
      writeFileSync(join(raiz, "src/a.ts"), "export const a = 1\nexport const b = 2\n");
      expect(estadoDaRevisao(raiz, tarefa).situacao).toBe("ausente");

      expect(() => registrarRevisao(raiz, tarefa, ctx, [], { achados: [achado({ nivel: "x" })] }, caminho)).toThrow(/nao registrada/);
      const revisao = registrarRevisao(
        raiz,
        tarefa,
        ctx,
        [],
        {
          escopo_examinado: "src/a.ts inteiro",
          achados: [achado({ nivel: "bloqueante" }), achado({ destino: "divida" })],
        },
        caminho
      );
      const gravada = JSON.parse(readFileSync(caminho, "utf8")) as Tarefa;
      expect(gravada.revisao_de_task!.digest_do_codigo).toBe(revisao.digest_do_codigo);
      expect(gravada.revisao_de_task!.arquivos).toEqual(["src/a.ts"]);
      expect(gravada.revisao_de_task!.linhas_adicionadas).toBe(1);
      expect(gravada.revisao_de_task!.mecanica.declarada).toBe(false);

      const atual = estadoDaRevisao(raiz, gravada);
      expect(atual.situacao).toBe("atual");
      expect(atual.bloqueantes.map((b) => b.nivel)).toEqual(["bloqueante"]);

      writeFileSync(join(raiz, "src/a.ts"), "export const a = 1\nexport const b = 3\n");
      expect(estadoDaRevisao(raiz, gravada)).toEqual({ situacao: "vencida", bloqueantes: [] });
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("C051-3: trava do finalizar por perfil", () => {
    const bloqueante = { ...achado({ nivel: "bloqueante" }) } as never;
    expect(faltasDaRevisao("TASK-X", { situacao: "ausente", bloqueantes: [] }, "enxuto")).toEqual({
      impedimentos: [],
      avisos: ["revisao de task ausente: rode node mentor.mjs task revisar TASK-X e registre com --registrar"],
    });
    expect(faltasDaRevisao("TASK-X", { situacao: "vencida", bloqueantes: [] }, "estrito").impedimentos[0]).toContain("vencida");
    expect(faltasDaRevisao("TASK-X", { situacao: "atual", bloqueantes: [bloqueante] }, "enxuto").impedimentos).toEqual([
      "achado bloqueante da revisao a corrigir, e o codigo continua o revisado: src/a.ts:2 duplica formatTime",
    ]);
    expect(faltasDaRevisao("TASK-X", { situacao: "sem-codigo", bloqueantes: [] }, "estrito")).toEqual({ impedimentos: [], avisos: [] });
    const fonte = readFileSync(join(process.cwd(), ".mentor/scripts/cmd-tarefa.ts"), "utf8");
    expect(fonte).toContain("faltasDaRevisao(id, estadoDaRevisao(c.raiz, tarefa), politica.perfil)");
  });

  it("C051-4: RNF com sinais so aparece quando a tarefa toca a area dele", () => {
    const raiz = mkdtempSync(join(tmpdir(), "chore-051-"));
    try {
      const requisitos = [
        { id: "RNF-A", tipo: "RNF", enunciado: "logs", status: "pendente" },
        { id: "RNF-B", tipo: "RNF", enunciado: "billing", status: "pendente" },
        { id: "RNF-C", tipo: "RNF", enunciado: "rota rapida", status: "pendente" },
      ] as Requisito[];
      const sinais = { "RNF-B": { arquivos: ["**/*billing*"] }, "RNF-C": { arquivos: ["src/utils/routing/**"] } };
      const tocado = (caminho: string) => selecionarCarga(raiz, [{ caminho, novo: true, linhas: [[1, 1]] }], { plano: undefined as never }, [], requisitos, sinais).rnf;
      expect(tocado("src/pages/Tela.tsx")).toEqual([{ id: "RNF-A", enunciado: "logs" }]);
      expect(tocado("src/utils/routing/aStar.ts")).toEqual([
        { id: "RNF-A", enunciado: "logs" },
        { id: "RNF-C", enunciado: "rota rapida", motivo: "tocou src/utils/routing/aStar.ts" },
      ]);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("C051-5: inventario agrupado por pasta, so os nomes", () => {
    expect(inventarioAgrupado(["src/components/ui/button.tsx", "src/components/ui/card.tsx", "src/hooks/useTheme.ts", "raiz.ts"])).toEqual([
      "- ./: raiz",
      "- src/components/ui/: button, card",
      "- src/hooks/: useTheme",
    ]);
  });
});

describe("TASK-CHORE-052: rascunhos organizados por tipo", () => {
  it("C052-1: anotar grava na pasta do tipo", () => {
    const raiz = mkdtempSync(join(tmpdir(), "chore-052-"));
    const antes = process.env["MENTOR_RAIZ"];
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      mkdirSync(join(raiz, "docs-mentor", "tarefas", "abertas"), { recursive: true });
      writeFileSync(join(raiz, "docs-mentor", "contexto.json"), JSON.stringify({ limites: { em_execucao: 1, ciclo_tarefas: 12 } }));
      process.env["MENTOR_RAIZ"] = raiz;
      anotar("Medir o tempo da malha", "projeto", "analises");
      anotar("Ideia solta", "projeto");
      expect(() => anotar("x", "projeto", "pesquisas")).toThrow(/--tipo "pesquisas" nao existe. Use: analises, planejamentos, ideias/);
      const listar = (pasta: string) => spawnSync("ls", [join(raiz, "docs-mentor", "rascunhos", pasta)], { encoding: "utf8" }).stdout.trim();
      expect(listar("analises")).toMatch(/^\d{4}-\d{2}-\d{2}--medir-o-tempo-da-malha\.md$/);
      expect(listar("ideias")).toMatch(/^\d{4}-\d{2}-\d{2}--ideia-solta\.md$/);
    } finally {
      log.mockRestore();
      if (antes === undefined) delete process.env["MENTOR_RAIZ"];
      else process.env["MENTOR_RAIZ"] = antes;
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("C052-4: anotar recusa tipo antes de avisar, e so avisa com posse viva neste worktree", () => {
    const raiz = mkdtempSync(join(tmpdir(), "chore-052-"));
    const antes = process.env["MENTOR_RAIZ"];
    const ambiente = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
    const g = (...args: string[]) => spawnSync("git", args, { cwd: raiz, encoding: "utf8", env: ambiente });
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      mkdirSync(join(raiz, "docs-mentor", "tarefas", "abertas"), { recursive: true });
      writeFileSync(join(raiz, "docs-mentor", "contexto.json"), JSON.stringify({ limites: { em_execucao: 1, ciclo_tarefas: 12 } }));
      writeFileSync(join(raiz, "docs-mentor", "tarefas", "abertas", ".gitkeep"), "");
      g("init", "-q", "-b", "main");
      g("add", "-A");
      g("commit", "-q", "-m", "base");
      g("checkout", "-q", "-b", "task/x");
      migrar(raiz);
      writeFileSync(join(raiz, "docs-mentor", "tarefas", "abertas", "TASK-V.json"), JSON.stringify({ id: "TASK-V", estado: "em-execucao" }));
      process.env["MENTOR_RAIZ"] = raiz;

      expect(() => anotar("x", "projeto", "pesquisas")).toThrow(/nao existe/);
      anotar("copia velha", "projeto", "ideias");
      expect(aviso).not.toHaveBeenCalled();

      reservar(raiz, "TASK-V", { limite: 1, porWorktree: true, operacao: "iniciar" });
      anotar("com posse", "projeto", "ideias");
      expect(aviso).toHaveBeenCalledTimes(1);
      expect(String(aviso.mock.calls[0]![0])).toContain("Aviso de planejamento");
    } finally {
      aviso.mockRestore();
      log.mockRestore();
      if (antes === undefined) delete process.env["MENTOR_RAIZ"];
      else process.env["MENTOR_RAIZ"] = antes;
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("C052-2: doctor avisa rascunho fora da estrutura", () => {
    const pasta = mkdtempSync(join(tmpdir(), "chore-052-"));
    try {
      writeFileSync(join(pasta, "LEIA-ME.md"), "");
      writeFileSync(join(pasta, "solto.md"), "");
      mkdirSync(join(pasta, "analises"));
      mkdirSync(join(pasta, "velho"));
      expect(rascunhosForaDaEstrutura(pasta)).toEqual(["solto.md", "velho/"]);
      const doctor = readFileSync(join(process.cwd(), ".mentor/scripts/cmd-doctor.ts"), "utf8");
      expect(doctor).toContain("rascunhosForaDaEstrutura(`${caminhos().docs}/rascunhos`)");
    } finally {
      rmSync(pasta, { recursive: true, force: true });
    }
  });

  it("C052-3: raiz de rascunhos organizada e sem referencia a caminho antigo", () => {
    const pastas = new Set<string>(PASTAS_DE_RASCUNHO.map((p) => p.pasta));
    const rastreados = spawnSync("git", ["ls-files", "docs-mentor/rascunhos"], { encoding: "utf8" }).stdout.split("\n").filter(Boolean);
    const fora = rastreados.map((p) => p.slice("docs-mentor/rascunhos/".length)).filter((p) => (p.includes("/") ? !pastas.has(p.split("/")[0]!) : p !== "LEIA-ME.md"));
    expect(fora).toEqual([]);
    const antigos = [
      "2026-09-01-causa-erro-carregamento-malha-viaria.md",
      "2026-09-01-malha-viaria-paga.md",
      "2026-09-07--analise-raciocinio-entregador-ancora-vs-ml.md",
      "2026-09-11--experimento-forca-vehiclestopisdefault-false.md",
      "2026-09-14--ferramentas-app-mobile-roteirizacao.md",
      "2026-09-19--relatorio-metodologia-comparativo-spike-003.md",
      "2026-10-01--fatores-diferencas-motores-e-configuracoes-valhalla.md",
      "2026-09-13--plano-enxuto-motor-de-rotas.md",
      "2026-09-13--ui-investigacao-do-tracado-do-roteiro.md",
      "2026-09-14--base-final-motor-e-app-mobile.md",
      "2026-09-19--planejamento-laboratorio-roteirizacao",
      "2026-09-22--agrupamento-formulas-laboratorio",
      "2026-10-04--epico-de-ui-do-laboratorio-mutirao-com-c.md",
      "2026-10-05--bg-049-importacao-unica-e-enderecos-visiveis.md",
      "2026-10-06--bg-058-pino-na-rua-errada.md",
      "2026-10-06--multirao-de-ui.md",
      "2026-10-06--revisao-de-task.md",
      "2026-09-08--melhorias-de-ui-e-ergonomia-do-painel-e-.md",
      "2026-10-02--roteirizacao-manual-por-gestos.md",
      "2026-10-02--desenho-por-gestos-e-sensacao-de-jogo.md",
      "regra-parada-do-veiculo-sem-busca-de-vagas.md",
      "2026-09-14--design-das-telas-do-app.md",
      "2026-09-01--gate-de-testes-declarado-como-npm-run-te.md",
      "2026-09-09--disciplina-de-escopo-e-rastreabilidade-n.md",
      "2026-09-15--plano-de-reestruturacao-do-mentor.md",
      "mentor-v5-revisado.md",
      "mentor-v5-implementacao",
      "auditoria-incremental-do-mentor.md",
      "roteiro-real-ipanema-56.json",
    ];
    const busca = spawnSync("git", ["grep", "-n", "-F", ...antigos.flatMap((a) => ["-e", `rascunhos/${a}`]), "--", ".", ":!docs-mentor/melhorias-do-pacote.test.ts"], { encoding: "utf8" });
    expect(busca.stdout).toBe("");
  });
});

describe("TASK-CHORE-056: analise de lacunas de habilidades", () => {
  const ler = (caminho: string) => readFileSync(join(process.cwd(), caminho), "utf8");
  const normalizar = (texto: string) =>
    texto
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLocaleLowerCase("pt-BR");

  it("C056-1: planejamento mapeia competências para skills, padrões/processos ou lacunas", () => {
    const processo = ler(".mentor/processos/planejamento.md");
    const skill = ler(".mentor/skills/planejamento/SKILL.md");
    const secao = processo.slice(processo.indexOf("## 3. Descoberta Obrigatória e Mérito Técnico"), processo.indexOf("## 4. Classificação Multidimensional"));

    for (const texto of [
      "Inventário e cobertura de habilidades",
      "skill existente",
      "padrão de stack",
      "processo",
      "cobertura suficiente",
      "lacuna",
      "plano.habilidades",
      "plano.reuso",
      "recorrência",
      "gatilho",
      "manutenção",
    ]) {
      expect(normalizar(secao)).toContain(normalizar(texto));
    }
    expect(normalizar(skill)).toContain("analise a cobertura de competencias");
    expect(normalizar(skill)).toContain("skill existente, padrao de stack, processo");
    expect(normalizar(skill)).toContain("duravel");
    expect(normalizar(skill)).toContain("gatilho");
    expect(normalizar(skill)).toContain("manutencao");
  });

  it("C056-2: revisão só aponta lacuna pertinente e recomenda destino sem criar skill", () => {
    const skill = ler(".mentor/skills/revisao/SKILL.md");
    const modoLeve = skill.slice(skill.indexOf("## Modo leve: revisão de task"));

    expect(normalizar(modoLeve)).toContain("competencia ou padrao ausente so e achado quando a mudanca exige aquela cobertura");
    expect(normalizar(modoLeve)).toContain("indique o que a ausencia impediu de conferir");
    expect(normalizar(modoLeve)).toContain("sugira o destino: adaptar uma skill, criar uma skill, registrar padrao de stack ou aceitar a ausencia com motivo");
    expect(normalizar(modoLeve)).toContain("nao crie nem altere a skill durante a revisao");
    expect(normalizar(modoLeve)).toContain("ausencia fora da area tocada nao e achado");
  });

  it("C056-3: fontes, cópias geradas e registro de patch permanecem ligados ao caso", () => {
    const indiceAgents = JSON.parse(ler(".agents/skills/.mentor-skills.json")) as { copias: Record<string, { fonte: string; hash: string }> };
    const indiceClaude = JSON.parse(ler(".claude/skills/.mentor-skills.json")) as { copias: Record<string, { fonte: string; hash: string }> };
    for (const nome of ["planejamento", "revisao"]) {
      const fonte = ler(`.mentor/skills/${nome}/SKILL.md`);
      expect(ler(`.agents/skills/${nome}/SKILL.md`)).toBe(fonte);
      expect(ler(`.claude/skills/${nome}/SKILL.md`)).toBe(fonte);
      expect(indiceAgents.copias[nome]).toEqual(indiceClaude.copias[nome]);
      expect(indiceAgents.copias[nome]?.fonte).toBe(`.mentor/skills/${nome}`);
      expect(indiceAgents.copias[nome]?.hash).toMatch(/^[a-f0-9]{64}$/);
    }

    const patches = JSON.parse(ler("docs-mentor/patches-do-pacote.json")) as { patches: Array<{ arquivo: string; tarefa_ref: string; evidencia_teste: string | null }> };
    for (const arquivo of ["skills/planejamento/SKILL.md", "processos/planejamento.md", "skills/revisao/SKILL.md", "processos/tarefa.md"]) {
      expect(patches.patches).toContainEqual(expect.objectContaining({ arquivo, evidencia_teste: expect.stringContaining("C056") }));
      // Uma entrada por arquivo: tarefa posterior que o altera assume a entrada e carrega a evidencia desta.
      expect(patches.patches.some((p) => p.arquivo === arquivo && (p.tarefa_ref === "TASK-CHORE-056" || Boolean(p.evidencia_teste?.includes("TASK-CHORE-056 C"))))).toBe(true);
    }

    const registro = ler("docs-mentor/melhorias-do-pacote.md");
    expect(registro).toContain("### Análise de lacunas de habilidades no planejamento (TASK-CHORE-056)");
    expect(registro).toContain("em 08/10/26, ao revisar o escopo do projeto, suas tarefas e ferramentas");
    expect(registro).toContain("C056-1 a C056-4");
  });

  it("C056-4: esforço conta arquivos mantidos e divisão depende de entregas independentes", () => {
    const processo = normalizar(ler(".mentor/processos/tarefa.md"));
    const faixas = [...processo.matchAll(/^\|\s*\*\*(p|m|g|xg)\*\*\s*\|\s*(\d+)\s*(?:-|a)\s*(\d+)/gm)].map(([, nivel, minimo, maximo]) => ({ nivel, minimo: Number(minimo), maximo: Number(maximo) }));

    expect(faixas).toEqual([
      { nivel: "p", minimo: 1, maximo: 2 },
      { nivel: "m", minimo: 3, maximo: 5 },
      { nivel: "g", minimo: 6, maximo: 11 },
    ]);
    expect(processo).toContain("**xg** | 12 ou mais arquivos mantidos manualmente");
    expect(processo).toContain("arquivos gerados (como copias e indices) e registros atualizados automaticamente nao aumentam essa contagem");
    expect(processo).toContain("continuam declarados em plano.muda, entram na revisao do diff");
    expect(processo).toContain("**xg exige reavaliar a divisao antes de executar.**");
    expect(processo).toContain("divida quando houver entregas ou validacoes que possam ser concluidas separadamente");
    expect(processo).toContain("se a mudanca for coesa e inseparavel, mantenha-a numa tarefa e justifique a decisao e a validacao conjunta no plano");
  });
});

describe("TASK-CHORE-057: cobertura de persistencia local, algoritmos e contratos", () => {
  const ler = (caminho: string) => readFileSync(join(process.cwd(), caminho), "utf8");
  const normalizar = (texto: string) =>
    texto
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLocaleLowerCase("pt-BR");

  it("C057-1: distingue persistencia local-first de persistencia relacional", () => {
    const skill = normalizar(ler(".mentor/skills/data-modeling/SKILL.md"));
    const localFirst = skill.slice(skill.indexOf("## 4. persistencia local-first"));

    expect(skill).toContain("## 1. principios de modelagem de banco");
    expect(skill).toContain("## 2. o padrao expand and contract");
    expect(localFirst).toContain("quando o sistema depende de persistencia local no navegador");
    expect(localFirst).toContain("durabilidade");
    expect(localFirst).toContain("volume");
    expect(localFirst).toContain("concorrencia");
    expect(localFirst).toContain("indexeddb");
    expect(localFirst).toContain("preferencias");
    expect(localFirst).toContain("transacao");
    expect(localFirst).toContain("recuperacao");
    expect(localFirst).not.toContain("use indexeddb para todos os dados");
    expect(localFirst).not.toContain("toda aplicacao deve persistir no navegador");
  });

  it("C057-2: orienta testes algoritmicos por propriedades e casos discriminatorios", () => {
    const skill = normalizar(ler(".mentor/skills/test-design/SKILL.md"));
    const algoritmos = skill.slice(skill.indexOf("## 8. testes de algoritmos"));

    expect(algoritmos).toContain("invariantes");
    expect(algoritmos).toContain("limites do dominio");
    expect(algoritmos).toContain("empates");
    expect(algoritmos).toContain("inalcancaveis");
    expect(algoritmos).toContain("oraculo independente");
    expect(algoritmos).toContain("busca exaustiva de referencia");
    expect(algoritmos).toContain("deterministic");
    expect(algoritmos).toContain("so quando geracao, shrinking ou cobertura combinatoria justificarem a dependencia");
    expect(algoritmos).not.toContain("sempre use fast-check");
  });

  it("C057-3: escolhe contratos pela fronteira real sem pressupor backend", () => {
    const skill = normalizar(ler(".mentor/skills/contratos-de-api/SKILL.md"));
    const fronteiras = skill.slice(skill.indexOf("## 6. contratos em fronteiras internas"));

    expect(skill).toContain("api design-first");
    expect(skill).toContain("openapi");
    expect(fronteiras).toContain("ui");
    expect(fronteiras).toContain("dominio");
    expect(fronteiras).toContain("persistencia");
    expect(fronteiras).toContain("worker");
    expect(fronteiras).toContain("importacao/exportacao");
    expect(fronteiras).toContain("validacao em tempo de execucao");
    expect(fronteiras).toContain("projeto sem backend nao precisa adicionar essas ferramentas");
    expect(fronteiras).not.toContain("todo contrato deve usar zod");
  });

  it("C057-4: mantém cópias, patches e registro local ligados às fontes", () => {
    const nomes = ["data-modeling", "test-design", "contratos-de-api"];
    const indiceAgents = JSON.parse(ler(".agents/skills/.mentor-skills.json")) as { copias: Record<string, { fonte: string; hash: string }> };
    const indiceClaude = JSON.parse(ler(".claude/skills/.mentor-skills.json")) as { copias: Record<string, { fonte: string; hash: string }> };

    for (const nome of nomes) {
      const fonte = ler(`.mentor/skills/${nome}/SKILL.md`);
      expect(ler(`.agents/skills/${nome}/SKILL.md`)).toBe(fonte);
      expect(ler(`.claude/skills/${nome}/SKILL.md`)).toBe(fonte);
      expect(indiceAgents.copias[nome]).toEqual(indiceClaude.copias[nome]);
      expect(indiceAgents.copias[nome]?.fonte).toBe(`.mentor/skills/${nome}`);
      expect(indiceAgents.copias[nome]?.hash).toMatch(/^[a-f0-9]{64}$/);
    }

    const patches = JSON.parse(ler("docs-mentor/patches-do-pacote.json")) as { patches: Array<{ arquivo: string; tarefa_ref: string; evidencia_teste: string | null }> };
    for (const nome of nomes) {
      expect(patches.patches).toContainEqual(
        expect.objectContaining({
          arquivo: `skills/${nome}/SKILL.md`,
          tarefa_ref: "TASK-CHORE-057",
          evidencia_teste: expect.stringContaining("C057"),
        })
      );
    }

    const registro = ler("docs-mentor/melhorias-do-pacote.md");
    expect(registro).toContain("### Habilidades gerais para persistência local, algoritmos e contratos (TASK-CHORE-057)");
    expect(patches.patches).toContainEqual(
      expect.objectContaining({
        arquivo: "scripts/cobertura-incremental.ts",
        tarefa_ref: "TASK-CHORE-057",
        evidencia_teste: expect.stringContaining("C057-5"),
      })
    );
    expect(registro).toContain("C057-1 a C057-5");
  });

  it("C057-5: reconhece cópias geradas somente com fonte canônica correspondente", () => {
    const fonte = ".mentor/skills/data-modeling/SKILL.md";
    const escopoDeSkillGerada = [
      fonte,
      ".agents/skills/data-modeling/SKILL.md",
      ".claude/skills/data-modeling/SKILL.md",
      ".agents/skills/.mentor-skills.json",
      ".claude/skills/.mentor-skills.json",
      "docs-mentor/melhorias-do-pacote.md",
      "docs-mentor/melhorias-do-pacote.test.ts",
    ];

    expect(escopoExclusivoDoMentor(escopoDeSkillGerada)).toBe(true);
    expect(escopoExclusivoDoMentor([fonte, ".agents/skills/test-design/SKILL.md"])).toBe(false);
    expect(escopoExclusivoDoMentor([".mentor/processos/tarefa.md", ".agents/skills/.mentor-skills.json"])).toBe(false);
    expect(escopoExclusivoDoMentor([...escopoDeSkillGerada, "src/App.tsx"])).toBe(false);
    expect(escopoExclusivoDoMentor([fonte, ".agents/README.md"])).toBe(false);
  });
});

describe("TASK-CHORE-058: skills gerais de segurança, privacidade e observabilidade", () => {
  const ler = (caminho: string) => readFileSync(join(process.cwd(), caminho), "utf8");

  it("C058-1: seleciona skills por sinais fortes e não confunde nomes parecidos", () => {
    const carregar = (caminho: string) => selecionarCarga(process.cwd(), [{ caminho, novo: true, linhas: [[1, 1]] }], { plano: undefined as never }, [], []);
    const nomes = (caminho: string) => carregar(caminho).habilidades.map((h) => h.nome);

    expect(nomes("src/services/manifestStorage.ts")).toContain("seguranca-privacidade");
    expect(nomes("src/services/authenticateUser.ts")).toContain("seguranca-privacidade");
    expect(nomes("src/services/graphDiagnostics.ts")).toContain("observabilidade-logs");
    expect(nomes("src/telemetry/routeMetrics.ts")).toContain("observabilidade-logs");
    expect(nomes("src/components/CatalogTable.tsx")).not.toEqual(expect.arrayContaining(["seguranca-privacidade", "observabilidade-logs"]));
    expect(nomes("src/components/RouteTable.tsx")).not.toEqual(expect.arrayContaining(["seguranca-privacidade", "observabilidade-logs"]));
  });

  it("C058-2: fontes, cópias geradas, tabela e registro da correção permanecem ligados", () => {
    const indiceAgents = JSON.parse(ler(".agents/skills/.mentor-skills.json")) as { copias: Record<string, { fonte: string; hash: string }> };
    const indiceClaude = JSON.parse(ler(".claude/skills/.mentor-skills.json")) as { copias: Record<string, { fonte: string; hash: string }> };
    const patches = JSON.parse(ler("docs-mentor/patches-do-pacote.json")) as { patches: Array<{ arquivo: string; tarefa_ref: string; evidencia_teste: string | null }> };

    for (const nome of ["seguranca-privacidade", "observabilidade-logs"]) {
      const fonte = ler(`.mentor/skills/${nome}/SKILL.md`);
      expect(fonte).toContain(`name: ${nome}`);
      expect(fonte).toMatch(/description: .*\b(quando|use|analisar|investigar|revisar)\b/i);
      expect(ler(`.agents/skills/${nome}/SKILL.md`)).toBe(fonte);
      expect(ler(`.claude/skills/${nome}/SKILL.md`)).toBe(fonte);
      expect(indiceAgents.copias[nome]).toEqual(indiceClaude.copias[nome]);
      expect(indiceAgents.copias[nome]?.fonte).toBe(`.mentor/skills/${nome}`);
      expect(indiceAgents.copias[nome]?.hash).toMatch(/^[a-f0-9]{64}$/);
      expect(tabelaDasAreasDeRevisao()).toContain(`| \`${nome}\` |`);
    }
    expect(ler(".mentor/processos/revisao.md")).toContain(tabelaDasAreasDeRevisao());
    expect(ler("docs-mentor/melhorias-do-pacote.md")).toContain("TASK-CHORE-058");
    // Registrar a CHORE-058 não pode apagar o histórico de quem mexeu antes nestes arquivos.
    expect(patches.patches.find((p) => p.arquivo === "scripts/cmd-plano.ts")?.evidencia_teste).toContain("TASK-CHORE-044");
    expect(patches.patches.find((p) => p.arquivo === "scripts/cmd-tarefa.ts")?.evidencia_teste).toContain("TASK-RF-091");

    for (const arquivo of ["skills/seguranca-privacidade/SKILL.md", "skills/observabilidade-logs/SKILL.md", "scripts/revisao-incremental.ts"]) {
      // Uma entrada por arquivo: tarefa posterior que o altera assume a entrada e carrega a evidencia desta.
      const assumida = (p: { arquivo: string; tarefa_ref: string; evidencia_teste: string | null }) =>
        p.arquivo === arquivo && Boolean(p.evidencia_teste?.includes("C058")) && (p.tarefa_ref === "TASK-CHORE-058" || Boolean(p.evidencia_teste?.includes("TASK-CHORE-058 C")));
      expect(patches.patches.some(assumida)).toBe(true);
    }
  });
});

describe("TASK-CHORE-059: skills de rota e forma das habilidades declaradas", () => {
  const ler = (caminho: string) => readFileSync(join(process.cwd(), caminho), "utf8");

  it("C059-1: skills novas têm descrição de ativação e cópias/índices sincronizados", () => {
    const indiceAgents = JSON.parse(ler(".agents/skills/.mentor-skills.json")) as { copias: Record<string, { fonte: string; hash: string }> };
    const indiceClaude = JSON.parse(ler(".claude/skills/.mentor-skills.json")) as { copias: Record<string, { fonte: string; hash: string }> };

    for (const nome of ["roteirizacao-geoespacial", "avaliacao-algoritmos-de-rota"]) {
      // Movidas para o projeto na TASK-CHORE-060: citam modulos deste projeto.
      const fonte = ler("docs-mentor/skills/" + nome + "/SKILL.md");
      expect(fonte).toContain("name: " + nome);
      expect(fonte).toMatch(/description: .*\b(quando|use|mudan[cç]as|avaliar|revisar)\b/i);
      expect(ler(".agents/skills/" + nome + "/SKILL.md")).toBe(fonte);
      expect(ler(".claude/skills/" + nome + "/SKILL.md")).toBe(fonte);
      expect(indiceAgents.copias[nome]).toEqual(indiceClaude.copias[nome]);
      expect(indiceAgents.copias[nome]?.fonte).toBe("docs-mentor/skills/" + nome);
      expect(indiceAgents.copias[nome]?.hash).toMatch(/^[a-f0-9]{64}$/);
    }
  });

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

  it("C059-3: forma canônica passa e strings recebem seção/índice em validação local e referenciada", () => {
    const canonico = {
      versao: 2,
      habilidades: {
        planejamento: [{ nome: "planejamento", motivo: "necessária para a tarefa", origem: ".mentor/skills/planejamento/SKILL.md" }],
        execucao: [{ nome: "test-design", motivo: "cobrir a regressão", origem: ".mentor/skills/test-design/SKILL.md" }],
      },
    } as unknown as Partial<Plano>;
    expect(problemasDeFormaDoPlano(canonico, false)).toEqual([]);
    expect(validarReferenciasDoContrato(canonico, {} as never)).toEqual([]);

    const legado = {
      versao: 2,
      habilidades: { planejamento: ["planejamento"], execucao: ["test-design"] },
    } as unknown as Partial<Plano>;
    const esperados = [
      'habilidades.planejamento[0]: use { "nome": "...", "motivo": "...", "origem": "..." }, não string',
      'habilidades.execucao[0]: use { "nome": "...", "motivo": "...", "origem": "..." }, não string',
    ];
    expect(problemasDeFormaDoPlano(legado, false)).toEqual(esperados);
    expect(validarReferenciasDoContrato(legado, {} as never)).toEqual(esperados);

    const origemInvalida = {
      versao: 2,
      habilidades: { execucao: [{ nome: "test-design", motivo: "cobrir a regressão", origem: 42 }] },
    } as unknown as Partial<Plano>;
    const problemaDeOrigem = ["habilidades.execucao[0].origem precisa ser uma string quando preenchida"];
    expect(problemasDeFormaDoPlano(origemInvalida, false)).toEqual(problemaDeOrigem);
    expect(validarReferenciasDoContrato(origemInvalida, {} as never)).toEqual(problemaDeOrigem);
  });

  it("C059-4: leitura legada carrega o nome string sem undefined", () => {
    const carga = selecionarCarga(process.cwd(), [], { plano: { habilidades: { execucao: ["test-design"] } } as never }, [], []);

    expect(carga.habilidades.map((h) => h.nome)).toEqual(["revisao", "test-design"]);
    expect(carga.habilidades.find((h) => h.nome === "test-design")).toMatchObject({
      nome: "test-design",
      caminho: ".mentor/skills/test-design/SKILL.md",
      motivo: "declarada no plano",
    });
    expect(carga.habilidades.map((h) => h.nome)).not.toContain("undefined");
    expect(carga.sugestoes).toEqual([]);
  });

  it("C059-5: verificar preserva o histórico e a correção tem registro e patch", () => {
    const res = mentor("verificar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("APROVADO");

    const registro = ler("docs-mentor/melhorias-do-pacote.md");
    expect(registro).toContain("TASK-CHORE-059");
    expect(registro).toContain("habilidade `undefined`");

    const patches = JSON.parse(ler("docs-mentor/patches-do-pacote.json")) as { patches: Array<{ arquivo: string; tarefa_ref: string; evidencia_teste: string | null }> };
    // As duas skills de rota sairam do pacote na TASK-CHORE-060.
    for (const arquivo of ["processos/revisao.md", "scripts/revisao-incremental.ts", "scripts/cmd-plano.ts", "scripts/cmd-tarefa.ts", "scripts/cmd-revisar.ts"]) {
      expect(patches.patches).toContainEqual(expect.objectContaining({ arquivo, evidencia_teste: expect.stringContaining("C059") }));
      // Uma entrada por arquivo: tarefa posterior que o altera assume a entrada e carrega a evidencia desta.
      expect(patches.patches.some((p) => p.arquivo === arquivo && (p.tarefa_ref === "TASK-CHORE-059" || Boolean(p.evidencia_teste?.includes("TASK-CHORE-059 C"))))).toBe(true);
    }
    for (const arquivo of ["processos/revisao.md", "scripts/revisao-incremental.ts", "scripts/cmd-revisar.ts"]) {
      expect(patches.patches).toContainEqual(expect.objectContaining({ arquivo, tarefa_ref: expect.stringMatching(/TASK-CHORE-059|TASK-CHORE-060/) }));
    }
    expect(patches.patches.map((p) => p.arquivo)).not.toEqual(expect.arrayContaining(["skills/roteirizacao-geoespacial/SKILL.md"]));
  }, 30_000);
});

describe("TASK-CHORE-060: habilidades do projeto fora do pacote", () => {
  const ler = (caminho: string) => readFileSync(join(process.cwd(), caminho), "utf8");

  it("C060-2: habilidade do projeto entra pelos caminhos do contexto; o pacote nao conhece caminho de projeto", () => {
    const sinais = { "solvers-de-roteirizacao": { arquivos: ["__utilidades-back-office__/routing-lab/algorithms/**"] } };
    const nomes = (caminho: string, comSinais = true) =>
      selecionarCarga(process.cwd(), [{ caminho, novo: true, linhas: [[1, 1]] }], { plano: undefined as never }, [], [], {}, comSinais ? sinais : {}).habilidades;
    const carregada = nomes("__utilidades-back-office__/routing-lab/algorithms/relocate.ts").find((h) => h.nome === "solvers-de-roteirizacao");
    expect(carregada).toMatchObject({ caminho: "docs-mentor/skills/solvers-de-roteirizacao/SKILL.md", motivo: expect.stringContaining("gatilho do projeto") });
    expect(nomes("src/components/RouteTable.tsx").map((h) => h.nome)).not.toContain("solvers-de-roteirizacao");
    // Sem os sinais do projeto, nem a habilidade nova nem as de rota sao carregadas pelo pacote.
    expect(nomes("src/utils/routing/aStar.ts", false).map((h) => h.nome)).not.toEqual(expect.arrayContaining(["roteirizacao-geoespacial"]));
    expect(HABILIDADES_DE_REVISAO.some((h) => h.caminho("src/utils/routing/aStar.ts") || h.caminho("__utilidades-back-office__/routing-lab/core/runner.ts"))).toBe(false);
  });

  it("C060-3: habilidades do projeto ficam em docs-mentor/skills com copias e indice apontando para la", () => {
    const indices = [".agents", ".claude"].map((d) => JSON.parse(ler(d + "/skills/.mentor-skills.json")) as { copias: Record<string, { fonte: string }> });
    for (const nome of ["roteirizacao-geoespacial", "avaliacao-algoritmos-de-rota", "referencia-para-react", "solvers-de-roteirizacao"]) {
      expect(existsSync(join(process.cwd(), ".mentor/skills", nome))).toBe(false);
      const fonte = ler("docs-mentor/skills/" + nome + "/SKILL.md");
      expect(fonte).toContain("name: " + nome);
      for (const d of [".agents", ".claude"]) expect(ler(d + "/skills/" + nome + "/SKILL.md")).toBe(fonte);
      for (const indice of indices) expect(indice.copias[nome]?.fonte).toBe("docs-mentor/skills/" + nome);
    }
    expect(ler(".mentor/skills/ui-design/SKILL.md")).not.toContain("referencia-para-react");
  });

  it("C060-4: fonte que muda de pasta com o mesmo conteudo atualiza a origem no indice", () => {
    const raiz = mkdtempSync(join(tmpdir(), "c060-"));
    try {
      mkdirSync(join(raiz, ".mentor/skills/x"), { recursive: true });
      mkdirSync(join(raiz, "docs-mentor/skills"), { recursive: true });
      writeFileSync(join(raiz, ".mentor/skills/x/SKILL.md"), "---\nname: x\ndescription: teste\n---\n");
      sincronizarSkills(raiz);
      const indice = () => JSON.parse(readFileSync(join(raiz, ".claude/skills/.mentor-skills.json"), "utf8")) as { copias: Record<string, { fonte: string }> };
      expect(indice().copias.x?.fonte).toBe(".mentor/skills/x");
      mkdirSync(join(raiz, "docs-mentor/skills/x"), { recursive: true });
      writeFileSync(join(raiz, "docs-mentor/skills/x/SKILL.md"), readFileSync(join(raiz, ".mentor/skills/x/SKILL.md")));
      rmSync(join(raiz, ".mentor/skills/x"), { recursive: true });
      const r = sincronizarSkills(raiz) as { atualizadas: string[] };
      expect(r.atualizadas).toContain(".claude/skills/x (fonte)");
      expect(indice().copias.x?.fonte).toBe("docs-mentor/skills/x");
      expect((sincronizarSkills(raiz) as { atualizadas: string[] }).atualizadas).toEqual([]);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });
});

describe("TASK-RF-091: escopo do finalizar depois de integrar o ramo principal", () => {
  const g = (cwd: string, ...args: string[]) => {
    const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const commitar = (raiz: string, arquivo: string, texto: string) => {
    writeFileSync(join(raiz, arquivo), texto);
    g(raiz, "add", "-A");
    g(raiz, "commit", "-q", "-m", arquivo);
  };
  const diffDesde = (raiz: string, base: string) => g(raiz, "diff", "--name-only", base).split("\n").filter(Boolean);

  it("C091-1: arquivos de outra tarefa que vieram da main nao entram no escopo; na main vale o inicio", () => {
    const base = mkdtempSync(join(tmpdir(), "rf-091-"));
    try {
      const principal = join(base, "principal");
      mkdirSync(principal);
      g(principal, "init", "-q", "-b", "main");
      commitar(principal, "inicio.ts", "1\n");
      const inicio = g(principal, "rev-parse", "HEAD");
      const wt = join(base, "wt");
      g(principal, "worktree", "add", "-q", wt, "-b", "task/x", "main");
      commitar(principal, "outra-tarefa.ts", "da main\n");
      g(wt, "merge", "-q", "--ff-only", "main");
      writeFileSync(join(wt, "inicio.ts"), "da tarefa\n");

      expect(diffDesde(wt, baseDoEscopoDaTarefa(wt, inicio, "main"))).toEqual(["inicio.ts"]);
      expect(diffDesde(wt, inicio)).toEqual(["inicio.ts", "outra-tarefa.ts"]);
      expect(baseDoEscopoDaTarefa(principal, inicio, "main")).toBe(inicio);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
});

describe("TASK-CHORE-061: lembrete da revisao geral no lugar da cadencia do lote legado", () => {
  const g = (cwd: string, ...args: string[]) => {
    const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const contextoReal = () => JSON.parse(readFileSync(join(process.cwd(), "docs-mentor", "contexto.json"), "utf8"));
  const limites = { aviso_em_tarefas: 2, atraso_em_tarefas: 3, bloqueio_em_tarefas: 4 };
  const concluir = (raiz: string, id: string, quando: string) =>
    writeFileSync(join(raiz, "docs-mentor", "tarefas", "concluidas", `2026-01-01--00h00--${id}.json`), JSON.stringify({ id, estado: "concluida", concluida_em: quando }));
  const registrarRg = (raiz: string, id: string, cabecalho: string) =>
    writeFileSync(join(raiz, "docs-mentor", "arquitetura", "revisoes-gerais", `${id}.md`), `---\nid: ${id}\n${cabecalho}---\n\n# ${id}\n`);
  const projeto = async (corpo: (raiz: string, m: typeof import("../.mentor/scripts/revisao-geral.ts")) => void | Promise<void>) => {
    const raiz = mkdtempSync(join(tmpdir(), "chore-061-"));
    const antes = process.env["MENTOR_RAIZ"];
    try {
      mkdirSync(join(raiz, "docs-mentor", "tarefas", "concluidas"), { recursive: true });
      mkdirSync(join(raiz, "docs-mentor", "arquitetura", "revisoes-gerais"), { recursive: true });
      writeFileSync(join(raiz, "docs-mentor", "contexto.json"), "{}");
      g(raiz, "init", "-q", "-b", "main");
      process.env["MENTOR_RAIZ"] = raiz;
      await corpo(raiz, await import("../.mentor/scripts/revisao-geral.ts"));
    } finally {
      if (antes === undefined) delete process.env["MENTOR_RAIZ"];
      else process.env["MENTOR_RAIZ"] = antes;
      rmSync(raiz, { recursive: true, force: true });
    }
  };

  it("C061-1: conta pelo SHA examinado as tarefas concluidas depois da revisao geral", async () => {
    await projeto((raiz, m) => {
      concluir(raiz, "TASK-RF-001", "01/10/26 10:00");
      concluir(raiz, "TASK-RF-002", "02/10/26 10:00");
      g(raiz, "add", "-A");
      g(raiz, "commit", "-q", "-m", "duas concluidas");
      registrarRg(raiz, "RG-001", `data: 02/10/26\nsha: ${g(raiz, "rev-parse", "HEAD")}\n`);
      // Mesma data da RG: pela data nao contaria; pelo SHA conta, porque nao estava concluida nele.
      concluir(raiz, "TASK-RF-003", "02/10/26 18:00");
      const e = m.estadoDaRevisaoGeral({ ...contextoReal(), revisao_geral: { ultima_em: null, ultima_na_tarefa: null, ...limites } });
      expect(e.ultima?.id).toBe("RG-001");
      expect(e.base).toBe("sha");
      expect(e.desde).toBe(1);
      expect(e.estado).toBe("em-dia");
    });
  });

  it("C061-2: SHA ilegivel cai para a data do registro; sem registro, para a data do contexto, sem NaN", async () => {
    await projeto((raiz, m) => {
      concluir(raiz, "TASK-RF-001", "01/06/26 10:00");
      concluir(raiz, "TASK-RF-002", "05/10/26 10:00");
      concluir(raiz, "TASK-RF-003", "06/10/26 10:00");
      // O contexto real guardou "REV-001" num campo numerico: o lembrete nao pode depender dele.
      const ctx = { ...contextoReal(), revisao_geral: { ultima_em: "2026-06-22", ultima_na_tarefa: "REV-001", ...limites } };
      const semRegistro = m.estadoDaRevisaoGeral(ctx);
      expect(semRegistro.base).toBe("contexto");
      expect(semRegistro.desde).toBe(2);
      expect(Number.isFinite(semRegistro.desde)).toBe(true);
      expect(semRegistro.estado).toBe("aviso");
      registrarRg(raiz, "RG-001", "data: 05/10/26\nsha: deadbeefdeadbeef\n");
      const pelaData = m.estadoDaRevisaoGeral(ctx);
      expect(pelaData.base).toBe("data");
      expect(pelaData.desde).toBe(1);
    });
  });

  it("C061-3: prototipo pessoal e' lembrado mas nunca bloqueia; perfil estrito bloqueia", async () => {
    await projeto(async (raiz, m) => {
      for (let i = 1; i <= 5; i++) concluir(raiz, `TASK-RF-00${i}`, `0${i}/10/26 10:00`);
      const base = { ...contextoReal(), revisao_geral: { ultima_em: null, ultima_na_tarefa: null, ...limites } };
      const { perfilDeProcesso } = await import("../.mentor/scripts/politica-rigor.ts");
      expect(perfilDeProcesso(base)).toBe("enxuto");
      const enxuto = m.estadoDaRevisaoGeral(base);
      expect(enxuto.base).toBe("inicio");
      expect(enxuto.desde).toBe(5);
      expect(enxuto.estado).toBe("atraso");
      expect(m.lembreteDaRevisaoGeral(enxuto)).toContain("revisao geral do codigo atual da main");
      const estrito = m.estadoDaRevisaoGeral({ ...base, projeto: { ...base.projeto, classificacao: undefined } });
      expect(estrito.estado).toBe("bloqueio");
    });
  });

  it("C061-4: doctor, finalizar e vistas nao recomendam mais o lote legado por cadencia", () => {
    const ler = (caminho: string) => readFileSync(join(process.cwd(), caminho), "utf8");
    for (const arquivo of [".mentor/scripts/cmd-doctor.ts", ".mentor/scripts/cmd-tarefa.ts", ".mentor/scripts/vistas.ts"]) {
      const fonte = ler(arquivo);
      expect(fonte, arquivo).not.toMatch(/estadoDaCadencia|--lote-legado|cadencia_em_tarefas/);
      expect(fonte, arquivo).toContain("estadoDaRevisaoGeral");
    }
    expect(ler(".mentor/scripts/cmd-auditar.ts")).not.toContain("export function estadoDaCadencia");
    expect(ler(".mentor/processos/revisao-geral.md")).toMatch(/git worktree add --detach[\s\S]*RG-NNN-Axx/);
  });

  it("C061-5: achado RG-NNN-Axx resolve como origem de tarefa pelo relatorio registrado", async () => {
    await projeto(async (raiz) => {
      registrarRg(raiz, "RG-001", "data: 05/10/26\n");
      const { origemNaoResolve } = await import("../.mentor/scripts/cmd-fila.ts");
      expect(origemNaoResolve("RG-001-A02")).toBeNull();
      expect(origemNaoResolve("RG-001")).toBeNull();
      expect(origemNaoResolve("RG-009-A01")).toContain("RG-009-A01");
    });
  });
});

describe("TASK-CHORE-062: patch registrar mantem uma entrada por arquivo", () => {
  const entrada = (tarefa_ref: string, evidencia_teste: string | null, digest_local = "aaaa") => ({
    arquivo: "scripts/x.ts",
    versao_base: "0.16.0",
    digest_base: "base",
    digest_local,
    tarefa_ref,
    evidencia_teste,
  });

  it("C062-1: registrar sobre duas entradas antigas deixa uma, com a evidencia anterior no historico", async () => {
    const raiz = mkdtempSync(join(tmpdir(), "chore-062-"));
    const antes = process.env["MENTOR_RAIZ"];
    try {
      mkdirSync(join(raiz, ".mentor", "scripts"), { recursive: true });
      mkdirSync(join(raiz, "docs-mentor"), { recursive: true });
      writeFileSync(join(raiz, ".mentor", "scripts", "x.ts"), "export const x = 2\n");
      writeFileSync(join(raiz, ".mentor", "manifesto.json"), JSON.stringify({ versao: "0.16.0", arquivos: { "scripts/x.ts": "base" } }));
      writeFileSync(join(raiz, "docs-mentor", "contexto.json"), "{}");
      writeFileSync(
        join(raiz, "docs-mentor", "patches-do-pacote.json"),
        JSON.stringify({
          versao_pacote: "0.16.0",
          patches: [
            entrada("TASK-CHORE-053", null, "velho"),
            { ...entrada("TASK-CHORE-001", null), arquivo: "scripts/y.ts" },
            entrada("TASK-CHORE-059", "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-059 C059-1..C059-5"),
          ],
        })
      );
      process.env["MENTOR_RAIZ"] = raiz;
      const { registrarPatch } = await import("../.mentor/scripts/cmd-patches.ts");
      expect(registrarPatch("scripts/x.ts", { tarefa: "TASK-CHORE-099", teste: "docs-mentor/melhorias-do-pacote.test.ts > C099-1" })).toBe(0);
      const { patches } = JSON.parse(readFileSync(join(raiz, "docs-mentor", "patches-do-pacote.json"), "utf8"));
      expect(patches.map((p: { arquivo: string }) => p.arquivo)).toEqual(["scripts/x.ts", "scripts/y.ts"]);
      expect(patches[0].tarefa_ref).toBe("TASK-CHORE-099");
      expect(patches[0].evidencia_teste).toBe("docs-mentor/melhorias-do-pacote.test.ts > C099-1; antes TASK-CHORE-053; TASK-CHORE-059 C059-1..C059-5");
    } finally {
      if (antes === undefined) delete process.env["MENTOR_RAIZ"];
      else process.env["MENTOR_RAIZ"] = antes;
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("C062-2: historico acumula sem repetir, sem evidencia propria e sem citar a propria tarefa", async () => {
    const { consolidarPatch } = await import("../.mentor/scripts/cmd-patches.ts");
    const primeira = consolidarPatch([entrada("TASK-CHORE-050", "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-050")], entrada("TASK-CHORE-061", null));
    expect(primeira).toHaveLength(1);
    expect(primeira[0].evidencia_teste).toBe("antes TASK-CHORE-050");
    const segunda = consolidarPatch(primeira, entrada("TASK-CHORE-062", "C062"));
    expect(segunda[0].evidencia_teste).toBe("C062; antes TASK-CHORE-061; TASK-CHORE-050");
    const mesmaTarefa = consolidarPatch(segunda, entrada("TASK-CHORE-062", "C062-2"));
    expect(mesmaTarefa[0].evidencia_teste).toBe("C062-2; antes TASK-CHORE-061; TASK-CHORE-050");
  });

  it("C062-3: o registro do projeto tem uma entrada por arquivo e o historico das duplicatas antigas", () => {
    const { patches } = JSON.parse(readFileSync(join(process.cwd(), "docs-mentor", "patches-do-pacote.json"), "utf8")) as { patches: Array<{ arquivo: string; evidencia_teste: string | null }> };
    const arquivos = patches.map((p) => p.arquivo);
    expect(new Set(arquivos).size).toBe(arquivos.length);
    const evidencia = (arquivo: string) => patches.find((p) => p.arquivo === arquivo)?.evidencia_teste ?? "";
    expect(evidencia("scripts/cmd-plano.ts")).toContain("antes TASK-CHORE-044");
    expect(evidencia("scripts/cmd-revisar.ts")).toMatch(/; antes .*\bTASK-CHORE-053\b/);
    expect(evidencia("scripts/revisao-incremental.ts")).toMatch(/; antes .*\bTASK-CHORE-050\b/);
  });
});

describe("TASK-CHORE-068: índice de concluídas pela data real e arquivado por mês", () => {
  const encerrada = (id: string, quando: string, estado: "concluida" | "cancelada" = "concluida") =>
    ({
      id,
      tipo: "CHORE",
      titulo: `Tarefa ${id}`,
      estado,
      concluida_em: quando,
      validacao: "nao_requer",
      narrativa: null,
      fatia_de: null,
      absorvida_por: null,
      cancelamento_motivo: "teste",
    }) as unknown as Tarefa;
  const idsDaTabela = (texto: string) => [...texto.matchAll(/^\| [^|]+ \| `(TASK-[A-Z]+-\d+)`/gm)].map((m) => m[1]);

  it("C068-1: ordem pela data real, da mais nova para a mais antiga, na virada de mês e de ano", () => {
    const tarefas = [
      encerrada("TASK-CHORE-901", "30/09/26 10:08"),
      encerrada("TASK-CHORE-902", "01/10/26 19:01"),
      encerrada("TASK-CHORE-903", "31/12/26 23:59"),
      encerrada("TASK-CHORE-904", "01/01/27 00:01"),
      encerrada("TASK-CHORE-905", "01/10/26 09:00", "cancelada"),
    ];
    const { indice } = montarIndicesDeConcluidas(tarefas);
    expect(idsDaTabela(indice)).toEqual(["TASK-CHORE-904", "TASK-CHORE-903", "TASK-CHORE-902", "TASK-CHORE-905", "TASK-CHORE-901"]);
  });

  it("C068-2: o índice tem só as mais recentes e aponta os arquivos mensais, do mais novo ao mais antigo", () => {
    const tarefas = Array.from({ length: 130 }, (_, i) => encerrada(`TASK-CHORE-${String(100 + i)}`, `${String((i % 28) + 1).padStart(2, "0")}/${i < 60 ? "09" : "10"}/26 12:00`));
    const { indice, meses } = montarIndicesDeConcluidas(tarefas, 100);
    expect(idsDaTabela(indice)).toHaveLength(100);
    expect(indice).toContain("[2026-10](./0-indice-2026-10.md)");
    expect(indice.indexOf("2026-10")).toBeLessThan(indice.indexOf("2026-09"));
    expect([...meses.keys()]).toEqual(["2026-10", "2026-09"]);
  });

  it("C068-3: os arquivos mensais, juntos, têm exatamente todas as encerradas", () => {
    const tarefas = [
      encerrada("TASK-CHORE-911", "02/09/26 08:00"),
      encerrada("TASK-CHORE-912", "15/09/26 08:00", "cancelada"),
      encerrada("TASK-CHORE-913", "16/10/26 08:00"),
      { ...encerrada("TASK-CHORE-914", "16/10/26 09:00"), estado: "aberta" } as Tarefa,
    ];
    const { meses } = montarIndicesDeConcluidas(tarefas);
    const todas = [...meses.values()].flatMap(idsDaTabela).sort();
    expect(todas).toEqual(["TASK-CHORE-911", "TASK-CHORE-912", "TASK-CHORE-913"]);
    expect(idsDaTabela(meses.get("2026-09")!)).toEqual(["TASK-CHORE-912", "TASK-CHORE-911"]);
  });
});

describe("TASK-CHORE-069: finalizar integra a tarefa (worktree, main, origin)", () => {
  const sh = (cwd: string, ...args: string[]) => {
    const r = spawnSync("git", args, { cwd, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const commitar = (cwd: string, arquivo: string, texto: string, msg: string) => {
    writeFileSync(join(cwd, arquivo), texto);
    sh(cwd, "add", "-A");
    sh(cwd, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", msg);
  };
  /** Remoto falso (bare), pasta principal clonada dele e um worktree de tarefa. */
  const cenario = () => {
    const base = mkdtempSync(join(tmpdir(), "chore-069-"));
    const remoto = join(base, "remoto.git");
    sh(base, "init", "-q", "--bare", "-b", "main", remoto);
    const principal = join(base, "principal");
    sh(base, "clone", "-q", remoto, principal);
    // Identidade local (vale para o worktree): sem ela o merge depende da configuracao global, e o CI nao tem (TASK-CHORE-073).
    sh(principal, "config", "user.name", "t");
    sh(principal, "config", "user.email", "t@t");
    commitar(principal, "a.txt", "um\n", "inicio");
    sh(principal, "push", "-q", "origin", "main");
    const pasta = join(base, "wt-tarefa");
    sh(principal, "worktree", "add", "-q", pasta, "-b", "task/TASK-X", "main");
    return { base, remoto, principal, pasta, limpar: () => rmSync(base, { recursive: true, force: true }) };
  };
  const semGerados = () => {};

  it("C069-1: integração completa leva o ramo à main e à origin e apaga worktree e ramo", () => {
    const c = cenario();
    try {
      commitar(c.pasta, "b.txt", "tarefa\n", "feat(TASK-X): b");
      expect(arvoreDeIntegracao(c.pasta, "main")).toBe(c.principal);
      conferirArvoreDeIntegracao(c.principal, "main");
      trazerPrincipal(c.pasta, "main", semGerados);
      const { enviado } = integrarEEnviar(c.pasta, c.principal, "task/TASK-X", "main", { push: true, resolverGerados: semGerados });
      expect(enviado).toBe(true);
      removerWorktreeIntegrado(c.principal, c.pasta, "task/TASK-X", "main", true);
      expect(sh(c.remoto, "log", "--format=%s", "-1", "main")).toBe("feat(TASK-X): b");
      expect(existsSync(c.pasta)).toBe(false);
      expect(sh(c.principal, "branch", "--list", "task/TASK-X")).toBe("");
    } finally {
      c.limpar();
    }
  });

  it("C069-2: conflito em código desfaz o merge e nada muda", () => {
    const c = cenario();
    try {
      commitar(c.pasta, "a.txt", "da tarefa\n", "feat(TASK-X): a");
      commitar(c.principal, "a.txt", "da main\n", "outra tarefa");
      const antes = sh(c.pasta, "rev-parse", "HEAD");
      expect(() => trazerPrincipal(c.pasta, "main", semGerados)).toThrow(/a\.txt/);
      expect(sh(c.pasta, "rev-parse", "HEAD")).toBe(antes);
      expect(sh(c.pasta, "status", "--porcelain")).toBe("");
    } finally {
      c.limpar();
    }
  });

  it("C073-1: merge que nem começa (alteração local seria sobrescrita) para com a mensagem do git", () => {
    const c = cenario();
    try {
      commitar(c.principal, "a.txt", "da main\n", "outra tarefa");
      writeFileSync(join(c.pasta, "a.txt"), "editado e nao commitado\n");
      const antes = sh(c.pasta, "rev-parse", "HEAD");
      expect(() => trazerPrincipal(c.pasta, "main", semGerados)).toThrow(/não começou[\s\S]*a\.txt/);
      expect(sh(c.pasta, "rev-parse", "HEAD")).toBe(antes);
      expect(readFileSync(join(c.pasta, "a.txt"), "utf8")).toBe("editado e nao commitado\n");
    } finally {
      c.limpar();
    }
  });

  it("C069-3: pasta principal fora da main ou com alterações impede a integração", () => {
    const c = cenario();
    try {
      writeFileSync(join(c.principal, "a.txt"), "editado por outra sessão\n");
      expect(() => conferirArvoreDeIntegracao(c.principal, "main")).toThrow(/alteraç/);
      sh(c.principal, "checkout", "-q", "--", "a.txt");
      sh(c.principal, "checkout", "-q", "-b", "outro");
      expect(() => conferirArvoreDeIntegracao(c.principal, "main")).toThrow(/main/);
    } finally {
      c.limpar();
    }
  });

  it("C069-4: push recusado porque a origin andou integra de novo e envia", () => {
    const c = cenario();
    try {
      commitar(c.pasta, "b.txt", "tarefa\n", "feat(TASK-X): b");
      // Outra máquina envia antes.
      const outro = join(c.base, "outro");
      sh(c.base, "clone", "-q", c.remoto, outro);
      commitar(outro, "c.txt", "outra\n", "outra tarefa");
      sh(outro, "push", "-q", "origin", "main");
      trazerPrincipal(c.pasta, "main", semGerados);
      const { enviado } = integrarEEnviar(c.pasta, c.principal, "task/TASK-X", "main", { push: true, resolverGerados: semGerados });
      expect(enviado).toBe(true);
      const remoto = sh(c.remoto, "log", "--format=%s", "main");
      expect(remoto).toContain("feat(TASK-X): b");
      expect(remoto).toContain("outra tarefa");
    } finally {
      c.limpar();
    }
  });

  it("C069-5: encerra o processo que roda na pasta do worktree, nunca o próprio", async () => {
    const c = cenario();
    // Outro grupo de processos, como um laboratório aberto em outro terminal (TASK-CHORE-070).
    const filho = spawn("sleep", ["30"], { cwd: c.pasta, stdio: "ignore", detached: true });
    try {
      await new Promise((ok) => setTimeout(ok, 200));
      const encerrados = encerrarProcessosDaPasta(c.pasta);
      expect(encerrados).toContain(filho.pid);
      expect(encerrados).not.toContain(process.pid);
      await new Promise((ok) => setTimeout(ok, 200));
      expect(filho.exitCode !== null || filho.signalCode !== null).toBe(true);
    } finally {
      filho.kill("SIGKILL");
      c.limpar();
    }
  });

  it("C069-6: ramo que não está na main nunca é apagado", () => {
    const c = cenario();
    try {
      commitar(c.pasta, "b.txt", "tarefa\n", "feat(TASK-X): b");
      expect(() => removerWorktreeIntegrado(c.principal, c.pasta, "task/TASK-X", "main", true)).toThrow(/não está/);
      expect(existsSync(c.pasta)).toBe(true);
      expect(sh(c.principal, "branch", "--list", "task/TASK-X")).not.toBe("");
    } finally {
      c.limpar();
    }
  });

  it("C069-7: mensagem de commit precisa do tipo e do ID da tarefa", () => {
    expect(() => conferirMensagemDeCommit("TASK-CHORE-069", undefined)).toThrow(/--commit/);
    expect(() => conferirMensagemDeCommit("TASK-CHORE-069", "fecha a tarefa")).toThrow(/<tipo>\(TASK-CHORE-069\)/);
    expect(() => conferirMensagemDeCommit("TASK-CHORE-069", "feat(TASK-CHORE-070): outra")).toThrow();
    expect(() => conferirMensagemDeCommit("TASK-CHORE-069", "chore(TASK-CHORE-069): integrar no finalizar")).not.toThrow();
  });
});

describe("TASK-CHORE-070: tarefas abertas listadas ao abrir, com limites", () => {
  const sh = (cwd: string, ...args: string[]) => {
    const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const tarefaJson = (id: string, estado: string, motivo?: string) => JSON.stringify({ id, estado, titulo: id, ...(motivo ? { pausas: [{ em: "16/10/26 10:00", motivo }] } : {}) });
  const gravar = (cwd: string, rel: string, texto: string, msg: string) => {
    mkdirSync(join(cwd, rel, ".."), { recursive: true });
    writeFileSync(join(cwd, rel), texto);
    sh(cwd, "add", "-A");
    sh(cwd, "commit", "-q", "-m", msg);
  };
  const A = "docs-mentor/tarefas/abertas";
  /** Pasta principal com 3 tarefas na reserva e worktrees: A em execução, B pausada, C concluída fora da main. */
  const cenario = (comRemoto = true) => {
    const base = mkdtempSync(join(tmpdir(), "chore-070-"));
    const principal = join(base, "principal");
    mkdirSync(principal);
    sh(principal, "init", "-q", "-b", "main");
    mkdirSync(join(principal, A), { recursive: true });
    for (const id of ["TASK-BG-901", "TASK-BG-902", "TASK-BG-903", "TASK-BG-904"]) writeFileSync(join(principal, A, `${id}.json`), tarefaJson(id, "aberta"));
    sh(principal, "add", "-A");
    sh(principal, "commit", "-q", "-m", "reserva");
    if (comRemoto) {
      sh(base, "init", "-q", "--bare", "-b", "main", join(base, "remoto.git"));
      sh(principal, "remote", "add", "origin", join(base, "remoto.git"));
    }
    const wt = (id: string) => {
      const pasta = join(base, `wt-${id}`);
      sh(principal, "worktree", "add", "-q", pasta, "-b", `task/${id}`, "main");
      return pasta;
    };
    const wtA = wt("TASK-BG-901");
    gravar(wtA, `${A}/TASK-BG-901.json`, tarefaJson("TASK-BG-901", "em-execucao"), "inicia TASK-BG-901");
    const wtB = wt("TASK-BG-902");
    gravar(wtB, `${A}/TASK-BG-902.json`, tarefaJson("TASK-BG-902", "pausada", "aguardando o operador"), "pausa B");
    const wtC = wt("TASK-BG-903");
    rmSync(join(wtC, A, "TASK-BG-903.json"));
    gravar(wtC, "docs-mentor/tarefas/concluidas/2026-10-16--10h00--TASK-BG-903.json", tarefaJson("TASK-BG-903", "concluida"), "conclui C");
    return { base, principal, wtA, wtB, wtC, wt, limpar: () => rmSync(base, { recursive: true, force: true }) };
  };
  const limites = { emExecucaoNoRepositorio: 3, pausadasNoRepositorio: 3, emExecucaoPorWorktree: 1, pausadasPorWorktree: 1 };

  it("C070-1: a lista mostra em execução, pausada com motivo e concluída fora da main, cada uma no seu ramo", () => {
    const c = cenario();
    try {
      const p = lerPanorama(c.principal, "main");
      const por = Object.fromEntries(p.abertas.map((t) => [t.id, t]));
      expect(por["TASK-BG-901"]).toMatchObject({ situacao: "em-execucao", ramo: "task/TASK-BG-901", worktree: c.wtA });
      expect(por["TASK-BG-902"]).toMatchObject({ situacao: "pausada", motivo: "aguardando o operador", worktree: c.wtB });
      expect(por["TASK-BG-903"]).toMatchObject({ situacao: "concluida-fora-da-main", ramo: "task/TASK-BG-903" });
      expect(por["TASK-BG-904"]).toBeUndefined();
      const texto = textoDoPanorama(p).join("\n");
      expect(texto).toMatch(/TASK-BG-901/);
      expect(texto).toMatch(/aguardando o operador/);
    } finally {
      c.limpar();
    }
  });

  it("C070-2: concluída fora da main e posse órfã bloqueiam abrir tarefa", () => {
    const base = { abertas: [], possesOrfas: [], temRemoto: true };
    const fora = { ...base, abertas: [{ id: "TASK-BG-903", situacao: "concluida-fora-da-main" as const, ramo: "task/TASK-BG-903", worktree: null, ultimoCommit: "-", motivo: null }] };
    expect(bloqueiosParaAbrir(fora, "TASK-BG-904", "/wt-d", "iniciar", limites).join(" ")).toMatch(/TASK-BG-903/);
    expect(bloqueiosParaAbrir({ ...base, possesOrfas: ["TASK-BG-909"] }, "TASK-BG-904", "/wt-d", "iniciar", limites).join(" ")).toMatch(/TASK-BG-909/);
    expect(bloqueiosParaAbrir(base, "TASK-BG-904", "/wt-d", "iniciar", limites)).toEqual([]);
  });

  it("C070-3: limites do repositório e do worktree, sem contar a própria tarefa", () => {
    const t = (id: string, situacao: "em-execucao" | "pausada", worktree: string) => ({ id, situacao, ramo: `task/${id}`, worktree, ultimoCommit: "-", motivo: null });
    const tres = { abertas: [t("T1", "em-execucao", "/w1"), t("T2", "em-execucao", "/w2"), t("T3", "em-execucao", "/w3")], possesOrfas: [], temRemoto: true };
    expect(bloqueiosParaAbrir(tres, "T4", "/w4", "iniciar", limites).join(" ")).toMatch(/3 tarefa\(s\) em execução/);
    expect(bloqueiosParaAbrir(tres, "T3", "/w3", "retomar", limites)).toEqual([]);
    const pausadas = { abertas: [t("P1", "pausada", "/p1"), t("P2", "pausada", "/p2"), t("P3", "pausada", "/p3")], possesOrfas: [], temRemoto: true };
    expect(bloqueiosParaAbrir(pausadas, "T4", "/w4", "iniciar", limites).join(" ")).toMatch(/pausada/);
    expect(bloqueiosParaAbrir(pausadas, "P1", "/p1", "retomar", limites)).toEqual([]);
    expect(bloqueiosParaPausar(pausadas, "T4", "/w4", limites).join(" ")).toMatch(/3 tarefa\(s\) pausada/);
    const umaPausadaNoWorktree = { abertas: [t("P1", "pausada", "/w4")], possesOrfas: [], temRemoto: true };
    expect(bloqueiosParaPausar(umaPausadaNoWorktree, "T4", "/w4", limites).join(" ")).toMatch(/worktree/);
    expect(bloqueiosParaAbrir(umaPausadaNoWorktree, "T4", "/w4", "iniciar", limites)).toEqual([]);
  });

  it("C070-4: repositório sem remoto bloqueia abrir tarefa", () => {
    const c = cenario(false);
    try {
      const p = lerPanorama(c.principal, "main");
      expect(p.temRemoto).toBe(false);
      expect(bloqueiosParaAbrir({ ...p, abertas: [] }, "TASK-BG-904", "/wt-d", "iniciar", limites).join(" ")).toMatch(/remoto/);
    } finally {
      c.limpar();
    }
  });

  it("C070-5: task nova só na pasta principal", () => {
    const c = cenario();
    try {
      expect(() => exigirPastaPrincipal(c.principal, "task nova")).not.toThrow();
      expect(() => exigirPastaPrincipal(c.wtA, "task nova")).toThrow(/pasta principal/);
    } finally {
      c.limpar();
    }
  });

  it("C070-6: o grupo de processos de quem chamou é preservado; outro grupo é encerrado", async () => {
    const pasta = mkdtempSync(join(tmpdir(), "chore-070-proc-"));
    const mesmoGrupo = spawn("sleep", ["30"], { cwd: pasta, stdio: "ignore" });
    const outroGrupo = spawn("sleep", ["30"], { cwd: pasta, stdio: "ignore", detached: true });
    try {
      await new Promise((ok) => setTimeout(ok, 200));
      const encerrados = encerrarProcessosDaPasta(pasta);
      expect(encerrados).toContain(outroGrupo.pid);
      expect(encerrados).not.toContain(mesmoGrupo.pid);
    } finally {
      mesmoGrupo.kill("SIGKILL");
      outroGrupo.kill("SIGKILL");
      rmSync(pasta, { recursive: true, force: true });
    }
  });
});

describe("TASK-CHORE-071: restrições sem reconfirmação falsa e resolvidas por ADR", () => {
  const REDE = "Não usar rede real nos testes automatizados.";
  const ALTERAR = "Não alterar custo, ranking, seleção, agrupamento ou motores do produto.";
  const concluida = (id: string, restricoes: string[]) =>
    ({
      id,
      estado: "concluida",
      adrs: [],
      plano: { restricoes_reavaliadas: restricoes.map((restricao) => ({ restricao, onde_foi_escrita: "contexto", o_que_elimina_nesta_tarefa: "x", reconfirmada: true, porque: "x" })) },
    }) as unknown as Tarefa;
  const projeto = (adrs: Record<string, string>) => {
    const raiz = mkdtempSync(join(tmpdir(), "chore-071-"));
    const pasta = join(raiz, "docs-mentor", "arquitetura", "ADR");
    mkdirSync(pasta, { recursive: true });
    writeFileSync(join(raiz, "docs-mentor", "contexto.json"), "{}");
    for (const [nome, texto] of Object.entries(adrs)) writeFileSync(join(pasta, `${nome}.md`), texto);
    return { raiz, c: caminhos(raiz), limpar: () => rmSync(raiz, { recursive: true, force: true }) };
  };
  const adr013 = `# ADR-013: Testes sem rede\n\n## Restrições consolidadas\n\n- ${REDE}\n`;

  it("C071-1: o lembrete lista as vigentes perto de exigir ADR e não as já resolvidas por ADR", () => {
    const p = projeto({ "ADR-013": adr013 });
    try {
      const tarefas = [concluida("TASK-RF-1", [REDE, ALTERAR]), concluida("TASK-RF-2", [REDE, ALTERAR])];
      const texto = lembreteDeRestricoes(tarefas, p.c).join("\n");
      expect(texto).toContain(ALTERAR);
      expect(texto).not.toContain(REDE);
      expect(texto).toMatch(/2 restriç/);
      expect(adrQueResolve(p.c, REDE)).toBe("ADR-013");
      expect(adrQueResolve(p.c, ALTERAR)).toBeNull();
    } finally {
      p.limpar();
    }
  });

  const terceira = (restricao: string) =>
    ({
      id: "TASK-RF-3",
      estado: "em-execucao",
      adrs: [],
      plano: { restricoes_reavaliadas: [{ restricao, onde_foi_escrita: "contexto", o_que_elimina_nesta_tarefa: "x", reconfirmada: true, porque: "x" }] },
    }) as unknown as Tarefa;

  it("C071-2: ADR da pasta que cita a restrição libera a 3ª reconfirmação sem estar em tarefa.adrs", () => {
    const p = projeto({ "ADR-013": adr013 });
    try {
      const anteriores = [concluida("TASK-RF-1", [REDE]), concluida("TASK-RF-2", [REDE])];
      expect(validarRestricoesNoFechamento(terceira(REDE), anteriores, p.c)).toEqual([]);
    } finally {
      p.limpar();
    }
  });

  it("C071-3: sem ADR que cite a restrição, a 3ª reconfirmação continua barrada", () => {
    const p = projeto({ "ADR-013": adr013 });
    try {
      const anteriores = [concluida("TASK-RF-1", [ALTERAR]), concluida("TASK-RF-2", [ALTERAR])];
      expect(validarRestricoesNoFechamento(terceira(ALTERAR), anteriores, p.c).join(" ")).toMatch(/3a reconfirmacao/);
    } finally {
      p.limpar();
    }
  });
});
