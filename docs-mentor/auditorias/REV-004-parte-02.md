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

### __utilidades-back-office__/routing-lab/browser/scenarioImport.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/scenarioImport.ts b/__utilidades-back-office__/routing-lab/browser/scenarioImport.ts
index 30103ee..63e9f56 100644
--- a/__utilidades-back-office__/routing-lab/browser/scenarioImport.ts
+++ b/__utilidades-back-office__/routing-lab/browser/scenarioImport.ts
@@ -2,8 +2,8 @@
  * browser/scenarioImport.ts - Adaptador inteligente de importação de cenários para o laboratório.
  *
  * Suporta múltiplos formatos:
- * 1. 'eu-roteirizo/roteiro/v1': Roteiro exportado da tela oficial (ex: HWGA, rota única),
- *    preservando a ordem humana otimizada das paradas em 'importedOrder'.
+ * 1. 'eu-roteirizo/roteiro/v1': preserves the configured route as a visual reference.
+ *    Executable deliveries and importedOrder come from original rows or points, independently of human stops.
  * 2. 'eu-roteirizo/lab-experiment/v1': Pacote completo do laboratório.
  * 3. Cenário JSON com array 'deliveries'.
  * 4. Planilha ou JSON de romaneio bruto:
@@ -19,6 +19,8 @@ import { importExperimentPackage, LAB_EXPERIMENT_PACKAGE_FORMAT, LAB_EXPERIMENT_
 import { processExcelFile } from "../../../src/utils/excelProcessor";
 import { buildDeliveryPoints } from "../../../src/utils/routing/points";
 import { normalizeColumnKeys } from "../../../src/utils/normalizeColumns";
+import { parseAndValidateRouteJson } from "../../../src/services/routeExport";
+import { normalizeRoutingConfig } from "../../../src/types/routing";
 import { COLUMN_NAMES } from "../../../src/constants";
 import type { RowData } from "../../../src/types";
 
@@ -227,6 +229,7 @@ export function convertDeliveryPointsToScenario(
     },
     atCodes: inferredAtCodes.length > 0 ? inferredAtCodes : undefined,
     sourceFileName: extraInfo?.sourceFileName,
+    importOrigin: "raw-manifest",
   });
 
   const routeDetail = extraInfo?.routeName
