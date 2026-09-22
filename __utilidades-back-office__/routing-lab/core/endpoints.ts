/**
 * core/endpoints.ts - Resolução e validação de extremos físicos do laboratório.
 *
 * Suporta políticas de ponto inicial e final:
 * - free: extremo livre, determinado pela melhor sequência encontrada.
 * - fixedDelivery: pino de entrega fixo no início ou término.
 * - externalCoordinate: galpão, base ou ponto de retorno fora da lista de entregas.
 * - returnToOrigin: circuito fechado retornando ao ponto inicial resolvido.
 */

import type { Coordinate, NormalizedDelivery, PathEndpoint, Scenario, ScenarioEndpoints } from "./types";

export interface ResolvedPhysicalEndpoint {
  readonly id: string;
  readonly coordinate: Coordinate;
  readonly roadProjection?: PathEndpoint;
  readonly isExternal: boolean;
  readonly deliveryId?: string;
  readonly label: string;
}

export interface EndpointValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export interface ResolvedRouteEndpoints {
  readonly start: ResolvedPhysicalEndpoint;
  readonly end: ResolvedPhysicalEndpoint;
}

/**
 * Valida a configuração de endpoints contra as entregas do cenário.
 */
export const validateEndpoints = (endpoints: ScenarioEndpoints, scenario: Scenario): EndpointValidationResult => {
  const errors: string[] = [];
  const deliveriesMap = new Map<string, NormalizedDelivery>(scenario.deliveries.map((d) => [d.id, d]));

  if (scenario.deliveries.length === 0) {
    errors.push("Cenário não possui entregas cadastradas.");
  }

  // Validação do ponto de partida
  if (endpoints.start.kind === "returnToOrigin") {
    errors.push('"returnToOrigin" não é uma política válida para o ponto de partida (start).');
  } else if (endpoints.start.kind === "fixedDelivery") {
    if (!endpoints.start.deliveryId) {
      errors.push('Ponto de partida "fixedDelivery" requer "deliveryId".');
    } else if (!deliveriesMap.has(endpoints.start.deliveryId)) {
      errors.push(`Entrega inicial fixa "${endpoints.start.deliveryId}" não existe no cenário.`);
    }
  } else if (endpoints.start.kind === "externalCoordinate") {
    if (!endpoints.start.externalCoordinate) {
      errors.push('Ponto de partida "externalCoordinate" requer "externalCoordinate" com latitude e longitude.');
    } else {
      const { lat, lng } = endpoints.start.externalCoordinate;
      if (typeof lat !== "number" || typeof lng !== "number" || Number.isNaN(lat) || Number.isNaN(lng)) {
        errors.push("Coordenada externa de início possui valores numéricos inválidos.");
      }
    }
  }

  // Validação do ponto de chegada
  if (endpoints.end.kind === "fixedDelivery") {
    if (!endpoints.end.deliveryId) {
      errors.push('Ponto de chegada "fixedDelivery" requer "deliveryId".');
    } else if (!deliveriesMap.has(endpoints.end.deliveryId)) {
      errors.push(`Entrega final fixa "${endpoints.end.deliveryId}" não existe no cenário.`);
    }
  } else if (endpoints.end.kind === "externalCoordinate") {
    if (!endpoints.end.externalCoordinate) {
      errors.push('Ponto de chegada "externalCoordinate" requer "externalCoordinate" com latitude e longitude.');
    } else {
      const { lat, lng } = endpoints.end.externalCoordinate;
      if (typeof lat !== "number" || typeof lng !== "number" || Number.isNaN(lat) || Number.isNaN(lng)) {
        errors.push("Coordenada externa de término possui valores numéricos inválidos.");
      }
    }
  }

  // Nota: se início fixo e término fixo apontarem para a mesma entrega, trata-se de um circuito
  // circular válido fechando na mesma parada de origem. Não deve ser considerado erro.

  return {
    valid: errors.length === 0,
    errors,
  };
};

/**
 * Converte uma entrega normalizada em um extremo físico.
 */
export const deliveryToPhysicalEndpoint = (delivery: NormalizedDelivery): ResolvedPhysicalEndpoint => ({
  id: delivery.id,
  coordinate: delivery.coordinate,
  roadProjection: delivery.roadProjection,
  isExternal: false,
  deliveryId: delivery.id,
  label: `Entrega ${delivery.id}`,
});

/**
 * Converte coordenada externa em extremo físico.
 */
export const externalCoordinateToPhysicalEndpoint = (id: string, coord: Coordinate, roadProjection?: PathEndpoint, label = "Ponto Externo"): ResolvedPhysicalEndpoint => ({
  id,
  coordinate: coord,
  roadProjection: roadProjection ?? { position: coord },
  isExternal: true,
  label,
});

/**
 * Resolve os extremos físicos (início e fim) de uma rota dado o ordenamento das entregas.
 *
 * @param endpoints Configuração de políticas de endpoints do cenário.
 * @param orderedDeliveries Lista de entregas no percurso em sua ordem de visitação.
 * @returns Início e fim físicos resolvidos.
 */
export const resolveRouteEndpoints = (endpoints: ScenarioEndpoints, orderedDeliveries: readonly NormalizedDelivery[]): ResolvedRouteEndpoints => {
  if (orderedDeliveries.length === 0) {
    throw new Error("Não é possível resolver extremos para um percurso vazio sem entregas.");
  }

  const firstDelivery = orderedDeliveries[0];
  const lastDelivery = orderedDeliveries[orderedDeliveries.length - 1];

  // Resolver Início
  let start: ResolvedPhysicalEndpoint;
  if (endpoints.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate) {
    start = externalCoordinateToPhysicalEndpoint("start-external", endpoints.start.externalCoordinate, endpoints.start.roadProjection, "Base / Ponto de Partida Externo");
  } else if (endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId) {
    const found = orderedDeliveries.find((d) => d.id === endpoints.start.deliveryId);
    if (!found) {
      throw new Error(`Entrega inicial fixa "${endpoints.start.deliveryId}" não encontrada na rota.`);
    }
    start = deliveryToPhysicalEndpoint(found);
  } else {
    // "free"
    start = deliveryToPhysicalEndpoint(firstDelivery);
  }

  // Resolver Término
  let end: ResolvedPhysicalEndpoint;
  if (endpoints.end.kind === "returnToOrigin") {
    end = {
      ...start,
      id: `${start.id}-return`,
      label: `Retorno ao Início (${start.label})`,
    };
  } else if (endpoints.end.kind === "externalCoordinate" && endpoints.end.externalCoordinate) {
    end = externalCoordinateToPhysicalEndpoint("end-external", endpoints.end.externalCoordinate, endpoints.end.roadProjection, "Destino / Ponto de Chegada Externo");
  } else if (endpoints.end.kind === "fixedDelivery" && endpoints.end.deliveryId) {
    if (endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId === endpoints.end.deliveryId) {
      // Início e término na mesma entrega representam rota circular retornando ao ponto inicial
      end = {
        ...start,
        id: `${start.id}-return`,
        label: `Retorno ao Início (${start.label})`,
      };
    } else {
      const found = orderedDeliveries.find((d) => d.id === endpoints.end.deliveryId);
      if (!found) {
        throw new Error(`Entrega final fixa "${endpoints.end.deliveryId}" não encontrada na rota.`);
      }
      end = deliveryToPhysicalEndpoint(found);
    }
  } else {
    // "free"
    end = deliveryToPhysicalEndpoint(lastDelivery);
  }

  return { start, end };
};
