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

    it("rejeita dimensão incompatível e número não finito", () => {
      // 1. Peso não finito (NaN / Infinity)
      const nanFormula: FormulaDefinition = {
        id: "nan-f",
        revision: 1,
        name: "NaN Formula",
        description: "Teste",
        unit: "meters",
        terms: [{ metric: "vehicleDistanceMeters", weight: NaN }],
      };
      const resNaN = validateFormula(nanFormula);
      expect(resNaN.isValid).toBe(false);
      expect(resNaN.errors.some((e) => e.includes("número finito"))).toBe(true);

      // 2. Peso negativo
      const negFormula: FormulaDefinition = {
        id: "neg-f",
        revision: 1,
        name: "Negativa",
        description: "Teste",
        unit: "seconds",
        terms: [{ metric: "vehicleTravelSeconds", weight: -2.5 }],
      };
      const resNeg = validateFormula(negFormula);
      expect(resNeg.isValid).toBe(false);
      expect(resNeg.errors.some((e) => e.includes("não pode ser negativo"))).toBe(true);

      // 3. Métrica desconhecida fora do catálogo
      const unknownFormula: FormulaDefinition = {
        id: "unknown-f",
        revision: 1,
        name: "Desconhecida",
        description: "Teste",
        unit: "points",
        terms: [{ metric: "teleportationMinutes", weight: 1.0 }],
      };
      const resUnknown = validateFormula(unknownFormula);
      expect(resUnknown.isValid).toBe(false);
      expect(resUnknown.errors.some((e) => e.includes("Métrica desconhecida"))).toBe(true);

      // 4. Termo obrigatório desativado ou com peso zero
      const disabledMandatory: FormulaDefinition = {
        id: "mand-f",
        revision: 1,
        name: "Obrigatório Desativado",
        description: "Teste",
        unit: "meters",
        terms: [
          { metric: "vehicleDistanceMeters", weight: 1.0, isMandatory: true, enabled: false },
          { metric: "walkStreetMeters", weight: 0.5, enabled: true },
        ],
      };
      const resMand = validateFormula(disabledMandatory);
      expect(resMand.isValid).toBe(false);
      expect(resMand.errors.some((e) => e.includes("termo obrigatório") && e.includes("não pode ser desativado"))).toBe(true);

      const zeroMandatory: FormulaDefinition = {
        id: "mand-zero-f",
        revision: 1,
        name: "Obrigatório Zerado",
        description: "Teste",
        unit: "meters",
        terms: [
          { metric: "vehicleDistanceMeters", weight: 0, isMandatory: true, enabled: true },
          { metric: "walkStreetMeters", weight: 0.5, enabled: true },
        ],
      };
      const resZeroMand = validateFormula(zeroMandatory);
      expect(resZeroMand.isValid).toBe(false);
      expect(resZeroMand.errors.some((e) => e.includes("termo obrigatório") && e.includes("não pode ter peso zero"))).toBe(true);
    });

    it("preset de tempo rejeita agregado e componente sobrepostos", () => {
      // Fórmula com totalModeledTimeSeconds E vehicleTravelSeconds ativos simultaneamente
      const overlappingFormula: FormulaDefinition = {
        id: "overlap-time-f",
        revision: 1,
        name: "Sobreposição de Tempo",
        description: "Agregado e componente juntos geram dupla contagem",
        unit: "seconds",
        terms: [
          { metric: "totalModeledTimeSeconds", weight: 1.0, enabled: true },
          { metric: "vehicleTravelSeconds", weight: 1.0, enabled: true },
        ],
      };

      const res = validateFormula(overlappingFormula);
      expect(res.isValid).toBe(false);
      expect(res.errors.some((e) => e.includes("sobreposição") && e.includes("totalModeledTimeSeconds") && e.includes("vehicleTravelSeconds"))).toBe(true);

      // Se o componente estiver desativado (enabled: false), não há sobreposição ativa
      const resolvedFormula: FormulaDefinition = {
        ...overlappingFormula,
        terms: [
          { metric: "totalModeledTimeSeconds", weight: 1.0, enabled: true },
          { metric: "vehicleTravelSeconds", weight: 1.0, enabled: false },
        ],
      };
      const resResolved = validateFormula(resolvedFormula);
      expect(resResolved.isValid).toBe(true);
    });
  });

  describe("evaluateFormula", () => {
    it("avalia o preset de distância pura retornando os metros veiculares", () => {
      const res = evaluateFormula(mockMetrics, PRESET_VEHICLE_DISTANCE);
      expect(res.score).toBe(5000);
      expect(res.unit).toBe("meters");
      expect(res.status).toBe("available");
      expect(res.terms).toHaveLength(1);
      expect(res.terms[0].contribution).toBe(5000);
    });

    it("avalia o preset de tempo modelado somando todas as parcelas de tempo", () => {
      const res = evaluateFormula(mockMetrics, PRESET_MODELED_TIME);
      // 600 + 416.67 + 300 + 150 + 0 = 1466.67
      expect(res.score).toBeCloseTo(1466.67, 1);
      expect(res.unit).toBe("seconds");
      expect(res.status).toBe("available");
    });

    it("avalia a hipótese da SPIKE-003 decompondo penalidade de parada e caminhada", () => {
      const res = evaluateFormula(mockMetrics, PRESET_SPIKE003_HYPOTHESIS);
      // 5000 + (5 * 400 = 2000) + (300 * 0.5 = 150) + (200 * 0.5 = 100) = 7250 metros equivalentes
      expect(res.score).toBe(7250);
      expect(res.unit).toBe("meters");
      expect(res.status).toBe("available");

      const stopTerm = res.terms.find((t) => t.metric === "stopCount");
      expect(stopTerm?.contribution).toBe(2000);
    });

    it("identifica objetivo local e avaliação comum sem confundir seus scores", () => {
      // Objetivo local de uma heurística que busca minimizar condução com forte penalidade em paradas
      const localObjective: FormulaDefinition = {
        id: "local-nn-objective",
        revision: 1,
        name: "Objetivo Local NN",
        description: "Fórmula de busca local da heurística",
        unit: "points",
        role: "local_objective",
        terms: [
          { metric: "vehicleDistanceMeters", weight: 1.0, enabled: true },
          { metric: "stopCount", weight: 500.0, enabled: true },
        ],
      };

      // Avaliação comum padronizada da rodada (tempo modelado)
      const commonEvaluation: FormulaDefinition = {
        ...PRESET_MODELED_TIME,
        role: "common_evaluation",
      };

      const localResult = evaluateFormula(mockMetrics, localObjective);
      const commonResult = evaluateFormula(mockMetrics, commonEvaluation);

      // Scores e unidades estritamente independentes
      expect(localResult.score).toBe(5000 + 5 * 500); // 7500
      expect(localResult.unit).toBe("points");
      expect(localObjective.role).toBe("local_objective");

      expect(commonResult.score).toBeCloseTo(1466.67, 1);
      expect(commonResult.unit).toBe("seconds");
      expect(commonEvaluation.role).toBe("common_evaluation");
    });

    it("peso zero dispensa métrica ausente e peso ativo torna score indisponível", () => {
      // Solução onde walkingSeconds não pôde ser calculada (ausente / undefined)
      const partialMetrics: Record<string, number | undefined> = {
        vehicleDistanceMeters: 3000,
        vehicleTravelSeconds: 400,
        serviceSeconds: 120,
        stopOverheadSeconds: 60,
        waitSeconds: 0,
        walkingSeconds: undefined, // Ausente
      };

      // Caso 1: Fórmula com walkingSeconds desativado (enabled: false) ou com peso zero
      const formulaWithZeroOrDisabled: FormulaDefinition = {
        id: "formula-dispensa",
        revision: 1,
        name: "Dispensa Caminhada Ausente",
        description: "Não exige caminhada",
        unit: "seconds",
        terms: [
          { metric: "vehicleTravelSeconds", weight: 1.0, enabled: true },
          { metric: "serviceSeconds", weight: 1.0, enabled: true },
          { metric: "walkingSeconds", weight: 0.0, enabled: true }, // peso zero dispensa
        ],
      };

      const resDispensa = evaluateFormula(partialMetrics, formulaWithZeroOrDisabled);
      expect(resDispensa.status).toBe("available");
      expect(resDispensa.score).toBe(520); // 400 + 120

      // Caso 2: Fórmula com walkingSeconds ativo e peso positivo
      const formulaExigeCaminhada: FormulaDefinition = {
        id: "formula-exige",
        revision: 1,
        name: "Exige Caminhada",
        description: "Requer caminhada",
        unit: "seconds",
        terms: [
          { metric: "vehicleTravelSeconds", weight: 1.0, enabled: true },
          { metric: "walkingSeconds", weight: 1.0, enabled: true }, // Ativo e positivo
        ],
      };

      const resIndisponivel = evaluateFormula(partialMetrics, formulaExigeCaminhada);
      expect(resIndisponivel.status).toBe("unavailable");
      expect(resIndisponivel.score).toBe(Infinity);
      expect(resIndisponivel.unavailableReason).toContain('Métrica ativa "walkingSeconds" ausente ou não comprovada');
    });

    it("alternar termo preserva peso e não exige métrica desativada", () => {
      const metricsWithoutWalk: Record<string, number | undefined> = {
        vehicleTravelSeconds: 500,
        walkingSeconds: undefined,
      };

      const formulaWithDisabledTerm: FormulaDefinition = {
        id: "disabled-walk-f",
        revision: 1,
        name: "Caminhada Desativada Preservando Peso",
        description: "Teste",
        unit: "seconds",
        terms: [
          { metric: "vehicleTravelSeconds", weight: 1.0, enabled: true },
          { metric: "walkingSeconds", weight: 2.5, enabled: false }, // Desativado com peso 2.5 preservado
        ],
      };

      const res = evaluateFormula(metricsWithoutWalk, formulaWithDisabledTerm);
      expect(res.status).toBe("available");
      expect(res.score).toBe(500);

      const walkTerm = res.terms.find((t) => t.metric === "walkingSeconds");
      expect(walkTerm?.enabled).toBe(false);
      expect(walkTerm?.weight).toBe(2.5); // Peso 2.5 preservado
      expect(walkTerm?.contribution).toBe(0);
    });

    it("propaga score Infinity quando alguma métrica avaliada for infinita (perna faltante)", () => {
      const brokenMetrics: CanonicalRouteMetrics = {
        ...mockMetrics,
        vehicleDistanceMeters: Infinity,
      };
      const res = evaluateFormula(brokenMetrics, PRESET_VEHICLE_DISTANCE);
      expect(res.score).toBe(Infinity);
      expect(res.status).toBe("unavailable");
    });
  });
});
