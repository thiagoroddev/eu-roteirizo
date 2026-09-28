Revisão incremental do Mentor. Avalie somente o retrato, os critérios e o contexto fornecidos.
Tarefas vinculadas: TASK-BG-030
Base: 5ca2b3aa0add3d0f2856b9d7a71df05119e993a3 · árvore capturada: 27cf32ca53a558ab5c69cb76b0aff11b7dd7d58e · unidade: CHG-4aed08fac43c
Não leia o repositório nem abra tarefas. Reporte achados concretos; o destino é decisão humana.
Critério: TASK-BG-030 critério 1: Mostrar, ocultar ou selecionar referência não dispara cálculo, não modifica payload START_RUN e não muda vencedores. Alterar fórmula para reavaliar candidatos não altera indicadores do perfil humano. · evidência: npx vitest run __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx __utilidades-back-office__/routing-lab/core/runner.test.ts (código 0) — RUN  v4.1.11 E:/repositorios/projetos-pessoais/pilotos/teste-mentor-comagenteantigo


 Test Files  2 passed (2)
      Tests  36 passed (36)
   Start at  17:16:13
   Duration  10.61s (transform 1.69s, setup 398ms, import 2.26s, tests 7.74s, environment 1.32s)

(node:4540) Warning: `--localstorage-file` was provided without a valid path
(Use `node --trace-warnings ...` to show where the warning was created)
Critério: TASK-BG-030 critério 2: JSON abre automaticamente o roteiro como configurado no app normal, preservando ordem, grupos, membros, âncoras, início, sentido pedestre, raio, ignorados e perfil; cards/dossiê disponíveis sem executar receitas. Referência parcial/vazia ou importação inválida não reutiliza indicadores anteriores. · evidência: npx vitest run __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx __utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts (código 0) — RUN  v4.1.11 E:/repositorios/projetos-pessoais/pilotos/teste-mentor-comagenteantigo


 Test Files  2 passed (2)
      Tests  23 passed (23)
   Start at  17:16:26
   Duration  9.56s (transform 1.45s, setup 375ms, import 1.95s, tests 7.28s, environment 1.16s)

(node:10368) Warning: `--localstorage-file` was provided without a valid path
(Use `node --trace-warnings ...` to show where the warning was created)
Critério: TASK-BG-030 critério 3: Bruto reproduz o estado de Criar roteiro do app normal: endereços individuais livres, sem grupos de parada, números de visita, início/fim ou configuração de roteiro herdados. Classificação Comercial, Residencial e Indefinido usa utilitários/modelos existentes; defaults de tempos/velocidades e controles do laboratório não são zerados. · evidência: npx vitest run __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx (código 0) — RUN  v4.1.11 E:/repositorios/projetos-pessoais/pilotos/teste-mentor-comagenteantigo


 Test Files  1 passed (1)
      Tests  29 passed (29)
   Start at  17:16:38
   Duration  2.12s (transform 702ms, setup 181ms, import 910ms, tests 314ms, environment 540ms)
Critério: TASK-BG-030 critério 4: Strings como `<img src=x onerror=...>`, aspas, `&` e tags em notas/IDs/nome da referência não geram elementos ou atributos ativos nos tooltips/popups; usar `escapeHtml` já existente para strings HTML ou DOM/textContent para texto simples. · evidência: npx vitest run __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx -t "escape|hostis" (código 0) — RUN  v4.1.11 E:/repositorios/projetos-pessoais/pilotos/teste-mentor-comagenteantigo


 Test Files  1 passed (1)
      Tests  2 passed | 27 skipped (29)
   Start at  17:16:42
   Duration  1.87s (transform 701ms, setup 183ms, import 900ms, tests 42ms, environment 561ms)
Gate registrado: TASK-BG-030 gate testes: APROVADO; comando=npm run test; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-030-testes-1790626535139.log
Gate registrado: TASK-BG-030 gate tipos: APROVADO; comando=npm run typecheck; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-030-tipos-1790626322753.log
Gate registrado: TASK-BG-030 gate lint: APROVADO; comando=npm run lint; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-030-lint-1790626355128.log
Gate registrado: TASK-BG-030 gate build: APROVADO; comando=npm run build; saída=0; log=docs-mentor/.evidencias/logs/TASK-BG-030-build-1790626561313.log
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

