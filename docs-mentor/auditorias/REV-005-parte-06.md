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

