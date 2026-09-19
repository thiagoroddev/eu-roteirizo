/**
 * core/validation.ts - Validador de integridade e cobertura de rotas no laboratório.
 *
 * Garante que uma solução/sequência gerada respeite:
 * 1. Cobertura exata de entregas (sem órfãos, sem omissões e sem duplicações).
 * 2. Ausência de IDs desconhecidos/estranhos ao cenário.
 * 3. Restrições de extremos impostas pela política (fixedDelivery no início ou fim).
 * 4. Integridade das pernas de deslocamento (identificação de pernas "missing" ou com distância infinita).
 */

import type { RouteLeg, Scenario, ScenarioEndpoints, TechnicalValidity } from "./types";

export interface MissingLegInfo {
  readonly fromDeliveryId: string | null;
  readonly toDeliveryId: string | null;
}

export interface RouteIntegrityResult {
  readonly isValid: boolean;
  readonly validity: TechnicalValidity;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly missingDeliveries: readonly string[];
  readonly duplicateDeliveries: readonly string[];
  readonly unknownDeliveries: readonly string[];
  readonly missingLegs: readonly MissingLegInfo[];
}

/**
 * Valida a integridade estrita de uma sequência de rota contra um cenário.
 *
 * @param scenario Cenário canônico de referência.
 * @param sequence Sequência de IDs de entrega propostos pelo algoritmo.
 * @param endpoints Políticas de início e fim.
 * @param legs Pernas viárias calculadas (opcional).
 */
export const validateRouteIntegrity = (scenario: Scenario, sequence: readonly string[], endpoints?: ScenarioEndpoints, legs?: readonly RouteLeg[]): RouteIntegrityResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  const expectedDeliveries = new Set(scenario.deliveries.map((d) => d.id));
  const seenDeliveries = new Set<string>();
  const duplicateDeliveries: string[] = [];
  const unknownDeliveries: string[] = [];

  // Analisar sequência proposta
  for (const id of sequence) {
    if (!expectedDeliveries.has(id)) {
      if (!unknownDeliveries.includes(id)) {
        unknownDeliveries.push(id);
      }
    }
    if (seenDeliveries.has(id)) {
      if (!duplicateDeliveries.includes(id)) {
        duplicateDeliveries.push(id);
      }
    } else {
      seenDeliveries.add(id);
    }
  }

  // Detectar entregas que faltaram (órfãs / omitidas)
  const missingDeliveries: string[] = [];
  for (const expId of expectedDeliveries) {
    if (!seenDeliveries.has(expId)) {
      missingDeliveries.push(expId);
    }
  }

  if (unknownDeliveries.length > 0) {
    errors.push(`A rota contém entregas desconhecidas fora do cenário: ${unknownDeliveries.join(", ")}`);
  }

  if (duplicateDeliveries.length > 0) {
    errors.push(`A rota contém entregas duplicadas: ${duplicateDeliveries.join(", ")}`);
  }

  if (missingDeliveries.length > 0) {
    errors.push(`A rota omitiu entregas obrigatórias do cenário: ${missingDeliveries.join(", ")}`);
  }

  // Validar conformidade de endpoints
  const activeEndpoints = endpoints ?? scenario.endpoints;
  if (sequence.length > 0) {
    const firstId = sequence[0];
    const lastId = sequence[sequence.length - 1];

    if (activeEndpoints.start.kind === "fixedDelivery" && activeEndpoints.start.deliveryId) {
      if (firstId !== activeEndpoints.start.deliveryId) {
        errors.push(`A rota não iniciou na entrega fixa configurada "${activeEndpoints.start.deliveryId}" (iniciou em "${firstId}").`);
      }
    }

    if (activeEndpoints.end.kind === "fixedDelivery" && activeEndpoints.end.deliveryId) {
      if (lastId !== activeEndpoints.end.deliveryId) {
        errors.push(`A rota não terminou na entrega fixa configurada "${activeEndpoints.end.deliveryId}" (terminou em "${lastId}").`);
      }
    }
  } else if (expectedDeliveries.size > 0) {
    errors.push("A sequência de rota está completamente vazia.");
  }

  // Validar pernas viárias se fornecidas
  const missingLegs: MissingLegInfo[] = [];
  if (legs && legs.length > 0) {
    for (const leg of legs) {
      if (leg.status === "missing" || !Number.isFinite(leg.vehicleDistanceMeters) || leg.vehicleDistanceMeters < 0) {
        missingLegs.push({
          fromDeliveryId: leg.fromDeliveryId,
          toDeliveryId: leg.toDeliveryId,
        });
        errors.push(`Perna desconectada ou inválida entre "${leg.fromDeliveryId ?? "extremo"}" e "${leg.toDeliveryId ?? "extremo"}".`);
      }
    }
  }

  let validity: TechnicalValidity = "valid";
  if (errors.length > 0) {
    if (missingDeliveries.length > 0 && duplicateDeliveries.length === 0 && unknownDeliveries.length === 0) {
      validity = "incomplete";
    } else {
      validity = "invalid";
    }
  }

  return {
    isValid: errors.length === 0,
    validity,
    errors,
    warnings,
    missingDeliveries,
    duplicateDeliveries,
    unknownDeliveries,
    missingLegs,
  };
};
