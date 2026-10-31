# TASK-BG-099 · Agrupamento por laço com confirmação direta

## Situação

Próximo recorte da fatia 2 do épico `PLAN-ROTEIRIZACAO-MANUAL-FLUIDA`, após a TASK-BG-098. Cadastro autorizado pelo pedido de prosseguir. Planejamento proposto; Portão 1 de execução pendente. Não é autorização de commit, fechamento ou push. Nenhum código alterado.

<!-- mentor:plano:inicio -->
## Entender e descobrir

O problema remanescente é ter de clicar Aplicar depois de desenhar cada grupo. `handlePointerUp` mantém o laço somente em lassoGroups local; `handleApply` transfere depois ao reducer. O efeito de sincronização de stops pode reintroduzir estado obsoleto. Há infraestrutura pronta: SET_NEUTRAL_GESTURE_GROUPS preserva outros grupos; DISSOLVE_STOP remove um item; autosave já observa o roteiro canônico. A TASK-BG-098 deixou o agrupamento pelo painel como referência de grupo neutro (pendingSequence/order zero), hexagonal e sem caminho.

Próxima fatia ampla dividida em ondas: este recorte confirma grupos ao terminar laço e mantém seus controles coerentes. Os próximos tratarão aplicar traçado, retirar sequência, limpeza do percurso e histórico/checkpoints. Zoom e cruzamentos continuam nas fatias próprias. Métricas veiculares inferidas não foram corrigidas pela BG-098 e permanecem pendência do épico; não declarar a fatia 1 integralmente entregue.

## Alternativas e mérito

1. Manter rascunho até Aplicar: reduz alteração técnica, mas mantém o atrito que motivou a demanda; rejeitada para Agrupar.
2. Sincronizar dois roteiros por efeitos bidirecionais a cada alteração: propensa a ciclos/sobrescrita e salvamento de prévia incompleta; rejeitada.
3. Emitir comando ao concluir gesto válido e derivar grupos confirmados do roteiro: recomendada. Prévia e ponteiros continuam efêmeros. Reutilizar React/Leaflet atuais; biblioteca adicional não resolve a semântica. Não introduzir motor de estado ou histórico genérico.

## Mudanças por arquivo

- `src/components/map/GestureRouteOverlay.tsx`: emitir evento de criação contendo o LassoGroup concluído (id, membros, polígono, cor e âncora). Não confirmar no pointermove nem no cancelamento. Diferenciar stroke em andamento de grupos confirmados que vêm de stops; evitar que efeito de sincronização descarte o grupo recém-confirmado. Desfazer em Agrupar remove o último grupo neutro na ordem apresentada; Limpar em Agrupar remove os grupos neutros presentes, sem apagar sequência/percurso. Emitir eventos de remoção com IDs explícitos, não snapshots capazes de apagar itens novos. Aplicar permanece disponível somente em Traçar, para a confirmação do trajeto ainda pendente. Não implementar histórico completo ou refazer nesta tarefa.
- `src/pages/MapPage.tsx`: conectar criação à ação neutra e remoção à ação de dissolver existente, com guarda de pendingSequence para não dissolver parada ordenada. Autosave existente executa a persistência; não criar segundo fluxo de IndexedDB. Mapear polígono, cor, raio, âncora e identidade sem perda; aplicar traçado posterior deve reaproveitar esses IDs.
- `src/constants/uiLabels.ts`: esclarecer ações de agrupamento e manter Aplicar ligado ao traçado; não sinalizar salvo antes da confirmação do autosave.
- `src/__tests__/components/map/GestureRouteOverlay.test.tsx`: evento de conclusão único, cancelamento/vazio sem confirmação, controles de ferramenta e callbacks de remoção.
- `src/__tests__/pages/MapPage.test.tsx`: roteiro recebe e salva sem Aplicar, preserva grupo do painel e dois laços; desfazer/limpar removem neutros; trilho aplicado e sequenciados ficam intactos; posterior aplicação do trilho não duplica membros/IDs. Reutilizar mock de overlay/mapa.
- `src/__tests__/utils/routing/builder.test.ts`: comprovar as ações existentes preservando trilho e outras paradas. Se houver necessidade de alterar reducer ou contrato, apresentar o achado e o ajuste de escopo antes de implementar.

## Contrato observável e aceite

