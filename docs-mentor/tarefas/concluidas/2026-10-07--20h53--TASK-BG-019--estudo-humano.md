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

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

### Problema

Conversoes proibidas sao hoje evitadas por um palpite (TASK-BG-013): 1500 m de penalidade em qualquer
angulo acima de 110 graus. Ele desvia em esquinas legais (~1 km em ~5% dos trechos do 29-09) e nao pega
conversao proibida em angulo baixo (um `no_left_turn` de 90 graus passa). Problema canonico: *turn
restrictions* do OSM (relacao `type=restriction`, membros from/via/to), que OSRM, GraphHopper e Valhalla
aplicam proibindo a transicao de aresta para aresta.

### Medicao do OSM em Ipanema (07/10/26)

Retangulo (-22.990, -43.220, -22.978, -43.195): **19 restricoes**.

| Tipo | Via por no | Via por uma via |
|---|---|---|
| `no_left_turn` | 9 | 0 |
| `no_right_turn` | 4 | 0 |
| `no_u_turn` | 1 | 4 (retorno pelo canteiro entre pistas) |
| `restriction:conditional=no_u_turn @ Mo-Fr 07:00-10:00` | 0 | 1 |

- As proibicoes de retorno sao quase todas via por via: o caso da BG-013. Por isso entram no escopo.
- Cobertura baixa (19 em ~3 km2): proibicao nao mapeada continua permitida. A penalidade fica como rede
  de seguranca, mas so para grampo (acima de 150 graus), nao para esquina fechada (110 a 150 graus).
- Condicional por horario fica de fora (1), documentada.

### O que muda, arquivo por arquivo

| # | Arquivo | O que |
|---|---|---|
| 1 | `src/utils/routing/graph.ts` | `Edge.wayId`; `OsmElement.id` e `members`; `RoadGraph.turnRestrictions` (por no de passagem, e as de via por via pela via do meio); `buildGraph` le `restriction` e `restriction:motorcar` (ignora `except` com motorcar, condicional e via com mais de uma via); `isTurnAllowed` |
| 2 | `src/utils/routing/osm.ts` | Consulta traz `rel(bw)["type"="restriction"]` das vias do bbox; validacao aceita relacoes |
| 3 | `src/utils/routing/match.ts` | Corte preserva `wayId`; clone leva `turnRestrictions` |
| 4 | `src/utils/routing/aStar.ts` | Pula transicao proibida; estado com a via-por-via em andamento; penalidade de 110 para 150 graus |
| 5 | `src/services/graphCache.ts` | `CURRENT_SCHEMA_VERSION` 3: malha sem restricoes e baixada de novo |
| 6 | `__utilidades-back-office__/routing-lab/providers/timeAwareAStar.ts` | A\* por tempo tambem respeita as restricoes |
| 7-12 | testes | `graph`, `osm`, `match`, `aStar` (inclui refazer o teste da BG-013), `graphCache`, `timeAwareAStar` |

### Criterios de aceite

1. `buildGraph` le no_/only_ por no e por uma via e ignora o que nao vale para carro.
2. `isTurnAllowed` aplica no_ e only_.
3. Consulta pede as relacoes e a resposta com relacoes vira malha.
4. Map-matching preserva via e restricoes.
5. A\* respeita `no_left_turn` e contorna.
6. A\* respeita `only_straight_on`.
7. A\* respeita `no_u_turn` via por via no canteiro.
8. Esquina legal de ~118 graus sem desvio.
9. Teste da BG-013 refeito: o grampo alcanca o destino e so a penalidade o impede (vermelho sem ela).
10. Cache com schema 2 vira expirado.
11. A\* por tempo respeita a restricao.
12. Medicao (29-09 e 06-07): restricoes carregadas, trechos que mudam, os 147 desvios de ~1 km.
13. Validacao no app: o Meu roteiro nao faz conversao proibida nos trechos que mudaram.

### Riscos

Restricao mal mapeada bloqueando caminho legal; grampo sem `no_u_turn` (coberto pela penalidade acima de
150 graus); resposta da Overpass maior; um download extra de malha por area (schema 3).

### Decisoes e impacto

ADR-002 (grafo dirigido local: a restricao vira transicao ausente). ADR-010: o pipeline futuro
(`osmium tags-filter`) precisa levar as relacoes de restricao. Muda o tracado e as estimativas do Meu
roteiro no app: validacao no mapa.

### Validacao

Testes com vermelho antes; gates declarados; medicao nos romaneios; roteiro manual no app com os trechos
que mudaram e um cruzamento com proibicao conhecida pelo mantenedor.
<!-- mentor:plano:fim -->

## Desfecho e Validação Real

### Execucao (07/10/26)

- **Testes:** 10 testes novos vistos vermelhos antes (`task gate testes --esperando-vermelho`) e verdes
  depois; 411 testes nas areas tocadas verdes. O teste da BG-013 refeito agora **falha sem a penalidade**
  (conferido zerando `U_TURN_PENALTY_METERS`): antes ele passava com ou sem.
