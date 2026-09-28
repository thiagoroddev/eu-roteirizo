# TASK-BG-032 · Avaliar o roteiro humano importado como tentativa de referência pelo motor do laboratório

## Pedido e decisão que originam a fatia

O mantenedor precisa do JSON exportado pelo app normal **só para comparar** o resultado das receitas com o roteiro dele. No primeiro uso real da TASK-BG-030 (JSON `romaneios/2/2025-12-15-HWGA-LAGOA.json`, modo agrupado, fórmula de tempo balanceado, malha carregada), a referência desenhada à parte ficou sem malha, sem as interações do laboratório, fora da tabela e com números em linha reta incomparáveis.

Em 28/09 a IA propôs, e o mantenedor aprovou (opção 1), reavaliar a referência com o **mesmo motor** das receitas: mesma malha, mesmos tempos e velocidades, fórmula ativa. O isolamento necessário é só não ser **entrada** das receitas. Decisões do mantenedor que esta fatia sustenta:

- o card da referência mostra os valores avaliados com as variáveis ativas, que podem diferir do app;
- os parâmetros do app são carregados automaticamente do JSON; "o laboratório não pode ser limitado pelo app";
- ao importar o JSON o mapa mostra o roteiro como ele é; depois dos cálculos o usuário observa as receitas uma de cada vez; a referência não fica fixa no mapa (a tela é da TASK-BG-033).

Divisão aprovada: TASK-BG-030 fecha com o bruto em paridade; esta fatia entrega o núcleo e o contrato; a TASK-BG-033 entrega a tela.

## Fatos confirmados no código

Caminhos relativos a `__utilidades-back-office__/routing-lab/`.

- `core/stopAdapter.ts`: `:76-84` troca a âncora de parada com um só membro pela `roadProjection`; `:62-67` e `:91-97` lançam erro para entrega ausente, duplicada ou sem parada; `reconstructGroupedSolution` (`:121-153`) só valida a sequência e chama `evaluateGroupedSolution` (`:152`).
- `core/runner.ts`: barreira `projectExecutableScenario` em `:62`; `fixedStops` em `:75`; contexto de comparação em `:76-110` (partição fixa em `:109`); papel `candidate` fixo em `:264`; `reEvaluateRunManifest` em `:539-567`.
- `core/eligibility.ts`: coorte inclui a partição fixa (`:36`); referência inelegível (`:53-54`); limites da rodada entram também na elegibilidade permissiva usada por `canCompareMetrics` (`:132-164`, `:274-276`); perfil estrito em `:168-189`.
- `core/categorization.ts`: categoria `reference` em `:16`; classificação legada pelos ids "imported-order" em `:19`.
- `browser/scenarioImport.ts`: paradas humanas em `:420-444`; membros `unresolved_*` em `:430`; duplicata vira só diagnóstico em `:432`; início vira `externalCoordinate` em `:447-449`; config normalizada em `:472`; extremos livres e `stops` indefinido em `:496-498`.

### Achados do planejamento

