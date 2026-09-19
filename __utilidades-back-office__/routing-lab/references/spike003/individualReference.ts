import type { CanonicalRouteMetrics, Coordinate, NormalizedDelivery, RouteLeg } from "../../core/types";

export type DistanceFunction = (fromDeliveryId: string, toDeliveryId: string) => number;

export interface IndividualSolution {
  readonly sequence: readonly string[];
  readonly totalDistanceMeters: number;
  readonly startDeliveryId: string;
  readonly legs: readonly RouteLeg[];
  readonly metrics: CanonicalRouteMetrics;
  readonly operationsEvaluated: number;
}

export interface MultiStartIndividualResult {
  readonly winner: IndividualSolution | null;
  readonly allAttempts: readonly IndividualSolution[];
  readonly startsEvaluated: number;
  readonly durationMs: number;
}

/**
 * Distância Haversine padrão entre duas coordenadas em metros (usada como fallback quando não há matriz/grafo).
 */
export function haversineDistanceMeters(a: Coordinate, b: Coordinate): number {
  const R = 6371000; // Raio da Terra em metros
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDlat = Math.sin(dLat / 2);
  const sinDlng = Math.sin(dLng / 2);

  const h = sinDlat * sinDlat + Math.cos(lat1) * Math.cos(lat2) * sinDlng * sinDlng;

  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
}

/**
 * Cria a função de distância padrão a partir das coordenadas de projeção viária das entregas.
 */
export function createEuclideanDistanceFn(deliveries: readonly NormalizedDelivery[]): DistanceFunction {
  const map = new Map<string, Coordinate>();
  for (const d of deliveries) {
    map.set(d.id, d.roadProjection.position);
  }

  return (fromId: string, toId: string): number => {
    if (fromId === toId) return 0;
    const a = map.get(fromId);
    const b = map.get(toId);
    if (!a || !b) return Infinity;
    return haversineDistanceMeters(a, b);
  };
}

/**
 * Ordenação determinística gulosa (Nearest Neighbor) a partir de um início fixado.
 */
function roadGreedy(ids: readonly string[], first: string, distanceFn: DistanceFunction): { order: string[]; operations: number } {
  const remaining = new Set(ids.filter((id) => id !== first));
  const output: string[] = [first];
  let operations = 0;

  while (remaining.size > 0) {
    const previous = output[output.length - 1];
    let next = "";
    let bestDistance = Infinity;

    for (const candidateId of remaining) {
      operations++;
      const dist = distanceFn(previous, candidateId);
      if (!next || dist < bestDistance || (dist === bestDistance && candidateId.localeCompare(next) < 0)) {
        next = candidateId;
        bestDistance = dist;
      }
    }

    output.push(next);
    remaining.delete(next);
  }

  return { order: output, operations };
}

/**
 * Construção por inserção de menor custo (Cheapest Insertion) a partir de um início fixado.
 */
function cheapestInsertion(ids: readonly string[], first: string, distanceFn: DistanceFunction): { order: string[]; operations: number } {
  const remaining = new Set(ids.filter((id) => id !== first));
  const output: string[] = [first];
  let operations = 0;

  while (remaining.size > 0) {
    let bestCandidate = "";
    let bestInsertIndex = 1;
    let bestDelta = Infinity;

    for (const candidateId of remaining) {
      for (let index = 1; index <= output.length; index++) {
        operations++;
        const before = output[index - 1];
        const after = output[index]; // undefined se for no final
        const delta = distanceFn(before, candidateId) + (after ? distanceFn(candidateId, after) - distanceFn(before, after) : 0);

        if (!bestCandidate || delta < bestDelta || (delta === bestDelta && candidateId.localeCompare(bestCandidate) < 0)) {
          bestCandidate = candidateId;
          bestInsertIndex = index;
          bestDelta = delta;
        }
      }
    }

    output.splice(bestInsertIndex, 0, bestCandidate);
    remaining.delete(bestCandidate);
  }

  return { order: output, operations };
}

