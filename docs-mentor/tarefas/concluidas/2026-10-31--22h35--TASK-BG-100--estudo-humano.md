# TASK-BG-100 · Zoom e arraste direito nas ferramentas de desenho

## Situação

Próxima prioridade indicada pelo mantenedor, após TASK-BG-099, correspondente à fatia 3 do épico `PLAN-ROTEIRIZACAO-MANUAL-FLUIDA`. Ele acrescentou explicitamente mover a tela com o botão direito pressionado. Cadastro e planejamento; Portão 1 de execução pendente. Nenhum código alterado.

<!-- mentor:plano:inicio -->
## Problema e descoberta

O usuário não consegue aproximar ou afastar em Agrupar/Traçar e quer usar o botão direito para mover o mapa sem sair dessas ferramentas. Nome canônico: arbitragem entre desenho e navegação por ponteiros.

Código atual: GestureRouteOverlay desabilita touchZoom/scrollWheelZoom/doubleClickZoom em lasso/rail, com canvas touch-none e pointer capture. Ao ver segundo ponteiro tenta habilitar o Leaflet, mas não garante entrega da sequência ao mapa. Em RouteMap, map-container e children/overlay são irmãos: os eventos do canvas não borbulham ao container que recebe os listeners nativos do Leaflet. Inspeção do Leaflet instalado confirmou scrollWheelZoom ouvindo wheel no map._container; touchZoom também é um handler nativo. Há controle +/− no container do mapa, abaixo da camada do canvas. O cleanup atual habilita todos os handlers, embora RouteMap tenha criado o mapa com doubleClickZoom falso.

Esta análise vem do código; não declarar pinça reproduzida em aparelho nesta etapa.

## Alternativas e direção

1. Só habilitar os handlers: alteração curta, insuficiente porque o canvas é irmão do container Leaflet e pode cobrir controles.
2. Implementar outro motor de zoom/pinça sobre o canvas: possível, mas duplicaria semântica de câmera, limites e projeção já implementados pelo Leaflet; rejeitado.
3. Entregar eventos ao Leaflet e arbitrar desenho/navegação: recomendada. Usar ReactDOM createPortal existente para hospedar o canvas no container do mapa (ou host Leaflet equivalente suportado), preservando barra de ferramentas fora da captura. Canvas fica acima dos elementos desenháveis, mas abaixo dos controles Leaflet. Não recorrer a dispatch sintético de touch/wheel para outro elemento nem APIs privadas do Leaflet.

Botão direito usa Pointer Events e map.panBy: é navegação explícita, sem reimplementar zoom. O alvo deve ser área do mapa, não botão de controle. O menu contextual do navegador não deve disputar esse arraste; suprimir apenas no contexto da navegação do mapa. Roda permanece disponível enquanto direito está pressionado. No método gestos, Mover também deve aceitar esse arraste preservando sua navegação usual; modo clássico fora do escopo.

## Arquivos e plano técnico

- `src/components/map/GestureRouteOverlay.tsx`: integrar canvas ao container que recebe eventos nativos, sem criar novo mapa; deixar zoom nativo pronto para receber a sequência desde o início; separar movimento esquerdo/um dedo (desenho), dois dedos (navegação) e direito (pan). Capturar/liberar ponteiro direito adequadamente e encerrar em up/cancel/saída. Durante navegação, suspender laço e avanço/captura do trilho; retorno a um dedo exige novo gesto, sem ligar coordenadas de projeções diferentes. Interromper apenas gesto incompleto, conservando grupos, início e traçado aplicado. Preservar o último estado estável do trilho anterior à navegação; tratar o primeiro toque que depois vira pinça para não disparar definição de início/captura indevida (adiar efeitos de toque até distinguir gesto, se necessário). Reagir a zoom/pan de controles/roda durante desenho para invalidar stroke incompleto. Guardar estados originais dos handlers e restaurá-los exatamente ao desmontar, removendo listeners. Desenho segue restrições viárias existentes; câmera não altera algoritmo ou ranking.
- `src/constants/uiLabels.ts`: instrução curta para navegação sem trocar ferramenta, incluindo botão direito/roda e pinça; não acrescentar termos técnicos ao fluxo do usuário.
- `src/__tests__/components/map/GestureRouteOverlay.test.tsx`: atualizar expectativa antiga que exigia zoom congelado; prover container DOM no mock do mapa; testar roteamento de ponteiros, suspensão completa por pinça, roda/controles, direito, cancelamento e restauração de opções. Manter testes de confirmação por laço sem Aplicar e ausência de decoração persistente.

