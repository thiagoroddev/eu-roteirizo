import { vi } from "vitest";
import { haversine } from "../../../../src/utils/routing/geo";
import type { Coordinate } from "../../core/types";

/** Polilinha do Valhalla (precisão 6). */
export function encodeValhallaShape(points: readonly Coordinate[]): string {
  let out = "";
  let prevLat = 0;
  let prevLng = 0;
  const put = (value: number) => {
    let v = value < 0 ? ~(value << 1) : value << 1;
    while (v >= 0x20) {
      out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    out += String.fromCharCode(v + 63);
  };
  for (const p of points) {
    const lat = Math.round(p.lat * 1e6);
    const lng = Math.round(p.lng * 1e6);
    put(lat - prevLat);
    put(lng - prevLng);
    prevLat = lat;
    prevLng = lng;
  }
  return out;
}

/**
 * Valhalla simulado pela geometria: a matriz mede em linha reta e o /route pedestre vira a esquina
 * (lat do ponto de partida, lng do de chegada), medindo `detour` vezes a linha reta.
 */
export function fakeValhallaFetch(options: { readonly detour?: number; readonly streetName?: string } = {}) {
  const detour = options.detour ?? 1.5;
  const toCoord = (l: { lat: number; lon: number }): Coordinate => ({ lat: l.lat, lng: l.lon });
  return vi.fn(async (url: string, init?: { body?: string }) => {
    const body = JSON.parse(init?.body ?? "{}");
    if (url.includes("/sources_to_targets")) {
      const sources = (body.sources as { lat: number; lon: number }[]).map(toCoord);
      const targets = (body.targets as { lat: number; lon: number }[]).map(toCoord);
      return {
        ok: true,
        json: async () => ({ sources_to_targets: sources.map((s) => targets.map((t) => ({ distance: haversine(s, t) / 1000, time: Math.round(haversine(s, t)) }))) }),
      };
    }
    if (url.includes("/route")) {
      const locations = (body.locations as { lat: number; lon: number }[]).map(toCoord);
      const factor = body.costing === "pedestrian" ? detour : 1;
      const legs = locations.slice(1).map((to, i) => {
        const from = locations[i];
        const meters = Math.round(haversine(from, to) * factor);
        return {
          shape: encodeValhallaShape([from, { lat: from.lat, lng: to.lng }, to]),
          summary: { time: meters, length: meters / 1000 },
          maneuvers: [{ street_names: [options.streetName ?? "Rua do Traçado"] }],
        };
      });
      const total = legs.reduce((sum, leg) => sum + leg.summary.length, 0);
      return { ok: true, json: async () => ({ trip: { summary: { time: total * 1000, length: total }, legs } }) };
    }
    return { ok: false, status: 404, text: async () => "not found", json: async () => ({ error: "not found" }) };
  });
}
