# Épico: Roteirização manual fluida, direta e reversível

## Estado e autorização

Planejamento prévio criado por solicitação explícita do mantenedor. Autoriza o registro do épico; não autoriza implementação, fechamento, commit ou publicação. Destino: decompor em tarefas vinculadas após aprovação do plano de execução. Nenhuma tarefa de implementação cadastrada nesta etapa.

## Problema e evidência humana

O usuário relata cinco falhas na experiência de agrupamento e traçado:

1. Não consegue aproximar/distanciar o mapa em Agrupar ou Traçar.
2. Aplicar somente agrupamentos neutros desenha um caminho cinza pelas ruas, embora nenhuma ordem de visita tenha sido definida.
3. O traçado verde trava nos cruzamentos, tanto para seguir reto quanto para virar na rua desejada.
4. O botão Aplicar exige sincronização manual entre o desenho e o roteiro, interrompendo cada alteração.
5. Não consegue retirar apenas a ordem de uma parada preservando seu agrupamento. Limpar deixa um percurso verde persistente; excluir e reagrupar vira a única saída percebida.

Três prints anexados ao chat documentam o relato: o primeiro mostra grupos sem ordem e caminho cinza; os outros mostram P1 e o caminho residual relatado. São evidência visual e relato do operador, não reprodução automatizada nem prova da causa de cada falha. Não copiar nomes, destinatários ou dados reais para fixtures. Os anexos temporários do chat não constituem dependência do plano.

Esta demanda substitui a proposta preliminar de gamificação decorativa: a prioridade é controle direto, continuidade e reversibilidade. Animações, pontos, rankings e conquistas ficam fora deste épico.

## Relação com os planos anteriores

Continuação corretiva dos planejamentos `2026-10-25--epico-modo-exclusivo-roteirizacao-por-gestos.md` e `2026-10-25--epico-experiencia-completa-e-configuracao-de-gestos.md`, nesta mesma pasta. Eles já propõem grupos neutros, checkpoints e fluidez; o comportamento atual contradiz parte dessas intenções. Não copiar seus tipos propostos como se fossem os tipos atuais: o código representa grupo neutro com `pendingSequence: true` e `order: 0`.

## Descoberta no código

- `GestureRouteOverlay.tsx`: o efeito de ferramenta desabilita touchZoom, scrollWheelZoom e doubleClickZoom fora de pan. O tratamento de dois ponteiros tenta habilitar zoom, mas isso não prova que Leaflet receba a sequência de eventos capturada pelo canvas. Validar o encadeamento real, não apenas enable/disable em mocks.
- `MapPage.tsx`: vehicleLegs usa todas as âncoras de builderState.stops, sem filtrar pendingSequence. Sem gestureRailPath não vazio, a renderização recorre a essas pernas calculadas. Isso explica um mecanismo concreto para caminho cinza entre grupos neutros.
- `GestureRouteOverlay.tsx`: laços, cursor e capturas têm estado local; handleApply transfere para o reducer. handleClear limpa somente esses estados locais. O efeito de retomada pode reinicializar o cursor a partir da última parada confirmada.
- `builder.ts`: APPLY_GESTURE_STOPS usa action.railPath ?? state.gestureRailPath; ausência de caminho não significa apagar o anterior. Limpeza e retirada de sequência precisam de comandos explícitos, sem depender da ausência de campo.
- Desfazer em rail zera o cursor local e capturas, sem histórico por gesto. A renderização e o estado persistido podem continuar mostrando o percurso anterior.
- A causa exata do travamento em interseções ainda requer reprodução: verificar stepRailCursor, seleção angular, limiares, amostragem de ponteiro, leitura de refs e avanço durante auto-pan. Não assumir que aumentar tolerância resolve.

## Resultado e invariantes de produto

