# Receitas, fórmulas próprias e avaliação comum

Plano para as próximas fatias, solicitado ao encerrar A. Não é descrição de comportamento já implementado. Substitui as interpretações anteriores de uma única fórmula editável para todas as receitas e de ativação de termos no painel global. O nome entregue em A é “Ajustar pesos da avaliação”; o título é “Pesos da avaliação da rodada”.

Revisão posterior obrigatória: [caminhada e adaptação](09-caminhada-obrigatoria-e-adaptacao.md). O isolamento continua válido; omitir caminhada passa a impedir elegibilidade operacional. Algoritmo-base e receita completa adaptada são entidades distintas. Avaliação experimental não substitui a régua de duração completa para promoção ao app.

## Problema e direção

O laboratório atual guarda uma fórmula na sessão/rodada e a usa para avaliar os resultados das receitas. O editor de receita não possui fórmula própria executável; o campo opcional formulaId não estabelece esse isolamento. Os algoritmos atuais continuam buscando por distância. Renomear a interface não implementa uma arquitetura nova.

Pedido: cada receita deve poder usar uma fórmula própria, ter termos opcionais e pesos independentes e receber métricas personalizadas implementadas em código. Alterar A não pode alterar B. O painel comum deve ser entendido como avaliação dos resultados, não como editor de todas as receitas.

Nome do problema: separação entre objetivo de otimização e critério de avaliação experimental, com configurações versionadas e isoladas. A solução reutiliza registry, avaliador, configurações serializáveis e componentes existentes; não requer biblioteca nova, linguagem de expressões nem plataforma de plugins.

## Entidades e propriedade

| Entidade | Conteúdo e dono | Exemplo |
|---|---|---|
| Descritor de métrica | Registro compartilhado e versionado: ID, unidade, semântica, produtor e disponibilidade. Não contém o valor da rota | Tempo de caminhada, em segundos |
| Modelo de cálculo | Código registrado que produz métricas a partir da solução e de parâmetros físicos | Distância a pé ÷ velocidade |
| Perfil operacional | Valores e versões dos parâmetros usados para estimar o custo físico | Base 30 s por unidade, adicional 10 s por pacote, velocidade a pé |
| Fórmula de objetivo | Configuração versionada pertencente à receita: termos referenciam métricas, enabled, pesos/conversões, unidade e constante | Tempo + penalidade extra de caminhada |
| Configuração de receita | Estratégia/estágios, agrupamento, limites, orçamento e sua fórmula de objetivo; referência de origem e revisão | NN com caminhada ativa e peso 1,5 |
| Solução/tentativa | Paradas, membros, sequência, métricas calculadas, configurações efetivas e diagnóstico | Rota produzida pela receita A |
| Avaliação da rodada | Régua comum, perfil operacional e fórmula de comparação próprios, aplicados às soluções elegíveis | Tempo operacional modelado com pesos 1 |

Portanto: a receita possui uma fórmula de objetivo; a fórmula possui termos que referenciam métricas. Os parâmetros físicos não são pesos. Os valores das métricas pertencem à solução/avaliação, não ao catálogo nem ao preset. Na primeira versão, cada receita tem um objetivo principal; futuras fases com objetivos distintos exigem papéis nomeados, não uma lista ambígua de fórmulas.

## Isolamento e extensibilidade

