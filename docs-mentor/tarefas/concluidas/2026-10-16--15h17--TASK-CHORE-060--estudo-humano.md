# TASK-CHORE-060 · Mentor: fechamento encerra o que roda no worktree da tarefa e habilidade de investigacao de solvers de roteirizacao

<!-- mentor:plano:inicio sha256="02f0f96d36048f575516f4892a5c5cd1b794f0129bd7564688de57dc9c1d313f" -->

## Plano (09/10/26)

### Parte 1 · Fechamento encerra o que roda no worktree

Caso real (09/10/26): `../eu-roteirizo-wt` tinha 12 pastas "fantasma" de tarefas concluidas (so `.vite/deps`) e processos `vite --mode laboratory` rodando de pastas apagadas (BG-073, BG-072): o mantenedor valida rodando o laboratorio dentro do worktree; `git worktree remove` apagava a pasta e o servidor vivo a recriava (e servia codigo inexistente). Regra do mantenedor: o "pode fechar" autoriza encerrar tudo o que roda do worktree da tarefa para concluir 100%.

- `AGENTS.md` passo (5) e `contexto.json → versionamento`: antes de apagar, encerrar processos com cwd no worktree (ex.: laboratorio) e conferir que a pasta sumiu.
- `.mentor/processos/entrega.md` (worktrees): a mesma regra, sem caminho do projeto.

### Parte 2 · Habilidade local `solvers-de-roteirizacao`

Em `docs-mentor/skills/` (projeto, nao mentor base), copias por `node mentor.mjs gerar`. Nao duplica `roteirizacao-geoespacial` (geografia, OSM) nem `avaliacao-algoritmos-de-rota` (busca de caminho): cobre o laboratorio de sequenciamento.

Conteudo previsto (cada citacao conferida contra o codigo):
1. **Quando usar:** mudar ou investigar `algorithms/`, `formulas/`, `providers/`, `grouping/`, `core/` (runner, evaluate, objective, eligibility, stopAdapter) do `routing-lab`; ou analisar dossie/rodada com rota estranha.
2. **Mapa das camadas:** cenario -> agrupamento -> matriz dirigida (motor: Local A*, A* por tempo, Valhalla) -> receita (sequencia) -> avaliacao neutra (formula, regua comum) -> elegibilidade/ranking -> exibicao (card, dossie, mapa, painel do trecho).
3. **Contratos:** objetivo da receita x regua comum; custo de busca x distancia; matriz dirigida (mao unica); tempo exibido de uma fonte so; motor pela evidencia da rodada; referencia fora do ranking; determinismo (semente, orcamento).
4. **Roteiro do sintoma a causa:** ler o dossie (motor, receita, formula, rodada nova?); reproduzir sem navegador (`npm run lab:run -- --motor ... --scenario ...`); `lab:explain` no passo; isolar a camada (matriz, solver, avaliacao, exibicao); oraculo pequeno; medir no motor real (Valhalla `trace_attributes`); separar evidencia de hipotese.
5. **Defeitos ja vistos (casos reais):** motor da tela no lugar do da rodada (BG-069); dado de rodada antiga na tela (BG-070); duas fontes de tempo (BG-070); Valhalla sem banco de paises = mao inglesa (BG-073); opcoes sem efeito no motor (BG-063); matriz arredondada x `/route` (BG-063); partida do OR-Tools (BG-072); passar por uma parada sem servir e voltar depois (rodada OR-Tools de 09/10/26).
6. **Criar ou aprimorar receita:** registro, capacidades, trilha de decisao, teste discriminatorio, bancada comum (`lab:benchmark-ortools`), comparar so rodadas do mesmo motor e protocolo.
7. **Ferramentas para enxergar:** as que existem (card, dossie, painel do trecho, `lab:explain`, `trace_attributes`) e quando propor uma nova: pergunta recorrente sem resposta nos artefatos atuais; o dado existe mas nao aparece; o dado nao e medido. Propor com o caso real.
8. **Perguntas de revisao.**

### Gatilho local na revisao

`task revisar` passa a ler `contexto.revisao_de_task.habilidades` (`{ "<habilidade>": { "arquivos": [globs] } }`, mesmo formato dos RNF) e carrega a habilidade quando a mudanca toca esses caminhos. O mentor base nao ganha caminho do projeto.

