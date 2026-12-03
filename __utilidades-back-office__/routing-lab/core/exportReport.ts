/**
 * core/exportReport.ts - Geração determinística de relatórios e logs analíticos estruturados
 * para auditoria, inspeção matemática e consumo direto por modelos de IA (sem necessidade de prints).
 */

import { resolveRunRoutingEngine, type LabRunAttempt, type LabRunManifest } from "./manifest";
import { DEFAULT_SYNTHETIC_DETOUR_FACTOR } from "../providers/syntheticRoadProvider";
import { situacaoDoTrecho } from "./legSituation";
import { haversine } from "../../../src/utils/routing/geo";
import type { FormulaDefinition } from "../formulas/definition";

import {
  DEFAULT_OPERATIONAL_ASSUMPTIONS,
  DEFAULT_VALHALLA_ADVANCED_OPTIONS,
  type Scenario,
  type RouteLeg,
  type ScenarioEndpoints,
  type OperationalAssumptions,
  type LabStop,
  type RoutingEngineId,
  type CanonicalRouteMetrics,
  type ObservedTravelPath,
} from "./types";
import type { StepDecisionTrace } from "./trace";
import { DEFAULT_GROUPING_CONFIG, type GroupingConfig } from "./grouping";
import { appliedGroupingLimits, computeCohortWinners, evaluateAttemptEligibility } from "./eligibility";
import { resolveOperatorRouteAnchorsParameters } from "../algorithms/operatorRouteAnchors";
import { computeTradeOffDossier, categorizeAttempt } from "./categorization";
import { isReferenceAttempt, canCompareWithReference, summarizeEvidenceGaps } from "./referenceEvaluation";
import { routeWalkMeters } from "./walkBreakdown";
import { buildRouteReadingFromAttempt, formatRouteReading, mergeStoredDeltas } from "./routeReading";
import { formatDuration } from "./formatDuration";
import { buildComparisonMatrix, COMPARISON_SECTIONS, type ComparisonMatrix, type ComparisonRuler } from "./comparisonColumns";
import { summarizeDeliveryService, type DeliveryServiceSummary } from "./evaluateGrouped";
import { parcelsSeconds, signalsLoadedOf, sumTimeBreakdown, timeBreakdownLines, VALHALLA_PARCELS_SUM_NOTE } from "./timeAudit";
import { TIME_COST_GROUP_LABELS, TIME_COST_SETTINGS, changedTimeCostKeys, getTimeCostValue, resolveTimeCosts, timeCostsId } from "../providers/timeCostSettings";
import { describeGroupingStrategy } from "../grouping/strategies";
import { formatObservedTravelSeconds, summarizeObservedTravelCalibration } from "./observedTravelComparison";

export interface LabReportParams {
  readonly manifest?: LabRunManifest | null;
  readonly scenario: Scenario;
  readonly endpoints?: ScenarioEndpoints;
  readonly formula: FormulaDefinition;
  readonly groupingConfig?: GroupingConfig;
  readonly assumptions?: Partial<OperationalAssumptions>;
  readonly attempts?: readonly LabRunAttempt[];
  readonly focusedAttemptId?: string | null;
  readonly activeTraces?: readonly StepDecisionTrace[];
  readonly routingEngine?: RoutingEngineId;
  readonly roadGraphInfo?:
    | string
    | {
        readonly nodeCount: number;
        readonly edgeCount: number;
        readonly bbox?: {
          readonly minLat: number;
          readonly minLng: number;
          readonly maxLat: number;
          readonly maxLng: number;
        };
        readonly durationMs?: number;
      }
    | null;
  readonly roadGraphStatus?: "idle" | "loading" | "ready" | "fallback" | "failed";
  /** Current scenario measurements can be supplied explicitly when reporting a historical manifest. */
  readonly observedTravelPaths?: readonly ObservedTravelPath[];
}

/** Formata metros em km ou m */
function fmtDist(meters?: number | null): string {
  if (meters === undefined || meters === null || Number.isNaN(meters)) return "N/D";
  if (!Number.isFinite(meters)) return "Infinito";
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
}

/** Duração: o formatador único do laboratório (TASK-BG-066). Alias local para manter os pontos de uso. */
const fmtDur = formatDuration;

/** Status viário de um trecho na seção 6, pela mesma regra do mapa (core/legSituation.ts, TASK-BG-094). */
function statusViarioDoTrecho(leg: RouteLeg): string {
  const situacao = situacaoDoTrecho(leg);
  return situacao === "sem-caminho" ? "Sem caminho" : situacao === "estimado" ? "Estimado" : "Conectado";
}

/**
 * Mapa id -> "Parada #N" (posicao na rota) para unificar a numeracao no dossie inteiro (TASK-BG-065).
 * Cobre o id da parada (stop_gX / stop_addr) e, quando ha, cada entrega membro (del_...) e seu pointId,
 * para que a Secao 4 (sequencia), a 5 (explicabilidade) e a 6 (trechos) usem a mesma numeracao do card.
 */
function construirRotulosDeParada(routeSequence: readonly string[] | undefined, stops: readonly LabStop[] | undefined, deliveries: Scenario["deliveries"]): Map<string, string> {
  const rotulo = new Map<string, string>();
  if (!routeSequence) return rotulo;
  const stopMap = new Map((stops ?? []).map((s) => [s.id, s]));
  const delMap = new Map(deliveries.map((d) => [d.id, d]));
  routeSequence.forEach((nodeId, idx) => {
    const label = `Parada #${idx + 1}`;
    rotulo.set(nodeId, label);
    const stop = stopMap.get(nodeId);
    const membros = stop ? stop.deliveryIds : [nodeId, nodeId.replace("del_", "")];
    for (const delId of membros) {
      rotulo.set(delId, label);
      const del = delMap.get(delId);
      if (del?.pointId) rotulo.set(del.pointId, label);
    }
  });
  return rotulo;
}

/**
 * Troca ids de parada por "Parada #N" num texto livre (a rationale e cozida com os ids em core/trace.ts).
 * Ids distintos (com ":" / "_" / letras) sao trocados livres; chaves puramente numericas (pointId)
 * so sao trocadas quando precedidas de "Parada " / "Parada #", para nao corromper numeros como "90m".
 * Remove o prefixo "Parada " / "Parada #" ja presente, para nao gerar "Parada Parada #N". As chaves
 * sao processadas da mais longa para a mais curta, evitando colisao de substring (ex.: stop_g1 vs stop_g11).
 */
