# Implementação por fatias

**Quadro inicial preservado para contexto.** A decomposição vigente, os arquivos por unidade e as dependências estão em [fatias/README.md](fatias/README.md). B1 e D2 foram divididas; F0 antecipa o contrato das fórmulas; E2 foi dividida entre integração e cancelamento. H1 antecede a persistência. Em caso de diferença no alcance por tarefa, usar os planos detalhados. A direção inicial foi aprovada para o planejamento; a abertura formal e a implementação ficam para a próxima IA.

Proposta Strict para os contratos/arquitetura, Standard para UI/correções localizadas. A divisão abaixo é planejamento, não criação de tarefas nem autorização de execução. IDs serão gerados pelo Mentor após aceite. Os caminhos relativos desta página partem de `__utilidades-back-office__/routing-lab/`, salvo indicação expressa.

Cada fatia limita-se a até 12 arquivos de produção e teste. Se a execução revelar alcance maior, subdividir antes de avançar. Dependências abaixo são de código; não significam instrução para delegar a agentes.

## A — Rótulos e ajuda contextual (M/G; pode começar primeiro)

- Alterar `browser/labels.ts`: todos os rótulos, unidades e textos de ajuda em português.
- Criar `browser/recipeHelp.ts`: descrições estruturadas das sete receitas e herança para variantes personalizadas, sem duplicar capacidades.
- Alterar `browser/components/RecipeCatalog.tsx`: botão independente por item e integração da ajuda.
- Criar `browser/components/RecipeHelpDialog.tsx`: diálogo acessível com dados da receita efetiva.
- Alterar `browser/components/FormulaEditorModal.tsx`: traduzir termos/unidade, expor erros e impedir aplicação inválida. Adicionar/remover termos e contexto ficam na fatia F.
- Criar `browser/components/RecipeCatalog.test.tsx`, `RecipeHelpDialog.test.tsx` e `FormulaEditorModal.test.tsx`: seleção independente, teclado, rótulos e bloqueio de erro.

Entrega observável: todos os cartões explicados e nove termos traduzidos. Descrever limitações atuais corretamente, atualizando os textos quando as novas variantes forem entregues.

## B1 — Validade e proveniência dos cálculos (G)

- Alterar `core/manifest.ts` e `core/runner.ts`: guardar validade independente de execução, razões e elegibilidade por cobertura/modalidade; parcial é inspecionável, mas não vence ranking de romaneio completo.
- Alterar `core/validation.ts`: cobertura, extremos, contagens e métricas finitas; preservar diagnósticos.
- Alterar `providers/localRoadProvider.ts`, `providers/matrix.ts` e `core/types.ts`: proveniência explícita de caminho/estimativa, propagada sem fingir conexão viária.
- Alterar `browser/lab.worker.ts`: solicitar política explícita para estimativas; preparar contratos consumidos pela UI posterior.
- Alterar testes espelhados de runner, validation, localRoadProvider, matrix e manifest: desconexão, orçamento e cobertura.

Não é auditoria geral do projeto. A fatia corrige os pré-requisitos que tornariam resultados agrupados enganosos. Controlar a compatibilidade da serialização junto com E1 antes de ativar nova escrita persistida.

## B2 — Relatórios e resultados coerentes (G; depende de B1)

- Alterar `core/exportReport.ts`: tempo correto, validade, soma por pernas/eventos e metadados do snapshot da rodada; resolver inconsistência observada por reprodução mínima.
- Alterar `browser/LaboratoryPage.tsx`: exportar a configuração executada, separar rascunho e resultado; manter reavaliação identificada.
- Alterar `browser/components/ComparisonTable.tsx`: baseline explícita da ordem importada, elegibilidade e coorte; impedir comparação enganosa com primeira receita concluída arbitrária.
- Alterar `browser/components/RouteDetailsList.tsx` e `browser/components/StepNavigator.tsx`: extremos corretos e diferenciar decisões capturadas de explicação reconstruída da sequência final.
- Alterar testes de exportReport, LaboratoryPage, RouteDetailsList e StepNavigator; criar teste específico de ComparisonTable se não coberto.

Entrega observável: tempo total inclui parcelas corretas e UI/dossiê/itinerário reconciliam, mesmo após editar a configuração da página.

## C1 — Domínio de paradas e preservação da referência humana (G)

- Alterar `core/types.ts`: pontos originais, paradas e solução; campos legados identificados.
- Criar `core/grouping.ts`: configuração, restrições e contrato do agrupador, sem implementações futuras vazias.
- Alterar `core/scenario.ts` e `browser/scenarioImport.ts`: conservar grupos, âncoras, ordem/configuração da referência humana, incluindo parcial ou vazia; preservar universo conhecido e pontos não planejados separadamente; derivar individual explicitamente.
- Alterar `core/validation.ts`: validar partição, membros e conservação de pacotes contra cenário original.
- Alterar testes de scenario, scenarioImport e validation; criar `core/grouping.test.ts`.

O JSON real é referência local; não copiar seu conteúdo pessoal para testes. Caso sintético espelha a distribuição de grupos. Não deduplicar endereços textuais só para atingir determinada contagem.

