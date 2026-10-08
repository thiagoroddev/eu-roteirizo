/**
 * spikes/ortools/fixtures/syntheticMatrix.ts - Fixture sintética dirigida e assimétrica.
 *
 * Características:
 * - 4 nós: "depot", "delivery_A", "delivery_B", "delivery_C"
 * - Custos assimétricos (A -> B != B -> A), modelando mãos únicas urbanas.
 * - Ordem canônica ótima para TSP aberto iniciando em 0 ("depot"):
 *   0 -> 1 ("delivery_A") -> 2 ("delivery_B") -> 3 ("delivery_C")
 *   Custo: 100 + 200 + 150 = 450
 *   A ordem inversa 0 -> 3 -> 2 -> 1 custa: 600 + 800 + 900 = 2300!
 */

import type { OrtoolsSolveRequest } from "../contracts";

export const ASYMMETRIC_4NODE_REQUEST: OrtoolsSolveRequest = Object.freeze({
  nodeIds: Object.freeze(["depot", "delivery_A", "delivery_B", "delivery_C"]),
  startIndex: 0,
  endIndex: null, // Rota aberta
  timeLimitSeconds: 5,
  firstSolutionStrategy: "PATH_CHEAPEST_ARC",
  localSearchMetaheuristic: "GUIDED_LOCAL_SEARCH",
  matrix: Object.freeze([
    // Para: depot, delivery_A, delivery_B, delivery_C
    Object.freeze([0, 100, 500, 600]), // De: depot (0)
    Object.freeze([100, 0, 200, 700]), // De: delivery_A (1)
    Object.freeze([500, 900, 0, 150]), // De: delivery_B (2) -> B para A custa 900!
    Object.freeze([600, 300, 800, 0]), // De: delivery_C (3) -> C para B custa 800!
  ]),
  serviceTimesSeconds: Object.freeze([0, 60, 60, 60]),
});

export const EXPECTED_ASYMMETRIC_OPTIMAL_ORDER = Object.freeze([0, 1, 2, 3]);
export const EXPECTED_ASYMMETRIC_OPTIMAL_SEQUENCE = Object.freeze(["depot", "delivery_A", "delivery_B", "delivery_C"]);
export const EXPECTED_VEHICLE_COST = 450;
