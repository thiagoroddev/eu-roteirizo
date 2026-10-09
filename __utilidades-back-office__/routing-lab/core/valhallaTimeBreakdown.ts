/**
 * core/valhallaTimeBreakdown.ts - Parcelas do tempo do veículo lidas do Valhalla (TASK-BG-063).
 *
 * O `trace_attributes` do Valhalla, sobre o shape do próprio `/route`, devolve para cada cruzamento os segundos
 * que ele somou ali (`transition_time`), o tempo acumulado e os ângulos de chegada e saída. Os segundos são do
 * Valhalla, sem estimativa; o tipo do evento (direita, esquerda, retorno, em frente) sai do ângulo que o próprio
 * Valhalla devolve, com os mesmos limites do A* por tempo (TASK-RF-091). Medido no Valhalla 3.9.0: semáforo não
 * soma tempo (conta com 0 s) e `maneuver_penalty` pesa só na escolha do caminho, fora do tempo.
 */
import type { Coordinate, TimeBreakdown, TimeComponent, TimeEvent, TimeEventKind } from "./types";

/** Os campos de uma aresta do `trace_attributes` que o laboratório lê. */
export interface ValhallaTraceEdge {
  /** Quilômetros. */
  readonly length: number;
  readonly names?: readonly string[];
  readonly begin_heading?: number;
  readonly end_heading?: number;
  readonly end_shape_index?: number;
  /** Semáforo no fim da aresta, no sentido percorrido. */
  readonly traffic_signal?: boolean;
  readonly end_node?: {
    readonly elapsed_time?: number;
    readonly transition_time?: number;
    readonly traffic_signal?: boolean;
  };
}

/** Abaixo disso o cruzamento é atravessado em frente; a partir do outro limite, é retorno (iguais ao A* por tempo). */
export const VALHALLA_STRAIGHT_MAX_DEGREES = 30;
export const VALHALLA_U_TURN_MIN_DEGREES = 160;

/** Ângulo da conversão em graus, de -180 a 180; positivo = direita (rumo gira no sentido horário). */
export function headingChange(fromHeading: number, toHeading: number): number {
  const delta = (((toHeading - fromHeading) % 360) + 360) % 360;
  return delta > 180 ? delta - 360 : delta;
}

const component = (): TimeComponent => ({ count: 0, seconds: 0 });

/**
 * Converte as arestas do `trace_attributes` nas parcelas do trecho e nos eventos, na ordem do caminho. O tempo do
 * cruzamento no fim de cada aresta vai para o tipo da conversão; semáforo conta com 0 s, porque o Valhalla não
 * soma tempo por ele. `shape` (opcional) dá a posição de cada evento.
 */
export function buildValhallaTimeBreakdown(edges: readonly ValhallaTraceEdge[], shape: readonly Coordinate[] = []): { breakdown: TimeBreakdown; events: TimeEvent[] } {
  const travel = component();
  const straight = component();
  const rightTurns = component();
  const leftTurns = component();
  const uTurns = component();
  const signals = component();
  const events: TimeEvent[] = [];

  let previousElapsed = 0;
  let previousTransition = 0;
  let atMeters = 0;
  edges.forEach((edge, index) => {
    const elapsed = edge.end_node?.elapsed_time ?? previousElapsed + previousTransition;
    // O tempo acumulado no fim da aresta inclui o cruzamento anterior; o que sobra é rodar a aresta.
    travel.seconds += Math.max(0, elapsed - previousElapsed - previousTransition);
    atMeters += edge.length * 1000;
    const transition = edge.end_node?.transition_time ?? 0;
    const position = shape[edge.end_shape_index ?? -1];
    const next = edges[index + 1];
    const fromStreet = edge.names?.[0];
    const toStreet = next?.names?.[0];

    if (edge.traffic_signal || edge.end_node?.traffic_signal) {
      signals.count += 1;
      // Rua do semáforo em toStreet, como no A* por tempo.
      if (position) events.push({ kind: "signal", seconds: 0, atMeters, atSeconds: elapsed, position, toStreet: fromStreet });
    }
    if (next) {
      const angle = edge.end_heading !== undefined && next.begin_heading !== undefined ? headingChange(edge.end_heading, next.begin_heading) : 0;
      const abs = Math.abs(angle);
      const kind: TimeEventKind | "straight" = abs >= VALHALLA_U_TURN_MIN_DEGREES ? "uTurn" : abs < VALHALLA_STRAIGHT_MAX_DEGREES ? "straight" : angle > 0 ? "right" : "left";
      const bucket = kind === "uTurn" ? uTurns : kind === "straight" ? straight : kind === "right" ? rightTurns : leftTurns;
      bucket.count += 1;
      bucket.seconds += transition;
      if (kind !== "straight" && position) events.push({ kind, seconds: transition, atMeters, atSeconds: elapsed, position, fromStreet, toStreet });
    }
    previousElapsed = elapsed;
    previousTransition = transition;
  });

  return {
    breakdown: { travel, straight, rightTurns, leftTurns, uTurns, signals, protections: component(), source: "valhalla" },
    events,
  };
}
