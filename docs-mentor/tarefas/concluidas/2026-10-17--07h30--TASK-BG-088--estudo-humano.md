# TASK-BG-088 · Malha viaria carregando com a Overpass instavel: Worker da Cloudflare com servidores Overpass escalonados, cache por consulta e log por servidor (objetivo atingido, mudanca fora do repositorio); e malha OSM local do municipio do Rio para o laboratorio (lab:malha-local, extrato Geofabrik com pyosmium)

<!-- mentor:plano:inicio -->

## Plano (16/10/26)

### Problema

O A* por tempo do laboratório precisa da malha viária e dos semáforos da área de cada romaneio. Hoje os dois vêm da Overpass, um serviço público com limite de uso, que já falhou e não está sob controle do projeto. Os romaneios validados até agora são de Ipanema, cuja malha já está no cache do navegador. Para validar a receita "Âncoras na Rota do Operador" em outras áreas do município do Rio, é preciso gerar a malha a partir de um extrato do OSM no disco, sem rede.

### Pedido original e solução sugerida

- **Pedido (16/10/26):** "bg-88, osm local, do município rio de janeiro no mínimo, não só ipanema"; "pra usar principalmente com motor A* tempo".
- **Título da tarefa:** converter um extrato do OSM guardado no HD (Geofabrik Sudeste ou recorte do Rio no BBBike) para `eu-roteirizo/routing-graph-snapshot/v1`, com ruas, mão, restrições de conversão e semáforos, carregável pelo laboratório.
- **Decisões do mantenedor (16/10/26):** leitor do PBF "pyosmium"; área "recorte por romaneio".

### Alternativas profissionais

| Prática | Pegaria o caso? | Custo |
|---|---|---|
| Overpass API em servidor próprio, respondendo às consultas que o laboratório já faz | Sim, sem mudar o laboratório | Servidor e banco de dezenas de GB para manter; desproporcional ao uso pessoal |
| Recorte por romaneio com pyosmium e o `buildGraph` do app (**escolhida**) | Sim: a mesma malha que a Overpass daria, sem rede | Um script Python, um comando Node e uma dependência já fixada no projeto |
| Malha do município inteiro num arquivo só | Sim, mas pesada | Centenas de MB; `matchToGraph` copia a malha inteira a cada parada ligada. Recusada pelo mantenedor |
| Leitor de PBF em JavaScript (pacote npm) | Sim | Pacotes sem manutenção e leitura do arquivo inteiro na memória. Recusado pelo mantenedor |

### Problema canônico

Extração offline da rede viária do OSM por área de interesse, com a mesma semântica da Overpass API (vias por classe `highway`, relações `type=restriction` e nós de semáforo).

### Estado da arte e custo de oportunidade

| Implementação | Licença | Por que não adotar sozinha | O que restaria construir |
|---|---|---|---|
| pyosmium (libosmium) | BSD-2-Clause (libosmium: BSL-1.0) | **Adotada** como leitor | Traduzir o recorte para os elementos que o `buildGraph` espera, juntar os semáforos e gravar no formato da BG-089 |
| osmium-tool (`osmium extract`) | GPL-3.0 | Programa de sistema (instalação fora do projeto); corta a área, mas não monta a malha | O mesmo que acima, mais ler o recorte |
| Overpass API própria | AGPL-3.0 | Servidor e banco para manter | Nada no laboratório, tudo na infraestrutura |
| osm2pgsql + PostGIS | GPL-2.0-or-later | Banco de dados para manter | Consulta e exportação para o formato da malha |

- **Custo:** nenhuma licença paga. pyosmium vai para o ambiente Python dos testes e do CI. Nenhum servidor.
- **Semanas economizadas (estimativa):** 1 a 2 semanas de um leitor de PBF próprio (blocos comprimidos, nós densos, relações) e os dias de infraestrutura de uma Overpass própria.

### Discordância

- **O que eu faria diferente:** nada a objetar; as duas escolhas do mantenedor coincidem com a minha recomendação.
- **O que me preocupa:**
  - O recorte BBBike pode não cobrir a zona oeste inteira.
  - A malha local fica com a data do extrato (03/10), não a da Overpass do dia.
  - O pyosmium pode não ter pacote pronto para o Python 3.14 do CI.
- **O que existe pronto que faz 80% disso:** `buildGraph` do app, o formato e o leitor da BG-089, o cache por área da BG-090 e o recorte do Rio já baixado pelo setup do Valhalla.

### Decisões de arquitetura

