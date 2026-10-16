# TASK-CHORE-070 · Mentor: ao abrir ou retomar tarefa, listar todas as abertas (em execução com worktree e último commit, pausadas com motivo, concluídas não integradas); limites de 3 em execução e 3 pausadas no repositório e 1 ativa e 1 pausada por worktree; bloquear concluída não integrada, posse órfã, task nova fora da pasta principal e repositório sem remoto

## Plano (Portão 1)

**Origem.** Investigação de 16/10/26 (épico TASK-CHORE-067). O operador pediu que toda abertura de tarefa liste as abertas e que valham limites no repositório (3 em execução e 3 pausadas) e no worktree (1 ativa e 1 pausada). Ele recusou o bloqueio por tempo, porque não distingue abandono de trabalho em paralelo. Aprovado em 16/10/26 ("sim").

**Fato que define o desenho.** O estado de uma tarefa (em execução ou pausada) fica no JSON dentro do ramo dela, e não na `main`. Por isso a lista lê os ramos locais, os worktrees e o registro de posse.

**O que muda.**
- `.mentor/scripts/panorama.ts` (novo): monta a lista e os bloqueios.
- `cmd-tarefa.ts`: o `exigirVaga` mostra a lista e aplica os bloqueios no `iniciar` e no `retomar`; o `task nova` recusa fora da pasta principal.
- `integracao.ts`: preserva o grupo de processos de quem chamou. Defeito visto ao fechar a CHORE-069: o `| tail` da própria chamada foi encerrado e a linha final se perdeu.
- `cmd-doctor.ts`: mostra a lista.
- `tipos.ts`, o esquema e `docs-mentor/contexto.json`: os limites novos.

**Bloqueios.** Concluída fora da main; posse órfã; repositório sem remoto; mais de 3 em execução ou 3 pausadas no repositório; mais de 1 ativa ou 1 pausada no worktree. A própria tarefa não conta.

**Critérios.** C070-1 a C070-6; no projeto real, a lista mostra a CHORE-060 pausada.

## Decisoes tomadas
- O estado é lido dos ramos locais. Uma tarefa só conta se o JSON dela mudou no ramo desde a separação do principal (`git diff principal...ramo`); ramos velhos não carregam estados alheios.
- Os limites de pausadas valem em dois momentos: o `pausar` recusa passar de 3 no repositório ou de 1 no worktree, e o `iniciar` recusa começar tarefa nova com 3 pausadas. O `retomar` é sempre permitido pelos limites de pausadas, porque reduz o número delas.
- Sem limites declarados no contexto, valem os do operador (3, 3 e 1); o projeto declara os três.
- O `encerrarProcessosDaPasta` preserva o grupo de processos (pgrp) de quem chamou. O C069-5 passou a lançar o `sleep` em outro grupo (`detached`), como um laboratório aberto em outro terminal.
- O C049-5 (TASK-CHORE-049) montava um repositório sem remoto, que agora é bloqueado. O cenário dele ganhou um remoto, porque o assunto daquele teste é a recusa na árvore de integração.

## O que nao foi feito, e por que
Restrições (task iniciar semeando reconfirmações e restrição resolvida por ADR): TASK-CHORE-071, a próxima fatia.

## Testes de descoberta
O cenário do C070-1 usou primeiro IDs fora do formato real (`TASK-A`), e o leitor os ignorou; os testes passaram a usar IDs realistas. No projeto real, o `doctor` mostrou a CHORE-060 pausada com o worktree, a data e o motivo.

## Aprendizados
Estado que vive em ramos precisa ser lido dos ramos: o JSON da `main` não diz o que está acontecendo nos worktrees.

## Roteiro Sugerido de Validacao Manual (Usuario)
Não se aplica (melhoria do mentor). Para ver: `node mentor.mjs doctor` mostra a linha "Tarefas abertas no repositório", e o próximo `task iniciar` imprime a lista antes de começar.

## Desfecho e Validacao Real
Lista das abertas, limites e bloqueios implementados; testes do mentor C070-1 a C070-6 aprovados, junto com os C069. O `doctor` real mostra a CHORE-060 pausada. Portão 2 autorizado pelo operador em 16/10/26 ("sim").
