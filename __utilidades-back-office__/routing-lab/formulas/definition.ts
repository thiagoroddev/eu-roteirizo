/**
 * formulas/definition.ts - Tipagem canônica de fórmulas de pontuação de rotas.
 *
 * Uma fórmula calcula o score de um percurso a partir de seus termos ponderados:
 * Score = constantTerm + sum(term.weight * metrics[term.metric])
 *
 * Garante separação estrita de unidades (metros, segundos, pontos).
 */

export type MetricField =
  | "vehicleDistanceMeters"
  | "vehicleTravelSeconds"
  | "walkStreetMeters"
  | "estimatedAccessMeters"
  | "walkingSeconds"
  | "serviceSeconds"
  | "stopOverheadSeconds"
  | "stopCount"
  | "waitSeconds";

export type FormulaUnit = "meters" | "seconds" | "points";

export interface FormulaTerm {
  readonly metric: MetricField;
  readonly weight: number;
  readonly unitLabel?: string;
}

export interface FormulaDefinition {
  readonly id: string;
  readonly revision: number;
  readonly name: string;
  readonly description: string;
  readonly unit: FormulaUnit;
  readonly terms: readonly FormulaTerm[];
  readonly constantTerm?: number;
}
