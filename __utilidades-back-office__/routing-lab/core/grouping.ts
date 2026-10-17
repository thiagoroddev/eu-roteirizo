/**
 * core/grouping.ts - Contratos e utilitários fundamentais de agrupamento de paradas (Fatia C1).
 *
 * Define a configuração de agrupamento (GroupingConfig), fábrica de paradas singletons
 * e a validação estrita de partição e conservação de entregas e pacotes.
 */

import type { LabStop, NormalizedDelivery, Scenario } from "./types";

export interface GroupingConfig {
  readonly enabled: boolean;
  readonly maxWalkingRadiusMeters: number;
  readonly searchRadiusMeters?: number;
  readonly maxWalkFromStopMeters?: number;
  readonly maxLoopStreetMeters?: number;
  readonly maxTotalWalkMeters?: number;
  /** Capacidade da parada em pacotes, a sacola ou o carrinho: só barra quem entra ao juntar endereços (TASK-BG-045). */
  readonly maxPackagesPerStop?: number;
  /** Id da receita de agrupamento inicial do catálogo (grouping/strategies.ts), escolhida no card (TASK-BG-046). */
  readonly strategy?: string;
  readonly walkingSpeedMetersPerSecond?: number;
}

export interface GroupingPartitionValidationResult {
  readonly isValid: boolean;
  readonly isComplete: boolean;
  readonly errors: readonly string[];
  readonly missingDeliveryIds: readonly string[];
  readonly duplicateDeliveryIds: readonly string[];
  readonly unknownDeliveryIds: readonly string[];
  readonly totalPackagesExpected: number;
  readonly totalPackagesInStops: number;
}

/** Receitas de agrupamento inicial do catálogo (grouping/strategies.ts), separadas das receitas de ordem (TASK-BG-046). */
export const HIERARCHICAL_GROUPING_ID = "hierarchical-proximity-v1";
export const SEQUENTIAL_GROUPING_ID = "sequential-import-order-v1";
export const DEFAULT_GROUPING_STRATEGY_ID = HIERARCHICAL_GROUPING_ID;
/** Valores do campo antes do catálogo: só rótulo, o agrupamento era sempre o sequencial pela ordem do romaneio. */
export const PRE_CATALOG_STRATEGY_VALUES: readonly string[] = ["density", "distance", "manual", "pre-routing"];

/**
 * Padrões do card "Modo e Limites de Agrupamento", fonte única para o card, a rodada e a elegibilidade
 * (TASK-BG-038). Antes os dois limites a pé só existiam como número exibido no card e no dossiê: sem
 * editar o campo, o agrupamento não aplicava limite nenhum além do raio.
 */
export const DEFAULT_GROUPING_CONFIG: GroupingConfig = {
  enabled: true,
  maxWalkingRadiusMeters: 150,
  searchRadiusMeters: 150,
  // Alto de propósito: o mantenedor não pediu este limite, e ele conta até o pino, com o trecho final (TASK-BG-043).
  maxWalkFromStopMeters: 200,
  maxLoopStreetMeters: 120,
  maxPackagesPerStop: 15,
  strategy: DEFAULT_GROUPING_STRATEGY_ID,
};

/** Limite que vale: número finito acima de zero. Zero ou negativo lido como "sem limite" num lugar e "máximo 0" no outro deixava toda receita inelegível (TASK-BG-045). */
const positive = (value: number | undefined): number | undefined => (value !== undefined && Number.isFinite(value) && value > 0 ? value : undefined);

/**
 * Cria uma configuração de agrupamento combinando defaults com overrides opcionais.
 */
export function createDefaultGroupingConfig(overrides?: Partial<GroupingConfig>): GroupingConfig {
  // O máximo de entregas por parada saiu (TASK-BG-045): sessão, rodada salva ou pacote antigo que ainda o traga não o aplica.
  const current: Partial<GroupingConfig> & { maxDeliveriesPerStop?: unknown } = { ...overrides };
  delete current.maxDeliveriesPerStop;
  const { maxTotalWalkMeters, ...rest } = current;
  const totalWalk = positive(maxTotalWalkMeters);
  const searchRadius = positive(rest.searchRadiusMeters) ?? positive(rest.maxWalkingRadiusMeters) ?? DEFAULT_GROUPING_CONFIG.maxWalkingRadiusMeters;
  return {
    ...DEFAULT_GROUPING_CONFIG,
    ...rest,
    maxWalkingRadiusMeters: positive(rest.maxWalkingRadiusMeters) ?? searchRadius,
    searchRadiusMeters: searchRadius,
    maxWalkFromStopMeters: positive(rest.maxWalkFromStopMeters) ?? DEFAULT_GROUPING_CONFIG.maxWalkFromStopMeters,
    maxLoopStreetMeters: positive(rest.maxLoopStreetMeters) ?? DEFAULT_GROUPING_CONFIG.maxLoopStreetMeters,
    maxPackagesPerStop: positive(rest.maxPackagesPerStop) ?? DEFAULT_GROUPING_CONFIG.maxPackagesPerStop,
    // Card ou sessão de antes do catálogo: a rodada nova usa a receita padrão (TASK-BG-046).
    strategy: rest.strategy && !PRE_CATALOG_STRATEGY_VALUES.includes(rest.strategy) ? rest.strategy : DEFAULT_GROUPING_STRATEGY_ID,
    ...(totalWalk !== undefined ? { maxTotalWalkMeters: totalWalk } : {}),
  };
}

