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

### __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx

```diff
diff --git a/__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx b/__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx
index 2567ef4..1ce0ee1 100644
--- a/__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx
+++ b/__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx
@@ -1,10 +1,16 @@
 import { describe, it, expect, vi, beforeEach } from "vitest";
-import { render, screen, fireEvent, act } from "@testing-library/react";
+import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
 import "fake-indexeddb/auto";
 import { LaboratoryPage } from "./LaboratoryPage";
-import { clearActiveLabSession, saveActiveLabSession } from "./storage";
+import { clearActiveLabSession, saveActiveLabSession, saveLabRun, saveScenario } from "./storage";
 import { PRESET_MODELED_TIME } from "../formulas/presets";
 import { generateSyntheticScenario } from "./syntheticScenarios";
+import { parseScenarioJson } from "./scenarioImport";
+import { projectExecutableScenario } from "../core/scenario";
+import type { LabRunManifest } from "../core/manifest";
+import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
+import { COLUMN_NAMES, ICON_KEYS } from "../../../src/constants";
+import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";
 
 const mapMethods = {
   setView: vi.fn().mockReturnThis(),
@@ -82,6 +88,49 @@ vi.mock("./hooks/useLabRunner", () => ({
 }));
 
 describe("browser/LaboratoryPage.tsx - Bancada Visual", () => {
+  it("shows the saved human reference and dossier before running recipes", () => {
+    const scenario = generateSyntheticScenario(2, "Human import");
+    const points = scenario.deliveries.map((d) => ({ id: d.id, ...d.coordinate, address: "Casa", packageCount: 1, packages: [{ id: d.id, rawData: {} }] }));
+    saveActiveLabSession({
+      scenario: {
+        ...scenario,
+        importOrigin: "configured-route",
+        referenceRoute: {
+          routeName: "Minha referência visual",
+          stops: [],
+          sequence: [],
+          coverage: {
+            plannedDeliveryIds: [],
+            unplannedDeliveryIds: scenario.importedOrder,
+            isComplete: false,
+            isPartial: false,
+            isEmpty: true,
+            universeDeliveryCount: 2,
+            plannedDeliveryCount: 0,
+            unknownUniverse: false,
+          },
+          sourcePoints: points,
+          sourceRoute: {
+            id: "human",
+            createdAt: "2026-09-28",
+            startPoint: null,
+            stops: [],
+            config: { walkingSpeedKmh: 5, vehicleSpeedKmh: 30, deliveryBaseSeconds: 120, deliveryPerPackageSeconds: 30, autoRadiusMeters: 150 },
+          },
+        },
+      },
+      endpoints: scenario.endpoints,
+      formula: PRESET_MODELED_TIME,
+      selectedRecipeIds: [],
+      manifest: null,
+      selectedAttemptId: null,
+      currentStepIndex: 1,
+    });
+    render(<LaboratoryPage />);
+    expect(screen.getByRole("heading", { name: "Minha referência visual" })).toBeDefined();
+    expect(screen.getByText("Referência humana · comparação visual")).toBeDefined();
+    expect(screen.getByRole("button", { name: /Baixar Dossiê/i })).toBeDefined();
+  });
   beforeEach(() => {
     vi.clearAllMocks();
     clearActiveLabSession();
@@ -587,3 +636,177 @@ describe("browser/LaboratoryPage.tsx - Bancada Visual", () => {
     expect(screen.getByText(/Selecione ao menos uma receita para iniciar a rodada/i)).toBeInTheDocument();
   });
 });
+
+function configuredRouteScenario() {
+  const point = (id: string, lng: number, address: string, type: string) => ({
+    id,
+    lat: 0,
+    lng,
+    address,
+    packageCount: 1,
+    packages: [{ id: `p-${id}`, rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: address, [COLUMN_NAMES.LOCATION_TYPE]: type } }],
+  });
+  return parseScenarioJson(
+    JSON.stringify({
+      schema: ROUTE_EXPORT_SCHEMA_V1,
+      version: 1,
+      manifestId: "page-fixture",
+      routeName: "Roteiro humano salvo",
+      points: [point("a", 0, "Rua A, 1, casa", ICON_KEYS.HOME), point("b", 0.001, "Rua B, 2, loja", ICON_KEYS.OFFICE)],
+      route: {
+        id: "human",
+        createdAt: "2026-09-28",
+        startPoint: { lat: 0, lng: -0.001 },
+        config: { ...DEFAULT_ROUTING_CONFIG },
+        ignoredPointIds: [],
+        stops: [{ id: "group", order: 1, vehicleStop: { lat: 0, lng: 0.0005 }, pointIds: ["b", "a"], radiusMeters: 80 }],
+      },
+    })
+  ).scenario;
+}
+
+/** Valores exibidos nos cards da referência (sem o rótulo do botão de visibilidade). */
+function referenceIndicators(): string[] {
+  const region = screen.getByRole("region", { name: "Referência humana" });
+  return Array.from(region.querySelectorAll("strong")).map((value) => value.textContent ?? "");
+}
+
+function idleRunner(overrides: Record<string, unknown> = {}) {
+  return {
+    status: "idle",
+    manifest: null,
+    progress: null,
+    completedAttempts: [],
+    error: null,
+    startRun: vi.fn(),
+    cancelRun: vi.fn(),
+    reevaluateRun: vi.fn(),
+    resetRun: vi.fn(),
+    setManifest: vi.fn(),
+    ...overrides,
+  };
+}
+
+describe("browser/LaboratoryPage.tsx - referência humana independente dos cálculos", () => {
+  beforeEach(() => {
+    vi.clearAllMocks();
+    clearActiveLabSession();
+    mockLabRunnerOverride = null;
+  });
+
+  it("alterna a referência e muda a fórmula sem disparar cálculo nem alterar indicadores; START_RUN recebe só a projeção executável", async () => {
+    const scenario = configuredRouteScenario();
+    const startRun = vi.fn();
+    mockLabRunnerOverride = idleRunner({ startRun });
+    saveActiveLabSession({ scenario, endpoints: { start: { kind: "free" }, end: { kind: "free" } }, formula: PRESET_MODELED_TIME, selectedRecipeIds: ["imported-order-individual"] });
+    render(<LaboratoryPage />);
+
+    const indicators = referenceIndicators;
+    const before = indicators();
+    expect(screen.getByRole("heading", { name: "Roteiro humano salvo" })).toBeDefined();
+    expect(before).not.toContain("N/D");
+
+    const toggle = screen.getByRole("button", { name: /Ocultar referência no mapa/i });
+    fireEvent.click(toggle);
+    fireEvent.click(screen.getByRole("button", { name: /Mostrar referência no mapa/i }));
+    expect(startRun).not.toHaveBeenCalled();
+    expect(indicators()).toEqual(before);
+
+    // O artefato humano não é receita executável.
+    expect(screen.queryByRole("checkbox", { name: /Roteiro humano salvo/i })).toBeNull();
+
+    await act(async () => {
+      fireEvent.click(screen.getByRole("button", { name: /Executar Receitas Selecionadas/i }));
+    });
+    expect(startRun).toHaveBeenCalledTimes(1);
+    const payload = startRun.mock.calls[0][0];
+    expect(payload.scenario.referenceRoute).toBeUndefined();
+    expect(payload.scenario.importOrigin).toBeUndefined();
+    expect(payload.scenario.stops).toBeUndefined();
+    expect(payload.endpoints).toEqual({ start: { kind: "free" }, end: { kind: "free" } });
+    expect(payload.scenario.deliveries.map((d: { id: string }) => d.id)).toEqual(scenario.deliveries.map((d) => d.id));
+    expect(indicators()).toEqual(before);
+  });
+
+  it("reavaliar com outra fórmula não recalcula o perfil humano", () => {
+    const scenario = configuredRouteScenario();
+    const reevaluateRun = vi.fn();
+    const manifest = {
+      runId: "run_formula_ref",
+      createdAt: "2026-09-28T12:00:00.000Z",
+      scenarioFingerprint: "fp",
+      scenarioName: scenario.title,
+      deliveryCount: scenario.deliveries.length,
+      packageCount: 2,
+      roadGraphFingerprint: "synthetic_geodesic_v1",
+      endpoints: { start: { kind: "free" as const }, end: { kind: "free" as const } },
+      formula: PRESET_MODELED_TIME,
+      status: "completed" as const,
+      commonPreparationMs: 1,
+      totalDurationMs: 1,
+      attempts: [],
+    };
+    mockLabRunnerOverride = idleRunner({ status: "completed", manifest, reevaluateRun });
+    saveActiveLabSession({ scenario, endpoints: { start: { kind: "free" }, end: { kind: "free" } }, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
+    render(<LaboratoryPage />);
+
+    const indicators = referenceIndicators;
+    const before = indicators();
+    fireEvent.click(screen.getByText("Ajustar pesos da avaliação"));
+    fireEvent.click(screen.getByRole("button", { name: "Aplicar pesos" }));
+    expect(reevaluateRun).toHaveBeenCalledTimes(1);
+    expect(indicators()).toEqual(before);
+  });
+
+  it("reabre do histórico o snapshot com referência da mesma revisão, não a projeção salva no manifesto", async () => {
+    const scenario = configuredRouteScenario();
+    const projected = projectExecutableScenario(scenario);
+    await saveLabRun({
+      runId: "run_history_reference",
+      createdAt: "2026-09-28T12:00:00.000Z",
+      scenarioFingerprint: "fp",
+      scenarioName: scenario.title,
+      deliveryCount: scenario.deliveries.length,
+      packageCount: 2,
+      roadGraphFingerprint: "synthetic_geodesic_v1",
+      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
+      formula: PRESET_MODELED_TIME,
+      status: "completed",
+      commonPreparationMs: 1,
+      totalDurationMs: 1,
+      attempts: [],
+      scenario: projected,
+    } as LabRunManifest);
+    await saveScenario(scenario);
+
+    mockLabRunnerOverride = idleRunner();
+    render(<LaboratoryPage />);
+    expect(screen.queryByRole("region", { name: "Referência humana" })).toBeNull();
+
+    fireEvent.click(screen.getByRole("button", { name: /Histórico/i }));
+    fireEvent.click(await screen.findByRole("button", { name: /Abrir/i }, { timeout: 5000 }));
+    expect(await screen.findByRole("heading", { name: "Roteiro humano salvo" }, { timeout: 5000 })).toBeDefined();
+  }, 15000);
+
+  it("importação inválida preserva o cenário coerente; trocar para cenário sem referência remove os indicadores humanos", async () => {
+    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
+    vi.spyOn(console, "error").mockImplementation(() => {});
+    mockLabRunnerOverride = idleRunner();
+    saveActiveLabSession({ scenario: configuredRouteScenario(), endpoints: { start: { kind: "free" }, end: { kind: "free" } }, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
+    render(<LaboratoryPage />);
+    const before = referenceIndicators();
+
+    await act(async () => {
+      fireEvent.change(screen.getByLabelText(/Importar Romaneio Bruto/i), { target: { files: [new File(["{"], "quebrado.json", { type: "application/json" })] } });
+    });
+    await waitFor(() => expect(alertSpy).toHaveBeenCalled());
+    expect(referenceIndicators()).toEqual(before);
+
+    await act(async () => {
+      fireEvent.change(screen.getByLabelText(/Cenários Sintéticos Rápidos/i), { target: { value: "tiny" } });
+    });
+    expect(screen.queryByRole("region", { name: "Referência humana" })).toBeNull();
+    expect(screen.queryByRole("heading", { name: "Roteiro humano salvo" })).toBeNull();
+    alertSpy.mockRestore();
+  });
+});

```