- **Mesma semântica da Overpass:** o script devolve os mesmos elementos que a Overpass entrega ao laboratório, e a malha sai do mesmo `buildGraph`. A malha local e a da Overpass só diferem pela data dos dados.
- **Recorte por romaneio:** a área é a dos pontos do romaneio com a margem de 600 m que a `LaboratoryPage` usa ao baixar da Overpass.
- **Python só lê o PBF:** a montagem da malha fica no TypeScript, onde já estão as regras.
- **Semáforos dentro do arquivo:** no perfil (`profile.trafficSignals`), que o laboratório já guarda ao carregar (BG-089). O CLI passa a lê-los também.

### Mudanças por arquivo

- **[NEW] `__utilidades-back-office__/routing-lab/node/osmExtract.py`:** com pyosmium, lê o `.osm.pbf` e, para uma área (sul, oeste, norte, leste) e uma lista de classes `highway`, escreve em JSON:
  - as vias navegáveis com ao menos um nó na área, com `nodes`, `geometry` e `tags`, como o `out geom` da Overpass;
  - as relações `type=restriction` com ao menos uma via membro dessas, como o `rel(bw.roads)`;
  - os ids dos nós da área com `highway=traffic_signals` ou `crossing=traffic_signals`;
  - a área e o sha256 do arquivo lido.
- **[NEW] `__utilidades-back-office__/routing-lab/node/localGraph.ts`:** comando `lab:malha-local`. Lê o romaneio (`.xlsx` por `parseRawSpreadsheet`, `.json` por `parseScenarioJson`) ou `--bbox`, calcula a área com `bboxFromPoints(pontos, 600)`, roda o script com `ROUTING_LAB_PYTHON` (ou `--python`), monta a malha com `buildGraph` e grava com `toGraphSnapshot`. A função pura `snapshotFromExtract(extrato)` fica separada para teste.
- **[NEW] `__utilidades-back-office__/routing-lab/node/localGraph.test.ts`:**
  - os elementos de exemplo viram a malha certa (mão única, restrição, semáforo);
  - o arquivo gravado abre no leitor do laboratório (`parseGraphSnapshot`) com a mesma impressão digital;
  - integração do script Python no extrato mínimo.
- **[NEW] `__utilidades-back-office__/routing-lab/node/__fixtures__/extrato-minimo.osm`:** extrato OSM em XML (o pyosmium lê XML e PBF) com poucas vias, uma mão única, uma restrição de conversão, um semáforo e uma via fora da área.
- **[MODIFY] `__utilidades-back-office__/routing-lab/node/run.ts`:** com `--road-graph` de um arquivo que traz `profile.trafficSignals`, usa esses semáforos e não chama a Overpass.
- **[MODIFY] `src/utils/routing/osm.ts`:** exporta `NAVIGABLE_HIGHWAYS`, para o conversor usar a mesma lista da consulta da Overpass. Só exportação; o app não muda.
- **[MODIFY] `__utilidades-back-office__/routing-lab/requirements-ortools.txt`:** `osmium==4.3.1`, a mesma versão que `valhalla/preparar.mjs` já fixa, para o CI rodar a integração.
- **[MODIFY] `package.json`:** script `lab:malha-local`.
- **[MODIFY] `__utilidades-back-office__/routing-lab/README.md`:** seção "Malha local a partir de um extrato do OSM".

### Contratos

- **Comando:**

  ```bash
  npm run lab:malha-local -- --pbf <extrato.osm.pbf> (--romaneio <arquivo.xlsx|.json> | --bbox sul,oeste,norte,leste) [--margem 600] --saida <malha.json> [--python <exe>]
  ```

  Termina com código 0 e o resumo (nós, arestas, restrições, semáforos, área). Código 2 para entrada inválida ou área fora do extrato. Python ausente, sem pyosmium ou com falha faz o comando falhar com diagnóstico: não grava malha parcial.
- **Saída do script (stdout, JSON):**

  ```json
  { "source": { "file": "...", "sha256": "...", "bbox": [s, w, n, e] }, "elements": [...], "trafficSignals": [...] }
  ```

  `elements` segue o formato da Overpass que o `buildGraph` já lê.
- **Arquivo da malha:** `eu-roteirizo/routing-graph-snapshot/v1` sem campo novo:
  - `profile.routingEngine` é `local-time`;
  - `profile.trafficSignals` é `{ source: "osm-local:<arquivo>@<sha256 curto>", ids }`.

### Critérios de aceite

