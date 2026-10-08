/**
 * core/timeAudit.ts - Soma das parcelas do motor A* por tempo numa tentativa (TASK-RF-091).
 *
 * Card de comparacao, "Copiar Log" e dossie mostram a mesma conta: o tempo do veiculo aberto por tipo.
 * Trechos de outros motores nao tem parcelas; a soma devolve null e quem exibe nao mostra nada.
 */
import type { RouteLeg, TimeBreakdown, TimeEventKind } from "./types";

const KEYS = ["travel", "straight", "rightTurns", "leftTurns", "uTurns", "signals", "protections"] as const;

/** Parcelas somadas dos trechos; null quando nenhum trecho tem parcelas (outro motor). */
export function sumTimeBreakdown(legs: readonly RouteLeg[]): TimeBreakdown | null {
  const withBreakdown = legs.filter((leg) => leg.timeBreakdown);
  if (withBreakdown.length === 0) return null;
  const total = Object.fromEntries(KEYS.map((k) => [k, { count: 0, seconds: 0 }])) as unknown as Record<(typeof KEYS)[number], { count: number; seconds: number }>;
  for (const leg of withBreakdown) {
    for (const k of KEYS) {
      total[k].count += leg.timeBreakdown![k].count;
      total[k].seconds += leg.timeBreakdown![k].seconds;
    }
  }
  return total;
}

/**
 * Quantos semaforos o motor tinha carregados, lido do profileId do trecho (`signals=N`). 0 significa
 * rodada sem semaforos (Overpass indisponivel); null, motor sem essa informacao.
 */
export function signalsLoadedOf(legs: readonly RouteLeg[]): number | null {
  for (const leg of legs) {
    if (!leg.timeBreakdown) continue;
    const match = /(?:^|:)signals=(\d+)/.exec(leg.evidence?.profileId ?? "");
    if (match) return Number(match[1]);
  }
  return null;
}

/** Nome de cada tipo de evento, o mesmo no card, na inspecao de trecho, no log e no dossie. */
export const TIME_EVENT_LABELS: Record<TimeEventKind, string> = {
  signal: "Semáforo",
  right: "Conversão à direita",
  left: "Conversão à esquerda",
  uTurn: "Retorno",
};

const secondsText = (value: number): string => `${Math.round(value)} s`;

/**
 * Parcelas em texto, uma por linha. A protecao (TASK-BG-019) aparece so com a contagem: ela pesa na
 * escolha do caminho e nao entra no tempo.
 */
export function timeBreakdownLines(b: TimeBreakdown): string[] {
  return [
    `Deslocamento: ${secondsText(b.travel.seconds)}`,
    `Semáforos: ${b.signals.count} (${secondsText(b.signals.seconds)})`,
    `Conversões à direita: ${b.rightTurns.count} (${secondsText(b.rightTurns.seconds)})`,
    `Conversões à esquerda: ${b.leftTurns.count} (${secondsText(b.leftTurns.seconds)})`,
    `Retornos: ${b.uTurns.count} (${secondsText(b.uTurns.seconds)})`,
    `Cruzamentos em frente: ${b.straight.count} (${secondsText(b.straight.seconds)})`,
    `Proteções pagas: ${b.protections.count} (fora do tempo)`,
  ];
}
