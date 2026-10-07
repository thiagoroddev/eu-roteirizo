# TASK-RF-064 · Definir métricas extensíveis e fórmulas com ativação por termo

Plano de referência: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/f0-formulas.md`

---

# Plano Técnico de Implementação · TASK-RF-064

## Fatia F0 — Contrato de Métricas Extensíveis, Fórmulas com Ativação por Termo e Isolamento de Objetivo por Receita

- **ID da Tarefa:** `TASK-RF-064`
- **Fatia de:** `TASK-RF-059` (8/19 do Épico de Agrupamento, Fórmulas e Bancada Visual)
- **Código Editorial:** F0
- **Cerimônia:** Strict
- **Pré-requisitos:** `TASK-RF-063` (Fatia C2 concluída)

---

## 1. Contexto e Motivação Técnica

Atualmente, o laboratório de roteirização possui uma definição estática de fórmulas em `formulas/definition.ts` e presets em `formulas/presets.ts`, mas:
1. Todos os termos são assumidos como ativos obrigatoriamente; não existe o conceito de ativar/desativar um termo (`enabled: boolean`) preservando o peso configurado.
2. Não há catálogo técnico formal de métricas com declaração de unidade, escopo, tipo (componente vs agregado) e requisitos de disponibilidade operacional.
3. Fórmulas não diferenciam sobreposição entre grandezas agregadas e componentes (por exemplo, somar tempo total modelado e tempo veicular simultaneamente no mesmo preset de tempo gera dupla contagem oculta).
4. As receitas de otimização em `core/recipe.ts` não possuem uma fórmula de objetivo local isolada; elas dependem de um campo opcional `formulaId` e não garantem que a edição do objetivo da receita A mantenha a receita B e o template compartilhados estritamente intocados.
5. Faltava a separação canônica formalizada em `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/08-receitas-formulas-e-avaliacao.md`: **Objetivo Local da Receita** (função de custo usada pelas heurísticas durante a busca) vs **Avaliação Comum da Rodada** (régua física padronizada aplicada uniformemente a todas as soluções elegíveis para comparação justa no ranking).

A Fatia F0 estabelece esse contrato basilar, servindo de fundação para a adaptação de algoritmos em C3 (`TASK-RF-074`) e a personalização de receitas na UI em F/F1 (`TASK-RF-071` / `TASK-RF-075`).

---

## 2. Decisões Arquiteturais e Estrutura de Domínio

### 2.1. Catálogo Técnico de Métricas (`formulas/metrics.ts`)
- Criar um registro central extensível de descritores de métricas (`MetricDescriptor`):
  - `id`: identificador canônico da métrica (ex.: `"vehicleDistanceMeters"`, `"walkingSeconds"`, `"serviceSeconds"`, etc.).
  - `name`: rótulo técnico descritivo.
  - `unit`: `"meters"` | `"seconds"` | `"count"`.
  - `kind`: `"component"` | `"aggregate"`. Ex.: `totalModeledTimeSeconds` é agregado de tempo; `vehicleTravelSeconds`, `walkingSeconds`, `serviceSeconds`, `stopOverheadSeconds` e `waitSeconds` são componentes.
  - `scope`: `"solution"` | `"stop"` | `"step"`.
  - `isMandatoryInPreset` (opcional, para definir regras como a obrigatoriedade da distância veicular no preset de metros).
  - `availabilityRequirement`: nível de evidência exigido da malha viária ou pedestre para que a métrica seja considerada disponível.
- Permitir registro de métricas dinâmicas adicionais em tempo de execução via `registerCustomMetricDescriptor`, viabilizando experimentos sintéticos sem necessidade de alterar o código de cada receita.

### 2.2. Ativação por Termo e Regras de Preservação (`formulas/definition.ts`)
- Estender `FormulaTerm`:
  - `metric`: chave da métrica registrada no catálogo.
  - `weight`: peso multiplicador não negativo ($\ge 0$).
  - `enabled?: boolean`: se `false`, o termo não contribui para o score (`contribution = 0`) e sua eventual ausência não provoca indisponibilidade da rota, preservando o valor numérico do peso na configuração. Se omitido, padrão é `true`.
  - `unitLabel?: string`: rótulo da unidade para exibição amigável.
  - `isMandatory?: boolean`: se `true`, o termo não pode ser desativado nem receber peso zero (ex.: distância veicular no preset de metros).
- Estender `FormulaDefinition`:
  - `role?: "local_objective" | "common_evaluation" | "standalone"`.
  - Preservar `constantTerm?: number` (aditivo constante finito).

### 2.3. Validação e Consistência Dimensional (`formulas/validate.ts`)
- Rejeitar números não finitos (NaN, Infinity) e pesos estritamente negativos.
- Rejeitar métricas desconhecidas não registradas no catálogo.
- **Detecção de Sobreposição (Anti-Duplicação):** No preset de tempo operacional modelado, rejeitar a inclusão simultânea de um agregado (ex.: `totalModeledTimeSeconds`) e de seus componentes (ex.: `vehicleTravelSeconds`, `walkingSeconds`).
- **Validação de Termos Obrigatórios:** Em presets que definem `isMandatory: true` em termos específicos, rejeitar tentativas de desativar (`enabled: false`) ou neutralizar com peso zero.
- Rejeitar fórmulas onde todos os termos ativos possuam peso zero.

### 2.4. Avaliador com Status de Disponibilidade (`formulas/evaluate.ts`)
- `evaluateFormula` passa a retornar explicitamente:
  - `score`: valor numérico consolidado (ou `Infinity` se indisponível).
  - `unit`: unidade de saída (`"meters" | "seconds" | "points"`).
  - `status`: `"available" | "unavailable"`.
  - `unavailableReason?: string`: motivo explícito quando alguma métrica ativa e ponderada estiver ausente ou inválida.
  - `terms`: decomposição detalhada (`TermContribution`), indicando `enabled`, `rawValue`, `weight`, `contribution` e `status`.
- Termo desativado (`enabled: false`) ou com peso zero (`weight: 0`) **não** gera indisponibilidade quando a métrica correspondente estiver ausente nos resultados da solução.

### 2.5. Presets Canônicos Atualizados (`formulas/presets.ts`)
- `PRESET_MODELED_TIME`: preset padrão (Tempo Operacional Modelado em segundos, pesos 1.0 para condução, caminhada, serviço, overhead e espera).
- `PRESET_VEHICLE_DISTANCE`: Distância Veicular Pura em metros, com `isMandatory: true` no termo veicular.
- `PRESET_SPIKE003_HYPOTHESIS`: Metros Equivalentes (condução 1.0x, parada 400m, caminhada 0.5x).
- `PRESET_BALANCED_TIME`: Tempo Balanceado em segundos (caminhada ponderada a 1.5x).
- Catálogo aberto que não restringe fórmulas customizadas.

### 2.6. Isolamento e Templates Imutáveis em Receitas (`core/recipe.ts` e `core/registry.ts`)
- Estender `Recipe`:
  - Campo `objectiveFormula?: FormulaDefinition`: fórmula própria de objetivo local da receita.
  - Campo `templateId?: string`: referência imutável ao template de origem.
- Função `cloneRecipe(source, newId, overrides)` e método em `registry`:
  - Garante cópia profunda (*deep clone*) da receita e de sua fórmula de objetivo.
  - Alterar termos, pesos ou ativar/desativar métricas na receita clonada A **não** muta a receita B nem o template original compartilhado.

---

## 3. Arquivos a Criar e Modificar

1. `__utilidades-back-office__/routing-lab/formulas/metrics.ts` *(NOVO)*
   - Catálogo de descritores de métricas, tipos de componentes e agregados, requisitos operacionais e registro dinâmico.
2. `__utilidades-back-office__/routing-lab/formulas/metrics.test.ts` *(NOVO)*
   - Testes unitários do catálogo de métricas e verificação de que métricas registradas dinamicamente são aceitas sem whitelist por receita.
3. `__utilidades-back-office__/routing-lab/formulas/definition.ts` *(MODIFICAR)*
   - Adicionar `enabled?: boolean`, `isMandatory?: boolean` em `FormulaTerm`; adicionar `role` em `FormulaDefinition`.
4. `__utilidades-back-office__/routing-lab/formulas/validate.ts` *(MODIFICAR)*
   - Validar ativação por termo, rejeitar termos obrigatórios desativados/zerados, validar métricas contra o catálogo e bloquear sobreposição agregado/componente.
5. `__utilidades-back-office__/routing-lab/formulas/evaluate.ts` *(MODIFICAR)*
   - Suporte a termos desativados, distinção de status `"available" | "unavailable"`, não exigência de métrica para termo inativo ou peso zero.
6. `__utilidades-back-office__/routing-lab/formulas/presets.ts` *(MODIFICAR)*
   - Declarar termos obrigatórios e sincronizar presets com os descritores do catálogo.
7. `__utilidades-back-office__/routing-lab/formulas/formulas.test.ts` *(MODIFICAR)*
   - Testes de oráculos, ativação/desativação, preservação de peso, rejeição de sobreposição e identificação de papéis objetivo vs avaliação comum.
8. `__utilidades-back-office__/routing-lab/core/recipe.ts` *(MODIFICAR)*
   - Adicionar `objectiveFormula?: FormulaDefinition` e utilitários de clonagem profunda imutável.
9. `__utilidades-back-office__/routing-lab/core/recipe.test.ts` *(NOVO)*
   - Testes garantindo isolamento estrito: editar fórmula de A não altera B nem o template.
10. `__utilidades-back-office__/routing-lab/browser/components/FormulaEditorModal.tsx` *(MODIFICAR)*
    - Ajuste de indexação tipada para `term.metric: MetricField | string`.
11. `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` *(MODIFICAR)*
    - Atualização dos mocks de `scoreBreakdown` e `TermContribution` para novo contrato de `status`.
12. `__utilidades-back-office__/routing-lab/core/registry.ts` *(MODIFICAR)*
    - Delegação de `duplicateRecipe` para `cloneRecipe`.

---

## 4. Critérios de Aceite e Verificação Técnica

1. **`recipe.test.ts > alterar fórmula de A preserva B e template`**
   - Clonar uma receita e alterar seus pesos ou ativar/desativar termos mantém a receita original e o template compartilhado intactos byte a byte.
2. **`formulas.test.ts > identifica objetivo local e avaliação comum sem confundir seus scores`**
   - Garante que a fórmula local de busca da receita calcula o custo interno da heurística e que a régua comum avalia a solução de forma independente, sem misturar os papéis no score.
3. **`formulas.test.ts > peso zero dispensa métrica ausente e peso ativo torna score indisponível`**
   - Uma métrica não disponível na solução com peso zero ou `enabled: false` não impede o cálculo do score; se o termo estiver ativo com peso positivo, o score é marcado como `"unavailable"` com motivo explícito.
4. **`formulas.test.ts > rejeita dimensão incompatível e número não finito`**
   - Pesos negativos, valores NaN, Infinity ou termos desconhecidos fora do catálogo são terminantemente rejeitados na validação.
5. **`metrics.test.ts > métrica registrada é avaliada sem whitelist por receita`**
   - Uma nova métrica cadastrada no catálogo via código é avaliada no pipeline de fórmulas sem que nenhuma receita precise ser alterada manualmente.
6. **`formulas.test.ts > preset de tempo rejeita agregado e componente sobrepostos`**
   - A validação bloqueia a combinação simultânea de tempo total modelado e parcelas temporais individuais que componham esse total.

---

## 5. Mérito Técnico e Alternativas Profissionais

- **Problema Canônico:** *Multi-Objective Cost Metric Extensibility and Local Objective Isolation in Routing Benchmarks (Decoupled Objective vs Evaluation Architecture)*.
- **Alternativas Consideradas:**
  1. *Fórmula Global Única para Busca e Avaliação:* Simples na UI, mas acopla todas as receitas e impede experimentos simultâneos onde heurísticas distintas buscam objetivos diferentes.
  2. *Ranking pelo Score Próprio de Cada Receita:* Ilusório e perigoso; uma receita poderia vencer o ranking simplesmente zerando pesos ou omitindo componentes de custo.
  3. *Arquitetura Adotada: Objetivo Local da Receita + Régua Comum de Avaliação Padronizada:* Garante liberdade total para receitas experimentarem objetivos próprios durante a busca, ao mesmo tempo em que preserva a comparabilidade rigorosa no ranking sob a régua comum de tempo modelado.

---

## 6. Proporcionalidade e Riscos

- **Proporcionalidade:** Implementação em TypeScript puro, reaproveitando as estruturas de dados existentes de `FormulaDefinition` e `Recipe`. Sem dependências externas de parsers ou linguagens de script.
- **Riscos e Mitigações:**
  - *Risco:* Incompatibilidade com serialização legada de experimentos salvos.
  - *Mitigação:* Ausência de `enabled` é tratada por default como `true`; fórmulas legadas sem papel explícito são tratadas como `standalone` ou `common_evaluation`.
  - *Risco:* Vazamento de referências mutáveis entre receitas.
  - *Mitigação:* `cloneRecipe` realiza congelamento e clonagem por valor (*structured clone* / spread recursivo).

---

## 7. Desfecho e Validação Real

### 7.1. Comportamento Real Observado
1. **Catálogo Extensível de Métricas (`formulas/metrics.ts`):** O registro central consolidou as 9 métricas elementares (`vehicleDistanceMeters`, `vehicleTravelSeconds`, `walkingMeters`, `walkingSeconds`, `serviceSeconds`, `stopOverheadSeconds`, `stopCount`, `directMeters`, `waitSeconds`) e os agregados (`totalModeledTimeSeconds`, `totalWalkMeters`), declarando unidades, escopo (`solution`/`stop`/`step`) e tipo (`component` vs `aggregate`). A função `registerCustomMetricDescriptor` permite estender o catálogo dinamicamente em tempo de execução sem exigir whitelists em cada receita.
2. **Ativação por Termo e Preservação de Pesos (`formulas/definition.ts` e `formulas/evaluate.ts`):** A adição de `enabled?: boolean` permite desativar métricas em uma fórmula preservando intacto o valor numérico do peso configurado na UI ou nos presets. Métricas ausentes com `enabled: false` ou `weight: 0` não impedem o cálculo do score; já métricas ativas ausentes com peso positivo marcam formalmente a solução com `status: "unavailable"` (`score: Infinity`), expondo a causa explícita em `unavailableReason`.
3. **Anti-Duplicação e Detecção de Sobreposição (`formulas/validate.ts`):** A validação identifica e bloqueia combinações simultâneas de grandezas agregadas e suas componentes (ex.: `totalModeledTimeSeconds` somado a `vehicleTravelSeconds` ou `walkingSeconds`), impedindo distorções matemáticas por contagem dupla oculta. Termos desativados não conflitam.
4. **Isolamento Estrito de Objetivos Locais de Receitas (`core/recipe.ts` e `core/registry.ts`):** Cada receita possui agora suporte a `objectiveFormula` independente e `templateId`. A função `cloneRecipe` realiza clonagem profunda por valor, garantindo que alterações na fórmula de busca de uma receita derivada jamais afetem outras receitas ou o template compartilhado. A suíte de 229 testes do laboratório passou integralmente.

### 7.2. Armadilhas Técnicas e Aprendizados
1. **Indexação Dinâmica e Segurança de Tipos:** A extensão de `FormulaTerm.metric` para `MetricField | string` permitiu suportar métricas dinâmicas sem acoplar o enum central, mas exigiu checagem explícita de chaves no `FormulaEditorModal` e em `FORMULA_METRIC_LABELS` para não causar regressões em tipagens estritas de TypeScript.
2. **Contrato de Disponibilidade vs Score Numérico:** Ao invés de lançar exceções ou retornar `NaN` quando uma métrica ativa não estava presente no resultado da solução, o avaliador retorna uma estrutura rica com `status: "available" | "unavailable"`. Isso assegura que rankings e interfaces tratem soluções incompletas de forma limpa e determinística, sem quebrar o fluxo de renderização.

### 7.3. Desfecho dos Gates e Conclusão
- **Critérios de Aceite:** 6/6 critérios de aceite foram validados individualmente e aprovados via `node mentor.mjs task evidencia TASK-RF-064`.
- **Gates da Tarefa:** Todos os 4 gates de produto (`tipos`, `lint`, `testes`, `build`) foram executados via `node mentor.mjs task gates TASK-RF-064` e concluídos com sucesso (código 0).
- **Conclusão:** A fatia cumpre integralmente os requisitos arquiteturais e funcionais da Fatia F0, deixando a base pronta para os algoritmos de busca customizada em C3 (`TASK-RF-074`) e a parametrização visual de receitas na UI.

