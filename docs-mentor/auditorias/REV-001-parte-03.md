Revisão incremental do Mentor. Avalie somente o retrato, os critérios e o contexto fornecidos.
Tarefas vinculadas: TASK-BG-029
Base: 62623dac244522481816d6bdf7ef9daea89ca147 · árvore capturada: 0f91774df1d24ffd49544808e200bd10a535e58d · unidade: CHG-679c682952ac
Não leia o repositório nem abra tarefas. Reporte achados concretos; o destino é decisão humana.
Critério: TASK-BG-029 critério 1: Mesmo universo bruto, seed, grafo, extremos e parâmetros; trocar ordem/grupos/âncoras/configuração/metadados da referência produz entradas operacionais iguais e resultados iguais para receitas individuais e agrupadas. Ignorar apenas runId/datas e demais campos administrativos ao comparar; não ignorar métricas, partições ou sequências. · evidência: sem comando (código 0) — Invariância operacional comprovada em runner.test.ts/scenario.test.ts para modalidades individuais e agrupadas; referência não altera sequência, grupos, métricas ou score. Suíte Mentor: 138 arquivos / 1468 testes aprovados; log TASK-BG-029-testes-1790622541307.log.
Critério: TASK-BG-029 critério 2: JSON e planilha pareados passam pela mesma normalização de universo/pacotes e começam com extremos livres. Onde faltam linhas originais, o teste deve declarar a limitação, não atribuir toda diferença à referência. · evidência: sem comando (código 0) — Par real JSON/XLSX: mesmos fingerprints de deliveries/importedOrder/endpoints, 65 pontos e 85 volumes; 13 grupos humanos ficam apenas na referência. Sem rows, ordem de points é fallback documentado, sem promessa de equivalência à planilha. Log TASK-BG-029-testes-1790622541307.log.
Critério: TASK-BG-029 critério 3: Catálogo e lista de executáveis não contêm artefatos importados. Algoritmo canônico de ordem original permanece disponível e opera na ordem bruta. · evidência: sem comando (código 0) — Parte operacional desta fatia: referência removida da entrada do runner e das tentativas executadas; ordem bruta preservada para algoritmos. Retirada do artefato do catálogo visual em LaboratoryPage pertence à BG-030 e permanece pendente, conforme divisão A/B aprovada. Log TASK-BG-029-testes-1790622541307.log.
Critério: TASK-BG-029 critério 4: Referência não entra em manifesto, score, ranking, seleção de campeão ou partição implícita. Pacotes antigos/novos mantêm checksum e estudos com partição explicitamente executada. · evidência: sem comando (código 0) — Regressões de runner, storage e importExport aprovadas: referência fora do manifesto/ranking; partição explicitamente operacional preservada; pacotes v1/v2 conservam checksum e origem. Salvar cenário não cria rodada. Log TASK-BG-029-testes-1790622541307.log.
Gate registrado: TASK-BG-029 gate testes: APROVADO; comando=npm run test; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-029-testes-1790622541307.log
Gate registrado: TASK-BG-029 gate tipos: APROVADO; comando=npm run typecheck; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-029-tipos-1790622312280.log
Gate registrado: TASK-BG-029 gate lint: APROVADO; comando=npm run lint; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-029-lint-1790622335585.log
Gate registrado: TASK-BG-029 gate build: APROVADO; comando=npm run build; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-029-build-1790622574908.log
Regra: persistência e migração
Pergunta: O que acontece com dados já persistidos, upgrade parcial e concorrência entre abas?
Regra: corretude e cálculos
Pergunta: Há um caso de borda, contrato ou requisito cujo resultado o diff contradiz?
Regra: interface e uso
Pergunta: O fluxo, estado de erro e interação do usuário continuam compreensíveis e cobertos?

Continuação da revisão: esta parte contém somente os arquivos listados abaixo.

