import { describe, expect, it } from "vitest";
import type { NormalizedDelivery, RouteLeg, Scenario, ScenarioEndpoints } from "./types";
import { validateComparisonScope, validateGroupingPartition, validateOperationalConstraints, validateRouteIntegrity } from "./validation";
import type { GroupedSolution } from "./types";

const createMockDelivery = (id: string): NormalizedDelivery => ({
  id,
  pointId: `pt-${id}`,
  coordinate: { lat: -23.55, lng: -46.63 },
  roadProjection: { position: { lat: -23.55, lng: -46.63 } },
  estimatedAccessMeters: 5,
  packages: [{ id: `pkg-${id}` }],
  importedSequence: 1,
});

const createRouteLeg = (fromDeliveryId: string | null, toDeliveryId: string | null): RouteLeg => ({
  fromDeliveryId,
  toDeliveryId,
  vehiclePathCoordinates: [],
  vehicleDistanceMeters: 100,
  vehicleDurationSeconds: 10,
  walkDistanceMeters: 0,
  status: "connected",
  streetNames: [],
});

const createMockScenario = (deliveries: NormalizedDelivery[], endpoints?: ScenarioEndpoints): Scenario => ({
  id: "test-scenario",
  revision: 1,
  title: "Cenário de Teste",
  importedAt: new Date().toISOString(),
  deliveries,
  importedOrder: deliveries.map((d) => d.id),
  endpoints: endpoints ?? {
    start: { kind: "free" },
    end: { kind: "free" },
  },
});

