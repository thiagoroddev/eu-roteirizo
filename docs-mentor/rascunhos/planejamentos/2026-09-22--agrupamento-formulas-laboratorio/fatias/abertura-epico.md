# Preparação do épico e das tarefas pela próxima IA

## Limite desta entrega

O mantenedor autorizou inicialmente a direção e pediu detalhamento em rascunho para outra IA abrir o épico e as tarefas. Os arquivos presentes são esse detalhamento; não são registros formais nem evidência de implementação. Não repetir a aprovação da direção já aceita sem mudança material; discutir alterações de arquitetura/escopo que os testes tornem necessárias. Portões de validação, fechamento, commit e publicação continuam independentes.

## Épico proposto

Título: **Evoluir o laboratório para comparar receitas individuais e agrupadas sobre romaneios brutos e referências humanas completas ou parciais**.

Tipo RF; cerimônia Strict; valor importante; urgência normal; esforço agregado humano G / IA XG. O pai é agregador, não uma tarefa XG a executar inteira.

Conteúdo para `plano_do_epico`:

- `objetivo`: produzir soluções próprias individuais e agrupadas a partir do bruto, comparar com ou sem referência humana, explicar custos/decisões e conservar configurações reproduzíveis para estudo.
- `problema_canonico`: roteirização combinada veículo/caminhada com agrupamento sob restrições, decomposição cluster-first route-second e desenho de experimentos comparáveis.
- `hipotese`: um contrato comum de paradas, custos internos, cobertura e configuração permite reutilizar sequenciadores, testar fórmulas de verdade e estudar escolhas humanas sem alterar o universo de entregas.
- `sinal_de_desvio`: perda/duplicação de pontos ou pacotes; ranking premiando cobertura menor; fórmula sem efeito num caso discriminante; dependência oculta da solução humana; caminhada indisponível apresentada como zero; Worker/CLI discordantes com insumos iguais.
- `contrato_entre_fatias.forma`: cenários imutáveis, referência opcional com cobertura, soluções de paradas, métricas com qualidade, receitas declarativas, manifesto versionado.
- `contrato_entre_fatias.tipo`: código ao abrir o épico executável.
- `contrato_entre_fatias.onde_vive`: `core/types.ts`, `core/grouping.ts`, `core/recipe.ts`, `core/manifest.ts` e `formulas/definition.ts` sob routing-lab; contratos de transição detalhados em `contratos.md`.
- `contrato_entre_fatias.fatia_que_cria`: ID real gerado para C1; proveniência/validade começam em B1a/B1b, fórmulas em F0 e persistência em E1.
- `dados_compartilhados`: IDs estáveis de entregas/pacotes, relação parada–membros, origem dos caminhos, escopo de comparação, pressupostos, parâmetros e revisões.
- Estado da arte/restrições: transcrever a análise de `../02-arquitetura.md`, mantendo fontes e limites das estimativas. OR-Tools, VROOM e PyVRP são alternativas/comparadores, não dependências desta entrega.

## Rastreabilidade antes da execução

Conferir requisitos atuais e a origem RF-34 usada nas tarefas anteriores. Não vincular novas capacidades a RF-34 por hábito se seu texto só cobrir autorroteirização do produto. Reaproveitar requisito de laboratório existente; se não houver, registrar pelo CLI um RF específico com estes critérios de produto:

1. Bruto executa receitas geradoras sem referência humana.
2. JSON completo/parcial preserva universo e escolhas conhecidas.
3. Soluções individuais e agrupadas mantêm cobertura e custos verificáveis.
4. Fórmula aplicada à busca e reavaliação identificada separadamente.
5. Parâmetros editáveis, persistência, ajuda e inspeção equivalentes entre UI e relatório.
6. Estudo de recorte e melhores resultados separados por modalidade.

Confirmar que não existe épico formal equivalente antes de criar outro. As tarefas antigas consultadas tinham `fatia_de: null`; isso não autoriza alterá-las retroativamente.

## Procedimento de registro

A sintaxe foi consultada no CLI instalado; a IA executora deve conferir a ajuda da versão presente antes de usar flags. Não executar os comandos desta página nesta sessão de rascunho.

1. Criar requisito se necessário com `node mentor.mjs req nova`.
2. Criar o pai com `node mentor.mjs task nova`, título acima, origem/requisito resolvíveis e esforço XG; preencher seu plano de épico.
3. Criar cada fatia com `task nova --fatia-de` apontando ao ID real do pai, com tipo/esforço/cerimônia do arquivo correspondente. Usar IDs reais de dependências com `--depende`. Não reutilizar os códigos A/B1a como IDs do Mentor.
4. Alternativa do CLI: `task fatiar`, com títulos e ordem explícita; não gerar fatias duplicadas pelos dois caminhos. Conferir comportamento da versão instalada, pois ajuda antiga menciona encadeamento e o processo estabelece dependência somente quando técnica.
5. Vincular cada arquivo com `task vincular-plano ID --arquivo CAMINHO`. O vínculo/hash não dispensa copiar integralmente o detalhamento técnico à narrativa, como exigem AGENTS/núcleo.
6. Preencher `plano.muda`, aceites com arquivo e nome do teste, riscos, proporcionalidade, dependências, análise de mérito pertinente e validação. Não preencher desfecho nem `a_direcao_se_mantem` com resultado inventado.
7. Registrar ADR de composição/grupos/compatibilidade usando gerador disponível. Não criar ADR para mera tradução.
8. Puxar/iniciar somente a primeira fatia executável. Usar a main atualizada como base de ramos de tarefa e PR, sem merge local na main.

Criar os registros não autoriza executar tarefas fora do escopo acordado. A IA deve preservar documentos ainda não commitados deste rascunho antes de trocar de workspace; não presumir que outra worktree os contenha.

## Proporcionalidade e mérito

O detalhamento desmembra mudanças extensas em unidades testáveis. Correções localizadas podem usar Standard compacto. Domínio, composição, fórmula, persistência e execução usam Strict quando alteram contratos entre módulos.

Alternativas centrais já comparadas: agrupamento anterior, posterior e busca conjunta. O mentor recomenda primeiro composição com grupos fixos porque permite verificar cobertura e custo antes da busca conjunta. Risco: bons resultados do caso conhecido não se generalizarem. A comparação externa e corpus de validação continuam disponíveis, sem impor solver novo à UI.

Cada fatia registra o que entregou/ensinou e se a hipótese se mantém. Se não se mantiver, rever as dependentes antes de executá-las. Ajuste de default após teste é configuração/revisão identificada; mudança do significado da métrica exige nova versão e reconciliação de resultados.