1. Fechar um laço válido cria e salva imediatamente um grupo neutro, sem Aplicar. Grupo neutro não recebe Pn, não decide sequência veicular nem cria pernas/caminho veicular.
2. No modo gestos, somente o trajeto escolhido explicitamente pelo usuário define o percurso veicular. Não substituir o desenho por menor caminho entre âncoras. O modo clássico conserva seu contrato atual.
3. Agrupar, sequenciar e persistir compartilham uma fonte de verdade do roteiro. Estado efêmero é permitido para ponteiros, prévia e stroke incompleto; não pode existir um segundo roteiro aguardando aplicação.
4. Zoom por roda, controles e pinça funciona sem trocar ferramenta. Dois dedos suspendem desenho; zoom não agrupa, captura ou ordena acidentalmente, nem retoma um stroke com salto ao levantar um dedo.
5. Traçar confirma uma alteração completa ao encerrar o gesto; durante o movimento há prévia contínua. Não gravar IndexedDB a cada pointermove. Ao cancelar/interromper o gesto, preservar o último estado confirmado.
6. Grupo, identidade, membros, cor, polígono e âncora sobrevivem à retirada de sequência. Excluir grupo, retirar sequência e limpar traçado são ações distintas.
7. Limpar traçado devolve todas as paradas sequenciadas a grupos neutros, remove caminho e checkpoints e preserva início e agrupamentos. Limpar não pode provocar retomada automática do caminho removido.
8. Retirar sequência a partir de uma parada devolve essa parada e as posteriores ao estado neutro e corta o caminho no checkpoint anterior. Esta política de sufixo evita inventar atalhos e ordens remanescentes. Não preserva silenciosamente um percurso que ainda recapturaria o grupo. A interface deve explicar o alcance antes da ação; desfazer restaura a operação inteira.
9. Ordem e caminho nunca divergem: percurso vazio é um estado explícito válido; nenhum cache/efeito pode ressuscitar caminho após limpeza, troca de ferramenta ou reabertura.
10. Mão única e restrições de conversão continuam válidas. Fluidez não permite teleporte, travessia de quadra ou salto para rua paralela.

## Alternativas profissionais e decisão proposta

- Manter desenho em rascunho com Aplicar: barato, mas conserva a burocracia e a divergência relatadas; rejeitado para este fluxo.
- Sincronizar automaticamente dois roteiros com efeitos bidirecionais: reduz cliques, porém introduz ciclos, sobrescrita de estado e corridas; rejeitado.
- Manipulação direta com comandos transacionais no reducer e histórico por gesto: recomendada. Reutiliza React/reducer e o autosave existente, sem nova biblioteca de estado. O ponteiro desenha prévia; operações completas alteram o roteiro canônico.
- Para desordenar, remover só o número mantendo o percurso seria contraditório com captura pela passagem. Cortar o sufixo no checkpoint anterior é a proposta conservadora e reversível. Confirmar esta política no Portão 1 da fatia correspondente.
- Para zoom, usar a infraestrutura Leaflet e arbitragem explícita entre navegar/desenhar, em vez de implementar um motor de zoom próprio. Uma biblioteca nova não resolve a semântica de ordem e caminho.

## Plano em ondas

Execução sequencial: fatias compartilham MapPage, overlay e reducer. Não distribuir em paralelo sem redefinir fronteiras. O conjunto é XG e fica dividido por entregas verificáveis, conforme ADR-012.

### Fatia 1 — Agrupamento neutro sem caminho inventado

Próxima entrega detalhada:
- `src/pages/MapPage.tsx`: separar a origem da geometria no modo gestos; impedir fallback de pernas entre grupos neutros; conferir distância veicular apresentada.
- `src/utils/routing/routePath.ts`: reutilizar construção de pernas para modo clássico, alterando apenas se a investigação demonstrar necessidade.
- `src/__tests__/pages/MapPage.test.tsx` e `MapPage.integration.test.tsx`: caracterizar grupos neutros sem caminho e modo clássico preservado.
- `src/__tests__/utils/routing/estimates.test.ts` e consumidor de totais: cobrir distância veicular ausente quando nenhum traçado foi definido; inspecionar `estimates.ts` antes de decidir a mudança.

Aceite: criar/aplicar três grupos neutros não desenha nenhuma conexão veicular cinza ou verde, não atribui Pn e não soma percurso veicular inferido. Ao existir trilho explícito, a geometria exibida corresponde ao desenho, incluindo desvios escolhidos pelo usuário. Caminhada interna de um grupo é distinta de trajeto veicular e não deve ser confundida com a regressão.

