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
import type { LabStop, NormalizedDelivery, OperationalAssumptions, Scenario } from "../core/types";
import type { WalkingCircuitResult, WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { walkTarget } from "../core/vehicleAnchor";
import { countedFinalLegMeters } from "../core/walkBreakdown";
import { BudgetController, BudgetExhaustedError, ExecutionCancelledError, yieldToEventLoop } from "../core/budget";

export interface PreRoutingGroupingOptions extends Partial<GroupingConfig> {
  readonly chunkSize?: number;
  /** Política de acesso da rodada: o trecho final entra ida e volta ou só ida no limite de circuito (TASK-BG-043). */
  readonly accessPolicy?: OperationalAssumptions["accessPolicy"];
  readonly budget?: {
    readonly maxOperations?: number;
    readonly signal?: AbortSignal;
    readonly controller?: BudgetController;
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
 * Maior distância a pé da âncora do grupo até cada endereço (membros atuais e candidato): pela rede até o
 * ponto em frente ao endereço, mais o trecho final até o pino (TASK-BG-038, TASK-BG-043). Conta o
 * primeiro membro também: se ele já passa do limite, a parada não pode crescer sem violá-lo.
 */
/** Caminhada do circuito como a conta usa: rede + trecho final de cada endereço pela política de acesso (TASK-BG-043). */
const circuitWalkMeters = (networkMeters: number, members: readonly NormalizedDelivery[], options?: PreRoutingGroupingOptions): number =>
  networkMeters + members.reduce((sum, member) => sum + countedFinalLegMeters(member, { accessPolicy: options?.accessPolicy ?? "round_trip" }), 0);

function createWalkFromAnchor(walkingProvider: WalkingRoutingProvider): (group: WorkingGroup, candidate: NormalizedDelivery) => number {
  const cache = new Map<string, number>();
  const walk = (group: WorkingGroup, delivery: NormalizedDelivery): number => {
    const key = `${group.id}|${delivery.id}`;
    let meters = cache.get(key);
    if (meters === undefined) {
      const segment = walkingProvider.findWalkingSegment(group.anchor.position, walkTarget(delivery));
      meters = segment.isConnected && Number.isFinite(segment.distanceMeters) ? segment.distanceMeters + (delivery.estimatedAccessMeters ?? 0) : Infinity;
      cache.set(key, meters);
    }
    return meters;
  };
  return (group, candidate) => Math.max(...[...group.members, candidate].map((delivery) => walk(group, delivery)));
}

/**
 * Constrói deterministicamente paradas agrupadas a partir de um cenário e provedor de caminhada.
 */
export function buildPreRoutingGroups(scenario: Scenario, walkingProvider: WalkingRoutingProvider, options?: PreRoutingGroupingOptions): PreRoutingGroupingResult {
  const config = createDefaultGroupingConfig(options);
  const walkFromAnchor = createWalkFromAnchor(walkingProvider);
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
    if (options?.budget?.controller) {
      options.budget.controller.setPhase("grouping");
      options.budget.controller.checkCancelled();
      options.budget.controller.consumeOperations(1);
    }
    if (options?.budget?.signal?.aborted) {
      throw new ExecutionCancelledError(typeof options.budget.signal.reason === "string" ? options.budget.signal.reason : "Operação de agrupamento cancelada pelo sinal de controle.", "grouping");
    }
    if (options?.budget?.maxOperations && operationsCount > options.budget.maxOperations) {
      throw new BudgetExhaustedError("maxOperations", `Orçamento de operações de agrupamento esgotado (${options.budget.maxOperations}).`, "grouping");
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

      // 2.2-2.3 Capacidade da parada em pacotes (sacola ou carrinho): o candidato só entra se a soma couber (TASK-BG-045)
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
        const candidateCoords = candidateMemberList.map(walkTarget);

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

      // 2.5 Limite de circuito a pé (maxLoopStreetMeters): rede + trecho final, a caminhada que a parada vai ter
      const candidateMemberList = [...group.members.slice(0, localBestInsertionIdx), del, ...group.members.slice(localBestInsertionIdx)];
      const loopWalk = circuitWalkMeters(localBestCircuit.distanceMeters, candidateMemberList, options);
      if (config.maxLoopStreetMeters && loopWalk > config.maxLoopStreetMeters) {
        recordExclusion(del.id, `exceeded_max_loop_street_${group.id}_(${Math.round(loopWalk)}m > ${config.maxLoopStreetMeters}m)`);
        continue;
      }

      // 2.6 Limite de caminhada total (circuito de rua + acessos pedestres)
      const totalAccess = candidateMemberList.reduce((sum, m) => sum + (m.estimatedAccessMeters || 0) * 2, 0);
      const totalWalk = localBestCircuit.distanceMeters + totalAccess;

      if (config.maxTotalWalkMeters && totalWalk > config.maxTotalWalkMeters) {
        recordExclusion(del.id, `exceeded_max_total_walk_${group.id}_(${totalWalk}m > ${config.maxTotalWalkMeters}m)`);
        continue;
      }

      // 2.7 Limite de distância a pé a partir da âncora (maxWalkFromStopMeters), pela rede
      if (config.maxWalkFromStopMeters) {
        const maxWalk = walkFromAnchor(group, del);
        if (maxWalk > config.maxWalkFromStopMeters) {
          recordExclusion(del.id, `exceeded_max_walk_from_stop_${group.id}_(${Math.round(maxWalk)}m > ${config.maxWalkFromStopMeters}m)`);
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
      const initialCircuit = walkingProvider.findWalkingCircuit(del.roadProjection.position, [walkTarget(del)]);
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

/**
 * Constrói deterministicamente paradas agrupadas de forma assíncrona,
 * cedendo periodicamente ao event loop a cada chunkSize entregas candidatas.
 */
export async function buildPreRoutingGroupsAsync(scenario: Scenario, walkingProvider: WalkingRoutingProvider, options?: PreRoutingGroupingOptions, chunkSize = 5): Promise<PreRoutingGroupingResult> {
  const config = createDefaultGroupingConfig(options);
  const walkFromAnchor = createWalkFromAnchor(walkingProvider);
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
    if (options?.budget?.controller) {
      options.budget.controller.setPhase("grouping");
      options.budget.controller.checkCancelled();
      options.budget.controller.consumeOperations(1);
    }
    if (options?.budget?.signal?.aborted) {
      throw new ExecutionCancelledError(typeof options.budget.signal.reason === "string" ? options.budget.signal.reason : "Operação de agrupamento cancelada pelo sinal de controle.", "grouping");
    }
    if (options?.budget?.maxOperations && operationsCount > options.budget.maxOperations) {
      throw new BudgetExhaustedError("maxOperations", `Orçamento de operações de agrupamento esgotado (${options.budget.maxOperations}).`, "grouping");
    }
  };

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

  candidateDeliveries.sort((a, b) => {
    const seqA = a.importedSequence ?? 0;
    const seqB = b.importedSequence ?? 0;
    if (seqA !== seqB) return seqA - seqB;
    return a.id.localeCompare(b.id);
  });

  const workingGroups: WorkingGroup[] = [];
  let groupCounter = 1;
  let processedCandidates = 0;
  const effectiveChunkSize = options?.chunkSize ?? chunkSize ?? 5;

  for (const del of candidateDeliveries) {
    processedCandidates++;
    if (processedCandidates % effectiveChunkSize === 0) {
      await yieldToEventLoop();
    }

    checkBudget();

    let bestGroupIndex = -1;
    let bestAddedDistance = Infinity;
    let bestInsertionIndex = -1;
    let bestCircuitForCandidate: WalkingCircuitResult | null = null;

    for (let gIdx = 0; gIdx < workingGroups.length; gIdx++) {
      checkBudget();
      const group = workingGroups[gIdx];

      const searchRadius = config.searchRadiusMeters ?? config.maxWalkingRadiusMeters;
      const distToAnchor = haversine(group.anchor.position, del.coordinate);
      if (distToAnchor > searchRadius) {
        recordExclusion(del.id, `exceeded_search_radius_${group.id}_(${Math.round(distToAnchor)}m > ${searchRadius}m)`);
        continue;
      }

      const currentPackages = group.members.reduce((sum, m) => sum + m.packages.length, 0);
      if (config.maxPackagesPerStop && currentPackages + del.packages.length > config.maxPackagesPerStop) {
        recordExclusion(del.id, `exceeded_max_packages_${group.id}`);
        continue;
      }

      if (config.maxWalkFromStopMeters) {
        const maxWalk = walkFromAnchor(group, del);
        if (maxWalk > config.maxWalkFromStopMeters) {
          recordExclusion(del.id, `exceeded_max_walk_from_stop_${group.id}_(${Math.round(maxWalk)}m > ${config.maxWalkFromStopMeters}m)`);
          continue;
        }
      }

      const memberCoords = group.members.map(walkTarget);
      for (let insIdx = 0; insIdx <= memberCoords.length; insIdx++) {
        checkBudget();
        const candidateWaypoints = [...memberCoords.slice(0, insIdx), walkTarget(del), ...memberCoords.slice(insIdx)];
        const circuitResult = walkingProvider.findWalkingCircuit(group.anchor.position, candidateWaypoints);

        if (!circuitResult.isConnected) {
          recordExclusion(del.id, `walking_circuit_unreachable_${group.id}`);
          continue;
        }

        const loopWalk = circuitWalkMeters(circuitResult.distanceMeters, [...group.members, del], options);
        if (config.maxLoopStreetMeters && loopWalk > config.maxLoopStreetMeters) {
          recordExclusion(del.id, `exceeded_max_loop_street_${group.id}_(${Math.round(loopWalk)}m > ${config.maxLoopStreetMeters}m)`);
          continue;
        }

        const addedDist = circuitResult.distanceMeters - group.bestCircuit.distanceMeters;
        if (addedDist < bestAddedDistance) {
          bestAddedDistance = addedDist;
          bestGroupIndex = gIdx;
          bestInsertionIndex = insIdx;
          bestCircuitForCandidate = circuitResult;
        }
      }
    }

    if (bestGroupIndex !== -1 && bestCircuitForCandidate) {
      const targetGroup = workingGroups[bestGroupIndex];
      targetGroup.members.splice(bestInsertionIndex, 0, del);
      targetGroup.bestCircuit = bestCircuitForCandidate;
    } else {
      const anchorPos = del.roadProjection?.position ?? del.coordinate;
      const initialCircuit = walkingProvider.findWalkingCircuit(anchorPos, [walkTarget(del)]);
      workingGroups.push({
        id: `stop_g${groupCounter++}`,
        anchor: {
          position: anchorPos,
          streetName: del.roadProjection?.streetName,
        },
        members: [del],
        bestCircuit: initialCircuit,
      });
    }
  }

  const allStops: LabStop[] = [];

  for (const fixed of fixedDeliveries) {
    allStops.push({
      id: `stop_${fixed.pointId}`,
      anchor: {
        position: fixed.roadProjection?.position ?? fixed.coordinate,
        streetName: fixed.roadProjection?.streetName,
      },
      deliveryIds: [fixed.id],
      packageCount: fixed.packages.length,
      kind: "singleton",
      importedSequence: fixed.importedSequence,
      notes: fixed.notes,
    });
  }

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

  const validation = validateGroupingPartition(scenario, allStops);
  if (!validation.isValid || !validation.isComplete) {
    throw new Error(`Partição de agrupamento inválida ou incompleta: ${validation.errors.join("; ")}. Faltando: ${validation.missingDeliveryIds.join(", ")}`);
  }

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
