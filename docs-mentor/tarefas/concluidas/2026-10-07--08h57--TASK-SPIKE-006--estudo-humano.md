# TASK-SPIKE-006 · Laboratorio: prototipo de A* por tempo

## Escopo anotado antes do plano

Combinado com o mantenedor em 07/10/26. O plano tecnico vem quando a tarefa for puxada (skills
`spike-e-investigacao` e `planejamento`).

### Problema

O tempo de transito do laboratorio nao e realista e nao conta o que aumenta o tempo:

- **Valhalla:** `traffic_signal_penalty` e `crossing_penalty` nao mudam tempo nem custo (o Valhalla
  ignora as opcoes); `maneuver_penalty` muda so a escolha do caminho, nao o tempo (medicao de 05/10/26,
  item 11 da TASK-BG-039). A TASK-SPIKE-004 ja tinha registrado duracao do carro sem espera de semaforo
  e velocidades otimistas.
- **A\* local:** o tempo e so distancia / velocidade media (`providers/localRoadProvider.ts:149`). A
  penalidade de retorno (+1500) e de via de servico (+300) em `src/utils/routing/aStar.ts:116-126` so
  muda a escolha do caminho, em metros equivalentes, e nunca vira segundos. `waitSeconds` e fixo em 0
  (`core/evaluate.ts:216`, `core/evaluateGrouped.ts:325`) e significa espera em janela de horario, nao
  semaforo.

**Requisito contradito pelo codigo (nucleo §6, item 4):** o RF-70 esta como implementado com o
criterio "Penalidade entra no custo do caminho minimo e na matriz usada pelas receitas", e nenhum dos
dois motores faz isso. Decidir o status do RF-70 junto com o desfecho desta SPIKE.

### Objetivo

Nao e evitar semaforo: e **decidir pelo que leva menos tempo**, contabilizando tudo o que aumenta o
tempo, e escolher caminho e ordem das paradas com base nisso.

Hipotese: uma versao nova do A\*, so no laboratorio, com custo de aresta em segundos (nome canonico:
*fastest path with turn costs*, como OSRM e GraphHopper):

- velocidade por tipo de via (ou `maxspeed`);
- segundos por conversao a direita, a esquerda e retorno, pelo angulo (`turnAngle` ja existe);
- segundos de espera por no `highway=traffic_signals` do OSM (a consulta de `valhalla/medir.ts` ja traz
  esses nos);
- heuristica admissivel (distancia geodesica / maior velocidade), para continuar achando o otimo.

Valores de partida pelos perfis do OSRM/GraphHopper, identificados como **estimativa** (nao calibrados).

### Restricoes

- Nao tocar o A\* nem a malha do app (`src/utils/routing/`): o prototipo e um motor novo do
  laboratorio ("A\* por tempo"), ao lado do A\* atual e do Valhalla.
- So o A\*. Valhalla fica fora (a matriz dele nao traz o trajeto; por par seria N² chamadas).
- Nao trocar de otimizador: OR-Tools continua como referencia futura so com beneficio demonstrado
  (`docs-mentor/rascunhos/planejamentos/2026-09-14--base-final-motor-e-app-mobile.md`).
- Conferir quais receitas decidem por tempo: as de paradas usam a formula
  (`objective.evaluateStepCost`), o vizinho mais proximo tem `useDuration`, e a insercao mais barata
  decide so por distancia (`algorithms/cheapestInsertion.ts`) e nao sentiria o motor novo.

### Validacao: cenarios com resposta conhecida (oraculo)

A regua nao pode ser o proprio tempo calculado (circular). Cada cenario e montado para distancia e
tempo escolherem diferente, com a resposta certa definida antes de rodar:

| Cenario | Pela distancia | Pelo tempo |
|---|---|---|
| Parada A a 300 m com 3 semaforos, B a 400 m em reta livre | A | B |
| Retorno contra contornar o quarteirao, mais longo | retorno | contorna, se os segundos mandarem |
| Duas esquerdas contra tres direitas um pouco mais longas | esquerdas | direitas |
| Controle: sem semaforo nem conversao relevante | igual | igual |

