/**
 * grouping/preRouting.ts - Porta de entrada do agrupamento inicial (Fatia D1, TASK-BG-046).
 *
 * Despacha para a receita de agrupamento escolhida no card (grouping/strategies.ts). As receitas
 * respeitam os limites do card, isolam entregas fixadas como extremos e conservam entregas e pacotes
 * (grouping/constraints.ts).
 */

import type { Scenario } from "../core/types";
import type { WalkingRoutingProvider } from "../providers/localWalkingProvider";
import type { PreRoutingGroupingOptions, PreRoutingGroupingResult } from "./constraints";
import { resolveGroupingConfig, getGroupingStrategy } from "./strategies";

export type { PreRoutingGroupingOptions, PreRoutingGroupingResult };

const withStrategy = (result: PreRoutingGroupingResult, options?: PreRoutingGroupingOptions): PreRoutingGroupingResult => ({
  ...result,
  config: { ...result.config, strategy: resolveGroupingConfig(options).strategy },
});

/** Agrupa pela receita escolhida (padrão: hierárquico por proximidade). */
export function buildPreRoutingGroups(scenario: Scenario, walkingProvider: WalkingRoutingProvider, options?: PreRoutingGroupingOptions): PreRoutingGroupingResult {
  return withStrategy(getGroupingStrategy(resolveGroupingConfig(options).strategy).build(scenario, walkingProvider, options), options);
}

/** Igual a buildPreRoutingGroups, cedendo o laço e conferindo orçamento e cancelamento. */
export async function buildPreRoutingGroupsAsync(scenario: Scenario, walkingProvider: WalkingRoutingProvider, options?: PreRoutingGroupingOptions): Promise<PreRoutingGroupingResult> {
  return withStrategy(await getGroupingStrategy(resolveGroupingConfig(options).strategy).buildAsync(scenario, walkingProvider, options), options);
}