1. Com o extrato do Rio, o comando gera a malha da área de um romaneio sem acessar a Overpass, com vias, mão única, restrições e semáforos. Teste: `localGraph.test.ts` (integração no extrato mínimo) e rodada real.
2. A malha usa as mesmas regras da Overpass: mesma lista de vias, mesmo `buildGraph` e as restrições das vias da área. Teste: `localGraph.test.ts`.
3. O arquivo abre no laboratório por "Carregar malha de arquivo" e roda o A* por tempo com os semáforos do arquivo, e o CLI com `--road-graph` também usa esses semáforos. Teste: `localGraph.test.ts` (leitor do laboratório) e validação manual.
4. O extrato cobre o município do Rio inteiro. Conferido no cabeçalho do PBF no início da execução; se não cobrir, paro e pergunto.
5. Os gates tipos, lint, testes e build passam. Teste: `node mentor.mjs task gates TASK-BG-088`.

### Plano de verificação

1. Instalar `osmium==4.3.1` no `.venv-ortools` e conferir a área do cabeçalho de `valhalla/.local/rio.osm.pbf` contra o município, cuja caixa vai de cerca de -23,08 a -22,75 de latitude e de -43,80 a -43,10 de longitude.
2. Rodar os testes novos com e sem pyosmium. Sem ele, a integração falha com diagnóstico, nunca passa em silêncio.
3. Gerar a malha de um romaneio de Ipanema e comparar com a do cache do navegador (nós, arestas, restrições). Diferenças só por data dos dados ou borda.
4. Gerar a malha de 2 ou 3 romaneios fora de Ipanema, rodar o CLI com `--motor local-time` e conferir no diário que não houve chamada à Overpass.
5. Gates com o Node 25 e `ROUTING_LAB_PYTHON`.

### Impacto

O laboratório ganha um comando novo, e o `run.ts` passa a ler os semáforos do arquivo. No app, só a exportação de uma constante. O cálculo de rotas, os motores e o laboratório no navegador não mudam.

### Riscos

- Extrato BBBike sem a zona oeste inteira: conferido antes de tudo.
- Via que cruza a borda da área sem nó dentro dela fica de fora, como pode acontecer na Overpass; a margem de 600 m cobre na prática.
- pyosmium sem pacote para o Python 3.14 do CI: se faltar, o teste de integração fica só local, e eu aviso antes de fechar.
- Malha com a data do extrato: o sha256 e a data vão no arquivo.

### Dependências novas

- `osmium==4.3.1` (pyosmium, Python, BSD-2-Clause), a mesma versão já fixada em `valhalla/preparar.mjs`. Instalação com `pip install` no `.venv-ortools`, que baixa o pacote do PyPI.

### Proporcionalidade

Pediram malha OSM local do município para o A* por tempo. Proponho um conversor (script Python e comando Node) que gera a malha da área de cada romaneio no formato que o laboratório já carrega, reaproveitando `buildGraph`, o formato da BG-089 e o extrato já baixado. O tamanho é o do pedido: sem servidor e sem mudar o cálculo.

### Decisões aplicáveis (ADRs)

- **ADR-012:** 9 arquivos editados = G, sem divisão obrigatória.
- **ADR-013:** testes sem rede. O extrato mínimo fica em fixture e a Overpass não é chamada.

### Reuso

- **Existentes:**
  - `buildGraph` e `NAVIGABLE_HIGHWAYS` (`src/utils/routing/graph.ts`, `osm.ts`);
  - `bboxFromPoints`;
  - `toGraphSnapshot` e `parseGraphSnapshot` (`browser/graphSnapshot.ts`, BG-089);
  - `parseRawSpreadsheet` e `parseScenarioJson` (`browser/scenarioImport.ts`);
  - `loadRoadGraphFromJson` (`node/snapshotAdapter.ts`);
  - o recorte `rio.osm.pbf` do setup do Valhalla.
- **Novos:** `osmExtract.py` e `localGraph.ts`, porque o projeto não tem leitor de PBF.

### Habilidades de execução

- `roteirizacao-geoespacial`: dados OSM, malha e restrições de conversão.
- `solvers-de-roteirizacao`: motor A* por tempo e semáforos da bancada.
- `test-design`: fixture mínima e teste de integração.

### Avaliação

| | Planejamento | Execução |
|---|---|---|
| Tamanho | M | G (9 arquivos) |
| Complexidade | Moderada | Moderada |
| Dimensão dominante | incerteza | incerteza (cobertura do extrato, pacote do CI) |
| Perfil e effort | geral, médio | geral, médio |

<!-- mentor:plano:fim -->

## Replanejamento (17/10/26) — não executado

> Não executado: depois de a malha voltar a carregar pelo Worker (seção "Desfecho final"), o mantenedor pediu para encerrar a tarefa como concluída, registrando a mudança de método. O texto abaixo fica como estudo do caminho que seria seguido.

### Problema

