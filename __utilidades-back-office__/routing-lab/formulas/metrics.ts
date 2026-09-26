/**
 * formulas/metrics.ts - Catálogo técnico e extensível de descritores de métricas.
 *
 * Registra formalmente todas as métricas canônicas e suportadas pelo routing-lab:
 * - Unidade de medida (metros, segundos, contagem, pontos).
 * - Classificação entre componentes elementares e grandezas agregadas.
 * - Detecção de sobreposição dimensional para impedir dupla contagem oculta.
 * - Capacidade de registro dinâmico em código de métricas customizadas para experimentos sintéticos.
 */

import type { MetricField } from "./definition";

export type MetricUnit = "meters" | "seconds" | "count" | "points";

export type MetricKind = "component" | "aggregate";

export type MetricScope = "solution" | "stop" | "step";

export interface MetricDescriptor {
  readonly id: MetricField | string;
  readonly name: string;
  readonly description: string;
  readonly unit: MetricUnit;
  readonly kind: MetricKind;
  readonly scope: MetricScope;
  /** IDs de componentes que compõem este agregado (quando kind === "aggregate"). */
  readonly aggregatedFrom?: readonly string[];
  /** ID do agregado principal ao qual este componente pertence (quando kind === "component"). */
  readonly partOfAggregate?: string;
}

const CANONICAL_METRICS: readonly MetricDescriptor[] = Object.freeze([
  {
    id: "vehicleDistanceMeters",
    name: "Distância Veicular",
    description: "Metros percorridos pelo veículo sobre as vias da malha viária.",
    unit: "meters",
    kind: "component",
    scope: "solution",
  },
  {
    id: "vehicleTravelSeconds",
    name: "Tempo de Condução Veicular",
    description: "Tempo em trânsito/deslocamento veicular entre paradas.",
    unit: "seconds",
    kind: "component",
    scope: "solution",
    partOfAggregate: "totalModeledTimeSeconds",
  },
  {
    id: "walkStreetMeters",
    name: "Caminhada na Rede",
    description: "Metros a pé percorridos pelo entregador sobre a malha de pedestres no circuito de paradas agrupadas.",
    unit: "meters",
    kind: "component",
    scope: "solution",
    partOfAggregate: "totalWalkMeters",
  },
  {
    id: "estimatedAccessMeters",
    name: "Acesso Fora da Rede",
    description: "Metros a pé percorridos fora do eixo viário (ida e volta entre o pino de entrega e a rua).",
    unit: "meters",
    kind: "component",
    scope: "solution",
    partOfAggregate: "totalWalkMeters",
  },
  {
    id: "walkingSeconds",
    name: "Tempo de Caminhada a Pé",
    description: "Duração total em segundos gasta em deslocamento a pé (rede + acessos fora da rede).",
    unit: "seconds",
    kind: "component",
    scope: "solution",
    partOfAggregate: "totalModeledTimeSeconds",
  },
  {
    id: "serviceSeconds",
    name: "Tempo de Atendimento",
    description: "Duração total em segundos despendida no atendimento de entregas e unidades aos clientes.",
    unit: "seconds",
    kind: "component",
    scope: "solution",
    partOfAggregate: "totalModeledTimeSeconds",
  },
  {
    id: "stopOverheadSeconds",
    name: "Overhead de Parada Veicular",
    description: "Tempo operacional de estacionamento, manobra, saída e retorno ao veículo a cada parada.",
    unit: "seconds",
    kind: "component",
    scope: "solution",
    partOfAggregate: "totalModeledTimeSeconds",
  },
  {
    id: "stopCount",
    name: "Quantidade de Paradas",
    description: "Contagem de paradas veiculares da rota (agrupadas ou individuais).",
    unit: "count",
    kind: "component",
    scope: "solution",
  },
  {
    id: "waitSeconds",
    name: "Tempo de Espera",
    description: "Tempo de espera em janelas de tempo ou semáforos/cruzamentos.",
    unit: "seconds",
    kind: "component",
    scope: "solution",
    partOfAggregate: "totalModeledTimeSeconds",
  },
  // Agregados canônicos
  {
    id: "totalModeledTimeSeconds",
    name: "Tempo Total Modelado",
    description: "Tempo total da jornada operacional (condução + caminhada + atendimento + overhead + espera).",
    unit: "seconds",
    kind: "aggregate",
    scope: "solution",
    aggregatedFrom: ["vehicleTravelSeconds", "walkingSeconds", "serviceSeconds", "stopOverheadSeconds", "waitSeconds"],
  },
  {
    id: "totalWalkMeters",
    name: "Caminhada Total a Pé",
    description: "Soma da distância a pé na rede com os acessos fora da rede.",
    unit: "meters",
    kind: "aggregate",
    scope: "solution",
    aggregatedFrom: ["walkStreetMeters", "estimatedAccessMeters"],
  },
]);

class MetricCatalog {
  private readonly descriptors = new Map<string, MetricDescriptor>();

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.descriptors.clear();
    for (const desc of CANONICAL_METRICS) {
      this.descriptors.set(desc.id, desc);
    }
  }

  public register(descriptor: MetricDescriptor): void {
    if (this.descriptors.has(descriptor.id)) {
      throw new Error(`Métrica com id "${descriptor.id}" já está registrada no catálogo.`);
    }
    this.descriptors.set(descriptor.id, descriptor);
  }

  public get(id: string): MetricDescriptor | undefined {
    return this.descriptors.get(id);
  }

  public getAll(): readonly MetricDescriptor[] {
    return Array.from(this.descriptors.values());
  }

  public has(id: string): boolean {
    return this.descriptors.has(id);
  }
}

export const defaultMetricCatalog = new MetricCatalog();

export const getMetricDescriptor = (id: string): MetricDescriptor | undefined => defaultMetricCatalog.get(id);

export const getAllMetricDescriptors = (): readonly MetricDescriptor[] => defaultMetricCatalog.getAll();

export const isMetricRegistered = (id: string): boolean => defaultMetricCatalog.has(id);

export const registerCustomMetricDescriptor = (descriptor: MetricDescriptor): void => defaultMetricCatalog.register(descriptor);

export const resetMetricCatalog = (): void => defaultMetricCatalog.reset();

export interface MetricOverlapCheck {
  readonly hasOverlap: boolean;
  readonly overlappingPairs: readonly [string, string][];
}

/**
 * Detecta sobreposição entre métricas agregadas e seus respectivos componentes no conjunto de métricas fornecido.
 */
export const checkMetricOverlap = (metricIds: readonly string[]): MetricOverlapCheck => {
  const activeSet = new Set(metricIds);
  const overlappingPairs: [string, string][] = [];

  for (const id of activeSet) {
    const desc = defaultMetricCatalog.get(id);
    if (!desc) continue;

    if (desc.kind === "aggregate" && desc.aggregatedFrom) {
      for (const componentId of desc.aggregatedFrom) {
        if (activeSet.has(componentId)) {
          overlappingPairs.push([id, componentId]);
        }
      }
    }
  }

  return {
    hasOverlap: overlappingPairs.length > 0,
    overlappingPairs,
  };
};
