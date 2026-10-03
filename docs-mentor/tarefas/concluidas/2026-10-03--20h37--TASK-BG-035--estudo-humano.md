# TASK-BG-035 · Laboratorio: toda parada (individual ou agrupada) tem ancora do veiculo na malha viaria, independente do endereco, com o trecho ancora-endereco contado como caminhada

## Problema

No laboratorio, a "ancora" (onde o veiculo para) e o proprio endereco. Nas paradas agrupadas isso
aparece como pino do veiculo dentro da praca ou do quarteirao (ex.: parada #3 de Ipanema, ancora
dentro da Praca Nossa Senhora da Paz, 318 m de caminhada ate o endereco 1). Na modalidade
individual, a linha do veiculo entra no lote ate o pino, e o trecho fora da via conta como
distancia de veiculo (ex.: trecho #1, "Conectado a via", 0,16 km).

O app normal segue a RN-23: a parada padrao do veiculo fica na via em frente ao pino, por projecao
(`defaultVehicleStop` em `src/utils/routing/vehicleStop.ts`), e toda entrega vira parada, com 1 ou
mais enderecos; o trecho ancora-endereco e caminhada.

## Diagnostico (causa demonstrada no codigo)

1. A importacao do laboratorio grava `roadProjection = coordenada do endereco`:
   `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts` (bruto convertido por
   `convertDeliveryPointsToScenario` e o fallback sintetico). `estimatedAccessMeters` nasce 0.
2. Nenhuma etapa posterior projeta na malha: `core/scenario.ts` repete a coordenada quando nao ha
   projecao; nao ha chamada a `defaultVehicleStop`, `nearestEdge` ou equivalente no laboratorio.
3. O agrupamento usa `anchor = seed.roadProjection` (`grouping/preRouting.ts`), logo a ancora e o
   endereco da primeira entrega do grupo. `createSingletonStops` e `prepareStopSequenceAdapter`
   fazem o mesmo para paradas unitarias.
4. Os provedores de veiculo encaixam a coordenada no grafo por dentro (`matchToGraph`, aresta mais
   proxima de qualquer classe, inclusive servico/acesso de condominio), e o mapa desenha o veiculo
   ate o pino.

**Nao e regressao do Valhalla.** `roadProjection = endereco` existe desde a TASK-RF-056
(2026-09-22, commit `2a5614c`), antes da TASK-RF-084 (2026-10-01, commit `63e0902`). O commit do
Valhalla so trocou tipos (`LocalWalkingProvider` -> `WalkingRoutingProvider`) em `preRouting.ts`,
`stopAdapter.ts`, `evaluateGrouped.ts` e `runner.ts`. O laboratorio nunca criou ancora
independente para romaneio bruto; a referencia humana importada do app ja traz ancoras do app, por
isso ela parece certa.

## Plano tecnico

### `__utilidades-back-office__/routing-lab/core/vehicleAnchor.ts` [NOVO]

- Adaptador fino, sem reimplementar a regra: importa `defaultVehicleStop`, `nearestWayName` e
  `streetNameOf` de `src/utils/routing` (puros, sem DOM; o laboratorio ja importa 7 modulos dali).
  Existe so para traduzir o formato do laboratorio (`NormalizedDelivery`/`PathEndpoint`) e ser
  chamado igual pelo worker e pela CLI.
- `assignVehicleAnchors(scenario, graph): { scenario, diagnostics }`, pura (sem fetch/DOM).
- Para cada entrega cuja `roadProjection` coincide com `coordinate` (nao foi informada):
  - `position = defaultVehicleStop(graph, coordinate, streetNameOf(endereco))`, a mesma regra do
    app (via nomeada em frente ao pino; desempate de esquina pela rua do endereco; sem via nomeada,
    a aresta mais proxima). Endereco vem de `packages[0].addressRaw` ou `notes`.
  - `streetName = nearestWayName(graph, position)` quando houver.
- Projecao explicita diferente da coordenada (corpus, referencia configurada) e preservada.
- Sem malha: mantem o endereco (como o app offline) e devolve diagnostico "ancora sem malha".
- `estimatedAccessMeters` nao muda: continua sendo o trecho fora da rede pedestre; a caminhada
  ancora-endereco passa a ser medida pela rede pedestre (abaixo), evitando contagem dupla na
  modalidade agrupada.

### `__utilidades-back-office__/routing-lab/browser/lab.worker.ts`

- Antes de `executeLabRun` e de `evaluateReferenceRun`, chamar `assignVehicleAnchors` com a malha
  OSM do payload, nos dois motores (local e Valhalla). A ancora vem sempre da malha local, como no
  app, para que trocar de motor nao mude onde o carro para.

### `__utilidades-back-office__/routing-lab/node/run.ts`

- Mesma chamada na CLI, com a malha do snapshot (paridade worker x CLI, TASK-RF-069).

### `__utilidades-back-office__/routing-lab/core/runner.ts`

- Ramo individual: para cada entrega da sequencia, somar o circuito pedestre
  `walkingProvider.findWalkingCircuit(roadProjection, [coordinate])` em `walkStreetMeters` e
  recalcular `walkingSeconds` e `totalModeledTimeSeconds`. E a mesma regua da parada unitaria no
  `evaluateGroupedSolution`, entao uma entrega custa a mesma caminhada nas duas modalidades.
- A matriz de veiculo ja usa `roadProjection` (`runner.ts`, montagem dos pontos da matriz), entao
  o veiculo passa a parar na ancora sem outra mudanca.

### `__utilidades-back-office__/routing-lab/grouping/preRouting.ts`

- Sem mudanca de codigo esperada: a ancora ja e `seed.roadProjection`, que passa a ser ponto da
  malha. Teste novo cobre a regra.

### `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`

- Parada unitaria (agrupada com 1 endereco) e entrega individual: pino da ancora na via,
  marcador do endereco na coordenada real e acesso a pe tracejado, como ja e feito para parada com
  varios enderecos. A linha do veiculo termina na ancora.

### `__utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx`

- O trecho mostra a distancia de veiculo ate a ancora e, separada, a caminhada ancora-endereco.

### Testes (TDD: vermelho antes do verde)

- `core/vehicleAnchor.test.ts` [NOVO]: projecao igual a `defaultVehicleStop`; fallback sem malha
  com diagnostico; preservacao de projecao explicita.
- `grouping/preRouting.test.ts`: ancora agrupada na malha, fora dos enderecos.
- `core/runner.test.ts`: caminhada individual = circuito da parada unitaria agrupada.
- `browser/lab.worker.test.ts` e `node/run.test.ts`: mesmas ancoras no worker e na CLI.
- `browser/components/LaboratoryMap.test.tsx` e `LegInspector.test.tsx`: desenho e exibicao.

## Criterios de aceite

Os oito criterios estao no `.json` da tarefa, cada um com o teste que o prova.

## Alternativas consideradas

- **Recomendada:** reusar `defaultVehicleStop` do app sobre a malha OSM local (zero dependencia,
  mesma ancora do app, independente do motor).
- Valhalla `/locate`, OSRM `/nearest`, GraphHopper snap: resolvem o encaixe, mas amarram a ancora
  ao motor e quebram a isonomia entre motores e o fallback local.
- Unificar a modalidade individual como paradas unitarias avaliadas por `evaluateGroupedSolution`:
  mais limpo a longo prazo, mas mexe em legs, trace e inspetor da modalidade individual. Fica como
  possivel tarefa futura.

## Riscos

- A impressao digital do protocolo inclui `roadProjection`: experimentos salvos antes da correcao
  deixam de ser comparaveis com os novos.
- No Valhalla a ancora e re-encaixada na malha dele; o extrato OSM pode diferir alguns metros.
- Projecao O(arestas) por entrega: medir em malha real com romaneio grande.
- Com a ancora fora do endereco, a pertinencia ao raio muda e paradas podem ganhar/perder membros.
- A semente da ancora no agrupamento segue sendo a primeira entrega importada (o app usa a mais
  proxima de onde o veiculo vem, `defaultAnchorSeed`). Fora do escopo; registrado.

## Varredura do nucleo §6

1. **Seguranca:** `npm audit` local (2026-10-03, npm 12) acusa 6 vulnerabilidades: 5 altas
   transitivas via `tailwindcss` 3 (`braces`, `micromatch`, `fast-glob`, `chokidar`, mais o
   proprio `tailwindcss`) e 1 baixa (`esbuild`), todas com correcao disponivel. A barreira da
   esteira e `npm audit --audit-level=high`. Fora do escopo desta tarefa; destino a decidir com o
   mantenedor.
2. Dado pessoal exposto: nada encontrado.
3. Performance com impacto de usuario: nada encontrado alem do risco de projecao listado acima.
4. **Requisito contradito pelo codigo:** o laboratorio contraria a RN-23 (e o objeto desta tarefa).
5. Gate que nao checa nada: nada encontrado.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. `npm run dev:lab`, aba Laboratorio, importar o romaneio de Ipanema (o das capturas).
2. Rodar "Vizinho Mais Proximo sobre Paradas (v1)": toda ancora (pino do carro) deve ficar sobre
   uma rua nomeada, nunca dentro da praca ou do quarteirao; a parada #3 nao pode mais ter ancora
   no meio da Praca Nossa Senhora da Paz.
3. Abrir a inspecao de uma parada agrupada: a caminhada parte da ancora na rua; "Mais distante da
   ancora" deve ser coerente com o raio.
4. Rodar "Vizinho Mais Proximo (v1)" (individual): a linha do veiculo termina na rua; o trecho ate o
   pino aparece tracejado como caminhada; a distancia de veiculo do trecho #1 nao inclui mais o
   pedaco dentro do lote.
5. Repetir os passos 2 e 4 com o motor Valhalla: as ancoras ficam nos mesmos lugares.
6. Pontos de atencao: endereco sem rua nomeada por perto (galpao, condominio), esquina, malha que
   nao cobre o endereco (deve cair no endereco com aviso, sem erro).

## Decisoes tomadas

- **Reuso, nao reimplementacao.** `core/vehicleAnchor.ts` so traduz o formato do laboratorio e chama
  `defaultVehicleStop`, `nearestWayName` e `streetNameOf` do app. Pedido explicito do mantenedor no
  Portao 1 ("nao da pra reutilizar como utilitario?"): a resposta foi sim, e o plano ja previa.
- **Projecao "nao informada" = `roadProjection` igual ao pino.** E o que a importacao grava hoje.
  Projecao diferente do pino (corpus, cenario salvo depois desta tarefa) e preservada; por isso o
  passo e idempotente e pode rodar no worker e na CLI sem acumular.
- **Ancora sempre pela malha OSM local, nos dois motores.** No worker, a ancora e atribuida antes de
  `collectScenarioPoints`, entao as matrizes do Valhalla ja nascem com os pontos na via.
- **Caminhada individual no runner, nao no `evaluate.ts`.** `measureAnchorWalks` soma o circuito
  `findWalkingCircuit(ancora, [pino])`, o mesmo da parada unitaria agrupada, em `walkStreetMeters`, e
  pendura o valor no trecho que chega a entrega (`walkDistanceMeters`). A primeira entrega com
  partida livre nao tem trecho de chegada: a caminhada dela entra na metrica, nao em trecho.
  Caminhada desconectada invalida a tentativa, como na modalidade agrupada.
- **Ancora no proprio pino nao caminha** (sem malha): nao chama o provedor, para nao mudar metrica de
  cenario sem malha nem de testes com provedor de caminhada sintetico.
- **Mapa sem tocar a pagina.** A pagina passa ao mapa o cenario de apresentacao (sem as ancoras
  novas). Na modalidade individual, a parada do veiculo e a ponta da linha do veiculo do trecho
  (`vehicleStopsFromLegs`); na parada unitaria, `stop.anchor`. Acesso a pe tracejado (`2, 5`), pino
  pequeno de carro na via, numero da parada no endereco. Assim `LaboratoryPage.tsx` ficou fora.
- **Fixture compartilhada** `core/__fixtures__/blockGraph.ts` (rua nomeada + acessos de servico),
  incluida no plano durante a execucao para nao repetir o grafo em cinco arquivos de teste.

## O que nao foi feito, e por que

- **Semente da ancora no agrupamento** continua sendo a primeira entrega importada; o app usa a mais
  proxima de onde o veiculo vem (`defaultAnchorSeed`). Fora do escopo, registrado no Portao 1.
- **Modalidade individual como paradas unitarias avaliadas por `evaluateGroupedSolution`**: alternativa
  mais limpa, adiada (mexe em legs, trace e inspetor).
- **Ponto de partida externo** continua sem projecao na malha (o roteador encaixa sozinho).
- **Relatorio "Copiar" do trecho** (`core/exportReport.ts`) nao ganhou a linha de caminhada.
- **Falhas anteriores a tarefa em `browser/LaboratoryPage.test.tsx`** (3 testes da TASK-BG-034 e
  TASK-RF-082): falham tambem isoladas e sem nenhuma mudanca deste ramo no codigo da pagina. Os
  testes clicam em "Salvar" e conferem o resultado na hora, mas o salvamento passa por
  `await saveScenario(...)` (IndexedDB) e termina depois da asercao (o log "Romaneio editado ativado"
  aparece apos a falha). No Windows passavam; aqui (Ubuntu, Node 26.10, npm 12) nao. Encaminhado a
  TASK-TEST-007 por decisao do mantenedor.
- **Caminhada sem tracado de rua no motor Valhalla** (relato do mantenedor na validacao, 03/10):
  com Valhalla os circuitos a pe saem em linha reta; com A* seguem as ruas. Anterior a esta tarefa:
  `ValhallaWalkingProvider` so baixa a matriz pedestre (distancia e tempo, que estao certos) e nunca
  preenche o `pathCache` de caminhada (`providers/valhallaProvider.ts`, declarado e lido, nunca
  escrito; so o provedor de veiculo tem `prepararRotas`). O tracado do veiculo e enriquecido depois
  por `/route` (`enrichAttemptWithValhallaRoutes`); a caminhada nunca ganhou o equivalente. Ficou
  mais visivel agora porque a ancora saiu do endereco e a reta passa a cruzar praca e quarteirao.
  `providers/` nao foi tocado neste ramo. Encaminhado a TASK-BG-036 (proxima tarefa, ramo proprio).
  Exigencia do mantenedor para ela: o calculo tem de ser funcional, nao so visual; cada card, o log
  e o dossie geral mostram a distancia a pe correta, coerente com o tracado desenhado.
- **Mudancas de outra sessao no mesmo diretorio**, fora desta tarefa e fora do commit dela:
  `__utilidades-back-office__/valhalla/preparar.mjs` (checagem de venv saudavel, 18:16) e remocao de
  `__utilidades-back-office__/AGENTS.md`.

## Testes de descoberta

- `grouping/preRouting.test.ts`: a ordem dos membros no circuito sai da insercao mais barata (B antes
  de A no quarteirao sintetico); o teste passou a comparar o conjunto, nao a ordem.
- `browser/components/LaboratoryMap.test.tsx > entrega individual desenha a parada do veiculo no fim
  do trecho e o acesso a pe ate o pino`: a primeira entrega so tem trecho de saida; a parada dela vem
  do inicio desse trecho.
- `browser/components/LegInspector.test.tsx > sem caminhada (veiculo no proprio endereco) nao exibe a
  linha`.

## Aprendizados

- No laboratorio, `roadProjection` igual ao pino significava "nao sei onde o carro para", e todo o
  resto (agrupamento, matriz, avaliador, mapa) confiava nele como se fosse a via. Campo com dois
  significados e a origem do bug; o passo de ancora fixa o significado antes da rodada.
- `prepareStopSequenceAdapter` e `preRouting` ja usavam `roadProjection` como ancora: corrigir a
  entrada bastou para o agrupamento, sem mudar codigo ali.
- Neste ambiente o `npm ci` precisa de `--allow-remote=root --allow-git=root` (npm 12) e o
  `mentor-agent` so instala por HTTPS sem chave SSH.

## Desfecho e Validacao Real

**Implementado e coberto por teste.** Os oito criterios tem teste nomeado; vermelho registrado pelo
gate antes da implementacao (`docs-mentor/.evidencias/logs/TASK-BG-035-testes-1791063856986.log`:
8 falhas novas esperadas, mais as 3 anteriores da `LaboratoryPage` e a do `verificar` pelos
marcadores da narrativa aberta). Depois da implementacao, os 34 arquivos de teste do laboratorio
tocados ou vizinhos (core, grouping, node, providers, worker, mapa, inspetor) passaram: 268 testes.

**Validacao manual (mantenedor, 03/10):** "Vizinho Mais Proximo sobre Paradas (v1)" no romaneio de
Ipanema, motores A* e Valhalla. As ancoras ficaram na via e no mesmo lugar nos dois motores: a #3 na
Visconde de Piraja, a #4 na esquina da Joana Angelica com a Barao da Torre; nenhuma dentro da praca.
Com o Valhalla os circuitos a pe sairam em linha reta (com A* seguem as ruas): lacuna anterior desta
tarefa, diagnosticada acima e encaminhada a TASK-BG-036.

**Armadilhas de ambiente desta sessao:** projeto em SSD NTFS (`ntfs3`) no Ubuntu; clone sem
`node_modules`, sem `.claude/skills` (gitignored, recriadas por `mentor gerar`) e sem
`core.hooksPath`; git sem `user.name`/`user.email` e sem credencial do GitHub; outra sessao mexendo no
Valhalla no mesmo diretorio durante a tarefa.

**Gates (no `.json` da tarefa):** a primeira bateria deu tipos, lint e build APROVADO e testes FALHOU
so pelas 3 falhas antigas de `browser/LaboratoryPage.test.tsx` (corrida entre o salvamento no IndexedDB
e a asercao; falhavam com a maquina carregada pela outra sessao montando o Valhalla). O fechamento foi
recusado por isso (registrado em `recusas.jsonl`). A tarefa foi pausada (commit `a2f0cac`), a
TASK-TEST-007 corrigiu os testes em ramo proprio a partir daqui e voltou por fast-forward, junto com a
remocao Light do `__utilidades-back-office__/AGENTS.md` pedida pelo mantenedor; ambos ficam fora do
escopo medido desta tarefa (janela da pausa). Retomada, a bateria completa passou: tipos, lint, testes
(suite inteira) e build APROVADO. A mudanca de outra sessao em `valhalla/preparar.mjs` foi descartada
com a concordancia do mantenedor.
