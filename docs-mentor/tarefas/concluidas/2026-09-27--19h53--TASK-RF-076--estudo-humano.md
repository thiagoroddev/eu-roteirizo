# TASK-RF-076 · Categorizacao de receitas na tabela comparativa metricas e dossie reconciliado

## Plano Tecnico Integral (Fatia G2)

### 1. Contexto e Motivacao
Na bancada do Laboratorio de Roteirizacao (`routing-lab`), o operador pode executar conjuntamente receitas de diferentes naturezas operacionais:
- Receitas Individuais (Ponto a Ponto): o veiculo visita cada entrega diretamente;
- Receitas Multimodais / Agrupadas: o veiculo estaciona em ancoras e as entregas sao realizadas em circuitos a pe;
- Referencias Humanas e Baselines: ordens importadas brutas ou roteiros humanos de campo.

Atualmente, o componente `ComparisonTable.tsx` apresenta limitacoes funcionais e ergonomicas:
1. **Ausencia de Separacao por Categorias**: Todas as tentativas sao despejadas numa grade plana unica, misturando modalidades dispares e dificultando a analise comparativa de cada familia algoritmica.
2. **Falta de Ordenacao do Melhor para o Pior**: As receitas nao sao apresentadas em ranking ordenado dentro de suas respectivas categorias, tornando trabalhoso identificar a melhor solucao individual e a melhor solucao agrupada.
3. **Omissao de Metricas Fundamentais de Comparacao**: A tabela omite a quantidade de paradas fisicas consolidadas (`stopCount`), a distancia percorrida a pe (`walkStreetMeters`) e a decomposicao do tempo modelado (tempo de transito veicular vs caminhada pedestre vs atendimento aos clientes).
4. **Ausencia de um Dossie Reconciliado de Trade-off**: Nao ha um painel consolidado que responda diretamente a questao de negocio: *Vale a pena agrupar neste romaneio? Quanto o agrupamento economiza de percurso veicular e quanto custa em caminhada a pe? Qual modalidade vence sob a formula neutra ativa?*.

---

### 2. Proposta Tecnica e Mudancas Estruturais

#### A. Modelo de Categorizacao e Classificacao de Tentativas
- Criar tipagem e funcao canonica para identificar a categoria de cada tentativa:
  - `AttemptCategory = "individual" | "grouped" | "reference"`:
    - `grouped`: tentativas com `stops` com comprimento > 0, `groupingMode` adapted/native, ou identificadores com `stops`/`grouped`.
    - `reference`: linha de base de importacao (`imported-order-individual`, `spike003-individual-reference`) ou referencias humanas importadas.
    - `individual`: receitas convencionais ponto a ponto de veiculo.
- Utilizar `rankLabAttempts` para ordenar estritamente cada categoria do menor score (melhor) para o maior score (pior), com badge de colocacao (`🏆 #1`, `#2`, `#3`...).

#### B. Cards de Destaque e Dossie Reconciliado no Topo da Tabela
Renderizar 3 cards analiticos imediatamente acima da tabela:
1. 🚗 **Melhor Receita Individual**:
   - Nome e versao da receita vencedora individual;
   - Score obtido e delta em relacao a baseline;
   - Distancia veicular e tempo total modelado.
2. 🚶📦 **Melhor Receita Agrupada**:
   - Nome e versao da receita vencedora agrupada;
   - Score obtido e delta em relacao a baseline;
   - Paradas fisicas consolidadas (ex.: `6 paradas (15 enderecos)`), distancia veicular + a pe, tempo veicular + a pe.
3. ⚖️ **Balanço / Dossie de Reconciliacao (Trade-off entre Modalidades)**:
   - Comparacao direta: **Melhor Agrupada vs Melhor Individual**;
   - Economia veicular: delta em km e % (ex.: `-14.2 km (-32%)`);
   - Custo de caminhada pedestre: delta em km e tempo (ex.: `+1.8 km a pe (+24 min)`);
   - Reducao de paradas veiculares: de `N` para `M` paradas (`-X%`);
   - **Veredito da Formula**: destaque visual indicando qual modalidade foi superior sob a formula de pontuacao configurada para a rodada.