- `AGENTS.md` - passo (5) do fluxo de varias IAs: antes de apagar o worktree, encerrar o que roda de dentro dele (ex.: laboratorio aberto para validar); o "pode fechar" autoriza; conferir que a pasta sumiu
- `docs-mentor/contexto.json` - versionamento (estrategia_de_ramos e quem_aprova) com a mesma regra; revisao_de_task.habilidades com os caminhos que carregam a habilidade local
- `.mentor/processos/entrega.md` - secao de worktrees: encerrar os processos que rodam da pasta antes de remover (regra geral, sem caminho do projeto)
- `.mentor/scripts/cmd-revisar.ts` - task revisar carrega habilidades locais declaradas em contexto.revisao_de_task.habilidades (mesmos sinais por arquivo dos RNF), sem caminho de projeto no mentor base
- `docs-mentor/skills/solvers-de-roteirizacao/SKILL.md` - nova habilidade local: investigar, criar e aprimorar solvers do laboratorio (receitas, formulas, parametros, motores), achar defeitos e propor ferramentas de visibilidade
- `.claude/skills/solvers-de-roteirizacao/SKILL.md e .agents/skills/solvers-de-roteirizacao/SKILL.md` - copias geradas por node mentor.mjs gerar
- `docs-mentor/melhorias-do-pacote.md` - entrada em "Corrigidas aqui" (worktree e habilidades locais na revisao)
- `docs-mentor/melhorias-do-pacote.test.ts` - C060-1 (regra do worktree no processo) e C060-2 (habilidade local carregada pelos caminhos do contexto)

Melhoria do mentor: dispensa gates do produto (nucleo §2); testes C060 no `melhorias-do-pacote.test.ts`, `gerar` e `verificar`.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- **Gatilho de habilidade do projeto no contexto, nao no pacote:** `task revisar` le `contexto.revisao_de_task.habilidades` (mesmo formato dos sinais de RNF, `caminhoCorrespondeDeclaracao`). As duas skills de rota sairam do `HABILIDADES_DE_REVISAO` e foram para la com os mesmos caminhos; a nova `solvers-de-roteirizacao` entra por `routing-lab/{algorithms,formulas,providers,grouping,core,node}/**` e `valhalla/**`.
- **Skills movidas com `git mv`** (historico preservado); `referencia-para-react` ganhou fonte identica a copia orfa, que foi removida para o `gerar` recria-la (o `gerar` recusa sobrescrever pasta que nao criou).
- **Dois defeitos do mentor achados na execucao e corrigidos aqui:** (1) `sincronizarSkills` nao atualizava a fonte no indice quando a skill mudava de pasta com o mesmo conteudo; (2) `patch registrar` substituia so a primeira entrada do arquivo e o `verificar` lia a ultima (havia duplicatas de cmd-revisar, revisao-incremental, revisao.md, cmd-plano e cmd-tarefa). Duplicatas de cmd-plano/cmd-tarefa resolvidas mantendo a entrada vigente (CHORE-059), sem atribuir a esta tarefa.
- **Tabela gerada de `revisao.md`** atualizada entre os marcadores pela propria `tabelaDasAreasDeRevisao()`, sem rodar `mentor manifesto` (que reescreveria os digests do pacote e esconderia os patches).
- **Habilidade nova conferida contra o codigo:** todo arquivo citado existe; o servico OR-Tools da porta 5050 e `providers/ortoolsServer.py` deste repositorio rodado com o `.venv` do `valhalla-teste`.

## O que nao foi feito, e por que
- Automatizar o encerramento dos processos do worktree (comando do mentor): a regra escrita resolve agora; automatizar se o esquecimento se repetir.
- As skills gerais do pacote (contratos-de-api, data-modeling, github-ci, mermaid, spike-e-investigacao, test-design, planejamento, revisao, ui-design) foram conferidas e ficam no pacote.

## Testes de descoberta
- Fonte que muda de pasta com o mesmo conteudo (C060-4).
- Registro de patches com duplicatas (C060-5).

## Aprendizados
Ver bloco de memoria.

