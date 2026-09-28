/**
 * core/categorization.ts - Categorização determinística de receitas, ranking por modalidade
 * e reconciliação de trade-off (Individual vs Multimodal Agrupada vs Referência).
 */

import type { LabRunAttempt } from "./manifest";
import type { EligibilityProfile } from "./types";
import { rankLabAttempts, areAttemptsComparable, TIME_TOLERANCE_SECONDS } from "./eligibility";

export type AttemptCategory = "individual" | "grouped" | "reference";

/**
 * Classifica uma tentativa na sua categoria correspondente.
 */
export function categorizeAttempt(attempt: LabRunAttempt): AttemptCategory {
  if (attempt.comparisonRole === "reference") return "reference";
  if (attempt.executionMode) return attempt.executionMode;
  // Exact legacy IDs only preserve display; operational eligibility still requires a protocol.
  if (!attempt.comparisonRole && ["imported-order-individual", "imported-order-grouped", "spike003-individual-reference"].includes(attempt.recipeId)) return "reference";
  return attempt.recipeSnapshot?.groupingMode === "adapted" ||
    attempt.recipeSnapshot?.groupingMode === "native" ||
    attempt.recipeSnapshot?.capabilities.grouping === "native" ||
    attempt.recipeSnapshot?.capabilities.grouping === "adapted"
    ? "grouped"
    : "individual";
}

export interface CategorizedAttempts {
  readonly individual: readonly LabRunAttempt[];
  readonly grouped: readonly LabRunAttempt[];
  readonly reference: readonly LabRunAttempt[];
}

/**
 * Agrupa tentativas nas 3 categorias canônicas.
 */
export function groupAttemptsByCategory(attempts: readonly LabRunAttempt[]): CategorizedAttempts {
  const individual: LabRunAttempt[] = [];
  const grouped: LabRunAttempt[] = [];
  const reference: LabRunAttempt[] = [];

  for (const att of attempts) {
    const cat = categorizeAttempt(att);
    if (cat === "individual") {
      individual.push(att);
    } else if (cat === "grouped") {
      grouped.push(att);
    } else {
      reference.push(att);
    }
  }

  return { individual, grouped, reference };
}

export interface TradeOffDossier {
  readonly bestIndividual: LabRunAttempt | null;
  readonly bestGrouped: LabRunAttempt | null;
  readonly vehicleDistanceDeltaMeters: number | null; // bestGrouped - bestIndividual
  readonly vehicleDistanceDeltaPercent: number | null; // % economia veicular (negativo = economia)
  readonly walkingDistanceDeltaMeters: number | null; // bestGrouped walk - bestIndividual walk
  readonly walkingTimeDeltaSeconds: number | null; // bestGrouped walking - bestIndividual walking
  readonly stopCountReduction: number | null; // individual stops - grouped stops
  readonly stopCountReductionPercent: number | null;
  readonly scoreDeltaPercent: number | null; // (grouped score - individual score) / individual score * 100
  readonly winnerCategory: "grouped" | "individual" | "tie" | null;
  readonly verdictExplanation: string;
}

/**
 * Computa o dossiê reconciliado de trade-off comparando a melhor receita individual com a melhor agrupada.
 */
