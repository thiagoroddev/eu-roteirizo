import type { CanonicalRouteMetrics, NormalizedDelivery, OperationalAssumptions, StopMetrics, WalkLegBreakdown } from "./types";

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
