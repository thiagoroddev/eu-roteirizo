/**
 * Situação de um trecho do veículo pela evidência dele (TASK-BG-094), a mesma regra para o dossiê e o mapa.
 * Sem caminho não é estimativa: o trecho que a malha não alcança (evidência `unavailable`, distância infinita)
 * não foi estimado, e dizer que foi faz quem lê achar que houve linha reta onde não houve nada.
 */

import type { RouteLeg } from "./types";

export type SituacaoDoTrecho = "sem-caminho" | "estimado" | "conectado";

export function situacaoDoTrecho(leg: RouteLeg): SituacaoDoTrecho {
  const evidence = leg.evidence;
  if (evidence?.source === "unavailable" || leg.status === "missing" || !Number.isFinite(leg.vehicleDistanceMeters)) return "sem-caminho";
  if (leg.status === "estimatedAccess" || evidence?.source === "fallback" || evidence?.source === "synthetic") return "estimado";
  return "conectado";
}