RouteMap.tsx foi inspecionado, mas não está previsto alterá-lo: reaproveitar o container público Leaflet. Se evidência mostrar que o contrato de host precisa mudar, apresentar o motivo antes de ampliar o plano. Sem nova biblioteca, schema ou arquivo permanente de produto/teste.

## Contrato e critérios verificáveis

- Agrupar/Traçar: roda e +/− mudam zoom sem trocar ferramenta e sem criar grupo, início ou ordem veicular.
- Pinça aproxima/afasta; não dispara laço, definição de início ou captura. Ao levantar um dedo, o que restou não desenha até ambos encerrarem e houver novo gesto.
- Direito pressionado move o mapa e permite roda de zoom. Soltar/cancelar encerra o deslocamento, sem movimento preso; esquerdo continua com desenho normal. Controles permanecem clicáveis e Mover mantém sua interação.
- Navegar durante stroke não conecta pontos de escalas diferentes; grupos e traçado aplicado preservados, cabeçote retoma do último estado estável. Não redefinir ordem interna dos grupos.
- Cleanup restaura handlers conforme encontrados, inclusive doubleClickZoom falso; sem listeners ou pointer capture órfãos.

## Validação discriminatória

Primeiro escrever regressão que falha pelo congelamento e pela captura indevida. Mocks servem para estado/cleanup, mas enable() sozinho não comprova zoom. Complementar com navegador Chromium real, usando Puppeteer/Chrome já instalados e harness temporário local que monta o overlay real num mapa Leaflet sem tiles externos, com fixtures sintéticas e registro de callbacks. Exercitar roda e +/− medindo getZoom, toque duplo/pinça via eventos reais de entrada, direito+arraste medindo getCenter e callbacks sem novas alterações de roteiro. O harness temporário não é dependência de produto nem arquivo permanente; registrar comando/resultado e limites na narrativa.

Não declarar cobertura de todos os dispositivos por emulação. Smoke consultivo no Samsung M35: Agrupar/Traçar, pinça antes/durante desenho, voltar a um dedo, concluir novo grupo e aplicar percurso; desktop com direito pressionado e roda. A tarefa fornecerá `npm --prefix <worktree-real> run dev` quando criado. Sem testes de rede externa, conforme ADR-013.

Começar por prova focada; gates pelo Mentor conforme risco de handlers/DOM compartilhados, preservando distinção entre teste focal e suíte. Gates de produto ainda NÃO EXECUTADOS neste cadastro.

## Reuso, decisões, impacto e riscos

Reuso: Leaflet wheel/touchZoom/zoomControl/panBy/getContainer, ReactDOM existente, refs de ponteiros e stroke, testes de overlay, Chrome/Puppeteer locais. Padrões React/Leaflet/Vitest. ADR-012: entrega coesa de navegação separada de solvers e demais fatias; ADR-013: fixtures sem rede. Skills planejamento, ui-design, consistencia-do-projeto e test-design. Não alterar geometria/grafo; habilidade de algoritmos não é necessária para mover câmera.

Impacto restrito ao método gestos. Vazio: navegação funciona mesmo antes de existir grupo; carregar/erro de malha mantém avisos existentes e não inventa percurso; desenho só avança quando elegível; sucesso permite aproximar/afastar e continuar em novo gesto. Preservar foco, teclado e controles nativos.

Riscos: ordem nativa de eventos touch/pointer, ativação tardia da pinça, controles cobertos, right-button abrir menu ou desenhar, primeiro dedo definir início indevidamente, zoom invalidar coordenadas em tela e cleanup mudar opções originais. Testes reais mitigam o que mocks não alcançam.

Proporcionalidade: pediram zoom e direito para mover; proponho corrigir a integração de eventos em três arquivos existentes, porque habilitar flags não resolve a topologia DOM. Nenhuma dependência nova, motor paralelo ou componente de interface novo. Sem incluir cruzamentos, retirada de sequência, aplicação automática do trilho, histórico ou persistência.

Avaliação do planejamento M/Alta: incerteza moderada, raciocínio moderado, acoplamento moderado, validação alta (dominante). Execução M/Alta com as mesmas dimensões, pela pinça/captura real e preservação de eventos. Perfil avançado/effort alto recomendados; sem delegação ou troca automática de modelo.

## Achados e autorização