Não acrescentar pontos não planejados à sequência humana. A validação de referência distingue incompletude aceita de duplicação/identidade inválida. Cada gerador recebe o universo selecionado, não apenas os pontos já planejados pelo usuário.

## C2 — Caminhada e avaliação de grupos (G; depende de B1/C1)

- Criar `providers/localWalkingProvider.ts` e seu teste: adaptador explícito para rede pedestre, fechamento de circuito e qualidade.
- Criar `core/evaluateGrouped.ts` e seu teste: cálculo independente sobre pontos originais, paradas, pernas e pressupostos.
- Alterar `core/evaluate.ts` e seu teste: integrar singleton/legado sem mudar resultados antigos silenciosamente; tempos parametrizados.
- Alterar `core/endpoints.ts` e seu teste: extremos em paradas unitárias na V1 e retorno sem duplicar atendimento.
- Alterar `core/validation.ts` e seu teste: limites de caminhada por grupo, indisponibilidade e viabilidade.

Reusar funções puras de `auto-roteirizacao` por adaptador somente após caracterização. Se a extração exigir alteração no experimento antigo ou produto, propor tarefa própria; não ampliar esta fatia silenciosamente.

## D1 — Agrupador inicial (G; depende de C2)

- Criar `grouping/preRouting.ts` e `grouping/preRouting.test.ts`: algoritmo determinístico descrito na arquitetura, limites e casos de encadeamento.
- Alterar `core/grouping.ts` e seu teste: resolver `none`, grupos humanos e algoritmo inicial.
- Alterar `core/recipe.ts`, `core/capabilities.ts`, `core/registry.ts` e testes de registry: compatibilidade e composição declarativa. Referência histórica indisponível com agrupamento.

Saída do gerador é uma partição completa com circuito e assinatura, produzida também a partir de romaneio bruto sem grupos humanos. O modo de referência humana preserva cobertura parcial e não se apresenta como receita geradora completa. Número de grupos não é critério de correção: cobertura, limites e reprodutibilidade são.

## D2 — Objetivo efetivo durante a busca (G; depende de C2/D1)

- Criar `core/objective.ts` e `core/objective.test.ts`: custo de arco/proposta e avaliação completa compatíveis com fórmula e pressupostos.
- Alterar `algorithms/nearestNeighbor.ts`, `cheapestInsertion.ts`, `twoOptDirected.ts`, `relocate.ts`, `spikeIndividualLab.ts`: novas versões capazes de ordenar nós de parada, sem mascarar grupos como entregas no cenário original.
- Alterar `algorithms/algorithms.test.ts`: casos que escolhem rotas diferentes por distância e tempo, dirigidos e com extremos.
- Alterar `core/registry.ts`, `core/recipe.ts`, `core/capabilities.ts`: identificar objetivo de busca e capacidades reais. `supportsFormulas` deve evoluir para suporte explícito a otimização versus reavaliação.

Preservar versões históricas registradas. Se isso exigir novos arquivos além do teto, separar construtores e refinadores em duas tarefas. Mudança somente de coeficiente constante não deve produzir alegação de nova otimização.

## E1 — Manifesto, importação e persistência versionados (G; depende de C1/D1)

- Alterar `core/manifest.ts` e seu teste: versão do formato, assinatura completa de configuração/partição/pressupostos/perfis, universo, recorte e cobertura da referência; receita efetiva serializada e resultados elegíveis por modalidade.
- Alterar `browser/importExport.ts` e seu teste: leitura v1/v2, validação estrutural e numérica além do checksum, valores indisponíveis com razão e score nulo.
- Alterar `browser/storage.ts` e seu teste: preservar históricos, escrita v2, quotas/erros e reabertura; schema IDB só muda se realmente necessário.
- Alterar `browser/scenarioImport.ts` e seu teste: pacote do laboratório deve passar pelo validador de pacote; não apenas extrair `scenario` e contornar checksum/contrato.

Dados legados não possuem evidência de caminhada: marcar indisponível/legado ao comparar, sem completar com zeros. Separar resultado de busca de avaliações posteriores. Não escrever mudanças no banco do produto.

## E2 — Execução pelo Worker e CLI (G; depende de D2/E1/H1)

- Alterar `core/runner.ts`: resolver configurações, preparar grupos/matrizes por assinatura e executar avaliação canônica comum; todas as receitas geradoras funcionam sem referência humana, no universo completo ou recorte explícito selecionado.
- Alterar `browser/workerProtocol.ts`, `browser/lab.worker.ts`, `browser/hooks/useLabRunner.ts`: transportar configurações e progresso, não objetos com funções; respeitar revisão/runId.
- Alterar `node/run.ts`: mesmos estágios, pressupostos, validações e resultados do Worker.
- Alterar testes de runner, workerProtocol, useLabRunner e node/run.
- Alterar `core/budget.ts` e seu teste se necessário: contabilizar preparação, circuitos e busca; cancelamento cooperativo por blocos, não apenas depois da matriz completa.

