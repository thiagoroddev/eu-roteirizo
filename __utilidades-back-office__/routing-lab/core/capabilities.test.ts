import { describe, expect, it } from "vitest";
import { ADAPTED_GROUPED_CAPABILITIES, checkRecipeCompatibility, DEFAULT_INDIVIDUAL_CAPABILITIES, NATIVE_GROUPED_CAPABILITIES } from "./capabilities";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { FormulaDefinition } from "../formulas/definition";

describe("core/capabilities.ts - Verificação de Capacidades e Compatibilidade Contextual", () => {
  it("modo individual é compatível para receitas individuais e rejeita receitas de paradas", () => {
    const resIndividual = checkRecipeCompatibility(DEFAULT_INDIVIDUAL_CAPABILITIES, {
      requestedMode: "individual",
    });
    expect(resIndividual.isCompatible).toBe(true);
    expect(resIndividual.effectiveMode).toBe("individual");
    expect(resIndividual.strategy).toBe("individual");

    const resAdapted = checkRecipeCompatibility(ADAPTED_GROUPED_CAPABILITIES, {
      requestedMode: "individual",
    });
    expect(resAdapted.isCompatible).toBe(false);
    expect(resAdapted.reason).toContain("Receita exclusiva para modalidade de agrupamento prévio (paradas)");
    expect(resAdapted.strategy).toBe("incompatible");

    const resNative = checkRecipeCompatibility(NATIVE_GROUPED_CAPABILITIES, {
      requestedMode: "individual",
    });
    expect(resNative.isCompatible).toBe(false);
    expect(resNative.strategy).toBe("incompatible");
  });

  it("receita com grouping: none rejeita modo agrupado", () => {
    const res = checkRecipeCompatibility(DEFAULT_INDIVIDUAL_CAPABILITIES, {
      requestedMode: "grouped",
      hasPedestrianData: true,
      objectiveFormula: PRESET_MODELED_TIME,
    });
    expect(res.isCompatible).toBe(false);
    expect(res.reason).toContain("capacidade declarada: none");
    expect(res.strategy).toBe("incompatible");
  });

  it("caminhada omitida ou objetivo incompatível impede modo operacional agrupado", () => {
    // PRESET_VEHICLE_DISTANCE só contém veículo (sem termos pedestres)
    const resSemCaminhada = checkRecipeCompatibility(ADAPTED_GROUPED_CAPABILITIES, {
      requestedMode: "grouped",
      hasPedestrianData: true,
      objectiveFormula: PRESET_VEHICLE_DISTANCE,
    });
    expect(resSemCaminhada.isCompatible).toBe(false);
    expect(resSemCaminhada.reason).toContain("Caminhada omitida ou desativada no objetivo local");

    // Fórmula com termo de caminhada presente mas com peso zero ou desativado
    const formulaCaminhadaDesativada: FormulaDefinition = {
      id: "custom-no-walk",
      revision: 1,
      name: "Tempo sem caminhada ativa",
      description: "Teste sem caminhada ativa",
      unit: "seconds",
      terms: [
        { metric: "vehicleTravelSeconds", weight: 1.0, enabled: true },
        { metric: "walkingSeconds", weight: 1.0, enabled: false }, // desativado!
      ],
    };
    const resDesativada = checkRecipeCompatibility(ADAPTED_GROUPED_CAPABILITIES, {
      requestedMode: "grouped",
      hasPedestrianData: true,
      objectiveFormula: formulaCaminhadaDesativada,
    });
    expect(resDesativada.isCompatible).toBe(false);
    expect(resDesativada.reason).toContain("Caminhada omitida ou desativada no objetivo local");

    // Fórmula com termo de caminhada ativo e ponderado deve ser aceita
    const resComCaminhada = checkRecipeCompatibility(ADAPTED_GROUPED_CAPABILITIES, {
      requestedMode: "grouped",
      hasPedestrianData: true,
      objectiveFormula: PRESET_MODELED_TIME,
    });
    expect(resComCaminhada.isCompatible).toBe(true);
    expect(resComCaminhada.strategy).toBe("adapted");
  });

  it("capacidade existente não encobre dados pedestres indisponíveis", () => {
    // Receita declara grouping: "adapted", mas o cenário não possui dados de malha pedestre
    const res = checkRecipeCompatibility(ADAPTED_GROUPED_CAPABILITIES, {
      requestedMode: "grouped",
      hasPedestrianData: false, // dados indisponíveis!
      objectiveFormula: PRESET_MODELED_TIME,
    });
    expect(res.isCompatible).toBe(false);
    expect(res.reason).toContain("Dados de rede pedestre indisponíveis no cenário");
    expect(res.strategy).toBe("incompatible");

    // Mesma situação para receita nativa
    const resNative = checkRecipeCompatibility(NATIVE_GROUPED_CAPABILITIES, {
      requestedMode: "grouped",
      hasPedestrianData: false,
      objectiveFormula: PRESET_MODELED_TIME,
    });
    expect(resNative.isCompatible).toBe(false);
    expect(resNative.reason).toContain("Dados de rede pedestre indisponíveis no cenário");
  });

  it("receita que forma as próprias paradas roda no modo individual", () => {
    const formsOwnStops = { ...NATIVE_GROUPED_CAPABILITIES, formsOwnStops: true };
    const individual = checkRecipeCompatibility(formsOwnStops, { requestedMode: "individual" });
    expect(individual.isCompatible).toBe(true);
    expect(individual.effectiveMode).toBe("grouped");
    expect(individual.strategy).toBe("native");

    const grouped = checkRecipeCompatibility(formsOwnStops, { requestedMode: "grouped", hasPedestrianData: true, objectiveFormula: PRESET_MODELED_TIME });
    expect(grouped.isCompatible).toBe(true);
    expect(grouped.strategy).toBe("native");

    // As demais receitas de paradas continuam fora do modo individual.
    expect(checkRecipeCompatibility(NATIVE_GROUPED_CAPABILITIES, { requestedMode: "individual" }).isCompatible).toBe(false);
  });

  it("diferencia estratégia adaptada de nativa quando compatível", () => {
    const resAdapted = checkRecipeCompatibility(ADAPTED_GROUPED_CAPABILITIES, {
      requestedMode: "grouped",
      hasPedestrianData: true,
      objectiveFormula: PRESET_MODELED_TIME,
    });
    expect(resAdapted.isCompatible).toBe(true);
    expect(resAdapted.strategy).toBe("adapted");

    const resNative = checkRecipeCompatibility(NATIVE_GROUPED_CAPABILITIES, {
      requestedMode: "grouped",
      hasPedestrianData: true,
      objectiveFormula: PRESET_MODELED_TIME,
    });
    expect(resNative.isCompatible).toBe(true);
    expect(resNative.strategy).toBe("native");
  });
});
