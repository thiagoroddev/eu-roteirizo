# TASK-RF-053 · Aba e bancada visual do laboratorio de roteirizacao

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-09-19--planejamento-laboratorio-roteirizacao

## Planejamento

# Plano de Implementação · Fatia E: Aba e Bancada Visual do Laboratório de Roteirização (TASK-RF-053)

Este documento detalha o planejamento técnico minucioso da **Fatia E** do Laboratório de Roteirização Experimental (`routing-lab`), conforme especificado em `docs-mentor/rascunhos/planejamentos/2026-09-19--planejamento-laboratorio-roteirizacao/` e formalizado na tarefa aberta `TASK-RF-053`.

> [!IMPORTANT]
> **Regra de Execução**: Nenhum código desta fatia será implementado antes da autorização expressa deste plano pelo usuário (**Portão 1**), mantendo o processo de planejamento individual minucioso por fatia e estrito isolamento do código de produção em `src/`.

---

## 1. Escopo e Objetivos da Fatia E

A Fatia E entrega a **interface visual e bancada interativa** do laboratório de roteirização:
1. **Contrato Neutro do Shell (`src/components/shell/optionalFeatures.ts`)**:
   - Tipos e contratos de recursos opcionais da aplicação (`OptionalShellTab`, `OptionalShellRoute`).
   - Implementação vazia padrão (`emptyOptionalFeatures.ts`) que garante que o build de produção padrão (`npm run build`) tenha **zero bytes**, zero rotas e zero abas do laboratório.
   - Resolução via alias no `vite.config.ts` (`@shell-optional-features`) apontando para o módulo do laboratório apenas quando rodando no modo dedicado `laboratory` (`npm run dev:lab` / `npm run build:lab`).
2. **Página Principal da Bancada (`browser/LaboratoryPage.tsx`)**:
   - Layout responsivo (desktop e mobile) para testes e análise comparativa de algoritmos de roteirização.
   - Centralização de rótulos e textos em português em `browser/labels.ts`.
3. **Editor e Seletor de Cenários (`browser/components/ScenarioEditor.tsx`)**:
   - Carregamento de cenários sintéticos ou importação em memória de arquivos de romaneio.
   - Controles de políticas de início e fim (`EndpointControls.tsx`): livre, entrega fixa, coordenada externa e retorno à origem.
   - Controles de agrupamento futuro (`FutureGroupingControls.tsx`): aviso explícito e visual de que agrupamento é uma etapa futura, sem simulações falsas.
4. **Catálogo de Receitas e Editor de Fórmulas (`browser/components/RecipeCatalog.tsx` e `FormulaEditorModal.tsx`)**:
   - Seleção múltipla independente de receitas com checkboxes.
   - Modal de edição e duplicação de receitas com alteração de parâmetros.
   - Modal de edição de fórmula ponderada exibindo termos, unidades e detecção de termos constantes.
5. **Mapa Independente do Laboratório (`browser/components/LaboratoryMap.tsx` e `LegInspector.tsx`)**:
   - Renderização Leaflet isolada (sem acoplar ou refatorar o `RouteMap.tsx` do produto).
   - Exibição de trajetos dirigidos por receita com cores distintas, marcadores e setas.
   - Painel de inspeção de trecho específico (`LegInspector.tsx`).
6. **Tabela Comparativa e Histórico (`browser/components/ComparisonTable.tsx` e `ExperimentHistoryModal.tsx`)**:
   - Tabela comparativa de métricas operacionais, tempo de cálculo, operações consumidas e deltas contra o baseline.
   - Exportação e importação de pacotes de experimento `eu-roteirizo/lab-experiment/v1`.

---

## 2. Arquitetura e Contratos Técnicos

### A. Fluxo de Integração Neutra do Shell

