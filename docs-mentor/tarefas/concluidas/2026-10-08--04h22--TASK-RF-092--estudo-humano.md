# TASK-RF-092 · Receita assíncrona OR-Tools no laboratório e catálogo

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-07--receita-ortools-comparativo
<!-- mentor:plano:inicio sha256="fa23eb430d687812aa65da53bf9d6f0b4d2dececd208c4b742d69e99eec37110" -->

# Épico: Receita OR-Tools para comparação de sequenciamento

Status: rascunho de planejamento. A autorização desta sessão cobre a elaboração, o registro, o commit e a publicação deste plano; não autoriza executar suas fatias nem alterar o produto.

## Problema e resultado esperado

O laboratório já compara receitas simples sobre uma matriz viária comum, mas ainda não tem uma referência de busca combinatória mais forte para sequenciar um conjunto fixo de paradas. O objetivo é adicionar OR-Tools como mais uma receita experimental e medir quando ela melhora distância, tempo operacional modelado e demais métricas comuns, sem confundir uma solução melhor com prova de ótimo global.

O primeiro recorte é o problema de sequenciamento de veículo único (TSP aberto ou fechado conforme os endpoints da tentativa), com paradas e âncoras já preparadas. O motor de rotas ativo no laboratório (seja Local A*, A* por tempo ou Valhalla) continua responsável por produzir tempos e distâncias direcionados da rede (`DirectedDistanceMatrix`); OR-Tools escolhe uma ordem usando a matriz fornecida, de forma 100% agnóstica de qual motor gerou os custos. O avaliador físico atual reconstrói e valida a solução para que OR-Tools e receitas existentes sejam comparados sob a mesma régua.

O ganho esperado é uma referência comparativa de qualidade: quantificar em quais cenários a busca do OR-Tools vence as construções heurísticas simples e qual orçamento de tempo/custo computacional isso exige. Não se promete superioridade em todos os casos, ótimo global, redução de tempo de atendimento ou mudança da roteirização do app.

## Evidências e reuso

- `__utilidades-back-office__/routing-lab/core/recipe.ts`: uma receita hoje recebe cenário, matriz dirigida, fórmula, endpoints e orçamento, e `execute` retorna resultado síncrono.
- `__utilidades-back-office__/routing-lab/core/runner.ts`: constrói matrizes para entregas/paradas usando o motor de rotas selecionado (`RoadRoutingProvider`), prepara agrupamentos fixos, executa receitas e passa a sequência ao avaliador físico comum.
- `__utilidades-back-office__/routing-lab/providers/matrix.ts`: contrato de `DirectedDistanceMatrix`. Qualquer um dos 3 motores de rota do laboratório (`Local (A*)`, `A* por tempo` ou `Valhalla (Local)`) alimenta essa matriz. A nova receita consome a matriz pronta e não recalcula estradas.
- `__utilidades-back-office__/routing-lab/core/objective.ts`: fornece objetivo efetivo da receita, separado da avaliação física final.
- O protótipo externo `../valhalla-teste/` demonstra a viabilidade do solver:
  - Já consome tanto planilhas brutas de romaneio (.xlsx / .csv da Shopee) quanto JSONs exportados do app Eu Roteirizo (`eu-roteirizo/roteiro/v1`). No laboratório oficial, essa ingestão já é tratada por `scenarioImport.ts`.
  - Prova o modelo de TSP aberto via dummy node com custo zero em `ortools_solver.py` e parametrização com `first_solution_strategy` e `local_search_metaheuristic` (Guided Local Search).
  - O protótipo utilizava OSRM/Haversine e seu próprio cálculo de distâncias/tempos; no laboratório oficial, o OR-Tools consumirá estritamente a matriz dirigida assimétrica do motor ativo no laboratório (Local A*, A* por tempo ou Valhalla), garantindo neutralidade e rigor viário.
- O protótipo classifica qualquer solução encontrada como `OPTIMAL`, inclusive sem evidência de prova de otimalidade. A fatia de investigação deve corrigir essa interpretação: reportar status real do solver, limite atingido e qualidade da solução separadamente.
- O protótipo contém conjuntos de dados pessoais rastreados. Não copiar valores, arquivos ou fixtures; usar casos sintéticos e dados anonimizados e minimizados.