Duas camadas: testes automaticos com malhas pequenas sinteticas (logica do custo e otimalidade) e
cenarios criados no editor do laboratorio sobre o mapa real de Ipanema (semaforo nao mapeado no OSM e
achado, nao falha).

Os cenarios provam que o motor **decide** por tempo, nao que os segundos estao **certos**.

### Criterios de sucesso

1. O A\* por tempo acerta todos os cenarios com oraculo, inclusive o de controle.
2. Nos romaneios reais (06-07, 25-09, 29-09), caminho e ordem fazem sentido para o mantenedor no mapa.
3. Matriz no maximo 2x mais lenta que a do A\* atual no mesmo romaneio.

### Desfecho previsto

- **Deu certo:** o tempo entra nos resultados com cada parcela a mostra (nivel 2: total, comparacao e
  pontuacao das receitas; nivel 1: card, tabela, log e dossie). Ai se retomam o item 11 da TASK-BG-039
  e o log de tempo e distancia por receita (item 6 do rascunho
  `docs-mentor/rascunhos/planejamentos/2026-10-06--multirao-de-ui.md`), em que cada linha pertence ao
  dono real do custo (trecho, parada, entrega, pacote extra), sem atribuir evento compartilhado a um
  pacote qualquer.
- **Nao deu:** o codigo do prototipo sai, os aprendizados ficam aqui, e tudo continua como esta.

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

### Pergunta do spike

Um A\* que decide por tempo (deslocamento por classe de via + conversoes + semaforos) escolhe caminho
e ordem diferentes do A\* por distancia **exatamente onde o tempo manda**, fica igual no controle e
cabe em ate 2x o tempo de matriz do A\* atual?

Problema canonico: *fastest path with turn costs* (roteamento por aresta com custo de conversao e de no),
como nos perfis de carro do OSRM e do GraphHopper.

### O que o codigo mostrou na descoberta

- O laboratorio monta a matriz chamando `findRoute` do provedor para cada par
  (`providers/matrix.ts`, `buildDirectedDistanceMatrix`), com cache por `providerId:profileId`. Um
  provedor novo com `durationSeconds` por tempo entra na matriz sem mexer nas receitas.
- As receitas de paradas decidem pela formula (`core/objective.ts`, `evaluateStepCost`). O preset
  `preset-modeled-time` usa `vehicleTravelSeconds`, que e a duracao da matriz: com ele, a ordem passa a
  depender do motor novo. O vizinho mais proximo individual tem `metric: "duration"`. A insercao mais
  barata individual decide so por distancia (`algorithms/cheapestInsertion.ts`) e nao sente o motor.
- O A\* do app (`src/utils/routing/aStar.ts`) ja usa estado (no, no anterior), entao ja sabe de onde
  veio em cada esquina; a penalidade dele e em metros e so para retorno e via de servico.
- A malha (`buildGraph`) guarda `highway` e rotatoria por aresta, mas descarta `maxspeed` e nao traz
  nos de semaforo (a consulta Overpass pede so vias). Os ids dos nos sao ids OSM, entao um no de
  semaforo da Overpass casa direto com o no da malha.
- O motor e escolhido em `browser/lab.worker.ts` (`createProviders`), `browser/components/RunControls.tsx`
  (dois botoes) e `node/run.ts` (`--motor`). `RoutingEngineId` em `core/types.ts`.

### Modelo de custo (tabela unica, rotulada como estimativa)

