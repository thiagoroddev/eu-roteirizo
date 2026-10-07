# TASK-RF-071 · Integrar editor de fórmulas e controles executáveis de agrupamento

Plano de referência: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/f-interface.md`
Contexto e Diretrizes Complementares:
- `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/08-receitas-formulas-e-avaliacao.md`
- `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/09-caminhada-obrigatoria-e-adaptacao.md`

---

### 1. Contexto e Problema de Engenharia

Na Fatia E2b (`TASK-RF-070`), concluímos o controle de orçamento determinístico, progresso por fase e a arquitetura de cancelamento com dupla barreira no Web Worker e host.

Agora, na **Fatia F (`TASK-RF-071`)**, integramos a interface gráfica da bancada (`browser/`) para que a configuração de agrupamento, pressupostos operacionais e fórmulas locais das receitas se tornem **totalmente executáveis e editáveis**, respeitando os seguintes princípios:

1. **Separação Canônica entre Objetivo Local da Receita e Avaliação Comum da Rodada**:
   - Cada receita possui uma **fórmula própria de objetivo** (`objectiveFormula`), com termos ativos e pesos locais que orientam a busca heurística (quando suportado por suas capacidades).
   - O modal global **"Ajustar pesos da avaliação"** (`FormulaEditorModal`) ajusta exclusivamente a **régua comum de comparação pós-busca**, não alterando a fórmula de nenhuma receita nem ativando termos locais.
2. **Controles Executáveis de Agrupamento (`GroupingControls`)**:
   - Substituição de `FutureGroupingControls` (que era apenas um aviso estático "Fatia F+") por controles reais e reativos.
   - Suporte a modo individual (`"none"`) e agrupamento prévio (`"cluster-first"`).
   - Preservação de limites arbitrários e personalizados fora de presets (`searchRadiusMeters`, `maxWalkFromStopMeters`, `maxLoopStreetMeters`, `maxDeliveriesPerStop`, `maxPackagesPerStop`). Limites opcionais aceitam ausência explícita (sem "zero mágico").
3. **Editor de Receitas Rico e Seguro (`RecipeEditorModal`)**:
   - Edição de nome, descrição, parâmetros algorítmicos e fórmula própria.
   - Descoberta dinâmica de métricas registradas (`getAllMetricDescriptors()`), sem lista fechada hardcoded no componente.
   - Ativação/desativação de termos preservando o peso anterior (termos obrigatórios não podem ser desativados).
   - Validação estrita de pesos (> 0, número finito): se o usuário digitar peso inválido, o input mantém o texto digitado sem resetar silenciosamente para zero, mas impede o salvamento.
   - Isolamento total por valor: editar uma variante A não afeta a variante B nem o template original; cancelar descarta rascunho sem vazar mutações; clonar gera nova identidade e incrementa revisão.
4. **Ciclo de Vida de Estado no `LaboratoryPage`**:
   - Editar configurações ou parâmetros locais não corrompe nem altera o snapshot (`manifest`) de rodadas executadas anteriormente.
   - Distinção nítida entre **"Reavaliar resultados"** (aplica nova régua comum sobre o manifesto atual sem reprocessar rotas) e **"Executar receitas"** (despacha nova busca com os snapshots e parâmetros locais atuais).
   - Sinalização de "alterações ainda não executadas" quando a configuração atual divergir do manifesto ativo.

---

### 2. Alternativas Profissionais Analisadas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| **A. Manter fórmula global única editada no topo e replicada para todas as receitas** | Menor esforço de interface | Impede comparar receitas com objetivos heterogêneos simultaneamente; acopla parâmetros | **Rejeitada** |
| **B. Permitir fórmulas locais mas ordenar o ranking pelo score próprio de cada receita** | Simples | Comparação desonesta: receitas poderiam vencer simplesmente diminuindo pesos ou desligando custos | **Rejeitada** |
| **C. Fórmulas Próprias por Receita no Editor Local + Régua Comum Independente no Painel de Avaliação** | Isolamento robusto, comparação justa e transparente; atende plenamente o propósito científico do laboratório | Exige gerenciar snapshots isolados, formulários dinâmicos e persistência consistente | **Recomendada e Adotada** |

**Nome Canônico:** *Decoupled Local Objective Tuning & Uniform Benchmark Evaluation Architecture*.

---

### 3. Arquitetura e Contratos de Componentes

```mermaid
graph TD
    subgraph UI ["Bancada do Laboratório (LaboratoryPage)"]
        GC[GroupingControls<br/>Modo e Limites]
        RC[RecipeCatalog<br/>Listagem de Receitas]
        REM[RecipeEditorModal<br/>Personalizar Receita A / B]
        FEM[FormulaEditorModal<br/>Ajustar Pesos da Avaliação Comum]
        RCtrl[RunControls<br/>Executar / Reavaliar]
    end

    subgraph State ["Estado e Catálogo"]
        Catalog[getAllMetricDescriptors<br/>Catálogo Dinâmico de Métricas]
        Snapshots[Custom Recipe Snapshots<br/>Fórmulas Próprias Isoladas]
        CommonFormula[Common Evaluation Formula<br/>Régua Comum da Rodada]
    end

    GC -->|Atualiza GroupingConfig| UI
    RC -->|Abre Personalizar| REM
    REM -->|Lê métricas registradas| Catalog
    REM -->|Salva snapshot isolado| Snapshots
    FEM -->|Ajusta apenas| CommonFormula
    RCtrl -->|Executar| Worker[Web Worker / Runner]
    RCtrl -->|Reavaliar| HostEval[Reavaliação Local Host]
