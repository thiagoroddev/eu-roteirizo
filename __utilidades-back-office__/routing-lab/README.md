# Laboratório de Roteirização (`routing-lab`)

O **Laboratório de Roteirização** é um ambiente isolado de bancada experimental e pesquisa algorítmica para o sistema *Eu Roteirizo*. Ele permite executar e comparar estratégias sobre matrizes viárias dirigidas (OpenStreetMap e sintética). Os provedores locais reutilizam o roteamento de `src/`; os novos oráculos offline não chamam sua busca ou seus validadores.

---

## Estado atual da iniciativa TASK-BG-075 · 11/10/2026

A geração compartilhada e a auditoria offline estão registradas nas fatias concluídas. C1, C2a, C2b no CLI e as correções D também estão concluídas, conforme TASK-RF-094 a TASK-RF-100 e TASK-BG-076 a TASK-BG-080. C2b cobre diário incremental, eventos de matriz e captura HTTP no CLI; a captura no worker/UI continua fora desse escopo. E1/TASK-TEST-008 concluiu campanhas offline de pacotes, rota e matriz; E2/TASK-TEST-009 concluiu campanhas de legalidade topológica; E3/TASK-TEST-010 concluiu a campanha de identidade tipada dos nós, com seed, redução, replay, oráculo independente e correção localizada da colisão entre IDs numéricos/textuais. F1/TASK-TEST-011 concluiu a campanha automatizada de baselines em duas coortes de 30 repetições, sem falhas e com fingerprints estáveis. O controle RF-095 (3 endereços/5 pacotes) foi normal; a fixture sintética de oito entregas permanece inconclusiva para os três baselines locais individuais, por gaps de qualidade frente ao oráculo, sem violação contratual demonstrada. A tarefa aguarda validação final do Mentor. F permanece aberta sem baseline humano histórico, validação de campo ou medição de memória.

Rua normalizada + número identifica um ponto canônico. Vários pacotes podem continuar agrupados nesse marcador; a campanha mede conservação das ocorrências de pacotes, não igualdade entre pacotes e pontos.

---

## 1. Princípios Arquiteturais

1. **Isolamento Completo**: O routing-lab executa campanhas e oráculos em fixtures sintéticas sem adaptar o motor para acomodá-lo. A E3 encontrou uma colisão real no contrato de identidade de nós do A* e motivou uma correção localizada em `src/utils/routing/aStar.ts`.
2. **Matriz Viária Dirigida Compartilhada**: A malha viária e a matriz de distâncias/tempos dirigida são pré-calculadas uma única vez por rodada, garantindo comparação isonômica entre todas as receitas.
3. **Avaliação por Fórmulas**: O avaliador recalcula métricas a partir da sequência. Esse recálculo sozinho não comprova integridade; o auditor independente confere os escopos declarados abaixo.
4. **Reproduzibilidade e Integridade Criptográfica**: Cada rodada gera um manifesto canônico com assinaturas SHA-256 estáveis do cenário, malha viária, endpoints e fórmulas.
5. **Trilha de Decisão**: As receitas instrumentadas registram candidatos e decisões para inspeção. A cobertura varia por receita; ter logs não equivale a comprovar correção.

---

## 2. Como Usar

### 2.1. Bancada Visual no Navegador
Para abrir a interface gráfica do laboratório com mapa interativo Leaflet, controles de extremos, catálogo de receitas e navegador passo a passo:

```bash
npm run dev:lab
```
Acesse a aba **Laboratório** no menu superior da aplicação.

### 2.2. Execução Automatizada via Linha de Comando (CLI)
Para rodar benchmarks determinísticos via Node.js:

```bash
# Executa cenário padrão com receitas e fórmula canônicas
npm run lab:run

# Executa cenário específico exportado
npm run lab:run -- --scenario caminho/para/cenario.json --formula preset-vehicle-distance
```
Os manifestos e relatórios de auditoria são gerados em `.mentor-saidas/routing-lab/<runId>/`.

### 2.3. Auditoria e Explicabilidade por IA (`lab:explain`)
Para que um agente de IA (ou desenvolvedor) compreenda detalhadamente cada decisão tomada por um algoritmo em uma rodada:

```bash
# Resumo dos passos da primeira tentativa concluída com trilha
npm run lab:explain -- --file .mentor-saidas/routing-lab/<runId>/summary.json

# Inspeciona um passo específico com todas as opções candidatas e deltas viários
npm run lab:explain -- --file experimento.json --recipe nearest-neighbor-road-v1 --step 1

# Exporta em JSON estruturado para análise programática por IA
npm run lab:explain -- --file experimento.json --json
```

### 2.4. Diário incremental de uma rodada Node

