# TASK-BG-101 · Continuidade do tracado nos cruzamentos

Plano integral apresentado no epico e aprovado pelo mantenedor com “validado” em resposta a pergunta que enumerou plano, cadastro/commit inicial e fechamento/envio da TASK-BG-100. Execucao autorizada; fechamento desta nova tarefa nao autorizado.

<!-- mentor:plano:inicio -->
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

<!-- mentor:plano:fim -->
