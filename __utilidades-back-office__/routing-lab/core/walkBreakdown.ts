import type { CanonicalRouteMetrics, LabStop, NormalizedDelivery, OperationalAssumptions, StopMetrics, WalkLegBreakdown } from "./types";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "./types";
import type { AnchorWalkEvidence, ConstraintEvidence, LabRunAttempt } from "./manifest";
import type { WalkingRoutingProvider } from "../providers/localWalkingProvider";
import { walkTarget } from "./vehicleAnchor";

/**
 * Fonte única da caminhada exibida (TASK-BG-043). A rede vai até o ponto em frente a cada endereço; dali ao
 * pino é o trecho final, em linha reta, somado como acesso. Mapa, card de inspeção e dossiê leem estes valores
 * em vez de recalcular, para que mostrem o que a conta usou.
 */

type AccessPolicy = Pick<OperationalAssumptions, "accessPolicy">;

/** Trecho final que entra na conta: ida e volta, ou só a ida, conforme a política de acesso. */
export const countedFinalLegMeters = (delivery: Pick<NormalizedDelivery, "estimatedAccessMeters">, assumptions: AccessPolicy): number =>
  (delivery.estimatedAccessMeters || 0) * (assumptions.accessPolicy === "one_way" ? 1 : 2);

/**
 * Detalha o circuito âncora -> endereço 1 -> ... -> âncora trecho a trecho. Cada trecho é a rede mais o trecho
 * final de saída (pino de origem -> rua) e o de chegada (rua -> pino de destino). Ida e volta: cada endereço
 * entra na chegada e na saída; só ida: só na chegada. Assim os trechos somam a caminhada da parada.
 */
export function buildStopWalkLegs(
  networkMeters: readonly number[],
  members: readonly Pick<NormalizedDelivery, "estimatedAccessMeters">[],
  assumptions: Pick<OperationalAssumptions, "accessPolicy" | "walkingSpeedMps">
): WalkLegBreakdown[] {
  if (networkMeters.length !== members.length + 1) return [];
  const roundTrip = assumptions.accessPolicy !== "one_way";
  return networkMeters.map((network, index) => {
    const finalLegFromMeters = roundTrip && index > 0 ? members[index - 1].estimatedAccessMeters || 0 : 0;
    const finalLegToMeters = index < members.length ? members[index].estimatedAccessMeters || 0 : 0;
    const totalMeters = network + finalLegFromMeters + finalLegToMeters;
    return { networkMeters: network, finalLegFromMeters, finalLegToMeters, totalMeters, totalSeconds: assumptions.walkingSpeedMps > 0 ? totalMeters / assumptions.walkingSpeedMps : Infinity };
  });
}

export interface WalkTotals {
  readonly networkMeters: number;
  readonly finalLegMeters: number;
  readonly totalMeters: number;
  readonly walkingSeconds: number;
}

/** Caminhada da parada como a conta usa: rede + trecho final, e o tempo a pé. */
export const stopWalkTotals = (metric: Pick<StopMetrics, "walkStreetMeters" | "estimatedAccessMeters" | "totalWalkMeters" | "walkingSeconds">): WalkTotals => ({
  networkMeters: metric.walkStreetMeters,
  finalLegMeters: metric.estimatedAccessMeters,
  totalMeters: metric.totalWalkMeters,
  walkingSeconds: metric.walkingSeconds,
});

/** Caminhada da tentativa como a conta usa: rede + trecho final. */
export const routeWalkMeters = (metrics: Pick<CanonicalRouteMetrics, "walkStreetMeters" | "estimatedAccessMeters"> | undefined): number | undefined =>
  metrics ? metrics.walkStreetMeters + metrics.estimatedAccessMeters : undefined;

/**
 * Caminhada da âncora até cada endereço da parada (TASK-BG-068, extraída do runner na TASK-BG-070): pela rede até
 * o ponto em frente ao endereço, mais o trecho final até o pino. É o que o limite "Distância máxima a pé da
 * parada" confere; receitas e referência humana medem pela mesma função. `beforeEach` roda antes de cada
 * endereço (o runner consome orçamento ali).
 */
export function measureAnchorWalk(
  stop: Pick<LabStop, "id" | "anchor" | "deliveryIds">,
  deliveriesById: ReadonlyMap<string, NormalizedDelivery>,
  walkingProvider: Pick<WalkingRoutingProvider, "findWalkingSegment">,
  walkingSpeedMps: number,
  beforeEach?: () => void
): ConstraintEvidence {
  let maxWalkFromAnchorMeters = 0;
  let networkProven = true;
  const addresses: AnchorWalkEvidence[] = [];
  for (const id of stop.deliveryIds) {
    beforeEach?.();
    const delivery = deliveriesById.get(id);
    if (!delivery) {
      networkProven = false;
      continue;
    }
    const segment = walkingProvider.findWalkingSegment(stop.anchor.position, walkTarget(delivery));
    const finalLegMeters = delivery.estimatedAccessMeters ?? 0;
    const totalMeters = segment.distanceMeters + finalLegMeters;
    const addressProven = segment.isConnected && segment.evidence.isNetworkProven;
    maxWalkFromAnchorMeters = Math.max(maxWalkFromAnchorMeters, totalMeters);
    networkProven = networkProven && addressProven;
    addresses.push({
      deliveryId: delivery.id,
      label: delivery.notes || delivery.pointId || delivery.id,
      networkMeters: segment.distanceMeters,
      finalLegMeters,
      totalMeters,
      // Tempo como a conta da parada calcula (distância / velocidade a pé, evaluateGrouped): popup, dossiê e painel batem.
      walkingSeconds: totalMeters / (walkingSpeedMps || DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps),
      networkProven: addressProven,
    });
  }
  return { stopId: stop.id, maxWalkFromAnchorMeters, networkProven, addresses };
}

/** A caminhada âncora -> endereço que a tentativa gravou, quando gravou (rodadas anteriores à TASK-BG-068 não têm). */
export function anchorWalkFor(attempt: Pick<LabRunAttempt, "constraintEvidence"> | null | undefined, deliveryId: string): AnchorWalkEvidence | undefined {
  for (const evidence of attempt?.constraintEvidence ?? []) {
    const found = evidence.addresses?.find((address) => address.deliveryId === deliveryId);
    if (found) return found;
  }
  return undefined;
}

/** A evidência da parada, quando tem a medida por endereço. */
export function anchorEvidenceFor(attempt: Pick<LabRunAttempt, "constraintEvidence"> | null | undefined, stopId: string): ConstraintEvidence | undefined {
  return attempt?.constraintEvidence?.find((evidence) => evidence.stopId === stopId && (evidence.addresses?.length ?? 0) > 0);
}
