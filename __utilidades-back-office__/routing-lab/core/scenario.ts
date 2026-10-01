import type { ComparisonScope, Coordinate, ExportedRouteReference, LabStop, NormalizedDelivery, NormalizedPackage, PathEndpoint, Scenario, ScenarioEndpoints } from "./types";

export interface RawDeliveryInput {
  readonly pointId: string;
  readonly coordinate: Coordinate;
  readonly roadProjection?: PathEndpoint;
  readonly estimatedAccessMeters?: number;
  readonly packages?: readonly NormalizedPackage[];
  readonly importedSequence?: number;
  readonly notes?: string;
}

export interface CreateScenarioOptions {
  readonly id: string;
  readonly revision?: number;
  readonly title: string;
  readonly deliveries: readonly RawDeliveryInput[];
  readonly endpoints?: ScenarioEndpoints;
  readonly snapshotId?: string;
  readonly snapshotHash?: string;
  readonly importedAt?: string;
  readonly atCodes?: readonly string[];
  readonly sourceFileName?: string;
  readonly referenceRoute?: ExportedRouteReference;
  readonly stops?: readonly LabStop[];
  readonly parentScenarioId?: string;
  readonly comparisonScope?: ComparisonScope;
  readonly importOrigin?: Scenario["importOrigin"];
}

const DEFAULT_ENDPOINTS: ScenarioEndpoints = {
  start: { kind: "free" },
  end: { kind: "free" },
};

/**
 * Normaliza uma lista de entregas em um Cenário Individual puro.
 * No modo individual, cada ponto de entrega constitui uma entrega única e identificável.
 * Múltiplos pacotes no mesmo ponto de entrega são consolidados no array `packages` desse ponto.
 */
export function createIndividualScenario(options: CreateScenarioOptions): Scenario {
  const { id, revision = 1, title, deliveries: rawDeliveries, endpoints = DEFAULT_ENDPOINTS, snapshotId, snapshotHash, importedAt = new Date().toISOString(), atCodes, sourceFileName } = options;

  const normalizedDeliveries: NormalizedDelivery[] = [];
  const importedOrder: string[] = [];
  const seenPointIds = new Set<string>();

  for (let index = 0; index < rawDeliveries.length; index++) {
    const raw = rawDeliveries[index];
    const pointId = raw.pointId.trim();

    if (!pointId) {
      throw new Error(`Ponto de entrega no índice ${index} possui pointId vazio.`);
    }

    if (seenPointIds.has(pointId)) {
      // Ponto duplicado na entrada: consolida pacotes no ponto já existente
      const existing = normalizedDeliveries.find((d) => d.pointId === pointId);
      if (existing && raw.packages?.length) {
        const mergedPackages = [...existing.packages, ...raw.packages];
        const updatedIndex = normalizedDeliveries.indexOf(existing);
        normalizedDeliveries[updatedIndex] = {
          ...existing,
          packages: mergedPackages,
        };
      }
      continue;
    }

    seenPointIds.add(pointId);

    const deliveryId = `del_${pointId}`;
    const roadProjection: PathEndpoint = raw.roadProjection ?? {
      position: { ...raw.coordinate },
    };

    const delivery: NormalizedDelivery = {
      id: deliveryId,
      pointId,
      coordinate: {
        lat: raw.coordinate.lat,
        lng: raw.coordinate.lng,
      },
      roadProjection,
      estimatedAccessMeters: raw.estimatedAccessMeters ?? 0,
      packages: raw.packages ? [...raw.packages] : [{ id: `pkg_${pointId}`, sequence: index + 1 }],
      importedSequence: raw.importedSequence ?? index + 1,
      notes: raw.notes,
    };

    normalizedDeliveries.push(delivery);
    importedOrder.push(deliveryId);
  }

  return {
    id,
    revision,
    title,
    importedAt,
    deliveries: normalizedDeliveries,
    importedOrder,
    endpoints,
    snapshotId,
    snapshotHash,
    atCodes,
    sourceFileName,
    referenceRoute: options.referenceRoute,
    stops: options.stops,
    parentScenarioId: options.parentScenarioId,
    comparisonScope: options.comparisonScope,
    importOrigin: options.importOrigin,
  };
}