O conversor da primeira parte gera a malha certa, mas só pelo terminal: o mantenedor tem de rodar um comando com caminhos de worktree, abrir o romaneio e carregar o arquivo à mão. Ao simplesmente abrir um romaneio, o laboratório continua tentando a Overpass e, com ela fora do ar (como em 17/10/26), não carrega a malha. O pedido real é que a malha carregue sozinha a partir do extrato local.

### Pedido original e solução sugerida

- **Pedido (17/10/26):** "a tarefa é pra carregar malha localmente, não é?"; "nem pra fazer o botão gerar o arquivo no terminal"; "os testes têm que ser práticos, eu teria que ter trabalho só pra descobrir o comando toda vez pq está sempre numa worktree diferente".
- **Solução sugerida por mim e aceita para planejar:** a ponte pelo próprio servidor do `dev:lab`, carregamento automático e botão "Gerar malha local".

### Alternativas profissionais

| Prática | Pegaria o caso? | Custo |
|---|---|---|
| Endereço interno no servidor do Vite do `dev:lab` que chama o `osmExtract.py` (**escolhida**) | Sim: abrir o romaneio carrega sozinho, sem processo novo | Um plugin do Vite só em desenvolvimento; não existe no build de produção |
| Serviço próprio à parte (como o `valhalla/servir.mjs`) | Sim | Mais um processo para lembrar de subir e manter no ar |
| Malha do município inteiro como arquivo estático lido pela tela | Sim, sem Python em execução | Centenas de MB no navegador e cópia da malha a cada parada; recusada antes pelo mantenedor |
| Ladrilhos pré-gerados por bairro, juntados na tela | Sim | Junção de malhas na borda dos ladrilhos e regeneração de todos a cada extrato; mais complexo que o pedido |

### Problema canônico

Fonte de dados local com fallback ordenado (cache, local, remoto) para a malha viária; extração por área de interesse sob demanda.

### Estado da arte e custo de oportunidade

| Implementação | Licença | Por que não adotar | O que restaria construir |
|---|---|---|---|
| Overpass API própria | AGPL-3.0 | Servidor e banco de dezenas de GB | Nada na tela; tudo na infraestrutura |
| Martin / tileserver com ladrilhos vetoriais | MIT / BSD | Servem desenho de mapa, não a malha dirigida com restrições | Converter ladrilho em malha de roteamento |
| pyosmium sob demanda pelo servidor do `dev:lab` (**adotada**) | BSD-2-Clause | Adotada | O plugin, a ordem de busca na tela e o comando de preparação |

Sem licença paga e sem servidor novo. A primeira parte da tarefa já fez a leitura do extrato; estimo de 1 a 2 semanas economizadas em relação a uma Overpass própria.

### Discordância

- **O que eu faria diferente:** nada a objetar. A falha foi minha, por não ter confirmado no primeiro planejamento o que "carregável pelo laboratório" queria dizer.
- **O que me preocupa:**
  - Cada malha local leva cerca de 6 s, e a tela mostra "Gerando malha local…" nesse tempo.
  - A ponte só existe no `dev:lab`. No build de produção, a tela cai na Overpass, como hoje.
- **O que existe pronto que faz 80% disso:** o `osmExtract.py`, o `localGraph.ts`, o recorte do município, o cache por área (BG-090) e a gravação dos semáforos (BG-089).

### Decisões de arquitetura

- **Ordem ao abrir um romaneio:** cache do navegador, depois malha local e só então Overpass. A malha local entra no cache com os semáforos, então o mesmo romaneio volta do cache na próxima vez.
- **Ponte só no modo laboratório do servidor de desenvolvimento:** o app e o build não mudam.
- **Extrato e Python achados pela pasta principal do repositório** (`git rev-parse --git-common-dir`). Prepara-se uma vez, e qualquer worktree usa o mesmo. `ROUTING_LAB_OSM_EXTRACT` e `ROUTING_LAB_PYTHON` mudam isso quando preciso.
- **Falha que fala:** sem extrato, sem Python ou com a área fora do recorte, a tela diz o motivo e segue para a Overpass.

### Mudanças por arquivo

- **[MODIFY] `__utilidades-back-office__/routing-lab/node/localGraph.ts`:** expõe a geração (área → arquivo da malha) para o servidor e a resolução do extrato e do Python pela pasta principal.
- **[NEW] `__utilidades-back-office__/routing-lab/node/localGraphDevServer.ts`:** plugin do Vite só no modo laboratório, com dois endereços:
  - `GET /__lab/malha-local/estado`: extrato e Python prontos? Se não, o que falta;
  - `GET /__lab/malha-local?bbox=sul,oeste,norte,leste`: o arquivo da malha (`routing-graph-snapshot/v1`) com os semáforos, ou o erro com o motivo.