- **A1. As velocidades da bancada não chegam aos provedores.** `browser/lab.worker.ts:133-138` cria `LocalRoadProvider`, `SyntheticRoadProvider` e o provedor a pé sem velocidade: 25 km/h e 1,0 m/s fixos (`providers/localRoadProvider.ts:49`, `providers/syntheticRoadProvider.ts:30`, `providers/localWalkingProvider.ts:48`). `vehicleSpeedKmH` só entra na impressão digital do protocolo e no dossiê, que mostra o configurado e não o efetivo. Sem corrigir, mapear a velocidade do JSON não teria efeito.
- **A2. Importar pacote de experimento com tentativa agrupada falha hoje.** `browser/importExport.ts:102-111` compara a sequência de paradas com `scenario.stops`, que não existe no cenário projetado, e lança erro por `seq.length !== deliveries.length`. A referência no manifesto faria acontecer sempre que houver JSON.
- **A3. A reavaliação por fórmula tem dois caminhos.** Com o Worker encerrado ao fim da rodada (`browser/hooks/useLabRunner.ts:139`), `reevaluateRun` cai em `reevaluateManifestWithFormula` (`:327-332` → `formulas/evaluate.ts:118-136`), que não atualiza impressão digital da fórmula, elegibilidade nem vencedores; `reEvaluateRunManifest` atualiza tudo.
- **A4. Acesso modelado de forma diferente.** Nas receitas a âncora é o próprio pino (`scenarioImport.ts:219-220`, `grouping/preRouting.ts:432`) e o veículo não paga o encaixe na rua (`providers/localRoadProvider.ts:149-151`). A referência estaciona na rua (no HWGA, âncoras a 0,1–36 m do primeiro membro) e paga a ida e volta a pé. Favorece levemente as receitas; registrado, não corrigido aqui.
- **A5. Atendimento diverge do app com os mesmos parâmetros.** `app_profile` depende de `deliveryUnitKey` (`core/evaluateGrouped.ts:66-76`), que a importação nunca preenche; o app separa unidades por complemento (`src/utils/routing/estimates.ts:47-62`). Afeta referência e receitas igualmente.
- **A6. O JSON não prova os tempos ativos do app** (preferência global sobreposta só na tela). Tratado na TASK-BG-031; aqui o rótulo é "perfil exportado".
- **A7. Estrutura do HWGA:** 33 paradas, 59 endereços, 77 pacotes; nenhum membro desconhecido, duplicado ou não planejado; tem início (216 m a 1,8 km dos pontos); config igual aos padrões do app; 31 das 33 âncoras com `vehicleStopIsDefault`. Há malha OSM congelada de 09/09 cobrindo o arquivo em `auto-roteirizacao/.cache` (ignorada pelo git; `loadSnapshots` recusaria por mudança do corpus, então ler os arquivos direto).
- **A8. Hipótese não observada:** o app encaixa a âncora padrão em via nomeada (`src/utils/routing/vehicleStop.ts:62-72`); o `LocalRoadProvider` encaixa na aresta mais próxima de qualquer classe, inclusive `service`. Na reprodução com malha pronta não houve perna sem prova; fica como hipótese para o diagnóstico.

### Reprodução da IA antes do plano

Mesmo JSON, modo agrupado, tempo balanceado, malha pronta (4.191 nós): as 6 receitas agrupadas saíram **elegíveis**, 0 pernas e 0 trechos a pé sem prova, 15 paradas e 6,49 km a pé como no relatório do mantenedor, ordem original 16,63 km contra 17,82 km no relatório. A rodada do mantenedor, com todas as pernas estimadas, rodou **sem malha**; o perfil estrito desclassificar pernas sintéticas é o comportamento projetado. A causa provável (Executar durante a carga dispara outro download) é tratada na TASK-BG-033.

## Decisões de desenho