function aplicarRotulosEmTexto(texto: string, rotulos: Map<string, string>): string {
  let saida = texto;
  const chaves = [...rotulos.keys()].sort((a, b) => b.length - a.length);
  for (const chave of chaves) {
    const label = rotulos.get(chave)!;
    const numero = label.replace(/^Parada #?/, "");
    saida = saida.split(`Parada #${chave}`).join(`Parada #${numero}`);
    saida = saida.split(`Parada ${chave}`).join(`Parada #${numero}`);
    if (!/^\d+$/.test(chave)) {
      saida = saida.split(chave).join(label);
    }
  }
  return saida;
}

/**
 * Gera a tabela comparativa isolada (Markdown).
 */
export interface ComparisonReportOptions {
  readonly ruler?: ComparisonRuler;
  readonly baselineAttemptId?: string | null;
  readonly serviceSummary?: DeliveryServiceSummary;
  /** Motor de roteamento da rodada, como o card mostra no cabeçalho. */
  readonly engineLabel?: string;
}

/**
 * Tabela transposta do comparativo (TASK-BG-067): o mesmo modelo do card "Resultados da Rodada". Markdown não
 * tem célula mesclada, então as linhas iguais nas receitas viram a lista "Iguais" acima da tabela.
 */
function comparisonMatrixMarkdown(matrix: ComparisonMatrix, scoreText: (attempt: LabRunAttempt) => string): string[] {
  const { columns, rows } = matrix;
  const head = (i: number) => {
    const c = columns[i]!;
    if (c.isReference) return `Ref · ${c.shortName}`;
    return c.rank ? `${c.rank}º ${c.shortName}${c.isTie ? " (empate)" : ""}` : `— ${c.shortName}`;
  };
  const refIndex = columns.findIndex((c) => c.isReference);
  const equal: string[] = [];
  const table: string[] = [];
  table.push(`| Métrica | ${columns.map((_, i) => head(i)).join(" | ")} |`);
  table.push(`|---|${columns.map(() => "---").join("|")}|`);
  const modality = (attempt: LabRunAttempt) => {
    const category = categorizeAttempt(attempt);
    return category === "grouped" ? "🚶📦 Agrupada" : category === "reference" ? "👤 Referência" : "🚗 Individual";
  };
  table.push(`| Modalidade | ${columns.map((c) => modality(c.attempt)).join(" | ")} |`);
  for (const section of COMPARISON_SECTIONS) {
    const sectionRows = rows.filter((row) => row.section === section.id);
    for (const row of sectionRows.filter((r) => r.merge !== null)) {
      const merge = row.merge!;
      const value = `${merge.text}${merge.detail ? ` (${merge.detail})` : ""}`;
      const label = `${row.label}${row.hint ? ` ${row.hint}` : ""}`;
      if (merge.scope === "all") {
        equal.push(`${label}: ${value} em todas (${merge.count})`);
      } else {
        const covered = refIndex >= merge.start && refIndex < merge.start + merge.span;
        const ref = refIndex >= 0 && !covered ? row.cells[refIndex]! : undefined;
        equal.push(`${label}: ${value} nas ${merge.count} receitas${ref ? ` (referência: ${ref.text}${ref.detail ? ` · ${ref.detail}` : ""})` : ""}`);
      }
    }
    const varying = sectionRows.filter((r) => r.merge === null);
    if (varying.length === 0) continue;
    table.push(`| **${section.label}** |${columns.map(() => " ").join("|")}|`);
    for (const row of varying) {
      const label = `${row.level === "parcel" ? "· " : ""}${row.label}${row.hint ? ` ${row.hint}` : ""}`;
      const cells = row.cells.map((cell, i) => {
        const text = `${row.id === "score" ? scoreText(columns[i]!.attempt) : cell.text}${cell.detail ? ` · ${cell.detail}` : ""}`;
        return cell.best ? `**${text}**` : text;
      });
      table.push(`| ${label} | ${cells.join(" | ")} |`);
    }
  }
  const out: string[] = [];
  if (equal.length > 0) {
    out.push("**Iguais nas receitas exibidas** (fora da tabela):");
    for (const item of equal) out.push(`- ${item}`);
    out.push("");
  }
  out.push(...table);
  out.push("");
  out.push("Em negrito: melhor valor da linha entre as receitas (a referência não concorre).");
  out.push(`Nomes: ${columns.map((c, i) => `${head(i)} = ${c.fullName}`).join("; ")}.`);
  return out;
}

function isOrtoolsAttempt(attempt: LabRunAttempt): boolean {
  return [attempt.recipeId, attempt.recipeName, attempt.recipeSnapshot?.id, attempt.recipeSnapshot?.templateId].some((value) => /or[-\s]?tools/i.test(value ?? ""));
}

function attemptDisplayName(attempt: LabRunAttempt): string {
  const recipeVersionSuffix = attempt.recipeVersion ? `(v${attempt.recipeVersion})` : "";
  return recipeVersionSuffix && !attempt.recipeName.includes(recipeVersionSuffix) && !attempt.recipeName.toLowerCase().includes(`v${attempt.recipeVersion}`.toLowerCase())
    ? `${attempt.recipeName} ${recipeVersionSuffix}`
    : attempt.recipeName;
}

function hasOrtoolsCostMetricSnapshot(attempt: LabRunAttempt): boolean {
  return isOrtoolsAttempt(attempt) && Object.prototype.hasOwnProperty.call(attempt.recipeSnapshot?.parameters ?? {}, "costMetric");
}

function describeOrtoolsLocalObjective(attempt: LabRunAttempt): string | null {
  if (!isOrtoolsAttempt(attempt)) return null;

  const parameters = attempt.recipeSnapshot?.parameters;
  if (!parameters || !Object.prototype.hasOwnProperty.call(parameters, "costMetric")) {
    return "**Objetivo local OR-Tools (snapshot da receita)**: não registrado.";
  }

  const metric = parameters.costMetric;
  if (metric === "duration") {
    return "**Objetivo local OR-Tools (snapshot da receita)**: **Tempo** — `vehicleTravelSeconds` (segundos; `costMetric=duration`).";
  }
  if (metric === "distance") {
    return "**Objetivo local OR-Tools (snapshot da receita)**: **Distância** — `vehicleDistanceMeters` (metros; `costMetric=distance`).";
  }

  const serialized = typeof metric === "string" ? metric : (JSON.stringify(metric) ?? String(metric));
  const safeValue = serialized.replace(/`/g, "\\`").replace(/[\r\n]+/g, " ");
  return `**Objetivo local OR-Tools (snapshot da receita)**: métrica desconhecida — valor \`${safeValue}\`; unidade não identificada.`;
}

export function generateComparisonReport(attempts: readonly LabRunAttempt[], formula: FormulaDefinition, options?: ComparisonReportOptions): string {
  if (!attempts || attempts.length === 0) {
    return "_Nenhuma tentativa registrada nesta rodada._";
  }

  const lines: string[] = [];
  lines.push("### Resultados Comparativos da Rodada");
  lines.push("");
  lines.push(`- **Fórmula de Avaliação**: ${formula.name} (ID: \`${formula.id}\`, Unidade: \`${formula.unit}\`)`);
  if (formula.description) {
    lines.push(`  - _Descrição_: ${formula.description}`);
  }
  if (options?.engineLabel) lines.push(`- **Motor de Roteamento**: ${options.engineLabel}`);
  lines.push("");

  lines.push("Melhor desta rodada, sob este protocolo; sem promoção automática. Referências apenas visuais.");
  lines.push("Ranking operacional: menor tempo total completo. Score experimental: fórmula comum de avaliação.");
  for (const [idx, cohort] of computeCohortWinners(attempts).entries()) {
    lines.push(
      `- Coorte ${idx + 1}: individual ${attempts.find((a) => a.attemptId === cohort.individual)?.recipeName ?? "sem candidato elegível"}; agrupada ${attempts.find((a) => a.attemptId === cohort.grouped)?.recipeName ?? "sem candidato elegível"}.`
    );
    if (cohort.tiedAttemptIds.length > 1) lines.push("Empate entre candidatos; representante estável por ID.");
  }
  // Dossiê de Reconciliação Multimodal (quando há tanto individual quanto agrupada)
  const tradeOff = computeTradeOffDossier(attempts);
  if (tradeOff.bestIndividual && tradeOff.bestGrouped && tradeOff.vehicleDistanceDeltaMeters !== null) {
    lines.push("#### Dossiê de Reconciliação Multimodal (Trade-off Individual vs Agrupada)");
    lines.push("");
    lines.push(
      `- **Melhor Receita Individual**: **${tradeOff.bestIndividual.recipeName}** (Score: \`${tradeOff.bestIndividual.score?.toFixed(2)} ${formula.unit}\`, Dist. Veicular: ${fmtDist(tradeOff.bestIndividual.metrics?.vehicleDistanceMeters)})`
    );
    lines.push(
      `- **Melhor Receita Agrupada**: **${tradeOff.bestGrouped.recipeName}** (Score: \`${tradeOff.bestGrouped.score?.toFixed(2)} ${formula.unit}\`, Paradas: ${tradeOff.bestGrouped.metrics?.stopCount ?? tradeOff.bestGrouped.stops?.length ?? "-"}, Dist. Veicular: ${fmtDist(tradeOff.bestGrouped.metrics?.vehicleDistanceMeters)}, Dist. a Pé (rede + trecho final): ${fmtDist(routeWalkMeters(tradeOff.bestGrouped.metrics))})`
    );

    const deltaKmStr =
      (tradeOff.vehicleDistanceDeltaMeters ?? 0) <= 0
        ? `Economia de **${fmtDist(Math.abs(tradeOff.vehicleDistanceDeltaMeters ?? 0))}** (${tradeOff.vehicleDistanceDeltaPercent?.toFixed(1)}%)`
        : `Acréscimo de **${fmtDist(tradeOff.vehicleDistanceDeltaMeters ?? 0)}**`;
    lines.push(`- **Deslocamento Veicular**: ${deltaKmStr}`);
    lines.push(
      `- **Caminhada Pedestre Adicional**: **${(tradeOff.walkingDistanceDeltaMeters ?? 0) >= 0 ? "+" : ""}${fmtDist(tradeOff.walkingDistanceDeltaMeters)}** (${(tradeOff.walkingTimeDeltaSeconds ?? 0) >= 0 ? "+" : ""}${fmtDur(tradeOff.walkingTimeDeltaSeconds)})`
    );
    lines.push(
      `- **Redução de Paradas Veiculares**: **${-(tradeOff.stopCountReduction ?? 0)} paradas** (${tradeOff.stopCountReductionPercent === null ? "N/D" : (-tradeOff.stopCountReductionPercent).toFixed(0)}%)`
    );
    lines.push(`- **Veredito operacional**: ${tradeOff.verdictExplanation}`);
    lines.push("");
  }

  // Matriz transposta: o mesmo modelo do card (TASK-BG-067).
  const matrix = buildComparisonMatrix(attempts, { formula, ruler: options?.ruler, baselineAttemptId: options?.baselineAttemptId, serviceSummary: options?.serviceSummary });
  const sorted = matrix.columns.map((column) => column.attempt);
  for (const column of matrix.columns.filter((c) => c.rank === null && !isReferenceAttempt(c.attempt))) {
    lines.push(`${column.attempt.recipeName}: ${evaluateAttemptEligibility(column.attempt).reasons.join("; ")}`);
  }
  const scoreText = (att: LabRunAttempt) =>
    `\`${att.scoreBreakdown !== undefined ? `${att.scoreBreakdown.score.toFixed(2)} ${att.scoreBreakdown.unit}` : att.score !== undefined ? att.score.toFixed(2) : "N/D"}\``;
  lines.push(...comparisonMatrixMarkdown(matrix, scoreText));
  lines.push("");

  const ortoolsAttempts = sorted.filter(isOrtoolsAttempt);
  if (ortoolsAttempts.length > 0) {
    lines.push("#### Objetivos locais OR-Tools por tentativa", "");
    for (const attempt of ortoolsAttempts) {
      lines.push(`- **${attemptDisplayName(attempt)}** · status \`${attempt.status}\`: ${describeOrtoolsLocalObjective(attempt)}`);
    }
    lines.push("");
  }

  // Falhas com o motivo inteiro e avisos que não são erro, para nada passar em silêncio (TASK-BG-093).
  const flagged = attempts.filter((a) => a.comparisonRole !== "reference" && ((a.status === "failed" && a.error) || (a.warnings?.length ?? 0) > 0));
  if (flagged.length > 0) {
    lines.push("#### Falhas e avisos das receitas", "");
    for (const att of flagged) {
      if (att.status === "failed" && att.error) {
        lines.push(`- **${attemptDisplayName(att)}** · ❌ falhou:`);
        for (const line of att.error.split("\n")) lines.push(line ? `    > ${line}` : "    >");
      }
      if (att.warnings?.length) {
        lines.push(`- **${attemptDisplayName(att)}** · ⚠️ ${att.warnings.length} aviso(s):`);
        for (const warning of att.warnings) lines.push(`    - ${warning}`);
      }
    }
    lines.push("");
  }

  // Detalhes da decomposição da fórmula para as tentativas concluídas
  const completed = sorted.filter((a) => a.status === "completed" && a.scoreBreakdown);
  if (completed.length > 0) {
    lines.push("#### Decomposição das Variáveis de Cálculo da Fórmula por Receita");
    lines.push("");
    completed.forEach((att) => {
      const scoreStr = att.scoreBreakdown ? `${att.scoreBreakdown.score.toFixed(2)} ${att.scoreBreakdown.unit}` : String(att.score);
      const recipeDisplay = attemptDisplayName(att);

      lines.push(`- **${recipeDisplay}** (Score da Avaliação Comum: \`${scoreStr}\`):`);

      // 1. Variáveis utilizadas pelo algoritmo na sua busca heurística interna
      const optFormula = att.recipeSnapshot?.objectiveFormula;
      if (optFormula) {
        const activeTerms = (optFormula.terms ?? []).filter((t) => t.enabled !== false && t.weight > 0);
        const inactiveTerms = (optFormula.terms ?? []).filter((t) => t.enabled === false || t.weight <= 0);

        lines.push(`  - **Fórmula de Busca Própria da Variante** (Objetivo Local: \`${optFormula.unit}\`):`);
        if (activeTerms.length > 0) {
          lines.push(`    - _Variáveis Ativas na Busca_: ${activeTerms.map((t) => `\`${t.metric}\` (peso: ${t.weight})`).join(", ")}`);
        }
        if (inactiveTerms.length > 0) {
          lines.push(`    - _Variáveis Desativadas na Busca_: ${inactiveTerms.map((t) => `\`${t.metric}\``).join(", ")} (desconsideradas pelo algoritmo durante a otimização)`);
        }
      } else if (!hasOrtoolsCostMetricSnapshot(att)) {
        lines.push(`  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_`);
      }

      // 2. Grandezas físicas brutas computadas na solução
      if (att.metrics) {
        lines.push(`  - **Grandezas Físicas Computadas no Percurso**:`);
        lines.push(`    - Distância de Veículo (malha viária): **${fmtDist(att.metrics.vehicleDistanceMeters)}** (${att.metrics.vehicleDistanceMeters?.toFixed(1) ?? "0"} m)`);
        lines.push(`    - Tempo de Trânsito do Veículo: **${fmtDur(att.metrics.vehicleTravelSeconds)}** (${att.metrics.vehicleTravelSeconds?.toFixed(1) ?? "0"} s)`);
        lines.push(
          `    - Distância de Caminhada (rede + trecho final): **${fmtDist(routeWalkMeters(att.metrics))}** (pela rede ${fmtDist(att.metrics.walkStreetMeters)} + trecho final ${fmtDist(att.metrics.estimatedAccessMeters)}; tempo a pé: ${fmtDur(att.metrics.walkingSeconds)})`
        );
        const summary = options?.serviceSummary;
        const serviceParts =
          summary && summary.baseCount > 0 && Math.abs(att.metrics.serviceSeconds - summary.totalSeconds) < 0.5
            ? ` (${summary.baseCount} × ${fmtDur(summary.baseSeconds)}${summary.extraCount > 0 && summary.extraSeconds > 0 ? ` + ${summary.extraCount} extras × ${fmtDur(summary.extraSeconds)}` : ""})`
            : "";
        lines.push(`    - Tempo de Atendimento (entrega): **${fmtDur(att.metrics.serviceSeconds)}**${serviceParts}`);
        const perStop = att.metrics.stopCount > 0 ? Math.round(att.metrics.stopOverheadSeconds / att.metrics.stopCount) : 0;
        lines.push(
          `    - Overhead de Paradas: **${fmtDur(att.metrics.stopOverheadSeconds)}** (${att.metrics.stopCount ?? 0} ${att.metrics.stopCount === 1 ? "parada" : "paradas"} × ${perStop} s; cobrado pelo laboratório, o app não cobra)`
        );
        // O tempo do veiculo aberto por tipo: A* por tempo (TASK-RF-091) ou Valhalla (trace_attributes, TASK-BG-063).
        const parcels = sumTimeBreakdown(att.legs ?? []);
        if (parcels) {
          lines.push(`  - **Parcelas do Tempo do Veículo (${parcels.source === "valhalla" ? "Valhalla: segundos que ele somou em cada cruzamento" : "A* por tempo"})**:`);
          for (const line of timeBreakdownLines(parcels)) lines.push(`    - ${line}`);
          if (parcels.source === "valhalla") {
            lines.push(`    - Soma das parcelas: ${Math.round(parcelsSeconds(parcels))} s · tempo do veículo: ${Math.round(att.metrics.vehicleTravelSeconds)} s (${VALHALLA_PARCELS_SUM_NOTE})`);
          }
          if (signalsLoadedOf(att.legs ?? []) === 0) lines.push(`    - ⚠️ Rodada sem semáforos: a Overpass não respondeu e o tempo não inclui espera em semáforo.`);
        }
      }

      // 2.1 Qual limite a receita violou e em qual parada (TASK-BG-061, item 3).
      // A elegibilidade (core/eligibility.ts) dá o veredito e os motivos em nível de rota; aqui o
      // dossiê re-deriva a atribuição por parada a partir de stopMetrics vs os limites da rodada,
      // sem tocar o motor de elegibilidade. Só para receitas candidatas: a referência humana é
      // "apenas visual" de propósito e não é uma violação de limite.
      if (att.eligibility && !att.eligibility.isEligible && att.comparisonRole !== "reference") {
        lines.push(`  - **Elegibilidade**: ❌ não disputa o ranking (perfil ${att.eligibility.profile}):`);
        for (const reason of att.eligibility.reasons) {
          lines.push(`    - Motivo: ${reason}`);
        }
        // Card desligado e receita que forma as próprias paradas: os números do card não valem para ela (TASK-BG-092).
        const limits = appliedGroupingLimits(att);
        if (limits && att.stopMetrics && att.stopMetrics.length > 0) {
          const sequence = att.routeSequence ?? [];
          const violacoes: string[] = [];
          att.stopMetrics.forEach((stop, stopIdx) => {
            const seqPos = sequence.indexOf(stop.stopId);
            const pos = seqPos >= 0 ? seqPos + 1 : stopIdx + 1;
            if (limits.maxTotalWalkMeters !== undefined && stop.totalWalkMeters > limits.maxTotalWalkMeters) {
              violacoes.push(`Parada #${pos}: caminhada total ${fmtDist(stop.totalWalkMeters)} > limite ${fmtDist(limits.maxTotalWalkMeters)}`);
            }
            if (limits.maxLoopStreetMeters !== undefined && stop.deliveryCount > 1 && stop.totalWalkMeters > limits.maxLoopStreetMeters) {
              violacoes.push(`Parada #${pos}: circuito a pé ${fmtDist(stop.totalWalkMeters)} > limite ${fmtDist(limits.maxLoopStreetMeters)}`);
            }
            if (limits.maxPackagesPerStop !== undefined && stop.packageCount > limits.maxPackagesPerStop) {
              violacoes.push(`Parada #${pos}: ${stop.packageCount} pacotes > limite ${limits.maxPackagesPerStop}`);
            }
          });
          // Distância máxima a pé da parada, por endereço: a evidência da rodada guarda cada um (TASK-BG-068).
          if (limits.maxWalkFromStopMeters !== undefined) {
            for (const evidence of att.constraintEvidence ?? []) {
              const seqPos = sequence.indexOf(evidence.stopId);
              const pos = seqPos >= 0 ? `#${seqPos + 1}` : evidence.stopId;
              for (const address of evidence.addresses ?? []) {
                if (address.totalMeters > limits.maxWalkFromStopMeters) {
                  violacoes.push(`Parada ${pos}: ${address.label} a ${fmtDist(address.totalMeters)} da âncora pela rede > limite ${fmtDist(limits.maxWalkFromStopMeters)}`);
                }
              }
            }
          }
          if (violacoes.length > 0) {
            lines.push(`    - Limites estourados por parada:`);
            for (const violacao of violacoes) lines.push(`      - ${violacao}`);
          }
        }
      }

      // 3. Contribuição de cada termo sob a régua de avaliação comum da bancada
      lines.push(`  - **Decomposição sob a Régua Comum da Bancada (${formula.name})**:`);
      att.scoreBreakdown?.terms.forEach((term) => {
        lines.push(`    - \`${term.metric}\`: valor bruto = **${term.rawValue}**, peso = **${term.weight}**, contribuição = **${term.contribution.toFixed(2)}**`);
      });
      if (formula.constantTerm) {
        lines.push(`    - Termo constante: **${formula.constantTerm}**`);
      }
    });
    lines.push("");
  }

  return lines.join("\n");
}