## Taxonomia e Categorização: Categoria Própria vs Categoria Operacional

O usuário levantou a questão: *"É para ficar como uma das receitas, talvez precise de uma categoria própria, não sei, planeje"*.
A resposta técnica divide-se em dois níveis distintos:

1. **Categoria Operacional no Motor de Avaliação (`AttemptCategory` em `categorization.ts`):**
   - No motor de avaliação, existem 3 categorias canônicas: `individual`, `grouped` e `reference`.
   - O OR-Tools **não deve** criar uma terceira modalidade isolada de tentativa no motor, pois isso quebraria o cálculo de elegibilidade e o dossiê de trade-off (`computeTradeOffDossier`).
   - O OR-Tools compete operacionalmente como `individual` (quando atua sobre matriz de entregas unitárias) e como `grouped` (quando atua sobre matriz de âncoras de paradas com tempos de serviço modelados). Ambas as modalidades usam o mesmo solver de matriz $N \times N$.

2. **Família / Paradigma no Catálogo de Receitas e UI (`RecipeFamily` / `RecipeCatalog`):**
   - **SIM, no Catálogo de Receitas é recomendada uma categoria/família própria!**
   - Famílias no catálogo:
     - *Heurísticas Clássicas Construtivas* (Nearest Neighbor, Cheapest Insertion — instantâneas, microssegundos).
     - *Refinadores Locais* (2-Opt, Relocate — busca local, milissegundos).
     - *Solvers Combinatoriais / Metaheurísticas* (**Google OR-Tools** — Guided Local Search, Tabu, Simulated Annealing com orçamento de segundos e parâmetros avançados).
     - *Rotas de Referência* (Romaneio Bruto, App Eu Roteirizo, Spike 003).
   - Essa categoria própria no catálogo permite explicitar tempos de busca, parâmetros (timeLimitSec, metaheuristic) e indicar visualmente o status da ponte/serviço local (ex.: "Disponível" vs "Serviço local offline").

## Alternativas profissionais e recomendação

| Alternativa | Vantagens | Custos / limites |
|---|---|---|
| Manter apenas construtores e refinadores TypeScript existentes | Já executam no Worker e no CLI, simples de distribuir e depurar | Não cria referência externa mais forte; o plano não mede ganho comparativo de outro solver |
| Reusar o núcleo Python do protótipo por uma ponte local | OR-Tools oferece busca de roteamento madura; recebe a matriz existente e evita reconstruir os custos de rua | O contrato de receita atual é síncrono; ponte, empacotamento Python, versionamento, cancelamento e paridade Browser Worker/CLI precisam ser provados |
| Executar Python apenas como subprocesso do CLI | Ponte inicial pequena e fácil de depurar | Browser Worker não pode lançar subprocesso; comparação na UI não teria paridade sem outro executor |
| Reimplementar solver em TypeScript ou WASM | Poderia manter execução no Worker | Reimplementa/introduz runtime de otimização, aumenta escopo e não reutiliza a biblioteca consolidada |

Recomendação: investigar primeiro a fronteira do executor. Manter a receita como participante do catálogo comum (sob a família de Solvers Combinatoriais) e usar o solver Python/OR-Tools como adaptador local, caso uma ponte segura e testável sirva ao laboratório e ao CLI. Não decidir silenciosamente entre serviço local e subprocesso: a primeira fatia deve comparar as opções e apresentar consequências. Se a UI precisar do mesmo solver, subprocesso somente no CLI não é solução completa.

## Contratos comuns e limites de escopo

