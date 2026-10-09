# Roadmap: solvers e motores comparativos no laboratório

Status: rascunho de roadmap. Cada item abaixo provavelmente vira um épico próprio, planejado em ondas
(`processos/planejamento.md`) quando for puxado. Nada aqui autoriza execução.

## Por que

O laboratório existe para dar à IA referências e contexto funcional suficientes para, mais adiante, criar um
motor e um solver próprios, adaptados ao projeto, em que **o tempo é o critério principal e tudo conta no
cálculo** (deslocamento, conversões, semáforos, parar o carro, caminhada, travessias, serviço).

Implementar cada solver e motor de referência como receita ou provedor do lab dá contexto **funcional** rápido:
o comportamento de cada um fica observável na mesma régua (matriz dirigida, avaliador físico comum, auditoria de
tempo), em vez de só descrito em texto.

Depois desta fase vêm os novos modos de agrupamento (ver "Fase seguinte").

## Ponto de partida

- **OR-Tools Routing: concluído.** Épico `2026-10-07--receita-ortools-comparativo` (TASK-SPIKE-007,
  TASK-CHORE-054, TASK-RF-092, TASK-RF-093, TASK-BG-072). Ele deixa o modelo a reusar: serviço Python local
  (`providers/ortoolsServer.py`, `http.server` sem framework), cliente assíncrono (`providers/ortoolsClient.ts`),
  receita assíncrona no catálogo, status real do solver sem falso `OPTIMAL`, padrão de stack
  `docs-mentor/padroes-de-stack/python-ortools.md`.
- **TASK-BG-075 (aberta):** campanhas científicas automatizadas. Cada solver/motor novo deve entrar nas campanhas
  quando existir.

## Os itens

Ordem sugerida: o CP-SAT primeiro, porque é o mais barato (mesmo pacote `ortools`, mesmo serviço) e dá a régua de
"distância até o ótimo" usada para julgar todos os demais. VROOM e OSRM são eixos independentes (solver × motor) e
podem correr em paralelo. O PyVRP fica por último, perto da fase de agrupamento, onde o diferencial dele aparece.

### 1. CP-SAT (OR-Tools): ótimo provado

- **Papel:** referência exata. Mede quão longe do ótimo cada receita fica, em instâncias pequenas e médias.
- **Técnica:** `AddCircuit` sobre a matriz dirigida (ATSP), objetivo linear com os termos da fórmula; nós opcionais
  por auto-laço quando houver escolha.
- **Encaixe:** mesmo serviço Python e mesmo contrato JSON do OR-Tools; nenhuma dependência nova.
- **Cuidados:** custos inteiros (mesmo fator de escala do adaptador atual); status `OPTIMAL` só com prova, e limite
  de tempo atingido reportado como `FEASIBLE` com gap/limitante; teto de N declarado no catálogo.
- **Pergunta aberta:** a receita mostra o gap das demais receitas em relação ao ótimo/limitante no dossiê?

### 2. VROOM: solver rápido de produção

- **Papel:** concorrente heurístico rápido (milissegundos), algoritmo diferente do OR-Tools.
- **Diferencial para as regras do projeto:** `setup` (cobrado ao chegar num local novo) + `service` (cobrado por
  entrega) espelham `stopOverheadSeconds` + `serviceSeconds` sem adaptação.
- **Encaixe:** `pyvroom` (BSD-2) no serviço Python, entrada com `matrices` próprias (durations/distances/costs),
  rota aberta omitindo `end` do veículo.
- **Cuidados:** durações inteiras; objetivo só pela matriz `costs` (a fórmula precisa ser compilada nela); sem
  escolha "um entre vários".
- **Decisão a tomar no épico:** generalizar `ortoolsServer.py` para um serviço de solvers (um endpoint por solver)
  ou manter um serviço por solver. Afeta CP-SAT e PyVRP também.

### 3. OSRM: motor viário com o mesmo modelo de tempo do A* por tempo

- **Papel:** provedor viário (`RoadRoutingProvider`) concorrente do Valhalla e do A* local.
- **Por que ele:** o `DEFAULT_TIME_COSTS` de `providers/timeAwareAStar.ts` veio do `car.lua` do OSRM (sigmoide de
  conversão, `turn_bias`, retorno, semáforo). O OSRM põe semáforo no tempo **e na escolha do caminho**, coisa que
  o Valhalla não faz (medido no 3.9.0: semáforo soma 0 s; a TASK-RF-083 só soma a espera depois, sem mudar o caminho).
- **Encaixe:** servidor local (Docker), `/table` para a matriz e `/route` com `annotations=nodes` (ids OSM, os mesmos
  da malha do lab), que permite cruzar com o conjunto de semáforos já carregado e reaproveitar a auditoria de
  eventos (`core/timeAudit.ts`).
