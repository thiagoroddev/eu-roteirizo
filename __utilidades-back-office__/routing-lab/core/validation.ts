/**
 * core/validation.ts - Validador de integridade e cobertura de rotas no laboratório.
 *
 * Garante que uma solução/sequência gerada respeite:
 * 1. Cobertura exata de entregas e pacotes (sem órfãos, sem omissões e sem duplicações).
 * 2. Ausência de IDs desconhecidos/estranhos ao cenário (sem filtragem silenciosa).
 * 3. Restrições de extremos impostas pela política (fixedDelivery no início ou fim).
 * 4. Integridade das pernas de deslocamento (identificação de pernas "missing" ou com valores não finitos).
 */

import type { RouteLeg, Scenario, ScenarioEndpoints, TechnicalValidity } from "./types";

export interface MissingLegInfo {
  readonly fromDeliveryId: string | null;
  readonly toDeliveryId: string | null;
}

export interface RouteLegPair {
  readonly fromDeliveryId: string | null;
  readonly toDeliveryId: string | null;
}

export interface RouteLegSequenceValidationResult {
  readonly isValid: boolean;
  readonly errors: readonly string[];
  readonly missingLegs: readonly MissingLegInfo[];
}

/** The physical vehicle arcs implied by a delivery sequence and its endpoint policies. */
export function expectedRouteLegPairs(sequence: readonly string[], endpoints?: ScenarioEndpoints): readonly RouteLegPair[] {
  if (sequence.length === 0) return [];

  const pairs: RouteLegPair[] = [];
  if (endpoints?.start.kind === "externalCoordinate") pairs.push({ fromDeliveryId: null, toDeliveryId: sequence[0] });
  for (let index = 1; index < sequence.length; index++) {
    pairs.push({ fromDeliveryId: sequence[index - 1], toDeliveryId: sequence[index] });
  }
  if (endpoints?.end.kind === "externalCoordinate" || endpoints?.end.kind === "returnToOrigin") {
    pairs.push({ fromDeliveryId: sequence[sequence.length - 1], toDeliveryId: null });
  }
  return pairs;
}

/** Compares observed arcs by exact order and multiplicity against the route implied by its sequence. */
export function validateExpectedRouteLegSequence(expected: readonly RouteLegPair[], actual: readonly RouteLeg[]): RouteLegSequenceValidationResult {
  const firstMismatch = expected.findIndex((pair, index) => {
    const leg = actual[index];
    return !leg || pair.fromDeliveryId !== leg.fromDeliveryId || pair.toDeliveryId !== leg.toDeliveryId;
  });
  const matches = firstMismatch === -1 && expected.length === actual.length;
  if (matches) return { isValid: true, errors: [], missingLegs: [] };

  const countByPair = new Map<string, number>();
  for (const leg of actual) {
    const key = JSON.stringify([leg.fromDeliveryId, leg.toDeliveryId]);
    countByPair.set(key, (countByPair.get(key) ?? 0) + 1);
  }
  const missingLegs: MissingLegInfo[] = [];
  for (const pair of expected) {
    const key = JSON.stringify([pair.fromDeliveryId, pair.toDeliveryId]);
    const count = countByPair.get(key) ?? 0;
    if (count === 0) missingLegs.push(pair);
    else countByPair.set(key, count - 1);
  }

  const describe = (pair: RouteLegPair | RouteLeg | undefined) => (pair ? `"${pair.fromDeliveryId ?? "extremo"}" → "${pair.toDeliveryId ?? "extremo"}"` : "ausente");
  const mismatchIndex = firstMismatch === -1 ? Math.min(expected.length, actual.length) : firstMismatch;
  const expectedAt = expected[mismatchIndex];
  const actualAt = actual[mismatchIndex];
  const error = `A cadeia de pernas viárias diverge da sequência na posição ${mismatchIndex + 1}: esperado ${describe(expectedAt)}, recebido ${describe(actualAt)} (esperados ${expected.length}, recebidos ${actual.length}).`;

  return { isValid: false, errors: [error], missingLegs };
}

export interface RouteIntegrityResult {
  readonly isValid: boolean;
  readonly validity: TechnicalValidity;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly missingDeliveries: readonly string[];
  readonly duplicateDeliveries: readonly string[];
  readonly unknownDeliveries: readonly string[];
  readonly missingPackages: readonly string[];
  readonly coveredDeliveriesCount: number;
  readonly totalDeliveriesCount: number;
  readonly coveredPackagesCount: number;
  readonly totalPackagesCount: number;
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