- **A penalidade de retorno continua necessaria:** com ela zerada, os testes de `no_left_turn` e
  `only_straight_on` tambem falham, porque o A\* dribla a proibicao com um retorno no meio da quadra
  (1 -> 2 -> 4 -> 2 -> 3). A regra de retorno em grampo e a restricao do OSM trabalham juntas.
- **Achado na execucao:** `__utilidades-back-office__/auto-roteirizacao/experimentPaths.ts` tambem copia
  a malha (alem do `match.ts`) e passou a levar as restricoes; sem isso, elas sumiriam em silencio no
  experimento de pontos fundamentais.

### Medicao (A\* antigo, sem restricoes e com 110 graus, contra o novo)

| Romaneio | Restricoes carregadas | Pares | Distancia mudou | Novo > 200 m mais curto | Novo mais longo |
|---|---|---|---|---|---|
| 29-09 | 12 por no, 4 por via | 16770 | 1229 | 1081 | 0 |
| 06-07 | 12 por no, 4 por via | 9120 | 192 | 145 | 19 |

As mudancas se concentram em **quatro esquinas** de 110 a 150 graus que o A\* antigo evitava:

| Esquina | Angulo | Pares (29-09 / 06-07) |
|---|---|---|
| Rua Anibal de Mendonca -> Av. Epitacio Pessoa (-22.98062, -43.21118) | 118 | 854 / 145 |
| Av. Epitacio Pessoa -> Rua Maria Quiteria (-22.98073, -43.20679) | 113 | 294 / 0 |
| Av. Borges de Medeiros -> Ponte Arquiteto Paulo Case (-22.98368, -43.21571) | 112 | 54 / 9 |
| Rua Visconde de Piraja -> Av. Henrique Dumont (-22.98379, -43.21346) | 125 | 35 / 19 |

Os 19 pares mais longos do 06-07 passavam por Anibal de Mendonca > Epitacio Pessoa > Borges de Medeiros >
Humberto de Campos: agora uma restricao do OSM os desvia (85 a 130 m a mais).

Tempo do A\* com as restricoes: +12% a +21% na soma dos pares (2173 ms contra 1939 ms no 29-09).

### Replanejamento aprovado (07/10/26): o limite de 150 graus foi refutado

**O que aconteceu.** O mantenedor rodou os romaneios 15-12-2025 e 19-11-2025 e apontou conversoes erradas.
Reproduzidas com o codigo de antes (`1a4e959`) e com o desta tarefa, A\* e Valhalla:

| Trecho | Antes (A\* / Valhalla) | Com 150 graus | Causa |
|---|---|---|---|
| Humaita 249 -> 282 (15-12) | 849 m / 848 m | A\* 473 m (errado), Valhalla igual | A troca de 110 para 150 graus: o grampo de 135 graus passa por uma via `access=no`, `motor_vehicle=no`, que a malha nunca filtrou; os 110 graus seguravam |
| Gastao Bahiana -> Epitacio 2566 (19-11) | 1529 m / 1530 m | A\* igual; A\* por tempo 762 m (errado) | Motor por tempo do spike: retorno de 180 graus por ~27 s, sem a protecao do A\* do app |
| Humaita 282 -> 275/261 (15-12) | 506 m / 507 m (ja errado, menos numa receita) | igual | Anterior a esta tarefa: falta a proibicao no OSM. Fica registrado, fora daqui |

O Valhalla deu o mesmo resultado nas duas versoes: as mudancas nao o alcancam.

**Premissa refutada:** "as curvas de 110 a 150 graus sao esquinas legais". O caso real da Rua Humaita
mostra que nao. A medicao das quatro esquinas fica sem efeito.

**Decisao do mantenedor:** nenhuma conversao nova pode sair desta tarefa, so solucoes. Por isso:

1. O limite de retorno volta a 110 graus no A\* do app.
2. Restricoes do OSM e tags de acesso so proibem. Via fechada para carro fica na malha (a malha de pedestre
   e copiada dela: `src/utils/routing/pedestrian.ts`) e custa 1500 m so na busca do carro.
3. O A\* por tempo ganha a mesma protecao de 110 graus e de via fechada, so na busca: o tempo mostrado
   continua sendo o real (pedido do mantenedor: valores colocados so para evitar conversao proibida nao
   entram no total).
4. Prova: todos os pares de pontos de quatro romaneios no codigo de antes e no novo; o novo so pode dar
   distancia igual ou maior.

Testes trocados: "faz esquina fechada legal sem desvio" (premissa refutada) e o oraculo do spike "troca
retorno por contorno so quando o contorno leva menos tempo" (o motor por tempo agora evita o retorno como
o A\* do app). Testes novos discriminam: com o limite em 150 graus os dois testes do grampo de 135 graus
falham; com a penalidade de via fechada zerada, o teste dela falha.

### Prova depois do replanejamento (07/10/26)

