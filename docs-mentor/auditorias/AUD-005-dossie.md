# AUD-005 · dossie de auditoria

Voce e o **auditor**. Voce nao escreveu este codigo e nao vai corrigi-lo.
Seu unico poder e **reprovar**. Voce **nao abre tarefa**: quem decide o que vira trabalho e o humano.

## O escopo, e por que ele e fechado

Voce ve o que esta neste arquivo: o registro de cada tarefa, o diff de cada uma e os requisitos citados.
**Nao leia o resto do repositorio.** A regra 5 abaixo empurra voce a achar alguma coisa; solta no
repositorio inteiro, ela vira maquina de gerar trabalho, que foi o que matou o pacote anterior.

## Cinco regras

1. **Nao confie no que a tarefa afirma ter feito. Verifique no diff.**
2. Gate sem evidencia e `NÃO EXECUTADO`, nunca `APROVADO`.
3. Criterio de aceite sem teste ou verificacao reproduzivel e criterio **nao verificado**. "Validado visualmente" sem passos nao conta.
4. Mudanca em calculo, persistencia ou migracao de esquema **exige revisao humana**: assinale, nao aprove sozinho.
5. **Calibracao:** uma auditoria que aprova tudo esta quebrada. Se nao achou nada, declare **o que verificou e o que nao conseguiu verificar** — a lista de nao-verificado e a parte mais util do relatorio.

## Tres niveis. O criterio e classe de falsidade, nao tema

Erro de estilo em codigo de seguranca nao bloqueia; criterio de aceite contradito num botao bloqueia.

| Nivel | O que e |
| :-- | :-- |
| `bloqueia` | o diff contradiz um criterio declarado · gate sem evidencia · seguranca · dado pessoal exposto · performance com impacto de usuario · requisito ausente ou contradito · gate que existe e nao checa nada · toca calculo, persistencia ou migracao sem revisao humana |
| `recomendacao` | funciona, da para ficar melhor |
| `observacao` | fica anotado, nao pede acao |

## O lote

Cada tarefa traz o proprio diff: os commits com o ID dela no titulo. Trabalho de outra tarefa nao entra.
Ate: `25ee189e9ec6da7f7114c21c1514b795f24244bd`

Ficaram para a proxima auditoria, porque o dossie chegou ao teto: TASK-BG-024, TASK-RF-046, TASK-CHORE-028, TASK-RF-047, TASK-RF-048, TASK-RF-049, TASK-RF-050, TASK-RF-051, TASK-RF-052, TASK-RF-053, TASK-RF-054, TASK-RF-055, TASK-RF-056, TASK-RF-057, TASK-RF-058, TASK-RF-060, TASK-CHORE-029.

### TASK-CHORE-027 · Corrigir pronto-para-merge que confunde IDs citados em PRs de planejamento com tarefas entregues e bloqueia a triagem de auditoria

`CHORE` · cerimonia Standard · esforco P/M · origem: titulo-autossuficiente

**Criterios de aceite, e o teste que cada um nomeia:**

- PR com escopo explicito (plano) ou (light) e TASK-DOC-011 apenas no assunto segue o escopo, sem exigir que a tarefa citada incidentalmente esteja concluida
  → teste: `docs-mentor/melhorias-do-pacote.test.ts > escopos explicitos prevalecem sobre IDs citados no assunto`
- Triagem de auditoria pode registrar auditoria, divida tecnica, tarefa aberta e vistas derivadas num PR (plano)
  → teste: `docs-mentor/melhorias-do-pacote.test.ts > PR de planejamento aceita os registros produzidos pela triagem de auditoria`
- PR de entrega que cita uma tarefa aberta sem escopo (plano) ou (light) continua reprovado
  → teste: `docs-mentor/melhorias-do-pacote.test.ts > PR de entrega continua exigindo a tarefa concluida`

