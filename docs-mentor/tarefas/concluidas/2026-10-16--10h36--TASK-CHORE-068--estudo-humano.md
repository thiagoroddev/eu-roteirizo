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
- Ordem pela chave `aaaammddhhmm`, da mais nova para a mais antiga. No empate de horário, desempata pelo ID, de forma determinística.
- O índice traz as 100 mais recentes, com os links dos meses no topo; cada mês tem um arquivo com todas as encerradas dele.
- O gerador apaga arquivo mensal que não foi gerado na rodada, para não sobrar histórico velho e divergente.
- Tetos: o índice volta a 45.000; os mensais (`0-indice-*.md`) ganham exceção de 120.000.

## O que nao foi feito, e por que
Mover os arquivos das tarefas concluídas para pastas por mês, pedido pelo operador durante a execução: 403 arquivos e 87 referências em 19 scripts do mentor dependem da pasta plana. O operador retirou o pedido em 16/10/26 ("ignore o meu pedido de organizar pastas"): a navegação por mês fica pelos arquivos mensais do índice.

## Testes de descoberta
Conferido no projeto real: as 204 encerradas estão nos arquivos mensais, sem faltar nem sobrar; a primeira linha do índice é a encerrada mais recente.

## Aprendizados
Data em texto "dd/mm/aa" não ordena: qualquer lista de tarefas ordenada por `concluida_em` precisa da chave convertida.

## Roteiro Sugerido de Validacao Manual (Usuario)
Abrir `docs-mentor/tarefas/concluidas/0-indice.md`: a primeira linha deve ser a tarefa encerrada mais recente, e os links do topo devem abrir `0-indice-2026-10.md` e `0-indice-2026-09.md`, com todas as tarefas de cada mês.

## Desfecho e Validacao Real
Índice ordenado pela data real e arquivado por mês. Testes do mentor C068-1 a C068-3 aprovados, e `verificar` aprova. O índice real ficou com 31,6 mil caracteres; setembro com 20,4 mil e outubro com 33,1 mil. Melhoria do mentor (§2): sem gates do produto nem validação manual obrigatória. Portão 2 autorizado em 16/10/26 ("pode fechar completamente a task").
