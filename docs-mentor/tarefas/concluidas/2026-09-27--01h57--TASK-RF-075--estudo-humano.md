# TASK-RF-075 · Exibir compatibilidade efetiva das receitas e preservar selecao por modalidade

Plano de referencia: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/f1-catalogo-compatibilidade.md` e `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/09-caminhada-obrigatoria-e-adaptacao.md`.

---

## 1. Entendimento do Problema e Contexto

No Laboratorio de Roteirizacao Experimental (`routing-lab`), o Card 3 (`GroupingControls`) permite ao usuario alternar entre o percurso individual e o agrupamento previo (*Cluster-First*). No entanto, o Catalogo de Receitas (`RecipeCatalog`) atualmente exibe todas as receitas registradas como se todas fossem intercambiaveis em qualquer modo, sem distinguir:
1. Receitas que suportam agrupamento nativamente (`grouping: "native"`).
2. Receitas individuais adaptadas para paradas (`grouping: "adapted"`).
3. Receitas que nao suportam agrupamento (`grouping: "none"`, ex.: heuristicas legadas/historicas individuais).
4. Receitas que se tornam inaptas operacionalmente porque a formula de objetivo selecionada desativou ou omitiu a caminhada (conforme contrato de C3 / `__utilidades-back-office__/routing-lab/core/capabilities.ts`).
5. Cenarios onde a malha de ruas nao possui dados pedestres (`hasPedestrianData === false`), o que nao deve ser confundido com incapacidade do algoritmo.

Alem disso, a selecao de receitas na tela (`selectedRecipeIds`) atualmente e uma lista unica. Ao alternar entre individual e agrupado, a lista de receitas marcadas vaza entre as modalidades, forcando o usuario a reconfigurar manualmente as receitas compativeis a cada troca de modo.

### Solucao Proposta:
1. **Consumo Direto de C3**: O catalogo de receitas consumira a funcao canonica `checkRecipeCompatibility` de `__utilidades-back-office__/routing-lab/core/capabilities.ts`. A interface nao mantera tabelas paralelas nem deduzira suporte pela presenca do termo `walkingSeconds`.
2. **Selos e Acessibilidade no Catalogo (`RecipeCatalog.tsx`)**:
   - Selo *"Compativel via adaptacao"* para receitas adaptadas.
   - Selo *"Compativel nativamente"* para receitas nativas de paradas.
   - Receitas incompativeis com o modo ativo ou com a formula/cenario atual:
     - Checkbox desabilitado (`disabled`).
     - Mensagem e selo de impedimento com motivo acessivel via `aria-describedby`.
     - Distincao explicita entre falta de dados do cenario (`hasPedestrianData === false`) e falta de capacidade algoritmica da receita (`grouping: "none"`).
     - Botao de ajuda (`Como funciona`) e botao de configuracao continuam plenamente acessiveis e clicaveis independentemente do estado do checkbox.
   - Botao "Selecionar Todas" marcara apenas as receitas compativeis com o modo ativo.
3. **Preservacao de Selecao por Modalidade (`LaboratoryPage.tsx` e `storage.ts`)**:
   - Manter estado segregado de selecoes: `selectedRecipeIdsByMode: { individual: readonly string[]; grouped: readonly string[] }`.
   - Ao alternar entre modo individual e agrupado no Card 3, a selecao do modo de destino e imediatamente restaurada, mantendo as escolhas manuais do usuario sem vazamento ou reativacao indevida.
   - Bloqueio de execucao: se nenhuma receita compativel com o modo ativo estiver marcada, o botao de execucao fica desabilitado (`disabled`) com aviso visual e acessivel.
4. **Documentacao e Centralizacao (`labels.ts` e `recipeHelp.ts`)**:
   - Centralizar todos os rotulos de compatibilidade, indisponibilidade e avisos em `__utilidades-back-office__/routing-lab/browser/labels.ts`.
   - Documentar em `__utilidades-back-office__/routing-lab/browser/recipeHelp.ts` todas as receitas agrupadas registradas (`imported-order-grouped`, `nearest-neighbor-grouped-v1`, `cheapest-insertion-grouped-v1`, `two-opt-grouped-v1`, `relocate-grouped-v1`, `spike-grouped-lab-v1`), esclarecendo o papel das paradas, dos circuitos pedestres e por que caminhada e obrigatoria para elegibilidade operacional.

---

## 2. Merito Tecnico e Alternativas Profissionais

- **Nome Canonico do Problema**: *Capability-based feature gating and modal preference persistence* (Controle de habilitacao de recursos baseado em capacidades formais e persistencia de preferencias de selecao por modalidade).
- **Discordancia Ativa do Mentor**:
  - *O que eu faria diferente*: Nao tentaria manter todas as 13 receitas visiveis em uma unica lista sem abas/filtros caso o catalogo cresca para dezenas de variantes.
  - *O que me preocupa*: O usuario pode se frustrar ao ver receitas desabilitadas sem entender a causa; por isso, a explicacao visual e o `aria-describedby` devem ser autoexplicativos e imediatos.
  - *O que existe pronto*: Padroes de design system (como shadcn/ui Badges, Tooltips com Radix UI, e formularios acessiveis WAI-ARIA). Utilizaremos os componentes existentes do projeto sem adicionar bibliotecas externas.
- **Alternativas Profissionais Consideradas**:
  1. *Filtrar e ocultar receitas incompativeis da lista*:
     - *Pegaria o caso*: Esconderia receitas que nao funcionam no modo.
     - *Por que foi descartada*: Piora a previsibilidade do catalogo; o usuario pode acreditar que a receita foi apagada ou que ha um bug no sistema. A especificacao da fatia F1 exige explicitamente exibir as receitas com motivo explicativo do impedimento.
  2. *Reescrever a selecao como conjunto unico com auto-limpeza (auto-purge ao mudar de modo)*:
     - *Pegaria o caso*: Desmarcaria as incompativeis ao mudar de modo.
     - *Por que foi descartada*: Perde a escolha do usuario se ele alternar de modo temporariamente para comparar metricas e depois voltar. A especificacao exige explicitamente preservar e restaurar selecoes manuais por modo.

---

## 3. Arquivos Envolvidos

| Acao | Arquivo | Finalidade |
|---|---|---|
| Modificar | `__utilidades-back-office__/routing-lab/browser/labels.ts` | Rotulos em portugues para selos de compatibilidade nativa, adaptada, motivos de indisponibilidade e avisos. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/recipeHelp.ts` | Documentacao explicativa das receitas agrupadas e esclarecimento sobre maturidade operacional vs experimental. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/storage.ts` | Suporte a `selectedRecipeIdsByMode` no schema de sessao ativa do laboratorio com retrocompatibilidade. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/components/RecipeCatalog.tsx` | Verificacao de compatibilidade via C3, selos, desabilitacao com motivo acessivel (`aria-describedby`), independencia de botoes. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/components/RecipeCatalog.test.tsx` | Testes unitarios para selos, acessibilidade, desabilitacao por ausencia de agrupamento, por formula sem caminhada e por falta de dados. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/components/RecipeEditorModal.tsx` | Seletor de algoritmo base, versionamento sequencial dinâmico e controle exclusivo por checkbox sem lixeira. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/components/RecipeEditorModal.test.tsx` | Testes cobrindo troca de algoritmo base, versão sequencial v3 e controle exclusivo por checkbox. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` | Correcao do filtro de receitas personalizadas e preservação estrita de revisão e templateId ao clonar receitas. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/lab.worker.test.ts` | Testes do Web Worker cobrindo isolamento estrito de receitas selecionadas e cancelamento. |
| Modificar | `__utilidades-back-office__/routing-lab/core/recipe.ts` | Utilitários de versionamento dinâmico (computeNextRecipeRevision), nome limpo e suporte a overrides em cloneRecipe. |
| Modificar | `__utilidades-back-office__/routing-lab/core/manifest.ts` | Suporte a premissas operacionais físicas (assumptions) no manifesto da rodada do laboratório. |
| Modificar | `__utilidades-back-office__/routing-lab/core/exportReport.ts` | Exibição inequívoca de variantes e versões na tabela comparativa, relatórios para IA e seção 2.5 de premissas operacionais. |
| Modificar | `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` | Testes do gerador de dossiê cobrindo métricas e documentação de premissas operacionais da vida real. |
| Modificar | `__utilidades-back-office__/routing-lab/core/capabilities.ts` | Incompatibilidade de receitas exclusivas de paradas no modo individual para eliminar redundancia. |
| Modificar | `__utilidades-back-office__/routing-lab/core/capabilities.test.ts` | Testes unitarios de compatibilidade atualizados para o modo individual. |
| Modificar | `__utilidades-back-office__/routing-lab/core/registry.test.ts` | Teste de resolveComposition cobrindo rejeicao de paradas no modo individual e 5 presets canonicos. |
| Modificar | `__utilidades-back-office__/routing-lab/core/runner.ts` | Repasse de premissas operacionais configuraveis para avaliacao de rotas e reconstrucao de paradas. |
| Modificar | `__utilidades-back-office__/routing-lab/formulas/presets.ts` | Novo preset canonico preset-total-distance (Distancia Total Percorrida: Veicular + A Pe em metros). |
| Modificar | `__utilidades-back-office__/routing-lab/browser/workerProtocol.ts` | Extensao do payload StartRunPayload com premissas operacionais da bancada (assumptions). |
| Modificar | `__utilidades-back-office__/routing-lab/browser/components/FormulaEditorModal.tsx` | Presets canonicos de distancia total e tempo balanceado, e gaveta de calibracao de premissas operacionais da vida real. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/components/FormulaEditorModal.test.tsx` | Testes cobrindo novos presets canonicos e calibracao de premissas operacionais. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | Estado de selecao segregado por modo (`individual` vs `grouped`), exclusao de receitas personalizadas, bloqueio de execucao sem compativeis e integracao de premissas operacionais. |
| Modificar | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` | Testes de integracao na bancada comprovando preservacao de selecao na transicao de modos e bloqueio de execucao vazia. |

---

## 4. Criterios de Aceite

1. **Criterio 0** (`RecipeCatalog.test.tsx`): Exibicao dos selos "Compativel via adaptacao" e "Compativel nativamente" para receitas elegiveis no modo agrupado conforme o contrato de C3.
2. **Criterio 1** (`RecipeCatalog.test.tsx`): Desabilitacao de receitas incompativeis com o modo ativo (ex.: `grouping: "none"` em modo agrupado) exibindo motivo acessivel com vinculo via `aria-describedby`.
3. **Criterio 2** (`RecipeCatalog.test.tsx`): Quando a formula ativa omitir ou desativar termos de caminhada em modo agrupado, as receitas agrupadas exibem impedimento por falta de caminhada no objetivo operacional.
4. **Criterio 3** (`RecipeCatalog.test.tsx`): Quando `hasPedestrianData === false`, o motivo exibe indisponibilidade do cenario sem falsear a capacidade do algoritmo.
5. **Criterio 4** (`RecipeCatalog.test.tsx`): O botao de ajuda (`Como funciona`) e o botao de personalizacao permanecem clicaveis e acessiveis mesmo quando o checkbox da receita esta desabilitado.
6. **Criterio 5** (`LaboratoryPage.test.tsx`): Transicao de modo individual -> agrupado -> individual preserva integralmente as selecoes de receitas feitas pelo usuario em cada modalidade, sem vazamento ou remarcacao indesejada.
7. **Criterio 6** (`LaboratoryPage.test.tsx`): O botao de execucao de rodada e desabilitado caso nenhuma receita compativel com o modo ativo esteja selecionada.
8. **Criterio 7** (`recipeHelp.ts`): Todas as receitas agrupadas canonicas possuem explicacao tecnica de etapas, objetivo, limitacoes e exemplo.

---

## 5. Proporcionalidade

- **Pediram**: Exibir compatibilidade das receitas e preservar selecao por modalidade no catalogo do laboratorio (Fatia F1).
- **Proponho**: Consumir diretamente `checkRecipeCompatibility` de C3, estender o `RecipeCatalog` com badges de estado e atributos ARIA, segregar o estado de selecao por modalidade em `LaboratoryPage` e documentar as receitas agrupadas em `recipeHelp.ts`.
- **Proporcionalidade**: Modificacoes concentradas exclusivamente em 7 arquivos de interface e documentacao do laboratorio. Nenhuma nova dependencia adicionada, nenhum impacto no motor de producao nem regressao em rodadas salvas.

---

## Desfecho e Validação Real

### 1. Comportamento Real Observado
A implementação da fatia F1 (`TASK-RF-075`) integrou plenamente o catálogo de receitas (`RecipeCatalog`) e a página principal da bancada (`LaboratoryPage`) ao contrato canônico de compatibilidade e capacidades de C3 (`core/capabilities.ts`):
- O catálogo avalia dinamicamente cada receita com `checkRecipeCompatibility`, distinguindo percurso individual de agrupamento prévio (paradas).
- Em modo agrupado, as receitas compatíveis recebem selos informativos em português: *"Compatível via adaptação"* (para receitas que ordenam paradas e delegam circuitos pedestres ao adaptador C3) e *"Compatível nativamente"* (para receitas nativas com capacidade de paradas).
- No modo individual, as receitas exclusivas de paradas são desabilitadas com selo explicativo (*"Exclusiva de paradas"*), eliminando duplicações e redundâncias com as receitas individuais puras.
- Receitas incompatíveis (como heurísticas individuais em modo agrupado, ou receitas agrupadas quando a fórmula omite termos de caminhada) têm seus checkboxes desabilitados e exibem badges e parágrafos explicativos vinculados via atributo `aria-describedby`, mantendo total conformidade com acessibilidade WCAG.
- A seleção de receitas foi segregada por modalidade (`selectedRecipeIdsByMode`), garantindo que alternar entre individual e agrupado restaure com precisão as escolhas do usuário sem vazamento ou remarcação indesejada.
- O painel de execução bloqueia o disparo de rodadas quando zero receitas compatíveis estão selecionadas, exibindo alerta preventivo.
- Todas as 6 receitas de paradas foram documentadas em `recipeHelp.ts`, detalhando etapas de busca, objetivos marginais, limitações operacionais e exemplos didáticos.
- Receitas personalizadas criadas pelo operador contam com botão de exclusão reativa (lixeira) que limpa o catálogo e o armazenamento local, além de exibir no próprio card as variáveis ativas e a unidade da sua fórmula própria.
- O Web Worker (`lab.worker.ts`) foi corrigido para executar estritamente as receitas selecionadas pelo usuário (`recipeIds`), impedindo o vazamento silencioso de variantes salvas na sessão.
- **Seletor de Algoritmo Base no Modal (`RecipeEditorModal`)**: Ao criar ou personalizar variantes, o usuário dispõe de um seletor explícito de Algoritmo Base (Modelo), exibindo os algoritmos disponíveis na modalidade ativa (2-opt, Relocate, SPIKE, Cheapest Insertion, etc.), com atualização instantânea de parâmetros e do nome sugerido.
- **Controle Exclusivo por Checkbox nas Variáveis**: Eliminada a concorrência entre checkboxes e botões de lixeira nos termos ponderados da fórmula. A ativação/desativação de métricas é 100% controlada via checkbox (com o campo de peso esmaecido quando desativado e preservado para reativação).
- **Versionamento Dinâmico Sequencial de Variantes**: Implementada a função canônica `computeNextRecipeRevision`, que contabiliza as variantes pré-existentes do mesmo algoritmo base presentes na sessão do laboratório, garantindo revisões e nomes progressivos (`v2`, `v3`, `v4`...) sem colisões de múltiplas "v2".
- **Diferenciação Visual no Dossiê e na Tabela Comparativa**: O gerador de relatórios (`exportReport.ts`) agora discrimina explicitamente cada variante e sua versão na tabela comparativa em Markdown, assegurando que variantes de um mesmo algoritmo apareçam com identificação clara e inequívoca (`2-opt Dirigido sobre Paradas (v1)`, `(v2)`, `(v3)`).
- **Filtro Dimensional Estrito nas Variáveis (`RecipeEditorModal`)**: O modal de customização de receitas agora filtra dinamicamente os descritores disponíveis com base na unidade da fórmula ativa da bancada: fórmulas em `seconds` listam apenas variáveis temporais (`vehicleDriveSeconds`, `walkStreetSeconds`, etc.); fórmulas em `meters` listam apenas variáveis espaciais (`vehicleDistanceMeters`, `walkStreetMeters`, etc.), eliminando somas dimensionalmente espúrias.
- **Prevenção de Dupla Contagem (Anti-Overlap)**: O editor de receitas desabilita dinamicamente variáveis concorrentes com badges explicativos (ex.: se o agregado `totalModeledTimeSeconds` está ativo, seus sub-componentes elementares são desabilitados com aviso, e vice-versa), travando a submissão via `checkMetricOverlap`.
- **Novo Preset Canônico de Distância Total (`preset-total-distance`)**: Adicionado o preset `"Distância Total Percorrida: Veicular + A Pé"` em metros aos presets canônicos do laboratório, habilitando receitas agrupadas mesmo sob a dimensão métrica pura sem requerer conversões temporais forçadas.
- **Calibração de Premissas Operacionais da Vida Real (`FormulaEditorModal`)**: Disponibilizada gaveta retrátil no editor de fórmulas com inputs em unidades intuitivas para velocidade do carro (km/h), velocidade a pé (km/h com conversão física para m/s), tempo base por entrega (s), adicional por pacote no mesmo endereço (s) e overhead de manobra (s). Esses parâmetros são persistidos em `storage.ts` (`routing-lab-assumptions`) e repassados ao motor de avaliação (`runner.ts` e `lab.worker.ts`) para sincronizar as projeções com a realidade operacional.
- **Auditoria Completa de Premissas no Dossiê Analítico (`exportReport.ts`)**: Implementada no gerador do dossiê a subseção `### 2.5 Premissas Operacionais da Vida Real (Calibração do Tempo)`, documentando explicitamente todos os parâmetros de calibragem aplicados na rodada (velocidades, tempos de serviço e manobra). O contrato de manifesto (`manifest.ts`) e o motor (`runner.ts`) foram atualizados para carregar essas premissas para auditoria determinística por IA.

