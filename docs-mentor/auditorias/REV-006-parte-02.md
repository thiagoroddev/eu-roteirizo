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

### __utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx b/__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx
index 89790d1..caf2ddb 100644
--- a/__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx
+++ b/__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx
@@ -28,6 +28,8 @@ import { deriveScenarioSubset } from "../core/comparisonScope";
 import type { GroupingConfig } from "../core/grouping";
 import { createRecipeSnapshot } from "../core/recipe";
 import { checkRecipeCompatibility } from "../core/capabilities";
+import { projectExecutableScenario } from "../core/scenario";
+import { buildReferencePresentation } from "./referencePresentation";
 
 // Componentes da Bancada
 import { ExperimentHeader } from "./components/ExperimentHeader";
@@ -45,7 +47,7 @@ import { ExperimentHistoryModal } from "./components/ExperimentHistoryModal";
 import { StepNavigator } from "./components/StepNavigator";
 import { RouteDetailsList } from "./components/RouteDetailsList";
 
-import { saveActiveLabSession, loadActiveLabSession, clearActiveLabSession, listScenarios, loadLabAssumptions, saveLabAssumptions } from "./storage";
+import { saveActiveLabSession, loadActiveLabSession, clearActiveLabSession, listScenarios, loadLabAssumptions, saveLabAssumptions, saveScenario, getScenario } from "./storage";
 
 const DEFAULT_INDIVIDUAL_SELECTED: readonly string[] = Object.freeze(["imported-order-individual", "nearest-neighbor-road-v1", "two-opt-directed-v1"]);
 const DEFAULT_GROUPED_SELECTED: readonly string[] = Object.freeze(["imported-order-grouped", "nearest-neighbor-grouped-v1", "two-opt-grouped-v1"]);
