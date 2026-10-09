import type { RouteLeg } from "../types";
import { buildValhallaTimeBreakdown } from "../valhallaTimeBreakdown";

/**
 * Resposta real do Valhalla local 3.9.0 a `trace_attributes` (TASK-BG-063), medida em 08/10/26 sobre o shape do
 * `/route` do trecho Parada #1 -> Parada #2 da Inserção (romaneio 06-07-2026): Rua Barão da Torre -> esquerda
 * Garcia d'Ávila -> direita Prudente de Morais -> direita Aníbal de Mendonça. `/route` = 89,526 s; reduzida aos
 * campos que o laboratório lê. `shape` já decodificado (polyline6).
 */
export const VALHALLA_TRACE_ATTRIBUTES_LEG = {
  shape: [
    {
      lat: -22.983015,
      lon: -43.207755,
    },
    {
      lat: -22.982991,
      lon: -43.208184,
    },
    {
      lat: -22.982942,
      lon: -43.209045,
    },
    {
      lat: -22.982936,
      lon: -43.209151,
    },
    {
      lat: -22.983899,
      lon: -43.209211,
    },
    {
      lat: -22.984011,
      lon: -43.209218,
    },
    {
      lat: -22.984131,
      lon: -43.209225,
    },
    {
      lat: -22.984989,
      lon: -43.209274,
    },
    {
      lat: -22.985104,
      lon: -43.209277,
    },
    {
      lat: -22.984977,
      lon: -43.211321,
    },
    {
      lat: -22.984973,
      lon: -43.211394,
    },
    {
      lat: -22.984083,
      lon: -43.21134,
    },
    {
      lat: -22.983889,
      lon: -43.211327,
    },
    {
      lat: -22.98375,
      lon: -43.211318,
    },
    {
      lat: -22.983348,
      lon: -43.211294,
    },
    {
      lat: -22.98314,
      lon: -43.211281,
    },
  ],
  edges: [
    {
      length: 0.143,
      names: ["Rua Barão da Torre"],
      begin_heading: 273,
      end_heading: 274,
      begin_shape_index: 0,
      end_shape_index: 3,
      traffic_signal: false,
      end_node: {
        elapsed_time: 17.178,
        transition_time: 2.208,
        elapsed_cost: 16.748,
        traffic_signal: false,
      },
    },
    {
      length: 0.12,
      names: ["Rua Garcia d'Ávila"],
      begin_heading: 183,
      end_heading: 183,
      begin_shape_index: 3,
      end_shape_index: 5,
      traffic_signal: false,
      end_node: {
        elapsed_time: 31.729,
        transition_time: 0.017,
        elapsed_cost: 37.691,
        traffic_signal: false,
      },
    },
    {
      length: 0.122,
      names: ["Rua Garcia d'Ávila"],
      begin_heading: 183,
      end_heading: 182,
      begin_shape_index: 5,
      end_shape_index: 8,
      traffic_signal: false,
      end_node: {
        elapsed_time: 44.295,
        transition_time: 5.831,
        elapsed_cost: 61.926,
        traffic_signal: false,
      },
    },
    {
      length: 0.218,
      names: ["Rua Prudente de Morais"],
      begin_heading: 274,
      end_heading: 274,
      begin_shape_index: 8,
      end_shape_index: 10,
      traffic_signal: false,
      end_node: {
        elapsed_time: 63.207,
        transition_time: 5.275,
        elapsed_cost: 96.179,
        traffic_signal: false,
      },
    },
    {
      length: 0.121,
      names: ["Rua Aníbal de Mendonça"],
      begin_heading: 3,
      end_heading: 4,
      begin_shape_index: 10,
      end_shape_index: 12,
      traffic_signal: false,
      end_node: {
        elapsed_time: 80.928,
        transition_time: 0.007,
        elapsed_cost: 118.813,
        traffic_signal: false,
      },
    },
    {
      length: 0.083,
      names: ["Rua Aníbal de Mendonça"],
      begin_heading: 3,
      end_heading: 3,
      begin_shape_index: 12,
      end_shape_index: 15,
      traffic_signal: false,
      end_node: {
        elapsed_time: 89.525,
        transition_time: 0.0,
        elapsed_cost: 139.403,
        traffic_signal: false,
      },
    },
  ],
} as const;

/** Tempo total do mesmo trecho no `/route` do Valhalla (trip.summary.time). */
export const VALHALLA_ROUTE_SECONDS = 89.526;

/** Shape (polyline6) do mesmo trecho no `/route`, como o Valhalla devolveu. */
export const VALHALLA_ROUTE_SHAPE = "luwyj@tcelqAo@xYaBxt@KrEd{@vB~ELnFLrt@`BdFD}Fv~BGpCsv@kBcKYuGQcXo@_LY";

/** Trecho do veículo numa rodada Valhalla, com as parcelas lidas da resposta real acima (TASK-BG-063). */
export const valhallaTimeLegFixture = (): RouteLeg => {
  const shape = VALHALLA_TRACE_ATTRIBUTES_LEG.shape.map((p) => ({ lat: p.lat, lng: p.lon }));
  const { breakdown, events } = buildValhallaTimeBreakdown(VALHALLA_TRACE_ATTRIBUTES_LEG.edges, shape);
  return {
    fromDeliveryId: "del_1",
    toDeliveryId: "del_2",
    vehiclePathCoordinates: shape,
    vehicleDistanceMeters: 807,
    vehicleDurationSeconds: 89,
    walkDistanceMeters: 0,
    status: "connected",
    streetNames: ["Rua Barão da Torre", "Rua Garcia d'Ávila", "Rua Prudente de Morais", "Rua Aníbal de Mendonça"],
    timeBreakdown: { ...breakdown, signals: { count: 1, seconds: 0 } },
    timeEvents: events,
    evidence: { source: "network", category: "network", providerId: "valhalla", profileId: "auto", isNetworkProven: true, isCoincident: false },
  };
};
