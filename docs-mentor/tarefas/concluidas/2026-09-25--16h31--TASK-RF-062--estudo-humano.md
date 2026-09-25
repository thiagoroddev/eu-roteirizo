# TASK-RF-062 · Derivar recortes comparáveis sem alterar a referência humana

## 1. Identificação e Metadados
- **ID da Tarefa:** `TASK-RF-062`
- **Fatia de:** `TASK-RF-059` (Fatia 6 de 19 / Código Editorial H1)
- **Título:** Derivar recortes comparáveis sem alterar a referência humana
- **Tipo:** RF | **Cerimônia:** Strict | **Perfil:** enxuto
- **Esforço:** Humano M / IA G
- **Origem / Requisito:** `RF-64`
- **Depende de:** `TASK-RF-061` (Fatia C1 — concluída)
- **Commit Base:** `1568479b487d40d0d0ac5d02da61b7a51e031129`

---

## 2. Contexto, Problema e Objetivos
### Contexto
Na Fatia C1 (`TASK-RF-061`), integramos o suporte a roteiros exportados (`eu-roteirizo/roteiro/v1`) como referências imutáveis (`ExportedRouteReference`), preservando suas paradas e ponto de partida do veículo e computando a cobertura (`RouteReferenceCoverage`).
Quando um operador importa um romaneio onde o roteiro está incompleto (por exemplo, 29 de 43 entregas planejadas em 12 paradas, com 14 entregas não alocadas), todas as receitas algorítmicas atuais (Vizinho Mais Próximo, 2-opt, Inserção Mais Econômica, etc.) rodam sobre o universo inteiro de 43 entregas.

### O Problema
1. Não existe isolamento de escopo comparável: comparar uma rota parcial de 29 entregas contra rotas completas de 43 entregas é uma comparação matematicamente e operacionalmente assimétrica ("injusta").
2. Subtrair trechos a posteriori de uma rota de 43 entregas para tentar simular a rota de 29 distorce a otimização, pois a vizinhança espacial muda.
3. Não há mecanismo no laboratório para derivar um subcenário limpo que restrinja o cálculo das heurísticas estritamente às entregas planejadas na referência humana, preservando o cenário original intacto.
4. Falta visibilidade clara na UI sobre a taxa de cobertura parcial do roteiro importado (quantos % e quantas entregas estão configuradas).

### Objetivos
1. **Módulo de Escopo e Derivação Pura (`core/comparisonScope.ts`):**
   - Modelar `ComparisonScope`, `ComparisonScopeMode` (`"universe"` | `"reference_subset"`).
   - Implementar a função pura `deriveScenarioSubset(scenario, targetDeliveryIds, options)` que gera um novo `Scenario` derivado, contendo apenas as entregas selecionadas, sem jamais mutar o cenário original.
   - Conservar rastreabilidade de proveniência (`parentScenarioId`, `scopeMode`).
   - Tratar extremos: se o ponto de partida do veículo for coordenada externa (`externalCoordinate`), preservá-lo integralmente; se for entrega fixa (`fixedDelivery`) e o ponto não pertencer ao recorte, exigir decisão ou sinalizar incompatibilidade explícita, nunca convertendo para "livre" silenciosamente.
2. **Validação de Escopo e Cobertura (`core/validation.ts`):**
   - Validar que o recorte é um subconjunto estrito e válido (sem IDs inexistentes, sem duplicatas, não vazio e com coordenadas disponíveis).
   - Atestar que uma cobertura parcial é válida para estudo de recorte, mas não elegível a vencer o universo completo.
3. **Controles de Escopo e Apresentação na UI (`ScenarioEditor.tsx`, `ComparisonScopeControls.tsx`, `LaboratoryPage.tsx`):**
   - Exibir badge com a porcentagem e contagem de entregas configuradas (ex.: *"Roteiro em construção: 29 de 43 entregas (67%) · 14 não planejadas"*).
   - Disponibilizar alternância de escopo entre **"Universo Completo (43 entregas)"** e **"Recorte da Referência (29 entregas)"**.
   - Ao ativar o recorte, alimentar o executor do laboratório com o cenário derivado de 29 entregas: todas as receitas selecionadas calcularão trajetos somente sobre essas 29 entregas, e o mapa numerará apenas esses 29 pontos de forma justa e comparável.

---

## 3. Arquivos Envolvidos (`plano.muda`)

1. `__utilidades-back-office__/routing-lab/core/comparisonScope.ts` (NOVO)
   - Tipos e funções puras de definição de escopo e derivação de cenários recortados.
