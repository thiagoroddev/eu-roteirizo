import { describe, expect, it } from "vitest";
import type { CanonicalRouteMetrics } from "../core/types";
import type { FormulaDefinition } from "./definition";
import { evaluateFormula } from "./evaluate";
import { ALL_CANONICAL_PRESETS, PRESET_MODELED_TIME, PRESET_SPIKE003_HYPOTHESIS, PRESET_VEHICLE_DISTANCE } from "./presets";
import { validateFormula } from "./validate";

const mockMetrics: CanonicalRouteMetrics = {
  vehicleDistanceMeters: 5000,
  vehicleTravelSeconds: 600,
  walkStreetMeters: 200,
  estimatedAccessMeters: 300,
  walkingSeconds: 416.67,
  serviceSeconds: 300,
  stopOverheadSeconds: 150,
  stopCount: 5,
  deliveryCount: 5,
  packageCount: 8,
  waitSeconds: 0,
  totalModeledTimeSeconds: 1466.67,
};

describe("formulas - Definição, Validação e Avaliação de Fórmulas", () => {
  describe("validateFormula", () => {
    it("valida com sucesso todos os presets canônicos", () => {
      for (const preset of ALL_CANONICAL_PRESETS) {
        const res = validateFormula(preset);
        expect(res.isValid).toBe(true);
        expect(res.errors).toHaveLength(0);
      }
    });

    it("emite aviso técnico ao utilizar o termo constante stopCount", () => {
      const res = validateFormula(PRESET_SPIKE003_HYPOTHESIS);
      expect(res.isValid).toBe(true);
      expect(res.warnings.some((w) => w.includes("stopCount"))).toBe(true);
    });

    it("rejeita fórmulas com pesos negativos ou termos vazios", () => {
      const invalidFormula: FormulaDefinition = {
        id: "invalid-f",
        revision: 1,
        name: "Inválida",
        description: "Teste",
        unit: "points",
        terms: [{ metric: "vehicleDistanceMeters", weight: -10 }],
      };
      const res = validateFormula(invalidFormula);
      expect(res.isValid).toBe(false);
      expect(res.errors[0]).toContain("não pode ser negativo");
    });

    it("rejeita fórmulas sem nenhum termo com peso positivo", () => {
      const zeroFormula: FormulaDefinition = {
        id: "zero-f",
        revision: 1,
        name: "Zero",
        description: "Teste",
        unit: "meters",
        terms: [{ metric: "vehicleDistanceMeters", weight: 0 }],
      };
      const res = validateFormula(zeroFormula);
      expect(res.isValid).toBe(false);
      expect(res.errors[0]).toContain("nenhum termo com peso maior que zero");
    });
  });

  describe("evaluateFormula", () => {
    it("avalia o preset de distância pura retornando os metros veiculares", () => {
      const res = evaluateFormula(mockMetrics, PRESET_VEHICLE_DISTANCE);
      expect(res.score).toBe(5000);
      expect(res.unit).toBe("meters");
      expect(res.terms).toHaveLength(1);
      expect(res.terms[0].contribution).toBe(5000);
    });

    it("avalia o preset de tempo modelado somando todas as parcelas de tempo", () => {
      const res = evaluateFormula(mockMetrics, PRESET_MODELED_TIME);
      // 600 + 416.67 + 300 + 150 + 0 = 1466.67
      expect(res.score).toBeCloseTo(1466.67, 1);
      expect(res.unit).toBe("seconds");
    });

    it("avalia a hipótese da SPIKE-003 decompondo penalidade de parada e caminhada", () => {
      const res = evaluateFormula(mockMetrics, PRESET_SPIKE003_HYPOTHESIS);
      // 5000 + (5 * 400 = 2000) + (300 * 0.5 = 150) + (200 * 0.5 = 100) = 7250 metros equivalentes
      expect(res.score).toBe(7250);
      expect(res.unit).toBe("meters");

      const stopTerm = res.terms.find((t) => t.metric === "stopCount");
      expect(stopTerm?.contribution).toBe(2000);
    });

    it("propaga score Infinity quando alguma métrica avaliada for infinita (perna faltante)", () => {
      const brokenMetrics: CanonicalRouteMetrics = {
        ...mockMetrics,
        vehicleDistanceMeters: Infinity,
      };
      const res = evaluateFormula(brokenMetrics, PRESET_VEHICLE_DISTANCE);
      expect(res.score).toBe(Infinity);
    });
  });
});