Cache só reutiliza insumos idênticos. Operações/tempo por fase explícitos. Se o protocolo atual exigir dispatcher testável separado para verificar receitas personalizadas, extrair na própria fatia mantendo o teto, ou subdividir.

## F — Editor e controles de agrupamento (G; depende de A/E2)

- Substituir `browser/components/FutureGroupingControls.tsx` por `GroupingControls.tsx`: modos executáveis, limites editáveis, prévia e incompatibilidades por receita; presets não fixam raio/caminhada e controles não executados não aparentam estar ativos.
- Alterar `browser/components/FormulaEditorModal.tsx`, `RecipeEditorModal.tsx`, `browser/labels.ts` e `browser/LaboratoryPage.tsx`: termos disponíveis, revisão nomeada, pressupostos e configuração serializável.
- Alterar `formulas/definition.ts` e `formulas/validate.ts`: metadados/unidades tipadas, limites e avisos contextuais; manter catálogo de métrica numa fonte comum com os rótulos.
- Alterar `formulas/formulas.test.ts`, `FormulaEditorModal.test.tsx`, `LaboratoryPage.test.tsx`; criar `GroupingControls.test.tsx`.

## G — Inspeção e dossiê agrupados (G; depende de F)

- Alterar `browser/components/LaboratoryMap.tsx`, `RouteDetailsList.tsx`, `LegInspector.tsx` e `ComparisonTable.tsx`: âncoras numeradas, membros, circuito, acesso estimado e métricas separadas.
- Alterar `core/exportReport.ts`: partição, configuração, limites, rejeições e decomposição; opção técnica anonimizada sem IDs que revelem coordenadas.
- Alterar testes correspondentes de mapa, lista, tabela e relatório; teste de navegação seleciona grupo/membro sem alterar a solução.
- Alterar `README.md` do laboratório: como configurar, reavaliar, reproduzir e interpretar limites.

Entrega agrupada completa somente com esta fatia, H2 e validação real. Pós-agrupamento e solver revisável são propostas futuras com desenho na arquitetura, sem promessa de entrega escondida neste conjunto. O catálogo e o contrato de comparação precisam acomodar ambos quando implementados.

## H1 — Universo e recortes para estudo de referências parciais (G; depende de C1)

- Criar `core/comparisonScope.ts` e seu teste: universo completo versus recorte explícito, cobertura conhecida/desconhecida e cenário derivado sem inventar continuidade/retorno.
- Alterar `core/scenario.ts` e seu teste: derivar recorte por IDs, mantendo origem e referência original imutáveis.
- Alterar `core/validation.ts` e seu teste: distinguir referência parcial válida de solução completa elegível; validar seleção/reconciliação do universo.
- Alterar `browser/scenarioImport.ts` e seu teste: JSON com parte dos pontos em paradas, sem paradas e com universo incompleto; diagnóstico de divergências entre linhas, pontos e grupos.

Contratos definidos antes da persistência/execução final. A ordem alfabética das fatias é identificação editorial; dependências técnicas determinam a sequência de trabalho.

## H2 — Estudo humano e comparação por modalidade (G; depende de G/H1)

- Criar `browser/components/ComparisonScopeControls.tsx` e seu teste: selecionar romaneio inteiro/recorte, mostrar cobertura e referência opcional.
- Alterar `browser/LaboratoryPage.tsx` e seu teste: gerar soluções de todas as receitas selecionadas sem referência humana, manter comparação parcial disponível e reexecutar no recorte.
- Alterar `browser/components/ComparisonTable.tsx` e seu teste: melhor individual e melhor agrupada, elegibilidade no mesmo escopo e ausência de vencedor quando necessário.
- Alterar `core/exportReport.ts` e seu teste: informar universo/cobertura/modalidade, decisões observadas, hipóteses e vínculo com receita estudada.
- Alterar `browser/components/ExperimentHistoryModal.tsx` e `browser/labels.ts`: registrar/ver hipóteses e resultados do estudo usando anotações persistidas no manifesto; incluir cenário e receita/revisão de origem. Os contratos/campos de persistência entram em E1; cobrir o fluxo nos testes de LaboratoryPage.

Receita inspirada no humano deve ter teste de execução autônoma em caso não utilizado na sua formulação. Nenhum aprendizado automático de regras ou editor de código é exigido. Promoção dos candidatos individual/agrupado para o app e desenho/edição manual são tarefas futuras, com adaptador e testes próprios, conforme `06-entradas-estudo-e-promocao.md`.

## Registro e entrega

Após aprovação: criar tarefas com requisitos resolvíveis, registrar ADR da composição/partição e análise de impacto, copiar planos integrais e declarar `plano.muda` real. Cada fatia registra contribuição ao épico e se sua direção se mantém. Evidência contrária à hipótese deve mudar o plano antes de implementar o restante.

Antes de fechamento: testes manuais confirmados pelo humano e seção `## Desfecho e Validação Real` preenchida com o observado, ambiente/cache/concorrência e gates. Commit, push e PR seguem os portões próprios. Main não recebe merge local.