#### C. Visualizacao com Abas / Tabs e Secoes Categorizadas
- Permitir ao operador filtrar a visualizacao da tabela:
  - `[Todas (N)]` · `[🚗 Individuais (N)]` · `[🚶📦 Agrupadas (N)]` · `[👤 Referencias (N)]`.
- Na visualizacao "Todas", agrupar por secoes com cabecalhos tematicos distintos e badges de contagem.

#### D. Novas Colunas e Decomposicao de Metricas na Tabela
- Coluna **Paradas**: exibe o total de paradas fisicas do veiculo (`stopCount`), evidenciando a reducao em relacao ao romaneio bruto.
- Colunas e Tooltips de **Distancia e Tempo Decompostos**:
  - Distancia Veicular (`vehicleDistanceMeters`) e Distancia a Pe (`walkStreetMeters`);
  - Tempo Veicular (`vehicleTravelSeconds`) e Tempo a Pe (`walkingSeconds`), alem do tempo de servico/overhead.

#### E. Relatorio Comparativo em Markdown (`exportReport.ts`)
- Atualizar a geracao do relatorio comparativo em Markdown (`generateComparisonReport`) para incluir o dossie de trade-off de modalidades e a separacao categorizada com rankings.

---

### 3. Arquivos Envolvidos e Plano de Edicao

- `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx`: Cards de destaque, tabs de categorias, ordenacao do melhor para o pior, novas colunas e dossie reconciliado.
- `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx`: Testes unitarios cobrindo categorizacao, ordenacao, metricas de paradas/tempos e calculo de trade-off.
- `__utilidades-back-office__/routing-lab/core/exportReport.ts`: Integracao do dossie reconciliado de modalidades no relatorio exportavel em Markdown.
- `__utilidades-back-office__/routing-lab/core/exportReport.test.ts`: Testes unitarios do relatorio com trade-off e categorias.
- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`: Repasse de informacoes do cenario (ex: total de entregas) para calculo contextual de consolidacao.
- `docs-mentor/tarefas/abertas/TASK-RF-076.json`: Atualizacao de `plano.muda`, criterios de aceite e proporcionalidade.
- `docs-mentor/tarefas/abertas/TASK-RF-076.md`: Narrativa viva da tarefa.

---

### 4. Proporcionalidade
- **Pediram**: Separacao clara entre categorias de receitas na UI, ordenadas do melhor para o pior em cada categoria, exibicao de paradas criadas e tempos veiculares vs a pe para comparar, e dossie reconciliado de ganho.
- **Proponho**: Refatorar `ComparisonTable.tsx` para apresentar cards analiticos de destaque e dossie de trade-off, tabs e secoes por modalidade, ordenacao estrita de ranking por score e enriquecimento com paradas e decomposicao de tempos/distancias.
- **Proporcionalidade**: Modificacoes focadas exclusivamente na camada de relatorio e comparacao da bancada visual do laboratorio (`routing-lab/browser/components/` e `routing-lab/core/exportReport.ts`), sem alterar esquemas de persistencia ou o motor de producao.

---

## Desfecho e Validação Real

### 1. Comportamento Real Observado
- **Reorganização Estrutural da Bancada (`LaboratoryPage.tsx`)**: O card "Resultados da Rodada" (`ComparisonTable.tsx`) foi promovido para o primeiro container imediatamente abaixo do mapa interativo, facilitando o diagnóstico comparativo instantâneo logo após rodar qualquer algoritmo. O limitador de altura da tabela de itinerário (`RouteDetailsList.tsx`) foi fixado em `max-h-[440px]` (~10 itens com scroll suave), eliminando qualquer espaço vazio residual nos cards laterais.
- **Navegação do Mapa via "Inspeção de Trecho" Flutuante (`LegInspector.tsx`)**: O card de inspeção flutuante sobre o mapa agora nasce ativo e contraído no primeiro trecho (`#1/N`), com botões de navegação `<` e `>` integrados que avançam e retrocedem os passos no mapa (`currentStepIndex`). O operador pode clicar em "Detalhes" para expandir a telemetria analítica completa (vias, distâncias, tempos, status viário e relatório em Markdown) e em "Recolher" para retornar à barra compacta.
- **Isolamento Estrito das Referências e Eliminação de Vencedores Duplicados**: Receitas de referência (`imported-order-individual`, `imported-order-grouped` e qualquer referência importada) foram categorizadas exclusivamente como `"reference"`. Na tabela comparativa, referências recebem o badge neutro `Ref` na coluna `#` e não concorrem ao troféu algorítmico. Na aba "Todas", os algoritmos elegíveis disputam uma classificação unificada, garantindo a existência de exatamente um campeão geral `🏆 #1`.
- **Novas Colunas de Telemetria Operacional na Tabela**: A `ComparisonTable` agora exibe colunas explícitas para `Dist. Total` (veicular + a pé), `Dist. Veicular`, `Dist. a Pé`, `Tempo Total`, `Tempo Veículo` e `Tempo a Pé`, fornecendo visibilidade completa dos trade-offs multimodais.
- **Dossiê Reconciliado de Trade-off no Topo**: Os 3 cards de topo exibem a Melhor Receita Individual, a Melhor Receita Agrupada e o Balanço Multimodal (Trade-off), calculando a economia de rodagem veicular vs o custo de caminhada a pé e a redução percentual de paradas.
- **Exportação Markdown Reconciliada (`core/exportReport.ts`)**: O relatório analítico Markdown para IA inclui o dossiê de trade-off de modalidades e as métricas de paradas e tempos.