- Matriz direcionada, com assimetria preservada; custo inacessível segue representação e validação atuais, sem converter ausência em zero.
- Universo de entregas/paradas invariável: todos os IDs precisam aparecer exatamente uma vez, exceto nós de início/fim que são apenas extremos externos e não contam como entrega.
- Início/fim seguem as políticas e endpoints do cenário; sequência aberta não deve receber retorno implícito.
- Primeiro comparativo mantém partição de paradas, âncoras, circuitos a pé, motor viário selecionado e seu perfil, fórmula e critérios de validade constantes entre receitas.
- O resultado do solver não substitui métricas físicas. O runner existente recalcula a rota e sua validade.
- Registrar duração, orçamento, versão do OR-Tools, estratégia/parâmetros e status de busca. `FEASIBLE`/limite atingido pode ser solução válida; não afirmar `OPTIMAL` sem status de prova correspondente.
- Primeira onda não inclui otimizar agrupamento junto com ordem, mover âncoras, substituir receitas simples, integrar ao app público nem buscar estacionamento.
- Dados permanecem locais; fixtures de demonstração não carregam coordenadas ou identificadores pessoais do protótipo.

## Decisões e análise de impacto

Não há ADR consultada que imponha um executor Python ao laboratório. A escolha de executar um runtime Python persistente/serviço local atravessa Browser Worker, CLI, dependências, ciclo de vida, rede local e tratamento de dados; portanto, se confirmada, exige análise de impacto e ADR antes da implementação de integração. A decisão está aberta à conclusão da fatia A.

**Alcance:** contrato de receita/runner, execução no Worker e CLI, distribuição do runtime, validação comparativa. **Reversibilidade:** receita experimental pode ser removida sem mudar o roteador público; adicionar Python/serviço ao fluxo tem custo operacional e de instalação mais alto. **Riscos:** indisponibilidade do serviço, incompatibilidade de versões e comparação inválida por custos/endpoints diferentes. A fronteira local, fixture comum e avaliação final independente mitigam, mas não eliminam a necessidade de instalar/manter o runtime.

## Fatias candidatas e dependências

1. [A · Spike de contrato, status e ponte local](fatias/a-spike-contrato-e-ponte-local.md) — pré-requisito decisório; sem mudar produto.
2. [B · Adaptador Python e contrato JSON](fatias/b-adaptador-python-ortools.md) — depende de A; prova isolada e versionada.
3. [C · Receita assíncrona no laboratório](fatias/c-receita-async-no-laboratorio.md) — depende da decisão e do contrato de B; integra seletor, Worker/CLI e runner.
4. [D · Benchmark e validação da comparação](fatias/d-benchmark-e-validacao.md) — depende de C; mede qualidade e documenta o uso manual.

## Proporcionalidade, esforço e habilidades

Pediram uma receita adicional para comparar a qualidade dos algoritmos simples. Proponho quatro fatias porque o pedido toca uma dependência consolidada de outro runtime, o contrato síncrono compartilhado e dois executores do laboratório. Uma única receita isolada esconderia a decisão de transporte e produziria comparação sem integração reproduzível. O escopo permanece restrito ao laboratório e reutiliza matriz, agrupamento e avaliação existentes.

- Planejamento: carga M, complexidade moderada, dimensão dominante `incerteza`, perfil geral, effort médio.
- Execução do épico: carga G dividido em quatro fatias; complexidade alta, dimensão dominante `acoplamento` (ponte/executor/runner), perfil avançado, effort alto. A primeira fatia é M/alta (`incerteza`), as demais devem ser refinadas após seus achados.
- Habilidades previstas: `spike-e-investigacao` para A; `contratos-de-api` e `test-design` para B/C; `ui-design` se a fatia C alterar controles ou estados de interface; `test-design` e roteiro manual para D. Recarregar as skills `.agents/skills/` vigentes ao abrir cada tarefa.
- Verificação do plano nesta sessão: inspeção dos contratos e do processo Mentor; `node mentor.mjs verificar` após a gravação. Os gates de produto e validação manual pertencem às tarefas futuras, não ao rascunho.

## Promoção e destino

Antes de executar, transformar uma fatia por vez em tarefa formal pelo Mentor, rever este plano diante dos achados da fatia A e criar ADR/análise de impacto se for confirmada uma nova fronteira de runtime. Não reservar IDs à mão nem inferir que o plano registrado autoriza implementação.

## Navegação

- [Índice das fatias](fatias/README.md)
- [A · Spike](fatias/a-spike-contrato-e-ponte-local.md)
- [B · Adaptador](fatias/b-adaptador-python-ortools.md)
- [C · Integração](fatias/c-receita-async-no-laboratorio.md)
- [D · Comparação](fatias/d-benchmark-e-validacao.md)

