/**
 * core/capabilities.ts - Declaração tipada de capacidades de receitas e algoritmos.
 *
 * Explicita o que cada algoritmo suporta operacionalmente (políticas de extremos,
 * fórmulas de pontuação, orçamentos de busca) e declara explicitamente ausência
 * de agrupamento ("none") na fatia individual.
 */

import type { EndpointPolicyKind } from "./types";

export interface RecipeCapabilities {
  readonly startPolicyKinds: readonly EndpointPolicyKind[];
  readonly endPolicyKinds: readonly EndpointPolicyKind[];
  readonly supportsFormulas: boolean;
  readonly supportsBudgets: boolean;
  readonly grouping: "none";
  readonly deterministic: boolean;
}

export const DEFAULT_INDIVIDUAL_CAPABILITIES: RecipeCapabilities = Object.freeze({
  startPolicyKinds: Object.freeze(["free", "fixedDelivery", "externalCoordinate"] as EndpointPolicyKind[]),
  endPolicyKinds: Object.freeze(["free", "fixedDelivery", "externalCoordinate", "returnToOrigin"] as EndpointPolicyKind[]),
  supportsFormulas: true,
  supportsBudgets: true,
  grouping: "none",
  deterministic: true,
});
