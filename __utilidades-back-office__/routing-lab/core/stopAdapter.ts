/**
 * core/stopAdapter.ts - Adaptador Canônico de Paradas e Sequenciamento (Fatia C3 / TASK-RF-074).
 *
 * Transforma uma partição de paradas completas (LabStop) em nós para sequenciadores veiculares,
 * preservando identidades de membros, acessos pedestres e circuitos fechados, e recompõe
 * a solução para avaliação rigorosa pela régua física unificada de C2.
 */

import type { RoadRoutingProvider } from "../providers/localRoadProvider";
import type { WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { evaluateGroupedSolution, type GroupedEvaluationOptions, type GroupedEvaluationResult } from "./evaluateGrouped";
import type { LabStop, LabStopKind, NormalizedDelivery, PathEndpoint, Scenario } from "./types";

export interface StopAdapterNode {
  readonly stopId: string;
  readonly anchor: PathEndpoint;
  readonly deliveryIds: readonly string[];
  readonly packageCount: number;
  readonly kind: LabStopKind;
}

export interface StopSequenceAdapter {
  readonly stops: readonly LabStop[];
  readonly nodes: readonly StopAdapterNode[];
  readonly deliveryToStopMap: ReadonlyMap<string, string>;
  readonly stopToDeliveriesMap: ReadonlyMap<string, readonly NormalizedDelivery[]>;
  readonly totalDeliveriesCovered: number;
  readonly totalPackagesCovered: number;
}

export interface PrepareAdapterOptions {
  /** Se verdadeiro, ignora se o cenário não cobrir todas as entregas (ex: recortes/parciais). */
  readonly allowPartialCoverage?: boolean;
  /**
   * Mantém a âncora que a receita escolheu também nas paradas de um endereço só. Para receitas que formam as
   * próprias paradas (TASK-BG-082): a âncora movida para a rua que a rota já percorre é a decisão dela.
   */
  readonly preserveSingletonAnchors?: boolean;
}

/**
 * Prepara o adaptador canônico a partir de uma coleção de paradas e do cenário.
 *
 * Garante que:
 * 1. Cada entrega do escopo é coberta exatamente uma vez (sem perdas ou duplicações).
 * 2. Paradas unitárias (singletons) preservam seu acesso pedestre próprio (`estimatedAccessMeters`)
 *    e usam sua própria projeção viária como âncora, sem herdar âncoras de grupos humanos.
 * 3. Paradas agrupadas expõem suas âncoras veiculares e conservam todos os seus membros e pacotes.
 */
export function prepareStopSequenceAdapter(stops: readonly LabStop[], scenario: Scenario, options?: PrepareAdapterOptions): StopSequenceAdapter {
  const deliveryMap = new Map<string, NormalizedDelivery>();
  for (const d of scenario.deliveries) {
    deliveryMap.set(d.id, d);
  }

  const deliveryToStopMap = new Map<string, string>();
  const stopToDeliveriesMap = new Map<string, NormalizedDelivery[]>();
  let totalPackagesCovered = 0;

  const sanitizedStops: LabStop[] = [];

  for (const stop of stops) {
    const stopDeliveries: NormalizedDelivery[] = [];

    for (const dId of stop.deliveryIds) {
      const delivery = deliveryMap.get(dId);
      if (!delivery) {
        throw new Error(`Entrega "${dId}" da parada "${stop.id}" não existe no cenário.`);
      }
      if (deliveryToStopMap.has(dId)) {
        throw new Error(`Entrega "${dId}" está duplicada nas paradas: já atribuída a "${deliveryToStopMap.get(dId)}".`);
      }
      deliveryToStopMap.set(dId, stop.id);
      stopDeliveries.push(delivery);
      totalPackagesCovered += (delivery.packages ?? []).length;
    }

    stopToDeliveriesMap.set(stop.id, stopDeliveries);

    // Validação de singleton: não herda âncora de grupo e usa a sua projeção viária própria
    if (stop.kind === "singleton" || stop.deliveryIds.length === 1) {
      const singleDelivery = stopDeliveries[0];
      const singletonAnchor = options?.preserveSingletonAnchors ? stop.anchor : (singleDelivery.roadProjection ?? stop.anchor);
      sanitizedStops.push({
        ...stop,
        kind: "singleton",
        anchor: singletonAnchor,
        packageCount: (singleDelivery.packages ?? []).length,
      });
    } else {
      sanitizedStops.push(stop);
    }
  }

  // Verifica cobertura total se não for explicitamente permitido parcial
  if (!options?.allowPartialCoverage) {
    for (const d of scenario.deliveries) {
      if (!deliveryToStopMap.has(d.id)) {
        throw new Error(`Entrega "${d.id}" não foi coberta em nenhuma parada da partição.`);
      }
    }
  }

  const nodes: StopAdapterNode[] = sanitizedStops.map((s) => ({
    stopId: s.id,
    anchor: s.anchor,
    deliveryIds: s.deliveryIds,
    packageCount: s.packageCount,
    kind: s.kind,
  }));

  return {
    stops: sanitizedStops,
    nodes,
    deliveryToStopMap,
    stopToDeliveriesMap,
    totalDeliveriesCovered: deliveryToStopMap.size,
    totalPackagesCovered,
  };
}

/**
 * Recompõe a solução agrupada a partir da ordem das paradas gerada pelo sequenciador
 * e a submete à avaliação física unificada de C2 (evaluateGroupedSolution).
 */
export function reconstructGroupedSolution(
  stopSequence: readonly string[],
  adapter: StopSequenceAdapter,
  scenario: Scenario,
  roadProvider: RoadRoutingProvider,
  walkingProvider: WalkingRoutingProvider,
  options?: GroupedEvaluationOptions
): GroupedEvaluationResult {
  const stopMap = new Map<string, LabStop>(adapter.stops.map((s) => [s.id, s]));

  // Validação: todas as paradas do adaptador devem aparecer exatamente uma vez
  if (stopSequence.length !== adapter.stops.length) {
    throw new Error(`Sequência de paradas inválida: esperava ${adapter.stops.length} paradas, recebeu ${stopSequence.length}.`);
  }

  const seen = new Set<string>();
  const orderedStops: LabStop[] = [];

  for (const sId of stopSequence) {
    const s = stopMap.get(sId);
    if (!s) {
      throw new Error(`Parada "${sId}" na sequência não pertence ao adaptador.`);
    }
    if (seen.has(sId)) {
      throw new Error(`Parada "${sId}" duplicada na sequência.`);
    }
    seen.add(sId);
    orderedStops.push(s);
  }

  // Avalia através do serviço canônico de C2
  return evaluateGroupedSolution(scenario, orderedStops, roadProvider, walkingProvider, options);
}

/**
 * Prova formal de invariância do custo pedestre sob partição fixa de paradas.
 *
 * Retorna true se e somente se:
 * 1. A partição de entregas para paradas permanece rigorosamente a mesma;
 * 2. As coordenadas de âncora de cada parada permanecem exatamente iguais.
 *
 * Qualquer alteração de âncora ou conjunto de membros invalida a reutilização (retorna false).
 */
export function isPedestrianCostInvariant(adapter: StopSequenceAdapter, candidateStops: readonly LabStop[]): boolean {
  if (adapter.stops.length !== candidateStops.length) {
    return false;
  }

  const stopMap = new Map<string, LabStop>();
  for (const s of adapter.stops) {
    stopMap.set(s.id, s);
  }

  for (const candidate of candidateStops) {
    const original = stopMap.get(candidate.id);
    if (!original) {
      return false;
    }

    // 1. Verifica coordenadas da âncora (qualquer deslocamento invalida o custo do circuito)
    const posA = original.anchor.position;
    const posB = candidate.anchor.position;
    if (posA.lat !== posB.lat || posA.lng !== posB.lng) {
      return false;
    }

    // 2. Verifica membros e ordem interna
    if (original.deliveryIds.length !== candidate.deliveryIds.length) {
      return false;
    }
    for (let i = 0; i < original.deliveryIds.length; i++) {
      if (original.deliveryIds[i] !== candidate.deliveryIds[i]) {
        return false;
      }
    }
  }

  return true;
}