### Fatia 2 — Estado único, aplicação direta e edição reversível

Arquivos candidatos: `src/utils/routing/builder.ts`, `src/types/routing.ts`, `src/components/map/GestureRouteOverlay.tsx`, `src/pages/MapPage.tsx`, `src/constants/uiLabels.ts`, componentes de parada em `src/components/map/panel/`, respectivos testes e fronteira de `src/services/routeStorage.ts` se o contrato persistido mudar.

Entregas: comandos explícitos para criar grupo, confirmar gesto, retirar sequência a partir da parada e limpar somente o traçado; eliminar Aplicar; histórico de desfazer/refazer por operação completa; sincronizar cursor efêmero com o estado restaurado. Guardar checkpoints suficientes para corte correto, inclusive grupo capturado no meio de aresta. Especificar versionamento/migração antes de alterar persistência. Registros antigos ambíguos não podem ser reconstruídos por ordem das âncoras silenciosamente.

Aceite: laço terminado aparece e persiste sem clique extra; dois laços preservam ambos os grupos; gesto cancelado não altera roteiro; sequenciar um entre vários, retirar sua sequência e traçar novamente preserva identidades/membros; limpar e reabrir não mostra linha residual; desfazer/refazer restaura grupos, sequência, caminho e checkpoints juntos; trocar ferramenta não perde nem duplica alterações. Falha de gravação mostra estado não salvo e permite tentar novamente.

### Fatia 3 — Zoom e navegação dentro das ferramentas

Arquivos candidatos: `GestureRouteOverlay.tsx`, `RouteMap.tsx`, respectivos testes de componentes e integração.

Entregas: arbitragem de pointer capture, eventos de roda, pinça e controles Leaflet; suspensão/cancelamento seguro de prévia; coordenadas geográficas estáveis ao mudar zoom; restauração das configurações anteriores ao desmontar. Reutilizar auto-pan existente, sem apresentá-lo como recurso novo.

Aceite: roda e botões de zoom no desktop e pinça no celular funcionam em Agrupar e Traçar; iniciar pinça durante laço não cria grupo; pinça durante traçado não altera caminho confirmado; voltar a um dedo exige início de gesto reconhecido e não desenha salto. Validar de verdade no navegador/aparelho, além dos mocks.

### Fatia 4 — Continuidade nos cruzamentos

Arquivos candidatos: `src/utils/routing/gestureRail.ts`, `gestureCapture.ts`, overlay somente para integração e seus testes.

Primeiro reproduzir um cruzamento que trava e discriminar causa geométrica de atraso/evento. Criar fixtures pequenas de cruzamento em cruz, T, curvas, nós curtos consecutivos, via paralela próxima, mão única e restrição de conversão. Comparar intenção permitida com proibida antes de alterar cones/limiares. Não fixar nova tolerância arbitrária no épico.

Aceite: seguir reto e virar em ambas as direções permitidas sem soltar/reiniciar o gesto; eventos esparsos e auto-pan não perdem a esquina; tentativa proibida continua bloqueada com explicação; nenhuma captura duplicada após retração/retomada. Medir duração de processamento e frames no cenário usado, sem declarar 60fps por comentário de código.

### Fatia 5 — Integração e validação da experiência completa

Usar cenários sintéticos equivalentes aos prints: agrupar vários bolsões, conferir ausência de caminho, ampliar/reduzir, traçar apenas P1, retirar sequência, refazer, limpar, trocar ferramenta e recarregar. Conferir mapa, painel, progresso, totais, persistência e exportação/importação quando aplicável. Ajustar conclusão do roteiro para distinguir agrupado de sequenciado: cobertura de grupos não equivale a ordem concluída.

## Estados de interface

- Vazio: Agrupe endereços ou defina o início; sem percurso fantasma.
- Carregando: malha indisponível/em carga tem indicação clara e impede traçado dependente dela; não finge percurso válido.
- Erro: gesto inválido orienta sem apagar progresso; falha de persistência informa não salvo e oferece nova tentativa.
- Sucesso: grupo nasce neutro; parada recebe Pn pela passagem do trilho; indicação discreta de salvamento. Operações acessíveis por botões com rótulos e alternativa ao gesto, sem depender apenas de cor. Respeitar redução de movimento.

