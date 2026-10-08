# TASK-SPIKE-007 · Spike de contrato, status e ponte local do OR-Tools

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

## Estudo de Engenharia da Fatia A (Spike)

### Pergunta Central e Hipótese
- **Pergunta:** Como estruturar a ponte entre o laboratório (Web Worker no navegador e CLI no Node.js) e o runtime Python do Google OR-Tools para executar o sequenciamento combinatório sem travar a interface e preservando paridade de execução?
- **Hipótese:** Um protocolo JSON estrito e versionado consumido via endpoint HTTP local leve (`http://127.0.0.1:5050`) atende tanto o Web Worker do navegador (via `fetch` assíncrono nativo) quanto o CLI do Node.js, com detecção rápida de serviço offline e sem invocar subprocessos inacessíveis na sandbox do navegador.

### Escopo e Arquivos da Fatia
1. `__utilidades-back-office__/routing-lab/spikes/ortools/contracts.ts`:
   - Schemas e interfaces TypeScript (`OrtoolsSolveRequest`, `OrtoolsSolveResponse`, `OrtoolsSolverStatus`).
   - Contrato discriminatório: diferenciação entre `SUCCESS` (viável via metaheurística), `TIMEOUT` (tempo limite esgotado) e `INFEASIBLE`.
2. `__utilidades-back-office__/routing-lab/spikes/ortools/fixtures/syntheticMatrix.ts`:
   - Matriz sintética dirigida assimétrica 4x4 e 5x5, com início fixo, término aberto (dummy end) e término fixo, livre de qualquer dado pessoal ou dependência de mapa.
3. `__utilidades-back-office__/routing-lab/spikes/ortools/spike_solver.py`:
   - Script exploratório comprovando a resolução de matriz dirigida usando `pywrapcp`, callbacks inteiros escalados, dummy node para TSP aberto e metaheurística `GUIDED_LOCAL_SEARCH`.
4. `__utilidades-back-office__/routing-lab/spikes/ortools/spike.test.ts`:
   - Teste automatizado em Vitest validando a integridade dos contratos, paridade de índices de nós e validação de rota assimétrica.
5. `__utilidades-back-office__/routing-lab/spikes/ortools/README.md`:
   - Parecer técnico com recomendação arquitetural da ponte, ciclo de vida do serviço local, tolerância a falhas e subsídio para as Fatias B e C.

## Desfecho e Validação Real

### 1. Comportamento Real Observado
- Os contratos tipados foram formalizados em `__utilidades-back-office__/routing-lab/spikes/ortools/contracts.ts` com validação de invariantes (matriz quadrada, valores finitos e não-negativos, identificadores únicos e limites de índice).
- A fixture sintética assimétrica em `__utilidades-back-office__/routing-lab/spikes/ortools/fixtures/syntheticMatrix.ts` provou a sensibilidade do algoritmo à direção: a rota ótima D -> A -> B -> C custa 450, enquanto a ordem invertida custa 2300.
- A execução do solver Python em `__utilidades-back-office__/routing-lab/spikes/ortools/spike_solver.py` via virtualenv local resolveu o TSP aberto exatamente na sequência esperada `['depot', 'delivery_A', 'delivery_B', 'delivery_C']` com custo veicular de 450.0 e duração de busca de ~2s com Guided Local Search.
- Todos os 6 testes unitários em `__utilidades-back-office__/routing-lab/spikes/ortools/spike.test.ts` passaram com sucesso via Vitest.

### 2. Armadilhas Técnicas e Peculiaridades de Ambiente
- **Mapeamento de Status:** No protótipo original (`valhalla-teste`), qualquer rota retornada recebia o rótulo `OPTIMAL`. O OR-Tools retorna `routing.status() == 1` (`ROUTING_SUCCESS`), que significa que uma solução viável respeitando as restrições foi encontrada, mas Guided Local Search é uma metaheurística e não emite prova formal de gap zero. O spike corrigiu isso, adotando `SUCCESS` / `ROUTING_SUCCESS` sem falso ótimo.
- **Escalamento de Custos:** A API do OR-Tools em C++/Python opera com inteiros para avaliação de arco (`int64`). Para matrizes com valores decimais de tempo ou distância, é indispensável multiplicar por um fator de escala (ex.: 100) no callback de trânsito e reescalar no resultado, evitando perda de precisão ou truncamento prematuro.
- **Paridade Web Worker vs CLI:** O Web Worker não pode invocar `child_process`. Portanto, a ponte local via HTTP REST (`http://127.0.0.1:5050`) é a única que atende simultaneamente o navegador e o CLI sem duplicar o código do adaptador.

### 3. Memória Operacional Estruturada
```json mentor:memoria
{
  "resultado": "Spike concluido com sucesso, comprovando a integracao de OR-Tools em matriz dirigida assimetrica e definindo a ponte via servico local HTTP.",
  "aprendizados": [
    "OR-Tools exige custos inteiros escalados no callback para nao truncar decimais",
    "Dummy node com custo zero em todas as origens modela perfeitamente TSP aberto com termino livre",
    "Status ROUTING_SUCCESS nao equivale a prova formal de otimo matematico",
    "Ponte HTTP local garante paridade entre Web Worker do browser e CLI"
  ],
  "limites_conhecidos": [
    "Execucao depende do servico local Python/ortools estar ativo na porta local para que a receita responda na UI"
  ]
}
```


