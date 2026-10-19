# Backlog

<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->

## Fila

> A ordem da tabela e a ordem de execucao. Ela e calculada, nunca digitada.
> Criterios, nesta ordem: ordem fixada a mao · XG por ultimo · urgencia · dependencia resolvida · valor · menor esforco.

| # | ID | Titulo | Fatia | Valor | Urgencia | Esforco H/IA | Bloqueada por | Origem |
|--:|---|---|---|---|---|---|---|---|
| 1 | `TASK-BG-094` | Laboratório: a seção 2.2 do dossiê (core/exportReport.ts) diz sempre 'Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x)', mas desde a TASK-BG-093, com malha OSM, par sem caminho não é estimado e a tentativa falha com o motivo; a estimativa (linha reta x 1,35) só vale sem malha (provedor sintético). A linha passa a dizer o que a rodada usou: com malha, sem estimativa; sem malha, estimativa geodésica x 1,35 🔍 | - | desejavel | normal | P/P | - | titulo-autossuficiente |
