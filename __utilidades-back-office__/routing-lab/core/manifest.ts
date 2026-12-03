/**
 * core/manifest.ts - Manifesto reprodutível e integridade de rodadas do laboratório.
 *
 * Cada rodada experimental gera um LabRunManifest com hashes estáveis (SHA-256)
 * do cenário, da malha viária, da fórmula e das versões das receitas executadas,
 * permitindo comparação justa e auditoria offline.
 */

import type { AttemptEligibility, CanonicalRouteMetrics, LabStop, OperationalAssumptions, RouteLeg, RoutingEngineId, Scenario, ScenarioEndpoints, StopMetrics, TechnicalValidity } from "./types";
import type { FormulaDefinition } from "../formulas/definition";
import type { FormulaEvaluationResult } from "../formulas/evaluate";
import type { RecipeSnapshot } from "./recipe";
import type { RouteReading } from "./routeReading";
import type { StepDecisionTrace } from "./trace";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import type { GroupingConfig } from "./grouping";

export const MANIFEST_SCHEMA_VERSION = 2;

export type LabRunStatus = "pending" | "running" | "completed" | "cancelled" | "failed" | "budget-exhausted";

export type LabAttemptStatus = "completed" | "cancelled" | "budget-exhausted" | "failed" | "incompatible";

export interface ComparisonContext {
  readonly version: 1;
  readonly runId: string;
  readonly protocolFingerprint: string;
  readonly formulaFingerprint: string;
  readonly deliveries: readonly { readonly id: string; readonly packageIds: readonly string[]; readonly accessWalkMeters?: number }[];
  /** Effective policies used to build the vehicle legs; absent only in older stored attempts. */
  readonly endpoints?: ScenarioEndpoints;
  readonly fixedPartitionFingerprint?: string;
  readonly limits?: GroupingConfig;
}

export interface CohortWinners {
  readonly cohort: string;
  readonly individual: string | null;
  readonly grouped: string | null;
  readonly tiedAttemptIds: readonly string[];
}

/** Caminhada de um endereço até a âncora da parada: pela rede até o ponto em frente a ele + trecho final até o pino (TASK-BG-068). */
export interface AnchorWalkEvidence {
  readonly deliveryId: string;
  /** Endereço legível (notas, pointId ou id), gravado porque o log comparativo não recebe o cenário. */
  readonly label: string;
  readonly networkMeters: number;
  readonly finalLegMeters: number;
  readonly totalMeters: number;
  readonly walkingSeconds: number;
  readonly networkProven: boolean;
}

/** Evidência do limite de caminhada por parada: o máximo que a elegibilidade usa e, desde a TASK-BG-068, cada endereço. */
export interface ConstraintEvidence {
  readonly stopId: string;
  readonly maxWalkFromAnchorMeters: number;
  readonly networkProven: boolean;
  readonly addresses?: readonly AnchorWalkEvidence[];
}

export interface LabRunAttempt {
  readonly attemptId: string;
  readonly recipeId: string;
  readonly recipeName: string;
  readonly recipeVersion: string;
  readonly status: LabAttemptStatus;
  readonly recipeSnapshot?: RecipeSnapshot;
  readonly comparisonRole?: "candidate" | "reference";
  readonly executionMode?: "individual" | "grouped";
  readonly comparisonContext?: ComparisonContext;
  readonly constraintEvidence?: readonly ConstraintEvidence[];
  readonly validity?: TechnicalValidity;
  readonly validityErrors?: readonly string[];
  readonly eligibility?: AttemptEligibility;
  readonly diagnostics?: readonly string[];
  readonly routeSequence?: readonly string[];
  readonly metrics?: CanonicalRouteMetrics;
  readonly score?: number;
  readonly scoreBreakdown?: FormulaEvaluationResult;
  readonly legs?: readonly RouteLeg[];
  readonly decisionTrace?: readonly StepDecisionTrace[];
  readonly operationsUsed: number;
  readonly stepsUsed: number;
  readonly durationMs: number;
  readonly error?: string;
  /** Avisos que não são erro, mas não podem passar em silêncio (ex.: parada candidata sem caminho descartada, TASK-BG-093). */
  readonly warnings?: readonly string[];
  readonly stops?: readonly LabStop[];
  readonly stopMetrics?: readonly StopMetrics[];
  /** Leitura da rota pronta (ruas que voltam, passagem sem parar). Não é a busca. */
  readonly routeReading?: RouteReading;
}

export interface LabRunManifest {
  readonly schemaVersion?: number;
  readonly runId: string;
  readonly createdAt: string;
  readonly completedAt?: string;
  readonly scenarioFingerprint: string;
  readonly scenarioName: string;
  readonly deliveryCount: number;
  readonly packageCount: number;
  readonly scenario?: Scenario;
  readonly atCodes?: readonly string[];
  readonly roadGraphFingerprint: string;
  readonly endpoints: ScenarioEndpoints;
  readonly formula: FormulaDefinition;
  readonly groupingConfig?: GroupingConfig;
  readonly assumptions?: Partial<OperationalAssumptions>;
  readonly status: LabRunStatus;
  readonly commonPreparationMs: number;
  readonly totalDurationMs: number;
  readonly attempts: readonly LabRunAttempt[];
  readonly winningAttemptId?: string | null;
  readonly winnersByCohort?: readonly CohortWinners[];
}