### __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx (continuação)

```diff
+          html: `<div style="background-color: ${fillColor}; color: #ffffff; width: ${pinSize}px; height: ${pinSize}px; border-radius: 50%; border: ${borderWidth} solid ${borderColor}; box-shadow: ${boxShadow}; display: flex; align-items: center; justify-content: center; font-size: ${pinSize >= 30 ? "13px" : seqNumber >= 100 ? "9px" : isExplicitFixedStart ? "12px" : "11px"}; font-weight: 700; font-family: system-ui, sans-serif; cursor: pointer;" title="Parada #${escapeHtml(String(seqNumber))} (${deliveryType}${isStepOrigin ? " - Origem do Passo Ativo" : isStepDestination ? " - Destino do Passo Ativo" : isStart ? (isCircularRoute ? " - Início e Retorno" : " - Ponto de Partida") : isEnd ? " - Ponto de Término" : ""})">${escapeHtml(String(seqNumber))}</div>`,
           iconSize: [pinSize, pinSize],
           iconAnchor: [pinAnchor, pinAnchor],
         });
@@ -803,7 +846,7 @@ export const LaboratoryMap = ({
             ? ` <span style="background: #059669; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">DESTINO DO PASSO 🎯</span>`
             : "";
 
-        const commercialBadge = ` <span style="background: ${isDelCommercial ? "#2563eb" : "#10b981"}; color: white; padding: 1px 4px; border-radius: 3px; font-size: 10px;">${isDelCommercial ? "Comercial 🏢" : "Residencial 🏠"}</span>`;
+        const commercialBadge = ` <span style="background: ${typeColor(deliveryType)}; color: white; padding: 1px 4px; border-radius: 3px; font-size: 10px;">${deliveryType}</span>`;
 
         const effectiveAssumptions = assumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;
         const delServiceSeconds = computeDeliveryServiceSeconds(delivery, effectiveAssumptions).serviceSeconds;
