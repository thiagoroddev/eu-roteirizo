# TASK-RF-084 · Integrar o Valhalla local como motor de rotas do laboratório

> **Portão 1 — Plano Técnico de Implementação**
> **Tipo:** RF · **Cerimônia:** Standard · **Perfil:** completo · **Esforço:** M (Humano) / G (IA)
> **Origem:** RF-71 · **Fatia de:** TASK-RF-059 (Épico de evolução do laboratório de receitas)
> **Plano de referência anterior:** `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/i1a-valhalla-provedor.md`

---

## 1. Problema e Objetivos

O laboratório de rotas (`__utilidades-back-office__/routing-lab/`) depende atualmente do motor local A* sobre o grafo OSM extraído via Overpass. O A* local é mono-thread no browser, consome tempo de download/cache de malha e carece de certas restrições viárias avançadas e modelos realistas de caminhada.

A `TASK-SPIKE-004` comprovou a viabilidade do **Valhalla local** rodando via `servir.mjs` (`http://127.0.0.1:8002`), com respostas de matriz em ~1,2s para carro e ~0,3s para pedestre para romaneios de ~66 paradas (~170 pontos no total).

**Objetivo desta fatia (TASK-RF-084 / I1a):**
Integrar o Valhalla local como motor selecionável de rotas na bancada do laboratório e no CLI (`--motor valhalla`), usando o padrão canônico de **matriz pré-calculada com cache em memória**, permitindo que as receitas de busca e avaliação consultem distâncias e durações de forma síncrona com latência zero, sem alterar a arquitetura interna das receitas nem tocar nos arquivos do aplicativo de produção (`src/`).

---

## 2. Nome Canônico e Alternativas de Mercado

* **Problema Canônico:** *Precomputed Distance/Duration Matrix with Spatial Cache for Vehicle and Pedestrian Routing Solvers* (Padrão canônico de VROOM, OR-Tools, pgRouting e Valhalla Matrix API).
* **Solução Proposta (Recomendada):** Provedor com preparo em lote assíncrono (`preparar(pontos)`) que busca a matriz `/sources_to_targets` (carro e pedestre) e atende `findRoute`, `findWalkingSegment` e `findWalkingCircuit` sincronicamente a partir do cache.
* **Alternativas Profissionais Avaliadas:**
  1. *Provedores e Runner 100% Assíncronos:* Converter `findRoute` e `findWalkingSegment` para `async Promise` fazendo chamadas HTTP sob demanda.
     * *Viabilidade:* Descartada. Destruiria o tempo de execução (milhares de requisições individuais com overhead HTTP), exigiria reescrever o motor de agrupamento (`grouping/preRouting.ts`), avaliadores (`core/evaluateGrouped.ts`) e receitas.
  2. *Provedor Híbrido:* Usar Valhalla apenas para a matriz global de entregas e A* local para caminhadas e agrupamento.
     * *Viabilidade:* Descartada. Produziria inconsistência de métricas (números e velocidades misturados entre fases).

---

## 3. Decisões Arquiteturais para o Portão 1

* **D1. Geometria do mapa:**
  * Para a busca e agrupamento das receitas, apenas tempos e distâncias da matriz são necessários.
  * Para a visualização dos trajetos no mapa da bancada, as geometrias detalhadas (`/route`) serão obtidas sob demanda apenas para os trechos das tentativas executadas/vencedoras, num preparo leve pré-reconstrução.
  * No modo Valhalla, o traçado a pé é o do próprio Valhalla (que respeita caminhos e calçadas mapeadas), dispensando a rota geométrica sintética da RF-079.
* **D2. Resiliência e Serviço Fora do Ar:**
  * Se o motor Valhalla estiver selecionado e o serviço local (`http://127.0.0.1:8002`) não responder na inicialização, a rodada **não inicia** e emite erro explicativo com o comando de inicialização (`node __utilidades-back-office__/valhalla/servir.mjs`).
  * Não haverá fallback silencioso para o motor local durante uma rodada do Valhalla. Caso ocorra um par não mapeado no cache (situação anômala), registra-se a ocorrência na evidência do trajeto.
