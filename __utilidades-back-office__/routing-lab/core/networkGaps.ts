/**
 * core/networkGaps.ts - Pontos sem caminho na malha e o motivo, por extenso (TASK-BG-093).
 *
 * O laboratório não estima trecho que a malha não tem: a receita que esbarra nele falha com o motivo detalhado
 * (quais pontos, onde, motor e malha, o que fazer), e as demais seguem. Este módulo acha os pontos obrigatórios
 * sem caminho numa matriz e monta o texto, o mesmo para o runner, o dossiê e a tela.
 *
 * Puro: sem fetch, DOM ou IndexedDB.
 */

import type { Coordinate } from "./types";

/** Como a matriz responde se há caminho de um ponto a outro. */
export interface ConnectivityMatrix {
  isConnected(fromId: string, toId: string): boolean;
}

export type NetworkGapKind = "unreachable-from-start" | "no-entry" | "no-exit";

export interface NetworkGap {
  readonly pointId: string;
  readonly kind: NetworkGapKind;
}

export interface RequiredPointsInput {
  /** Pontos que a rota tem de visitar (entregas ou paradas), sem a partida e a chegada. */
  readonly pointIds: readonly string[];
  /** Partida fixa, quando houver. */
  readonly startId?: string;
  /** Chegada fixa, quando houver (em rota circular, a própria partida). */
  readonly endId?: string;
}

/**
 * Pontos obrigatórios que nenhuma rota consegue visitar dentro da malha:
 * - com partida fixa, o que a partida não alcança;
 * - com partida livre, os que nenhum outro ponto alcança, quando são mais de um (um deles poderia ser o início);
 * - os que não alcançam nenhum outro ponto nem a chegada: com chegada fixa, todos; sem ela, quando são mais de um
 *   (um deles poderia ser o último).
 */
export function findRequiredPointGaps(matrix: ConnectivityMatrix, input: RequiredPointsInput): readonly NetworkGap[] {
  const { pointIds, startId, endId } = input;
  const gaps: NetworkGap[] = [];
  const reported = new Set<string>();
  const add = (pointId: string, kind: NetworkGapKind): void => {
    if (reported.has(pointId)) return;
    reported.add(pointId);
    gaps.push({ pointId, kind });
  };

  if (startId !== undefined) {
    for (const id of pointIds) if (!matrix.isConnected(startId, id)) add(id, "unreachable-from-start");
  } else {
    const noEntry = pointIds.filter((id) => !pointIds.some((other) => other !== id && matrix.isConnected(other, id)));
    if (noEntry.length > 1) for (const id of noEntry) add(id, "no-entry");
  }

  const exits = endId !== undefined ? [...pointIds, endId] : pointIds;
  const noExit = pointIds.filter((id) => !exits.some((other) => other !== id && matrix.isConnected(id, other)));
  if (endId !== undefined || noExit.length > 1) for (const id of noExit) add(id, "no-exit");

  return gaps;
}

/** Como um ponto aparece no motivo: o endereço ou o nome, a rua e as coordenadas. */
export interface GapPointLabel {
  readonly label: string;
  readonly coordinate?: Coordinate;
  readonly streetName?: string;
}

/** Motor e malha da rodada, para o motivo dizer com o que foi calculado. */
export interface GapContext {
  readonly providerId?: string;
  readonly graphNodeCount?: number;
}

const ENGINE_NAMES: Readonly<Record<string, string>> = {
  "local-road": "Local A*",
  "local-road-time": "A* por tempo",
  "local-walking": "caminhada pela malha",
  valhalla: "Valhalla",
};

const formatCoordinate = (c: Coordinate): string => `${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}`;

/** "Rua X, 10" (-22.98, -43.20, Rua X) */
export const describeGapPoint = (point: GapPointLabel | undefined, fallbackId: string): string => {
  if (!point) return `"${fallbackId}"`;
  const where = [point.coordinate ? formatCoordinate(point.coordinate) : null, point.streetName || null].filter(Boolean).join(", ");
  return where ? `"${point.label}" (${where})` : `"${point.label}"`;
};

