Revisão incremental do Mentor. Avalie somente o retrato, os critérios e o contexto fornecidos.
Tarefas vinculadas: TASK-BG-030
Base: 5ca2b3aa0add3d0f2856b9d7a71df05119e993a3 · árvore capturada: b7162b0ea75c587454a16cf9ace01065f9211d87 · unidade: CHG-dcf62aa97136
Não leia o repositório nem abra tarefas. Reporte achados concretos; o destino é decisão humana.
Critério: TASK-BG-030 critério 1: Mostrar, ocultar ou selecionar referência não dispara cálculo, não modifica payload START_RUN e não muda vencedores. Alterar fórmula para reavaliar candidatos não altera indicadores do perfil humano. · evidência: npx vitest run __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx __utilidades-back-office__/routing-lab/core/runner.test.ts (código 0) — RUN  v4.1.11 E:/repositorios/projetos-pessoais/pilotos/teste-mentor-comagenteantigo


 Test Files  2 passed (2)
      Tests  36 passed (36)
   Start at  17:37:45
   Duration  10.33s (transform 1.69s, setup 389ms, import 2.25s, tests 7.61s, environment 1.21s)

(node:18392) Warning: `--localstorage-file` was provided without a valid path
(Use `node --trace-warnings ...` to show where the warning was created)
Critério: TASK-BG-030 critério 2: JSON abre automaticamente o roteiro como configurado no app normal, preservando ordem, grupos, membros, âncoras, início, sentido pedestre, raio, ignorados e perfil; cards/dossiê disponíveis sem executar receitas. Referência parcial/vazia ou importação inválida não reutiliza indicadores anteriores. · evidência: npx vitest run __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx __utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts (código 0) — RUN  v4.1.11 E:/repositorios/projetos-pessoais/pilotos/teste-mentor-comagenteantigo


 Test Files  2 passed (2)
      Tests  24 passed (24)
   Start at  17:37:58
   Duration  9.60s (transform 1.42s, setup 369ms, import 1.97s, tests 7.32s, environment 1.15s)

(node:11776) Warning: `--localstorage-file` was provided without a valid path
(Use `node --trace-warnings ...` to show where the warning was created)
Critério: TASK-BG-030 critério 3: Bruto reproduz o estado de Criar roteiro do app normal: endereços individuais livres, sem grupos de parada, números de visita, início/fim ou configuração de roteiro herdados. Classificação Comercial, Residencial e Indefinido usa utilitários/modelos existentes; defaults de tempos/velocidades e controles do laboratório não são zerados. · evidência: npx vitest run __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx __utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts __utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts (código 0) — RUN  v4.1.11 E:/repositorios/projetos-pessoais/pilotos/teste-mentor-comagenteantigo


 Test Files  3 passed (3)
      Tests  50 passed (50)
   Start at  17:38:10
   Duration  2.11s (transform 1.67s, setup 564ms, import 2.24s, tests 449ms, environment 1.81s)
Critério: TASK-BG-030 critério 4: Strings como `<img src=x onerror=...>`, aspas, `&` e tags em notas/IDs/nome da referência não geram elementos ou atributos ativos nos tooltips/popups; usar `escapeHtml` já existente para strings HTML ou DOM/textContent para texto simples. · evidência: npx vitest run __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx -t "escape|hostis" (código 0) — RUN  v4.1.11 E:/repositorios/projetos-pessoais/pilotos/teste-mentor-comagenteantigo


 Test Files  1 passed (1)
      Tests  2 passed | 28 skipped (30)
   Start at  17:38:14
   Duration  1.84s (transform 677ms, setup 185ms, import 882ms, tests 44ms, environment 541ms)
Gate registrado: TASK-BG-030 gate testes: APROVADO; comando=npm run test; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-030-testes-1790627822818.log
Gate registrado: TASK-BG-030 gate tipos: APROVADO; comando=npm run typecheck; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-030-tipos-1790627609059.log
Gate registrado: TASK-BG-030 gate lint: APROVADO; comando=npm run lint; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-030-lint-1790627633908.log
Gate registrado: TASK-BG-030 gate build: APROVADO; comando=npm run build; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-030-build-1790627848409.log
Regra: persistência e migração
Pergunta: O que acontece com dados já persistidos, upgrade parcial e concorrência entre abas?
Regra: corretude e cálculos
Pergunta: Há um caso de borda, contrato ou requisito cujo resultado o diff contradiz?
Regra: interface e uso
Pergunta: O fluxo, estado de erro e interação do usuário continuam compreensíveis e cobertos?
Regra: integridade das salvaguardas
Pergunta: A mudança mantém a regra e a evidência verificável ou abre um caminho de bypass?
Regra: segurança e privacidade
Pergunta: Há segredo ou dado pessoal exposto, ou permissão além do necessário?

