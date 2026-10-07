# TASK-BG-033 · Exibir a referência avaliada como tentativa no mapa, na tabela e no dossiê do laboratório

## Pedido

No primeiro uso real da TASK-BG-030 o mantenedor relatou: os pontos agrupados do JSON aparecem, mas sem malha; não dá para navegar entre as paradas, clicar e ter foco automático nem desagrupar; depois dos cálculos a referência não aparece na lista comparativa; os popups precisam ser os do laboratório, que tem popup em todas as linhas contínuas e tracejadas; o card da referência fica parado nos valores iniciais; e "Ordem Original de Importação" ainda aparece no catálogo.

Esclarecimentos e decisões do mantenedor (28/09):

- ao importar o JSON, o mapa mostra automaticamente o roteiro como ele é, com seus dados; depois dos cálculos, as receitas são observadas **uma de cada vez**; a referência **não fica fixa** no mapa;
- o visual dos pontos agrupados igual ao do app não é problema; as informações precisam ser as do laboratório;
- o card da referência mostra os dados avaliados com as variáveis ativas, que podem diferir do app;
- "Ordem Original de Importação" sai do catálogo de receitas;
- parâmetros do app carregados automaticamente do JSON; o laboratório não é limitado pelo app.

Esta fatia é a tela; o núcleo e o contrato são da TASK-BG-032 (dependência real de código). Oito dos arquivos abaixo foram alterados pela TASK-BG-030, que precisa estar commitada antes.

## Arquivos

Caminhos relativos a `__utilidades-back-office__/routing-lab/`.

1. `[MODIFY] browser/LaboratoryPage.tsx`
   - Importações (`:32`): trocar `buildReferencePresentation` por `isReferenceAttempt` e `mapAppRoutingConfigToAssumptions`.
   - Catálogo: tirar `imported-order-*` das seleções padrão (`:52-53`); constante `CATALOG_HIDDEN_RECIPE_IDS`; filtrar `allRecipes` (`:100-102`); limpar essas ids das seleções restauradas da sessão (`:104-116`).
   - Estado da referência: remover `reference`, `showReference` e `runPresentationRef` (`:62-64`); `referenceAttempt` vem do manifesto ou, sem manifesto, de `labRunner.referenceAttempt`.
   - `onRunCompleted` (`:153-165`) volta a chamar só `persistRun` (a referência vive no manifesto; fim do snapshot sobrescrito, REV-006-R02).
   - `loadGraphForScenario` (`:272-326`) devolve `ready`, `unavailable` ou `superseded` em vez de `null` para tudo, e guarda a promessa em andamento por cenário.
   - Importação (`:334-352`): `clearReference`; se o JSON tiver `sourceRoute.config`, aplicar o mapeamento na bancada com `setAssumptions`, persistindo como padrão, com aviso visível da origem de cada parâmetro.
   - Efeito de avaliação: pede `evaluateReference` quando há referência, sem manifesto e sem rodada em curso; reage a cenário ativo (inclui escopo), malha e status da malha, `assumptions` e `endpoints`, não à fórmula; avalia na hora de forma geodésica e reavalia quando a malha fica pronta.
   - Rodada (`:382-419`): enviar `reference: scenario.referenceRoute`; **se a malha estiver em carga, aguardar a mesma carga em vez de iniciar outra**; se não houver malha, a rodada segue marcada como sem malha viária; a guarda compara o cenário ativo capturado no início (inclui escopo).
   - Tentativas exibidas (`:491-512`): `displayedAttempts` inclui a referência avulsa quando nem o manifesto nem as tentativas recebidas trazem uma; `focusedAttempt` perde o ramo `showReference`; sem rodada, a rota exibida é a referência; depois da rodada, o foco padrão é a primeira candidata concluída e a referência é selecionável como as demais.
   - Mapa (`:920-970`): `attempts={displayedAttempts}`; as travas para definir o início passam a verificar "existe candidata?", para a referência avulsa não bloquear o clique no mapa.
   - Fórmula (`:1186-1195`): `reevaluateRun` sempre.
   - Histórico, pacote e reset (`:1203-1239`, `:452-483`, `:251-270`): remover `getScenario` e o snapshot; `clearReference`; a referência vem só do manifesto exibido (resolve REV-006-O05).