### 2. Armadilhas Técnicas e Aprendizados da Sessão
- **React Compiler e Manual Memoization (`react-hooks/preserve-manual-memoization`)**: Ao derivar `activeLeg` via `useMemo`, o React Compiler exigiu que a dependência declarada fosse o objeto `focusedAttempt` em vez da propriedade aninhada `focusedAttempt?.legs`, pois a inferência de granularidade gerava incompatibilidade de memoização. A conformidade restaurou o gate de lint com código 0.
- **Navegação Unificada de Trechos e Passos**: Ao sincronizar o índice do trecho inspecionado (`selectedLegIndex`) diretamente com o passo ativo do itinerário (`currentStepIndex`), a navegação do `LegInspector` passou a atualizar simultaneamente a linha verde de passo no Leaflet, as vias percorridas e o destaque na lista de paradas.
- **Saneamento de Variáveis Redundantes**: A eliminação do estado `selectedLeg` em favor da derivação reativa direta de `activeLeg` a partir de `activeLegIndex` simplificou o fluxo de dados em `LaboratoryPage.tsx`, eliminando sincronizações manuais em múltiplos handlers.

### 3. Desfecho dos Gates e Conclusão
- `node mentor.mjs task gates TASK-RF-076` executado com 100% de aprovação nos 4 gates declarados:
  - `tipos`: APROVADO (9.0s) (log: `docs-mentor/.evidencias/logs/TASK-RF-076-tipos-1790546736102.log`)
  - `lint`: APROVADO (20.1s) (log: `docs-mentor/.evidencias/logs/TASK-RF-076-lint-1790546759084.log`)
  - `testes`: APROVADO (169.7s) (log: `docs-mentor/.evidencias/logs/TASK-RF-076-testes-1790546931401.log`)
  - `build`: APROVADO (26.7s) (log: `docs-mentor/.evidencias/logs/TASK-RF-076-build-1790546960538.log`)
- `node mentor.mjs verificar`: 100% APROVADO (29 patches locais reconhecidos e válidos, integridade referencial e tetos de texto íntegros).
- A tarefa atinge todos os critérios de aceite da fatia G2 e está pronta para solicitação de Portão 2.