Continuação da revisão: esta parte contém somente os arquivos listados abaixo.

### __utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts b/__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts
index ad11d12..2c74ab6 100644
--- a/__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts
+++ b/__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts
@@ -1,6 +1,10 @@
 import { describe, expect, it } from "vitest";
 import { readFileSync } from "node:fs";
-import { parseScenarioFile, parseScenarioJson } from "./scenarioImport";
+import { convertDeliveryPointsToScenario, parseScenarioFile, parseScenarioJson } from "./scenarioImport";
+import { deliveryPointForPresentation } from "./referencePresentation";
+import { projectExecutableScenario } from "../core/scenario";
+import { pointDominantType } from "../../../src/utils/markers/roteiroModels";
+import { COLUMN_NAMES } from "../../../src/constants";
 import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
 import { exportExperimentPackage, LAB_EXPERIMENT_PACKAGE_FORMAT } from "./importExport";
 import { createIndividualScenario } from "../core/scenario";
@@ -20,6 +24,38 @@ describe("scenarioImport.ts", () => {
     expect(raw.importOrigin).toBe("raw-manifest");
     expect(raw.referenceRoute).toBeUndefined();
     expect(json.referenceRoute?.sourceRoute?.stops).toHaveLength(13);
+
+    // Paridade de classificação: os pontos do app normal (sourcePoints) são o oráculo; bruto e JSON devem dar o mesmo tipo por endereço.
+    const key = (lat: number, lng: number) => `${lat.toFixed(5)},${lng.toFixed(5)}`;
+    const labTypes = (s: typeof json) => s.deliveries.map((d) => `${key(d.coordinate.lat, d.coordinate.lng)}:${pointDominantType(deliveryPointForPresentation(d))}`).sort();
+    const appTypes = json.referenceRoute!.sourcePoints!.map((p) => `${key(p.lat, p.lng)}:${pointDominantType(p)}`).sort();
+    expect(sha256(labTypes(raw).join("|"))).toBe(sha256(appTypes.join("|")));
+    expect(sha256(labTypes(json).join("|"))).toBe(sha256(appTypes.join("|")));
+  });
+
+  it("preserva endereço e Location Type de cada pacote, sem alterar o universo executável", () => {
+    const row = (address: string, type: string) => ({ [COLUMN_NAMES.DESTINATION_ADDRESS]: address, [COLUMN_NAMES.LOCATION_TYPE]: type });
+    const { scenario } = convertDeliveryPointsToScenario(
+      [
+        {
+          id: "p1",
+          lat: -22.98,
+          lng: -43.2,
+          address: "Rua Sem Pista, 10",
+          packageCount: 2,
+          packages: [
+            { id: "k1", tracking: "T1", rawData: row("Rua Sem Pista, 10", "HOME") },
+            { id: "k2", tracking: "T2", rawData: row("Rua Sem Pista, 10, sala 2", "") },
+          ],
+        },
+      ],
+      "tipos"
+    );
+    const [first, second] = scenario.deliveries[0].packages;
+    expect(first).toMatchObject({ id: "k1", addressRaw: "Rua Sem Pista, 10", locationType: "HOME" });
+    expect(second).toMatchObject({ id: "k2", addressRaw: "Rua Sem Pista, 10, sala 2" });
+    expect(second).not.toHaveProperty("locationType");
+    expect(projectExecutableScenario(scenario).deliveries[0].packages).toHaveLength(2);
   });
   it("keeps configured order and groups out of the executable universe", () => {
     const payload = {

```

### __utilidades-back-office__/routing-lab/browser/scenarioImport.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/scenarioImport.ts b/__utilidades-back-office__/routing-lab/browser/scenarioImport.ts
index 63e9f56..962e001 100644
--- a/__utilidades-back-office__/routing-lab/browser/scenarioImport.ts
+++ b/__utilidades-back-office__/routing-lab/browser/scenarioImport.ts
@@ -177,6 +177,21 @@ export function extractAtCodesFromRows(rows: Array<Record<string, unknown>>): st
   return Array.from(atSet);
 }
 
+/**
+ * Endereço e "Location Type" da linha original do pacote. O app normal classifica cada pacote pelo
+ * próprio endereço e usa a coluna como fallback; sem isso o laboratório pinta de Indefinido o que o app
+ * mostra como Residencial/Comercial. Só apresentação: nenhum algoritmo lê esses campos.
+ */
+function packageSourceFields(rawData: unknown, pointAddress: string | undefined): { addressRaw?: string; locationType?: string } {
+  const row = rawData && typeof rawData === "object" ? (rawData as Record<string, unknown>) : {};
+  const address = row[COLUMN_NAMES.DESTINATION_ADDRESS];
+  const locationType = row[COLUMN_NAMES.LOCATION_TYPE];
+  return {
+    addressRaw: typeof address === "string" && address.trim() ? address : pointAddress,
+    ...(typeof locationType === "string" && locationType.trim() ? { locationType } : {}),
+  };
+}
+
 /**
  * Converte DeliveryPoint[] gerados pelos utilitários nativos em um Scenario para o laboratório.
  */
@@ -206,7 +221,7 @@ export function convertDeliveryPointsToScenario(
       packages: point.packages.map((pkg, pIdx) => ({
         id: pkg.id || `pkg_${idx + 1}_${pIdx + 1}`,
         trackingNumber: pkg.tracking,
-        addressRaw: point.address,
+        ...packageSourceFields(pkg.rawData, point.address),
         originalIndex: idx + 1,
       })),
       importedSequence: idx + 1,
@@ -389,7 +404,9 @@ export function parseScenarioJson(jsonString: string, fileName = "arquivo.json")
             coordinate: { lat: pt.lat, lng: pt.lng },
             notes: pt.address,
             importedSequence: index + 1,
-            packages: pt.packages?.length ? pt.packages.map((pkg) => ({ id: pkg.id, trackingNumber: pkg.tracking, addressRaw: pt.address, originalIndex: index + 1 })) : [{ id: "pkg_" + pt.id }],
+            packages: pt.packages?.length
+              ? pt.packages.map((pkg) => ({ id: pkg.id, trackingNumber: pkg.tracking, ...packageSourceFields(pkg.rawData, pt.address), originalIndex: index + 1 }))
+              : [{ id: "pkg_" + pt.id }],
           })),
         });
     if (base.deliveries.length === 0) throw new Error("Roteiro exportado não contém pontos de entrega válidos.");

```

### __utilidades-back-office__/routing-lab/core/exportReport.test.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/core/exportReport.test.ts b/__utilidades-back-office__/routing-lab/core/exportReport.test.ts
index ad086a9..f2dfd3a 100644
--- a/__utilidades-back-office__/routing-lab/core/exportReport.test.ts
+++ b/__utilidades-back-office__/routing-lab/core/exportReport.test.ts
@@ -4,8 +4,45 @@ import type { Scenario, RouteLeg, ScenarioEndpoints } from "./types";
 import type { LabRunAttempt, LabRunManifest } from "./manifest";
 import type { FormulaDefinition } from "../formulas/definition";
 import type { StepDecisionTrace } from "./trace";
+import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";
+import { buildReferencePresentation, deliveryPointForPresentation } from "../browser/referencePresentation";
 
 describe("core/exportReport.ts - Geração de Dossiê Analítico para IA", () => {
+  it("exports human configuration and immediate estimates without executing a recipe", () => {
+    const scenario: Scenario = {
+      ...mockScenario,
+      referenceRoute: {
+        routeName: "Human",
+        stops: [],
+        sequence: [],
+        coverage: {
+          plannedDeliveryIds: mockScenario.importedOrder,
+          unplannedDeliveryIds: [],
+          isComplete: true,
+          isPartial: false,
+          isEmpty: false,
+          universeDeliveryCount: 3,
+          plannedDeliveryCount: 3,
+          unknownUniverse: false,
+        },
+        sourcePoints: mockScenario.deliveries.map(deliveryPointForPresentation),
+        sourceRoute: {
+          id: "human",
+          createdAt: "2026-09-28",
+          startPoint: null,
+          config: DEFAULT_ROUTING_CONFIG,
+          stops: [{ id: "group", order: 1, vehicleStop: mockScenario.deliveries[0].coordinate, pointIds: [...mockScenario.importedOrder], radiusMeters: 80, reversed: true }],
+        },
+      },
+    };
+    const report = generateFullLabReport({ scenario, reference: buildReferencePresentation(scenario), formula: mockFormula, attempts: [] });
+    expect(report).toContain("Referência humana · comparação visual");
+    expect(report).toContain("sem score, ranking ou protocolo");
+    expect(report).toContain('"reversed": true');
+    expect(report).toContain('"radiusMeters": 80');
+    expect(report).toContain("Estimativa em linha reta");
+    expect(report).not.toContain("NaN");
+  });
   const mockScenario: Scenario = {
     id: "scen_rio_sul",
     revision: 1,

```

### __utilidades-back-office__/routing-lab/core/exportReport.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/core/exportReport.ts b/__utilidades-back-office__/routing-lab/core/exportReport.ts
index afa0c96..570a498 100644
--- a/__utilidades-back-office__/routing-lab/core/exportReport.ts
+++ b/__utilidades-back-office__/routing-lab/core/exportReport.ts
@@ -10,10 +10,12 @@ import type { StepDecisionTrace } from "./trace";
 import type { GroupingConfig } from "./grouping";
 import { rankLabAttempts, comparisonRanks, isComparisonTie, computeCohortWinners, evaluateAttemptEligibility } from "./eligibility";
 import { computeTradeOffDossier, categorizeAttempt } from "./categorization";
+import type { ReferencePresentation } from "../browser/referencePresentation";
 
 export interface LabReportParams {
   readonly manifest?: LabRunManifest | null;
   readonly scenario: Scenario;
+  readonly reference?: ReferencePresentation | null;
   readonly endpoints?: ScenarioEndpoints;
   readonly formula: FormulaDefinition;
   readonly groupingConfig?: GroupingConfig;
@@ -471,6 +473,28 @@ export function generateFullLabReport(params: LabReportParams): string {
   lines.push("");
 
   // 2. Parâmetros e Variáveis de Cálculo
+  if (params.reference) {
+    const reference = params.reference;
+    const text = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
+    lines.push("## Referência humana · comparação visual", "");
+    lines.push(`- **Roteiro importado**: ${text(reference.routeName)}`);
+    lines.push("- Papel: referência visual do humano; não executada, sem score, ranking ou protocolo de candidato.");
+    lines.push(`- Indicadores: ${reference.estimateLabel}.`);
+    lines.push(`- Cobertura: ${reference.coverage.plannedDeliveryCount}/${reference.coverage.universeDeliveryCount} endereços; ${reference.route.stops.length} paradas.`);
+    const totals = reference.totals;
+    lines.push(
+      `- Veículo: ${totals ? fmtDist(totals.distanceVehicleKm * 1000) : "N/D"}; a pé: ${totals ? fmtDist(totals.distanceWalkKm * 1000) : "N/D"}; tempo total: ${totals ? fmtDur(totals.timeTotalMin * 60) : "N/D"}.`
+    );
+    for (const diagnostic of reference.diagnostics) lines.push(`- Diagnóstico: ${text(diagnostic)}`);
+    lines.push("", "### Configuração humana preservada", "");
+    // Indentation keeps imported strings from creating Markdown fences or active HTML.
+    lines.push(
+      ...JSON.stringify(reference.route, null, 2)
+        .split("\n")
+        .map((line) => `    ${line}`),
+      ""
+    );
+  }
   lines.push("## 2. Parâmetros e Variáveis de Cálculo");
   lines.push("");
 

```

### __utilidades-back-office__/routing-lab/core/types.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/core/types.ts b/__utilidades-back-office__/routing-lab/core/types.ts
index 8cc21e2..b4e0e44 100644
--- a/__utilidades-back-office__/routing-lab/core/types.ts
+++ b/__utilidades-back-office__/routing-lab/core/types.ts
@@ -22,6 +22,8 @@ export interface NormalizedPackage {
   readonly trackingNumber?: string;
   readonly sequence?: number;
   readonly addressRaw?: string;
+  /** Coluna "Location Type" da planilha, como veio. Só apresentação: é o fallback de resolveLocationType do app normal. */
+  readonly locationType?: string;
   readonly originalIndex?: number;
   readonly deliveryUnitKey?: string;
 }

```

