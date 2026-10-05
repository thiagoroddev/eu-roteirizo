/**
 * grouping/strategies.ts - Catálogo de receitas de agrupamento inicial (TASK-BG-046).
 *
 * O agrupamento inicial (cluster-first) é escolhido no card, sem relação com as receitas de ordem de
 * visita. Runner, card e dossiê só conhecem este catálogo: uma forma nova de agrupar entra registrando-se
 * aqui e reusando grouping/constraints.ts.
 */

import type { Scenario } from "../core/types";
import { DEFAULT_GROUPING_STRATEGY_ID, HIERARCHICAL_GROUPING_ID, PRE_CATALOG_STRATEGY_VALUES, SEQUENTIAL_GROUPING_ID, createDefaultGroupingConfig, type GroupingConfig } from "../core/grouping";
import type { WalkingRoutingProvider } from "../providers/localWalkingProvider";
import type { PreRoutingGroupingOptions, PreRoutingGroupingResult } from "./constraints";
import { buildHierarchicalGroups, buildHierarchicalGroupsAsync } from "./hierarchical";
import { buildSequentialGroups, buildSequentialGroupsAsync } from "./sequential";

export { DEFAULT_GROUPING_STRATEGY_ID, HIERARCHICAL_GROUPING_ID, SEQUENTIAL_GROUPING_ID };

export interface GroupingStrategy {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  build(scenario: Scenario, walkingProvider: WalkingRoutingProvider, options?: PreRoutingGroupingOptions): PreRoutingGroupingResult;
  buildAsync(scenario: Scenario, walkingProvider: WalkingRoutingProvider, options?: PreRoutingGroupingOptions): Promise<PreRoutingGroupingResult>;
}

export const GROUPING_STRATEGIES: readonly GroupingStrategy[] = [
  {
    id: HIERARCHICAL_GROUPING_ID,
    name: "Hierárquico por proximidade",
    description:
      "Cada endereço começa sozinho e junta primeiro os grupos que menos aumentam a caminhada (rede + trecho final), enquanto os limites do card deixam. Âncora no ponto em frente ao endereço que minimiza o circuito. Não depende da ordem do romaneio.",
    build: (scenario, walkingProvider, options) => buildHierarchicalGroups(scenario, walkingProvider, options),
    buildAsync: (scenario, walkingProvider, options) => buildHierarchicalGroupsAsync(scenario, walkingProvider, options),
  },
  {
    id: SEQUENTIAL_GROUPING_ID,
    name: "Sequencial pela ordem do romaneio (legado)",
    description:
      "O agrupamento de antes do catálogo, para comparação: percorre as entregas na ordem da planilha; cada uma entra no grupo existente mais barato ou abre um grupo com a âncora em frente a ela, sem realocar depois. Muda com a ordem do romaneio.",
    build: (scenario, walkingProvider, options) => buildSequentialGroups(scenario, walkingProvider, options),
    buildAsync: (scenario, walkingProvider, options) => buildSequentialGroupsAsync(scenario, walkingProvider, options),
  },
];

/** Receita pelo id; id desconhecido usa a receita padrão. */
export const getGroupingStrategy = (id: string | undefined): GroupingStrategy =>
  GROUPING_STRATEGIES.find((s) => s.id === id) ?? GROUPING_STRATEGIES.find((s) => s.id === DEFAULT_GROUPING_STRATEGY_ID)!;

/** Configuração que a rodada aplica, com o id da receita que de fato agrupa. */
export const resolveGroupingConfig = (config?: Partial<GroupingConfig>): GroupingConfig => {
  const normalized = createDefaultGroupingConfig(config);
  return { ...normalized, strategy: getGroupingStrategy(normalized.strategy).id };
};

/** Nome da receita para o dossiê; rodada salva antes do catálogo foi agrupada pelo sequencial. */
export const describeGroupingStrategy = (raw: string | undefined): string =>
  raw === undefined || PRE_CATALOG_STRATEGY_VALUES.includes(raw) ? `${getGroupingStrategy(SEQUENTIAL_GROUPING_ID).name} (rodada anterior ao catálogo)` : getGroupingStrategy(raw).name;
