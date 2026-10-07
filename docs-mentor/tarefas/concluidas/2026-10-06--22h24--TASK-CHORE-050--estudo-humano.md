# TASK-CHORE-050 · F3 da CHORE-047: revisao de task, comando e pacote

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

**Pedido:** o desenho do rascunho `docs-mentor/rascunhos/planejamentos/2026-10-06--revisao-de-task.md` (revisao leve so do codigo
criado e alterado pela tarefa, sem documentacao, antes de fechar; mais abrangente que lint, com SOLID e padroes de
projeto; conferindo os RNF, a comecar pela RNF-21, de logs). Em 06/10/26 a CHORE-047 virou epico, e esta e a fatia
dela. Acrescimo do mantenedor no mesmo dia: "revisao de task deve carregar habilidades especificas de acordo com o
projeto e o que foi feito na task, se mexer no front, react, boas praticas dessas coisas sao conferidas, etc".

**Problema:** entre a auditoria pelo guia (pesada, ignorada pelo custo) e a REV (dossie por area do guia e parecer
formal), nada confere em toda tarefa se o codigo novo segue as convencoes, as boas praticas das tecnologias tocadas e
o desenho do projeto. O multirao de UI (rascunho `2026-10-06--multirao-de-ui.md`) lista dezenas de desvios que
entraram assim, tarefa a tarefa.

**Divisao:** esta fatia monta a revisao (escopo, camada mecanica, o que carregar e o pacote). O registro dos achados
como evidencia e a trava do `finalizar` ficaram na F4, TASK-CHORE-051, para esta fatia caber em 8 arquivos normativos.

### Desenho

`node mentor.mjs task revisar <ID>`:

1. **Escopo:** `git diff` de `commit_base` ate a arvore atual, com o nao commitado e os arquivos novos nao rastreados.
   So codigo (`arquivoEhCodigo`), sem `docs-mentor/` e sem `.md`, com as faixas de linhas adicionadas (`git diff -U0`).
2. **Camada mecanica:** roda `contexto.revisao_de_task.lint_json` (neste projeto, `npx eslint -f json`) nos arquivos
   tocados e guarda so as mensagens em linha adicionada. Sem declaracao, diz "camada mecanica nao declarada".
3. **O que carregar, conforme o que a tarefa tocou** (o acrescimo do mantenedor). Tres fontes, todas ja existentes:
   - **Habilidades do mentor por area tocada**, por uma tabela nova `HABILIDADES_DE_REVISAO` em
     `revisao-incremental.ts`, ao lado de `AREAS_DE_REVISAO`:

     | Tocou | Carrega |
     |---|---|
     | `.tsx`, `.jsx`, `.css`, componentes, paginas | `ui-design` |
     | `*.test.*`, `*.spec.*` | `test-design` |
     | storage, IndexedDB, schema, migracao | `data-modeling` |
     | `.github/workflows` | `github-ci` |
     | API, handlers, rotas de servidor | `contratos-de-api` |

     A tabela e gerada em `processos/revisao.md`, como a de areas.
   - **As habilidades que o proprio plano declarou** em `plano.habilidades.execucao`, somadas sem duplicar.
   - **Padroes de stack das ferramentas tocadas.** Cada item de `contexto.ferramentas` ganha `sinais` opcionais
     (pacotes importados e globs de arquivo). Exemplo: uma tarefa que mexe num `.tsx` que importa `react` e
     `react-leaflet` carrega os padroes de React, Tailwind e Leaflet.
   - E os **RNF vigentes** de `requisitos.json`.
   - **Quando busca e nao encontra, sugere a criacao no proprio pacote, com o comando** (pedido do mantenedor no
     Portao 1, 06/10/26), nunca em silencio:
     - ferramenta tocada sem padrao escrito: sugere `node mentor.mjs stack <ferramenta>` e mostra a dispensa declarada
       (nucleo §9: tocar a ferramenta carrega o padrao dela, e se ele nao existe, cria-lo e parte da tarefa);
     - pacote importado nos arquivos tocados que nenhuma ferramenta de `contexto.ferramentas` cobre: sugere declarar a
       ferramenta e escrever o padrao;
     - habilidade citada em `plano.habilidades.execucao` que nao existe em `.mentor/skills/` nem em
       `docs-mentor/skills/`: sugere criar a habilidade do projeto em `docs-mentor/skills/`.

     A sugestao vira achado de nivel `recomendacao` quando a IA registra a revisao (F4), com destino "corrigir na
     tarefa" ou "tarefa nova".
