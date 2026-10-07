# TASK-RF-066 · Aplicar objetivo efetivo nos construtores sobre paradas

Plano de referência: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/d2a-construtores.md`

---

## 1. Contexto e Problema de Engenharia

Na Fatia D1 (`TASK-RF-065`), introduzimos a construção determinística de paradas (`LabStop`) em `grouping/preRouting.ts` e a composição de receitas. Na Fatia C3 (`TASK-RF-074`), criamos o adaptador `core/stopAdapter.ts` para conectar paradas agrupadas a sequenciadores veiculares e avaliação física completa de C2.

No entanto, os algoritmos construtores atuais (`nearestNeighbor.ts` e `cheapestInsertion.ts`):
1. Operam estritamente sobre entregas individuais (`NormalizedDelivery`) e ordenam candidatos unicamente por distância euclidiana/viária (`a.dist - b.dist`);
2. Não conhecem nem consomem a fórmula própria de objetivo da receita (`recipe.objectiveFormula`), impedindo que heurísticas busquem diretamente pelo menor tempo operacional modelado (prioridade de produto definida em `09-caminhada-obrigatoria-e-adaptacao.md`) ou por fórmulas com pesos customizados;
3. Não oferecem uma baseline agrupada neutra (`runImportedStopsOrder`) que derive a ordem das paradas a partir da ordem de entrada dos seus membros.

**Nome do Problema:** *Goal-driven Heuristic Route Construction on Grouped Stops with Multi-objective Formulation*.

---

## 2. Alternativas Profissionais Analisadas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| **A. Injetar fórmula diretamente dentro de cada construtor como lógica ad-hoc** | Rápido de prototipar | Duplica código de cálculo da fórmula; difícil manutenção e teste; viola F0 | **Rejeitada** |
| **B. Converter antecipadamente todas as grandezas para metros (tempo vira metros equivalentes)** | Mantém construtores existentes intactos | Falsa equivalência física; distorce oráculos temporais (velocidade urbana vs expressa); rejeitada formalmente em F0 | **Rejeitada** |
| **C. Módulo desacoplado de Avaliação de Objetivo (`core/objective.ts`) consumido por construtores puros sobre paradas (`algorithms/stopConstructors.ts`)** | Separação canônica de responsabilidades; avalia tempo direto em segundos ou distância em metros; testável isoladamente; extensível a métricas futuras | Exige novos testes de integração e adaptador de custos | **Recomendada e Adotada** |

---

## 3. Arquitetura e Contratos

```mermaid
flowchart TD
    Formula["FormulaDefinition (Snapshot da Receita)"] --> Evaluator["EffectiveObjectiveEvaluator (core/objective.ts)"]
    Matrix["DirectedDistanceMatrix (Âncoras das Paradas)"] --> Evaluator
    Stops["Partição de Paradas (LabStop[])"] --> Constructors["Stop Constructors (algorithms/stopConstructors.ts)"]
    Evaluator --> Constructors

    Constructors --> NN["runNearestNeighborStops"]
    Constructors --> CI["runCheapestInsertionStops"]
    Constructors --> Baseline["runImportedStopsOrder"]

    NN --> Seq["Sequência de Paradas (stopSequence: string[])"]
    CI --> Seq
    Baseline --> Seq

    Seq --> Reconstruct["reconstructGroupedSolution (core/stopAdapter.ts)"]
    Reconstruct --> PhysicalEval["evaluateGroupedSolution (C2)"]
    PhysicalEval --> CommonEval["Avaliação Comum da Rodada (F0)"]