## Roteiro Sugerido de Validacao Manual (Usuario)
Abrir `docs-mentor/skills/solvers-de-roteirizacao/SKILL.md` e conferir se o roteiro ajuda numa rodada real (ex.: a passagem por parada sem servir do OR-Tools). Numa tarefa que mexa em `routing-lab/algorithms/`, o `task revisar` deve listar a habilidade com "gatilho do projeto". No proximo "pode fechar", a IA encerra o laboratorio aberto no worktree antes de apaga-lo.

## Desfecho da primeira execucao (09/10/26, historico)

Substituido pelo Desfecho de 16/10/26 no fim deste arquivo; o bloco abaixo deixou de ser a memoria da tarefa.
Melhoria do mentor (nucleo §2): dispensa gates do produto e validacao manual. Testes C059-1..5 (ajustados ao novo lugar) e C060-1..5 passam; `node mentor.mjs gerar` idempotente (segunda execucao sem mudancas); `node mentor.mjs verificar` aprovado. Indices `.claude` e `.agents` apontam as quatro skills do projeto para `docs-mentor/skills/`.

```json
{
  "resultado": "O 'pode fechar' passa a encerrar o que roda do worktree antes de apaga-lo (AGENTS.md, contexto, processo de entrega); habilidade local solvers-de-roteirizacao criada; skills do projeto que estavam no pacote (roteirizacao-geoespacial, avaliacao-algoritmos-de-rota) e a copia orfa referencia-para-react foram para docs-mentor/skills, com gatilho de revisao declarado no contexto do projeto.",
  "aprendizados": [
    "Skill que cita modulo do projeto e local (docs-mentor/skills); gatilho de revisao do projeto vai em contexto.revisao_de_task.habilidades, nunca no HABILIDADES_DE_REVISAO do pacote.",
    "O gerar recusa sobrescrever copia que nao criou: copia posta a mao em .agents/.claude precisa de fonte e de remocao da copia.",
    "patch registrar mantinha duplicatas; o verificar le a ultima. Uma entrada por arquivo.",
    "mentor manifesto reescreve os digests do pacote: nao usar para regerar so a tabela da revisao."
  ],
  "limites_conhecidos": [
    "Encerrar processos do worktree e regra escrita, nao automatica."
  ]
}
```

## Acrescimo ao plano (09/10/26, pedido do mantenedor: habilidades no lugar errado)

Varredura de `.mentor/skills/`, `docs-mentor/skills/`, `.claude/skills/` e `.agents/skills/`:
- `roteirizacao-geoespacial` e `avaliacao-algoritmos-de-rota` (CHORE-059) estao no mentor base mas citam modulos deste projeto e tem gatilho fixo com caminhos do projeto em `.mentor/scripts/revisao-incremental.ts`. Vao para `docs-mentor/skills/`; os gatilhos (mesmos caminhos) vao para `contexto.revisao_de_task.habilidades`; a entrada da CHORE-059 em `melhorias-do-pacote.md` deixa de mandar levar as skills ao pacote; testes C059-1/C059-2 ajustados.
- `referencia-para-react` so existe como copia em `.agents/skills/` (RF-048), sem fonte e sem copia para o Claude: ganha fonte em `docs-mentor/skills/` e o `gerar` produz as duas copias. A `ui-design` (mentor base) deixa de citar o nome dela.
- As demais (`contratos-de-api`, `data-modeling`, `github-ci`, `mermaid`, `planejamento`, `revisao`, `spike-e-investigacao`, `test-design`, `ui-design`) sao gerais; `consistencia-do-projeto` e local e gerada. Ficam.

## Replanejamento (16/10/26)

Plano aprovado pelo mantenedor em 16/10/26 ("autorizado"), depois de a tarefa ficar pausada de 09/10 a 16/10 e de a `main` (98 commits) ser integrada no ramo (`976c1cd`).

**Onde está agora:** no worktree, já com a `main` integrada (commit `976c1cd`) e de volta ao estado "em execução". Quase todo o trabalho de 09/10 tinha sido feito, mas 98 commits passaram por cima dele.

**Sai do escopo (a `main` já resolveu):**
- **Parte 1, fechamento que encerra processos:** a CHORE-069 automatizou isso no `task finalizar`. Tiro do ramo a linha manual em `entrega.md`, os acréscimos em `contexto.json → versionamento` e o teste C060-1. O `AGENTS.md` já ficou com o texto da `main`.
- **Defeito do `patch registrar`:** a CHORE-062 corrigiu com `consolidarPatch`. A correção do ramo saiu no merge e o teste C060-5 também sai.

