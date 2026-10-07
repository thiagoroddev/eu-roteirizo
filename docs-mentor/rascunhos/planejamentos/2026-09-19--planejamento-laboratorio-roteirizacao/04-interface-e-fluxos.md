# Tela e fluxo de investigação

Especificação de UX para execução posterior. Aplicada a skill local `.mentor/skills/ui-design/SKILL.md`; não é reprodução literal dos protótipos enviados. Preservar o tema/tokens do app e a utilidade dos seletores, mapa, parâmetros e comparativo vistos nas imagens.

## Entrada e disposição

No ambiente de laboratório: navegação **Início | Rotas | Laboratório**. No app padrão: navegação atual. A tela carrega isoladamente e não altera o roteiro ativo do produto.

Desktop: cabeçalho com cenário/revisão e estado da execução; painel lateral de configuração; mapa na área principal; tabela comparativa abaixo, com painel de inspeção. Permitir área mais ampla somente nessa página, sem mudar a largura das telas existentes. Celular: configuração, mapa e resultados em seções alternáveis; painel acessível por drawer e botão persistente de executar/cancelar.

As imagens anteriores servem de referência funcional. Não copiar rótulos como “CPU mais rápida”, “rota ótima” ou “válida” sem sustentação no modelo e na medição.

## Árvore de componentes proposta

```text
LaboratoryPage
├── ExperimentHeader
├── ScenarioEditor
│   ├── ScenarioImporter / SnapshotSelector
│   ├── EndpointControls
│   ├── StartSearchControls
│   └── FutureGroupingControls
├── RecipeCatalog / RecipeEditor
├── FormulaEditor
├── RunControls / RunProgress
├── LaboratoryMap / LegInspector
├── ComparisonTable / MetricCharts
└── ExperimentHistory / ExperimentExport
```

## Contratos de interação

| Componente | Entradas / eventos | Comportamento |
|---|---|---|
| `ScenarioImporter` | formatos suportados, `onImported(normalized)` | Prévia de pontos/pacotes/ordem, erros por campo, nenhuma persistência no produto |
| `EndpointControls` | política atual, pontos, `onChange`, `onPickOnMap` | Livre, entrega ou coordenada para início/fim; retorno explícito; validação das combinações |
| `StartSearchControls` | capacidades, política, `onChange` | Todos os inícios, lista ou heurística disponível; quantidade efetiva e orçamento |
| `FutureGroupingControls` | configuração reservada, capacidades | Antes/depois, raio e limites separados; rótulo de etapa futura e bloqueio de execução incompatível |
| `RecipeCatalog` | descritores, selecionados, `onToggle` | Checkboxes independentes; versão, parâmetros e motivo de incompatibilidade; selecionar várias receitas do mesmo algoritmo |
| `RecipeEditor` | receita, registro, `onSaveRevision` | Duplicar, renomear, escolher construtor/refinadores, ordenar fases e validar compatibilidade |
| `FormulaEditor` | definição, catálogo de métricas, `onSaveRevision` | Adicionar termos, coeficientes e unidades; expressão legível e contribuição de cada termo |
| `RunControls` | validação/configuração, `onRun`, `onCancel` | Não executar sem cenário/malha válidos ou sem receita; estimar contagem de tentativas, sem prometer prazo fictício |
| `RunProgress` | eventos por run/attempt | Fase, estratégia, início X/N, concluídas/falhas/limites; atualizações limitadas para não saturar a UI |
| `LaboratoryMap` | geometrias avaliadas, endpoints, camada ativa | Renderiza resultados; não chama otimizador nem recalcula com o cache do app |
| `LegInspector` | trecho/tentativa selecionada | Origem/destino, sentido, tipo de caminho, distância, custo e restrições/penalidades conhecidas |
| `ComparisonTable` | tentativas, coortes, baseline, `onInspect` | Ranking válido, métricas brutas, status, deltas e incompatibilidades; tabela virtualizada/paginada quando necessário |
| `ExperimentHistory` | índices persistidos, `onLoad`, `onClone` | Abrir execução congelada, criar cenário derivado, anotar decisão e comparar versões |

## Escolha de início e fim

Selecionar por lista de entregas, coordenadas ou clique no mapa. O mapa oferece modo claro “Marcar origem”/“Marcar destino” com confirmação da coordenada e projeção. Arrastar um extremo altera o rascunho e marca resultados como desatualizados; não dispara centenas de execuções.

