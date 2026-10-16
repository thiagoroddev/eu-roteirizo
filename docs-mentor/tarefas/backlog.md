# Backlog

<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->

## Epicos em fatias

| ID | Titulo | Fatias abertas |
|---|---|---|
| `TASK-BG-084` | Laboratório: reaproveitar a malha OSM em cache quando a área guardada contém a pedida (src/services/graphCache.ts guarda pelo bbox exato e baixa da Overpass a cada romaneio), guardar junto os semáforos do A* por tempo, e botões para salvar a malha da rodada em arquivo e carregar a malha de um arquivo no formato eu-roteirizo/routing-graph-snapshot/v1 (coords, adj, turnRestrictions e perfil com premissas, custos de tempo e semáforos), para calcular sem a Overpass; o botão novo não pode se chamar 'Baixar Malha OSM', nome já usado pelo botão que tenta a Overpass de novo no modo sintético (RunControls.tsx) | TASK-BG-090 |

> Epico nao se executa: executam-se as fatias. Por isso ele nao entra na fila.

## Fila

> A ordem da tabela e a ordem de execucao. Ela e calculada, nunca digitada.
> Criterios, nesta ordem: ordem fixada a mao · XG por ultimo · urgencia · dependencia resolvida · valor · menor esforco.

| # | ID | Titulo | Fatia | Valor | Urgencia | Esforco H/IA | Bloqueada por | Origem |
|--:|---|---|---|---|---|---|---|---|
| 1 | `TASK-BG-090` | Cache da malha por contenção (src/services/graphCache.ts): sem a área exata, usar a menor malha guardada e válida cuja área contenha a pedida, lendo só as chaves; vale para o app e o laboratório; sem mudar a versão do banco do app, que apagaria as malhas em cache 🔍 | 2/2 de TASK-BG-084 | importante | normal | M/M | - | titulo-autossuficiente |
