import { describe, expect, it } from "vitest";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import { haversine } from "../../../src/utils/routing/geo";
import { defaultVehicleStop } from "../../../src/utils/routing/vehicleStop";
import { BLOCK_STREET_NAME, at, blockGraph } from "./__fixtures__/blockGraph";
import { createIndividualScenario } from "./scenario";
import { assignVehicleAnchors, walkTarget } from "./vehicleAnchor";

const scenarioWith = (deliveries: Parameters<typeof createIndividualScenario>[0]["deliveries"]) => createIndividualScenario({ id: "scen_anchor", title: "Âncoras", deliveries });

describe("core/vehicleAnchor.ts - âncora do veículo na malha (TASK-BG-035)", () => {
  it("projeta cada entrega na via em frente ao pino igual ao app", () => {
    // O acesso de serviço em x=100 é a aresta mais próxima do pino; a âncora vai para a rua nomeada.
    const pin = at(100, 30);
    const scenario = scenarioWith([{ pointId: "p1", coordinate: pin, packages: [{ id: "pkg1", addressRaw: `${BLOCK_STREET_NAME}, 470` }] }]);
    const graph = blockGraph();

    const result = assignVehicleAnchors(scenario, graph);
    const anchor = result.scenario.deliveries[0].roadProjection.position;

    expect(anchor).toEqual(defaultVehicleStop(graph, pin, BLOCK_STREET_NAME));
    expect(haversine(anchor, at(100, 0))).toBeLessThan(0.5);
    expect(haversine(anchor, pin)).toBeGreaterThan(25);
    expect(result.scenario.deliveries[0].roadProjection.streetName).toBe(BLOCK_STREET_NAME);
    // O endereço continua onde estava: só a parada do veículo muda.
    expect(result.scenario.deliveries[0].coordinate).toEqual(pin);
    expect(result.projectedDeliveryIds).toEqual(["del_p1"]);
    expect(result.fallbackDeliveryIds).toEqual([]);
  });

  it("sem malha usa o endereco como fallback e registra a origem", () => {
    const pin = at(100, 30);
    const scenario = scenarioWith([{ pointId: "p1", coordinate: pin, packages: [{ id: "pkg1" }] }]);

    for (const graph of [null, undefined, { coords: new Map(), adj: new Map() } as RoadGraph]) {
      const result = assignVehicleAnchors(scenario, graph);
      expect(result.scenario.deliveries[0].roadProjection.position).toEqual(pin);
      expect(result.fallbackDeliveryIds).toEqual(["del_p1"]);
      expect(result.projectedDeliveryIds).toEqual([]);
      expect(result.diagnostics.join(" ")).toMatch(/sem malha/i);
    }
  });

  it("preserva projecao explicita", () => {
    const pin = at(100, 30);
    const informed = { position: at(150, 0), streetName: "Rua Informada" };
    const scenario = scenarioWith([{ pointId: "p1", coordinate: pin, roadProjection: informed, packages: [{ id: "pkg1" }] }]);

    const result = assignVehicleAnchors(scenario, blockGraph());

    expect(result.scenario.deliveries[0].roadProjection).toEqual(informed);
    expect(result.projectedDeliveryIds).toEqual([]);
    expect(result.fallbackDeliveryIds).toEqual([]);
  });

  it("trecho do meio-fio ao pino vira acesso a pe", () => {
    // A rede vai até o ponto em frente ao endereço; dali ao pino é o trecho final, em linha reta (TASK-BG-043).
    const pin = at(100, 30);
    const graph = blockGraph();
    const packages = [{ id: "pkg1", addressRaw: `${BLOCK_STREET_NAME}, 470` }];

    const [projected] = assignVehicleAnchors(scenarioWith([{ pointId: "p1", coordinate: pin, packages }]), graph).scenario.deliveries;
    expect(walkTarget(projected)).toEqual(projected.roadProjection.position);
    expect(projected.estimatedAccessMeters).toBe(Math.round(haversine(projected.roadProjection.position, pin)));
    expect(projected.estimatedAccessMeters).toBe(30);

    // Acesso informado no cenário é mantido.
    const [informed] = assignVehicleAnchors(scenarioWith([{ pointId: "p1", coordinate: pin, estimatedAccessMeters: 7, packages }]), graph).scenario.deliveries;
    expect(informed.estimatedAccessMeters).toBe(7);

    // Âncora já projetada sem acesso (pacote salvo antes desta fatia) ganha o trecho final.
    const [saved] = assignVehicleAnchors(scenarioWith([{ pointId: "p1", coordinate: pin, roadProjection: { position: at(100, 0) }, packages }]), graph).scenario.deliveries;
    expect(saved.estimatedAccessMeters).toBe(30);

    // Sem malha, a âncora fica no pino e não há trecho final.
    const [noGraph] = assignVehicleAnchors(scenarioWith([{ pointId: "p1", coordinate: pin, packages }]), null).scenario.deliveries;
    expect(walkTarget(noGraph)).toEqual(pin);
    expect(noGraph.estimatedAccessMeters).toBe(0);
  });

  it("não altera o cenário recebido", () => {
    const pin = at(100, 30);
    const scenario = scenarioWith([{ pointId: "p1", coordinate: pin, packages: [{ id: "pkg1" }] }]);

    assignVehicleAnchors(scenario, blockGraph());

    expect(scenario.deliveries[0].roadProjection.position).toEqual(pin);
  });
});