**Mesma malha, dois algoritmos** (A\* de `1a4e959` contra o novo, sobre os mesmos dados baixados uma vez;
na primeira tentativa cada versao baixou a propria malha e um par divergiu por versao diferente do OSM
entre espelhos da Overpass, nao por regra):

| Romaneio | Pares | Iguais | Novo mais longo | Novo mais curto | Sem caminho |
|---|---|---|---|---|---|
| 15-12-2025 | 9506 | 9506 | 0 | **0** | 0 |
| 19-11-2025 | 9506 | 9467 | 39 (ate +928 m) | **0** | 0 |
| 06-07-2026 | 9120 | 9021 | 99 (ate +1508 m) | **0** | 0 |
| 29-09-2026 | 16770 | 16767 | 3 (ate +1311 m) | **0** | 0 |

Nenhuma conversao nova. Causa dos pares mais longos (proibicao aplicada):

- 95 pares (06-07): restricao do OSM `Avenida Borges de Medeiros -> Rua Humberto de Campos` (-22.98182, -43.21513), ate +238 m.
- 38 pares (19-11): via `residential#1347911007` fechada para carro (-22.97432, -43.19985), ate +928 m; 1 par `#1447616561`.
- 3 a 5 pares (06-07 e 29-09): vias `residential#1448127940` e `#1448126054` fechadas para carro (-22.985, -43.212), ate +1508 m.

**Trechos reais do mantenedor, codigo final:**

| Trecho | Correto | A\* | A\* por tempo |
|---|---|---|---|
| Gastao Bahiana -> Epitacio 2566 (19-11) | 1529 m pela Praca Eugenio Jardim | 1529 m, igual | 1545 m, 229 s, 0 retornos, pela Praca Eugenio Jardim |
| Humaita 249 -> 282 (15-12) | 849 m pela Visconde de Silva e Macedo Sobrinho | 849 m, igual | 849 m, 158 s, igual |
| Humaita 282 -> 275/261 (15-12) | (anterior a tarefa: falta proibicao no OSM) | inalterado | inalterado |

Gates declarados na versao final: tipos, lint, testes (suite inteira) e build aprovados.

```json mentor:memoria
{
  "resultado": "Restricoes de conversao do OSM (no_/only_, por no e por canteiro) e tags de acesso de carro respeitadas no A* do app e no A* por tempo, so proibindo: em quatro romaneios, nenhum par ficou mais curto que no codigo anterior; o limite de retorno de 110 graus foi mantido e o A* por tempo ganhou a mesma protecao, so na busca.",
  "aprendizados": [
    "O limite de 110 graus da TASK-BG-013 protege retornos proibidos que o OSM nao mapeia; subir para 150 graus deixou passar um grampo real de 135 graus (Rua Humaita), refutando a premissa de que 110-150 graus eram esquinas legais.",
    "A malha incluia vias fechadas para carro (access=no, motor_vehicle=no); como a malha de pedestre e copiada da de carro, a via fica e so a busca do carro a penaliza.",
    "O OSM de Ipanema tem poucas restricoes (19) e a maioria dos no_u_turn e via por via (canteiro), que exige guardar no estado da busca a restricao em andamento.",
    "Comparar versoes exige a mesma malha: espelhos da Overpass servem versoes diferentes do OSM.",
    "Penalidade so de busca precisa ser descontada do total mostrado; o A* ja recalcula a distancia fisica, e o A* por tempo separa searchPenalty de seconds."
  ],
  "limites_conhecidos": [
    "Restricao condicional por horario e via com mais de uma via ficam de fora.",
    "Retorno proibido nao mapeado e feito com varias curvas abaixo de 110 graus continua passando (Humaita 282 -> 275/261, anterior a tarefa).",
    "Vias fechadas para carro ainda sao usadas quando sao a unica ligacao (por desenho, para nao deixar ponto sem rota)."
  ]
}
```

### Validacao do mantenedor (07/10/26)

O mantenedor rodou no laboratorio, pelo worktree desta tarefa, os romaneios 19-11-2025 e 15-12-2025 nos tres
motores (A\* por tempo, A\* normal, Valhalla): "os erros de conversao sumiram, com excecao do que ja tinha em
todos antes" (Humaita 282 -> 275/261). Depois testou um romaneio criado de 10 paradas
(`romaneio-teste-tempo-10-paradas.xlsx`): sem conversao errada; Insercao, Relocate e SPIKE chegam ao mesmo
roteiro de 2,27 km nos tres motores. Medido a pedido dele: no A\* por tempo, a protecao de 110 graus custa
+1,2 km e +47 s (3%) no 19-11; o resto da diferenca de distancia para o A\* normal e o proprio modelo de tempo.

O que o teste revelou para a TASK-RF-091 (anotado la): parcelas de tempo por tipo no card, no log, no dossie e
na inspecao de trecho; explicabilidade em segundos; e a velocidade da bancada (45 km/h) virando a da via
residencial do motor por tempo, o que leva avenida a 72 km/h.
