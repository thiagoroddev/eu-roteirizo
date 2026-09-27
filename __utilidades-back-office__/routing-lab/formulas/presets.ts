/**
 * formulas/presets.ts - Presets oficiais de fórmulas do Laboratório de Roteirização.
 *
 * Oferece objetivos canônicos pré-configurados:
 * 1. Distância Veicular Pura (m)
 * 2. Tempo Operacional Modelado (s)
 * 3. Hipótese SPIKE-003 (m equivalentes: km + 400m/parada + 0.5x caminhada)
 * 4. Tempo Balanceado (s)
 */

import type { FormulaDefinition, FormulaTerm } from "./definition";

const vehicleDistanceTerms: readonly FormulaTerm[] = Object.freeze([{ metric: "vehicleDistanceMeters", weight: 1.0, unitLabel: "m", isMandatory: true, enabled: true }]);

export const PRESET_VEHICLE_DISTANCE: FormulaDefinition = Object.freeze({
  id: "preset-vehicle-distance",
  revision: 1,
  name: "Distância Veicular Pura",
  description: "Minimiza estritamente os metros rodados pelo veículo sobre a malha viária.",
  unit: "meters",
  terms: vehicleDistanceTerms,
});

const totalDistanceTerms: readonly FormulaTerm[] = Object.freeze([
  { metric: "vehicleDistanceMeters", weight: 1.0, unitLabel: "m", isMandatory: true, enabled: true },
  { metric: "walkStreetMeters", weight: 1.0, unitLabel: "m", enabled: true },
  { metric: "estimatedAccessMeters", weight: 1.0, unitLabel: "m", enabled: true },
]);

export const PRESET_TOTAL_DISTANCE: FormulaDefinition = Object.freeze({
  id: "preset-total-distance",
  revision: 1,
  name: "Distância Total Percorrida (Veicular + A Pé)",
  description: "Soma direta dos metros rodados pelo veículo com os metros caminhados a pé pelo entregador.",
  unit: "meters",
  terms: totalDistanceTerms,
});

const modeledTimeTerms: readonly FormulaTerm[] = Object.freeze([
  { metric: "vehicleTravelSeconds", weight: 1.0, unitLabel: "s", enabled: true },
  { metric: "walkingSeconds", weight: 1.0, unitLabel: "s", enabled: true },
  { metric: "serviceSeconds", weight: 1.0, unitLabel: "s", enabled: true },
  { metric: "stopOverheadSeconds", weight: 1.0, unitLabel: "s", enabled: true },
  { metric: "waitSeconds", weight: 1.0, unitLabel: "s", enabled: true },
]);

export const PRESET_MODELED_TIME: FormulaDefinition = Object.freeze({
  id: "preset-modeled-time",
  revision: 1,
  name: "Tempo Operacional Modelado",
  description: "Tempo total da operação: condução veicular, caminhada a pé, tempo de serviço e overhead de parada.",
  unit: "seconds",
  terms: modeledTimeTerms,
});

const spike003Terms: readonly FormulaTerm[] = Object.freeze([
  { metric: "vehicleDistanceMeters", weight: 1.0, unitLabel: "m", isMandatory: true, enabled: true },
  { metric: "stopCount", weight: 400.0, unitLabel: "m/parada", enabled: true },
  { metric: "estimatedAccessMeters", weight: 0.5, unitLabel: "m_eq", enabled: true },
  { metric: "walkStreetMeters", weight: 0.5, unitLabel: "m_eq", enabled: true },
]);

export const PRESET_SPIKE003_HYPOTHESIS: FormulaDefinition = Object.freeze({
  id: "preset-spike003-hypothesis",
  revision: 1,
  name: "Hipótese SPIKE-003 (Metros Equivalentes)",
  description: "Hipótese de custo do relatório SPIKE-003: metros veiculares + 400m de penalidade por parada + 0.5x da distância de caminhada a pé.",
  unit: "meters",
  terms: spike003Terms,
});

const balancedTimeTerms: readonly FormulaTerm[] = Object.freeze([
  { metric: "vehicleTravelSeconds", weight: 1.0, unitLabel: "s", enabled: true },
  { metric: "walkingSeconds", weight: 1.5, unitLabel: "s", enabled: true },
  { metric: "serviceSeconds", weight: 1.0, unitLabel: "s", enabled: true },
  { metric: "stopOverheadSeconds", weight: 1.0, unitLabel: "s", enabled: true },
]);

export const PRESET_BALANCED_TIME: FormulaDefinition = Object.freeze({
  id: "preset-balanced-time",
  revision: 1,
  name: "Tempo Balanceado com Ponderação de Caminhada",
  description: "Foco no tempo operacional dando peso adicional (1.5x) ao esforço de caminhada a pé do entregador.",
  unit: "seconds",
  terms: balancedTimeTerms,
});

export const ALL_CANONICAL_PRESETS: readonly FormulaDefinition[] = Object.freeze([
  PRESET_VEHICLE_DISTANCE,
  PRESET_TOTAL_DISTANCE,
  PRESET_MODELED_TIME,
  PRESET_SPIKE003_HYPOTHESIS,
  PRESET_BALANCED_TIME,
]);