2. `[MODIFY] browser/LaboratoryPage.test.tsx`: trocar ids "imported-order" das sessões (`:300,388,449,566,701`) e atualizar o teste de START_RUN (`:697-729`).
3. `[MODIFY] browser/components/LaboratoryMap.tsx`
   - Remover o caminho paralelo: prop e import de `reference` (`:23,27`), estado de expansão da referência e `viewKey` dela (`:122-124`), ramo de referência de `:366-408` (fica só o modo bruto).
   - A referência passa pelo ramo de tentativas agrupadas (`:409-758`): âncora humana, desagrupar, circuitos a pé na malha, foco.
   - Cores (REV-006-O06): `typeColor` (`:77-82`) usa a chave da categoria (`ICON_KEYS`), não o texto; paleta `roteiroColorForLocationType` (`src/utils/markers/markerColors.ts:66-70`), a mesma dos pinos brutos, com `numberInk` para contraste; legenda (`:1330-1334`) com as mesmas cores.
   - Clique em parada de um membro (`:749-754`) foca quando não há como definir início.
   - Pernas de veículo (`:981-1064`): popups de/para, distância, tempo, vias e evidência nas linhas contínuas e tracejadas; referência em roxo no modo "todas as rotas".
   - Popup da parada (`:497,525,567`): para a referência, o raio da parada humana em vez do raio da bancada.
   - Chip (`:1311-1317`): nome do roteiro e se a avaliação foi na malha ou geodésica.
4. `[MODIFY] browser/components/LaboratoryMap.test.tsx`
5. `[MODIFY] browser/components/ComparisonTable.tsx`
   - Cards novos da referência (substituem `:18,27-29,32-65`): valores avaliados e score da fórmula ativa; fonte (malha com N de M trechos comprovados, ou geodésica); cobertura e diagnósticos; parâmetros aplicados com origem e `autoRadiusMeters` como não mapeado; perfil original do JSON como informação (ressalva: arquivos antigos não provam os tempos ativos, TASK-BG-031); início humano não aplicado e trecho `humanStartLeg`; causas das diferenças para o app escritas no card.
   - Base dos deltas (`:96,114-117`): a referência comparável é a base padrão; `imported-order-individual` fica só como reserva de rodadas antigas.
   - Deltas (`:526-541`): `canCompareWithReference` quando um dos lados for a referência.
   - Status da linha (`:590-592`): "Fora do ranking · referência avaliada".
   - Estado vazio (`:134-144`): só com a referência, a tabela mostra ela; texto de `:217` atualizado.
6. `[MODIFY] browser/components/ComparisonTable.test.tsx` (o teste de `:297` segue válido pela reserva).
7. `[MODIFY] core/exportReport.ts`: remover `ReferencePresentation` (`:13,18`), acabando com a dependência de `core` em `browser`; seção "Referência humana avaliada" (proveniência, parâmetros e origem, perfil original em bloco indentado, métricas, score, lacunas de evidência, início humano); referência fora da tabela ranqueada, da lista de inelegíveis (`:123-125`) e do trade-off, com linha "Delta vs referência"; rodada sem malha identificada; texto de `:84`.
8. `[MODIFY] core/exportReport.test.ts`
9. `[MODIFY] browser/referencePresentation.ts`: remover `buildReferencePresentation`, `referencePresentationModels`, `referencePresentationPaths` e `ReferencePresentation`; manter `deliveryPointForPresentation` e `rawPresentationModels` (classificação por pacote da TASK-BG-030).
10. `[MODIFY] browser/referencePresentation.test.ts`
11. `[NEW] browser/__fixtures__/referenceAttempt.ts`: fixture compartilhada sem `.test` no nome (quatro usuários; `fatias/contratos.md:76`): referência com uma parada de 2 membros e uma de 1, âncoras deslocadas dos pinos, pernas na malha e uma em fallback, `walkSegments` com geometria de calçada, variante parcial e candidatas individual e agrupada da mesma coorte.

## Ordem Original de Importação

Oculta do catálogo e das seleções padrão; o código fica. Consumidores conferidos: `node/run.ts:94`, `node/run.test.ts`, `core/runner.test.ts`, `core/registry.test.ts`, `RecipeCatalog.test.tsx`, `workerProtocol.test.ts`, `importExport.test.ts`, `core/categorization.ts:19`, `recipeHelp.ts`. Apagar quebraria cerca de 8 arquivos de teste e sumiria em silêncio com variantes personalizadas cujo `templateId` é uma dessas receitas (`browser/lab.worker.ts:84-90` ignora base inexistente, contra `fatias/contratos.md:42`). Rodadas antigas continuam abrindo, porque tentativas são dados.