describe("validation.ts - Validação de Integridade da Rota", () => {
  const d1 = createMockDelivery("D1");
  const d2 = createMockDelivery("D2");
  const d3 = createMockDelivery("D3");
  const scenario = createMockScenario([d1, d2, d3]);

  it("aprova rota com cobertura exata e sem pernas faltantes", () => {
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3"]);

    expect(res.isValid).toBe(true);
    expect(res.validity).toBe("valid");
    expect(res.errors).toHaveLength(0);
    expect(res.missingDeliveries).toHaveLength(0);
    expect(res.duplicateDeliveries).toHaveLength(0);
  });

  it("rejeita rota com entregas omitidas/órfãs e classifica como incomplete", () => {
    const res = validateRouteIntegrity(scenario, ["D1", "D3"]);

    expect(res.isValid).toBe(false);
    expect(res.validity).toBe("incomplete");
    expect(res.missingDeliveries).toEqual(["D2"]);
    expect(res.errors[0]).toContain("A rota omitiu entregas obrigatórias do cenário: D2");
  });

  it("rejeita rota com entregas duplicadas e classifica como invalid", () => {
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D2", "D3"]);

    expect(res.isValid).toBe(false);
    expect(res.validity).toBe("invalid");
    expect(res.duplicateDeliveries).toEqual(["D2"]);
    expect(res.errors[0]).toContain("A rota contém entregas duplicadas: D2");
  });

  it("rejeita rota contendo entregas estranhas não pertencentes ao cenário", () => {
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3", "DX_EXTRA"]);

    expect(res.isValid).toBe(false);
    expect(res.validity).toBe("invalid");
    expect(res.unknownDeliveries).toEqual(["DX_EXTRA"]);
    expect(res.errors[0]).toContain("fora do cenário: DX_EXTRA");
  });

  it("valida conformidade de entrega fixa no início", () => {
    const endpoints: ScenarioEndpoints = {
      start: { kind: "fixedDelivery", deliveryId: "D2" },
      end: { kind: "free" },
    };
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3"], endpoints);

    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.includes('não iniciou na entrega fixa configurada "D2"'))).toBe(true);
  });

  it("valida conformidade de entrega fixa no término", () => {
    const endpoints: ScenarioEndpoints = {
      start: { kind: "free" },
      end: { kind: "fixedDelivery", deliveryId: "D2" },
    };
    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3"], endpoints);

    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.includes('não terminou na entrega fixa configurada "D2"'))).toBe(true);
  });

  it("detecta pernas viárias com status missing ou distância infinita", () => {
    const brokenLeg: RouteLeg = {
      fromDeliveryId: "D1",
      toDeliveryId: "D2",
      vehiclePathCoordinates: [],
      vehicleDistanceMeters: Infinity,
      vehicleDurationSeconds: Infinity,
      walkDistanceMeters: 0,
      status: "missing",
      streetNames: [],
    };

    const res = validateRouteIntegrity(scenario, ["D1", "D2", "D3"], undefined, [brokenLeg, createRouteLeg("D2", "D3")]);

    expect(res.isValid).toBe(false);
    expect(res.missingLegs).toHaveLength(1);
    expect(res.missingLegs[0]).toEqual({ fromDeliveryId: "D1", toDeliveryId: "D2" });
    expect(res.errors.some((e) => e.includes('Perna desconectada ou inválida entre "D1" e "D2"'))).toBe(true);
  });

  it("rejeita a omissão de um arco intermediário mesmo com sequência completa", () => {
    const fourDeliveryScenario = createMockScenario(["D1", "D2", "D3", "D4"].map(createMockDelivery));
    const legs = [createRouteLeg("D1", "D2"), createRouteLeg("D3", "D4")];

    const result = validateRouteIntegrity(fourDeliveryScenario, ["D1", "D2", "D3", "D4"], undefined, legs);

    expect(result.isValid).toBe(false);
    expect(result.validity).toBe("invalid");
    expect(result.errors.join(" ")).toMatch(/pernas.*sequência|sequência.*pernas/i);
  });

  it.each([
    ["arco extra", [createRouteLeg("D1", "D2"), createRouteLeg("D2", "D3"), createRouteLeg("D3", "D4"), createRouteLeg("D4", "D1")]],
    ["arco duplicado", [createRouteLeg("D1", "D2"), createRouteLeg("D1", "D2"), createRouteLeg("D2", "D3"), createRouteLeg("D3", "D4")]],
    ["arcos reordenados", [createRouteLeg("D1", "D2"), createRouteLeg("D3", "D4"), createRouteLeg("D2", "D3")]],
  ])("rejeita %s", (_label, legs) => {
    const fourDeliveryScenario = createMockScenario(["D1", "D2", "D3", "D4"].map(createMockDelivery));
    const result = validateRouteIntegrity(fourDeliveryScenario, ["D1", "D2", "D3", "D4"], undefined, legs as RouteLeg[]);

    expect(result.isValid).toBe(false);
    expect(result.validity).toBe("invalid");
  });

  it("considera extremos externos e retorno à origem na cadeia esperada", () => {
    const twoDeliveryScenario = createMockScenario(["D1", "D2"].map(createMockDelivery));
    const externalEndpoints: ScenarioEndpoints = {
      start: { kind: "externalCoordinate", externalCoordinate: { lat: 0, lng: 0 } },
      end: { kind: "externalCoordinate", externalCoordinate: { lat: 1, lng: 1 } },
    };
    const externalLegs = [createRouteLeg(null, "D1"), createRouteLeg("D1", "D2"), createRouteLeg("D2", null)];
    const external = validateRouteIntegrity(twoDeliveryScenario, ["D1", "D2"], externalEndpoints, externalLegs);
    const returnToOrigin = validateRouteIntegrity(twoDeliveryScenario, ["D1", "D2"], { start: { kind: "free" }, end: { kind: "returnToOrigin" } }, [
      createRouteLeg("D1", "D2"),
      createRouteLeg("D2", null),
    ]);

    expect(external.isValid).toBe(true);
    expect(returnToOrigin.isValid).toBe(true);
  });

  it("distingue pernas não informadas de uma lista explicitamente vazia", () => {
    const twoDeliveryScenario = createMockScenario(["D1", "D2"].map(createMockDelivery));

    expect(validateRouteIntegrity(twoDeliveryScenario, ["D1", "D2"]).isValid).toBe(true);
    expect(validateRouteIntegrity(twoDeliveryScenario, ["D1", "D2"], undefined, []).isValid).toBe(false);
    expect(validateRouteIntegrity(createMockScenario([createMockDelivery("D1")]), ["D1"], undefined, []).isValid).toBe(true);
  });

  it("rejeita pontos duplicados desconhecidos e pacotes perdidos", () => {
    // Cenário com 3 entregas, onde D2 possui 2 pacotes e D3 possui 1 pacote
    const deliveryWithMultiplePkgs: NormalizedDelivery = {
      ...d2,
      packages: [{ id: "pkg-D2-A" }, { id: "pkg-D2-B" }],
    };
    const scen = createMockScenario([d1, deliveryWithMultiplePkgs, d3]);

    // Sequência que contém ponto duplicado (D1), ponto desconhecido (UNKNOWN_X) e omite D2 (perdendo seus pacotes)
    const res = validateRouteIntegrity(scen, ["D1", "D1", "UNKNOWN_X", "D3"]);

    expect(res.isValid).toBe(false);
    expect(res.validity).toBe("invalid");

    // Rejeição de duplicados
    expect(res.duplicateDeliveries).toContain("D1");
    expect(res.errors.some((e) => e.includes("duplicadas: D1"))).toBe(true);

    // Rejeição de desconhecidos sem filtragem silenciosa
    expect(res.unknownDeliveries).toContain("UNKNOWN_X");
    expect(res.errors.some((e) => e.includes("fora do cenário: UNKNOWN_X"))).toBe(true);

    // Rejeição de pacotes perdidos e entregas omitidas
    expect(res.missingDeliveries).toContain("D2");
    expect(res.missingPackages).toEqual(["pkg-D2-A", "pkg-D2-B"]);
    expect(res.errors.some((e) => e.includes("pacotes obrigatórios") && e.includes("pkg-D2-A"))).toBe(true);

    // Contadores conferidos contra o universo
    expect(res.totalDeliveriesCount).toBe(3);
    expect(res.totalPackagesCount).toBe(4); // 1 de D1 + 2 de D2 + 1 de D3
    expect(res.coveredDeliveriesCount).toBe(2); // D1 e D3 válidos
    expect(res.coveredPackagesCount).toBe(2); // pacotes de D1 e D3
  });

  it("partição completa conserva IDs de pontos e pacotes", () => {
    const p1: NormalizedDelivery = {
      ...d1,
      id: "del_P1",
      pointId: "P1",
      packages: [{ id: "pkg_1" }, { id: "pkg_2" }],
    };
    const p2: NormalizedDelivery = {
      ...d2,
      id: "del_P2",
      pointId: "P2",
      packages: [{ id: "pkg_3" }],
    };
    const p3: NormalizedDelivery = {
      ...d3,
      id: "del_P3",
      pointId: "P3",
      packages: [{ id: "pkg_4" }, { id: "pkg_5" }, { id: "pkg_6" }],
    };

    const scen = createMockScenario([p1, p2, p3]);

    const stops = [
      {
        id: "stop_group_A",
        anchor: p1.roadProjection,
        deliveryIds: ["del_P1", "del_P2"],
        packageCount: 3,
        kind: "grouped" as const,
      },
      {
        id: "stop_singleton_B",
        anchor: p3.roadProjection,
        deliveryIds: ["del_P3"],
        packageCount: 3,
        kind: "singleton" as const,
      },
    ];

    const result = validateGroupingPartition(scen, stops);

    expect(result.isValid).toBe(true);
    expect(result.isComplete).toBe(true);
    expect(result.missingDeliveryIds).toHaveLength(0);
    expect(result.duplicateDeliveryIds).toHaveLength(0);
    expect(result.unknownDeliveryIds).toHaveLength(0);
    expect(result.totalPackagesExpected).toBe(6);
    expect(result.totalPackagesInStops).toBe(6);
  });

  describe("validateComparisonScope", () => {
    const d1 = createMockDelivery("D1");
    const d2 = createMockDelivery("D2");
    const d3 = createMockDelivery("D3");
    const scen = createMockScenario([d1, d2, d3]);

    it("aprova subconjunto válido de entregas", () => {
      const res = validateComparisonScope(scen, ["D1", "D2"]);
      expect(res.isValid).toBe(true);
      expect(res.isSubset).toBe(true);
      expect(res.isStrictSubset).toBe(true);
      expect(res.errors).toHaveLength(0);
    });

    it("rejeita recorte vazio", () => {
      const res = validateComparisonScope(scen, []);
      expect(res.isValid).toBe(false);
      expect(res.errors[0]).toContain("não pode ser vazio");
    });

    it("detecta entregas inexistentes e duplicadas", () => {
      const res = validateComparisonScope(scen, ["D1", "D1", "D_INEXISTENTE"]);
      expect(res.isValid).toBe(false);
      expect(res.duplicateDeliveryIds).toEqual(["D1"]);
      expect(res.unknownDeliveryIds).toEqual(["D_INEXISTENTE"]);
      expect(res.errors).toHaveLength(2);
    });
  });

  describe("validateOperationalConstraints", () => {
    const validGroupedSolution: GroupedSolution = {
      stops: [
        {
          id: "stop-1",
          anchor: { position: { lat: -23.55, lng: -46.63 } },
          deliveryIds: ["D1"],
          packageCount: 1,
          kind: "singleton",
        },
      ],
      stopSequence: ["stop-1"],
      legs: [
        {
          fromDeliveryId: "D1",
          toDeliveryId: "D2",
          vehiclePathCoordinates: [],
          vehicleDistanceMeters: 500,
          vehicleDurationSeconds: 120,
          walkDistanceMeters: 20,
          status: "connected",
          streetNames: [],
          evidence: {
            source: "network",
            category: "network",
            providerId: "osrm-car",
            reason: "snapped-road-path",
            isNetworkProven: true,
            isCoincident: false,
          },
        },
      ],
      metrics: {
        vehicleDistanceMeters: 500,
        vehicleTravelSeconds: 120,
        walkStreetMeters: 40,
        estimatedAccessMeters: 10,
        walkingSeconds: 50,
        serviceSeconds: 60,
        stopOverheadSeconds: 60,
        stopCount: 1,
        deliveryCount: 1,
        packageCount: 1,
        waitSeconds: 0,
        totalModeledTimeSeconds: 290,
      },
      validity: "valid",
    };

    it("indisponibilidade de percurso não satisfaz restrição rígida", () => {
      const brokenSolution: GroupedSolution = {
        ...validGroupedSolution,
        legs: [
          {
            ...validGroupedSolution.legs[0],
            status: "missing",
            evidence: {
              source: "unavailable",
              category: "unavailable",
              providerId: "local-walker",
              reason: "graph-disconnected",
              isNetworkProven: false,
              isCoincident: false,
            },
          },
        ],
      };

      const result = validateOperationalConstraints(brokenSolution, {
        maxTotalWalkMeters: 200,
        requireNetworkProven: true,
      });

      expect(result.satisfied).toBe(false);
      expect(result.violations.some((v) => v.includes("não comprovados na malha"))).toBe(true);
      expect(result.violations.some((v) => v.includes("Indisponibilidade de percurso"))).toBe(true);
    });

    it("aprova solução quando limites e comprovação de malha são atendidos", () => {
      const result = validateOperationalConstraints(validGroupedSolution, {
        maxTotalWalkMeters: 100,
        maxTotalSeconds: 500,
        requireNetworkProven: true,
      });

      expect(result.satisfied).toBe(true);
      expect(result.violations).toHaveLength(0);
    });

    it("reprova se caminhada total ou tempo modelado excederem os limites", () => {
      const result = validateOperationalConstraints(validGroupedSolution, {
        maxTotalWalkMeters: 30, // total é 50m (40 + 10)
        maxTotalSeconds: 200, // total é 290s
      });

      expect(result.satisfied).toBe(false);
      expect(result.violations.some((v) => v.includes("Caminhada total (50m) excede o limite"))).toBe(true);
      expect(result.violations.some((v) => v.includes("Duração total (290s) excede o limite"))).toBe(true);
    });
  });
});
