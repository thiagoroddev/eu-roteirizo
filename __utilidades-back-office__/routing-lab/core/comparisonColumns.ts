/**
 * core/comparisonColumns.ts - Modelo do comparativo de receitas (TASK-BG-067, fatia B do épico BG-062).
 *
 * Matriz de comparação: receitas nas colunas, métricas nas linhas. O card "Resultados da Rodada" e o
 * "Copiar Log" (generateComparisonReport) consomem este mesmo modelo, para que a ordem das colunas, a regra
 * de "igual nas N receitas" e o destaque do melhor valor não sejam escritos duas vezes e divirjam.
 *
 * Regras (decididas com o mantenedor):
 * - A referência humana fica sempre na primeira coluna e não disputa ranking nem o destaque de melhor valor.
 * - Depois vêm as receitas pelo ranking da régua ativa (1º colocado primeiro) e, no fim, as inelegíveis.
 * - Linha de contexto com o mesmo valor exibido em todas as receitas vira uma célula mesclada.
 * - Em toda linha de total, o menor valor entre as receitas é o melhor (empates contam todos).
 */

import type { LabRunAttempt } from "./manifest";
import type { FormulaDefinition } from "../formulas/definition";
import type { DeliveryServiceSummary } from "./evaluateGrouped";
import { formatDuration } from "./formatDuration";
import { routeWalkMeters } from "./walkBreakdown";
import { parcelsSeconds, sumTimeBreakdown, VALHALLA_PARCELS_SUM_NOTE, VALHALLA_SIGNALS_NOTE } from "./timeAudit";
import { canCompareMetrics, comparisonRanks, isComparisonTie, rankLabAttempts } from "./eligibility";
import { canCompareWithReference, isReferenceAttempt } from "./referenceEvaluation";
import { defaultLabRegistry } from "./registry";
import { categorizeAttempt } from "./categorization";

/** Referência humana ou baseline bruta (categoria "reference"): primeira coluna, fora da disputa. */
const isReferenceColumn = (attempt: LabRunAttempt) => isReferenceAttempt(attempt) || categorizeAttempt(attempt) === "reference";

export type ComparisonRuler = "operational" | "experimental";
export type ComparisonSectionId = "score" | "distance" | "time" | "execution";

export const COMPARISON_SECTIONS: readonly { readonly id: ComparisonSectionId; readonly label: string }[] = [
  { id: "score", label: "Score e variação" },
  { id: "distance", label: "Distância" },
  { id: "time", label: "Tempo" },
  { id: "execution", label: "Execução" },
];

export interface ComparisonColumn {
  readonly attempt: LabRunAttempt;
  readonly isReference: boolean;
  /** Posição oficial no ranking; null para a referência e para as inelegíveis. */
  readonly rank: number | null;
  readonly isTie: boolean;
  readonly isBaseline: boolean;
  readonly shortName: string;
  readonly fullName: string;
}

export interface ComparisonCell {
  readonly text: string;
  readonly detail?: string;
  /** Valor numérico usado para escolher o melhor (menor é melhor). */
  readonly value?: number;
  readonly best: boolean;
}

/**
 * Linha mesclada: uma célula cobre as colunas `start`..`start + span - 1` (contíguas, todas com o mesmo valor).
 * "all" cobre todas as colunas; "recipes" cobre só as receitas com valor (a referência difere ou alguma receita
 * falhou e não tem valor, e fica com a própria célula).
 */
export interface ComparisonMerge {
  readonly scope: "recipes" | "all";
  readonly text: string;
  readonly detail?: string;
  readonly start: number;
  readonly span: number;
  /** Quantas colunas a célula mesclada cobre (igual a `span`). */
  readonly count: number;
}

export interface ComparisonRow {
  readonly id: string;
  readonly section: ComparisonSectionId;
  readonly label: string;
  readonly hint?: string;
  /** "total" recebe destaque de melhor valor; "parcel" é sub-linha (semáforos, conversões, retornos). */
  readonly level: "total" | "parcel";
  readonly cells: readonly ComparisonCell[];
  readonly merge: ComparisonMerge | null;
}

export interface ComparisonMatrix {
  readonly columns: readonly ComparisonColumn[];
  readonly rows: readonly ComparisonRow[];
}

