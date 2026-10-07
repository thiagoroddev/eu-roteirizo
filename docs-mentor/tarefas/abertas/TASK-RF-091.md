# TASK-RF-091 · Laboratorio: promover o A* por tempo

## Escopo anotado antes do plano

Combinado com o mantenedor em 07/10/26, no fechamento da TASK-SPIKE-006 (deu certo). O plano tecnico vem
quando a tarefa for puxada. Ponto de partida: o codigo do spike, ja na `main`, nao se recomeca do zero.

**O que ja existe (TASK-SPIKE-006):** motor "A\* por tempo" no laboratorio
(`__utilidades-back-office__/routing-lab/providers/timeAwareAStar.ts`, `timeAwareRoadProvider.ts`,
`trafficSignals.ts`), escolhido no seletor de motor e na CLI (`--motor local-time`). As penalidades ja
entram no calculo: caminho, ordem, ranking e o "Tempo de Transito do Veiculo" do card. Cada trecho ja
traz as parcelas em `timeBreakdown` (deslocamento, em frente, direita, esquerda, retorno, semaforos, com
contagem e segundos). Matriz por Dijkstra um-para-muitos.

**Pedido do mantenedor:** o motor nao precisa superar a rota dele; precisa considerar as penalidades no
calculo (feito) e mostrar os tempos penalizados reais nos cards de comparacao.

1. **Semaforos garantidos.** Hoje vem da Overpass ao vivo; quando ela falha (406 sem User-Agent, 429,
   504, todos medidos), o motor roda sem semaforos, so avisa no console e o resultado muda (29-09: 14272 s
   com, 13627 s sem). Uma rodada do mantenedor no 06-07 em 07/10/26 provavelmente saiu assim (~23,8 km/h
   de media, contra ~17,9 km/h com semaforos). Guardar os semaforos junto da malha (o cache de
   `src/services/graphCache.ts` guarda so as vias), tentar de novo e mostrar na rodada quando faltarem.
2. **Tempos penalizados a mostra** no card "Resultados da Rodada", na decomposicao por receita, no log e
   no dossie: o tempo do veiculo aberto em deslocamento, conversoes (direita, esquerda, retorno) e
   semaforos, com as contagens. Vale tambem para a referencia humana, avaliada pelo mesmo motor.
   Conversa com o item 11 da TASK-BG-039 (penalidades do Valhalla rotuladas como tempo) e com o item 6
   do rascunho `docs-mentor/rascunhos/planejamentos/2026-10-06--multirao-de-ui.md` (log por receita).
3. **Explicabilidade em tempo.** O dossie mostra "Custo" e "Delta" em metros mesmo quando o motor decide
   por tempo; o leitor nao ve o tempo que decidiu. Faz par com o item 6 da TASK-BG-039 ("+-165 m").
4. **Ajustes da revisao de task do spike:** fallback e trecho coincidente duplicados entre
   `LocalRoadProvider` e `TimeAwareRoadProvider`; logs por `console` (RNF-21, quando o modulo de log
   existir).

**Limites que continuam (decidir se entram):** segundos por evento sao estimativas sem calibracao; a
malha descarta `maxspeed`; so veiculo e so A\* (caminhada e Valhalla sem o modelo); a velocidade da via
secundaria (~35 km/h na Visconde de Piraja) foi questionada e nao respondida.

## Dependencia da TASK-BG-019 (anotado em 07/10/26)

O A\* por tempo cobra uma curva de 118 graus com ~7,5 s, onde o A\* atual soma 1500 m (contorno da
TASK-BG-013 para conversoes proibidas). Sem as restricoes de conversao do OSM, o motor por tempo pode
fazer conversoes proibidas, e parte do ganho de 8% medido na TASK-SPIKE-006 pode vir delas: nao da para
separar sem as restricoes. Promover o motor so depois da TASK-BG-019.

## Linha do tempo dos eventos (pedido do mantenedor, 07/10/26)

Para o mantenedor modelar depois o raciocinio dele em codigo, o motor precisa devolver **quando** cada
evento aconteceu ao longo da rota (semaforo, conversao, retorno, com o tempo e a distancia acumulados no
momento do evento e o trecho em que ocorreu), e nao so as contagens e os totais por trecho que o
`timeBreakdown` da TASK-SPIKE-006 entrega hoje.
