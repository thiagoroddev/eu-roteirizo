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
- Merge de `f1d8bf1` com `--no-ff` (`67fb305`). Os 13 commits do épico entram com os hashes e as datas originais.
- `routing-lab/core/recipe.ts`: mantidos os três imports da TASK-BG-082. As interfaces ficam com os campos dos dois lados.
- `contexto.json`: contagens regeneradas. As entradas de stack do épico (`fast-check`, `pino`) entraram por mescla automática.
- Conferência de perda: nos 72 arquivos que a main mudou desde a base, as únicas linhas removidas (5 no `README.md` do laboratório e 1 import no `runner.test.ts`) já existiam na base e foram reescritas pelo épico. Nenhuma linha escrita pela main depois da base sumiu.
- Prova de regressão da BG-082 (`scratchpad/regressao-bg082.mts`, malha de 15/10, testes A, B, C e E, sem rede). Distâncias, tempos, objetivo, paradas e sequência ficaram idênticos em todas as receitas. Mudaram só duas coisas:
  - `comparisonContext.endpoints`: campo acrescentado pelo épico.
  - O desenho das pernas (`vehiclePathCoordinates`) e `timeBreakdown.travel.count`: um ponto e um trecho a menos onde o endereço cai na esquina.
- Experimento controlado: com só o `src/utils/routing/match.ts` voltado à versão da main, a segunda diferença some. A causa é a correção TASK-BG-078 (reaproveitar o nó existente quando a projeção cai na ponta da aresta, em vez de criar um nó artificial de comprimento zero). Não é perda da BG-082.
- `docs-mentor/tetos.json`: a exceção do índice gerado `0-indice.md` passou de 45.000 para 55.000 caracteres. As 12 tarefas do épico levaram o índice a 49.758 (110,6%), e a própria exceção previa particionar se continuasse crescendo.
- Ficam de fora `613aec9` (reabriria a SPIKE-008, que já está concluída) e `a19b948` (rascunho da TEST-009, superado pela versão concluída).

## O que nao foi feito, e por que
- Particionar o índice de concluídas: é mudança no mentor, fora do escopo. Recomendada como tarefa à parte.
- Unificar `context.assumptions` (épico) e `context.routing.assumptions` (BG-082): fica como dívida para tarefa futura.
- Limpeza dos ramos, worktrees e do clone: depois do push, como planejado.

## Testes de descoberta
Nenhum teste novo no repositório. A prova de regressão e o experimento controlado ficam no scratchpad, porque dependem da malha salva pelo operador, que está fora do repositório.

## Aprendizados
- Mescla automática sem conflito não basta: a prova com malha real mostrou uma mudança de geometria que nenhum conflito acusou. Ela veio de uma correção de produto do outro lado, legítima, mas que precisava ser explicada.
- Uma impressão digital da tentativa inteira separa bem o que é campo novo do que é mudança de valor. O experimento de reverter um arquivo só atribui a causa sem adivinhar.
- O Python com OR-Tools usado pelos testes (`ROUTING_LAB_PYTHON`) mora no worktree `task-TASK-TEST-011` do clone, que vai ser apagado. Precisa ser recriado ou movido antes da limpeza.

## Roteiro Sugerido de Validacao Manual (Usuario)
Pronto para testar no laboratório (`npm run lab`), quando o Overpass voltar ou a malha puder ser carregada de arquivo (TASK-BG-084):
1. Rodar o teste A ou E com "Âncoras na Rota do Operador": deve dar 937 m, igual à referência.
2. Conferir no mapa que as linhas das pernas continuam ligadas aos marcadores. Onde o endereço cai na esquina, a linha agora sai direto do nó, sem um ponto extra.
3. Rodar uma receita OR-Tools com o servidor local ligado: o objetivo local passa a ser informado (BG-076 e BG-077).
4. Atenção: se alguma receita aparecer como "incompatível" sem motivo claro, é o novo caminho de `incompatibleReason` do épico.

## Desfecho e Validacao Real
Épico BG-075 integrado no ramo `task/TASK-CHORE-065`: BG-076 a BG-080, TEST-008 a TEST-011, SPIKE-008 e o fechamento do BG-075. A TASK-BG-082 ficou intacta: nenhum arquivo dela perdeu linha, e a receita dá o mesmo resultado em A, B, C e E com a malha real (937, 200, 316 e 937 m, iguais à referência humana).

Gates: tipos e lint aprovados. Na primeira rodada, os testes ficaram em 2.114 de 2.116; as duas falhas eram o `verificar` acusando esta narrativa ainda com `PREENCHER`, o plano sem os blocos de estado da arte e custo de oportunidade, e o teto do índice. Os três foram corrigidos, e o resultado final dos gates fica registrado em `gates` no JSON. Validação manual sugerida acima: em perfil enxuto, não bloqueia; dispensada porque o Overpass está fora do ar e a malha ainda não carrega de arquivo (TASK-BG-084). Portão 2 autorizado pelo operador em 16/10/26 ("sim").

### Correção do mentor no fechamento (autorizada pelo operador em 16/10/26)

O primeiro `task finalizar` falhou só com `git diff -U0 ... --:`. O `escopoDaTarefa` (`.mentor/scripts/cmd-revisar.ts`) lia o diff inteiro desde a base, de 84,6 MB por causa das saídas da TEST-011, com `maxBuffer` de 64 MB; o estouro (ENOBUFS) chegava em `r.error`, que a mensagem não mostrava. Agora o diff é gravado com `git diff --output=<arquivo temporário>` e lido do arquivo, e a mensagem do git inclui `r.error`. Testei antes uma versão em lotes de 100 arquivos e a descartei: o próprio teste mostrou que 73 arquivos de 1 MB num lote também estouram. O teste C065-1 foi registrado vermelho pelo gate, com o código antigo, e depois verde. Ficaram registrados o patch em `patches-do-pacote.json` e a entrada em `melhorias-do-pacote.md`. Gates finais: tipos, lint, testes (2.117 de 2.117) e build aprovados. Não houve revisão de task (`task revisar`); o mentor só avisou, porque o código do épico já foi revisado nas próprias tarefas e a correção do mentor tem teste próprio.