| Parcela | Regra | Valor de partida | Fonte |
|---|---|---|---|
| Deslocamento | comprimento / velocidade da classe | velocidade urbana por classe (primary/secondary mais rapidas, residential, service e living_street mais lentas), com a `vehicleSpeedKmH` da bancada como referencia da via residencial | OSRM car.lua usa 25 km/h em residential, 15 em service, 10 em living_street; as classes altas do OSRM (65/55/40) sao de rodovia e serao reduzidas para cidade |
| Conversao | sigmoide do angulo, maximo 7,5 s | `turn_penalty = 7.5`, `turn_bias = 1.075` | OSRM car.lua (`process_turn`) |
| Cruzar o fluxo | conversao a esquerda (mao direita) | +2 s | OSRM car.lua (`oncoming_turn_penalty = 2.0`) |
| Retorno | angulo > ~150 graus | 20 s | OSRM car.lua (`u_turn_penalty = 20`) |
| Rotatoria | sem custo de conversao | 0 | regra atual do A\* (`isRoundabout`) |
| Semaforo | ao entrar em no `highway=traffic_signals` ou `crossing=traffic_signals`; dois a menos de 30 m no mesmo trajeto contam um | espera media estimada ~15 s (atraso uniforme de chegada aleatoria, vermelho^2 / (2 x ciclo), com ciclo e vermelho tipicos) | estimativa; sem medicao propria |

A esquerda/direita sai do sinal do produto vetorial entre a aresta de chegada e a de saida (o
`turnAngle` atual da so o modulo). Heuristica: distancia geodesica / maior velocidade da tabela, que
nunca superestima o tempo, e o A\* continua achando o otimo.

### O que muda, arquivo por arquivo

| # | Arquivo | Acao | O que |
|---|---|---|---|
| 1 | `__utilidades-back-office__/routing-lab/providers/timeAwareAStar.ts` | NOVO | A\* com custo em segundos (tabela acima); devolve caminho, metros, segundos e parcelas com contagem |
| 2 | `__utilidades-back-office__/routing-lab/providers/timeAwareRoadProvider.ts` | NOVO | Provedor `local-road-time`, reusa `matchToGraph` e `pathToLatLngs`; `profileId` com os parametros |
| 3 | `__utilidades-back-office__/routing-lab/providers/trafficSignals.ts` | NOVO | Consulta Overpass dos semaforos no bbox (construtor puro), cache em memoria; falha vira conjunto vazio com aviso |
| 4 | `__utilidades-back-office__/routing-lab/providers/localRoadProvider.ts` | ALTERAR | Campo opcional `timeBreakdown` no tipo `RoadRouteSegment` |
| 5 | `__utilidades-back-office__/routing-lab/core/types.ts` | ALTERAR | `RoutingEngineId` ganha `"local-time"` |
| 6 | `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` | ALTERAR | `createProviders` cria o provedor por tempo com os semaforos; caminhada igual |
| 7 | `__utilidades-back-office__/routing-lab/browser/components/RunControls.tsx` | ALTERAR | Terceiro botao "A\* por tempo", mesma primitiva dos outros dois |
| 8 | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | ALTERAR | Tipo do estado do motor e fingerprint com o sufixo do motor por tempo |
| 9 | `__utilidades-back-office__/routing-lab/node/run.ts` | ALTERAR | `--motor local-time` |
| 10 | `__utilidades-back-office__/routing-lab/node/compararTempo.ts` | NOVO | Medicao nos romaneios 06-07, 25-09 e 29-09: tempo de matriz, pares com caminho diferente, ordem diferente por receita, parcelas; resumo em `.mentor-saidas/spike-006/` sem nome nem CPF |
| 11 | `__utilidades-back-office__/routing-lab/providers/timeAwareAStar.test.ts` | NOVO | Oraculos de caminho, otimalidade contra Dijkstra por forca bruta, soma das parcelas |
| 12 | `__utilidades-back-office__/routing-lab/providers/timeAwareRoadProvider.test.ts` | NOVO | Oraculo de ordem com a formula tempo modelado |

Nada em `src/`. O A\*, a malha e a consulta OSM do app ficam intactos.

### Criterios de aceite

1. **Caminho, semaforos:** A a 300 m com 3 semaforos contra B a 400 m em reta livre; distancia escolhe
   A, tempo escolhe B. (`timeAwareAStar.test.ts > prefere a reta livre mais longa a rota curta com tres semaforos`)
2. **Caminho, retorno:** contorna o quarteirao so quando o contorno leva menos tempo que o retorno.
   (`> troca retorno por contorno do quarteirao so quando o contorno leva menos tempo`)