<!-- mentor:plano:fim -->

## Plano Detalhado de Implementação (Fatia C · TASK-RF-092)

### 1. Arquitetura e Contrato Assíncrono
- **Suporte a `Promise<RecipeExecutionResult>` em `Recipe.execute`**:
  - Em `__utilidades-back-office__/routing-lab/core/recipe.ts`, a assinatura de `Recipe.execute` passa a ser `RecipeExecutionResult | Promise<RecipeExecutionResult>`, permitindo que receitas remotas ou baseadas em I/O executem de forma assíncrona.
  - O contrato de `RecipeBudget` ganha opcionalmente `readonly abortSignal?: AbortSignal`, permitindo que o cancelamento cooperativo seja propagado até as chamadas HTTP/REST do solver sem vazamento de Promises ativas.
  - Em `__utilidades-back-office__/routing-lab/core/runner.ts`, a invocação no loop de receitas passa a ser `const execResult = await recipe.execute(ctx);`, com repasse seguro de `abortSignal` através de `ctx.budget.abortSignal`. Nenhuma receita síncrona existente é afetada, pois `await` resolve síncronos e assíncronos de forma transparente.

### 2. Módulo Canônico de Receitas OR-Tools (`algorithms/ortoolsRecipe.ts`)
- Criação do novo artefato `__utilidades-back-office__/routing-lab/algorithms/ortoolsRecipe.ts` contendo:
  - `runOrtoolsIndividual(ctx: RecipeExecutionContext, params?: OrtoolsParameters): Promise<RecipeExecutionResult>`
  - `runOrtoolsGrouped(ctx: RecipeExecutionContext, params?: OrtoolsParameters): Promise<RecipeExecutionResult>`
- **Mapeamento de Matriz e Custos**:
  - Para `individual`: os itens são as entregas (`ctx.scenario.deliveries`). A matriz de custos é derivada diretamente da matriz dirigida do motor ativo (`ctx.matrix.getDuration(a, b)`).
  - Para `grouped`: os itens são as paradas (`ctx.stops`). A matriz de custos é derivada da `stopMatrix` veicular (`ctx.matrix.getDuration(a, b)`), com tempos de serviço modelados por parada.
- **Resolução de Endpoints**:
  - Início fixo mapeado via `startIndex` para o nó correspondente do endpoint de partida.
  - Fim fixo mapeado via `endIndex` para o nó correspondente do endpoint de término.
  - Endpoints livres mapeados sem restrição (dummy nodes do TSP aberto no servidor Python).
- **Consumo do Adaptador HTTP**:
  - Utiliza `solveWithOrtoolsService` de `__utilidades-back-office__/routing-lab/providers/ortoolsClient.ts`.
  - Tratamento defensivo: se o serviço estiver offline, em timeout ou retornar erro, não gera exceptions não-tratadas; retorna sequência vazia com diagnósticos claros ("Serviço local OR-Tools offline em 127.0.0.1:5050. Inicie com python ...").

### 3. Registro Canônico e Categorização
- **No `LabRegistry` (`core/registry.ts`)**:
  - Registro de duas receitas canônicas padrão:
    - `ortools-individual-v1`: "Google OR-Tools (Individual - TSP Aberto)", com `capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES`, `parameters: { timeLimitSec: 10, firstSolutionStrategy: "AUTOMATIC", localSearchMetaheuristic: "GUIDED_LOCAL_SEARCH" }`.
    - `ortools-grouped-v1`: "Google OR-Tools (Paradas Agrupadas)", com `groupingMode: "adapted"`, `capabilities: ADAPTED_GROUPED_CAPABILITIES` e parâmetros idênticos.
- **Categorização Operacional**:
  - `categorizeAttempt` classifica `ortools-individual-v1` em `individual` e `ortools-grouped-v1` em `grouped`.
  - Alimenta normalmente o ranking de coortes e o Dossiê de Trade-off sem quebrar elegibilidade.