`lab:run` grava `events.ndjson` no diretório da rodada, abrindo o arquivo antes de preparar os provedores. Cada linha é um evento JSON independente com `schemaVersion`, `runId`, sequência crescente, instante UTC, tipo e dados. Acompanhe a execução com:

```bash
tail -f .mentor-saidas/routing-lab/<runId>/events.ndjson
```

O contrato v1 registra início e fases, chamadas HTTP do Valhalla e `POST /solve` do OR-Tools (método, caminho, corpo/hash da requisição, status, duração HTTP e corpo/hash da resposta), progresso e linhas da matriz dirigida antes/depois da normalização, início/fim de tentativas e status terminal. Eventos OR-Tools carregam `attemptId` para ligar o request e a resposta à receita que os consumiu. `durationMs` mede o transporte/leitura do corpo; `solveDurationMs` continua sendo a duração informada pelo processo Python. Valores não finitos da matriz são strings (`"Infinity"`, `"-Infinity"`, `"NaN"`) para não virarem `null` silenciosamente em JSON. `summary.json` continua sendo o artefato consolidado; o evento `run.terminal` só aparece quando o diário permaneceu gravável. Uma falha de escrita aborta a execução e não deve ser interpretada como rodada completa.

Os eventos incluem coordenadas necessárias para reproduzir chamadas Valhalla, a matriz de custos enviada ao solver e podem conter endereços/IDs de endereço enviados ao OR-Tools, geometrias e nomes de vias devolvidos pelo motor. No contexto do routing-lab, rua, número, CEP, coordenada e ID canônico de endereço isolados são dados operacionais e permanecem visíveis para permitir a reprodução; nomes, telefones, CPF e identificadores que vinculem a entrega a uma pessoa não são adicionados à captura. Headers, credenciais, host e query string do serviço não entram nos eventos nem nos diagnósticos de falha de transporte. O CLI declara no evento inicial o que capturou e o que ficou fora: ainda faltam Overpass, worker do navegador e decisões internas do solver.

O diário melhora a observabilidade e a obtenção de evidência durante a execução; não certifica a correção da rede real, não prova optimalidade e não deve ser usado sozinho para comparar eficiência. A instrumentação síncrona adiciona custo de I/O, então a comparação de desempenho exige campanha separada e protocolo de medição. O schema é versionado para consumidores rejeitarem ou tratarem explicitamente versões que não conhecem.

---

### 2.5. Ambiente dos testes de integração OR-Tools

A CI usa Python **3.14.4** e OR-Tools **9.15.6755**. As dependências Python diretas e transitivas estão fixadas em `requirements-ortools.txt`. Para reproduzir esse ambiente em Linux:

```bash
python3.14 -m venv /tmp/roteirizo-ortools
/tmp/roteirizo-ortools/bin/python -m pip install -r __utilidades-back-office__/routing-lab/requirements-ortools.txt
/tmp/roteirizo-ortools/bin/python -m pip check
ROUTING_LAB_PYTHON=/tmp/roteirizo-ortools/bin/python npm run test:lab
```

`ROUTING_LAB_PYTHON` seleciona o executável Python nos testes diretos e HTTP. Sem essa variável, os testes usam `python3` do `PATH`. Python ausente, pacote ausente, timeout ou falha ao iniciar o servidor reprovam a integração com diagnóstico; não são testes aprovados nem dispensas silenciosas. Os testes HTTP iniciam seu próprio serviço na porta 5057 e aguardam seu encerramento.

O contrato do bridge preserva os nós inicial e final fixos na sequência e soma cada arco dirigido até o terminal, incluindo o retorno à origem. O retorno canônico distingue `SUCCESS`, `PARTIAL_SUCCESS`, `OPTIMAL`, `TIMEOUT`, `INFEASIBLE`, `NOT_SOLVED` e `FAILED`; somente `ROUTING_OPTIMAL` autoriza afirmar ótimo global. `ROUTING_SUCCESS` e `ROUTING_PARTIAL_SUCCESS_LOCAL_OPTIMUM_NOT_REACHED` entregam soluções viáveis sem essa afirmação. O status parcial também marca o orçamento de busca como esgotado, pois a definição do OR-Tools informa que mais tempo poderia melhorar a solução. Nomes crus vêm do enum da versão instalada, e custos de serviço contam cada parada retornada uma vez; âncoras externas precisam chegar com serviço zero.

### 2.6. Servidor OR-Tools para a bancada e o CLI

As receitas OR-Tools da bancada e do `lab:run` procuram o serviço local em `http://127.0.0.1:5050` (`providers/ortoolsClient.ts`). Os testes sobem e encerram o próprio servidor (seção 2.5); para usar o OR-Tools fora deles, suba-o à parte, com o Python montado na seção 2.5, a partir da raiz do repositório:

```bash
/tmp/roteirizo-ortools/bin/python __utilidades-back-office__/routing-lab/providers/ortoolsServer.py --port 5050
```

O servidor ouve só em `127.0.0.1`, e 5050 já é a porta padrão do servidor e do cliente. Para conferir, `curl http://127.0.0.1:5050/health` deve responder com `ortoolsAvailable: true` e a versão instalada; com o servidor no ar, o catálogo de receitas da bancada mostra o OR-Tools como disponível. Só o `lab:benchmark-ortools` aceita outro endereço, pela variável `ORTOOLS_SERVICE_URL`.

### 2.7. Malha local a partir de um extrato do OSM (`lab:malha-local`, TASK-BG-088)

Gera a malha da área de um romaneio sem a Overpass, no formato que a bancada carrega em "Carregar malha de arquivo" (`eu-roteirizo/routing-graph-snapshot/v1`, TASK-BG-089), com os semáforos do A* por tempo. A malha sai do mesmo `buildGraph` e da mesma lista de vias da consulta da Overpass; a área é a das entregas com 600 m de margem, como na tela. Só os dados mudam: a data é a do extrato.

Precisa do Python com o pyosmium (`osmium==4.3.1`, em `requirements-ortools.txt`), por `ROUTING_LAB_PYTHON` ou `--python`.

**Extrato do município (uma vez).** O recorte BBBike do Valhalla (`valhalla/.local/rio.osm.pbf`) não cobre a zona oeste: vai até -43,58 de longitude. Baixe o extrato da Geofabrik para `valhalla/.local/` (fora do git) e recorte o município:

```bash
curl -L -o __utilidades-back-office__/valhalla/.local/sudeste-latest.osm.pbf https://download.geofabrik.de/south-america/brazil/sudeste-latest.osm.pbf
npm run lab:malha-local -- recortar --pbf __utilidades-back-office__/valhalla/.local/sudeste-latest.osm.pbf --bbox -23.12,-43.82,-22.72,-42.95 --saida __utilidades-back-office__/valhalla/.local/rio-municipio.osm.pbf
```

A caixa cobre o município com folga e Niterói. Medido em 17/10/26 (extrato de 16/10, 862 MB): 14 min 46 s, pico de 3,4 GB de memória, recorte de 10,9 MB com 164.523 vias, 2.299 restrições e 7.935 semáforos. A área e o sha256 do extrato de origem ficam em `rio-municipio.osm.pbf.area.json`: o recorte não grava a área no cabeçalho, e é por ela que o comando recusa área fora do extrato. Uma via que só atravessa a borda da caixa, sem nó dentro, fica fora do recorte.

**Malha de um romaneio:**

```bash
npm run lab:malha-local -- --pbf __utilidades-back-office__/valhalla/.local/rio-municipio.osm.pbf --romaneio <romaneio.xlsx|.json> --saida <malha.json>
```

`--bbox sul,oeste,norte,leste` no lugar de `--romaneio` gera uma área qualquer. Cerca de 6 s por romaneio. O resumo traz nós, arestas, restrições, semáforos e a área. Código 2 para entrada inválida, área fora do extrato ou falha do Python (a mensagem diz qual); nada é gravado nesses casos.

**Usar a malha:** na bancada, "Carregar malha de arquivo" (os semáforos são guardados junto, e o A* por tempo não chama a Overpass). No CLI, `npm run lab:run -- --road-graph <malha.json> --motor local-time ...`: os semáforos vêm do arquivo.

Conferido em 17/10/26: a malha do teste A (Ipanema) deu 855 nós, o mesmo número da malha da Overpass no cache da bancada; Santa Cruz e Sepetiba, fora do recorte BBBike, geraram malha; a rodada do romaneio 15-05-2026 (Botafogo, 60 entregas) com `--motor local-time` terminou com a rede bloqueada e os 150 semáforos do arquivo.

## 3. Catálogo de Receitas e Algoritmos

| ID da Receita | Nome | Descrição |
|---|---|---|
| `imported-order-individual` | Ordem Original de Importação | Linha de base (baseline) preservando estritamente o romaneio humano importado |
| `nearest-neighbor-road-v1` | Vizinho Mais Próximo Viário | Construtor heurístico guloso guiado pela malha dirigida |
| `cheapest-insertion-road-v1` | Inserção Mais Econômica | Constrói a rota minimizando o desvio marginal (detour) no circuito |
| `two-opt-directed-v1` | 2-opt Dirigido | Refinador local que testa inversões de arcos com recálculo dirigido |
| `relocate-road-v1` | Realocação Direta (Relocate) | Refinador que move paradas isoladas sem inverter sentidos de mão única |
| `operator-route-anchors-v1` | Âncoras na Rota do Operador | Forma paradas, âncoras e ordem por tempo modelado; sua especificação conjunta com o A* por tempo está em [Âncoras na Rota do Operador](algorithms/operatorRouteAnchors.md) |
| `spike-individual-lab-v1` | Spike-003 Individual Lab | Adaptador da heurística histórica (Multi-Start NN + 2-opt) |

