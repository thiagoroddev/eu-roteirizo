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
  serviceTimesSeconds: [10, 20, 30],
  timeLimitSeconds: 1,
  firstSolutionStrategy: "PATH_CHEAPEST_ARC",
  localSearchMetaheuristic: "GREEDY_DESCENT",
};

describe("OR-Tools Python bridge route and status contracts", () => {
  it("includes the fixed destination and charges every directed arc through it", () => {
    const response = runPython("print(json.dumps(server.solve_matrix_tsp(json.loads(os.environ['ROUTING_LAB_TEST_INPUT']))))", { ...solveDefaults, startIndex: 0, endIndex: 2 }) as {
      status: string;
      rawStatusName: string;
      sequence: string[];
      orderIndices: number[];
      vehicleCost: number;
      serviceCost: number;
      totalCost: number;
    };

    expect(["SUCCESS", "OPTIMAL"]).toContain(response.status);
    expect(response.status === "OPTIMAL").toBe(response.rawStatusName === "ROUTING_OPTIMAL");
    expect(response.sequence).toEqual(["a", "b", "c"]);
    expect(response.orderIndices).toEqual([0, 1, 2]);
    expect(response.vehicleCost).toBe(2);
    expect(response.serviceCost).toBe(60);
    expect(response.totalCost).toBe(62);
  });

  it("charges the final return-to-origin arc without duplicating the origin as a delivery", () => {
    const response = runPython("print(json.dumps(server.solve_matrix_tsp(json.loads(os.environ['ROUTING_LAB_TEST_INPUT']))))", { ...solveDefaults, startIndex: 0, endIndex: 0 }) as {
      status: string;
      rawStatusName: string;
      sequence: string[];
      orderIndices: number[];
      vehicleCost: number;
      serviceCost: number;
      totalCost: number;
    };

    expect(["SUCCESS", "OPTIMAL"]).toContain(response.status);
    expect(response.status === "OPTIMAL").toBe(response.rawStatusName === "ROUTING_OPTIMAL");
    expect(response.sequence).toHaveLength(3);
    expect(response.sequence[0]).toBe("a");
    expect(new Set(response.sequence)).toEqual(new Set(["a", "b", "c"]));
    expect(response.orderIndices).toHaveLength(3);
    expect(response.vehicleCost).toBe(12);
    expect(response.serviceCost).toBe(60);
    expect(response.totalCost).toBe(72);
  });

  it("does not add service time for an external start anchor", () => {
    const response = runPython("print(json.dumps(server.solve_matrix_tsp(json.loads(os.environ['ROUTING_LAB_TEST_INPUT']))))", {
      ...solveDefaults,
      nodeIds: ["external-start", "a", "b"],
      serviceTimesSeconds: [0, 20, 30],
      startIndex: 0,
      endIndex: null,
    }) as { status: string; rawStatusName: string; sequence: string[]; orderIndices: number[]; vehicleCost: number; serviceCost: number; totalCost: number };

    expect(["SUCCESS", "OPTIMAL"]).toContain(response.status);
    expect(response.sequence).toEqual(["external-start", "a", "b"]);
    expect(response.orderIndices).toEqual([0, 1, 2]);
    expect(response.vehicleCost).toBe(2);
    expect(response.serviceCost).toBe(50);
    expect(response.totalCost).toBe(52);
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