const describeContext = (context: GapContext): string => {
  const engine = context.providerId ? (ENGINE_NAMES[context.providerId] ?? context.providerId) : "motor da rodada";
  const graph = context.graphNodeCount !== undefined ? `malha OSM de ${context.graphNodeCount} nós` : "malha da rodada";
  return `${engine}, ${graph}`;
};

const WHAT_TO_DO =
  'O que fazer: a malha não cobre o caminho até esses pontos (mão única, retorno ou acesso fora da área baixada). Carregue uma malha maior ("Carregar malha de arquivo", ou baixe de novo com margem maior) e rode de novo.';

/** Motivo da receita que não foi calculada porque pontos obrigatórios não têm caminho na malha. */
export function describeRequiredPointGaps(
  gaps: readonly NetworkGap[],
  points: ReadonlyMap<string, GapPointLabel>,
  context: GapContext & { readonly start?: GapPointLabel; readonly end?: GapPointLabel }
): string {
  const lines = [`Sem caminho na malha para o veículo (${describeContext(context)}). A receita não foi calculada: ${gaps.length} ponto(s) obrigatório(s) sem caminho.`];
  for (const gap of gaps) {
    const point = describeGapPoint(points.get(gap.pointId), gap.pointId);
    if (gap.kind === "unreachable-from-start")
      lines.push(`- Parada de ${point}: não há caminho da partida${context.start ? ` ${describeGapPoint(context.start, "partida")}` : ""} até ela dentro da malha.`);
    else if (gap.kind === "no-entry") lines.push(`- Parada de ${point}: nenhum outro ponto da rota chega até ela dentro da malha.`);
    else
      lines.push(`- Parada de ${point}: dela não há caminho para nenhum outro ponto da rota${context.end ? ` nem para a chegada ${describeGapPoint(context.end, "chegada")}` : ""} dentro da malha.`);
  }
  lines.push("", WHAT_TO_DO);
  return lines.join("\n");
}

/** Um trecho da rota escolhida que não tem caminho na malha. */
export interface MissingLegInfo {
  /** Posição do trecho na rota, a partir de 1. */
  readonly position: number;
  readonly from: GapPointLabel | undefined;
  readonly fromId: string;
  readonly to: GapPointLabel | undefined;
  readonly toId: string;
  /** Veículo ou caminhada da parada. */
  readonly mode: "vehicle" | "walking";
}

/** Motivo da receita cuja rota escolhida usa trecho sem caminho na malha. */
export function describeMissingLegs(missing: readonly MissingLegInfo[], context: GapContext): string {
  const lines = [`A rota escolhida pela receita usa ${missing.length} trecho(s) sem caminho na malha (${describeContext(context)}); o trecho não é estimado.`];
  for (const leg of missing) {
    lines.push(
      leg.mode === "vehicle"
        ? `- Trecho ${leg.position}, de veículo: de ${describeGapPoint(leg.from, leg.fromId)} para ${describeGapPoint(leg.to, leg.toId)}.`
        : `- Parada ${leg.position}: a caminhada de ${describeGapPoint(leg.from, leg.fromId)} até os endereços dela não tem caminho na malha.`
    );
  }
  lines.push("", WHAT_TO_DO);
  return lines.join("\n");
}

/** Endereço da receita que forma as próprias paradas sem nenhuma parada alcançável na malha. */
export interface UnservedAddress {
  readonly label: string;
  /** Paradas candidatas descartadas, já descritas (rua, coordenadas e o porquê). */
  readonly discarded: readonly string[];
}

/** Motivo da receita que não foi calculada porque endereços ficaram sem parada alcançável na malha. */
export function describeUnservedAddresses(addresses: readonly UnservedAddress[], context: GapContext): string {
  const lines = [`Sem caminho na malha para o veículo (${describeContext(context)}). A receita não foi calculada: ${addresses.length} endereço(s) sem nenhuma parada alcançável.`];
  for (const address of addresses) {
    lines.push(`- Endereço "${address.label}": nenhuma parada alcançável; candidatas descartadas:`);
    for (const item of address.discarded) lines.push(`  - ${item}`);
  }
  lines.push("", WHAT_TO_DO);
  return lines.join("\n");
}