---

## 4. Estrutura de Diretórios

```
__utilidades-back-office__/routing-lab/
├── core/               # Tipos canônicos, runner, manifest, trace, budget, endpoints
├── algorithms/         # Implementações isoladas das receitas algorítmicas
├── formulas/           # Definição e avaliador de pontuação de rotas
├── providers/          # Provedores de malha viária (LocalRoadProvider, SyntheticRoadProvider)
├── references/         # Cópias e adaptadores históricos imutáveis (SPIKE-003)
├── browser/            # Interface gráfica, Web Worker, hooks e componentes React
├── node/               # Ferramentas CLI (run.ts, explain.ts, corpusAdapter.ts)
└── README.md           # Este documento de referência operacional
```

## 5. Auditor independente offline (`lab:audit`)

Após `npm ci`, a execução usa tsx local, com versão travada no lockfile. O auditor não acessa rede nem executa receitas. Lê o manifesto com `scenario`, ou o pacote `{manifest, scenario}` exportado na interface. Para manifesto sem cenário incorporado, forneça `--scenario`.

```bash
npm run lab:audit -- --file experimento.json --matrix matriz.json --out-dir .mentor-saidas/routing-lab/minha-auditoria
npm run lab:audit -- --file summary.json --scenario cenario.json --matrix matriz.json --exported-scenario cenario-reimportado.json
```

A matriz opcional é um array de `MatrixEntry`, com `fromId`, `toId`, `distanceMeters`, `durationSeconds`, `isConnected` e, quando disponíveis, evidência e parcelas temporais. Os pares devem pertencer às âncoras da tentativa: matriz de entregas individuais não serve como substituta de matriz das paradas agrupadas. Sem ela, os testes de integridade disponíveis são executados, mas custo por par e qualidade ficam inconclusivos. A captura automática destas matrizes ainda depende da próxima fatia do plano.

`--exported-scenario` recebe JSON do cenário **reimportado**, após usar o importador real do XLSX; o auditor não abre planilhas diretamente. Compara multiconjuntos de rastreios estáveis. Um endereço com vários pacotes deve continuar como um ponto no mapa: quantidade de pontos e quantidade de pacotes não precisam coincidir. IDs regenerados na importação também não precisam coincidir. Sem rastreios estáveis, não presume perda pela contagem de marcadores.

São produzidos `findings.json` e `report.md`, com classificação, escopos aferidos, limites e SHA-256 dos arquivos lidos. Não reutilize diretório de saída preenchido. Opção desconhecida, repetida, formato inválido e entrada acima de 64 MiB são rejeitados.

| Saída | Significado |
|---|---|
| 0 | Nenhuma violação nos escopos aferidos; pode haver gap de qualidade ou limite de medição |
| 1 | Violação de contrato detectada, mesmo que também falte evidência de outro escopo |
| 2 | Entrada inválida, evidência insuficiente ou tentativa sem resultado completo válido |

Os achados distinguem `contract-violation`, `quality`, `measurement-limit`, `environment` e `insufficient-evidence`. Uma tentativa cancelada/falha isolada exige investigação; colocá-la como elegível/vencedora viola o contrato. Uma heurística acima do mínimo exato não é automaticamente um defeito.

A auditoria confere cobertura de endereços/pacotes, partição agrupada, extremos, continuidade de pernas, parcelas e contagens, conservação de custo veicular e custo de cada par. Considera o arco final de retorno sem contar nova entrega. Usa tolerâncias de 0,001 s e 0,02 m. Parcelas do `/route` do Valhalla não são forçadas a igualar a duração arredondada de sua matriz. A matriz fornecida é evidência de entrada, não uma certificação da malha real.

Para até oito entregas individuais, a enumeração verifica o menor **tempo veicular da matriz** respeitando extremos. Não certifica o objetivo operacional completo, agrupamento ótimo, legalidade dos dados OSM, geocodificação, calibração de serviço, desempenho ou ausência de todos os bugs. Acima do limite, o resultado exato fica inconclusivo. A referência Dijkstra independente trata grafos dirigidos e restrições de conversão nas fixtures pequenas; não substitui validação de campo.