## Reuso, competências e decisões

Reutilizar reducer/useRouteBuilder, gestureLasso, gestureRail, gestureCapture, selectors, RouteMap, overlay, routeStorage e autosave, Button/Dialog e UI_LABELS. Não introduzir biblioteca, motor de roteamento, ranking ou infraestrutura de gamificação.

Planejamento: skills planejamento, ui-design, consistencia-do-projeto e roteirizacao-geoespacial consultadas. Execução: acrescentar avaliacao-algoritmos-de-rota para o motor, test-design para regressões e data-modeling para eventual alteração de checkpoints persistidos; carregar na fatia aplicável. ADR-012 rege divisão por coesão; ADR-013 exige testes determinísticos sem rede externa. Padrões de React/Leaflet/IndexedDB devem ser carregados ao detalhar as tarefas.

Proporcionalidade: pediram corrigir cinco fricções observadas; proponho um épico documental e cinco entregas sequenciais porque o defeito atravessa entrada de gestos, estado, geometria e persistência. Artefato novo nesta etapa: somente este plano e seu registro gerado pelo Mentor; nenhuma alteração do produto.

Avaliação: planejamento M/Alta (incerteza alta nas interseções, profundidade moderada, acoplamento alto, validação alta), perfil avançado/effort alto. Execução global XG/Alta, dividida; fatia 1 M/Moderada; fatias 2 e 4 G/Alta; fatia 3 M/Alta pela validação de eventos reais; fatia 5 M/Alta. Refinar arquivos e critérios de cada fatia antes da execução, sem tratar caminhos candidatos como autorização irrestrita.

## Validação e riscos

Antes de mudanças, escrever regressões que falham pelo comportamento relatado e passam apenas com as invariantes corretas. Testes de geometria e reducer sem rede; testes de integração para ausência de caminho, limpeza e recuperação. Gates de produto ainda NÃO EXECUTADOS: esta entrega é planejamento. Na execução usar `node mentor.mjs task gate <ID> <gate>` conforme contexto e risco, sem apresentar teste pontual como suíte completa.

Validação manual consultiva no protótipo: desktop com roda/controles e Samsung M35 com pinça, repetindo os cenários da fatia 5. A tarefa deverá fornecer comando exato `npm --prefix <worktree-real-da-tarefa> run dev`; o worktree ainda não existe, portanto não inventar caminho executável agora.

Riscos: autosave concorrente e hidratação ressuscitarem estado antigo; captura no meio da aresta sem checkpoint preciso; refazer recapturar grupo indevidamente; novo agrupamento sobrepor membros existentes; diferenças de eventos touch entre navegador e aparelho. Não alterar A*, ranking, solvers ou regras viárias para mascarar problema de UI.

Varredura obrigatória: requisito de agrupamento neutro contradito pela renderização atual e ação de limpeza sem efeito sobre o estado persistido são achados dentro do escopo. O doctor aponta desempenho no celular não aferido e vulnerabilidades históricas moderada/baixa; não foi feita auditoria nova de dependências nesta análise. Nenhuma exposição nova de dados pessoais ou gate vazio foi demonstrado; isso não equivale a auditoria completa. Persistir somente os dados já necessários ao roteiro, sem acrescentar telemetria de gestos.

## Destino

Épico registrado para revisão do mantenedor. Próximo passo recomendado: aprovar a direção e detalhar/cadastrar a fatia 1, preservando integralmente este plano na narrativa das tarefas vinculadas quando aplicável. Sem implementação, commit, push ou fechamento nesta sessão.

## Próxima onda detalhada — continuidade nos cruzamentos

Solicitação atual: após validar a TASK-BG-100 (zoom e arraste direito), o mantenedor pediu seguir para a próxima. Próxima proposta: fatia 4, continuidade do traçado nos cruzamentos. A TASK-BG-100 está validada no worktree e ainda não foi fechada/integrada; este plano não autoriza seu fechamento nem a execução da nova fatia. Cadastro da próxima tarefa e commit de reserva do ID aguardam aprovação. Não atribuir ID manualmente.

