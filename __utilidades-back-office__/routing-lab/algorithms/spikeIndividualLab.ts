/**
 * algorithms/spikeIndividualLab.ts - Adaptador do algoritmo individual histórico da SPIKE-003 para o laboratório.
 *
 * Versionado independentemente da referência histórica pura (Fatia A), este adaptador
 * opera sobre a matriz dirigida do laboratório e respeita os endpoints configurados,
 * combinando Multi-Start Nearest Neighbor e refinamento local com controle de orçamento.
 */

import type { RecipeExecutionContext, RecipeExecutionResult } from "../core/recipe";
import { runNearestNeighbor } from "./nearestNeighbor";
import { runTwoOptDirected } from "./twoOptDirected";

export const runSpikeIndividualLab = (context: RecipeExecutionContext): RecipeExecutionResult => {
  const { budget } = context;
  const maxOps = budget?.maxOperations ?? Infinity;
  let totalOps = 0;

  // 1. Fase de Construção: Multi-Start Nearest Neighbor
  const constructRes = runNearestNeighbor(context, { multiStart: true });
  totalOps += constructRes.operationsCount;

  if (constructRes.budgetExhausted || totalOps >= maxOps) {
    return {
      sequence: constructRes.sequence,
      operationsCount: totalOps,
      budgetExhausted: true,
      decisionTrace: constructRes.decisionTrace,
      diagnostics: ["SpikeIndividualLab: orçamento esgotado na fase de construção Multi-Start NN.", ...constructRes.diagnostics],
    };
  }

  // 2. Fase de Refinamento: 2-opt dirigido
  const remainingOps = Math.max(0, maxOps - totalOps);
  const refineContext: RecipeExecutionContext = {
    ...context,
    budget: { ...budget, maxOperations: remainingOps },
  };

  const refineRes = runTwoOptDirected(constructRes.sequence, refineContext);
  totalOps += refineRes.operationsCount;

  return {
    sequence: refineRes.sequence,
    operationsCount: totalOps,
    budgetExhausted: refineRes.budgetExhausted,
    decisionTrace: refineRes.decisionTrace ?? constructRes.decisionTrace,
    diagnostics: [`SpikeIndividualLab concluído (operações totais: ${totalOps}).`, ...constructRes.diagnostics, ...refineRes.diagnostics],
  };
};
