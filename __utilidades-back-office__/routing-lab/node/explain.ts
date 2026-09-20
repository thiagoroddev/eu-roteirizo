/**
 * node/explain.ts - Utilitário CLI e programático de explicabilidade algorítmica para IAs e desenvolvedores.
 *
 * Lê um manifesto ou pacote experimental do laboratório e formata a trilha de decisões
 * passo a passo em formato tabular markdown ou JSON estruturado para auditoria por IA.
 *
 * Uso via CLI:
 *   npm run lab:explain -- --file .mentor-saidas/routing-lab/<runId>/manifest.json
 *   npm run lab:explain -- --file experimento.json --recipe nearest-neighbor-road-v1 --step 3
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import type { LabRunManifest, LabRunAttempt } from "../core/manifest";
import { type StepDecisionTrace, formatDecisionTraceSummary } from "../core/trace";

export interface ExplainOptions {
  readonly manifestPath?: string;
  readonly manifest?: LabRunManifest;
  readonly recipeId?: string;
  readonly stepIndex?: number;
  readonly asJson?: boolean;
}

export interface ExplainResult {
  readonly runId: string;
  readonly recipeId: string;
  readonly recipeName: string;
  readonly stepsCount: number;
  readonly summaryMarkdown: string;
  readonly stepDetail?: StepDecisionTrace;
  readonly fullTraces?: readonly StepDecisionTrace[];
}

export function explainRun(options: ExplainOptions): ExplainResult {
  let manifest: LabRunManifest;

  const resolvedPath = options.manifestPath ? resolve(process.cwd(), options.manifestPath) : undefined;

  if (options.manifest) {
    manifest = options.manifest;
  } else if (resolvedPath && existsSync(resolvedPath)) {
    const content = readFileSync(resolvedPath, "utf-8");
    const parsed = JSON.parse(content);
    // Suporta tanto manifest.json direto quanto pacote experimental { manifest, scenario }
    manifest = (parsed.manifest ?? parsed) as LabRunManifest;
  } else {
    throw new Error(`É necessário fornecer um objeto manifest ou um caminho de arquivo válido (${options.manifestPath ?? "não fornecido"}).`);
  }

  // Localiza a tentativa
  let targetAttempt: LabRunAttempt | undefined;
  if (options.recipeId) {
    targetAttempt = manifest.attempts.find((a) => a.recipeId === options.recipeId);
    if (!targetAttempt) {
      throw new Error(`Receita "${options.recipeId}" não encontrada nas tentativas da rodada.`);
    }
  } else {
    // Escolhe a primeira tentativa concluída que possua trilha de decisão
    targetAttempt = manifest.attempts.find((a) => a.status === "completed" && a.decisionTrace && a.decisionTrace.length > 0) ?? manifest.attempts.find((a) => a.status === "completed");
  }

  if (!targetAttempt) {
    throw new Error("Nenhuma tentativa concluída encontrada na rodada.");
  }

  const traces = targetAttempt.decisionTrace ?? [];
  const summaryMarkdown = formatDecisionTraceSummary(traces);

  let stepDetail: StepDecisionTrace | undefined;
  if (options.stepIndex !== undefined && options.stepIndex >= 1 && options.stepIndex <= traces.length) {
    stepDetail = traces[options.stepIndex - 1];
  }

  return {
    runId: manifest.runId,
    recipeId: targetAttempt.recipeId,
    recipeName: targetAttempt.recipeName,
    stepsCount: traces.length,
    summaryMarkdown,
    stepDetail,
    fullTraces: traces,
  };
}

// Execução via linha de comando
if (process.argv[1]?.includes("explain")) {
  const args = process.argv.slice(2);
  let filePath: string | undefined;
  let recipeId: string | undefined;
  let stepIndex: number | undefined;
  let asJson = false;

  for (let i = 0; i < args.length; i++) {
    if ((args[i] === "--file" || args[i] === "-f") && args[i + 1]) {
      filePath = args[++i];
    } else if ((args[i] === "--recipe" || args[i] === "-r") && args[i + 1]) {
      recipeId = args[++i];
    } else if ((args[i] === "--step" || args[i] === "-s") && args[i + 1]) {
      stepIndex = parseInt(args[++i], 10);
    } else if (args[i] === "--json") {
      asJson = true;
    }
  }

  if (!filePath) {
    console.error("Uso: npx tsx __utilidades-back-office__/routing-lab/node/explain.ts --file <caminho-do-manifesto.json> [--recipe <id>] [--step <n>] [--json]");
    process.exit(1);
  }

  try {
    const res = explainRun({ manifestPath: filePath, recipeId, stepIndex, asJson });

    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`\n======================================================`);
      console.log(`EXPLICABILIDADE ALGORÍTMICA - RODADA: ${res.runId}`);
      console.log(`Receita: ${res.recipeName} (${res.recipeId}) - ${res.stepsCount} passos`);
      console.log(`======================================================\n`);

      if (res.stepDetail) {
        const s = res.stepDetail;
        console.log(`--- DETALHE DO PASSO #${s.stepIndex} ---`);
        console.log(`Origem: ${s.fromDeliveryId ?? "INÍCIO"} ➔ Destino Escolhido: ${s.chosenDeliveryId}`);
        console.log(`Acumulado: ${s.cumulativeDistanceMeters ? `${s.cumulativeDistanceMeters.toFixed(0)}m` : "—"}`);
        console.log(`Justificativa: ${s.rationale}\n`);
        console.log(`Opções Avaliadas (${s.candidatesEvaluated.length}):`);
        s.candidatesEvaluated.forEach((c) => {
          const delta = c.deltaMeters ? ` (+${c.deltaMeters.toFixed(0)}m)` : "";
          const mark = c.chosen ? "✓ [ESCOLHIDO]" : "✗ [DESCARTADO]";
          console.log(`  #${c.rank} ${mark} ${c.pointId ?? c.deliveryId}: ${c.distanceMeters.toFixed(0)}m${delta} - ${c.reason ?? ""}`);
        });
      } else {
        console.log(res.summaryMarkdown);
      }
      console.log();
    }
  } catch (err) {
    console.error(`Erro ao explicar rodada: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
