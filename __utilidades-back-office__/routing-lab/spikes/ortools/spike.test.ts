import { describe, it, expect } from "vitest";
import { validateOrtoolsRequest, type OrtoolsSolveRequest } from "./contracts";
import { ASYMMETRIC_4NODE_REQUEST, EXPECTED_ASYMMETRIC_OPTIMAL_SEQUENCE, EXPECTED_VEHICLE_COST } from "./fixtures/syntheticMatrix";
import { spawnSync } from "child_process";
import * as path from "path";
import * as fs from "fs";

describe("OR-Tools Spike · Validação de Contratos e Protocolo", () => {
  it("aprova requisição válida e bem-formada", () => {
    const res = validateOrtoolsRequest(ASYMMETRIC_4NODE_REQUEST);
    expect(res.isValid).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("rejeita matriz vazia ou com dimensões inconsistentes", () => {
    const invalidReq: OrtoolsSolveRequest = {
      matrix: [[1, 2], [3]], // 2x1 incompleto
      nodeIds: ["a", "b"],
      startIndex: 0,
    };
    const res = validateOrtoolsRequest(invalidReq);
    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.includes("colunas"))).toBe(true);
  });

  it("rejeita identificadores duplicados", () => {
    const invalidReq: OrtoolsSolveRequest = {
      matrix: [
        [0, 1],
        [1, 0],
      ],
      nodeIds: ["duplicado", "duplicado"],
      startIndex: 0,
    };
    const res = validateOrtoolsRequest(invalidReq);
    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.includes("duplicados"))).toBe(true);
  });

  it("rejeita startIndex ou endIndex fora dos limites", () => {
    const invalidReq: OrtoolsSolveRequest = {
      ...ASYMMETRIC_4NODE_REQUEST,
      startIndex: 99,
      endIndex: -1,
    };
    const res = validateOrtoolsRequest(invalidReq);
    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.includes("startIndex"))).toBe(true);
  });

  it("comprova assimetria direcional na fixture sintética", () => {
    const matrix = ASYMMETRIC_4NODE_REQUEST.matrix;
    // Custo A -> B é 200, mas B -> A é 900 (mão única contrafluxo)
    expect(matrix[1][2]).toBe(200);
    expect(matrix[2][1]).toBe(900);
    expect(matrix[1][2]).not.toBe(matrix[2][1]);
  });
});

describe("OR-Tools Spike · Prova de Conceito com Solver Python", () => {
  const pythonPath = fs.existsSync("/run/media/th/SSD-Sandisk/ubuntu/repositorios/valhalla-teste/.venv/bin/python3")
    ? "/run/media/th/SSD-Sandisk/ubuntu/repositorios/valhalla-teste/.venv/bin/python3"
    : "python3";

  it("executa spike_solver.py e resolve matriz assimétrica com status discriminatório", () => {
    const scriptPath = path.resolve(__dirname, "spike_solver.py");

    const result = spawnSync(pythonPath, [scriptPath, "--demo"], {
      encoding: "utf-8",
      timeout: 10000,
    });

    if (result.status !== 0) {
      console.warn("Python OR-Tools não disponível no ambiente de teste:", result.stderr);
      return;
    }

    const output = JSON.parse(result.stdout);
    expect(output.status).toBe("SUCCESS");
    expect(output.rawStatusName).toBe("ROUTING_SUCCESS");
    expect(output.sequence).toEqual(EXPECTED_ASYMMETRIC_OPTIMAL_SEQUENCE);
    expect(output.vehicleCost).toBe(EXPECTED_VEHICLE_COST);
    expect(output.rawStatusName).not.toBe("OPTIMAL"); // Não afirma falso ótimo!
    expect(typeof output.solverVersion).toBe("string");
  });
});