Controles e contraprovas ficam em node/audit.test.ts e node/oracles.test.ts. Três endereços e cinco pacotes são um controle normal: a auditoria conserva a identidade de cada pacote sem exigir um ponto por pacote. A iniciativa concluiu C1, C2a, C2b no CLI e as fatias D registradas. TASK-TEST-008 concluiu E1, TASK-TEST-009 concluiu E2 e TASK-TEST-010 concluiu E3 para identidade tipada dos nós. F, que compara qualidade e eficiência com baselines, permanece pendente.


## Geração reproduzível de romaneios (`lab:generate`, TASK-RF-095)

A criação a partir de pontos é uma função pura compartilhada pelo callback do mapa e pelo gerador Node. Consultas OSM, cliques, relógio e IndexedDB continuam no adaptador da tela. A CLI não faz geocodificação nem busca malha real: um grafo solicitado aqui é uma fixture sintética, identificada como tal nos arquivos.

```bash
npm ci
npm run lab:generate -- --config .mentor-saidas/routing-lab/TASK-RF-095/config-control.json --output-dir /tmp/romaneio-controle-novo
```

O diretório deve estar vazio ou não existir. O comando escreve `scenario.json`, `romaneio.xlsx` (uma linha por pacote), `graph.json` (quando solicitado) e `summary.json`, gravado por último como marcador de conclusão. O resumo contém quantidade de endereços/pacotes, origem do grafo e SHA-256 dos arquivos. Código 0 significa geração concluída; código 2 indica entrada/I/O inválida, sem certificar receitas ou motores. Uma interrupção anterior ao resumo não é uma geração completa.

Contrato mínimo de configuração:

```json
{
  "format": "eu-roteirizo/lab-generator/v1",
  "coordinateFormat": "lat-lng",
  "coordinateUnits": "degrees",
  "distanceUnits": "meters",
  "seed": 42,
  "id": "custom_controle",
  "title": "Cinco pacotes, três endereços",
  "layout": {
    "kind": "line",
    "addressCount": 3,
    "packageCount": 5,
    "origin": { "lat": -22.98, "lng": -43.20 },
    "spacingMeters": 100,
    "estimatedAccessMeters": 12
  },
  "graph": { "direction": "forward" }
}
```

- `layout.kind`: `line`, `grid` ou `random`; o aleatório usa seed inteira de 0 a 4294967295. `spacingMeters` usa aproximação de plano tangente local; não representa distância por ruas reais. Arestas são pesadas pela distância esférica em metros. Até 1000 endereços e 10000 pacotes por fixture; cada endereço precisa de um pacote, exceto o cenário vazio. `coincidentEvery: 2` faz o ponto de índice 2 coincidir com o anterior, depois 4, 6 etc., mantendo endereços diferentes.
- Em vez de `layout`, forneça `points`: `{ "lat", "lng", "address", "locationType", "pointId", "packages", "estimatedAccessMeters", "roadProjection" }`. Só lat/lng são obrigatórios. `packages` aceita os campos do `NormalizedPackage`. Sem pacotes explícitos, a fábrica usa os defaults caracterizados da tela; IDs de pacote precisam ser únicos e sem espaços nas extremidades. Um ponto representa um endereço; pacotes de prédios diferentes devem entrar em pontos separados.
- Rua normalizada + número determina a identidade; o normalizador canônico do app também seleciona o pino. Complementos e vários pacotes permanecem no mesmo prédio. Coordenadas coincidentes de ruas diferentes não fundem identidade. Acessos/âncoras conflitantes no mesmo prédio são recusados, em vez de um deles desaparecer. IDs de entregas usam `del_` seguido do pointId; sem pointId explícito, o primeiro ponto do endereço determina o número.
- `graph.direction`: cadeia dirigida `forward`, cadeia de mão dupla `both` ou nós desconectados `none`. O layout dos endereços não é uma topologia de ruas. `noMotorVehicle: true` marca as arestas com o contrato existente; cada motor decide conforme suas regras de acesso. Esta fatia não cria restrições de conversão nem altera busca ou penalidades. Grafo ausente permanece ausente.
- `endpoints` declara `start` e `end`, usando `free`, `fixedDelivery` com deliveryId existente, `externalCoordinate` com lat/lng ou `returnToOrigin` no fim. Âncoras externas também podem ser declaradas. Não há fallback para ID/política inválida. `atCodes` guarda o conjunto de códigos do cenário.
- A data default é fixa (`2000-01-01T00:00:00.000Z`) para reprodução; `importedAt` explícito substitui esse valor. É uma data de fixture, sem inferir data real de coleta. O JSON `eu-roteirizo/lab-generated/v1` contém cenário e configuração, e a importação verifica que os dados correspondem à configuração registrada. Um JSON gerado editado deve ser regenerado a partir da configuração.

