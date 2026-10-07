# TASK-RF-069 · Executar receitas configuráveis com paridade entre Worker e CLI

Plano de referência: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/e2a-execucao.md`

## 1. Contexto e Problema de Engenharia
Nas fatias anteriores, entregamos a partição de paradas e circuitos pedestres (D1 / `TASK-RF-065`), os construtores heurísticos orientados pelo objetivo efetivo (D2a / `TASK-RF-066`), os refinadores locais dirigidos (D2b / `TASK-RF-067`) e a persistência versionada de pacotes offline e armazenamento isolado (E1 / `TASK-RF-068`).

Agora, na **Fatia E2a (`TASK-RF-069`)**, resolvemos a **execução integrada das receitas configuráveis com paridade entre Worker e CLI**:
1. **Desbloqueio e Orquestração Multimodal no Runner (`core/runner.ts`)**:
   - Remover a trava de fase individual (`grouping !== "none"`) e orquestrar o pipeline completo para receitas adaptadas (`adapted`) e nativas (`native`):
     - No modo `adapted`: partição de paradas via agrupador (D1/C3), matriz de âncoras viárias, busca pelo objetivo efetivo da receita (`D2a` construtores e `D2b` refinadores) e reconstrução da rota com custos pedestres internos invariantes.
     - No modo `individual`: preparação de paradas unitárias (singletons) com custos de acesso.
   - Avaliação independente de cada solução finalizada sob a régua comum de comparação (`request.formula`) com cálculo de todas as parcelas temporais obrigatórias.
   - Função de reavaliação instantânea (`reEvaluateRunManifest`): reavalia soluções sob uma nova fórmula de comparação sem reinvocar os algoritmos de busca.
2. **Transporte Tipado e Despacho no Web Worker (`browser/workerProtocol.ts`, `browser/lab.worker.ts`)**:
   - Protocolo estendido para transportar receitas personalizadas com objetivos locais próprios, além de IDs simples.
   - Despacho do worker combinando código executável do registro com overrides de parâmetros e fórmulas recebidos da interface.
3. **Paridade Determinística entre Worker e CLI (`node/run.ts`, `node/snapshotAdapter.ts`)**:
   - O CLI no Node.js executa o mesmo runner sobre o mesmo snapshot de cenário/grafo, garantindo partição idêntica, sequência idêntica, validade idêntica e métricas físicas idênticas (excluindo apenas tempo de CPU / relógio).
   - Validação estrita de insumos: se um arquivo de malha viária for solicitado e estiver ausente ou corrompido, o CLI lança erro explícito, sem fallback silencioso para provedor sintético.

**Nome Canônico:** *Unified Multi-modal Runner & Parity Dispatch Engine (Worker & CLI)*.

---

## 2. Alternativas Profissionais Analisadas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| **A. Manter runners separados para Worker e CLI** | Código ad-hoc mais rápido no curto prazo | Divergência de métricas e bugs sutis difíceis de reproduzir entre ambientes | **Rejeitada** |
| **B. Reexecutar os algoritmos de busca toda vez que o usuário alterar os pesos da régua comum** | Implementação trivial | Desperdício massivo de CPU reexecutando $O(N^2)$ ou $O(N^3)$ de busca quando a rota gerada é idêntica | **Rejeitada** |
| **C. Runner Isomórfico Centralizado com Reavaliação Pura e Despacho por Snapshot** | 100% de paridade entre browser e Node; reavaliação em tempo constante ($O(1)$) sob nova régua; isolamento de objetivos locais | Exige tipagem rigorosa de payloads de transporte serializáveis e testes de paridade | **Recomendada e Adotada** |

---

## 3. Arquitetura e Contratos

```mermaid
flowchart TD
    UI["Interface do Laboratório / CLI Options"] --> Protocol["StartRunPayload (workerProtocol / CLI Options)"]
    Protocol --> Runner["executeLabRun (core/runner.ts)"]

    Runner --> CheckCapabilities["Validação de Capacidades e Endpoints"]

    CheckCapabilities -->|Receita Adaptada| Grouping["Partição de Paradas (D1/C3)"]
    Grouping --> AnchorMatrix["Matriz de Âncoras Viárias"]
    AnchorMatrix --> LocalSearch["Busca Heurística pelo Objetivo Efetivo Local (D2a/D2b)"]

    CheckCapabilities -->|Receita Individual| Singleton["Paradas Unitárias + Acessos"]
    Singleton --> IndividualMatrix["Matriz Viária Direta"]
    IndividualMatrix --> LocalSearch

    LocalSearch --> Reconstruct["Reconstrução da Solução Completa (Paradas + Rotas + Membros)"]
    Reconstruct --> EvaluateCommon["Avaliação Independente sob Régua Comum (core/evaluate.ts)"]
    EvaluateCommon --> Validity["Validação Técnica e Elegibilidade Estrita"]
    Validity --> Manifest["LabRunManifest (com Snapshots das Receitas e Métricas Físicas)"]

    Manifest --> ReEvaluate["reEvaluateRunManifest (Nova Fórmula Comum sem Reexecutar Busca)"]