```

### 3.1. `core/objective.ts` (Novo)
- Interface `EffectiveObjectiveEvaluator`:
  - `readonly formula: FormulaDefinition`
  - `evaluateStep(fromId: string, toId: string, matrix: DirectedDistanceMatrix, context?: { fromStop?: LabStop; toStop?: LabStop }): number`
  - `evaluateSequence(stopIds: readonly string[], matrix: DirectedDistanceMatrix, stopMap?: ReadonlyMap<string, LabStop>): number`
  - `evaluateInsertionDelta(u: string, k: string, v: string, matrix: DirectedDistanceMatrix, stopMap?: ReadonlyMap<string, LabStop>): number`
    $$\Delta = \text{cost}(u \to k) + \text{cost}(k \to v) - \text{cost}(u \to v)$$
- Suporta diretamente:
  - Unidade `"seconds"`: avalia tempo veicular da matriz + tempo a pé interno da parada + overhead + atendimento por pacote;
  - Unidade `"meters"`: avalia distância veicular da matriz + distância a pé interna da parada;
  - Unidade `"points"`: avaliação ponderada de termos ativos.

### 3.2. `algorithms/stopConstructors.ts` (Novo)
- `runImportedStopsOrder(context: StopConstructorContext): StopConstructorResult`:
  - Deriva a sequência das paradas ordenando pelo menor índice original (`min(delivery.importedSequence)`) de seus membros, com desempate determinístico por `stop.id`.
- `runNearestNeighborStops(context: StopConstructorContext, options?: { multiStart?: boolean }): StopConstructorResult`:
  - Seleciona iterativamente a próxima parada que minimiza o custo do objetivo efetivo (`evaluateStep`).
  - Respeita ponto inicial fixo e reserva ponto final fixo (`fixedEndId`).
- `runCheapestInsertionStops(context: StopConstructorContext): StopConstructorResult`:
  - Insere cada parada restante na posição que gera o menor delta de custo adicional (`evaluateInsertionDelta`).
  - Garante que início e término fixos permaneçam nos extremos da rota.

### 3.3. `core/recipe.ts` e `core/capabilities.ts`
- Tipagem do contexto de execução com suporte a paradas e avaliador de objetivo:
  `objectiveEvaluator?: EffectiveObjectiveEvaluator`
- Capacidades de receita:
  `optimizesObjective?: boolean`

### 3.4. `core/registry.ts`
- Registro das variantes agrupadas canônicas:
  - `imported-order-grouped` (Baseline derivada agrupada, `optimizesObjective: false`)
  - `nearest-neighbor-grouped-v1` (NN sobre paradas com objetivo efetivo, `optimizesObjective: true`)
  - `cheapest-insertion-grouped-v1` (Inserção econômica sobre paradas com objetivo efetivo, `optimizesObjective: true`)

---

## 4. Arquivos a Criar e Modificar

1. `__utilidades-back-office__/routing-lab/core/objective.ts` *(NOVO)*
   - Avaliador canônico de objetivo efetivo local para busca.
2. `__utilidades-back-office__/routing-lab/core/objective.test.ts` *(NOVO)*
   - Teste: `dois objetivos locais divergem e mudar só avaliação comum preserva a busca`.
   - Teste: `tempo e distância escolhem ordens distintas` (Oráculo O-A-B vs O-B-A).
3. `__utilidades-back-office__/routing-lab/algorithms/stopConstructors.ts` *(NOVO)*
   - Construtores heurísticos sobre paradas e suas âncoras.
4. `__utilidades-back-office__/routing-lab/algorithms/stopConstructors.test.ts` *(NOVO)*
   - Teste: `inserção usa custo adicional do objetivo e respeita fim fixo`.
   - Teste: `baseline agrupada deriva ordem dos membros explicitamente`.
5. `__utilidades-back-office__/routing-lab/core/recipe.ts` *(MODIFICAR)*
   - Contrato de `objectiveEvaluator` e `optimizesObjective`.
6. `__utilidades-back-office__/routing-lab/core/capabilities.ts` *(MODIFICAR)*
   - Campo `optimizesObjective` em `RecipeCapabilities`.
7. `__utilidades-back-office__/routing-lab/core/registry.ts` *(MODIFICAR)*
   - Registro das receitas agrupadas e resolução com objetivo efetivo.
8. `__utilidades-back-office__/routing-lab/core/registry.test.ts` *(MODIFICAR)*
   - Teste: `distingue busca com fórmula de mera reavaliação`.

---

## 5. Critérios de Aceite e Verificação Técnica

1. **`objective.test.ts > dois objetivos locais divergem e mudar só avaliação comum preserva a busca`**
   - Duas instâncias de avaliação local (uma orientada a tempo e outra a distância veicular) produzem custos e decisões relativas distintas. A alteração posterior da fórmula comum da rodada não modifica os custos da busca local.
2. **`objective.test.ts > tempo e distância escolhem ordens distintas`**
   - Oráculo O-A-B vs O-B-A: sob a fórmula de menor distância veicular, a ordem `[O, A, B]` vence; sob a fórmula de menor tempo modelado (com via lenta vs via rápida/caminhada), a ordem `[O, B, A]` vence.
3. **`stopConstructors.test.ts > inserção usa custo adicional do objetivo e respeita fim fixo`**
   - `runCheapestInsertionStops` insere as paradas avaliando o delta marginal de custo do objetivo efetivo e mantém o ponto final fixo (`fixedDelivery`) inviolável no término da rota.
4. **`stopConstructors.test.ts > baseline agrupada deriva ordem dos membros explicitamente`**
   - `runImportedStopsOrder` agrupa os nós e gera a sequência baseando-se estritamente na menor ordem ordinal de importação (`importedSequence`) de seus membros, com desempate determinístico por ID estável.
5. **`registry.test.ts > distingue busca com fórmula de mera reavaliação`**
   - Valida que as receitas configuradas com busca ativa reportam `optimizesObjective: true`, enquanto receitas baseline ou históricas de mera reavaliação reportam `optimizesObjective: false`.

---

## 6. Proporcionalidade e Riscos

- **Proporcionalidade:**
  - *Pediram:* Construtores de rota sobre paradas com objetivo efetivo por fórmula.
  - *Proponho:* Criar `core/objective.ts` e `algorithms/stopConstructors.ts` em TypeScript nativo puro, reutilizando as matrizes e adaptadores já validados nas fatias anteriores (C2, C3, F0, D1).
  - *Justificativa:* Proporcional ao tamanho do requisito; zero dependências externas ou solvers pesados; isolamento de regressões nas receitas históricas.
- **Riscos e Mitigações:**
  - *Risco:* Cálculo do delta de inserção com pernas não direcionadas ou aproximadas.
  - *Mitigação:* Usar rigorosamente a matriz dirigida `matrix.getDistance` e `matrix.getDuration`, considerando a assimetria real da malha urbana.
  - *Risco:* Inconsistência entre score da busca e avaliação física da solução.
  - *Mitigação:* A busca usa o avaliador incremental para ordenar; ao término, a solução completa é integralmente reconstruída via `stopAdapter.ts` e avaliada pela régua física de C2.

---

## 7. Desfecho e Validação Real

### 7.1. Comportamento Real Observado e Oráculos de Decisão
- **Avaliador de Objetivo Efetivo (`core/objective.ts`):** O módulo foi implementado em TypeScript nativo e desacoplado da régua de avaliação comum da rodada. Suporta formalmente grandezas reais em segundos (`"seconds"`: duração viária na malha, caminhada pedestre interna, atendimento por pacote e overhead de parada), metros (`"meters"`: extensão viária e caminhada física) e pontos (`"points"`: ponderação multiobjetivo parametrizada).
- **Comprovação do Oráculo O-A-B vs O-B-A:** O teste determinístico comprovou que heurísticas orientadas por menor distância viária pura selecionam a rota `[O, A, B]`, enquanto a minimização por tempo modelado (considerando velocidades de via e esforço de parada) seleciona a rota divergente `[O, B, A]`. Isso valida empiricamente o princípio de design de F0: nunca converter tempo em metros equivalentes para direcionar busca heurística.
- **Construtores Heurísticos sobre Paradas (`algorithms/stopConstructors.ts`):**
  - `runImportedStopsOrder`: Baseline neutra agrupada que deriva a sequência de paradas pela menor posição ordinal de importação de seus membros (`min(importedSequence)`), com desempate estável determinístico por `stop.id`.
  - `runNearestNeighborStops`: Construtor guloso sobre paradas orientando cada salto pelo menor custo do objetivo efetivo da receita (`evaluateStepCost`), respeitando inviolavelmente início e término fixados (`fixedDelivery`).
  - `runCheapestInsertionStops`: Construtor por inserção econômica avaliando o delta marginal dirigido ($\Delta = c(u \to k) + c(k \to v) - c(u \to v) + \text{custoInterno}(k)$), garantindo que extremos fixados permaneçam fixos nas pontas do circuito.
- **Explicabilidade Passo a Passo (`decisionTrace`):** Todos os construtores de paradas emitem a trilha padronizada de explicação com coordenadas e diagnósticos para renderização no `StepNavigator` e visualização no mapa.
- **Registro Canônico e Capacidades (`core/registry.ts` e `core/capabilities.ts`):**
  - Três novas receitas agrupadas registradas: `imported-order-grouped`, `nearest-neighbor-grouped-v1` e `cheapest-insertion-grouped-v1`.
  - Contrato de capacidades enriquecido com `optimizesObjective`: verdadeiro para receitas com busca ativa direcionada por objetivo e falso para baselines e referências históricas de mera reavaliação.

### 7.2. Armadilhas Técnicas e Peculiaridades de Ambiente
- **Assimetria na Malha Viária:** O cálculo incremental de inserção $\Delta$ requer obrigatoriamente a consideração da assimetria viária real da malha urbana ($d(u, k) + d(k, v) - d(u, v)$). A substituição ingênua por distâncias não-direcionadas produziria desvios incorretos em vias de sentido único e retornos.
- **Consistência de Tipagem nos Mocks de Teste:** O contrato canônico `DirectedDistanceMatrix` exige métodos completos (`pointIds`, `size`, `getEntry`, `isConnected`), garantindo que tanto a execução real quanto testes sintéticos utilizem exatamente o mesmo contrato de malha.
- **Resiliência e Fallback Gracioso:** Para permitir que receitas agrupadas executem com segurança mesmo quando chamadas sem partição prévia de paradas no contexto, foi adicionada derivação graciosa de paradas singleton a partir das entregas do cenário.

### 7.3. Desfecho dos Gates e Conclusão
- **Critérios de Aceite:** 5/5 critérios evidenciados com código 0 via CLI (`mentor task criterio TASK-RF-066 <i>`).
- **Gates de Engenharia:**
  - `tipos`: ✓ Aprovado (código 0, `tsc -b` sem erros).
  - `lint`: ✓ Aprovado (código 0, `eslint .` sem erros ou warnings).
  - `testes`: ✓ Aprovado (código 0, 48 suítes e 254 testes de `routing-lab` passando).
  - `build`: ✓ Aprovado (código 0, bundle de produção Vite gerado sem falhas).
- **Conclusão:** Tarefa concluída com sucesso no código e nas especificações, pronta para encerramento formal e commit após autorização no Portão 2.
