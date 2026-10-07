# Retomada da BG-033 — registro histórico consumido

**Retomada concluída tecnicamente em 28/09:** implementação feita, quatro gates aprovados (1.511 testes, após os dois refinamentos pedidos pelo mantenedor), 13 critérios evidenciados e smoke real com o JSON Lagoa e, depois, com JSON e bruto de Ipanema: partida importada automática e círculos brutos do laboratório sem números, com três cores e popups. A decisão histórica de início livre foi substituída pelo pedido mais recente de partida automática quando existir. O mantenedor confirmou "validado. pode finalizar e commitar": validação humana aceita e fechamento/commit local autorizados. Push não autorizado nesta etapa. O desfecho e os limites observados estão na seção `Desfecho e Validação Real` de a narrativa da TASK-BG-033 (aberta até o fechamento pelo CLI; depois em `docs-mentor/tarefas/concluidas/`). As instruções abaixo descrevem o estado anterior à implementação.

Sessão encerrada em 28/09/26 para continuar em outra IA. Ler `.mentor/nucleo.md` primeiro. Não carregar narrativas concluídas `--estudo-humano.md`; usar JSON/histórico CLI.

## Estado do repositório

- Commits em `main`, **sem push** (push não autorizado): `56f835b` TASK-BG-030 (bruto em paridade com o app, escape HTML, referência provisória), `c23cbf5` correção do Mentor (`task iniciar` não apaga mais plano aprovado), `344ff5e` TASK-BG-032 (referência avaliada pelo motor: `core/referenceEvaluation.ts`, runner, Worker `EVALUATE_REFERENCE`, hook com `referenceAttempt`/`evaluateReference`/`clearReference`, velocidades da bancada nos provedores, pacote agrupado reimportável, reavaliação num só caminho).
- Revisão incremental (REV) **desligada** no projeto por decisão do mantenedor (`docs-mentor/contexto.json`, `auditoria.revisao_incremental_ativa: false`). Não rodar REV.
- Autorização do mantenedor em 28/09: "pode commitar tudo cada um com seu commit, sem pushs". Mesmo assim, a BG-033 exige validação humana antes do fechamento; pedir Portão 2 depois dela.

## TASK-BG-033 — em execução, implementação NÃO iniciada

- Plano aprovado (Portão 1) no JSON e na narrativa `docs-mentor/tarefas/abertas/TASK-BG-033.md` (11 arquivos, 13 critérios). Decisões: início livre por padrão, escolhido no card "2. Extremos e Políticas de Início/Fim" (inclui "Usar partida original"), e vale para referência e receitas; "Ordem Original de Importação" oculta do catálogo (código mantido); parâmetros do app carregados do JSON e persistidos na bancada com aviso; referência abre sozinha no mapa ao importar e, depois da rodada, é um item entre as receitas, visto um de cada vez, sem ficar fixa; barra de navegação (trechos, passos, sequência) já na referência inicial.
- **Testes escritos e vermelho registrado pelo CLI** (`--esperando-vermelho`): `docs-mentor/.evidencias/logs/TASK-BG-033-testes-1790639925525.log`, 15 falhas em 5 arquivos, 1.463 antigos verdes. Não reescrever os testes para caber na implementação sem motivo; implementar contra eles.
- Arquivos de teste já alterados (não commitados): `browser/LaboratoryPage.test.tsx`, `browser/components/LaboratoryMap.test.tsx`, `browser/components/ComparisonTable.test.tsx`, `core/exportReport.test.ts`, `browser/referencePresentation.test.ts`, e a fixture nova `browser/__fixtures__/referenceAttempt.ts` (gera a referência pelo avaliador real, sem malha).

## O que a implementação precisa satisfazer (textos exatos vêm dos testes)

Caminhos relativos a `__utilidades-back-office__/routing-lab/`.

**`browser/LaboratoryPage.tsx`**
- Remover `buildReferencePresentation`, `reference`, `showReference`, `runPresentationRef`, `saveScenario`/`getScenario` do fluxo (snapshot); `onRunCompleted` só `persistRun`.
- Referência exibida: do manifesto quando há manifesto (`isReferenceAttempt`); sem manifesto, `labRunner.referenceAttempt`. `displayedAttempts` inclui a avulsa só sem manifesto. `focusedAttempt` perde o ramo `showReference`.
- Efeito que chama `labRunner.evaluateReference({ scenario: projectExecutableScenario(scenario), reference: baseScenario.referenceRoute, roadGraphFingerprint, roadGraph, formula, endpoints, assumptions, groupingConfig })` quando há `referenceRoute`, sem manifesto e sem rodada; depender da função `evaluateReference` (não do objeto `labRunner`), de cenário, malha/status, `assumptions`, `endpoints`; não da fórmula.
- `handleSelectScenario`: `labRunner.clearReference()`; se `newScen.referenceRoute?.sourceRoute?.config`, aplicar `mapAppRoutingConfigToAssumptions(config, assumptions).assumptions` com `setAssumptions` + `saveLabAssumptions`, e mostrar o aviso contendo "Parâmetros do app carregados do JSON". Também `clearReference` em reset e importação de pacote.
- Catálogo: `CATALOG_HIDDEN_RECIPE_IDS = imported-order-individual, imported-order-grouped`; tirar das seleções padrão, filtrar `allRecipes` e `executableRecipeIds` (sessão antiga com essas ids executa só as demais).
- `handleStartRun`: enviar `reference: baseScenario.referenceRoute`; se a malha estiver carregando, **aguardar a mesma promessa** (guardar a promessa em andamento por cenário em `loadGraphForScenario`) em vez de iniciar outro download; se o cenário ativo (inclui escopo) mudou durante a espera, não rodar.
- Mapa: `attempts={displayedAttempts}`, sem prop `reference`; passar `graphStatusText={roadGraphInfo}`; travas de início verificam "existe candidata?" (com só a referência, clique no mapa define o início).
- Fórmula: `labRunner.reevaluateRun(newFormula)` sempre, mesmo sem manifesto.
- ComparisonTable sem as props `reference`/`referenceSelected`/`onToggleReference`; dossiê sem `reference`.