4. **Pacote para a IA** (saida do comando, fora do repositorio): o diff, quem importa os exports alterados
   (`git grep`), o inventario de reuso (`revisao_de_task.inventario`), **a lista do que carregar, com o motivo de cada
   item**, e o roteiro fixo da skill `revisao` no modo leve:
   - **reuso:** ja existe componente, funcao ou tipo que faz isso?
   - **boas praticas da area e da tecnologia:** as das habilidades e dos padroes carregados;
   - **SOLID e coesao;**
   - **padroes de projeto:** algum resolveria um problema **presente no diff**? E padrao aplicado sem o problema
     existir (YAGNI) tambem e achado;
   - **acoplamento e duplicacao;**
   - **legibilidade e testabilidade;**
   - **erros e bordas;**
   - **RNF declarados:** a comecar pela RNF-21 (logs com pino, sem dado pessoal).

   Achado so conta com problema concreto no codigo desta tarefa; no maximo 5.

### O que muda

| Arquivo | Mudanca |
|---|---|
| `.mentor/scripts/cmd-revisar.ts` (novo) | escopo, filtro do lint, selecao do que carregar e pacote |
| `.mentor/scripts/revisao-incremental.ts` | tabela `HABILIDADES_DE_REVISAO`, gerada em `processos/revisao.md`; a REV ve a mesma tabela sem mudar o que exige |
| `.mentor/scripts/cli.ts` | `task revisar` |
| `.mentor/scripts/tipos.ts`, `.mentor/esquemas/contexto.json` | `revisao_de_task { lint_json, inventario }` e `ferramentas[].sinais { pacotes, arquivos }` |
| `.mentor/skills/revisao/SKILL.md` | secao "Modo leve: revisao de task" |
| `.mentor/processos/revisao.md` | uma linha sobre a revisao de task e a tabela gerada |
| `docs-mentor/contexto.json` | `revisao_de_task` e `sinais` das ferramentas (React, TypeScript, Tailwind + shadcn, Leaflet, idb, Vitest + Testing Library, React Router, vite-plugin-pwa, SheetJS) |
| `docs-mentor/melhorias-do-pacote.md`, `.test.ts`, `patches-do-pacote.json` | registro, testes C050, patches |

### Criterios de aceite

1. Escopo so com o codigo da tarefa, inclusive nao commitado e arquivo novo, sem docs (C050-1).
2. Lint filtrado pelas linhas adicionadas; sem declaracao, "nao declarada" (C050-2).
3. `.tsx` carrega `ui-design` e os padroes de React e Tailwind; so teste carrega `test-design`; storage carrega
   `data-modeling`; area nao tocada nao carrega nada (C050-3).
4. Habilidades do plano somadas as da area, sem duplicar (C050-4).
5. O que falta vira sugestao de criacao com o comando: ferramenta sem padrao, pacote sem ferramenta declarada e
   habilidade do plano inexistente (C050-5).
6. RNF vigentes no pacote (C050-6).

### Discordancia