**Fica (já feito, só conferir depois do merge):**
- `cmd-revisar.ts`: o `task revisar` passa a carregar as habilidades do projeto declaradas em `contexto.revisao_de_task.habilidades` (C060-2).
- `revisao-incremental.ts`: deixa de ter os gatilhos com caminhos do projeto. A tabela gerada de `revisao.md` precisa ser refeita, porque no merge ficou a da `main`, que ainda lista as duas skills de rota.
- As skills `roteirizacao-geoespacial` e `avaliacao-algoritmos-de-rota` passam para `docs-mentor/skills/`, e a `referencia-para-react` ganha fonte. A `ui-design` deixa de citá-la pelo nome. As cópias são regeradas pelo `gerar` (C060-3, com C059 ajustado).
- `instalar.mjs`: o índice das cópias acompanha a fonte que mudou de pasta (C060-4). Esse defeito ainda existe na `main`.

**Atualizar:**
- **`solvers-de-roteirizacao/SKILL.md` contra o código atual.** Os caminhos que ela cita ainda existem, mas faltam:
  - os comandos `lab:audit`, `lab:generate`, `lab:campaign` e `lab:benchmark-series`;
  - os módulos `runEvents.ts` (diário de eventos da rodada), `executionConfiguration.ts`, `timeAudit.ts`, `walkBreakdown.ts`, `valhallaTimeBreakdown.ts` e `referenceEvaluation.ts`;
  - a forma atual de subir o Python do OR-Tools (`requirements-ortools.txt` com `ROUTING_LAB_PYTHON`), no lugar do `.venv` do `valhalla-teste`;
  - novos casos na tabela de defeitos: BG-076/077 (objetivo local do OR-Tools), BG-078 a 080 (grafo), BG-082 (receita das âncoras do operador), BG-083 e BG-090.

  Também confiro se o caso "passa em frente à parada sem servir" já foi explicado. O texto continua curto, em torno de 130 linhas.
- **`melhorias-do-pacote.md`:** reescrevo a entrada da CHORE-060 só com o que sobrou, no topo de "Corrigidas aqui". A correção na entrada da CHORE-059 continua.
- **`patches-do-pacote.json`:** retiro as duas skills que saem do pacote e registro de novo os arquivos alterados.
- **Narrativa:** acrescento a seção "Replanejamento (16/10/26)". O Desfecho de 09/10 vira histórico e escrevo um Desfecho novo.

**Critérios de aceite:**
1. C060-2: com caminho tocado, a habilidade é carregada; sem caminho tocado, não é.
2. C060-3: nenhuma skill com conteúdo do projeto em `.mentor/skills/`.
3. C060-4: o índice acompanha a fonte que mudou de pasta.
4. C059 passa.
5. O `gerar` é idempotente.
6. O `verificar` aprova.
7. Todo arquivo e comando citado pela skill existe.

**Proporcionalidade:** o pedido era uma habilidade local mais a correção das skills no lugar errado. O plano diminui em relação ao de 09/10, porque perde a parte 1 e um defeito. Não há dependência nova nem artefato além dos já aprovados.

**Validação:** é melhoria do mentor (núcleo §2), então dispensa os gates do produto e a validação manual. Rodo os testes C059/C060 de `melhorias-do-pacote.test.ts`, o `gerar` e o `verificar`.

**Avaliação:** esforço M/M, complexidade moderada. A dimensão dominante é a precisão do conteúdo da skill em relação ao código. Perfil geral, effort médio.

**Riscos:** o maior é a skill ensinar um caminho ou comando errado. Por isso confiro cada citação no código.

### Decisões da execução de 16/10