- **Não mexer no `stopAdapter`.** A referência chama `evaluateGroupedSolution` diretamente: é o mesmo avaliador das receitas, não troca âncora e registra entrega ausente em `validityErrors` (`core/evaluateGrouped.ts:121-128`) em vez de lançar. Cumpre "âncora humana preservada no modo de referência" (`fatias/contratos.md:66`) sem modo novo num módulo usado por todas as receitas.
- **Coorte.** `fixedPartitionFingerprint` descreve a partição de entrada imposta às receitas, não a solução de cada tentativa. A referência herda o `comparisonContext` da rodada sem alteração; a assinatura da partição humana vai para a proveniência. `core/eligibility.ts` não muda.
- **Deltas.** `canCompareWithReference` exige mesma coorte, referência completa e válida, métricas finitas e reconciliadas; limites opcionais de agrupamento viram diagnóstico, não bloqueio (sem isso a referência perderia os deltas por `eligibility.ts:132-164`).
- **Cobertura.** Parcial ou com `unresolved_*`: tentativa `incomplete` com diagnóstico, sem deltas contra o universo (`fatias/contratos.md:34`); `reference_subset` continua escolha explícita do usuário (a BG-030 vetou recorte automático). Duplicata: mantém a primeira ocorrência e marca `invalid`. Nenhuma parada resolvível: `incompatible`. Início ou fim `fixedDelivery` fora do roteiro humano: `incompatible`, sem a exceção de `core/endpoints.ts:133-136,162-165`.
- **Extremos.** A referência é avaliada com os extremos da bancada, os mesmos das receitas, para ficar na mesma coorte. O início humano vai para a proveniência (`humanStart`, `humanStartLeg`). Se o mantenedor decidir aplicar o início do JSON à bancada na importação, isso é feito pela tela (TASK-BG-033) e vale para todos; esta fatia não muda.
- **`autoRadiusMeters`** não é mapeado: no app é o raio inicial sugerido ao criar uma parada à mão; nas receitas o raio é limite do agrupamento automático. Aparece em `unmapped`; a opção `applyAutoRadius` existe desligada e só devolve sugestão.

## Contrato com a TASK-BG-033

A fatia 2 é dona do contrato; a fatia 3 consome.

1. `core/referenceEvaluation.ts` exporta `ReferenceProvenance`, `ReferenceRunAttempt = LabRunAttempt & { comparisonRole: "reference"; executionMode: "grouped"; referenceProvenance }`, `isReferenceAttempt`, `mapAppRoutingConfigToAssumptions(config, bench)`, `describeParameterSources(appConfig, assumptions)` e `canCompareWithReference(a, b)`.
2. Manifesto: no máximo uma tentativa com `comparisonRole: "reference"` e `recipeId: "human-reference"`, depois das receitas, com o mesmo `comparisonContext`, `routeSequence` com os ids das paradas humanas, `stops` com as âncoras humanas, `legs` e `stopMetrics` como qualquer agrupada, sem `recipeSnapshot` nem `decisionTrace`, nunca vencedora.
3. `StartRunPayload.reference?: ExportedRouteReference`, separada do cenário projetado.
4. Worker: pedido `EVALUATE_REFERENCE { requestId, scenario (projetado), reference, roadGraphFingerprint, roadGraph?, formula, endpoints, assumptions, groupingConfig? }`; respostas `REFERENCE_EVALUATED { requestId, attempt }` ou `REFERENCE_FAILED { requestId, error }`.
5. Hook `useLabRunner`: `referenceAttempt`, `referenceStatus` (`idle | evaluating | ready | failed`), `referenceError`, `evaluateReference(payload sem requestId)`, `clearReference()`; `reevaluateRun(formula)` cobre manifesto e referência avulsa.
6. Regras: a referência nunca entra em `recipes` nem em `RecipeExecutionContext`; a avulsa (avaliada na importação) tem runId próprio e não gera deltas até entrar numa rodada; mudar a fórmula só reescora; mudar parâmetros, extremos ou malha reavalia.

## Arquivos

