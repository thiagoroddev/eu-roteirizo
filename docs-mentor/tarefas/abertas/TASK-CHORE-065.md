# TASK-CHORE-065 · Integrar na main o épico BG-075 que ficou órfão (12 tarefas concluídas fora da main: BG-076 a BG-080, TEST-008 a TEST-011, SPIKE-008 e o fechamento do próprio BG-075 em 12/10). Fonte mais completa: refs/arquivo/bg075-ssd-repo/task/TASK-SPIKE-008 (f1d8bf1), trazida do clone sem remoto eu-roteirizo-wt/bg075-ssd-repo, mais o registro da SPIKE-008 em refs/arquivo/bg075-ssd-repo/task/TASK-BG-075 (613aec9). Os ramos task/TASK-BG-075, BG-076 e BG-079 deste repositório são versões anteriores; o rascunho da TEST-009 pausado em task/TASK-BG-075 (a19b948) deve ser comparado com a TEST-009 concluída do clone. Nos conflitos, prioridade para o que a main já tem (TASK-BG-082 e TASK-BG-083). Ao final, apagar os ramos e worktrees superados e o clone

## Plano (Portão 1)

**Pedido.** Integrar o épico BG-075 órfão. Restrição do operador: "nada da TASK-BG-082 pode ser perdida na resolução de todos os conflitos".

**Fontes investigadas.**

| Ref | Conteúdo | Destino |
|---|---|---|
| `refs/arquivo/bg075-ssd-repo/task/TASK-SPIKE-008` (`f1d8bf1`) | 13 commits: BG-076 a BG-080, TEST-008 a TEST-011, SPIKE-008 e fechamento do BG-075. Contém `task/TASK-BG-076`, `task/TASK-BG-079` e a TEST-011 do clone | merge |
| `refs/arquivo/bg075-ssd-repo/task/TASK-BG-075` (`613aec9`) | registro da SPIKE-008 como **aberta**, anterior ao fechamento que `f1d8bf1` já traz | não entra (superado) |
| `task/TASK-BG-075` (`a19b948`) | rascunho pausado da TEST-009 | não entra: a TEST-009 concluída (`3876ac4`) tem tudo o que ele tem, mais fixtures fixas de topologia, `isLegalGraphRoute` e a correção de sentido para pedestre |

**Posição em relação à main.** `f1d8bf1` está 13 commits à frente e 18 atrás. Não há colisão de IDs: a main tem a BG-075 e a BG-076 como abertas (são as mesmas tarefas) e nenhum dos outros IDs. O clone não tem stash nem ref além dos três ramos, e a tag `arquivo/TASK-RF-040-original` dele já existe aqui. Os worktrees estão limpos.

**Simulação (`git merge-tree`).**
- Conflito em `routing-lab/core/recipe.ts`, só no bloco de imports. Resolução: manter os três imports da BG-082 mais a linha `LabStop, OperationalAssumptions, Scenario, ScenarioEndpoints`. Nas interfaces mescladas, os campos do épico (`comparisonFormula`, `assumptions`, `incompatibleReason`) convivem com os da BG-082 (`routing`, `stops`).
- Conflito em `docs-mentor/contexto.json`: só contagens.
- Mescla automática em `runner.ts`, `runner.test.ts` e `README.md`. Conferi o `runner.ts`: o épico só acrescenta e nenhuma linha da BG-082 sai.
- `src/utils/routing/aStar.ts`, `match.ts` e `addressImport.ts`: o épico mexe, a main não mexeu desde a base.

**Saídas de laboratório.** São 1.548 arquivos e cerca de 2,5 milhões de linhas, quase tudo de quatro séries da TEST-011 (cerca de 19 MB cada no checkout, 0,4 MB no total no pack do git). A `inconclusive-mismatched-graph` é evidência citada na narrativa da TEST-011; as outras duas intermediárias estão listadas no registro dela. A varredura não achou CPF nem telefone, e os campos `name` são nomes de receitas.

**Prova de regressão da BG-082.** Feita com `scratchpad/regressao-bg082.mts`, fora do repositório. O roteiro roda o worker do laboratório nos testes A, B, C e E com a malha salva em 15/10 (`malha-run_2026-10-15T06-57-29-515Z.json`, que cobre os quatro) e os semáforos gravados nela, sem rede. Linha de base na main, determinística em duas execuções:

| Teste | Vizinho mais próximo | Âncoras na Rota do Operador | Referência humana |
|---|---|---|---|
| A | 1969 m | 937 m | 937 m |
| B | 1658 m | 200 m | 200 m |
| C | 2710 m | 316 m | 316 m |
| E | 2263 m | 937 m | 937 m |

Depois do merge: mesma impressão digital da tentativa. Se houver diferença, ela precisa vir só de campo acrescentado pelo épico, conferido no dump completo. Qualquer mudança de paradas, sequência ou métrica bloqueia.

**Passos.**
1. `git merge f1d8bf1` neste worktree; resolver `recipe.ts` e `contexto.json`; rodar `resolver-gerados` e `gerar`.
2. Conferir `git diff main HEAD` nos arquivos da BG-082: sem linha removida.
3. Prova de regressão da BG-082 (A, B, C, E) contra a linha de base.
4. Rodar `task gates` (tipos, lint, testes com `ROUTING_LAB_PYTHON`, build), `verificar` e `doctor`.
5. Escrever o `## Desfecho` e pedir o Portão 2. Depois: ff na main e push.
6. Limpeza, só depois do push e das checagens de ancestralidade. Salvar antes no scratchpad os patches de `a19b948` e `613aec9`. Remover os worktrees `task/TASK-BG-075` e `bg076-ortools-objective` (Codex), o clone `bg075-ssd-repo` com os worktrees `task-TASK-SPIKE-008` e `task-TASK-TEST-011`, os ramos `task/TASK-BG-075`, `task/TASK-BG-076`, `task/TASK-BG-079` e `task/TASK-CHORE-065`, e as refs `refs/arquivo/bg075-ssd-repo/*`.

**Aprovação.** Portão 1 aprovado pelo operador em 16/10/26 ("sim sim"), com as quatro séries da TEST-011.

**Dívida registrada.** O épico passa as premissas em `context.assumptions` e a BG-082 em `context.routing.assumptions`: são duas portas para o mesmo dado. Unificar numa tarefa futura.

**Proporcionalidade.** Pediram integrar sem perder a BG-082. Proponho o merge, dois conflitos, uma prova de regressão fora do repositório e a limpeza, sem artefato novo no repositório.

## Decisoes tomadas
PREENCHER: o que foi decidido durante a execucao, e por que

## O que nao foi feito, e por que
PREENCHER: escopo recusado, adiado, ou impossivel agora

## Testes de descoberta
PREENCHER: bordas que so apareceram ao implementar e viraram teste. "Nenhuma" e' resposta

## Aprendizados
PREENCHER: o que a proxima tarefa deveria saber. "Nada" e resposta legitima

## Roteiro Sugerido de Validacao Manual (Usuario)
PREENCHER: o que ja esta pronto para testar e sugestoes de passos praticos para o operador verificar no app (orientativo/sem bloqueio em prototipo)

## Desfecho e Validacao Real
PREENCHER: resultado da validacao manual e comportamento real observado no app, armadilhas de ambiente/concorrencia/UX e conclusao dos gates