@@ -360,146 +363,130 @@ export function parseScenarioJson(jsonString: string, fileName = "arquivo.json")
 
   // 1. Formato Roteiro Exportado da Aplicação Principal (eu-roteirizo/roteiro/v1)
   if (data.schema === ROUTE_EXPORT_SCHEMA_V1 || (data.route && Array.isArray((data.route as { stops?: unknown[] })?.stops))) {
+    // Validate using the normal app contract; legacy unversioned exports retain their existing compatibility path.
+    if (data.schema === ROUTE_EXPORT_SCHEMA_V1 && typeof data.manifestId === "string") {
+      const validation = parseAndValidateRouteJson(jsonString);
+      if (!validation.ok) throw new Error(validation.error);
+    }
     const payload = data as unknown as ExportedRoutePayloadV1;
     const routeName = payload.routeName || "Rota Importada";
-    const stops = payload.route?.stops ?? [];
     const points = payload.points ?? [];
-    const pointsMap = new Map(points.map((p) => [p.id, p]));
-
-    const rawDeliveries: RawDeliveryInput[] = [];
-    const seenPointIds = new Set<string>();
-
-    // 1.1 Constrói as paradas do laboratório (LabStop) a partir do roteiro exportado
-    const labStops: LabStop[] = [];
-    for (let sIdx = 0; sIdx < stops.length; sIdx++) {
-      const stop = stops[sIdx];
-      const pointIds = stop.pointIds ?? [];
-      const deliveryIds: string[] = [];
-
-      for (const pid of pointIds) {
-        deliveryIds.push(`del_${pid}`);
-        if (!seenPointIds.has(pid)) {
-          seenPointIds.add(pid);
-          const pt = pointsMap.get(pid);
-          if (pt) {
-            rawDeliveries.push({
-              pointId: pt.id,
-              coordinate: { lat: pt.lat, lng: pt.lng },
-              roadProjection: { position: { lat: pt.lat, lng: pt.lng } },
-              estimatedAccessMeters: 0,
-              packages: pt.packages?.map((pkg: { id: string }) => ({ id: pkg.id })) ?? [{ id: `pkg_${pt.id}` }],
-              importedSequence: rawDeliveries.length + 1,
-              notes: pt.address,
-            });
-          }
+    const stops = payload.route?.stops ?? [];
+    const sourceRows = payload.rows?.length ? payload.rows : payload.routes?.[routeName];
+    const rowPoints = sourceRows?.length ? buildDeliveryPoints(normalizeColumnKeys(sourceRows)) : [];
+    if (sourceRows?.length && rowPoints.length === 0) throw new Error("As linhas originais do roteiro não contêm pontos válidos.");
+    const sourcePoints = rowPoints.length ? rowPoints : points;
+    const diagnostics: string[] = [];
+    const finiteCoordinate = (point: { lat: number; lng: number }) => Number.isFinite(point.lat) && Number.isFinite(point.lng);
+    if (sourcePoints.some((point) => !finiteCoordinate(point))) throw new Error("Roteiro contém coordenadas de entrega inválidas.");
+    const base = rowPoints.length
+      ? convertDeliveryPointsToScenario(rowPoints, routeName, { sourceFileName: payload.meta?.manifestFileName || fileName }).scenario
+      : createIndividualScenario({
+          id: "route_points",
+          title: routeName,
+          deliveries: points.map((pt, index) => ({
+            pointId: pt.id,
+            coordinate: { lat: pt.lat, lng: pt.lng },
+            notes: pt.address,
+            importedSequence: index + 1,
+            packages: pt.packages?.length ? pt.packages.map((pkg) => ({ id: pkg.id, trackingNumber: pkg.tracking, addressRaw: pt.address, originalIndex: index + 1 })) : [{ id: "pkg_" + pt.id }],
+          })),
+        });
+    if (base.deliveries.length === 0) throw new Error("Roteiro exportado não contém pontos de entrega válidos.");
+    const locationKey = (point: { lat: number; lng: number }) => point.lat.toFixed(5) + "," + point.lng.toFixed(5);
+    const deliveryByLocation = new Map(base.deliveries.map((d) => [locationKey(d.coordinate), d.id]));
+    const deliveryByPointId = new Map(base.deliveries.map((d) => [d.pointId, d.id]));
+    const importedIdMap = new Map(points.map((pt) => [pt.id, deliveryByPointId.get(pt.id) ?? deliveryByLocation.get(locationKey(pt))]));
+    const deliveryMap = new Map(base.deliveries.map((d) => [d.id, d]));
+    const seenMembers = new Set<string>();
+    const seenStops = new Set<string>();
+    const labStops: LabStop[] = stops.map((stop, index) => {
+      if (!stop.vehicleStop || !finiteCoordinate(stop.vehicleStop)) throw new Error("Parada da referência contém âncora inválida.");
+      if (!Array.isArray(stop.pointIds)) throw new Error("Parada da referência sem membros válidos.");
+      const id = stop.id || "stop_" + (index + 1);
+      if (seenStops.has(id)) throw new Error("ID de parada duplicado na referência.");
+      seenStops.add(id);
+      const deliveryIds = stop.pointIds.map((pid) => {
+        const deliveryId = importedIdMap.get(pid) ?? deliveryByPointId.get(pid);
+        if (!deliveryId) {
+          diagnostics.push("Ponto da referência ausente do universo: " + pid);
+          return "unresolved_" + pid;
         }
-      }
-
-      const stopPackageCount = pointIds.reduce((acc, pid) => {
-        const pt = pointsMap.get(pid);
-        return acc + (pt?.packageCount ?? pt?.packages?.length ?? 1);
-      }, 0);
-
-      labStops.push({
-        id: stop.id || `stop_${sIdx + 1}`,
-        anchor: stop.vehicleStop ? { position: { lat: stop.vehicleStop.lat, lng: stop.vehicleStop.lng } } : { position: { lat: 0, lng: 0 } },
+        if (seenMembers.has(deliveryId)) diagnostics.push("Entrega repetida na referência: " + pid);
+        seenMembers.add(deliveryId);
+        return deliveryId;
+      });
+      return {
+        id,
+        anchor: { position: { ...stop.vehicleStop } },
         deliveryIds,
-        packageCount: stopPackageCount,
+        packageCount: deliveryIds.reduce((sum, id) => sum + (deliveryMap.get(id)?.packages.length ?? 0), 0),
         kind: deliveryIds.length > 1 ? "grouped" : "singleton",
-        importedSequence: stop.order ?? sIdx + 1,
-      });
-    }
-
-    // 1.2 Adiciona pontos do romaneio não planejados no roteiro exportado ao universo de entregas
-    for (const pt of points) {
-      if (!seenPointIds.has(pt.id)) {
-        seenPointIds.add(pt.id);
-        rawDeliveries.push({
-          pointId: pt.id,
-          coordinate: { lat: pt.lat, lng: pt.lng },
-          roadProjection: { position: { lat: pt.lat, lng: pt.lng } },
-          estimatedAccessMeters: 0,
-          packages: pt.packages?.map((pkg: { id: string }) => ({ id: pkg.id })) ?? [{ id: `pkg_${pt.id}` }],
-          importedSequence: rawDeliveries.length + 1,
-          notes: pt.address,
-        });
-      }
-    }
-
-    if (rawDeliveries.length === 0) {
-      throw new Error(`Roteiro exportado "${routeName}" não contém pontos de entrega válidos.`);
-    }
-
-    // 1.3 Extrai o ponto de início do roteiro exportado para permitir alinhamento entre receitas
-    const startCoord = payload.route?.startPoint
-      ? { lat: payload.route.startPoint.lat, lng: payload.route.startPoint.lng }
-      : stops[0]?.vehicleStop
-        ? { lat: stops[0].vehicleStop.lat, lng: stops[0].vehicleStop.lng }
-        : undefined;
-
-    const startEndpoint: EndpointPolicy | undefined = startCoord
-      ? {
-          kind: "externalCoordinate",
-          externalCoordinate: startCoord,
-          roadProjection: { position: startCoord },
-        }
-      : undefined;
-
-    // 1.4 Cobertura da referência do roteiro exportado
-    const plannedDeliveryIds = Array.from(new Set(labStops.flatMap((s) => s.deliveryIds)));
-    const plannedSet = new Set(plannedDeliveryIds);
-    const unplannedDeliveryIds = rawDeliveries.map((d) => `del_${d.pointId}`).filter((id) => !plannedSet.has(id));
-
-    const isComplete = unplannedDeliveryIds.length === 0 && labStops.length > 0;
-    const isPartial = plannedDeliveryIds.length > 0 && unplannedDeliveryIds.length > 0;
-    const isEmpty = labStops.length === 0;
-
+        importedSequence: stop.order ?? index + 1,
+      };
+    });
+    const plannedDeliveryIds = Array.from(seenMembers);
+    const unplannedDeliveryIds = base.deliveries.map((d) => d.id).filter((id) => !seenMembers.has(id));
+    const startCoord = payload.route?.startPoint;
+    if (startCoord && !finiteCoordinate(startCoord)) throw new Error("Início da referência contém coordenadas inválidas.");
+    const startEndpoint: EndpointPolicy | undefined = startCoord ? { kind: "externalCoordinate", externalCoordinate: { ...startCoord }, roadProjection: { position: { ...startCoord } } } : undefined;
     const sourceFileName = payload.meta?.manifestFileName || fileName;
-
+    // Keep only presentation fields, not the complete spreadsheet payload, in the human snapshot.
+    const presentationPoints = points.length ? points : rowPoints;
     const referenceRoute: ExportedRouteReference = {
       routeName,
       stops: labStops,
-      sequence: labStops.flatMap((s) => s.deliveryIds),
+      sequence: labStops.flatMap((stop) => stop.deliveryIds),
       coverage: {
         plannedDeliveryIds,
         unplannedDeliveryIds,
-        isComplete,
-        isPartial,
-        isEmpty,
-        universeDeliveryCount: rawDeliveries.length,
+        isComplete: unplannedDeliveryIds.length === 0 && labStops.length > 0 && diagnostics.length === 0,
+        isPartial: plannedDeliveryIds.length > 0 && (unplannedDeliveryIds.length > 0 || diagnostics.length > 0),
+        isEmpty: labStops.length === 0,
+        universeDeliveryCount: base.deliveries.length,
         plannedDeliveryCount: plannedDeliveryIds.length,
-        unknownUniverse: stops.length === 0,
+        unknownUniverse: false,
       },
       startEndpoint,
       sourceFileName,
       exportedAt: payload.exportedAt,
+      orderSource: rowPoints.length ? "rows" : "points",
+      diagnostics,
+      sourceRoute: { ...payload.route, config: normalizeRoutingConfig(payload.route?.config), stops: stops.map((stop) => ({ ...stop, pointIds: [...stop.pointIds] })) },
+      sourcePoints: presentationPoints.map((point) => ({
+        ...point,
+        packages: (point.packages ?? []).map((pkg) => ({
+          id: pkg.id,
+          tracking: pkg.tracking,
+          rawData: {
+            [COLUMN_NAMES.DESTINATION_ADDRESS]: pkg.rawData?.[COLUMN_NAMES.DESTINATION_ADDRESS] ?? point.address,
+            [COLUMN_NAMES.LOCATION_TYPE]: pkg.rawData?.[COLUMN_NAMES.LOCATION_TYPE] ?? "",
+          },
+        })),
+      })),
     };
-
-    const atCodesFromRows = payload.rows ? extractAtCodesFromRows(payload.rows) : [];
-    const directAt = payload.meta?.at ? [payload.meta.at.trim()] : [];
-    const manifestAt = payload.manifestId && /^AT/i.test(payload.manifestId) ? [payload.manifestId.trim()] : [];
-    const combinedAts = Array.from(new Set([...directAt, ...manifestAt, ...atCodesFromRows]));
-
-    const scenario = createIndividualScenario({
-      id: `route_${payload.manifestId || Date.now()}_${routeName.replace(/\s+/g, "_")}`,
-      title: `Roteiro: ${routeName} (${rawDeliveries.length} entregas)`,
-      deliveries: rawDeliveries,
-      endpoints: {
-        start: startEndpoint ?? { kind: "free" },
-        end: { kind: "free" },
-      },
-      atCodes: combinedAts.length > 0 ? combinedAts : undefined,
-      sourceFileName,
+    const atCodes = Array.from(
+      new Set([
+        ...(sourceRows ? extractAtCodesFromRows(sourceRows) : []),
+        ...(payload.meta?.at ? [payload.meta.at.trim()] : []),
+        ...(payload.manifestId && /^AT/i.test(payload.manifestId) ? [payload.manifestId.trim()] : []),
+      ])
+    );
+    const scenario: Scenario = {
+      ...base,
+      id: "route_" + (payload.manifestId || Date.now()) + "_" + routeName.replace(/\s+/g, "_"),
+      title: "Roteiro: " + routeName + " (" + base.deliveries.length + " entregas)",
+      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
+      stops: undefined,
+      importOrigin: "configured-route",
       referenceRoute,
-      stops: labStops,
-    });
-
-    console.info(`[routing-lab] Roteiro exportado "${routeName}" importado com sucesso: ${rawDeliveries.length} entregas (${labStops.length} paradas na referência).`);
-
+      sourceFileName,
+      atCodes: atCodes.length ? atCodes : undefined,
+    };
     return {
       scenario,
       formatDetected: "eu-roteirizo/roteiro/v1",
-      description: `Roteiro exportado "${routeName}" com ${rawDeliveries.length} entregas no universo e ${labStops.length} paradas na referência. Ponto de partida ${startCoord ? "preservado para alinhamento justo" : "livre"}.`,
+      description: "Roteiro configurado preservado como referência visual; universo bruto independente com " + base.deliveries.length + " entregas. Extremos das receitas livres.",
     };
   }
 
@@ -508,7 +495,8 @@ export function parseScenarioJson(jsonString: string, fileName = "arquivo.json")
     // Delega obrigatoriamente para importExperimentPackage, que valida checksum SHA-256 e integridade estrutural
     const { scenario } = importExperimentPackage(jsonString);
     return {
-      scenario,
+      // Legacy experiment packages preserve their saved operational partition; explicit human origins stay isolated.
+      scenario: { ...scenario, importOrigin: scenario.importOrigin ?? "lab-experiment" },
       formatDetected: String(data.format),
       description: `Pacote de experimento com cenário "${scenario.title}" (${scenario.deliveries.length} entregas).`,
     };
@@ -521,6 +509,7 @@ export function parseScenarioJson(jsonString: string, fileName = "arquivo.json")
       id: (typeof data.id === "string" ? data.id : null) ?? `scenario_${Date.now()}`,
       title: (typeof data.title === "string" ? data.title : null) ?? fileName,
       deliveries: rawDeliveries,
+      importOrigin: "raw-manifest",
       atCodes: Array.isArray(data.atCodes) ? (data.atCodes as string[]) : undefined,
       sourceFileName: typeof data.sourceFileName === "string" ? data.sourceFileName : fileName,
     });