### __utilidades-back-office__/routing-lab/core/runner.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/core/runner.ts b/__utilidades-back-office__/routing-lab/core/runner.ts
index 2e8331d..77c7d4f 100644
--- a/__utilidades-back-office__/routing-lab/core/runner.ts
+++ b/__utilidades-back-office__/routing-lab/core/runner.ts
@@ -27,6 +27,7 @@ import { prepareStopSequenceAdapter, reconstructGroupedSolution } from "./stopAd
 import { BudgetController, type BudgetOptions, BudgetExhaustedError, ExecutionCancelledError } from "./budget";
 import { type LabRunManifest, type LabRunAttempt, type LabRunStatus, createLabRunManifest, canonicalJsonStringify, sha256, computeFormulaFingerprint } from "./manifest";
 import { validateEndpoints } from "./endpoints";
+import { projectExecutableScenario } from "./scenario";
 import { evaluateAttemptEligibility, getWinningAttemptId, computeCohortWinners } from "./eligibility";
 
 export interface LabAttemptProgress {
@@ -58,6 +59,7 @@ export interface LabRunRequest {
 }
 
 export async function executeLabRun(request: LabRunRequest): Promise<LabRunManifest> {
+  request = { ...request, scenario: projectExecutableScenario(request.scenario) };
   const startTime = Date.now();
   const activeEndpoints = request.endpoints ?? request.scenario.endpoints;
 
@@ -70,6 +72,7 @@ export async function executeLabRun(request: LabRunRequest): Promise<LabRunManif
       .sort((a, b) => a.id.localeCompare(b.id))
   );
   const limits = request.groupingConfig ? Object.freeze({ ...request.groupingConfig }) : undefined;
+  const fixedStops = request.stops?.length ? request.stops : request.scenario.stops?.length ? request.scenario.stops : undefined;
   const comparisonContext = Object.freeze({
     version: 1 as const,
     runId: request.runId,
@@ -103,7 +106,7 @@ export async function executeLabRun(request: LabRunRequest): Promise<LabRunManif
     formulaFingerprint: computeFormulaFingerprint(request.formula),
     deliveries,
     limits,
-    fixedPartitionFingerprint: request.stops ? sha256(canonicalJsonStringify(request.stops)) : undefined,
+    fixedPartitionFingerprint: fixedStops ? sha256(canonicalJsonStringify(fixedStops)) : undefined,
   });
   // 1. Validação de endpoints contra o cenário
   const validation = validateEndpoints(activeEndpoints, request.scenario);
@@ -176,10 +179,8 @@ export async function executeLabRun(request: LabRunRequest): Promise<LabRunManif
     if (hasGroupedRecipes) {
       budgetController.setPhase("grouping");
       let stops: readonly LabStop[];
-      if (request.stops && request.stops.length > 0) {
-        stops = request.stops;
-      } else if (request.scenario.stops && request.scenario.stops.length > 0) {
-        stops = request.scenario.stops;
+      if (fixedStops) {
+        stops = fixedStops;
       } else {
         // Agrupa romaneios brutos sem referência humana prévia
         const groupingResult = await buildPreRoutingGroupsAsync(request.scenario, walkingProvider, {

```

### __utilidades-back-office__/routing-lab/core/scenario.test.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/core/scenario.test.ts b/__utilidades-back-office__/routing-lab/core/scenario.test.ts
index ac0984d..dda6faf 100644
--- a/__utilidades-back-office__/routing-lab/core/scenario.test.ts
+++ b/__utilidades-back-office__/routing-lab/core/scenario.test.ts
@@ -1,7 +1,35 @@
 import { describe, expect, it } from "vitest";
-import { createIndividualScenario, validateScenario } from "./scenario";
+import { createIndividualScenario, projectExecutableScenario, validateScenario } from "./scenario";
 
 describe("core/scenario - Normalização e Validação de Cenário Individual", () => {
+  it("projects legacy human groups separately from explicit experiment partitions", () => {
+    const base = createIndividualScenario({ id: "projection", title: "Projection", deliveries: [{ pointId: "a", coordinate: { lat: 0, lng: 0 } }] });
+    const stop = { id: "s", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_a"], packageCount: 1, kind: "singleton" as const };
+    const referenceRoute = {
+      routeName: "Reference",
+      stops: [stop],
+      sequence: ["del_a"],
+      coverage: {
+        plannedDeliveryIds: ["del_a"],
+        unplannedDeliveryIds: [],
+        isComplete: true,
+        isPartial: false,
+        isEmpty: false,
+        universeDeliveryCount: 1,
+        plannedDeliveryCount: 1,
+        unknownUniverse: false,
+      },
+    };
+    const legacy = { ...base, stops: [stop], referenceRoute };
+    const projected = projectExecutableScenario(legacy);
+    expect(projected.referenceRoute).toBeUndefined();
+    expect(projected.stops).toBeUndefined();
+    expect(projected.deliveries).toEqual(base.deliveries);
+    expect(projected.importedOrder).toEqual(base.importedOrder);
+    expect(legacy.stops).toEqual([stop]);
+    expect(projectExecutableScenario({ ...legacy, importOrigin: "lab-experiment" }).stops).toEqual([stop]);
+    expect(projectExecutableScenario({ ...base, stops: [stop] }).stops).toEqual([stop]);
+  });
   it("normaliza lista simples de entregas preservando ordem e atributos", () => {
     const scenario = createIndividualScenario({
       id: "cenario-teste-1",

```

### __utilidades-back-office__/routing-lab/core/scenario.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/core/scenario.ts b/__utilidades-back-office__/routing-lab/core/scenario.ts
index cf27111..6b62f7d 100644
--- a/__utilidades-back-office__/routing-lab/core/scenario.ts
+++ b/__utilidades-back-office__/routing-lab/core/scenario.ts
@@ -25,6 +25,7 @@ export interface CreateScenarioOptions {
   readonly stops?: readonly LabStop[];
   readonly parentScenarioId?: string;
   readonly comparisonScope?: ComparisonScope;
+  readonly importOrigin?: Scenario["importOrigin"];
 }
 
 const DEFAULT_ENDPOINTS: ScenarioEndpoints = {
@@ -107,9 +108,20 @@ export function createIndividualScenario(options: CreateScenarioOptions): Scenar
     stops: options.stops,
     parentScenarioId: options.parentScenarioId,
     comparisonScope: options.comparisonScope,
+    importOrigin: options.importOrigin,
   };
 }
 
+/** Projects only operational inputs; the saved human route remains in the presentation scenario. */
+export function projectExecutableScenario(scenario: Scenario): Scenario {
+  const operational = { ...scenario };
+  delete operational.referenceRoute;
+  delete operational.importOrigin;
+  const isHumanImport = scenario.importOrigin === "configured-route" || (!!scenario.referenceRoute && scenario.importOrigin !== "lab-experiment");
+  if (isHumanImport) delete operational.stops;
+  return operational;
+}
+
 /**
  * Valida as invariantes canônicas de um cenário.
  * Retorna array de erros encontrados (vazio se o cenário for perfeitamente válido).

```

### __utilidades-back-office__/routing-lab/core/types.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/core/types.ts b/__utilidades-back-office__/routing-lab/core/types.ts
index 9729d1d..8cc21e2 100644
--- a/__utilidades-back-office__/routing-lab/core/types.ts
+++ b/__utilidades-back-office__/routing-lab/core/types.ts
@@ -4,6 +4,8 @@
  * Contratos puros de dados sem dependência de React, DOM, IndexedDB ou Node fs.
  */
 
+import type { DeliveryPoint, PlannedRoute } from "../../../src/types/routing";
+
 export interface Coordinate {
   readonly lat: number;
   readonly lng: number;
@@ -66,6 +68,10 @@ export interface ExportedRouteReference {
   readonly startEndpoint?: EndpointPolicy;
   readonly sourceFileName?: string;
   readonly exportedAt?: string;
+  readonly orderSource?: "rows" | "points";
+  readonly sourceRoute?: PlannedRoute;
+  readonly sourcePoints?: readonly DeliveryPoint[];
+  readonly diagnostics?: readonly string[];
 }
 
 export type EndpointPolicyKind = "free" | "fixedDelivery" | "externalCoordinate" | "returnToOrigin";
@@ -260,6 +266,7 @@ export interface Scenario {
   readonly stops?: readonly LabStop[];
   readonly parentScenarioId?: string;
   readonly comparisonScope?: ComparisonScope;
+  readonly importOrigin?: "raw-manifest" | "configured-route" | "lab-experiment" | "synthetic";
 }
 
 export interface RunManifest {

```