## Decisão do mantenedor: início do roteiro

A referência é avaliada com os extremos da bancada, os mesmos das receitas (TASK-BG-032). O JSON traz o início que o mantenedor configurou no app. Opções apresentadas:

- **(b)** extremos da bancada livres, como hoje; o início humano só como informação, com o trecho início→P1.
- **(c)** ao importar o JSON, a bancada passa a usar o início do roteiro como início de **todos** (referência e receitas), com aviso e botão para liberar.

Recomendação da IA: (c). Decisão do mantenedor em 28/09: **manter o card "2. Extremos e Políticas de Início/Fim" como está**, que já permite escolher o início (inclusive "Usar partida original"); ele escolhe na hora. Um "c" isolado numa mensagem anterior tinha sido lido pela IA como opção (c) e foi corrigido pelo mantenedor. Portanto: início livre por padrão ao importar, como decidido na BG-029/BG-030; a escolha feita no card vale para a referência e para as receitas, e a referência é reavaliada com ela (critério 13).

## Esclarecimento do mantenedor: barra de navegação

No teste de 28/09 o mantenedor apontou que a barra de navegação "falta na referência inicial, só aparece após os cálculos". Hoje a seção de explicabilidade e a navegação por trechos e passos só existem para tentativa concluída em foco (`browser/LaboratoryPage.tsx:1134`), e a referência provisória não é tentativa. Com a referência avaliada como tentativa desde a importação, ela precisa ter barra de navegação, sequência completa e foco por parada **antes de qualquer cálculo** (critério 2). No mesmo teste: popup do grupo com dado de um só endereço, sem malha e sem aviso de carga perto do mapa, e "Ordem Original" no catálogo; todos cobertos por esta tarefa, e o aviso de carga da malha junto ao mapa foi acrescentado ao critério 9.

## Critérios, riscos e mérito

Os 13 critérios com o teste de cada um, os riscos, a proporcionalidade, as alternativas e o estado da arte estão no JSON da tarefa.

## O que não fazer

- Não manter dois caminhos de desenho da referência; não recalcular métricas da referência na tela.
- Não dar rank ou troféu à referência, nem colocá-la no trade-off; não sobrepô-la de forma fixa às outras rotas.
- Não apagar o código das receitas "Ordem Original".
- Não aplicar parâmetros do JSON a pacotes ou rodadas reabertas.
- Não mexer em `browser/storage.ts`, em `ExperimentHistoryModal` nem em `src/`.

## Portão 1

Plano detalhado aprovado pelo mantenedor em 28/09 ("2- aprovado"), com os acréscimos declarados: estado da malha junto ao mapa, barra de navegação na referência antes dos cálculos e o card de extremos mantido como único controle do início. Execução depois da TASK-BG-032. Fechamento, commit e push dependem dos portões próprios.

## Validação

Obrigatória, por ser tela. Antes de liberar, smoke da IA no modo que o mantenedor usa: agrupado, malha pronta, tempo balanceado, roteiro HWGA-Lagoa. O roteiro humano está no JSON da tarefa (`meio_de_validacao.roteiro`).

## Interrupção solicitada pelo mantenedor (28/09)

Sessão encerrada a pedido, por limite de tokens, para continuar em outra IA. Testes da fatia escritos e vermelho registrado pelo CLI (`TASK-BG-033-testes-1790639925525.log`, 15 falhas nos testes novos); implementação não iniciada. Ponto de retomada, contratos exatos esperados pelos testes e próximos passos em `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/retomada-bg033.md`. A tarefa segue em execução no CLI, sem fechamento, commit ou push.


## Retomada e implementação (28/09)

Implementação nos 11 arquivos aprovados, sem novas fatias: referência pelo avaliador da BG-032 e pelo caminho comum de tentativas; desenho paralelo e estimativas de apresentação removidos. Receitas recebem cenário projetado e referência separada.

A carga da malha mantém uma promessa por cenário. Executar enquanto ela está pendente aguarda essa promessa, e uma troca de universo/recorte invalida a execução antiga. As opções do hook foram estabilizadas com `useMemo`: sem isso, a função de avaliação mudaria a cada render e poderia reiniciar o worker em cascata. Fórmula sem mudança de premissas apenas reescora pelo hook.

