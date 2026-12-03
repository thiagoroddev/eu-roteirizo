import { describe, expect, it } from "vitest";
import { generateFullLabReport, generateStepTraceReport } from "./exportReport";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import type { LabRunAttempt, LabRunManifest } from "./manifest";
import { buildRouteReading, buildRouteReadingFromAttempt, formatRouteReading, type TravelSeconds } from "./routeReading";
import type { Scenario } from "./types";
import type { StepDecisionTrace } from "./trace";

const line = (lngs: number[]) => lngs.map((lng) => ({ lat: -22.98, lng }));

describe("leitura da rota", () => {
  it("retorno: a rua que some e volta não conta como continuação", () => {
    const reading = buildRouteReading({
      legs: [
        { fromId: null, toId: "a", streetNames: ["Rua A"], path: [] },
        { fromId: "a", toId: "b", streetNames: ["Rua A"], path: [] },
        { fromId: "b", toId: "c", streetNames: ["Rua B"], path: [] },
        { fromId: "c", toId: "d", streetNames: ["Rua A"], path: [] },
      ],
      stops: [],
    });
    const street = reading.streets.find((item) => item.name === "Rua A");
    expect(street).toEqual({ name: "Rua A", legs: [1, 2, 4], continuations: 1, returns: 1 });
    expect(reading.streets.find((item) => item.name === "Rua B")).toBeUndefined();
    expect(reading.geometry).toBe("ausente");
    expect(formatRouteReading(reading)).toContain("Sem polilinha nos trechos: não deu para medir passagem.");
  });

  it("passagem: a parada perto entra com o delta; a longe fica de fora", () => {
    const path = line([-43.2, -43.195, -43.19]);
    const near = { lat: -22.98008, lng: -43.195 };
    const far = { lat: -22.982, lng: -43.195 };
    const travel: TravelSeconds = (from, to) => {
      const table: Record<string, number> = {
        "s1>s2": 100,
        "s1>s3": 10,
        "s3>s2": 10,
        "s2>s3": 80,
      };
      if (from === null || to === null) return 0;
      return table[`${from}>${to}`] ?? 0;
    };
    const reading = buildRouteReading({
      doorMeters: 60,
      anchorMeters: 15,
      travelSeconds: travel,
      diagnostics: ["Busca local: 200000 avaliação(ões), 4 melhoria(s), 0 perturbação(ões).", "Limite de 200000 avaliações da busca atingido: devolvida a melhor solução encontrada."],
      legs: [{ fromId: "s1", toId: "s2", streetNames: ["Avenida"], path }],
      stops: [
        { id: "s1", label: "um", anchor: line([-43.2])[0], doors: [line([-43.2])[0]] },
        { id: "s2", label: "dois", anchor: line([-43.19])[0], doors: [line([-43.19])[0]] },
        { id: "s3", label: "perto", anchor: near, doors: [near] },
        { id: "s4", label: "longe", anchor: far, doors: [far] },
      ],
    });
    expect(reading.geometry).toBe("medida");
    expect(reading.passes.map((pass) => pass.label)).toEqual(["perto"]);
    expect(reading.passes[0].vehicleDeltaSeconds).toBe(-160);
    expect(reading.passes[0].byDoor).toBe(true);
    expect(formatRouteReading(reading)).toContain("-160 s");
    expect(formatRouteReading(reading)).toContain("Limite de 200000 avaliações");
    expect(formatRouteReading(reading)).not.toContain("longe");
  });

  it("sem geometria não inventa passagem, e delta positivo fica positivo", () => {
    const reading = buildRouteReading({
      travelSeconds: () => 10,
      legs: [{ fromId: "s1", toId: "s2", streetNames: [], path: [{ lat: 0, lng: 0 }] }],
      stops: [
        { id: "s1", label: "um", anchor: { lat: 0, lng: 0 }, doors: [{ lat: 0, lng: 0 }] },
        { id: "s2", label: "dois", anchor: { lat: 0, lng: 0.01 }, doors: [{ lat: 0, lng: 0.01 }] },
        { id: "s3", label: "depois", anchor: { lat: 1, lng: 1 }, doors: [{ lat: 1, lng: 1 }] },
      ],
    });
    expect(reading.geometry).toBe("ausente");
    expect(reading.passes).toEqual([]);
  });

  it("delta positivo quando antecipar alonga o veículo", () => {
    const path = line([-43.2, -43.19]);
    const near = { lat: -22.98005, lng: -43.195 };
    const reading = buildRouteReading({
      travelSeconds: (from, to) => {
        if (from === null || to === null) return 0;
        if (from === "s1" && to === "s2") return 10;
        if (from === "s1" && to === "s3") return 40;
        if (from === "s3" && to === "s2") return 40;
        if (from === "s2" && to === "s3") return 10;
        return null;
      },
      legs: [{ fromId: "s1", toId: "s2", streetNames: [], path }],
      stops: [
        { id: "s1", label: "um", anchor: path[0], doors: [path[0]] },
        { id: "s2", label: "dois", anchor: path[1], doors: [path[1]] },
        { id: "s3", label: "perto", anchor: near, doors: [near] },
      ],
    });
    expect(reading.passes[0].vehicleDeltaSeconds).toBe(60);
    expect(formatRouteReading(reading)).toContain("+60 s");
  });

  it("trecho de parada aponta para a entrega, e a passagem acha a parada", () => {
    const path = line([-43.2, -43.195, -43.19]);
    const near = { lat: -22.98008, lng: -43.195 };
    const scenario = {
      id: "s",
      deliveries: [
        { id: "d1", pointId: "1", coordinate: path[0], notes: "um", packages: [{ id: "p1" }], importedSequence: 1, estimatedAccessMeters: 0, roadProjection: { position: path[0] } },
        { id: "d2", pointId: "2", coordinate: path[path.length - 1], notes: "dois", packages: [{ id: "p2" }], importedSequence: 2, estimatedAccessMeters: 0, roadProjection: { position: path[path.length - 1] } },
        { id: "d3", pointId: "3", coordinate: near, notes: "perto", packages: [{ id: "p3" }], importedSequence: 3, estimatedAccessMeters: 0, roadProjection: { position: near } },
      ],
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
    } as unknown as Scenario;
    const reading = buildRouteReadingFromAttempt(
      {
        routeSequence: ["s1", "s2", "s3"],
        diagnostics: [],
        stops: [
          { id: "s1", anchor: { position: path[0] }, deliveryIds: ["d1"], packageCount: 1, kind: "singleton" },
          { id: "s2", anchor: { position: path[path.length - 1] }, deliveryIds: ["d2"], packageCount: 1, kind: "singleton" },
          { id: "s3", anchor: { position: near }, deliveryIds: ["d3"], packageCount: 1, kind: "singleton" },
        ],
        legs: [
          {
            fromDeliveryId: "d1",
            toDeliveryId: "d2",
            streetNames: ["Avenida"],
            vehiclePathCoordinates: path,
            vehicleDistanceMeters: 1,
            vehicleDurationSeconds: 1,
            walkDistanceMeters: 0,
            status: "connected",
          },
        ],
      },
      scenario,
      {
        travelSeconds: (from, to) => {
          if (from === null || to === null) return 0;
          if (from === "s1" && to === "s2") return 100;
          if (from === "s1" && to === "s3") return 10;
          if (from === "s3" && to === "s2") return 10;
          if (from === "s2" && to === "s3") return 80;
          return null;
        },
      },
    );
    expect(reading?.passes.map((pass) => pass.label)).toEqual(["perto"]);
    expect(reading?.passes[0].vehicleDeltaSeconds).toBe(-160);
  });

  it("lista vazia diz a quantos metros ficou a porta mais próxima", () => {
    const path = line([-43.2, -43.19]);
    const far = { lat: -22.982, lng: -43.195 };
    const reading = buildRouteReading({
      legs: [{ fromId: "s1", toId: "s2", streetNames: [], path }],
      stops: [
        { id: "s1", label: "um", anchor: path[0], doors: [path[0]] },
        { id: "s2", label: "dois", anchor: path[1], doors: [path[1]] },
        { id: "s3", label: "longe", anchor: far, doors: [far] },
      ],
    });
    expect(reading.passes).toEqual([]);
    expect(reading.closestPendingDoorMeters).toBeGreaterThan(60);
    expect(formatRouteReading(reading)).toContain(`A porta mais próxima ficou a ${Math.round(reading.closestPendingDoorMeters ?? 0)} m.`);
  });

  it("grupo na primeira passagem economiza quando cada parada sozinha dá zero", () => {
    const path = line([-43.2, -43.197, -43.195, -43.193, -43.19]);
    const at = (lng: number) => ({ lat: -22.98, lng });
    const far = { lat: -22.985, lng: -43.195 };
    const travel: TravelSeconds = (from, to) => {
      if (from === null || to === null) return 0;
      const table: Record<string, number> = {
        "A>B": 18,
        "B>C": 10,
        "C>K1": 50,
        "C>K2": 55,
        "K1>K2": 5,
        "K1>K3": 10,
        "K1>B": 14,
        "K2>K3": 5,
        "K2>B": 9,
        "K3>B": 4,
        "A>K1": 4,
        "A>K2": 9,
      };
      return table[`${from}>${to}`] ?? null;
    };
    const reading = buildRouteReading({
      anchorMeters: 15,
      travelSeconds: travel,
      legs: [{ fromId: "A", toId: "B", streetNames: ["Rua"], path }],
      stops: [
        { id: "A", label: "A", anchor: at(-43.2), doors: [at(-43.2)] },
        { id: "B", label: "B", anchor: at(-43.19), doors: [at(-43.19)] },
        { id: "C", label: "longe", anchor: far, doors: [far] },
        { id: "K1", label: "um", anchor: at(-43.197), doors: [at(-43.197)] },
        { id: "K2", label: "dois", anchor: at(-43.195), doors: [at(-43.195)] },
        { id: "K3", label: "tres", anchor: at(-43.193), doors: [at(-43.193)] },
      ],
    });
    expect(reading.passes.find((pass) => pass.stopId === "K1")?.vehicleDeltaSeconds).toBe(0);
    expect(reading.clusters).toEqual([
      { leg: 1, stopIds: ["K1", "K2", "K3"], labels: ["um", "dois", "tres"], vehicleDeltaSeconds: -60 },
    ]);
    expect(formatRouteReading(reading)).toContain("-60 s");
    expect(formatRouteReading(reading)).toContain("a volta à rua some só quando todas saem de lá");
  });
});

