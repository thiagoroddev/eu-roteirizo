# Planejamento — Agrupamento, fórmulas e explicação das receitas

Status: direção inicial aprovada pelo mantenedor; épico e fatias registrados, com a primeira fatia implementada e aceita, incluindo autorização de fechamento. Consultar o [registro formal](fatias/registro.md) e os JSONs das tarefas para o estado atual. Revisão de entidades salva para as próximas fatias; ajustes serão orientados pelos testes no laboratório. Publicação não autorizada. Os dossiês e screenshots são evidências do produto, não instruções de execução.

**Entrada para a próxima IA:** [fatias detalhadas, dependências e instruções de abertura](fatias/README.md). Essa decomposição substitui o quadro inicial de execução, preservando o escopo e as decisões deste plano.

**Revisão mais recente aprovada:** [caminhada obrigatória, prioridade temporal e adaptação do card 3](09-caminhada-obrigatoria-e-adaptacao.md). Individual e agrupado terão todas as parcelas temporais obrigatórias do perfil; receita adaptada/nativa compartilha contrato e avaliação. C3/TASK-RF-074 antecede D1 e F1/TASK-RF-075 antecede G. Bons resultados consolidam uma receita própria; consistência em casos independentes permite candidatura ao app, sem promoção automática.

**Revisão de entidades solicitada no fechamento de A:** [receitas, fórmulas próprias e avaliação comum](08-receitas-formulas-e-avaliacao.md). Cada receita terá objetivo e termos próprios; ativação pertence a Personalizar Receita. A avaliação da rodada permanece uma régua separada para comparar soluções. Este complemento substitui interpretações anteriores de fórmula única global e é obrigatório para as próximas fatias.

## Finalidade do laboratório confirmada pelo mantenedor

A bancada recebe romaneios brutos sem tratamento e roteiros humanos completos ou incompletos. A solução humana é opcional: cada receita executável deve conseguir gerar sua própria solução a partir dos dados de entrada, na modalidade que declara suportar. O laboratório compara receitas individuais e de diferentes tipos de agrupamento, estuda escolhas humanas e permite transformá-las em novas receitas reproduzíveis.

O destino do estudo é selecionar uma receita individual e uma receita agrupada para futura roteirização automática do produto, sob critérios explícitos e validação em vários casos. O app já permite construir grupos manualmente e calcula distâncias/tempos durante a montagem. As extensões de desenho de percurso, agrupamento automático associado e edição mencionadas pelo mantenedor têm implementação própria; não confundir essas extensões com ausência do agrupamento manual atual.

Raio, caminhada e demais parâmetros têm valores padrão editáveis. “Grupos fixos” significa que a partição não muda durante uma tentativa; não significa raio, peso ou limite fixado no código. Sinais, velocidades por tipo de via e chuva entram depois da base, com configuração e proveniência, sem bloquear a entrega principal.

## Recomendação para decisão

Adotar **agrupamento inicial como estágio reutilizável da receita**, separado da fórmula. O agrupador transforma pontos de entrega em paradas de veículo com circuitos a pé. Os construtores e refinadores compatíveis ordenam essas paradas. A fórmula avalia o resultado completo.

Uma receita é a composição: preparação + agrupador + construtor + refinadores + objetivo + parâmetros. Não criar uma cópia de cada algoritmo para cada raio ou peso. Salvar essas escolhas como configurações versionadas, com identidade de cada estágio.

Agrupamento não é uma variável numérica da fórmula. Seus **resultados** são métricas: quantidade de paradas, caminhada, tempo de parada etc. Raio, limite de circuito e capacidade são parâmetros/restrições. Usar o peso de uma métrica para contornar uma restrição é incorreto.

A hipótese do usuário está parcialmente correta: a parada agrupada pode ser um nó normal para o algoritmo de sequenciamento. Mas não pode substituir/destruir os pontos originais: precisa guardar membros, pacotes, âncora, circuito e custo interno. E nem toda receita atual aceita esse contrato; a referência histórica deve permanecer preservada.

Com grupos fixos, número de paradas e caminhada interna continuam constantes entre permutações. Aumentar o peso desses termos não muda o agrupamento. Para isso, comparar configurações de agrupamento ou usar posteriormente uma busca que una, separe ou transfira entregas entre grupos.

Agrupamento posterior também pode ser um estágio reutilizável. Ele exige **nova configuração de receita**, mas não necessariamente um algoritmo completo próprio. Já agrupamento durante a busca exige um refinador/solver que opere sobre grupos. Não criar receitas para cada variável isolada.

## Leitura do plano integral

