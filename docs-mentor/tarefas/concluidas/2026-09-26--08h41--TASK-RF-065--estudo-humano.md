# TASK-RF-065 · Compor agrupamento inicial configurável com as receitas

Plano de referência: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/d1-agrupador.md`

---

# Plano Técnico de Implementação · TASK-RF-065

## Fatia D1 — Compor Agrupamento Inicial Configurável com as Receitas

- **ID da Tarefa:** `TASK-RF-065`
- **Fatia de:** `TASK-RF-059` (19/19 do Épico de Agrupamento, Fórmulas e Bancada Visual / Código Editorial D1)
- **Cerimônia:** Strict
- **Pré-requisitos:** `TASK-RF-074` (Fatia C3 concluída)
- **Plano de Referência:** `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/d1-agrupador.md` e documento de arquitetura `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/09-caminhada-obrigatoria-e-adaptacao.md`

---

## 1. Contexto e Motivação Técnica

Nas fatias anteriores, estruturamos:
1. O domínio e importação de paradas agrupadas e referências humanas em C1 (`TASK-RF-061` / `TASK-RF-062`);
2. A régua física unificada de avaliação física em C2 (`TASK-RF-063`), calculando com precisão pernas veiculares entre âncoras e circuitos pedestres fechados dentro de cada parada;
3. O catálogo extensível de métricas de pontuação e isolamento de objetivo local por receita em F0 (`TASK-RF-064`);
4. O contrato executável `StopSequenceAdapter`, verificação dinâmica de compatibilidade e resolução de composição no catálogo em C3 (`TASK-RF-074`).

Contudo, até este momento o laboratório não possuía um **mecanismo determinístico de pré-agrupamento automático** capaz de transformar um romaneio bruto (com entregas individuais desordenadas) em uma partição válida de paradas (`LabStop`) respeitando limites físicos e geográficos reais antes da passagem para qualquer sequenciador veicular.

A Fatia D1 implementa o estágio reutilizável de agrupamento inicial configurável (`preRouting.ts`), garantindo:
1. Que grupos de entrega sejam formados a partir de âncoras viárias reais (projeções viárias dos membros semente), banindo centroides geométricos fictícios em locais inacessíveis;
2. Que a inclusão de qualquer entrega teste ativamente o raio máximo em relação à âncora (`searchRadiusMeters`), impedindo que proximidade transitiva (A próximo de B e B próximo de C) arraste C para a parada de A violando o limite de caminhada da âncora;
3. Que circuitos pedestres fechados sejam calculados e validados na rede a cada inclusão via `LocalWalkingProvider`, rejeitando membros cujo circuito exceda `maxLoopStreetMeters` ou `maxTotalWalkMeters` mesmo que estejam dentro do raio euclidiano;
4. Que entregas fixadas como extremos do cenário (`start` e `end` com `fixedDelivery`) permaneçam isoladas em singletons dedicados para não conflitar com a partida e chegada da jornada veicular;
5. Que cada ponto de atendimento e pacote seja conservado exatamente uma vez na partição gerada;
6. Que a configuração seja serializável, editável e consumida pelo catálogo de receitas sem mutação de templates.

---

## 2. Decisões Arquiteturais e Estrutura de Domínio

### 2.1. Algoritmo Determinístico de Agrupamento (`grouping/preRouting.ts`)
- Criar a função principal:
  ```typescript
  export function buildPreRoutingGroups(
    scenario: Scenario,
    walkingProvider: LocalWalkingProvider,
    options?: PreRoutingGroupingOptions
  ): PreRoutingGroupingResult;
  ```
- **Parâmetros e Opções (`PreRoutingGroupingOptions`):**
  - `enabled`: boolean (se `false`, retorna partição puramente singleton via `createSingletonStops`);
  - `searchRadiusMeters`: triagem geográfica máxima entre a âncora da parada e a coordenada do membro;
  - `maxWalkFromStopMeters?`: limite de distância pela rede a pé entre a âncora e qualquer ponto;
  - `maxLoopStreetMeters?`: limite de distância da caminhada de rua do circuito fechado (âncora -> membros -> âncora);
  - `maxTotalWalkMeters?`: limite da caminhada total (circuito na rede + acessos fora da rede de ida e volta);
  - `maxDeliveriesPerStop?`: teto de entregas por parada;
  - `maxPackagesPerStop?`: teto de pacotes por parada;
  - `budget?`: controle de orçamento com contagem de operações e cancelamento cooperativo via `AbortSignal`.

- **Heurística de Agrupamento e Ordem Estável:**
  1. Identificar entregas fixadas como extremos no cenário (`scenario.endpoints`). Entregas com `fixedDelivery` são reservadas imediatamente como paradas singletons imutáveis.
  2. Ordenar entregas elegíveis de forma estável por `importedSequence` (ou ordem canônica do cenário) para garantir determinismo estrito (mesma entrada sempre produz os mesmos grupos).
  3. Para cada entrega:
     - Tentar alocá-la em um grupo aberto existente.
     - A compatibilidade com um grupo existente exige:
       a) `haversine(anchor.position, delivery.coordinate) <= searchRadiusMeters`;
       b) `currentDeliveries.length + 1 <= maxDeliveriesPerStop`;
       c) `currentPackages + delivery.packages.length <= maxPackagesPerStop`;
       d) Cálculo da melhor ordem de inserção no circuito pedestre fechado (cheapest insertion TSP);
       e) Validação de limites na rede: circuito conectado na malha, distância a pé da âncora `<= maxWalkFromStopMeters`, distância do circuito `<= maxLoopStreetMeters` e distância total a pé `<= maxTotalWalkMeters`.
     - Caso múltiplos grupos sejam viáveis, seleciona o grupo com menor incremento de distância de caminhada e desempata por menor `stopId` estável.
     - Se nenhum grupo existente a acomodar, cria uma nova parada cuja âncora é a projeção viária (`roadProjection`) da entrega.
  4. Gerar partição completa de `LabStop` com validação formal via `validateGroupingPartition`.
  5. Computar hash / assinatura determinística da partição e registrar razões de exclusão (`exclusionReasons`).

### 2.2. Extensão do Contrato de Configuração de Agrupamento (`core/grouping.ts`)
- Estender `GroupingConfig` para suportar todos os parâmetros definidos na arquitetura:
  - `searchRadiusMeters?: number` (mapeado de/para `maxWalkingRadiusMeters` preservando retrocompatibilidade);
  - `maxWalkFromStopMeters?: number`;
  - `maxLoopStreetMeters?: number`;
  - `maxTotalWalkMeters?: number`;
  - `maxDeliveriesPerStop?: number`;
  - `maxPackagesPerStop?: number`.
- Garantir que valores arbitrários fora dos presets (ex.: `searchRadiusMeters: 45`) sejam respeitados e mantidos intactos sem truncamentos silenciosos.

### 2.3. Declaração do Estágio no Catálogo de Receitas (`core/recipe.ts` e `core/registry.ts`)
- Modelar o estágio de agrupamento na receita (`RecipeStageDescription`):
  ```typescript
  {
    stage: "grouping",
    strategy: "pre-routing",
    parameters: {
      searchRadiusMeters: 100,
      maxLoopStreetMeters: 300,
      maxTotalWalkMeters: 350,
      maxDeliveriesPerStop: 5,
      maxPackagesPerStop: 10
    }
  }
  ```
- No `LabRegistry`:
  - Registrar a estratégia de agrupamento `pre-routing`.
  - Ao resolver composições adaptadas para receitas individuais compatíveis, injetar o estágio de agrupamento configurado.
  - Rejeitar estritamente a aplicação de pré-agrupamento a receitas com `grouping: "none"` ou receitas históricas congeladas.

---

## 3. Arquivos a Criar e Modificar

1. `__utilidades-back-office__/routing-lab/grouping/preRouting.ts` *(NOVO)*
   - Algoritmo determinístico de pré-agrupamento, checagem de raio contra âncora, teste de circuitos com `LocalWalkingProvider`, inserção de menor custo pedestre, isolamento de extremos e assinatura de partição.
2. `__utilidades-back-office__/routing-lab/grouping/preRouting.test.ts` *(NOVO)*
   - Testes unitários do algoritmo:
     - `preRouting.test.ts > cadeia próxima não viola raio máximo da âncora`
     - `preRouting.test.ts > circuito longo rejeita membro mesmo dentro do raio`
     - `preRouting.test.ts > conserva cada ponto e pacote exatamente uma vez sem referência humana`
     - `preRouting.test.ts > fixedDelivery de início e fim permanecem em singletons dedicados`
3. `__utilidades-back-office__/routing-lab/core/grouping.ts` *(MODIFICAR)*
   - Estender `GroupingConfig` com campos de limites físicos e geométricos, e atualizar fábrica `createDefaultGroupingConfig`.
4. `__utilidades-back-office__/routing-lab/core/grouping.test.ts` *(MODIFICAR)*
   - Teste unitário: `grouping.test.ts > valores fora dos presets permanecem efetivos`.
5. `__utilidades-back-office__/routing-lab/core/recipe.ts` *(MODIFICAR)*
   - Suporte a parâmetros serializados de estágio de agrupamento em `RecipeSnapshot`.
6. `__utilidades-back-office__/routing-lab/core/registry.ts` *(MODIFICAR)*
   - Registrar estratégia de agrupamento e suporte a opções de agrupamento em `resolveComposition`.
7. `__utilidades-back-office__/routing-lab/core/registry.test.ts` *(MODIFICAR)*
   - Teste unitário: `registry.test.ts > referência histórica não aceita agrupamento que não executa`.
8. `__utilidades-back-office__/routing-lab/browser/hooks/useLabRunner.ts` *(MODIFICAR)*
   - Instrumentação com `console.error`, tratamento de `worker.onmessageerror` e proteção com `try/catch` no despacho de `postMessage`.
9. `__utilidades-back-office__/routing-lab/browser/hooks/useLabRunner.test.ts` *(MODIFICAR)*
   - Teste unitário validando captura de erro do worker e transição correta para `status: "failed"`.
10. `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` *(MODIFICAR)*
    - Listeners globais de erro (`self.onerror`, `self.onunhandledrejection`) e logs de rastreio.
11. `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` *(MODIFICAR)*
    - Renderização de banner destacado de erro com botão para dispensar quando `labRunner.status === "failed"`.
12. `__utilidades-back-office__/routing-lab/browser/components/ExperimentHeader.tsx` *(MODIFICAR)*
    - Exibição de tooltip com detalhe do erro no badge de falha.

---

## 4. Critérios de Aceite e Verificação Técnica

1. **`preRouting.test.ts > cadeia próxima não viola raio máximo da âncora`**
   - Dada uma cadeia A (âncora), B (a 80m de A) e C (a 80m de B, mas a 150m de A): com `searchRadiusMeters: 100`, A e B agrupam, mas C é rejeitada do grupo de A e forma parada própria. Prova ausência de transitividade indevida.
2. **`preRouting.test.ts > circuito longo rejeita membro mesmo dentro do raio`**
   - Ponto dentro do raio euclidiano de 100m, porém cujo traçado viário na malha exige circuito fechado que ultrapassa `maxLoopStreetMeters` (ex.: 250m), é rejeitado do grupo e mantido em parada separada.
3. **`preRouting.test.ts > conserva cada ponto e pacote exatamente uma vez sem referência humana`**
   - Um cenário bruto é agrupado; `validateGroupingPartition` confirma partição completa e válida (`isValid: true`, `isComplete: true`), com preservação estrita de todos os pacotes e coordenadas originais.
4. **`preRouting.test.ts > fixedDelivery de início e fim permanecem em singletons dedicados`**
   - Cenário com extremos fixados em entregas específicas gera paradas singletons isoladas para esses extremos, sem agrupá-las com entregas vizinhas.
5. **`grouping.test.ts > valores fora dos presets permanecem efetivos`**
   - Configurações com valores não padronizados (ex.: `searchRadiusMeters: 42`, `maxTotalWalkMeters: 285`) são preservadas e aplicadas sem reversão a presets.
6. **`registry.test.ts > referência histórica não aceita agrupamento que não executa`**
   - Receita histórica com `grouping: "none"` rejeita agrupador adaptado ao tentar resolver composição via `resolveComposition`.

---

## 5. Mérito Técnico e Alternativas Profissionais

- **Problema Canônico:** *Constrained Multi-Modal Stop Aggregation and Cluster Generation for Vehicle Routing with Walking Circuits*.
- **Alternativas Consideradas:**
  1. *K-Means / HDBSCAN Geométrico Não Restrito:*
     - Agrupamento clássico por proximidade geométrica.
     - *Descarte:* Cria centroides fictícios no meio do nada, ignora sentido e topologia da malha viária, e não valida se o circuito fechado de caminhada na rede é viável ou se estoura o tempo operacional.
  2. *Agrupamento Transitivo por Grafo de Vizinhança (Connected Components):*
     - Agrupa nós se a distância entre vizinhos for menor que o raio.
     - *Descarte:* Viola o raio físico da âncora (cadeia A-B-C-D pode ter 1 km de comprimento, forçando o motorista a caminhar quilômetros longe do veículo estacionado).
  3. *Abordagem Adotada (Pre-Routing Clustered Stop Builder com Âncoras Viárias Reais e Checagem de Circuito A\*):*
     - Âncoras reais derivadas de projeções viárias dos membros semente, verificação estrita de raio contra a âncora, teste de viabilidade física do circuito fechado em cada inclusão via `LocalWalkingProvider` e preservação integral de pacotes e entregas.

---

## 6. Proporcionalidade e Riscos

- **Proporcionalidade:**
  - Implementação puramente em TypeScript nativo no laboratório.
  - Reutiliza `LocalWalkingProvider` de C2 e a validação de partição de C1.
  - Zero novas dependências de produção.
- **Riscos e Mitigações:**
  - *Risco:* Explosão combinatória ao testar circuitos para muitos candidatos.
  - *Mitigação:* Triagem geométrica preliminar via `searchRadiusMeters` elimina candidatos distantes antes de chamar o A*; orçamento de busca com limite de operações e cancelamento cooperativo.
  - *Risco:* Inviabilidade em cenários sem malha pedestre conectada.
  - *Mitigação:* `LocalWalkingProvider` sinaliza `isConnected === false` e o agrupador recai graciosamente em paradas singletons viáveis.

---

## 7. Desfecho e Validação Real

### 7.1. Comportamento Real Observado
1. **Construção Determinística de Grupos (`preRouting.ts`):**
   - Implementação do construtor de paradas que mapeia entregas em paradas agrupadas ou singletons sem centroides fictícios, fixando âncoras exclusivamente na projeção viária real dos membros semente.
   - Preservação integral do universo de entregas e pacotes, validada formalmente por `validateGroupingPartition` e assinada com hash SHA-256 (`partitionSignature`).

2. **Blindagem Contra Proximidade Transitiva (Critério de Raio da Âncora):**
   - No teste discriminante com três entregas em cadeia (A a 80m de B e B a 80m de C, mas A a 160m de C), com `searchRadiusMeters: 100`, A e B agruparam na âncora A, enquanto C foi rejeitada do grupo e formou parada própria.
   - Comprovou-se que a triagem geográfica mede estritamente a distância euclidiana da entrega em relação à âncora da parada (veículo), e não em relação a outros membros intermediários.

3. **Rejeição por Circuito Longo na Malha Pedestre:**
   - Para pontos geograficamente próximos (dentro do raio de 100m) cuja topologia viária ou barreiras exijam circuito de caminhada superior a `maxLoopStreetMeters` (ex.: 350m > 200m), o agrupador rejeita a inclusão e anota o motivo em `exclusionReasons`.

4. **Isolamento de Extremos Fixados (`fixedDelivery`):**
   - Entregas designadas como início ou fim da jornada veicular (`scenario.endpoints`) foram isoladas em paradas singletons dedicadas, garantindo que não sejam mescladas em grupos com entregas vizinhas.

5. **Efetividade de Valores Arbitrários e Isolamento de Legado:**
   - Valores não padronizados fora dos presets (ex.: `searchRadiusMeters: 42`, `maxTotalWalkMeters: 285`) foram preservados e aplicados sem regressão para defaults em `core/grouping.ts`.
   - O catálogo `LabRegistry` recusou a resolução adaptada para a receita histórica `spike003-individual-reference` (`grouping: "none"`), preservando seu comportamento congelado original.

### 7.2. Armadilhas Técnicas e Aprendizados da Sessão
- **Simetria de Circuitos Fechados:** Em circuitos simples entre âncora e dois membros, a ordem relativa no circuito fechado pode ter custos de ida e volta idênticos dependendo do ponto de partida. A validação de membros deve conferir a composição do conjunto (`deliveryIds`) e a conformidade do circuito sem exigir ordem textual rígida quando os custos forem simétricos.
- **Tipagem de Mock no Vitest:** Parâmetros de funções mock para `findWalkingCircuit` e `findWalkingSegment` exigiram tipagem explícita `(anchor: Coordinate, waypoints: readonly Coordinate[])` para conformidade estrita com o compilador `tsc -b`.
- **Diagnóstico e Resiliência do Web Worker (`useLabRunner` e `lab.worker`):**
  - Identificou-se que o estado `"failed"` no runner ocorria sem diagnóstico quando exceções ou erros no worker não eram logados no console nem renderizados na tela (ficando apenas o badge mudo "Falha na execução").
  - O hook `useLabRunner` foi fortalecido com logs detalhados em `worker.onerror`, tratamento de `worker.onmessageerror`, proteção por `try/catch` no despacho de `postMessage` e propagação do texto do erro para `ExperimentHeader` e para um banner de alerta vermelho destacado em `LaboratoryPage.tsx`.
  - O `lab.worker.ts` foi equipado com listeners globais (`self.onerror` e `self.onunhandledrejection`) e log de aviso quando mensagens recebidas não passam pelo protocolo tipado.
  - Cobertura com teste unitário validando a captura de erros do worker e a integridade do estado `"failed"`.

### 7.3. Desfecho dos Gates e Conclusão
- **Critérios de Aceite:** Todos os 6 critérios foram executados e evidenciados com código 0 via `node mentor.mjs task criterio TASK-RF-065 <i>`:
  - `[0]` preRouting: cadeia próxima não viola raio máximo da âncora (Vitest · Código 0)
  - `[1]` preRouting: circuito longo rejeita membro mesmo dentro do raio (Vitest · Código 0)
  - `[2]` preRouting: conserva cada ponto e pacote exatamente uma vez (Vitest · Código 0)
  - `[3]` preRouting: fixedDelivery de início e fim permanecem em singletons dedicados (Vitest · Código 0)
  - `[4]` grouping: valores fora dos presets permanecem efetivos (Vitest · Código 0)
  - `[5]` registry: referência histórica não aceita agrupamento que não executa (Vitest · Código 0)
- **Gates Automáticos:**
  - `tipos`: APROVADO (`tsc -b` limpo em 10.1s)
  - `lint`: APROVADO (`eslint .` limpo em 19.0s)
  - `testes`: APROVADO (46 arquivos, 247 testes passando em 177.4s)
  - `build`: APROVADO (`tsc -b && vite build` limpo em 24.5s)
- **Verificação do Mentor:**
  - `node mentor.mjs verificar`: APROVADO sem pendências (29 patches válidos).
- **Status:** Tarefa pronta para solicitação do Portão 2 (finalização e commit).