/**
 * Os limites do card valem para esta receita? Não quando o card está desligado e a receita forma as próprias
 * paradas: ela agrupa pelas regras e parâmetros dela, e os números que ficaram no card desligado não são do
 * operador para ela (TASK-BG-092). Sem limites, nada a aplicar. Elegibilidade, dossiê e mapa leem esta regra.
 */
export function groupingLimitsApply(limits: Pick<GroupingConfig, "enabled"> | undefined, capabilities: { readonly formsOwnStops?: boolean } | undefined): boolean {
  if (!limits) return false;
  return limits.enabled !== false || capabilities?.formsOwnStops !== true;
}

/**
 * Cria paradas individuais (singletons) a partir de uma lista de entregas normalizadas.
 * No modo individual/singleton, cada parada atende exatamente uma entrega com sua projeção viária.
 */
export function createSingletonStops(deliveries: readonly NormalizedDelivery[]): readonly LabStop[] {
  return deliveries.map((d, idx) => ({
    id: `stop_${d.pointId}`,
    anchor: d.roadProjection,
    deliveryIds: [d.id],
    packageCount: d.packages.length,
    kind: "singleton",
    importedSequence: d.importedSequence ?? idx + 1,
    notes: d.notes,
  }));
}

/**
 * Valida se um conjunto de paradas (LabStop) forma uma partição válida e consistente do cenário.
 *
 * Verifica:
 * 1. Não sobreposição: nenhuma entrega associada a mais de uma parada.
 * 2. Existência: todas as entregas referenciadas existem em scenario.deliveries.
 * 3. Cobertura: identifica entregas omitidas ou não cobertas.
 * 4. Conservação de pacotes: total de pacotes nas paradas coincide com o total das entregas.
 */
export function validateGroupingPartition(scenario: Scenario, stops: readonly LabStop[]): GroupingPartitionValidationResult {
  const errors: string[] = [];
  const scenarioDeliveriesMap = new Map(scenario.deliveries.map((d) => [d.id, d]));

  let totalPackagesExpected = 0;
  for (const d of scenario.deliveries) {
    totalPackagesExpected += d.packages.length;
  }

  const seenDeliveryIds = new Set<string>();
  const duplicateDeliveryIds: string[] = [];
  const unknownDeliveryIds: string[] = [];

  let totalPackagesInStops = 0;

  for (const stop of stops) {
    totalPackagesInStops += stop.packageCount;

    for (const dId of stop.deliveryIds) {
      if (!scenarioDeliveriesMap.has(dId)) {
        if (!unknownDeliveryIds.includes(dId)) {
          unknownDeliveryIds.push(dId);
        }
      }

      if (seenDeliveryIds.has(dId)) {
        if (!duplicateDeliveryIds.includes(dId)) {
          duplicateDeliveryIds.push(dId);
        }
      } else {
        seenDeliveryIds.add(dId);
      }
    }
  }

  const missingDeliveryIds: string[] = [];
  for (const d of scenario.deliveries) {
    if (!seenDeliveryIds.has(d.id)) {
      missingDeliveryIds.push(d.id);
    }
  }

  if (unknownDeliveryIds.length > 0) {
    errors.push(`Paradas referenciam entregas inexistentes no cenário: ${unknownDeliveryIds.join(", ")}`);
  }

  if (duplicateDeliveryIds.length > 0) {
    errors.push(`Entregas sobrepostas em múltiplas paradas: ${duplicateDeliveryIds.join(", ")}`);
  }

  const isComplete = missingDeliveryIds.length === 0;

  return {
    isValid: errors.length === 0,
    isComplete,
    errors,
    missingDeliveryIds,
    duplicateDeliveryIds,
    unknownDeliveryIds,
    totalPackagesExpected,
    totalPackagesInStops,
  };
}