```text
Build Normal (Produção / npm run build):
  src/App.tsx ──> @shell-optional-features ──> emptyOptionalFeatures.ts (Zero rotas/abas de lab)
  src/BottomNav.tsx ──> @shell-optional-features ──> emptyOptionalFeatures.ts (Apenas Início e Rotas)

Modo Laboratório (Vite mode: laboratory / npm run dev:lab):
  src/App.tsx ──> @shell-optional-features ──> routing-lab/browser/entry.tsx (Rota /laboratorio)
  src/BottomNav.tsx ──> @shell-optional-features ──> routing-lab/browser/entry.tsx (Aba "Laboratório")
```

---

## 3. Arquivos Propostos para Criação / Modificação

```text
src/components/shell/
├── optionalFeatures.ts               [NEW: contrato neutro de extensoes opcionais do shell]
├── emptyOptionalFeatures.ts          [NEW: implementacao vazia padrao para producao (zero overhead)]
├── optionalFeatures.test.ts          [NEW: testes de isolamento garantindo 0 features em producao]
├── BottomNav.tsx                     [MODIFY: renderiza abas opcionais se fornecidas pelo contrato]
└── AppShell.tsx                      [MODIFY: se necessario para acomodar largura expandida no lab]
src/App.tsx                           [MODIFY: registra rotas opcionais se fornecidas pelo contrato]
vite.config.ts                        [MODIFY: alias @shell-optional-features resolvendo por modo Vite]
tsconfig.app.json                    [MODIFY: alias @shell-optional-features no compilador]
package.json                          [MODIFY: scripts dev:lab e build:lab]

__utilidades-back-office__/routing-lab/browser/
├── entry.tsx                         [NEW: exporta tab e rota do laboratorio para o shell]
├── labels.ts                         [NEW: rotulos e textos em portugues centralizados]
├── hooks/
│   ├── useLabRunner.ts               [NEW: hook React desacoplado para comunicacao com Web Worker]
│   ├── useLabRunner.test.ts          [NEW: testes unitarios do hook do worker]
│   └── useLabStorage.ts              [NEW: hook de persistencia reativa no IndexedDB dedicado]
├── components/
│   ├── ExperimentHeader.tsx          [NEW: cabecalho da rodada com status e acoes]
│   ├── ScenarioEditor.tsx            [NEW: seletor e importador rapido de cenarios]
│   ├── EndpointControls.tsx          [NEW: controles de politicas de inicio, fim e retorno]
│   ├── FutureGroupingControls.tsx    [NEW: aviso visual explicito de agrupamento futuro]
│   ├── RecipeCatalog.tsx             [NEW: catalogo de selecao de receitas com checkboxes]
│   ├── RecipeEditorModal.tsx         [NEW: modal de clonagem e edicao de parametros de receita]
│   ├── FormulaEditorModal.tsx        [NEW: modal de edicao de termos e pesos da formula]
│   ├── RunControls.tsx               [NEW: botoes de execucao, cancelamento e progresso aria-live]
│   ├── LaboratoryMap.tsx             [NEW: mapa Leaflet isolado para inspecao de rotas]
│   ├── LegInspector.tsx              [NEW: inspecao de trecho com metricas dirigidas]
│   ├── ComparisonTable.tsx           [NEW: tabela de resultados comparativos e deltas]
│   └── ExperimentHistoryModal.tsx    [NEW: historico de experimentos, exportacao e importacao]
├── LaboratoryPage.tsx                [NEW: pagina principal da bancada visual do laboratorio]
└── LaboratoryPage.test.tsx           [NEW: testes de renderizacao e integracao da bancada]
```

---

## 4. Plano de Verificação e Critérios de Aceite da Fatia E

### Critérios de Aceite Automatizados

1. **Isolamento Neutro de Shell (`src/components/shell/optionalFeatures.test.ts`)**:
   - `emptyOptionalFeatures` fornece 0 abas e 0 rotas.
   - O build e execução padrão do produto não sofrem qualquer impacto ou poluição visual.

2. **Hook de Comunicação com Web Worker (`browser/hooks/useLabRunner.test.ts`)**:
   - Envia mensagens `START_RUN`, `CANCEL_RUN`, `REEVALUATE_RUN` para o worker.
   - Reflete estados de progresso reativo e atualiza manifesto ao concluir.

