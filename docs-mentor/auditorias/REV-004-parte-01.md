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

### .mentor/scripts/cobertura-incremental.ts

```diff
diff --git a/.mentor/scripts/cobertura-incremental.ts b/.mentor/scripts/cobertura-incremental.ts
index 8ec2f45..9633ef9 100644
--- a/.mentor/scripts/cobertura-incremental.ts
+++ b/.mentor/scripts/cobertura-incremental.ts
@@ -94,6 +94,8 @@ function herancaValida(fonte: FonteDeCobertura, revisao: RevisaoIncremental, cam
 
 export function arquivoExigeRevisao(caminho: string): boolean {
   const p = caminho.replace(/\\/g, '/')
+  // These requirement indexes are generated views, already omitted by auditar preparar.
+  if (p === 'docs-mentor/requisitos/implementados.md' || p === 'docs-mentor/requisitos/pendentes.md') return false
   if (p.startsWith('docs-mentor/tarefas/') || p.startsWith('docs-mentor/auditorias/') || p.startsWith('docs-mentor/.evidencias/')) return false
   if (p === 'docs-mentor/contexto.json') return true
   if (p.startsWith('docs-mentor/')) return /\.test\.[cm]?[jt]sx?$/.test(p) || /^(docs-mentor\/(requisitos|adrs|padroes-de-stack|arquitetura\/ADR)\/)/.test(p)

```

### __utilidades-back-office__/routing-lab/browser/importExport.test.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/importExport.test.ts b/__utilidades-back-office__/routing-lab/browser/importExport.test.ts
index 9fde03b..b56f503 100644
--- a/__utilidades-back-office__/routing-lab/browser/importExport.test.ts
+++ b/__utilidades-back-office__/routing-lab/browser/importExport.test.ts
@@ -1,12 +1,92 @@
 import { describe, it, expect } from "vitest";
 import { exportExperimentPackage, importExperimentPackage, LAB_EXPERIMENT_PACKAGE_FORMAT, LAB_EXPERIMENT_PACKAGE_V1_FORMAT, LAB_EXPERIMENT_PACKAGE_V2_FORMAT } from "./importExport";