3. **Caminho, esquerdas:** tres direitas um pouco mais longas vencem duas esquerdas.
   (`> prefere tres conversoes a direita a duas a esquerda cruzando o fluxo`)
4. **Controle:** sem semaforo, mesma classe e sem conversao relevante, mesmo caminho do A\* atual.
   (`> controle sem semaforo nem conversao devolve o mesmo caminho do A* por distancia`)
5. **Otimalidade:** custo igual ao Dijkstra por forca bruta em malhas aleatorias pequenas.
   (`> custo igual ao Dijkstra por forca bruta em malhas aleatorias`)
6. **Parcelas:** somam a duracao devolvida e contam cada evento. (`> parcelas somam a duracao e contam cada evento`)
7. **Ordem:** com a formula tempo modelado, a receita de paradas visita primeiro a parada mais rapida e
   nao a mais proxima; no controle a ordem e a do motor atual.
   (`timeAwareRoadProvider.test.ts > receita por tempo inverte a ordem quando a parada mais proxima tem semaforos`)
8. **Desempenho:** matriz em ate 2x a do A\* atual nos tres romaneios (script `node/compararTempo.ts`,
   resultado no desfecho).
9. **Validacao humana:** caminho e ordem fazem sentido no mapa para o mantenedor (roteiro abaixo).

### Roteiro de validacao no laboratorio (mantenedor)

1. Criar no editor um cenario por oraculo, sobre ruas de Ipanema que voce conhece: (a) duas paradas a
   distancias parecidas, uma atras de uma sequencia de semaforos e outra numa rua sem semaforo;
   (b) uma parada do outro lado de uma rua de mao dupla, onde o caminho curto exige retorno;
   (c) um destino alcancavel por duas esquerdas ou por tres direitas; (d) controle numa area sem semaforo.
2. Rodar cada cenario nos motores "A\* (distancia)" e "A\* por tempo", com a formula **tempo modelado**.
3. Conferir no mapa o caminho e a ordem. Se o motor nao "ver" um semaforo que existe, e um no que falta
   no OSM: anotar a esquina, e achado do spike.
4. Rodar os romaneios 06-07, 25-09 e 29-09 nos dois motores e julgar se o A\* por tempo escolhe o que
   voce faria.

### Validacao automatizada proporcional

Typecheck e lint do projeto (gates declarados) e os testes do `routing-lab`. A suite inteira so se
algum arquivo compartilhado mudar, o que o plano nao preve. Build nao se aplica: o laboratorio nao
entra no artefato de producao.

### Timebox

Uma sessao de execucao para os itens 1 a 7 e 11 a 12; a medicao (10) e a validacao humana em seguida.
Se o custo por tempo nao passar nos oraculos em duas tentativas, para e volta com as opcoes (nucleo §8).

### Desfecho previsto

- **Deu certo** (oraculos verdes, ate 2x e o mantenedor concorda no mapa): o codigo do prototipo vira
  base de uma tarefa de producao no laboratorio para o tempo entrar nos resultados com parcelas a mostra
  (niveis 2 e 1), e se decide o status do RF-70.
- **Nao deu:** apagar os arquivos novos, reverter as alteracoes 4 a 9, registrar os aprendizados.
<!-- mentor:plano:fim -->

## Desfecho e Validação Real

### Execucao (07/10/26)

**Oraculos automaticos: 13 de 13 verdes** (`providers/timeAwareAStar.test.ts`, 8; `providers/timeAwareRoadProvider.test.ts`, 5).
O vermelho inicial foi so "modulo inexistente", fraco como prova; por isso cada parcela do custo foi
desligada uma a uma (mutacao) e o teste certo falhou em cada caso, e so ele:

| Mutacao no custo | Teste que falhou |
|---|---|
| semaforo = 0 s | prefere a reta livre mais longa a rota curta com tres semaforos |
| retorno = 0 s | troca retorno por contorno do quarteirao so quando o contorno leva menos tempo |
| sem vies de lado e sem +2 s de fluxo contrario | prefere tres conversoes a direita a duas a esquerda cruzando o fluxo |
| sigmoide da esquerda zerada | prefere tres conversoes a direita a duas a esquerda cruzando o fluxo |
| heuristica x3 (superestima) | custo igual ao Dijkstra por forca bruta em malhas aleatorias |