- **[NEW] `__utilidades-back-office__/routing-lab/node/localGraphDevServer.test.ts`:** estado sem extrato e sem Python; área válida com extrator falso; área fora do extrato; bbox inválido.
- **[NEW] `__utilidades-back-office__/routing-lab/node/prepareLocalGraph.ts`:** comando `npm run lab:malha-preparar`, rodado uma vez na pasta principal. Cria `valhalla/.local/venv-malha` com o pyosmium, baixa o extrato da Geofabrik (MD5 conferido) se faltar e recorta o município se faltar. Não refaz o que já está pronto.
- **[MODIFY] `vite.config.ts`:** registra o plugin só no modo laboratório.
- **[MODIFY] `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`:**
  - ordem cache → local → Overpass em `loadGraphForScenario`;
  - grava a malha local no cache e os semáforos no armazenamento do laboratório;
  - ação do botão "Gerar malha local";
  - texto da origem da malha ("Malha local do extrato (N nós; S semáforos)") e, quando a local falha, o motivo.
- **[MODIFY] `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx`:** malha local antes da Overpass; Overpass quando a local não está pronta; motivo na tela.
- **[MODIFY] `__utilidades-back-office__/routing-lab/browser/components/RunControls.tsx`:** botão "Gerar malha local", ao lado de "Salvar malha" e "Carregar malha".
- **[MODIFY] `__utilidades-back-office__/routing-lab/browser/components/RunControls.test.tsx`:** o botão aparece e chama a ação.
- **[MODIFY] `package.json`:** script `lab:malha-preparar`.
- **[MODIFY] `__utilidades-back-office__/routing-lab/README.md`:** a seção 2.7 passa a começar por "rode uma vez `npm run lab:malha-preparar`; depois, abrir um romaneio já carrega a malha local".

### Contratos

- **`GET /__lab/malha-local/estado`:** responde `{ pronto, extrato: { caminho, area, sha256 } | null, python: caminho | null, falta: string[] }`.
- **`GET /__lab/malha-local?bbox=s,w,n,e`:** devolve 200 com o arquivo da malha. Devolve 400 para bbox inválido, 409 para área fora do extrato e 503 quando a preparação não foi feita, sempre com `{ erro }` explicando.
- **Tela:** `loadGraphForScenario` tenta o cache, depois a malha local (só se `estado.pronto`) e por fim a Overpass. A mensagem de origem diz qual delas foi usada.
- **Comando de preparação:**

  ```bash
  npm run lab:malha-preparar [-- --atualizar]
  ```

  Termina com código 0 quando está pronto. Com `--atualizar`, baixa o extrato de novo e refaz o recorte.

### Critérios de aceite

(acrescentam-se aos 5 do plano de 16/10)

6. Ao abrir um romaneio sem malha em cache, a malha vem do extrato local sem acessar a Overpass, com os semáforos, e a tela diz "malha local". Teste: `LaboratoryPage.test.tsx` e validação manual.
7. Sem extrato ou sem Python preparado, o laboratório segue para a Overpass e diz por que a malha local não veio. Teste: `LaboratoryPage.test.tsx` e `localGraphDevServer.test.ts`.
8. O botão "Gerar malha local" gera de novo a malha da área do romaneio aberto. Teste: `RunControls.test.tsx` e validação manual.
9. `npm run lab:malha-preparar`, rodado uma vez na pasta principal, deixa tudo pronto, e qualquer worktree usa o mesmo extrato e o mesmo Python. Teste: `localGraphDevServer.test.ts` (resolução) e execução real.

### Plano de verificação

1. Rodar `npm run lab:malha-preparar` na pasta principal. Ele cria o `venv-malha` e reaproveita o extrato e o recorte já feitos (nada é baixado de novo).
2. Rodar os testes novos e ajustados, depois os gates com o Node 25 e `ROUTING_LAB_PYTHON`.
3. Subir eu mesmo o laboratório do worktree e passar o endereço. Você abre um romaneio fora de Ipanema (15-05-2026, Botafogo) e vê "Malha local do extrato" sem internet, depois clica em "Gerar malha local".
4. Com a preparação desfeita por variável de ambiente, ver a tela cair na Overpass com o motivo.

### Impacto

- **Laboratório:** muda só no modo de desenvolvimento (plugin, ordem de busca e botão).
- **App e build de produção:** não mudam.
- **Cálculo de rotas e motores:** não mudam.

### Riscos

- Cerca de 6 s por malha local (mais rápido na segunda vez, que vem do cache).
- O `venv-malha` e o extrato ficam em `valhalla/.local` da pasta principal. Se essa pasta for apagada, basta rodar `lab:malha-preparar` de novo.
- O endereço só existe no `dev:lab`. Se alguém abrir o build de produção, a tela usa a Overpass.

