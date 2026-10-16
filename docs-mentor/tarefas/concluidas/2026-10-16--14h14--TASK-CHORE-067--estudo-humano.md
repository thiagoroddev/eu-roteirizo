# TASK-CHORE-067 · Mentor: trabalho não pode ficar órfão

## Plano

Épico aberto em 16/10/26 depois da investigação pedida pelo operador. Foram encontradas 15 tarefas concluídas fora da main e vários worktrees abertos, embora as IAs tivessem confirmado o fechamento. Causas:
- a CHORE-058 e a CHORE-055 pararam no Portão 2, porque o núcleo e o AGENTS.md divergem sobre o push;
- o épico BG-075 foi feito num clone sem remoto;
- a CHORE-060 ficou abandonada em execução;
- o índice ordenava as datas como texto `dd/mm`.

O épico foi dividido em 4 fatias, em ordem, aprovadas pelo operador.

## Decisoes tomadas

- **TASK-CHORE-068:** o índice de concluídas é ordenado pela data real e traz as 100 mais recentes; o histórico completo fica em `0-indice-AAAA-MM.md`.
- **TASK-CHORE-069:** o `task finalizar` integra a tarefa. Ele traz a main, fecha, commita, leva à main, envia, encerra os processos do worktree e apaga worktree e ramo depois de conferir que tudo está na main e na origin. A coordenadora fecha na pasta principal.
- **TASK-CHORE-070:** abrir ou retomar uma tarefa lista as abertas do repositório, lidas dos ramos, e aplica os limites (3 em execução e 3 pausadas no repositório, 1 ativa e 1 pausada por worktree). Também bloqueia concluída fora da main, posse órfã e repositório sem remoto, e o `task nova` só roda na pasta principal.
- **TASK-CHORE-071:** o plano nasce sem restrições copiadas (absorve a TASK-CHORE-064), qualquer ADR da pasta resolve a restrição que cita, e o lembrete da revisão geral do `finalizar` é calculado antes de integrar.

## O que nao foi feito, e por que

- Pastas por mês para as tarefas concluídas: pedido retirado pelo operador.
- O resto da TASK-CHORE-060 (habilidade de solvers e skills fora do lugar) segue pausado, como insumo de outra tarefa.

## Testes de descoberta

O uso real revelou dois defeitos, corrigidos na fatia seguinte: o `| tail` da chamada encerrado (corrigido na CHORE-070) e o código 1 no fim do `finalizar` (corrigido na CHORE-071).

## Aprendizados

Regra em texto não segurou o fechamento; o comando, sim. Cada fatia foi fechada pelo `finalizar` da anterior.

## Roteiro Sugerido de Validacao Manual (Usuario)

Feito no uso: as fatias 069, 070 e 071 foram fechadas pelo comando novo, com a linha final "concluida, integrada em main e enviada".

## Desfecho e Validacao Real

As quatro fatias foram concluídas em 16/10/26. O mentor agora não deixa o fechamento pela metade, mostra em toda abertura o que está aberto, limita o trabalho em andamento e não infla a regra das restrições.