Correções nos testes herdados: strings de `join` quebradas, armazenamento local falso para o `localStorage` incompleto do Node e tempos da candidata de fixture reconciliados. A asserção da malha passou a aceitar o aviso nos controles e junto ao mapa, conforme o requisito. Suíte focada anterior: 84 testes.

## Desfecho e Validação Real

### Resultado dos refinamentos após a validação do mantenedor

Os dois ajustes foram implementados nos mesmos arquivos da BG-033. O novo vermelho foi registrado pelo CLI antes da alteração de produto: `TASK-BG-033-testes-1790643919578.log`, com 3 falhas dos requisitos novos e 1.508 testes verdes. Após implementar, a suíte focada dos dois componentes passou com 59 testes. A bateria integral também passou: 140 arquivos e **1.511 testes**, tipos, lint e build. Logs atuais: `docs-mentor/.evidencias/logs/TASK-BG-033-tipos-1790644042777.log`, `docs-mentor/.evidencias/logs/TASK-BG-033-lint-1790644073551.log`, `docs-mentor/.evidencias/logs/TASK-BG-033-testes-1790644290762.log` e `docs-mentor/.evidencias/logs/TASK-BG-033-build-1790644318653.log`. Os 13 critérios foram atualizados pelo CLI e `mentor verificar` e `git diff --check` passaram.

No navegador real, reimportei `2026-09-25-9D6V-IPANEMA.json`: a partida original (-22.98233, -43.20693) já ficou selecionada no card 2 e visível no mapa antes de executar receitas. A sequência passou a incluir o veículo como primeiro item e a navegação mostrou o trecho inicial de 302 m entre a base e a primeira parada, além das 13 paradas humanas. Nenhuma receita foi executada nesse smoke.

Importei em seguida o XLSX bruto da mesma rota: 65 círculos, miolo sem texto ou números, sem SVG do app normal, classificados em 31 comerciais, 21 residenciais e 13 indefinidos. As cores observadas foram azul `#00A8E8`, verde `#00C86E` e cinza `#B4BAC4`. A referência avaliada desapareceu da comparação. O popup do primeiro círculo mostrou endereço, 1 pacote e categoria Comercial. A possibilidade de liberar a partida e a importação de JSON sem partida após outro com partida passaram nos testes automatizados; não foram repetidas manualmente nesse smoke.

Armadilha de ambiente: a aba anterior mantinha o código carregado apesar de o servidor da porta 5174 ter encerrado. Foi necessário iniciar o Vite em modo `laboratory` e recarregar a página; modo normal redireciona `/laboratorio` ao início. Na nova versão, reabrir a sessão manteve os extremos salvos; só uma nova importação adotou a partida do JSON, como previsto. O servidor de teste foi deixado na porta 5174.

O mantenedor confirmou inicialmente a versão anterior como funcionando e, após os dois refinamentos, registrou a validação final e autorizou fechamento e commit, conforme a seção abaixo.

### Comportamento observado no smoke anterior

No smoke anterior, o JSON HWGA-Lagoa abriu com 59 endereços, 33 paradas, malha OSM com 4.191 nós, cards, sequência e navegação disponíveis antes de executar receitas. O catálogo tinha 11 receitas, sem Ordens Originais. Com início livre: 11,13 km de veículo, 2,98 km a pé e 3h26min. Escolhendo a partida original e executando as duas receitas agrupadas padrão em Tempo Balanceado: referência com 13,60 km, 3h32min, prova de rede em 32/33 trechos veiculares e 92/92 segmentos pedestres. A tabela mostrou BASELINE, badge Ref, fora do ranking; deltas das candidatas de +30,2% e +25,5%. "Ver no mapa" voltou à referência. O popup da primeira parada mostrou raio humano de 30 m e decomposição dos tempos.

Foco/desagrupar não foi confirmado nesse smoke: o ponteiro da automação não produziu expansão confiável. Os testes cobrem esse caminho; a confirmação humana posterior não enumerou gestos individuais.

### Armadilhas e limites

- Controles do navegador responderam por teclado quando cliques não abriram diálogo/modal; isso exigiu distinguir limitação da automação de defeito do app.
- A malha pronta não implica todos os trechos comprovados. O card mostra a proporção e o dossiê lista lacunas, evitando confundir provedor viário com cobertura integral.
- Os números do laboratório podem diferir do app devido aos extremos escolhidos, tempo de parada, acesso, fallback e unidades de atendimento. As assimetrias A4/A5 já registradas na BG-032 continuam fora desta fatia.
- Trocar apenas pesos não reconstrói rotas nem métricas físicas. Parâmetros operacionais ou extremos novos exigem nova avaliação avulsa.
- A referência de rodadas reabertas vem do manifesto exibido; não é recuperada do cenário corrente por associação de arquivo.