### Problema, descoberta e alternativas

Nome canônico: rastreamento de posição e intenção de movimento sobre grafo dirigido (graph-constrained cursor), com transições e retração. Melhorar continuidade permitida; preservar validade viária antes de medir fluidez.

Inspeção de `gestureRail.ts`: a retração é avaliada antes da seleção da próxima aresta, com projeção no segmento anterior e tolerância lateral, sem exigir explicitamente que a posição esteja mais próxima dele que da aresta ativa. Também há caminhos diferentes para aproximação lateral e para fim de aresta, limites geométricos fixos e teto de saltos por atualização. Isso fornece hipóteses para reproduzir recuo indevido ou avanço perdido; não demonstra qual explica o relato humano. O overlay atualizado na TASK-BG-100 já mantém o ref do trilho no auto-pan; avaliar a versão integrada antes de atribuir novamente o defeito a refs antigas.

Alternativas profissionais: (1) ajustar indiscriminadamente tolerâncias amplia área de captura e pode aceitar rua paralela ou conversão indevida; rejeitado sem reprodução. (2) usar um roteador global entre posições do ponteiro escolheria ruas por cálculo, contrariando o controle explícito do desenho e acrescentando complexidade; rejeitado. (3) reproduzir uma transição válida bloqueada, corrigir a arbitragem local de progressão/retração e comparar no mesmo grafo; recomendado. Reutilizar motor e índices existentes, sem biblioteca ou infraestrutura nova. Não alterar A*, ranking ou solvers.

### Arquivos previstos e execução

1. `src/__tests__/utils/routing/gestureRail.test.ts`: primeiro construir uma regressão determinística para cruzamento em cruz e em T; comparar percurso pretendido com resultado, posições amostradas densamente e esparsamente, curva, nós curtos consecutivos, tentativa de retorno e via paralela próxima. Usar grafos sintéticos pequenos no arquivo existente. Registrar o vermelho funcional antes da correção; não confundir falha de harness com defeito do motor.
2. `src/utils/routing/gestureRail.ts`: corrigir somente o mecanismo que a reprodução provar (seleção de saída, avanço ou retração); preservar direção das arestas, restrições, origem parcial e teto de trabalho por evento. Não escolher valores de tolerância antecipadamente. Se a reprodução não apontar causa, registrar o diagnóstico e reapresentar a decisão em vez de alterar heurísticas por tentativa.
3. `src/__tests__/utils/routing/gestureCapture.test.ts`: verificar captura única durante progressão/retração/retomada em esquina, sem mudar contrato de agrupamento ou numeração. Reaproveitar casos existentes antes de acrescentar casos equivalentes.
4. `src/components/map/GestureRouteOverlay.tsx`: somente a integração de eventos que a investigação demonstrar necessária; manter zoom, pinça, direito, cancelamento e checkpoint da TASK-BG-100. Não abrir escopo para redesign, persistência ou remoção do botão Aplicar do trilho.
5. `src/__tests__/components/map/GestureRouteOverlay.test.tsx`: se houver alteração de integração, testar continuidade de um único arraste através da esquina e auto-pan, sem reiniciar ponteiro, preservando os casos de navegação existentes.

`gestureCapture.ts` é dependência a inspecionar, não alteração aprovada antecipadamente. Necessidade de novo contrato, mudança em persistência, arquivo adicional ou nova decisão de produto exige apresentar a diferença antes de ampliar.

### Critérios e prova

- Seguir reto e virar para ambos os lados permitidos atravessa o cruzamento em um gesto contínuo; sequência de arestas corresponde à rua pretendida.
- Movimentos esparsos e nós curtos consecutivos não prendem o cursor nem produzem salto para rua paralela; toda transição existe e é permitida no grafo.
- Retrair exige intenção de voltar ao caminho anterior; uma curva válida não desfaz inadvertidamente a esquina. Retração real continua funcional.
- Contramão, conversão proibida e acesso fechado continuam bloqueados, com os estados de feedback existentes. Casos negativos devem falhar se a restrição for removida.
- Retrair/retomar não duplica captura. Zoom, pinça e direito não avançam o trilho ou alteram percurso confirmado.