2. `__utilidades-back-office__/routing-lab/core/comparisonScope.test.ts` (NOVO)
   - Testes unitários para derivação pura, validação de extremos fora do recorte, imutabilidade do original e recálculo limpo.
3. `__utilidades-back-office__/routing-lab/core/types.ts`
   - Tipos de escopo de comparação, metadados de cenário derivado (`parentScenarioId`, `comparisonScope`).
4. `__utilidades-back-office__/routing-lab/core/scenario.ts`
   - Suporte à preservação de proveniência na criação de cenários derivados.
5. `__utilidades-back-office__/routing-lab/core/scenario.test.ts`
   - Testes de derivação de cenário com proveniência e recálculo limpo de métricas.
6. `__utilidades-back-office__/routing-lab/core/validation.ts`
   - Validação de integridade de partição e relação universo vs. recorte.
7. `__utilidades-back-office__/routing-lab/core/validation.test.ts`
   - Testes para validação de escopos válidos e inválidos.
8. `__utilidades-back-office__/routing-lab/browser/components/ComparisonScopeControls.tsx` (NOVO)
   - Componente visual para alternar entre Universo Completo e Recorte da Referência com badge de cobertura.
9. `__utilidades-back-office__/routing-lab/browser/components/ComparisonScopeControls.test.tsx` (NOVO)
   - Testes do seletor de escopo e renderização de contagens.
10. `__utilidades-back-office__/routing-lab/browser/components/ScenarioEditor.tsx`
    - Integração do indicador de cobertura e controles de escopo no painel de cenário.
11. `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`
    - Gerenciamento do cenário ativo (universo vs. recorte derivado) na sessão do laboratório.
12. `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx`
    - Teste de alternância entre universo e recorte derivado reexecutando receitas.

---

## 4. Critérios de Aceite Formais

1. `comparisonScope.test.ts > deriva recorte sem mutar universo nem referência`
   - Criação de recorte contendo apenas as entregas planejadas sem alterar array de entregas nem referência do cenário original.
2. `comparisonScope.test.ts > extremo fora do recorte exige decisão explícita`
   - Se `start` for `fixedDelivery` com ID excluído do recorte, a derivação rejeita a operação com erro explicativo em vez de mascarar alterando para "livre".
3. `comparisonScope.test.ts > cobertura parcial é válida mas não elegível ao universo completo`
   - Flag de elegibilidade indica que uma solução avaliada sobre recorte só pode competir com outras soluções do mesmo recorte.
4. `scenario.test.ts > métricas do recorte são recalculadas em vez de subtraídas`
   - Garante que a matriz viária e a avaliação recalculam vizinhanças a partir do subconjunto derivado.
5. `ComparisonScopeControls.test.tsx > exibe badge de cobertura parcial e alterna entre universo e recorte`
   - Renderiza contagens reais (ex: 29 de 43, 67%) e dispara callback de mudança de escopo.

---

## 5. Mérito Técnico e Alternativas Profissionais

- **Problema Canônico:** *Subproblem Extraction and Symmetrical Scope Comparison in Vehicle Routing Problems with Partial Human Decisions / Subgraph Routing Scopes*.
- **Alternativas Profissionais Consideradas:**
  1. **Prática 1: Auto-completamento sintético com nós dummy (Dummy Stops / Injection)**
     - *Pegaria o caso concreto?* Preencheria o universo para 43 pontos, mas forjaria decisões inexistentes, violando a integridade da referência humana real observada.
     - *Custo:* Baixo em código, mas altíssimo em risco de falsos positivos e ruído analítico.
  2. **Prática 2: Pós-processamento por subtração de custos (Post-hoc Route Truncation)**
     - *Pegaria o caso concreto?* Subtrairia os trechos não visitados do score total, mas ignoraria que a remoção de paradas intermediárias altera completamente as distâncias e ordens relativas entre as paradas restantes (não conformidade com a malha viária).
     - *Custo:* Médio em código, mas incorreto matematicamente.
  3. **Prática Adotada: Derivação Pura de Subcenário Imutável (Pure Subgraph Scenario Derivation)**
     - *Por que vence:* O cenário derivado é tratado como uma instância legítima de teste, onde todos os algoritmos são executados de forma nativa e justa sobre o mesmo conjunto de 29 nós, mantendo a referência original intocada.

---

