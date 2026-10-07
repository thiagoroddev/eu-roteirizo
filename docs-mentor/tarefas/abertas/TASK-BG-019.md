# TASK-BG-019 · Respeitar as restricoes de conversao do OSM (no_* e only_*) no roteamento veicular

## Escopo anotado antes do plano

Anotado em 07/10/26, no fechamento da TASK-SPIKE-006, com o mantenedor.

**Por que importa agora.** As conversoes proibidas sao hoje contornadas pela TASK-BG-013 (08/09/26,
"Impedir retornos em angulo agudo e conversoes proibidas em contramao"): `src/utils/routing/aStar.ts:120`
soma 1500 m a qualquer angulo acima de 110 graus, em qualquer no. O palpite pega o "V" ilegal entre as
pistas de uma avenida, mas tambem esquinas fechadas legais: no 29-09 (amostra de 2838 pares), 147 pares
ficaram ~1 km mais longos no A\* atual (ex.: 300 m viraram 1306 m). O mesmo A\* desenha e mede o
"Meu roteiro" no app (`src/utils/routing/suggestion.ts`, usado por `routePath.ts`, `estimates.ts`,
`overview.ts` e `MapPage.tsx`).

**O que esta tarefa precisa cobrir:**

1. Carregar as relacoes `type=restriction` do OSM (`no_left_turn`, `no_right_turn`, `no_u_turn`,
   `no_straight_on`, `only_*`) junto com a malha e respeita-las nos dois motores: o A\* do app e o A\* por
   tempo do laboratorio (`__utilidades-back-office__/routing-lab/providers/timeAwareAStar.ts`, que ja
   usa estado (no, no anterior) e so precisa proibir a transicao).
2. Depois das restricoes, aposentar o contorno da BG-013: a penalidade de 1500 m passa a valer so para
   retorno de verdade, em cruzamento, com custo finito.
3. **Teste que nao testa (nucleo §6, item 5):** `src/__tests__/utils/routing/aStar.test.ts > avoids
   acute-angle U-turn when a legal block detour exists` passa com ou sem a penalidade, porque do no do
   "corte ilegal" (4) nao ha caminho ate o destino (5) pela mao unica (`6 -> 5 -> 4`). Conferido em
   07/10/26 rodando o cenario no A\* por tempo, que nao tem a penalidade: mesmo caminho. Trocar por um
   cenario em que o corte ilegal leve ao destino e so a regra o impeca.

A consulta da malha (`src/utils/routing/osm.ts`) e o cache (`src/services/graphCache.ts`) sao do app: a
mudanca e de produto, com validacao no mapa.
