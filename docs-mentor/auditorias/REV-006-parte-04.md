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

### __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx b/__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx
index b17cd16..2844bac 100644
--- a/__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx
+++ b/__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx
@@ -16,11 +16,15 @@ import type { LabRunAttempt } from "../../core/manifest";
 import type { StepDecisionTrace } from "../../core/trace";
 import type { GroupingConfig } from "../../core/grouping";
 import { computeHaversineMeters } from "../../core/trace";
-import { inferLocationType } from "../../../../src/utils/inferLocationType";
-import { ICON_KEYS } from "../../../../src/constants";
+import { pointDominantType } from "../../../../src/utils/markers/roteiroModels";
+import { locationTypeLabel } from "../../../../src/utils/markers/markerModels";
+import { escapeHtml } from "../../../../src/utils/escapeHtml";
+import { createMarkerDivIcon } from "../../../../src/utils/markers/markerIcon";
+import { rawPresentationModels, referencePresentationModels, referencePresentationPaths, deliveryPointForPresentation, type ReferencePresentation } from "../referencePresentation";
 
 export interface LaboratoryMapProps {
   readonly scenario: Scenario;
+  readonly reference?: ReferencePresentation | null;
   readonly endpoints?: ScenarioEndpoints;
   readonly attempts?: readonly LabRunAttempt[];
   readonly selectedAttemptId?: string | null;
@@ -70,24 +74,16 @@ const formatDuration = (seconds?: number): string => {
   return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}min` : `${mins} min`;
 };
 
-/** Classifica se a entrega é comercial analisando notas, endereço cru ou identificador */
-const isCommercialDelivery = (del: NormalizedDelivery): boolean => {
-  const textToAnalyze = del.notes || del.packages?.[0]?.addressRaw || del.pointId || "";
-  if (!textToAnalyze) return false;
-  const inferred = inferLocationType(textToAnalyze);
-  return inferred === ICON_KEYS.OFFICE_CORRECTED;
-};
-
-/** Classifica se a parada agrupada é comercial (se contiver pelo menos 1 membro comercial) */
-const isCommercialStop = (stop: LabStop, deliveriesMap: Map<string, NormalizedDelivery>): boolean => {
-  return stop.deliveryIds.some((delId) => {
-    const del = deliveriesMap.get(delId);
-    return del ? isCommercialDelivery(del) : false;
-  });
+const deliveryTypeLabel = (delivery?: NormalizedDelivery): string => (delivery ? locationTypeLabel(pointDominantType(deliveryPointForPresentation(delivery))) : "Indefinido");
+const typeColor = (type: string): string => (type === "Comercial" ? "#2563eb" : type === "Residencial" ? "#10b981" : "#64748b");
+const stopTypeLabel = (stop: LabStop, deliveries: Map<string, NormalizedDelivery>): string => {
+  const labels = stop.deliveryIds.map((id) => deliveryTypeLabel(deliveries.get(id)));
+  return labels.includes("Comercial") ? "Comercial" : labels.includes("Residencial") ? "Residencial" : "Indefinido";
 };
 
 export const LaboratoryMap = ({
   scenario,
+  reference,
   endpoints,
   attempts = [],
   selectedAttemptId,
@@ -122,7 +118,10 @@ export const LaboratoryMap = ({
   const [isLegendOpen, setIsLegendOpen] = useState(false);
   const [internalPinMode, setInternalPinMode] = useState<"route" | "original">("route");
   const [expandedStopIds, setExpandedStopIds] = useState<Set<string>>(new Set());
-  const [prevAttemptId, setPrevAttemptId] = useState<string | null | undefined>(selectedAttemptId);
+  // Como no app normal, a referência humana desagrupa uma parada por vez.
+  const [expandedReferenceStopId, setExpandedReferenceStopId] = useState<string | null>(null);
+  const viewKey = `${reference ? "reference:" + reference.route.id : (selectedAttemptId ?? "raw")}:${scenario.id}:${scenario.importedAt}`;
+  const [prevAttemptId, setPrevAttemptId] = useState(viewKey);
 
   // Expande automaticamente a parada focada para inspeção sem efeito colateral de setState
   const effectiveExpandedStopIds = useMemo(() => {
@@ -132,9 +131,10 @@ export const LaboratoryMap = ({
   }, [expandedStopIds, focusedStopId]);
 
   // Redefine paradas expandidas ao alternar a receita ativa sem acionar setState em useEffect
-  if (selectedAttemptId !== prevAttemptId) {
-    setPrevAttemptId(selectedAttemptId);
+  if (viewKey !== prevAttemptId) {
+    setPrevAttemptId(viewKey);
     setExpandedStopIds(new Set());
+    setExpandedReferenceStopId(null);
   }
 
   const toggleStopExpansion = (stopId: string) => {
@@ -363,7 +363,50 @@ export const LaboratoryMap = ({
     const deliveriesMap = new Map(scenario.deliveries.map((d) => [d.id, d]));
 
     // 1.A. Renderização quando a rota ativa for Multimodal / Agrupada
-    if (hasGroupedStops && activeAttempt?.stops) {
+    const rawView = !activeAttempt && !effectiveSequence && (scenario.importOrigin === "raw-manifest" || scenario.importOrigin === "configured-route");
+    if (reference || rawView) {
+      const expandedMembers = new Set(reference?.route.stops.find((stop) => stop.id === expandedReferenceStopId)?.pointIds ?? []);
+      const models = reference ? referencePresentationModels(reference, expandedReferenceStopId) : rawPresentationModels(scenario);
+      for (const model of models) {
+        const coordinate: L.LatLngExpression = [model.lat, model.lng];
+        bounds.extend(coordinate);
+        const marker = L.marker(coordinate, { icon: createMarkerDivIcon({ ...model.iconProps, scale: 0.45 }) });
+        if (model.tooltipHtml) {
+          marker.bindTooltip(model.tooltipHtml);
+          if (typeof marker.bindPopup === "function") marker.bindPopup(model.tooltipHtml);
+        }
+        if (typeof marker.on === "function") {
+          if (reference && model.kind === "stop") marker.on("dblclick", () => setExpandedReferenceStopId(model.key));
+          else if (reference && expandedMembers.has(model.key)) marker.on("dblclick", () => setExpandedReferenceStopId(null));
+          else if (!reference && onSetStartEndpoint)
+            marker.on("click", (event: L.LeafletMouseEvent) => {
+              L.DomEvent?.stopPropagation(event);
+              onSetStartEndpoint(model.key);
+            });
+        }
+        layers.addLayer(marker);
+      }
+      if (reference) {
+        const paths = referencePresentationPaths(reference);
+        if (showFullRoute && paths.vehicle.length > 1)
+          layers.addLayer(
+            L.polyline(
+              paths.vehicle.map((p) => [p.lat, p.lng] as [number, number]),
+              { color: "#a855f7", weight: 4, dashArray: "8 4" }
+            )
+          );
+        if (showWalkCircuits)
+          for (const circuit of paths.walking) {
+            if (circuit.path.length > 1)
+              layers.addLayer(
+                L.polyline(
+                  circuit.path.map((p) => [p.lat, p.lng] as [number, number]),
+                  { color: "#f97316", weight: 2, dashArray: "4 4" }
+                )
+              );
+          }
+      }
+    } else if (hasGroupedStops && activeAttempt?.stops) {
       activeAttempt.stops.forEach((stop, index) => {
         const anchorCoord: L.LatLngExpression = [stop.anchor.position.lat, stop.anchor.position.lng];
         bounds.extend(anchorCoord);
@@ -378,8 +421,8 @@ export const LaboratoryMap = ({
         const isEnd = !isCircularRoute && ((isRouteMode && effectiveSequence && routeOrder === effectiveSequence.length) || index === activeAttempt.stops!.length - 1);
 
         // Regra de cores: se contiver entrega comercial, fica Azul (#2563eb); caso contrário, Verde (#10b981)
-        const isStopCommercial = isCommercialStop(stop, deliveriesMap);
-        const fillColor = isStopCommercial ? "#2563eb" : "#10b981";
+        const stopType = stopTypeLabel(stop, deliveriesMap);
+        const fillColor = typeColor(stopType);
 
         const isStepOrigin = !!(
           activeStepTrace &&
@@ -464,7 +507,7 @@ export const LaboratoryMap = ({
             const badgeHeight = isStepActive ? 28 : 22;
             const badgeIcon = L.divIcon({
               className: `routing-lab-stop-pin routing-lab-grouped-stop-pin ${isStepActive ? "routing-lab-step-active-pin" : ""}`,
-              html: `<div style="display: inline-flex; align-items: stretch; height: ${badgeHeight}px; background-color: ${fillColor}; border: ${borderWidth} solid ${borderColor}; border-radius: 5px; box-shadow: ${boxShadow}; overflow: hidden; cursor: pointer; white-space: nowrap; font-family: system-ui, sans-serif; user-select: none;" title="Parada Agrupada #${seqNumber} (${isStopCommercial ? "Comercial 🏢" : "Residencial 🏠"} · ${stop.deliveryIds.length} endereços, 📦 ${stop.packageCount})"><span style="display: flex; align-items: center; justify-content: center; min-width: ${isStepActive ? "24px" : "20px"}; padding: 0 4px; color: #ffffff; font-size: ${isStepActive ? "12px" : "11px"}; font-weight: 800;">${seqNumber}</span><span style="display: flex; align-items: center; gap: 2px; background-color: #f97316; color: #ffffff; padding: 0 4px; font-size: ${isStepActive ? "10px" : "9px"}; font-weight: 700; border-left: 1px solid rgba(255,255,255,0.7);">📦${stop.packageCount}</span></div>`,
+              html: `<div style="display: inline-flex; align-items: stretch; height: ${badgeHeight}px; background-color: ${fillColor}; border: ${borderWidth} solid ${borderColor}; border-radius: 5px; box-shadow: ${boxShadow}; overflow: hidden; cursor: pointer; white-space: nowrap; font-family: system-ui, sans-serif; user-select: none;" title="Parada Agrupada #${escapeHtml(String(seqNumber))} (${stopType} · ${stop.deliveryIds.length} endereços, 📦 ${stop.packageCount})"><span style="display: flex; align-items: center; justify-content: center; min-width: ${isStepActive ? "24px" : "20px"}; padding: 0 4px; color: #ffffff; font-size: ${isStepActive ? "12px" : "11px"}; font-weight: 800;">${escapeHtml(String(seqNumber))}</span><span style="display: flex; align-items: center; gap: 2px; background-color: #f97316; color: #ffffff; padding: 0 4px; font-size: ${isStepActive ? "10px" : "9px"}; font-weight: 700; border-left: 1px solid rgba(255,255,255,0.7);">📦${stop.packageCount}</span></div>`,
               iconSize: [isStepActive ? 56 : 48, badgeHeight],
               iconAnchor: [isStepActive ? 28 : 24, Math.round(badgeHeight / 2)],
             });
@@ -472,7 +515,7 @@ export const LaboratoryMap = ({
             const marker = L.marker(anchorCoord, { icon: badgeIcon, zIndexOffset });
 
             const tooltipContent =
-              `<strong>Parada Agrupada #${seqNumber}</strong> <span style="background: ${isStopCommercial ? "#2563eb" : "#10b981"}; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">${isStopCommercial ? "COMERCIAL 🏢" : "RESIDENCIAL 🏠"}</span> <span style="background: #ea580c; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">AGRUPADA (${stop.deliveryIds.length} endereços, 📦 ${stop.packageCount})</span><br/>` +
+              `<strong>Parada Agrupada #${escapeHtml(String(seqNumber))}</strong> <span style="background: ${typeColor(stopType)}; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">${stopType.toUpperCase()}</span> <span style="background: #ea580c; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">AGRUPADA (${stop.deliveryIds.length} endereços, 📦 ${stop.packageCount})</span><br/>` +
               `Endereços: <strong>${stop.deliveryIds.length}</strong> · Pacotes: <strong>${stop.packageCount}</strong><br/>` +
               `🚶 Distância de caminhada circular (malha viária): <strong>${distWalkStr}</strong><br/>` +
               `⏱️ Tempo de caminhada total (malha viária): <strong>${timeWalkStr}</strong><br/>` +
@@ -481,7 +524,7 @@ export const LaboratoryMap = ({
               `⏳ Tempo total na parada: <strong>${totalStopTimeStr}</strong> (caminhada + entrega + parada)<br/>` +
               `🎯 Raio de agrupamento configurado: <strong>${radiusMeters} m</strong><br/>` +
               `📏 Distância de caminhada da mais distante da âncora (linha reta/aérea): <strong>${maxDistAnchorStr}</strong>` +
-              `${stop.notes ? `<br/>${stop.notes}` : ""}<br/>` +
+              `${stop.notes ? `<br/>${escapeHtml(String(stop.notes))}` : ""}<br/>` +
               `<span style="color: #ea580c; font-size: 10px; font-weight: 600;">👆 Clique para inspecionar no painel · Duplo-clique para desagrupar</span>`;
 
             marker.bindTooltip(tooltipContent, { direction: "top", offset: [0, -10] });
@@ -507,14 +550,14 @@ export const LaboratoryMap = ({
             // 1. Âncora viária do veículo
             const anchorIcon = L.divIcon({
               className: "routing-lab-stop-anchor-pin",
-              html: `<div style="background-color: #ea580c; color: #ffffff; width: 28px; height: 28px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 0 3px #ea580c, 0 3px 8px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; font-size: 13px; cursor: pointer;" title="Âncora da Parada #${seqNumber} (Veículo estacionado) - Duplo clique para recolher">🚗</div>`,
+              html: `<div style="background-color: #ea580c; color: #ffffff; width: 28px; height: 28px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 0 3px #ea580c, 0 3px 8px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; font-size: 13px; cursor: pointer;" title="Âncora da Parada #${escapeHtml(String(seqNumber))} (Veículo estacionado) - Duplo clique para recolher">🚗</div>`,
               iconSize: [28, 28],
               iconAnchor: [14, 14],
             });
 
             const anchorMarker = L.marker(anchorCoord, { icon: anchorIcon, zIndexOffset: 700 });
             const anchorTooltip =
-              `<strong>Âncora Viária #${seqNumber}</strong><br/>` +
+              `<strong>Âncora Viária #${escapeHtml(String(seqNumber))}</strong><br/>` +
               `Veículo estacionado · <strong>${stop.deliveryIds.length} endereços a pé</strong> (📦 ${stop.packageCount} pacotes)<br/>` +
               `🚶 Distância de caminhada circular (malha viária): <strong>${distWalkStr}</strong><br/>` +
               `⏱️ Tempo de caminhada total (malha viária): <strong>${timeWalkStr}</strong><br/>` +
@@ -558,27 +601,27 @@ export const LaboratoryMap = ({
               circuitNodes.push({ coord: memLatlng, label: delLabel });
 
               // Cores do membro individual: verde residencial ou azul comercial + anel laranja de pertencimento ao grupo
-              const isDelCommercial = isCommercialDelivery(del);
-              const memberBg = isDelCommercial ? "#2563eb" : "#10b981";
+              const deliveryType = deliveryTypeLabel(del);
+              const memberBg = typeColor(deliveryType);
               const distToAnchor = computeHaversineMeters(stop.anchor.position, del.coordinate);
               const memServiceSeconds = computeDeliveryServiceSeconds(del, effectiveAssumptions).serviceSeconds;
               const isMemFocused = focusedStopId === stop.id && (focusedAddressIndex ?? 0) === memIdx;
 
               const memberIcon = L.divIcon({
                 className: `routing-lab-stop-member-pin ${isMemFocused ? "routing-lab-member-focused" : ""}`,
-                html: `<div style="background-color: ${memberBg}; color: #ffffff; width: ${isMemFocused ? "26px" : "22px"}; height: ${isMemFocused ? "26px" : "22px"}; border-radius: 50%; border: ${isMemFocused ? "3px" : "2px"} solid #ffffff; box-shadow: 0 0 0 ${isMemFocused ? "4px #f97316" : "3px #f97316"}, 0 2px 8px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; font-size: ${isMemFocused ? "12px" : "10px"}; font-weight: 800; cursor: pointer;" title="Endereço #${del.pointId ?? del.importedSequence} (Membro · ${isDelCommercial ? "Comercial 🏢" : "Residencial 🏠"})">${memIdx + 1}</div>`,
+                html: `<div style="background-color: ${memberBg}; color: #ffffff; width: ${isMemFocused ? "26px" : "22px"}; height: ${isMemFocused ? "26px" : "22px"}; border-radius: 50%; border: ${isMemFocused ? "3px" : "2px"} solid #ffffff; box-shadow: 0 0 0 ${isMemFocused ? "4px #f97316" : "3px #f97316"}, 0 2px 8px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; font-size: ${isMemFocused ? "12px" : "10px"}; font-weight: 800; cursor: pointer;" title="Endereço #${escapeHtml(String(del.pointId ?? del.importedSequence))} (Membro · ${deliveryType})">${memIdx + 1}</div>`,
                 iconSize: [isMemFocused ? 26 : 22, isMemFocused ? 26 : 22],
                 iconAnchor: [isMemFocused ? 13 : 11, isMemFocused ? 13 : 11],
               });
 
               const memMarker = L.marker(memLatlng, { icon: memberIcon, zIndexOffset: isMemFocused ? 800 : 500 });
               const memTooltip =
-                `<strong>Endereço #${del.pointId ?? del.importedSequence}</strong> <span style="background: ${isDelCommercial ? "#2563eb" : "#10b981"}; color: white; padding: 1px 4px; border-radius: 3px; font-size: 9px;">${isDelCommercial ? "Comercial 🏢" : "Residencial 🏠"}</span><br/>` +
-                `Endereço ${memIdx + 1}/${stop.deliveryIds.length} da Parada #${seqNumber}<br/>` +
+                `<strong>Endereço #${escapeHtml(String(del.pointId ?? del.importedSequence))}</strong> <span style="background: ${typeColor(deliveryType)}; color: white; padding: 1px 4px; border-radius: 3px; font-size: 9px;">${deliveryType}</span><br/>` +
+                `Endereço ${memIdx + 1}/${stop.deliveryIds.length} da Parada #${escapeHtml(String(seqNumber))}<br/>` +
                 `📦 Pacotes: <strong>${del.packages.length}</strong><br/>` +
                 `⏱️ Tempo de entrega: <strong>${formatDuration(memServiceSeconds)}</strong><br/>` +
                 `📏 Distância de caminhada até a âncora (linha reta/aérea): <strong>${formatDist(distToAnchor)}</strong>` +
-                `${del.notes ? `<br/>${del.notes}` : ""}<br/>` +
+                `${del.notes ? `<br/>${escapeHtml(String(del.notes))}` : ""}<br/>` +
                 `<span style="color: #ea580c; font-size: 10px; font-weight: 600;">👆 Clique para inspecionar no painel · Duplo-clique para recolher</span>`;
 
               memMarker.bindTooltip(memTooltip, { direction: "top", offset: [0, -10] });
@@ -634,12 +677,12 @@ export const LaboratoryMap = ({
 
                 const segText =
                   `<strong>Caminhada a Pé · Trecho ${segIdx + 1}/${totalSegs}</strong><br/>` +
-                  `De: ${fromNode.label}<br/>` +
-                  `Para: ${toNode.label}<br/>` +
+                  `De: ${escapeHtml(String(fromNode.label))}<br/>` +
+                  `Para: ${escapeHtml(String(toNode.label))}<br/>` +
                   `Distância de caminhada (${isNetwork ? "malha viária" : "linha reta/aérea"}): <strong>${segDistStr}</strong><br/>` +
                   `Tempo de caminhada: <strong>${segTimeStr}</strong><br/>` +
-                  (streetsList ? `🛣️ Vias a pé: <strong>${streetsList}</strong><br/>` : "") +
-                  `<span style="color: #ea580c; font-size: 10px;">Parada #${seqNumber} · Total circular: ${distWalkStr} (${timeWalkStr})</span>`;
+                  (streetsList ? `🛣️ Vias a pé: <strong>${escapeHtml(String(streetsList))}</strong><br/>` : "") +
+                  `<span style="color: #ea580c; font-size: 10px;">Parada #${escapeHtml(String(seqNumber))} · Total circular: ${distWalkStr} (${timeWalkStr})</span>`;
 
                 for (const part of displayParts) {
                   const approximationText = sidewalkGeometry
@@ -674,8 +717,8 @@ export const LaboratoryMap = ({
         } else {
           // Singleton stop (1 entrega)
           const singleDelivery = scenario.deliveries.find((d) => d.id === stop.deliveryIds[0]);
-          const isSingleCommercial = singleDelivery ? isCommercialDelivery(singleDelivery) : false;
-          const singletonFillColor = isSingleCommercial ? "#2563eb" : "#10b981";
+          const singleType = deliveryTypeLabel(singleDelivery);
+          const singletonFillColor = typeColor(singleType);
           const effectiveAssumptions = assumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;
           const singleServiceSeconds = singleDelivery ? computeDeliveryServiceSeconds(singleDelivery, effectiveAssumptions).serviceSeconds : 0;
           const singleOverheadSeconds = effectiveAssumptions.stopOverheadSeconds;
@@ -683,15 +726,15 @@ export const LaboratoryMap = ({
 
           const stopIcon = L.divIcon({
             className: `routing-lab-stop-pin ${isStepActive ? "routing-lab-step-active-pin" : ""}`,
-            html: `<div style="background-color: ${singletonFillColor}; color: #ffffff; width: ${pinSize}px; height: ${pinSize}px; border-radius: 50%; border: ${borderWidth} solid ${borderColor}; box-shadow: ${boxShadow}; display: flex; align-items: center; justify-content: center; font-size: ${pinSize >= 30 ? "13px" : seqNumber >= 100 ? "9px" : "11px"}; font-weight: 700; font-family: system-ui, sans-serif; cursor: pointer;" title="Parada #${seqNumber} (${isSingleCommercial ? "Comercial 🏢" : "Residencial 🏠"})">${seqNumber}</div>`,
+            html: `<div style="background-color: ${singletonFillColor}; color: #ffffff; width: ${pinSize}px; height: ${pinSize}px; border-radius: 50%; border: ${borderWidth} solid ${borderColor}; box-shadow: ${boxShadow}; display: flex; align-items: center; justify-content: center; font-size: ${pinSize >= 30 ? "13px" : seqNumber >= 100 ? "9px" : "11px"}; font-weight: 700; font-family: system-ui, sans-serif; cursor: pointer;" title="Parada #${escapeHtml(String(seqNumber))} (${singleType})">${escapeHtml(String(seqNumber))}</div>`,
             iconSize: [pinSize, pinSize],
             iconAnchor: [pinAnchor, pinAnchor],
           });
 
           const marker = L.marker(anchorCoord, { icon: stopIcon, zIndexOffset });
           const tooltipContent =
-            `<strong>Parada #${seqNumber}</strong> <span style="background: ${isSingleCommercial ? "#2563eb" : "#10b981"}; color: white; padding: 1px 4px; border-radius: 3px; font-size: 10px;">${isSingleCommercial ? "Comercial 🏢" : "Residencial 🏠"}</span>${
-              singleDelivery?.notes ? `<br/>${singleDelivery.notes}` : singleDelivery ? ` (${singleDelivery.pointId})` : ""
+            `<strong>Parada #${escapeHtml(String(seqNumber))}</strong> <span style="background: ${typeColor(singleType)}; color: white; padding: 1px 4px; border-radius: 3px; font-size: 10px;">${singleType}</span>${
+              singleDelivery?.notes ? `<br/>${escapeHtml(String(singleDelivery.notes))}` : singleDelivery ? ` (${escapeHtml(String(singleDelivery.pointId))})` : ""
             }<br/>` +
             `Endereços: <strong>1</strong> · 📦 Pacotes: <strong>${stop.packageCount}</strong><br/>` +
             `⏱️ Tempo de entrega: <strong>${formatDuration(singleServiceSeconds)}</strong><br/>` +
@@ -742,8 +785,8 @@ export const LaboratoryMap = ({
         }
 
         // Classificação: comercial (azul #2563eb) vs residencial (verde #10b981)
-        const isDelCommercial = isCommercialDelivery(delivery);
-        const fillColor = isDelCommercial ? "#2563eb" : "#10b981";
+        const deliveryType = deliveryTypeLabel(delivery);
+        const fillColor = typeColor(deliveryType);
 
         // Identificação se a parada faz parte do passo ativo (origem ou destino)
         const isStepOrigin = !!(activeStepTrace && (activeStepTrace.fromDeliveryId === delivery.id || (!activeStepTrace.fromDeliveryId && index === 0)));
@@ -780,7 +823,7 @@ export const LaboratoryMap = ({
 
         const pinIcon = L.divIcon({
           className: `routing-lab-stop-pin ${isStepActive ? "routing-lab-step-active-pin" : ""}`,
-          html: `<div style="background-color: ${fillColor}; color: #ffffff; width: ${pinSize}px; height: ${pinSize}px; border-radius: 50%; border: ${borderWidth} solid ${borderColor}; box-shadow: ${boxShadow}; display: flex; align-items: center; justify-content: center; font-size: ${pinSize >= 30 ? "13px" : seqNumber >= 100 ? "9px" : isExplicitFixedStart ? "12px" : "11px"}; font-weight: 700; font-family: system-ui, sans-serif; cursor: pointer;" title="Parada #${seqNumber} (${isDelCommercial ? "Comercial 🏢" : "Residencial 🏠"}${isStepOrigin ? " - Origem do Passo Ativo" : isStepDestination ? " - Destino do Passo Ativo" : isStart ? (isCircularRoute ? " - Início e Retorno" : " - Ponto de Partida") : isEnd ? " - Ponto de Término" : ""})">${seqNumber}</div>`,
```

