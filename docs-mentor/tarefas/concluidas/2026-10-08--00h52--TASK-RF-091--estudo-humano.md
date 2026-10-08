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

## Escopo de auditoria do motor por tempo (pedido do mantenedor, 07/10/26, depois da TASK-BG-019)

Visto no romaneio de teste de 10 paradas (`romaneio-teste-tempo-10-paradas.xlsx`, rodadas
`run_2026-10-07T23-45-53-309Z` por tempo, `...23-48-03-716Z` A\* e `...23-48-29-690Z` Valhalla). Tudo numa
tarefa so:

1. **Card "Resultados da Rodada"** (so no A\* por tempo): tempo do veiculo aberto por tipo (deslocamento,
   semaforos, conversoes a direita, a esquerda, retornos), com quantidade e segundos; aviso "rodada sem
   semaforos" quando a Overpass falhar, com quantos semaforos foram carregados.
2. **Decomposicao por receita, "Copiar Log" e dossie:** as mesmas parcelas por receita e os totais; na tabela
   de trechos do dossie (secao 6), colunas por trecho; a tabela de custos usada (velocidade por classe,
   segundos de conversao, retorno e semaforo), marcada como estimativa.
3. **Inspecao de trecho:** tempo do trecho aberto nas parcelas e a linha do tempo dos eventos na ordem (ver
   secao "Linha do tempo dos eventos" acima).
4. **Explicabilidade em segundos** quando o motor decide por tempo. Caso real: passo 7 do vizinho mais
   proximo escolheu `stop_10` (418 m, 34 s) e nao `stop_9` (339 m, 37 s), e o texto diz "preterido para
   otimizar o percurso global", quando o motivo foi 3 s a menos.
5. **Protecao a parte:** a penalidade de 110 graus e a de via fechada para carro (TASK-BG-019) nao entram no
   tempo; mostrar separado "manobras evitadas pela protecao".
6. **Calibracao:** a velocidade da bancada (45 km/h no teste) vira a da via residencial do motor por tempo e
   e multiplicada pelas classes: avenida primaria 72 km/h, trunk 90 km/h. A tabela do motor por tempo precisa
   ser independente da velocidade do A\* normal, ou ter teto. Junto, o peso da protecao (1500 m viram 216 s
   a 25 km/h e compram mais desvio em avenida rapida: +1,2 km e +47 s no 19-11-2025).

Por tras de tudo: levar `timeBreakdown` (e os eventos com posicao) do provedor ate o `RouteLeg` em
`core/evaluate.ts` e `core/evaluateGrouped.ts`, somar por tentativa e exibir; hoje o dado se perde ai.
A dependencia da TASK-BG-019 esta cumprida (concluida em 07/10/26).

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

### O que a descoberta mostrou

- O motor por tempo ja calcula as parcelas de cada trecho (`timeBreakdown`), mas elas se perdem: o
  `RouteLeg` montado em `core/evaluate.ts` (pela matriz) e em `core/evaluateGrouped.ts` (pelo provedor)
  copia so distancia, tempo, tracado, ruas e evidencia.
- O aviso "rodada sem semaforos" nao precisa de dado novo: o `profileId` do provedor, gravado na evidencia
  de cada trecho, ja traz `signals=N`.
- A explicabilidade (`core/trace.ts`, `generateSequenceDecisionTraces`) e reconstruida depois da receita e
  ordena e explica sempre por metros, qualquer que seja o motor ou a formula: "Custo" e a distancia e o
  motivo diz "preterido para otimizar o percurso global". As receitas agrupadas tem o objetivo e a unidade
  da formula (`objective.formula.unit`) para escolher a metrica.
- O "Copiar Log" e `generateComparisonReport` em `core/exportReport.ts`, o mesmo modulo do dossie.
- Calibracao: o worker passa a velocidade da bancada como velocidade residencial do motor por tempo; com
  45 km/h, a avenida primaria vai a 72 km/h.

### O que muda