/**
 * Gera a tabela da sequência completa de paradas do itinerário (Markdown).
 */
export function generateSequenceReport(
  scenario: Scenario,
  routeSequence?: readonly string[],
  legs?: readonly RouteLeg[],
  endpoints?: ScenarioEndpoints,
  stops?: readonly LabStop[],
  metrics?: CanonicalRouteMetrics
): string {
  if (!routeSequence || routeSequence.length === 0) {
    return "_Nenhuma rota disponível para listagem._";
  }

  const activeEndpoints = endpoints ?? scenario.endpoints;
  const isExternalStart = activeEndpoints?.start.kind === "externalCoordinate" && !!activeEndpoints.start.externalCoordinate;
  const isCircular = isExternalStart && activeEndpoints?.end.kind === "returnToOrigin";
  const deliveryMap = new Map(scenario.deliveries.map((d) => [d.id, d]));
  const stopMap = new Map((stops ?? []).map((s) => [s.id, s]));

  let cumDist = 0;
  let cumDur = 0;
  const lines: string[] = [];

  const totalItems = routeSequence.length + (isExternalStart ? 1 : 0) + (isCircular ? 1 : 0);
  lines.push(`### Sequência Completa de Paradas (${totalItems} paradas/pontos)`);
  lines.push("");
  if (isCircular) {
    lines.push("> **Modo**: Circuito Fechado 🔄 (partida do veículo independente com retorno à base)");
  } else if (isExternalStart) {
    lines.push("> **Modo**: Rota Aberta com Partida Independente 🚗");
  } else {
    lines.push("> **Modo**: Rota Aberta Convencional");
  }
  lines.push("");
  lines.push("| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho (malha viária) | Tempo Trecho | Distância Acumulada (malha viária) | Tempo Acumulado |");
  lines.push("|---|---|---|---|---|---|---|---|---|---|");

  let stepNumber = 1;

  // 1. Ponto de partida do veículo se externo
  if (isExternalStart && activeEndpoints?.start.externalCoordinate) {
    const coord = activeEndpoints.start.externalCoordinate;
    lines.push(`| 1 | 🚗 Partida | \`start-external\` | Ponto de Partida do Veículo | \`${coord.lat.toFixed(6)}, ${coord.lng.toFixed(6)}\` | - | 0 m | 0 s | 0 m | 0 s |`);
    stepNumber++;
  }

  // 2. Entregas e Paradas ordenadas
  routeSequence.forEach((nodeId, idx) => {
    const del = deliveryMap.get(nodeId) ?? scenario.deliveries.find((d) => d.id === nodeId || `stop_${d.id}` === nodeId || d.pointId === nodeId.replace("stop_", ""));
    const stop = stopMap.get(nodeId) ?? stops?.find((s) => s.id === nodeId || s.deliveryIds.includes(nodeId));

    let leg: RouteLeg | undefined;
    if (isExternalStart) {
      leg = legs && legs.length > idx ? legs[idx] : undefined;
    } else {
      leg = idx > 0 && legs && legs.length > idx - 1 ? legs[idx - 1] : undefined;
    }

    const legDist = leg ? leg.vehicleDistanceMeters + (leg.walkDistanceMeters || 0) : 0;
    const legDur = leg ? leg.vehicleDurationSeconds : 0;
    cumDist += legDist;
    cumDur += legDur;

    let typeStr = "📦 Entrega";
    // Identidade do trecho pela posição na rota, igual ao card "Sequência Completa de Paradas"
    // (RouteDetailsList usa idx + 1), em vez do id interno del_pt_/stop_ (TASK-BG-061, item 2).
    const label = `Parada #${idx + 1}`;
    let address = del?.notes || "Parada de entrega";
    let coordStr = del ? `\`${del.coordinate.lat.toFixed(6)}, ${del.coordinate.lng.toFixed(6)}\`` : "N/D";
    let pkgCount: number | string = del?.packages?.length ?? 1;

    if (stop) {
      pkgCount = stop.packageCount;
      coordStr = `\`${stop.anchor.position.lat.toFixed(6)}, ${stop.anchor.position.lng.toFixed(6)}\``;

      if (stop.deliveryIds.length > 1) {
        typeStr = "🚶📦 Parada Agrupada";
        address = `${stop.deliveryIds.length} endereços a pé (📦 ${stop.packageCount} pacotes)${stop.anchor.streetName ? ` · Âncora: ${stop.anchor.streetName}` : ""}`;
      } else {
        typeStr = "📦 Parada";
        const memberDel = deliveryMap.get(stop.deliveryIds[0]) ?? del;
        address = memberDel?.notes || (memberDel?.pointId ? `Ponto ${memberDel.pointId}` : stop.anchor.streetName ? `Âncora: ${stop.anchor.streetName}` : "Parada de entrega");
      }
    } else if (del) {
      address = del.notes || (del.pointId ? `Ponto ${del.pointId}` : "Parada de entrega");
      coordStr = `\`${del.coordinate.lat.toFixed(6)}, ${del.coordinate.lng.toFixed(6)}\``;
      pkgCount = del.packages.length;
    }

    const distTrecho = !isExternalStart && idx === 0 ? "Partida" : fmtDist(legDist);
    const durTrecho = !isExternalStart && idx === 0 ? "0 s" : fmtDur(legDur);

    lines.push(`| ${stepNumber} | ${typeStr} | \`${label}\` | ${address} | ${coordStr} | ${pkgCount} | ${distTrecho} | ${durTrecho} | ${fmtDist(cumDist)} | ${fmtDur(cumDur)} |`);

    stepNumber++;
  });

  // 3. Retorno ao ponto de partida se circular
  if (isCircular && activeEndpoints?.start.externalCoordinate) {
    const returnLegIndex = legs ? legs.length - 1 : -1;
    const leg = returnLegIndex >= 0 && legs ? legs[returnLegIndex] : undefined;
    const legDist = leg ? leg.vehicleDistanceMeters + (leg.walkDistanceMeters || 0) : 0;
    const legDur = leg ? leg.vehicleDurationSeconds : 0;
    cumDist += legDist;
    cumDur += legDur;

    const coord = activeEndpoints.start.externalCoordinate;
    lines.push(
      `| ${stepNumber} | 🏁 Retorno | \`return-base\` | Retorno ao Ponto de Partida / Base | \`${coord.lat.toFixed(6)}, ${coord.lng.toFixed(6)}\` | - | ${fmtDist(legDist)} | ${fmtDur(legDur)} | ${fmtDist(cumDist)} | ${fmtDur(cumDur)} |`
    );
  }

  lines.push("");
  // A tabela acima acumula os trechos do veículo entre paradas; a caminhada acontece dentro das
  // paradas (circuito a pé + trecho final) e vem do agregado canônico, não dos trechos do veículo.
  // Por isso o total soma a distância do veículo com routeWalkMeters(metrics) (TASK-BG-061, item 1).
  const vehicleTotalMeters = metrics?.vehicleDistanceMeters ?? cumDist;
  const walkTotalMeters = routeWalkMeters(metrics);
  const grandTotalMeters = vehicleTotalMeters + (walkTotalMeters ?? 0);
  const breakdownTotal = walkTotalMeters !== undefined ? ` (veículo ${fmtDist(vehicleTotalMeters)} + caminhada ${fmtDist(walkTotalMeters)})` : "";
  lines.push(`- **Distância Total Percorrida (veículo + caminhada) (malha viária)**: ${fmtDist(grandTotalMeters)}${breakdownTotal}`);
  lines.push(`- **Tempo Total em Deslocamento**: ${fmtDur(cumDur)}`);
  lines.push("");

  return lines.join("\n");
}

