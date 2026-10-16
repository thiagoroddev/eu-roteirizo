# TASK-CHORE-068 · Mentor: índice de concluídas ordenado pela data real (vistas.ts ordenava dd/mm/aa como texto) e arquivado por mês (0-indice.md com o mês atual e o anterior; meses antigos em 0-indice-AAAA-MM.md gerados, sem perder registro); teto do índice volta a 45.000

## Plano (Portão 1)

**Origem.** Investigação de 16/10/26 (épico TASK-CHORE-067). O operador viu o índice de concluídas "parado". Ele está atualizado (203 linhas para 203 tarefas), mas `vistas.ts:277` ordena `concluida_em` ("dd/mm/aa hh:mm") como texto. Isso põe o dia antes do mês e, desde outubro, intercala as tarefas novas no meio da lista; o fim do arquivo mostra 30/09. Tamanho: 52,7 mil caracteres. Setembro tem 97 tarefas (20 mil caracteres) e outubro, até o dia 16, tem 107 (33 mil).

**Decisão aprovada pelo operador em 16/10/26.**
- `0-indice.md` com as 100 encerradas mais recentes, da mais nova para a mais antiga, e links para os meses.
- Um `0-indice-AAAA-MM.md` gerado por mês, com todas as encerradas daquele mês.
- O teto do índice volta a 45 mil; os arquivos mensais ganham exceção.

A alternativa de manter "mês atual e anterior" no índice foi descartada pelos números: setembro e outubro juntos já passam do teto.

**O que muda, arquivo por arquivo.**
- `.mentor/scripts/vistas.ts`:
  - `montarIndicesDeConcluidas` (pura): chave de data `aaaammddhhmm`; monta o índice principal e os mensais.
  - `gerarIndiceDeConcluidas`: grava os arquivos e remove os mensais que não foram gerados.
- `.mentor/scripts/cmd-resolver.ts`: os mensais entram no `git add` das vistas regeneradas.
- `.mentor/scripts/cmd-init.ts` e `.gitattributes`: `0-indice*.md merge=ours`.
- `docs-mentor/tetos.json`: índice principal com teto de 45 mil; exceção para os mensais.
- `docs-mentor/melhorias-do-pacote.test.ts`: casos C068.
- Registro em `melhorias-do-pacote.md` e `patches-do-pacote.json`.

**Critérios.**
1. Ordem pela data real, inclusive na virada de mês e de ano.
2. 100 tarefas no índice e links dos meses.
3. Os mensais, juntos, têm exatamente todas as encerradas.
4. No projeto real, a primeira linha do índice é a mais recente.
5. `verificar` aprova.

**Validação.** Melhoria do mentor (§2): testes do mentor, sem gates do produto.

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
