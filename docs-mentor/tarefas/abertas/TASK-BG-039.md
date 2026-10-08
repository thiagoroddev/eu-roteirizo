# TASK-BG-039 · Laboratorio: vocabulario unico de parada, endereco, entrega e pacote no cabecalho, editor do romaneio, escopo de comparacao, tabela e dossie

## Escopo reduzido ao item 3 (decisao do mantenedor, 08/10/26)

Desta lista, so o **item 3** (vocabulario) continua nesta tarefa. Destino dos outros:

| Item | Destino |
|---|---|
| 1 | popups descartados; o dado da caminhada pela rede por endereco vai para a TASK-BG-062 |
| 2 | TASK-BG-062 (card de comparacao); nos popups do mapa ja esta resolvido |
| 4 | TASK-BG-061 |
| 5, 6, 8, 12 | descartados (o sinal do delta do item 6 ja foi corrigido na TASK-RF-091) |
| 7 | TASK-BG-062 (formato de tempo unico; decisao do mantenedor, 08/10/26) |
| 9, 10 | TASK-BG-062 (o Score do card permanece) |
| 11 | TASK-BG-063 |

## Escopo anotado antes do plano (original, 04/10/26)

Itens que o mantenedor aprovou para esta fatia em 04/10/26, na validacao da TASK-BG-042 (dossie do
romaneio `06-07-2026.xlsx` no A*). O plano tecnico vem quando a fatia for puxada, depois da TASK-BG-045
e da TASK-BG-043.

1. Caminhada de cada endereco ate a ancora pela rede, e a linha reta com o rotulo de linha reta, as duas
   no popup do endereco, no popup da ancora, no log e no dossie. Hoje a rodada mede a rede de cada
   endereco (evidencia do limite de 120 m, `core/runner.ts`), mas guarda so o maior valor, e os popups
   mostram so a linha reta com o rotulo "distancia de caminhada": o numero que decide a elegibilidade nao
   aparece.
2. Tempo de entrega por parada separado entre entregas e pacotes extras (`N entregas x base + M extras x
   adicional`), a regra de atendimento que a TASK-BG-042 passou a aplicar por endereco.
3. Vocabulario igual em todo lugar: parada, endereco, entrega no atendimento e pacote. Hoje o cabecalho do
   laboratorio diz "52 paradas" e "(52 entregas)" para 52 enderecos (61 entregas no atendimento); o mesmo
   aparece no editor do romaneio, no escopo de comparacao, na tabela e no dossie ("52 paradas fisicas /
   52 entregas"). O titulo do cenario usa "paradas" por causa do limpador de nomes do historico
   (`browser/historyHelpers.ts`), que precisa aceitar a palavra nova.
4. Do mesmo dossie: "Distancia Total Percorrida (veiculo + caminhada)" mostra so o veiculo (7,86 km; com a
   caminhada seriam 11,32 km); trechos identificados por `del_pt_...` em vez da parada; o dossie nao diz
   qual limite cada receita violou nem em qual parada.
5. Mesma parada com numeros diferentes em cada lugar (rodada `run_2026-10-04T21-31-54-352Z`, romaneio de
   teste, Valhalla): o card "Sequencia Completa de Paradas" numera pela posicao na rota (Parada #1, #4); a
   sequencia do dossie numera pelo passo contando a partida do veiculo (Parada #2, #5); a explicabilidade
   (card e dossie) usa o id interno ("Parada #g5", "stop_g5", "Parada #stop_g1"). "Parada #5" e o grupo de
   3 enderecos no dossie e o "Apto 50" (stop_5) no card de explicabilidade. Usar uma numeracao so.
6. Delta negativo impresso como "+-269 m" no passo 1 da explicabilidade, com o motivo "em relacao a 1a
   entrega selecionada" para candidatos mais proximos que o escolhido (`core/trace.ts`, mensagens do passo
   inicial).
7. Tempo formatado de jeitos diferentes para o mesmo numero: card de explicabilidade "Tempo: 3 min" e
   dossie "2min 44s" (164 s); e o formatador do dossie (`fmtDur` em `core/exportReport.ts`) arredonda os
   segundos separado dos minutos e imprime "2min 60s" (179,6 s).
8. Parada de um endereco no card de sequencia: "1 enderecos atendidos a pe nesta parada" (plural errado).

9. Pedido do mantenedor (05/10/26): nada que entra no calculo pode ficar fora do log, nem do card. Cada
   tempo e distancia aparece separado: veiculo (distancia e tempo), caminhada (rede e trecho final),
   entrega normal (base por entrega no atendimento), entrega adicional (pacotes extras), tempo de parada
   (sobretaxa por parada) e as penalidades que de fato entram na conta. O laboratorio esta certo em cobrar
   o tempo de parada; o app nao cobra.
10. Card "Resultados da Rodada": sair as colunas Score e Status (falha ou fora do ranking vira marca ao
    lado do nome; o Delta % passa a comparar a duracao total); entrar tempo de entrega e tempo de parada; e
    um segundo cabecalho "iguais em todas as receitas exibidas" com o que nao muda entre as receitas da
    aba (paradas, caminhada, entrega, parada), no lugar de colunas que repetem o mesmo valor. A tabela
    comparativa do dossie e o "Copiar Log" seguem o card.
11. Penalidades do Valhalla (medido no Valhalla local em 05/10/26): `traffic_signal_penalty` e
    `crossing_penalty` nao mudam tempo nem custo (o Valhalla ignora as opcoes); `maneuver_penalty` muda so o
    custo (a escolha do caminho), nao o tempo. A janela de ajustes, o selo do card e o dossie dizem que
    somam tempo. Mostrar so o que entra na conta: conversoes contadas pelas manobras do `/route` com o
    custo de manobra rotulado como "escolha do caminho, fora do tempo", e tirar (ou marcar "sem efeito")
    semaforo e travessia. Travessias a pe contadas pelo desenho da calcada (TASK-BG-041).
12. Na explicabilidade do vizinho mais proximo, passo 1, dois candidatos com a posicao 1 (o escolhido e o
    mais proximo), rodada `run_2026-10-05T03-38-18-578Z`.
