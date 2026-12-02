/* tslint:disable */
/* eslint-disable */
/**
 * A mesma busca local da receita. `walk(âncora, endereços ordenados)` devolve os segundos a pé.
 */
export function search_anchors(n_anchors: number, duration: Float64Array, has_start: boolean, has_end: boolean, stop_overhead: number, max_evaluations: number, perturbation_rounds: number, seed: number, first_anchor: Uint16Array, walk_first_anchor: Uint16Array, validity_offsets: Uint32Array, validity_anchors: Uint16Array, walk_meters: Float64Array, walking_speed: number, walk: Function): SearchOutput;
/**
 * Matriz de duração do A* por tempo. Uma linha por origem, colunas na ordem de `targets`.
 */
export function time_durations(lat: Float64Array, lng: Float64Array, edge_offsets: Uint32Array, edge_to: Uint32Array, edge_meters: Float64Array, edge_speed: Float64Array, edge_way: Float64Array, edge_flags: Uint8Array, junction: Uint8Array, cluster: Int32Array, centroid_lat: Float64Array, centroid_lng: Float64Array, node_rule_offsets: Uint32Array, node_rule_from: Float64Array, node_rule_to: Float64Array, node_rule_only: Uint8Array, way_rule_from: Float64Array, way_rule_via: Float64Array, way_rule_to: Float64Array, way_rule_only: Uint8Array, turn_penalty: number, turn_bias: number, oncoming: number, u_turn: number, u_turn_angle: number, straight_max: number, signal_seconds: number, signal_forget: number, protection_angle: number, protection_turn_m: number, protection_closed_m: number, other_speed: number, sources: Uint32Array, targets: Uint32Array): Float64Array;
/**
 * Distância de rede, em metros, de cada origem para cada destino. Sem caminho: infinito.
 */
export function walk_distances(edge_offsets: Uint32Array, edge_to: Uint32Array, edge_meters: Float64Array, points: Uint32Array): Float64Array;
export class SearchOutput {
  private constructor();
  free(): void;
  readonly evaluations: number;
  readonly improvements: number;
  readonly budget_reached: boolean;
  readonly cost: number;
  readonly rounds: number;
  readonly encoded: Uint16Array;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
  readonly memory: WebAssembly.Memory;
  readonly __wbg_searchoutput_free: (a: number, b: number) => void;
  readonly search_anchors: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number, s: number, t: number, u: any) => number;
  readonly searchoutput_budget_reached: (a: number) => number;
  readonly searchoutput_cost: (a: number) => number;
  readonly searchoutput_encoded: (a: number) => [number, number];
  readonly searchoutput_evaluations: (a: number) => number;
  readonly searchoutput_improvements: (a: number) => number;
  readonly searchoutput_rounds: (a: number) => number;
  readonly time_durations: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number, s: number, t: number, u: number, v: number, w: number, x: number, y: number, z: number, a1: number, b1: number, c1: number, d1: number, e1: number, f1: number, g1: number, h1: number, i1: number, j1: number, k1: number, l1: number, m1: number, n1: number, o1: number, p1: number, q1: number, r1: number, s1: number, t1: number, u1: number, v1: number, w1: number, x1: number, y1: number, z1: number, a2: number, b2: number, c2: number, d2: number) => [number, number];
  readonly walk_distances: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
  readonly __wbindgen_exn_store: (a: number) => void;
  readonly __externref_table_alloc: () => number;
  readonly __wbindgen_export_2: WebAssembly.Table;
  readonly __wbindgen_malloc: (a: number, b: number) => number;
  readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
  readonly __wbindgen_free: (a: number, b: number, c: number) => void;
  readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;
/**
* Instantiates the given `module`, which can either be bytes or
* a precompiled `WebAssembly.Module`.
*
* @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
*
* @returns {InitOutput}
*/
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
* If `module_or_path` is {RequestInfo} or {URL}, makes a request and
* for everything else, calls `WebAssembly.instantiate` directly.
*
* @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
*
* @returns {Promise<InitOutput>}
*/
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