Importe `scenario.json` no laboratório ou use-o em `lab:run`. O arquivo preserva extremos, acessos, projeções, pacotes e metadados. `graph.json` é carregável pelo adaptador Node; não é automaticamente instalado na malha OSM da tela. `romaneio.xlsx` preserva rastreio (ou ID quando não houver rastreio), endereço/complemento, coordenada, tipo de local e conjunto AT; IDs locais e sequências de importação podem ser regenerados. Ele não é um snapshot de extremos, acesso, âncoras, grafo ou fórmula. Não inventa uma associação pacote→AT que o modelo não registra.

Para coordenadas fora da área operacional do Rio do importador de planilhas, use `--json-only`. Isso gera JSON/grafo sem XLSX; sem a opção, a CLI recusa a geração antes de escrever arquivos. Zero entregas gera JSON e resumo sem inventar uma linha de pacote.

Validação da fábrica: caracterização da tela antes da extração, round trips pelos importadores reais, 81 combinações fixas de layout/seed/contagem, controle de 3 pontos/5 pacotes, Dijkstra independente em grafo pequeno e mutações de perda de pacote, mão única, extremos e unidades. Essas provas cobrem a fábrica e as fronteiras declaradas; a campanha E1 está documentada separadamente abaixo.

### Configuração compartilhada de execução (C1)

Worker e `runLabCli` usam `ExecutionConfigurationInput` e `resolveExecutionConfiguration`. A seleção explícita determina ordem e conjunto das receitas; variantes preservam revisão, template, parâmetros, estágios e fórmula própria. IDs desconhecidos, variantes duplicadas, fórmula inválida e premissas/orçamento inválidos falham antes de criar provedores. A seleção ausente continua usando as variantes fornecidas, ou os três presets da CLI se não houver variantes. `captureDecisionTrace` agora tem default `false` nos dois adaptadores; informe `true` para capturar a trilha disponível.

A API Node aceita `endpoints`, `groupingConfig` e `budget` completo; `maxOperations` permanece alias legado e valores conflitantes são recusados. A CLI oferece `--recipes id1,id2` e `--seed 42`; rejeita flags desconhecidas/duplicadas/sem valor e números inválidos. IDs são conferidos no catálogo. Erro de configuração/ambiente no comando tem saída 2; manifesto com status failed tem saída 1. Esses códigos não certificam as receitas nem a rede viária.

Exemplo: `npm run lab:run -- --scenario .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json --recipes imported-order-individual,nearest-neighbor-road-v1 --seed 42 --out-dir /tmp/lab-c1`.

O seletor de motor da bancada é independente das premissas persistidas e sempre prevalece sobre um motor salvo anteriormente; o teste de worker Valhalla usa explicitamente essa situação comum.

C1 prova equivalência de seleção/configuração sobre fixtures e os adaptadores reais. Os parâmetros são transportados ao executor; comprovar que cada motor os utiliza e que suporta a fórmula é investigação própria, sem prometer ótimo ou ausência de bugs. O agrupamento continua conservando pacotes: três pontos podem representar cinco pacotes.

### Preparação compartilhada e fingerprint topológico (C2a)

`providers/prepareLabRun.ts` é a preparação comum usada pela CLI, pelo `START_RUN` do worker e pela avaliação isolada da rota de referência. Ela ancora o cenário uma vez, instancia os provedores segundo a configuração efetiva da C1, prepara as matrizes e, no Valhalla, coleta coordenadas únicas de entregas, projeções, extremos externos e paradas da referência. A CLI pode receber a referência em `runLabCli({ reference })`; quando omitida, usa `scenario.referenceRoute`. As opções `auto` e `pedestrian` seguem para os provedores sem uma tabela paralela.

`computeRoadGraphFingerprint` usa a identidade `road-graph-v2` no conteúdo SHA-256 e ordena nós, arestas dirigidas, atributos de arestas e restrições de conversão. A digestão permanece no formato hexadecimal de 64 caracteres, mas não coincide com a v1 histórica; não use fingerprints v1 e v2 como igualdade da mesma identidade topológica. O fingerprint descreve o `RoadGraph` em memória, não a versão de tiles ou o estado do serviço Valhalla. TASK-BG-080 preserva as `turnRestrictions` ao carregar snapshots Node; as campanhas E2 confirmam a legalidade topológica, sem reabrir essa correção validada.

Os testes usam respostas Valhalla falsas e verificam o mesmo conjunto de pontos e opções na CLI e no worker, além do controle de cinco pacotes em três endereços. C2b foi concluída no CLI: o diário incremental, os eventos de matriz e a captura HTTP do OR-Tools estão registrados em TASK-RF-098/TASK-RF-099. Captura equivalente no worker/UI permanece fora desse escopo. As fatias D corrigiram os achados registrados e estão concluídas; eficiência integrada continua para F.