-import { createIndividualScenario } from "../core/scenario";
+import { createIndividualScenario, projectExecutableScenario } from "../core/scenario";
+import { parseScenarioJson } from "./scenarioImport";
 import { canonicalJsonStringify, createLabRunManifest, sha256 } from "../core/manifest";
 import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
 import type { FormulaDefinition } from "../formulas/definition";
 import type { LabStop } from "../core/types";
 
 describe("browser/importExport.ts - Intercâmbio de Pacotes Offline", () => {
+  it.each([LAB_EXPERIMENT_PACKAGE_V1_FORMAT, LAB_EXPERIMENT_PACKAGE_V2_FORMAT])("retains optional visual origin through %s checksums", (format) => {
+    const visual = createIndividualScenario({
+      id: "reference-roundtrip",
+      title: "Reference",
+      importOrigin: "configured-route",
+      deliveries: [{ pointId: "a", coordinate: { lat: 0, lng: 0 } }],
+      referenceRoute: {
+        routeName: "Human",
+        stops: [],
+        sequence: [],
+        orderSource: "points",
+        diagnostics: [],
+        coverage: {
+          plannedDeliveryIds: [],
+          unplannedDeliveryIds: ["del_a"],
+          isComplete: false,
+          isPartial: false,
+          isEmpty: true,
+          universeDeliveryCount: 1,
+          plannedDeliveryCount: 0,
+          unknownUniverse: false,
+        },
+      },
+    });
+    const manifest = createLabRunManifest({
+      runId: "reference-package",
+      scenario: visual,
+      roadGraphFingerprint: "g",
+      endpoints: visual.endpoints,
+      formula: PRESET_VEHICLE_DISTANCE,
+      status: "completed",
+      attempts: [],
+    });
+    const json = exportExperimentPackage(manifest, visual, { format });
+    expect(importExperimentPackage(json).scenario).toEqual(JSON.parse(JSON.stringify(visual)));
+    const changed = JSON.parse(json);
+    changed.scenario.referenceRoute.routeName = "Tampered";
+    expect(() => importExperimentPackage(JSON.stringify(changed))).toThrow();
+  });
+  it.each([LAB_EXPERIMENT_PACKAGE_V1_FORMAT, LAB_EXPERIMENT_PACKAGE_V2_FORMAT])("preserves legacy operational partitions but isolates explicit human origins through %s", (format) => {
+    const stops: LabStop[] = [{ id: "fixed", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_a"], packageCount: 1, kind: "singleton" }];
+    const legacy = createIndividualScenario({
+      id: "legacy-fixed",
+      title: "Legacy",
+      deliveries: [{ pointId: "a", coordinate: { lat: 0, lng: 0 } }],
+      stops,
+      referenceRoute: {
+        routeName: "Visual",
+        stops,
+        sequence: ["del_a"],
+        coverage: {
+          plannedDeliveryIds: ["del_a"],
+          unplannedDeliveryIds: [],
+          isComplete: true,
+          isPartial: false,
+          isEmpty: false,
+          universeDeliveryCount: 1,
+          plannedDeliveryCount: 1,
+          unknownUniverse: false,
+        },
+      },
+    });
+    for (const origin of [undefined, "configured-route"] as const) {
+      const source = { ...legacy, importOrigin: origin };
+      const manifest = createLabRunManifest({
+        runId: "partition-roundtrip",
+        scenario: source,
+        roadGraphFingerprint: "g",
+        endpoints: source.endpoints,
+        formula: PRESET_VEHICLE_DISTANCE,
+        status: "completed",
+        attempts: [],
+      });
+      const parsed = parseScenarioJson(exportExperimentPackage(manifest, source, { format })).scenario;
+      expect(parsed.importOrigin).toBe(origin ?? "lab-experiment");
+      expect(projectExecutableScenario(parsed).stops).toEqual(origin ? undefined : stops);
+      expect(projectExecutableScenario(parsed).referenceRoute).toBeUndefined();
+    }
+  });
   const scenario = createIndividualScenario({
     id: "scen_pkg_1",
     title: "Cenário de Exportação",

```

### __utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts b/__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts
index 808bd84..ad11d12 100644
--- a/__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts
+++ b/__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts
@@ -1,12 +1,92 @@
 import { describe, expect, it } from "vitest";
-import { parseScenarioJson } from "./scenarioImport";
+import { readFileSync } from "node:fs";
+import { parseScenarioFile, parseScenarioJson } from "./scenarioImport";
 import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
 import { exportExperimentPackage, LAB_EXPERIMENT_PACKAGE_FORMAT } from "./importExport";
 import { createIndividualScenario } from "../core/scenario";
-import { createLabRunManifest } from "../core/manifest";
+import { canonicalJsonStringify, createLabRunManifest, sha256 } from "../core/manifest";
 import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
 
 describe("scenarioImport.ts", () => {
+  it("normalizes the real JSON and spreadsheet pair without logging personal payloads", async () => {
+    const dir = "__utilidades-back-office__/romaneios/25-09-26/";
+    const json = parseScenarioJson(readFileSync(dir + "2026-09-25-9D6V-IPANEMA.json", "utf8")).scenario;
+    const fileName = "25-09-2026 THIAGO SILVA RODRIGUES.xlsx";
+    const bytes = readFileSync(dir + fileName);
+    const raw = (await parseScenarioFile(new File([new Uint8Array(bytes)], fileName))).scenario;
+    // Comparing digests avoids exposing addresses and tracking codes on CI assertion failure.
+    const fingerprint = (s: typeof json) => sha256(canonicalJsonStringify({ deliveries: s.deliveries, importedOrder: s.importedOrder, endpoints: s.endpoints }));
+    expect(fingerprint(json)).toBe(fingerprint(raw));
+    expect(raw.importOrigin).toBe("raw-manifest");
+    expect(raw.referenceRoute).toBeUndefined();
+    expect(json.referenceRoute?.sourceRoute?.stops).toHaveLength(13);
+  });
+  it("keeps configured order and groups out of the executable universe", () => {
+    const payload = {
+      schema: ROUTE_EXPORT_SCHEMA_V1,
+      version: 1,
+      manifestId: "isolated",
+      routeName: "Reference",
+      points: [
+        { id: "a", lat: -22.95, lng: -43.19, address: "Casa", packageCount: 1, packages: [{ id: "pa" }] },
+        { id: "b", lat: -22.96, lng: -43.2, address: "Loja", packageCount: 1, packages: [{ id: "pb" }] },
+      ],
+      route: { startPoint: { lat: -22.94, lng: -43.18 }, stops: [{ id: "human", order: 1, vehicleStop: { lat: -22.94, lng: -43.18 }, pointIds: ["b", "a"], reversed: true, radiusMeters: 80 }] },
+    };
+    const scenario = parseScenarioJson(JSON.stringify(payload)).scenario;
+    expect(scenario.importedOrder).toEqual(["del_a", "del_b"]);
+    expect(scenario.stops).toBeUndefined();
+    expect(scenario.endpoints).toEqual({ start: { kind: "free" }, end: { kind: "free" } });
+    expect(scenario.referenceRoute?.sequence).toEqual(["del_b", "del_a"]);
+    expect(scenario.importOrigin).toBe("configured-route");
+    expect(scenario.referenceRoute?.sourceRoute?.stops[0]).toMatchObject({ reversed: true, radiusMeters: 80, pointIds: ["b", "a"] });
+    expect(scenario.referenceRoute?.orderSource).toBe("points");
+  });
+
+  it("uses original rows independently of reference membership and preserves all packages", () => {
+    const rows = [
+      { Latitude: -22.95, Longitude: -43.19, "Destination Address": "Casa", "SPX TN": "pa" },
+      { Latitude: -22.95, Longitude: -43.19, "Destination Address": "Casa", "SPX TN": "pa2" },
+      { Latitude: -22.96, Longitude: -43.2, "Destination Address": "Loja", "SPX TN": "pb" },
+    ];
+    const payload = {
+      schema: ROUTE_EXPORT_SCHEMA_V1,
+      version: 1,
+      manifestId: "rows",
+      routeName: "Rows",
+      rows,
+      points: [{ id: "human_b", lat: -22.96, lng: -43.2, address: "Loja", packages: [{ id: "pb" }] }],
+      route: { stops: [{ id: "s", order: 1, vehicleStop: { lat: -22.96, lng: -43.2 }, pointIds: ["human_b"] }] },
+    };
+    const imported = parseScenarioJson(JSON.stringify(payload)).scenario;
+    expect(imported.deliveries.map((d) => d.packages.map((p) => p.id))).toEqual([["pa", "pa2"], ["pb"]]);
+    expect(imported.referenceRoute?.sequence).toEqual([imported.deliveries[1].id]);
+    expect(imported.referenceRoute?.coverage.unplannedDeliveryIds).toEqual([imported.deliveries[0].id]);
+    expect(imported.referenceRoute?.coverage.isPartial).toBe(true);
+    expect(imported.referenceRoute?.orderSource).toBe("rows");
+    const changed = parseScenarioJson(JSON.stringify({ ...payload, route: { ...payload.route, stops: [] } })).scenario;
+    expect(changed.deliveries).toEqual(imported.deliveries);
+    expect(changed.importedOrder).toEqual(imported.importedOrder);
+    expect(changed.endpoints).toEqual(imported.endpoints);
+  });
+
+  it("diagnoses unknown and repeated reference members without inventing deliveries", () => {
+    const payload = {
+      schema: ROUTE_EXPORT_SCHEMA_V1,
+      version: 1,
+      manifestId: "invalid",
+      routeName: "Invalid",
+      points: [{ id: "a", lat: -22.95, lng: -43.19, address: "Casa", packages: [{ id: "pa" }] }],
+      route: { stops: [{ id: "s", order: 1, vehicleStop: { lat: -22.95, lng: -43.19 }, pointIds: ["a", "a", "missing"] }] },
+    };
+    const imported = parseScenarioJson(JSON.stringify(payload)).scenario;
+    expect(imported.deliveries).toHaveLength(1);
+    expect(imported.referenceRoute?.coverage.isComplete).toBe(false);
+    expect(imported.referenceRoute?.coverage.plannedDeliveryCount).toBe(1);
+    expect(imported.referenceRoute?.diagnostics).toHaveLength(2);
+    expect(imported.referenceRoute?.sourceRoute?.stops[0].pointIds).toEqual(["a", "a", "missing"]);
+    expect(() => parseScenarioJson(JSON.stringify({ ...payload, route: { stops: [{ ...payload.route.stops[0], vehicleStop: { lat: null, lng: -43.19 } }] } }))).toThrow();
+  });
   it("importa com sucesso um roteiro exportado de rota única do app (formato HWGA)", () => {
     const exportedRoute = {
       schema: ROUTE_EXPORT_SCHEMA_V1,
@@ -59,10 +139,10 @@ describe("scenarioImport.ts", () => {
 
     expect(result.formatDetected).toBe("eu-roteirizo/roteiro/v1");
     expect(result.scenario.deliveries).toHaveLength(2);
-    expect(result.scenario.deliveries[0].pointId).toBe("pt_2");
-    expect(result.scenario.deliveries[1].pointId).toBe("pt_1");
-    expect(result.scenario.importedOrder).toEqual(["del_pt_2", "del_pt_1"]);
-    expect(result.scenario.deliveries[1].packages).toHaveLength(2);
+    expect(result.scenario.deliveries[0].pointId).toBe("pt_1");
+    expect(result.scenario.deliveries[1].pointId).toBe("pt_2");
+    expect(result.scenario.importedOrder).toEqual(["del_pt_1", "del_pt_2"]);
+    expect(result.scenario.deliveries[0].packages).toHaveLength(2);
   });
 
   it("importa pacote exportado do laboratório", () => {
@@ -296,7 +376,7 @@ describe("scenarioImport.ts", () => {
     expect(ref.coverage.isEmpty).toBe(false);
   });
 
-  it("preserva ponto de início do roteiro exportado para alinhamento de receitas", () => {
+  it("preserva início na referência sem configurar extremos das receitas", () => {
     const exportedWithStart = {
       schema: ROUTE_EXPORT_SCHEMA_V1,
       version: 1,
@@ -323,8 +403,8 @@ describe("scenarioImport.ts", () => {
     expect(res.scenario.referenceRoute?.startEndpoint?.kind).toBe("externalCoordinate");
     expect(res.scenario.referenceRoute?.startEndpoint?.externalCoordinate).toEqual({ lat: -22.91, lng: -43.15 });
 
-    // O cenário inicializa endpoints.start com esse ponto para permitir que outras receitas partam do mesmo local
-    expect(res.scenario.endpoints.start.kind).toBe("externalCoordinate");
-    expect(res.scenario.endpoints.start.externalCoordinate).toEqual({ lat: -22.91, lng: -43.15 });
+    // Executable endpoints remain neutral, independently of the human start.
+    expect(res.scenario.endpoints.start.kind).toBe("free");
+    expect(res.scenario.endpoints.start.externalCoordinate).toBeUndefined();
   });
 });

```

