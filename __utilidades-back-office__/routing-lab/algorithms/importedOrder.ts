/**
 * algorithms/importedOrder.ts - Algoritmo baseline da ordem de importação original.
 *
 * Preserva estritamente a sequência original com que as paradas/pacotes foram
 * importados na planilha ou romaneio original, servindo como baseline neutro.
 */

import type { RecipeExecutionContext, RecipeExecutionResult } from "../core/recipe";

export const runImportedOrder = (context: RecipeExecutionContext): RecipeExecutionResult => {
  const { scenario, endpoints } = context;
  let sequence = [...scenario.importedOrder];

  // Se houver início fixo configurado e a ordem importada não começar por ele,
  // move o ponto fixo para o início preservando o restante da ordem relativa
  if (endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId) {
    const fixedId = endpoints.start.deliveryId;
    const idx = sequence.indexOf(fixedId);
    if (idx > 0) {
      sequence = [fixedId, ...sequence.slice(0, idx), ...sequence.slice(idx + 1)];
    }
  }

  // Se houver término fixo configurado e a ordem importada não terminar nele,
  // move o ponto fixo para o final
  if (endpoints.end.kind === "fixedDelivery" && endpoints.end.deliveryId) {
    const fixedId = endpoints.end.deliveryId;
    const idx = sequence.indexOf(fixedId);
    if (idx >= 0 && idx < sequence.length - 1) {
      sequence = [...sequence.slice(0, idx), ...sequence.slice(idx + 1), fixedId];
    }
  }

  return {
    sequence,
    operationsCount: 1,
    budgetExhausted: false,
    diagnostics: ["Ordem original de importação preservada como baseline neutro."],
  };
};