/**
 * Refinamento por 2-opt em rota aberta mantendo o primeiro ponto fixo.
 */
function twoOptRefinement(initialOrder: readonly string[], distanceFn: DistanceFunction, maxPasses = 5): { order: string[]; operations: number } {
  const order = [...initialOrder];
  let operations = 0;
  let improved = true;
  let pass = 0;

  while (improved && pass < maxPasses) {
    improved = false;
    pass++;

    // i começa em 1 para nunca mover o ponto de início (índice 0)
    for (let i = 1; i < order.length - 1; i++) {
      for (let k = i + 1; k < order.length; k++) {
        operations++;
        const a = order[i - 1];
        const b = order[i];
        const c = order[k];
        const d = order[k + 1]; // pode ser undefined se k for o último

        const currentDist = distanceFn(a, b) + (d ? distanceFn(c, d) : 0);
        const newDist = distanceFn(a, c) + (d ? distanceFn(b, d) : 0);

        if (newDist < currentDist - 1e-4) {
          // Inverte o segmento entre i e k
          const reversed = order.slice(i, k + 1).reverse();
          order.splice(i, reversed.length, ...reversed);
          improved = true;
          break;
        }
      }
      if (improved) break;
    }
  }

  return { order, operations };
}

/**
 * Calcula a distância veicular total de uma sequência de entregas.
 */
export function calculateSequenceDistance(sequence: readonly string[], distanceFn: DistanceFunction): number {
  let total = 0;
  for (let i = 0; i < sequence.length - 1; i++) {
    total += distanceFn(sequence[i], sequence[i + 1]);
  }
  return total;
}

/**
 * Monta as pernas (RouteLegs) e as métricas canônicas de uma sequência.
 */
function buildSolutionMetrics(
  sequence: readonly string[],
  deliveriesMap: Map<string, NormalizedDelivery>,
  distanceFn: DistanceFunction,
  startDeliveryId: string,
  operations: number
): IndividualSolution {
  const legs: RouteLeg[] = [];
  let totalVehicleDistance = 0;
  let totalAccessMeters = 0;
  let totalPackages = 0;

  for (let i = 0; i < sequence.length; i++) {
    const delivery = deliveriesMap.get(sequence[i]);
    if (delivery) {
      totalAccessMeters += delivery.estimatedAccessMeters;
      totalPackages += delivery.packages.length;
    }

    if (i < sequence.length - 1) {
      const fromId = sequence[i];
      const toId = sequence[i + 1];
      const dist = distanceFn(fromId, toId);
      totalVehicleDistance += dist;

      const fromCoord = deliveriesMap.get(fromId)?.roadProjection.position;
      const toCoord = deliveriesMap.get(toId)?.roadProjection.position;

      legs.push({
        fromDeliveryId: fromId,
        toDeliveryId: toId,
        vehiclePathCoordinates: fromCoord && toCoord ? [fromCoord, toCoord] : [],
        vehicleDistanceMeters: dist,
        vehicleDurationSeconds: (dist / 1000 / 25) * 3600, // 25 km/h velocidade padrão
        walkDistanceMeters: 0,
        status: Number.isFinite(dist) ? "connected" : "missing",
        streetNames: [],
      });
    }
  }

  const vehicleTravelSeconds = (totalVehicleDistance / 1000 / 25) * 3600;
  const walkingSeconds = (totalAccessMeters / 1000 / 4.5) * 3600;
  const serviceSeconds = sequence.length * 60; // 60s serviço padrão por parada
  const stopOverheadSeconds = sequence.length * 30; // 30s atrito mínimo padrão

  const metrics: CanonicalRouteMetrics = {
    vehicleDistanceMeters: totalVehicleDistance,
    vehicleTravelSeconds,
    walkStreetMeters: 0, // modo individual: sem caminhada de calçada entre endereços
    estimatedAccessMeters: totalAccessMeters,
    walkingSeconds,
    serviceSeconds,
    stopOverheadSeconds,
    stopCount: sequence.length,
    deliveryCount: sequence.length,
    packageCount: totalPackages,
    waitSeconds: 0,
    totalModeledTimeSeconds: vehicleTravelSeconds + walkingSeconds + serviceSeconds + stopOverheadSeconds,
  };

  return {
    sequence,
    totalDistanceMeters: totalVehicleDistance,
    startDeliveryId,
    legs,
    metrics,
    operationsEvaluated: operations,
  };
}

