---
name: solvers-de-roteirizacao
description: Use ao criar, aprimorar ou investigar solvers do laboratório de roteirização (receitas de sequência, fórmulas, parâmetros, motores Local A*, A* por tempo e Valhalla, OR-Tools, agrupamento, avaliação e ranking), ao diagnosticar uma rodada ou dossiê com rota estranha, e ao propor ferramentas que deixem humano e IA enxergar o que o cálculo fez.
---

# Habilidade · Solvers de roteirização do laboratório

Habilidade **deste projeto** (`docs-mentor/skills/`). Cobre o laboratório de sequenciamento em
`__utilidades-back-office__/routing-lab/` e o Valhalla local em `__utilidades-back-office__/valhalla/`. Não repete
o que outras habilidades já cobrem: busca de caminho e grafo (`avaliacao-algoritmos-de-rota`), coordenadas, OSM e
malha (`roteirizacao-geoespacial`), método de diagnóstico e spike (`spike-e-investigacao`), testes (`test-design`).

## Quando usar

- Mudança em `routing-lab/algorithms/`, `formulas/`, `providers/`, `grouping/`, `core/` ou `node/`, ou em
  `valhalla/` (preparo e serviço do motor).
- Investigação de uma rodada: o mantenedor cola o dossiê ("Copiar Log" / dossiê completo) ou um print do mapa e
  pergunta por que a rota ficou assim.
- Criar receita nova, mudar parâmetro, trocar motor ou fórmula, ou comparar receitas.

## Mapa das camadas (do dado à tela)

| Camada | Onde | O que decide |
|---|---|---|
| Cenário e extremos | `core/scenario.ts`, `core/endpoints.ts`, `core/vehicleAnchor.ts` | entregas, partida (livre, entrega fixa, veículo externo), ponto em frente ao endereço |
| Agrupamento | `grouping/` (`preRouting.ts`, `hierarchical.ts`, `constraints.ts`), `core/grouping.ts`, `core/stopAdapter.ts` | quais endereços viram uma parada, âncora, limites a pé |
| Configuração e preparo | `core/executionConfiguration.ts` (receitas, fórmula, orçamento), `providers/prepareLabRun.ts` (provedores e impressão digital da malha) | a mesma configuração e a mesma malha na tela (worker) e no CLI |
| Matriz dirigida | `providers/matrix.ts` + provedor do motor (`localRoadProvider.ts`, `timeAwareRoadProvider.ts`/`timeAwareAStar.ts`, `valhallaProvider.ts`) | tempo e distância de cada par, respeitando mão única e restrição de conversão |
| Receita (solver) | `algorithms/` (vizinho, inserção, 2-opt, relocate, SPIKE, `operatorRouteAnchors.ts`, `ortoolsRecipe.ts`), registro em `core/registry.ts`, contrato em `core/recipe.ts` e `core/capabilities.ts` | a sequência |
| Execução | `core/runner.ts` (orçamento em `core/budget.ts`, eventos em `core/runEvents.ts`) | roda as receitas sobre a mesma matriz, mede, monta o manifesto e o diário |
| Avaliação neutra | `core/evaluate.ts`, `core/evaluateGrouped.ts`, `core/objective.ts`, `formulas/`; referência humana em `core/referenceEvaluation.ts` | métricas físicas e score pela régua comum |
| Elegibilidade e ranking | `core/eligibility.ts`, `core/categorization.ts`, `core/comparisonScope.ts` | quem concorre, por que ficou fora |
| Exibição | `core/comparisonColumns.ts` (card), `core/exportReport.ts` (log e dossiê), `core/timeAudit.ts` e `core/walkBreakdown.ts` (fonte única das parcelas), `browser/components/` (mapa, `LegInspector`) | o que humano e IA enxergam |

Motores (`RoutingEngineId` em `core/types.ts`): `local` (Local A*), `local-time` (A* por tempo, protótipo) e
`valhalla` (serviço em `http://127.0.0.1:8002`, preparado por `valhalla/preparar.mjs`). OR-Tools é uma receita que
chama um serviço Python em `http://127.0.0.1:5050` (`providers/ortoolsClient.ts`, servidor
`providers/ortoolsServer.py`). O Python sai de `routing-lab/requirements-ortools.txt`; os testes o recebem por
`ROUTING_LAB_PYTHON` e sobem o próprio servidor na porta 5057. Como montar e subir: README do laboratório, seções 2.5
e 2.6.