```

### __utilidades-back-office__/routing-lab/browser/storage.test.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/storage.test.ts b/__utilidades-back-office__/routing-lab/browser/storage.test.ts
index dbe3fc1..9fc4eca 100644
--- a/__utilidades-back-office__/routing-lab/browser/storage.test.ts
+++ b/__utilidades-back-office__/routing-lab/browser/storage.test.ts
@@ -12,6 +12,8 @@ import {
   isStorageQuotaExceeded,
   resetQuotaStatus,
   simulateStorageQuotaErrorForTest,
+  saveScenario,
+  getScenario,
   LAB_DATABASE_NAME,
   LAB_STORES,
   saveActiveLabSession,
@@ -24,6 +26,35 @@ import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
 import { openDB } from "idb";
 
 describe("browser/storage.ts - Persistência Isolada em IndexedDB", () => {
+  it("persists a visual reference without creating a run or an operational partition", async () => {
+    const scenario = createIndividualScenario({
+      id: "human-source",
+      title: "Human source",
+      importOrigin: "configured-route",
+      deliveries: [{ pointId: "a", coordinate: { lat: 0, lng: 0 } }],
+      referenceRoute: {
+        routeName: "Saved route",
+        stops: [],
+        sequence: [],
+        diagnostics: ["Partial"],
+        orderSource: "points",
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
+    await saveScenario(scenario);
+    expect(await getScenario(scenario.id)).toEqual(scenario);
+    expect((await getScenario(scenario.id))?.stops).toBeUndefined();
+    expect(await listLabRuns()).toEqual([]);
+  });
   const scenario = createIndividualScenario({
     id: "scen_storage_1",
     title: "Cenário Persistência",

```