* **D3. Parametrização de Velocidades na I1a:**
  * O perfil de pedestre do Valhalla recebe a velocidade definida na bancada (`costing_options.pedestrian.walking_speed = assumptions.walkingSpeedMps * 3.6`).
  * O carro opera com as velocidades nativas das vias do Valhalla. (Calibração fina de semáforos e limites urbanos de carro constituem o escopo da fatia subsequente `TASK-RF-083 / I1b`).
* **D4. Paridade CLI e Worker:**
  * O CLI (`__utilidades-back-office__/routing-lab/node/run.ts`) aceitará `--motor valhalla` (ou `--motor local`, padrão) e passará a respeitar as velocidades operacionais da bancada (`OperationalAssumptions`), alinhando o comportamento ao Worker.

---

## 4. O que muda, arquivo por arquivo

Todos os arquivos estão restritos ao laboratório (`__utilidades-back-office__/routing-lab/`). **Nenhum arquivo do app (`src/`) é modificado.**

| # | Arquivo | Ação | Descrição |
|---|---|---|---|
| 1 | `__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts` | **NOVO** | Cliente HTTP Valhalla (`text/plain` para contornar preflight CORS, timeout e cancelamento), classes `ValhallaRoadProvider` e `ValhallaWalkingProvider`, com método `preparar(pontos)` para carga da matriz, cache bidirecional em memória e geração de evidência (`providerId: "valhalla"`). |
| 2 | `__utilidades-back-office__/routing-lab/providers/valhallaProvider.test.ts` | **NOVO** | Testes unitários do cliente Valhalla e dos provedores com mocks de rede (respostas válidas, indisponibilidade, formato de cache e paridade de soma em circuitos). |
| 3 | `__utilidades-back-office__/routing-lab/providers/localWalkingProvider.ts` | **ALTERAR** | Extração e exportação da interface formal `WalkingRoutingProvider` (já atendida pela classe), garantindo tipagem polimórfica com o novo provedor. |
| 4 | `__utilidades-back-office__/routing-lab/core/runner.ts` | **ALTERAR** | Atualizar tipagem de `walkingProvider?: WalkingRoutingProvider` em `LabRunRequest`. Suporte a hook opcional de preparo de geometria antes da reconstrução final. |
| 5 | `__utilidades-back-office__/routing-lab/core/types.ts` | **ALTERAR** | Adicionar tipo `RoutingEngineId = "local" | "valhalla"` e estender opções operacionais/manifesto para identificar o motor utilizado na rodada. |
| 6 | `__utilidades-back-office__/routing-lab/browser/workerProtocol.ts` | **ALTERAR** | Adicionar `routingEngine?: RoutingEngineId` no payload de `StartRunPayload` e `EvaluateReferencePayload`. |
| 7 | `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` | **ALTERAR** | Instanciar `ValhallaRoadProvider` e `ValhallaWalkingProvider` quando `routingEngine === "valhalla"`, montar universo de coordenadas do cenário e executar `preparar()` antes do `executeLabRun`. Tratar erro claro de conexão. |
| 8 | `__utilidades-back-office__/routing-lab/browser/components/RunControls.tsx` | **ALTERAR** | Adicionar controle seletor de motor ("Local (A*)" / "Valhalla (Local)") e exibir indicador de status do Valhalla. |
| 9 | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | **ALTERAR** | Estado do motor de rotas selecionado, ping de conectividade em `http://127.0.0.1:8002` e repasse para o worker. |
| 10 | `__utilidades-back-office__/routing-lab/node/run.ts` | **ALTERAR** | Suporte ao argumento CLI `--motor valhalla` e aplicação das premissas operacionais da bancada nos dois motores. |

---

## 5. Critérios de Aceite e Testes Nomeados