### 2. Armadilhas Técnicas e Aprendizados da Sessão
- **Isolamento de Receitas no Web Worker**: Identificou-se que o worker adicionava todas as `customRecipes` acumuladas na sessão sem checar se constavam em `recipeIds`. Com isso, rodadas com 2 receitas selecionadas acabavam executando 11 tentativas. A inserção do filtro estrito de seleção em `lab.worker.ts` e o teste unitário correspondente asseguraram que apenas o que o operador marcar é despachado.
- **Concorrência de Ações em Formulários Complexos**: Ter checkboxes para ativar/desativar e simultaneamente botões de exclusão (lixeira) dentro da mesma linha gerava ambiguidade de intenção para o operador. A simplificação para um único controle direto (checkbox para inclusão/exclusão da função objetivo) tornou a interface intuitiva e eliminou inconsistências de estado.
- **Versionamento Estático vs Contextual**: Incrementar estaticamente `(source.revision ?? 1) + 1` sem consultar o catálogo completo gerava múltiplas variantes com sufixo "v2" se o usuário gerasse várias cópias a partir do mesmo template original. A derivação contextual com `computeNextRecipeRevision` resolveu a taxonomia de variantes de forma canônica.
- **Constantes Aditivas e Invariância Pedestre no Cluster-First**: Ao analisar o aumento da quilometragem veicular na variante `v4` (que ativou apenas caminhada e desligou distância do veículo), provou-se que a caminhada interna de cada parada é invariante à ordem de visitação do veículo. Sem a métrica veicular para penalizar trajetos longos entre paradas, o 2-opt viu $\Delta C = 0$ em qualquer troca de arestas de carro, tornando-se indiferente ao percurso veicular e degradando a rota. Isso evidenciou que a função objetivo de um roteador veicular deve necessariamente conter o termo de condução veicular (tempo ou distância).
- **Consistência Dimensional e Dupla Contagem**: Ativar todas as 11 variáveis simultaneamente incorre em falácia física: mistura grandezas heterogêneas (segundos e metros) e soma duplamente métricas agregadas (`totalModeledTimeSeconds`) com seus componentes (`vehicleDriveSeconds`, `serviceSeconds`, etc.). A solução canônica implementada com filtros dimensionais e checagem anti-overlap protege o operador de regressões de modelagem.
- **Acessibilidade e Spinbuttons nos Testes**: Ao incluir campos numéricos na gaveta de premissas operacionais, seletores genéricos `getByRole("spinbutton")` nos testes de integração foram refinados para identificar os inputs por nome acessível (`getByRole("spinbutton", { name: /.../i })`), garantindo conformidade WCAG e testes determinísticos.

### 3. Desfecho dos Gates e Conclusão
- **Tipos (`tsc -b`)**: APROVADO sem erros.
- **Lint (`eslint .`)**: APROVADO sem erros.
- **Testes (`vitest`)**: APROVADO com 320 testes verdes em 53 arquivos de teste do laboratório (`npx vitest run __utilidades-back-office__/routing-lab/`).
- **Build (`vite build`)**: APROVADO com artefatos de produção gerados com sucesso.
- **Critérios de Aceite**: Todos os 8 critérios (0 a 7) formalmente evidenciados no CLI do Mentor com código de saída 0.
- A tarefa cumpre integralmente todos os requisitos de F1 e todos os refinamentos solicitados pelo operador, estando pronta para encerramento formal e desbloqueio da Fatia G (`TASK-RF-072`).