  // Mapeamento de entregas para pacotes do cenário
  const deliveryPackageMap = new Map<string, string[]>();
  let totalPackagesCount = 0;
  for (const d of scenario.deliveries) {
    const pkgIds = d.packages.map((p) => p.id);
    deliveryPackageMap.set(d.id, pkgIds);
    totalPackagesCount += pkgIds.length;
  }

  // Analisar sequência proposta sem filtrar silenciosamente IDs estranhos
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

  // Rastrear pacotes perdidos em entregas omitidas
  const missingPackages: string[] = [];
  for (const missingId of missingDeliveries) {
    const pkgs = deliveryPackageMap.get(missingId);
    if (pkgs) {
      missingPackages.push(...pkgs);
    }
  }

  // Contabilizar coberturas válidas
  const validCoveredDeliveries = new Set<string>();
  for (const id of sequence) {
    if (expectedDeliveries.has(id)) {
      validCoveredDeliveries.add(id);
    }
  }
  const coveredDeliveriesCount = validCoveredDeliveries.size;
  let coveredPackagesCount = 0;
  for (const id of validCoveredDeliveries) {
    coveredPackagesCount += deliveryPackageMap.get(id)?.length ?? 0;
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

  if (missingPackages.length > 0) {
    errors.push(`A rota omitiu pacotes obrigatórios do cenário: ${missingPackages.join(", ")}`);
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
  if (legs !== undefined) {
    for (const leg of legs) {
      const isInvalidLeg =
        leg.status === "missing" ||
        !Number.isFinite(leg.vehicleDistanceMeters) ||
        leg.vehicleDistanceMeters < 0 ||
        !Number.isFinite(leg.vehicleDurationSeconds) ||
        leg.vehicleDurationSeconds < 0 ||
        !Number.isFinite(leg.walkDistanceMeters) ||
        leg.walkDistanceMeters < 0;

      if (isInvalidLeg) {
        missingLegs.push({
          fromDeliveryId: leg.fromDeliveryId,
          toDeliveryId: leg.toDeliveryId,
        });
        errors.push(`Perna desconectada ou inválida entre "${leg.fromDeliveryId ?? "extremo"}" e "${leg.toDeliveryId ?? "extremo"}".`);
      }
    }

    const sequenceValidation = validateExpectedRouteLegSequence(expectedRouteLegPairs(sequence, activeEndpoints), legs);
    errors.push(...sequenceValidation.errors);
    for (const missingLeg of sequenceValidation.missingLegs) {
      if (!missingLegs.some((item) => item.fromDeliveryId === missingLeg.fromDeliveryId && item.toDeliveryId === missingLeg.toDeliveryId)) {
        missingLegs.push(missingLeg);
      }
    }
  }

  let validity: TechnicalValidity = "valid";
  if (errors.length > 0) {
    // Se a única falha foi omissão de pontos/pacotes (sem pontos desconhecidos, duplicados ou pernas corrompidas)
    if (
      (missingDeliveries.length > 0 || missingPackages.length > 0) &&
      duplicateDeliveries.length === 0 &&
      unknownDeliveries.length === 0 &&
      missingLegs.length === 0 &&
      errors.every((e) => e.includes("omitiu entregas") || e.includes("omitiu pacotes"))
    ) {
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
    missingPackages,
    coveredDeliveriesCount,
    totalDeliveriesCount: scenario.deliveries.length,
    coveredPackagesCount,
    totalPackagesCount,
    missingLegs,
  };
};

export { validateGroupingPartition, type GroupingPartitionValidationResult } from "./grouping";

export interface ComparisonScopeValidationResult {
  readonly isValid: boolean;
  readonly errors: readonly string[];
  readonly unknownDeliveryIds: readonly string[];
  readonly duplicateDeliveryIds: readonly string[];
  readonly isSubset: boolean;
  readonly isStrictSubset: boolean;
}

/**
 * Valida a relação entre um cenário de origem e um conjunto de entregas proposto como recorte comparável.
 */
export function validateComparisonScope(sourceScenario: Scenario, targetDeliveryIds: readonly string[]): ComparisonScopeValidationResult {
  const errors: string[] = [];
  const sourceDeliveryIds = new Set(sourceScenario.deliveries.map((d) => d.id));

  if (targetDeliveryIds.length === 0) {
    errors.push("O recorte de comparação não pode ser vazio.");
  }

  const seen = new Set<string>();
  const duplicateDeliveryIds: string[] = [];
  const unknownDeliveryIds: string[] = [];

  for (const id of targetDeliveryIds) {
    if (!sourceDeliveryIds.has(id)) {
      if (!unknownDeliveryIds.includes(id)) {
        unknownDeliveryIds.push(id);
      }
    }
    if (seen.has(id)) {
      if (!duplicateDeliveryIds.includes(id)) {
        duplicateDeliveryIds.push(id);
      }
    } else {
      seen.add(id);
    }
  }

  if (unknownDeliveryIds.length > 0) {
    errors.push(`O recorte contém ${unknownDeliveryIds.length} entrega(s) inexistente(s) no cenário de origem: ${unknownDeliveryIds.join(", ")}.`);
  }

  if (duplicateDeliveryIds.length > 0) {
    errors.push(`O recorte contém ${duplicateDeliveryIds.length} entrega(s) duplicada(s): ${duplicateDeliveryIds.join(", ")}.`);
  }

  const isSubset = unknownDeliveryIds.length === 0 && duplicateDeliveryIds.length === 0;
  const isStrictSubset = isSubset && targetDeliveryIds.length < sourceScenario.deliveries.length;

  return {
    isValid: errors.length === 0,
    errors,
    unknownDeliveryIds,
    duplicateDeliveryIds,
    isSubset,
    isStrictSubset,
  };
}

export interface OperationalConstraintLimits {
  readonly maxTotalWalkMeters?: number;
  readonly maxStopWalkMeters?: number;
  readonly maxTotalSeconds?: number;
  readonly requireNetworkProven?: boolean;
}

export interface OperationalConstraintValidationResult {
  readonly satisfied: boolean;
  readonly violations: readonly string[];
}

import type { GroupedSolution } from "./types";

/**
 * Valida se uma solução respeita restrições operacionais rígidas de percurso, caminhada e tempo.
 */
export function validateOperationalConstraints(solution: GroupedSolution, limits: OperationalConstraintLimits): OperationalConstraintValidationResult {
  const violations: string[] = [];

  const hasUnavailable = solution.legs.some((l) => l.status === "missing" || l.evidence?.category === "unavailable");
  const hasEstimates = solution.legs.some((l) => l.evidence?.category === "estimated");

  if (limits.requireNetworkProven && (hasUnavailable || hasEstimates)) {
    violations.push("Percurso possui trechos não comprovados na malha viária/pedestre (indisponíveis ou estimados).");
  }

  if (hasUnavailable) {
    violations.push("Indisponibilidade de percurso viário ou pedestre impede a comprovação de limites operacionais rígidos.");
  }

  if (limits.maxTotalWalkMeters !== undefined) {
    const totalWalk = solution.metrics.walkStreetMeters + solution.metrics.estimatedAccessMeters;
    if (!Number.isFinite(totalWalk) || totalWalk > limits.maxTotalWalkMeters) {
      violations.push(`Caminhada total (${totalWalk}m) excede o limite máximo permitido (${limits.maxTotalWalkMeters}m).`);
    }
  }

  if (limits.maxStopWalkMeters !== undefined && solution.stopMetrics) {
    for (const sm of solution.stopMetrics) {
      if (!Number.isFinite(sm.totalWalkMeters) || sm.totalWalkMeters > limits.maxStopWalkMeters) {
        violations.push(`Parada "${sm.stopId}" possui caminhada (${sm.totalWalkMeters}m) que excede o limite (${limits.maxStopWalkMeters}m).`);
      }
    }
  }

  if (limits.maxTotalSeconds !== undefined) {
    if (!Number.isFinite(solution.metrics.totalModeledTimeSeconds) || solution.metrics.totalModeledTimeSeconds > limits.maxTotalSeconds) {
      violations.push(`Duração total (${solution.metrics.totalModeledTimeSeconds}s) excede o limite (${limits.maxTotalSeconds}s).`);
    }
  }

  return {
    satisfied: violations.length === 0,
    violations,
  };
}