### 4. Interface do Usuário (`RecipeCatalog.tsx`, Labels e Ajuda)
- Em `__utilidades-back-office__/routing-lab/browser/components/RecipeCatalog.tsx`:
  - Exibição de badge/selo de família: "Solver Combinatorial / OR-Tools" para receitas da família OR-Tools.
  - Exibição dos parâmetros ativos (`timeLimitSec`, `metaheuristic`).
  - Indicador de status do serviço Python local (`checkOrtoolsServiceHealth`), mostrando se o runtime local em `127.0.0.1:5050` está online ou offline com verificação assíncrona não-bloqueante.
- Em `__utilidades-back-office__/routing-lab/browser/recipeHelp.ts`:
  - Documentação amigável do funcionamento do OR-Tools (como funciona, objetivo, limitações e exemplo) para o diálogo de ajuda.

### 5. Web Worker e CLI
- Em `__utilidades-back-office__/routing-lab/browser/lab.worker.ts`:
  - Execução assíncrona natural no Web Worker via `fetch` REST para `127.0.0.1:5050` sem bloquear a renderização da UI.
  - Propagação do sinal de cancelamento da rodada (`currentAbortController.signal`).
- Em `__utilidades-back-office__/routing-lab/node/run.ts`:
  - Execução transparente via CLI com o mesmo cliente HTTP.

### 6. Estratégia de Testes Automatizados
- `__utilidades-back-office__/routing-lab/algorithms/ortoolsRecipe.test.ts`:
  - Testes com mock de `solveWithOrtoolsService` cobrindo modalidade individual, modalidade agrupada, endpoints fixos/livres, timeout/cancelamento e resiliência a serviço offline.
- `__utilidades-back-office__/routing-lab/core/runner.test.ts`:
  - Teste de regressão garantindo que receitas assíncronas executem no pipeline padrão com cálculo neutro de métricas físicas.
- `__utilidades-back-office__/routing-lab/browser/components/RecipeCatalog.test.tsx`:
  - Testes de renderização da família de solvers combinatoriais, badges e parâmetros.
- `__utilidades-back-office__/routing-lab/browser/lab.worker.test.ts`:
  - Teste de integração do worker despachando e completando receitas assíncronas.
- `__utilidades-back-office__/routing-lab/node/run.test.ts`:
  - Teste de execução CLI com receitas do catálogo.

## Desfecho e Validação Real

A Fatia C (`TASK-RF-092`) integrou com sucesso as receitas assíncronas do Google OR-Tools ao Laboratório de Roteirização (`routing-lab`), preservando rigorosamente os contratos neutros de matriz dirigida e avaliação física do laboratório.

### 1. Comportamento Real e Execução Automatizada
- **Execução Assíncrona Neutra**: O contrato de `Recipe.execute` agora aceita `Promise<RecipeExecutionResult> | RecipeExecutionResult`. No `runner.ts` e no `lab.worker.ts`, a execução de receitas assíncronas transcorre de forma transparente e não-bloqueante, suportando cancelamento cooperativo através de `ctx.budget.abortSignal`.
- **Modalidades Individual e Agrupada**: As duas receitas (`ortools-individual-v1` e `ortools-grouped-v1`) foram registradas no `defaultLabRegistry`. A modalidade individual otimiza a ordem direta das entregas como TSP aberto/fechado; a modalidade agrupada otimiza a sequência das âncoras viárias das paradas com tempo de serviço modelado (`computeDeliveryServiceSeconds`).
- **Resiliência e Fallback Gracioso**: Na ausência do serviço Python local ativo na porta 5050 ou em caso de erro na comunicação, o adaptador não lança erros fatais; retorna solução com diagnósticos claros e instrucionais para inicialização do serviço.
- **Catálogo, Edição e Health Check**:
  - O componente `RecipeCatalog` exibe o badge "Solver Combinatorial / OR-Tools", os parâmetros configuráveis em chips (Métrica, Limite, Busca e Início) e um indicador de integridade do runtime Python local (`127.0.0.1:5050`), verificado assincronamente sem bloquear a renderização.
  - O modal de edição/variante de receitas (`RecipeEditorModal`) conta com painel especializado para o Google OR-Tools, substituindo inputs de texto livre por selects semânticos com rótulos explicativos em português: Métrica Objetivo (`costMetric`: tempo vs distância), Estratégia Inicial (`firstSolutionStrategy`), Metaheurística de Busca Local (`localSearchMetaheuristic`) e Tempo Limite (`timeLimitSec`: 2s, 5s, 10s, 15s, 30s, 60s).