- **Cuidados:**
  - Mesmo extrato `.pbf` do Valhalla (`__utilidades-back-office__/valhalla/preparar.mjs`), senão a diferença medida
    é de mapa, não de motor.
  - Mudar parâmetro exige reprocessar a base (minutos). Contorno: algumas bases pré-processadas (ex.: semáforo
    0/15/30 s), cada uma numa porta.
  - O agrupamento de semáforos a menos de 30 m do A* por tempo não existe no OSRM.
  - Pedestre do OSRM é simples; a caminhada continua com o Valhalla.
  - Comparar motores pelo tempo que cada um reporta é circular: avaliação cruzada (rota do motor A medida no B) e,
    quando houver, tempo real.
- **Primeiro teste barato:** OSRM e A* por tempo com os mesmos parâmetros, mesmo extrato; se ficarem próximos, o
  OSRM pode substituir o A* onde velocidade importa.

### 4. PyVRP: busca genética híbrida (HGS)

- **Papel:** referência de qualidade do estado da arte (HGS, SWAP*).
- **Diferencial:** grupos de clientes mutuamente exclusivos ("visitar um entre vários"), que servem para escolher
  lado da rua ou âncora dentro do solver.
- **Encaixe:** `pyvrp` (MIT) no serviço Python; arestas via `add_edge`, início e fim separados; rota aberta com
  depósito fictício de custo zero.
- **Cuidados:** valores inteiros; objetivo = peso de distância + peso de duração por tipo de veículo (a fórmula
  precisa ser compilada nesses pesos ou na matriz).

## Fase seguinte: novos modos de agrupamento

Hoje o agrupamento inicial usa âncora sempre no mesmo ponto central. Falta poder parar em ruas de cruzamento
vizinhas quando isso economiza tempo indo andando.

- **Nome canônico:** com agrupamento fixo e escolha da parada entre candidatos, **Generalized TSP (GTSP)**; com
  agrupamento, parada e ordem decididos juntos, **Park-and-Loop Routing** / VRP with walking.
- **Primeiro passo testável com o que já existe:** para cada grupo, gerar âncoras candidatas (ponto central atual +
  cruzamentos vizinhos dentro do raio de caminhada), custo de cada candidata = carro até lá + custo de parar +
  circuito a pé, e resolver com disjunções do OR-Tools (escolher uma entre N). Depois comparar com PyVRP (grupos) e
  CP-SAT (ótimo).
- **Ordem recomendada:** GTSP primeiro e medir o ganho; o problema conjunto explode em combinações e só se justifica
  com esse número.
- **Referências a conferir antes de usar** (citadas de memória):
  - Gussmagg-Pfliegl, Tricoire, Doerner, Hartl, Irnich (2011): heurísticas para entrega de correio, park-and-loop.
  - Coindreau, Gallay, Zufferey (2019, EJOR): roteamento combinando veículo e caminhada.
  - Martinez-Sykora, Bektaş, Cherrett e outros (2020, Annals of OR): última milha em Londres, caminhar + dirigir.

## Pendências transversais

- **Tempo real como verdade:** todos os tempos do modelo hoje são estimativa ("ESTIMATIVAS de partida" em
  `timeAwareAStar.ts`). Sem horário real de entrega e trajeto GPS, a comparação mede concordância entre modelos,
  não acerto. Candidato a épico próprio; não decidido.
- **Dossiê de referências por técnica** (nome do problema, artigo, arquivo no código-fonte de origem, o que
  adotamos, resultado medido no lab): é o contexto que a IA carregaria na hora de criar o motor/solver próprio.
  Não decidido.
- **Licenças:** ideias e artigos são livres; código não. Não trazer código do LKH (uso não comercial) nem de projetos
  GPL (openrouteservice, pgRouting) para o projeto.
- **Combinação futura:** o agrupamento de semáforos por 30 m faz o custo depender do caminho e conflita com
  Contraction Hierarchies (inclusive a customizável); registrar quando for desenhar o motor próprio.

## Fora deste roadmap (avaliados e deixados de lado por ora)

jsprit e Timefold (JVM, pesados para um veículo), LKH-3 (licença não comercial), Concorde (só simétrico),
GraphHopper (não modela semáforo; matriz não é aberta), openrouteservice (GPL, menos ajustável), pgRouting,
BRouter, RoutingKit. Reescrever solvers ou motores em Rust: descartado por ora (custo real está em validar
equivalência e manter); `reinterpretcat/vrp` (Rust, WASM) fica como opção se o Python virar obstáculo no Worker.

## Destino

Em aberto. Cada item numerado vira épico em `docs-mentor/rascunhos/planejamentos/` quando puxado.