/**
 * Gera a explicabilidade passo a passo detalhada (Markdown).
 */
export function generateStepTraceReport(traces?: readonly StepDecisionTrace[], recipeName?: string, rotulos?: Map<string, string>, enderecos?: ReadonlyMap<string, string>): string {
  if (!traces || traces.length === 0) {
    return "_Nenhuma trilha de explicabilidade algorítmica disponível para esta rota._";
  }

  // Numeracao unica de parada: resolve um id para "Parada #N" (posicao na rota), com fallback ao id cru
  // quando nao e uma parada (ex.: start-external, return-base) ou nao ha mapa (TASK-BG-065).
  const rotular = (id: string | null | undefined): string => (id == null ? "Partida 🚗" : (rotulos?.get(id) ?? id));

  const lines: string[] = [];
  lines.push(`### Explicabilidade Algorítmica Passo a Passo${recipeName ? ` (${recipeName})` : ""}`);
  lines.push("");
  if (traces.some((trace) => trace.kind === "reconstructed_sequence")) {
    lines.push("> Sequência explicada a posteriori. Não é a busca e não mostra o que foi descartado.");
    lines.push("");
  }
  lines.push(`Total de decisões sequenciais registradas: **${traces.length} passos**.`);
  lines.push("");

  traces.forEach((trace) => {
    lines.push(`#### Passo #${trace.stepIndex}: De \`${rotular(trace.fromDeliveryId)}\` ➔ Para \`${rotular(trace.chosenDeliveryId)}\``);
    const rationale = rotulos ? aplicarRotulosEmTexto(trace.rationale, rotulos) : trace.rationale;
    lines.push(`- **Justificativa Algorítmica**: ${rationale}`);
    lines.push(`- **Progresso Acumulado**: ${fmtDist(trace.cumulativeDistanceMeters)} · ${fmtDur(trace.cumulativeDurationSeconds)}`);

    if (trace.candidatesEvaluated && trace.candidatesEvaluated.length > 0) {
      lines.push("");
      lines.push("| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |");
      lines.push("|---|---|---|---|---|---|---|---|---|---|");

      trace.candidatesEvaluated.forEach((c) => {
        const detour = c.distanceMeters && c.straightLineDistanceMeters && c.straightLineDistanceMeters > 0 ? `${(c.distanceMeters / c.straightLineDistanceMeters).toFixed(2)}x` : "1.00x";

        const veredito = c.chosen ? "⭐ **ESCOLHIDO**" : "❌ Descartado";
        // Delta na metrica da decisao, com sinal certo (antes saia "+-79 m"; TASK-RF-091).
        const deltaStr =
          c.decisionMetric === "duration" && c.deltaSeconds !== undefined
            ? Math.round(c.deltaSeconds) === 0
              ? "-"
              : `${c.deltaSeconds > 0 ? "+" : "-"}${Math.round(Math.abs(c.deltaSeconds))} s`
            : c.deltaMeters
              ? `${c.deltaMeters > 0 ? "+" : "-"}${fmtDist(Math.abs(c.deltaMeters))}`
              : "-";
        const costStr = c.cost !== undefined ? c.cost.toFixed(1) : "-";

        // Candidato identificado por "Parada #N" (posicao na rota) e o endereco legivel, como na secao 6;
        // sem o identificador cru (addr:...|...; TASK-BG-063). Fallback ao id se a parada nao resolver (TASK-BG-065).
        const pos = rotulos?.get(c.deliveryId) ?? (c.pointId ? rotulos?.get(c.pointId) : undefined);
        const endereco = enderecos?.get(c.deliveryId);
        const candLabel = pos ? (endereco ? `${pos} · ${endereco}` : pos) : (endereco ?? c.pointId ?? c.deliveryId);

        lines.push(
          `| ${c.rank} | \`${candLabel}\` | ${fmtDist(c.distanceMeters)} | ${fmtDist(c.straightLineDistanceMeters)} | ${detour} | ${fmtDur(c.durationSeconds)} | ${costStr} | ${deltaStr} | ${veredito} | ${c.reason ?? "-"} |`
        );
      });
      lines.push("");
    }
  });

  return lines.join("\n");
}

