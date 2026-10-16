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
| Matriz dirigida | `providers/matrix.ts` + provedor do motor (`localRoadProvider.ts`, `timeAwareRoadProvider.ts`/`timeAwareAStar.ts`, `valhallaProvider.ts`) | tempo e distância de cada par, respeitando mão única |
| Receita (solver) | `algorithms/` (vizinho, inserção, 2-opt, relocate, SPIKE, `ortoolsRecipe.ts`), registro em `core/registry.ts`, contrato em `core/recipe.ts` e `core/capabilities.ts` | a sequência |
| Execução | `core/runner.ts` (orçamento em `core/budget.ts`) | roda as receitas sobre a mesma matriz, mede, monta o manifesto |
| Avaliação neutra | `core/evaluate.ts`, `core/evaluateGrouped.ts`, `core/objective.ts`, `formulas/` | métricas físicas e score pela régua comum |
| Elegibilidade e ranking | `core/eligibility.ts`, `core/categorization.ts`, `core/comparisonScope.ts` | quem concorre, por que ficou fora |
| Exibição | `core/comparisonColumns.ts` (card), `core/exportReport.ts` (log e dossiê), `browser/components/` (mapa, `LegInspector`) | o que humano e IA enxergam |

Motores (`RoutingEngineId` em `core/types.ts`): `local` (Local A*), `local-time` (A* por tempo, protótipo) e
`valhalla` (serviço em `http://127.0.0.1:8002`, preparado por `valhalla/preparar.mjs`). OR-Tools é uma receita que
chama um serviço Python em `http://127.0.0.1:5050` (`providers/ortoolsClient.ts`, servidor
`providers/ortoolsServer.py`, rodado com um Python que tenha `ortools` instalado — hoje o `.venv` do repositório
`valhalla-teste`).

## Contratos que precisam ficar coerentes

- **Objetivo da receita × régua comum.** A receita otimiza o próprio custo (tempo ou distância da matriz); o ranking
  usa a fórmula comum da bancada. Divergência entre os dois explica muito "melhor no solver, pior no card".
- **Matriz dirigida.** Ida e volta podem diferir; mão única é ausência de aresta. Solver que simetriza a matriz erra
  em Ipanema.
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
   --formula <id>` grava o manifesto em `.mentor-saidas/routing-lab/<runId>/`.
3. **Abrir a decisão:** `npm run lab:explain -- --file <manifest.json> --recipe <id> --step <n>` mostra candidatos,
   deltas e a escolha de cada passo.
4. **Isolar a camada** do mapa acima: a matriz tem o valor esperado? a receita recebeu a matriz certa e o ponto de
   partida certo? o avaliador recontou igual? a tela mostra o que o manifesto tem?
5. **Comparar com um oráculo pequeno:** para poucas paradas, enumerar ou aplicar a troca suspeita (mover uma parada,
   inverter um trecho) e recalcular o custo; se a troca melhora, a receita parou num ótimo local ou recebeu dado errado.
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
| Rota passa em frente a uma parada sem servir e volta depois | a investigar: ótimo local do solver ou custo que penaliza dividir o trecho | rodada OR-Tools de 09/10/26 |

## Criar ou aprimorar uma receita

- Registrar em `core/registry.ts` com `capabilities` honestas (agrupamento, extremos, determinismo) e trilha de
  decisão (`core/trace.ts`) que diga por que cada passo foi escolhido.
- Provar a mudança com um teste discriminatório: fixture pequena em que a versão antiga erra e a nova acerta (ver
  `algorithms/*.test.ts`, `core/__fixtures__/`).
- Comparar só rodadas do mesmo motor, cenário, fórmula e protocolo; a bancada comum do OR-Tools
  (`npm run lab:benchmark-ortools`) separa tempo de matriz e tempo de solver.
- Mudança que altera tempos ou rotas de um motor torna rodadas antigas incomparáveis: registrar a data de corte.

## Ferramentas para enxergar o cálculo

Existentes: card de comparação (parcelas por tipo, referência à esquerda), dossiê (seções 3 a 6), "Ver Trecho"
(`LegInspector`, linha do tempo de cruzamentos), popups do mapa (a pé e linha aérea), `lab:explain`, manifesto JSON,
`trace_attributes` do Valhalla, `valhalla/medir.ts`.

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
