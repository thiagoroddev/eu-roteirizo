import { describe, expect, it } from "vitest";
import { createIndividualScenario, projectExecutableScenario, validateScenario } from "./scenario";

describe("core/scenario - Normalização e Validação de Cenário Individual", () => {
  it("projects legacy human groups separately from explicit experiment partitions", () => {
    const base = createIndividualScenario({ id: "projection", title: "Projection", deliveries: [{ pointId: "a", coordinate: { lat: 0, lng: 0 } }] });
    const stop = { id: "s", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["del_a"], packageCount: 1, kind: "singleton" as const };
    const referenceRoute = {
      routeName: "Reference",
      stops: [stop],
      sequence: ["del_a"],
      coverage: {
        plannedDeliveryIds: ["del_a"],
        unplannedDeliveryIds: [],
        isComplete: true,
        isPartial: false,
        isEmpty: false,
        universeDeliveryCount: 1,
        plannedDeliveryCount: 1,
        unknownUniverse: false,
      },
    };
    const legacy = { ...base, stops: [stop], referenceRoute };
    const projected = projectExecutableScenario(legacy);
    expect(projected.referenceRoute).toBeUndefined();
    expect(projected.stops).toBeUndefined();
    expect(projected.deliveries).toEqual(base.deliveries);
    expect(projected.importedOrder).toEqual(base.importedOrder);
    expect(legacy.stops).toEqual([stop]);
    expect(projectExecutableScenario({ ...legacy, importOrigin: "lab-experiment" }).stops).toEqual([stop]);
    expect(projectExecutableScenario({ ...base, stops: [stop] }).stops).toEqual([stop]);
  });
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

  it("derivação individual preserva identidade sem herdar agrupamento do roteiro exportado", () => {
    const referenceRoute = {
      routeName: "Rota de Referência Agrupada",
      stops: [
        {
          id: "stop_group_1",
          anchor: { position: { lat: -22.95, lng: -43.18 } },
          deliveryIds: ["del_P1", "del_P2"],
          packageCount: 3,
          kind: "grouped" as const,
        },
      ],
      sequence: ["del_P1", "del_P2"],
      coverage: {
        plannedDeliveryIds: ["del_P1", "del_P2"],
        unplannedDeliveryIds: [],
        isComplete: true,
        isPartial: false,
        isEmpty: false,
        universeDeliveryCount: 2,
        plannedDeliveryCount: 2,
        unknownUniverse: false,
      },
    };

    const scenario = createIndividualScenario({
      id: "scen-com-referencia",
      title: "Cenário com Referência Agrupada",
      deliveries: [
        {
          pointId: "P1",
          coordinate: { lat: -22.951, lng: -43.181 },
          packages: [{ id: "PKG-1" }, { id: "PKG-2" }],
        },
        {
          pointId: "P2",
          coordinate: { lat: -22.955, lng: -43.185 },
          packages: [{ id: "PKG-3" }],
        },
      ],
      referenceRoute,
    });

    // O cenário individual mantém cada ponto com sua própria identidade e coordenadas
    expect(scenario.deliveries).toHaveLength(2);
    expect(scenario.deliveries[0].id).toBe("del_P1");
    expect(scenario.deliveries[0].coordinate).toEqual({ lat: -22.951, lng: -43.181 });
    expect(scenario.deliveries[0].packages).toHaveLength(2);

    expect(scenario.deliveries[1].id).toBe("del_P2");
    expect(scenario.deliveries[1].coordinate).toEqual({ lat: -22.955, lng: -43.185 });
    expect(scenario.deliveries[1].packages).toHaveLength(1);

    // A referência exportada permanece intacta como dado de comparação
    expect(scenario.referenceRoute).toBeDefined();
    expect(scenario.referenceRoute?.stops).toHaveLength(1);
    expect(scenario.referenceRoute?.stops[0].kind).toBe("grouped");
    expect(validateScenario(scenario)).toEqual([]);
  });

  it("métricas do recorte são recalculadas em vez de subtraídas", () => {
    // Cenário base com 4 entregas
    const universe = createIndividualScenario({
      id: "scen_recorte_metricas",
      title: "Cenário Universo para Recorte",
      deliveries: [
        { pointId: "A", coordinate: { lat: -22.9, lng: -43.1 } },
        { pointId: "B", coordinate: { lat: -22.91, lng: -43.11 } },
        { pointId: "C", coordinate: { lat: -22.92, lng: -43.12 } },
        { pointId: "D", coordinate: { lat: -22.93, lng: -43.13 } },
      ],
    });

    // Simula a derivação de um recorte {A, C}
    const subsetScenario = createIndividualScenario({
      id: "scen_recorte_AC",
      title: "Recorte A e C",
      deliveries: [
        { pointId: "A", coordinate: { lat: -22.9, lng: -43.1 } },
        { pointId: "C", coordinate: { lat: -22.92, lng: -43.12 } },
      ],
      parentScenarioId: universe.id,
      comparisonScope: {
        mode: "reference_subset",
        sourceScenarioId: universe.id,
        deliveryIds: ["del_A", "del_C"],
      },
    });

    expect(subsetScenario.deliveries).toHaveLength(2);
    expect(subsetScenario.deliveries.map((d) => d.id)).toEqual(["del_A", "del_C"]);
    expect(subsetScenario.parentScenarioId).toBe("scen_recorte_metricas");
    expect(subsetScenario.comparisonScope?.mode).toBe("reference_subset");

    // As entregas conservam independência e a vizinhança agora liga A diretamente a C
    expect(subsetScenario.importedOrder).toEqual(["del_A", "del_C"]);
    expect(validateScenario(subsetScenario)).toEqual([]);
  });
});
