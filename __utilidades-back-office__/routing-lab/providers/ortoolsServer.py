#!/usr/bin/env python3
"""
ortoolsServer.py - Servidor HTTP local leve para resolução combinatória com Google OR-Tools.

Atende requisições do laboratório de roteirização (Browser Worker e CLI) com zero dependências
além do pacote `ortools` e da biblioteca padrão do Python (`http.server`).

Endpoints:
  GET  /health -> Status de prontidão e versão instalada do OR-Tools.
  POST /solve  -> Recebe OrtoolsSolveRequest e devolve OrtoolsSolveResponse.
  OPTIONS *    -> Preflight CORS local irrestrito.
"""

import sys
import json
import time
import signal
from http.server import HTTPServer, BaseHTTPRequestHandler
from typing import Dict, Any

try:
    from ortools.constraint_solver import routing_enums_pb2
    from ortools.constraint_solver import pywrapcp
    ORTOOLS_AVAILABLE = True
    import ortools
    ORTOOLS_VERSION = getattr(ortools, "__version__", "unknown")
except ImportError:
    ORTOOLS_AVAILABLE = False
    ORTOOLS_VERSION = "none"

def _load_status_names():
    if not ORTOOLS_AVAILABLE:
        return {}
    enum_values = routing_enums_pb2.RoutingSearchStatus.DESCRIPTOR.enum_types_by_name.get("Value")
    if enum_values is None:
        return {}
    return {value.number: value.name for value in enum_values.values}


STATUS_NAMES = _load_status_names()
CANONICAL_STATUS_BY_NAME = {
    "ROUTING_NOT_SOLVED": "NOT_SOLVED",
    "ROUTING_SUCCESS": "SUCCESS",
    "ROUTING_PARTIAL_SUCCESS_LOCAL_OPTIMUM_NOT_REACHED": "PARTIAL_SUCCESS",
    "ROUTING_FAIL": "FAILED",
    "ROUTING_FAIL_TIMEOUT": "TIMEOUT",
    "ROUTING_INVALID": "FAILED",
    "ROUTING_INFEASIBLE": "INFEASIBLE",
    "ROUTING_OPTIMAL": "OPTIMAL",
}


def canonical_status(raw_status):
    raw_status_name = STATUS_NAMES.get(raw_status, f"ROUTING_UNKNOWN_{raw_status}")
    return CANONICAL_STATUS_BY_NAME.get(raw_status_name, "FAILED")


def solution_diagnostic(status, raw_status_name):
    if status == "OPTIMAL":
        return f"Ótimo global comprovado pelo OR-Tools ({raw_status_name})."
    if status == "PARTIAL_SUCCESS":
        return f"Solução viável retornada; o ótimo local não foi atingido ({raw_status_name})."
    if status == "SUCCESS":
        return f"Solução viável retornada pelo OR-Tools ({raw_status_name})."
    return f"A busca retornou uma atribuição com status {raw_status_name}."


def cost_fields(vehicle_cost, service_cost, vehicle_metric=None):
    """Return costs with their distinct units; never combine meters and seconds."""
    fields = {
        "vehicleCost": round(float(vehicle_cost), 2),
        "serviceCost": round(float(service_cost), 2),
    }
    if vehicle_metric is not None:
        fields["vehicleMetric"] = vehicle_metric
    return fields


