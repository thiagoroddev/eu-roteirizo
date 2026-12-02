/**
 * Ponte da busca local para o WASM. O módulo é gerado por `wasm-pack` em `rust-solver/pkg`.
 * Sem essa pasta, a receita segue só em TypeScript e o dossiê diz que o Rust não entrou.
 */

export interface RustAnchorRequest {
  readonly nAnchors: number;
  readonly duration: Float64Array;
  readonly hasStart: boolean;
  readonly hasEnd: boolean;
  readonly stopOverhead: number;
  readonly maxEvaluations: number;
  readonly perturbationRounds: number;
  readonly seed: number;
  readonly firstAnchor: Uint16Array;
  readonly walkFirstAnchor: Uint16Array;
  readonly validityOffsets: Uint32Array;
  readonly validityAnchors: Uint16Array;
  /** Metros arredondados, âncoras e depois as frentes dos endereços. Sem isso, `walk` é chamado a cada grupo novo. */
  readonly walkMeters?: Float64Array;
  readonly walkingSpeed?: number;
  readonly walk: (anchor: number, members: readonly number[]) => number;
}

export interface RustAnchorStop {
  readonly anchor: number;
  readonly members: readonly number[];
}

export interface RustAnchorResult {
  readonly stops: readonly RustAnchorStop[];
  readonly cost: number;
  readonly evaluations: number;
  readonly rounds: number;
  readonly improvements: number;
  readonly budgetReached: boolean;
  readonly milliseconds: number;
}

export interface AnchorSearchModule {
  default: (input?: { module_or_path: string | URL | ArrayBuffer }) => Promise<unknown>;
  time_durations: (
    lat: Float64Array,
    lng: Float64Array,
    edgeOffsets: Uint32Array,
    edgeTo: Uint32Array,
    edgeMeters: Float64Array,
    edgeSpeed: Float64Array,
    edgeWay: Float64Array,
    edgeFlags: Uint8Array,
    junction: Uint8Array,
    cluster: Int32Array,
    centroidLat: Float64Array,
    centroidLng: Float64Array,
    nodeRuleOffsets: Uint32Array,
    nodeRuleFrom: Float64Array,
    nodeRuleTo: Float64Array,
    nodeRuleOnly: Uint8Array,
    wayRuleFrom: Float64Array,
    wayRuleVia: Float64Array,
    wayRuleTo: Float64Array,
    wayRuleOnly: Uint8Array,
    turnPenalty: number,
    turnBias: number,
    oncoming: number,
    uTurn: number,
    uTurnAngle: number,
    straightMax: number,
    signalSeconds: number,
    signalForget: number,
    protectionAngle: number,
    protectionTurnMeters: number,
    protectionClosedMeters: number,
    otherSpeed: number,
    sources: Uint32Array,
    targets: Uint32Array
  ) => Float64Array;
  walk_distances: (edgeOffsets: Uint32Array, edgeTo: Uint32Array, edgeMeters: Float64Array, points: Uint32Array) => Float64Array;
  search_anchors: (
    nAnchors: number,
    duration: Float64Array,
    hasStart: boolean,
    hasEnd: boolean,
    stopOverhead: number,
    maxEvaluations: number,
    perturbationRounds: number,
    seed: number,
    firstAnchor: Uint16Array,
    walkFirstAnchor: Uint16Array,
    validityOffsets: Uint32Array,
    validityAnchors: Uint16Array,
    walkMeters: Float64Array,
    walkingSpeed: number,
    walk: (anchor: number, members: number[]) => number
  ) => {
    readonly cost: number;
    readonly evaluations: number;
    readonly rounds: number;
    readonly improvements: number;
    readonly budget_reached: boolean;
    readonly encoded: Uint16Array;
    free?: () => void;
  };
}

let loading: Promise<AnchorSearchModule> | null = null;

const wasmBytes = async (url: string): Promise<ArrayBuffer | Uint8Array> => {
  if (import.meta.env.VITEST) {
    const { readFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    return readFile(join(process.cwd(), "__utilidades-back-office__/routing-lab/rust-solver/pkg/anchor_search_bg.wasm"));
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`WASM não carregou (${response.status}).`);
  return response.arrayBuffer();
};

export const loadAnchorModule = (): Promise<AnchorSearchModule> => {
  loading ??= import("../rust-solver/pkg/anchor_search.js").then(async (mod: AnchorSearchModule) => {
    const wasmUrl = (await import("../rust-solver/pkg/anchor_search_bg.wasm?url")).default as string;
    await mod.default({ module_or_path: await wasmBytes(wasmUrl) });
    return mod;
  });
  return loading;
};

const decodeStops = (encoded: Uint16Array): RustAnchorStop[] => {
  const stops: RustAnchorStop[] = [];
  let cursor = 0;
  while (cursor < encoded.length) {
    const anchor = encoded[cursor++];
    const count = encoded[cursor++];
    const members: number[] = [];
    for (let index = 0; index < count; index++) members.push(encoded[cursor++]);
    stops.push({ anchor, members });
  }
  return stops;
};

/** Roda a busca local compilada. Falha se o pacote WASM ainda não foi gerado. */
export const searchAnchorsRust = async (request: RustAnchorRequest): Promise<RustAnchorResult> => {
  const mod = await loadAnchorModule();
  const started = performance.now();
  const output = mod.search_anchors(
    request.nAnchors,
    request.duration,
    request.hasStart,
    request.hasEnd,
    request.stopOverhead,
    request.maxEvaluations,
    request.perturbationRounds,
    request.seed,
    request.firstAnchor,
    request.walkFirstAnchor,
    request.validityOffsets,
    request.validityAnchors,
    request.walkMeters ?? new Float64Array(),
    request.walkingSpeed ?? 1,
    (anchor, members) => request.walk(anchor, members)
  );
  const stops = decodeStops(output.encoded);
  const result = {
    stops,
    cost: output.cost,
    evaluations: output.evaluations,
    rounds: output.rounds,
    improvements: output.improvements,
    budgetReached: output.budget_reached,
    milliseconds: performance.now() - started,
  };
  output.free?.();
  return result;
};
