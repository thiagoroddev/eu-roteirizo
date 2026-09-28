Revisão incremental do Mentor. Avalie somente o retrato, os critérios e o contexto fornecidos.
Tarefas vinculadas: TASK-BG-029
Base: 62623dac244522481816d6bdf7ef9daea89ca147 · árvore capturada: 2020512be6d0de7d0965cc7c1a9914c360c94ba7 · unidade: CHG-eb80c13695ae
Não leia o repositório nem abra tarefas. Reporte achados concretos; o destino é decisão humana.
Critério: TASK-BG-029 critério 1: Mesmo universo bruto, seed, grafo, extremos e parâmetros; trocar ordem/grupos/âncoras/configuração/metadados da referência produz entradas operacionais iguais e resultados iguais para receitas individuais e agrupadas. Ignorar apenas runId/datas e demais campos administrativos ao comparar; não ignorar métricas, partições ou sequências. · evidência: sem comando (código 0) — Invariância operacional comprovada em runner.test.ts/scenario.test.ts para modalidades individuais e agrupadas; referência não altera sequência, grupos, métricas ou score. Suíte Mentor: 138 arquivos / 1468 testes aprovados; log TASK-BG-029-testes-1790622541307.log.
Critério: TASK-BG-029 critério 2: JSON e planilha pareados passam pela mesma normalização de universo/pacotes e começam com extremos livres. Onde faltam linhas originais, o teste deve declarar a limitação, não atribuir toda diferença à referência. · evidência: sem comando (código 0) — Par real JSON/XLSX: mesmos fingerprints de deliveries/importedOrder/endpoints, 65 pontos e 85 volumes; 13 grupos humanos ficam apenas na referência. Sem rows, ordem de points é fallback documentado, sem promessa de equivalência à planilha. Log TASK-BG-029-testes-1790622541307.log.
Critério: TASK-BG-029 critério 3: Catálogo e lista de executáveis não contêm artefatos importados. Algoritmo canônico de ordem original permanece disponível e opera na ordem bruta. · evidência: sem comando (código 0) — Parte operacional desta fatia: referência removida da entrada do runner e das tentativas executadas; ordem bruta preservada para algoritmos. Retirada do artefato do catálogo visual em LaboratoryPage pertence à BG-030 e permanece pendente, conforme divisão A/B aprovada. Log TASK-BG-029-testes-1790622541307.log.
Critério: TASK-BG-029 critério 4: Referência não entra em manifesto, score, ranking, seleção de campeão ou partição implícita. Pacotes antigos/novos mantêm checksum e estudos com partição explicitamente executada. · evidência: sem comando (código 0) — REV-001-B01 corrigido e REV-002 APROVADO. Round-trip pelo parser v1/v2 conserva partições operacionais legadas e remove partições quando origem configured-route explícita; checksum, runner e storage aprovados na nova suíte completa: TASK-BG-029-testes-1790623643558.log.
Gate registrado: TASK-BG-029 gate testes: APROVADO; comando=npm run test; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-029-testes-1790623643558.log
Gate registrado: TASK-BG-029 gate tipos: APROVADO; comando=npm run typecheck; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-029-tipos-1790623408566.log
Gate registrado: TASK-BG-029 gate lint: APROVADO; comando=npm run lint; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-029-lint-1790623438120.log
Gate registrado: TASK-BG-029 gate build: APROVADO; comando=npm run build; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-029-build-1790623671859.log
Gate registrado: TASK-BG-029 gate validacao_manual: não se aplica; comando=n/d; saída=n/d; log=sem referência
Regra: persistência e migração
Pergunta: O que acontece com dados já persistidos, upgrade parcial e concorrência entre abas?
Regra: corretude e cálculos
Pergunta: Há um caso de borda, contrato ou requisito cujo resultado o diff contradiz?
Regra: interface e uso
Pergunta: O fluxo, estado de erro e interação do usuário continuam compreensíveis e cobertos?
Regra: integridade das salvaguardas
Pergunta: A mudança mantém a regra e a evidência verificável ou abre um caminho de bypass?

Continuação da revisão: esta parte contém somente os arquivos listados abaixo.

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

### docs-mentor/melhorias-do-pacote.test.ts

```diff
diff --git a/docs-mentor/melhorias-do-pacote.test.ts b/docs-mentor/melhorias-do-pacote.test.ts
index 290f095..b8335a6 100644
--- a/docs-mentor/melhorias-do-pacote.test.ts
+++ b/docs-mentor/melhorias-do-pacote.test.ts
@@ -14,10 +14,20 @@ import { MARCA_PLANO_NO_TITULO } from "../.mentor/scripts/tipos.ts";
 import type { Contexto, Tarefa } from "../.mentor/scripts/tipos.ts";
 import { carregarAuditorias, resolver as resolverAuditoria } from "../.mentor/scripts/cmd-auditar.ts";
 import { dividirEmPartes, hashSha256, interpretarNameStatus, prepararRevisaoIncremental, registrarRevisaoIncremental, validarCaminhoContextual } from "../.mentor/scripts/revisao-incremental.ts";
-import { escopoExclusivoDoMentor, fonteDoRef, fonteLocal, verificarCobertura, fingerprintDoRef, verificarEnvioIncremental } from "../.mentor/scripts/cobertura-incremental.ts";
+import { arquivoExigeRevisao, escopoExclusivoDoMentor, fonteDoRef, fonteLocal, verificarCobertura, fingerprintDoRef, verificarEnvioIncremental } from "../.mentor/scripts/cobertura-incremental.ts";
 import { perfilDeProcesso, politicaDaTarefa } from "../.mentor/scripts/politica-rigor.ts";
 import { artefatosLocaisForaDaTarefa } from "../.mentor/scripts/cmd-tarefa.ts";
 
+describe("vistas geradas de requisitos na cobertura (TASK-BG-029)", () => {
+  it("dispensa os dois índices gerados e mantém a revisão de requisitos normativos", () => {
+    expect(arquivoExigeRevisao("docs-mentor/requisitos/implementados.md")).toBe(false);
+    expect(arquivoExigeRevisao("docs-mentor\\requisitos\\pendentes.md")).toBe(false);
+    expect(arquivoExigeRevisao("docs-mentor/requisitos/RF-64.json")).toBe(true);
+    expect(arquivoExigeRevisao("docs-mentor/requisitos/novo.md")).toBe(true);
+    expect(arquivoExigeRevisao("docs-mentor/adrs/ADR-001.md")).toBe(true);
+  });
+});
+
 describe("artefatos locais fora da tarefa (TASK-RF-079)", () => {
   const lab = ["laboratorio/**"];
   const dados = ["laboratorio/entrada.xlsx", "laboratorio/foto.jpeg", "laboratorio/rota.json"];

```