- **Conflitos do merge:** `cmd-patches.ts`, `AGENTS.md`, contadores do contexto, índices das skills, `revisao.md` e `patches-do-pacote.json` ficaram com a `main`; `revisao-incremental.ts` ficou com as habilidades novas da `main` (`seguranca-privacidade`, `observabilidade-logs`) e sem as duas de rota; a entrada antiga de `melhorias-do-pacote.md` foi reescrita. O lado do ramo continua no commit `a413301`.
- **Cópias da `solvers-de-roteirizacao`:** o índice da `main` não as registrava e o `gerar` recusou sobrescrevê-las. Eram iguais à fonte; foram apagadas e recriadas pelo `gerar`.
- **C058-2 ajustado:** exigia que a CHORE-058 fosse dona da entrada de `revisao-incremental.ts` no registro de patches. Com uma entrada por arquivo (CHORE-062), a tarefa posterior assume a entrada e carrega a evidência anterior; o teste passou a aceitar isso, como o C059-5 já fazia.
- **O caso "passa em frente à parada sem servir"** continua sem tarefa que o explique; segue como "a investigar" na tabela de defeitos.

## Desfecho e Validacao Real

Melhoria do mentor (núcleo §2): dispensa gates do produto e validação manual.

- `docs-mentor/melhorias-do-pacote.test.ts`: 79 de 79 passam (C058, C059 e C060-2 a C060-4 incluídos).
- `node mentor.mjs gerar`: recriou as duas cópias da `solvers-de-roteirizacao`; a segunda execução não mudou nada. Índices `.claude` e `.agents` apontam as cinco skills do projeto para `docs-mentor/skills/`.
- `node mentor.mjs verificar`: APROVADO, 43 patches locais reconhecidos.
- `node mentor.mjs patch listar`: nenhum arquivo do `.mentor/` sem registro.
- Lint nas linhas desta tarefa: limpo. O `melhorias-do-pacote.test.ts` ainda tem 5 erros de formatação (prettier) em linhas que vieram da `main` (CHORE-069 a 071), fora desta tarefa.
- Skill `solvers-de-roteirizacao` conferida contra o código: todos os arquivos citados existem; `lab:run` aceita `--scenario`, `--motor`, `--formula`, `--road-graph`, `--recipes` e `--seed`; `lab:audit` aceita `--file` e `--matrix`; a receita `operator-route-anchors-v1` está em `core/registry.ts`.

**Armadilha encontrada:** o `task revisar` recortou o escopo desde o `commit_base` e, depois do merge da `main`, listou 1.492 arquivos de outras tarefas. A RF-091 corrigiu a mesma base no `finalizar` (`baseDoEscopoDaTarefa`), mas não no `task revisar`. A revisão desta tarefa foi feita contra `origin/main`; o achado virou a TASK-CHORE-072.

**Roteiro sugerido (opcional):** numa próxima tarefa que mexa em `__utilidades-back-office__/routing-lab/algorithms/`, o `task revisar` deve listar `solvers-de-roteirizacao` com "gatilho do projeto". Ao investigar uma rodada estranha do laboratório, peça à IA para usar a habilidade e veja se o roteiro (dossiê, `lab:run`, `events.ndjson`, `lab:explain`, `lab:audit`) leva à camada certa.

```json mentor:memoria
{
  "resultado": "Habilidades do projeto saem do mentor base: roteirizacao-geoespacial, avaliacao-algoritmos-de-rota e referencia-para-react com fonte em docs-mentor/skills, e a nova solvers-de-roteirizacao atualizada contra o laboratorio de 16/10; o task revisar carrega habilidades do projeto pelos caminhos de contexto.revisao_de_task.habilidades; sincronizarSkills acompanha a fonte que muda de pasta. A regra do worktree e as duplicatas de patch sairam do escopo, resolvidas pela CHORE-069 e pela CHORE-062.",
  "aprendizados": [
    "Skill que cita modulo do projeto e local (docs-mentor/skills); gatilho de revisao do projeto vai em contexto.revisao_de_task.habilidades, nunca no HABILIDADES_DE_REVISAO do pacote.",
    "Tarefa pausada por uma semana com a main andando: integrar a main antes de retomar e replanejar tirando o que outras tarefas ja entregaram.",
    "Ao resolver conflito em indice de skills a favor da main, copias criadas so no ramo ficam sem registro e o gerar recusa sobrescreve-las: apagar a copia igual a fonte e gerar de novo.",
    "task revisar ainda recorta desde o commit_base; depois de integrar a main, revisar contra origin/main."
  ],
  "limites_conhecidos": [
    "task revisar sem a base da RF-091: TASK-CHORE-072.",
    "O _leia de esquemas/contexto.json nao documenta revisao_de_task.habilidades; fica para quando for ao pacote."
  ]
}
```