## Campanhas de propriedades e replay · E1 / TASK-TEST-008

Execute uma campanha offline com seed explícita:

    npm run --silent lab:campaign -- --seed 750075 --runs 100

O comando verifica conservação por multiconjunto de pacotes, integridade de sequência contra controles independentes de perda e duplicação e equivalência entre matriz síncrona, assíncrona e cacheada. Também aplica renomeação bijetiva de IDs, injeta uma perda de pacote para comprovar shrinking e grava seed/caminho de replay. O resultado padrão fica em .mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/seed-<seed>/.

Para reproduzir um contraexemplo exportado:

    npm run --silent lab:campaign -- --replay .mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/seed-750075/counterexample.json --output /tmp/campaign-e1-replay

Os relatórios são sintéticos, sem nome/CPF; endereços e números isolados não são ocultados por padrão. O relatório classifica o controle de agregação rua+número como comportamento normal. O caso de entrega única com início/fim fixos registra um falso positivo do auditor se o validador independente aceita a sequência e o controle livre não apresenta a mesma divergência; a campanha não corrige o auditor. Resultado sem controle discriminatório permanece inconclusivo.

Execução de referência E1: seed 750075, 100 casos por família; seeds 750076/750077 isolam rota/matriz, e o controle de perda usa seed 750078 e replay `0:0`, reduzido a `[[0]]`. Manifesto e contraexemplo reproduzíveis estão em `.mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/seed-750075/`; replay confirmado em `replay/`.

E1 não representa a avaliação F: não mede ganho, eficiência ou qualidade comparável. E2/TASK-TEST-009 ampliou propriedades de legalidade topológica; E3/TASK-TEST-010 acrescentou identidade tipada dos nós. F precisa de baselines e critérios de medição próprios.

### Campanha topológica E2 · TASK-TEST-009

Selecione a família topológica sem executar as demais propriedades E1:

    npm run --silent lab:campaign -- --family topology --seed 750079 --runs 100 --output .mentor-saidas/routing-lab/TASK-TEST-009/campaign-e2-topology/seed-750079

E2 varia pesos em grafos sintéticos limitados com sentido único, restrições no-turn/only-turn e via-way no/only. A alcançabilidade do A* é comparada com o Dijkstra independente; cada caminho retornado deve começar e terminar nos endpoints pedidos, usar arestas dirigidas existentes e respeitar regras de conversão. O manifesto registra controles fixos de mão única, node no/only, via-way no/only e caminho sem restrição, incluindo a transição bloqueada e sua legalidade com e sem a regra. A propriedade metamórfica remove uma aresta e confirma que isso não cria alcançabilidade. Um controle injeta uma rota candidata que ignora restrições e prova que o verificador independente a rejeita; seu seed/caminho pode ser repetido:

    npm run --silent lab:campaign -- --family topology --replay .mentor-saidas/routing-lab/TASK-TEST-009/campaign-e2-topology/seed-750079/counterexample.json --output .mentor-saidas/routing-lab/TASK-TEST-009/campaign-e2-topology/replay

O manifesto inclui fingerprint de campaign, geradores, oráculo, A* e contrato do grafo. O Dijkstra serve como referência de alcançabilidade e legalidade, não como ótimo de distância comparável: A* também usa penalidades de busca. Uma divergência só é defeito demonstrado após reprodução, controle discriminatório e oráculo; caso sem prova suficiente fica inconclusivo. Os grafos são sintéticos e não certificam a malha OSM real. Esta campanha não altera correções D já validadas, agregação de pacotes ou comportamento de produção.

A CLI emite eventos estruturados Pino (campaign.started, campaign.completed e campaign.failed) em stderr; stdout contém somente o relatório JSON. Falhas usam nível error e não repetem mensagem de exceção nem caminho de arquivo. Consulte docs-mentor/padroes-de-stack/pino.md para a convenção da categoria routingLab.campaign.

### Identidade tipada dos nós E3 · TASK-TEST-010

Execute a família offline de IDs numéricos/textuais com seed explícita:

    npm run --silent lab:campaign -- --family node-identity --seed 750085 --runs 100 --output .mentor-saidas/routing-lab/TASK-TEST-010/campaign-e3-node-identity/current

O gerador cria um nó numérico barato sem saída e um nó textual `String(n)` que leva ao destino. Dijkstra independente confirma a rota; a propriedade também verifica caminho legal e metamorfismo por renomeação bijetiva para IDs textuais prefixados. A campanha não exige igualdade geral de distância: o A* considera penalidades de busca que o oráculo físico não modela.