### Dependências novas

Nenhuma além do `osmium==4.3.1` do plano de 16/10. O `venv-malha` instala a mesma versão.

### Proporcionalidade

O pedido real é a malha carregar sozinha ao abrir o romaneio, com teste prático. Proponho a ponte pelo servidor que já roda o laboratório, um botão e um comando único de preparação. Não há processo novo, e o resto do trabalho já está feito.

### Decisões aplicáveis (ADRs)

- **ADR-012:** com o replanejamento, são 18 arquivos mantidos (XG). A tarefa continua uma só porque a validação é conjunta: o conversor sozinho não serve ao mantenedor, e a entrega só é validada com a malha carregando na tela.
- **ADR-013:** testes sem rede, com o extrato mínimo e um extrator falso no servidor.

### Reuso

- **Existentes:**
  - `osmExtract.py`, `localGraph.ts` e o recorte `rio-municipio.osm.pbf`;
  - `parseGraphSnapshot`, `putStoredTrafficSignals` e `putCachedGraph` (BG-089 e BG-090);
  - `loadGraphForScenario` e `handleLoadRoadGraphFile` da `LaboratoryPage`;
  - o modo laboratório do `vite.config.ts`.
- **Novos:** o plugin, o comando de preparação e o botão. Não havia ponte entre a tela e o extrato.

### Habilidades de execução

- `ui-design`: estados do carregamento e da falha na tela.
- `roteirizacao-geoespacial`: área, cache e malha.
- `test-design`: extrator falso, ordem de busca e estados.

### Avaliação

| | Planejamento | Execução |
|---|---|---|
| Tamanho | M | XG (18 arquivos, validação conjunta) |
| Complexidade | Moderada | Moderada |
| Dimensão dominante | acoplamento | acoplamento (Python, servidor do Vite, tela, cache e worktrees) |
| Perfil e effort | geral, médio | geral, médio |

### Validação manual (prática)

Eu subo o laboratório e passo o endereço. Você abre um romaneio e vê a malha carregar, sem comandos e sem caminhos de worktree.

## Desfecho final (17/10/26): objetivo atingido pelo Worker da Cloudflare

**Título original da tarefa:** "Laboratório: malha OSM local só para os testes, sem Overpass: converter um extrato do OSM guardado no HD (Geofabrik região Sudeste ou recorte do Rio no BBBike) para o formato eu-roteirizo/routing-graph-snapshot/v1 com ruas, mão, restrições de conversão e semáforos, carregável pelo laboratório (TASK-BG-084), para validar a receita Âncoras na Rota do Operador nos romaneios reais de outras áreas além de Ipanema".

**Mudança de método.** O objetivo era a malha viária carregar no laboratório. A causa de não carregar era a Overpass pública, medida em 17/10/26:

| Servidor | Resposta |
|---|---|
| `overpass-api.de` | erro 502 (depois 521: origem fora do ar) |
| `lz4.overpass-api.de` | erro 502 |
| `z.overpass-api.de` | respondeu, mas levou 31 s para um quarteirão |
| `kumi.systems` e `private.coffee` | erro 500 |
| `maps.mail.ru` | respondeu em 16 s |

Havia também um defeito no Worker do projeto (`1-teste-prototipo.thiagorod-dev.workers.dev`, que atende o app e o laboratório). Ele tentava os servidores em fila, 25 s cada, enquanto o app desiste em 30 s: quando o primeiro travava, as reservas nunca eram usadas.

**O que foi feito no Worker** (fora do repositório; publicado pelo mantenedor, versão `2d8af7d5`):
- **Pedidos escalonados (hedged requests):** começa no servidor principal e aciona o próximo a cada 3 s sem resposta, ou na hora quando um falha. O primeiro que acerta vence e os outros são cancelados.
- **Servidores de donos diferentes:** `overpass-api.de`, `maps.mail.ru`, `z.overpass-api.de`, `overpass.private.coffee` e `overpass.kumi.systems`.
- **Prazo total de 27 s,** abaixo dos 30 s do app.
- **Resposta "200 com erro" recusada:** quando a Overpass devolve status 200 com aviso de tempo esgotado, a resposta não vence a disputa nem vai para o cache.
- **Cache da Cloudflare por hash da consulta:** a resposta vale fresca por 7 dias e serve de reserva por até 30 dias quando todos os servidores falham.
- **Cabeçalhos `X-Overpass-Upstream` e `X-Overpass-Cache`,** visíveis na aba Rede do navegador.
- **Uma linha `overpass` por pedido no Workers Logs,** com o resultado de cada servidor.