O oraculo do retorno tambem mostrou uma diferenca de comportamento real do A\* atual: a penalidade de
1500 m faz ele contornar o quarteirao mesmo quando o contorno tem 445 m; o A\* por tempo faz o retorno
nesse caso (34,7 s contra 66,2 s), e contorna quando o contorno e curto (25,9 s).

**Gates de rotina:** `tsc -b` limpo; `eslint .` limpo (o Prettier so reformatou as linhas novas);
`vitest run __utilidades-back-office__/routing-lab/` com 69 arquivos e 573 testes verdes. Nada em `src/`.

### Desvios do plano

- **Botao do seletor:** o plano dizia "mesma primitiva Button do ui/ dos dois botoes atuais", mas os dois
  sao `<button>` nativos. O terceiro segue os vizinhos para o grupo ficar igual; trocar os tres pela
  primitiva e assunto do multirao de UI (item 10).
- **Janela de ajustes:** para nao mexer no `ValhallaConfigModal`, o motor por tempo abre a aba do A\*
  local (a velocidade de la vira a velocidade da via residencial).
- **Semaforos na CLI:** `runLabCli` ganhou a opcao `trafficSignals` (para a medicao nao baixar duas vezes).
- **Testes da busca de semaforos** ficaram no arquivo de teste do provedor (3 testes a mais, sem rede).

### Medicao nos romaneios (`node/compararTempo.ts`, resumo em `.mentor-saidas/spike-006/resumo.md`)

Primeira rodada saiu **sem semaforos**: a Overpass recusa pedido sem `User-Agent` (HTTP 406, o Node nao
manda um) e o espelho limitou (429). Corrigido em `providers/trafficSignals.ts` (cabecalho e segunda
volta com espera). Segunda rodada, com 142 a 192 semaforos por romaneio (93 a 95% deles casam com nos da
malha):

| Romaneio | Pontos | Matriz atual | Matriz por tempo | Razao | Pares com caminho diferente |
|---|---|---|---|---|---|
| 06-07 | 96 | 11,5 s | 30,5 s | **2,66x** | 2518 de 9120 |
| 25-09 | 112 | 19,8 s | 41,4 s | **2,10x** | 4064 de 12432 |
| 29-09 | 130 | 22,8 s | 62,8 s | **2,76x** | 4418 de 16770 |

- **Criterio de desempenho (ate 2x): reprovado** nos tres. Sem semaforos a razao era 1,16x a 1,18x:
  o custo vem do estado extra do grupo de semaforos e da heuristica dividida pela maior velocidade.
- **Tempo total das receitas subiu 3% a 8%** com semaforos (sem eles, caia 2% a 5%, porque as
  avenidas ficaram mais rapidas que os 25 km/h fixos do A\* atual).
- **Ordem mudou** em 5 das 6 receitas otimizadas (vizinho mais proximo e 2-opt); a ordem importada
  nao muda por definicao, so os tempos e caminhos de cada trecho.

**Achado sobre o A\* atual (nucleo §6, reportar):** em 147 de 2838 pares amostrados do 29-09, o A\*
atual roda ~1 km a mais. Exemplo: par 42->6, 1306 m no A\* atual contra 300 m no A\* por tempo. Causa:
`src/utils/routing/aStar.ts:120` soma 1500 m a qualquer angulo acima de 110 graus, inclusive uma esquina
fechada comum de 118 graus (nao e retorno) e inclusive em no que nao e cruzamento. O A\* por tempo cobra
essa esquina como conversao (~7,5 s) e segue. O A\* e o do app: o mesmo desvio pode aparecer no
"Meu roteiro". Nao corrigido (fora do spike; corrigir exige tarefa propria).

### Primeira rodada do mantenedor no laboratorio (07/10/26)

Mesmo romaneio, 22 paradas, formula `preset-balanced-time`, receitas agrupadas, os dois motores:

| | A\* atual (melhor: SPIKE adaptada) | A\* por tempo (melhor: empate Insercao / Relocate / SPIKE) |
|---|---|---|
| Distancia do veiculo | 6,91 km | **6,52 km** |
| Tempo de transito do veiculo | 16 min 34 s (25 km/h fixos) | 21 min 53 s (media ~17,9 km/h) |
| Caminhada, atendimento, sobretaxa | iguais (2,94 km; 2 h 13 min; 11 min) | iguais |
| Duracao total | 3 h 30 min | 3 h 35 min |

- O motor por tempo achou um roteiro **mais curto em km** e somou ~5 min de semaforos e conversoes.
- Tres receitas diferentes convergiram para o mesmo roteiro no motor por tempo (empate exato).
- Os scores dos dois motores **nao se comparam** (reguas de tempo diferentes). Falta a comparacao na
  mesma regua: o melhor roteiro do A\* atual avaliado pelo modelo de tempo.

### Comparacao na mesma regua (06-07, CLI, receitas agrupadas, `preset-balanced-time`)

A CLI agrupou em 36 paradas (o laboratorio do mantenedor, com outro ajuste de agrupamento, deu 22): os
numeros nao reproduzem a rodada da tela, mas a comparacao vale porque os dois motores rodam o mesmo
agrupamento. Cada roteiro vencedor foi medido trecho a trecho pelas duas reguas:

| Roteiro | Regua do A\* atual (dist./25 km/h) | Regua de tempo | Semaforos | Conversoes |
|---|---|---|---|---|
| Melhor do A\* atual (SPIKE adaptada) | 7955 m, 1145 s | 1592 s (26 min 32 s) | 36 | 37 |
| Melhor do A\* por tempo (Insercao) | 8061 m, 1161 s | **1464 s (24 min 24 s)** | 34 | 24 |
| SPIKE adaptada no A\* por tempo | **7934 m, 1143 s** | 1485 s | 34 | 33 |

- Na regua de tempo, o melhor roteiro do motor por tempo leva **128 s (8%) a menos** que o melhor do
  A\* atual: menos semaforos e um terco menos conversoes.
- Na regua antiga, o roteiro da SPIKE adaptada escolhido pelo motor por tempo nao perde (7934 m contra
  7955 m): decidir por tempo nao custou distancia.
- O guloso (vizinho mais proximo) nao melhora com o motor novo (1863 s contra 1853 s): esperado num
  construtor que nao revisa escolhas.

### Replanejamento aprovado: matriz um-para-muitos (07/10/26)

O criterio de desempenho reprovou (2,1x a 2,8x). O mantenedor aprovou a opcao 1: trocar as N² buscas
par a par por uma busca por origem (Dijkstra um-para-muitos), sem mudar o custo de cada passo.

O que mudou alem do plano original:

- `providers/timeAwareAStar.ts`: a busca virou uma so (`searchByTime`) usada pelo A\* de um destino e
  pelo `timeAwareOneToMany`; cruzamentos e grupos de semaforos saem de `prepareTimeSearch`, uma vez por
  malha. Antes, o agrupamento dos semaforos (todos contra todos) era refeito a cada busca: era boa parte
  da lentidao.
- `providers/timeAwareRoadProvider.ts`: `preparar(pontos)` poe todos os pontos numa copia so da malha,
  roda uma busca por origem e guarda os trechos; `findRoute` responde do cache e so busca par a par o
  que nao foi preparado. Contadores `stats` para a medicao.
- `browser/lab.worker.ts` e `node/run.ts`: chamam `preparar` com os pontos do cenario, como o Valhalla.
- Testes novos: `um-para-muitos da o mesmo tempo que o A* par a par em malhas aleatorias` e
  `matriz preparada da o mesmo tempo e a mesma distancia que a busca par a par`. 15 de 15 verdes; suite
  do laboratorio 575 de 575; `tsc -b` e `eslint .` limpos.

Medicao depois da otimizacao (o tempo de `preparar` entra na conta):

