# TASK-RF-051 · Receitas, editor de formulas e algoritmos classicos do laboratorio

## Planejamento

# Plano de Implementação · Fatia C: Receitas, Editor de Fórmulas e Algoritmos Clássicos do Laboratório (TASK-RF-051)

Este documento detalha o planejamento técnico minucioso da **Fatia C** do Laboratório de Roteirização Experimental (`routing-lab`), conforme especificado em `docs-mentor/rascunhos/planejamentos/2026-09-19--planejamento-laboratorio-roteirizacao/` e formalizado na tarefa aberta [`TASK-RF-051`].

> [!IMPORTANT]
> **Regra de Execução**: Nenhum código desta fatia será implementado antes da autorização expressa do plano pelo usuário ("Faça o planejamento individual de cada fatia para ser detalhista e minucioso em cada uma. só prossiga com implementação após autorização do plano").

---

## 1. Escopo e Objetivos da Fatia C

A Fatia C entrega o núcleo de resolução e configuração heurística do laboratório:
1. **Contratos de Capacidades e Receitas**: Definição declarativa das características operacionais de cada algoritmo (suporte a políticas de extremos, fórmulas, orçamentos e ausência explícita de agrupamento nesta fase individual).
2. **Editor e Validador de Fórmulas Declarativas**: Motor puramente aritmético e tipado para cálculo da função objetivo. Sem uso de `eval()` ou código executável; validação dimensional de unidades (metros vs segundos vs pontos) e alerta explícito sobre termos constantes (ex.: número de paradas em cenário individual de tamanho fixo).
3. **Catálogo/Registro Central (`Registry`)**: Gerenciamento de receitas, fórmulas e presets pré-configurados (`Distância Pura`, `Tempo Modelado`, `Hipótese SPIKE-003`), permitindo duplicação com parâmetros ajustados.
4. **Algoritmos Construtores e Refinadores Clássicos**:
   - `imported-order-individual`: Baseline neutro da ordem original sem modificação.
   - `nearest-neighbor-road-v1`: Construtor guloso respeitando matriz dirigida e extremos.
   - `cheapest-insertion-road-v1`: Construtor de inserção de menor custo incremental.
   - `two-opt-directed-v1`: Refinador local de 2-opt adaptado para grafos dirigidos (reavaliação completa de arcos invertidos).
   - `relocate-v1`: Refinador local de realocação (Or-opt 1) para remuneração de paradas isoladas.
   - `spike003-individual-lab-v1`: Adaptador da heurística composta histórica para as restrições da matriz do laboratório.
5. **Controle Estrito de Orçamento**: Limite de iterações/operações avaliadas em cada algoritmo para garantia de término e repetibilidade.

---

## 2. Arquitetura e Estrutura de Arquivos

Todos os arquivos residem exclusivamente em `__utilidades-back-office__/routing-lab/`, garantindo isolamento total dos módulos públicos do app em `src/`.

```
__utilidades-back-office__/routing-lab/
├── core/
│   ├── capabilities.ts               # Tipagem e contratos de capacidades de receitas
│   ├── recipe.ts                     # Interface de receita, contexto e resultados
│   ├── registry.ts                   # Registro central com catálogo pré-populado
│   └── registry.test.ts              # Testes unitários do registro central
├── formulas/
│   ├── definition.ts                 # Tipagem de termos, métricas e fórmulas
│   ├── validate.ts                   # Validador de consistência e alerta de constantes
│   ├── evaluate.ts                   # Calculador do score e decomposição por termo
│   ├── presets.ts                    # Presets canônicos (distância, tempo, hipótese spike-003)
│   └── formulas.test.ts              # Testes unitários do motor de fórmulas
└── algorithms/
    ├── importedOrder.ts              # Algoritmo baseline da ordem importada
    ├── nearestNeighbor.ts            # Heurística construtora Vizinho Mais Próximo
    ├── cheapestInsertion.ts          # Heurística construtora Inserção Mais Econômica
    ├── twoOptDirected.ts             # Busca local 2-opt para matriz dirigida
    ├── relocate.ts                   # Busca local de realocação de parada (Or-opt 1)
    ├── spikeIndividualLab.ts         # Adaptador da heurística histórica para o laboratório
    └── algorithms.test.ts            # Testes unitários de todos os algoritmos e orçamentos
```

---

## 3. Detalhamento dos Componentes

### 3.1. Contratos de Capacidades e Receitas (`core/capabilities.ts`, `core/recipe.ts`)