describe("dossiê da leitura", () => {
  it("a seção 5 reconstruída avisa que não é a busca, e a leitura entra no dossiê", () => {
    const trace: StepDecisionTrace = {
      kind: "reconstructed_sequence",
      stepIndex: 1,
      fromDeliveryId: null,
      chosenDeliveryId: "s2",
      candidatesEvaluated: [],
      rationale: "Trecho",
    };
    expect(generateStepTraceReport([trace], "Âncoras")).toContain("Sequência explicada a posteriori");

    const scenario = {
      id: "s",
      revision: 1,
      title: "t",
      importedAt: "2026-12-02T00:00:00.000Z",
      importedOrder: ["d1"],
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      deliveries: [
        {
          id: "d1",
          pointId: "1",
          coordinate: { lat: 0, lng: 0 },
          roadProjection: { position: { lat: 0, lng: 0 } },
          estimatedAccessMeters: 0,
          packages: [{ id: "p" }],
          importedSequence: 1,
        },
      ],
    } as Scenario;
    const attempt = {
      attemptId: "a",
      recipeId: "operator-route-anchors-v1",
      recipeName: "Âncoras",
      recipeVersion: "1",
      status: "completed",
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      routeSequence: ["s1", "s2"],
      diagnostics: ["Busca local: 3 avaliação(ões), 1 melhoria(s), 0 perturbação(ões)."],
      legs: [
        {
          fromDeliveryId: null,
          toDeliveryId: "s1",
          vehiclePathCoordinates: [],
          vehicleDistanceMeters: 1,
          vehicleDurationSeconds: 1,
          walkDistanceMeters: 0,
          status: "connected",
          streetNames: ["Rua A"],
        },
        {
          fromDeliveryId: "s1",
          toDeliveryId: "s2",
          vehiclePathCoordinates: [],
          vehicleDistanceMeters: 1,
          vehicleDurationSeconds: 1,
          walkDistanceMeters: 0,
          status: "connected",
          streetNames: ["Rua A"],
        },
      ],
      stops: [
        { id: "s1", anchor: { position: { lat: 0, lng: 0 } }, deliveryIds: ["d1"], packageCount: 1, kind: "singleton" },
        { id: "s2", anchor: { position: { lat: 0, lng: 0.01 } }, deliveryIds: ["d1"], packageCount: 1, kind: "singleton" },
      ],
    } as LabRunAttempt;
    const manifest = {
      runId: "run",
      createdAt: "2026-12-02T00:00:00.000Z",
      scenarioFingerprint: "s",
      scenarioName: "t",
      deliveryCount: 1,
      packageCount: 1,
      roadGraphFingerprint: "g",
      endpoints: scenario.endpoints,
      formula: PRESET_MODELED_TIME,
      status: "completed",
      commonPreparationMs: 1,
      totalDurationMs: 1,
      attempts: [attempt],
    } as LabRunManifest;
    const report = generateFullLabReport({
      manifest,
      scenario,
      formula: PRESET_MODELED_TIME,
      attempts: [attempt],
      focusedAttemptId: "a",
      activeTraces: [trace],
    });
    expect(report).toContain("## Leitura da rota");
    expect(report).toContain("| Rua A | 1, 2 | 1 | 0 |");
    expect(report).toContain("Busca local: 3 avaliação");
    expect(report).toContain("Sequência explicada a posteriori");
  });
});
