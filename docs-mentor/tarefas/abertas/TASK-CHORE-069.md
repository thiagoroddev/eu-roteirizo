# TASK-CHORE-069 · Mentor: task finalizar integra a tarefa (merge de origin/main e main no ramo, fast-forward na pasta principal, push, conferência pelo conteúdo de que nada fica de fora, encerrar processos do worktree, apagar worktree e ramo) e recusa apagar o que não estiver na main; contexto.json declara que 'pode fechar' inclui o push, resolvendo a divergência entre núcleo e AGENTS.md

## Plano (Portão 1)

**Origem.** Investigação de 16/10/26 (épico TASK-CHORE-067). Hoje o `finalizar` só fecha a tarefa no ramo, e o commit, o merge, o push e a limpeza ficam a cargo da IA. A autorização de push já estava no `contexto.json` (`quem_aprova`) desde 03/10, e mesmo assim a CHORE-058 parou antes do push em 08/10: regra em texto não bastou.

**Aprovação.** O operador aprovou em 16/10/26 ("pode iniciar por aqui") e escolheu "o finalizar integra". Decisões tomadas pelas recomendações: `--commit` obrigatório; épico finalizado na pasta principal; processos identificados por `/proc` no Linux.

**Fluxo do `task finalizar <ID> --commit "<tipo>(<ID>): ..."` num worktree de tarefa.**
1. Conferências: acha a pasta principal; ela precisa estar na `main` e limpa.
2. Traz `origin/main` e `main` para o ramo. Conflito em gerado se resolve pelo `resolver-gerados`; conflito em código faz `merge --abort` e para, com a tarefa ainda em execução.
3. Checagens de hoje, fechamento e um commit com a mensagem dada.
4. Fast-forward na pasta principal e push, com nova tentativa se a origin andou.
5. Confere que o ramo está na `main` e na `origin/main`; encerra os processos da pasta (nunca a própria sessão); apaga o worktree e o ramo.
6. Tarefa concluída e ainda não integrada: rodar `finalizar` de novo retoma a partir do passo 4.

**Arquivos.**
- `.mentor/scripts/integracao.ts` (novo).
- `.mentor/scripts/cmd-tarefa.ts`.
- `.mentor/esquemas/contexto.json` e `docs-mentor/contexto.json`: `versionamento.fechar_inclui_push`.
- `.mentor/processos/entrega.md` e `AGENTS.md`.
- Testes C069 e registro.

**Critérios.** C069-1 a C069-7, mais o fechamento desta própria tarefa pelo `finalizar` novo.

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