1. `[NEW] core/referenceEvaluation.ts`
   - `mapAppRoutingConfigToAssumptions`: `walkingSpeedKmh / 3,6` → `walkingSpeedMps` sem arredondar; `vehicleSpeedKmh` → `vehicleSpeedKmH`; `deliveryBaseSeconds` → `baseDeliverySeconds`; `deliveryPerPackageSeconds` → `additionalPackageSeconds`; `stopOverheadSeconds`, `accessPolicy`, `serviceTimeModel` e `version` ficam com o valor da bancada; valor inválido mantém o da bancada com aviso em `issues`.
   - `describeParameterSources`: para cada parâmetro, se veio do JSON do app ou é do laboratório.
   - `resolveReferenceStops`: percorre as paradas na ordem humana, remove ids fora do universo e membros repetidos, recalcula `packageCount` e `kind`, preserva `anchor` e `id`, calcula cobertura com `validateGroupingPartition` (`core/grouping.ts:79-141`).
   - `evaluateReferenceAttempt`: pré-valida extremos fixos; chama `evaluateGroupedSolution` e `evaluateFormula`; define validade e elegibilidade (continua inelegível por `eligibility.ts:53`); preenche a proveniência (nome do roteiro e arquivo, cobertura, `appConfig`, parâmetros aplicados com origem, não mapeados, `stopRadiusMeters` por parada, `humanStart`, `humanStartLeg`, `partitionFingerprint` via `computeStopsFingerprint` de `core/manifest.ts:209`, fonte `network` ou `geodesic`, membros descartados).
   - `canCompareWithReference` e `isReferenceAttempt`.
   - `summarizeEvidenceGaps`: pernas de veículo e trechos a pé sem prova de malha, com `source`, `reason`, `providerId`, índices opacos e distâncias; marca rodada sem malha (`providerId: "synthetic-road"`).
2. `[NEW] core/referenceEvaluation.test.ts`
3. `[MODIFY] core/runner.ts`: extrair `buildComparisonContext` de `:66-110` sem mudar valores; `LabRunRequest.reference?` explícito em `:42-59` (não ler `scenario.referenceRoute`; a barreira de `:62` continua); depois do laço de receitas (`:499`), se não cancelada, avaliar a referência com o cenário projetado, os provedores da rodada, `assumptions`, `activeEndpoints` e o mesmo `comparisonContext`; falha vira tentativa `failed` sem derrubar a rodada; fora do orçamento de operações e de `ctx` (`:319-332`); `winningAttemptId` e `computeCohortWinners` (`:502`, `:529`) inalterados; exportar `rescoreAttempt` (extraído de `:540-556`) e `evaluateReferenceRun`, que usa o `requestId` como runId.
4. `[MODIFY] core/runner.test.ts`
5. `[MODIFY] browser/workerProtocol.ts`: tipos do contrato; `StartRunPayload.reference?` em `:26-39`; validadores em `:71-102` exigem `requestId` em texto, `scenario`, `reference.stops` como lista e `formula`.
6. `[MODIFY] browser/lab.worker.ts`: `createProviders(roadGraph, assumptions)` substitui `:133-138` e passa `vehicleSpeedKmH` e `walkingSpeedMps` aos provedores (corrige A1); `START_RUN` repassa `reference` (`:56`, `:146-171`); caso `EVALUATE_REFERENCE` sem tocar em `currentRunId` nem `currentAbortController` (`:29-30`).
7. `[MODIFY] browser/lab.worker.test.ts` (inclui testes do validador)
8. `[MODIFY] browser/hooks/useLabRunner.ts`: estado e ações da referência; Worker dedicado à referência, separado do da rodada (não cruza a guarda de `:88-104`); `requestId` crescente, encerramento do Worker superado e limpeza no desmonte (`:65-69`); `reevaluateRun` (`:314-335`) passa a usar `reEvaluateRunManifest` (corrige A3), reescora a avulsa e deixa de exigir manifesto (`:316`).
9. `[MODIFY] browser/hooks/useLabRunner.test.ts`
10. `[MODIFY] browser/importExport.ts`: em `validateStructuralIntegrity` (`:91-114`), tentativa com `stops` validada contra os próprios `attempt.stops` (ids únicos e presentes, membros existentes sem duplicata, partição completa quando válida); ramos antigos continuam (corrige A2).
11. `[MODIFY] browser/importExport.test.ts`
12. `[NEW] node/diagnoseReference.ts`: diagnóstico local, fora da suíte, rodado como o `lab:run`.

## Diagnóstico reproduzível

Depois do módulo puro e antes de integrar no runner:

```
npx tsx __utilidades-back-office__/routing-lab/node/diagnoseReference.ts --route __utilidades-back-office__/romaneios/2/2025-12-15-HWGA-LAGOA.json --osm <osm bruto> [--manifest <pacote exportado da rodada real>]
```

- OSM: em `.cache`, o `graph-*.json` cujo `bbox` contém pontos, âncoras e início; o bruto é o `osm-<rawHash>.json` da mesma pasta, conferido por sha256. O script nunca baixa malha.
- Passos: importar com `parseScenarioJson` (mesmo caminho da tela); montar o grafo igual ao da página (`bboxFromPoints(entregas, 600)`, `LaboratoryPage.tsx:282-286`) e o do recorte inteiro; avaliar a referência com os parâmetros mapeados e rodar as receitas agrupadas padrão por `executeLabRun` (com `--manifest`, usar agrupamento e parâmetros da rodada real); para cada lacuna de `summarizeEvidenceGaps`, registrar se conecta no grafo dirigido da página, no completo, no grafo a pé sem sentido e com encaixe em via nomeada pela regra do app (`nearestEdgeByTiers` + `hasRealStreetName`), com classe e nome da aresta; comparar com o app (`plannedRouteTotals(sourceRoute, sourcePoints, { graph, pedGraph })` contra a referência avaliada com custo de parada 0) em veículo, a pé, atendimento e total; com `--manifest`, verificar `roadGraphFingerprint` (`synthetic_geodesic_v1` indica rodada sem malha).
- Saída: `.mentor-saidas/routing-lab/diagnostics/<ts>/report.json` e `summary.md`, só ids opacos, contagens e distâncias.

| Fato observado | Classe | Veredito |
|---|---|---|
| Fingerprint sintético ou `providerId` `synthetic-road` | rodada sem malha | código (TASK-BG-033) |
| Falha no grafo da página e conecta no completo | recorte do bbox | código (TASK-BG-033) |
| Falha pela aresta mais próxima e conecta com encaixe em via nomeada | política de encaixe | código (tarefa própria) |
| Falha no dirigido e conecta sem sentido | mão única / topologia | dado |
| Falha mesmo sem sentido | componente desconexa | dado |
| Diferença com o app não explicada por fallback 1,35×, A4, A5 ou trecho de início | defeito do avaliador | código |

Veredito "código" se houver ao menos uma lacuna de classe de código; "dado" se todas forem de dado, sem afrouxar o perfil estrito. Correção fora dos arquivos destas fatias vira tarefa própria.

## Critérios, riscos e mérito

Os 12 critérios com o teste de cada um, os riscos, a proporcionalidade, as alternativas e o estado da arte estão no JSON da tarefa.

## O que não fazer

- Não alterar `core/stopAdapter.ts`, `core/evaluateGrouped.ts`, `core/eligibility.ts`, `core/scenario.ts`, `core/types.ts` nem `core/manifest.ts`.
- Não reordenar, reagrupar, reancorar nem "completar" a referência; não registrá-la como receita.
- Não mapear `autoRadiusMeters` para o raio de agrupamento; não afrouxar o perfil estrito; não baixar malha de forma implícita; não mexer em `src/`.

## Portão 1

Plano detalhado aprovado pelo mantenedor em 28/09 ("2- aprovado"), com os acréscimos declarados: velocidades da bancada até os provedores, importação de pacote com tentativa agrupada, reavaliação por fórmula num caminho só e diagnóstico com o roteiro real. Início: o card de extremos continua como está e o mantenedor escolhe na hora; a referência usa os extremos da bancada. Execução só depois de a TASK-BG-030 estar fechada e commitada. Fechamento, commit e push desta fatia dependem dos portões próprios.

## Validação

Fatia sem tela: testes automatizados, oráculo com o estimador do app e diagnóstico com o roteiro real. A validação humana ponta a ponta fica na TASK-BG-033; no Portão 2 desta fatia a IA propõe dispensa justificada, decisão do mantenedor.