### Gates e situação

Antes dos refinamentos, os quatro gates passaram com 1.509 testes; depois, passaram com 1.511 (evidências atuais acima e no JSON). O cache não calculou o fingerprint: os comandos rodaram integralmente. REV permanece desligada por decisão do mantenedor.

### Validação final do mantenedor e Portão 2

Após receber os dois refinamentos, o mantenedor confirmou: "validado. pode finalizar e commitar". É o aceite humano e a autorização do Portão 2; ele não enumerou passos individuais adicionais. Comportamentos e bordas observados constam nos smokes e testes acima. Os 13 critérios foram evidenciados; tipos, lint, 1.511 testes e build passaram, sem mudança posterior de código. Nenhum novo achado fora do escopo nesta etapa; A4/A5 seguem no histórico da BG-032. Fechamento e commit local autorizados; push não autorizado nesta mensagem.

### Roteiro prático para o mantenedor

1. Reimporte o JSON e, antes de executar receitas, confira grupos, cards, navegação por trechos e sequência. Aguarde a malha indicada junto do mapa.
2. Clique e dê duplo-clique em uma parada agrupada: confira foco, endereços individuais, recolhimento e popups das linhas de veículo e caminhada.
3. Na nova importação de JSON com partida, confira o veículo e o trecho inicial já presentes; libere ou altere no card 2 se desejar. Depois, execute em modo agrupado com Tempo Balanceado. Alterne candidatas e referência: uma rota por vez, referência sem troféu, deltas disponíveis apenas em protocolos/coberturas comparáveis.
4. Reabra a rodada pelo histórico e baixe o dossiê. Importe depois um romaneio bruto: pontos sem grupos/numeração, com as três categorias, sem referência humana na comparação.


## Refinamentos autorizados após validação do mantenedor (28/09)

O mantenedor confirmou "funcionando" e pediu dois ajustes na própria BG-033. Este pedido substitui a decisão anterior de início livre na importação, preservada acima como histórico do plano aprovado.

1. Em `browser/LaboratoryPage.tsx`, `handleSelectScenario` passa a adotar `referenceRoute.startEndpoint` já validado pelo importador quando o cenário é um JSON configurado. Sem partida, usa início livre; o término continua livre. O card 2 continua editável e os extremos ativos valem igualmente para referência e receitas, sem enviar grupos/ordem humanos ao cenário executável. Sessões salvas, pacotes e rodadas reabertas mantêm seus extremos próprios.
2. Em `browser/components/LaboratoryMap.tsx`, o ramo bruto passa a desenhar `L.divIcon` com círculo de 22 px, borda branca, sombra e cor por categoria, no padrão dos pinos individuais do laboratório. O miolo fica vazio, sem numeração e sem SVG do app normal. `rawPresentationModels` continua fornecendo posição e tooltip/popup escapado com endereço, pacotes e categoria; `deliveryColor` usa a mesma classificação canônica e as três cores da legenda. Não há grupos nem linhas de referência no romaneio bruto.
3. Nos testes dos dois componentes, verificar a partida automática e seu compartilhamento com `START_RUN`, a possibilidade de liberar o início no card 2, o JSON sem partida importado depois de outro com partida e os três círculos sem texto/SVG, com popups e sem polilinhas no bruto. Os critérios 5 e 13 do JSON foram atualizados conforme o pedido. Não há novos arquivos de produto, dependências ou fatias.

### Estados e verificação dos refinamentos

A partida automática já está selecionada durante a carga da malha e aparece junto dos pontos; a avaliação segue exibindo seu estado de carga/erro atual. Sem partida o seletor fica livre. Uma importação inválida preserva o cenário atual. Com bruto válido, os círculos aparecem com popups; sem entregas não há pinos. Uma escolha posterior no card 2 prevalece até a próxima importação e não é sobrescrita por renderizações ou pela reabertura da sessão.

Validação manual recebida: o mantenedor viu a referência configurada, os cards e a navegação funcionando; observou a falta da partida inicial automática e solicitou a troca visual dos pinos brutos. Os dois refinamentos foram implementados e passaram no smoke da IA e nos gates descritos em `Desfecho e Validação Real`; receberam confirmação final do mantenedor, registrada abaixo.
