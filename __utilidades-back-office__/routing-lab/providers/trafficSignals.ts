/**
 * providers/trafficSignals.ts - Nos com semaforo do OSM para o A* por tempo (TASK-SPIKE-006, prototipo).
 *
 * A malha do app so pede vias (src/utils/routing/osm.ts) e nao muda: os semaforos vem de uma consulta
 * propria. Os ids sao ids OSM, os mesmos dos nos da malha. Falha de rede nao derruba a rodada: o motor
 * roda sem semaforos e o motivo volta para o log.
 */

import type { BBox } from "../../../src/utils/routing/osm";

const OVERPASS_ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];

export interface TrafficSignalsResult {
  readonly ids: ReadonlySet<number>;
  readonly source: "overpass" | "unavailable";
  readonly error?: string;
}

/** Semaforo de cruzamento e de faixa de pedestre: os dois param o carro. */
export const buildTrafficSignalsQuery = (bbox: BBox): string => {
  const box = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  return `[out:json][timeout:25];(node["highway"="traffic_signals"](${box});node["crossing"="traffic_signals"](${box}););out ids;`;
};

const cache = new Map<string, TrafficSignalsResult>();

export const fetchTrafficSignals = async (bbox: BBox, options: { fetchImpl?: typeof fetch; signal?: AbortSignal; retryDelayMs?: number } = {}): Promise<TrafficSignalsResult> => {
  const key = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const fetchImpl = options.fetchImpl ?? fetch;
  const errors: string[] = [];
  // Instancias publicas recusam pedido sem User-Agent (406, medido no Node) e limitam (429/504): alterna
  // espelhos e espera entre as voltas. No navegador o User-Agent e do proprio navegador.
  for (let attempt = 0; attempt < OVERPASS_ENDPOINTS.length * 2; attempt++) {
    const endpoint = OVERPASS_ENDPOINTS[attempt % OVERPASS_ENDPOINTS.length];
    if (attempt >= OVERPASS_ENDPOINTS.length) await new Promise((ok) => setTimeout(ok, options.retryDelayMs ?? 5000));
    try {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        body: `data=${encodeURIComponent(buildTrafficSignalsQuery(bbox))}`,
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "eu-roteirizo-laboratorio/a-estrela-por-tempo" },
        signal: options.signal,
      });
      if (!response.ok) {
        errors.push(`${endpoint}: HTTP ${response.status}`);
        continue;
      }
      const data = (await response.json()) as { elements?: { type?: string; id?: number }[] };
      const ids = new Set<number>((data.elements ?? []).filter((e) => e.type === "node" && typeof e.id === "number").map((e) => e.id as number));
      const result: TrafficSignalsResult = { ids, source: "overpass" };
      cache.set(key, result);
      return result;
    } catch (err) {
      if (options.signal?.aborted) throw err;
      errors.push(`${endpoint}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return { ids: new Set(), source: "unavailable", error: errors.join(" | ") };
};