export interface LegInspectionReportOptions {
  readonly walkingSpeedMps?: number;
  readonly stopOverheadSeconds?: number;
}

/**
 * Gera os dados de inspeção de um trecho viário específico (Markdown).
 */
export function generateLegInspectionReport(leg: RouteLeg, legIndex: number, options?: LegInspectionReportOptions): string {
  const lines: string[] = [];
  lines.push(`### Inspeção do Trecho #${legIndex + 1}`);
  lines.push("");
  lines.push(`- **Origem**: \`${leg.fromDeliveryId ?? "Ponto de Partida 🚗"}\``);
  lines.push(`- **Destino**: \`${leg.toDeliveryId ?? "Retorno à Base 🏁"}\``);
  lines.push(`- **Distância de Veículo (malha viária)**: ${fmtDist(leg.vehicleDistanceMeters)} (${leg.vehicleDistanceMeters.toFixed(0)} m)`);
  if (leg.walkDistanceMeters) {
    lines.push(`- **Distância de Caminhada (malha viária)**: ${fmtDist(leg.walkDistanceMeters)}`);
  }
  if (options?.stopOverheadSeconds !== undefined && options.stopOverheadSeconds > 0 && leg.toDeliveryId) {
    lines.push(
      `- **Tempo de Trânsito do Veículo**: ${fmtDur(leg.vehicleDurationSeconds)} (+${options.stopOverheadSeconds} s de parada veicular = Total ${fmtDur(leg.vehicleDurationSeconds + options.stopOverheadSeconds)})`
    );
  } else {
    lines.push(`- **Tempo Estimado**: ${fmtDur(leg.vehicleDurationSeconds)}`);
  }
  lines.push(`- **Vértices Viários no Traçado (Polilinha Leaflet)**: ${leg.vehiclePathCoordinates.length} coordenadas`);
  lines.push(`- **Status da Conectividade Viária**: \`${leg.status}\``);

  if (leg.vehiclePathCoordinates.length > 1) {
    const fromCoord = leg.vehiclePathCoordinates[0];
    const toCoord = leg.vehiclePathCoordinates[leg.vehiclePathCoordinates.length - 1];
    if (fromCoord && toCoord) {
      const walkDist = haversine(fromCoord, toCoord);
      const speed = options?.walkingSpeedMps ?? 1.0;
      const walkSec = walkDist / speed;
      const roundTripSec = (walkDist * 2) / speed;
      const totalVehicleSec = leg.vehicleDurationSeconds + (options?.stopOverheadSeconds !== undefined && options.stopOverheadSeconds > 0 && leg.toDeliveryId ? options.stopOverheadSeconds : 0);
      const diffSec = Math.round(roundTripSec - totalVehicleSec);
      const feedback = diffSec > 0 ? `a pé seria ${fmtDur(diffSec)} mais lento` : diffSec < 0 ? `a pé seria ${fmtDur(Math.abs(diffSec))} mais rápido` : "tempos equivalentes";
      lines.push(`- **Comparativo a Pé (Apenas Consulta)**: ${fmtDist(walkDist)} (~${fmtDur(walkSec)} contínuo · ~${fmtDur(roundTripSec)} ida e volta · ${feedback})`);
    }
  }

  if (leg.streetNames && leg.streetNames.length > 0) {
    lines.push(`- **Vias Percorridas**: ${leg.streetNames.join(" ➔ ")}`);
  }

  lines.push("");
  return lines.join("\n");
}

/**
 * Caminhada da âncora até cada endereço, pela rede + trecho final (TASK-BG-068): é a distância que o limite
 * "Distância máxima a pé da parada" confere. O circuito a pé só passa por ela no 1º e no último endereço (os que
 * encostam na âncora); a dos outros é medida à parte.
 */
function anchorWalkLines(attempt: LabRunAttempt, rotulos: Map<string, string>): string[] {
  const evidence = (attempt.constraintEvidence ?? []).filter((item) => (item.addresses?.length ?? 0) > 0);
  const limit = appliedGroupingLimits(attempt)?.maxWalkFromStopMeters;
  // Receita que forma as próprias paradas com o card desligado: o limite é o dela, medido até a frente do endereço,
  // sem o trecho final; por isso não vira "> limite" sobre a medida desta seção, que inclui o trecho final (TASK-BG-092).
  const ownLimit =
    limit === undefined && attempt.recipeSnapshot?.capabilities?.formsOwnStops ? resolveOperatorRouteAnchorsParameters(attempt.recipeSnapshot.parameters).maxWalkFromStopMeters : undefined;
  if (evidence.length === 0) {
    if (attempt.executionMode !== "grouped") return [];
    return [
      "### Caminhada da âncora até cada endereço (pela rede + trecho final)",
      "",
      limit === undefined
        ? '_Sem medida por endereço: o limite "Distância máxima a pé da parada" não estava configurado nesta rodada._'
        : "_Sem medida por endereço: rodada gravada antes de a medida por endereço existir (TASK-BG-068)._",
      "",
    ];
  }
  // Ordem da rota, pela sequência gravada (TASK-BG-071): o texto do rótulo não é fonte de posição.
  const sequence = attempt.routeSequence ?? [];
  const position = (stopId: string) => {
    const index = sequence.indexOf(stopId);
    return index >= 0 ? index : Number.MAX_SAFE_INTEGER;
  };
  const out: string[] = [];
  out.push("### Caminhada da âncora até cada endereço (pela rede + trecho final)");
  out.push("");
  out.push(
    ownLimit !== undefined
      ? `A receita forma as próprias paradas e o card de agrupamento estava desligado: vale a Distância Máxima a Pé desde a Parada (receita, ${fmtDist(ownLimit)}), medida pela rede até a frente do endereço, sem o trecho final. Abaixo, a medida a partir da âncora com o trecho final. O circuito a pé só passa pela âncora no 1º e no último endereço.`
      : `Distância que o limite "Distância máxima a pé da parada"${limit !== undefined ? ` (${fmtDist(limit)})` : ""} confere, sempre medida a partir da âncora. O circuito a pé só passa por ela no 1º e no último endereço.`
  );
  out.push("");
  for (const item of [...evidence].sort((a, b) => position(a.stopId) - position(b.stopId))) {
    const label = rotulos.get(item.stopId) ?? item.stopId;
    const limitText = limit === undefined ? "" : item.maxWalkFromAnchorMeters > limit ? ` > limite ${fmtDist(limit)}` : ` (limite ${fmtDist(limit)})`;
    out.push(`- **${label}** · maior: ${fmtDist(item.maxWalkFromAnchorMeters)}${limitText}${item.networkProven ? "" : " · ⚠️ algum endereço sem prova de rede"}`);
    for (const address of item.addresses ?? []) {
      out.push(
        `  - ${address.label}: **${fmtDist(address.totalMeters)}** (rede ${fmtDist(address.networkMeters)} + trecho final ${fmtDist(address.finalLegMeters)}) · ${fmtDur(address.walkingSeconds)}${address.networkProven ? "" : " · estimado"}`
      );
    }
  }
  out.push("");
  return out;
}

function reportContext(value: string | undefined): string {
  return value === undefined ? "Não informado" : value.length === 0 ? "Em branco" : value;
}

function signedReportSeconds(seconds: number): string {
  return `${seconds > 0 ? "+" : seconds < 0 ? "−" : ""}${formatObservedTravelSeconds(Math.abs(seconds))}`;
}

function signedReportPercent(percent: number): string {
  return `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(Math.abs(percent))}%`;
}

function generateObservedTravelCalibrationLines(attempts: readonly LabRunAttempt[], paths: readonly ObservedTravelPath[], isCurrentSession: boolean): string[] {
  const summary = summarizeObservedTravelCalibration(attempts, paths);
  const lines = [
    `> As medições são anotações humanas e não comprovam GPS. ${isCurrentSession ? "Observações atuais da sessão; não substituem o snapshot histórico." : "Observações incorporadas ao cenário usado no relatório."}`,
    "",
  ];
  if (!summary.hasObservations) {
    lines.push("- Nenhum tempo observado registrado para comparar.");
    return lines;
  }
  if (summary.attempts.length === 0) {
    lines.push("- Há medições, mas nenhuma tentativa de solver concluída para comparar.");
    return lines;
  }

  for (const attempt of summary.attempts) {
    lines.push(`### ${attempt.recipeName}`);
    lines.push("");
    lines.push(`- **Cobertura**: ${attempt.matchedLegCount} / ${attempt.totalLegCount} trechos com correspondência exata e comprovada pela rede.`);
    if (attempt.matchedLegCount === 0) {
      lines.push("- Nenhuma geometria da tentativa coincide com um trecho observado.");
      lines.push("");
      continue;
    }
    lines.push(`- **Fingerprints correspondentes**: ${attempt.matchedFingerprints.map((fingerprint) => `\`${fingerprint}\``).join(", ")}`);
    for (const cohort of attempt.cohorts) {
      lines.push(
        `- **Coorte**: perfil ${reportContext(cohort.vehicleProfile)} · condições ${reportContext(cohort.conditionsNotes)} · ${cohort.geometryCount} geometria(s) distinta(s) · ${cohort.sampleCount} medição(ões).`
      );
      lines.push(`  - **Período observado**: ${cohort.earliestObservedAt} a ${cohort.latestObservedAt}.`);
      if (cohort.meanAbsoluteErrorSeconds === null || cohort.meanAbsolutePercentageError === null) {
        lines.push("  - Amostra insuficiente para MAE/MAPE: são necessárias 2 geometrias distintas na mesma coorte.");
      } else {
        lines.push(
          `  - **MAE**: ${formatObservedTravelSeconds(cohort.meanAbsoluteErrorSeconds)} · **MAPE**: ${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(cohort.meanAbsolutePercentageError)}%.`
        );
      }
      for (const geometry of cohort.geometries) {
        lines.push(
          `  - \`${geometry.fingerprint}\`: motor ${formatObservedTravelSeconds(geometry.estimatedSeconds)} · observado mediana ${formatObservedTravelSeconds(geometry.medianSeconds)} (n=${geometry.sampleCount}, min ${formatObservedTravelSeconds(geometry.minimumSeconds)}, max ${formatObservedTravelSeconds(geometry.maximumSeconds)}) · erro ${signedReportSeconds(geometry.signedErrorSeconds)} (${signedReportPercent(geometry.signedErrorPercent)}), absoluto ${formatObservedTravelSeconds(geometry.absoluteErrorSeconds)} (${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(geometry.absoluteErrorPercent)}%).`
        );
      }
    }
    lines.push("");
  }
  return lines;
}