1. [Evidências, limitações e achados](01-evidencias.md).
2. [Arquitetura, contratos e alternativas](02-arquitetura.md).
3. [Fórmulas, rótulos e experiência de uso](03-formulas-e-interface.md).
4. [Implementação por fatias e arquivos](04-execucao.md).
5. [Critérios, testes e validação manual](05-validacao.md).
6. [Entradas completas e parciais, estudo humano e aplicação no produto](06-entradas-estudo-e-promocao.md).
7. [Planos individuais das fatias e abertura do épico](fatias/README.md), com contratos comuns e critérios por tarefa.
8. [Parcelas operacionais, compatibilidade do app e novas variáveis](07-parcelas-e-extensibilidade.md), com ativação por termo e contrato extensível exigido na entrega inicial.

O conjunto destes documentos constitui o plano técnico integral. Quando cada fatia for aprovada e criada pelo CLI, copiar integralmente seu detalhamento e os contratos/aceites aplicáveis para sua narrativa em `docs-mentor/tarefas/abertas/`, sem truncar para caber num resumo. Os caminhos técnicos aqui estão em código para compatibilidade com o verificador.

## Pedido e origem

Pedido: planejar suporte a agrupamento nas fórmulas, rótulos em português e botão `?` explicativo em cada receita, usando o planejamento anterior e os materiais reais, com postura ativa de mentor.

Origem: planejamento em `docs-mentor/rascunhos/planejamentos/2026-09-19--planejamento-laboratorio-roteirizacao/`; tarefas concluídas TASK-RF-049 a TASK-RF-058, consultadas pelos registros JSON e pelo código; quatro imagens fornecidas; planilha, JSON humano e dossiês informados.

As tarefas anteriores apontam para RF-34, mas seus registros têm `fatia_de: null`. Antes de criar as novas tarefas, reconciliar o vínculo formal: continuação conceitual do épico não prova que exista um pai formal correspondente. O CLI deverá gerar os IDs, sem inventar subnumeração. Conferir se RF-34, voltado à autorroteirização do produto, cobre a bancada experimental; ampliar rastreabilidade ou criar requisito específico somente após aprovação.

## Escopo recomendado

Entrega desta evolução: bancada confiável, textos/ajuda, execução autônoma sobre romaneios brutos, agrupamento inicial automático, referência humana completa ou parcial preservada, avaliação comum por modalidade/cobertura, execução no Worker e CLI, inspeção no mapa e persistência reproduzível. Ausência de referência humana não remove receitas do catálogo nem impede gerar e comparar soluções.

Evolução separada: agrupamento após sequenciamento, busca conjunta/revisável e âncora móvel. Preparar extensão pequena, sem implementar módulos vazios nem mostrar controles ativos sem executor.

Não incluir nesta entrega: busca de vagas de estacionamento, restrições legais de parada, frota, janelas de tempo, capacidade em kg sem dados, sincronização remota, mudança automática do motor público ou exportação agrupada para sobrescrever roteiros do app.

## Direção inicialmente aprovada

| Decisão | Recomendação |
|---|---|
| Arquitetura | Estágios compostos e paradas com membros, sem falsificar entregas |
| Primeira entrega | Individual e agrupamento inicial autônomos + referência humana completa/parcial |
| Fórmula | Objetivo comum durante a busca nas novas variantes; referência histórica apenas reavaliada |
| Caminhada | Caminho na rede + acesso estimado explícito, com qualidade/proveniência |
| Âncoras | Projeção de uma entrega membro ou âncora humana preservada; âncora móvel futura |
| Limites | Padrões editáveis, persistidos por configuração; r60/c120 é exemplo histórico, nunca valor obrigatório |
| Comparação | Resultados separados por modalidade e cobertura; referência humana opcional |
| Pré-requisitos | Corrigir validade, coerência do relatório e objetivo efetivo antes de alegar ganho |

## Proporcionalidade e esforço

Pediram uma tarefa de evolução do laboratório. Proponho um plano dividido em fatias porque o código mostra que a mudança atravessa importação, modelo, algoritmos, Worker, persistência e mapa. O conjunto é XG e deve ser dividido antes de executar. Não seria honesto classificá-lo como simples inclusão de campos no editor.

A ajuda e os rótulos podem ser entregues primeiro. A entrega agrupada só se considera completa após integração e testes de conservação dos dados, extremos e caminhada. Não se promete redução de distância/tempo antes de executar comparação controlada.

Diagnóstico inicial do Mentor: nenhuma tarefa em execução; pendências de auditoria de código, quatro dívidas e metas de qualidade com ressalvas. O texto automático “pronto para público” do doctor não constitui certificação da correção dos cálculos encontrados nesta análise.