Comparar implementação anterior e candidata com as mesmas fixtures, parâmetros e posições. O oráculo é o caminho explícito esperado no grafo pequeno e a validade de suas transições, sem copiar o score do motor. Aferir duração de processamento por atualização nas mesmas condições, informando tamanho das fixtures, quantidade de eventos e limite da amostra; não anunciar 60fps nem ganho de desempenho sem medição discriminatória. Prova de integração em navegador local sem tiles externos quando a camada de eventos mudar; emulação não certifica aparelho físico. Gates pelo Mentor e revisão leve antes da entrega. Roteiro humano deverá incluir comando exato com --prefix para o worktree efetivamente criado.

### Reuso, decisões, cobertura e proporcionalidade

Reuso: `stepRailCursor`, `evaluateIntersectionCandidates`, `selectBestCandidate`, `createRailGraphIndex`, `captureGroupsAlongRail`, grafos e testes existentes, overlay e prova de entrada da TASK-BG-100. Sem componente, módulo, dependência ou serviço novo. ADR-012: uma correção coesa, até cinco arquivos mantidos; ADR-013: fixtures e navegador locais sem rede externa. Padrões TypeScript, React, Leaflet e Vitest do projeto. Skills: planejamento e consistencia-do-projeto para o plano; roteirizacao-geoespacial e avaliacao-algoritmos-de-rota para domínio/comparação; test-design para reprodução e ui-design se tocar integração. Cobertura disponível suficiente, sem skill nova ou delegação.

Proporcionalidade: pediram prosseguir na fluidez do traçado; proponho uma correção localizada orientada por reprodução, com no máximo cinco arquivos existentes e sem redesenhar o motor, pois as hipóteses estão na arbitragem de transições e entrada. Esta anotação usa o épico existente; tarefa nova só após aprovação. Não incluir retirada de sequência, limpeza residual, histórico ou aplicação automática do trilho: a parte ainda pendente da fatia 2 continua em onda própria.

Avaliação do planejamento M/Alta: incerteza alta (causa ainda não reproduzida), raciocínio alto (progressão/retração e restrições), acoplamento moderado (motor e entrada), validação alta. Execução prevista M/Alta, mesmas dimensões, perfil avançado e effort alto recomendados; sem troca automática de modelo. Risco principal: tornar o cursor aparentemente mais fluido aceitando movimento inválido. Mitigação: casos positivos e negativos no mesmo grafo e comparação anterior/candidata.

Varredura obrigatória desta inspeção: o relato de travamento ainda requer reprodução, sem afirmar causa; nenhuma nova exposição pessoal, vulnerabilidade, performance degradada ou gate vazio demonstrado. Inventário conhecido de dependências permanece registrado nas tarefas anteriores, sem atualização nesta fatia. Gates desta próxima fatia NÃO EXECUTADOS.

### Sequência proposta para aprovação

Com autorização explícita, cadastrar a próxima tarefa e commitar seu registro junto desta atualização do plano, mantendo a main limpa para integração. Fechar a TASK-BG-100 pelo fluxo único do Mentor, integrar e enviar; então criar o worktree da próxima tarefa a partir da main integrada e executar este plano aprovado no Portão 1. Isso evita começar outra alteração no overlay sobre uma base que ainda não contém a navegação validada. Sem essa autorização, conservar a TASK-BG-100 e seus arquivos intactos e deixar este plano pronto para revisão.


## Próxima onda — confirmação direta e limpeza canônica do traçado

Proposta após a conclusão e integração da TASK-BG-101. Pedido atual: prosseguir com a próxima entrega. Esta seção detalha o Portão 1; ainda não autoriza executar, cadastrar/commitar tarefa ou publicar produto.

### Evidência e mérito técnico