export interface ComparisonMatrixOptions {
  readonly formula: FormulaDefinition;
  readonly ruler?: ComparisonRuler;
  readonly baselineAttemptId?: string | null;
  readonly serviceSummary?: DeliveryServiceSummary;
  /** Universo do ranking (todas as tentativas da rodada); padrão: as próprias colunas exibidas. */
  readonly rankAmong?: readonly LabRunAttempt[];
}

const NONE = "—";

/** Relógio da receita: o motor é o preparar; a receita é caminhada + matriz + busca. */
const recipeClock = (diagnostics: readonly string[] | undefined): { motorMs: number; recipeMs: number; detail: string } | null => {
  const line = diagnostics?.find((item) => item.startsWith("Relógio da receita:"));
  if (!line) return null;
  const read = (label: string): number | null => {
    const match = new RegExp(`${label} (\\d+) ms`).exec(line);
    return match ? Number(match[1]) : null;
  };
  const motor = read("preparar do motor");
  const walk = read("preparar da caminhada");
  const matrix = read("matriz");
  const search = read("busca local");
  if (motor === null || walk === null || matrix === null || search === null) return null;
  const ms = (value: number): string => `${value.toLocaleString("pt-BR")} ms`;
  return { motorMs: motor, recipeMs: walk + matrix + search, detail: `caminhada ${ms(walk)} · matriz ${ms(matrix)} · busca ${ms(search)}` };
};

const formatMilliseconds = (value: number): string => `${value.toLocaleString("pt-BR")} ms`;

/** Relógio já gravado em `durationMs`. O ms fica visível; a forma legível não substitui o número. */
function formatComputeDuration(durationMs?: number): ComparisonCell {
  if (durationMs === undefined || !Number.isFinite(durationMs)) return { text: NONE, best: false };
  const ms = Math.max(0, Math.round(durationMs));
  const msText = formatMilliseconds(ms);
  return { text: ms >= 1000 ? `${msText} (${formatDuration(ms / 1000)})` : msText, value: ms, best: false };
}

function fmtDist(meters?: number | null): string {
  if (meters === undefined || meters === null || !Number.isFinite(meters)) return NONE;
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
}

function fmtNumber(value: number, fractionDigits = 1): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits });
}

/** Nome curto do cabeçalho: campo `shortName` do registro (pelo id ou pelo template), senão o nome encurtado. */
export function recipeShortName(attempt: LabRunAttempt): string {
  if (isReferenceAttempt(attempt)) return attempt.referenceProvenance.routeName || "Referência";
  const recipe = defaultLabRegistry.getRecipe(attempt.recipeId) ?? (attempt.recipeSnapshot?.templateId ? defaultLabRegistry.getRecipe(attempt.recipeSnapshot.templateId) : undefined);
  if (recipe?.shortName) return recipe.shortName;
  const trimmed = attempt.recipeName
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s+sobre Paradas\b/i, "")
    .trim();
  return trimmed.length > 14 ? `${trimmed.slice(0, 13).trimEnd()}…` : trimmed || attempt.recipeName;
}

/** Baseline padrão do comparativo: a referência humana, senão a ordem original individual concluída. */
export function defaultBaselineAttemptId(attempts: readonly LabRunAttempt[], defaultRecipeId = "imported-order-individual"): string | null {
  const reference = attempts.find(isReferenceAttempt);
  return reference?.attemptId ?? attempts.find((a) => a.recipeId === defaultRecipeId && a.status === "completed")?.attemptId ?? null;
}

/** Variação percentual do score contra a baseline, só quando as duas são comparáveis sob a mesma fórmula. */
export function deltaPercentVsBaseline(attempt: LabRunAttempt, baseline: LabRunAttempt | undefined): number | null {
  if (!baseline || attempt.attemptId === baseline.attemptId) return null;
  const comparable = isReferenceAttempt(baseline) ? canCompareWithReference(attempt, baseline) : canCompareMetrics(attempt, baseline);
  const sameFormula = attempt.comparisonContext?.formulaFingerprint === baseline.comparisonContext?.formulaFingerprint;
  const score = attempt.score;
  const base = baseline.score;
  if (!comparable || !sameFormula || score === undefined || base === undefined || !Number.isFinite(score) || !Number.isFinite(base) || base <= 0) return null;
  return ((score - base) / base) * 100;
}

