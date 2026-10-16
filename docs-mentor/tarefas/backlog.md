# Backlog

<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->

## Epicos em fatias

| ID | Titulo | Fatias abertas |
|---|---|---|
| `TASK-CHORE-067` | Mentor: trabalho não pode ficar órfão. Fechar a tarefa integra na main; abrir tarefa lista todas as abertas e respeita limites (3 em execução e 3 pausadas no repositório, 1 ativa e 1 pausada por worktree); índice de concluídas em ordem e arquivado; restrições sem reconfirmação falsa. Investigação de 16/10/26: CHORE-058/055 paradas no Portão 2 (núcleo e AGENTS.md divergem sobre o push), épico BG-075 num clone sem remoto, CHORE-060 abandonada em execução, índice ordenado por dd/mm | TASK-CHORE-069, TASK-CHORE-070 (reserva), TASK-CHORE-071 (reserva) |

> Epico nao se executa: executam-se as fatias. Por isso ele nao entra na fila.

## Fila

> A ordem da tabela e a ordem de execucao. Ela e calculada, nunca digitada.
> Criterios, nesta ordem: ordem fixada a mao · XG por ultimo · urgencia · dependencia resolvida · valor · menor esforco.

| # | ID | Titulo | Fatia | Valor | Urgencia | Esforco H/IA | Bloqueada por | Origem |
|--:|---|---|---|---|---|---|---|---|
| 1 | `TASK-CHORE-069` | Mentor: task finalizar integra a tarefa (merge de origin/main e main no ramo, fast-forward na pasta principal, push, conferência pelo conteúdo de que nada fica de fora, encerrar processos do worktree, apagar worktree e ramo) e recusa apagar o que não estiver na main; contexto.json declara que 'pode fechar' inclui o push, resolvendo a divergência entre núcleo e AGENTS.md 🔍 | 2/4 de TASK-CHORE-067 | importante | normal | M/M | - | titulo-autossuficiente |
