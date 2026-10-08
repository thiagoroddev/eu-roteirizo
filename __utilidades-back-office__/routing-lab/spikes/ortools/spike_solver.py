#!/usr/bin/env python3
"""
spike_solver.py - Prova de conceito e solver exploratório OR-Tools para matriz dirigida.

Executa resolução de TSP aberto/fechado sobre matriz direcionada fornecida via JSON.
Mapeia o status oficial de busca (ROUTING_SUCCESS, ROUTING_FAIL_TIMEOUT) sem atribuir falso ótimo.
"""

import sys
import json
import time
from typing import List, Dict, Any, Optional

try:
    from ortools.constraint_solver import routing_enums_pb2
    from ortools.constraint_solver import pywrapcp
    ORTOOLS_AVAILABLE = True
    import ortools
    ORTOOLS_VERSION = getattr(ortools, "__version__", "unknown")
except ImportError:
    ORTOOLS_AVAILABLE = False
    ORTOOLS_VERSION = "none"

STRATEGY_MAP = {
    "PATH_CHEAPEST_ARC": 1,  # FirstSolutionStrategy.PATH_CHEAPEST_ARC
    "SAVINGS": 2,
    "SWEEP": 3,
    "CHRISTOFIDES": 4,
    "ALL_UNPERFORMED": 5,
    "BEST_INSERTION": 6,
    "PARALLEL_CHEAPEST_INSERTION": 7,
    "LOCAL_CHEAPEST_INSERTION": 8,
    "GLOBAL_CHEAPEST_ARC": 9,
    "LOCAL_CHEAPEST_ARC": 10,
    "FIRST_UNBOUND_MIN_VALUE": 11,
    "AUTOMATIC": 15,
}

METAHEURISTIC_MAP = {
    "GREEDY_DESCENT": 1,
    "GUIDED_LOCAL_SEARCH": 2,
    "SIMULATED_ANNEALING": 3,
    "TABU_SEARCH": 4,
    "OBJECTIVE_TABU_SEARCH": 5,
    "AUTOMATIC": 6,
}

STATUS_NAMES = {
    0: "ROUTING_NOT_SOLVED",
    1: "ROUTING_SUCCESS",
    2: "ROUTING_FAIL",
    3: "ROUTING_FAIL_TIMEOUT",
    4: "ROUTING_INVALID",
}