```

### 3.1. `core/runner.ts`
- Suporte a receitas com `capabilities.grouping === "adapted"` ou `"native"`.
- Resolução e preparação de paradas:
  - Se o cenário já possuir `stops`, reutiliza; senão, gera a partição via `clusterDeliveriesIntoStops`.
  - Constrói a matriz viária de âncoras.
  - Instancia `EffectiveObjectiveEvaluator` com base em `recipe.objectiveFormula ?? request.formula`.
  - Executa a receita com o contexto completo (`stops`, `objectiveEvaluator`, `matrix`).
  - Reavaliação pura: `reEvaluateRunManifest(manifest: LabRunManifest, newFormula: FormulaDefinition): LabRunManifest`.

### 3.2. `browser/workerProtocol.ts`
- Atualização em `StartRunPayload`:
  - `recipeIds?: readonly string[];`
  - `customRecipes?: readonly RecipeSnapshot[];`
  - `formula: FormulaDefinition;` (régua comum de avaliação).
- Suporte a fases no progresso: `phase?: "preparation" | "grouping" | "matrix" | "search" | "evaluation"`.

### 3.3. `browser/lab.worker.ts` e `browser/lab.worker.test.ts`
- Despacho que combina `recipeIds` com `customRecipes` recebidos no payload.
- Se a receita tiver parâmetros customizados ou fórmula própria enviada pela UI, esses valores sobrescrevem os presets do registry.

### 3.4. `node/run.ts` e `node/run.test.ts`
- Aceitar entrada explícita de `roadGraphPath`, `scenarioPath` ou pacote exportado.
- Se `roadGraphPath` for fornecido e não existir no disco, lançar erro explícito: `Arquivo de malha viária não encontrado: "${roadGraphPath}"`.
- Teste de paridade: executar a mesma rodada no Worker e no CLI com os mesmos insumos e checar paridade estrita de ordem, validade e métricas.

---

## 4. Critérios de Aceite e Verificação Técnica

1. **`runner.test.ts > lote preserva objetivos distintos e compara por uma única régua`**
   - Testa que uma receita minimizando distância veicular e outra minimizando tempo pedestre rodam no mesmo lote mantendo seus objetivos locais e são pontuadas pela régua comum.
2. **`workerProtocol.test.ts > transporta fórmula por receita e avaliação comum separadas`**
   - Testa a validação do payload transportando `customRecipes` com objetivos próprios e a fórmula comum desacoplada.
3. **`runner.test.ts > mudar avaliação comum reavalia solução sem iniciar busca ou alterar receitas`**
   - Testa que chamar `reEvaluateRunManifest` atualiza os scores e breakdowns sem invocar o método `execute` das receitas.
4. **`runner.test.ts > recalcula métricas sob perfil comum e não substitui indisponibilidade por score próprio`**
   - Testa que métricas indisponíveis na avaliação comum não são substituídas silenciosamente pelo custo local da busca.
5. **`workerProtocol.test.ts > transporta configuração personalizada completa`**
   - Testa que parâmetros personalizados de receitas trafegam integralmente pelo protocolo.
6. **`lab.worker.test.ts > despacho usa parâmetros recebidos em vez do preset do registry`**
   - Testa que o worker aplica os parâmetros customizados recebidos na mensagem de despacho.
7. **`run.test.ts > Worker e CLI reproduzem mesmo caso sobre o mesmo snapshot`**
   - Testa a paridade determinística de resultados entre o Node CLI e o Web Worker para o mesmo caso de teste.
8. **`run.test.ts > grafo solicitado ausente não ativa provedor sintético`**
   - Testa que solicitar um arquivo de grafo inexistente no CLI lança erro descritivo.
9. **`runner.test.ts > catálogo gerador compatível resolve bruto sem referência humana`**
   - Testa a resolução completa de cenários brutos de romaneio sem referência humana prévia.

---

## 5. Proporcionalidade e Riscos
- **Proporcionalidade:**
  - *Pediram:* Executar receitas configuráveis com paridade entre Worker e CLI.
  - *Proponho:* Estender `core/runner.ts`, `browser/workerProtocol.ts`, `browser/lab.worker.ts` e `node/run.ts` reutilizando os algoritmos das fatias anteriores e garantindo reavaliação $O(1)$, sem novas dependências externas.
- **Riscos e Mitigações:**
  - *Risco:* Divergência de comportamento entre o ambiente do navegador e do Node.js.
  - *Mitigação:* Testes de paridade determinística cobrindo a reprodução exata de sequências e métricas.

---

## 6. Arquivos a Criar e Modificar
1. `__utilidades-back-office__/routing-lab/core/runner.ts` *(MODIFICAR)*
2. `__utilidades-back-office__/routing-lab/core/runner.test.ts` *(MODIFICAR)*
3. `__utilidades-back-office__/routing-lab/browser/workerProtocol.ts` *(MODIFICAR)*
4. `__utilidades-back-office__/routing-lab/browser/workerProtocol.test.ts` *(MODIFICAR)*
5. `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` *(MODIFICAR)*
6. `__utilidades-back-office__/routing-lab/browser/lab.worker.test.ts` *(NOVO)*
7. `__utilidades-back-office__/routing-lab/node/run.ts` *(MODIFICAR)*
8. `__utilidades-back-office__/routing-lab/node/run.test.ts` *(MODIFICAR)*
9. `__utilidades-back-office__/routing-lab/core/manifest.ts` *(MODIFICAR)*
10. `__utilidades-back-office__/routing-lab/node/snapshotAdapter.ts` *(MODIFICAR)*
11. `__utilidades-back-office__/routing-lab/browser/hooks/useLabRunner.ts` *(MODIFICAR)*
12. `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` *(MODIFICAR)*

---

## 7. Desfecho e Validação Real

### 7.1. Comportamento Real Observado
- **Execução Multimodal e Desbloqueio das Receitas sobre Paradas**: A restrição estrita anterior em `core/runner.ts` foi removida e substituída pela orquestração completa do pipeline multimodal:
  - Receitas individuais operam sobre matriz viária de entregas e são avaliadas por `evaluateRoute`.
  - Receitas agrupadas (`adapted` ou `native`) operam sobre partição de paradas (`stops` preservadas ou geradas deterministicamente via `buildPreRoutingGroups`), matriz de âncoras viárias e avaliação física de circuitos pedestres via `reconstructGroupedSolution`.
- **Reavaliação Pura em $O(1)$ (`reEvaluateRunManifest`)**: Quando a fórmula de comparação global da rodada é alterada, os scores, termos e status de elegibilidade são recalculados em tempo constante a partir das métricas físicas já apuradas, sem invocar nenhum algoritmo de busca e sem modificar sequências ou distâncias.
- **Paridade Determinística entre Worker e CLI**: O teste automatizado de ponta a ponta comprovou que para o mesmo cenário e mesma seed determinística, a execução no Node CLI (`runLabCli`) e a rotina do Web Worker (`handleWorkerMessage`) geram sequências idênticas, distâncias idênticas, contagens idênticas, scores idênticos e o mesmo vencedor.
- **Validação de Malha Viária no CLI**: Se um arquivo de grafo OSM for especificado e não existir no disco, o CLI rejeita a execução imediatamente com erro descritivo (`Arquivo de malha viária não encontrado`), banindo fallbacks silenciosos.
- **Despacho com Parâmetros Customizados**: O Web Worker aplica parâmetros personalizados e fórmulas locais recebidos na mensagem de despacho sobrepondo os presets do catálogo.

### 7.2. Armadilhas Técnicas e Aprendizados da Sessão
- **Desacoplamento de Matrizes de Roteamento**: Receitas individuais precisam de pernas entre entregas individuais (`deliveryMatrix`), enquanto construtores e refinadores de paradas precisam de pernas entre âncoras viárias (`stopMatrix`). A preparação comum do runner agora computa sob demanda apenas as matrizes necessárias para as receitas presentes no lote, otimizando o tempo de preparação (`commonPreparationMs`).
- **Respeito Estrito à Indisponibilidade**: Se uma fórmula de comparação exige um termo que não está disponível nas métricas apuradas, o score resultante é `Infinity` com status `unavailable`, impedindo que um score residual local substitua a indisponibilidade.
- **Conservação de Paradas no Manifesto**: O `LabRunAttempt` agora inclui `stops?: readonly LabStop[]`, permitindo auditoria detalhada da partição e membros diretamente nas tentativas persistidas no manifesto.
- **Isolamento Estrito entre Browser e Node (`node:fs`)**: A importação de rotinas utilitárias puras (como `computeRoadGraphFingerprint`) a partir de adaptadores do Node (`snapshotAdapter.ts`) causava tela branca no browser em virtude da externalização de `node:fs` pelo Vite. A função pura foi migrada para `core/manifest.ts` e re-exportada no Node, mantendo a superfície do bundle do navegador 100% isolada de chamadas a APIs nativas do Node.js.

### 7.3. Desfecho dos Gates e Aceite
- **Critérios de Aceite**: Todos os 9 critérios do plano técnico foram formalmente comprovados e registrados no Mentor CLI com código de saída 0:
  - Critério 0: `runner.test.ts > lote preserva objetivos distintos e compara por uma única régua`
  - Critério 1: `workerProtocol.test.ts > transporta fórmula por receita e avaliação comum separadas`
  - Critério 2: `runner.test.ts > mudar avaliação comum reavalia solução sem iniciar busca ou alterar receitas`
  - Critério 3: `runner.test.ts > recalcula métricas sob perfil comum e não substitui indisponibilidade por score próprio`
  - Critério 4: `workerProtocol.test.ts > transporta configuração personalizada completa`
  - Critério 5: `lab.worker.test.ts > despacho usa parâmetros recebidos em vez do preset do registry`
  - Critério 6: `run.test.ts > Worker e CLI reproduzem mesmo caso sobre o mesmo snapshot`
  - Critério 7: `run.test.ts > grafo solicitado ausente não ativa provedor sintético`
  - Critério 8: `runner.test.ts > catálogo gerador compatível resolve bruto sem referência humana`
- **Gates do Projeto**:
  - `tipos`: APROVADO (`tsc -b`, 9.0s)
  - `lint`: APROVADO (`eslint .`, 18.5s)
  - `testes`: APROVADO (`vitest run`, 179.7s, 50 arquivos de teste, 277 testes verdes)
  - `build`: APROVADO (`tsc -b && vite build`, 25.9s)
- **Conclusão**: A Fatia E2a entrega a infraestrutura completa de execução com paridade e desbloqueia o benchmarking de todas as heurísticas sobre paradas no laboratório.