/** Projects only operational inputs; the saved human route remains in the presentation scenario. */
export function projectExecutableScenario(scenario: Scenario): Scenario {
  const operational = { ...scenario };
  delete operational.referenceRoute;
  delete operational.importOrigin;
  const isHumanImport = scenario.importOrigin === "configured-route" || (!!scenario.referenceRoute && scenario.importOrigin !== "lab-experiment");
  if (isHumanImport) delete operational.stops;
  return operational;
}

/**
 * Valida as invariantes canônicas de um cenário.
 * Retorna array de erros encontrados (vazio se o cenário for perfeitamente válido).
 */
export function validateScenario(scenario: Scenario): string[] {
  const errors: string[] = [];

  if (!scenario.id || !scenario.id.trim()) {
    errors.push("Cenário possui ID vazio.");
  }

  if (!scenario.title || !scenario.title.trim()) {
    errors.push("Cenário possui título vazio.");
  }

  if (scenario.deliveries.length === 0) {
    errors.push("Cenário não possui nenhuma entrega.");
  }

  const deliveryIds = new Set<string>();
  const pointIds = new Set<string>();

  for (const delivery of scenario.deliveries) {
    if (deliveryIds.has(delivery.id)) {
      errors.push(`ID de entrega duplicado: ${delivery.id}`);
    }
    deliveryIds.add(delivery.id);

    if (pointIds.has(delivery.pointId)) {
      errors.push(`PointId duplicado em entregas separadas: ${delivery.pointId}`);
    }
    pointIds.add(delivery.pointId);

    if (!Number.isFinite(delivery.coordinate.lat) || !Number.isFinite(delivery.coordinate.lng)) {
      errors.push(`Coordenada inválida na entrega ${delivery.id}.`);
    }

    if (!Number.isFinite(delivery.roadProjection.position.lat) || !Number.isFinite(delivery.roadProjection.position.lng)) {
      errors.push(`Projeção viária inválida na entrega ${delivery.id}.`);
    }

    if (delivery.estimatedAccessMeters < 0) {
      errors.push(`Acesso estimado negativo na entrega ${delivery.id}.`);
    }
  }

  // Validação de endpoints
  if (scenario.endpoints.start.kind === "fixedDelivery") {
    if (!scenario.endpoints.start.deliveryId || !deliveryIds.has(scenario.endpoints.start.deliveryId)) {
      errors.push("Início fixo especifica deliveryId inexistente no cenário.");
    }
  }

  if (scenario.endpoints.end.kind === "fixedDelivery") {
    if (!scenario.endpoints.end.deliveryId || !deliveryIds.has(scenario.endpoints.end.deliveryId)) {
      errors.push("Fim fixo especifica deliveryId inexistente no cenário.");
    }
  }

  if (
    scenario.endpoints.start.kind === "fixedDelivery" &&
    scenario.endpoints.end.kind === "fixedDelivery" &&
    scenario.endpoints.start.deliveryId === scenario.endpoints.end.deliveryId &&
    scenario.deliveries.length > 1
  ) {
    errors.push("Mesma entrega fixada como início e fim com mais de 1 entrega no cenário (use política returnToOrigin).");
  }

  return errors;
}

/**
 * Coleta todas as coordenadas únicas envolvidas em um cenário, endpoints e rota de referência,
 * para aquecimento antecipado de matriz de distâncias e cache viário/pedestre (ex: Valhalla).
 */
export function collectScenarioPoints(scenario: Scenario, endpoints?: ScenarioEndpoints, reference?: ExportedRouteReference): Coordinate[] {
  const points: Coordinate[] = [];
  const add = (c?: Coordinate) => {
    if (!c || !Number.isFinite(c.lat) || !Number.isFinite(c.lng)) return;
    if (!points.some((p) => p.lat === c.lat && p.lng === c.lng)) {
      points.push(c);
    }
  };

  for (const d of scenario.deliveries) {
    add(d.coordinate);
    add(d.roadProjection?.position);
  }

  if (endpoints?.start?.kind === "externalCoordinate") {
    add(endpoints.start.externalCoordinate);
  }
  if (endpoints?.end?.kind === "externalCoordinate") {
    add(endpoints.end.externalCoordinate);
  }

  if (reference?.stops) {
    for (const stop of reference.stops) {
      add(stop.anchor?.position);
    }
  }

  return points;
}
