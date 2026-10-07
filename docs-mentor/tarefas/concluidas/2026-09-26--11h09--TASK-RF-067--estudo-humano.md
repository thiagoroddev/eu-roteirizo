# TASK-RF-067 · Refinar sequências dirigidas de paradas pelo objetivo comum

Plano de referência: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/d2b-refinadores.md`

---

## 1. Contexto e Problema de Engenharia

Na Fatia D2a (`TASK-RF-066`), implementamos os construtores heurísticos sobre paradas (`algorithms/stopConstructors.ts`: Nearest Neighbor, Cheapest Insertion e Baseline de Importação) e o avaliador de objetivo efetivo (`core/objective.ts`).

Agora, na **Fatia D2b** (`TASK-RF-067`), o objetivo é introduzir os algoritmos de **refinamento e busca local (Local Search)** sobre paradas:
1. **2-opt Dirigido sobre Paradas (`runTwoOptStops`)**: em grafos com assimetria viária real (mãos únicas e conversões), a inversão de um segmento `[i ... j]` inverte o sentido de circulação dos arcos internos. O refinador deve reavaliar os arcos invertidos pelo objetivo efetivo da receita (`recipe.objectiveFormula`), garantindo melhoria monotônica estrita.
2. **Relocate / Or-opt 1 sobre Paradas (`runRelocateStops`)**: remove uma parada da posição `i` e a insere na posição `j` sem alterar a orientação dos arcos restantes, sendo imune a penalidades de inversão viária em malhas com trânsito de mão única.
3. **Composição Adaptada Multi-Start (`runSpikeGroupedLab`)**: combinação heurística multi-start que explora diferentes nós iniciais e aplica construtor + refinamento local, registrando o orçamento de operações total e soluções incumbentes válidas.
4. **Preservação de Invariância Pedestre (C3/F0)**: durante as permutações veiculares de busca local, a partição de entregas para paradas permanece fixa; os custos pedestres internos não mudam com a ordem das paradas veiculares. O algoritmo explora deltas veiculares com o objetivo efetivo sem desmembrar grupos nesta fase.
5. **Respeito Incondicional a Extremos**: extremos de partida fixa (`fixedDelivery`), término fixo (`fixedDelivery`), partidas externas (`externalCoordinate`) e retornos (`returnToOrigin`) permanecem travados em suas posições regulamentares; qualquer troca que os viole é descartada.
6. **Explicabilidade (`core/trace.ts`)**: diferenciação explícita entre decisões observadas em busca (`kind: "observed_decision"`) e reconstruções de sequência a posteriori (`kind: "reconstructed_sequence"`).

**Nome do Problema:** *Goal-driven Directed Local Search (2-opt & Relocate) on Clustered Multi-modal Vehicle-Pedestrian Stops*.

---

## 2. Alternativas Profissionais Analisadas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| **A. 2-opt Simétrico Ingênuo (reavalia apenas bordas $u \to v$)** | Muito rápido ($O(1)$ por movimento) | Falsa melhoria: em mão única, a inversão de nós intermediários pode ser inviável ou muito mais longa no trânsito real | **Rejeitada** |
| **B. Desmembrar e recombinar membros de paradas durante a busca local** | Espaço de busca maior | Viola a separação em camadas D1/D2; requer recalcular circuitos pedestres a cada iteração (alto custo de CPU) | **Rejeitada nesta fatia** (previsto para etapas avançadas de pós-processamento) |
| **C. Refinadores Dirigidos sobre Paradas (`algorithms/stopRefiners.ts`) com Objetivo Efetivo e Invariância Pedestre** | Monotonia estrita no trânsito real; respeita assimetria viária; preserva âncoras e integridade pedestre; testável isoladamente | Custo de reavaliação de arcos intermediários no 2-opt dirigido ($O(K)$ por movimento) controlado por orçamento | **Recomendada e Adotada** |

---

## 3. Arquitetura e Contratos

```mermaid
flowchart TD
    InitialTour["Sequência Inicial de Paradas (stopIds: string[])"] --> Refiners["Stop Refiners (algorithms/stopRefiners.ts)"]
    Objective["EffectiveObjectiveEvaluator (core/objective.ts)"] --> Refiners
    Matrix["DirectedDistanceMatrix"] --> Refiners
    Endpoints["ScenarioEndpoints"] --> Refiners
    Budget["BudgetOptions (maxOperations)"] --> Refiners

    Refiners --> TwoOpt["runTwoOptStops"]
    Refiners --> Relocate["runRelocateStops"]
    Refiners --> SpikeGrouped["runSpikeGroupedLab"]

    TwoOpt --> BestTour["Melhor Sequência Incumbente de Paradas"]
    Relocate --> BestTour
    SpikeGrouped --> BestTour

    BestTour --> Trace["Decision Traces (observed_decision vs reconstructed_sequence)"]