/**
 * Gera o Dossiê Analítico Completo Unificado em Markdown.
 * Contém TODAS as variáveis de cálculo, metadados, malha viária, ranking, sequência e explicabilidade.
 */
export function generateFullLabReport(params: LabReportParams): string {
  const manifest = params.manifest;
  const scenario = manifest?.scenario ?? params.scenario;
  const endpoints = manifest?.endpoints ?? params.endpoints ?? scenario.endpoints;
  const formula = manifest?.formula ?? params.formula;
  const attempts = manifest?.attempts ?? params.attempts ?? [];
  const assumptions = manifest?.assumptions ?? params.assumptions;
  const { focusedAttemptId, activeTraces, roadGraphInfo, roadGraphStatus } = params;

  const activeEndpoints = endpoints ?? scenario.endpoints;
  const isExternalStart = activeEndpoints?.start.kind === "externalCoordinate" && !!activeEndpoints.start.externalCoordinate;
  const isCircular = isExternalStart && activeEndpoints?.end.kind === "returnToOrigin";

  const focusedAttempt = (focusedAttemptId ? attempts.find((a) => a.attemptId === focusedAttemptId) : undefined) ?? attempts.find((a) => a.status === "completed") ?? attempts[0];

  // Motor da rodada pela evidência gravada; a seleção da tela só vale sem evidência (TASK-BG-069).
  const effectiveEngine = resolveRunRoutingEngine({ roadGraphFingerprint: manifest?.roadGraphFingerprint, attempts, selected: params.routingEngine });

  const nowIso = new Date().toISOString();
  const runId = params.manifest?.runId ?? `manual_${nowIso.replace(/[:.]/g, "-")}`;

  const lines: string[] = [];

  lines.push(`# Dossiê Analítico de Roteirização · Relatório Completo para IA`);
  lines.push("");
  lines.push(
    `> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (\`routing-lab\`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.`
  );
  lines.push("");

  // 1. Metadados do Experimento
  lines.push("## 1. Metadados do Experimento");
  lines.push("");
  lines.push(`- **ID da Rodada**: \`${runId}\``);
  lines.push(`- **Data e Hora de Geração**: \`${nowIso}\``);
  const engineLabel =
    effectiveEngine === "valhalla"
      ? "**Valhalla (Local)** (motor C++ local via http://127.0.0.1:8002)"
      : effectiveEngine === "local"
        ? "**Local (A*)** (motor interno TypeScript sobre malha viária OSM)"
        : effectiveEngine === "local-time"
          ? "**A* por tempo (protótipo)** (malha viária OSM; tempo com classe da via, conversões e semáforos estimados, TASK-SPIKE-006)"
          : `**Geodésico (Sintético)** (distâncias em linha reta com fator urbano ${DEFAULT_SYNTHETIC_DETOUR_FACTOR}x)`;
  lines.push(`- **Motor de Roteamento**: ${engineLabel}`);
  lines.push(`- **Cenário / Romaneio**: **${scenario.title}** (ID: \`${scenario.id}\`)`);
  if (scenario.sourceFileName) {
    lines.push(`- **Arquivo Importado**: \`${scenario.sourceFileName}\``);
  }
  const atDisplay = scenario.atCodes && scenario.atCodes.length > 0 ? `\`${scenario.atCodes.join(", ")}\`` : "_Não identificado / Romaneio sem código AT_";
  lines.push(`- **Código(s) AT / Manifesto**: ${atDisplay}`);
  if (isExternalStart && activeEndpoints?.start.externalCoordinate) {
    const c = activeEndpoints.start.externalCoordinate;
    lines.push(`- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (\`${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}\`)`);
  } else {
    lines.push(`- **Ponto de Partida**: Neutro / Primeira Parada Livre (definida autonomamente pelo algoritmo)`);
  }
  if (isCircular) {
    lines.push(`- **Modalidade do Circuito**: **Rota Circular Fechada 🔄** (o veículo inicia na base externa e retorna ao mesmo ponto ao final)`);
  } else {
    lines.push(`- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)`);
  }
  lines.push(`- **Total de Paradas Físicas**: **${scenario.deliveries.length}** entregas`);
  const totalPackages = scenario.deliveries.reduce((acc, d) => acc + (d.packages?.length || 1), 0);
  lines.push(`- **Total de Pacotes Transportados**: **${totalPackages}** pacotes`);
  if (params.manifest?.totalDurationMs) {
    lines.push(`- **Tempo Total de Processamento da Rodada**: ${params.manifest.totalDurationMs.toFixed(0)} ms`);
  }
  lines.push("");

  // 2. Parâmetros e Variáveis de Cálculo
  const reference = attempts.find(isReferenceAttempt);
  if (reference) {
    const provenance = reference.referenceProvenance;
    const text = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    lines.push("## Referência humana avaliada", "", `- **Roteiro importado**: ${text(provenance.routeName)}`);
    lines.push("- Sequência, âncoras e agrupamentos humanos preservados; fora do ranking e do trade-off das receitas.");
    lines.push(`- ${provenance.evaluationSource === "network" ? "Avaliação viária" : "Avaliação geodésica"} pelo motor do laboratório.`);
    lines.push(`- Cobertura: ${provenance.coverage.plannedDeliveryCount}/${provenance.coverage.universeDeliveryCount} endereços.`);
    lines.push(
      `- Veículo: ${fmtDist(reference.metrics?.vehicleDistanceMeters)}; a pé (rede + trecho final): ${fmtDist(routeWalkMeters(reference.metrics))}; tempo total: ${fmtDur(reference.metrics?.totalModeledTimeSeconds)}.`
    );
    if (!provenance.coverage.isComplete) lines.push("- Roteiro parcial: deltas indisponíveis.");
    lines.push("", "### Parâmetros efetivos e origem", "");
    for (const parameter of provenance.parameterSources) lines.push(`- ${parameter.key}: ${parameter.value} (${parameter.source === "app" ? "JSON do app" : "laboratório"}).`);
    lines.push(
      `- routingEngine: ${effectiveEngine === "valhalla" ? "Valhalla (Local)" : effectiveEngine === "local-time" ? "A* por tempo (protótipo)" : effectiveEngine === "synthetic" ? "Geodésico (Sintético)" : "Local (A*)"} (configuração da rodada).`
    );
    lines.push("", "### Perfil exportado pelo app · informativo", "");
    if (!provenance.appConfig) lines.push("Perfil original indisponível no arquivo legado.");
    const original = {
      config: provenance.appConfig,
      humanStart: provenance.humanStart,
      humanStartLeg: provenance.humanStartLeg,
      stops: reference.stops?.map((stop) => ({ ...stop, radiusMeters: provenance.stopRadiusMeters[stop.id] })),
    };
    lines.push(
      ...JSON.stringify(original, null, 2)
        .split("\n")
        .map((line) => `    ${line}`),
      ""
    );
    lines.push("### Delta vs referência", "");
    for (const attempt of attempts.filter((a) => !isReferenceAttempt(a))) {
      const comparable = canCompareWithReference(attempt, reference);
      const baseline = reference.score;
      const delta =
        comparable && baseline && Number.isFinite(baseline) && Number.isFinite(attempt.score)
          ? `${(((attempt.score! - baseline) / baseline) * 100).toFixed(1)}%`
          : "N/D (protocolos ou cobertura incompatíveis)";
      lines.push(`- ${text(attempt.recipeName)}: ${delta}.`);
    }
  }
  if (attempts.some((attempt) => summarizeEvidenceGaps(attempt).withoutRoadGraph) || manifest?.roadGraphFingerprint === "synthetic_geodesic_v1")
    lines.push("Rodada sem malha viária · métricas geodésicas estimadas.", "");
  for (const attempt of attempts) {
    const gaps = summarizeEvidenceGaps(attempt);
    if (gaps.vehicleLegs.unproven || gaps.walkSegments.unproven) {
      lines.push(
        `### Lacunas de evidência · ${attempt.recipeName}`,
        `- Veículo: ${gaps.vehicleLegs.unproven}/${gaps.vehicleLegs.total}; caminhada: ${gaps.walkSegments.unproven}/${gaps.walkSegments.total}.`
      );
      for (const gap of [...gaps.vehicleLegs.items, ...gaps.walkSegments.items])
        lines.push(`- Segmento ${gap.index + 1}: ${gap.source}; ${gap.providerId}; ${gap.reason ?? "sem prova de rede"}; ${fmtDist(gap.distanceMeters)}.`);
      lines.push("");
    }
  }
  lines.push("## 2. Parâmetros e Variáveis de Cálculo");
  lines.push("");

  // 2.1 Fórmula de Custo
  lines.push("### 2.1 Fórmula de Avaliação e Pontuação de Rotas");
  lines.push(`- **Nome**: ${formula.name} (ID: \`${formula.id}\`, Revisão: ${formula.revision})`);
  lines.push(`- **Unidade de Saída**: \`${formula.unit}\``);
  lines.push(`- **Definição**: Score = Constante + ∑ (Peso × Métrica)`);
  if (formula.constantTerm) {
    lines.push(`- **Termo Constante**: ${formula.constantTerm}`);
  }
  lines.push("");
  lines.push("| Métrica | Peso Aplicado | Unidade da Métrica | Significado Operacional |");
  lines.push("|---|---|---|---|");
  formula.terms.forEach((term) => {
    const desc =
      term.metric === "vehicleDistanceMeters"
        ? "Distância viária percorrida pelo veículo"
        : term.metric === "vehicleTravelSeconds"
          ? "Tempo de deslocamento veicular estimado"
          : term.metric === "walkStreetMeters"
            ? "Deslocamento a pé em vias públicas"
            : term.metric === "estimatedAccessMeters"
              ? "Distância interna de acesso predial"
              : term.metric === "stopOverheadSeconds"
                ? "Sobretaxa de parada de estacionamento"
                : term.metric === "stopCount"
                  ? "Penalidade por parada física"
                  : term.metric;
    lines.push(`| \`${term.metric}\` | **${term.weight}** | ${term.unitLabel || "-"} | ${desc} |`);
  });
  lines.push("");

  // 2.2 Malha Viária
  lines.push("### 2.2 Malha Viária e Topologia Urbana");
  if (effectiveEngine === "valhalla") {
    lines.push(`- **Motor / Provedor**: **Valhalla (Local)**`);
    lines.push(`- **Serviço de Roteamento**: Valhalla C++ HTTP Service (\`http://127.0.0.1:8002\`)`);
    lines.push(`- **Modo de Operação**: Matriz N×N pré-calculada (\`/sources_to_targets\`) com cache em memória e traçados multi-stop enriquecidos (\`/route\`)`);
    lines.push(`- **Perfis de Custo**: \`auto\` (veicular com velocidades de vias e conversões) e \`pedestrian\` (caminhada calibrada)`);
    if (params.manifest?.roadGraphFingerprint) {
      lines.push(`- **Fingerprint da Malha/Motor**: \`${params.manifest.roadGraphFingerprint}\``);
    }
    const autoOpts = {
      ...DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto,
      ...(assumptions?.valhallaAdvanced?.auto ?? {}),
    };
    const pedOpts = {
      ...DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian,
      ...(assumptions?.valhallaAdvanced?.pedestrian ?? {}),
    };
    lines.push("");
    lines.push("#### Parâmetros de Custo de Roteamento (Valhalla costing_options)");
    lines.push("");
    lines.push("| Perfil | Parâmetro | Valor Configurado | Descrição Operacional / Impacto Urbano |");
    lines.push("|---|---|---|---|");
    lines.push(`| \`auto\` | \`top_speed\` | **${autoOpts.top_speed} km/h** | Velocidade máxima permitida em vias expressas/rápidas |`);
    lines.push(`| \`auto\` | \`traffic_signal_penalty\` | **${autoOpts.traffic_signal_penalty} s** | Sem efeito no Valhalla 3.9 (medido em 08/10/26: semáforo não soma tempo nem custo) |`);
    lines.push(`| \`auto\` | \`maneuver_penalty\` | **${autoOpts.maneuver_penalty} s** | Só na escolha do caminho (custo); não entra no tempo. O tempo das conversões vem das parcelas abaixo |`);
    lines.push(`| \`auto\` | \`use_highways\` | **${autoOpts.use_highways}** | Fator de atração/preferência por rodovias e vias expressas |`);
    lines.push(`| \`auto\` | \`service_penalty\` | **${autoOpts.service_penalty} s** | Penalidade por uso de vielas, becos e acessos secundários |`);
    lines.push(`| \`pedestrian\` | \`walking_speed\` | **${pedOpts.walking_speed} km/h** | Velocidade de caminhada para percursos a pé e clusters |`);
    lines.push(`| \`pedestrian\` | \`step_penalty\` | **${pedOpts.step_penalty} s** | Penalidade por degraus e escadarias no percurso |`);
    lines.push(`| \`pedestrian\` | \`crossing_penalty\` | **${pedOpts.crossing_penalty} s** | Sem efeito no Valhalla 3.9 (medido em 08/10/26: a pé, cruzamento não soma tempo) |`);
    lines.push(`| \`pedestrian\` | \`use_hills\` | **${pedOpts.use_hills}** | Fator de tolerância a subidas e ladeiras íngremes |`);
  } else if (typeof roadGraphInfo === "string") {
    lines.push(`- **Provedor**: Malha Viária OSM (${roadGraphInfo})`);
    if (params.manifest?.roadGraphFingerprint) {
      lines.push(`- **Fingerprint SHA-256 do Grafo**: \`${params.manifest.roadGraphFingerprint}\``);
    }
  } else if (roadGraphInfo && roadGraphStatus === "ready") {
    lines.push(`- **Provedor**: Malha Viária Real Local OSM (Overpass API / Cache Local)`);
    lines.push(`- **Topologia Carregada**: **${roadGraphInfo.nodeCount}** nós viários e **${roadGraphInfo.edgeCount}** arestas`);
    if (roadGraphInfo.bbox) {
      lines.push(
        `- **Bounding Box Geográfico**: Lat [${roadGraphInfo.bbox.minLat.toFixed(5)}, ${roadGraphInfo.bbox.maxLat.toFixed(5)}], Lng [${roadGraphInfo.bbox.minLng.toFixed(5)}, ${roadGraphInfo.bbox.maxLng.toFixed(5)}]`
      );
    }
    if (params.manifest?.roadGraphFingerprint) {
      lines.push(`- **Fingerprint SHA-256 do Grafo**: \`${params.manifest.roadGraphFingerprint}\``);
    }
  } else {
    lines.push(`- **Provedor**: Sintético / Geodésico Estimado (Haversine com fator de desvio urbano ${DEFAULT_SYNTHETIC_DETOUR_FACTOR}x)`);
  }
  // O que a rodada fez com par sem caminho, pelo motor dela (TASK-BG-093, TASK-BG-094): com malha ou Valhalla, nada é estimado.
  lines.push(
    effectiveEngine === "synthetic"
      ? `- **Política de Roteamento**: sem malha, todo trecho é estimado: veículo pela linha reta × ${DEFAULT_SYNTHETIC_DETOUR_FACTOR} (fator do provedor sintético) e caminhada pela linha reta.`
      : `- **Política de Roteamento**: par sem caminho na malha não é estimado; a tentativa falha e diz o motivo.`
  );
  if (effectiveEngine === "local-time") {
    // Custos que o A* por tempo usou nesta rodada (TASK-RF-091, TASK-RF-101); estimativas, sem calibracao com tempo real.
    const costs = resolveTimeCosts(assumptions?.timeCosts);
    const changed = changedTimeCostKeys(assumptions?.timeCosts);
    const withUnit = (value: number, unit: string) => `${Number(value.toFixed(3))}${unit === "" ? "" : unit === "°" ? "°" : ` ${unit}`}`;
    lines.push("", "#### Tabela de Custos do A* por Tempo (estimativas)", "");
    lines.push(`- Custos alterados: ${changed.length === 0 ? "nenhum (todos no padrão)" : `${changed.length} (${changed.join(", ")})`}`);
    lines.push(`- Identificador dos custos: \`${timeCostsId(costs)}\` (vai no perfil de cada trecho; custos diferentes não dividem matriz)`);
    lines.push("- A velocidade média do carro da bancada não entra: cada tipo de via tem a sua. As proteções só pesam na escolha do caminho, fora do tempo.");
    lines.push("", "| Grupo | Item | Valor da rodada | Padrão |", "|---|---|---|---|");
    for (const setting of TIME_COST_SETTINGS) {
      const value = getTimeCostValue(costs, setting.key);
      const item = setting.osmTag ? `${setting.label} (\`${setting.osmTag}\`)` : setting.label;
      const shown = value === setting.defaultValue ? withUnit(value, setting.unit) : `**${withUnit(value, setting.unit)}** · alterado`;
      lines.push(`| ${TIME_COST_GROUP_LABELS[setting.group]} | ${item} | ${shown} | ${withUnit(setting.defaultValue, setting.unit)} |`);
    }
  }
  lines.push("");

  // 2.3 Extremos e Circuito
  lines.push("### 2.3 Extremos de Circuito e Ponto de Partida");
  if (isExternalStart && activeEndpoints?.start.externalCoordinate) {
    const c = activeEndpoints.start.externalCoordinate;
    lines.push(`- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (\`${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}\`)`);
  } else {
    lines.push(`- **Ponto de Partida**: Neutro / Primeira Parada Livre (definida autonomamente pelo algoritmo)`);
  }

  if (isCircular) {
    lines.push(`- **Modo do Circuito**: **Rota Circular Fechada 🔄** (o veículo inicia na base externa e retorna ao mesmo ponto ao final)`);
  } else {
    lines.push(`- **Modo do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)`);
  }
  lines.push("");

  // 2.4 Configurações de Agrupamento de Paradas
  const grouping = manifest?.groupingConfig ?? params.groupingConfig;
  lines.push("### 2.4 Configurações de Agrupamento de Paradas");
  if (!grouping || !grouping.enabled) {
    lines.push("- **Modo de Agrupamento**: **Desativado (Singletons / Paradas Individuais)**");
    lines.push("  - _Comportamento_: Cada entrega física é atendida diretamente pelo veículo sem formação de paradas agrupadas a pé.");
    // Receitas que formam as próprias paradas agrupam mesmo assim, pelos parâmetros delas (TASK-BG-092).
    const ownStops = attempts.filter((a) => a.recipeSnapshot?.capabilities?.formsOwnStops);
    if (ownStops.length > 0) {
      lines.push("  - _Exceção_: as receitas abaixo formam as próprias paradas, com a caminhada a pé, pelos parâmetros delas; os limites do card desligado não se aplicam a elas.");
      for (const a of ownStops) {
        const values = Object.entries(resolveOperatorRouteAnchorsParameters(a.recipeSnapshot?.parameters)).map(([key, value]) => `\`${key}\`: ${value}`);
        lines.push(`    - **${a.recipeName}**: ${values.join(" · ")}`);
      }
    }
  } else {
    // Nome da receita de agrupamento inicial do catálogo (TASK-BG-046)
    const strategyLabel = describeGroupingStrategy(grouping.strategy);
    lines.push(`- **Modo de Agrupamento**: **${strategyLabel}**`);
    lines.push(`- **Raio de Busca Espacial**: **${grouping.searchRadiusMeters ?? grouping.maxWalkingRadiusMeters ?? 150} m**`);
    lines.push(`- **Distância Máxima a Pé da Parada**: **${grouping.maxWalkFromStopMeters ?? DEFAULT_GROUPING_CONFIG.maxWalkFromStopMeters} m**`);
    lines.push(`- **Limite de Circuito a Pé (rede + trecho final)**: **${grouping.maxLoopStreetMeters ?? DEFAULT_GROUPING_CONFIG.maxLoopStreetMeters} m**`);
    lines.push(`- **Máximo de Pacotes por Parada**: ${grouping.maxPackagesPerStop !== undefined ? `**${grouping.maxPackagesPerStop} pacotes**` : "_Ilimitado_"}`);
  }
  lines.push("");

  // 2.5 Premissas Operacionais da Vida Real (Calibração do Tempo)
  const vehSpeed = assumptions?.vehicleSpeedKmH ?? 25;
  const walkSpeedMps = assumptions?.walkingSpeedMps ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps;
  const walkSpeedKmH = ((walkSpeedMps * 3600) / 1000).toFixed(1);
  const baseDelivery = assumptions?.baseDeliverySeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.baseDeliverySeconds;
  const extraPackage = assumptions?.additionalPackageSeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.additionalPackageSeconds;
  const stopOverhead = assumptions?.stopOverheadSeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.stopOverheadSeconds;

  lines.push("### 2.5 Premissas Operacionais da Vida Real (Calibração do Tempo)");
  lines.push(
    effectiveEngine === "local-time"
      ? `- **Velocidade Média do Veículo**: não usada pelo A* por tempo (${vehSpeed.toFixed(1)} km/h configurada; o motor usa a velocidade de cada tipo de via, seção 2.2)`
      : `- **Velocidade Média do Veículo**: **${vehSpeed.toFixed(1)} km/h**`
  );
  lines.push(`- **Velocidade de Caminhada Pedestre**: **${walkSpeedKmH} km/h** (${walkSpeedMps.toFixed(2)} m/s)`);
  lines.push(`- **Tempo Base de Atendimento (1ª Entrega)**: **${baseDelivery.toFixed(0)} s**`);
  lines.push(`- **Tempo Adicional por Pacote**: **${extraPackage.toFixed(0)} s** por pacote extra no mesmo local`);
  lines.push(`- **Overhead de Parada / Manobra**: **${stopOverhead.toFixed(0)} s** por parada`);
  lines.push("");

  // 3. Resultados Comparativos das Tentativas
  lines.push("## 3. Resultados Comparativos das Receitas");
  lines.push("");
  const serviceSummary = summarizeDeliveryService(scenario.deliveries, { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, ...(assumptions ?? {}) });
  lines.push(generateComparisonReport(attempts, formula, { serviceSummary }));
  lines.push("");
  const clocks = attempts.flatMap((attempt) =>
    (attempt.diagnostics ?? []).filter((line) => line.startsWith("Relógio")).map((line) => `- **${attempt.recipeName}**: ${line}`)
  );
  if (clocks.length > 0) {
    lines.push("### Relógio interno da receita");
    lines.push("");
    lines.push(...clocks);
    lines.push("");
  }

  // Calibração descritiva, separada do ranking e alimentada por observações humanas.
  const observedTravelPaths = params.observedTravelPaths ?? scenario.observedTravelPaths ?? [];
  lines.push("## Calibração com tempos observados");
  lines.push("");
  lines.push(...generateObservedTravelCalibrationLines(attempts, observedTravelPaths, params.observedTravelPaths !== undefined));
  lines.push("");

  // 4. Detalhes da Rota em Foco (Vencedora ou Selecionada)
  if (focusedAttempt && focusedAttempt.routeSequence && focusedAttempt.routeSequence.length > 0) {
    lines.push(`## 4. Itinerário Detalhado da Receita em Foco: ${focusedAttempt.recipeName}`);
    lines.push("");
    lines.push(`- **Status da Rota**: \`${focusedAttempt.status}\``);
    const scoreVal = focusedAttempt.scoreBreakdown
      ? `${focusedAttempt.scoreBreakdown.score.toFixed(2)} ${focusedAttempt.scoreBreakdown.unit}`
      : focusedAttempt.score !== undefined
        ? focusedAttempt.score.toFixed(2)
        : "N/D";
    lines.push(`- **Score**: \`${scoreVal}\``);
    lines.push(`- **Total de Trechos Viários (Legs)**: ${focusedAttempt.legs?.length ?? 0}`);
    lines.push("");
    lines.push(generateSequenceReport(scenario, focusedAttempt.routeSequence, focusedAttempt.legs, activeEndpoints, focusedAttempt.stops, focusedAttempt.metrics));
    lines.push("");

    // Numeracao unica de parada no dossie inteiro: mesmo mapa para a explicabilidade (Secao 5) e a
    // relacao de trechos (Secao 6) que a sequencia (Secao 4) e o card usam (TASK-BG-065).
    const rotulosDeParada = construirRotulosDeParada(focusedAttempt.routeSequence, focusedAttempt.stops, scenario.deliveries);
    const entregaPorId = new Map(scenario.deliveries.map((d) => [d.id, d]));
    const rotularTrecho = (id: string): string => {
      const pos = rotulosDeParada.get(id);
      const del = entregaPorId.get(id);
      const endereco = del?.notes || del?.pointId;
      if (pos && endereco) return `${pos} · ${endereco}`;
      return pos ?? id;
    };
    lines.push(...anchorWalkLines(focusedAttempt, rotulosDeParada));

    const doorMeters = focusedAttempt.recipeId === "operator-route-anchors-v1"
      ? resolveOperatorRouteAnchorsParameters(focusedAttempt.recipeSnapshot?.parameters).maxWalkFromStopMeters
      : undefined;
    const rebuilt = buildRouteReadingFromAttempt(focusedAttempt, scenario, { doorMeters });
    const reading = rebuilt ? mergeStoredDeltas(rebuilt, focusedAttempt.routeReading) : focusedAttempt.routeReading;
    if (reading) {
      lines.push(formatRouteReading(reading));
      lines.push("");
    }

    // 5. Explicabilidade Algorítmica Passo a Passo
    const tracesToUse = activeTraces ?? focusedAttempt.decisionTrace;
    if (tracesToUse && tracesToUse.length > 0) {
      lines.push("## 5. Explicabilidade Algorítmica Passo a Passo");
      lines.push("");
      // Endereco legivel de cada entrega (notas), para o candidato sair sem o identificador cru (TASK-BG-063).
      const enderecosDeEntrega = new Map(scenario.deliveries.flatMap((d) => (d.notes ? [[d.id, d.notes] as const] : [])));
      lines.push(generateStepTraceReport(tracesToUse, focusedAttempt.recipeName, rotulosDeParada, enderecosDeEntrega));
      lines.push("");
    }

    // 6. Relação de Trechos Viários e Logradouros
    if (focusedAttempt.legs && focusedAttempt.legs.length > 0) {
      lines.push("## 6. Relação de Trechos Viários e Vias Percorridas");
      lines.push("");
      const withTime = focusedAttempt.legs.some((leg) => leg.timeBreakdown);
      lines.push(`| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas |${withTime ? " Semáforos | Conversões |" : ""}`);
      lines.push(`|---|---|---|---|---|---|---|---|${withTime ? "---|---|" : ""}`);

      focusedAttempt.legs.forEach((leg, idx) => {
        const fromName = leg.fromDeliveryId ? rotularTrecho(leg.fromDeliveryId) : "Ponto de Partida 🚗";
        const toName = leg.toDeliveryId ? rotularTrecho(leg.toDeliveryId) : "Retorno à Base 🏁";
        const distStr = fmtDist(leg.vehicleDistanceMeters + (leg.walkDistanceMeters || 0));
        const durStr = fmtDur(leg.vehicleDurationSeconds);
        const polyPoints = leg.vehiclePathCoordinates.length;
        const statusStr = statusViarioDoTrecho(leg);
        const viasStr = leg.streetNames && leg.streetNames.length > 0 ? leg.streetNames.join(" ➔ ") : "-";

        const b = leg.timeBreakdown;
        const timeCols = withTime
          ? b
            ? ` ${b.signals.count} (${b.source === "valhalla" ? "0 s no Valhalla" : `${Math.round(b.signals.seconds)} s`}) | ↱${b.rightTurns.count} (${Math.round(b.rightTurns.seconds)} s) · ↰${b.leftTurns.count} (${Math.round(b.leftTurns.seconds)} s) · ↺${b.uTurns.count} (${Math.round(b.uTurns.seconds)} s) |`
            : " - | - |"
          : "";
        lines.push(`| ${idx + 1} | \`${fromName}\` | \`${toName}\` | ${distStr} | ${durStr} | ${polyPoints} | ${statusStr} | ${viasStr} |${timeCols}`);
      });
      lines.push("");
    }
  }

  lines.push("---");
  lines.push(`*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em ${nowIso} para suporte analítico de IAs.*`);

  return lines.join("\n");
}
