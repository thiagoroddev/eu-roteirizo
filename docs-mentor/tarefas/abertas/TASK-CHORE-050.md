# TASK-CHORE-050 · F3 da CHORE-047: revisao de task antes do Portao 2

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

**Pedido:** o desenho do rascunho `docs-mentor/rascunhos/2026-10-06--revisao-de-task.md` (revisao leve so do codigo
criado e alterado pela tarefa, sem documentacao, antes de fechar; mais abrangente que lint, com SOLID e padroes de
projeto; conferindo os RNF, a comecar pela RNF-21, de logs). Em 06/10/26 a CHORE-047 virou epico, e esta e a fatia
dela.

**Problema:** entre a auditoria pelo guia (pesada, ignorada pelo custo) e a REV (dossie por area do guia e parecer
formal), nada confere em toda tarefa se o codigo novo segue as convencoes e o desenho do projeto. O multirao de UI
(rascunho `2026-10-06--multirao-de-ui.md`) lista dezenas de desvios que entraram assim, tarefa a tarefa.

### Desenho

`node mentor.mjs task revisar <ID>`:

1. **Escopo:** `git diff` de `commit_base` ate a arvore atual, incluindo o nao commitado e os arquivos novos nao
   rastreados. So codigo (`arquivoEhCodigo`), sem `docs-mentor/` e sem `.md`. Com as faixas de linhas adicionadas
   (`git diff -U0`).
2. **Camada mecanica:** roda o comando declarado em `contexto.revisao_de_task.lint_json` (neste projeto,
   `npx eslint -f json`) nos arquivos tocados e guarda so as mensagens que caem em linha adicionada. O legado do mesmo
   arquivo nao aparece. Sem declaracao, a saida diz "camada mecanica nao declarada" e nao finge verde.
3. **Pacote para a IA** (saida do comando, fora do repositorio): o diff, quem importa os exports alterados
   (`git grep`), o inventario de reuso pelos globs de `contexto.revisao_de_task.inventario`, os RNF vigentes de
   `requisitos.json` (RNF novo entra sem mudar a ferramenta) e o roteiro fixo da skill `revisao`, no modo leve:
   - **reuso:** ja existe componente, funcao ou tipo que faz isso?
   - **SOLID e coesao:** responsabilidade unica; abstracao so onde ha troca real;
   - **padroes de projeto:** algum padrao resolveria um problema **presente no diff**? E o contrario: padrao aplicado
     sem o problema existir (YAGNI) tambem e achado;
   - **acoplamento e duplicacao;**
   - **legibilidade e testabilidade;**
   - **erros e bordas:** vazio, falha, entrada inesperada;
   - **RNF declarados:** a comecar pela RNF-21 (logs com pino, sem dado pessoal, RNF-20).
4. **Registro:** `task revisar <ID> --registrar <arquivo.json>` aceita no maximo 5 achados, cada um com nivel
   (`bloqueante`, `recomendacao` ou `observacao`, os nomes de `processos/revisao.md`), arquivo, linha, problema,
   sugestao e destino (corrigir na tarefa, divida tecnica, tarefa nova ou descartar, com motivo). Achado sem problema
   concreto no codigo desta tarefa nao conta. Grava em `tarefa.revisao_de_task` com o digest do diff, a duracao e o
   numero de linhas adicionadas.
5. **Fechamento:** o `task finalizar` de tarefa Standard ou Strict que toca codigo do produto, sem revisao ou com
   revisao vencida (o diff mudou depois), **avisa em perfil prototipo e barra em perfil estrito**
   (`politica-rigor.ts`). Achado bloqueante sem destino barra nos dois. Light e melhoria exclusiva do mentor ficam
   dispensadas.

### Decisoes dos pontos "em aberto" do rascunho (a confirmar no Portao 1)

- **Barrar ou avisar:** avisa em prototipo (este projeto) e barra em estrito.
- **Quando roda:** Standard e Strict; Light nao.
- **Como medir que e leve:** grava a duracao e o tamanho do diff. Tokens nao tem medida automatica; o limite de 5
  achados e o escopo so no diff seguram o custo.
- **Multirao de UI:** o inventario dele alimenta `revisao_de_task.inventario`.

### O que muda