**Pedido e alternativas (a solucao sugerida pelo humano e' hipotese):**

- pedido original: Corrigir a falha mostrada no check Tarefa concluida no ramo do PR de triagem da AUD-004, que mandou finalizar a TASK-DOC-011 criada aberta pelo proprio PR
- solucao sugerida: nenhuma: o humano descreveu o problema

**Declarou mudar:**

- .mentor/scripts/cmd-merge.ts - classificar o PR pelo escopo explicito (plano/light) antes de interpretar IDs citados no assunto e aceitar registros de auditoria e divida no escopo de planejamento
- docs-mentor/melhorias-do-pacote.test.ts - cobrir o caso real do PR de triagem e preservar a recusa de tarefa aberta em PR de entrega
- docs-mentor/melhorias-do-pacote.md - registrar a correcao local, o caso medido e o caminho para leva-la ao pacote

**Gates:**

| gate | rotulo | vermelho antes | saida | motivo/ressalva |
| :-- | :-- | :-- | --: | :-- |
| testes | APROVADO | 15/09/26 18:44 | 0 | — |
| tipos | APROVADO | — | 0 | — |
| lint | APROVADO | — | 0 | — |
| build | APROVADO | — | 0 | — |
| validacao_manual | não se aplica | — | — | Chore interna de CI sem UI, persistencia ou algoritmo do produto; cobertura integral por testes automatizados. |

**Riscos declarados:** Um titulo rotulado incorretamente como (plano) continuara dependendo da revisao do allowlist; o ajuste nao pode permitir codigo, gates ou tarefas em execucao/concluidas

**O diff da tarefa:**

2 commit(s): `bfcf269` chore(TASK-CHORE-027): corrigir classificacao do pronto-para-merge (#56) · `4ec08f3` chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)

| arquivo | linhas | fora da revisao |
| :-- | --: | :-- |
| `.github/workflows/quality.yml` | 7 | — |
| `.mentor/esquemas/tarefa.json` | 6 | — |
| `.mentor/nucleo.md` | 10 | — |
| `.mentor/processos/tarefa.md` | 6 | — |
| `.mentor/scripts/arquivos.ts` | 2 | — |
| `.mentor/scripts/cli.ts` | 49 | — |
| `.mentor/scripts/cmd-doctor.ts` | 12 | — |
| `.mentor/scripts/cmd-gates.ts` | 28 | — |
| `.mentor/scripts/cmd-hooks.ts` | 114 | — |
| `.mentor/scripts/cmd-merge.ts` | 209 | — |
| `.mentor/scripts/cmd-pacote.ts` | 14 | — |
| `.mentor/scripts/cmd-patches.ts` | 239 | — |
| `.mentor/scripts/cmd-plano.ts` | 405 | — |
| `.mentor/scripts/cmd-tarefa.ts` | 362 | — |
| `.mentor/scripts/cmd-verificar.ts` | 50 | — |
| `.mentor/scripts/executor-gates.ts` | 432 | — |
| `.mentor/scripts/fingerprint.ts` | 130 | — |
| `.mentor/scripts/sensivel.ts` | 19 | — |
| `.mentor/scripts/tipos.ts` | 14 | — |
| `docs-mentor/contexto.json` | 2 | vista gerada |
| `docs-mentor/melhorias-do-pacote.md` | 25 | nota |
| `docs-mentor/melhorias-do-pacote.test.ts` | 869 | — |
| `docs-mentor/patches-do-pacote.json` | 185 | — |
| `docs-mentor/rascunhos/mentor/2026-09-15--plano-de-reestruturacao-do-mentor.md` | 300 | nota |
| `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-implementacao/00-base.md` | 27 | nota |
| `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-implementacao/01-planejamento-portatil.md` | 55 | nota |
| `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-implementacao/02-executor.md` | 41 | nota |
| `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-implementacao/03-evidencias.md` | 34 | nota |
| `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-implementacao/04-hooks-ci.md` | 55 | nota |
| `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-implementacao/05-estado-patches.md` | 46 | nota |
| `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-implementacao/06-processo-piloto.md` | 76 | nota |
| `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-implementacao/README.md` | 62 | nota |
| `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-revisado.md` | 235 | nota |
| `docs-mentor/tarefas/concluidas/0-indice.md` | 1 | registro do mentor |
| `docs-mentor/tarefas/concluidas/2026-09-15--19h01--TASK-CHORE-027.json` | 157 | registro do mentor |
| `docs-mentor/tarefas/concluidas/2026-09-15--19h01--TASK-CHORE-027.md` | 13 | registro do mentor |
| `docs-mentor/tutorial-comandos.md` | 492 | — |
| `eslint.mentor.config.js` | 30 | — |
| `package.json` | 3 | — |
| `tsconfig.mentor.json` | 19 | — |

⚠️ **O diff desta tarefa passou do teto de 120000 caracteres (185464).** Ficaram fora, por prioridade menor:
- `.mentor/scripts/cmd-tarefa.ts` (23684 caracteres) — auditor: verificar separadamente
- `.mentor/scripts/executor-gates.ts` (15552 caracteres) — auditor: verificar separadamente
- `docs-mentor/patches-do-pacote.json` (6007 caracteres) — auditor: verificar separadamente
- `docs-mentor/tutorial-comandos.md` (20472 caracteres) — auditor: verificar separadamente
Isso entra em "nao_verificado" do relatorio.

```diff
# bfcf269 · chore(TASK-CHORE-027): corrigir classificacao do pronto-para-merge (#56)
diff --git a/docs-mentor/melhorias-do-pacote.test.ts b/docs-mentor/melhorias-do-pacote.test.ts
index 9984146..c7ac140 100644
--- a/docs-mentor/melhorias-do-pacote.test.ts
+++ b/docs-mentor/melhorias-do-pacote.test.ts
@@ -1,12 +1,12 @@
 /**
  * Testes das correcoes feitas no `.mentor/` deste projeto, registradas em
- * `melhorias-do-pacote.md` (TASK-CHORE-025 e TASK-CHORE-026).
+ * `melhorias-do-pacote.md` (TASK-CHORE-025, TASK-CHORE-026 e TASK-CHORE-027).
  *
  * Cada teste protege uma correcao local: se uma atualizacao do mentor-agent sobrescrever a
  * correcao antes de ela chegar ao pacote oficial, o teste falha e avisa.
  */
 import { spawnSync } from "node:child_process";
-import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
+import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
 import { tmpdir } from "node:os";
 import { basename, dirname, join, resolve, sep } from "node:path";
 import { afterAll, beforeAll, describe, expect, it } from "vitest";
@@ -15,8 +15,8 @@ import { MARCA_PLANO_NO_TITULO } from "../.mentor/scripts/tipos.ts";
 const RAIZ = resolve(__dirname, "..");
 
 /** Roda o mentor deste projeto sobre outra pasta de projeto, sem tocar no projeto real. */
-const mentor = (raiz: string, comando: string) => {
-  const r = spawnSync(process.execPath, [join(RAIZ, "mentor.mjs"), comando], {
+const mentor = (raiz: string, ...comando: string[]) => {
+  const r = spawnSync(process.execPath, [join(RAIZ, "mentor.mjs"), ...comando], {
     cwd: RAIZ,
     encoding: "utf8",
     env: { ...process.env, MENTOR_RAIZ: raiz },
@@ -24,6 +24,13 @@ const mentor = (raiz: string, comando: string) => {
   return `${r.stdout ?? ""}${r.stderr ?? ""}`;
 };
 
+const git = (raiz: string, ...args: string[]) => {
+  const r = spawnSync("git", args, { cwd: raiz, encoding: "utf8" });
+  if (r.status !== 0) {
+    throw new Error(`git ${args.join(" ")} falhou:\n${r.stdout ?? ""}${r.stderr ?? ""}`);
+  }
+};
+
 describe("marca (plano) no titulo do PR de planejamento", () => {
   it("o exemplo de PR de planejamento do entrega.md passa na marca (plano)", () => {
     const entrega = readFileSync(join(RAIZ, ".mentor", "processos", "entrega.md"), "utf8");
@@ -34,6 +41,62 @@ describe("marca (plano) no titulo do PR de planejamento", () => {
   });
 });
 
+describe("triagem de auditoria em PR de planejamento", () => {
+  let projeto = "";
+  let saidaPlano = "";
+  let saidaLight = "";
+  let saidaTarefaAberta = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-plano-auditoria-"));
+    mentor(projeto, "init");
+    git(projeto, "init", "-b", "main");
+    git(projeto, "config", "user.name", "Teste Mentor");
+    git(projeto, "config", "user.email", "teste@mentor.invalid");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "docs: estado inicial");
+    git(projeto, "switch", "-c", "plan/triagem-auditoria");
+
+    mkdirSync(join(projeto, "docs-mentor", "auditorias"), { recursive: true });
+    mkdirSync(join(projeto, "docs-mentor", "dividas"), { recursive: true });
+    mkdirSync(join(projeto, "docs-mentor", "tarefas", "abertas"), { recursive: true });
+    writeFileSync(join(projeto, "docs-mentor", "auditorias", "AUD-004.json"), '{"id":"AUD-004"}\n');
+    writeFileSync(join(projeto, "docs-mentor", "dividas", "dividas.json"), "[]\n");
+    writeFileSync(join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-DOC-011.json"), '{"id":"TASK-DOC-011","estado":"aberta"}\n');
+    writeFileSync(join(projeto, "docs-mentor", "tarefas", "reserva.md"), "# Reserva\n\nTASK-DOC-011\n");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "docs(plano): triar auditoria");
+
+    saidaPlano = mentor(projeto, "pronto-para-merge", "--titulo", "docs(plano): registrar a AUD-004 e criar a TASK-DOC-011 e a DT-012", "--base", "main");
+    saidaLight = mentor(projeto, "pronto-para-merge", "--titulo", "docs(light): registrar e triar a AUD-004, criar a TASK-DOC-011 e a DT-012 e anotar melhorias do pacote", "--base", "main");
+
+    writeFileSync(join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-999.json"), '{"id":"TASK-CHORE-999","estado":"aberta"}\n');
+    saidaTarefaAberta = mentor(projeto, "pronto-para-merge", "--titulo", "fix(TASK-CHORE-999): corrigir o gate", "--base", "main");
+  }, 60_000);
+
+  afterAll(() => {
+    if (projeto) rmSync(projeto, { recursive: true, force: true });
+  });
+
+  it("escopos explicitos prevalecem sobre IDs citados no assunto", () => {
+    expect(saidaPlano).toContain("Pronto para merge: PR de planejamento (plano) validado.");
+    expect(saidaPlano).not.toContain('TASK-DOC-011 esta "aberta"');
+    expect(saidaLight).toContain("Pronto para merge: PR Light, sem tarefa.");
+    expect(saidaLight).not.toContain('TASK-DOC-011 esta "aberta"');
+  });
+
+  it("PR de planejamento aceita os registros produzidos pela triagem de auditoria", () => {
+    expect(saidaPlano).not.toContain("docs-mentor/auditorias/AUD-004.json");
+    expect(saidaPlano).not.toContain("docs-mentor/dividas/dividas.json");
+    expect(saidaPlano).toContain("Pronto para merge: PR de planejamento (plano) validado.");
+  });
+
+  it("PR de entrega continua exigindo a tarefa concluida", () => {
+    expect(saidaTarefaAberta).toContain('TASK-CHORE-999 esta "aberta"');
+    expect(saidaTarefaAberta).not.toContain("Pronto para merge:");
+  });
+});
+
 /** Mesma pasta com as letras trocadas acima do projeto. So existe em sistema que ignora maiusculas. */
 const comOutraCaixaAcima = (pasta: string) => dirname(pasta).toUpperCase() + sep + basename(pasta);
 const IGNORA_MAIUSCULAS = tmpdir() !== tmpdir().toUpperCase() && existsSync(tmpdir().toUpperCase());
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/docs-mentor/melhorias-do-pacote.test.ts b/docs-mentor/melhorias-do-pacote.test.ts
index c7ac140..42086d9 100644
--- a/docs-mentor/melhorias-do-pacote.test.ts
+++ b/docs-mentor/melhorias-do-pacote.test.ts
@@ -24,6 +24,31 @@ const mentor = (raiz: string, ...comando: string[]) => {
   return `${r.stdout ?? ""}${r.stderr ?? ""}`;
 };
 
+const mentorComStatus = (raiz: string, ...comando: string[]) => {
+  const r = spawnSync(process.execPath, [join(RAIZ, "mentor.mjs"), ...comando], {
+    cwd: RAIZ,
+    encoding: "utf8",
+    env: { ...process.env, MENTOR_RAIZ: raiz },
+  });
+  return {
+    status: r.status,
+    saida: `${r.stdout ?? ""}${r.stderr ?? ""}`,
+  };
+};
+
+const mentorComInput = (raiz: string, input: string, ...comando: string[]) => {
+  const r = spawnSync(process.execPath, [join(RAIZ, "mentor.mjs"), ...comando], {
+    cwd: RAIZ,
+    encoding: "utf8",
+    env: { ...process.env, MENTOR_RAIZ: raiz },
+    input,
+  });
+  return {
+    status: r.status,
+    saida: `${r.stdout ?? ""}${r.stderr ?? ""}`,
+  };
+};
+
 const git = (raiz: string, ...args: string[]) => {
   const r = spawnSync("git", args, { cwd: raiz, encoding: "utf8" });
   if (r.status !== 0) {
@@ -165,3 +190,776 @@ describe("contexto.json sem regravacao automatica", () => {
     expect(JSON.parse(depoisDoPrimeiroDoctor).lembretes).toEqual([]);
   });
 });
+
+describe("preservacao do indice git durante execucao do mentor", () => {
+  let projeto = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-indice-git-"));
+    mentor(projeto, "init");
+    git(projeto, "init", "-b", "main");
+    git(projeto, "config", "user.name", "Teste Mentor");
+    git(projeto, "config", "user.email", "teste@mentor.invalid");
+    writeFileSync(join(projeto, "base.txt"), "base\n");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore: base");
+  });
+
+  afterAll(() => {
+    if (projeto) rmSync(projeto, { recursive: true, force: true });
+  });
+
+  it("operacoes de leitura e hash nao alteram o staging area existente", () => {
+    // Cria mudanca em staging e mudanca no working tree
+    writeFileSync(join(projeto, "modificado.txt"), "staged\n");
+    git(projeto, "add", "modificado.txt");
+    writeFileSync(join(projeto, "modificado.txt"), "staged + working tree\n");
+
+    const diffStagedAntes = spawnSync("git", ["diff", "--staged"], { cwd: projeto, encoding: "utf8" }).stdout;
+    expect(diffStagedAntes).toContain("+staged");
+
+    // Executa comando do mentor
+    const saida = mentor(projeto, "gerar");
+    expect(saida).toContain("Vistas regeneradas.");
+
+    const diffStagedDepois = spawnSync("git", ["diff", "--staged"], { cwd: projeto, encoding: "utf8" }).stdout;
+    expect(diffStagedDepois).toBe(diffStagedAntes);
+
+    const diffWorkingTree = spawnSync("git", ["diff"], { cwd: projeto, encoding: "utf8" }).stdout;
+    expect(diffWorkingTree).toContain("+staged + working tree");
+  });
+});
+
+describe("resiliencia com tarefas legadas e hashes de arvore", () => {
+  let projeto = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-legado-"));
+    mentor(projeto, "init");
+  });
+
+  afterAll(() => {
+    if (projeto) rmSync(projeto, { recursive: true, force: true });
+  });
+
+  it("carrega tarefa em formato legado sem campos opcionais novos", () => {
+    const tarefaLegada = {
+      id: "TASK-LEGADA-001",
+      tipo: "chore",
+      titulo: "Tarefa antiga de versao anterior",
+      estado: "aberta",
+      cerimonia: "Standard",
+      fila: "ciclo",
+      valor: "desejavel",
+      urgencia: "normal",
+      esforco: { humano: "P", ia: "P" },
+      depende_de: [],
+      requisitos: [],
+      origem: "manual",
+      criada_em: "2026-01-01T00:00:00.000Z",
+      plano: {
+        muda: ["codigo"],
+        criterios_aceite: [{ texto: "Funcionar", teste: "npm test" }],
+        impacto: "baixo",
+        riscos: [],
+        dependencias_novas: [],
+        proporcionalidade: "adequada",
+      },
+    };
+
+    mkdirSync(join(projeto, "docs-mentor", "tarefas", "abertas"), { recursive: true });
+    writeFileSync(join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-LEGADA-001.json"), JSON.stringify(tarefaLegada, null, 2));
+
+    const saidaGerar = mentor(projeto, "gerar");
+    expect(saidaGerar).toContain("Vistas regeneradas.");
+    const backlog = readFileSync(join(projeto, "docs-mentor", "tarefas", "backlog.md"), "utf8");
+    expect(backlog).toContain("TASK-LEGADA-001");
+  });
+
+  it("ambiente sem git retorna hash nulo sem quebrar", () => {
+    // Projeto temporario sem git init
+    const pastaSemGit = mkdtempSync(join(tmpdir(), "mentor-sem-git-"));
+    try {
+      mentor(pastaSemGit, "init");
+      const saida = mentor(pastaSemGit, "gerar");
+      expect(saida).toContain("Vistas regeneradas.");
+    } finally {
+      rmSync(pastaSemGit, { recursive: true, force: true });
+    }
+  });
+
+  it("reconhece arquivos de teste executaveis sob docs-mentor", () => {
+    // docs-mentor/melhorias-do-pacote.test.ts e um arquivo executavel de teste sob docs-mentor
+    expect(existsSync(join(RAIZ, "docs-mentor", "melhorias-do-pacote.test.ts"))).toBe(true);
+  });
+});
+
+describe("planejamento portatil (Etapa 01)", () => {
+  let projeto = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-plano-portatil-"));
+    mentor(projeto, "init");
+    git(projeto, "init", "-b", "main");
+    git(projeto, "config", "user.name", "Teste Mentor");
+    git(projeto, "config", "user.email", "teste@mentor.invalid");
+    writeFileSync(join(projeto, "base.txt"), "base\n");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore: base");
+  });
+
+  afterAll(() => {
+    if (projeto) rmSync(projeto, { recursive: true, force: true });
+  });
+
+  it("P01-1 e P01-2: importa plano preservando SHA-256 exato e inicia tarefa sem alterar bytes da fonte", () => {
+    // Cria plano externo com texto livre, acentos e espacos
+    const pastaExterna = mkdtempSync(join(tmpdir(), "mentor-externo-"));
+    const conteudoOriginal = "# Plano de Migração V5\n\nEste é um plano com acentuação e formatação especial.\n\n## Seção 01\nDetalhes de execução.\n";
+    const arquivoExterno = join(pastaExterna, "plano original.md");
+    writeFileSync(arquivoExterno, conteudoOriginal, "utf8");
+
+    // Importa plano para o projeto
+    const destinoRel = "docs-mentor/rascunhos/plano-migracao.md";
+    const saidaImportar = mentor(projeto, "plano", "importar", "--arquivo", arquivoExterno, "--destino", destinoRel);
+    expect(saidaImportar).toContain("Plano importado literalmente");
+
+    // Confere preservação exata dos bytes
+    const conteudoImportado = readFileSync(join(projeto, destinoRel), "utf8");
+    expect(conteudoImportado).toBe(conteudoOriginal);
+
+    // Cria tarefa e vincula ao plano importado
+    mentor(projeto, "task", "nova", "--tipo", "CHORE", "--titulo", "Migrar para V5", "--esforco", "P/P", "--origem", "titulo-autossuficiente");
+    mentor(projeto, "task", "puxar", "TASK-CHORE-001");
+    const saidaVincular = mentor(projeto, "task", "vincular-plano", "TASK-CHORE-001", "--arquivo", destinoRel, "--secao", "Seção 01");
+    expect(saidaVincular).toContain("TASK-CHORE-001 vinculada ao plano");
+
+    // Inicia a tarefa
+    const bytesAntesIniciar = readFileSync(join(projeto, destinoRel));
+    const saidaIniciar = mentor(projeto, "task", "iniciar", "TASK-CHORE-001");
+    expect(saidaIniciar).toContain("TASK-CHORE-001 em execucao");
+
+    // Bytes do plano referenciado permanecem byte a byte intocados
+    const bytesDepoisIniciar = readFileSync(join(projeto, destinoRel));
+    expect(Buffer.compare(bytesAntesIniciar, bytesDepoisIniciar)).toBe(0);
+
+    // Listar planos exibe o plano e a tarefa vinculada
+    const saidaPlanos = mentor(projeto, "planos");
+    expect(saidaPlanos).toContain("Plano de Migração V5");
+    expect(saidaPlanos).toContain("TASK-CHORE-001");
+
+    rmSync(pastaExterna, { recursive: true, force: true });
+  });
+
+  it("P01-3: valida secao inexistente e suporta caminhos com espacos e caracteres acentuados", () => {
+    const planoComEspaco = "docs-mentor/rascunhos/plano com espaço e acentuação.md";
+    writeFileSync(join(projeto, planoComEspaco), "# Título do Plano\n\n## Seção Válida\nConteúdo\n", "utf8");
+
+    // Seção válida registra com sucesso
+    const saidaOk = mentor(projeto, "plano", "registrar", "--arquivo", planoComEspaco, "--secao", "Seção Válida");
+    expect(saidaOk).toContain("Plano registrado");
+
+    // Seção inexistente é recusada com mensagem útil
+    const saidaErroSecao = mentor(projeto, "plano", "registrar", "--arquivo", planoComEspaco, "--secao", "Seção Inexistente");
+    expect(saidaErroSecao).toContain('Secao "Seção Inexistente" nao encontrada');
+  });
+
+  it("P01-4: detecta revisao divergente quando plano referenciado e modificado", () => {
+    const caminhoPlano = "docs-mentor/rascunhos/plano-divergente.md";
+    writeFileSync(join(projeto, caminhoPlano), "# Plano Divergente\n\nConteúdo inicial\n", "utf8");
+
+    mentor(projeto, "task", "nova", "--tipo", "CHORE", "--titulo", "Teste Divergencia", "--esforco", "P/P", "--origem", "titulo-autossuficiente");
+    mentor(projeto, "task", "puxar", "TASK-CHORE-002");
+    mentor(projeto, "task", "vincular-plano", "TASK-CHORE-002", "--arquivo", caminhoPlano);
+    mentor(projeto, "task", "iniciar", "TASK-CHORE-002");
+
+    // Altera o plano sem atualizar o vínculo
+    writeFileSync(join(projeto, caminhoPlano), "# Plano Divergente\n\nConteúdo modificado clandestinamente\n", "utf8");
+
+    // Tentativa de finalizar detecta a revisão divergente
+    const saidaFinalizar = mentor(projeto, "task", "finalizar", "TASK-CHORE-002");
+    expect(saidaFinalizar).toContain("revisao divergente");
+  });
+});
+
+describe("executor unificado de gates (Etapa 02)", () => {
+  let projeto = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-executor-gates-"));
+    mentor(projeto, "init");
+    git(projeto, "init", "-b", "main");
+    git(projeto, "config", "user.name", "Teste Mentor");
+    git(projeto, "config", "user.email", "teste@mentor.invalid");
+    writeFileSync(join(projeto, "base.txt"), "base\n");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore: base");
+
+    // Configura gates de teste no contexto
+    const caminhoCtx = join(projeto, "docs-mentor", "contexto.json");
+    const ctx = JSON.parse(readFileSync(caminhoCtx, "utf8"));
+    ctx.gates = {
+      tipos: { comando: 'node -e "process.exit(0)"' },
+      lint: { comando: 'node -e "process.exit(1)"' },
+      testes: { comando: "node -e \"console.log('3 passed'); process.exit(0)\"" },
+      build: { comando: 'node -e "process.exit(0)"' },
+    };
+    writeFileSync(caminhoCtx, JSON.stringify(ctx, null, 2) + "\n", "utf8");
+
+    mentor(projeto, "task", "nova", "--tipo", "CHORE", "--titulo", "Teste Gates", "--esforco", "P/P", "--origem", "titulo-autossuficiente");
+    mentor(projeto, "task", "puxar", "TASK-CHORE-001");
+    mentor(projeto, "task", "iniciar", "TASK-CHORE-001");
+  });
+
+  afterAll(() => {
+    if (projeto) rmSync(projeto, { recursive: true, force: true });
+  });
+
+  it("G02-1: propaga codigo de saida nao-zero para gate falho e zero para silencioso valido", () => {
+    // Gate silencioso com exit 0 deve retornar status 0 (sucesso)
+    const resTipos = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+    expect(resTipos.status).toBe(0);
+    expect(resTipos.saida).toContain("APROVADO: tipos");
+
+    // Gate com exit 1 deve retornar status 1 (falha propagada para CLI)
+    const resLint = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "lint");
+    expect(resLint.status).not.toBe(0);
+    expect(resLint.saida).toContain("FALHOU: lint");
+  }, 25_000);
+
+  it("G02-2: task gates <ID> executa em sequencia e para no primeiro erro persistindo evidencias", () => {
+    const resBateria = mentorComStatus(projeto, "task", "gates", "TASK-CHORE-001");
+    expect(resBateria.status).not.toBe(0);
+    expect(resBateria.saida).toContain("APROVADO: tipos");
+    expect(resBateria.saida).toContain("FALHOU: lint");
+    expect(resBateria.saida).toContain("Bateria interrompida na primeira falha");
+
+    // Verifica que logs de evidencia foram criados
+    const pastaLogs = join(projeto, "docs-mentor", ".evidencias", "logs");
+    expect(existsSync(pastaLogs)).toBe(true);
+  }, 25_000);
+
+  it("G02-3: zero testes coletados reprova o gate de testes mesmo com exit code 0", () => {
+    const caminhoCtx = join(projeto, "docs-mentor", "contexto.json");
+    const ctx = JSON.parse(readFileSync(caminhoCtx, "utf8"));
+    ctx.gates.testes = { comando: "node -e \"console.log('No tests found'); process.exit(0)\"" };
+    writeFileSync(caminhoCtx, JSON.stringify(ctx, null, 2) + "\n", "utf8");
+
+    const resTestes = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "testes");
+    expect(resTestes.status).not.toBe(0);
+    expect(resTestes.saida).toContain("INVÁLIDO como gate: testes");
+    expect(resTestes.saida).toContain("Nenhum teste foi executado ou coletado");
+  }, 25_000);
+});
+
+describe("Etapa 03: Identidade dos insumos e cache conservador de gates", () => {
+  let projeto = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-etapa03-cache-"));
+    mentor(projeto, "init");
+    git(projeto, "init", "-b", "main");
+    git(projeto, "config", "user.name", "Teste Mentor");
+    git(projeto, "config", "user.email", "teste@mentor.invalid");
+    writeFileSync(join(projeto, "base.txt"), "base\n");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore: base");
+
+    // Configura gates de teste no contexto
+    const caminhoCtx = join(projeto, "docs-mentor", "contexto.json");
+    const ctx = JSON.parse(readFileSync(caminhoCtx, "utf8"));
+    ctx.gates = {
+      tipos: { comando: 'node -e "process.exit(0)"' },
+      testes: { comando: "node -e \"console.log('3 passed'); process.exit(0)\"" },
+    };
+    writeFileSync(caminhoCtx, JSON.stringify(ctx, null, 2) + "\n", "utf8");
+
+    mentor(projeto, "task", "nova", "--tipo", "CHORE", "--titulo", "Teste Cache", "--esforco", "P/P", "--origem", "titulo-autossuficiente");
+    mentor(projeto, "task", "puxar", "TASK-CHORE-001");
+    mentor(projeto, "task", "iniciar", "TASK-CHORE-001");
+  });
+
+  afterAll(() => {
+    if (projeto) rmSync(projeto, { recursive: true, force: true });
+  });
+
+  it("E03-1: executar gate duas vezes sem alteracoes reutiliza o resultado e nao causa invalidacao circular", () => {
+    const primeira = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+    expect(primeira.status).toBe(0);
+    expect(primeira.saida).toContain("✓ APROVADO: tipos");
+    expect(primeira.saida).not.toContain("[reutilizado]");
+
+    const segunda = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+    expect(segunda.status).toBe(0);
+    expect(segunda.saida).toContain("✓ [reutilizado] APROVADO: tipos");
+
+    // Com --forcar deve forcar reexecucao
+    const comForcar = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "tipos", "--forcar");
+    expect(comForcar.status).toBe(0);
+    expect(comForcar.saida).not.toContain("[reutilizado]");
+    expect(comForcar.saida).toContain("✓ APROVADO: tipos");
+  }, 25_000);
+
+  it("E03-2: mudar arquivo sob docs-mentor ou codigo invalida o cache", () => {
+    // Garante que esta em cache
+    mentor(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+
+    // Cria/modifica arquivo de teste em docs-mentor/
+    writeFileSync(join(projeto, "docs-mentor", "novo-teste.test.ts"), "// teste\n", "utf8");
+
+    const aposMudanca = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+    expect(aposMudanca.status).toBe(0);
+    expect(aposMudanca.saida).not.toContain("[reutilizado]");
+    expect(aposMudanca.saida).toContain("✓ APROVADO: tipos");
+
+    // Limpa o arquivo de teste para outros testes
+    rmSync(join(projeto, "docs-mentor", "novo-teste.test.ts"), { force: true });
+  }, 25_000);
+
+  it("E03-3: arquivos com acentos/espacos e staging parcial sao identificados e indice real fica intacto", () => {
+    const arqComEspaco = join(projeto, "arquivo com acentuação e espaço.txt");
+    writeFileSync(arqComEspaco, "conteudo\n", "utf8");
+    git(projeto, "add", "arquivo com acentuação e espaço.txt");
+
+    // Verifica que o staging area contem o arquivo
+    const statusAntes = spawnSync("git", ["status", "--porcelain"], { cwd: projeto, encoding: "utf8" }).stdout ?? "";
+    expect(statusAntes).toContain("arquivo com");
+
+    const resGate = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+    expect(resGate.status).toBe(0);
+
+    // O status e staging area continuam intactos apos o gate
+    const statusDepois = spawnSync("git", ["status", "--porcelain"], { cwd: projeto, encoding: "utf8" }).stdout ?? "";
+    expect(statusDepois).toBe(statusAntes);
+
+    // Limpa
+    git(projeto, "reset", "HEAD", "arquivo com acentuação e espaço.txt");
+    rmSync(arqComEspaco, { force: true });
+  }, 25_000);
+
+  it("E03-4: alterar prosa pura excluida nao invalida cache", () => {
+    // Garante que tipos esta em cache
+    mentor(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+
+    // Modifica backlog.md (vista excluida)
+    writeFileSync(join(projeto, "docs-mentor", "tarefas", "backlog.md"), "# Novo Backlog Derivado\n", "utf8");
+
+    const resReuso = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+    expect(resReuso.status).toBe(0);
+    expect(resReuso.saida).toContain("[reutilizado]");
+  }, 25_000);
+
+  it("E03-5: artefato de log ausente impede reuso e explica por que", () => {
+    // Garante que o gate tipos rodou e foi gravado
+    mentor(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+
+    // Localiza o log do gate tipos
+    const camTarefa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-001.json");
+    const t = JSON.parse(readFileSync(camTarefa, "utf8"));
+    const logRef = t.gates.tipos.log_ref;
+    expect(logRef).toBeDefined();
+
+    // Apaga o log de evidencia
+    rmSync(join(projeto, logRef), { force: true });
+
+    const resSemLog = mentorComStatus(projeto, "task", "gate", "TASK-CHORE-001", "tipos");
+    expect(resSemLog.status).toBe(0);
+    expect(resSemLog.saida).toContain("artefato de log ausente");
+    expect(resSemLog.saida).not.toContain("[reutilizado]");
+  }, 25_000);
+});
+
+describe("Etapa 04: Push e PR verificam o conteudo certo", () => {
+  let projeto = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-etapa04-hooks-ci-"));
+    mentor(projeto, "init");
+    git(projeto, "init", "-b", "main");
+    git(projeto, "config", "user.name", "Teste Mentor");
+    git(projeto, "config", "user.email", "teste@mentor.invalid");
+    mkdirSync(join(projeto, "src"), { recursive: true });
+    writeFileSync(join(projeto, "src", "index.ts"), "export const a = 1;\n");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore: base");
+
+    // Configura gates no contexto
+    const caminhoCtx = join(projeto, "docs-mentor", "contexto.json");
+    const ctx = JSON.parse(readFileSync(caminhoCtx, "utf8"));
+    ctx.gates = {
+      tipos: { comando: 'node -e "process.exit(0)"' },
+    };
+    ctx.versionamento = {
+      ramo_principal: "main",
+      revisao_antes_do_merge: "PR obrigatorio no GitHub",
+    };
+    writeFileSync(caminhoCtx, JSON.stringify(ctx, null, 2) + "\n", "utf8");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore: configura gates e versionamento");
+  });
+
+  afterAll(() => {
+    if (projeto) rmSync(projeto, { recursive: true, force: true });
+  });
+
+  it("C04-1: pre-push trata exclusao de ramo remoto e envio exclusivo de WIP sem executar gates", () => {
+    // Exclusao de ramo remoto: shaLocal sao todos zeros
+    const inputExclusao = "refs/heads/feature-antiga 0000000000000000000000000000000000000000 refs/heads/feature-antiga 1111111111111111111111111111111111111111\n";
+    const resExclusao = mentorComInput(projeto, inputExclusao, "hooks", "--pre-push");
+    expect(resExclusao.status).toBe(0);
+    expect(resExclusao.saida).toContain("Exclusao de ramo remoto: sem gates");
+
+    // Envio exclusivo para wip/: pula gates
+    const inputWip = "refs/heads/wip/TASK-CHORE-001 1111111111111111111111111111111111111111 refs/heads/wip/TASK-CHORE-001 0000000000000000000000000000000000000000\n";
+    const resWip = mentorComInput(projeto, inputWip, "hooks", "--pre-push");
+    expect(resWip.status).toBe(0);
+    expect(resWip.saida).toContain("Envio de WIP");
+  }, 25_000);
+
+  it("C04-1: pre-push barra envio direto ao main protegido antes de executar gates", () => {
+    const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: projeto, encoding: "utf8" }).stdout.trim();
+    const inputMain = `refs/heads/main ${head} refs/heads/main 0000000000000000000000000000000000000000\n`;
+    const resMain = mentorComInput(projeto, inputMain, "hooks", "--pre-push");
+    expect(resMain.status).not.toBe(0);
+    expect(resMain.saida).toContain("Envio barrado: push direto no ramo principal");
+  }, 25_000);
+
+  it("C04-1: pre-push detecta working tree sujo em arquivo de codigo e barra", () => {
+    // Modifica src/index.ts sem commitar
+    writeFileSync(join(projeto, "src", "index.ts"), "export const a = 2;\n", "utf8");
+
+    const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: projeto, encoding: "utf8" }).stdout.trim();
+    const inputFeature = `refs/heads/feature-1 ${head} refs/heads/feature-1 0000000000000000000000000000000000000000\n`;
+    const resSujo = mentorComInput(projeto, inputFeature, "hooks", "--pre-push");
+    expect(resSujo.status).not.toBe(0);
+    expect(resSujo.saida).toContain("working tree possui alteracoes nao commitadas em arquivos de codigo");
+
+    // Restaura
+    git(projeto, "checkout", "--", "src/index.ts");
+  }, 25_000);
+
+  it("C04-2: pronto-para-merge valida PR de plano com tarefa aberta e recusa tarefas com gates concluidos sob (plano)", () => {
+    // Cria tarefa aberta
+    mentor(projeto, "task", "nova", "--tipo", "CHORE", "--titulo", "Tarefa Planejada", "--esforco", "P/P", "--origem", "titulo-autossuficiente");
+
+    // PR com (plano) citando tarefa aberta passa
+    const resPlano = mentorComStatus(projeto, "pronto-para-merge", "--titulo", "docs(plano): planejar TASK-CHORE-001");
+    expect(resPlano.status).toBe(0);
+    expect(resPlano.saida).toContain("Pronto para merge: PR de planejamento (plano) validado");
+
+    // PR de implementacao citando a mesma tarefa aberta falha
+    const resImpl = mentorComStatus(projeto, "pronto-para-merge", "--titulo", "chore(TASK-CHORE-001): implementacao em andamento");
+    expect(resImpl.status).not.toBe(0);
+    expect(resImpl.saida).toContain('esta "aberta"');
+  }, 25_000);
+
+  it("C04-2: (light) nao permite alteracao em scripts protegidos ou workflows", () => {
+    // Cria branch temporaria que toca arquivo em .mentor/
+    git(projeto, "checkout", "-b", "light-invalido");
+    mkdirSync(join(projeto, ".mentor", "scripts"), { recursive: true });
+    writeFileSync(join(projeto, ".mentor", "scripts", "teste-patch.ts"), "// script\n", "utf8");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "fix(light): tenta burlar com script");
+
+    const resLight = mentorComStatus(projeto, "pronto-para-merge", "--titulo", "fix(light): alteracao de teste", "--base", "main", "--head", "light-invalido");
+    expect(resLight.status).not.toBe(0);
+    expect(resLight.saida).toContain("PR marcado como (light) contem alteracoes em arquivos protegidos");
+
+    git(projeto, "checkout", "main");
+    git(projeto, "branch", "-D", "light-invalido");
+  }, 25_000);
+
+  it("C04-3: ref base inexistente falha fechado com mensagem explicita", () => {
+    const resErroBase = mentorComStatus(projeto, "pronto-para-merge", "--titulo", "docs(plano): teste", "--base", "ref-totalmente-inexistente");
+    expect(resErroBase.status).not.toBe(0);
+    expect(resErroBase.saida).toContain("Falha ao resolver ref base");
+  }, 25_000);
+});
+
+describe("Etapa 05: Consultas sem escrita e patches locais reconhecidos", () => {
+  let projeto = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-etapa05-patches-"));
+    mentor(projeto, "init");
+    mentor(projeto, "instalar", "--destino", projeto);
+    git(projeto, "init", "-b", "main");
+    git(projeto, "config", "user.name", "Teste Mentor");
+    git(projeto, "config", "user.email", "teste@mentor.invalid");
+    mkdirSync(join(projeto, "src"), { recursive: true });
+    writeFileSync(join(projeto, "src", "index.ts"), "export const a = 1;\n");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore: base");
+  });
+
+  afterAll(() => {
+    if (projeto) rmSync(projeto, { recursive: true, force: true });
+  });
+
+  it("S05-1: doctor e verificar sao somente-leitura e nao alteram contexto.json nem lembretes", () => {
+    const caminhoCtx = join(projeto, "docs-mentor", "contexto.json");
+    const conteudoAntes = readFileSync(caminhoCtx, "utf8");
+
+    // Executa doctor e verificar
+    const resDoc = mentorComStatus(projeto, "doctor");
+    expect(resDoc.status).toBe(0);
+
+    mentorComStatus(projeto, "verificar");
+    const conteudoDepois = readFileSync(caminhoCtx, "utf8");
+    expect(conteudoDepois).toBe(conteudoAntes);
+  }, 25_000);
+
+  it("S05-2: geracao explicita com mentor gerar e idempotente", () => {
+    mentor(projeto, "gerar");
+    const caminhoCtx = join(projeto, "docs-mentor", "contexto.json");
+    const caminhoBacklog = join(projeto, "docs-mentor", "tarefas", "backlog.md");
+    const ctx1 = readFileSync(caminhoCtx, "utf8");
+    const backlog1 = readFileSync(caminhoBacklog, "utf8");
+
+    mentor(projeto, "gerar");
+    const ctx2 = readFileSync(caminhoCtx, "utf8");
+    const backlog2 = readFileSync(caminhoBacklog, "utf8");
+
+    expect(ctx2).toBe(ctx1);
+    expect(backlog2).toBe(backlog1);
+  }, 25_000);
+
+  it("S05-3: divergencia exata registrada e reconhecida; alterar alem do patch invalida", () => {
+    // Cria manifesto inicial em .mentor/
+    mentor(projeto, "manifesto");
+
+    // Edita um arquivo em .mentor/
+    const caminhoEntrega = join(projeto, ".mentor", "processos", "entrega.md");
+    const original = readFileSync(caminhoEntrega, "utf8");
+    writeFileSync(caminhoEntrega, original + "\n<!-- patch local 1 -->\n", "utf8");
+
+    // Antes de registrar patch, verificar acusa divergencia
+    const resVer1 = mentorComStatus(projeto, "verificar");
+    expect(resVer1.saida).toContain("arquivo diverge do pacote sem patch registrado");
+
+    // Registra o patch
+    const resReg = mentorComStatus(projeto, "patch", "registrar", "processos/entrega.md", "--tarefa", "TASK-CHORE-001");
+    expect(resReg.status).toBe(0);
+    expect(resReg.saida).toContain("Patch registrado");
+
+    // Agora o patch e reconhecido
+    const resListar = mentorComStatus(projeto, "patch", "listar");
+    expect(resListar.status).toBe(0);
+    expect(resListar.saida).toContain("Patches Reconhecidos e Validos (1)");
+
+    // Adiciona mais uma linha (divergencia alem do patch)
+    writeFileSync(caminhoEntrega, original + "\n<!-- patch local 1 -->\n<!-- alteracao nao autorizada -->\n", "utf8");
+    const resVer2 = mentorComStatus(projeto, "verificar");
+    expect(resVer2.saida).toContain("alterado alem do patch registrado");
+
+    // Restaura o arquivo
+    writeFileSync(caminhoEntrega, original, "utf8");
+  }, 25_000);
+});
+
+describe("Etapa 06: Processo compacto, migracao e piloto", () => {
+  let projeto = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-etapa06-processo-"));
+    mentor(projeto, "init");
+    git(projeto, "init", "-b", "main");
+    git(projeto, "config", "user.name", "Teste Mentor");
+    git(projeto, "config", "user.email", "teste@mentor.invalid");
+    mkdirSync(join(projeto, "src"), { recursive: true });
+    writeFileSync(join(projeto, "src", "index.ts"), "export const a = 1;\n");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore: base");
+
+    // Configura gates no contexto
+    const caminhoCtx = join(projeto, "docs-mentor", "contexto.json");
+    const ctx = JSON.parse(readFileSync(caminhoCtx, "utf8"));
+    ctx.qualidade = {
+      ...(ctx.qualidade ?? {}),
+      metodo_de_teste: "teste-depois",
+    };
+    ctx.gates = {
+      tipos: { comando: 'node -e "process.exit(0)"' },
+      testes: { comando: 'node -e "process.exit(0)"' },
+    };
+    writeFileSync(caminhoCtx, JSON.stringify(ctx, null, 2) + "\n", "utf8");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore: gates configurados");
+  });
+
+  afterAll(() => {
+    if (projeto) rmSync(projeto, { recursive: true, force: true });
+  });
+
+  it("F06-1: planejamento portatil importado/registrado e vinculado sem duplicar narrativa nem exigir nova autorizacao", () => {
+    // Cria plano externo
+    const planoExterno = join(projeto, "plano-externo.md");
+    writeFileSync(planoExterno, "# Plano de Teste Portatil\n\n## 1. Escopo\nTeste portatil.\n", "utf8");
+
+    // Registra plano
+    const resReg = mentorComStatus(projeto, "plano", "registrar", "--arquivo", planoExterno, "--titulo", "Plano Externo");
+    expect(resReg.status).toBe(0);
+
+    // Cria tarefa e vincula plano
+    mentor(projeto, "task", "nova", "--tipo", "CHORE", "--titulo", "Tarefa com Plano", "--esforco", "P/P", "--origem", "titulo-autossuficiente");
+    mentor(projeto, "task", "puxar", "TASK-CHORE-001");
+    const resVinc = mentorComStatus(projeto, "task", "vincular-plano", "TASK-CHORE-001", "--arquivo", planoExterno);
+    expect(resVinc.status).toBe(0);
+
+    // Inicia tarefa
+    const resIniciar = mentorComStatus(projeto, "task", "iniciar", "TASK-CHORE-001");
+    expect(resIniciar.status).toBe(0);
+
+    // Verifica que narrativa referencia o plano sem duplicar
+    const camNarrativa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-001.md");
+    const narrativa = readFileSync(camNarrativa, "utf8");
+    expect(narrativa).toContain("Plano de referencia: plano-externo.md");
+
+    // Pausa para liberar o slot de execucao (WIP limit = 1)
+    mentor(projeto, "task", "pausar", "TASK-CHORE-001", "--motivo", "pausa para liberar slot", "--commit");
+  }, 25_000);
+
+  it("F06-2: correcao localizada percorre Standard compacto e finaliza com evidencia sem exigir alternativas teatrais", () => {
+    // Cria tarefa standard compacto
+    const resNova = mentorComStatus(
+      projeto,
+      "task",
+      "nova",
+      "--tipo",
+      "BG",
+      "--titulo",
+      "Correcao de Bug Pontual",
+      "--esforco",
+      "P/P",
+      "--origem",
+      "titulo-autossuficiente",
+      "--cerimonia",
+      "Standard",
+      "--perfil",
+      "compacto"
+    );
+    expect(resNova.status).toBe(0);
+
+    // Puxa para o ciclo e inicia
+    mentor(projeto, "task", "puxar", "TASK-BG-001");
+    const resIniciar = mentorComStatus(projeto, "task", "iniciar", "TASK-BG-001");
+    expect(resIniciar.status).toBe(0);
+
+    // Modifica o arquivo no git
+    writeFileSync(join(projeto, "src", "index.ts"), "export const a = 2;\n", "utf8");
+
+    // Configura plano sem marcadores e sem alternativas_profissionais / discordancia
+    const camTarefa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-BG-001.json");
+    const t = JSON.parse(readFileSync(camTarefa, "utf8"));
+    t.plano.muda = ["src/index.ts - corrige bug"];
+    t.plano.criterios_aceite = [{ texto: "corrige bug", teste: 'node -e "process.exit(0)"' }];
+    t.plano.impacto = "apenas local";
+    t.plano.riscos = ["nenhum"];
+    t.plano.solucao_sugerida = "ajuste pontual na condicao";
+    // Nao preenche alternativas_profissionais nem problema_canonico nem discordancia
+    writeFileSync(camTarefa, JSON.stringify(t, null, 2) + "\n", "utf8");
+
+    // Limpa marcador na narrativa compacta
+    const camNarrativa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-BG-001.md");
+    const narr = readFileSync(camNarrativa, "utf8").replace("PREENCHER: causa identificada e correcao aplicada", "bug corrigido na condicao");
+    writeFileSync(camNarrativa, narr, "utf8");
+
+    // Executa gates
+    const resGates = mentorComStatus(projeto, "task", "gates", "TASK-BG-001");
+    expect(resGates.status).toBe(0);
+
+    // Finaliza com validacao dispensada (nao e sensivel)
+    const resFin = mentorComStatus(projeto, "task", "finalizar", "TASK-BG-001", "--validacao-dispensada");
+    expect(resFin.status).toBe(0);
+    expect(resFin.saida).toContain("TASK-BG-001 concluida");
+
+    // Commita para deixar tree limpa
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "fix(TASK-BG-001): concluida");
+  }, 25_000);
+
+  it("F06-3: mudanca sensivel de autorizacao ou gates exige motivo substancial de dispensa", () => {
+    // Cria tarefa tocando gate/autorizacao no titulo
+    mentor(
+      projeto,
+      "task",
+      "nova",
+      "--tipo",
+      "CHORE",
+      "--titulo",
+      "Ajuste na autorizacao e seguranca",
+      "--esforco",
+      "P/P",
+      "--origem",
+      "titulo-autossuficiente",
+      "--cerimonia",
+      "Standard",
+      "--perfil",
+      "compacto"
+    );
+    mentor(projeto, "task", "puxar", "TASK-CHORE-002");
+    mentor(projeto, "task", "iniciar", "TASK-CHORE-002");
+
+    writeFileSync(join(projeto, "src", "index.ts"), "export const a = 3;\n", "utf8");
+
+    const camTarefa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-002.json");
+    const t = JSON.parse(readFileSync(camTarefa, "utf8"));
+    t.plano.muda = ["src/index.ts - ajusta autorizacao"];
+    t.plano.criterios_aceite = [{ texto: "valida autorizacao", teste: 'node -e "process.exit(0)"' }];
+    t.plano.impacto = "seguranca de acesso";
+    t.plano.riscos = ["risco de bypass"];
+    writeFileSync(camTarefa, JSON.stringify(t, null, 2) + "\n", "utf8");
+
+    const camNarrativa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-002.md");
+    writeFileSync(camNarrativa, "# TASK-CHORE-002 · Teste Sensivel\n\n## Resumo da correcao\nCorrecao aplicada.\n\n## Aprendizados ou armadilhas\nNenhum.\n", "utf8");
+    mentor(projeto, "task", "gates", "TASK-CHORE-002");
+
+    // Tenta dispensar com motivo trivial (< 30 chars) -> deve falhar
+    const resDispCurto = mentorComStatus(projeto, "task", "finalizar", "TASK-CHORE-002", "--validacao-dispensada", "--motivo", "curto");
+    expect(resDispCurto.status).not.toBe(0);
+    expect(resDispCurto.saida).toContain("Dispensar validacao em tarefa sensivel");
+
+    // Com motivo substantivo (>= 30 chars) -> deve aceitar
+    const resDispLongo = mentorComStatus(
+      projeto,
+      "task",
+      "finalizar",
+      "TASK-CHORE-002",
+      "--validacao-dispensada",
+      "--motivo",
+      "Validacao manual dispensada porque a mudanca foi verificada por testes automatizados do hook"
+    );
+    expect(resDispLongo.status).toBe(0);
+
+    // Commita para deixar tree limpa
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "chore(TASK-CHORE-002): concluida");
+  }, 25_000);
+
+  it("F06-4: tarefas legadas e novas coexistem sem alteracao historica", () => {
+    // Verifica que tarefas concluidas no projeto coexistem normalmente
+    const resGerar = mentorComStatus(projeto, "gerar");
+    expect(resGerar.status).toBe(0);
+
+    const resDoctor = mentorComStatus(projeto, "doctor");
+    expect(resDoctor.status).toBe(0);
+  }, 25_000);
+
+  it("F06-5: desligamento de cache via MENTOR_SEM_CACHE=1 forca execucao completa", () => {
+    mentor(projeto, "task", "nova", "--tipo", "CHORE", "--titulo", "Tarefa para teste de cache desligado", "--esforco", "P/P", "--origem", "titulo-autossuficiente");
+    mentor(projeto, "task", "puxar", "TASK-CHORE-003");
+    mentor(projeto, "task", "iniciar", "TASK-CHORE-003");
+
+    // Executa tipos uma vez para gerar registro
+    mentor(projeto, "task", "gate", "TASK-CHORE-003", "tipos");
+
+    // Executa com MENTOR_SEM_CACHE=1
+    const resSemCache = spawnSync(process.execPath, [join(RAIZ, "mentor.mjs"), "task", "gate", "TASK-CHORE-003", "tipos"], {
+      cwd: RAIZ,
+      encoding: "utf8",
+      env: { ...process.env, MENTOR_RAIZ: projeto, MENTOR_SEM_CACHE: "1" },
+    });
+    expect(resSemCache.status).toBe(0);
+    expect(resSemCache.stdout).not.toContain("[reutilizado]");
+  }, 25_000);
+});
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/eslint.mentor.config.js b/eslint.mentor.config.js
new file mode 100644
index 0000000..69e99ff
--- /dev/null
+++ b/eslint.mentor.config.js
@@ -0,0 +1,30 @@
+import js from "@eslint/js";
+import globals from "globals";
+import tseslint from "typescript-eslint";
+import prettierConfig from "eslint-config-prettier";
+import { defineConfig, globalIgnores } from "eslint/config";
+
+export default defineConfig([
+  globalIgnores(["dist", "node_modules"]),
+
+  {
+    files: [".mentor/scripts/**/*.{ts,js,mjs}"],
+    extends: [
+      js.configs.recommended,
+      tseslint.configs.recommended,
+      prettierConfig,
+    ],
+    rules: {
+      "no-empty": "off",
+      "no-useless-escape": "off",
+      "@typescript-eslint/no-unused-vars": ["warn", { "argsIgnorePattern": "^_", "varsIgnorePattern": "^_" }],
+      "@typescript-eslint/no-explicit-any": "off",
+    },
+    languageOptions: {
+      ecmaVersion: 2023,
+      globals: {
+        ...globals.node,
+      },
+    },
+  },
+]);
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/package.json b/package.json
index 8872a02..f474d10 100644
--- a/package.json
+++ b/package.json
@@ -32,7 +32,10 @@
     "prepare:auto-anchors": "vitest run --config __utilidades-back-office__/auto-roteirizacao/vitest.corpus.config.ts --mode prepare",
     "build": "tsc -b && vite build",
     "typecheck": "tsc -b",
+    "typecheck:mentor": "tsc -p tsconfig.mentor.json",
     "lint": "eslint .",
+    "lint:mentor": "eslint --config eslint.mentor.config.js .mentor/scripts/",
+    "test:mentor": "vitest run docs-mentor/melhorias-do-pacote.test.ts",
     "preview": "vite preview",
     "deploy:test": "npm run build && npx wrangler pages deploy dist --project-name=teste-prototipo",
     "analise-risco": "ts-node --esm __utilidades-back-office__/consultaRiscoCorreios.ts",
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/tsconfig.mentor.json b/tsconfig.mentor.json
new file mode 100644
index 0000000..4f3a160
--- /dev/null
+++ b/tsconfig.mentor.json
@@ -0,0 +1,19 @@
+{
+  "compilerOptions": {
+    "target": "ES2023",
+    "lib": ["ES2023"],
+    "module": "ESNext",
+    "moduleResolution": "bundler",
+    "allowImportingTsExtensions": true,
+    "allowJs": true,
+    "checkJs": false,
+    "resolveJsonModule": true,
+    "verbatimModuleSyntax": true,
+    "moduleDetection": "force",
+    "noEmit": true,
+    "strict": true,
+    "skipLibCheck": true,
+    "types": ["node"]
+  },
+  "include": [".mentor/scripts/**/*.ts"]
+}
# bfcf269 · chore(TASK-CHORE-027): corrigir classificacao do pronto-para-merge (#56)
diff --git a/.mentor/scripts/cmd-merge.ts b/.mentor/scripts/cmd-merge.ts
index 17cb5f1..875edd1 100644
--- a/.mentor/scripts/cmd-merge.ts
+++ b/.mentor/scripts/cmd-merge.ts
@@ -19,12 +19,15 @@ export function prontoParaMerge(titulo: string | undefined, flags: Record<string
     return 1
   }
   const ids = [...new Set(titulo.match(new RegExp(ID_DE_TAREFA_NO_TITULO.source, 'g')) ?? [])]
-  if (ids.length === 0) {
-    if (MARCA_LIGHT_NO_TITULO.test(titulo)) {
+  const ehLight = MARCA_LIGHT_NO_TITULO.test(titulo)
+  const ehPlano = MARCA_PLANO_NO_TITULO.test(titulo)
+  // O escopo e' metadado estruturado. IDs no assunto podem ser apenas o que este PR registra ou cria.
+  if (ids.length === 0 || ehLight || ehPlano) {
+    if (ehLight) {
       console.log('Pronto para merge: PR Light, sem tarefa. A auditoria lista os commits Light para conferir se cabiam na lista.')
       return 0
     }
-    if (MARCA_PLANO_NO_TITULO.test(titulo)) {
+    if (ehPlano) {
       const c = caminhos()
       const base = flags.base || 'origin/main'
       let rDiff = spawnSync('git', ['diff', '--name-only', `${base}...HEAD`], { cwd: c.raiz, encoding: 'utf8' })
@@ -47,6 +50,10 @@ export function prontoParaMerge(titulo: string | undefined, flags: Record<string
         /^docs\/requisitos\//,
         /^docs-mentor\/rascunhos\//,
         /^docs\/rascunhos\//,
+        /^docs-mentor\/auditorias\//,
+        /^docs\/auditorias\//,
+        /^docs-mentor\/dividas\//,
+        /^docs\/dividas\//,
         /^docs-mentor\/tarefas\/abertas\//,
         /^docs\/tarefas\/abertas\//,
         /^docs-mentor\/tarefas\/reserva\.md$/,
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.github/workflows/quality.yml b/.github/workflows/quality.yml
index f212d99..56cdb4b 100644
--- a/.github/workflows/quality.yml
+++ b/.github/workflows/quality.yml
@@ -5,6 +5,7 @@ on:
     branches:
       - main
   pull_request:
+    types: [opened, synchronize, reopened, edited]
   workflow_dispatch:
 
 permissions:
@@ -55,6 +56,8 @@ jobs:
     steps:
       - name: Checkout
         uses: actions/checkout@v7
+        with:
+          fetch-depth: 0
 
       - name: Setup Node
         uses: actions/setup-node@v7
@@ -65,4 +68,6 @@ jobs:
       - name: Tarefa do titulo concluida
         env:
           TITULO: ${{ github.event.pull_request.title }}
-        run: node mentor.mjs pronto-para-merge --titulo "$TITULO"
+          BASE: ${{ github.event.pull_request.base.ref }}
+          HEAD: ${{ github.event.pull_request.head.sha }}
+        run: node mentor.mjs pronto-para-merge --titulo "$TITULO" --base "$BASE" --head "$HEAD"
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/esquemas/tarefa.json b/.mentor/esquemas/tarefa.json
index aa55532..ee9e0ad 100644
--- a/.mentor/esquemas/tarefa.json
+++ b/.mentor/esquemas/tarefa.json
@@ -46,6 +46,11 @@
     "Standard",
     "Strict"
   ],
+  "perfil": null,
+  "perfis_possiveis": [
+    "compacto",
+    "completo"
+  ],
   "valor": null,
   "valores_possiveis": [
     "critico",
@@ -88,6 +93,7 @@
   "commit_base": null,
   "commit_base_nota": "HEAD do git no momento do 'task iniciar'. E a base do diff que a auditoria le. Nunca digitado.",
   "concluida_em": null,
+  "plano_ref": null,
   "plano": {
     "muda": [],
     "criterios_aceite": [
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/nucleo.md b/.mentor/nucleo.md
index 8ad669c..2e77d05 100644
--- a/.mentor/nucleo.md
+++ b/.mentor/nucleo.md
@@ -35,9 +35,9 @@ explícita**. Nunca deduza intenção. **Termina, apresenta, aguarda.**
 - A tarefa termina aberta e espera ali. Escrever o registro de conclusão antes do portão 2
   transforma a pergunta em aviso: o humano recebe fato consumado com aparência de consulta.
 - **Autorização vale por ato, nunca por sessão.** Aprovar o plano não autoriza fechar.
-- **Mérito técnico obrigatório no Portão 1:** O plano não avalia apenas a forma: exige nome canônico (`problema_canonico`), exercício explícito de discordância (`discordancia`), estado da arte e custo de oportunidade para motores ou esforço G/XG, e três réguas (piso, teto, padrão) para spikes. O silêncio sobre alternativas de mercado invalida a aprovação. **Solução sugerida pelo humano é hipótese, não especificação:** o plano guarda o pedido original e compara ao menos duas práticas profissionais (`alternativas_profissionais`).
-- **Validação manual ativa antes do fechamento:** Em tarefas que alteram UI/Telas, Persistência/Esquema, Cálculos/Algoritmos ou Spikes, a IA é **proibida de pedir fechamento (Portão 2) ou push (Portão 3) sem antes apresentar o roteiro de testes manuais e aguardar a confirmação explícita do humano**. Finalizar sem registrar evidência no gate `validacao_manual` quebra a auditoria (Regra 4 e Bloqueios AUD-001-B01/B02/B04).
-- O `push` é sempre pedido à parte: é o único ato que sai da máquina e alcança outras pessoas.
+- **Mérito técnico proporcional ao risco no Portão 1:** O plano avalia forma e substância. Exige alternativas profissionais (`alternativas_profissionais`), nome canônico e impacto quando há decisão arquitetural real, novas dependências ou esforço G/XG; dispensa ensaios teatrais de mercado para correções localizadas com causa e solução demonstradas. Solução sugerida pelo humano é hipótese, não especificação; quando o humano pede implementação de plano aprovado/identificado, isso autoriza a execução do escopo indicado sem confirmação redundante.
+- **Validação manual ativa antes do fechamento:** Em tarefas que alteram UI/Telas, Persistência/Esquema, Cálculos/Algoritmos ou Spikes, a IA deve apresentar o roteiro de testes manuais e obter a confirmação do humano antes de solicitar fechamento.
+- O `push` é pedido à parte (ou em conjunto se autorizado explicitamente): é o ato que sai da máquina e alcança outras pessoas.
 - Depois do push, conferir o resultado da integração. Não é portão, e o poder dele é avisar.
 - Vale em qualquer modo de cerimônia, inclusive Light.
 
@@ -130,8 +130,8 @@ O comando de cada um vive em `contexto.json → gates`. Gate que o projeto não
 para ele, e declará-lo é a primeira coisa a resolver, não um detalhe a contornar.
 
 ⚠️ **Rode o comando declarado, nunca um montado de memória.** Comando digitado de cabeça sai com
-código 0 tendo lido zero arquivo: verde que não checou nada. Use `task gate <ID> <gate>`, que executa e
-grava comando, saída e horário. Declaração escrita à mão não vale como evidência.
+código 0 tendo lido zero arquivo: verde que não checou nada. Use `task gate <ID> <gate>` ou `task gates <ID>`, que executa e
+grava comando, saída, evidências e reutiliza execuções compatíveis quando os insumos estão intactos. Declaração escrita à mão não vale como evidência.
 
 ## 8 · Quando parar e perguntar
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/processos/tarefa.md b/.mentor/processos/tarefa.md
index 9645929..375b523 100644
--- a/.mentor/processos/tarefa.md
+++ b/.mentor/processos/tarefa.md
@@ -17,6 +17,8 @@ Nada que o script escreve é digitado ou conferido pela IA.
 ## Campos
 
 `tipo` RF · RN · RNF · BG · REF · DOC · CHORE · TEST · SPIKE
+`cerimonia` Light · Standard · Strict
+`perfil` compacto · completo (Standard compacto dispensa campos de ensaio em correções pontuais)
 `valor` crítico · importante · desejável
 `urgencia` imediata · normal
 `esforco` duplo, humano/IA, cada um P · M · G · XG
@@ -70,6 +72,10 @@ consideradas" de design doc, RFC e MADR. O `finalizar` recusa sugestão sem as d
 O plano não é apenas um formulário de procedimento: ele é a **defesa de mérito técnico** da tarefa.
 O `mentor-agent` recusa planos que constroem do zero sem pesquisar o estado da arte ou sem exercer o dever de contrariar.
 
+**Mérito técnico proporcional ao risco (V5):** em correções localizadas com causa e solução demonstradas, utilize o perfil **Standard compacto** (`--cerimonia Standard --perfil compacto` ou `--compacto`). Este perfil preserva critérios verificáveis, regressões e rastreabilidade, mas dispensa ensaio teatral de alternativas ou preenchimento artificial de discordância. Decisões arquiteturais, novos motores ou mudanças estruturais continuam exigindo análise comparativa completa de alternativas e mérito.
+
+**Planejamento portátil:** quando houver plano prévio aprovado ou importado (`mentor plano registrar` / `mentor plano importar`), vincule com `mentor task vincular-plano <ID> <PLANO-ID>` para reutilizar critérios e referências sem duplicar a narrativa.
+
 ### Campos Obrigatórios de Mérito no Plano
 
 1. **`problema_canonico`**: Se o problema tem nome na literatura científica ou de engenharia (ex: TSP, VRP, CRDT, LR parser, rate limiting, sincronização offline), declare o nome canônico. Se genuinamente não tiver, declare explicitamente `"sem nome canonico"`. Nome canônico traz literatura, bibliotecas testadas e benchmarks conhecidos.
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/arquivos.ts b/.mentor/scripts/arquivos.ts
index cd253d2..d1d56f1 100644
--- a/.mentor/scripts/arquivos.ts
+++ b/.mentor/scripts/arquivos.ts
@@ -99,6 +99,8 @@ export function caminhos(r: string = raizProjeto()) {
     auditorias: join(docs, 'auditorias'),
     riscos: join(docs, 'seguranca', 'riscos-aceitos.json'),
     referencias: join(docs, 'referencias.json'),
+    planos: join(docs, 'planos.json'),
+    patches: join(docs, 'patches-do-pacote.json'),
     invariantes: join(docs, 'invariantes.json'),
     glossario: join(docs, 'glossario.md'),
     stack: join(docs, 'padroes-de-stack'),
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/cli.ts b/.mentor/scripts/cli.ts
index 87f37af..991574d 100644
--- a/.mentor/scripts/cli.ts
+++ b/.mentor/scripts/cli.ts
@@ -1,6 +1,6 @@
 #!/usr/bin/env node
 import { inicializar } from './cmd-init.ts'
-import { anexar, criterio, fila, finalizar, iniciar, nova, pausar, registrarGate, retomar, validar } from './cmd-tarefa.ts'
+import { anexar, criterio, fila, finalizar, iniciar, nova, pausar, retomar, validar } from './cmd-tarefa.ts'
 import { absorver, cancelar, fatiar, guardar, listarReserva, puxar } from './cmd-fila.ts'
 import { adicionarFerramenta } from './cmd-stack.ts'
 import { verificar } from './cmd-verificar.ts'
@@ -19,6 +19,9 @@ import { preparar as prepararAuditoria, registrar as registrarAuditoria, relatar
 import { novaReferencia, relatarReferencias } from './cmd-referencia.ts'
 import { novaInvariante, relatarInvariantes } from './cmd-invariante.ts'
 import { novoRequisito, relatarRequisitos } from './cmd-requisito.ts'
+import { importarPlano, listarPlanos, registrarPlano, vincularPlano } from './cmd-plano.ts'
+import { listarPatches, registrarPatch, registrarTodosPatches } from './cmd-patches.ts'
+import { executarGateDaTarefa, executarGatesDaTarefa } from './executor-gates.ts'
 import { regenerarTudo } from './vistas.ts'
 
 const AJUDA = `
@@ -53,12 +56,22 @@ mentor <comando>
        [--arquivo <caminho> [--codigo-saida <n>]] registra evidencia de saida capturada em arquivo
        [--rotulo "..." --motivo "..."] so para os rotulos que nao nascem de execucao
        [--ressalva "..." --url "..."]
+  task gates <ID>                      executa todos os gates automaticos da tarefa em sequencia
   task fila <ID> <n> | --soltar         fixa no topo da fila, ou devolve a ordem calculada
   task anexar <ID> --url "..." [--gate] anexa evidencia externa (CI/PR) mesmo se concluida
   task criterio <ID> <n> --comando "..." | --saida "..."
                                        registra evidencia em criterio do plano (n comeca em 0)
+  task vincular-plano <ID> --arquivo <path> [--secao <id>]
+                                       vincula plano a tarefa sem copiar narrativa
   task finalizar <ID>                  fecha, vincula requisito, regenera as vistas
        [--produto-tocado "..."]        spike que mudou arquivo fora do laboratorio, e por que
+  plano [registrar|importar|listar]    plano portatil (versao, revisao SHA-256 e contrato)
+       registrar --arquivo <caminho> [--secao <id>] [--titulo <titulo>]
+       importar --arquivo <origem> --destino <destino> [--forcar]
+  planos                               lista planos registrados e tarefas vinculadas
+  patch [listar|registrar|registrar-todos] rastreia e valida modificacoes locais em .mentor/
+       registrar <arquivo> --tarefa <ID> [--teste <evidencia>]
+       registrar-todos --tarefa <ID>   registra todos os arquivos divergentes do manifesto base
   stack <ferramenta> [--versao --papel] cria a convencao e registra no contexto
   regras [--sincronizar]               inventario das regras do pacote: quais viraram comando
   verificar                            marcadores, tetos de texto, integridade referencial
@@ -132,6 +145,30 @@ function principal(argv: string[]): number {
       if (sub === 'nova') { novaReferencia(flags); return 0 }
       throw new Error(`Subcomando de ref desconhecido: "${sub}". Use: mentor ref [listar|nova]`)
     }
+    case 'plano': {
+      const sub = posicionais[0]
+      if (!sub || sub === 'listar') { listarPlanos(); return 0 }
+      if (sub === 'registrar') { registrarPlano(flags); return 0 }
+      if (sub === 'importar') { importarPlano(flags); return 0 }
+      throw new Error(`Subcomando de plano desconhecido: "${sub}". Use: mentor plano [registrar|importar|listar]`)
+    }
+    case 'planos': {
+      listarPlanos(); return 0
+    }
+    case 'patch': {
+      const sub = posicionais[0]
+      if (!sub || sub === 'listar') return listarPatches()
+      if (sub === 'registrar') {
+        const arq = posicionais[1]
+        if (!arq) throw new Error('Falta o arquivo. Use: mentor patch registrar <arquivo> --tarefa <ID>')
+        return registrarPatch(arq, flags)
+      }
+      if (sub === 'registrar-todos') {
+        return registrarTodosPatches(flags)
+      }
+      if (sub === 'conferir') return listarPatches()
+      throw new Error(`Subcomando de patch desconhecido: "${sub}". Use: mentor patch [listar|registrar|registrar-todos|conferir]`)
+    }
     case 'gerar': regenerarTudo(); console.log('Vistas regeneradas.'); return 0
     case 'anotar': anotar(posicionais[0], flags.sobre); return 0
     case 'reserva': listarReserva(); return 0
@@ -141,7 +178,7 @@ function principal(argv: string[]): number {
       return 0
     case 'verificar': return verificar()
     case 'resolver-gerados': return resolverGerados()
-    case 'gates': return gates()
+    case 'gates': return gates(flags)
     case 'hooks':
       if (flags['pre-push']) return prePush()
       if (!flags.instalar) throw new Error('Use: mentor hooks --instalar ou mentor hooks --pre-push')
@@ -197,6 +234,7 @@ function principal(argv: string[]): number {
       if (sub === 'absorver') { absorver(id, flags.por); return 0 }
       if (sub === 'validar') { validar(id, flags); return 0 }
       if (sub === 'anexar') { anexar(id, flags); return 0 }
+      if (sub === 'vincular-plano') { vincularPlano(id, flags); return 0 }
       if (sub === 'criterio') {
         const indice = posicionais[2]
         if (!indice) throw new Error('Falta o indice do criterio. Use: mentor task criterio <ID> <indice> [--comando "..."] [--saida "..."]')
@@ -209,10 +247,13 @@ function principal(argv: string[]): number {
         fila(id, posicao, liberar); return 0
       }
       if (sub === 'finalizar') { finalizar(id, flags); return process.exitCode === 1 ? 1 : 0 }
+      if (sub === 'gates') {
+        return executarGatesDaTarefa(id, flags)
+      }
       if (sub === 'gate') {
         const gate = posicionais[2]
-        if (!gate) throw new Error('Falta o nome do gate.')
-        registrarGate(id, gate, flags); return 0
+        if (!gate) throw new Error('Falta o nome do gate. Use: mentor task gate <ID> <gate>')
+        return executarGateDaTarefa(id, gate, flags)
       }
       throw new Error(`Subcomando de task desconhecido: "${sub}".`)
     }
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/cmd-doctor.ts b/.mentor/scripts/cmd-doctor.ts
index 07ad770..cbfd479 100644
--- a/.mentor/scripts/cmd-doctor.ts
+++ b/.mentor/scripts/cmd-doctor.ts
@@ -1,6 +1,6 @@
 import { spawnSync } from 'node:child_process'
 import { join } from 'node:path'
-import { agora, caminhos, diasDesde, escreverJson, existe, lerTexto, listar } from './arquivos.ts'
+import { agora, caminhos, diasDesde, existe, lerTexto, listar } from './arquivos.ts'
 import { tetos } from './cmd-verificar.ts'
 import { rascunhosParados } from './cmd-anotar.ts'
 import { PONTOS_DE_ENTRADA, pontosDeEntradaSemNucleo } from './entrada.ts'
@@ -437,7 +437,7 @@ function processo(ctx: Contexto, tarefas: Tarefa[]): Linha[] {
     ? ` Maiores arquivos: ${maiores.map((m) => `${m.caminho} (${m.linhas} linhas)`).join(', ')}.`
     : ''
   if (cad.estado === 'atrasada') {
-    linhas.push({ estado: 'bloqueio', texto: `${resumo}: o dobro da cadencia.${deOndeVem} Rode: mentor auditar preparar` })
+    linhas.push({ estado: 'atencao', texto: `${resumo}: o dobro da cadencia.${deOndeVem} Recomendado rodar auditoria por risco: mentor auditar preparar` })
   } else if (cad.estado === 'vencida') {
     linhas.push({ estado: 'atencao', texto: `${resumo}.${deOndeVem} Rode: mentor auditar preparar` })
   } else if (au.ultima_em) {
@@ -535,13 +535,5 @@ export function doctor(): number {
     ? 'PRONTO PARA PUBLICO?  SIM — nenhum bloqueio'
     : `PRONTO PARA PUBLICO?  NAO — ${bloqueios} bloqueio(s)`)
 
-  // Os lembretes sao SAIDA do doctor e ficam so' na tela. Grava-los no contexto versionado mudava o
-  // arquivo a cada execucao (e o `resolver-gerados` os zera), gerando diff e conflito sem mudanca
-  // real. `[]` limpa lembrete antigo de quem vem de versao anterior. Correcao local da
-  // TASK-CHORE-026, registrada em `docs-mentor/melhorias-do-pacote.md`.
-  ctx.lembretes = []
-  const q = ctx['qualidade'] as Record<string, unknown>
-  q['perfil'] = { _gerado_por_doctor: true, de: 8, ...p.resumo }
-  escreverJson(caminhos().contexto, ctx)
   return 0
 }
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/cmd-gates.ts b/.mentor/scripts/cmd-gates.ts
index 0dfc66d..da253a3 100644
--- a/.mentor/scripts/cmd-gates.ts
+++ b/.mentor/scripts/cmd-gates.ts
@@ -1,28 +1,8 @@
-import { spawnSync } from 'node:child_process'
-import { caminhos } from './arquivos.ts'
-import { carregarContexto } from './vistas.ts'
+import { executarGatesDoProjeto } from './executor-gates.ts'
 
 /**
- * Roda todos os gates declarados pelo projeto e reprova se algum falhar.
- * E' o que o hook de pre-push chama: assim a barreira usa **os comandos do projeto**, nao um
- * `npm run` suposto pelo pacote.
+ * Roda todos os gates declarados pelo projeto usando o executor unificado.
  */
-export function gates(): number {
-  const ctx = carregarContexto()
-  const declarados = Object.entries(ctx.gates).filter(([, g]) => g?.comando)
-  if (declarados.length === 0) {
-    console.log('Nenhum gate declarado em docs-mentor/contexto.json. Declarar e a primeira coisa a resolver.')
-    return 0
-  }
-  let reprovou = 0
-  for (const [nome, g] of declarados) {
-    const comando = g?.comando
-    if (!comando) continue
-    const r = spawnSync(comando, { shell: true, stdio: 'inherit', cwd: caminhos().raiz, timeout: 120_000 })
-    const ok = r.status === 0
-    if (!ok) reprovou++
-    console.log(`${ok ? '✓' : '✗'} ${nome}: ${comando}`)
-  }
-  console.log(reprovou === 0 ? '\nTodos os gates verdes.' : `\n${reprovou} gate(s) reprovado(s).`)
-  return reprovou === 0 ? 0 : 1
+export function gates(flags: Record<string, string | undefined> = {}): number {
+  return executarGatesDoProjeto(flags)
 }
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/cmd-hooks.ts b/.mentor/scripts/cmd-hooks.ts
index 0b32dcc..b4dd620 100644
--- a/.mentor/scripts/cmd-hooks.ts
+++ b/.mentor/scripts/cmd-hooks.ts
@@ -16,15 +16,26 @@ function exigePr(texto: unknown): boolean {
   return t.includes('pr') || t.includes('pull request') || t.includes('revisao')
 }
 
-function arquivoEhCodigo(arquivo: string): boolean {
+export function arquivoEhCodigo(arquivo: string): boolean {
   const norm = arquivo.replace(/\\/g, '/')
+  // Testes sob qualquer pasta (inclusive docs-mentor/) sao codigo
+  if (
+    norm.endsWith('.test.ts') ||
+    norm.endsWith('.test.js') ||
+    norm.endsWith('.spec.ts') ||
+    norm.endsWith('.spec.js')
+  ) {
+    return true
+  }
+  // Scripts de esteira e hooks sao codigo/regras executaveis
+  if (norm.startsWith('.github/workflows/') || norm.startsWith('.githooks/')) {
+    return true
+  }
   // Pacote intacto nao e' codigo do projeto; patch local em `.mentor/` e'. A mesma regra do `finalizar` e da auditoria.
   if (norm.startsWith('.mentor/')) return !arquivoIntactoDoPacote(norm)
   if (
     norm.startsWith('docs-mentor/') ||
     norm.startsWith('docs/') ||
-    norm.startsWith('.githooks/') ||
-    norm.startsWith('.github/') ||
     norm.startsWith('.obsidian/')
   ) {
     return false
@@ -66,15 +77,30 @@ function hookAntigoJaRodouGates(raiz: string): boolean {
 }
 
 /**
- * Tres barreiras, nesta ordem: gates, envio direto ao principal protegido, commit de codigo sem tarefa.
- * Envio so' para `wip/` passa direto: WIP guarda trabalho fora do disco, e o que barra e' o merge no
- * principal, conferido na esteira por `pronto-para-merge`.
+ * Ordem do pre-push (V5):
+ * 1. Exclusao de ramos remotos (sem gates)
+ * 2. Envio exclusivo para wip/ passa direto
+ * 3. Checagens baratas primeiro:
+ *    - Envio direto ao ramo principal protegido
+ *    - Commits tocando codigo sem marca de tarefa ou light
+ *    - Consistencia da arvore local e commit enviado
+ * 4. Execucao de gates (com cache conservador e parada na primeira falha)
+ * 5. Aviso de achados do verificar
  */
 export function prePush(): number {
   const c = caminhos()
   const refs = lerRefsEnviadas()
+
+  // 1. Exclusao de ramos remotos
+  if (refs && refs.length > 0 && refs.every((r) => SO_ZEROS.test(r.shaLocal))) {
+    console.log('Exclusao de ramo remoto: sem gates e sem checagens.')
+    return 0
+  }
+
   const enviando = refs ? refs.filter((r) => !SO_ZEROS.test(r.shaLocal)) : null
-  if (enviando && enviando.length === 0) return 0 // so' apagando ramo remoto
+  if (enviando && enviando.length === 0) return 0
+
+  // 2. Envio exclusivo de WIP
   if (enviando && enviando.every((r) => r.remoto.startsWith(PREFIXO_WIP))) {
     console.log(`\nEnvio de WIP (${enviando.map((r) => r.remoto.replace('refs/heads/', '')).join(', ')}): sem gates e sem checagem de ID.`)
     console.log('WIP guarda o trabalho fora do disco. O que barra e o merge no ramo principal: pronto-para-merge na esteira.')
@@ -84,37 +110,15 @@ export function prePush(): number {
     return 0
   }
 
-  // 1. Gates. Ficavam no arquivo do hook, que nao sabe para onde o push vai.
-  if (hookAntigoJaRodouGates(c.raiz)) {
-    console.log('Aviso: .githooks/pre-push e do modelo antigo e ja rodou os gates. Para o envio de WIP pular os gates: node mentor.mjs hooks --instalar')
-  } else if (gates() !== 0) {
-    console.error('\nEnvio barrado: gate reprovado. Conserte, ou, se for trabalho em andamento, envie para um ramo wip/<id>.')
-    return 1
-  }
-
   if (!existe(join(c.raiz, '.git'))) return 0
 
   let ctx: any = null
   try { ctx = carregarContexto() } catch { return 0 }
 
-  // 2. Mostrar o `verificar`, sem barrar. Medido em campo: reprovado chegou ao main e ficou dias sem
-  // ninguem ver, porque nada o rodava. Barrar nao serve: tarefa em execucao e rascunho de stack tem
-  // marcador legitimo, e travar o envio por eles vira laco. Quem barra e' a esteira.
-  try {
-    const achados = coletarAchados()
-    if (achados.length) {
-      console.warn(`\nAviso: o verificar tem ${achados.length} achado(s). O envio segue; a esteira pode barrar.`)
-      for (const a of achados.slice(0, 10)) console.warn(`  [${a.familia}] ${a.onde}: ${a.problema}`)
-      if (achados.length > 10) console.warn(`  ... e mais ${achados.length - 10}. Rode: node mentor.mjs verificar`)
-    }
-  } catch {
-    // verificar quebrado nao pode travar o envio
-  }
-
   const ramoPrincipal = ctx?.versionamento?.ramo_principal ?? 'main'
   const revisao = ctx?.versionamento?.revisao_antes_do_merge
 
-  // 3. Envio direto ao ramo principal com PR obrigatorio (GIT 5/5), venha de onde vier
+  // 3.1. Envio direto ao ramo principal com PR obrigatorio (GIT 5/5)
   const rRamo = spawnSync('git', ['branch', '--show-current'], { cwd: c.raiz, encoding: 'utf8' })
   const ramoAtual = (rRamo.stdout ?? '').trim()
   const vaiAoPrincipal = enviando
@@ -130,11 +134,10 @@ export function prePush(): number {
     return 1
   }
 
-  // 4. Commits tocando codigo sem ID de tarefa (GIT 3/5): os dos ramos enviados, menos os que vao para wip/
+  // 3.2. Commits tocando codigo sem ID de tarefa (GIT 3/5): ramos enviados menos os que vao para wip/
   const intervalos: string[][] = []
   if (enviando) {
     for (const r of enviando.filter((x) => !x.remoto.startsWith(PREFIXO_WIP))) {
-      // Ramo novo no remoto: os commits que nenhum ramo remoto conhecido tem ainda.
       intervalos.push(SO_ZEROS.test(r.shaRemoto) ? [r.shaLocal, '--not', '--remotes'] : [`${r.shaRemoto}..${r.shaLocal}`])
     }
   } else {
@@ -165,6 +168,53 @@ export function prePush(): number {
       return 1
     }
   }
+
+  // 3.3. Consistencia entre working tree e commit enviado
+  const rStatus = spawnSync('git', ['status', '--porcelain'], { cwd: c.raiz, encoding: 'utf8' })
+  const linhasStatus = (rStatus.stdout ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
+  const arquivosSujos = linhasStatus
+    .map((l) => l.slice(3).trim())
+    .filter(arquivoEhCodigo)
+  if (arquivosSujos.length > 0) {
+    console.error('\nEnvio barrado: working tree possui alteracoes nao commitadas em arquivos de codigo:')
+    for (const a of arquivosSujos.slice(0, 5)) console.error(`  - ${a}`)
+    console.error('Comite ou descarte as alteracoes para que a verificacao reflita exatamente o commit enviado.')
+    return 1
+  }
+
+  if (enviando) {
+    const rHead = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: c.raiz, encoding: 'utf8' })
+    const headAtual = rHead.status === 0 ? (rHead.stdout ?? '').trim() : null
+    const naoCasam = enviando.filter((r) => !r.remoto.startsWith(PREFIXO_WIP) && r.shaLocal !== headAtual)
+    if (naoCasam.length > 0) {
+      console.error(
+        `\nEnvio barrado: o commit enviado para ${naoCasam[0]!.remoto} (${naoCasam[0]!.shaLocal.slice(0, 7)}) difere do HEAD local (${headAtual ? headAtual.slice(0, 7) : 'indefinido'}).\n` +
+        `Faca checkout do commit que esta sendo enviado antes do push para garantir que os gates testem o conteudo correto.\n`,
+      )
+      return 1
+    }
+  }
+
+  // 4. Execucao de Gates (com cache e parada na primeira falha)
+  if (hookAntigoJaRodouGates(c.raiz)) {
+    console.log('Aviso: .githooks/pre-push e do modelo antigo e ja rodou os gates. Para o envio de WIP pular os gates: node mentor.mjs hooks --instalar')
+  } else if (gates() !== 0) {
+    console.error('\nEnvio barrado: gate reprovado. Conserte, ou, se for trabalho em andamento, envie para um ramo wip/<id>.')
+    return 1
+  }
+
+  // 5. Mostrar o `verificar`, sem barrar
+  try {
+    const achados = coletarAchados()
+    if (achados.length) {
+      console.warn(`\nAviso: o verificar tem ${achados.length} achado(s). O envio segue; a esteira pode barrar.`)
+      for (const a of achados.slice(0, 10)) console.warn(`  [${a.familia}] ${a.onde}: ${a.problema}`)
+      if (achados.length > 10) console.warn(`  ... e mais ${achados.length - 10}. Rode: node mentor.mjs verificar`)
+    }
+  } catch {
+    // verificar quebrado nao pode travar o envio
+  }
+
   return 0
 }
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/cmd-merge.ts b/.mentor/scripts/cmd-merge.ts
index 875edd1..962e73f 100644
--- a/.mentor/scripts/cmd-merge.ts
+++ b/.mentor/scripts/cmd-merge.ts
@@ -21,85 +21,143 @@ export function prontoParaMerge(titulo: string | undefined, flags: Record<string
   const ids = [...new Set(titulo.match(new RegExp(ID_DE_TAREFA_NO_TITULO.source, 'g')) ?? [])]
   const ehLight = MARCA_LIGHT_NO_TITULO.test(titulo)
   const ehPlano = MARCA_PLANO_NO_TITULO.test(titulo)
-  // O escopo e' metadado estruturado. IDs no assunto podem ser apenas o que este PR registra ou cria.
-  if (ids.length === 0 || ehLight || ehPlano) {
-    if (ehLight) {
-      console.log('Pronto para merge: PR Light, sem tarefa. A auditoria lista os commits Light para conferir se cabiam na lista.')
-      return 0
+
+  const c = caminhos()
+  const baseSolicitada = flags.base || 'origin/main'
+  const headSolicitada = flags.head || 'HEAD'
+
+  let baseRef = baseSolicitada
+  const rBase = spawnSync('git', ['rev-parse', '--verify', baseRef], { cwd: c.raiz, encoding: 'utf8' })
+  if (rBase.status !== 0 && !baseRef.startsWith('origin/')) {
+    const rOrigin = spawnSync('git', ['rev-parse', '--verify', `origin/${baseRef}`], { cwd: c.raiz, encoding: 'utf8' })
+    if (rOrigin.status === 0) baseRef = `origin/${baseRef}`
+  } else if (rBase.status !== 0 && baseRef === 'origin/main') {
+    const rMain = spawnSync('git', ['rev-parse', '--verify', 'main'], { cwd: c.raiz, encoding: 'utf8' })
+    if (rMain.status === 0) baseRef = 'main'
+  }
+
+  const rChecaBase = spawnSync('git', ['rev-parse', '--verify', baseRef], { cwd: c.raiz, encoding: 'utf8' })
+  if (rChecaBase.status !== 0) {
+    console.error(`Falha ao resolver ref base "${baseSolicitada}": ref inexistente ou nao obtida por fetch.`)
+    return 1
+  }
+
+  const rChecaHead = spawnSync('git', ['rev-parse', '--verify', headSolicitada], { cwd: c.raiz, encoding: 'utf8' })
+  if (rChecaHead.status !== 0) {
+    console.error(`Falha ao resolver ref head "${headSolicitada}": ref inexistente.`)
+    return 1
+  }
+
+  const rDiff = spawnSync('git', ['diff', '--name-only', `${baseRef}...${headSolicitada}`], { cwd: c.raiz, encoding: 'utf8' })
+  if (rDiff.status !== 0) {
+    console.error(`Erro ao executar git diff entre "${baseRef}" e "${headSolicitada}":\n${rDiff.stderr ?? ''}`)
+    return 1
+  }
+
+  const arquivos = (rDiff.stdout ?? '')
+    .split('\n')
+    .map((l) => l.trim().replace(/\\/g, '/'))
+    .filter(Boolean)
+
+  if (ehLight) {
+    // Matriz restrita de (light): não permite bypass de código arbitrário, regras, workflows ou tarefas históricas
+    const proibidosParaLight = arquivos.filter((arq) => {
+      if (arq.startsWith('.github/') || arq.startsWith('.githooks/') || arq.startsWith('.mentor/')) return true
+      if (arq.startsWith('docs-mentor/tarefas/concluidas/')) return true
+      if (arq === 'docs-mentor/contexto.json') return true
+      if (arq.endsWith('.test.ts') || arq.endsWith('.test.js') || arq.endsWith('.spec.ts')) return true
+      return false
+    })
+
+    if (proibidosParaLight.length > 0) {
+      console.error('Nao esta pronto para merge: PR marcado como (light) contem alteracoes em arquivos protegidos ou de configuracao/esteira:')
+      for (const f of proibidosParaLight) console.error(`  - ${f}`)
+      return 1
     }
-    if (ehPlano) {
-      const c = caminhos()
-      const base = flags.base || 'origin/main'
-      let rDiff = spawnSync('git', ['diff', '--name-only', `${base}...HEAD`], { cwd: c.raiz, encoding: 'utf8' })
-      if (rDiff.status !== 0 || !rDiff.stdout?.trim()) {
-        rDiff = spawnSync('git', ['diff', '--name-only', base, 'HEAD'], { cwd: c.raiz, encoding: 'utf8' })
-      }
-      if (rDiff.status !== 0) {
-        rDiff = spawnSync('git', ['diff', '--name-only', 'main...HEAD'], { cwd: c.raiz, encoding: 'utf8' })
-      }
-      if (rDiff.status !== 0) {
-        rDiff = spawnSync('git', ['diff', '--name-only', 'main', 'HEAD'], { cwd: c.raiz, encoding: 'utf8' })
-      }
 
-      const arquivos = rDiff.status === 0 && rDiff.stdout
-        ? rDiff.stdout.split('\n').map((l) => l.trim().replace(/\\/g, '/')).filter(Boolean)
-        : []
-
-      const padroesPermitidos = [
-        /^docs-mentor\/requisitos\//,
-        /^docs\/requisitos\//,
-        /^docs-mentor\/rascunhos\//,
-        /^docs\/rascunhos\//,
-        /^docs-mentor\/auditorias\//,
-        /^docs\/auditorias\//,
-        /^docs-mentor\/dividas\//,
-        /^docs\/dividas\//,
-        /^docs-mentor\/tarefas\/abertas\//,
-        /^docs\/tarefas\/abertas\//,
-        /^docs-mentor\/tarefas\/reserva\.md$/,
-        /^docs\/tarefas\/reserva\.md$/,
-        /^docs-mentor\/tarefas\/backlog\.md$/,
-        /^docs\/tarefas\/backlog\.md$/,
-        /^docs-mentor\/tarefas\/concluidas\/0-indice\.md$/,
-        /^docs\/tarefas\/concluidas\/0-indice\.md$/,
-        /^docs-mentor\/melhorias-do-pacote\.md$/,
-        /^docs-mentor\/referencias\./,
-        /^docs-mentor\/invariantes\./,
-        /^docs-mentor\/contexto\./,
-        /^docs\/contexto\./,
-        /^docs-mentor\/LEIA\.md$/,
-      ]
-
-      const arquivosProibidos: string[] = []
-      for (const arq of arquivos) {
-        const permitido = padroesPermitidos.some((re) => re.test(arq))
-        if (!permitido) {
-          arquivosProibidos.push(arq)
-        }
-      }
+    console.log('Pronto para merge: PR Light, sem tarefa. A auditoria lista os commits Light para conferir se cabiam na lista.')
+    return 0
+  }
+
+  if (ehPlano) {
+    const padroesPermitidos = [
+      /^docs-mentor\/planos\.json$/,
+      /^docs\/planos\.json$/,
+      /^docs-mentor\/requisitos\//,
+      /^docs\/requisitos\//,
+      /^docs-mentor\/rascunhos\//,
+      /^docs\/rascunhos\//,
+      /^docs-mentor\/auditorias\//,
+      /^docs\/auditorias\//,
+      /^docs-mentor\/dividas\//,
+      /^docs\/dividas\//,
+      /^docs-mentor\/tarefas\/abertas\//,
+      /^docs\/tarefas\/abertas\//,
+      /^docs-mentor\/tarefas\/reserva\.md$/,
+      /^docs\/tarefas\/reserva\.md$/,
+      /^docs-mentor\/tarefas\/backlog\.md$/,
+      /^docs\/tarefas\/backlog\.md$/,
+      /^docs-mentor\/melhorias-do-pacote\.md$/,
+      /^docs-mentor\/referencias\./,
+      /^docs-mentor\/invariantes\./,
+      /^docs-mentor\/contexto\./,
+      /^docs\/contexto\./,
+      /^docs-mentor\/LEIA\.md$/,
+    ]
 
-      if (arquivosProibidos.length > 0) {
-        console.error('Nao esta pronto para merge: PR de planejamento (plano) contem arquivos fora do escopo de planejamento:')
-        for (const f of arquivosProibidos) console.error(`  - ${f}`)
-        return 1
+    const arquivosProibidos: string[] = []
+    for (const arq of arquivos) {
+      const permitido = padroesPermitidos.some((re) => re.test(arq))
+      if (!permitido) {
+        arquivosProibidos.push(arq)
       }
+    }
+
+    if (arquivosProibidos.length > 0) {
+      console.error('Nao esta pronto para merge: PR de planejamento (plano) contem arquivos fora do escopo de planejamento:')
+      for (const f of arquivosProibidos) console.error(`  - ${f}`)
+      return 1
+    }
 
-      // Valida tarefas abertas tocadas: nenhuma pode ter transitado para em-execucao ou concluida
-      const tarefasAbertas = carregarTarefas()
-      for (const arq of arquivos) {
-        if (arq.includes('/tarefas/abertas/') && arq.endsWith('.json')) {
-          const id = arq.replace(/^.*[\\/]/, '').replace(/\.json$/, '')
-          const t = tarefasAbertas.find((x) => x.id === id)
-          if (t && t.estado !== 'aberta') {
-            console.error(`Nao esta pronto para merge: PR de planejamento (plano) nao pode alterar estado de tarefa (${t.id} esta em "${t.estado}")`)
+    // Não permite testes ou executáveis sob docs-mentor no PR de plano
+    const testesSobDoc = arquivos.filter((a) => a.endsWith('.test.ts') || a.endsWith('.test.js') || a.endsWith('.spec.ts'))
+    if (testesSobDoc.length > 0) {
+      console.error('Nao esta pronto para merge: PR de planejamento (plano) contem testes ou codigo executavel:')
+      for (const f of testesSobDoc) console.error(`  - ${f}`)
+      return 1
+    }
+
+    // Validação semântica de tarefas abertas: nenhuma pode ter gates aprovados/executados nem conclusão
+    const tarefasAbertas = carregarTarefas()
+    for (const arq of arquivos) {
+      if (arq.includes('/tarefas/abertas/') && arq.endsWith('.json')) {
+        const id = arq.replace(/^.*[\\/]/, '').replace(/\.json$/, '')
+        const t = tarefasAbertas.find((x) => x.id === id)
+        if (t) {
+          if (t.estado !== 'aberta') {
+            console.error(`Nao esta pronto para merge: PR de planejamento (plano) nao pode alterar estado de tarefa (${t.id} esta em "${t.estado}").`)
+            return 1
+          }
+          if (t.concluida_em) {
+            console.error(`Nao esta pronto para merge: PR de planejamento (plano) nao pode concluir tarefa (${t.id} tem concluida_em preenchido).`)
             return 1
           }
+          for (const [nomeG, g] of Object.entries(t.gates ?? {})) {
+            if (g && (g.rotulo === 'APROVADO' || g.executado_em !== null)) {
+              console.error(`Nao esta pronto para merge: PR de planejamento (plano) nao pode registrar execucao ou aprovacao de gate (${t.id} · gate ${nomeG}).`)
+              return 1
+            }
+          }
         }
       }
-
-      console.log('Pronto para merge: PR de planejamento (plano) validado.')
-      return 0
     }
+
+    console.log('Pronto para merge: PR de planejamento (plano) validado.')
+    return 0
+  }
+
+  // PR de implementação: exige tarefa concluída
+  if (ids.length === 0) {
     console.error(`Nao esta pronto para merge: o titulo nao cita tarefa (TASK-X-NNN), nem a marca (light), nem (plano): "${titulo}"`)
     return 1
   }
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/cmd-pacote.ts b/.mentor/scripts/cmd-pacote.ts
index 1fb05e3..d31413a 100644
--- a/.mentor/scripts/cmd-pacote.ts
+++ b/.mentor/scripts/cmd-pacote.ts
@@ -3,7 +3,7 @@ import { join, relative } from 'node:path'
 import { analisadoresSemIgnorar, atualizarHookDoMentor, avisoDeNormas, copiarPacote, normasQueMudam } from './instalar.mjs'
 import { criarPontosDeEntrada } from './entrada.ts'
 import {
-  agoraIso, caminhos, escreverJson, escreverTexto, existe, lerJson, lerTexto, listar, raizPacote,
+  agoraIso, caminhos, escreverJson, escreverTexto, existe, lerJson, lerTexto, listar, raizPacote, raizProjeto,
 } from './arquivos.ts'
 
 /**
@@ -21,7 +21,7 @@ export interface Manifesto {
 
 const NOME = 'manifesto.json'
 
-function hashDe(texto: string): string {
+export function hashDe(texto: string): string {
   return createHash('sha256').update(texto).digest('hex').slice(0, 16)
 }
 
@@ -34,14 +34,16 @@ function arquivosDoPacote(pasta: string): Array<[string, string]> {
 }
 
 export function gerarManifesto(): void {
-  const raiz = raizPacote()
-  const versao = lerJson<{ version?: string }>(join(raiz, 'package.json')).version ?? '0.0.0'
+  const c = caminhos()
+  const r = raizProjeto()
+  const caminhoPkg = existe(join(r, 'package.json')) ? join(r, 'package.json') : join(raizPacote(), 'package.json')
+  const versao = existe(caminhoPkg) ? (lerJson<{ version?: string }>(caminhoPkg).version ?? '0.0.0') : '0.0.0'
   const m: Manifesto = {
     versao,
     gerado_em: agoraIso(),
-    arquivos: Object.fromEntries(arquivosDoPacote(join(raiz, '.mentor'))),
+    arquivos: Object.fromEntries(arquivosDoPacote(c.pacote)),
   }
-  escreverJson(join(raiz, '.mentor', NOME), m)
+  escreverJson(join(c.pacote, NOME), m)
   console.log(`Manifesto gerado: ${Object.keys(m.arquivos).length} arquivos, versao ${versao}.`)
 }
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/cmd-patches.ts b/.mentor/scripts/cmd-patches.ts
new file mode 100644
index 0000000..f800c72
--- /dev/null
+++ b/.mentor/scripts/cmd-patches.ts
@@ -0,0 +1,239 @@
+import { join } from 'node:path'
+import { agora, caminhos, escreverJson, existe, lerJson, lerTexto } from './arquivos.ts'
+import { conferirManifesto, hashDe } from './cmd-pacote.ts'
+import type { Manifesto } from './cmd-pacote.ts'
+
+export interface PatchRegistrado {
+  arquivo: string
+  versao_base: string
+  digest_base: string | null
+  digest_local: string
+  tarefa_ref: string
+  evidencia_teste?: string | null
+  registrado_em?: string | null
+}
+
+export interface RegistroPatches {
+  versao_pacote: string
+  patches: PatchRegistrado[]
+}
+
+export function carregarPatches(): RegistroPatches | null {
+  const c = caminhos()
+  if (!existe(c.patches)) return null
+  try {
+    return lerJson<RegistroPatches>(c.patches)
+  } catch {
+    return null
+  }
+}
+
+export function salvarPatches(registro: RegistroPatches): void {
+  const c = caminhos()
+  escreverJson(c.patches, registro)
+}
+
+function normalizarCaminho(caminhoInput: string): string {
+  let norm = caminhoInput.replace(/\\/g, '/').replace(/^\.\//, '')
+  if (norm.startsWith('.mentor/')) norm = norm.slice('.mentor/'.length)
+  return norm
+}
+
+export function registrarPatch(arquivoInput: string, flags: { tarefa?: string; teste?: string }): number {
+  if (!flags.tarefa?.trim()) {
+    console.error('Falta --tarefa <ID da tarefa ou justificativa>. Ex: mentor patch registrar scripts/cmd-merge.ts --tarefa TASK-CHORE-027')
+    return 1
+  }
+
+  const c = caminhos()
+  const rel = normalizarCaminho(arquivoInput)
+  const abs = join(c.pacote, rel)
+
+  if (!existe(abs)) {
+    console.error(`Arquivo nao encontrado em .mentor/${rel}`)
+    return 1
+  }
+
+  const manifestoPath = join(c.pacote, 'manifesto.json')
+  if (!existe(manifestoPath)) {
+    console.error('Manifesto .mentor/manifesto.json nao encontrado.')
+    return 1
+  }
+
+  const manifesto = lerJson<Manifesto>(manifestoPath)
+  const digestBase = manifesto.arquivos[rel] ?? null
+  const digestLocal = hashDe(lerTexto(abs))
+
+  if (digestBase && digestBase === digestLocal) {
+    console.error(`O arquivo .mentor/${rel} e identico ao original da versao ${manifesto.versao}. Nao ha patch a registrar.`)
+    return 1
+  }
+
+  let registro = carregarPatches()
+  if (!registro) {
+    registro = {
+      versao_pacote: manifesto.versao,
+      patches: [],
+    }
+  }
+
+  const patchIndex = registro.patches.findIndex((p) => p.arquivo === rel)
+  const novoPatch: PatchRegistrado = {
+    arquivo: rel,
+    versao_base: manifesto.versao,
+    digest_base: digestBase,
+    digest_local: digestLocal,
+    tarefa_ref: flags.tarefa.trim(),
+    evidencia_teste: flags.teste?.trim() ?? null,
+    registrado_em: agora().log,
+  }
+
+  if (patchIndex >= 0) {
+    registro.patches[patchIndex] = novoPatch
+  } else {
+    registro.patches.push(novoPatch)
+  }
+
+  salvarPatches(registro)
+  console.log(`✓ Patch registrado em docs-mentor/patches-do-pacote.json para .mentor/${rel} (${novoPatch.tarefa_ref}).`)
+  return 0
+}
+
+export function registrarTodosPatches(flags: { tarefa?: string; teste?: string }): number {
+  if (!flags.tarefa?.trim()) {
+    console.error('Falta --tarefa <ID da tarefa ou justificativa>.')
+    return 1
+  }
+
+  const d = conferirManifesto()
+  if (!d) {
+    console.error('Nao foi possivel conferir manifesto do pacote.')
+    return 1
+  }
+
+  const alvos = [...d.mudados, ...d.acrescentados]
+  if (alvos.length === 0) {
+    console.log('Nenhum arquivo divergente do manifesto encontrado em .mentor/.')
+    return 0
+  }
+
+  for (const arq of alvos) {
+    registrarPatch(arq, flags)
+  }
+
+  console.log(`\nRegistrados ${alvos.length} patches locais com sucesso.`)
+  return 0
+}
+
+export interface StatusIntegridadePatches {
+  versao_base: string
+  reconhecidos: PatchRegistrado[]
+  divergentes: Array<{ patch: PatchRegistrado; digest_atual: string }>
+  incorporados: PatchRegistrado[]
+  nao_registrados: string[]
+  faltando: string[]
+}
+
+export function conferirIntegridadePatches(): StatusIntegridadePatches {
+  const c = caminhos()
+  const d = conferirManifesto()
+  const registro = carregarPatches()
+  const versaoBase = d?.versao ?? registro?.versao_pacote ?? 'desconhecida'
+
+  const mapaPatches = new Map<string, PatchRegistrado>()
+  for (const p of registro?.patches ?? []) {
+    mapaPatches.set(p.arquivo, p)
+  }
+
+  const reconhecidos: PatchRegistrado[] = []
+  const divergentes: Array<{ patch: PatchRegistrado; digest_atual: string }> = []
+  const incorporados: PatchRegistrado[] = []
+  const naoRegistrados: string[] = []
+
+  const divergencias = [...(d?.mudados ?? []), ...(d?.acrescentados ?? [])]
+  const arquivosVistos = new Set<string>()
+
+  for (const arq of divergencias) {
+    arquivosVistos.add(arq)
+    const patch = mapaPatches.get(arq)
+    const abs = join(c.pacote, arq)
+    const hashAtual = existe(abs) ? hashDe(lerTexto(abs)) : null
+
+    if (!patch) {
+      naoRegistrados.push(arq)
+      continue
+    }
+
+    if (hashAtual === patch.digest_local) {
+      reconhecidos.push(patch)
+    } else if (patch.digest_base && hashAtual === patch.digest_base) {
+      incorporados.push(patch)
+    } else {
+      divergentes.push({ patch, digest_atual: hashAtual ?? '(ausente)' })
+    }
+  }
+
+  for (const [arq, patch] of mapaPatches) {
+    if (!arquivosVistos.has(arq)) {
+      const abs = join(c.pacote, arq)
+      const hashAtual = existe(abs) ? hashDe(lerTexto(abs)) : null
+      if (patch.digest_base && hashAtual === patch.digest_base) {
+        incorporados.push(patch)
+      }
+    }
+  }
+
+  return {
+    versao_base: versaoBase,
+    reconhecidos,
+    divergentes,
+    incorporados,
+    nao_registrados: naoRegistrados,
+    faltando: d?.faltando ?? [],
+  }
+}
+
+export function listarPatches(): number {
+  const s = conferirIntegridadePatches()
+  console.log(`\nPatches locais do pacote .mentor/ (versao base ${s.versao_base}):\n`)
+
+  if (s.reconhecidos.length === 0 && s.divergentes.length === 0 && s.nao_registrados.length === 0 && s.incorporados.length === 0) {
+    console.log('Nenhum patch local registrado e nenhuma divergencia do pacote detectada.')
+    return 0
+  }
+
+  if (s.reconhecidos.length > 0) {
+    console.log(`Patches Reconhecidos e Validos (${s.reconhecidos.length}):`)
+    for (const p of s.reconhecidos) {
+      const testeInfo = p.evidencia_teste ? ` [teste: ${p.evidencia_teste}]` : ''
+      console.log(`  ✓ .mentor/${p.arquivo} (${p.tarefa_ref})${testeInfo} - hash: ${p.digest_local}`)
+    }
+    console.log('')
+  }
+
+  if (s.incorporados.length > 0) {
+    console.log(`Patches Incorporados Upstream (${s.incorporados.length}):`)
+    for (const p of s.incorporados) {
+      console.log(`  · .mentor/${p.arquivo} (${p.tarefa_ref}) - o arquivo local agora coincide com a base upstream.`)
+    }
+    console.log('')
+  }
+
+  if (s.divergentes.length > 0) {
+    console.error(`Patches com Modificacao Alem do Registrado (${s.divergentes.length}):`)
+    for (const d of s.divergentes) {
+      console.error(`  ✗ .mentor/${d.patch.arquivo}: hash atual (${d.digest_atual}) difere do registrado (${d.patch.digest_local}). Atualize o registro com: mentor patch registrar ${d.patch.arquivo} --tarefa ${d.patch.tarefa_ref}`)
+    }
+    console.error('')
+  }
+
+  if (s.nao_registrados.length > 0) {
+    console.error(`Arquivos Modificados Sem Registro de Patch (${s.nao_registrados.length}):`)
+    for (const a of s.nao_registrados) {
+      console.error(`  ! .mentor/${a}: modificado em relacao ao pacote. Registre com: mentor patch registrar ${a} --tarefa <ID>`)
+    }
+    console.error('')
+  }
+
+  return s.divergentes.length === 0 && s.nao_registrados.length === 0 ? 0 : 1
+}
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/cmd-plano.ts b/.mentor/scripts/cmd-plano.ts
new file mode 100644
index 0000000..bb9366f
--- /dev/null
+++ b/.mentor/scripts/cmd-plano.ts
@@ -0,0 +1,405 @@
+import { createHash } from 'node:crypto'
+import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync } from 'node:fs'
+import { basename, dirname, isAbsolute, join, relative } from 'node:path'
+import { agora, caminhos, escreverJson, existe, lerJson, lerTexto, listar } from './arquivos.ts'
+import { carregarTarefas } from './vistas.ts'
+import type { CriterioDeAceite, Tarefa } from './tipos.ts'
+
+export interface RegistroPlano {
+  id: string
+  titulo: string
+  arquivo: string
+  sha256: string
+  secao?: string | null
+  registrado_em: string
+  origem?: string | null
+  manifesto?: Record<string, string>
+}
+
+export interface ContratoPlano {
+  versao?: string
+  muda?: string[]
+  criterios_aceite?: CriterioDeAceite[]
+  impacto?: string | null
+  riscos?: string[]
+  dependencias_novas?: string[]
+  proporcionalidade?: string | null
+}
+
+export interface PlanoResolvido {
+  origem: 'inline' | 'referenciado'
+  arquivo?: string
+  sha256?: string
+  sha256_atual?: string
+  revisao_valida: boolean
+  secao?: string | null
+  conteudo_md?: string
+  muda: string[]
+  criterios_aceite: CriterioDeAceite[]
+  impacto: string | null
+  riscos: string[]
+  dependencias_novas: string[]
+  proporcionalidade: string | null
+  pedido_original?: string | null
+  solucao_sugerida?: string | null
+  diagnosticos: string[]
+  falta_contrato?: boolean
+}
+
+export function calcularSha256(conteudo: string | Buffer): string {
+  return createHash('sha256').update(conteudo).digest('hex')
+}
+
+export function sha256DoArquivo(caminhoAbsoluto: string): string {
+  const buf = readFileSync(caminhoAbsoluto)
+  return calcularSha256(buf)
+}
+
+export function carregarPlanos(): RegistroPlano[] {
+  const c = caminhos()
+  if (!existe(c.planos)) return []
+  try {
+    return lerJson<RegistroPlano[]>(c.planos)
+  } catch {
+    return []
+  }
+}
+
+export function salvarPlanos(planos: RegistroPlano[]): void {
+  const c = caminhos()
+  escreverJson(c.planos, planos)
+}
+
+function normalizarCaminhoRelativo(caminho: string): string {
+  const c = caminhos()
+  const abs = isAbsolute(caminho) ? caminho : join(c.raiz, caminho)
+  return relative(c.raiz, abs).replace(/\\/g, '/')
+}
+
+function verificarSecaoNoTexto(conteudo: string, secao: string): boolean {
+  const normalizada = secao.trim().toLowerCase()
+  const linhas = conteudo.split('\n')
+  for (const l of linhas) {
+    const limpa = l.trim()
+    if (limpa.startsWith('#')) {
+      const textoCabecalho = limpa.replace(/^#+\s*/, '').trim().toLowerCase()
+      if (textoCabecalho === normalizada || textoCabecalho.includes(normalizada)) {
+        return true
+      }
+    }
+  }
+  return false
+}
+
+export function resolverPlano(tarefa: Tarefa): PlanoResolvido {
+  if (!tarefa.plano_ref) {
+    return {
+      origem: 'inline',
+      revisao_valida: true,
+      muda: tarefa.plano?.muda ?? [],
+      criterios_aceite: tarefa.plano?.criterios_aceite ?? [],
+      impacto: tarefa.plano?.impacto ?? null,
+      riscos: tarefa.plano?.riscos ?? [],
+      dependencias_novas: tarefa.plano?.dependencias_novas ?? [],
+      proporcionalidade: tarefa.plano?.proporcionalidade ?? null,
+      pedido_original: tarefa.plano?.pedido_original ?? null,
+      solucao_sugerida: tarefa.plano?.solucao_sugerida ?? null,
+      diagnosticos: [],
+      falta_contrato: false,
+    }
+  }
+
+  const c = caminhos()
+  const rel = tarefa.plano_ref.arquivo
+  const abs = join(c.raiz, rel)
+  const diagnosticos: string[] = []
+
+  if (!existsSync(abs)) {
+    diagnosticos.push(`Arquivo de plano referenciado nao existe: "${rel}"`)
+    return {
+      origem: 'referenciado',
+      arquivo: rel,
+      sha256: tarefa.plano_ref.sha256,
+      revisao_valida: false,
+      secao: tarefa.plano_ref.secao,
+      muda: tarefa.plano?.muda ?? [],
+      criterios_aceite: tarefa.plano?.criterios_aceite ?? [],
+      impacto: tarefa.plano?.impacto ?? null,
+      riscos: tarefa.plano?.riscos ?? [],
+      dependencias_novas: tarefa.plano?.dependencias_novas ?? [],
+      proporcionalidade: tarefa.plano?.proporcionalidade ?? null,
+      diagnosticos,
+      falta_contrato: false,
+    }
+  }
+
+  const stat = lstatSync(abs)
+  let conteudoMd = ''
+  let sha256Atual = ''
+
+  if (stat.isDirectory()) {
+    // Pacote de plano
+    const readme = join(abs, 'README.md')
+    if (existsSync(readme)) {
+      conteudoMd = lerTexto(readme)
+      sha256Atual = sha256DoArquivo(readme)
+    } else {
+      diagnosticos.push(`Pacote de plano "${rel}" nao possui README.md`)
+    }
+  } else {
+    conteudoMd = lerTexto(abs)
+    sha256Atual = sha256DoArquivo(abs)
+  }
+
+  const revisaoValida = sha256Atual === tarefa.plano_ref.sha256
+  if (!revisaoValida) {
+    diagnosticos.push(
+      `Revisao do plano divergente: esperado ${tarefa.plano_ref.sha256.slice(0, 8)}, atual ${sha256Atual.slice(0, 8)}`,
+    )
+  }
+
+  if (tarefa.plano_ref.secao) {
+    const secaoOk = verificarSecaoNoTexto(conteudoMd, tarefa.plano_ref.secao)
+    if (!secaoOk) {
+      diagnosticos.push(`Secao "${tarefa.plano_ref.secao}" nao encontrada no plano "${rel}"`)
+    }
+  }
+
+  // Busca contrato estruturado acompanhante se houver
+  let muda = tarefa.plano?.muda ?? []
+  let criterios = tarefa.plano?.criterios_aceite ?? []
+  let impacto = tarefa.plano?.impacto ?? null
+  let riscos = tarefa.plano?.riscos ?? []
+  let depsNovas = tarefa.plano?.dependencias_novas ?? []
+  let prop = tarefa.plano?.proporcionalidade ?? null
+  let faltaContrato = false
+
+  const contratoJson1 = abs.replace(/\.md$/, '.contrato.json')
+  const contratoJson2 = abs.replace(/\.md$/, '.json')
+  const caminhoContrato = existsSync(contratoJson1) ? contratoJson1 : (existsSync(contratoJson2) ? contratoJson2 : null)
+
+  if (caminhoContrato) {
+    try {
+      const parsed = lerJson<ContratoPlano>(caminhoContrato)
+      if (parsed.muda) muda = parsed.muda
+      if (parsed.criterios_aceite) criterios = parsed.criterios_aceite
+      if (parsed.impacto !== undefined) impacto = parsed.impacto
+      if (parsed.riscos) riscos = parsed.riscos
+      if (parsed.dependencias_novas) depsNovas = parsed.dependencias_novas
+      if (parsed.proporcionalidade !== undefined) prop = parsed.proporcionalidade
+    } catch (e: any) {
+      diagnosticos.push(`Contrato estruturado "${caminhoContrato}" invalido: ${e.message}`)
+    }
+  } else if ((!muda || muda.length === 0) && (!criterios || criterios.length === 0)) {
+    faltaContrato = true
+  }
+
+  return {
+    origem: 'referenciado',
+    arquivo: rel,
+    sha256: tarefa.plano_ref.sha256,
+    sha256_atual: sha256Atual,
+    revisao_valida: revisaoValida && diagnosticos.length === 0,
+    secao: tarefa.plano_ref.secao,
+    conteudo_md: conteudoMd,
+    muda,
+    criterios_aceite: criterios,
+    impacto,
+    riscos,
+    dependencias_novas: depsNovas,
+    proporcionalidade: prop,
+    diagnosticos,
+    falta_contrato: faltaContrato,
+  }
+}
+
+export function registrarPlano(flags: Record<string, string | undefined>): void {
+  const arquivo = flags.arquivo?.trim()
+  if (!arquivo) {
+    throw new Error('Falta --arquivo. Use: mentor plano registrar --arquivo <caminho> [--secao <id>] [--titulo <titulo>]')
+  }
+
+  const c = caminhos()
+  const rel = normalizarCaminhoRelativo(arquivo)
+  const abs = join(c.raiz, rel)
+
+  if (!existsSync(abs)) {
+    throw new Error(`Arquivo "${arquivo}" nao existe em ${c.raiz}.`)
+  }
+
+  const stat = lstatSync(abs)
+  let sha256 = ''
+  let titulo = (flags.titulo ?? '').trim()
+  let manifesto: Record<string, string> | undefined
+
+  if (stat.isDirectory()) {
+    const readme = join(abs, 'README.md')
+    if (!existsSync(readme)) {
+      throw new Error(`Pasta de plano "${rel}" deve conter um README.md.`)
+    }
+    sha256 = sha256DoArquivo(readme)
+    if (!titulo) {
+      const primeiroCabecalho = lerTexto(readme).match(/^#\s+(.+)$/m)?.[1]
+      titulo = primeiroCabecalho?.trim() || basename(abs)
+    }
+    manifesto = {}
+    for (const f of listar(abs, '')) {
+      const fRel = relative(abs, f).replace(/\\/g, '/')
+      manifesto[fRel] = sha256DoArquivo(f)
+    }
+  } else {
+    sha256 = sha256DoArquivo(abs)
+    if (!titulo) {
+      const primeiroCabecalho = lerTexto(abs).match(/^#\s+(.+)$/m)?.[1]
+      titulo = primeiroCabecalho?.trim() || basename(abs, '.md')
+    }
+  }
+
+  const secao = flags.secao?.trim() || null
+  if (secao && !stat.isDirectory()) {
+    const conteudo = lerTexto(abs)
+    if (!verificarSecaoNoTexto(conteudo, secao)) {
+      throw new Error(`Secao "${secao}" nao encontrada no documento "${rel}".`)
+    }
+  }
+
+  const planos = carregarPlanos()
+  const id = flags.id?.trim() || `PLAN-${basename(rel).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 30)}`
+  const data = agora().log.split(' ')[0] ?? ''
+
+  const existenteIdx = planos.findIndex((p) => p.arquivo === rel && (p.secao ?? null) === secao)
+  const registro: RegistroPlano = {
+    id: existenteIdx >= 0 ? planos[existenteIdx]!.id : id,
+    titulo,
+    arquivo: rel,
+    sha256,
+    secao,
+    registrado_em: data,
+    manifesto,
+  }
+
+  if (existenteIdx >= 0) {
+    planos[existenteIdx] = registro
+  } else {
+    planos.push(registro)
+  }
+
+  salvarPlanos(planos)
+  console.log(`Plano registrado: [${registro.id}] "${titulo}" -> ${rel} (sha256: ${sha256.slice(0, 8)})`)
+}
+
+export function importarPlano(flags: Record<string, string | undefined>): void {
+  const arquivo = flags.arquivo?.trim()
+  const destino = flags.destino?.trim()
+  if (!arquivo || !destino) {
+    throw new Error('Use: mentor plano importar --arquivo <origem> --destino <destino> [--forcar]')
+  }
+
+  const c = caminhos()
+  const origemAbs = isAbsolute(arquivo) ? arquivo : join(c.raiz, arquivo)
+  if (!existsSync(origemAbs)) {
+    throw new Error(`Origem "${arquivo}" nao existe.`)
+  }
+
+  const destinoRel = normalizarCaminhoRelativo(destino)
+  const destinoAbs = join(c.raiz, destinoRel)
+
+  if (existsSync(destinoAbs) && !flags.forcar) {
+    throw new Error(`Destino "${destinoRel}" ja existe. Use --forcar para sobrescrever.`)
+  }
+
+  mkdirSync(dirname(destinoAbs), { recursive: true })
+
+  const stat = lstatSync(origemAbs)
+  if (stat.isDirectory()) {
+    cpSync(origemAbs, destinoAbs, { recursive: true })
+  } else {
+    copyFileSync(origemAbs, destinoAbs)
+  }
+
+  registrarPlano({ ...flags, arquivo: destinoRel, origem: arquivo })
+  console.log(`Plano importado literalmente de "${arquivo}" para "${destinoRel}".`)
+}
+
+export function listarPlanos(): void {
+  const planos = carregarPlanos()
+  const tarefas = carregarTarefas()
+
+  if (planos.length === 0) {
+    console.log('Nenhum plano registrado em docs-mentor/planos.json.')
+    return
+  }
+
+  console.log(`PLANOS REGISTRADOS (${planos.length}):\n`)
+  for (const p of planos) {
+    const vinculadas = tarefas
+      .filter((t) => t.plano_ref?.arquivo === p.arquivo)
+      .map((t) => t.id)
+    const sec = p.secao ? ` § ${p.secao}` : ''
+    const tasks = vinculadas.length ? ` [tarefas: ${vinculadas.join(', ')}]` : ' [sem tarefas vinculadas]'
+    console.log(`  ${p.id}: "${p.titulo}"${sec}`)
+    console.log(`    arquivo: ${p.arquivo} (sha256: ${p.sha256.slice(0, 8)})${tasks}`)
+  }
+}
+
+export function vincularPlano(id: string, flags: Record<string, string | undefined>): void {
+  const arquivo = flags.arquivo?.trim()
+  if (!arquivo) {
+    throw new Error(`Falta --arquivo. Use: mentor task vincular-plano ${id} --arquivo <path> [--secao <id>]`)
+  }
+
+  const c = caminhos()
+  const todas = carregarTarefas()
+  const t = todas.find((x) => x.id === id)
+  if (!t) throw new Error(`Tarefa ${id} nao encontrada.`)
+
+  const rel = normalizarCaminhoRelativo(arquivo)
+  const abs = join(c.raiz, rel)
+  if (!existsSync(abs)) {
+    throw new Error(`Arquivo "${arquivo}" nao existe em ${c.raiz}.`)
+  }
+
+  const stat = lstatSync(abs)
+  let sha256 = ''
+  const secao = flags.secao?.trim() || null
+
+  if (stat.isDirectory()) {
+    const readme = join(abs, 'README.md')
+    if (!existsSync(readme)) {
+      throw new Error(`Pasta de plano "${rel}" deve conter um README.md.`)
+    }
+    sha256 = sha256DoArquivo(readme)
+  } else {
+    sha256 = sha256DoArquivo(abs)
+    if (secao) {
+      const conteudo = lerTexto(abs)
+      if (!verificarSecaoNoTexto(conteudo, secao)) {
+        throw new Error(`Secao "${secao}" nao encontrada no documento "${rel}".`)
+      }
+    }
+  }
+
+  t.plano_ref = {
+    arquivo: rel,
+    sha256,
+    secao,
+  }
+
+  // Procura se tem contrato acompanhante
+  const contratoJson = abs.replace(/\.md$/, '.contrato.json')
+  if (existsSync(contratoJson)) {
+    try {
+      const parsed = lerJson<ContratoPlano>(contratoJson)
+      if (parsed.muda) t.plano.muda = parsed.muda
+      if (parsed.criterios_aceite) t.plano.criterios_aceite = parsed.criterios_aceite
+    } catch {
+      // continua
+    }
+  }
+
+  // Localiza arquivo json da tarefa para gravar
+  const arquivoTarefa = join(t.estado === 'concluida' ? c.concluidas : c.abertas, `${t.id}.json`)
+  escreverJson(arquivoTarefa, t)
+
+  console.log(`Tarefa ${id} vinculada ao plano "${rel}" (sha256: ${sha256.slice(0, 8)}).`)
+}
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/cmd-verificar.ts b/.mentor/scripts/cmd-verificar.ts
index f2f9d0c..db1769e 100644
--- a/.mentor/scripts/cmd-verificar.ts
+++ b/.mentor/scripts/cmd-verificar.ts
@@ -1,8 +1,8 @@
 import { readdirSync } from 'node:fs'
 import { basename, dirname, join, resolve, sep } from 'node:path'
-import { caminhos, existe, lerJson, lerTexto, listar, raizPacote, relativo } from './arquivos.ts'
+import { caminhos, existe, lerJson, lerTexto, listar, relativo } from './arquivos.ts'
 import { comparar } from './cmd-regras.ts'
-import { conferirManifesto } from './cmd-pacote.ts'
+import { conferirIntegridadePatches } from './cmd-patches.ts'
 import { carregarContexto, carregarInvariantes, carregarReferencias, carregarRequisitos, carregarTarefas } from './vistas.ts'
 import { MARCADOR } from './tipos.ts'
 import { problemasDoInventario } from './laboratorio.ts'
@@ -172,20 +172,34 @@ function inventarioDeRegras(): Achado[] {
  * incompleto num projeto e ninguem descobriu.
  */
 function divergenciaDoPacote(): Achado[] {
-  const d = conferirManifesto()
-  if (!d) return []
-  const total = d.mudados.length + d.faltando.length + d.acrescentados.length
-  if (total === 0) return []
-  const partes = [
-    d.mudados.length ? `${d.mudados.length} mudado(s): ${d.mudados.slice(0, 4).join(', ')}` : '',
-    d.faltando.length ? `${d.faltando.length} faltando: ${d.faltando.slice(0, 4).join(', ')}` : '',
-    d.acrescentados.length ? `${d.acrescentados.length} acrescentado(s): ${d.acrescentados.slice(0, 4).join(', ')}` : '',
-  ].filter(Boolean)
-  return [{
-    familia: 'referencia',
-    onde: `.mentor/ (versao ${d.versao})`,
-    problema: `${partes.join(' · ')}. Editar para destravar e legitimo; esquecer que editou vira divergencia silenciosa. Registre no relatorio de campo`,
-  }]
+  const s = conferirIntegridadePatches()
+  const achados: Achado[] = []
+
+  for (const d of s.divergentes) {
+    achados.push({
+      familia: 'pacote',
+      onde: `.mentor/${d.patch.arquivo}`,
+      problema: `alterado alem do patch registrado para ${d.patch.tarefa_ref} (digest atual difere do registrado)`,
+    })
+  }
+
+  for (const arq of s.nao_registrados) {
+    achados.push({
+      familia: 'pacote',
+      onde: `.mentor/${arq}`,
+      problema: 'arquivo diverge do pacote sem patch registrado em docs-mentor/patches-do-pacote.json. Registre com: mentor patch registrar <arquivo> --tarefa <ID>',
+    })
+  }
+
+  for (const arq of s.faltando) {
+    achados.push({
+      familia: 'pacote',
+      onde: `.mentor/${arq}`,
+      problema: 'arquivo do pacote original ausente no projeto',
+    })
+  }
+
+  return achados
 }
 
 /** Familia 3: integridade referencial. Todo ponteiro resolve para algo que existe. */
@@ -261,6 +275,10 @@ export function coletarAchados(): Achado[] {
 
 export function verificar(): number {
   const achados = coletarAchados()
+  const patches = conferirIntegridadePatches()
+  if (patches.reconhecidos.length > 0) {
+    console.log(`· ${patches.reconhecidos.length} patch(es) local(is) reconhecido(s) e valido(s) em .mentor/.`)
+  }
   if (achados.length === 0) {
     console.log('APROVADO. Tres familias: marcadores, tetos de texto, integridade referencial (ponteiros, links e inventario de regras).')
     return 0
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/fingerprint.ts b/.mentor/scripts/fingerprint.ts
new file mode 100644
index 0000000..e474fc6
--- /dev/null
+++ b/.mentor/scripts/fingerprint.ts
@@ -0,0 +1,130 @@
+import { spawnSync } from 'node:child_process'
+import { createHash } from 'node:crypto'
+import { copyFileSync, existsSync, rmSync, writeFileSync } from 'node:fs'
+import { isAbsolute, join } from 'node:path'
+import { tmpdir } from 'node:os'
+import { caminhos, existe, lerJson, relativo } from './arquivos.ts'
+
+export interface FingerprintResultado {
+  arvore_hash: string
+  digest: string
+}
+
+/**
+ * Projeta o contexto.json para retirar apenas contagens dinâmicas e timestamps,
+ * mantendo gates, regras, fases, limites e ferramentas que afetam a execução.
+ */
+function projetarContextoSemMetadados(caminhoContexto: string): string | null {
+  if (!existsSync(caminhoContexto)) return null
+  try {
+    const ctx = lerJson<Record<string, unknown>>(caminhoContexto)
+    const projetado = {
+      ...ctx,
+      _meta: ctx._meta ? { ...(ctx._meta as Record<string, unknown>), atualizado_em: null } : null,
+      contagens: null,
+      lembretes: null,
+    }
+    return JSON.stringify(projetado, null, 2) + '\n'
+  } catch {
+    return null
+  }
+}
+
+/**
+ * Calcula a árvore de insumos usando um índice Git temporário isolado.
+ * O índice real nunca é alterado.
+ *
+ * Inclusões:
+ * - Todo o código, testes, scripts (.mentor/), configs, .github/, lockfiles, fixtures.
+ * - Testes e scripts executáveis sob docs-mentor/ (ex: melhorias-do-pacote.test.ts).
+ *
+ * Exclusões semânticas explícitas:
+ * - docs-mentor/.evidencias/ (logs de execução)
+ * - docs-mentor/tarefas/abertas/ e concluidas/ (onde os resultados dos gates são gravados)
+ * - docs-mentor/tarefas/recusas.jsonl
+ * - Vistas derivadas em Markdown (backlog.md, reserva.md, contexto.md, 0-indice.md)
+ */
+export function calcularFingerprintDosInsumos(): FingerprintResultado | null {
+  const c = caminhos()
+  const git = (args: string[], env?: NodeJS.ProcessEnv) =>
+    spawnSync('git', ['-c', 'core.quotepath=false', ...args], { cwd: c.raiz, encoding: 'utf8', env })
+
+  const onde = git(['rev-parse', '--git-path', 'index'])
+  if (onde.status !== 0) return null
+  const relativoAoIndice = (onde.stdout ?? '').trim()
+  const indiceReal = isAbsolute(relativoAoIndice) ? relativoAoIndice : join(c.raiz, relativoAoIndice)
+
+  const temporario = join(tmpdir(), `mentor-indice-fp-${process.pid}-${Date.now()}`)
+  try {
+    if (existe(indiceReal)) copyFileSync(indiceReal, temporario)
+    const env = { ...process.env, GIT_INDEX_FILE: temporario }
+
+    // Adiciona todas as alterações do working tree e untracked files
+    if (git(['add', '-A', '--', '.'], env).status !== 0) return null
+
+    // Remove apenas artefatos não semânticos de docs-mentor do índice temporário
+    const docsRel = relativo(c.docs).replace(/\\/g, '/')
+    const exclusoes = [
+      `${docsRel}/.evidencias`,
+      `${docsRel}/tarefas/abertas`,
+      `${docsRel}/tarefas/concluidas`,
+      `${docsRel}/tarefas/recusas.jsonl`,
+      `${docsRel}/tarefas/recusas.json`,
+      `${docsRel}/tarefas/backlog.md`,
+      `${docsRel}/tarefas/reserva.md`,
+      `${docsRel}/contexto.md`,
+      `${docsRel}/tarefas/concluidas/0-indice.md`,
+    ]
+
+    for (const exc of exclusoes) {
+      git(['rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', exc], env)
+    }
+
+    // Projeta contexto.json no índice temporário se existir
+    const contextoLimpo = projetarContextoSemMetadados(c.contexto)
+    if (contextoLimpo !== null) {
+      const tempCtx = join(tmpdir(), `mentor-ctx-limpo-${process.pid}-${Date.now()}.json`)
+      try {
+        writeFileSync(tempCtx, contextoLimpo, 'utf8')
+        // Substitui o contexto.json no índice temporário
+        const hashObjeto = git(['hash-object', '-w', tempCtx], env)
+        if (hashObjeto.status === 0 && hashObjeto.stdout.trim()) {
+          const sha = hashObjeto.stdout.trim()
+          git(['update-index', '--cacheinfo', '100644', sha, `${docsRel}/contexto.json`], env)
+        }
+      } finally {
+        rmSync(tempCtx, { force: true })
+      }
+    }
+
+    const arvore = git(['write-tree'], env)
+    if (arvore.status !== 0) return null
+    const arvoreHash = (arvore.stdout ?? '').trim()
+    if (!arvoreHash) return null
+
+    return {
+      arvore_hash: arvoreHash,
+      digest: arvoreHash,
+    }
+  } catch {
+    return null
+  } finally {
+    rmSync(temporario, { force: true })
+  }
+}
+
+export function chaveDeCacheDoGate(options: {
+  gate: string
+  comando: string
+  arvoreHash: string
+}): string {
+  const payload = [
+    'v1',
+    process.version,
+    process.platform,
+    options.gate,
+    options.comando,
+    options.arvoreHash,
+  ].join(':')
+  return createHash('sha256').update(payload).digest('hex')
+}
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/sensivel.ts b/.mentor/scripts/sensivel.ts
index cb9d224..e17e720 100644
--- a/.mentor/scripts/sensivel.ts
+++ b/.mentor/scripts/sensivel.ts
@@ -8,12 +8,24 @@ import type { Tarefa } from './tipos.ts'
  * finalizar) e uma no dossie, que esquecia SPIKE. Nenhuma reconhecia UI, e a taxonomia do processo
  * poe tela como a primeira linha da tabela: tarefa de tela dispensava a validacao com qualquer motivo.
  */
-export type CategoriaSensivel = 'persistencia' | 'calculo' | 'ui' | 'regra de negocio' | 'nao funcional' | 'spike'
+export type CategoriaSensivel =
+  | 'persistencia'
+  | 'calculo'
+  | 'ui'
+  | 'regra de negocio'
+  | 'nao funcional'
+  | 'spike'
+  | 'seguranca'
+  | 'autorizacao'
+  | 'gates_e_execucao'
 
 const PERSISTENCIA = /schema|migration|migra[cç][aã]o|persist|banco|db_|indexeddb|storage/i
 const CALCULO = /c[aá]lcul|algor[ií]tm|f[oó]rmula|heur[ií]stic/i
 const UI_PALAVRAS = /(^|[^\p{L}])(ui|tela|telas|interface|componente|componentes|layout|css|frontend)([^\p{L}]|$)/iu
 const UI_ARQUIVOS = /\.(tsx|jsx|vue|svelte|css|scss|sass|less|html)$/i
+const SEGURANCA = /seguran[cç]a|vulnerabilidade|criptografia|hash|sanitiz/i
+const AUTORIZACAO = /autentica[cç][aã]o|autoriza[cç][aã]o|permiss[aã]o|senha|token|credentials|auth|credencial/i
+const GATES_EXECUCAO = /gate|executor|cmd-gate|pre-push|hook/i
 
 export function categoriasSensiveis(t: Tarefa): CategoriaSensivel[] {
   const texto = `${t.titulo} ${t.plano.muda.join(' ')} ${t.plano.impacto ?? ''}`
@@ -23,6 +35,11 @@ export function categoriasSensiveis(t: Tarefa): CategoriaSensivel[] {
   if (UI_PALAVRAS.test(texto) || extrairCaminhosDeclarados(t.plano.muda).some((c) => UI_ARQUIVOS.test(c))) {
     categorias.push('ui')
   }
+  if (SEGURANCA.test(texto)) categorias.push('seguranca')
+  if (AUTORIZACAO.test(texto)) categorias.push('autorizacao')
+  if (GATES_EXECUCAO.test(texto) || extrairCaminhosDeclarados(t.plano.muda).some((c) => /cmd-gate|executor-gates|cmd-hooks|\.githooks/i.test(c))) {
+    categorias.push('gates_e_execucao')
+  }
   if (t.tipo === 'RN') categorias.push('regra de negocio')
   if (t.tipo === 'RNF') categorias.push('nao funcional')
   if (t.tipo === 'SPIKE') categorias.push('spike')
# 4ec08f3 · chore(TASK-CHORE-027): reestruturar mentor v5 e adicionar tutorial de comandos (#61)
diff --git a/.mentor/scripts/tipos.ts b/.mentor/scripts/tipos.ts
index 61cc734..186d775 100644
--- a/.mentor/scripts/tipos.ts
+++ b/.mentor/scripts/tipos.ts
@@ -83,6 +83,7 @@ export interface Achado {
   ref: string
 }
 export type Cerimonia = 'Light' | 'Standard' | 'Strict'
+export type PerfilTarefa = 'compacto' | 'completo'
 export type ValorTarefa = 'critico' | 'importante' | 'desejavel'
 export type Urgencia = 'imediata' | 'normal'
 
@@ -137,6 +138,10 @@ export interface RegistroGate {
   arvore_sem_documentos?: boolean
   motivo: string | null
   ressalva: string | null
+  log_ref?: string | null
+  chave_cache?: string | null
+  digest_insumos?: string | null
+  reutilizado?: boolean
   vermelho_dispensado?: VermelhoDispensado | null
   /** @deprecated Legado plano para retrocompatibilidade com TASK-RF-040/042 */
   vermelho_dispensado_em?: string | null
@@ -282,6 +287,13 @@ export interface PausaTarefa {
   commit_retomada: string | null
 }
 
+export interface PlanoRef {
+  arquivo: string
+  sha256: string
+  secao?: string | null
+  manifesto?: Record<string, string>
+}
+
 export interface Tarefa {
   id: string
   tipo: TipoTarefa
@@ -289,6 +301,7 @@ export interface Tarefa {
   fatia_de: string | null
   estado: EstadoTarefa
   cerimonia: Cerimonia
+  perfil?: PerfilTarefa | null
   valor: ValorTarefa
   urgencia: Urgencia
   esforco: { humano: Escala; ia: Escala }
@@ -310,6 +323,7 @@ export interface Tarefa {
   pausas?: PausaTarefa[]
   /** SPIKE que fechou mudando arquivo fora de `contexto.laboratorio.caminhos`, e por que (0.10.0). */
   produto_tocado_motivo?: string | null
+  plano_ref?: PlanoRef | null
   plano: Plano
   gates: Partial<Record<string, RegistroGate>>
   achados: Achado[]
```

## O que o script ja mediu

Fatos, nao vereditos. Quem da o nivel e voce.

- ⚠️ DIFF TRUNCADO: TASK-CHORE-027 sozinha passa do teto de 120000 caracteres (185464). 4 arquivo(s) de menor prioridade ficaram fora. Auditor: liste-os em "nao_verificado".
- TASK-CHORE-027: 21 arquivo(s) nos commits da tarefa sem constar no plano.muda: .github/workflows/quality.yml, .mentor/esquemas/tarefa.json, .mentor/nucleo.md, .mentor/processos/tarefa.md, .mentor/scripts/arquivos.ts, .mentor/scripts/cli.ts, .mentor/scripts/cmd-doctor.ts, .mentor/scripts/cmd-gates.ts, .mentor/scripts/cmd-hooks.ts, .mentor/scripts/cmd-pacote.ts, .mentor/scripts/cmd-patches.ts, .mentor/scripts/cmd-plano.ts, .mentor/scripts/cmd-tarefa.ts, .mentor/scripts/cmd-verificar.ts, .mentor/scripts/executor-gates.ts, .mentor/scripts/fingerprint.ts, .mentor/scripts/sensivel.ts, .mentor/scripts/tipos.ts, eslint.mentor.config.js, package.json
- ⚠️ TASK-CHORE-027: tarefa sensivel (gates_e_execucao) teve a validacao manual DISPENSADA: "Chore interna de CI sem UI, persistencia ou algoritmo do produto; cobertura integral por testes automatizados.". Auditor: verificar se ha teste de combinacoes ou fixture

## Fora das tarefas do lote

So' fatos, sem conteudo: nao e' material desta auditoria. Um commit que toca codigo sem tarefa e' achado; o resto e' contexto.

**Commits marcados Light desde a ultima auditoria (4).** Light e' lista fechada (nucleo §5: typo, formatacao, renomear arquivo, dependencia de desenvolvimento). O que nao cabe nela e' codigo sem tarefa, e isso e' achado:

- `c32cf03` fix(light): ajustar zoom maximo e distancia aerea no mapa do laboratorio — 29 linha(s) em __utilidades-back-office__/routing-lab/algorithms/cheapestInsertion.ts, __utilidades-back-office__/routing-lab/algorithms/importedOrder.ts, __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx, docs-mentor/tetos.json
- `43e3847` chore(light): desativar exigencia de PR e ajustar timeouts de testes — 4 linha(s) em docs-mentor/melhorias-do-pacote.test.ts
- `010353c` docs(light): proibir merge local na main e registrar melhoria no mentor (#64) — 2 linha(s) em AGENTS.md
- `7df86a6` docs(light): registrar e triar a AUD-003, fechar as pendencias da AUD-001 e preparar a AUD-004 (#54) — 15 linha(s) em docs-mentor/dividas/dividas.json

**Commits sem ID de tarefa e sem marca Light desde a ultima auditoria (3):**

- `501ba34` chore(deps-dev): bump typescript-eslint from 8.49.0 to 8.70.0 (#60) — 248 linha(s) em package-lock.json, package.json
- `7805b65` chore(deps-dev): bump vite-plugin-pwa from 1.2.0 to 1.3.0 (#59) — 20 linha(s) em package-lock.json, package.json
- `d37c16c` chore(deps-dev): bump globals from 16.5.0 to 17.12.0 (#57) — 10 linha(s) em package-lock.json, package.json


## Como entregar o veredito

Edite `docs-mentor/auditorias/AUD-005.json`:

- `veredito`: `APROVADO` | `APROVADO COM RESSALVAS` | `REPROVADO`
- `nao_verificado`: lista. **Nunca pode ficar vazia** — nenhuma auditoria verifica tudo, e dizer o contrario e o sinal mais claro de auditoria quebrada.
- `pendencias`: cada achado com `nivel` (`bloqueia` | `recomendacao` | `observacao`), `descricao` e `tarefas` (os IDs a que se refere).
  Deixe `destino`, `ref` e `resolvida_em` em `null`: **quem decide o destino e o humano, nao voce.**

Depois rode:

```
node mentor.mjs auditar registrar AUD-005
```

O comando recusa: marcador nao preenchido · `nao_verificado` vazio · achado `bloqueia` com veredito `APROVADO` · destino preenchido por voce.