@@ -57,6 +59,16 @@ export const LaboratoryPage = () => {
   const [baseScenario, setBaseScenario] = useState<Scenario>(() => initialSession?.scenario ?? generateSyntheticScenario(15, "Cenário Médio (15 entregas)"));
   const [scopeMode, setScopeMode] = useState<ComparisonScopeMode>("universe");
   const [assumptions, setAssumptions] = useState<OperationalAssumptions>(() => loadLabAssumptions());
+  const reference = useMemo(() => buildReferencePresentation(baseScenario), [baseScenario]);
+  const [showReference, setShowReference] = useState(() => !!baseScenario.referenceRoute);
+  const runPresentationRef = useRef<Scenario | null>(null);
+  const scenarioIdentityRef = useRef(baseScenario);
+  const graphRequestRef = useRef(0);
+  // Cada troca de cenário invalida consultas assíncronas iniciadas antes dela (histórico, pacote).
+  const scenarioLoadRef = useRef(0);
+  useEffect(() => {
+    scenarioIdentityRef.current = baseScenario;
+  }, [baseScenario]);
 
   // Deriva dinamicamente o cenário ativo conforme o escopo de comparação selecionado
   const scenario = useMemo(() => {
@@ -140,7 +152,15 @@ export const LaboratoryPage = () => {
   // 5. Motor de Execução (Web Worker)
   const labRunner = useLabRunner({
     onRunCompleted: (manifest) => {
-      void persistRun(manifest);
+      const presentation = runPresentationRef.current;
+      void persistRun(manifest)
+        .then(async () => {
+          if (presentation && presentation.id === manifest.scenario?.id) await saveScenario(presentation);
+        })
+        .catch((err: unknown) => {
+          // A rodada já está no estado da tela; falha ao gravar (ex.: cota) só impede a reabertura pelo histórico.
+          console.warn("[routing-lab] Falha ao salvar rodada ou referência no histórico:", err);
+        });
     },
   });
 
@@ -232,7 +252,10 @@ export const LaboratoryPage = () => {
     clearActiveLabSession();
     labRunner.resetRun();
     const defaultScenario = generateSyntheticScenario(15, "Cenário Médio (15 entregas)");
+    scenarioLoadRef.current++;
+    graphRequestRef.current++;
     setBaseScenario(defaultScenario);
+    setShowReference(false);
     setScopeMode("universe");
     setEndpoints({ start: { kind: "free" }, end: { kind: "free" } });
     setGroupingConfig({ enabled: false, maxWalkingRadiusMeters: 150, searchRadiusMeters: 150 });
@@ -247,6 +270,8 @@ export const LaboratoryPage = () => {
   };
 
   const loadGraphForScenario = useCallback(async (scen: Scenario, forceDownload = false): Promise<RoadGraph | null> => {
+    const requestId = ++graphRequestRef.current;
+    setRoadGraph(null);
     if (!scen.deliveries || scen.deliveries.length === 0) {
       setRoadGraph(null);
       setRoadGraphStatus("idle");
@@ -267,6 +292,7 @@ export const LaboratoryPage = () => {
     try {
       if (!forceDownload) {
         const cached = await getCachedGraph(bbox);
+        if (requestId !== graphRequestRef.current) return null;
         if (cached && cached.coords.size > 0) {
           setRoadGraph(cached);
           setRoadGraphStatus("ready");
@@ -277,6 +303,7 @@ export const LaboratoryPage = () => {
 
       setRoadGraphInfo("Baixando malha viária do OpenStreetMap...");
       const result = await loadRoadGraph(bbox);
+      if (requestId !== graphRequestRef.current) return null;
       if (result.graph && result.graph.coords.size > 0) {
         setRoadGraph(result.graph);
         setRoadGraphStatus("ready");
@@ -289,6 +316,7 @@ export const LaboratoryPage = () => {
         return null;
       }
     } catch (err) {
+      if (requestId !== graphRequestRef.current) return null;
       console.warn("[routing-lab] Falha ao carregar malha viária OSM:", err);
       setRoadGraph(null);
       setRoadGraphStatus("fallback");
@@ -306,7 +334,12 @@ export const LaboratoryPage = () => {
   const handleSelectScenario = useCallback(
     (newScen: Scenario) => {
       clearActiveLabSession();
+      scenarioLoadRef.current++;
       setBaseScenario(newScen);
+      scenarioIdentityRef.current = newScen;
+      graphRequestRef.current++;
+      setRoadGraph(null);
+      setShowReference(!!newScen.referenceRoute);
       setScopeMode("universe");
       labRunner.resetRun();
       setSelectedAttemptId(null);
@@ -361,6 +394,7 @@ export const LaboratoryPage = () => {
     }
 
     let fingerprint = "synthetic_geodesic_v1";
+    if (scenarioIdentityRef.current !== baseScenario) return;
     if (currentGraph && currentGraph.coords && currentGraph.coords.size > 0) {
       fingerprint = computeRoadGraphFingerprint(currentGraph);
       console.info(`[routing-lab] Rodada com malha viária OSM (${currentGraph.coords.size} nós). Fingerprint: ${fingerprint.slice(0, 8)}...`);
@@ -368,9 +402,11 @@ export const LaboratoryPage = () => {
       console.info("[routing-lab] Nenhuma malha viária OSM disponível. O executor utilizará o provedor sintético/geodésico estimado.");
     }
 
+    runPresentationRef.current = scenario;
+    setShowReference(false);
     labRunner.startRun({
       runId,
-      scenario,
+      scenario: projectExecutableScenario(scenario),
       roadGraphFingerprint: fingerprint,
       recipeIds: executableRecipeIds,
       customRecipes: customRecipes.map(createRecipeSnapshot),
@@ -414,13 +450,19 @@ export const LaboratoryPage = () => {
   };
 
   const handleImportPackage = async (file: File) => {
+    const loadToken = ++scenarioLoadRef.current;
     try {
       const text = await file.text();
       const pkg = importExperimentPackage(text);
+      if (loadToken !== scenarioLoadRef.current) return;
 
       // Carrega para o estado atual
       setBaseScenario(pkg.scenario);
-      setScopeMode(pkg.scenario.comparisonScope?.mode ?? "universe");
+      scenarioIdentityRef.current = pkg.scenario;
+      graphRequestRef.current++;
+      setRoadGraph(null);
+      setShowReference(!!pkg.scenario.referenceRoute);
+      setScopeMode(pkg.scenario.importOrigin === "configured-route" ? "universe" : (pkg.scenario.comparisonScope?.mode ?? "universe"));
       setFormula(pkg.manifest.formula);
       if (pkg.manifest.endpoints) {
         setEndpoints(pkg.manifest.endpoints);
@@ -462,11 +504,12 @@ export const LaboratoryPage = () => {
   }, [selectedAttemptId, displayedAttempts]);
 
   const focusedAttempt = useMemo(() => {
+    if (showReference && reference) return null;
     if (activeAttemptId) {
       return displayedAttempts.find((a) => a.attemptId === activeAttemptId) ?? null;
     }
     return displayedAttempts.find((a) => a.status === "completed") ?? null;
-  }, [activeAttemptId, displayedAttempts]);
+  }, [activeAttemptId, displayedAttempts, showReference, reference]);
 
   const totalLegs = focusedAttempt?.legs?.length ?? 0;
 
@@ -720,6 +763,7 @@ export const LaboratoryPage = () => {
       activeTraces,
       roadGraphInfo,
       roadGraphStatus,
+      reference,
     });
   }, [
     labRunner.manifest,
@@ -733,6 +777,7 @@ export const LaboratoryPage = () => {
     activeTraces,
     roadGraphInfo,
     roadGraphStatus,
+    reference,
   ]);
 
   const handleDownloadFullReport = useCallback(() => {
@@ -874,8 +919,15 @@ export const LaboratoryPage = () => {
           <div className="relative w-full rounded-lg border border-border overflow-hidden">
             <LaboratoryMap
               scenario={scenario}
-              endpoints={isPickingStartCoordinate || displayedAttempts.length === 0 ? endpoints : activeExecutedEndpoints}
-              attempts={displayedAttempts}
+              reference={showReference ? reference : null}
+              endpoints={
+                showReference && reference
+                  ? { start: baseScenario.referenceRoute?.startEndpoint ?? { kind: "free" }, end: { kind: "free" } }
+                  : isPickingStartCoordinate || displayedAttempts.length === 0
+                    ? endpoints
+                    : activeExecutedEndpoints
+              }
+              attempts={showReference && reference ? [] : displayedAttempts}
               selectedAttemptId={activeAttemptId}
               activeStepTrace={activeStepTrace}
               activeSequence={focusedAttempt?.routeSequence}
@@ -891,10 +943,13 @@ export const LaboratoryPage = () => {
               isPickingStartCoordinate={isPickingStartCoordinate}
               onCancelPickStartCoordinate={() => setIsPickingStartCoordinate(false)}
               onSelectLeg={handleSelectLeg}
-              onSelectAttempt={setSelectedAttemptId}
-              onSetStartEndpoint={displayedAttempts.length > 0 || labRunner.manifest ? undefined : handleSetStartEndpoint}
+              onSelectAttempt={(id) => {
+                setShowReference(false);
+                setSelectedAttemptId(id);
+              }}
+              onSetStartEndpoint={showReference || displayedAttempts.length > 0 || labRunner.manifest ? undefined : handleSetStartEndpoint}
               onSetExternalStartCoordinate={
-                isPickingStartCoordinate || (displayedAttempts.length === 0 && !labRunner.manifest)
+                !showReference && (isPickingStartCoordinate || (displayedAttempts.length === 0 && !labRunner.manifest))
                   ? (coord) => {
                       handleSetExternalStartCoordinate(coord);
                       if (isPickingStartCoordinate) {
@@ -903,7 +958,7 @@ export const LaboratoryPage = () => {
                     }
                   : undefined
               }
-              onClearStartEndpoint={handleClearStartEndpoint}
+              onClearStartEndpoint={showReference ? undefined : handleClearStartEndpoint}
               assumptions={assumptions}
               focusedStopId={focusedStopId}
               focusedAddressIndex={focusedAddressIndex}
@@ -1023,13 +1078,23 @@ export const LaboratoryPage = () => {
             attempts={displayedAttempts}
             formula={activeExecutedFormula}
             selectedAttemptId={activeAttemptId}
-            onSelectAttempt={setSelectedAttemptId}
+            reference={reference}
+            referenceSelected={showReference}
+            onToggleReference={() => {
+              setShowReference((previous) => !previous);
+              setSelectedLegIndex(null);
+              setFocusedStopId(null);
+            }}
+            onSelectAttempt={(id) => {
+              setShowReference(false);
+              setSelectedAttemptId(id);
+            }}
             scenarioDeliveryCount={activeExecutedScenario?.deliveries.length}
           />
         </div>
 
         {/* 2. Barra de Ações Analíticas e Dossiê para IA */}
-        {displayedAttempts.some((a) => a.status === "completed") && (
+        {(reference || displayedAttempts.some((a) => a.status === "completed")) && (
           <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-card shadow-sm">
             <div className="flex items-center gap-2.5">
               <div className="p-2 rounded-md bg-primary/10 text-primary">
@@ -1136,22 +1201,34 @@ export const LaboratoryPage = () => {
         isLoading={isLoadingHistory}
         onClose={() => setIsHistoryOpen(false)}
         onLoadRun={async (loadedManifest) => {
+          const loadToken = ++scenarioLoadRef.current;
+          let presentation: Scenario | null = null;
+          try {
+            if (loadedManifest.scenario) {
+              // O manifesto guarda só a projeção executável; o snapshot com a referência vem do cenário salvo da mesma revisão.
+              const snapshot = await getScenario(loadedManifest.scenario.id);
+              presentation = snapshot?.revision === loadedManifest.scenario.revision && snapshot.importedAt === loadedManifest.scenario.importedAt ? snapshot : loadedManifest.scenario;
+            } else {
+              // Legado sem cenário embutido: exige título e contagem, para não associar outro arquivo à rodada.
+              const allScenarios = await listScenarios();
+              presentation = allScenarios.find((s) => s.title === loadedManifest.scenarioName && s.deliveries.length === loadedManifest.deliveryCount) ?? null;
+            }
+          } catch {
+            presentation = loadedManifest.scenario ?? null;
+          }
+          if (loadToken !== scenarioLoadRef.current) return;
           labRunner.setManifest(loadedManifest);
           setFormula(loadedManifest.formula);
-          if (loadedManifest.scenario) {
-            setBaseScenario(loadedManifest.scenario);
-            setScopeMode(loadedManifest.scenario.comparisonScope?.mode ?? "universe");
+          if (presentation) {
+            setBaseScenario(presentation);
+            scenarioIdentityRef.current = presentation;
+            graphRequestRef.current++;
+            setRoadGraph(null);
+            setShowReference(!!presentation.referenceRoute);
+            setScopeMode(loadedManifest.scenario?.comparisonScope?.mode ?? presentation.comparisonScope?.mode ?? "universe");
           } else {
-            try {
-              const allScenarios = await listScenarios();
-              const matched = allScenarios.find((s) => s.title === loadedManifest.scenarioName || s.deliveries.length === loadedManifest.deliveryCount);
-              if (matched) {
-                setBaseScenario(matched);
-                setScopeMode(matched.comparisonScope?.mode ?? "universe");
-              }
-            } catch {
-              // ignore
-            }
+            // Legado sem cenário correspondente: não deixar a referência do cenário atual esconder as tentativas carregadas.
+            setShowReference(false);
           }
           if (loadedManifest.endpoints) {
             setEndpoints(loadedManifest.endpoints);

```

### __utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx b/__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx
index d59b59d..58be30b 100644
--- a/__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx
+++ b/__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx
@@ -1,10 +1,33 @@
-import { describe, expect, it } from "vitest";
+import { describe, expect, it, vi } from "vitest";
 import { render, screen, fireEvent, within } from "@testing-library/react";
 import { ComparisonTable } from "./ComparisonTable";
 import type { LabRunAttempt } from "../../core/manifest";
 import type { FormulaDefinition } from "../../formulas/definition";
+import { generateSyntheticScenario } from "../syntheticScenarios";
+import { buildReferencePresentation } from "../referencePresentation";
 
 describe("ComparisonTable component", () => {
+  it("offers human indicators and selection before any candidate exists", () => {
+    const scenario = generateSyntheticScenario(0, "Human");
+    const reference = buildReferencePresentation({
+      ...scenario,
+      referenceRoute: {
+        routeName: "Human",
+        stops: [],
+        sequence: [],
+        coverage: { plannedDeliveryIds: [], unplannedDeliveryIds: [], isComplete: false, isPartial: false, isEmpty: true, universeDeliveryCount: 0, plannedDeliveryCount: 0, unknownUniverse: false },
+      },
+    })!;
+    const select = vi.fn();
+    const toggle = vi.fn();
+    render(<ComparisonTable attempts={[]} formula={mockFormula} onSelectAttempt={select} reference={reference} referenceSelected onToggleReference={toggle} />);
+    const panel = screen.getByRole("region", { name: "Referência humana" });
+    expect(within(panel).getByText("Tempo total do roteiro")).toBeDefined();
+    expect(within(panel).queryByText(/#1/)).toBeNull();
+    fireEvent.click(within(panel).getByRole("button", { name: "Ocultar referência no mapa" }));
+    expect(toggle).toHaveBeenCalledOnce();
+    expect(select).not.toHaveBeenCalled();
+  });
   const mockFormula: FormulaDefinition = {
     id: "formula_test",
     revision: 1,

```

### __utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx b/__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx
index 9973b91..7558f08 100644
--- a/__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx
+++ b/__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx
@@ -15,6 +15,7 @@ import { generateComparisonReport } from "../../core/exportReport";
 import { copyToClipboard } from "../exportUtils";
 import { rankLabAttempts, comparisonRanks, isComparisonTie, comparisonCohort, computeCohortWinners, canCompareMetrics, evaluateAttemptEligibility } from "../../core/eligibility";
 import { categorizeAttempt, groupAttemptsByCategory, computeTradeOffDossier, type AttemptCategory } from "../../core/categorization";
+import type { ReferencePresentation } from "../referencePresentation";
 
 export interface ComparisonTableProps {
   readonly attempts: readonly LabRunAttempt[];
@@ -23,6 +24,44 @@ export interface ComparisonTableProps {
   readonly onSelectAttempt: (attemptId: string) => void;
   readonly defaultBaselineRecipeId?: string;
   readonly scenarioDeliveryCount?: number;
+  readonly reference?: ReferencePresentation | null;
+  readonly referenceSelected?: boolean;
+  readonly onToggleReference?: () => void;
+}
+
+function ReferenceCards({ reference, selected, onToggle }: { reference: ReferencePresentation; selected?: boolean; onToggle?: () => void }) {
+  const totals = reference.totals;
+  return (
+    <section aria-label="Referência humana" className="rounded-lg border border-purple-500/30 bg-card p-4 space-y-3">
+      <p className="text-xs text-muted-foreground">Referência humana · comparação visual</p>
+      <h3 className="font-semibold text-sm">{reference.routeName}</h3>
+      <p className="text-xs text-muted-foreground">{reference.estimateLabel}. Os indicadores usam o perfil humano e não recebem score ou colocação.</p>
+      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
+        {[
+          ["Paradas do roteiro", reference.route.stops.length],
+          ["Endereços planejados", `${reference.coverage.plannedDeliveryCount} / ${reference.coverage.universeDeliveryCount}`],
+          ["Distância de veículo", totals ? fmtDist(totals.distanceVehicleKm * 1000) : "N/D"],
+          ["Distância a pé", totals ? fmtDist(totals.distanceWalkKm * 1000) : "N/D"],
+          ["Tempo de entrega", totals ? fmtDur(totals.timeDeliveryMin * 60) : "N/D"],
+          ["Tempo total do roteiro", totals ? fmtDur(totals.timeTotalMin * 60) : "N/D"],
+        ].map(([label, value]) => (
+          <div key={label} className="rounded border border-border p-2">
+            <p className="text-muted-foreground">{label}</p>
+            <strong>{value}</strong>
+          </div>
+        ))}
+      </div>
+      {reference.coverage.isPartial && <p className="text-xs text-amber-600">Roteiro parcial: há endereços fora dos grupos configurados.</p>}
+      {reference.diagnostics.map((diagnostic, index) => (
+        <p key={index} className="text-xs text-amber-600">
+          {diagnostic}
+        </p>
+      ))}
+      <button type="button" aria-pressed={!!selected} onClick={onToggle} className="rounded border border-border px-3 py-1.5 text-xs hover:bg-muted">
+        {selected ? "Ocultar referência no mapa" : "Mostrar referência no mapa"}
+      </button>
+    </section>
+  );
 }
 
 type TabCategory = "all" | AttemptCategory;
@@ -49,7 +88,17 @@ function fmtDur(seconds?: number | null): string {
   return `${Math.round(seconds)} s`;
 }
 
-export const ComparisonTable = ({ attempts, formula, selectedAttemptId, onSelectAttempt, defaultBaselineRecipeId = "imported-order-individual", scenarioDeliveryCount }: ComparisonTableProps) => {
+export const ComparisonTable = ({
+  attempts,
+  formula,
+  selectedAttemptId,
+  onSelectAttempt,
+  defaultBaselineRecipeId = "imported-order-individual",
+  scenarioDeliveryCount,
+  reference,
+  referenceSelected,
+  onToggleReference,
+}: ComparisonTableProps) => {
   const [baselineAttemptId, setBaselineAttemptId] = useState<string | null>(null);
   const [activeTab, setActiveTab] = useState<TabCategory>("all");
   const [ruler, setRuler] = useState<"operational" | "experimental">("operational");
@@ -84,9 +133,12 @@ export const ComparisonTable = ({ attempts, formula, selectedAttemptId, onSelect
 
   if (attempts.length === 0) {
     return (
-      <div className="p-8 text-center rounded-lg border border-dashed border-border bg-card">
-        <BarChart3 className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
-        <p className="text-xs text-muted-foreground">Nenhuma tentativa executada nesta rodada. Selecione as receitas e clique em &quot;Executar&quot;.</p>
+      <div className="space-y-4">
+        {reference && <ReferenceCards reference={reference} selected={referenceSelected} onToggle={onToggleReference} />}
+        <div className="p-8 text-center rounded-lg border border-dashed border-border bg-card">
+          <BarChart3 className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
+          <p className="text-xs text-muted-foreground">Nenhuma tentativa executada nesta rodada. Selecione as receitas e clique em &quot;Executar&quot;.</p>
+        </div>
       </div>
     );
   }
@@ -160,6 +212,7 @@ export const ComparisonTable = ({ attempts, formula, selectedAttemptId, onSelect
 
   return (
     <div className="space-y-4">
+      {reference && <ReferenceCards reference={reference} selected={referenceSelected} onToggle={onToggleReference} />}
       <div className="text-xs space-y-2">
         <p>Melhor desta rodada, sob este protocolo; sem promoção automática. Referências são apenas visuais.</p>
         <p>Operacional: menor tempo total completo. Experimental: score sob a mesma fórmula de avaliação.</p>

```

