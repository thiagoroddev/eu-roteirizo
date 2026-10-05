# TASK-BG-050 - Medida unica da caminhada no app e no laboratorio

## Objetivo

O app e o laboratorio medem a caminhada do mesmo roteiro do mesmo jeito. Ultima fatia de calculo do epico TASK-BG-036, antes dos logs (TASK-BG-039).

## O que foi medido

O roteiro "Minha rota" (romaneio 06-07-2026), na mesma malha A*, parada por parada: 15 de 23 paradas iguais ate o metro; 8 diferentes (2: +70 m, 6: -100, 7: -72, 9: +81, 11: -142, 12: -25, 17: -24, 23: -51); total app 3.541 m contra lab 3.283 m.

- A forma de medir ja e a mesma: ancora -> enderecos em ordem -> ancora pela rede pedestre, mais o trecho reto ate o pino na ida e na volta.
- Causa 1 (paradas 6, 7, 9, 17 e 23): onde o pino entra na rede. O app encaixa o pino na rua mais proxima de qualquer tipo (`matchToGraph` em `suggestionPath`): rua de tras, a outra pista ou um caminho de pedestre. O lab usa a frente do endereco na rua do proprio endereco (`defaultVehicleStop`, a regra da parada do veiculo do app, RN-23). Epitacio Pessoa 854, pino a 17 m da ancora: lab 34 m, app 85 m.
- Causa 2 (paradas 2, 11 e 12): juncao de pinos do mesmo predio, que fica na TASK-BG-049.

Decisao: vale a medida do laboratorio. O entregador sai da frente do endereco, na mesma rua em que o carro para.

## O que muda, arquivo por arquivo

1. `src/utils/routing/vehicleStop.ts`: `addressFront(graph, ponto)`, a frente do endereco na rua do proprio endereco (`defaultVehicleStop` com o logradouro do endereco). Uma funcao so para o app e o laboratorio.
2. `src/utils/routing/routePath.ts`, `footCircuitPath`: com malha, ancora -> frente do endereco 1 -> ... -> frente do endereco N -> ancora pela rede pedestre, mais o trecho reto frente <-> pino de cada endereco, ida e volta. O desenho passa pela frente e vai ao pino e volta. Sem malha, igual a hoje (linha reta).
3. `src/utils/routing/estimates.ts`: `stopWalkEstimate` e o total do Info Meu Roteiro (`plannedRouteTotals`) usam o circuito novo; `stopLegs` (distancia ate o proximo endereco na lista da parada) vira trecho reto de saida + rede entre as frentes + trecho reto de chegada.
4. `src/pages/MapPage.tsx`: os resumos de parada ("~28 min · 389 m a pe") no rascunho, na parada selecionada, na sugestao e na visao geral hoje sao em linha reta (nao recebem a malha) e nao batem com o total do Info Meu Roteiro. Passam a receber a malha pedestre; sem malha seguem em linha reta.
5. `__utilidades-back-office__/routing-lab/core/vehicleAnchor.ts`: chama `addressFront`. A conta do lab nao muda.

## Criterios de aceite

1. "Minha rota", malha A*: caminhada do app igual a do laboratorio em todas as paradas, exceto 2, 11 e 12 (TASK-BG-049); ate 1 m por endereco (o lab arredonda o trecho final ao metro).
2. Info Meu Roteiro da "Minha rota" cai de ~3,54 km para ~3,3 km a pe; o tempo a pe cai junto.
3. O resumo de cada parada no app mostra a mesma caminhada que ela soma no total.
4. O mapa do app desenha o circuito passando pela frente de cada endereco, com ida e volta ao pino.
5. Numeros do laboratorio nao mudam (rodada do 06-07-2026 e testes).
6. Sem malha, o app continua em linha reta.
7. Reconferir o +24% do plano do experimento do lab na conta do app; o que nao fechar vai para o Desfecho.

## Testes (TDD, antes)

- Pino mais perto da rua de tras: o circuito do app passa pela frente na rua do endereco.
- Pino em frente a ancora: o circuito vale so o trecho reto, ida e volta.
- Dois enderecos na mesma rua: rede entre as frentes + os dois trechos retos.
- Distancia ate o proximo endereco: saida reta + rede + chegada reta.
- Sem malha: identico a hoje.
- Frente do endereco: a mesma funcao no app e no laboratorio.
- Validacao com dados reais: script com o JSON e a malha do 06-07, app contra lab parada por parada.