- **`RecipeCapabilities`**:
  ```ts
  export interface RecipeCapabilities {
    readonly startPolicyKinds: readonly EndpointPolicyKind[];
    readonly endPolicyKinds: readonly EndpointPolicyKind[];
    readonly supportsFormulas: boolean;
    readonly supportsBudgets: boolean;
    readonly grouping: "none"; // explicitamente ausente nesta fatia
    readonly deterministic: boolean;
  }
  ```
- **`RecipeExecutionContext`**:
  Fornece ao algoritmo acesso a:
  - `scenario`: `Scenario`
  - `matrix`: `DirectedDistanceMatrix`
  - `formula`: `FormulaDefinition`
  - `endpoints`: `ScenarioEndpoints`
  - `budget?`: `{ maxOperations?: number; timeoutMs?: number }`
- **`RecipeExecutionResult`**:
  - `sequence`: Lista de IDs de entrega na ordem resultante.
  - `operationsCount`: Número de permutações/avaliações realizadas.
  - `budgetExhausted`: `true` se o limite de operações foi atingido.
  - `diagnostics`: Lista de mensagens técnicas ou avisos de convergência.

---

### 3.2. Motor de Fórmulas e Presets (`formulas/`)

- **`FormulaDefinition`**:
  Estrutura declarativa com termos ponderados:
  $$\text{Score} = \text{termo\_constante} + \sum_{i} \text{peso}_i \times \text{métrica}_i$$
- **Métricas Suportadas**:
  - `vehicleDistanceMeters` (metros)
  - `vehicleTravelSeconds` (segundos)
  - `walkStreetMeters` (metros)
  - `estimatedAccessMeters` (metros)
  - `walkingSeconds` (segundos)
  - `serviceSeconds` (segundos)
  - `stopOverheadSeconds` (segundos)
  - `stopCount` (quantidade)
  - `waitSeconds` (segundos)
- **Presets Oficiais**:
  1. **Distância Veicular Pura**: Minimiza estritamente os metros rodados.
  2. **Tempo Operacional Total**: Soma de deslocamento veicular, caminhada, parada e serviço.
  3. **Hipótese SPIKE-003**: Metros veiculares + 400m por parada + 0.5x caminhada (metros equivalentes).
  4. **Tempo Balanceado**: Prioriza rapidez veicular com peso 1.5x no esforço a pé.
- **Validação e Transparência**:
  - Rejeição de pesos negativos no primeiro recorte.
  - Decomposição detalhada: exibe exatamente quanto cada termo contribuiu para a pontuação final da solução.
  - Alerta técnico para termos constantes em instâncias com $N$ entregas fixas.

---

### 3.3. Catálogo e Registro Central (`core/registry.ts`)

- Expõe API limpa:
  - `registerRecipe(recipe: Recipe): void`
  - `getRecipe(id: string): Recipe | undefined`
  - `listRecipes(): readonly Recipe[]`
  - `duplicateRecipe(baseId: string, newId: string, overrides: Partial<Recipe>): Recipe`
  - `registerFormula(formula: FormulaDefinition): void`
  - `getFormula(id: string): FormulaDefinition | undefined`
  - `listFormulas(): readonly FormulaDefinition[]`
- Carregamento automático dos algoritmos e presets canônicos por padrão.

---

### 3.4. Algoritmos de Sequenciamento (`algorithms/`)

1. **`ImportedOrder`**:
   Retorna a ordem exata de importação original (`scenario.importedOrder`). Serve como linha de base absoluta para medir qualquer ganho ou perda heurística.
2. **`NearestNeighbor`**:
   - Constrói o percurso selecionando iterativamente a entrega não visitada com menor custo da matriz dirigida.
   - Respeita entregas fixas no início ou final. Em extremos livres, suporta escolha pela melhor primeira parada avaliada.
3. **`CheapestInsertion`**:
   - Inicia com uma subtour inicial e, a cada iteração, escolhe a entrega e a posição de inserção que minimizam o custo marginal no circuito dirigido:
     $$\Delta \text{Custo} = \text{cost}(u, k) + \text{cost}(k, v) - \text{cost}(u, v)$$
4. **`TwoOptDirected`**:
   - Aplica trocas 2-opt em arcos $(u, v)$ e $(x, y)$.
   - Em grafos dirigidos, reverter a subcadeia $[v \dots x]$ inverte todos os arcos internos: o algoritmo reavalia o percurso dirigido completo usando a matriz ou fórmula, garantindo que mãos únicas não sejam violadas nem gerem pernas inacessíveis.
5. **`Relocate` (Or-opt 1)**:
   - Remove uma entrega $i$ de sua posição atual e a insere em uma nova posição $j$ sempre que houver redução no custo da rota. Muito eficiente para corrigir nós isolados sem inverter subtrechos.
