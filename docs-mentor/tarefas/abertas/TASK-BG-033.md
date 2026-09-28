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