**Validação do mantenedor (17/10/26):**
- O romaneio 18-06-2026 carregou na primeira tentativa: `fetchRoadGraph: nós=2596, arestas=4171, tentativas=1`, com `x-overpass-upstream: maps.mail.ru` e `x-overpass-cache: MISS`.
- O Workers Logs registrou `overpass-api.de: http-521 (355 ms)`, `maps.mail.ru: ok (18218 ms)`, `z.overpass-api.de: cancelado (outro venceu)`, `private.coffee: http-500` e `kumi.systems: http-500`, num total de 18,6 s.
- Outro pedido veio do cache (`resultado: cache`, servido antes pelo `kumi.systems`, de 6 min antes).

**Limite conhecido:** o `maps.mail.ru` leva cerca de 18 s; uma área grande pode passar do prazo de 27 s na primeira abertura, e as seguintes vêm do cache.

**Entrega complementar no repositório:** o conversor local (`lab:malha-local`, pyosmium, recorte do município do Rio com Niterói) gera a malha sem Overpass para o CLI e para "Carregar malha de arquivo", conforme o plano de 16/10. O carregamento automático na tela, do replanejamento, não foi feito. O código do Worker não está no repositório; a versão publicada é a `2d8af7d5`, e a descrição acima registra o que ela faz.

## Decisoes tomadas
- **Extrato da Geofabrik (Sudeste), não o BBBike:** o cabeçalho do `rio.osm.pbf` do BBBike vai de -23,08 a -22,58 de latitude e de -43,58 a -42,92 de longitude, e o município vai até cerca de -43,80. Ficavam de fora Santa Cruz, Sepetiba, Guaratiba, Paciência e parte de Campo Grande. O mantenedor aprovou baixar o `sudeste-latest.osm.pbf` (862 MB, 16/10/26, MD5 conferido) para `valhalla/.local/`, fora do git.
- **Recorte do município uma vez:** `osmExtract.py recortar` gera `valhalla/.local/rio-municipio.osm.pbf` (caixa -23,12,-43,82,-22,72,-42,95: município com folga e Niterói), com as vias, suas restrições e os semáforos. Cada romaneio lê esse arquivo menor em vez dos 862 MB.
- **Recorte sem índice de posições:** com 4 GB livres, a leitura do arquivo grande separa primeiro os nós da área (`IdSet`) e depois grava as vias que tocam esses nós; o `BackReferenceWriter` completa os nós. Consequência aceita: uma via que só atravessa a borda da caixa do município sem nó dentro fica fora do recorte; a caixa tem folga.
- **Extração por romaneio com a semântica da Overpass:** via escolhida se algum nó está na área ou se algum trecho a atravessa (Liang-Barsky), como o `way(bbox)` da Overpass; nó sem posição perto da borda do extrato corta a via em pedaços, em vez de ligar nós distantes.
- **CLI:** `--road-graph` com semáforos no arquivo usa esses semáforos, sem Overpass.
- **pyosmium no CI:** `osmium==4.3.1` tem pacote pronto para o Python 3.14 (`cp314`); entrou em `requirements-ortools.txt` com as dependências transitivas fixadas (`requests` e as quatro dele).

## O que nao foi feito, e por que
- A tela do laboratório não ganhou botão para gerar a malha: o comando roda no terminal e a tela carrega o arquivo por "Carregar malha de arquivo" (BG-089).
- Atualizar o extrato é manual (baixar de novo e recortar); fica no README.

## Testes de descoberta
- Via que atravessa a área sem nó dentro dela (via 60 do extrato mínimo): a extração por romaneio a inclui, como a Overpass.
- Semáforo de travessia (`crossing=traffic_signals`) numa calçada: entra nos semáforos, como na consulta da Overpass, embora a calçada não entre na malha.

## Aprendizados
- O recorte BBBike do Rio, usado pelo Valhalla, não cobre a zona oeste do município.
- Para outra área, o comando recusa área fora do extrato (código 2) em vez de gravar malha cortada.

## Roteiro Sugerido de Validacao Manual (Usuario)
**Pronto para testar (sugestão, sem bloqueio):**
1. Gere a malha de um romaneio fora de Ipanema: `npm run lab:malha-local -- --pbf __utilidades-back-office__/valhalla/.local/rio-municipio.osm.pbf --romaneio <romaneio.xlsx> --saida malha.json`.
2. No laboratório, importe o mesmo romaneio, use "Carregar malha de arquivo" com o `malha.json` e escolha o motor "A* por tempo".
3. Rode "Âncoras na Rota do Operador": a rodada não deve tentar a Overpass, e o card deve mostrar semáforos e conversões.
4. Pontos de atenção: a malha tem a data do extrato (16/10/26); romaneio fora do recorte é recusado pelo comando.

