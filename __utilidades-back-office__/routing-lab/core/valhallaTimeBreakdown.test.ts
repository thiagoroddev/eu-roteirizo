import { describe, expect, it } from "vitest";
import { buildValhallaTimeBreakdown, headingChange } from "./valhallaTimeBreakdown";
import { VALHALLA_ROUTE_SECONDS, VALHALLA_TRACE_ATTRIBUTES_LEG } from "./__fixtures__/valhallaTraceAttributes";

const shape = VALHALLA_TRACE_ATTRIBUTES_LEG.shape.map((p) => ({ lat: p.lat, lng: p.lon }));

describe("core/valhallaTimeBreakdown.ts - parcelas do tempo lidas do Valhalla (TASK-BG-063)", () => {
  it("resposta real do Valhalla fecha o tempo do trecho", () => {
    const { breakdown, events } = buildValhallaTimeBreakdown(VALHALLA_TRACE_ATTRIBUTES_LEG.edges, shape);
    const parcels = breakdown.travel.seconds + breakdown.straight.seconds + breakdown.rightTurns.seconds + breakdown.leftTurns.seconds + breakdown.uTurns.seconds;

    // Ruas + cruzamentos = o tempo que o /route deu ao trecho (89,526 s).
    expect(parcels).toBeCloseTo(VALHALLA_ROUTE_SECONDS, 1);
    expect(breakdown.source).toBe("valhalla");
    // As conversões que o Valhalla instruiu: esquerda p/ Garcia d'Ávila, direita p/ Prudente e p/ Aníbal.
    expect(breakdown.leftTurns.count).toBe(1);
    expect(breakdown.leftTurns.seconds).toBeCloseTo(2.208, 3);
    expect(breakdown.rightTurns.count).toBe(2);
    expect(breakdown.rightTurns.seconds).toBeCloseTo(5.831 + 5.275, 3);
    expect(breakdown.straight.count).toBe(2);
    expect(breakdown.uTurns.count).toBe(0);
    expect(breakdown.signals.count).toBe(0);

    expect(events.map((e) => [e.kind, e.fromStreet, e.toStreet, Math.round(e.seconds * 10) / 10])).toEqual([
      ["left", "Rua Barão da Torre", "Rua Garcia d'Ávila", 2.2],
      ["right", "Rua Garcia d'Ávila", "Rua Prudente de Morais", 5.8],
      ["right", "Rua Prudente de Morais", "Rua Aníbal de Mendonça", 5.3],
    ]);
    // Quando: metros e segundos do trecho até o cruzamento, e a posição no traçado.
    expect(Math.round(events[0].atMeters)).toBe(143);
    expect(events[0].atSeconds).toBeCloseTo(17.178, 3);
    expect(events[0].position).toEqual(shape[VALHALLA_TRACE_ATTRIBUTES_LEG.edges[0].end_shape_index]);
  });

  it("semáforo conta com 0 s e o retorno sai pelo ângulo", () => {
    const edges = [
      { length: 0.1, names: ["Rua A"], end_heading: 90, traffic_signal: true, end_shape_index: 1, end_node: { elapsed_time: 10, transition_time: 0.02 } },
      { length: 0.1, names: ["Rua A"], begin_heading: 92, end_heading: 90, end_shape_index: 2, end_node: { elapsed_time: 20.02, transition_time: 12 } },
      { length: 0.1, names: ["Rua B"], begin_heading: 268, end_shape_index: 3, end_node: { elapsed_time: 42.02, transition_time: 0 } },
    ];
    const points = [0, 1, 2, 3].map((i) => ({ lat: -22.98 + i * 0.001, lng: -43.2 }));
    const { breakdown, events } = buildValhallaTimeBreakdown(edges, points);
    expect(breakdown.signals).toEqual({ count: 1, seconds: 0 });
    expect(breakdown.uTurns).toEqual({ count: 1, seconds: 12 });
    expect(events.map((e) => [e.kind, e.seconds, e.toStreet])).toEqual([
      ["signal", 0, "Rua A"],
      ["uTurn", 12, "Rua B"],
    ]);
  });

  it("ângulo da conversão: positivo à direita, passando pelo norte", () => {
    expect(headingChange(274, 183)).toBe(-91);
    expect(headingChange(274, 3)).toBe(89);
    expect(headingChange(10, 350)).toBe(-20);
  });
});
