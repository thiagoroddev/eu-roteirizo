# TASK-BG-043 · Laboratorio: caminhada ate o meio-fio em frente ao endereco e trecho final do meio-fio ao pino contado como caminhada, nos motores A* e Valhalla (sem trecho a pe de 0 m quando a rede encaixa o endereco na ancora)

## Lugar no epico

Fatia do epico TASK-BG-036, criada na validacao da TASK-BG-038. Depende da TASK-BG-042 (o pino
representativo do endereco) e vem antes dos logs e do dossie por parada (TASK-BG-039).

## Problema

1. **Valhalla zera o trecho final.** A caminhada no Valhalla sai da matriz `/sources_to_targets`, que
   mede entre pontos encaixados na rede. O trecho do encaixe ate o pino some. No romaneio `06-07-2026.xlsx`
   o `/locate` mostrou o endereco 3 encaixado a 25 m do pino, no mesmo ponto da ancora: caminhada 0 m.
2. **A* vai a rua errada.** O A* soma o trecho ate o pino, mas encaixa o pino na via mais proxima, que
   pode ser a rua de tras (Visconde de Piraja 414 encaixava na Maria Quiteria, a 77-80 m da ancora).
3. **O campo certo ja existe e fica 0.** O modelo tem `estimatedAccessMeters` ("acessos fora da rede, ida
   e volta do pino ao eixo viario", `core/evaluateGrouped.ts`), somado no total e no tempo a pe com a
   politica de acesso (ida e volta por padrao). A importacao grava 0 e ninguem preenche.

## Plano tecnico

A ancora de cada endereco ja e o ponto da rede em frente a ele, na rua do proprio endereco
(`roadProjection`, `defaultVehicleStop` do app, TASK-BG-035). A caminhada passa a ser: **rede ate esse
ponto + trecho final em linha reta desse ponto ate o pino**, este como acesso.

1. `__utilidades-back-office__/routing-lab/core/vehicleAnchor.ts`
   - `assignVehicleAnchors` grava `estimatedAccessMeters = round(haversine(ponto da rede, pino))` quando o
     acesso nao foi informado (0). Vale tambem para ancora ja projetada (pacote salvo antes desta fatia).
     Acesso informado e mantido; sem malha, a ancora fica no pino e o acesso e 0.
   - Exporta `walkTarget(delivery)`: o ponto da rede em frente ao endereco (`roadProjection`, ou o pino
     quando nao ha projecao).
2. `__utilidades-back-office__/routing-lab/grouping/preRouting.ts` (sync e async): os circuitos de
   insercao e o da semente vao ate `walkTarget` de cada membro. A distancia a pe desde a parada
   (`createWalkFromAnchor`, limite "Distancia maxima a pe desde a parada") = rede ate o ponto em frente ao
   endereco + trecho final (ida).
3. `__utilidades-back-office__/routing-lab/core/evaluateGrouped.ts`: o circuito da parada vai ate
   `walkTarget` de cada membro. O trecho final ja entra pelo acesso existente (ida e volta).
4. `__utilidades-back-office__/routing-lab/core/runner.ts`
   - Evidencia do limite desde a ancora = rede ate o ponto em frente ao endereco + trecho final.
   - Sai `measureAnchorWalks`: na individual a ancora ja e o ponto em frente ao endereco, a rede da 0 e a
     caminhada inteira e o acesso, que o runner ja soma com a politica de acesso.
5. Testes (TDD, vermelho antes):
   - `core/vehicleAnchor.test.ts` > trecho do meio-fio ao pino vira acesso a pe
   - `grouping/preRouting.test.ts` > distancia desde a parada soma o trecho final ate o pino
   - `core/evaluateGrouped.test.ts` > circuito vai pela rede ate o meio-fio e soma o trecho final
   - `core/runner.test.ts` > endereco encaixado na ancora ainda caminha o trecho final ate o pino (motor
     de teste que encaixa o pino na ancora, como o Valhalla)
   - o teste da TASK-BG-035 (individual igual a parada unitaria agrupada) passa a comparar a caminhada
     total, porque a parte pela rede vira 0 nas duas.

## Decisoes do Portao 1 (04/10/26)

- O limite "Circuito a pe na rede" continua so pela rede, como diz o nome e como a elegibilidade ja
  confere; o trecho final fica fora dele (aprovado).
- O "Distancia maxima a pe desde a parada" passa a incluir o trecho final, porque e ate o endereco. O
  mantenedor nao pediu esse limite (veio de outra IA): fica, com padrao alto de 200 m em
  `core/grouping.ts` (era 60 m).
- O ponto da rede fica no eixo da rua: o trecho final inclui meia largura da via (alguns metros).

## Ampliacao na validacao (04/10/26)

O mantenedor rodou A* e Valhalla: a linha a pe ia pela rua ate o ponto em frente a cada endereco e
parava ali (antes desta fatia o A* desenhava ate o pino). Pediu o desenho agora, nao na TASK-BG-041:

6. `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`: na parada expandida,
   cada endereco ganha a linha do trecho final (ponto da rede em frente -> pino, tracejada), com a
   distancia que entra na conta, de ida e de ida e volta. So desenho; o calculo nao muda.
   - Teste: `browser/components/LaboratoryMap.test.tsx` > desenha o trecho final do meio-fio ao pino em
     cada endereco da parada
- Fica na TASK-BG-041: calcada no Valhalla igual a do A* (hoje o Valhalla desenha pelo meio da rua).

## Ampliacao na validacao 2 (04/10/26)

A conta somava o trecho final, mas mapa, card e dossie mostravam so a rede: "Caminhada circular (malha
viaria): 266 m" ao lado de 7 min, e "Trecho 3/5: 9 m" sem a saida do pino 2 nem os 26 m ate o pino 3. Cada
tela recalculava do seu jeito (inclusive linha reta quando a rede dava 0). O mantenedor pediu tudo agora,
com uma fonte so para conta, mapa e logs:

7. `core/walkBreakdown.ts` (novo): por trecho da parada, rede + trecho final de saida (pino de origem ->
   rua) + trecho final de chegada (rua -> pino de destino), total e tempo (total / velocidade a pe). Ida e
   volta: cada endereco entra na chegada e na saida; so ida: so na chegada. Os trechos somam a caminhada da
   parada.
8. `core/types.ts` + `core/evaluateGrouped.ts`: `StopMetrics.walkLegs` gravado na avaliacao; o total da
   parada sai da soma dos trechos.
9. `LaboratoryMap.tsx`: linha de cada trecho com total, tempo, rede e trechos finais; popups da ancora
   (recolhida e expandida) com caminhada total = rede + trecho final e as parcelas; parada de um endereco e
   individual com o trecho final que entra na conta. Sai o recalculo em linha reta quando a rede da 0.
10. `LaboratoryPage.tsx` + `LegInspector.tsx`: card de inspecao com o trecho (rede, trechos finais, total,
    tempo) e os totais da parada com as mesmas parcelas.
11. `ComparisonTable.tsx` + `exportReport.ts`: distancia a pe = rede + trecho final; dossie com as parcelas.
- Fica na TASK-BG-039: caminhada endereco por endereco no dossie e nos logs dos cards de passo.
- Fica na TASK-BG-041: calcada do A* (regrediu nesta fatia: o lado da calcada era inferido pelo pino, e a
  rede agora termina no eixo da rua) e do Valhalla.

## Ampliacao na validacao 3 (04/10/26)

Dois bugs vistos pelo mantenedor, com a causa confirmada no codigo:

- Enderecos sem linha ate o pino: o mapa recebia o cenario da pagina, que vem da importacao com o ponto
  em frente = pino e trecho final 0; a rodada usa o cenario do manifesto, ancorado no worker. A linha
  tinha comprimento zero, e so aparecia onde o cenario da pagina tinha outra projecao salva. A individual
  mostrava o trecho final 0 pelo mesmo motivo.
  12. `LaboratoryPage.tsx` passa o cenario executado; `LaboratoryMap.tsx` le dele ponto em frente e trecho
      final (grupo, parada de um endereco e individual).