```

### 3.1. `algorithms/stopRefiners.ts` (Novo)
- `interface StopRefinerContext`:
  - `readonly stops: readonly LabStop[];`
  - `readonly matrix: DirectedDistanceMatrix;`
  - `readonly endpoints: ScenarioEndpoints;`
  - `readonly objective: EffectiveObjectiveEvaluator;`
  - `readonly budget?: BudgetOptions;`
  - `readonly captureDecisionTrace?: boolean;`
  - `readonly deliveries?: readonly NormalizedDelivery[];`
- `runTwoOptStops(initialTour: readonly string[], context: StopRefinerContext): StopRefinerResult`:
  - Aplica inversão de segmentos $[i \dots j]$ respeitando extremos fixados.
  - Reavalia a rota completa ou arcos afetados usando `objective.evaluateStepCost`.
  - Aceita apenas melhorias estritas ($\text{novoCusto} < \text{custoAtual} - 10^{-6}$).
  - Interrupção por orçamento mantém a última solução completa (incumbente válida).
- `runRelocateStops(initialTour: readonly string[], context: StopRefinerContext): StopRefinerResult`:
  - Move uma parada inteira da posição $i$ para a posição $j$.
  - Preserva extremos fixados e partida externa.
  - Aceita apenas reduções estritas do objetivo efetivo.
- `runSpikeGroupedLab(context: StopRefinerContext, options?: { multiStartAttempts?: number }): StopRefinerResult`:
  - Executa multi-start com construtor NN/Inserção sobre diferentes pontos de partida e aplica refino (Relocate/2-opt).
  - Mantém rastreabilidade cumulativa de operações avaliadas.

### 3.2. `core/trace.ts` (Modificar)
- Garantir a diferenciação tipada `StepTraceKind = "observed_decision" | "reconstructed_sequence"`.
- Implementar construtor de traces de busca local: `createObservedDecisionTrace(...)`.

### 3.3. `core/registry.ts` e `core/registry.test.ts` (Modificar)
- Registrar variantes canônicas agrupadas:
  - `two-opt-grouped-v1`: NN sobre paradas + 2-opt dirigido (`optimizesObjective: true`, `groupingMode: "adapted"`).
  - `relocate-grouped-v1`: NN sobre paradas + Relocate (`optimizesObjective: true`, `groupingMode: "adapted"`).
  - `spike-grouped-lab-v1`: Composição multi-start agrupada (`optimizesObjective: true`, `groupingMode: "adapted"`).
- Teste do catálogo validando as 13 receitas canônicas e capacidades.

---

## 4. Critérios de Aceite e Verificação Técnica

1. **`stopRefiners.test.ts > refinamento usa objetivo local sem herdar pesos de outra receita ou da comparação`**
   - O refinamento avalia melhorias exclusivamente com base na fórmula própria fornecida (`context.objective`), sem ser afetado por alterações em pesos globais de rodada.
2. **`stopRefiners.test.ts > 2-opt em matriz assimétrica reavalia arcos invertidos`**
   - Em cenário onde inverter as pontas pareceria vantajoso se a malha fosse simétrica, mas os arcos intermediários possuem custo assimétrico excessivo (mão única longa), o algoritmo rejeita o movimento e mantém a rota ótima dirigida.
3. **`stopRefiners.test.ts > não aceita melhora aparente que viola extremo ou cobertura`**
   - Início e término fixos não são realocados nem invertidos; nenhuma parada é omitida ou duplicada.
4. **`stopRefiners.test.ts > interrupção por operações mantém última incumbente completa`**
   - Quando o orçamento de operações se esgota no meio de uma iteração, o algoritmo retorna a melhor solução completa encontrada até então, sem soluções parciais ou corrompidas.
5. **`stopRefiners.test.ts > partição fixa conserva membros e custos internos`**
   - Verifica que os membros agrupados e custos internos de caminhada/atendimento de cada parada permanecem intactos após a busca local.
6. **`trace.test.ts > diferencia eventos observados e reconstrução da solução final`**
   - Valida que `kind === "observed_decision"` é emitido para eventos reais de busca/melhoria e `kind === "reconstructed_sequence"` para navegação explicada da solução.

---

## 5. Proporcionalidade e Riscos

- **Proporcionalidade:**
  - *Pediram:* Refinar sequências dirigidas de paradas pelo objetivo comum.
  - *Proponho:* Criar `algorithms/stopRefiners.ts` em TypeScript nativo puro, reutilizando as estruturas de `core/objective.ts` e `core/trace.ts` já homologadas nas fatias D1 e D2a.
  - *Justificativa:* Proporcional ao escopo do problema; zero dependências externas ou solvers pesados; isolamento total das receitas individuais e referências históricas.
- **Riscos e Mitigações:**
  - *Risco:* Explosão combinatória $O(N^2)$ ou $O(N^3)$ em instâncias grandes de paradas.
  - *Mitigação:* Orçamento de operações estrito (`BudgetOptions.maxOperations`), verificação precoce de cancelamento (`budgetController`) e término com a melhor solução incumbente válida.
  - *Risco:* Loops infinitos devido a imprecisões numéricas de ponto flutuante.
  - *Mitigação:* Tolerância numérica explícita $\epsilon = 10^{-6}$ para aceitação de melhorias ($\Delta < -\epsilon$).

---

## 6. Arquivos a Criar e Modificar

1. `__utilidades-back-office__/routing-lab/algorithms/stopRefiners.ts` *(NOVO)*
2. `__utilidades-back-office__/routing-lab/algorithms/stopRefiners.test.ts` *(NOVO)*
3. `__utilidades-back-office__/routing-lab/core/trace.ts` *(MODIFICAR)*
4. `__utilidades-back-office__/routing-lab/core/trace.test.ts` *(MODIFICAR)*
5. `__utilidades-back-office__/routing-lab/core/registry.ts` *(MODIFICAR)*
6. `__utilidades-back-office__/routing-lab/core/registry.test.ts` *(MODIFICAR)*

---

## 7. Desfecho e Validação Real

### 7.1. Comportamento Real Observado
- **Refinadores Locais Dirigidos (`algorithms/stopRefiners.ts`)**:
  - `runTwoOptStops`: implementado com reavaliação de rota completa e tolerância numérica $\epsilon = 10^{-6}$. Em cenários com forte assimetria viária (ruas de mão única onde o percurso reverso tem custo muito superior), o algoritmo detecta que a inversão dos arcos internos encarece a solução global e rejeita a troca, preservando a melhor solução monotônica. Extremos de partida fixa, término fixo e retornos são preservados incondicionalmente.
  - `runRelocateStops`: implementado com operador Or-opt 1 (deslocamento de nós inteiros sem inversão da orientação de circulação). Remove uma parada da posição de origem e testa sua inserção em todas as posições viáveis, respeitando os extremos fixados e aceitando apenas melhorias estritas do objetivo efetivo.
  - `runSpikeGroupedLab`: composição adaptada multi-start explorando diferentes nós de largada, gerando soluções iniciais via construtor (Nearest Neighbor / Inserção) e aplicando refinamentos locais sucessivos (Relocate e 2-opt), contabilizando o orçamento cumulativo de operações e mantendo a melhor incumbente completa em interrupções por limite de passos.
- **Invariância Pedestre (C3/F0)**:
  - Comprovada nos testes unitários: a partição de entregas para paradas e os circuitos a pé internos de cada parada permanecem rigorosamente conservados durante todas as permutações veiculares da busca local.
- **Explicabilidade Diferenciada (`core/trace.ts`)**:
  - Implementado `createObservedDecisionTrace` e tipagem estrita `StepTraceKind = "observed_decision" | "reconstructed_sequence"`, permitindo que os visualizadores de rota distingam com clareza eventos reais de decisão em tempo de busca de simples reconstruções post-hoc de solução final.
- **Catálogo de Receitas (`core/registry.ts`)**:
  - Adicionadas 3 receitas canônicas adaptadas para paradas (`two-opt-grouped-v1`, `relocate-grouped-v1`, `spike-grouped-lab-v1`), elevando o catálogo para 13 receitas canônicas devidamente registradas e testadas.

### 7.2. Armadilhas Técnicas e Aprendizados da Sessão
1. **Assimetria Viária no 2-opt Dirigido**: No TSP simétrico euclidiano clássico, o delta de um movimento 2-opt depende exclusivamente de 4 vértices ($u, u+1, v, v+1$). Na malha viária real com sentidos obrigatórios, conversões proibidas e vias expressas de mão única, inverter o miolo $[i \dots j]$ inverte todos os arcos intermediários, onde o retorno pode exigir voltas quilométricas. A reavaliação dirigida exata com `evaluateTourTotalCost` e tolerância $\epsilon = 10^{-6}$ é indispensável para evitar regressões ilusórias.
2. **Orçamento de Operações e Incumbente Válida**: Durante buscas locais intensivas, o teto de operações (`budget.maxOperations`) pode ser atingido a qualquer momento. Garantir que a interrupção retorne a última solução incumbente completa e válida impede que o sistema descarte melhorias parciais já consolidadas ou gere rotas incompletas.
3. **Execução de Comandos com Aspas Aninhadas no PowerShell**: No ambiente Windows/PowerShell, passar comandos de teste com aspas aninhadas via argumentos do CLI requer cuidado na sintaxe de aspas simples/duplas para evitar que o interpretador do PowerShell descarte aspas internas antes de repassá-las ao processo do Node.js.

### 7.3. Desfecho dos Gates e Conclusão
A bateria de gates automáticos do Mentor CLI foi executada com 100% de aprovação:
- **Tipos (`npm run typecheck`)**: APROVADO (zero erros de tipagem TypeScript).
- **Lint (`npm run lint`)**: APROVADO (zero violações ESLint).
- **Testes (`npm run test:run`)**: APROVADO (suíte completa com todos os testes passando em 177.1s).
- **Build (`npm run build`)**: APROVADO (geração de bundle de produção Vite sem erros em 44.2s).
- **Validação Manual**: Dispensada com base no perfil enxuto do projeto (módulo analítico de laboratório sem impacto em persistência de produção ou UI crítica).

Todos os 6 critérios de aceite foram evidenciados com código 0 no CLI e a fatia D2b cumpre integralmente os requisitos para encerramento.
