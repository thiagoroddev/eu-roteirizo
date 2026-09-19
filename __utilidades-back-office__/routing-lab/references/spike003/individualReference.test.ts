import { describe, expect, it } from "vitest";
import { createIndividualScenario } from "../../core/scenario";
import { haversineDistanceMeters, solveIndividualMultiStart, solveIndividualSingleStart } from "./individualReference";

describe("references/spike003/individualReference - Solução Individual e Multi-start da SPIKE-003", () => {
  it("calcula distância Haversine correta entre coordenadas conhecidas", () => {
    // Ponto A: Praça General Osório (-22.9847, -43.1981)
    // Ponto B: Posto 9 Ipanema (-22.9868, -43.2045) -> ~700m
    const a = { lat: -22.9847, lng: -43.1981 };
    const b = { lat: -22.9868, lng: -43.2045 };
    const dist = haversineDistanceMeters(a, b);
    expect(dist).toBeGreaterThan(650);
    expect(dist).toBeLessThan(750);
  });

  it("resolve sequenciamento de 4 entregas em linha reta preservando início fixo", () => {
    // 4 pontos em linha reta oeste->leste
    const scenario = createIndividualScenario({
      id: "teste-linha",
      title: "Linha Reta",
      deliveries: [
        { pointId: "P1", coordinate: { lat: -22.9, lng: -43.1 } },
        { pointId: "P2", coordinate: { lat: -22.9, lng: -43.2 } },
        { pointId: "P3", coordinate: { lat: -22.9, lng: -43.3 } },
        { pointId: "P4", coordinate: { lat: -22.9, lng: -43.4 } },
      ],
    });

    const solution = solveIndividualSingleStart(scenario.deliveries, "del_P1");

    expect(solution.startDeliveryId).toBe("del_P1");
    expect(solution.sequence[0]).toBe("del_P1");
    expect(solution.sequence).toHaveLength(4);
    // Deve visitar ordenado P1 -> P2 -> P3 -> P4 sem zigue-zague
    expect(solution.sequence).toEqual(["del_P1", "del_P2", "del_P3", "del_P4"]);
    expect(solution.metrics.stopCount).toBe(4);
    expect(solution.metrics.deliveryCount).toBe(4);
  });

  it("executa multi-start determinístico sobre 4 pontos e seleciona início de extremidade", () => {
    // 4 pontos em linha reta: se começar no meio (P2 ou P3), a distância total é maior do que começar na ponta (P1 ou P4)
    const scenario = createIndividualScenario({
      id: "teste-multistart",
      title: "Multi-start Linha Reta",
      deliveries: [
        { pointId: "P2", coordinate: { lat: -22.9, lng: -43.2 } },
        { pointId: "P1", coordinate: { lat: -22.9, lng: -43.1 } },
        { pointId: "P4", coordinate: { lat: -22.9, lng: -43.4 } },
        { pointId: "P3", coordinate: { lat: -22.9, lng: -43.3 } },
      ],
    });

    const multiResult = solveIndividualMultiStart(scenario.deliveries);

    expect(multiResult.startsEvaluated).toBe(4);
    expect(multiResult.allAttempts).toHaveLength(4);
    expect(multiResult.winner).not.toBeNull();

    // O vencedor deve começar em uma das pontas (P1 ou P4) para percorrer a linha uma única vez
    const winSeq = multiResult.winner!.sequence;
    expect(["del_P1", "del_P4"]).toContain(winSeq[0]);

    // Distância de ponta a ponta sem zigue-zague
    const distP1toP4 = haversineDistanceMeters({ lat: -22.9, lng: -43.1 }, { lat: -22.9, lng: -43.4 });
    expect(multiResult.winner!.totalDistanceMeters).toBeCloseTo(distP1toP4, 0);
  });

  it("calcula pernas (legs) e métricas canônicas completas", () => {
    const scenario = createIndividualScenario({
      id: "teste-legs",
      title: "Teste de Pernas",
      deliveries: [
        { pointId: "A", coordinate: { lat: -22.9, lng: -43.1 }, packages: [{ id: "PK1" }, { id: "PK2" }] },
        { pointId: "B", coordinate: { lat: -22.9, lng: -43.2 }, packages: [{ id: "PK3" }] },
      ],
    });

    const solution = solveIndividualSingleStart(scenario.deliveries, "del_A");
    expect(solution.legs).toHaveLength(1);
    expect(solution.legs[0].fromDeliveryId).toBe("del_A");
    expect(solution.legs[0].toDeliveryId).toBe("del_B");
    expect(solution.legs[0].status).toBe("connected");
    expect(solution.metrics.packageCount).toBe(3);
    expect(solution.metrics.stopCount).toBe(2);
  });
});