1. Templates de fórmulas e receitas são imutáveis, compartilháveis por ID/versão. Ao personalizar, criar configuração/revisão própria com dados por valor; não compartilhar array de termos mutável. A fórmula efetiva fica incluída no snapshot da receita, mesmo quando originada de um template.
2. Editar pesos, ativar/desativar ou substituir fórmula em A altera somente A. Clonar A em B gera identidade própria; mudanças posteriores não se propagam. Cancelar descarta o rascunho. Rodadas antigas continuam vinculadas às revisões executadas.
3. Termos opcionais são ativados/desativados em “Personalizar Receita”, preservando o peso. Distância veicular permanece obrigatória no template de metros correspondente; essa regra não se impõe a todas as fórmulas experimentais. Inatividade no objetivo não apaga a métrica física, não desliga o modelo produtor nem desativa limites rígidos.
4. Métrica nova é registrada em código com produtor testado, unidade, dependências, escopo e capacidades. Depois pode ser escolhida nas receitas compatíveis sem copiar seu cálculo em cada algoritmo. Valores arbitrários de JSON e nomes desconhecidos não se tornam métricas executáveis.
5. Fórmulas mistas precisam de conversões explícitas para a unidade de custo escolhida. Restrição rígida valida viabilidade; penalidade flexível pode ser termo do objetivo. Modelos com estado/histórico podem exigir executor compatível ou avaliação completa. Não prometer que qualquer algoritmo aceita qualquer variável.
6. Tempo modelado é o objetivo inicial das novas receitas compatíveis e a régua padrão de comparação. Presets antigos e referências históricas conservam sua semântica; não migrar silenciosamente objetivos já salvos.

## Busca e comparação são avaliações distintas

Cada receita usa seu objetivo durante a busca, quando suas capacidades permitem. Seu score próprio explica suas decisões e é exibido como “Custo do objetivo da receita”. Não ordenar o ranking juntando esses scores: nem a mesma unidade garante comparabilidade se os pesos forem diferentes.

A rodada avalia as soluções finalizadas sob uma única régua, por padrão tempo operacional modelado, com mesmos pressupostos físicos, universo/recorte, extremos, fonte/qualidade e regras de elegibilidade. Pode ser preciso recalcular métricas da solução sob o perfil comum; reutilizar o score ou métricas locais só é válido quando as assinaturas semânticas forem compatíveis. Guardar separadamente métricas/custo da busca e métricas/score da comparação, com vínculo de proveniência.

Exemplo operacional: A considera caminhada com peso 1 e produz duração comum de 600 s; B a penaliza com peso 1,5 e produz 550 s. B vence por duração comum, independentemente do custo próprio. Omitir caminhada reclassifica A como experiência, conforme o documento 09. Reduzir pesos da receita nunca reduz seu tempo físico. Uma régua experimental que ignore parcelas continua possível, identificada separadamente e sem substituir o ranking operacional completo.

“Ajustar pesos da avaliação” muda somente a régua comum e cria uma nova avaliação vinculada, sem reotimizar, alterar as fórmulas das receitas ou sobrescrever a rodada original. O painel global oferece escolha da régua e seus pesos, não controles de ativação de variáveis das receitas. “Personalizar Receita” é o lugar de fórmula, termos, pesos locais e parâmetros específicos. “Executar receitas” usa snapshots das configurações próprias selecionadas.

Se faltarem dados para a avaliação comum, o resultado fica indisponível/inelegível com motivo; não preencher zero, nem usar o score próprio como fallback. Melhor individual e melhor agrupada são escolhidas pela mesma régua e por cobertura comparável. Referência humana parcial permanece estudo ou recorte explícito.

## Alternativas e recomendação

| Alternativa | Benefício | Limitação/custo |
|---|---|---|
| Fórmula global única para busca e avaliação | Configuração simples e comparação uniforme | Não atende experimentos simultâneos com fórmulas próprias; acopla receitas |
| Fórmula independente por receita, ranking pelo score de cada uma | Isolamento e flexibilidade | Comparação enganosa; receita pode vencer apenas reduzindo pesos ou omitindo custos |
| Objetivo próprio + avaliação comum independente | Isolamento e comparação coerente; recomendada | Dois papéis explícitos no manifesto, execução e interface; mais avaliação e testes |

A recomendação é a terceira. A direção de fórmulas próprias e controles locais foi pedida pelo mantenedor; a distinção de avaliação comum é o mecanismo proposto para manter o objetivo do laboratório. Formalizar ADR curta em F0 antes da implementação do novo contrato, com este plano como base. Sem novas dependências; não implementar a arquitetura na tarefa A.

## Distribuição pelas fatias existentes

