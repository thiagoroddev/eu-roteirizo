/**
 * core/capabilities.ts - Declaração tipada de capacidades de receitas e algoritmos.
 *
 * Explicita o que cada algoritmo suporta operacionalmente (políticas de extremos,
 * fórmulas de pontuação, orçamentos de busca, modos de agrupamento e custos pedestres).
 */

import type { FormulaDefinition } from "../formulas/definition";
import type { EndpointPolicyKind } from "./types";

export type GroupingCapability = "none" | "adapted" | "native";
export type PedestrianCostComponent = "walking" | "service" | "overhead";

export interface RecipeCapabilities {
  readonly startPolicyKinds: readonly EndpointPolicyKind[];
  readonly endPolicyKinds: readonly EndpointPolicyKind[];
  readonly supportsFormulas: boolean;
  readonly supportsBudgets: boolean;
  readonly grouping: GroupingCapability;
  readonly supportsPedestrianCost?: boolean;
  readonly pedestrianComponents?: readonly PedestrianCostComponent[];
  readonly deterministic: boolean;
  /** Se a receita otimiza ativamente uma função objetivo na busca (vs baseline/reavaliação passiva). */
  readonly optimizesObjective?: boolean;
  /**
   * A receita recebe os endereços crus e devolve as próprias paradas, com âncora e membros (TASK-BG-082).
   * Roda também no modo individual, e o runner não faz o agrupamento comum por causa dela.
   */
  readonly formsOwnStops?: boolean;
}

export const DEFAULT_INDIVIDUAL_CAPABILITIES: RecipeCapabilities = Object.freeze({
  startPolicyKinds: Object.freeze(["free", "fixedDelivery", "externalCoordinate"] as EndpointPolicyKind[]),
  endPolicyKinds: Object.freeze(["free", "fixedDelivery", "externalCoordinate", "returnToOrigin"] as EndpointPolicyKind[]),
  supportsFormulas: true,
  supportsBudgets: true,
  grouping: "none",
  supportsPedestrianCost: false,
  pedestrianComponents: Object.freeze([]),
  deterministic: true,
  optimizesObjective: true,
});

export const ADAPTED_GROUPED_CAPABILITIES: RecipeCapabilities = Object.freeze({
  startPolicyKinds: Object.freeze(["free", "fixedDelivery", "externalCoordinate"] as EndpointPolicyKind[]),
  endPolicyKinds: Object.freeze(["free", "fixedDelivery", "externalCoordinate", "returnToOrigin"] as EndpointPolicyKind[]),
  supportsFormulas: true,
  supportsBudgets: true,
  grouping: "adapted",
  supportsPedestrianCost: true,
  pedestrianComponents: Object.freeze(["walking", "service", "overhead"] as PedestrianCostComponent[]),
  deterministic: true,
  optimizesObjective: true,
});

export const NATIVE_GROUPED_CAPABILITIES: RecipeCapabilities = Object.freeze({
  startPolicyKinds: Object.freeze(["free", "fixedDelivery", "externalCoordinate"] as EndpointPolicyKind[]),
  endPolicyKinds: Object.freeze(["free", "fixedDelivery", "externalCoordinate", "returnToOrigin"] as EndpointPolicyKind[]),
  supportsFormulas: true,
  supportsBudgets: true,
  grouping: "native",
  supportsPedestrianCost: true,
  pedestrianComponents: Object.freeze(["walking", "service", "overhead"] as PedestrianCostComponent[]),
  deterministic: true,
  optimizesObjective: true,
});

export interface CompatibilityCheckContext {
  readonly requestedMode: "individual" | "grouped";
  readonly objectiveFormula?: FormulaDefinition;
  readonly hasPedestrianData?: boolean;
}

export interface RecipeCompatibilityResult {
  readonly isCompatible: boolean;
  readonly reason?: string;
  readonly effectiveMode: "individual" | "grouped";
  readonly strategy: "individual" | "adapted" | "native" | "incompatible";
}

/**
 * Valida a compatibilidade de uma receita com o modo operacional e os dados do cenário.
 *
 * Regras:
 * 1. No modo individual:
 *    - Receitas individuais são compatíveis como atendimento unitário.
 *    - Receitas que formam as próprias paradas (`formsOwnStops`) também: recebem os endereços crus.
 * 2. No modo agrupado:
 *    - Se recipe.capabilities.grouping === "none", rejeita imediatamente.
 *    - Se os dados de malha pedestre forem necessários para a rota e estiverem indisponíveis (hasPedestrianData === false),
 *      a capacidade declarada não encobre a indisponibilidade e rejeita a execução.
 *    - Se a fórmula de objetivo local omite ou desativa termos de caminhada (ex.: sem walkingSeconds/walkingMeters
 *      ou com enabled === false ou peso zero) em modo agrupado operacional, a receita é reprovada para uso operacional.
 */
export function checkRecipeCompatibility(capabilities: RecipeCapabilities, context: CompatibilityCheckContext): RecipeCompatibilityResult {
  if (context.requestedMode === "individual") {
    if (capabilities.formsOwnStops) {
      return {
        isCompatible: true,
        effectiveMode: "grouped",
        strategy: "native",
      };
    }
    if (capabilities.grouping !== "none") {
      return {
        isCompatible: false,
        reason: "Receita exclusiva para modalidade de agrupamento prévio (paradas).",
        effectiveMode: "individual",
        strategy: "incompatible",
      };
    }
    return {
      isCompatible: true,
      effectiveMode: "individual",
      strategy: "individual",
    };
  }

  // Modo agrupado solicitado
  if (capabilities.grouping === "none") {
    return {
      isCompatible: false,
      reason: "Receita não suporta agrupamento (capacidade declarada: none).",
      effectiveMode: "grouped",
      strategy: "incompatible",
    };
  }

  // Checagem de disponibilidade de dados físicos na malha pedestre
  if (context.hasPedestrianData === false) {
    return {
      isCompatible: false,
      reason: "Dados de rede pedestre indisponíveis no cenário (capacidade não encobre ausência de dados).",
      effectiveMode: "grouped",
      strategy: "incompatible",
    };
  }

  // Checagem de compatibilidade com objetivo: caminhada é obrigatória no modo agrupado operacional
  if (context.objectiveFormula) {
    const activeTerms = (context.objectiveFormula.terms ?? []).filter((t) => (t.enabled ?? true) && t.weight > 0);
    const hasWalkingMetric = activeTerms.some((t) => t.metric === "walkingSeconds" || t.metric === "walkingMeters" || t.metric === "totalWalkMeters");

    if (!hasWalkingMetric) {
      return {
        isCompatible: false,
        reason: "Caminhada omitida ou desativada no objetivo local; incompatível com modo operacional agrupado.",
        effectiveMode: "grouped",
        strategy: "incompatible",
      };
    }
  }

  return {
    isCompatible: true,
    effectiveMode: "grouped",
    strategy: capabilities.grouping === "native" ? "native" : "adapted",
  };
}
