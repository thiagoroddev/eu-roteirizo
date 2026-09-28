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

### __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx b/__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx
index 4c00e4e..0a9a058 100644
--- a/__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx
+++ b/__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx
@@ -4,6 +4,10 @@ import { LaboratoryMap } from "./LaboratoryMap";
 import type { Scenario, NormalizedDelivery, WalkingDisplayGeometry } from "../../core/types";
 import type { StepDecisionTrace } from "../../core/trace";
 import L from "leaflet";
+import { parseScenarioJson } from "../scenarioImport";
+import { buildReferencePresentation } from "../referencePresentation";
+import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../../src/types/routeExport";
+import { DEFAULT_ROUTING_CONFIG } from "../../../../src/types/routing";
 
 const mapMethods = {
   setView: vi.fn().mockReturnThis(),
@@ -81,10 +85,67 @@ const mockScenario: Scenario = {
 };
 
 describe("browser/components/LaboratoryMap.tsx - Numeração Dinâmica e Mapa", () => {
+  it("shows raw addresses without visit numbers and escapes imported tooltip text", () => {
+    const hostile = '<img src=x onerror="alert(1)">';
+    render(<LaboratoryMap scenario={{ ...mockScenario, importOrigin: "raw-manifest", deliveries: [{ ...mockDeliveries[0], notes: hostile }] }} />);
+    const iconMarkup = vi
+      .mocked(L.divIcon)
+      .mock.calls.map(([options]) => String(options?.html))
+      .join("\n");
+    const tooltipMarkup = vi
+      .mocked(L.marker)
+      .mock.results.flatMap((r) => r.value.bindTooltip.mock.calls.map(([html]: [string]) => html))
+      .join("\n");
+    expect(iconMarkup).not.toContain("Parada #");
+    expect(tooltipMarkup).not.toContain("<img");
+    expect(tooltipMarkup).toContain("&lt;img");
+  });
   beforeEach(() => {
     vi.clearAllMocks();
   });
 
+  it("desagrupa uma parada da referência humana por vez, como no app normal", () => {
+    const point = (id: string, lat: number) => ({ id, lat, lng: 0, address: `Rua ${id}, casa`, packageCount: 1, packages: [{ id: `p-${id}`, rawData: {} }] });
+    const scenario = parseScenarioJson(
+      JSON.stringify({
+        schema: ROUTE_EXPORT_SCHEMA_V1,
+        version: 1,
+        manifestId: "map-expansion",
+        routeName: "Referência",
+        points: [point("a1", 0.001), point("a2", 0.002), point("b1", 0.011), point("b2", 0.012)],
+        route: {
+          id: "human",
+          createdAt: "2026-09-28",
+          startPoint: null,
+          config: { ...DEFAULT_ROUTING_CONFIG },
+          stops: [
+            { id: "stop-a", order: 1, vehicleStop: { lat: 0.0015, lng: 0 }, pointIds: ["a1", "a2"], radiusMeters: 80 },
+            { id: "stop-b", order: 2, vehicleStop: { lat: 0.0115, lng: 0 }, pointIds: ["b1", "b2"], radiusMeters: 80 },
+          ],
+        },
+      })
+    ).scenario;
+    const reference = buildReferencePresentation(scenario)!;
+    render(<LaboratoryMap scenario={scenario} reference={reference} />);
+
+    const renderedLats = () => vi.mocked(L.marker).mock.calls.map(([coordinate]) => (coordinate as [number, number])[0]);
+    const dblclickAt = (lat: number) => {
+      const index = renderedLats().indexOf(lat);
+      const marker = vi.mocked(L.marker).mock.results[index].value;
+      const handler = (vi.mocked(marker.on).mock.calls as unknown[][]).find((call) => call[0] === "dblclick")?.[1] as () => void;
+      vi.mocked(L.marker).mockClear();
+      act(() => handler());
+    };
+
+    expect(renderedLats()).toEqual([0.0015, 0.0115]);
+    dblclickAt(0.0015);
+    expect(renderedLats().sort()).toEqual([0.001, 0.002, 0.0115]);
+    dblclickAt(0.0115);
+    expect(renderedLats().sort()).toEqual([0.0015, 0.011, 0.012]);
+    dblclickAt(0.011);
+    expect(renderedLats()).toEqual([0.0015, 0.0115]);
+  });
+
   it("renders approximate sidewalks and explicit crossings with focused interaction instead of the centerline", () => {
     const onFocusStop = vi.fn();
     const geometry: WalkingDisplayGeometry = {
@@ -271,7 +332,8 @@ describe("browser/components/LaboratoryMap.tsx - Numeração Dinâmica e Mapa",
 
     const del3Html = htmlSnippets.find((h) => h.includes(">3</div>"));
     expect(del3Html).toBeDefined();
-    expect(del3Html).toContain("background-color: #10b981");
+    // Sem pista de tipo no endereço: Indefinido (cinza), como no app normal; o anel verde marca o início.
+    expect(del3Html).toContain("background-color: #64748b");
     expect(del3Html).toContain("0 0 0 3px #10b981");
   });
 
@@ -589,12 +651,12 @@ describe("browser/components/LaboratoryMap.tsx - Numeração Dinâmica e Mapa",
     const htmlSnippets = calls.map((c) => (c[0] as { html?: string })?.html ?? "");
 
     // Grupo com entrega comercial deve receber azul #2563eb
-    const commGroupHtml = htmlSnippets.find((h) => h.includes("Comercial 🏢"));
+    const commGroupHtml = htmlSnippets.find((h) => h.includes("(Comercial ·"));
     expect(commGroupHtml).toBeDefined();
     expect(commGroupHtml).toContain("background-color: #2563eb");
 
     // Parada exclusivamente residencial deve receber verde #10b981
-    const resGroupHtml = htmlSnippets.find((h) => h.includes("Residencial 🏠"));
+    const resGroupHtml = htmlSnippets.find((h) => h.includes("(Residencial)"));
     expect(resGroupHtml).toBeDefined();
     expect(resGroupHtml).toContain("background-color: #10b981");
   });
@@ -1134,8 +1196,89 @@ describe("browser/components/LaboratoryMap.tsx - Numeração Dinâmica e Mapa",
 
     // Verifica que as vias a pé aparecem no tooltip do trecho
     const tooltipTexts = polylineTooltipMock.mock.calls.map((c) => String(c[0]));
-    const segTooltip = tooltipTexts.find((t) => t.includes("Rua Garcia d'Ávila ➔ Rua Visconde de Pirajá"));
+    const segTooltip = tooltipTexts.find((t) => t.includes("Rua Garcia d&#39;Ávila ➔ Rua Visconde de Pirajá"));
     expect(segTooltip).toBeDefined();
     expect(segTooltip).toContain("Distância de caminhada (malha viária): <strong>120 m</strong>");
   });
+
+  it("exibe como texto IDs, notas e vias hostis de paradas agrupadas, sem escape duplo", () => {
+    const sinks: string[] = [];
+    const collect = vi.fn(function (this: unknown, html: unknown) {
+      sinks.push(String(html));
+      return this;
+    });
+    const previousMarker = vi.mocked(L.marker).getMockImplementation();
+    const previousPolyline = vi.mocked(L.polyline).getMockImplementation();
+    vi.mocked(L.marker).mockImplementation(() => ({ addTo: vi.fn(), bindTooltip: collect, bindPopup: collect, on: vi.fn().mockReturnThis() }) as unknown as L.Marker);
+    vi.mocked(L.polyline).mockImplementation(() => ({ addTo: vi.fn(), on: vi.fn().mockReturnThis(), bindTooltip: collect, bindPopup: collect }) as unknown as L.Polyline);
+
+    const hostile = '<img src=x onerror="alert(1)">';
+    const deliveries = [
+      { ...mockDeliveries[0], pointId: "a&<b>", notes: hostile },
+      { ...mockDeliveries[1], pointId: '"q"', notes: "Loja & Cia" },
+    ];
+    const attempt = {
+      attemptId: "att_hostile",
+      recipeId: "spike-stop-v1",
+      recipeName: "Hostil",
+      recipeVersion: "1",
+      status: "completed" as const,
+      operationsUsed: 1,
+      stepsUsed: 1,
+      durationMs: 1,
+      routeSequence: ["stop_h"],
+      stops: [{ id: "stop_h", anchor: { position: { lat: -22.98, lng: -43.2 } }, deliveryIds: ["del_1", "del_2"], packageCount: 2, kind: "grouped" as const, notes: hostile }],
+      stopMetrics: [
+        {
+          stopId: "stop_h",
+          walkStreetMeters: 100,
+          estimatedAccessMeters: 0,
+          totalWalkMeters: 100,
+          walkingSeconds: 100,
+          serviceSeconds: 60,
+          overheadSeconds: 30,
+          totalStopSeconds: 190,
+          deliveryCount: 2,
+          packageCount: 2,
+          deliveryUnitCount: 2,
+          walkSegments: [
+            {
+              distanceMeters: 50,
+              durationSeconds: 50,
+              path: [
+                { lat: -22.98, lng: -43.2 },
+                { lat: -22.981, lng: -43.201 },
+              ],
+              streetNames: [hostile],
+              isConnected: true,
+              evidence: { source: "network" as const, category: "network" as const, providerId: "local-walking", isNetworkProven: true, isCoincident: false },
+            },
+          ],
+        },
+      ],
+    };
+
+    render(<LaboratoryMap scenario={{ ...mockScenario, deliveries }} attempts={[attempt]} selectedAttemptId="att_hostile" showWalkCircuits={true} focusedStopId="stop_h" focusedAddressIndex={0} />);
+    const iconMarkup = vi.mocked(L.divIcon).mock.calls.map(([options]) => String((options as { html?: string })?.html ?? ""));
+    const markup = [...sinks, ...iconMarkup].join("\n");
+
+    expect(markup).not.toContain("<img");
+    expect(markup).not.toContain("a&<b>");
+    expect(markup).toContain("a&amp;&lt;b&gt;");
+    expect(markup).toContain("Loja &amp; Cia");
+    expect(markup).not.toContain("&amp;amp;");
+    expect(markup).not.toContain("&amp;lt;");
+    // Não vazar os mocks trocados para testes declarados depois deste.
+    vi.mocked(L.marker).mockImplementation(previousMarker!);
+    vi.mocked(L.polyline).mockImplementation(previousPolyline!);
+  });
+
+  it("pinos de tentativa usam a coluna Location Type como fallback, igual à referência e ao app normal", () => {
+    const withColumn = { ...mockDeliveries[0], notes: "Rua Sem Pista, 10", packages: [{ id: "pkg-col", addressRaw: "Rua Sem Pista, 10", locationType: "HOME" }] };
+    const withoutColumn = { ...mockDeliveries[1], notes: "Rua Sem Pista, 12", packages: [{ id: "pkg-nocol", addressRaw: "Rua Sem Pista, 12" }] };
+    render(<LaboratoryMap scenario={{ ...mockScenario, deliveries: [withColumn, withoutColumn], importedOrder: [withColumn.id, withoutColumn.id] }} />);
+    const html = vi.mocked(L.divIcon).mock.calls.map(([options]) => String((options as { html?: string })?.html ?? ""));
+    expect(html.find((h) => h.includes(">1</div>"))).toContain("background-color: #10b981");
+    expect(html.find((h) => h.includes(">2</div>"))).toContain("background-color: #64748b");
+  });
 });

```