6. **`SpikeIndividualLab`**:
   - Versão adaptada da referência da SPIKE-003 (NN multi-start + Inserção + 2-opt) operando sobre a matriz dirigida e endpoints canônicos do laboratório.

---

## 4. Plano de Verificação e Testes

### 4.1. Testes Automatizados

Execução dedicada via Vitest:
```bash
npx vitest run __utilidades-back-office__/routing-lab/core/registry.test.ts
npx vitest run __utilidades-back-office__/routing-lab/formulas/formulas.test.ts
npx vitest run __utilidades-back-office__/routing-lab/algorithms/algorithms.test.ts
```

Suíte global do laboratório:
```bash
npx vitest run __utilidades-back-office__/routing-lab/
```

### 4.2. Casos de Teste Mínimos

1. **Capacidades**:
   - Verificação de que todas as receitas declaram `grouping: "none"`.
   - Bloqueio preventivo caso se tente executar uma receita com endpoint não suportado.
2. **Fórmulas**:
   - Cálculo aritmético exato dos 4 presets.
   - Decomposição de termos somando exatamente o score total.
   - Detecção de aviso de termo constante (`stopCount`).
3. **Algoritmos Construtores**:
   - Nearest Neighbor e Cheapest Insertion geram sequências 100% válidas (sem duplicatas, sem órfãos).
   - Respeito obrigatório a início fixo e fim fixo.
4. **Refinadores Locais**:
   - 2-opt e Relocate produzem melhora monotônica em relação à solução inicial.
   - Interrupção imediata quando o limite de operações (`maxOperations`) é atingido, reportando `budgetExhausted: true`.
5. **SpikeLab**:
   - Produção determinística da mesma solução dada a mesma semente e matriz.

### 4.3. Gates de Rigor do Mentor

- **Tipos**: `npm run typecheck` (`tsc -b`) sem erros.
- **Lint**: `npm run lint` (`eslint .`) sem violações de estilo/prettier.
- **Testes**: Execução da suíte completa de testes (`vitest run`).
- **Build**: `npm run build` gerando bundle de produção limpo.
- **Integridade**: `node mentor.mjs verificar` aprovado com 0 achados.

---

## 5. Próximo Passo

Aguardar a aprovação explícita deste plano pelo usuário para dar início à implementação dos arquivos da Fatia C.


---

## Desfecho e Validacao Real
1. Comportamento real observado:
- Suíte completa do laboratório de roteirização conta com 65 testes unitários aprovados em 11 arquivos (`registry`, `formulas`, `algorithms`, `endpoints`, `validation`, `evaluate`, `localRoadProvider`, `matrix`, `scenario`, `individualReference`, `legacyReportImport`).
- Contratos de capacidades (`RecipeCapabilities`) e receitas (`Recipe`) expõem metadados claros e declaram explicitamente a ausência de agrupamento (`grouping: "none"`).
- Catálogo central (`registry`) inicializa com as 7 receitas canônicas e os 4 presets oficiais de fórmulas, suportando duplicação segura com parâmetros personalizados.
- Editor e validador de fórmulas validam dimensionalidade, emitem avisos sobre termos constantes no modo individual e decompõem scores com transparência.
- Heurísticas construtoras (`NearestNeighbor`, `CheapestInsertion`) geram rotas válidas respeitando inícios e términos fixos.
- Refinadores locais (`2-opt` dirigido e `Relocate`) produzem melhorias monotônicas com controle rígido de orçamento por contagem de operações (`maxOperations`), interrompendo a busca sem loops infinitos.
- Adaptador `SpikeIndividualLab` executa de forma determinística combinando multi-start e busca local sobre matriz viária dirigida.

2. Armadilhas técnicas e peculiaridades de ambiente:
- Em malha viária dirigida com mãos únicas, a inversão de pernas no 2-opt altera os arcos internos: a avaliação do circuito dirigido completo foi indispensável para evitar atalhos fictícios e pernas quebradas.
- A suíte completa de testes do repositório conta com 93 arquivos e 1.129 testes com duração de ~118s; o log foi capturado e registrado com sucesso no gate de testes do Mentor.

3. Desfecho dos gates e conclusão:
- Gate `tipos`: APROVADO (`npm run typecheck` - `tsc -b`).
- Gate `lint`: APROVADO (`npm run lint` - `eslint .` com 0 erros e 0 avisos).
- Gate `testes`: APROVADO (`vitest run` com 93 arquivos e 1.129 testes aprovados).
- Gate `build`: APROVADO (`tsc -b && vite build`).
- Critérios [0], [1], [2] e [3] evidenciados com código 0 no registro da tarefa.
- Fatia C pronta para validação manual, finalização e commit local.