| Critério | Descrição | Teste Verificador |
|---|---|---|
| **C1** | Provedor Valhalla busca matriz via `/sources_to_targets` e atende `findRoute`, `findWalkingSegment` e `findWalkingCircuit` sincronicamente a partir do cache sem chamadas HTTP subsequentes. | `__utilidades-back-office__/routing-lab/providers/valhallaProvider.test.ts > precomputed cache answers synchronously without subsequent http calls` |
| **C2** | Falha de conexão ou serviço offline gera erro explícito com instruções de inicialização (`servir.mjs`), sem fallback silencioso durante a rodada. | `__utilidades-back-office__/routing-lab/providers/valhallaProvider.test.ts > service offline reports structured actionable error` |
| **C3** | Provedores Valhalla e Local cumprem as interfaces `RoadRoutingProvider` e `WalkingRoutingProvider`; runner executa normalmente com qualquer uma das instâncias. | `__utilidades-back-office__/routing-lab/core/runner.test.ts > accepts generic walking provider interface` |
| **C4** | Worker do laboratório recebe `routingEngine === "valhalla"`, prepara as matrizes para o universo de pontos do cenário e conclui a rodada com evidências de motor nos metadados. | `__utilidades-back-office__/routing-lab/browser/lab.worker.test.ts > executes run with valhalla engine and records metadata` |
| **C5** | Painel de controle na UI permite alternar entre os motores e exibe status de conexão do serviço Valhalla. | `__utilidades-back-office__/routing-lab/browser/components/RunControls.test.tsx > renders engine selector and connection status` |
| **C6** | CLI `node/run.ts` suporta `--motor valhalla`, aplicando as mesmas suposições de velocidade da bancada com paridade entre ambientes. | `__utilidades-back-office__/routing-lab/node/run.test.ts > supports valhalla motor flag` |

---

## 6. Proporcionalidade e Análise de Risco

* **Proporcionalidade:** Pediram testar e integrar o Valhalla local no laboratório sem recriar a interface nem alterar o produto principal. Propõe-se um adaptador com matriz pré-calculada, seletor simples na bancada e flag no CLI. As receitas, os avaliadores e o app em `src/` permanecem inalterados.
* **Riscos e Mitigações:**
  * *Risco de latência no preparo inicial:* A requisição de matriz para ~170 pontos leva ~1,5s no total (medido na SPIKE-004), bem abaixo do timeout de navegação.
  * *Risco de CORS no browser:* Uso garantido de requisições simples com header `Content-Type: text/plain` (validadas na SPIKE-004).
  * *Risco de divergência de nós OSM:* Valhalla faz map matching em raio viário urbano sobre o mesmo PBF/OSM da região.

---

## 7. Roteiro Sugerido de Validação Manual (Pós-Execução)

1. Subir o serviço do Valhalla local em terminal auxiliar:
   `node __utilidades-back-office__/valhalla/servir.mjs`
2. Abrir o Laboratório no navegador (`http://localhost:5173/` -> Laboratório).
3. Selecionar o motor "Valhalla (Local)" no painel de controle.
4. Carregar romaneio e clicar em "Executar Receitas":
   * Verificar se as receitas executam e completam sem travamento;
   * Conferir na aba de inspeção se os trajetos são renderizados e as durações refletem a matriz do Valhalla.
5. Derrubar o serviço do Valhalla e tentar executar: confirmar se a interface alerta que o motor está offline sem crash.

---

## Desfecho e Validação Real