3. **Gerenciador de Cenários e Endpoints**:
   - Permite carregar cenários sintéticos ou instâncias de teste em memória.
   - Controles visuais permitem configurar políticas de início e fim com validação imediata.

4. **Catálogo de Receitas e Fórmulas**:
   - Permite selecionar receitas independentemente, duplicar instâncias e editar fórmulas ponderadas com aviso de termos constantes.

5. **Bancada Visual e Mapa (`browser/LaboratoryPage.test.tsx`)**:
   - Renderiza a tela de laboratório, tabela comparativa com deltas e ranking, e suporte a exportação de experimentos.

---

## 5. Pontos Submetidos para sua Avaliação

1. **Estratégia de Integração Neutra**: O uso de `@shell-optional-features` com resolução por modo Vite (`laboratory`) garante que o build de produção permaneça 100% livre de qualquer código ou dependência de laboratório?
2. **Mapa Isolado**: A implementação do `LaboratoryMap` como componente dedicado (sem acoplar ou alterar o `RouteMap.tsx` do produto) atende à exigência de isolamento visual e funcional?
3. **Autorização**: Você aprova este plano detalhado da **Fatia E** para iniciarmos a implementação dos módulos e seus respectivos testes automatizados?

---

## Desfecho e Validação Real

### 1. Comportamento Real Observado nos Testes e Validação Manual
- **Suíte de Testes do Laboratório**: 22 arquivos de teste e 104 testes passaram com 100% de sucesso (`npm run test:lab`), incluindo novos testes para `scenarioImport` e `syntheticRoadProvider`.
- **Suíte Global do Projeto**: 105 arquivos e 1171 testes passaram sem qualquer regressão (`npm test`).
- **Isolamento de Produção Verificado**: O build padrão de produção (`npm run build`) gerou os artefatos com sucesso (exit code 0), sem incluir qualquer arquivo ou byte do `routing-lab` no bundle de produção, graças ao contrato neutro de extensões opcionais (`@shell-optional-features` apontando para `emptyOptionalFeatures.ts`).
- **Build Dedicado do Laboratório**: O comando `npm run build:lab` (modo `laboratory`) empacotou com sucesso o chunk do Web Worker (`lab.worker-*.js`) e a rota `/laboratorio`.
- **Validação Manual do Usuário e Correções Implementadas**:
  1. **Importação de Roteiros Exportados do App (HWGA / Rota Única)**:
     - O app exporta roteiros no formato `ExportedRoutePayloadV1` (`eu-roteirizo/roteiro/v1`), contendo `points: DeliveryPoint[]` e `route.stops: RouteStop[]`.
     - Criado o módulo `browser/scenarioImport.ts` que reconhece tanto o JSON de cenário quanto o JSON de roteiro exportado.
     - Ao importar uma rota exportada, a sequência original do usuário/HWGA (`route.stops`) é mapeada como `importedOrder`. Isso transforma o roteiro humano diretamente na receita de baseline ("Ordem Original de Importação"), permitindo comparar qualquer heurística/algoritmo contra a otimização humana em Delta %!
  2. **Exibição do Mapa e Provedor de Malha Viária Sintética**:
     - No Web Worker, quando o grafo viário do OSM não estava presente no IndexedDB ou o cenário ultrapassava sua cobertura, o `LocalRoadProvider(null)` retornava `Infinity` para distâncias e caminhos vazios (`path: []`), o que no JSON virava `null` ("—" na tabela) e impedia a renderização de linhas no mapa Leaflet.
     - Criado o `SyntheticRoadProvider` (haversine com fator de desvio urbano 1.25x e velocidade média de 25 km/h) como fallback seguro, enquanto o grafo em cache (`graphCache`) é carregado e passado ao worker quando disponível.
     - `LaboratoryMap.tsx` foi aprimorado para desenhar linhas conectando os marcadores mesmo se a malha viária detalhada não tiver nós intermediários, e o botão de visualização (olho) na `ComparisonTable.tsx` agora possui feedback visual ativo (`aria-pressed`, anel de destaque).
  4. **Correção de Altura do Container Leaflet e Tiles CartoDB**:
     - O container do mapa utilizava a classe Tailwind `h-[450px]`. Como `tailwind.config.js` escaneava apenas `./src/`, a classe não era compilada, colapsando a altura do mapa para 0px e fazendo a legenda flutuante sobrepor os cabeçalhos da tabela.
     - Definida altura explícita inline (`style={{ height: 480, minHeight: 480 }}`) e adicionado `./__utilidades-back-office__` ao `content` do Tailwind.
     - O endpoint de proxy de tiles retornava 403 Forbidden para requisições diretas de imagem. Substituído pelo CartoDB Voyager (`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png`), que possui CORS aberto e entrega status 200 OK imediato.
  5. **Legenda Retrátil Interativa**:
     - A legenda flutuante foi transformada em um botão discreto no canto superior direito (`Rotas (N)` com ícone `Layers`). Ao clicar, abre o painel retrátil de receitas com botão explícito de fechar (`X`) e alternador "Ver Todas", eliminando qualquer sobreposição com outros elementos da página.