| Fatia / tarefa | Ajuste concreto |
|---|---|
| C2 / TASK-RF-063 | Modelos e perfis físicos independentes de pesos; avaliar uma solução sob perfil explícito, conservando atendimento por unidade/pacotes |
| F0 / TASK-RF-064 | Definir fórmula própria e papéis de objetivo/avaliação, templates imutáveis, catálogo de termos, unidades, ativação e validação; acrescentar configuração serializável em core/recipe.ts e testes |
| D2a / TASK-RF-066 | Construtores consomem objetivo da receita, não a régua da rodada; baseline sem busca permanece identificada |
| D2b / TASK-RF-067 | Refinadores e trace usam o mesmo snapshot do objetivo local durante toda a tentativa |
| E1 / TASK-RF-068 | Persistir snapshots por receita, avaliação comum separada e duas proveniências; leitura legada sem inventar objetivo histórico |
| E2a / TASK-RF-069 | Runner/Worker/CLI transportam fórmulas próprias e referência comum; busca local seguida de avaliação independente da solução |
| F / TASK-RF-071 | Personalizar Receita edita fórmula/termos/pesos locais; painel global só ajusta avaliação; salvar/cancelar/clonar isoladamente |
| G / TASK-RF-072 | Tabela, detalhes e dossiê distinguem custo próprio, critério comum, contribuição dos termos e versões |
| H2 / TASK-RF-073 | Seleção de vencedores usa avaliação comum elegível, nunca scores próprios heterogêneos |

Manter as dependências existentes: F0 define contratos antes dos consumidores; não abrir tarefas duplicadas. Os planos individuais incorporam esta semântica e são revinculados pelo CLI. O complemento prevalece sobre expressões antigas ambíguas como “objetivo da rodada” ou “editor de fórmula” nos quadros iniciais.

## Testes discriminantes propostos

- F0: clonar e alterar termos/pesos em A deixa B e o template byte a byte intactos; termo novo registrado é aceito somente com produtor/unidade/capacidade válidos.
- D2a/D2b: mesmo cenário, duas receitas com objetivos conflitantes geram decisões distintas; mudar apenas a régua comum preserva as decisões e o trace da busca.
- E1: salvar/exportar/importar/reabrir conserva pesos/ativação/versões das duas receitas e a avaliação comum; v1 registra sua fórmula como avaliação global legada, sem alegar busca por ela.
- E2a: Worker e CLI recebem objetivos distintos no mesmo lote, sem usar o primeiro em todas as receitas; duas avaliações comuns da mesma solução não criam duas buscas.
- F: ativar caminhada em Personalizar Receita A, salvar e reabrir deixa B intacta; Cancelar não vaza mudanças; ajustar pesos da avaliação não modifica receita alguma.
- G/H2: A com custo próprio menor e duração comum maior perde para B pelo tempo comum; falta de métrica comum não vira zero nem score próprio substituto.
- C2/E2a: receitas com pressupostos experimentais diferentes são comparadas pelo mesmo perfil comum; indisponibilidade de recalcular fica explícita, não é misturada num ranking.

## Impacto, limites e reversibilidade

Alcance: contratos de receita/fórmula, objetivo, manifesto, persistência, execução, editor, comparação e dossiê já previstos nas fatias acima. Separar os dois papéis agora evita outra migração tardia. Custo adicional concentra-se em snapshots, isolamento e reavaliação comum; cada fatia reavalia seu esforço antes de executar e subdivide se exceder a fronteira prevista.

Reversão: conservar leitor v1 e histórico original; novas configurações recebem versão própria e não são reinterpretadas como legadas. Cache da busca depende do objetivo local e modelos efetivos; cache da comparação depende da solução, régua e perfil comuns. Mudar só a comparação não invalida a solução armazenada.

Limites persistentes: disponibilidade da malha e métricas, qualidade de estimativas e capacidades reais dos algoritmos. Objetivo próprio não garante ótimo global nem compatibilidade com todo modelo futuro. Não introduzir execução arbitrária de código importado. A promoção do vencedor para o app continua uma etapa posterior.