- Limite de circuito estourado (480 m com limite de 400 m): o agrupamento e a elegibilidade conferiam so a
  rede (218 m); os 262 m de trecho final nao entravam.
  13. `grouping/preRouting.ts` (+ politica de acesso vinda de `core/runner.ts`) e `core/eligibility.ts`
      conferem rede + trecho final, a mesma caminhada da parada. Rotulo do limite no card e no dossie.

## Riscos

- Rodadas mudam: a caminhada pela rede cai e o acesso aparece; no Valhalla o total sobe, porque o trecho
  final deixa de sumir.
- O limite desde a parada passa a contar o trecho final, mas com padrao de 200 m quase nunca barra.
- Ate a TASK-BG-039, a parada de um endereco e o painel de inspecao mostram so a parte pela rede ou o
  trecho final como "linha reta".
- Cenario antigo com acesso informado e ancora propria continua com os valores dele.

## Decisoes tomadas
- Reaproveitado o acesso fora da rede do modelo em vez de somar o trecho final na distancia da rede:
  `walkStreetMeters` fica so rede e `estimatedAccessMeters` e o trecho final, ida e volta pela politica.
- O trecho final e gravado em `assignVehicleAnchors`, tambem para ancora ja projetada sem acesso (pacote
  salvo antes); acesso informado e mantido.
- Saiu `measureAnchorWalks`: na individual a ancora e o ponto em frente ao endereco e a rede dava sempre 0.
- Padrao desde a parada 200 m; o dossie le os padroes do codigo em vez de "60 m" e "120 m" escritos.
- Trecho final no mapa: linha tracejada do ponto em frente (`roadProjection`) ao pino, mesmo estilo do
  acesso da parada de um endereco; a medida exibida e o `estimatedAccessMeters` que entra na conta, com
  ida e volta ou so ida conforme a politica de acesso.

- Validacao 2: fonte unica em `core/walkBreakdown.ts`. A avaliacao grava `walkLegs` (rede, trecho final de
  saida e de chegada, total e tempo = total / velocidade a pe, a mesma regra do tempo da parada); mapa, card
  e dossie so leem. Saiu o recalculo em linha reta quando a rede dava 0, que gerava numero diferente da
  conta; sem rodada, a estimativa aparece rotulada como linha reta.
- O trecho final fica separado da rede no trecho (`networkMeters` = `distanceMeters` do segmento), para a
  prova de rede e a TASK-BG-040 continuarem lendo so a rede.
- Individual: `RouteLeg.accessWalkMeters` leva o trecho final do endereco de chegada, fora de
  `walkDistanceMeters`, para nao contar duas vezes; o primeiro endereco (partida) nao tem trecho de
  chegada, e o mapa usa o valor da propria entrega.
- Validacao 3: o limite de circuito passou a conferir rede + trecho final (pela politica de acesso), no
  agrupamento e na elegibilidade; o rotulo virou "Limite de Circuito a Pe". A escolha da posicao de
  insercao segue pela rede: o trecho final dos membros nao depende da ordem.
- Validacao 3: o mapa recebe o cenario executado (manifesto). A linha ate o pino, o trecho final da
  individual e as medidas saem dele; o cenario da pagina continua para pinos, edicao e rotulos.

## O que nao foi feito, e por que
- Calcada no Valhalla igual a do A* (TASK-BG-041) e rede + trecho final em popup, log e dossie
  (TASK-BG-039). Ate la, o Valhalla desenha a pe pelo meio da rua e a parada de um endereco mostra o
  trecho final como "linha reta".
- O ponto da rede fica no eixo da rua: o trecho final inclui meia largura da via.

## Testes de descoberta
- O teste da TASK-BG-035 comparava a caminhada pela rede; com o carro em frente ao endereco ela vira 0
  nas duas modalidades, e o teste passou a comparar o total (rede + acesso).