Requisito contradito no código: câmera congelada nas ferramentas, canvas fora da cadeia nativa de eventos e cleanup reabilitando opção originalmente falsa. Doctor mantém projeto operacional e aviso de revisão geral atrasada; não expandir para auditoria geral. Nenhuma nova exposição pessoal, vulnerabilidade ou gate vazio demonstrado nesta inspeção localizada; avisos anteriores permanecem nos registros existentes.

Aguardando aprovação explícita do Portão 1 e autorização do commit inicial do cadastro para reservar ID e criar worktree. Não há implementação, commit ou publicação nesta etapa. Ordem interna de grupos e demais decisões informadas anteriores preservadas.
<!-- mentor:plano:fim -->

## Aprovação do Portão 1

Mantenedor aprovou com “sim” o plano apresentado e o commit inicial do cadastro. Execução autorizada em worktree isolado; fechamento e publicação continuam pendentes.

## Desfecho e Validação Real

Implementação disponível no worktree `codex/bg-100`, sem finalização ou commit do produto. A aprovação anterior autorizou apenas o plano e o commit inicial do cadastro. Validação humana permanece pendente; não foi declarada como executada por automação.

### Comportamento observado

O canvas agora é hospedado por portal no container público do Leaflet, acima dos panes desenháveis e abaixo dos controles nativos. Roda, +/− e pinça usam o zoom existente. Direito pressionado arrasta o mapa por panBy e permite usar a roda simultaneamente, nos três submodos; up, cancelamento, perda de captura e perda de foco encerram o deslocamento. Os controles não entram na captura do botão direito.

A navegação abandona somente o gesto incompleto. No trilho, restaura o checkpoint anterior ao gesto, incluindo capturas temporárias, preservando o percurso estável. Um segundo dedo suspende desenho até todos terminarem; o dedo restante não retoma o traçado. Definição de partida acontece na liberação limpa do primeiro toque, pois o primeiro dedo ainda pode virar uma pinça. O desenho volta em um novo gesto. Cliques do canvas são impedidos de acionar o clique nativo de seleção do mapa. Cleanup restaura exatamente os handlers encontrados, inclusive doubleClickZoom originalmente desabilitado.

Prova com Chrome/Puppeteer existentes, Leaflet e overlay reais, sem tiles ou rede externa: em Agrupar/Traçar/Navegar, entradas reais de roda e +/− alteraram getZoom; pinça via CDP aproximou o mapa; arraste direito alterou getCenter; roda durante direito pressionado mudou zoom; após soltar não houve deslocamento adicional. Callbacks de criação, partida, aplicação e seleção ficaram zerados durante navegação. Um laço interrompido por roda não confirmou grupo e um novo laço confirmou exatamente um. Um percurso previamente aplicado foi idêntico após roda, direito e pinça. A prova é do Chromium com toque emulado, não de aparelho físico.

O harness foi criado apenas para a prova e retirado da árvore; seus arquivos e runner ficam em `/tmp/bg100-harness.html`, `/tmp/bg100-harness.tsx` e `/tmp/bg100-browser.mjs`, com saída `/tmp/bg100-browser.log`. Comando executado: `node /tmp/bg100-browser.mjs` enquanto o harness temporário estava servido pelo Vite na porta 5180. Sem scripts, dependências ou arquivos de produto descartados permanecendo no diff. O servidor temporário foi encerrado. A saída capturada foi anexada aos critérios pelo Mentor.

### Armadilhas e aprendizados

- Só habilitar handlers não bastava: canvas e map-container eram irmãos, portanto os eventos não alcançavam o container nativo. O portal resolve a cadeia sem redispatch sintético ou API privada.
- Roda é invalidada imediatamente, antes do debounce do zoom Leaflet. Esperar apenas zoomstart permitiria concluir um grupo nesse intervalo.
- React stopPropagation no host do portal poderia chegar tarde aos listeners nativos do Leaflet. O isolamento de click/dblclick é feito no próprio canvas, com listeners removidos no cleanup.
- Auto-pan de borda continua funcionando; seu movimento interno é distinguido da navegação do usuário, e o stroke acompanha a translação do mapa. O ref do trilho acompanha a atualização durante auto-pan.
- O gate inicial dentro do sandbox bloqueou subprocessos; foi encerrado e repetido fora do isolamento. O vermelho funcional foi registrado antes do código; a regressão focada demonstrou 8 falhas no estado anterior. A evidência válida usa subprocessos habilitados. A suíte global reaproveita `ROUTING_LAB_PYTHON=/tmp/TASK-BG-098-python/bin/python`, com dependências Python já instaladas conforme o requirements existente.
- A primeira checagem de tipos encontrou uma incompatibilidade do spy com overload de Leaflet.on no teste. O fake passou a usar EventTarget para emitir eventos de câmera sem assertions de tipo artificiais. O lint apontou refs lidas no cleanup; o efeito passou a capturar as referências instaladas. Checagens finais verdes abaixo.