| # | Arquivo | O que |
|---|---|---|
| 1 | `core/types.ts` | `TimeBreakdown`/`TimeEvent` no dominio; `RouteLeg.timeBreakdown` e `timeEvents`; `CandidateEvaluation.deltaSeconds` |
| 2 | `providers/timeAwareAStar.ts` | Linha do tempo dos eventos (semaforo, direita, esquerda, retorno: segundos, metros e segundos acumulados, coordenada, ruas) e contagem das protecoes pagas no caminho |
| 3 | `providers/timeAwareRoadProvider.ts` | Repassa eventos; tabela propria, sem usar a velocidade da bancada como base |
| 4 | `providers/localRoadProvider.ts` | `RoadRouteSegment.timeEvents` (tipo) |
| 5 | `providers/matrix.ts` | `MatrixEntry` leva parcelas e eventos |
| 6-7 | `core/evaluate.ts`, `core/evaluateGrouped.ts` | Copiam parcelas e eventos para o trecho |
| 8 | `core/timeAudit.ts` (novo) | Soma por tentativa e leitura de `signals=N` |
| 9 | `core/trace.ts` | Metrica de decisao: com tempo, ordena, custa e explica em segundos; delta negativo sem "+-" |
| 10-11 | `algorithms/stopConstructors.ts`, `algorithms/stopRefiners.ts` | Passam a metrica pela unidade da formula |
| 12 | `browser/components/ComparisonTable.tsx` | Tempo do veiculo aberto por tipo na decomposicao de cada receita; aviso de rodada sem semaforos |
| 13 | `browser/components/LegInspector.tsx` | Parcelas do trecho e linha do tempo dos eventos |
| 14 | `core/exportReport.ts` | Log e dossie: parcelas por receita, colunas por trecho, tabela de custos, explicabilidade em segundos |
| 15 | `browser/labels.ts` | Rotulos dos tipos de evento |

Mais 7 arquivos de teste. Nada em `src/`.

### Fora do escopo, declarado

- "Manobras evitadas pela protecao" como contrafactual (o caminho que seria sem a protecao) exige uma
  segunda busca por trecho. Entra so a contagem das protecoes pagas no caminho escolhido.
- Calibrar os segundos por evento com tempo real continua fora (sem dado).

### Tamanho

15 arquivos de codigo: pela regra do mentor e XG, o que pede divisao antes de executar. O mantenedor
pediu tudo numa tarefa so. Decisao no Portao 1.

### Criterios, riscos e validacao

10 criterios com teste nomeado (ver o JSON da tarefa), incluindo o caso real do passo 7 explicado em
segundos. Riscos: historico maior com eventos por trecho (medir no romaneio de 42 paradas); explicabilidade
em segundos tambem no A\* normal com formula de tempo; numeros do motor por tempo mudam com a calibracao.
Validacao: romaneio de teste de 10 paradas no laboratorio.
<!-- mentor:plano:fim -->

**Portao 1 (08/10/26):** plano aprovado; o mantenedor autorizou executar numa tarefa so, acima do limite XG
do mentor. Execucao em duas ondas internas: (1) dados (motor, trechos, soma, explicabilidade, calibracao);
(2) exibicao (card, inspecao de trecho, log e dossie).

## Desfecho e Validação Real

### Execucao (08/10/26)

- **Onda 1 (dados):** o motor devolve a linha do tempo dos eventos (semaforo, direita, esquerda, retorno, com
  metros e segundos ate o evento, coordenada e ruas) e conta as protecoes pagas (fora do tempo). Parcelas e
  eventos chegam ao trecho da rota pela matriz (receitas individuais) e pelo provedor (agrupadas). Soma por
  tentativa em `core/timeAudit.ts`. Explicabilidade com a metrica da decisao: formula em segundos explica
  em segundos. Calibracao: a velocidade da bancada nao entra mais no motor por tempo.
- **Onda 2 (exibicao):** na tabela "Resultados da Rodada", embaixo do tempo do veiculo, `🚦 N · ↱ N · ↰ N · ↺ N`
  com os segundos de cada tipo no tooltip; aviso de rodada sem semaforos; na inspecao de trecho (expandida),
  o tempo por tipo e a lista dos eventos na ordem; no "Copiar Log" e no dossie, as parcelas por receita, a
  tabela de custos e as colunas de semaforos e conversoes por trecho; delta da explicabilidade com sinal certo
  (acaba o "+-79 m", item 6 da TASK-BG-039 nesse ponto).