def solve_matrix_tsp(payload: Dict[str, Any]) -> Dict[str, Any]:
    if not ORTOOLS_AVAILABLE:
        return {
            "status": "FAILED",
            "rawStatusName": "ORTOOLS_NOT_INSTALLED",
            "sequence": [],
            "orderIndices": [],
            "vehicleCost": 0.0,
            "serviceCost": 0.0,
            "totalCost": 0.0,
            "solveDurationMs": 0,
            "solverVersion": "none",
            "diagnostics": ["Biblioteca Google OR-Tools não encontrada no ambiente Python."]
        }

    start_time = time.perf_counter()
    matrix = payload.get("matrix", [])
    node_ids = payload.get("nodeIds", [])
    start_index = int(payload.get("startIndex", 0))
    end_index = payload.get("endIndex")
    service_times = payload.get("serviceTimesSeconds") or [0.0] * len(matrix)
    time_limit_sec = int(payload.get("timeLimitSeconds", 5))
    first_strategy = payload.get("firstSolutionStrategy", "PATH_CHEAPEST_ARC")
    metaheuristic = payload.get("localSearchMetaheuristic", "GUIDED_LOCAL_SEARCH")

    real_n = len(matrix)
    is_open_route = (end_index is None)

    # Se a rota for aberta, adiciona nó dummy no índice real_n
    if is_open_route:
        n = real_n + 1
        dummy_node = real_n
        cost_matrix = [[0.0] * n for _ in range(n)]
        for i in range(real_n):
            for j in range(real_n):
                cost_matrix[i][j] = float(matrix[i][j])
            cost_matrix[i][dummy_node] = 0.0  # Custo 0 de qualquer nó real para o dummy
        manager = pywrapcp.RoutingIndexManager(n, 1, [start_index], [dummy_node])
    else:
        n = real_n
        dummy_node = -1
        cost_matrix = [[float(matrix[i][j]) for j in range(n)] for i in range(n)]
        manager = pywrapcp.RoutingIndexManager(n, 1, [start_index], [int(end_index)])

    routing = pywrapcp.RoutingModel(manager)

    # Callback de custo com inteiros escalados para preservar precisão
    scale_factor = 100
    def transit_callback(from_index: int, to_index: int) -> int:
        from_node = manager.IndexToNode(from_index)
        to_node = manager.IndexToNode(to_index)
        return int(round(cost_matrix[from_node][to_node] * scale_factor))

    transit_callback_index = routing.RegisterTransitCallback(transit_callback)
    routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

    # Parâmetros de busca
    search_parameters = pywrapcp.DefaultRoutingSearchParameters()
    search_parameters.first_solution_strategy = getattr(
        routing_enums_pb2.FirstSolutionStrategy, first_strategy, routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    )
    search_parameters.local_search_metaheuristic = getattr(
        routing_enums_pb2.LocalSearchMetaheuristic, metaheuristic, routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    )
    search_parameters.time_limit.seconds = max(1, time_limit_sec)

    solution = routing.SolveWithParameters(search_parameters)
    raw_status = routing.status()
    raw_status_name = STATUS_NAMES.get(raw_status, f"ROUTING_UNKNOWN_{raw_status}")
    duration_ms = int((time.perf_counter() - start_time) * 1000)

    if not solution:
        return {
            "status": "TIMEOUT" if raw_status == 3 else "FAILED",
            "rawStatusName": raw_status_name,
            "sequence": [],
            "orderIndices": [],
            "vehicleCost": 0.0,
            "serviceCost": 0.0,
            "totalCost": 0.0,
            "solveDurationMs": duration_ms,
            "solverVersion": ORTOOLS_VERSION,
            "diagnostics": [f"Busca finalizada sem solução viável. Status do solver: {raw_status_name}"]
        }

    # Reconstrói a ordem percorrida excluindo o dummy_node
    order_indices = []
    index = routing.Start(0)
    while not routing.IsEnd(index):
        node = manager.IndexToNode(index)
        if node != dummy_node:
            order_indices.append(node)
        index = solution.Value(routing.NextVar(index))

    # Calcula custo veicular real acumulado
    v_cost = 0.0
    for k in range(len(order_indices) - 1):
        u = order_indices[k]
        v = order_indices[k + 1]
        v_cost += float(matrix[u][v])

    total_service = sum(float(service_times[idx]) for idx in order_indices if idx != start_index)
    total_cost = v_cost + total_service

    status_canonical = "SUCCESS" if raw_status == 1 else "TIMEOUT" if raw_status == 3 else "SUCCESS"
    sequence = [node_ids[idx] for idx in order_indices]

    return {
        "status": status_canonical,
        "rawStatusName": raw_status_name,
        "sequence": sequence,
        "orderIndices": order_indices,
        "vehicleCost": round(v_cost, 2),
        "serviceCost": round(total_service, 2),
        "totalCost": round(total_cost, 2),
        "solveDurationMs": duration_ms,
        "solverVersion": ORTOOLS_VERSION,
        "diagnostics": [
            f"Resolvido com sucesso pelo OR-Tools ({raw_status_name}).",
            f"Estratégia inicial: {first_strategy}, Metaheurística: {metaheuristic}."
        ]
    }

def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--demo":
        # Fixture sintética padrão assimétrica
        demo_payload = {
            "nodeIds": ["depot", "delivery_A", "delivery_B", "delivery_C"],
            "startIndex": 0,
            "endIndex": None,
            "matrix": [
                [0,   100, 500, 600],
                [100,   0, 200, 700],
                [500, 900,   0, 150],
                [600, 300, 800,   0],
            ],
            "serviceTimesSeconds": [0, 60, 60, 60],
            "timeLimitSeconds": 2
        }
        res = solve_matrix_tsp(demo_payload)
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return

    # Lê da entrada padrão
    try:
        raw_input = sys.stdin.read()
        if not raw_input.strip():
            print(json.dumps({"error": "Entrada vazia."}, ensure_ascii=False))
            sys.exit(1)
        payload = json.loads(raw_input)
        res = solve_matrix_tsp(payload)
        print(json.dumps(res, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"error": str(e), "status": "FAILED"}, ensure_ascii=False))
        sys.exit(1)

if __name__ == "__main__":
    main()