### Gates e revisão leve

- testes: APROVADO; comando `npm run test`; evidência `docs-mentor/.evidencias/logs/TASK-BG-100-testes-1793488569284.log`.
- tipos: APROVADO; comando `npm run typecheck`; evidência `docs-mentor/.evidencias/logs/TASK-BG-100-tipos-1793488473503.log`.
- lint: APROVADO; comando `npm run lint`; evidência `docs-mentor/.evidencias/logs/TASK-BG-100-lint-1793488505844.log`.
- build: APROVADO; comando `npm run build`; evidência `docs-mentor/.evidencias/logs/TASK-BG-100-build-1793488589291.log`.

Suíte final: 199 arquivos e 2377 testes aprovados, incluindo 33 casos do overlay. `git diff --check` sem problemas. Revisão leve registrada pelo Mentor sobre exatamente três arquivos, sem achados; não é REV independente. Nenhuma alteração de dependência, persistência, schema, solver, ranking, ordenação interna ou malha aplicada por agrupamento.

Varredura obrigatória: requisito contradito corrigido nesta tarefa; npm ci mantém 34 vulnerabilidades preexistentes (3 baixas, 25 moderadas, 6 altas), já reportadas anteriormente e fora do escopo de atualização. Não apareceu nova exposição de dado pessoal, problema de performance com impacto demonstrado ou gate vazio nesta inspeção localizada. Nenhuma tarefa adicional criada.

### Roteiro consultivo para o mantenedor

```bash
npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-100 run dev -- --host 0.0.0.0 --port 5180
```

No Meu roteiro por gestos, testar Agrupar e Traçar: aproximar/afastar com roda e +/−; segurar o direito e arrastar, inclusive usando roda durante o arraste; soltar e verificar que o mapa para de acompanhar. Criar um grupo antes e outro depois da navegação. Em celular, pinça antes de definir partida e durante um gesto, levantar um dedo e verificar que não nasce grupo/partida nem avança o trilho; terminar todos os toques e iniciar novo desenho. Conferir que o traçado já aplicado e os grupos existentes permanecem. No Navegar, seleção e arraste usuais continuam disponíveis. Samsung M35/aparelho físico ainda não testado nesta sessão.

Aguardando teste do mantenedor e autorização específica de fechamento. A tarefa continua aberta e o produto não foi commitado, integrado ou enviado.

### Validação humana recebida

O mantenedor respondeu “validado” após a entrega e o roteiro de teste de zoom e arraste direito. Aceite geral registrado pelo Mentor; não informou aparelho nem passos individuais, portanto não se atribui execução específica no Samsung M35. Gates e revisão permanecem os registrados, sem alteração do código após suas execuções. Validação concluída; autorização de fechamento, commit, integração e envio ainda pendente.

### Autorização de fechamento

Mantenedor respondeu “validado” à pergunta explícita que enumerou fechamento, commit, integração e envio da TASK-BG-100, além do plano e cadastro da tarefa seguinte. Autorizações registradas para esses atos; o fechamento da tarefa seguinte não está incluído.

```json mentor:memoria
{
  "resultado": "Zoom nativo por roda, controles e pinca durante Agrupar/Tracar e pan com botao direito, preservando grupos e percurso confirmado. Mantenedor validou a entrega; gates oficiais aprovados (199 arquivos, 2377 testes) e revisao leve sem achados.",
  "aprendizados": [
    "Canvas irmao do container Leaflet nao entrega eventos nativos; portal permite usar handlers existentes sem redispatch.",
    "Invalidar gesto na roda antes do debounce; pinca exige suspensao ate todos os ponteiros terminarem e rollback do gesto incompleto.",
    "Clique precisa ser isolado no canvas antes do listener nativo do mapa; cleanup restaura handlers conforme encontrados."
  ],
  "limites_conhecidos": [
    "Prova de toque no Chromium emulado; operador nao especificou aparelho na validacao geral.",
    "Cruzamentos, remocao de sequencia e aplicacao automatica do trilho permanecem em outras fatias."
  ]
}
```