Laço válido com endereços livres confirma exatamente um grupo neutro, sem Pn/caminho novo. Dois laços preservam ambos e os grupos do painel. Cancelamento, pinça interrompendo laço e seleção vazia não confirmam. Agrupar deixa de exigir/oferecer Aplicar; Traçar ainda o mantém nesta etapa. Desfazer e Limpar em Agrupar passam a alterar o roteiro canônico apenas para neutros, mantendo paradas ordenadas e caminho. Alternar ferramenta/reabrir mostra estado salvo. Aplicar trajeto posterior reutiliza grupos sem duplicá-los.

Preservar ordem interna do grupo dependente da âncora e o botão Inverter ordem, como decidido pelo mantenedor. Sem mudança de forma/cores da BG-098, modelo de coordenadas, critérios de laço fechado ou captura viária.

## UI, riscos e impacto

Vazio: continuar instrução de desenhar ou agrupar pelo painel. Carregando malha: manter estado existente e não confirmar gesto incompleto. Erro: cancelamento não apaga trabalho; falha de gravação usa aviso existente e não se anuncia salvo. Sucesso: grupo aparece imediatamente no mapa/roteiro com o estado neutro. Sem nova animação, layout de gamificação ou dependência.

Riscos: efeito sobrescrever estado confirmado; callbacks repetirem criação; remover por índice atingir grupo errado; Aplicar de traçado carregar grupos locais antigos. Remover por ID e testar preservação. Não inferir que zoom já funciona, nem corrigir curva ou reset de trilho nesta tarefa. Se não for possível preservar a fronteira entre agrupamento e traçado com o contrato atual, replanejar antes de aumentar o escopo.

## Reuso, decisões, habilidades e proporcionalidade

Reuso: LassoGroup/gestureLasso, nearestEdge, SET_NEUTRAL_GESTURE_GROUPS, DISSOLVE_STOP, autosave/avisos, mocks existentes, padrões React/Leaflet/Vitest. Nenhum arquivo de produto ou dependência novo. ADR-012 fundamenta separar entregas; ADR-013 exige testes sem rede externa. Planejamento: planejamento, ui-design, consistencia-do-projeto. Execução: ui-design e test-design, fontes em `.agents/skills/`. Não há mudança de schema, portanto data-modeling não é necessário neste recorte.

Proporcionalidade: pediram avançar no épico; proponho primeiro eliminar Aplicar apenas no agrupamento, com seus controles coerentes, porque a fatia completa mistura edição de grupos com checkpoints e reversão de percurso. Seis arquivos mantidos, G, sem introduzir toda essa complexidade de uma vez. Próximos recortes serão detalhados a partir da evidência desta entrega.

Avaliação do planejamento: M/Alta — incerteza moderada, raciocínio moderado, acoplamento alto (dominante), validação moderada. Execução G/Alta — incerteza moderada, raciocínio moderado, acoplamento alto e validação alta por cancelamento/persistência. Perfil avançado/effort alto recomendados, sem delegação nem troca automática de modelo.

## Validação e operação previstas

Antes da implementação: regressão de laço concluído sem Aplicar. Começar com testes do overlay, página e builder; usar gates declarados pelo Mentor e distinguir prova focada de suíte global. Como há interação com persistência e traçado, rodar suíte e build se necessário pela integração compartilhada; registrar o risco concreto. Nenhum gate de produto executado nesta etapa documental.

Roteiro consultivo ao executar: desenhar um grupo, mudar para Mover e conferir resumo sem clicar Aplicar; criar outro, conferir ambos; reabrir roteiro; desfazer/remover neutro sem tocar Pn/trilho. Validar gesto real em navegador e Samsung M35. Fornecer comando npm --prefix com o worktree real ao preparar o ambiente, sem inventar caminho já existente.

Isolamento: após aprovação, preservar o registro inicial na main com autorização do ato de commit e criar worktree da tarefa; não implementar na pasta principal. Todas as mudanças de produto ficam nesse worktree. Reaproveitar ambiente Python temporário `/tmp/TASK-BG-098-python/bin/python` apenas se ainda existir e corresponder aos requirements para gates completos; nenhuma dependência nova de produto.

## Achados

Código confirma requisito ausente: laço depende de Aplicar e remoções afetam apenas estado local. Doctor não aponta bloqueio operacional e mantém revisão geral atrasada; não ampliar para auditoria geral. Dependências npm já reportadas na tarefa anterior, sem nova auditoria aqui. Nenhum novo dado pessoal exposto ou gate vazio demonstrado nesta inspeção localizada. Não copiar dados reais para fixtures.

## Portão 1

Aguardando aprovação do plano antes de implementar. Confirmação de criação desta tarefa não é autorização de fechamento/publicação. Próximos recortes do épico continuam pendentes.
<!-- mentor:plano:fim -->