O manifesto `before-fix/` registra o defeito demonstrado antes da correção: seed 750085, caminho `0:0:0:0:0:0`, contraexemplo reduzido a ID 1 e pesos 1/1/1. O A* declarou inalcançável; o Dijkstra encontrou `start → "1" → goal`, custo 3; o controle prefixado também encontrou a rota. Reproduza o mesmo caso na versão corrigida com:

    npm run --silent lab:campaign -- --replay .mentor-saidas/routing-lab/TASK-TEST-010/campaign-e3-node-identity/before-fix/counterexample.json --runs 100 --output .mentor-saidas/routing-lab/TASK-TEST-010/campaign-e3-node-identity/after-fix-replay/current

O replay pós-correção passa e classifica a campanha como normal. O defeito do contrato sintético `NodeId = number|string` está demonstrado; ocorrência em rota real permanece inconclusiva porque os IDs de map matching observados têm prefixo. E3 não usa endereços ou entregas: pacotes no mesmo endereço canônico rua+número continuam sendo um ponto normal.

### Série comparativa de baselines · F1 / TASK-TEST-011

Execute 30 repetições seriais por cenário, mantendo motor, fórmula, orçamento e entradas iguais:

```bash
npm run --silent lab:benchmark-series -- \
  --runs 30 --time-limit-sec 1 \
  --scenario __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json \
  --scenario .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json \
  --road-graph none \
  --road-graph .mentor-saidas/routing-lab/TASK-RF-095/control/graph.json \
  --out-dir .mentor-saidas/routing-lab/TASK-TEST-011/baseline-series \
  --url http://127.0.0.1:5050
```

O relatório `report.md` e `series.json` agrupam cada receita por cenário e modalidade. Cada repetição guarda seu manifesto, resumo, linhas dirigidas da matriz e parecer de auditoria em `samples/`; `configuration.json` registra os hashes das entradas e o ambiente (Node, sistema, arquitetura, CPU e endpoint local). A execução é serial. Quando `--road-graph` aparece uma vez, esse grafo vale para todos os cenários; repetido, seus valores são alinhados à ordem dos cenários, e `none` seleciona `SyntheticRoadProvider`. A fixture de oito entregas usa esse provedor determinístico; o controle RF-095 usa seu grafo local. Os tempos das matrizes são medidos entre `matrix.started` e `matrix.completed`, com relógio monotônico, por matriz (`deliveries` e `stops`); `commonPreparationMs` permanece separado porque inclui preparação além da matriz.

As heurísticas Nearest Neighbor, Cheapest Insertion e Relocate aparecem separadas do OR-Tools, sem escolher retrospectivamente uma única heurística vencedora. Cada métrica mostra p50, p95 nearest-rank, mínimo, máximo, `n` e denominador solicitado. Tentativas sem valor comparável permanecem no denominador; o p95 só é comparável com pelo menos 20 observações válidas. O oráculo exato de `auditArtifact` limita-se ao tempo veicular individual, até oito entregas e na matriz capturada; não certifica o score completo, o agrupamento ou a qualidade da rua real. `ROUTING_SUCCESS` continua significando rota viável, sem afirmar ótimo global.

O controle TASK-RF-095 com três endereços e cinco pacotes verifica conservação do multiconjunto e classifica a agregação canônica como comportamento normal quando a auditoria passa. Só uma violação contratual reproduzida e apontada pelo auditor independente é “defeito demonstrado”; lacunas de serviço, amostra, fingerprint ou oráculo são “inconclusivas”. Endereço e número sem dado que identifique uma pessoa permanecem nos artefatos reproduzíveis. A série mede as fixtures e o controle local; sem baseline humano histórico, validação de campo ou medição de memória, não conclui eficiência real de ponta a ponta.

Resultado executado em `benchmark-series-2026-10-12T02-08-23-947Z`: 60/60 amostras concluídas, zero falhas de execução, 300 tentativas por cenário e uma combinação de fingerprints por coorte. O relatório registrou 90 achados `exact-sequence-gap` de qualidade nas três heurísticas individuais da fixture de oito entregas; não houve `contract-violation`, portanto isso não foi rotulado como defeito. O p50/p95 de `commonPreparationMs` foi 4/6 ms na fixture sintética e 2/3 ms no controle; as fases de matriz ficaram separadas e cada uma teve `n=30`. A referência exata só cobre tempo veicular individual na matriz observada. A campanha é local e sintética, não mede campo, baseline humana ou memória de pico. Artefatos completos estão em `.mentor-saidas/routing-lab/TASK-TEST-011/baseline-series/`.
