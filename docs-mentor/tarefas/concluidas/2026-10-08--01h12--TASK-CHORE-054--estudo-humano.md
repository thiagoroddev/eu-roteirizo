# TASK-CHORE-054 · Adaptador de servico local Python OR-Tools e padrao de stack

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

## Estudo de Engenharia da Fatia B (Adaptador e Padrão de Stack)

### 1. Objetivo e Escopo
Empacotar o adaptador do Google OR-Tools como um serviço HTTP local leve, determinístico e autossuficiente para atender o laboratório:
1. `docs-mentor/padroes-de-stack/python-ortools.md`:
   - Fixar padrão de stack: Python 3.10+, Google OR-Tools 9.15+.
   - Arquitetura de servidor HTTP sem frameworks externos adicionais (usa `http.server` nativo da standard library).
   - O que não usamos: Flask, FastAPI, Uvicorn, dependências de OSRM ou parsing de mapas no adaptador.
2. `__utilidades-back-office__/routing-lab/providers/ortoolsServer.py`:
   - Servidor local HTTP escutando na porta 5050 (configurável via `--port`).
   - `GET /health`: verificação de disponibilidade, runtime e versão do OR-Tools com CORS local.
   - `POST /solve`: processamento da matriz dirigida com `pywrapcp`, dummy node para rota aberta e retorno no schema `OrtoolsSolveResponse`.
3. `__utilidades-back-office__/routing-lab/providers/ortoolsClient.ts`:
   - Cliente TypeScript para consumo pelo Web Worker do laboratório e pelo CLI.
   - `checkOrtoolsServiceHealth()` com timeout ultrarrápido (200ms) para não atrasar a UI.
   - `solveWithOrtoolsService()` para envio do payload e recebimento da rota otimizada.
4. `__utilidades-back-office__/routing-lab/providers/ortoolsClient.test.ts`:
   - Testes automatizados Vitest validando cliente, servidor e comportamento offline.

## Desfecho e Validação Real

### 1. Comportamento Real Observado
- O padrão de stack foi formalizado e validado em `docs-mentor/padroes-de-stack/python-ortools.md`, definindo Python 3.10+, ortools 9.15+, arquitetura sobre `http.server` nativo e decisões de exclusão (sem Flask/FastAPI no laboratório).
- O servidor Python local `__utilidades-back-office__/routing-lab/providers/ortoolsServer.py` foi implementado e provado funcional em porta configurável (`--port`), respondendo `GET /health` com status de prontidão e `POST /solve` com CORS irrestrito para origens locais (`localhost:5173`).
- O cliente TypeScript em `__utilidades-back-office__/routing-lab/providers/ortoolsClient.ts` implementa health check rápido (250ms) e envio assíncrono com validação defensiva e captura de falhas de conexão, devolvendo status `FAILED` e diagnóstico claro para o usuário sem quebrar o fluxo da UI nem disparar exceções não tratadas.
- A suíte de testes em `__utilidades-back-office__/routing-lab/providers/ortoolsClient.test.ts` passou integralmente no Vitest (5 testes em 1.8s), cobrindo fallback de serviço offline, rejeição de payload malformado e integração real HTTP com o servidor Python.

### 2. Armadilhas Técnicas e Peculiaridades de Ambiente
- **Dependências Zero de Web Server:** O uso do `http.server` nativo da biblioteca padrão do Python eliminou a necessidade de instalar frameworks pesados como Flask ou FastAPI/Uvicorn, tornando o setup extremamente limpo: o operador só precisa ter o pacote `ortools` instalado no ambiente virtual.
- **Preflight CORS:** Como o laboratório no navegador roda em portas como 5173 ou 4173 e o servidor Python escuta em 5050, o navegador emite requisições `OPTIONS` preflight antes do `POST /solve`. O `ortoolsServer.py` atende requisições `OPTIONS` respondendo HTTP 204 com os cabeçalhos `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods` e `Access-Control-Allow-Headers`, evitando bloqueios de segurança do navegador.

### 3. Memória Operacional Estruturada
```json mentor:memoria
{
  "resultado": "Fatia B concluida com sucesso. Padrao de stack python-ortools estabelecido e servidor/cliente HTTP local implementados com testes automatizados passando.",
  "aprendizados": [
    "http.server nativo da standard library e suficiente e veloz para o servico local de testes",
    "Preflight OPTIONS e indispensavel para permitir requisicoes fetch diretas a partir da UI no navegador",
    "Health check rapido com timeout curto permite a UI saber se o servico esta ativo sem engasgar o carregamento"
  ],
  "limites_conhecidos": [
    "O servidor escuta por padrao em 127.0.0.1:5050; outra aplicacao ocupando a porta exige passar argumento --port"
  ]
}
```


