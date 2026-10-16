/**
 * spikes/ortools/contracts.ts - Contratos tipados de entrada e saída para ponte com OR-Tools.
 *
 * Princípios de Contrato:
 * 1. Independência de Mapa: O solver consome matriz puramente matemática (custos dirigidos),
 *    sem conhecimento de coordenadas geográficas ou APIs de mapa externas.
 * 2. Rota Aberta vs Fechada: endIndex nulo ou indefinido declara TSP aberto (dummy end node com custo zero).
 * 3. Status Discriminatório: sucesso, solução parcial, timeout, falha e inviabilidade são estados distintos.
 *    Só ROUTING_OPTIMAL comprova ótimo; ROUTING_SUCCESS e ROUTING_PARTIAL_SUCCESS_LOCAL_OPTIMUM_NOT_REACHED são viáveis.
 */

export type OrtoolsFirstSolutionStrategy = "PATH_CHEAPEST_ARC" | "SAVINGS" | "CHRISTOFIDES" | "PARALLEL_CHEAPEST_INSERTION" | "LOCAL_CHEAPEST_INSERTION" | "GLOBAL_CHEAPEST_ARC" | "AUTOMATIC";

export type OrtoolsLocalSearchMetaheuristic = "GUIDED_LOCAL_SEARCH" | "SIMULATED_ANNEALING" | "TABU_SEARCH" | "GREEDY_DESCENT" | "AUTOMATIC";

export type OrtoolsSolverStatus = "SUCCESS" | "PARTIAL_SUCCESS" | "OPTIMAL" | "TIMEOUT" | "INFEASIBLE" | "NOT_SOLVED" | "FAILED";
export type OrtoolsVehicleMetric = "duration" | "distance";

export interface OrtoolsSolveRequest {
  /** Matriz dirigida N x N com tempos ou distâncias finitos e não-negativos. */
  readonly matrix: readonly (readonly number[])[];
  /** Unidade da matriz de arcos, registrada para diagnóstico e proveniência. */
  readonly vehicleMetric?: OrtoolsVehicleMetric;
  /** Identificadores estáveis correspondentes a cada índice 0..N-1. */
  readonly nodeIds: readonly string[];
  /** Índice do ponto de partida (opcional; se omitido ou nulo, o sequenciamento tem início livre). */
  readonly startIndex?: number | null;
  /** Índice do ponto de término (opcional; se omitido ou nulo, o sequenciamento é aberto). */
  readonly endIndex?: number | null;
  /** Tempos adicionais de serviço por nó em segundos (caminhada + atendimento). */
  readonly serviceTimesSeconds?: readonly number[];
  /** Tempo limite de busca em segundos (padrão recomendado: 5 a 10s). */
  readonly timeLimitSeconds?: number;
  /** Estratégia de construção da primeira solução viável. */
  readonly firstSolutionStrategy?: OrtoolsFirstSolutionStrategy;
  /** Metaheurística de busca local combinatória. */
  readonly localSearchMetaheuristic?: OrtoolsLocalSearchMetaheuristic;
}

export interface OrtoolsSolveResponse {
  /** Status canônico discriminatório da busca. */
  readonly status: OrtoolsSolverStatus;
  /** Nome exato do status interno da enumeração OR-Tools instalada (ex.: ROUTING_SUCCESS). */
  readonly rawStatusName: string;
  /** Lista ordenada de nodeIds retornada pela busca, inclusive soluções parciais viáveis. */
  readonly sequence: readonly string[];
  /** Lista ordenada de índices de nós (0..N-1). */
  readonly orderIndices: readonly number[];
  /** Custo dos arcos na unidade de vehicleMetric (segundos ou metros). */
  readonly vehicleCost: number;
  /** Tempo total de serviço acumulado nos nós visitados. */
  readonly serviceCost: number;
  /** Métrica da matriz de arcos usada pelo chamador e ecoada pelo bridge. */
  readonly vehicleMetric?: OrtoolsVehicleMetric;
  /**
   * @deprecated Bridges antigos podem enviar este campo, mas o servidor atual o omite:
   * somar custo veicular (metros ou segundos) a serviço (segundos) não define uma unidade válida.
   */
  readonly totalCost?: number;
  /** Duração em milissegundos gasta estritamente na resolução do solver. */
  readonly solveDurationMs: number;
  /** Versão da biblioteca Google OR-Tools executada. */
  readonly solverVersion: string;
  /** Diagnósticos e avisos operacionais do adaptador. */
  readonly diagnostics: readonly string[];
}

export interface ValidationResult {
  readonly isValid: boolean;
  readonly errors: readonly string[];
}

/**
 * Valida os invariantes de um OrtoolsSolveRequest antes de despachar ao solver.
 */
export function validateOrtoolsRequest(req: OrtoolsSolveRequest): ValidationResult {
  const errors: string[] = [];

  if (!req.matrix || !Array.isArray(req.matrix) || req.matrix.length === 0) {
    errors.push("Matriz vazia ou inválida.");
    return { isValid: false, errors };
  }

  if (req.vehicleMetric !== undefined && req.vehicleMetric !== "duration" && req.vehicleMetric !== "distance") {
    errors.push(`vehicleMetric inválida: ${String(req.vehicleMetric)}. Use "duration" ou "distance".`);
  }

  const n = req.matrix.length;

  if (!req.nodeIds || !Array.isArray(req.nodeIds) || req.nodeIds.length !== n) {
    errors.push(`nodeIds deve conter exatamente ${n} identificadores únicos.`);
  } else {
    const uniqueIds = new Set(req.nodeIds);
    if (uniqueIds.size !== n) {
      errors.push("nodeIds contém identificadores duplicados.");
    }
  }

  for (let i = 0; i < n; i++) {
    const row = req.matrix[i];
    if (!Array.isArray(row) || row.length !== n) {
      errors.push(`Linha ${i} da matriz deve conter exatamente ${n} colunas.`);
      break;
    }
    for (let j = 0; j < n; j++) {
      const val = row[j];
      if (typeof val !== "number" || isNaN(val) || !isFinite(val) || val < 0) {
        errors.push(`Valor inválido na posição (${i}, ${j}): ${val}`);
        break;
      }
    }
  }

  if (req.startIndex !== undefined && req.startIndex !== null) {
    if (typeof req.startIndex !== "number" || req.startIndex < 0 || req.startIndex >= n) {
      errors.push(`startIndex fora dos limites (0..${n - 1}): ${req.startIndex}`);
    }
  }

  if (req.endIndex !== undefined && req.endIndex !== null) {
    if (typeof req.endIndex !== "number" || req.endIndex < 0 || req.endIndex >= n) {
      errors.push(`endIndex fora dos limites (0..${n - 1}): ${req.endIndex}`);
    }
  }

  if (req.serviceTimesSeconds) {
    if (!Array.isArray(req.serviceTimesSeconds) || req.serviceTimesSeconds.length !== n) {
      errors.push(`serviceTimesSeconds deve conter exatamente ${n} valores.`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