| Romaneio | Matriz atual | Matriz por tempo | Razao | Semaforos | Rodada |
|---|---|---|---|---|---|
| 06-07 | 11,2 s | 0,56 s | **0,05x** | 177 | final |
| 25-09 | 19,2 s | 0,85 s | **0,04x** | 142 | final |
| 29-09 | 27,0 s | 2,72 s | **0,10x** | 192 | anterior (na final a Overpass deu 504 e rodou sem semaforos) |

- **Criterio de desempenho: aprovado**, com folga: o motor por tempo monta a matriz 10x a 25x mais
  rapido que o A\* atual.
- **Equivalencia em dado real:** com semaforos, os totais das receitas ficaram identicos aos da versao
  par a par (ex.: 29-09, 14272 s nas duas), e 100% dos pares das receitas vieram do cache preparado
  (2256, 3080 e 4160 pares; zero buscas par a par).
- A metrica "pares com caminho diferente" comparava coordenadas e passou a contar os pontos de outras
  paradas que ficam no caminho preparado (98%, falso). Trocada por distancia diferente acima de 1 m:
  1412 de 9120 (06-07) e 4086 de 12432 (25-09) pares tem caminho de outro comprimento no motor por tempo.

**Achado de operacao:** a Overpass publica falha com frequencia (406 sem User-Agent, 429, 504). Sem ela o
motor roda sem semaforos e so avisa no console, e o resultado muda (29-09: 14272 s com, 13627 s sem).
Para ir alem do prototipo, os semaforos precisam ficar em cache junto com a malha (`src/services/graphCache.ts`
guarda so as vias) e a rodada precisa mostrar na tela quando rodou sem eles.

### Revisao de task e gates finais

- Revisao de task registrada (`task revisar --registrar`): 0 bloqueante, 2 recomendacoes, 3 observacoes.
  A recomendacao de rotulo foi corrigida na tarefa: o dossie chamava a rodada do A\* por tempo de
  "Geodesico (Sintetico)" e a tabela de "Local (A\*)"; agora os dois dizem "A\* por tempo (prototipo)"
  (testes novos em `core/exportReport.test.ts` e `browser/components/ComparisonTable.test.tsx`, vistos
  vermelhos antes da correcao).
- Gates declarados (`task gates`) na versao final: tipos, lint, testes (suite inteira) e build aprovados.

### Conclusao do spike

| Criterio | Resultado |
|---|---|
| Oraculos de caminho, controle, otimalidade e parcelas | aprovado (testes com prova por mutacao) |
| Oraculo de ordem | aprovado |
| Equivalencia da matriz otimizada | aprovado (testes e totais identicos em dado real) |
| Desempenho ate 2x | aprovado depois do replanejamento: 0,04x a 0,10x |
| Decide melhor na mesma regua (06-07) | 8% menos tempo de veiculo, sem perder distancia |
| Validacao humana no mapa | parcial: uma rodada antes da otimizacao; falta o mantenedor conferir caminhos e esquinas na versao final |

Resposta a pergunta do spike: **sim**, com as ressalvas de que os segundos por evento sao estimativas
e de que os semaforos dependem da Overpass ao vivo.

Proximos passos que o desfecho sugere (nenhum criado sem autorizacao):

1. Promover o motor no laboratorio (niveis 2 e 1: parcelas de tempo no card, na tabela, no log e no
   dossie), com semaforos em cache junto da malha e aviso na tela quando faltarem.
2. Corrigir o desvio do A\* do app (`src/utils/routing/aStar.ts:120`, 1500 m em qualquer angulo acima de
   110 graus), que tambem afeta o "Meu roteiro".
3. Decidir o status do RF-70: o motor por tempo cumpre "penalidade no custo do caminho minimo e na
   matriz" para o veiculo no A\*; Valhalla e pedestre continuam sem.
4. Calibrar os segundos por evento com tempos reais, quando houver.