### 2. Armadilhas Técnicas e Peculiaridades de Ambiente
- **Compilação JIT do Tailwind fora de `src/`**: Ferramentas de back-office e laboratório fora da pasta `./src/` precisam estar registradas no `content` de `tailwind.config.js` ou utilizar estilos inline para propriedades críticas de layout como altura e largura, evitando que containers colapsem para 0px.
- **Políticas de Hotlinking e 403 em Tiles de Mapas**: Proxies de tiles podem restringir domínios de origem ou métodos HTTP. O uso de provedores globais estáveis com suporte explícito a CORS (como CartoDB) assegura renderização imediata em qualquer ambiente de desenvolvimento ou produção.
- **Serialização de `Infinity` em JSON**: Em JavaScript, `JSON.stringify({ distance: Infinity })` produz `{"distance":null}`. Sem um provedor de malha viária sintética de contingência, métricas inacessíveis tornavam-se `null`, quebrando a exibição da tabela comparativa e as linhas do mapa Leaflet.
- **Formato Dual de Romaneios vs. Roteiros**: Romaneios brutos e roteiros prontos do app usam contratos distintos (`deliveries` vs `points` + `route.stops`). Reconhecer o contrato do app desbloqueou o benchmarking direto entre algoritmos e a intuição humana.
- **Alinhamento do Contrato `LabRunManifest` e `LabRunAttempt`**:
  - As métricas calculadas residem em `attempt.metrics: CanonicalRouteMetrics`.
  - Os valores de avaliação residem em `attempt.score` e `attempt.scoreBreakdown: FormulaEvaluationResult`.
  - O campo de versão é `recipeVersion: string`.
  - Operações e passos são registrados diretamente no topo da tentativa (`operationsUsed`, `stepsUsed`, `durationMs`).
- **Eliminação de Efeito com `setState` (`react-hooks/set-state-in-effect`)**: Em `LaboratoryPage.tsx`, evitou-se disparar `setSelectedAttemptId` dentro de um `useEffect` ao término da rodada, substituindo-o pela computação pura derivada de `activeAttemptId` baseada em `displayedAttempts`, garantindo ausência de cascata de renderização.
- **Integridade de Codificação**: Preservação estrita de UTF-8 em todos os arquivos markdown e JSON, evitando mojibake.

### 3. Desfecho dos Gates e Conclusão
- **Tipos**: APROVADO (`tsc -b`, exit code 0).
- **Lint**: APROVADO (`eslint .`, exit code 0).
- **Build**: APROVADO (`npm run build`, exit code 0).
- **Testes**: APROVADO (`npm test`, 1171 testes verdes, exit code 0).
- **Validação Manual**: Bancada visual implementada, mapa responsivo com altura garantida e tiles CartoDB Voyager sem 403, suporte a importação de roteiros do app, cálculo com malha sintética/OSM, legenda retrátil e logs no console.
- **Status da Fatia E**: Concluída e pronta para encerramento após aprovação do Portão 2.