@@ -811,11 +854,11 @@ export const LaboratoryMap = ({
         const delTotalSeconds = delServiceSeconds + delOverheadSeconds;
 
         const tooltipContent =
-          `<strong>Parada #${seqNumber}</strong>${commercialBadge}${stepBadge}${
+          `<strong>Parada #${escapeHtml(String(seqNumber))}</strong>${commercialBadge}${stepBadge}${
             isStart ? ` <span style="background: #10b981; color: white; padding: 1px 4px; border-radius: 3px; font-size: 10px; font-weight: bold;">${startBadgeText}</span>` : ""
           }${
-            isRouteMode && routeOrder !== originalOrder ? ` <span style="font-size: 10px; color: #94a3b8;">(Original: #${originalOrder})</span>` : ""
-          }${delivery.notes ? `<br/>${delivery.notes}` : ` (${delivery.pointId})`}<br/>` +
+            isRouteMode && routeOrder !== originalOrder ? ` <span style="font-size: 10px; color: #94a3b8;">(Original: #${escapeHtml(String(originalOrder))})</span>` : ""
+          }${delivery.notes ? `<br/>${escapeHtml(String(delivery.notes))}` : ` (${escapeHtml(String(delivery.pointId))})`}<br/>` +
           `Endereços: <strong>1</strong> · 📦 Pacotes: <strong>${delivery.packages.length}</strong><br/>` +
           `⏱️ Tempo de entrega: <strong>${formatDuration(delServiceSeconds)}</strong><br/>` +
           `🛑 Tempo de parada (veículo): <strong>${formatDuration(delOverheadSeconds)}</strong><br/>` +
@@ -1077,9 +1120,9 @@ export const LaboratoryMap = ({
               lineJoin: "round",
             }).bindTooltip(
               `<strong>Passo ${activeStepTrace.stepIndex}: Perna Ativa na Malha Viária</strong><br/>` +
-                `De: ${fromLabel} ➔ Para: ${chosenLabel}<br/>` +
+                `De: ${escapeHtml(String(fromLabel))} ➔ Para: ${escapeHtml(String(chosenLabel))}<br/>` +
                 `Distância de veículo (malha viária): <strong>${formatDist(correspondingLeg?.vehicleDistanceMeters ?? chosenCand?.distanceMeters ?? activeStepTrace.cumulativeDistanceMeters)}</strong><br/>` +
-                `<span style="font-size: 10px; color: #444;">${activeStepTrace.rationale}</span>`,
+                `<span style="font-size: 10px; color: #444;">${escapeHtml(String(activeStepTrace.rationale))}</span>`,
               { direction: "top", offset: [0, -20] }
             );
             layers.addLayer(roadLine);
@@ -1089,7 +1132,7 @@ export const LaboratoryMap = ({
               color: "#10b981",
               weight: 6,
               opacity: 0.95,
-            }).bindTooltip(`Passo ${activeStepTrace.stepIndex}: ${activeStepTrace.rationale}`, {
+            }).bindTooltip(`Passo ${activeStepTrace.stepIndex}: ${escapeHtml(String(activeStepTrace.rationale))}`, {
               direction: "top",
               offset: [0, -20],
             });
@@ -1143,9 +1186,9 @@ export const LaboratoryMap = ({
                 opacity: 0.85,
                 dashArray: "4, 4",
               }).bindTooltip(
-                `<strong>Opção Descartada na Malha Viária: #${label}</strong>${originalCandOrder ? ` <span style="font-size: 10px; color: #ccc;">(Original #${originalCandOrder})</span>` : ""}<br/>` +
+                `<strong>Opção Descartada na Malha Viária: #${escapeHtml(String(label))}</strong>${originalCandOrder ? ` <span style="font-size: 10px; color: #ccc;">(Original #${escapeHtml(String(originalCandOrder))})</span>` : ""}<br/>` +
                   `Distância de veículo (malha viária): <strong>${formatDist(c.distanceMeters)}</strong> (${c.deltaMeters !== undefined && c.deltaMeters > 0 ? `+${Math.round(c.deltaMeters)}m` : ""})<br/>` +
-                  `<span style="font-size: 10px; color: #444;">${c.reason ?? "Preterida pelo algoritmo"}</span>`,
+                  `<span style="font-size: 10px; color: #444;">${escapeHtml(String(c.reason ?? "Preterida pelo algoritmo"))}</span>`,
                 { direction: "top", sticky: true, offset: [0, -20] }
               );
               layers.addLayer(roadRay);
@@ -1160,9 +1203,9 @@ export const LaboratoryMap = ({
                 opacity: 0.75,
                 dashArray: "4, 4",
               }).bindTooltip(
-                `<strong>Opção Descartada em Linha Reta: #${label}</strong>${originalCandOrder ? ` <span style="font-size: 10px; color: #ccc;">(Original #${originalCandOrder})</span>` : ""}<br/>` +
+                `<strong>Opção Descartada em Linha Reta: #${escapeHtml(String(label))}</strong>${originalCandOrder ? ` <span style="font-size: 10px; color: #ccc;">(Original #${escapeHtml(String(originalCandOrder))})</span>` : ""}<br/>` +
                   `Distância de veículo (linha reta/aérea): <strong>${formatDist(candStraightMeters)}</strong><br/>` +
-                  `<span style="font-size: 10px; color: #444;">${c.reason ?? "Preterida pelo algoritmo"}</span>`,
+                  `<span style="font-size: 10px; color: #444;">${escapeHtml(String(c.reason ?? "Preterida pelo algoritmo"))}</span>`,
                 { direction: "top", sticky: true, offset: [0, -20] }
               );
               layers.addLayer(straightRay);
@@ -1206,11 +1249,13 @@ export const LaboratoryMap = ({
     };
   }, [
     scenario,
+    reference,
     endpoints,
     attempts,
     activeAttempt,
     selectedAttemptId,
     effectiveExpandedStopIds,
+    expandedReferenceStopId,
     onSelectLeg,
     onSetStartEndpoint,
     activeStepTrace,
@@ -1262,7 +1307,15 @@ export const LaboratoryMap = ({
           <span className="w-2.5 h-2.5 rounded-full bg-blue-600 flex-shrink-0" />
           <div className="truncate">
             <span className="text-muted-foreground text-[11px] mr-1">Visualizando no Mapa:</span>
-            <strong className="text-foreground font-semibold">{activeAttempt ? `${activeAttempt.recipeName} (v${activeAttempt.recipeVersion})` : "Todas as receitas (Melhor em azul)"}</strong>
+            <strong className="text-foreground font-semibold">
+              {reference
+                ? `${reference.routeName} · referência humana`
+                : activeAttempt
+                  ? `${activeAttempt.recipeName} (v${activeAttempt.recipeVersion})`
+                  : attempts.length
+                    ? "Todas as receitas (Melhor em azul)"
+                    : "Endereços livres · sem roteiro"}
+            </strong>
             {activeAttempt && (
               <span className="ml-1.5 text-[10px] text-muted-foreground font-mono">
                 · {activeAttempt.stops && activeAttempt.stops.length > 0 ? `${activeAttempt.stops.length} paradas agrupadas` : `${scenario.deliveries.length} paradas`}
@@ -1274,6 +1327,11 @@ export const LaboratoryMap = ({
       </div>
 
       {/* Dica discreta de interação */}
+      <div aria-label="Tipos de endereço" className="absolute bottom-2 left-2 z-[300] bg-background/90 text-[10px] px-2 py-1 rounded border border-border flex gap-2">
+        <span className="text-blue-600">Comercial</span>
+        <span className="text-emerald-600">Residencial</span>
+        <span className="text-muted-foreground">Indefinido</span>
+      </div>
       <div className="absolute bottom-2 right-2 z-[300] bg-background/80 backdrop-blur text-[10px] text-muted-foreground px-2 py-0.5 rounded border border-border pointer-events-none select-none">
         Clique no mapa define ponto de partida · Duplo-clique em parada desagrupa circuito a pé · Duplo-clique no mapa enquadra tudo
       </div>

```

### __utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts b/__utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts
new file mode 100644
index 0000000..445bf1d
--- /dev/null
+++ b/__utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts
@@ -0,0 +1,87 @@
+import { describe, expect, it } from "vitest";
+import { parseScenarioJson } from "./scenarioImport";
+import { buildReferencePresentation, rawPresentationModels, referencePresentationModels, referencePresentationPaths } from "./referencePresentation";
+import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
+import { COLUMN_NAMES, ICON_KEYS } from "../../../src/constants";
+import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";
+import { plannedRouteTotals } from "../../../src/utils/routing/estimates";
+
+function referenceScenarioFixture() {
+  return parseScenarioJson(
+    JSON.stringify({
+      schema: ROUTE_EXPORT_SCHEMA_V1,
+      version: 1,
+      manifestId: "fixture",
+      routeName: "Human reference",
+      points: [
+        {
+          id: "a",
+          lat: 0,
+          lng: 0,
+          address: "Rua A, 1, casa",
+          packageCount: 1,
+          packages: [{ id: "p1", rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A, 1, casa", [COLUMN_NAMES.LOCATION_TYPE]: ICON_KEYS.HOME } }],
+        },
+        {
+          id: "b",
+          lat: 0,
+          lng: 0.001,
+          address: "Rua B, 2, loja",
+          packageCount: 1,
+          packages: [{ id: "p2", rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua B, 2, loja", [COLUMN_NAMES.LOCATION_TYPE]: ICON_KEYS.OFFICE } }],
+        },
+      ],
+      route: {
+        id: "human",
+        createdAt: "2026-09-28",
+        startPoint: { lat: 0, lng: -0.001 },
+        config: { ...DEFAULT_ROUTING_CONFIG, deliveryBaseSeconds: 90 },
+        ignoredPointIds: [],
+        stops: [{ id: "group", order: 1, vehicleStop: { lat: 0, lng: 0.0005 }, pointIds: ["b", "a"], radiusMeters: 80, reversed: true, vehicleStopIsDefault: false }],
+      },
+    })
+  ).scenario;
+}
+
+describe("independent human reference presentation", () => {
+  it("preserves the saved route and uses the normal app estimator without fabricating an attempt", () => {
+    const scenario = referenceScenarioFixture();
+    const before = JSON.stringify(scenario);
+    const reference = buildReferencePresentation(scenario)!;
+    expect(reference.route).toEqual(scenario.referenceRoute!.sourceRoute);
+    expect(reference.totals).toEqual(plannedRouteTotals(reference.route, reference.points));
+    expect(reference.totals!.timeDeliveryMin).toBe(3);
+    expect(reference).not.toHaveProperty("score");
+    expect(reference).not.toHaveProperty("attemptId");
+    expect(JSON.stringify(scenario)).toBe(before);
+    const paths = referencePresentationPaths(reference);
+    expect(paths.vehicle[0]).toEqual(reference.route.startPoint);
+    expect(paths.walking[0].path[1]).toMatchObject({ lng: 0.001 });
+    expect(paths.walking[0].path.at(-1)).toEqual(reference.route.stops[0].vehicleStop);
+    expect(referencePresentationModels(reference)[0].iconProps.number).toBe("P1");
+    expect(referencePresentationModels(reference, "group").filter((model) => model.kind === "address")).toHaveLength(2);
+  });
+  it("shows N/D for missing legacy profiles, empty routes and unresolved members", () => {
+    const scenario = referenceScenarioFixture();
+    const reference = scenario.referenceRoute!;
+    expect(buildReferencePresentation({ ...scenario, referenceRoute: { ...reference, sourceRoute: undefined } })!.totals).toBeNull();
+    expect(buildReferencePresentation({ ...scenario, referenceRoute: { ...reference, sourceRoute: { ...reference.sourceRoute!, stops: [] } } })!.totals).toBeNull();
+    expect(buildReferencePresentation({ ...scenario, referenceRoute: { ...reference, sourcePoints: [] } })!.totals).toBeNull();
+    expect(buildReferencePresentation({ ...scenario, referenceRoute: undefined })).toBeNull();
+  });
+  it("creates free raw markers with all three types and safely escaped addresses", () => {
+    const scenario = referenceScenarioFixture();
+    const deliveries = ["Rua X, 1, sala 2", "Rua X, 2, apto 3", '<img src=x onerror="bad()">'].map((notes, index) => ({
+      ...scenario.deliveries[0],
+      id: String(index),
+      notes,
+      packages: [{ id: String(index), addressRaw: notes }],
+    }));
+    const models = rawPresentationModels({ ...scenario, deliveries, referenceRoute: undefined });
+    expect(models.every((model) => model.kind === "address" && model.iconProps.number == null)).toBe(true);
+    expect(new Set(models.map((model) => model.iconProps.color.top)).size).toBe(3);
+    expect(models.map((model) => model.tooltipHtml).join(" ")).toContain("Indefinido");
+    expect(models[2].tooltipHtml).toContain("&lt;img");
+    expect(models[2].tooltipHtml).not.toContain("<img");
+  });
+});

```

### __utilidades-back-office__/routing-lab/browser/referencePresentation.ts

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/referencePresentation.ts b/__utilidades-back-office__/routing-lab/browser/referencePresentation.ts
new file mode 100644
index 0000000..ef25068
--- /dev/null
+++ b/__utilidades-back-office__/routing-lab/browser/referencePresentation.ts
@@ -0,0 +1,116 @@
+/** Pure presentation of imported routes. It never creates an executable attempt. */
+import type { Scenario, NormalizedDelivery } from "../core/types";
+import type { DeliveryPoint, PlannedRoute } from "../../../src/types/routing";
+import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";
+import { COLUMN_NAMES } from "../../../src/constants";
+import { inferLocationType } from "../../../src/utils/inferLocationType";
+import { computeRoteiroMarkerModels, pointDominantType } from "../../../src/utils/markers/roteiroModels";
+import { locationTypeLabel, type MarkerModel } from "../../../src/utils/markers/markerModels";
+import { plannedRouteTotals, type PlannedRouteTotals } from "../../../src/utils/routing/estimates";
+import { footCircuitPath, vehicleRoutePath } from "../../../src/utils/routing/routePath";
+import { escapeHtml } from "../../../src/utils/escapeHtml";
+
+export interface ReferencePresentation {
+  readonly role: "human-reference";
+  readonly routeName: string;
+  readonly route: PlannedRoute;
+  readonly points: DeliveryPoint[];
+  readonly coverage: NonNullable<Scenario["referenceRoute"]>["coverage"];
+  readonly totals: PlannedRouteTotals | null;
+  readonly estimateLabel: string;
+  readonly diagnostics: readonly string[];
+}
+
+export function deliveryPointForPresentation(delivery: NormalizedDelivery): DeliveryPoint {
+  const address = delivery.notes ?? delivery.packages[0]?.addressRaw ?? "";
+  return {
+    id: delivery.id,
+    ...delivery.coordinate,
+    address,
+    packageCount: delivery.packages.length,
+    packages: delivery.packages.map((pkg) => {
+      const packageAddress = pkg.addressRaw ?? address;
+      return { id: pkg.id, tracking: pkg.trackingNumber, rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: packageAddress, [COLUMN_NAMES.LOCATION_TYPE]: inferLocationType(packageAddress) } };
+    }),
+  };
+}
+
+export function rawPresentationModels(scenario: Scenario): MarkerModel[] {
+  const points = scenario.deliveries.map(deliveryPointForPresentation);
+  const byId = new Map(points.map((point) => [point.id, point]));
+  return computeRoteiroMarkerModels(points, []).map((model) => ({
+    ...model,
+    tooltipHtml: `${model.tooltipHtml ?? ""}<span>${escapeHtml(locationTypeLabel(pointDominantType(byId.get(model.key)!)))}</span>`,
+  }));
+}
+
+export function buildReferencePresentation(scenario: Scenario): ReferencePresentation | null {
+  const reference = scenario.referenceRoute;
+  if (!reference) return null;
+  const diagnostics = [...(reference.diagnostics ?? [])];
+  const points =
+    reference.sourcePoints?.map((point) => ({ ...point, packageCount: point.packages.length, packages: point.packages.map((pkg) => ({ ...pkg, rawData: { ...pkg.rawData } })) })) ??
+    scenario.deliveries.map(deliveryPointForPresentation);
+  const source = reference.sourceRoute;
+  const route: PlannedRoute = source
+    ? {
+        ...source,
+        startPoint: source.startPoint ?? null,
+        config: { ...source.config },
+        stops: source.stops.map((stop) => ({ ...stop, vehicleStop: { ...stop.vehicleStop }, pointIds: [...stop.pointIds] })),
+        ignoredPointIds: source.ignoredPointIds ? [...source.ignoredPointIds] : undefined,
+      }
+    : {
+        id: "legacy-reference",
+        createdAt: reference.exportedAt ?? "",
+        startPoint: reference.startEndpoint?.externalCoordinate ?? null,
+        config: { ...DEFAULT_ROUTING_CONFIG },
+        stops: reference.stops.map((stop, index) => ({
+          id: stop.id,
+          order: stop.importedSequence ?? index + 1,
+          vehicleStop: { ...stop.anchor.position },
+          pointIds: [...stop.deliveryIds],
+          radiusMeters: 0,
+        })),
+      };
+  if (!source) diagnostics.push("Perfil original indisponível no legado; indicadores N/D.");
+  const byId = new Map(points.map((point) => [point.id, point]));
+  const unknownMembers = route.stops.some((stop) => stop.pointIds.some((id) => !byId.has(id)));
+  if (unknownMembers) diagnostics.push("Há membros do roteiro sem dados de endereço; indicadores N/D.");
+  const configValid = Object.values(route.config).every((value) => Number.isFinite(value) && value >= 0) && route.config.walkingSpeedKmh > 0 && route.config.vehicleSpeedKmh > 0;
+  if (!configValid) diagnostics.push("Perfil inválido; indicadores N/D.");
+  const totals = source && route.stops.length && !unknownMembers && !diagnostics.length && configValid ? plannedRouteTotals(route, points) : null;
+  return {
+    role: "human-reference",
+    routeName: reference.routeName,
+    route,
+    points,
+    coverage: reference.coverage,
+    totals,
+    estimateLabel: "Estimativa em linha reta · perfil do roteiro importado",
+    diagnostics,
+  };
+}
+
+export function referencePresentationModels(reference: ReferencePresentation, expandedStopId?: string | null): MarkerModel[] {
+  return computeRoteiroMarkerModels(reference.points, reference.route.stops, { expandedStopId, ignoredPointIds: reference.route.ignoredPointIds });
+}
+
+export function referencePresentationPaths(reference: ReferencePresentation) {
+  const byId = new Map(reference.points.map((point) => [point.id, point]));
+  return {
+    vehicle: vehicleRoutePath(
+      null,
+      reference.route.startPoint,
+      reference.route.stops.map((stop) => stop.vehicleStop)
+    ).path,
+    walking: reference.route.stops.map((stop) => ({
+      stopId: stop.id,
+      path: footCircuitPath(
+        null,
+        stop.vehicleStop,
+        stop.pointIds.map((id) => byId.get(id)).filter((point): point is DeliveryPoint => !!point)
+      ).path,
+    })),
+  };
+}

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

