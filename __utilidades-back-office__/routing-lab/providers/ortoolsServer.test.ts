import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const pythonPath = process.env.ROUTING_LAB_PYTHON ?? "python3";
const serverPath = path.resolve(__dirname, "ortoolsServer.py");
const pythonBootstrap = [
  "import importlib.util, json, os, sys",
  "sys.dont_write_bytecode = True",
  "spec = importlib.util.spec_from_file_location('ortools_server_under_test', sys.argv[1])",
  "server = importlib.util.module_from_spec(spec)",
  "spec.loader.exec_module(server)",
].join("\n");

function runPython(source: string, input: unknown = {}): unknown {
  const result = spawnSync(pythonPath, ["-c", `${pythonBootstrap}\n${source}`, serverPath], {
    encoding: "utf8",
    timeout: 20_000,
    env: { ...process.env, ROUTING_LAB_TEST_INPUT: JSON.stringify(input) },
  });
  const diagnostic = `Python bridge failed (${pythonPath})\n${result.error?.message ?? ""}\nstdout: ${result.stdout}\nstderr: ${result.stderr}`;
  // Sandboxed Node runners may report EPERM while closing pipes after a successful child exit.
  if (result.status !== 0 || !result.stdout.trim()) throw new Error(diagnostic);
  return JSON.parse(result.stdout.trim());
}

const matrix = [
  [0, 1, 50],
  [10, 0, 1],
  [10, 10, 0],
];
const solveDefaults = {
  matrix,
  nodeIds: ["a", "b", "c"],
  vehicleMetric: "duration",
  serviceTimesSeconds: [10, 20, 30],
  timeLimitSeconds: 1,
  firstSolutionStrategy: "PATH_CHEAPEST_ARC",
  localSearchMetaheuristic: "GREEDY_DESCENT",
};