## Contratos que precisam ficar coerentes

- **Objetivo da receita × régua comum.** A receita otimiza o próprio custo (tempo ou distância da matriz); o ranking
  usa a fórmula comum da bancada. Divergência entre os dois explica muito "melhor no solver, pior no card". No
  OR-Tools a métrica local vem de `costMetric` (`duration` ou `distance`); fórmula que não se reduz a uma grandeza
  veicular sem esse seletor é incompatível, não rodada concluída, e o dossiê mostra a métrica usada por tentativa.
- **Matriz dirigida.** Ida e volta podem diferir; mão única é ausência de aresta, e restrição de conversão do OSM
  também vale. Solver que simetriza a matriz erra em Ipanema.
- **Mesma configuração e mesma malha em toda parte.** Tela (worker) e CLI resolvem receitas, fórmula e provedores pelo
  mesmo código; rodadas só se comparam com a mesma impressão digital da malha.
- **Rota completa.** Tentativa só é válida com todas as pernas, sem faltar, sobrar, repetir ou sair de ordem.
- **Tempo de uma fonte só.** O mesmo trecho mostrado em lugares diferentes tem de sair da mesma conta (por exemplo,
  distância / velocidade a pé em popup, painel e dossiê).
- **Motor pela evidência da rodada**, nunca pela seleção atual da tela (`resolveRunRoutingEngine`).
- **Referência humana fora do ranking**, sempre à esquerda no card.
- **Determinismo:** mesma entrada, mesma semente e mesmo orçamento dão a mesma sequência; tempo de CPU não é
  métrica de qualidade.
- **Opção enviada não é opção aplicada.** Motor externo pode ignorar parâmetro; medir antes de rotular efeito.

## Roteiro do sintoma à causa

1. **Ler o dossiê:** motor, receita, fórmula, ponto de partida, modalidade, ID da rodada. Confirmar que é uma rodada
   **nova** (tela e dossiê de rodada anterior mostram o cálculo antigo).
2. **Reproduzir sem navegador:** `npm run lab:run -- --scenario <cenario.json> --motor <local|local-time|valhalla>
   --formula <id>` (`--road-graph`, `--recipes`, `--seed` quando preciso) grava o manifesto e o diário
   `events.ndjson` em `.mentor-saidas/routing-lab/<runId>/`. O diário tem as chamadas ao Valhalla e ao OR-Tools, a
   matriz antes e depois da normalização e cada tentativa: é onde ver o que o solver recebeu de fato.
3. **Abrir a decisão:** `npm run lab:explain -- --file <manifest.json> --recipe <id> --step <n>` mostra candidatos,
   deltas e a escolha de cada passo.
4. **Isolar a camada** do mapa acima: a matriz tem o valor esperado? a receita recebeu a matriz certa e o ponto de
   partida certo? o avaliador recontou igual? a tela mostra o que o manifesto tem?
5. **Comparar com um oráculo pequeno:** para poucas paradas, enumerar ou aplicar a troca suspeita (mover uma parada,
   inverter um trecho) e recalcular o custo; se a troca melhora, a receita parou num ótimo local ou recebeu dado errado.
   `npm run lab:audit -- --file <manifest> --matrix <matriz.json>` confere a rodada por oráculos independentes, sem
   rede e sem rodar receita (pacotes conservados, sequência íntegra, custo por par).
6. **Medir no motor real** quando a dúvida é do motor: no Valhalla, `/route` + `trace_attributes` (`edge_walk` sobre
   o shape) dão tempo por cruzamento, mão de direção e semáforo.
7. **Relatar separando evidência de hipótese**, com o caso (rodada, trecho, números) e a camada culpada.

## Defeitos já vistos (casos reais)

