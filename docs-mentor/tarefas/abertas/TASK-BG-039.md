# TASK-BG-039 · Laboratorio: logs dos cards e dossie com a caminhada de cada parada (endereco por endereco, distancia, tempo e vias), totais de veiculo e de caminhada corretos e trechos identificados pela parada

## Escopo anotado antes do plano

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
