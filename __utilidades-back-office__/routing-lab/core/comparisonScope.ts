/**
 * core/comparisonScope.ts - Módulo puro para definição de escopo e derivação de subcenários.
 *
 * Permite isolar recortes de entregas (ex.: as entregas contidas na referência do roteiro exportado)
 * de forma simétrica e imutável para comparação justa entre receitas, sem alterar o cenário de origem.
 */

import type { ComparisonScope, ComparisonScopeMode, EndpointPolicy, Scenario } from "./types";
import { validateComparisonScope } from "./validation";
import { createIndividualScenario } from "./scenario";

export interface DeriveScenarioSubsetOptions {
  readonly id?: string;
  readonly title?: string;
  readonly scopeLabel?: string;
}

/**
 * Deriva um novo cenário contendo estritamente o subconjunto de entregas especificado.
 *
 * Invariantes preservadas:
 * 1. O cenário de origem permanece 100% imutável.
 * 2. As entregas mantêm suas coordenadas, pacotes e notas originais.
 * 3. Se houver ponto de partida do veículo (externalCoordinate), ele é preservado.
 * 4. Se houver extremo fixado em uma entrega que ficou fora do recorte, lança erro explicativo.
 * 5. Se houver referência do roteiro exportado, as paradas e cobertura são reconciliadas para o recorte.
 */
export function deriveScenarioSubset(sourceScenario: Scenario, targetDeliveryIds: readonly string[], options?: DeriveScenarioSubsetOptions): Scenario {
  // 1. Validação estrita do subconjunto
  const validation = validateComparisonScope(sourceScenario, targetDeliveryIds);
  if (!validation.isValid) {
    throw new Error(`Falha na validação do recorte de comparação: ${validation.errors.join("; ")}`);
  }

  const targetSet = new Set(targetDeliveryIds);

  // 2. Filtra as entregas preservando ordem e identidade
  const filteredDeliveries = sourceScenario.deliveries
    .filter((d) => targetSet.has(d.id))
    .map((d, index) => ({
      pointId: d.pointId,
      coordinate: { ...d.coordinate },
      roadProjection: { ...d.roadProjection },
      estimatedAccessMeters: d.estimatedAccessMeters,
      packages: d.packages.map((p) => ({ ...p })),
      importedSequence: index + 1,
      notes: d.notes,
    }));

  // 3. Validação e ajuste de extremos
  const startEndpoint: EndpointPolicy = { ...sourceScenario.endpoints.start };
  const endEndpoint: EndpointPolicy = { ...sourceScenario.endpoints.end };

  if (startEndpoint.kind === "fixedDelivery" && startEndpoint.deliveryId) {
    if (!targetSet.has(startEndpoint.deliveryId)) {
      throw new Error(`Extremo inicial fixado na entrega "${startEndpoint.deliveryId}" não pertence ao recorte selecionado. Decisão explícita necessária.`);
    }
  }

  if (endEndpoint.kind === "fixedDelivery" && endEndpoint.deliveryId) {
    if (!targetSet.has(endEndpoint.deliveryId)) {
      throw new Error(`Extremo final fixado na entrega "${endEndpoint.deliveryId}" não pertence ao recorte selecionado. Decisão explícita necessária.`);
    }
  }

  // 4. Paradas e Referência de Roteiro no subcenário
  const derivedStops = sourceScenario.stops
    ? sourceScenario.stops
        .filter((stop) => stop.deliveryIds.some((id) => targetSet.has(id)))
        .map((stop, sIdx) => ({
          ...stop,
          deliveryIds: stop.deliveryIds.filter((id) => targetSet.has(id)),
          importedSequence: sIdx + 1,
        }))
    : undefined;

  const derivedReferenceRoute = sourceScenario.referenceRoute
    ? {
        ...sourceScenario.referenceRoute,
        stops: sourceScenario.referenceRoute.stops
          .filter((stop) => stop.deliveryIds.some((id) => targetSet.has(id)))
          .map((stop, sIdx) => ({
            ...stop,
            deliveryIds: stop.deliveryIds.filter((id) => targetSet.has(id)),
            importedSequence: sIdx + 1,
          })),
        sequence: sourceScenario.referenceRoute.sequence.filter((id) => targetSet.has(id)),
        coverage: {
          plannedDeliveryIds: [...targetDeliveryIds],
          unplannedDeliveryIds: [],
          isComplete: true,
          isPartial: false,
          isEmpty: targetDeliveryIds.length === 0,
          universeDeliveryCount: targetDeliveryIds.length,
          plannedDeliveryCount: targetDeliveryIds.length,
          unknownUniverse: false,
        },
      }
    : undefined;

  const derivedId = options?.id ?? `derived_${sourceScenario.id}_planned_${targetDeliveryIds.length}`;
  const derivedTitle = options?.title ?? `${sourceScenario.title} [Recorte ${targetDeliveryIds.length} entregas]`;

  const comparisonScope: ComparisonScope = {
    mode: "reference_subset",
    sourceScenarioId: sourceScenario.id,
    deliveryIds: [...targetDeliveryIds],
    referenceRouteName: sourceScenario.referenceRoute?.routeName,
    label: options?.scopeLabel ?? `Recorte do Roteiro (${targetDeliveryIds.length} entregas)`,
  };

  return createIndividualScenario({
    id: derivedId,
    title: derivedTitle,
    deliveries: filteredDeliveries,
    endpoints: {
      start: startEndpoint,
      end: endEndpoint,
    },
    atCodes: sourceScenario.atCodes ? [...sourceScenario.atCodes] : undefined,
    sourceFileName: sourceScenario.sourceFileName,
    referenceRoute: derivedReferenceRoute,
    stops: derivedStops,
    parentScenarioId: sourceScenario.id,
    comparisonScope,
  });
}

/**
 * Avalia se uma tentativa (ou seu escopo de execução) é elegível para competir com um determinado
 * escopo de comparação alvo. Garante que resultados obtidos sobre recortes parciais não sejam
 * comparados diretamente contra o universo total do romaneio.
 */
export function isScopeEligibleForTarget(attemptScope: ComparisonScope | undefined, targetScopeMode: ComparisonScopeMode, targetDeliveryCount: number): boolean {
  if (targetScopeMode === "universe") {
    // Para o universo completo, a tentativa não pode ser um recorte parcial
    if (attemptScope && attemptScope.mode === "reference_subset") {
      return false;
    }
    return true;
  }

  // Para recorte parcial, a tentativa precisa ter sido executada sob recorte com a mesma contagem de entregas
  if (!attemptScope || attemptScope.mode !== "reference_subset") {
    return false;
  }

  return attemptScope.deliveryIds.length === targetDeliveryCount;
}
