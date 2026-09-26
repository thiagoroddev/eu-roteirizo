/**
 * core/objective.ts - Avaliador de Objetivo Efetivo para Algoritmos de Busca (Fatia D2a).
 *
 * Princípios de Engenharia:
 * 1. Separação de Papéis: O objetivo efetivo pertence ao snapshot da receita (recipe.objectiveFormula)
 *    e orienta as decisões heurísticas de busca (NN, Inserção, etc.). A avaliação comum da rodada
 *    pertence ao relatório independente e não substitui os pesos/termos locais da busca.
 * 2. Unidade Própria: Avalia diretamente em segundos (tempo modelado), metros (distância) ou pontos,
 *    sem conversões artificiais de tempo para metros.
 * 3. Avaliação Incremental Exata: Computa custos de aresta e deltas de inserção dirigida respeitando
 *    as assimetrias da malha viária e os termos ativos da fórmula.
 */

import type { DirectedDistanceMatrix } from "../providers/matrix";
import type { FormulaDefinition, MetricField } from "../formulas/definition";
import type { LabStop } from "./types";

export interface StopCostContext {
  readonly stop?: LabStop;
  readonly internalWalkMeters?: number;
  readonly internalWalkSeconds?: number;
  readonly internalServiceSeconds?: number;
  readonly stopOverheadSeconds?: number;
}

export interface ObjectiveEvaluatorOptions {
  readonly defaultStopOverheadSeconds?: number;
  readonly defaultServiceSeconds?: number;
}

export interface EffectiveObjectiveEvaluator {
  readonly formula: FormulaDefinition;

  /**
   * Avalia o custo incremental de uma transição veicular fromId -> toId.
   */
  evaluateStepCost(fromId: string, toId: string, matrix: DirectedDistanceMatrix, context?: StopCostContext): number;

  /**
   * Avalia o delta marginal de inserir o nó k entre u e v:
   * delta = cost(u -> k) + cost(k -> v) - cost(u -> v) + nodeCost(k)
   */
  evaluateInsertionDelta(u: string, k: string, v: string, matrix: DirectedDistanceMatrix, contextK?: StopCostContext): number;

  /**
   * Avalia o custo total de uma sequência de nós.
   */
  evaluateSequenceCost(sequence: readonly string[], matrix: DirectedDistanceMatrix, stopCostMap?: ReadonlyMap<string, StopCostContext>): number;
}

export class CanonicalEffectiveObjectiveEvaluator implements EffectiveObjectiveEvaluator {
  public readonly formula: FormulaDefinition;
  private readonly defaultStopOverheadSeconds: number;
  private readonly defaultServiceSeconds: number;

  constructor(formula: FormulaDefinition, options?: ObjectiveEvaluatorOptions) {
    this.formula = formula;
    this.defaultStopOverheadSeconds = options?.defaultStopOverheadSeconds ?? 30;
    this.defaultServiceSeconds = options?.defaultServiceSeconds ?? 0;
  }

  private computeNodeInternalCost(context?: StopCostContext): number {
    if (!context) return 0;
    let cost = 0;

    for (const term of this.formula.terms) {
      if (term.enabled === false) continue;
      const weight = term.weight;

      switch (term.metric as MetricField) {
        case "walkingSeconds":
          if (context.internalWalkSeconds) cost += weight * context.internalWalkSeconds;
          break;
        case "walkStreetMeters":
        case "estimatedAccessMeters":
          if (context.internalWalkMeters) cost += weight * context.internalWalkMeters;
          break;
        case "serviceSeconds":
          if (context.internalServiceSeconds !== undefined) {
            cost += weight * context.internalServiceSeconds;
          } else if (this.defaultServiceSeconds > 0) {
            cost += weight * this.defaultServiceSeconds;
          }
          break;
        case "stopOverheadSeconds":
          cost += weight * (context.stopOverheadSeconds ?? this.defaultStopOverheadSeconds);
          break;
        case "stopCount":
          cost += weight * 1;
          break;
      }
    }

    return cost;
  }

  public evaluateStepCost(fromId: string, toId: string, matrix: DirectedDistanceMatrix, context?: StopCostContext): number {
    const distMeters = matrix.getDistance(fromId, toId);
    const durSeconds = matrix.getDuration(fromId, toId);

    let cost = this.formula.constantTerm ?? 0;

    for (const term of this.formula.terms) {
      if (term.enabled === false) continue;
      const weight = term.weight;

      switch (term.metric as MetricField) {
        case "vehicleDistanceMeters":
          cost += weight * distMeters;
          break;
        case "vehicleTravelSeconds":
          cost += weight * durSeconds;
          break;
      }
    }

    // Soma parcelas internas da parada de destino
    cost += this.computeNodeInternalCost(context);

    return cost;
  }

  public evaluateInsertionDelta(u: string, k: string, v: string, matrix: DirectedDistanceMatrix, contextK?: StopCostContext): number {
    const distUK = matrix.getDistance(u, k);
    const durUK = matrix.getDuration(u, k);

    const distKV = matrix.getDistance(k, v);
    const durKV = matrix.getDuration(k, v);

    const distUV = matrix.getDistance(u, v);
    const durUV = matrix.getDuration(u, v);

    let delta = 0;

    for (const term of this.formula.terms) {
      if (term.enabled === false) continue;
      const weight = term.weight;

      switch (term.metric as MetricField) {
        case "vehicleDistanceMeters":
          delta += weight * (distUK + distKV - distUV);
          break;
        case "vehicleTravelSeconds":
          delta += weight * (durUK + durKV - durUV);
          break;
      }
    }

    // O nó k adicionado traz seus custos de parada uma única vez
    delta += this.computeNodeInternalCost(contextK);

    return delta;
  }

  public evaluateSequenceCost(sequence: readonly string[], matrix: DirectedDistanceMatrix, stopCostMap?: ReadonlyMap<string, StopCostContext>): number {
    if (sequence.length <= 1) return 0;
    let total = this.formula.constantTerm ?? 0;

    for (let i = 0; i < sequence.length - 1; i++) {
      const from = sequence[i];
      const to = sequence[i + 1];
      const ctx = stopCostMap?.get(to);
      total += this.evaluateStepCost(from, to, matrix, ctx);
    }

    // Se o primeiro nó também trouxer custos internos
    if (sequence.length > 0) {
      const firstCtx = stopCostMap?.get(sequence[0]);
      total += this.computeNodeInternalCost(firstCtx);
    }

    return total;
  }
}

/**
 * Fábrica canônica para criar um avaliador de objetivo efetivo a partir de uma fórmula.
 */
export function createEffectiveObjectiveEvaluator(formula: FormulaDefinition, options?: ObjectiveEvaluatorOptions): EffectiveObjectiveEvaluator {
  return new CanonicalEffectiveObjectiveEvaluator(formula, options);
}