- O dossie tinha "60 m" e "120 m" escritos como reserva; passou a ler os padroes do codigo.

- O teste do tooltip da parada agrupada fixava "Distancia de caminhada circular (malha viaria): 140 m" com
  10 m de acesso na conta; passou a conferir o total de 150 m e as parcelas.

- O teste de conservacao de pacotes do agrupamento dependia do limite de circuito so pela rede ([1, 2, 3]
  andava 120 m pela rede + 30 m de trecho final); ganhou limite folgado, porque confere conservacao.
- Validacao 3: os testes do card procuravam o rotulo "na Rede".

## Aprendizados
- O cenario da pagina (importacao) e o da rodada (manifesto) sao diferentes: so o da rodada tem o ponto em
  frente ao endereco e o trecho final. Tudo que desenha ou mede caminhada le o da rodada.
- Caminhada = rede (`walkStreetMeters`) + acesso (`estimatedAccessMeters`, ida e volta). Quem mede
  caminhada ate um endereco vai ate `walkTarget` e soma o acesso.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Rodar `06-07-2026.xlsx` no Valhalla, agrupado e individual: nenhum endereco com caminhada 0; na
   tabela de comparacao, a "Distancia a pe" (rede + acesso) sobe em relacao a rodada anterior.
2. Repetir no A*: distancia a pe proxima da do Valhalla.
3. Parada do endereco 3 (antes 0 m): agora com o trecho final.
4. Dossie: "Distancia Maxima a Pe da Parada: 200 m".
5. Expandir uma parada agrupada (duplo-clique) nos dois motores: cada endereco tem a linha tracejada do
   ponto da rua ate o pino, com "Trecho final a pe (meio-fio → endereco)" e a medida ida e volta.
6. Parada agrupada (recolhida e expandida): o popup mostra "Caminhada total (rede + trecho final)", "Pela
   rede", "Trecho final (pino ↔ rua)" e "Tempo a pe"; a soma dos trechos do card bate com o total.
7. Clicar em cada linha de trecho e navegar o card de inspecao: mesma distancia, tempo e parcelas nos dois.
8. Tabela de comparacao e dossie: "Dist. Caminhada (rede + trecho final)" igual ao total das paradas.
9. Nos dois motores, expandir paradas agrupadas: todo endereco tem a linha ate o pino.
10. Limite de circuito 400 m: nenhuma parada agrupada com "Caminhada total" acima de 400 m.

## Desfecho e Validacao Real
- Vermelho registrado antes da implementacao: o motor de teste que encaixa o pino na ancora deu 0 m de
  caminhada, o mesmo erro do Valhalla.
- Worker e CLI ancoram o cenario antes de montar a matriz do Valhalla, entao os pontos em frente aos
  enderecos ja estao na matriz.
- Desenho do trecho final: vermelho registrado com o teste do mapa antes da implementacao.
- Validacao 4 (comparacao com o commit anterior, mesma malha OSM e Valhalla local, por script): no A* o
  agrupamento do romaneio de teste e identico antes e depois; no 06-07 (100/200 m) caiu de 33 para 29
  paradas e de 2,65 para 2,35 km a pe. No Valhalla os grupos diminuiram (06-07: 24 -> 29 paradas), porque
  antes o trecho final zerado deixava o limite passar; agora os dois motores dao o mesmo agrupamento.
  Endereco em grupo com ancora mais perto de outro grupo existe antes e depois (agrupamento guloso pela
  ordem da planilha): vai para tarefa propria. Valhalla cortando esquina em linha reta e anterior (o
  provedor a pe nao guarda tracado): TASK-BG-040.
- Validacao 3: vermelho registrado com os tres testes que reproduzem os bugs; suite verde (532 testes).
- Validacao 2: vermelho registrado com os seis testes de criterio antes da implementacao; suite do
  laboratorio verde (529 testes).
- Gates pelo `task gates`: tipos, lint, testes e build.
- Validacao manual: roteiro acima, orientativo em prototipo.