A fatia 2 permanece parcialmente pendente. O agrupamento imediato e seu aviso já foram entregues. `GestureRouteOverlay.handleApply` ainda envia somente `committedPath`; a aresta ativa parcial desaparece do contrato. `handleClear`/`handleUndo` zeram apenas o cursor e capturas locais; o roteiro canônico mantém `gestureRailPath`. A inicialização usa a ponta do último segmento completo ou a última parada, não um endpoint parcial persistido. `MapPage` desenha segmentos pelas coordenadas dos nós. O reducer usa `action.railPath ?? state.gestureRailPath`, tornando explícito que ausência de caminho não significa remoção.

Problema canônico: confirmação transacional de manipulação direta, com prévia efêmera e um roteiro canônico. Recomendação: comandos atômicos no reducer existente, confirmação no fim do gesto e snapshot serializável da posição final. Alternativas: manter Aplicar conserva a fricção; efeitos bidirecionais introduzem dois escritores e corridas; biblioteca de estado/roteador não resolve o contrato. Nenhuma dependência nova.

### Fronteira da entrega

Ao soltar um gesto válido, confirmar caminho e capturas juntos, sem Aplicar; sem gravação por pointermove. Preservar prefixo e grupos anteriores. Gesto cancelado por pinça, roda, direito, pointercancel, blur ou troca de ferramenta mantém o último confirmado. Limpar traçado é comando explícito que remove geometria/checkpoint e neutraliza paradas desse fluxo, preservando identidade, membros, cor, polígono, início e ordem interna dos grupos. A ação não exclui grupos. O botão desfazer do traçado deve restaurar a operação confirmada anterior da sessão, incluindo limpeza; não pode continuar significando apagar todo o cursor local. Histórico de sessão não será persistido. Retirar sequência a partir de Pn, refazer completo e histórico unificado entre todas as ferramentas ficam para a próxima onda.

### Contrato e compatibilidade

Representar ponta parcial por coordenada projetada e fração na aresta dirigida, junto da origem parcial quando necessária. Segmentos antigos sem esses campos continuam significando arestas completas; não inferir caminho por âncoras nem reconstruir checkpoints ausentes. Dados novos são aditivos no PlannedRoute; leitura antiga preservada e campos opcionais ausentes normalizados semanticamente. Não mudar chave/store de IndexedDB. Validar round-trip de persistência/exportação antes de decidir necessidade de alterar serviços; não incrementar DB_VERSION automaticamente por novo campo opcional. Se o formato externo exigir mudança incompatível, reapresentar o contrato antes de executar.

### Plano por arquivo

1. `src/types/routing.ts`: contrato aditivo para geometria/checkpoint parcial, sem serializar refs, mapa, grafo ou pilha de histórico.
2. `src/utils/routing/builder.ts`: confirmação atômica de caminho e capturas; comando explícito de limpeza preservando metadados; preservar sentido interno e membros ao sequenciar grupo existente. Não usar coalescência para ignorar limpeza explícita. Reutilizar serialização/HYDRATE.
3. `src/components/map/GestureRouteOverlay.tsx`: confirmar em pointerup válido com estado mais recente; incluir activeEdge parcial sem duplicar segmento completo. Restaurar cursor da ponta persistida; rollback em interrupção. Remover Aplicar e seu handler/imports exclusivos; histórico limitado à sessão para desfazer operações completas, invalidado em mudança externa incompatível, sem efeitos bidirecionais de autosync.
4. `src/pages/MapPage.tsx`: ligar comandos e limpeza ao reducer; renderizar endpoints reais; manter autosave e aviso/retry existentes. Prevenir confirmação durante edição de grupo aberta.
5. `src/constants/uiLabels.ts`: instruções de confirmação ao soltar, rótulo inequívoco Limpar traçado e desfazer; remover apenas textos comprovadamente sem consumidores.
6. `src/__tests__/utils/routing/builder.test.ts`: atomicidade, limpeza, identidades/metadados/ordem interna, segunda confirmação sem duplicação, snapshot vazio explícito e hidratação.
7. `src/__tests__/components/map/GestureRouteOverlay.test.tsx`: confirmação única sem Aplicar, segmento parcial, continuação, captura, cancelamentos/navegação, limpeza e desfazer por operação.
8. `src/__tests__/pages/MapPage.integration.test.tsx`: mapa/reducer/autosave coerentes após dois gestos, limpeza, troca de ferramenta e reabertura; nenhuma linha residual.
9. `src/__tests__/services/routeStorage.test.ts`: round-trip de ponta parcial e limpeza; leitura legada sem campos novos.
10. `src/__tests__/services/routeExport.test.ts`: round-trip do mesmo contrato no envelope existente.