### __utilidades-back-office__/routing-lab/core/runner.test.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/core/runner.test.ts b/__utilidades-back-office__/routing-lab/core/runner.test.ts
index 9ed292f..37c9343 100644
--- a/__utilidades-back-office__/routing-lab/core/runner.test.ts
+++ b/__utilidades-back-office__/routing-lab/core/runner.test.ts
@@ -40,6 +40,64 @@ describe("core/runner.ts - Executor Sequencial Repetível do Laboratório", () =
     ],
   });
 
+  it("does not inherit human groups in direct runner calls", async () => {
+    const humanStop = { id: "human", anchor: { position: scenario.deliveries[0].coordinate }, deliveryIds: scenario.importedOrder, packageCount: 3, kind: "grouped" as const };
+    const referenceRoute = {
+      routeName: "Human",
+      stops: [humanStop],
+      sequence: scenario.importedOrder,
+      coverage: {
+        plannedDeliveryIds: scenario.importedOrder,
+        unplannedDeliveryIds: [],
+        isComplete: true,
+        isPartial: false,
+        isEmpty: false,
+        universeDeliveryCount: 3,
+        plannedDeliveryCount: 3,
+        unknownUniverse: false,
+      },
+    };
+    const request = { runId: "isolation", scenario, roadProvider, roadGraphFingerprint: "graph", recipes: [registry.getRecipe("nearest-neighbor-grouped-v1")!], formula: PRESET_VEHICLE_DISTANCE };
+    const baseline = await executeLabRun(request);
+    const imported = await executeLabRun({ ...request, scenario: { ...scenario, stops: [humanStop], referenceRoute } });
+    expect(imported.attempts[0].stops).toEqual(baseline.attempts[0].stops);
+    expect(imported.attempts[0].routeSequence).toEqual(baseline.attempts[0].routeSequence);
+    expect(imported.attempts[0].metrics).toEqual(baseline.attempts[0].metrics);
+    const explicit = await executeLabRun({ ...request, stops: [humanStop], scenario: { ...scenario, referenceRoute } });
+    expect(explicit.attempts[0].stops).toEqual([humanStop]);
+    expect(explicit.attempts[0].comparisonContext?.fixedPartitionFingerprint).toBeDefined();
+    const experiment = await executeLabRun({ ...request, scenario: { ...scenario, stops: [humanStop], referenceRoute, importOrigin: "lab-experiment" } });
+    expect(experiment.attempts[0].stops).toEqual([humanStop]);
+    expect(experiment.attempts[0].comparisonContext?.fixedPartitionFingerprint).toBe(explicit.attempts[0].comparisonContext?.fixedPartitionFingerprint);
+  });
+
+  it("keeps physical results invariant across human metadata for both modalities", async () => {
+    const stop = { id: "human", anchor: { position: scenario.deliveries[0].coordinate }, deliveryIds: [...scenario.importedOrder].reverse(), packageCount: 3, kind: "grouped" as const };
+    const referenceRoute = {
+      routeName: "Human",
+      stops: [stop],
+      sequence: stop.deliveryIds,
+      coverage: {
+        plannedDeliveryIds: scenario.importedOrder,
+        unplannedDeliveryIds: [],
+        isComplete: true,
+        isPartial: false,
+        isEmpty: false,
+        universeDeliveryCount: 3,
+        plannedDeliveryCount: 3,
+        unknownUniverse: false,
+      },
+    };
+    const recipes = [registry.getRecipe("imported-order-individual")!, registry.getRecipe("nearest-neighbor-grouped-v1")!];
+    const request = { runId: "same-seed", scenario, roadProvider, roadGraphFingerprint: "graph", recipes, formula: PRESET_MODELED_TIME, seed: 12 };
+    const baseline = await executeLabRun(request);
+    const variant = await executeLabRun({ ...request, scenario: { ...scenario, referenceRoute, stops: [stop], importOrigin: "configured-route" } });
+    const comparable = (manifest: typeof baseline) => manifest.attempts.map((a) => ({ sequence: a.routeSequence, stops: a.stops, metrics: a.metrics, score: a.score, context: a.comparisonContext }));
+    expect(comparable(variant)).toEqual(comparable(baseline));
+    expect(variant.scenario?.referenceRoute).toBeUndefined();
+    expect(variant.attempts.every((a) => a.comparisonRole === "candidate")).toBe(true);
+  });
+
   it("immutable operational comparison", async () => {
     const request = { runId: "immutable", scenario, roadProvider, roadGraphFingerprint: "graph", recipes: [registry.getRecipe("nearest-neighbor-road-v1")!], formula: PRESET_VEHICLE_DISTANCE };
     const manifest = await executeLabRun(request);

```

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