```json mentor:memoria
{
  "resultado": "Prototipo de A* por tempo no laboratorio (velocidade por classe de via, conversoes pela sigmoide do OSRM, retorno, semaforos do OSM) decide caminho e ordem pelo menor tempo; oraculos e mutacoes provam a decisao, a matriz um-para-muitos ficou 10x a 25x mais rapida que a do A* atual e, no 06-07, o melhor roteiro levou 8% menos tempo de veiculo sem perder distancia.",
  "aprendizados": [
    "Opcoes traffic_signal_penalty e crossing_penalty do Valhalla nao mudam o tempo; o laboratorio precisa somar esse tempo por conta propria.",
    "A Overpass publica recusa pedido sem User-Agent (HTTP 406 no Node) e limita com 429/504; sem semaforos o resultado muda.",
    "O A* do app soma 1500 m a qualquer angulo acima de 110 graus, inclusive esquina fechada comum, e gera desvios de ~1 km em ~5% dos pares.",
    "Recalcular o agrupamento de semaforos a cada busca e N² buscas par a par eram o gargalo; busca por origem (Dijkstra um-para-muitos) e contexto preparado uma vez resolvem.",
    "Comparar motores exige a mesma regua: medir o roteiro vencedor de cada motor pelas duas reguas.",
    "Metrica de caminho por coordenadas engana quando o caminho preparado inclui pontos de outras paradas; comparar por distancia."
  ],
  "limites_conhecidos": [
    "Segundos por conversao, retorno e semaforo sao estimativas (OSRM e atraso medio), sem calibracao com tempo real.",
    "Semaforos dependem da Overpass ao vivo e nao ficam em cache; falha so aparece no console.",
    "Velocidade so pela classe da via: a malha descarta maxspeed.",
    "So veiculo e so A*: caminhada e Valhalla continuam sem o modelo de tempo.",
    "Validacao humana no mapa ainda parcial na versao otimizada."
  ]
}
```

### Segunda rodada do mantenedor (versao otimizada, 07/10/26)

Dossie `run_2026-10-07T11-34-29-869Z`, 06-07, raio 150 m (36 paradas), `preset-balanced-time`:

- Rotulo certo no dossie ("A\* por tempo (protótipo)", impressao da malha com `:time`); rodada inteira
  em 4,9 s.
- Melhor: Insercao, 8,05 km e 27 min 06 s de veiculo (media ~17,8 km/h); Relocate e SPIKE empatam em
  8,10 km.
- Trechos curtos com tempo alto batem com semaforo cobrado (ex.: 27 m em 17 s na Vieira Souto) e trechos
  na Visconde de Piraja saem a ~35 km/h (classe secondary).
- **Achado para a promocao (nivel 1):** a explicabilidade continua toda em metros ("Custo" = distancia,
  "Delta" em m, "preterido para otimizar o percurso global") mesmo quando o motor decide por tempo: o
  leitor nao ve o tempo que decidiu. Faz par com o item 6 da TASK-BG-039 ("+-165 m").

### Reguas de medicao (exigidas no fechamento)

06-07, 36 paradas, `preset-balanced-time`, CLI, 188 semaforos; melhor roteiro de cada motor medido na
regua de tempo:

| Regua | Motor | Relogio proprio | Regua de tempo |
|---|---|---|---|
| Piso | A\* atual | 7955 m, 1145 s | 1592 s |
| Padrao | Valhalla local 3.9 | 7937 m, **693 s** (otimista, como na SPIKE-004) | 1592 s |
| Proposto | A\* por tempo | 7610 m, 1464 s | **1464 s** |
| Teto | rota do mantenedor (laboratorio, 22 paradas) | - | 839 s contra 1001 s da melhor receita (provavelmente sem semaforos) |

O A\* por tempo fica 8% abaixo do piso e do padrao. O teto mostra que a distancia ate a rota do
mantenedor esta nas receitas (busca), nao no modelo de tempo.

**Fechamento autorizado pelo mantenedor ("pode fechar", 07/10/26)** depois de duas rodadas proprias no
laboratorio, com a decisao registrada: o motor nao precisa superar a rota dele; precisa considerar as
penalidades no calculo (feito) e mostrar os tempos penalizados no card (tarefa de promocao). Os tres
trechos que pedi para ele conferir no dossie (passos 12 e 25 e a velocidade da Visconde de Piraja) nao
foram respondidos: a validacao humana fica **parcial**.