- **Desvios:** rotulos dos eventos em `core/timeAudit.ts` (o dossie tambem usa), nao em `browser/labels.ts`;
  o card de trecho comeca recolhido desde a TASK-RF-089, as parcelas aparecem ao expandir; "manobras
  evitadas" como contrafactual ficou fora (so a contagem das protecoes pagas).
- **Testes:** 10 testes novos vistos vermelhos antes (`task gate testes --esperando-vermelho`); o da
  calibracao passava por acaso no primeiro desenho e foi refeito para passar 45 km/h. Suite do laboratorio:
  636 de 636.
- **Risco medido:** no romaneio de 42 paradas (19-11-2025), o manifesto com parcelas e eventos fica 2,5%
  maior (6640 KB contra 6477 KB; 491 eventos em 5 tentativas). Insercao: 14,78 km, 2009 s; 23 semaforos,
  27 conversoes a direita, 21 a esquerda, 0 retornos, 8 protecoes pagas.

### Validacao do mantenedor (08/10/26)

Rodada `run_2026-10-08T03-25-43-251Z` do 06-07 (A\* por tempo, com referencia humana), com capturas e dossie:

- Tabela "Resultados da Rodada": `🚦 39 · ↱ 24 · ↰ 8 · ↺ 0` embaixo do tempo do veiculo, inclusive na referencia.
- Inspecao do Trecho #2: 90 m em 30 s = 13 s de deslocamento + 1 semaforo (15 s) + 1 conversao a direita
  (2 s); linha do tempo com os dois eventos na ordem e as ruas, batendo com o mapa.
- "Copiar Log" e dossie: parcelas por receita, tabela de custos (residencial 25 km/h com a bancada em 45),
  colunas de semaforos e conversoes nos 36 trechos, explicabilidade em segundos ("+30 s em relacao a 1a
  entrega selecionada"), sem o "+-".
- **Observacoes:** semaforos sao 35% do tempo do veiculo na Insercao (585 s, estimativa de 15 s a calibrar);
  a rota humana tem 1 conversao a esquerda contra 5 a 8 das receitas e 31 semaforos contra 39 a 45;
  conversoes de 0 s sao curvas suaves arredondadas. O "1min 60s" do passo 25 e do formatador antigo (item 7
  da TASK-BG-039), nao desta tarefa.

### Gates

Tipos, lint, testes e build aprovados pelo `task gates` (reexecutados apos a integracao com a `main`).

### Correcao do mentor no fechamento

O `task finalizar` contou como da tarefa 8 arquivos da TASK-RF-089/090/086 que vieram na integracao da `main`
(escopo desde o `commit_base`). Corrigido no `.mentor/` (`baseDoEscopoDaTarefa`, teste C091-1), registrado em
`docs-mentor/melhorias-do-pacote.md`.

```json mentor:memoria
{
  "resultado": "A* por tempo auditavel: parcelas por tipo (deslocamento, semaforos, conversoes, retornos, protecoes fora do tempo) e linha do tempo dos eventos do provedor ate o trecho, somadas na tabela, no log, na inspecao de trecho e no dossie; explicabilidade em segundos quando a formula decide por tempo; tabela de custos do motor independente da velocidade da bancada.",
  "aprendizados": [
    "Dado que nasce no provedor se perde se evaluate/evaluateGrouped nao copiam o campo para o RouteLeg: conferir o caminho inteiro do dado, nao so a ponta",
    "Teste de calibracao que usa o valor padrao passa por acaso: passar um valor diferente do padrao (45 km/h) para discriminar",
    "O card de trecho comeca recolhido desde a TASK-RF-089: testes de conteudo do card precisam de initialExpanded",
    "Integrar a main no ramo antes de fechar fazia o finalizar contar arquivos de outras tarefas: a base do escopo e o merge-base"
  ],
  "limites_conhecidos": [
    "Segundos por evento (15 s por semaforo, sigmoide de conversao) sao estimativas sem calibracao; semaforos pesam ~35% do tempo do veiculo no 06-07",
    "Receitas individuais ainda explicam em metros quando a formula nao e de tempo; so a formula em segundos explica em segundos",
    "Manobras evitadas pela protecao como contrafactual ficaram fora: so a contagem das protecoes pagas",
    "O '1min 60s' do dossie e do formatador antigo (item 7 da TASK-BG-039)",
    "So veiculo e so A*: caminhada e Valhalla sem o modelo de tempo"
  ]
}
```