**`browser/components/LaboratoryMap.tsx`**
- Remover prop `reference`, `expandedReferenceStopId` e o ramo paralelo (manter só o modo bruto de pontos livres).
- Cor por categoria (chave, não texto) com `roteiroColorForLocationType` de `src/utils/markers/markerColors.ts`: preenchimento `bottom` (comercial `#00A8E8`, residencial `#00C86E`, indefinido `#B4BAC4`), número em `numberInk` quando houver (`#2A2F38` no indefinido). Legenda com swatches `data-category` (commercial/residential/indefinite) e `data-color`.
- Popup em cada perna de veículo (contínua e tracejada) com "Trecho i/N" e "Distância de veículo"; referência em roxo no modo todas as rotas.
- Popup da parada da referência: "Raio da parada no roteiro humano: <strong>45 m</strong>" (de `referenceProvenance.stopRadiusMeters`), sem "Raio de agrupamento configurado".
- Chip: "Minha rota · referência humana" e "avaliação geodésica (sem malha)" ou "avaliada na malha viária"; mostrar `graphStatusText`.

**`browser/components/ComparisonTable.tsx`**
- Cards novos em `<section aria-label="Referência humana avaliada">`: heading com o nome do roteiro; fonte ("Avaliação geodésica…" ou na malha com N de M trechos); valores avaliados e score; parâmetros com origem (inclui "Velocidade a pé"); "Perfil exportado pelo app" com a ressalva de arquivos antigos; "Roteiro parcial" quando incompleta; botão "Ver no mapa" → `onSelectAttempt(reference.attemptId)`.
- Base padrão dos deltas = referência (fallback `imported-order-individual`); deltas com `canCompareWithReference` quando um lado é a referência; status da linha "Fora do ranking · referência avaliada"; aviso "Rodada sem malha viária" quando houver perna com `providerId: "synthetic-road"`; texto "Referências são apenas visuais" atualizado.

**`core/exportReport.ts`**: sem `ReferencePresentation`; seção "## Referência humana avaliada" (nome, "Avaliação geodésica"/malha, "Perfil exportado pelo app", `sourceRoute` em bloco indentado, métricas, score, lacunas), linha "Delta vs referência", "Rodada sem malha viária"; a referência avaliada fora da lista de inelegíveis ("Referência humana apenas visual" só para referência legada).

**`browser/referencePresentation.ts`**: exportar só `deliveryPointForPresentation` e `rawPresentationModels`.

## Depois da implementação

1. `node mentor.mjs task gates TASK-BG-033`; evidenciar os 13 critérios com `task criterio`. Qualquer mudança em `docs-mentor/tetos.json`, `contexto.json` ou `melhorias-do-pacote.md` depois do gate de testes invalida a evidência: rodar o gate de testes por último.
2. Smoke no navegador **no modo do mantenedor**: servidor "lab" de `.claude/launch.json` (`npx vite --mode laboratory --port 5174`), rota `/laboratorio`, JSON `__utilidades-back-office__/romaneios/2/2025-12-15-HWGA-LAGOA.json`, esperar "Malha OSM pronta", modo agrupado, fórmula Tempo Balanceado; conferir referência com malha, popups, navegação antes de calcular; rodar, alternar referência/receitas; comparar números com o app (card do app: 13,1 km, 3,6 km a pé, ~2h19; lembrar custo de parada da bancada e assimetrias A4/A5 registradas na BG-032).
3. `## Desfecho e Validação Real` na narrativa; exceção de teto se passar de 20 mil caracteres (como BG-032); pedir validação humana com roteiro e depois Portão 2.

## Pendências fora da BG-033

- TASK-BG-031 (app normal: JSON leva os tempos da engrenagem ⚙️) na reserva, com plano; Portão 1 ainda não aprovado explicitamente.
- A4 (acesso: receitas estacionam no pino) e A5 (unidades de atendimento sem `deliveryUnitKey`) registradas na BG-032 como tarefa própria futura.
- Achado classe 4: cache da malha OSM gravado no banco do produto (`eu-roteirizo-routing`), registrado na BG-030.
