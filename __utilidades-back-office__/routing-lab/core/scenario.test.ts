import { describe, expect, it } from "vitest";
import { createIndividualScenario, validateScenario } from "./scenario";

describe("core/scenario - Normalização e Validação de Cenário Individual", () => {
  it("normaliza lista simples de entregas preservando ordem e atributos", () => {
    const scenario = createIndividualScenario({
      id: "cenario-teste-1",
      title: "Roteiro de Teste 1",
      deliveries: [
        {
          pointId: "P1",
          coordinate: { lat: -22.9, lng: -43.2 },
          packages: [{ id: "PKG-1", trackingNumber: "TRK-1" }],
        },
        {
          pointId: "P2",
          coordinate: { lat: -22.91, lng: -43.21 },
          packages: [{ id: "PKG-2", trackingNumber: "TRK-2" }],
        },
      ],
    });

    expect(scenario.id).toBe("cenario-teste-1");
    expect(scenario.deliveries).toHaveLength(2);
    expect(scenario.importedOrder).toEqual(["del_P1", "del_P2"]);
    expect(scenario.deliveries[0].packages).toHaveLength(1);
    expect(scenario.deliveries[0].roadProjection.position).toEqual({ lat: -22.9, lng: -43.2 });
    expect(validateScenario(scenario)).toEqual([]);
  });

  it("consolida múltiplos pacotes no mesmo pointId na mesma entrega individual", () => {
    const scenario = createIndividualScenario({
      id: "cenario-multi-pct",
      title: "Múltiplos pacotes mesmo endereço",
      deliveries: [
        {
          pointId: "P1",
          coordinate: { lat: -22.9, lng: -43.2 },
          packages: [{ id: "PKG-1" }, { id: "PKG-2" }],
        },
        {
          pointId: "P1", // repetido
          coordinate: { lat: -22.9, lng: -43.2 },
          packages: [{ id: "PKG-3" }],
        },
      ],
    });

    expect(scenario.deliveries).toHaveLength(1);
    expect(scenario.deliveries[0].packages).toHaveLength(3);
    expect(scenario.deliveries[0].packages.map((p) => p.id)).toEqual(["PKG-1", "PKG-2", "PKG-3"]);
    expect(scenario.importedOrder).toEqual(["del_P1"]);
    expect(validateScenario(scenario)).toEqual([]);
  });

  it("detecta erros quando o cenário é vazio ou possui IDs inválidos", () => {
    const emptyScenario = createIndividualScenario({
      id: " ",
      title: "Vazio",
      deliveries: [],
    });

    const errors = validateScenario(emptyScenario);
    expect(errors).toContain("Cenário possui ID vazio.");
    expect(errors).toContain("Cenário não possui nenhuma entrega.");
  });

  it("valida endpoints fixos com IDs existentes e rejeita IDs inexistentes", () => {
    const scenario = createIndividualScenario({
      id: "cenario-endpoints",
      title: "Teste Endpoints",
      deliveries: [
        { pointId: "A", coordinate: { lat: -22.9, lng: -43.2 } },
        { pointId: "B", coordinate: { lat: -22.91, lng: -43.21 } },
      ],
      endpoints: {
        start: { kind: "fixedDelivery", deliveryId: "del_A" },
        end: { kind: "fixedDelivery", deliveryId: "del_INEXISTENTE" },
      },
    });

    const errors = validateScenario(scenario);
    expect(errors).toContain("Fim fixo especifica deliveryId inexistente no cenário.");
  });

  it("rejeita mesma entrega como início e fim fixos quando N > 1", () => {
    const scenario = createIndividualScenario({
      id: "cenario-endpoints-conflito",
      title: "Conflito Endpoints",
      deliveries: [
        { pointId: "A", coordinate: { lat: -22.9, lng: -43.2 } },
        { pointId: "B", coordinate: { lat: -22.91, lng: -43.21 } },
      ],
      endpoints: {
        start: { kind: "fixedDelivery", deliveryId: "del_A" },
        end: { kind: "fixedDelivery", deliveryId: "del_A" },
      },
    });

    const errors = validateScenario(scenario);
    expect(errors).toContain("Mesma entrega fixada como início e fim com mais de 1 entrega no cenário (use política returnToOrigin).");
  });
});
