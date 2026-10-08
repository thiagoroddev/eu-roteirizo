# TASK-BG-061 · Laboratorio: dossie com distancia total de veiculo + caminhada correta, trechos identificados pela parada e limite violado por receita

## Escopo anotado antes do plano

Item 4 da TASK-BG-039, separado pelo mantenedor em 08/10/26. O plano tecnico vem quando a tarefa for puxada.

No dossie do romaneio `06-07-2026.xlsx` no A\* (validacao da TASK-BG-042, 04/10/26):

1. "Distancia Total Percorrida (veiculo + caminhada)" mostra so o veiculo (7,86 km; com a caminhada seriam
   11,32 km). Em 08/10/26 o rotulo continua em `core/exportReport.ts` (secao da decomposicao); conferir a soma.
2. Trechos identificados por `del_pt_...` em vez da parada. A numeracao unica entre card, dossie e
   explicabilidade (item 5 da TASK-BG-039) foi descartada; aqui o dossie usa a numeracao pela posicao na
   rota, a mesma do card "Sequencia Completa de Paradas".
3. O dossie nao diz qual limite cada receita violou nem em qual parada.