## Desfecho e Validacao Real
Validação manual: sugerida acima.

Plano de verificação executado (17/10/26):
1. **Extrato:** o BBBike (`rio.osm.pbf`) não cobria a zona oeste (-43,58 de longitude). Com aprovação, baixado o `sudeste-latest.osm.pbf` da Geofabrik (862 MB, de 16/10, MD5 conferido). Recorte do município (`-23,12,-43,82,-22,72,-42,95`): 14 min 46 s, pico de 3,4 GB, 10,9 MB, com 164.523 vias, 2.299 restrições e 7.935 semáforos.
2. **Testes:** 6 em `localGraph.test.ts`, 4 deles de integração com o pyosmium no extrato mínimo (inclusive o recorte e a recusa de área fora dele). Sem o pyosmium, a integração falha com `ModuleNotFoundError`, nunca em silêncio.
3. **Fidelidade:** a Overpass caiu na hora da comparação (erro 500 e depois três tempos esgotados de 30 s). Mas a malha local do teste A (Ipanema) deu **855 nós**, o mesmo número da malha da Overpass no cache da bancada (print do mantenedor de 16/10).
4. **Romaneios reais, cerca de 6 s cada:** teste A (855 nós), teste 2 (769), 03-09-2026 (2.295), 16-09-2026 (1.882), 15-05-2026 em Botafogo (3.376), 01-12-2025 em Leblon/Gávea (2.965). Zona oeste: Santa Cruz (4.719 nós, 96 semáforos) e Sepetiba (2.201). Área fora do recorte recusada com código 2.
5. **CLI sem rede:** `lab:run --motor local-time` no romaneio 15-05-2026 (60 entregas), com o `fetch` bloqueado, completou em 26 s com "Âncoras na Rota do Operador" e "Vizinho"; o motor registrou `signals=150`, os do arquivo.
6. Gates (`task gates` com o Node 25.9.0, o do CI, e `ROUTING_LAB_PYTHON` com OR-Tools e pyosmium): tipos, lint, testes e build aprovados.

**Armadilhas de ambiente:**
- O recorte do Sudeste usou 3,4 GB de 4 GB livres; está no README.
- O `BackReferenceWriter` do pyosmium não grava a área no cabeçalho: sem o `.area.json`, a trava de área fora do extrato ficaria desligada no arquivo do município.
- A Overpass falhou justamente durante a validação, o motivo desta tarefa.

**Varredura do §6 do núcleo:** nada encontrado. O extrato e as malhas têm só dados públicos do OSM; a única chamada de rede foi a consulta de comparação à Overpass, com a caixa da área.

```json mentor:memoria
{
  "resultado": "Objetivo atingido pelo Worker da Cloudflare (servidores Overpass escalonados, cache por consulta, log por servidor; validado pelo mantenedor em 17/10/26). Alem disso, o comando lab:malha-local gera, a partir de um extrato do OSM no disco (pyosmium), a malha da area de um romaneio no formato routing-graph-snapshot/v1 com os semaforos do A* por tempo, sem Overpass, com o buildGraph do app; recorte do municipio do Rio (com Niteroi) feito do extrato Geofabrik Sudeste; o CLI usa os semaforos do arquivo.",
  "aprendizados": [
    "O recorte BBBike do Rio usado pelo Valhalla para em -43,58 de longitude: nao cobre Santa Cruz, Sepetiba, Guaratiba e Paciencia.",
    "Recortar o Sudeste (862 MB) sem indice de posicoes leva cerca de 15 min e 3,4 GB de pico; a malha por romaneio sobre o recorte leva cerca de 6 s.",
    "O BackReferenceWriter do pyosmium nao grava a area no cabecalho: a area do recorte vai em <arquivo>.area.json.",
    "Malha local do teste A deu 855 nos, o mesmo da Overpass no cache da bancada.",
    "O Worker antigo tentava os servidores Overpass em fila (25 s cada) e o app desiste em 30 s: as reservas nunca eram usadas; lz4 e z sao maquinas do proprio overpass-api.de."
  ],
  "limites_conhecidos": [
    "A malha tem a data do extrato; atualizar e baixar e recortar de novo.",
    "Via que so atravessa a borda da caixa do municipio, sem no dentro, fica fora do recorte.",
    "Comparacao aresta a aresta com a Overpass nao foi feita: a Overpass estava fora do ar.",
    "O codigo do Worker nao esta no repositorio (publicado no painel da Cloudflare, versao 2d8af7d5).",
    "Carregamento automatico da malha local na tela nao foi feito (replanejamento nao executado)."
  ]
}
```