| Sintoma | Causa | Onde ficou registrado |
|---|---|---|
| Card ou dossiê com o motor errado | motor lido da seleção da tela, não da rodada | TASK-BG-069 |
| Valor certo no código e errado na tela | tela de rodada anterior à correção | TASK-BG-070 |
| 30 s num lugar e 31 s no outro | duas fontes de tempo (motor x distância/velocidade) | TASK-BG-070 |
| Direita mais cara que esquerda no Valhalla | ladrilhos sem banco de países: mão inglesa | TASK-BG-073 |
| Penalidade configurada que não muda nada | Valhalla 3.9 ignora semáforo e travessia; manobra só no custo | TASK-BG-063 |
| Soma das parcelas maior que o tempo do veículo | matriz arredonda cada trecho; parcelas vêm do `/route` | TASK-BG-063 |
| OR-Tools sem respeitar o veículo externo | índice de partida forçado na primeira parada | TASK-BG-072 |
| OR-Tools otimizando outra grandeza que a pedida | objetivo local não aplicado à matriz enviada | TASK-BG-076, TASK-BG-077 |
| Perna dada como desconectada, ou atalho por conversão proibida | projeção no fim da aresta criava nó sintético; snapshot no Node perdia as restrições | TASK-BG-078, TASK-BG-080 |
| Tentativa marcada válida com perna faltando ou repetida | integridade conferia só as paradas, não o conjunto de pernas | TASK-BG-079 |
| Rota passa em frente a uma parada sem servir e volta depois | a investigar: ótimo local do solver ou custo que penaliza dividir o trecho | rodada OR-Tools de 09/10/26 |

## Criar ou aprimorar uma receita

- Registrar em `core/registry.ts` com `capabilities` honestas (agrupamento, extremos, determinismo) e trilha de
  decisão (`core/trace.ts`) que diga por que cada passo foi escolhido.
- Provar a mudança com um teste discriminatório: fixture pequena em que a versão antiga erra e a nova acerta (ver
  `algorithms/*.test.ts`, `core/__fixtures__/`).
- Comparar só rodadas do mesmo motor, cenário, fórmula e protocolo; a bancada comum do OR-Tools
  (`npm run lab:benchmark-ortools`) separa tempo de matriz e tempo de solver, e `npm run lab:benchmark-series` repete
  a rodada (ex.: 30 vezes por cenário) para comparar qualidade com estatística, não com uma rodada só.
- Romaneio de teste reproduzível: `npm run lab:generate` (cenário, XLSX e malha sintética a partir de uma
  configuração); propriedades em lote com semente: `npm run lab:campaign` (conservação, integridade, matriz).
- Receita que forma as próprias paradas (como `operator-route-anchors-v1`, regras em
  `algorithms/operatorRouteAnchors.md`) deixa as regras escritas ao lado do código.
- Mudança que altera tempos ou rotas de um motor torna rodadas antigas incomparáveis: registrar a data de corte.

## Ferramentas para enxergar o cálculo

Existentes: card de comparação (parcelas por tipo, referência à esquerda), dossiê (seções 3 a 6), "Ver Trecho"
(`LegInspector`, linha do tempo de cruzamentos), popups do mapa (a pé e linha aérea), `lab:explain`, `lab:audit`,
manifesto JSON, diário `events.ndjson`, `trace_attributes` do Valhalla, `valhalla/medir.ts`.

Proponha ferramenta nova quando:
- a mesma pergunta voltou e os artefatos atuais não respondem (ex.: "por que passou por cima dessa parada?");
- o dado existe no manifesto mas não aparece em nenhuma tela ou relatório;
- o dado não é medido (só estimado) e o motor permite medir.

A proposta vem com o caso real, o que a ferramenta mostraria e quem a usa (humano no mapa ou IA no dossiê). Prefira
acrescentar uma seção ao dossiê ou uma linha ao card a criar tela nova.

## Perguntas de revisão

- A mudança mantém a matriz dirigida e o mesmo ponto de partida para todas as receitas?
- O objetivo da receita e a régua comum estão claros onde divergem?
- Todo número novo exibido tem rótulo da pergunta que responde e sai da mesma conta em todos os lugares?
- Um parâmetro novo de motor teve o efeito medido, não suposto?
- O teste falharia sem a mudança?