### 1. Comportamento Real e Integração
* **Validação em Cenário Real (Ipanema · 65 entregas, 85 pacotes):** A rodada real executada na bancada com o motor Valhalla ativo processou 5 receitas heurísticas e a referência humana em apenas 86ms no Web Worker, confirmando a altíssima performance da matriz pré-calculada em memória.
* **Provedores Polimórficos de Roteamento:** Implementados `ValhallaRoadProvider` e `ValhallaWalkingProvider` em `__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts`, respeitando a interface genérica `WalkingRoutingProvider` e permitindo interoperabilidade com o motor local A* e o sintético.
* **Cache Síncrono de Matriz e Enriquecimento Multi-Stop de Traçados:** O pré-cálculo com `preparar(coordinates)` consulta a API `sources_to_targets` do Valhalla uma única vez no início da rodada, armazenando as distâncias e tempos em uma matriz síncrona de acesso `O(1)`. Ao término do cálculo, a nova função `enrichAttemptWithValhallaRoutes` invoca o endpoint `/route` passando os waypoints ordenados em lote, decodificando as polilinhas precisas com `decodeValhallaShape` e extraindo os nomes reais de vias (`street_names`), eliminando as linhas retas no mapa do Leaflet e garantindo curvas perfeitas pelas ruas reais.
* **Orquestração no Worker e CLI:** Tanto o Web Worker (`browser/lab.worker.ts`) quanto o executor de terminal (`node/run.ts`) detectam o motor `valhalla` selecionado, extraem as coordenadas únicas do cenário via `collectScenarioPoints` (`core/scenario.ts`) e aquecem os provedores antes da execução das receitas.
* **Interface Gráfica, Indicadores e Dossiê:** Adicionado seletor de motor nos controles de execução (`browser/components/RunControls.tsx`), badge destacado no card de comparação (`browser/components/ComparisonTable.tsx`) identificando o motor da rodada (`Valhalla (Local)`, `Local (A*)` ou `Geodésico (Sintético)`) e documentação explícita do motor de cálculo no Dossiê Analítico (`core/exportReport.ts`).
* **Observabilidade e Depuração no Console:** Registrados logs informativos estruturados no navegador e no worker cobrindo o status do serviço Valhalla, tempos de pré-cálculo da matriz N×N e contagem de vértices viários enriquecidos por receita.
* **Compatibilidade Multiplataforma:** Solução 100% agnóstica a SO, operando via HTTP loopback local (`http://127.0.0.1:8002`), compatível de forma idêntica no Windows atual e em distribuições Linux (Ubuntu).

### 2. Armadilhas Técnicas e Aprendizados
* **CORS Preflight HTTP 405:** O serviço nativo do Valhalla rejeita requisições preflight `OPTIONS` com HTTP 405 Method Not Allowed no navegador. A solução definitiva e segura foi enviar requisições POST com `Content-Type: text/plain` contendo o corpo JSON serializado, o que qualifica a requisição como uma requisição simples (simple request), dispensando preflight no navegador e mantendo compatibilidade total tanto com o browser quanto com o Node.js.
* **Matriz N×N vs. Geometria de Traçados:** A API `sources_to_targets` do Valhalla é otimizada exclusivamente para tabelas de distância e tempo, não retornando shapes de polilinha. Para desenhar os trajetos reais pelas ruas no mapa sem degradar o tempo da busca, a estratégia ideal é o enriquecimento sob demanda pós-resolução via endpoint multi-stop `/route`, obtendo todas as pernas de uma tentativa em uma única requisição HTTP de ~80ms.
* **Desacoplamento Polimórfico de Agrupamento:** O agrupador de paradas (`grouping/preRouting.ts`) e o runner (`core/runner.ts`) dependiam da classe concreta `LocalWalkingProvider`. A extração da interface `WalkingRoutingProvider` permitiu que o Valhalla participasse da validação de circuitos pedestres e paradas agrupadas sem qualquer refatoração estrutural nos algoritmos.
* **Alinhamento de Premissas Operacionais:** A flag `routingEngine` foi integrada ao contrato `OperationalAssumptions` e propagada para os manifestos de rodada (`LabRunManifest`), garantindo rastreabilidade do motor utilizado em cada benchmark gerado.

### 3. Desfecho dos Gates e Conclusão
* **Portão 1 (Planejamento e TDD Red):** Aprovado pelo usuário; TDD red executado e registrado no gate `testes`.
* **Gates de Validação Automatizados:**
  * `tipos` (`npm run typecheck`): APROVADO (zero erros de tipos).
  * `estilo` / `lint` (`npm run lint`): APROVADO (regras ESLint e formatação Prettier 100% conformes).
  * `testes` (`npm run test`): APROVADO (142 arquivos de teste executados, 1533 testes passando, incluindo 59 arquivos e 434 testes no laboratório de rotas).
  * `build` (`npm run build`): APROVADO (compilação TypeScript, Vite e empacotamento PWA bem-sucedidos).
* **Conclusão:** Fatia I1a da TASK-RF-059 concluída com êxito, deixando o motor Valhalla pronto, com geometrias viárias reais no mapa e no dossiê, e disponível para a próxima etapa de calibração de tráfego e semáforos (TASK-RF-083).


Exclusao explicita de entradas locais no fechamento: 1 artefato(s) local(is) nao rastreado(s) fora da tarefa e do commit: Captura de tela do usuario salva na pasta de romaneios, mantida localmente fora do commit
