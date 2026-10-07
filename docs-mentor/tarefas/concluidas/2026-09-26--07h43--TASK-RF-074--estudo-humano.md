# TASK-RF-074 · Adaptar algoritmos em receitas com custos pedestres completos e compatibilidade validada

Plano de referência: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/c3-adaptacao.md`

---

# Plano Técnico de Implementação · TASK-RF-074

## Fatia C3 — Adaptação de Algoritmos em Receitas com Custos Pedestres Completos e Compatibilidade Validada

- **ID da Tarefa:** `TASK-RF-074`
- **Fatia de:** `TASK-RF-059` (18/19 do Épico de Agrupamento, Fórmulas e Bancada Visual / Código Editorial C3)
- **Cerimônia:** Strict
- **Pré-requisitos:** `TASK-RF-063` (Fatia C2 concluída) e `TASK-RF-064` (Fatia F0 concluída)
- **Plano de Referência:** `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/c3-adaptacao.md` e documento de arquitetura `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/09-caminhada-obrigatoria-e-adaptacao.md`

---

## 1. Contexto e Motivação Técnica

Nas fatias anteriores, estabelecemos:
1. O domínio e a importação de paradas agrupadas e referências parciais em C1 (`TASK-RF-061` / `TASK-RF-062`);
2. A régua física unificada de avaliação em C2 (`TASK-RF-063`), capaz de medir pernas veiculares entre âncoras e circuitos pedestres fechados dentro de cada parada;
3. O catálogo extensível de métricas, ativação por termo e isolamento de objetivo local por receita em F0 (`TASK-RF-064`).

Contudo, os algoritmos e heurísticas do laboratório operavam apenas sobre sequências planas de entregas individuais (singletons). Não existia um contrato intermediário (*Stop Adapter*) que permitisse:
1. Expor paradas completas (sejam singletons ou agrupadas) como nós para um sequenciador veicular genérico através de suas âncoras na malha viária;
2. Recompor a rota completa garantindo que nenhum membro ou pacote seja perdido atrás de coordenadas representativas;
3. Validar a compatibilidade da receita com os modos operacionais (`individual`, `grouped` adaptado e `grouped` nativo);
4. Garantir a invariância do custo pedestre sob partição fixa e invalidar esse pressuposto quando membros ou âncoras sofrerem mutações;
5. Assegurar que uma solução gerada por adaptação e uma solução equivalente nativa recebam rigorosamente a mesma avaliação física sob a régua unificada de C2.

A Fatia C3 constrói essa ponte estrutural, servindo de base para o agrupador reutilizável D1 (`TASK-RF-065`) e a adaptação dos construtores/refinadores em D2 (`TASK-RF-066` / `TASK-RF-067`).

---

## 2. Decisões Arquiteturais e Estrutura de Domínio

### 2.1. Adaptador Canônico de Paradas (`core/stopAdapter.ts`)
- Criar a interface `StopSequenceAdapter`:
  - `stops`: coleção de `LabStop` (agrupadas ou singletons unitários);
  - `deliveryToStopMap`: mapa reverso de cada `deliveryId` para seu `stopId`;
  - `stopToDeliveriesMap`: mapa direto de cada `stopId` para seus `NormalizedDelivery[]`;
  - `anchorNodes`: projeções e coordenadas de parada prontas para indexação na matriz viária (`DirectedDistanceMatrix`);
  - `internalStopMetrics`: métricas pedestres pré-calculadas ou calculáveis internamente para cada parada.
- Implementar `prepareStopSequenceAdapter(stops, scenario)`:
  - Valida que todas as entregas do escopo estão particionadas exatamente uma vez.
  - Para singletons: preserva o acesso pedestre da entrega (`estimatedAccessMeters`) e fixa a âncora na sua projeção viária.
  - Rejeita herança indevida de âncoras de referências humanas para singletons desconectados.
- Implementar `reconstructGroupedSolution(stopSequence, adapter, scenario, roadProvider, walkingProvider, options)`:
  - Recebe a ordem de visitação das paradas decidida pelo sequenciador.
  - Valida que todas as paradas aparecem exatamente uma vez e preservam as políticas de extremos do cenário.
  - Recompõe a solução completa e delega para `evaluateGroupedSolution` de C2, produzindo `GroupedEvaluationResult`.
  - Garante equivalência exata entre solução adaptada e solução nativa que visitem as mesmas paradas e circuitos.
- Implementar prova de invariância de custo pedestre:
  - Permutações de paradas sob partição e âncoras fixas preservam a soma total dos custos pedestres internos.
  - Qualquer alteração na composição de membros ou na coordenada de âncora invalida formalmente a invariância e exige recálculo.

### 2.2. Contrato de Capacidades e Compatibilidade (`core/capabilities.ts`)
- Estender `RecipeCapabilities`:
  - `grouping`: `"none" | "adapted" | "native"`;
  - `supportsPedestrianCost?: boolean`;
  - `pedestrianComponents?: readonly ("walking" | "service" | "overhead")[]`;
  - Preservar `startPolicyKinds`, `endPolicyKinds`, `supportsFormulas`, `supportsBudgets`, `deterministic`.
- Criar presets canônicos:
  - `DEFAULT_INDIVIDUAL_CAPABILITIES`: `grouping: "none"`, `supportsPedestrianCost: false`;
  - `ADAPTED_GROUPED_CAPABILITIES`: `grouping: "adapted"`, `supportsPedestrianCost: true`;
  - `NATIVE_GROUPED_CAPABILITIES`: `grouping: "native"`, `supportsPedestrianCost: true`.
- Função `checkRecipeCompatibility(recipe, options)`:
  - Avalia se a receita pode ser executada no modo solicitado (`individual` vs `grouped`).
  - Se modo for `grouped`:
    - Rejeita receitas com `grouping === "none"` com diagnóstico claro.
    - Rejeita receitas cujo objetivo local omita caminhada ou possua fórmula incompatível com atendimento pedestre.
    - Rejeita execuções onde dados pedestres exigidos pela receita estejam ausentes na malha, impedindo que a declaração estática encubra indisponibilidade física real.

### 2.3. Contratos de Estágios e Snapshot Imutável em Receitas (`core/recipe.ts`)
- Estender `Recipe`:
  - `groupingMode?: "none" | "adapted" | "native"`;
  - `stages?: readonly RecipeStageDescription[]`: descrição declarativa dos estágios da composição (ex.: `[{ stage: "grouping", strategy: "pre-routing" }, { stage: "sequencing", algorithm: "nearest-neighbor" }]`) sem funções serializadas;
  - Preservar `objectiveFormula` e `templateId`.
- Estender `cloneRecipe` para preservar `stages` e `groupingMode` mantendo templates imutáveis.

### 2.4. Resolução de Composição no Catálogo (`core/registry.ts`)
- No `LabRegistry`:
  - Função `resolveRecipeComposition(recipeId, requestedMode)`:
    - Retorna a receita adaptada se o algoritmo sequenciador suportar adaptação e os dados pedestres estiverem disponíveis;
    - Impede que referências históricas (como `spike003-individual-reference`) recebam selo indevido de agrupamento ou sejam migradas implicitamente;
    - Retorna diagnóstico estruturado quando a composição não for suportada.

---

## 3. Arquivos a Criar e Modificar

1. `__utilidades-back-office__/routing-lab/core/stopAdapter.ts` *(NOVO)*
   - Interface `StopSequenceAdapter`, funções `prepareStopSequenceAdapter`, `reconstructGroupedSolution`, validações de cobertura e verificação de invariância pedestre.
2. `__utilidades-back-office__/routing-lab/core/stopAdapter.test.ts` *(NOVO)*
   - Testes unitários do adaptador: preservação de membros/circuitos, singletons com acesso próprio, equivalência com solução nativa, validação de extremos e teste de invariância/invalidação de âncora.
3. `__utilidades-back-office__/routing-lab/core/capabilities.ts` *(MODIFICAR)*
   - Tipos de agrupamento (`none`, `adapted`, `native`), capacidades pedestres, presets e função de verificação `checkRecipeCompatibility`.
4. `__utilidades-back-office__/routing-lab/core/capabilities.test.ts` *(NOVO)*
   - Testes de compatibilidade de receitas por modo, bloqueio por objetivo incompatível e rejeição quando dados pedestres necessários não estiverem disponíveis.
5. `__utilidades-back-office__/routing-lab/core/recipe.ts` *(MODIFICAR)*
   - Campos de estágios de composição (`stages`) e modalidade (`groupingMode`), snapshot serializável sem funções.
6. `__utilidades-back-office__/routing-lab/core/recipe.test.ts` *(MODIFICAR)*
   - Validação de que variantes mantêm configurações independentes e snapshot completo com estágios e modalidades.
7. `__utilidades-back-office__/routing-lab/core/registry.ts` *(MODIFICAR)*
   - Suporte à resolução de composição por modo e preservação estrita de receitas históricas.
8. `__utilidades-back-office__/routing-lab/core/registry.test.ts` *(MODIFICAR)*
   - Teste de resolução do adaptador e rejeição de selo de agrupamento em receitas históricas.

---

## 4. Critérios de Aceite e Verificação Técnica

1. **`stopAdapter.test.ts > ordenar duas paradas conserva todos os membros e circuitos`**
   - Ao sequenciar paradas agrupadas, a rota reconstruída preserva integralmente os membros, pacotes e circuitos de caminhada de cada parada.
2. **`stopAdapter.test.ts > singleton conserva acesso pedestre e não herda âncora de grupo humano`**
   - Paradas unitárias mantêm o acesso pedestre original da entrega e fixam sua âncora na projeção viária própria.
3. **`stopAdapter.test.ts > solução nativa e adaptada idênticas recebem a mesma avaliação física`**
   - A avaliação física sob C2 produz exatamente as mesmas métricas, tempos e distâncias para rotas com as mesmas paradas e circuitos, independentemente de terem sido geradas por adaptador ou executor nativo.
4. **`capabilities.test.ts > caminhada omitida ou objetivo incompatível impede modo operacional agrupado`**
   - Receita que desativa caminhada no seu objetivo ou não modela custos pedestres é reprovada na checagem de elegibilidade para modo agrupado.
5. **`capabilities.test.ts > capacidade existente não encobre dados pedestres indisponíveis`**
   - Se a malha pedestre necessária para a rota estiver indisponível no cenário, a receita não é liberada mesmo que possua capacidade declarativa.
6. **`registry.test.ts > card 3 resolve adaptador somente quando a composição inteira suporta o modo`**
   - O registro só emite a composição agrupada adaptada se o algoritmo sequenciador suportar o modo e as capacidades forem compatíveis; receitas históricas recusam o selo.
7. **`stopAdapter.test.ts > permutação preserva custo constante e alteração de âncora invalida a reutilização`**
   - Prova formal de que o custo pedestre interno é invariante à ordem das paradas quando a partição e as âncoras são fixas, mas é invalidado se qualquer âncora ou membro for modificado.
8. **`recipe.test.ts > variantes mantêm configurações independentes e snapshot completo`**
   - A clonagem de receitas adaptadas mantém estágios, parâmetros e fórmulas isolados sem mutação compartilhada.

---

## 5. Mérito Técnico e Alternativas Profissionais

- **Problema Canônico:** *Decoupled Stop Aggregation Adapter and Pedestrian Invariance Architecture for Vehicle-Pedestrian Multi-Modal Routing*.
- **Alternativas Consideradas:**
  1. *Acoplamento Direto em cada Heurística:* Reescrever cada construtor e refinador para entender paradas e circuitos internamente. Descartado por multiplicar complexidade, violar o princípio de responsabilidade única e impedir reuso limpo de algoritmos de grafo veicular existentes.
  2. *Pseudoentregas Unificadas:* Substituir os membros de uma parada por uma entrega única fictícia no centroide. Descartado porque apaga membros, distorce acessos reais e impossibilita validação de cobertura por pacote/ponto.
  3. *Arquitetura Adotada (Stop Adapter + Régua Física C2):* Isola a ordenação veicular das decisões pedestres internas, mantendo rastreabilidade total de membros, tempos e invariância de custos.

---

## 6. Proporcionalidade e Riscos

- **Proporcionalidade:** Implementação em TypeScript puro aproveitando `LabStop` de C1 e `evaluateGroupedSolution` de C2. Sem dependências externas ou parsers pesados.
- **Riscos e Mitigações:**
  - *Risco:* Declaração de capacidade que não corresponde à realidade dos dados.
  - *Mitigação:* `checkRecipeCompatibility` valida os dados da malha em tempo de execução antes de autorizar a execução.
  - *Risco:* Invalidação silenciosa de custo pedestre ao mutar âncoras.
  - *Mitigação:* A verificação de invariância compara hashes de integridade da partição e das âncoras.

---

## 7. Desfecho e Validação Real

### 7.1. Comportamento Real Observado
1. **Preservação de Membros e Circuitos via Stop Adapter:**
   - O contrato `StopSequenceAdapter` em `core/stopAdapter.ts` indexa e particiona entregas em paradas (`LabStop`), construindo mapas bidirecionais (`deliveryToStopMap`, `stopToDeliveriesMap`) e expondo âncoras viárias indexáveis (`anchorNodes`).
   - A função `reconstructGroupedSolution` valida cobertura exata e recompõe a solução ordenada repassando-a para a régua física unificada de C2 (`evaluateGroupedSolution`), garantindo que nenhum membro ou pacote seja perdido.
   - Paradas unitárias (*singletons*) preservam rigorosamente o tempo e distância de acesso pedestre (`estimatedAccessMeters`) e fixam suas âncoras na sua projeção viária real, sem herdar âncoras ou polígonos de referências humanas externas.
   - Rotas agrupadas construídas via adaptador e rotas equivalentes montadas nativamente receberam exatamente a mesma pontuação e métricas físicas na régua de C2.

2. **Invariância Pedestre Comprovada e Invalidação de Âncoras:**
   - A prova com `isPedestrianCostInvariant` demonstrou que a soma dos custos pedestres internos de uma partição fixa de paradas é constante sob qualquer permutação na ordem de visitação veicular.
   - Qualquer mutação em membros da parada ou nas coordenadas geográficas da âncora viária invalida a invariância, forçando recálculo físico do circuito e da projeção.

3. **Compatibilidade Contextual e Bloqueio de Receitas:**
   - Em `core/capabilities.ts`, `checkRecipeCompatibility` valida os modos operacionais (`individual`, `grouped` adaptado, `grouped` nativo).
   - Receitas com `grouping: "none"` são rejeitadas quando solicitadas em modo agrupado com estratégia `incompatible`.
   - Receitas cujo objetivo local omite ou desativa termos de caminhada têm sua execução agrupada bloqueada.
   - Quando o cenário não possui malha pedestre disponível (`hasPedestrianData === false`), a receita é bloqueada mesmo que possua capacidade declarada, impedindo falsos positivos operacionais.

4. **Isolamento de Histórico e Snapshot Imutável:**
   - `resolveComposition` no `LabRegistry` (`core/registry.ts`) resolve composições adaptadas para algoritmos compatíveis e rejeita resoluções indevidas em receitas legadas de referência individual (como a SPIKE-003).
   - `core/recipe.ts` serializa `RecipeSnapshot` sem funções e `cloneRecipe` isola profundamente `stages`, `groupingMode`, `parameters` e `objectiveFormula`.

### 7.2. Armadilhas Técnicas e Aprendizados da Sessão
- **Formatação e ESLint/Prettier:** Na primeira execução da bateria de gates, o linter acusou divergências de quebras de linha e espaçamento nos novos arquivos TypeScript. A execução de `npx eslint --fix` alinhou a base perfeitamente sem alterar a semântica.
- **Contrato Estrito de `FormulaDefinition`:** Em `capabilities.test.ts`, a criação de fórmulas manuais para testes unitários exigiu o preenchimento de campos obrigatórios (`revision` e `description`) definidos na Fatia F0, prevenindo drift de tipagem.
- **Assinatura Síncrona do Avaliador C2:** A função `evaluateGroupedSolution` é síncrona e opera sobre um array ordenado de paradas. O adaptador garante a ordenação prévia das paradas segundo o `stopSequence` retornado pelo sequenciador antes de chamar o avaliador.

### 7.3. Desfecho dos Gates e Conclusão
- **Critérios de Aceite:** Todos os 8 critérios da tarefa foram executados e evidenciados com código 0 via `node mentor.mjs task criterio TASK-RF-074 <i>`:
  - `[0]` Ordenação de paradas conserva membros e circuitos (Vitest · Código 0)
  - `[1]` Singleton conserva acesso pedestre sem herdar âncora de grupo humano (Vitest · Código 0)
  - `[2]` Solução nativa e adaptada idênticas recebem mesma avaliação física (Vitest · Código 0)
  - `[3]` Caminhada omitida ou desativada no objetivo impede modo agrupado (Vitest · Código 0)
  - `[4]` Capacidade existente não encobre dados pedestres indisponíveis (Vitest · Código 0)
  - `[5]` Catálogo resolve adaptador somente com suporte completo e preserva legado (Vitest · Código 0)
  - `[6]` Permutação preserva custo constante e alteração de âncora invalida invariância (Vitest · Código 0)
  - `[7]` Variantes mantêm configurações independentes e snapshot imutável (Vitest · Código 0)
- **Gates Automáticos:**
  - `tipos`: APROVADO (`tsc -b` limpo em 9.2s)
  - `lint`: APROVADO (`eslint .` limpo em 17.7s)
  - `testes`: APROVADO (45 arquivos, 240+ testes passando em 175.4s)
  - `build`: APROVADO (`tsc -b && vite build` limpo em 39.5s)
- **Verificação do Mentor:**
  - `node mentor.mjs verificar`: APROVADO sem pendências (29 patches válidos).
- **Status:** Tarefa pronta para aprovação do Portão 2 (finalização e commit).