## Impacto

Telas do app: Info Meu Roteiro, painel do mapa, resumos de parada, distancias da lista e o traco do circuito a pe. Roteiros salvos nao mudam (distancias recalculadas na hora). Laboratorio: so passa a chamar a funcao compartilhada.

## Riscos

- Endereco sem rua com nome por perto: a frente cai na rua mais proxima, como hoje.
- Desempenho do rascunho: o resumo da parada em montagem passa a rodar A* a cada toque. Medir no maior rascunho do roteiro (6 enderecos); se ficar lento, o rascunho mantem a linha reta e so a parada firmada usa a malha, com aviso antes.

## Fora desta tarefa

- TASK-BG-049: regra unica de endereco (mesmo nome e numero vira um endereco so, pino com mais pacotes, tempo de entrega por endereco) no app, no Original e no lab.
- TASK-BG-039: tempos e distancias detalhados no log e no card, segundo cabecalho, Score e Status fora, penalidades do Valhalla, posicao 1 duplicada.
- Valhalla no app (o app nao usa Valhalla).

## Proporcionalidade

Pediram explicar e unificar a medida. A mudanca e o ponto de entrada do pino numa funcao compartilhada. O item 4 (resumos de parada com malha) e acrescimo declarado: sem ele o numero da parada continua diferente do total, que e a divergencia que a tarefa elimina. Sem tela, dependencia ou dado novo.

## Validacao manual (depois dos gates)

1. App, "Minha rota", Info Meu Roteiro: caminhada ~3,3 km.
2. No mapa, uma parada da Vieira Souto e a da Epitacio Pessoa 854: o circuito passa pela frente do endereco; o resumo da parada mostra a mesma distancia que ela soma no total.
3. Laboratorio, A*, referencia "Minha rota": parada por parada, a mesma caminhada do app, exceto 2, 11 e 12.

## Desfecho e Validacao Real

Implementado: `addressFront` em `src/utils/routing/vehicleStop.ts`; `footCircuitPath` (rede entre as frentes + trecho reto ida e volta, desenho com ida e volta ao pino) e `stopLegs` (saida reta + rede + chegada reta) no app; resumos de parada do `MapPage` com a malha pedestre; o laboratorio chama `addressFront` na ancora (conta inalterada). Testes novos: `addressFront` (2), `footCircuitPath` pela frente (3), `stopLegs` pela frente (1), com a esquina sintetica `__fixtures__/cornerGraph.ts`.

Gates: tipos, lint, testes (1595) e build aprovados pelo `task gates`.

Validacao com dados reais ("Minha rota", 06-07-2026, malha OSM A*, script parada por parada app contra lab):

- 20 de 23 paradas iguais ate 4 m (antes 15); as paradas 6, 7, 9, 17 e 23 (causa 1) agora batem: 6 de 296 para 196 m (lab 196), 7 de 204 para 131 (lab 132), 9 de 197 para 279 (lab 278), 17 de 40 para 16 (lab 16), 23 de 85 para 33 (lab 34).
- Sobram as paradas da juncao de pinos (TASK-BG-049): 2 (app 370, lab 250), 11 (394 contra 339) e 12 (367 contra 342).
- Total a pe do app: 3.541 -> 3.476 m (lab 3.283). O criterio 2 previa ~3,3 km e nao foi atingido: a parada 2 piorou (180 -> 370 m). Os tres pinos da Visconde de Piraja 414 estao a 40 m da Visconde de Piraja e mais perto da Maria Quiteria; um ganha frente na Maria Quiteria e dois na Visconde de Piraja, e o circuito anda entre as duas ruas. O lab junta os tres num endereco so (uma frente). Isso fecha com a TASK-BG-049 (mesmo nome e numero = um endereco, pino com mais pacotes).
- Plano do experimento do lab na conta do app: 4.209 -> 4.039 m (lab 3.401). Da diferenca de 638 m, 621 m estao nas tres paradas com predio juntado (stop_g8, stop_g7, stop_g10), tambem da TASK-BG-049; sobra stop_g12 com 15 m.
- Desempenho: a estimativa da maior parada (6 enderecos) leva ~14 ms na malha real; o rascunho continua recalculando por toque sem travar, entao manteve a malha (sem o recuo para linha reta previsto no risco).

Aprendizado: a frente do endereco depende do pino; pinos imprecisos do mesmo predio caem em ruas diferentes. A medida unica so fica completa com o endereco unico (TASK-BG-049).