```

#### 3.1. `browser/components/GroupingControls.tsx` (Novo)
Substitui `FutureGroupingControls.tsx`.
- Props:
  ```typescript
  export interface GroupingControlsProps {
    readonly config: GroupingConfig;
    readonly onChange: (config: GroupingConfig) => void;
    readonly disabled?: boolean;
  }
  ```
- Campos:
  - Seletor de Modo: Individual (`"none"`, `enabled: false`) vs. Agrupamento Prévio (`"cluster-first"`, `enabled: true`).
  - Inputs numéricos com unidades em português:
    - Raio de busca espacial (`searchRadiusMeters` / `maxWalkingRadiusMeters`, padrão 150m ou personalizável).
    - Distância máxima a pé da parada (`maxWalkFromStopMeters`, padrão 60m ou personalizável).
    - Limite de circuito a pé na rede (`maxLoopStreetMeters` / `maxWalkingCircuitsMeters`, padrão 120m ou personalizável).
    - Limite de entregas por parada (`maxDeliveriesPerStop`, opcional).
    - Limite de pacotes por parada (`maxPackagesPerStop`, opcional).
  - Preservação estrita de números digitados, inclusive fora de presets (ex.: 73m, 145m).
  - Limites opcionais podem ser limpos/desmarcados sem forçar `0`.

#### 3.2. `browser/components/RecipeEditorModal.tsx` (Reformulado)
- Props:
  ```typescript
  export interface RecipeEditorModalProps {
    readonly isOpen: boolean;
    readonly recipe: Recipe | null;
    readonly onClose: () => void;
    readonly onSaveCustomRecipe: (customRecipe: Recipe) => void;
  }
  ```
- Estrutura Interna:
  - Cria cópia local e profunda do snapshot da receita (`createRecipeSnapshot(recipe)`).
  - Rascunho de fórmula local (`objectiveFormula`):
    - Se a receita não tiver fórmula local, inicializa com `PRESET_MODELED_TIME` ou template correspondente.
    - Seletor de modelo de fórmula base (`ALL_CANONICAL_PRESETS`).
    - Lista dinâmica de termos:
      - Obtenção dinâmica via `getAllMetricDescriptors()`.
      - Nome em português, unidade técnica e seletor/input de peso.
      - Checkbox/botão de ativar/desativar:
        - Termos obrigatórios (`isMandatory: true`, ex: `vehicleDistanceMeters` no preset veicular) não podem ser desativados.
        - Termos opcionais podem ser desativados, **preservando seu peso original** para restauração posterior ao reativar.
      - Botão "Adicionar Termo": dropdown com métricas do catálogo que ainda não constam na fórmula.
      - Botão "Remover Termo" (somente para termos opcionais).
  - Validação em tempo real:
    - Se qualquer peso for `<= 0` ou `NaN` ou string vazia, marca erro no campo, mantém o texto no rascunho sem zerar silenciosamente, e desabilita o botão "Salvar Variante".
    - Se não houver termos ativos com peso > 0, bloqueia salvamento.
  - Salvamento / Cancelamento:
    - Cancelar: simplesmente fecha e descarta o estado local, sem mutar a receita externa.
    - Salvar: cria nova receita clonada via `cloneRecipe` com novo ID (`${recipe.id}-custom-${Date.now()}`), incremento de revisão, novos parâmetros e novo `objectiveFormula`.

#### 3.3. `browser/components/FormulaEditorModal.tsx` (Reforçado)
- Garante que a edição dos pesos comuns da avaliação:
  - Não toca nem altera `recipe.objectiveFormula` de nenhuma receita selecionada ou customizada.
  - Altera apenas o estado `formula` global da rodada.
  - Título e mensagens reforçadas: "Pesos da avaliação da rodada" e "Ajusta a régua comum de comparação dos resultados".

#### 3.4. `browser/LaboratoryPage.tsx` (Reconciliado)
- Substitui `FutureGroupingControls` por `GroupingControls`, gerenciando estado `groupingConfig: GroupingConfig`.
- Persiste `groupingConfig` e `customRecipes` na sessão ativa (`saveActiveLabSession` / `loadActiveLabSession`).
- Rascunho vs. Execução:
  - Modificar `groupingConfig`, parâmetros de receitas ou extremos não apaga nem altera `manifest` anterior. O `manifest` gerado permanece imutável até que uma nova rodada seja executada.
  - Exibe banner / badge de "Configurações alteradas (não executadas)" quando o estado atual divergir do manifesto concluído.
  - "Reavaliar resultados" chama `labRunner.reevaluateRun(formula)` sem invocar `START_RUN` no Worker.
  - "Executar receitas" compila `customRecipes` atualizadas e envia `START_RUN` para o Worker.

---

### 4. Critérios de Aceite e Verificação Técnica

1. **`GroupingControls.test.tsx > preserva limites personalizados fora dos presets`**
   - Renderiza `GroupingControls`, digita valores arbitrários (ex: 73m de raio, 145m de circuito), e valida que o callback `onChange` emite o objeto com os exatos números informados.
2. **`RecipeEditorModal.test.tsx > adiciona termo traduzido na fórmula local e bloqueia peso inválido`**
   - Abre modal de receita, adiciona métrica opcional do catálogo, digita peso inválido (`-5` ou `0`), valida que mensagem de erro surge e botão salvar é desabilitado. Corrige para `1.5` e valida salvamento.
3. **`RecipeEditorModal.test.tsx > salva configuração serializável sem perder pressupostos`**
   - Valida que o snapshot da receita salva contém `name`, `parameters`, `objectiveFormula`, `capabilities` e `groupingMode` íntegros e serializáveis.
4. **`LaboratoryPage.test.tsx > editar configuração não altera snapshot da rodada anterior`**
   - Com manifesto existente concluído, edita limites de agrupamento e parâmetros no formulário; valida que `labRunner.manifest` e os scores das tentativas permanecem inalterados.
5. **`LaboratoryPage.test.tsx > distingue reavaliação de nova busca`**
   - Testa que clicar em "Reavaliar" apenas recalcula pontuações sob nova fórmula sem despachar `START_RUN`, enquanto "Executar" despacha o novo lote completo ao Worker.
6. **`RecipeEditorModal.test.tsx > desativa e reativa termo de A preservando peso e B intacta`**
   - Em receita A, desativa um termo com peso `2.5`; reativa e confere que o peso `2.5` foi restaurado; confere que receita B não sofreu qualquer mutação.
7. **`RecipeEditorModal.test.tsx > apresenta nova métrica registrada sem lista local`**
   - Registra dinamicamente uma métrica customizada com `registerCustomMetricDescriptor`; abre o modal e confere que a métrica aparece disponível no dropdown de termos sem alterações no código do componente.
8. **`FormulaEditorModal.test.tsx > ajustar pesos comuns não altera fórmula de receita alguma`**
   - Abre o editor de fórmula comum, altera pesos de avaliação, salva; confere que as receitas do catálogo mantêm seus respectivos `objectiveFormula` inalterados.
9. **`RecipeEditorModal.test.tsx > cancelar e clonar não vazam alterações para original ou template`**
   - Edita rascunho e clica em cancelar; confere que a receita original permanece intacta. Clona receita; confere que alterações na nova não afetam a anterior.

---

### 5. Proporcionalidade e Riscos

- **Proporcionalidade:**
  - *Pediram:* Integrar editor de fórmulas e controles executáveis de agrupamento.
  - *Proponho:* Substituir o componente de aviso futuro por controles reais de agrupamento e evoluir os modais existentes (`RecipeEditorModal` e `FormulaEditorModal`) com catálogo dinâmico de métricas e isolamento estrito, sem instalar novas dependências externas.
- **Riscos e Mitigações:**
  - *Risco:* Mutação acidental de referências de arrays de termos compartilhados entre receitas.
  - *Mitigação:* Clonagem profunda por valor (`JSON.parse(JSON.stringify(...))`) e snapshot imutável em qualquer alteração de termo.
  - *Risco:* Inconsistência de UI em telas de celular vs. desktop.
  - *Mitigação:* Uso dos padrões responsivos com Tailwind já validados no projeto e componentes acessíveis com suporte a teclado e Escape.

---

### 6. Arquivos a Criar e Modificar

1. `__utilidades-back-office__/routing-lab/browser/labels.ts` *(MODIFICAR)*
2. `__utilidades-back-office__/routing-lab/browser/storage.ts` *(MODIFICAR)*
3. `__utilidades-back-office__/routing-lab/browser/workerProtocol.ts` *(MODIFICAR)*
4. `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` *(MODIFICAR)*
5. `__utilidades-back-office__/routing-lab/browser/components/GroupingControls.tsx` *(NOVO)*
6. `__utilidades-back-office__/routing-lab/browser/components/GroupingControls.test.tsx` *(NOVO)*
7. `__utilidades-back-office__/routing-lab/browser/components/FutureGroupingControls.tsx` *(REMOVER / DESCONTINUAR)*
8. `__utilidades-back-office__/routing-lab/browser/components/RecipeEditorModal.tsx` *(MODIFICAR)*
9. `__utilidades-back-office__/routing-lab/browser/components/RecipeEditorModal.test.tsx` *(NOVO)*
10. `__utilidades-back-office__/routing-lab/browser/components/FormulaEditorModal.tsx` *(MODIFICAR)*
11. `__utilidades-back-office__/routing-lab/browser/components/FormulaEditorModal.test.tsx` *(MODIFICAR)*
12. `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` *(MODIFICAR)*
13. `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` *(MODIFICAR)*
14. `__utilidades-back-office__/routing-lab/core/manifest.ts` *(MODIFICAR)*
15. `__utilidades-back-office__/routing-lab/core/runner.ts` *(MODIFICAR)*
16. `__utilidades-back-office__/routing-lab/core/runner.test.ts` *(MODIFICAR)*
17. `__utilidades-back-office__/routing-lab/core/exportReport.ts` *(MODIFICAR)*
18. `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` *(MODIFICAR)*

---

## Desfecho e Validação Real

### 1. Comportamento Real Observado nos Testes Manuais e Automatizados
- **Controles de Agrupamento Executáveis (`GroupingControls`)**:
  - A interface abandonou o estado puramente estático de `FutureGroupingControls` e passou a permitir a alternância ativa entre o modo individual (`"none"`) e o modo de agrupamento prévio (`"cluster-first"`).
  - Valores personalizados fora dos presets padrão (ex.: raio de 73m, circuito de 145m, limites de entregas por parada) são aceitos deterministicamente, sem arredondamentos ou coerção forçada para zero.
  - As configurações do Card 3 foram amarradas ponta a ponta: salvas em `storage.ts`, transmitidas via `workerProtocol.ts`, consumidas no `lab.worker.ts`, injetadas em `executeLabRun` / `buildPreRoutingGroupsAsync` no `runner.ts`, carimbadas no `manifest.groupingConfig` e documentadas na subseção `2.4 Configurações de Agrupamento de Paradas` no Dossiê Analítico (`exportReport.ts`).
- **Personalização de Receitas e Fórmulas Locais (`RecipeEditorModal`)**:
  - O modal passou a carregar dinamicamente o catálogo de métricas via `getAllMetricDescriptors()`, permitindo a inclusão de métricas customizadas registradas em tempo de execução sem requerer listas fixas no código do componente.
  - Termos obrigatórios (`isMandatory: true`, como `vehicleDistanceMeters`) mantêm a trava de desativação ativa, enquanto termos opcionais preservam o peso digitado anteriormente ao serem desativados e posteriormente reativados.
  - Entradas inválidas de peso (como `-3`, texto vazio ou strings não numéricas) mantêm a digitação do usuário visível no input sem reset silencioso, exibindo mensagem clara de erro e bloqueando o botão "Salvar Variante".
- **Isolamento Estrito e Imutabilidade de Histórico**:
  - Salvar uma variante clona a receita profundamente (`cloneRecipe`), gerando nova identidade (`custom-recipe-...`), incrementando a revisão e mantendo tanto a receita de origem quanto os templates 100% imutáveis.
  - O ajuste da régua comum de avaliação no `FormulaEditorModal` ("Ajustar pesos da avaliação") não interfere nas fórmulas locais de objetivo de nenhuma receita da rodada.
  - Modificar configurações ou parâmetros na bancada visual do `LaboratoryPage` não muta o `manifest` de rodadas anteriores já concluídas.
  - A reavaliação de scores sob nova fórmula comum é executada diretamente no host (`reevaluateRun`), distinguindo-se da execução de uma nova busca completa no Web Worker (`startRun`).

### 2. Armadilhas Técnicas, Peculiaridades de Ambiente e Aprendizados da Sessão
- **Propagação Ponta a Ponta de Parâmetros de Agrupamento**:
  - Durante validação real com romaneio de 51 entregas, verificou-se que embora o Card 3 salvasse no `localStorage` e enviasse os parâmetros para o Worker, o motor chamava `buildPreRoutingGroupsAsync` com fallback padrão (raio de 150m) e o Dossiê Analítico não possuía uma seção dedicada a agrupamento. A amarração em `manifest.ts`, `runner.ts`, `lab.worker.ts` e `exportReport.ts` assegurou auditoria matemática fiel e execução com os limites exatos estipulados pelo usuário.
- **Harmonização de Rótulos de Métricas e Acessibilidade (Aria-Labels)**:
  - Identificou-se que termos como `stopCount` e `vehicleDistanceMeters` possuíam ligeiras divergências entre os nomes canônicos do catálogo (`metrics.ts`) e as traduções textuais da interface (`labels.ts`). Criou-se a função auxiliar `getTermDisplayName` em `RecipeEditorModal` que prioriza as traduções consolidadas de `FORMULA_METRIC_LABELS` com fallback seguro para os descritores dinâmicos do catálogo.
  - O botão de fechar do modal de receitas utilizava inicialmente o rótulo "Cancelar", gerando duplicidade com o botão de rodapé "Cancelar" em consultas de acessibilidade. A harmonização do botão `X` para `aria-label="Fechar"` eliminou a ambiguidade.
- **Concorrência e Chamadas Assíncronas de Rede nos Testes de Componentes**:
  - Ao executar `LaboratoryPage.test.tsx`, o efeito de montagem disparava chamadas para `loadGraphForScenario` que realizavam operações assíncronas em segundo plano. O mock explícito de `graphCache` garantiu que os testes de interface rodem de forma hermética, determinística e ultrarrápida, sem pendências de rede.
- **Tipagem Estrita de `GroupingConfig`**:
  - O contrato de `GroupingConfig` exige obrigatoriamente a presença de `maxWalkingRadiusMeters`. As inicializações e resets de estado foram compatibilizados para fornecer `{ enabled: false, maxWalkingRadiusMeters: 150, searchRadiusMeters: 150 }`, eliminando qualquer risco de inconsistência em tempo de execução.

### 3. Desfecho dos Gates e Conclusão
- **Critérios de Aceite**: Todos os 9 critérios da fatia foram testados e aprovados com código 0:
  - Critério 0: `GroupingControls.test.tsx > preserva limites personalizados fora dos presets` (Aprovado)
  - Critério 1: `RecipeEditorModal.test.tsx > adiciona termo traduzido na fórmula local e bloqueia peso inválido` (Aprovado)
  - Critério 2: `RecipeEditorModal.test.tsx > salva configuração serializável sem perder pressupostos` (Aprovado)
  - Critério 3: `LaboratoryPage.test.tsx > editar configuração não altera snapshot da rodada anterior` (Aprovado)
  - Critério 4: `LaboratoryPage.test.tsx > distingue reavaliação de nova busca` (Aprovado)
  - Critério 5: `RecipeEditorModal.test.tsx > desativa e reativa termo de A preservando peso e B intacta` (Aprovado)
  - Critério 6: `RecipeEditorModal.test.tsx > apresenta nova métrica registrada sem lista local` (Aprovado)
  - Critério 7: `FormulaEditorModal.test.tsx > ajustar pesos comuns não altera fórmula de receita alguma` (Aprovado)
  - Critério 8: `RecipeEditorModal.test.tsx > cancelar e clonar não vazam alterações para original ou template` (Aprovado)
- **Bateria de Gates**:
  - Gate Tipos (`npm run typecheck`): Aprovado (0 erros).
  - Gate Lint (`npm run lint`): Aprovado (0 erros, 0 warnings).
  - Gate Testes (`npm run test`): Aprovado (135 arquivos, 1379 testes passando 100% verde).
  - Gate Build (`npm run build`): Aprovado (dist PWA gerado com sucesso).
  - Integridade Mentor (`node mentor.mjs verificar`): Aprovado (29 patches válidos, tetos e integridade limpos).