Serviços de persistência/exportação e hook existentes são dependências a inspecionar; necessidade de alterá-los, de helper novo ou de outros arquivos exige atualizar o plano e apresentar diferença material. Registros gerados e narrativa da nova tarefa também serão mantidos pelo Mentor após aprovação. Não alterar motor de escolha de ruas da BG-101.

### Aceite e validação

- Dois gestos contínuos, com término no meio de aresta, persistem exatamente o percurso visto; sem salto ao próximo cruzamento e sem perda/duplicação de grupos.
- Soltar confirma uma vez; clique repetido/evento tardio não duplica. Cancelar ou navegar não confirma prévia.
- Limpar remove caminho e numeração externa; grupos e início permanecem. Trocar ferramenta, desmontar e recarregar não ressuscitam caminho.
- Desfazer restaura a última operação confirmada da sessão, com geometria e grupos coerentes; não modifica ordem interna por efeito colateral.
- Malha ausente impede desenho dependente dela; vazio orienta a traçar; sucesso mostra alteração confirmada; falha de autosave reutiliza aviso/retry, sem alegar salvo.
- Dados antigos são legíveis; persistência e exportação/importação preservam ponta parcial. Nenhuma conversão inventa ruas.

Primeiro regressões vermelhas para perda do trecho parcial e limpeza residual; depois testes de reducer/componente/integração. Gates oficiais pelo Mentor: tipos, lint, testes e build. Suíte completa justificada pelo contrato compartilhado de geometria/persistência. Prova em navegador com grafo sintético local para gesto/zoom/cancelamento, sem rede externa (ADR-013). Roteiro humano após execução terá comando exato com --prefix do worktree criado; nenhum caminho de tarefa inventado nesta fase.

### Reuso, habilidades, riscos e tamanho

Reuso: reducer/useRouteBuilder, cursor/capture e checkpoint de cancelamento atuais, autosave/aviso/retry, Button e UI_LABELS; nenhum novo sistema de estado. Skills consultadas: planejamento, consistencia-do-projeto, ui-design, data-modeling e roteirizacao-geoespacial. Execução acrescenta test-design; padrões React, TypeScript, Leaflet, idb e Vitest. ADR-012: dez arquivos mantidos previstos, entrega G coesa por confirmação/serialização/renderização do mesmo contrato; ADR-013: fixtures locais. Sem decisão arquitetural nova ou ADR proposta.

Proporcionalidade: pediram prosseguir na edição fluida; proponho confirmação direta e limpeza coerente, do tamanho da solicitação porque retirar apenas o botão deixaria perda de geometria e estado residual já demonstrados. Não incluir corte de sufixo Pn nem refazer global nesta entrega. Cadastro de uma tarefa e worktree somente após Portão 1.

Planejamento M/Alta: incerteza moderada, raciocínio alto, acoplamento alto dominante, validação alta; execução G/Alta nas mesmas dimensões, perfil avançado/effort alto recomendado, sem troca de modelo ou delegação. Riscos: eco de props restaurar cursor antigo, autosave obsoleto ressuscitar caminho, perda de metadados na captura e histórico de sessão inválido após edição externa. Cobrir explicitamente; se dez arquivos não bastarem ou compatibilidade mudar, reavaliar divisão antes de ampliar.

Varredura obrigatória: perda da ponta parcial e limpeza local sem efeito canônico são requisitos contraditos dentro do escopo. Revisão geral está atrasada segundo doctor; desempenho em aparelho e vulnerabilidades históricas já reportados permanecem, sem auditoria nova nesta análise. Nenhuma exposição pessoal nova ou gate vazio demonstrado. Gates desta proposta não executados; ainda é planejamento.