/** Ordem das colunas: referência primeiro, depois o ranking da régua ativa, depois as inelegíveis. */
export function orderComparisonColumns(
  attempts: readonly LabRunAttempt[],
  ruler: ComparisonRuler,
  baselineAttemptId: string | null,
  rankAmong: readonly LabRunAttempt[] = attempts
): ComparisonColumn[] {
  const ranks = comparisonRanks(rankAmong, { profile: "strict", ruler });
  const ranked = rankLabAttempts(attempts, { profile: "strict", ruler });
  const references = attempts.filter(isReferenceColumn);
  const rest = [...ranked.rankedEligible, ...ranked.ineligible].filter((a) => !isReferenceColumn(a));
  return [...references, ...rest].map((attempt) => {
    const isReference = isReferenceColumn(attempt);
    return {
      attempt,
      isReference,
      rank: isReference ? null : (ranks.get(attempt.attemptId) ?? null),
      isTie: !isReference && isComparisonTie(attempt, rankAmong, { ruler }),
      isBaseline: attempt.attemptId === baselineAttemptId,
      shortName: recipeShortName(attempt),
      fullName: attempt.recipeVersion && !attempt.recipeName.includes(`v${attempt.recipeVersion}`) ? `${attempt.recipeName} (v${attempt.recipeVersion})` : attempt.recipeName,
    };
  });
}

interface RowSpec {
  readonly id: string;
  readonly section: ComparisonSectionId;
  readonly label: string;
  readonly hint?: string;
  readonly level: "total" | "parcel";
  readonly mergeable: boolean;
  readonly cell: (column: ComparisonColumn) => Omit<ComparisonCell, "best">;
}

function serviceHint(summary: DeliveryServiceSummary | undefined, columns: readonly ComparisonColumn[]): string | undefined {
  if (!summary || summary.baseCount === 0) return undefined;
  // Só detalha a conta quando ela fecha com o atendimento medido de todas as colunas com métricas
  // (premissas alteradas depois da rodada ou universo parcial deixariam a conta errada).
  const reconciles = columns.every((c) => c.attempt.metrics === undefined || Math.abs(c.attempt.metrics.serviceSeconds - summary.totalSeconds) < 0.5);
  if (!reconciles) return undefined;
  const base = `${summary.baseCount} × ${formatDuration(summary.baseSeconds)}`;
  return summary.extraCount > 0 && summary.extraSeconds > 0 ? `${base} + ${summary.extraCount} extras × ${formatDuration(summary.extraSeconds)}` : base;
}

