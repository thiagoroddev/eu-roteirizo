/**
 * grouping/preRouting.ts - Agrupador inicial reutilizável e determinístico de paradas (Fatia D1).
 *
 * Transforma romaneios brutos em partições completas de paradas (LabStop) respeitando:
 * 1. Âncoras reais derivadas de projeções viárias dos membros semente (sem centroides fictícios).
 * 2. Triagem geográfica estrita em relação à âncora (searchRadiusMeters), banindo transitividade indevida.
 * 3. Validação de circuitos pedestres fechados na rede (LocalWalkingProvider) em cada inclusão via cheapest insertion.
 * 4. Verificação de limites físicos (maxWalkFromStopMeters, maxLoopStreetMeters, maxTotalWalkMeters, capacidades).
 * 5. Isolamento obrigatório de entregas fixadas como extremos (fixedDelivery) em singletons dedicados.
 * 6. Conservação exata de todas as entregas e pacotes, com assinatura determinística de partição.
 */

import { haversine } from "../../../src/utils/routing/geo";
import { createDefaultGroupingConfig, createSingletonStops, type GroupingConfig, validateGroupingPartition } from "../core/grouping";
import { sha256 } from "../core/manifest";
import type { LabStop, NormalizedDelivery, Scenario } from "../core/types";
import type { LocalWalkingProvider, WalkingCircuitResult } from "../providers/localWalkingProvider";

export interface PreRoutingGroupingOptions extends Partial<GroupingConfig> {
  readonly budget?: {
    readonly maxOperations?: number;
    readonly signal?: AbortSignal;
  };
}

export interface PreRoutingGroupingResult {
  readonly stops: readonly LabStop[];
  readonly partitionSignature: string;
  readonly config: GroupingConfig;
  readonly exclusionReasons: Readonly<Record<string, readonly string[]>>;
  readonly operationsCount: number;
}

interface WorkingGroup {
  readonly id: string;
  readonly anchor: LabStop["anchor"];
  members: NormalizedDelivery[];
  bestCircuit: WalkingCircuitResult;
}

/**
 * Constrói deterministicamente paradas agrupadas a partir de um cenário e provedor de caminhada.
 */
