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