## 6. Proporcionalidade e Riscos
- **Proporcionalidade:** Módulo TypeScript puro e componentes leves React. Zero dependências externas adicionadas.
- **Riscos e Mitigações:**
  - *Risco:* Perda de rastreabilidade de qual cenário é pai de qual recorte.
  - *Mitigação:* Metadados explícitos `parentScenarioId` e `comparisonScope` gravados no `Scenario`.
  - *Risco:* Conflito em extremos fixos em entregas excluídas.
  - *Mitigação:* Validação rígida que detecta o desalinhamento e notifica o usuário.

---

## 7. Desfecho e Validação Real

### 1. Comportamento Real e Validação Observada
- **Derivação Imutável de Subcenário (`deriveScenarioSubset`):** Implementada função pura que isola as entregas planejadas na referência humana sem alterar o cenário base. O subcenário derivado recalcula métricas completas para a sua malha, preserva o ponto de partida do veículo (`externalCoordinate`) e grava a linhagem com `parentScenarioId` e `comparisonScope`.
- **Proteção de Extremos Fixos:** Caso o ponto de início fixado em entrega (`fixedDelivery`) esteja fora do recorte selecionado, a operação é rejeitada explicitamente com erro descritivo (`"Extremo inicial fixado na entrega... não pertence ao recorte selecionado. Decisão explícita necessária."`), sem mutação silenciosa para ponto livre.
- **Indicador Visual de Cobertura (`ComparisonScopeControls`):** A UI do laboratório agora exibe um badge contextual indicando se o roteiro importado é parcial (ex.: *"Roteiro em construção: 2 de 3 endereços (67%) · 1 não planejado"*) ou completo (100%), eliminando o ruído analítico de comparações assimétricas não avisadas.
- **Alternador de Escopo de Comparação:** Adicionados botões que permitem alternar dinamicamente entre **"Universo Completo"** e **"Recorte do Roteiro"**. Ao selecionar o recorte, todo o laboratório (seletor de início, mapa, listagem de paradas e execução das receitas) adapta-se exclusivamente às entregas da referência, garantindo que algoritmos concorrentes (Vizinho Mais Próximo, 2-opt, etc.) disputem exatamente o mesmo grafo.
- **Critério de Elegibilidade:** Modelada a regra `isScopeEligibleForTarget`, garantindo que baterias executadas sobre recorte parcial não concorram indevidamente ao ranking ou troféu do universo completo de 43 entregas.

### 2. Armadilhas Técnicas e Peculiaridades de Ambiente
- **Hierarquia de nós em asserções de teste:** O uso de `<strong>` no badge de cobertura causava falha em buscas por expressão regular inteira via `getByText`. A validação via `getByTestId("scope-coverage-badge")` com asserção sobre `textContent` garantiu robustez total aos testes de interface.
- **Singular/Plural contextual:** Inserida regra gramatical para `unplannedCount` (`1 não planejado` vs. `N não planejados`), evitando discrepâncias textuais em cenários com apenas uma entrega pendente.
- **Sincronia de Estado e Worker:** Ao alternar o modo de escopo (`scopeMode`), o estado de execução ativa (`labRunner.resetRun()`), seleções de trecho e inspeções são resetados de forma atômica para evitar que resíduos visuais do universo anterior persistam sobre o subcenário derivado.

### 3. Desfecho dos Gates e Conclusão
- **Critérios de Aceite:** Todos os 5 critérios formais foram rigorosamente evidenciados com código 0 via `node mentor.mjs task criterio`:
  - `[0] comparisonScope.test.ts > deriva recorte sem mutar universo nem referência` (código 0)
  - `[1] comparisonScope.test.ts > extremo fora do recorte exige decisão explícita` (código 0)
  - `[2] comparisonScope.test.ts > cobertura parcial é válida mas não elegível ao universo completo` (código 0)
  - `[3] scenario.test.ts > métricas do recorte são recalculadas em vez de subtraídas` (código 0)
  - `[4] ComparisonScopeControls.test.tsx > exibe badge de cobertura parcial e alterna entre universo e recorte` (código 0)
- **Gates do Projeto:** Bateria completa executada via `node mentor.mjs task gates TASK-RF-062` com 100% de aprovação:
  - `tipos`: ✓ APROVADO (tsc -b)
  - `lint`: ✓ APROVADO (eslint .)
  - `testes`: ✓ APROVADO (vitest - 39 arquivos de teste do laboratório, 208 testes passando)
  - `build`: ✓ APROVADO (vite build)
- **Conclusão:** A Fatia H1 foi concluída com sucesso, estabelecendo os alicerces fundamentais de recorte justo e comparação simétrica para as próximas fatias (C2/H2).