- **Validação Prática na Interface Web do Laboratório**:
  - Teste executado no navegador com cenário de 24 paradas agrupadas sob a fórmula `preset-balanced-time`.
  - A receita `Google OR-Tools (Paradas Agrupadas) (v1)` executou com sucesso (✅ Concluída), consumindo 10.169 ms de CPU (respeitando o limite de 10s do Guided Local Search), obtendo score de `12118.17s` e 7.40 km veiculares, participando normalmente do ranking operacional ao lado das heurísticas clássicas (Inserção Mais Econômica em 1º com 12086.64s, SPIKE em 2º com 12095.94s, Relocate em 3º com 12098.56s).
  - Demonstração empírica de neutralidade: a mesma régua de avaliação física avaliou todas as soluções, comprovando a robustez da integração assíncrona.

### 2. Armadilhas Técnicas e Aprendizados
- **Invariantes do Modelo de Paradas e Entregas**: Entregas normais (`NormalizedDelivery`) não armazenam `serviceTimeSeconds` estaticamente. Os tempos de serviço devem ser calculados a partir dos pacotes e das premissas operacionais através de `computeDeliveryServiceSeconds(delivery, assumptions)`.
- **Prevenção de Efeitos Colaterais em Efeitos React**: Chamadas síncronas a `setState` no corpo de `useEffect` violam as novas regras do React compiler/eslint (`react-hooks/set-state-in-effect`). O estado inicial do health check deve ser inferido de forma lazy/derivada no `useState`, mantendo o `useEffect` puramente para sincronização com a rede externa.
- **Tipagem Estrita de Matriz e Políticas de Extremidades**: A interface `DirectedDistanceMatrix` expõe métodos funcionais (`getDistance`, `getDuration`, `getEntry`) em vez de matrizes brutas expostas em arrays. Em testes de mock, propriedades extras não permitidas devem ser omitidas para conformidade com `tsc -b`.

### 3. Resultado dos Gates
- **tipos**: APROVADO (`tsc -b` executado sem erros).
- **lint**: APROVADO (`eslint .` executado sem erros após ajustes mecânicos e Prettier).
- **testes**: APROVADO (74 suítes, 658 testes passando sem falhas).
- **build**: APROVADO (`vite build` concluído com sucesso e artefatos de produção gerados).
- **revisão de task**: APROVADO (14 arquivos examinados, 0 achados bloqueantes).

```json mentor:memoria
{
  "resultado": "Fatia C (TASK-RF-092) concluída: contrato assíncrono para receitas de roteirização, implementação das receitas ortools-individual-v1 e ortools-grouped-v1, catálogo com família de solvers combinatoriais, health check não-bloqueante do runtime Python, modal de edição especializado com selects ricos para parâmetros algorítmicos e 100% dos testes e gates aprovados.",
  "aprendizados": [
    "A interface Recipe.execute com suporte a Promise permite integrar solvers externos locais via HTTP/REST mantendo perfeita paridade entre Web Worker do navegador e ambiente CLI do Node.",
    "Parâmetros algorítmicos combinatoriais devem ser expostos via selects semânticos com termos explicativos em português no RecipeEditorModal para eliminar erros de digitação e empoderar o operador na criação de variantes.",
    "Tempos de serviço de paradas agregadas devem ser calculados via computeDeliveryServiceSeconds para refletir fielmente o volume de pacotes e o tempo base da política operacional.",
    "Estados de checagem externa em componentes React devem usar inicializadores lazy de useState em vez de disparar setState síncrono no primeiro render dentro de useEffect."
  ],
  "limites_conhecidos": [
    "A execução das receitas OR-Tools depende do runtime Python local em 127.0.0.1:5050; quando offline, a receita gera diagnóstico instrucional sem abortar a suíte do laboratório.",
    "O benchmark comparativo sistemático entre as heurísticas existentes e o OR-Tools será executado na Fatia D (d-benchmark-e-validacao.md)."
  ]
}
```