def solve_matrix_tsp(payload: Dict[str, Any]) -> Dict[str, Any]:
    vehicle_metric = payload.get("vehicleMetric")
    if vehicle_metric is not None and vehicle_metric not in ("duration", "distance"):
        return {
            "status": "FAILED",
            "rawStatusName": "INVALID_VEHICLE_METRIC",
            "sequence": [],
            "orderIndices": [],
            "vehicleCost": 0.0,
            "serviceCost": 0.0,
            "solveDurationMs": 0,
            "solverVersion": ORTOOLS_VERSION,
            "diagnostics": [f'Métrica veicular inválida: {vehicle_metric}'],
        }

    if not ORTOOLS_AVAILABLE:
        return {
            "status": "FAILED",
            "rawStatusName": "ORTOOLS_NOT_INSTALLED",
            "sequence": [],
            "orderIndices": [],
            **cost_fields(0, 0, vehicle_metric),
            "solveDurationMs": 0,
            "solverVersion": "none",
            "diagnostics": ["Biblioteca Google OR-Tools não encontrada no ambiente Python."]
        }

    start_time = time.perf_counter()
    matrix = payload.get("matrix", [])
    node_ids = payload.get("nodeIds", [])
    raw_start = payload.get("startIndex")
    start_index = int(raw_start) if raw_start is not None else None
    raw_end = payload.get("endIndex")
    end_index = int(raw_end) if raw_end is not None else None
    service_times = payload.get("serviceTimesSeconds") or [0.0] * len(matrix)
    time_limit_sec = int(payload.get("timeLimitSeconds", 5))
    first_strategy = payload.get("firstSolutionStrategy", "PATH_CHEAPEST_ARC")
    metaheuristic = payload.get("localSearchMetaheuristic", "GUIDED_LOCAL_SEARCH")

    real_n = len(matrix)
    if real_n == 0:
        return {
            "status": "FAILED",
            "rawStatusName": "EMPTY_MATRIX",
            "sequence": [],
            "orderIndices": [],
            **cost_fields(0, 0, vehicle_metric),
            "solveDurationMs": 0,
            "solverVersion": ORTOOLS_VERSION,
            "diagnostics": ["Matriz de custos vazia."]
        }

    is_open_route = (end_index is None)
    is_free_start = (start_index is None)

    if is_free_start and is_open_route:
        # Início livre e fim livre (circuito aberto completo)
        n = real_n + 1
        dummy_node = real_n
        cost_matrix = [[0.0] * n for _ in range(n)]
        for i in range(real_n):
            for j in range(real_n):
                cost_matrix[i][j] = float(matrix[i][j])
            cost_matrix[i][dummy_node] = 0.0
            cost_matrix[dummy_node][i] = 0.0
        manager = pywrapcp.RoutingIndexManager(n, 1, [dummy_node], [dummy_node])
    elif is_free_start and not is_open_route:
        # Início livre com fim fixo
        n = real_n + 1
        dummy_node = real_n
        cost_matrix = [[1e9] * n for _ in range(n)]
        for i in range(real_n):
            for j in range(real_n):
                cost_matrix[i][j] = float(matrix[i][j])
            cost_matrix[dummy_node][i] = 0.0
        cost_matrix[dummy_node][dummy_node] = 0.0
        manager = pywrapcp.RoutingIndexManager(n, 1, [dummy_node], [end_index])
    elif not is_free_start and is_open_route:
        # Início fixo com fim livre (rota aberta)
        n = real_n + 1
        dummy_node = real_n
        cost_matrix = [[0.0] * n for _ in range(n)]
        for i in range(real_n):
            for j in range(real_n):
                cost_matrix[i][j] = float(matrix[i][j])
            cost_matrix[i][dummy_node] = 0.0
        manager = pywrapcp.RoutingIndexManager(n, 1, [start_index], [dummy_node])
    else:
        # Início fixo e fim fixo (circuito fechado ou extremidades fixas)
        n = real_n
        dummy_node = -1
        cost_matrix = [[float(matrix[i][j]) for j in range(n)] for i in range(n)]
        manager = pywrapcp.RoutingIndexManager(n, 1, [start_index], [end_index])

    routing = pywrapcp.RoutingModel(manager)

    # Escalamento inteiro para preservar precisão em decimais
    scale_factor = 100
    def transit_callback(from_index: int, to_index: int) -> int:
        from_node = manager.IndexToNode(from_index)
        to_node = manager.IndexToNode(to_index)
        return int(round(cost_matrix[from_node][to_node] * scale_factor))

    transit_callback_index = routing.RegisterTransitCallback(transit_callback)
    routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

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
        status = canonical_status(raw_status)
        if status in {"SUCCESS", "PARTIAL_SUCCESS", "OPTIMAL"}:
            status = "FAILED"
        return {
            "status": status,
            "rawStatusName": raw_status_name,
            "sequence": [],
            "orderIndices": [],
            **cost_fields(0, 0, vehicle_metric),
            "solveDurationMs": duration_ms,
            "solverVersion": ORTOOLS_VERSION,
            "diagnostics": [f"Busca finalizada sem solução viável. Status do solver: {raw_status_name}"]
        }

    order_indices = []
    vehicle_cost = 0.0
    index = routing.Start(0)
    while True:
        node = manager.IndexToNode(index)
        is_terminal = routing.IsEnd(index)
        is_return_to_start = is_terminal and start_index is not None and end_index == start_index
        if node != dummy_node and 0 <= node < real_n and not is_return_to_start:
            order_indices.append(node)
        if is_terminal:
            break
        next_index = solution.Value(routing.NextVar(index))
        next_node = manager.IndexToNode(next_index)
        vehicle_cost += float(cost_matrix[node][next_node])
        index = next_index

    total_service = sum(float(service_times[idx]) for idx in order_indices)
    status_canonical = canonical_status(raw_status)
    sequence = [node_ids[idx] for idx in order_indices] if node_ids else [str(idx) for idx in order_indices]

    return {
        "status": status_canonical,
        "rawStatusName": raw_status_name,
        "sequence": sequence,
        "orderIndices": order_indices,
        **cost_fields(vehicle_cost, total_service, vehicle_metric),
        "solveDurationMs": duration_ms,
        "solverVersion": ORTOOLS_VERSION,
        "diagnostics": [
            solution_diagnostic(status_canonical, raw_status_name),
            f"Estratégia inicial: {first_strategy}, Metaheurística: {metaheuristic}."
        ]
    }

class OrtoolsHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Silencia logs de requisição normais para manter a saída limpa
        pass

    def send_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_cors_headers()
        self.end_headers()

    def do_GET(self):
        if self.path == "/health" or self.path == "/":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_cors_headers()
            self.end_headers()
            payload = {
                "status": "ok",
                "service": "ortools-local-bridge",
                "ortoolsAvailable": ORTOOLS_AVAILABLE,
                "version": ORTOOLS_VERSION
            }
            self.wfile.write(json.dumps(payload).encode("utf-8"))
        else:
            self.send_response(404)
            self.send_cors_headers()
            self.end_headers()

    def do_POST(self):
        if self.path == "/solve":
            content_length = int(self.headers.get("Content-Length", 0))
            if content_length == 0:
                self.send_response(400)
                self.send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps({"error": "Corpo da requisição vazio."}).encode("utf-8"))
                return

            body = self.rfile.read(content_length)
            try:
                data = json.loads(body.decode("utf-8"))
                response_data = solve_matrix_tsp(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps(response_data).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps({"error": str(e), "status": "FAILED"}).encode("utf-8"))
        else:
            self.send_response(404)
            self.send_cors_headers()
            self.end_headers()

def run_server(port=5050, host="127.0.0.1"):
    server_address = (host, port)
    httpd = HTTPServer(server_address, OrtoolsHandler)
    print(f"OR-Tools Local Bridge ouvindo em http://{host}:{port} (OR-Tools: {ORTOOLS_VERSION})")
    
    def signal_handler(sig, frame):
        print("\nDesligando servidor...")
        httpd.server_close()
        sys.exit(0)

    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()

if __name__ == "__main__":
    port = 5050
    for idx, arg in enumerate(sys.argv):
        if arg == "--port" and idx + 1 < len(sys.argv):
            port = int(sys.argv[idx + 1])
    run_server(port=port)