describe("OR-Tools Python bridge route and status contracts", () => {
  it("mantém distância e serviço em campos separados sem somar metros a segundos", () => {
    const costs = runPython("print(json.dumps(server.cost_fields(1250, 60, 'distance'))) ") as Record<string, unknown>;

    expect(costs).toEqual({ vehicleMetric: "distance", vehicleCost: 1250, serviceCost: 60 });
    expect(costs).not.toHaveProperty("totalCost");
  });

  it("não inventa a unidade quando uma requisição legada não declara a métrica", () => {
    const costs = runPython("print(json.dumps(server.cost_fields(1250, 60)))") as Record<string, unknown>;

    expect(costs).toEqual({ vehicleCost: 1250, serviceCost: 60 });
    expect(costs).not.toHaveProperty("vehicleMetric");
  });

  it("rejeita metadado de métrica inválido sem precisar carregar o solver", () => {
    const response = runPython("print(json.dumps(server.solve_matrix_tsp({'vehicleMetric': 'time'})))") as Record<string, unknown>;

    expect(response.status).toBe("FAILED");
    expect(response.rawStatusName).toBe("INVALID_VEHICLE_METRIC");
    expect(response.vehicleMetric).toBeUndefined();
  });

  it("includes the fixed destination and charges every directed arc through it", () => {
    const response = runPython("print(json.dumps(server.solve_matrix_tsp(json.loads(os.environ['ROUTING_LAB_TEST_INPUT']))))", { ...solveDefaults, startIndex: 0, endIndex: 2 }) as {
      status: string;
      rawStatusName: string;
      sequence: string[];
      orderIndices: number[];
      vehicleCost: number;
      serviceCost: number;
      vehicleMetric?: string;
      totalCost?: number;
    };

    expect(["SUCCESS", "OPTIMAL"]).toContain(response.status);
    expect(response.status === "OPTIMAL").toBe(response.rawStatusName === "ROUTING_OPTIMAL");
    expect(response.sequence).toEqual(["a", "b", "c"]);
    expect(response.orderIndices).toEqual([0, 1, 2]);
    expect(response.vehicleCost).toBe(2);
    expect(response.serviceCost).toBe(60);
    expect(response.vehicleMetric).toBe("duration");
    expect(response.totalCost).toBeUndefined();
  });

  it("charges the final return-to-origin arc without duplicating the origin as a delivery", () => {
    const response = runPython("print(json.dumps(server.solve_matrix_tsp(json.loads(os.environ['ROUTING_LAB_TEST_INPUT']))))", { ...solveDefaults, startIndex: 0, endIndex: 0 }) as {
      status: string;
      rawStatusName: string;
      sequence: string[];
      orderIndices: number[];
      vehicleCost: number;
      serviceCost: number;
      vehicleMetric?: string;
      totalCost?: number;
    };

    expect(["SUCCESS", "OPTIMAL"]).toContain(response.status);
    expect(response.status === "OPTIMAL").toBe(response.rawStatusName === "ROUTING_OPTIMAL");
    expect(response.sequence).toHaveLength(3);
    expect(response.sequence[0]).toBe("a");
    expect(new Set(response.sequence)).toEqual(new Set(["a", "b", "c"]));
    expect(response.orderIndices).toHaveLength(3);
    expect(response.vehicleCost).toBe(12);
    expect(response.serviceCost).toBe(60);
    expect(response.totalCost).toBeUndefined();
  });

  it("does not add service time for an external start anchor", () => {
    const response = runPython("print(json.dumps(server.solve_matrix_tsp(json.loads(os.environ['ROUTING_LAB_TEST_INPUT']))))", {
      ...solveDefaults,
      nodeIds: ["external-start", "a", "b"],
      serviceTimesSeconds: [0, 20, 30],
      startIndex: 0,
      endIndex: null,
    }) as { status: string; rawStatusName: string; sequence: string[]; orderIndices: number[]; vehicleCost: number; serviceCost: number; vehicleMetric?: string; totalCost?: number };

    expect(["SUCCESS", "OPTIMAL"]).toContain(response.status);
    expect(response.sequence).toEqual(["external-start", "a", "b"]);
    expect(response.orderIndices).toEqual([0, 1, 2]);
    expect(response.vehicleCost).toBe(2);
    expect(response.serviceCost).toBe(50);
    expect(response.totalCost).toBeUndefined();
  });

  it("eco a métrica veicular solicitada sem misturá-la com segundos de serviço", () => {
    const response = runPython("print(json.dumps(server.solve_matrix_tsp(json.loads(os.environ['ROUTING_LAB_TEST_INPUT']))))", {
      ...solveDefaults,
      vehicleMetric: "distance",
      startIndex: 0,
      endIndex: 2,
    }) as { status: string; vehicleMetric?: string; vehicleCost: number; serviceCost: number; totalCost?: number };

    expect(["SUCCESS", "OPTIMAL"]).toContain(response.status);
    expect(response.vehicleMetric).toBe("distance");
    expect(response.vehicleCost).toBe(2);
    expect(response.serviceCost).toBe(60);
    expect(response.totalCost).toBeUndefined();
  });

  it("resolve ordens ótimas diferentes para matrizes assimétricas de tempo e distância", () => {
    const distance = runPython("print(json.dumps(server.solve_matrix_tsp(json.loads(os.environ['ROUTING_LAB_TEST_INPUT']))))", {
      matrix: [
        [0, 1, 10],
        [10, 0, 1],
        [10, 10, 0],
      ],
      nodeIds: ["a", "b", "c"],
      vehicleMetric: "distance",
      startIndex: 0,
      endIndex: null,
      timeLimitSeconds: 1,
    }) as { status: string; sequence: string[]; vehicleMetric?: string };
    const duration = runPython("print(json.dumps(server.solve_matrix_tsp(json.loads(os.environ['ROUTING_LAB_TEST_INPUT']))))", {
      matrix: [
        [0, 10, 1],
        [10, 0, 10],
        [10, 1, 0],
      ],
      nodeIds: ["a", "b", "c"],
      vehicleMetric: "duration",
      startIndex: 0,
      endIndex: null,
      timeLimitSeconds: 1,
    }) as { status: string; sequence: string[]; vehicleMetric?: string };

    expect(["SUCCESS", "OPTIMAL"]).toContain(distance.status);
    expect(["SUCCESS", "OPTIMAL"]).toContain(duration.status);
    expect(distance.sequence).toEqual(["a", "b", "c"]);
    expect(duration.sequence).toEqual(["a", "c", "b"]);
    expect(distance.vehicleMetric).toBe("distance");
    expect(duration.vehicleMetric).toBe("duration");
  });

  it("uses the installed OR-Tools enum names for every raw status code", () => {
    const statuses = runPython(`
enum = server.routing_enums_pb2.RoutingSearchStatus.DESCRIPTOR.enum_types_by_name["Value"]
print(json.dumps({
  "expected": [enum.values_by_number[index].name for index in range(8)],
  "actual": [server.STATUS_NAMES.get(index) for index in range(8)],
}))
`) as { expected: string[]; actual: (string | null)[] };

    expect(statuses.actual).toEqual(statuses.expected);
  });

  it("classifies partial, success, timeout, failure, infeasible, and unsolved distinctly", () => {
    const statuses = runPython(`
print(json.dumps([server.canonical_status(index) for index in range(8)]))
`) as string[];

    expect(statuses).toEqual(["NOT_SOLVED", "SUCCESS", "PARTIAL_SUCCESS", "FAILED", "TIMEOUT", "FAILED", "INFEASIBLE", "OPTIMAL"]);
  });

  it("describes partial solutions as feasible without claiming local optimality", () => {
    const diagnostic = runPython(`
print(json.dumps(server.solution_diagnostic(server.canonical_status(2), server.STATUS_NAMES[2])))
`) as string;

    expect(diagnostic).toContain("Solução viável retornada");
    expect(diagnostic).toContain("ótimo local não foi atingido");
    expect(diagnostic).not.toContain("global comprovado");
  });
});