export function computeTradeOffDossier(attempts: readonly LabRunAttempt[], options?: { profile?: EligibilityProfile }): TradeOffDossier {
  const { individual, grouped } = groupAttemptsByCategory(attempts);

  const bestIndividual = rankLabAttempts(individual, options).winner;
  const bestGrouped = rankLabAttempts(grouped, options).winner;

  if (!bestIndividual || !bestGrouped || !areAttemptsComparable(bestIndividual, bestGrouped)) {
    return {
      bestIndividual,
      bestGrouped,
      vehicleDistanceDeltaMeters: null,
      vehicleDistanceDeltaPercent: null,
      walkingDistanceDeltaMeters: null,
      walkingTimeDeltaSeconds: null,
      stopCountReduction: null,
      stopCountReductionPercent: null,
      scoreDeltaPercent: null,
      winnerCategory: null,
      verdictExplanation:
        !bestIndividual && !bestGrouped
          ? "Nenhuma receita elegível executada nas categorias individual e agrupada."
          : !bestIndividual
            ? "Execute ao menos uma receita individual elegível para comparar o trade-off."
            : !bestGrouped
              ? "Execute ao menos uma receita agrupada elegível para comparar o trade-off."
              : "Coortes incompatíveis: sem vencedor conjunto ou diferenças comparáveis.",
    };
  }

  const indVehDist = bestIndividual.metrics?.vehicleDistanceMeters ?? 0;
  const grpVehDist = bestGrouped.metrics?.vehicleDistanceMeters ?? 0;
  const vehDistDelta = grpVehDist - indVehDist;
  const vehDistDeltaPct = indVehDist > 0 ? ((grpVehDist - indVehDist) / indVehDist) * 100 : null;

  const indWalkDist = bestIndividual.metrics!.walkStreetMeters + bestIndividual.metrics!.estimatedAccessMeters;
  const grpWalkDist = bestGrouped.metrics!.walkStreetMeters + bestGrouped.metrics!.estimatedAccessMeters;
  const walkDistDelta = grpWalkDist - indWalkDist;

  const indWalkSec = bestIndividual.metrics?.walkingSeconds ?? 0;
  const grpWalkSec = bestGrouped.metrics?.walkingSeconds ?? 0;
  const walkSecDelta = grpWalkSec - indWalkSec;

  const indStops = bestIndividual.metrics?.stopCount ?? bestIndividual.routeSequence?.length ?? 0;
  const grpStops = bestGrouped.metrics?.stopCount ?? bestGrouped.stops?.length ?? bestGrouped.routeSequence?.length ?? 0;
  const stopRed = indStops - grpStops;
  const stopRedPct = indStops > 0 ? ((indStops - grpStops) / indStops) * 100 : null;

  const indScore = bestIndividual.score;
  const grpScore = bestGrouped.score;

  let scoreDeltaPct: number | null = null;
  let winnerCategory: "grouped" | "individual" | "tie" | null = null;
  let verdictExplanation = "";

  if (bestIndividual.metrics && bestGrouped.metrics) {
    scoreDeltaPct =
      indScore !== undefined &&
      grpScore !== undefined &&
      Number.isFinite(indScore) &&
      Number.isFinite(grpScore) &&
      indScore > 0 &&
      bestIndividual.comparisonContext?.formulaFingerprint === bestGrouped.comparisonContext?.formulaFingerprint
        ? ((grpScore - indScore) / indScore) * 100
        : null;
    const diff = bestGrouped.metrics!.totalModeledTimeSeconds - bestIndividual.metrics!.totalModeledTimeSeconds;
    if (Math.abs(diff) <= TIME_TOLERANCE_SECONDS) {
      winnerCategory = "tie";
      verdictExplanation = "Empate técnico entre a melhor receita individual e a melhor agrupada pelo tempo total modelado.";
    } else if (diff < 0) {
      winnerCategory = "grouped";
      const pct = Math.abs((diff / bestIndividual.metrics!.totalModeledTimeSeconds) * 100).toFixed(1);
      verdictExplanation = `O agrupamento multimodal venceu com tempo total ${pct}% menor sob o protocolo executado.`;
    } else {
      winnerCategory = "individual";
      const pct = Math.abs((diff / bestGrouped.metrics!.totalModeledTimeSeconds) * 100).toFixed(1);
      verdictExplanation = `A abordagem individual ponto a ponto venceu com tempo total ${pct}% menor sob o protocolo executado.`;
    }
  } else {
    verdictExplanation = "Pontuações não disponíveis para reconciliação.";
  }

  return {
    bestIndividual,
    bestGrouped,
    vehicleDistanceDeltaMeters: vehDistDelta,
    vehicleDistanceDeltaPercent: vehDistDeltaPct,
    walkingDistanceDeltaMeters: walkDistDelta,
    walkingTimeDeltaSeconds: walkSecDelta,
    stopCountReduction: stopRed,
    stopCountReductionPercent: stopRedPct,
    scoreDeltaPercent: scoreDeltaPct,
    winnerCategory,
    verdictExplanation,
  };
}