// ---------------------------------------------------------------------------
// Algoritmo SHA-256 isomorfo e determinístico em TypeScript puro
// (Zero dependências, síncrono, idêntico em Node, Browser e Worker)
// ---------------------------------------------------------------------------

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(n: number, x: number): number {
  return (x >>> n) | (x << (32 - n));
}

export function sha256(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLength = bytes.length * 8;

  // Tamanho com padding: múltiplos de 64 bytes (512 bits)
  const newByteLength = (((bytes.length + 8) >> 6) + 1) << 6;
  const padded = new Uint8Array(newByteLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(newByteLength - 4, bitLength >>> 0, false);
  view.setUint32(newByteLength - 8, Math.floor(bitLength / 0x100000000), false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let i = 0; i < newByteLength; i += 64) {
    for (let t = 0; t < 16; t++) {
      w[t] = view.getUint32(i + t * 4, false);
    }
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
      const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let t = 0; t < 64; t++) {
      const s1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + K[t] + w[t]) >>> 0;
      const s0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const toHex = (n: number) => n.toString(16).padStart(8, "0");
  return `${toHex(h0)}${toHex(h1)}${toHex(h2)}${toHex(h3)}${toHex(h4)}${toHex(h5)}${toHex(h6)}${toHex(h7)}`;
}

/**
 * Converte qualquer objeto para uma string JSON com chaves ordenadas recursivamente.
 * Garante invariância estrita à ordem em que as chaves foram inseridas no objeto.
 */
export function canonicalJsonStringify(obj: unknown): string {
  if (obj === null || typeof obj !== "object") {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return `[${obj.map((item) => canonicalJsonStringify(item)).join(",")}]`;
  }
  const keys = Object.keys(obj as Record<string, unknown>).sort();
  const entries: string[] = [];
  for (const k of keys) {
    const val = (obj as Record<string, unknown>)[k];
    if (val !== undefined) {
      entries.push(`${JSON.stringify(k)}:${canonicalJsonStringify(val)}`);
    }
  }
  return `{${entries.join(",")}}`;
}

/**
 * Calcula o fingerprint SHA-256 estável de um conjunto de paradas agrupadas.
 */
export function computeStopsFingerprint(stops: readonly LabStop[]): string {
  const sorted = [...stops].sort((a, b) => a.id.localeCompare(b.id));
  const representation = sorted
    .map((s) => {
      const sortedDeliveries = [...s.deliveryIds].sort().join(",");
      const lat = s.anchor.position.lat.toFixed(6);
      const lng = s.anchor.position.lng.toFixed(6);
      return `${s.id}:[${sortedDeliveries}]:${lat},${lng}:${s.kind}`;
    })
    .join("|");
  return sha256(`stops-v2:${representation}`);
}

/**
 * Calcula o fingerprint SHA-256 estável de um cenário.
 * Ordena as entregas por pointId para garantir invariância à ordem de linhas de entrada,
 * e inclui a assinatura das paradas agrupadas quando presentes.
 */
export function computeScenarioFingerprint(scenario: Scenario): string {
  const sorted = [...scenario.deliveries].sort((a, b) => a.pointId.localeCompare(b.pointId));
  const representation = sorted.map((d) => `${d.pointId}:${d.coordinate.lat.toFixed(6)},${d.coordinate.lng.toFixed(6)}:pkg=${d.packages.length}`).join("|");
  const stopsPart = scenario.stops && scenario.stops.length > 0 ? `|stops=${computeStopsFingerprint(scenario.stops)}` : "";
  return sha256(`scenario-v1:${representation}${stopsPart}`);
}

/**
 * Calcula o fingerprint SHA-256 estável da configuração de endpoints.
 * Utiliza serialização JSON canônica com ordenação determinística de chaves.
 */
export function computeEndpointsFingerprint(endpoints: ScenarioEndpoints): string {
  const serialized = canonicalJsonStringify(endpoints);
  return sha256(`endpoints-v2:${serialized}`);
}

/**
 * Calcula o fingerprint SHA-256 estável de uma fórmula de avaliação ou objetivo.
 */
export function computeFormulaFingerprint(formula: FormulaDefinition): string {
  const serialized = canonicalJsonStringify(formula);
  return sha256(`formula-v2:${serialized}`);
}

/**
 * Computa um fingerprint determinístico SHA-256 do grafo viário.
 */
export function computeRoadGraphFingerprint(graph: RoadGraph | null): string {
  const nodeId = (id: string | number) => ({ type: typeof id, value: id });
  const compareCanonical = (a: unknown, b: unknown) => {
    const left = canonicalJsonStringify(a);
    const right = canonicalJsonStringify(b);
    return left < right ? -1 : left > right ? 1 : 0;
  };
  const graphIdentity =
    !graph || graph.coords.size === 0
      ? null
      : {
          nodes: [...graph.coords.entries()].map(([id, coord]) => ({ id: nodeId(id), lat: coord.lat, lng: coord.lng })).sort(compareCanonical),
          directedEdges: [...graph.adj.entries()]
            .map(([from, edges]) => ({
              from: nodeId(from),
              edges: edges
                .map((edge) => ({
                  to: nodeId(edge.to),
                  weight: edge.weight,
                  wayName: edge.wayName,
                  highway: edge.highway,
                  isRoundabout: edge.isRoundabout,
                  wayId: edge.wayId,
                  noMotorVehicle: edge.noMotorVehicle,
                }))
                .sort(compareCanonical),
            }))
            .sort(compareCanonical),
          isPedestrian: graph.isPedestrian === true,
          turnRestrictions: {
            byNode: [...(graph.turnRestrictions?.byNode.entries() ?? [])]
              .map(([via, rules]) => ({ via: nodeId(via), rules: rules.map((rule) => ({ ...rule })).sort(compareCanonical) }))
              .sort(compareCanonical),
            byViaWay: [...(graph.turnRestrictions?.byViaWay.entries() ?? [])]
              .map(([viaWay, rules]) => ({ viaWay, rules: rules.map((rule) => ({ ...rule })).sort(compareCanonical) }))
              .sort(compareCanonical),
          },
        };

  // The v2 namespace makes historical coordinate-only v1 fingerprints non-equivalent.
  return sha256(`road-graph-v2:${canonicalJsonStringify(graphIdentity)}`);
}

/**
 * Cria o manifesto de uma rodada experimental.
 */
export function createLabRunManifest(params: {
  runId: string;
  scenario: Scenario;
  roadGraphFingerprint: string;
  endpoints: ScenarioEndpoints;
  formula: FormulaDefinition;
  groupingConfig?: GroupingConfig;
  status?: LabRunStatus;
  commonPreparationMs?: number;
  totalDurationMs?: number;
  attempts?: LabRunAttempt[];
  winningAttemptId?: string | null;
  schemaVersion?: number;
}): LabRunManifest {
  const totalPackages = params.scenario.deliveries.reduce((sum, d) => sum + d.packages.length, 0);

  return {
    schemaVersion: params.schemaVersion ?? MANIFEST_SCHEMA_VERSION,
    runId: params.runId,
    createdAt: new Date().toISOString(),
    scenarioFingerprint: computeScenarioFingerprint(params.scenario),
    scenarioName: params.scenario.title,
    deliveryCount: params.scenario.deliveries.length,
    packageCount: totalPackages,
    scenario: params.scenario,
    atCodes: params.scenario.atCodes ? [...params.scenario.atCodes] : undefined,
    roadGraphFingerprint: params.roadGraphFingerprint,
    endpoints: params.endpoints,
    formula: params.formula,
    groupingConfig: params.groupingConfig,
    status: params.status ?? "pending",
    commonPreparationMs: params.commonPreparationMs ?? 0,
    totalDurationMs: params.totalDurationMs ?? 0,
    attempts: params.attempts ?? [],
    winningAttemptId: params.winningAttemptId ?? null,
  };
}

/** Motor de uma rodada, inclusive o geodésico de quando não havia malha. */
export type RunRoutingEngine = RoutingEngineId | "synthetic";

/**
 * Motor com que a rodada rodou, pela evidência gravada (TASK-BG-069). O manifesto não tem campo de motor, mas o
 * `roadGraphFingerprint` o codifica no momento da rodada ("valhalla:local", sufixo ":time" no A* por tempo,
 * "synthetic_geodesic_v1" no geodésico, hash do grafo no Local A*), e os trechos carregam prova (Valhalla,
 * parcelas de tempo do A* por tempo). A seleção atual da tela só vale quando não há evidência: ela pode ter mudado
 * depois da rodada.
 */
export function resolveRunRoutingEngine(input: {
  readonly roadGraphFingerprint?: string | null;
  readonly attempts?: readonly LabRunAttempt[];
  readonly selected?: RoutingEngineId | null;
  readonly fallback?: RunRoutingEngine;
}): RunRoutingEngine {
  const fingerprint = input.roadGraphFingerprint ?? undefined;
  const legs = (input.attempts ?? []).flatMap((attempt) => attempt.legs ?? []);
  if (fingerprint === "valhalla:local" || legs.some((leg) => leg.evidence?.providerId === "valhalla")) return "valhalla";
  if (fingerprint?.endsWith(":time") || legs.some((leg) => leg.timeBreakdown)) return "local-time";
  if (fingerprint === "synthetic_geodesic_v1") return "synthetic";
  if (fingerprint) return "local";
  return input.selected ?? input.fallback ?? "local";
}