export function buildPreRoutingGroups(scenario: Scenario, walkingProvider: LocalWalkingProvider, options?: PreRoutingGroupingOptions): PreRoutingGroupingResult {
  const config = createDefaultGroupingConfig(options);
  let operationsCount = 0;
  const exclusionReasons: Record<string, string[]> = {};

  const recordExclusion = (deliveryId: string, reason: string): void => {
    if (!exclusionReasons[deliveryId]) {
      exclusionReasons[deliveryId] = [];
    }
    if (!exclusionReasons[deliveryId].includes(reason)) {
      exclusionReasons[deliveryId].push(reason);
    }
  };

  const checkBudget = (): void => {
    operationsCount++;
    if (options?.budget?.signal?.aborted) {
      throw new Error("Operação de agrupamento cancelada pelo sinal de controle.");
    }
    if (options?.budget?.maxOperations && operationsCount > options.budget.maxOperations) {
      throw new Error(`Orçamento de operações de agrupamento esgotado (${options.budget.maxOperations}).`);
    }
  };

  // Se agrupamento estiver desativado, retorna partição pura de singletons
  if (!config.enabled) {
    const singletonStops = createSingletonStops(scenario.deliveries);
    const signature = sha256(singletonStops.map((s) => `${s.id}:${s.anchor.position.lat},${s.anchor.position.lng}:${s.deliveryIds.join(",")}`).join("|"));
    return {
      stops: singletonStops,
      partitionSignature: signature,
      config,
      exclusionReasons: {},
      operationsCount: 0,
    };
  }

  // 1. Identificar entregas fixadas como extremos (fixedDelivery)
  const fixedDeliveryIds = new Set<string>();
  if (scenario.endpoints.start.kind === "fixedDelivery" && scenario.endpoints.start.deliveryId) {
    fixedDeliveryIds.add(scenario.endpoints.start.deliveryId);
  }
  if (scenario.endpoints.end.kind === "fixedDelivery" && scenario.endpoints.end.deliveryId) {
    fixedDeliveryIds.add(scenario.endpoints.end.deliveryId);
  }

  const fixedDeliveries: NormalizedDelivery[] = [];
  const candidateDeliveries: NormalizedDelivery[] = [];

  for (const delivery of scenario.deliveries) {
    if (fixedDeliveryIds.has(delivery.id)) {
      fixedDeliveries.push(delivery);
    } else {
      candidateDeliveries.push(delivery);
    }
  }

  // Ordenação determinística estável das entregas candidatas
  candidateDeliveries.sort((a, b) => {
    const seqA = a.importedSequence ?? 0;
    const seqB = b.importedSequence ?? 0;
    if (seqA !== seqB) return seqA - seqB;
    return a.id.localeCompare(b.id);
  });

  const workingGroups: WorkingGroup[] = [];
  let groupCounter = 1;

  // 2. Iterar sobre as entregas candidatas e alocar em grupos
  for (const del of candidateDeliveries) {
    checkBudget();

    let bestGroupIndex = -1;
    let bestAddedDistance = Infinity;
    let bestInsertionIndex = -1;
    let bestCircuitForCandidate: WalkingCircuitResult | null = null;

    for (let gIdx = 0; gIdx < workingGroups.length; gIdx++) {
      checkBudget();
      const group = workingGroups[gIdx];

      // 2.1 Triagem geográfica em relação à ÂNCORA (não entre vizinhos encadeados!)
      const searchRadius = config.searchRadiusMeters ?? config.maxWalkingRadiusMeters;
      const distToAnchor = haversine(group.anchor.position, del.coordinate);
      if (distToAnchor > searchRadius) {
        recordExclusion(del.id, `exceeded_search_radius_${group.id}_(${Math.round(distToAnchor)}m > ${searchRadius}m)`);
        continue;
      }

      // 2.2 Limite de entregas por parada
      if (config.maxDeliveriesPerStop && group.members.length + 1 > config.maxDeliveriesPerStop) {
        recordExclusion(del.id, `exceeded_max_deliveries_${group.id}`);
        continue;
      }

      // 2.3 Limite de pacotes por parada
      const currentPackages = group.members.reduce((sum, m) => sum + m.packages.length, 0);
      if (config.maxPackagesPerStop && currentPackages + del.packages.length > config.maxPackagesPerStop) {
        recordExclusion(del.id, `exceeded_max_packages_${group.id}`);
        continue;
      }

      // 2.4 Avaliação de inserção de menor custo (Cheapest Insertion) no circuito fechado
      let localBestInsertionIdx = -1;
      let localBestDistance = Infinity;
      let localBestCircuit: WalkingCircuitResult | null = null;

      for (let insIdx = 0; insIdx <= group.members.length; insIdx++) {
        checkBudget();
        const candidateMemberList = [...group.members.slice(0, insIdx), del, ...group.members.slice(insIdx)];
        const candidateCoords = candidateMemberList.map((m) => m.roadProjection?.position ?? m.coordinate);

        const testCircuit = walkingProvider.findWalkingCircuit(group.anchor.position, candidateCoords);

        if (testCircuit.isConnected && Number.isFinite(testCircuit.distanceMeters)) {
          if (testCircuit.distanceMeters < localBestDistance) {
            localBestDistance = testCircuit.distanceMeters;
            localBestInsertionIdx = insIdx;
            localBestCircuit = testCircuit;
          }
        }
      }

      if (!localBestCircuit || localBestInsertionIdx === -1) {
        recordExclusion(del.id, `circuit_disconnected_${group.id}`);
        continue;
      }

      // 2.5 Limite de distância de circuito na malha (maxLoopStreetMeters)
      if (config.maxLoopStreetMeters && localBestCircuit.distanceMeters > config.maxLoopStreetMeters) {
        recordExclusion(del.id, `exceeded_max_loop_street_${group.id}_(${localBestCircuit.distanceMeters}m > ${config.maxLoopStreetMeters}m)`);
        continue;
      }

      // 2.6 Limite de caminhada total (circuito de rua + acessos pedestres)
      const candidateMemberList = [...group.members.slice(0, localBestInsertionIdx), del, ...group.members.slice(localBestInsertionIdx)];
      const totalAccess = candidateMemberList.reduce((sum, m) => sum + (m.estimatedAccessMeters || 0) * 2, 0);
      const totalWalk = localBestCircuit.distanceMeters + totalAccess;

      if (config.maxTotalWalkMeters && totalWalk > config.maxTotalWalkMeters) {
        recordExclusion(del.id, `exceeded_max_total_walk_${group.id}_(${totalWalk}m > ${config.maxTotalWalkMeters}m)`);
        continue;
      }

      // 2.7 Limite de distância individual a partir da âncora (maxWalkFromStopMeters)
      if (config.maxWalkFromStopMeters) {
        const directToDel = walkingProvider.findWalkingSegment(group.anchor.position, del.roadProjection?.position ?? del.coordinate);
        if (directToDel.distanceMeters > config.maxWalkFromStopMeters) {
          recordExclusion(del.id, `exceeded_max_walk_from_stop_${group.id}`);
          continue;
        }
      }

      const addedDistance = localBestCircuit.distanceMeters - group.bestCircuit.distanceMeters;
      if (addedDistance < bestAddedDistance) {
        bestAddedDistance = addedDistance;
        bestGroupIndex = gIdx;
        bestInsertionIndex = localBestInsertionIdx;
        bestCircuitForCandidate = localBestCircuit;
      }
    }

    // 2.8 Inserir no melhor grupo ou criar um novo grupo
    if (bestGroupIndex >= 0 && bestCircuitForCandidate) {
      const targetGroup = workingGroups[bestGroupIndex];
      targetGroup.members.splice(bestInsertionIndex, 0, del);
      targetGroup.bestCircuit = bestCircuitForCandidate;
    } else {
      const initialCoord = del.roadProjection?.position ?? del.coordinate;
      const initialCircuit = walkingProvider.findWalkingCircuit(del.roadProjection.position, [initialCoord]);
      workingGroups.push({
        id: `stop_g${groupCounter++}`,
        anchor: del.roadProjection,
        members: [del],
        bestCircuit: initialCircuit,
      });
    }
  }

  // 3. Montar as paradas LabStop resultantes
  const allStops: LabStop[] = [];

  // Paradas de extremos fixados (singletons dedicados)
  for (const fixed of fixedDeliveries) {
    allStops.push({
      id: `stop_${fixed.pointId}`,
      anchor: fixed.roadProjection,
      deliveryIds: [fixed.id],
      packageCount: fixed.packages.length,
      kind: "singleton",
      importedSequence: fixed.importedSequence,
      notes: fixed.notes,
    });
  }

  // Paradas agrupadas construídas
  for (const wg of workingGroups) {
    const isSingleton = wg.members.length === 1;
    const stopId = isSingleton ? `stop_${wg.members[0].pointId}` : wg.id;
    const pkgCount = wg.members.reduce((sum, m) => sum + m.packages.length, 0);

    allStops.push({
      id: stopId,
      anchor: wg.anchor,
      deliveryIds: wg.members.map((m) => m.id),
      packageCount: pkgCount,
      kind: isSingleton ? "singleton" : "grouped",
      importedSequence: wg.members[0].importedSequence,
      notes: isSingleton ? wg.members[0].notes : undefined,
    });
  }

  // 4. Validar formalmente a conservação de entregas e pacotes
  const validation = validateGroupingPartition(scenario, allStops);
  if (!validation.isValid || !validation.isComplete) {
    throw new Error(`Partição de agrupamento inválida ou incompleta: ${validation.errors.join("; ")}. Faltando: ${validation.missingDeliveryIds.join(", ")}`);
  }

  // 5. Assinatura determinística da partição
  const serialized = allStops.map((s) => `${s.id}:${s.anchor.position.lat},${s.anchor.position.lng}:${s.deliveryIds.join(",")}`).join("|");
  const partitionSignature = sha256(serialized);

  return {
    stops: allStops,
    partitionSignature,
    config,
    exclusionReasons,
    operationsCount,
  };
}