Marcadores diferentes para origem externa, primeira entrega, última entrega e destino. Em rota fechada, explicar o retorno sem duplicar a contagem de atendimento. O primeiro clique no mapa nunca deve reposicionar âncoras de todas as entregas.

## Experiência com fórmulas e receitas

Fluxo principal: escolher referência → duplicar receita → alterar algoritmo/etapas/parâmetros/fórmula → selecionar ambas → executar → inspecionar diferenças.

O catálogo mostra algoritmos implementados e receitas salvas separadamente. Um algoritmo não implementado não pode gerar resultado de demonstração. Novos módulos registrados declaram seu formulário de parâmetros; a tela não deve exigir um `switch` específico para cada algoritmo.

No editor de fórmula, mostrar unidade do score, termos constantes no cenário e valores não disponíveis. Salvar cria revisão, preservando resultados antigos. Ações distintas: “Reavaliar resultados” e “Otimizar com esta fórmula”. Se a referência só otimiza distância, o usuário vê essa limitação antes de executar.

O editor de combinações inicial usa seletores/lista de refinadores, sem canvas de nós ou linguagem de programação. Isso atende criação de fórmulas e combinações sem transformar a ferramenta em IDE.

## Mapa e diagnóstico

- Mostrar malha consultada opcionalmente, limites de cobertura e projeções cliente→via. Separar tiles de fundo da evidência de conectividade.
- Percursos por estratégia em cores distintas, com destaque de uma ou duas por vez. Identificar também por nome/estilo de linha, não só cor.
- Numeração de visitas, setas de direção e seleção de trecho a partir da tabela.
- Caminho ausente: interrupção explícita; não ligar o trecho com linha sólida sugerindo rota válida. Acesso estimado: estilo distinto e legenda.
- Exibir métricas históricas importadas sem inventar geometria se o artefato não a contém.
- “Nós explorados” só aparece quando o provedor instrumenta essa métrica. Não equiparar número de entregas a nós/estados explorados pelo A*.
- A inspeção não necessita de tiles online: geometrias, malha e marcadores devem continuar visíveis offline.

## Comparativo e histórico

Colunas mínimas: receita/versão, estado/validade, custo e unidade, distância veicular, tempo veicular modelado, acesso/caminhada, tempo operacional, número de paradas, duração de cálculo, tentativas e limite atingido. Deltas relativos somente para baseline compatível e denominador não nulo. Evitar tabelas enormes com todas as métricas expandidas por padrão.

O vencedor é “melhor solução válida encontrada nesta rodada”, com parâmetros e orçamento acessíveis. Rotas inválidas permanecem inspecionáveis fora do ranking. Comparações entre agrupado humano e individual ficam identificadas como contextuais.

Guardar anotações associadas a `runId/attemptId/legId`: “retorno ruim”, “projeção incorreta”, “ordem ruim”, “falta de malha”, “regressão”. Exportar caso de regressão privado com snapshot necessário. Separar julgamento humano do status técnico; anotar aprovação não altera automaticamente defaults do produto.

## Estados obrigatórios

| Estado | Tela/ação |
|---|---|
| Vazio | Explicar o laboratório; importar arquivo ou abrir cenário sintético; executar desabilitado |
| Carregando | Fase de importação/malha/preparação/execução; progresso real; cancelar; impedir execução duplicada |
| Erro | Dizer se falhou entrada, malha, fórmula, algoritmo ou salvamento; preservar o que foi concluído e oferecer ação específica |
| Sucesso | Resultados, mapa, comparação e exportação; permitir criar nova variante sem perder a rodada |
| Parcial/cancelado | Mostrar tentativas válidas disponíveis, cobertura incompleta e ausência de conclusão global |
| Configuração alterada | Badge “Resultados de outra configuração”; manter resultado anterior congelado; nova execução explícita |
| Recurso futuro | Configuração salva/inativa ou receita incompatível; motivo visível, sem cálculo simulado |

Progresso acessível por região `aria-live` com atualização moderada; foco previsível após erro/cancelamento; controles operáveis por teclado; labels e unidades explícitos. Textos da UI centralizados no módulo do laboratório, seguindo tokens e convenções do projeto.