function rowSpecs(columns: readonly ComparisonColumn[], options: ComparisonMatrixOptions): RowSpec[] {
  const baseline = columns.find((c) => c.isBaseline)?.attempt;
  const withParcels = columns.some((c) => sumTimeBreakdown(c.attempt.legs ?? []) !== null);
  const parcels = (column: ComparisonColumn) => sumTimeBreakdown(column.attempt.legs ?? []);
  const specs: RowSpec[] = [
    {
      id: "score",
      section: "score",
      label: "Score",
      hint: `(${options.formula.unit})`,
      level: "total",
      mergeable: false,
      cell: ({ attempt }) => (attempt.score !== undefined && Number.isFinite(attempt.score) ? { text: fmtNumber(attempt.score), value: attempt.score } : { text: NONE }),
    },
    {
      id: "delta",
      section: "score",
      label: "Δ vs base",
      level: "total",
      mergeable: false,
      cell: (column) => {
        if (column.isBaseline) return { text: "base" };
        const delta = deltaPercentVsBaseline(column.attempt, baseline);
        return delta === null ? { text: NONE } : { text: `${delta > 0 ? "+" : ""}${delta.toFixed(1)}%`, value: delta };
      },
    },
    {
      id: "distance-total",
      section: "distance",
      label: "Total",
      hint: "(veículo + a pé)",
      level: "total",
      mergeable: false,
      cell: ({ attempt }) => {
        const m = attempt.metrics;
        const total = m ? m.vehicleDistanceMeters + (routeWalkMeters(m) ?? 0) : undefined;
        return { text: fmtDist(total), value: total };
      },
    },
    {
      id: "distance-vehicle",
      section: "distance",
      label: "Veículo",
      hint: "(malha viária)",
      level: "total",
      mergeable: false,
      cell: ({ attempt }) => ({ text: fmtDist(attempt.metrics?.vehicleDistanceMeters), value: attempt.metrics?.vehicleDistanceMeters }),
    },
    {
      id: "distance-walk",
      section: "distance",
      label: "A pé",
      hint: "(rede + trecho final)",
      level: "total",
      mergeable: true,
      cell: ({ attempt }) => {
        const walk = routeWalkMeters(attempt.metrics);
        return { text: fmtDist(walk), value: walk };
      },
    },
    {
      id: "time-total",
      section: "time",
      label: "Total da rota",
      level: "total",
      mergeable: false,
      cell: ({ attempt }) => ({ text: formatDuration(attempt.metrics?.totalModeledTimeSeconds), value: attempt.metrics?.totalModeledTimeSeconds }),
    },
    {
      id: "time-vehicle",
      section: "time",
      label: "Veículo",
      level: "total",
      mergeable: false,
      cell: ({ attempt }) => ({ text: formatDuration(attempt.metrics?.vehicleTravelSeconds), value: attempt.metrics?.vehicleTravelSeconds }),
    },
  ];
  if (withParcels) {
    // Parcelas que já estão dentro do tempo do veículo: A* por tempo (TASK-RF-091) e Valhalla (TASK-BG-063).
    specs.push(
      {
        id: "time-signals",
        section: "time",
        label: "semáforos",
        level: "parcel",
        mergeable: true,
        cell: (column) => {
          const p = parcels(column);
          if (!p) return { text: NONE };
          // Valhalla: semáforo contado, mas sem tempo (medido; TASK-BG-063).
          return { text: p.source === "valhalla" ? `${p.signals.count} (${VALHALLA_SIGNALS_NOTE})` : `${p.signals.count} (${Math.round(p.signals.seconds)} s)` };
        },
      },
      // Direita e esquerda em linhas próprias: o custo de cada uma é diferente (mão de direção; TASK-BG-073).
      {
        id: "time-right-turns",
        section: "time",
        label: "conversões à direita",
        level: "parcel",
        mergeable: true,
        cell: (column) => {
          const p = parcels(column);
          return p ? { text: `${p.rightTurns.count} (${Math.round(p.rightTurns.seconds)} s)` } : { text: NONE };
        },
      },
      {
        id: "time-left-turns",
        section: "time",
        label: "conversões à esquerda",
        level: "parcel",
        mergeable: true,
        cell: (column) => {
          const p = parcels(column);
          return p ? { text: `${p.leftTurns.count} (${Math.round(p.leftTurns.seconds)} s)` } : { text: NONE };
        },
      },
      {
        id: "time-uturns",
        section: "time",
        label: "retornos",
        level: "parcel",
        mergeable: true,
        cell: (column) => {
          const p = parcels(column);
          return p ? { text: `${p.uTurns.count} (${Math.round(p.uTurns.seconds)} s)` } : { text: NONE };
        },
      }
    );
    // Valhalla: a soma das parcelas difere do tempo do veículo pelo arredondamento da matriz (TASK-BG-063).
    if (columns.some((c) => parcels(c)?.source === "valhalla")) {
      specs.push({
        id: "time-parcels-sum",
        section: "time",
        label: "soma das parcelas",
        hint: `(${VALHALLA_PARCELS_SUM_NOTE})`,
        level: "parcel",
        mergeable: false,
        cell: (column) => {
          const p = parcels(column);
          return p ? { text: `${Math.round(parcelsSeconds(p))} s` } : { text: NONE };
        },
      });
    }
  }
  specs.push(
    {
      id: "time-walk",
      section: "time",
      label: "A pé",
      level: "total",
      mergeable: true,
      cell: ({ attempt }) => ({ text: formatDuration(attempt.metrics?.walkingSeconds), value: attempt.metrics?.walkingSeconds }),
    },
    {
      id: "time-service",
      section: "time",
      label: "Entrega",
      hint: serviceHint(options.serviceSummary, columns),
      level: "total",
      mergeable: true,
      cell: ({ attempt }) => ({ text: formatDuration(attempt.metrics?.serviceSeconds), value: attempt.metrics?.serviceSeconds }),
    },
    {
      id: "time-stop",
      section: "time",
      label: "Parada",
      hint: "(cobrada pelo laboratório; o app não cobra)",
      level: "total",
      mergeable: true,
      cell: ({ attempt }) => {
        const m = attempt.metrics;
        if (!m) return { text: NONE };
        const perStop = m.stopCount > 0 ? Math.round(m.stopOverheadSeconds / m.stopCount) : 0;
        return { text: formatDuration(m.stopOverheadSeconds), detail: `${m.stopCount} ${m.stopCount === 1 ? "parada" : "paradas"} × ${perStop} s`, value: m.stopOverheadSeconds };
      },
    },
    {
      id: "execution-ops",
      section: "execution",
      label: "Operações · CPU",
      level: "total",
      mergeable: false,
      cell: ({ attempt }) => ({
        text: `${attempt.operationsUsed.toLocaleString("pt-BR")} ops`,
        value: attempt.operationsUsed,
      }),
    },
    {
      id: "execution-motor",
      section: "execution",
      label: "Motor",
      level: "total",
      mergeable: false,
      cell: ({ attempt }) => {
        const clock = recipeClock(attempt.diagnostics);
        return clock ? { text: formatMilliseconds(clock.motorMs), value: clock.motorMs } : { text: NONE };
      },
    },
    {
      id: "execution-recipe",
      section: "execution",
      label: "Receita",
      level: "total",
      mergeable: false,
      cell: ({ attempt }) => {
        const clock = recipeClock(attempt.diagnostics);
        return clock ? { text: formatMilliseconds(clock.recipeMs), detail: clock.detail, value: clock.recipeMs } : { text: NONE };
      },
    },
    {
      id: "execution-duration",
      section: "execution",
      label: "Cálculo",
      level: "total",
      mergeable: false,
      cell: ({ attempt }) => formatComputeDuration(attempt.durationMs),
    }
  );
  return specs;
}