/**
 * Resolve o sequenciamento individual com início fixo em uma única entrega.
 * Executa candidatos de Nearest Neighbor e Cheapest Insertion, seguidos por 2-opt.
 */
export function solveIndividualSingleStart(deliveries: readonly NormalizedDelivery[], startDeliveryId: string, distanceFn?: DistanceFunction): IndividualSolution {
  if (deliveries.length === 0) {
    throw new Error("Não é possível resolver rota sem entregas.");
  }

  const fn = distanceFn ?? createEuclideanDistanceFn(deliveries);
  const deliveryIds = deliveries.map((d) => d.id);
  const deliveriesMap = new Map(deliveries.map((d) => [d.id, d]));

  if (!deliveriesMap.has(startDeliveryId)) {
    throw new Error(`StartDeliveryId "${startDeliveryId}" não pertence à lista de entregas.`);
  }

  if (deliveries.length === 1) {
    return buildSolutionMetrics([startDeliveryId], deliveriesMap, fn, startDeliveryId, 1);
  }

  let totalOperations = 0;

  // 1. Candidato via Nearest Neighbor
  const greedy = roadGreedy(deliveryIds, startDeliveryId, fn);
  totalOperations += greedy.operations;
  const greedyRefined = twoOptRefinement(greedy.order, fn);
  totalOperations += greedyRefined.operations;
  const greedyDist = calculateSequenceDistance(greedyRefined.order, fn);

  // 2. Candidato via Cheapest Insertion
  const insertion = cheapestInsertion(deliveryIds, startDeliveryId, fn);
  totalOperations += insertion.operations;
  const insertionRefined = twoOptRefinement(insertion.order, fn);
  totalOperations += insertionRefined.operations;
  const insertionDist = calculateSequenceDistance(insertionRefined.order, fn);

  // Escolhe o melhor entre os dois
  const bestOrder = greedyDist <= insertionDist ? greedyRefined.order : insertionRefined.order;

  return buildSolutionMetrics(bestOrder, deliveriesMap, fn, startDeliveryId, totalOperations);
}

/**
 * Avalia exaustivamente todas as N entregas como ponto de início e seleciona o vencedor com menor vehicleDistance.
 * Reproduz deterministicamente a política multi-start da TASK-SPIKE-003 para o modo individual.
 */
export function solveIndividualMultiStart(deliveries: readonly NormalizedDelivery[], distanceFn?: DistanceFunction): MultiStartIndividualResult {
  const startTime = Date.now();

  if (deliveries.length === 0) {
    return {
      winner: null,
      allAttempts: [],
      startsEvaluated: 0,
      durationMs: 0,
    };
  }

  const fn = distanceFn ?? createEuclideanDistanceFn(deliveries);
  const attempts: IndividualSolution[] = [];

  for (const startDelivery of deliveries) {
    const solution = solveIndividualSingleStart(deliveries, startDelivery.id, fn);
    attempts.push(solution);
  }

  // Desempate determinístico: menor distância -> ordem alfabética do startId
  let winner: IndividualSolution | null = null;
  for (const attempt of attempts) {
    if (!winner) {
      winner = attempt;
      continue;
    }

    if (attempt.totalDistanceMeters < winner.totalDistanceMeters - 1e-4) {
      winner = attempt;
    } else if (Math.abs(attempt.totalDistanceMeters - winner.totalDistanceMeters) <= 1e-4 && attempt.startDeliveryId.localeCompare(winner.startDeliveryId) < 0) {
      winner = attempt;
    }
  }

  return {
    winner,
    allAttempts: attempts,
    startsEvaluated: attempts.length,
    durationMs: Date.now() - startTime,
  };
}