| Arquivo | Mudanca |
|---|---|
| `.mentor/scripts/cmd-revisar.ts` (novo) | escopo, filtro do lint, pacote e registro |
| `.mentor/scripts/cli.ts` | `task revisar` |
| `.mentor/scripts/cmd-tarefa.ts` | trava do `finalizar` por perfil |
| `.mentor/scripts/tipos.ts`, `.mentor/esquemas/tarefa.json`, `.mentor/esquemas/contexto.json` | `revisao_de_task` na tarefa e no contexto |
| `.mentor/skills/revisao/SKILL.md` | secao "Modo leve: revisao de task" |
| `.mentor/processos/revisao.md`, `.mentor/processos/tarefa.md` | uma linha cada: quando roda e a diferenca para a REV |
| `docs-mentor/contexto.json` | `revisao_de_task` (`lint_json`, `inventario`) |
| `docs-mentor/melhorias-do-pacote.md`, `.test.ts`, `patches-do-pacote.json` | registro, testes C050, patches |

### Criterios de aceite

1. Escopo so com o codigo da tarefa, inclusive nao commitado e arquivo novo, sem docs (C050-1).
2. Lint filtrado pelas linhas adicionadas; sem declaracao, "nao declarada" (C050-2).
3. `--registrar` recusa mais de 5 achados, nivel invalido e achado incompleto, e grava com o digest (C050-3).
4. Trava do `finalizar` por perfil, com revisao vencida e bloqueante sem destino (C050-4).
5. RNF vigentes no pacote (C050-5).

### Discordancia

- **Fora desta fatia, as regras de ESLint de convencao** (`<button>` nativo fora de `components/ui`, cor solta, texto
  fora de `UI_LABELS`). Sao codigo do produto: cabem no multirao de UI ou numa tarefa do projeto. Esta fatia so le o
  lint que o projeto declarar.
- **Nao e revisao independente:** quem revisa e a mesma sessao que escreveu. Nao substitui a REV quando ela for
  exigida.
- **Ordem:** comeca depois da F2 (CHORE-049) integrada, porque as duas alteram `cmd-tarefa.ts` e `cli.ts`. O plano
  sera refinado nesse momento, com o codigo da F2 ja na main.

### Alternativas consideradas

| Pratica | Pegaria o caso? | Custo |
| :-- | :-- | :-- |
| REV (`auditar preparar --tarefa`) | Sim | Alto para toda tarefa; ja e ignorada pelo custo |
| ESLint com catraca (Betterer) no gate `lint` | Sim, so a camada mecanica | Regras sao do produto; ficam fora daqui |
| reviewdog / Danger.js | Sim, em PR | Fluxo sem PR; nao encaixa |
| `/code-review` nativo | Sim para desenho | Sem RNF e convencoes do projeto, sem evidencia gravada; o nucleo §9 diz que nao substitui |

### Proporcionalidade, impacto e avaliacao

- **Problema canonico:** revisao de codigo sobre o diff com catraca de convencoes.
- **Proporcionalidade:** pediram uma revisao leve, so do codigo da tarefa, mais abrangente que lint e conferindo os RNF;
  proponho um comando (um arquivo novo) que monta o pacote e grava ate 5 achados, mais a trava no finalizar por perfil.
  O que e do produto fica fora. Se passar de 12 arquivos, o registro e a trava do finalizar viram fatia separada.
- **Impacto:** CLI do mentor, esquemas, skill `revisao`. Em prototipo so avisa; nenhuma tarefa aberta fica bloqueada.
  Nenhum codigo do produto muda.
- **Riscos:** virar REV disfarcada (limite de 5, sem guia, so o diff); ruido do lint (filtro por linha); abstracao
  prematura sugerida (achado exige problema concreto); conflito com a F2 (ordem).
- **Decisoes:** regra do topo de `melhorias-do-pacote.md`; nucleo §2; ADR-001, ADR-004 e ADR-006 do produto como fonte
  das convencoes que o lint do projeto vai checar.
- **Reuso:** skill e processo `revisao`, `arquivoEhCodigo` (`cmd-hooks.ts`), `fingerprint.ts`, `politica-rigor.ts`,
  `localizarArquivoDaTarefa` (`executor-gates.ts`), `requisitos.json`.
- **Habilidades na execucao:** `revisao` (modo leve) e `test-design`.
- **Avaliacao:** planejamento moderado (incerteza nas decisoes em aberto; geral, medio); execucao moderada
  (acoplamento entre CLI, esquemas e skill; geral, medio). Esforco M/G.
<!-- mentor:plano:fim -->