/** Monta a matriz: colunas na ordem do comparativo e linhas com mescla de iguais e destaque do melhor valor. */
export function buildComparisonMatrix(attempts: readonly LabRunAttempt[], options: ComparisonMatrixOptions): ComparisonMatrix {
  const ruler = options.ruler ?? "operational";
  const baselineId = options.baselineAttemptId === undefined ? defaultBaselineAttemptId(attempts) : options.baselineAttemptId;
  const columns = orderComparisonColumns(attempts, ruler, baselineId, options.rankAmong ?? attempts);
  const recipeIdx = columns.map((c, i) => (c.isReference ? -1 : i)).filter((i) => i >= 0);

  const rows = rowSpecs(columns, options).map((spec): ComparisonRow => {
    const raw = columns.map((column) => spec.cell(column));
    let merge: ComparisonMerge | null = null;
    // Só as receitas com valor entram na comparação de iguais: uma receita que falhou ("—") não impede a mescla.
    const valued = recipeIdx.filter((i) => raw[i]!.text !== NONE);
    const contiguous = valued.every((idx, k) => k === 0 || idx === valued[k - 1]! + 1);
    if (spec.mergeable && valued.length >= 2 && contiguous) {
      const first = raw[valued[0]!]!;
      const same = (i: number) => raw[i]!.text === first.text && raw[i]!.detail === first.detail;
      if (valued.every(same)) {
        const refIdx = columns.map((c, i) => (c.isReference ? i : -1)).filter((i) => i >= 0);
        const refsJoin = refIdx.length > 0 && refIdx.every(same) && refIdx[refIdx.length - 1]! + 1 === valued[0];
        const start = refsJoin ? refIdx[0]! : valued[0]!;
        const span = valued[valued.length - 1]! - start + 1;
        merge = { scope: span === columns.length ? "all" : "recipes", text: first.text, detail: first.detail, start, span, count: span };
      }
    }
    // Melhor valor: menor entre as receitas (a referência não concorre); empates pelo texto exibido.
    let bestText: string | null = null;
    if (spec.level === "total" && merge === null) {
      const candidates = recipeIdx.map((i) => raw[i]!).filter((c) => c.value !== undefined && Number.isFinite(c.value));
      if (candidates.length >= 2) {
        bestText = candidates.reduce((min, c) => (c.value! < min.value! ? c : min)).text;
      }
    }
    const cells = raw.map((cell, i) => ({ ...cell, best: bestText !== null && !columns[i]!.isReference && cell.value !== undefined && cell.text === bestText }));
    return { id: spec.id, section: spec.section, label: spec.label, hint: spec.hint, level: spec.level, cells, merge };
  });

  return { columns, rows };
}