- **Boas praticas de ferramenta vivem nos padroes de stack do projeto, nao em skill do mentor.** O pacote e sem
  opiniao sobre ferramenta (`processos/padroes-de-stack.md`). Hoje so existe `padroes-de-stack/tailwind.md`. As outras
  11 ferramentas de `contexto.ferramentas` tem `padrao: null` com a mesma dispensa generica ("Uso padrao configurado
  via package.json/vite"). **Sem escrever ao menos `react.md` e `typescript.md`, a revisao de uma tarefa de front
  aplicaria o que o modelo acha de React, nao o que o projeto decidiu.** Recomendo uma tarefa de documentacao propria
  para esses dois, fora do epico, porque e conteudo do projeto e nao melhoria do mentor. Ate la, a revisao avisa
  que falta o padrao.
- **Leveza:** uma tarefa de front carrega `ui-design` (5,9 mil caracteres) e os padroes de React e Tailwind (cerca de
  3 mil cada): uns 12 mil caracteres. Bem abaixo da REV, mas cresce com a tarefa. Area nao tocada nao carrega nada.
- **Nao e revisao independente:** a mesma sessao que escreveu revisa. Nao substitui a REV quando ela for exigida.
- **Fora daqui:** as regras de ESLint de convencao (`<button>` nativo, cor solta, texto fora de `UI_LABELS`), que sao
  do produto (multirao de UI).
- **Ordem:** comeca depois da F2 (CHORE-049) integrada, porque as duas alteram `cli.ts`. O plano e refinado nesse
  momento.

### Alternativas consideradas

| Pratica | Pegaria o caso? | Custo |
| :-- | :-- | :-- |
| REV (`auditar preparar --tarefa`) | Sim | Alto para toda tarefa; ja e ignorada pelo custo |
| ESLint com catraca (Betterer) no gate `lint` | So a camada mecanica | Regras sao do produto; ficam fora daqui |
| Skills de boas praticas de React/TS dentro do mentor | Sim para o front | Contraria o pacote sem opiniao de ferramenta; envelhece com a ferramenta e vale para quem nao usa React |
| reviewdog / Danger.js | Sim, em PR | Fluxo sem PR; nao encaixa |
| `/code-review` nativo | Sim para desenho | Sem RNF, padroes e convencoes do projeto; nucleo §9 diz que nao substitui |

### Proporcionalidade, impacto e avaliacao

- **Problema canonico:** revisao de codigo sobre o diff com catraca de convencoes.
- **Proporcionalidade:** pediram uma revisao leve que confira boas praticas das areas e tecnologias tocadas e os RNF;
  proponho um comando novo que escolhe o que carregar a partir de registros que ja existem (areas de revisao,
  `contexto.ferramentas`, `plano.habilidades`) e monta o pacote. Registro e trava foram para a F4; os padroes de React
  e TypeScript (e das outras ferramentas que faltam), para a tarefa do projeto TASK-DOC-012.
- **Impacto:** CLI do mentor, tabela gerada a mais em `revisao-incremental.ts` (a REV nao muda o que exige), esquema
  do contexto, skill e processo de revisao. Nao grava nada na tarefa. Nenhum codigo do produto muda.
- **Riscos:** virar REV disfarcada (so o que a tarefa tocou, sem guia, 5 achados); sinal de ferramenta largo demais
  (testado caso a caso); ruido do lint (filtro por linha); conflito com a F2 (ordem).
- **Decisoes:** regra do topo de `melhorias-do-pacote.md`; nucleo §2 e §9; `processos/padroes-de-stack.md`; ADR-001,
  ADR-004 e ADR-006 do produto como fonte das convencoes do lint.
- **Reuso:** `AREAS_DE_REVISAO`, `contexto.ferramentas`, `plano.habilidades.execucao`, as skills `ui-design`,
  `test-design`, `data-modeling`, `github-ci`, `contratos-de-api` e `revisao`, `padroes-de-stack/tailwind.md`,
  `arquivoEhCodigo`, `requisitos.json`.
- **Habilidades na execucao:** `revisao` (modo leve) e `test-design`.
- **Avaliacao:** planejamento moderado (incerteza: onde vivem as boas praticas; geral, medio); execucao moderada
  (acoplamento; geral, medio). Esforco M/M.
<!-- mentor:plano:fim -->

## Desfecho e Validação Real

**Comportamento observado:**

- `node mentor.mjs task revisar TASK-CHORE-050`, rodado na própria tarefa, listou 5 arquivos de código com as faixas
  de linhas novas. Também mostrou:
  - as habilidades `revisao` e `test-design`, ambas do plano (nenhum arquivo tocado é de interface, teste ou
    armazenamento);
  - a sugestão `node mentor.mjs stack "TypeScript"`, porque o TypeScript foi tocado e não tem padrão escrito (a TASK-DOC-012 resolve);
  - os 5 RNF do projeto, quem usa as exports alteradas e o inventário de reuso.
- A camada mecânica com `npx eslint -f json` mostrou os 5 arquivos como **não conferidos**: o ESLint do projeto
  ignora `.mentor/`. A primeira versão dizia "nenhuma violação", um verde que não conferiu nada. Corrigido na
  execução.

**Revisão leve da própria tarefa (modo leve, sem registro, que é a F4):**

1. *Observação* · `cmd-revisar.ts`, `rodarLint`: o comando de lint vai ao shell com os caminhos entre aspas. Um
   caminho com `$` ou crase seria expandido. Os caminhos vêm do git do próprio repositório. Destino: descartado por
   ora, com esse motivo.
2. *Observação* · `cmd-revisar.ts`, `revisar()`: monta e imprime o texto na mesma função (cerca de 80 linhas). Separar
   `montarPacote` deixaria a saída testável sem espionar o console. Destino: fazer na F4, que mexe no mesmo arquivo.
3. *Observação* · tarefas do mentor não têm camada mecânica (o lint ignora `.mentor/`). Destino: aceito; o
   relatório diz que não conferiu.

**Armadilhas e aprendizados:**

- Arquivo ignorado pelo ESLint vem sem linha: filtrar só por faixa de linha transformava "ignorado" em "sem
  violação".
- Arquivo novo terminado em quebra de linha contava uma linha a mais. Pego pelo C050-1.
- As cópias geradas das skills (`.claude/skills/`, `.agents/skills/`) entravam no escopo como código. Excluídas.
- A tabela do `revisao.md` só é gerada pelo `mentor manifesto`, que também reescreve o `manifesto.json` (a base dos
  patches). Ela foi gerada aqui pela própria função `tabelaDasAreasDeRevisao`, e o C050-3 prende as duas.
- **A tarefa não conta como melhoria exclusiva do mentor:** o `mentor gerar` copia a skill `revisao` para
  `.claude/skills/` e `.agents/skills/`, e `escopoExclusivoDoMentor` não reconhece essas cópias. Anotado para o pacote
  (`mentor anotar --sobre pacote`). Nesta tarefa valem as regras normais (gate de testes e validação manual).

**Gates:**

- Vermelho antes do verde por mutação: com o filtro de faixa desligado (`true || naFaixa(...)`), o gate
  `testes --esperando-vermelho` falhou com saída 1, pego pelo C050-2. Restaurado, o gate `testes` passou (saída 0, 38,9 s).
- `npx vitest run docs-mentor/melhorias-do-pacote.test.ts`: 21 de 21.
- `node mentor.mjs verificar`: APROVADO.

```json mentor:memoria
{
  "resultado": "task revisar monta a revisao leve do codigo da tarefa: escopo no diff desde commit_base (sem docs, .md e copias geradas de skills), lint so nas linhas novas com os arquivos nao conferidos explicitos, habilidades da area tocada (HABILIDADES_DE_REVISAO) e do plano, padroes de stack pelas ferramentas tocadas (contexto.ferramentas[].sinais), sugestao de criar o que falta, RNF vigentes, quem usa o que mudou e inventario de reuso; modo leve na skill revisao.",
  "aprendizados": [
    "Arquivo ignorado pelo lint vem sem linha: tratar como nao conferido, nunca como sem violacao",
    "A tabela gerada de processos/revisao.md so sai do mentor manifesto, que reescreve o manifesto.json; em projeto, gerar pela funcao",
    "escopoExclusivoDoMentor nao reconhece as copias geradas das skills: tarefa que muda skill do mentor perde a dispensa"
  ],
  "limites_conhecidos": [
    "O ESLint do projeto ignora .mentor/: tarefa do mentor fica sem camada mecanica",
    "Sem padroes de React e TypeScript (TASK-DOC-012), a revisao de front sugere criar em vez de carregar",
    "Os achados ainda nao sao gravados nem travam o fechamento (TASK-CHORE-051)"
  ]
}
```
