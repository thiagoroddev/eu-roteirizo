/**
 * Leitura da rota pronta: rua que continua, rua que volta, e parada ainda não
 * atendida cujo pino ou âncora fica perto da polilinha.
 *
 * Não é a busca. A receita de âncoras não escolhe o próximo passo; ela compara
 * rotas inteiras. O delta daqui é o tempo de veículo de antecipar uma parada
 * que já existe. Caminhada, atendimento e os 30 s da parada não entram de novo.
 */
import { haversine } from "../../../src/utils/routing/geo";
import type { Coordinate, LabStop, RouteLeg, Scenario } from "./types";
import { walkTarget } from "./vehicleAnchor";

/** Âncora a até esta distância do traçado conta como passagem. A porta usa o limite a pé da receita. */
export const ANCHOR_PASS_METERS = 15;
export const DEFAULT_DOOR_PASS_METERS = 60;

const SEARCH_LINE = /^(?:Busca local:|Limite de |Orçamento da rodada|Conta:)/;

export interface StreetReuse {
  readonly name: string;
  /** Trechos (1 = o primeiro) em que a rua aparece. */
  readonly legs: readonly number[];
  /** Vezes em que a rua segue de um trecho para o imediatamente seguinte. */
  readonly continuations: number;
  /** Vezes em que a rua some e volta num trecho posterior. */
  readonly returns: number;
}

export interface PassWithoutStop {
  readonly leg: number;
  readonly stopId: string;
  readonly label: string;
  readonly doorMeters: number | null;
  readonly anchorMeters: number;
  readonly byDoor: boolean;
  readonly byAnchor: boolean;
  /** Segundos de veículo a mais (positivo) ou a menos (negativo) se a parada fosse antecipada para este trecho. */
  readonly vehicleDeltaSeconds: number | null;
}

/** Âncoras ainda não atendidas que este trecho já cobre, trazidas juntas para esta passagem. */
export interface ClusterOnPass {
  readonly leg: number;
  readonly stopIds: readonly string[];
  readonly labels: readonly string[];
  /** Tempo de veículo da rota inteira, com o grupo aqui e fora de onde está. Negativo economiza. */
  readonly vehicleDeltaSeconds: number | null;
}

export interface RouteReading {
  readonly doorMeters: number;
  readonly anchorMeters: number;
  readonly streets: readonly StreetReuse[];
  readonly passes: readonly PassWithoutStop[];
  /** Grupos de duas ou mais âncoras cobertas pelo mesmo trecho. Rodada antiga pode omitir. */
  readonly clusters?: readonly ClusterOnPass[];
  /** Porta pendente mais próxima do traçado, mesmo fora do limite. `null` sem geometria. */
  readonly closestPendingDoorMeters: number | null;
  readonly geometry: "medida" | "ausente";
  readonly searchLines: readonly string[];
}

export interface RouteReadingStop {
  readonly id: string;
  readonly label: string;
  readonly anchor: Coordinate;
  readonly doors: readonly Coordinate[];
}

export interface RouteReadingLeg {
  readonly fromId: string | null;
  readonly toId: string | null;
  readonly streetNames: readonly string[];
  readonly path: readonly Coordinate[];
}

export type TravelSeconds = (fromId: string | null, toId: string | null) => number | null;

/** Metros do ponto até o trecho mais perto da polilinha. Sem dois vértices, não há geometria. */
export const metersToPolyline = (point: Coordinate, path: readonly Coordinate[]): number | null => {
  if (path.length < 2) return null;
  let best = Number.POSITIVE_INFINITY;
  for (let index = 0; index < path.length - 1; index++) {
    best = Math.min(best, metersToSegment(point, path[index], path[index + 1]));
  }
  return best;
};

const projectSegment = (point: Coordinate, start: Coordinate, end: Coordinate): { distance: number; along: number } => {
  const length = haversine(start, end);
  if (length < 0.5) return { distance: haversine(point, start), along: 0 };
  const lngScale = 111_320 * Math.cos((start.lat * Math.PI) / 180);
  const latScale = 110_540;
  const endX = (end.lng - start.lng) * lngScale;
  const endY = (end.lat - start.lat) * latScale;
  const pointX = (point.lng - start.lng) * lngScale;
  const pointY = (point.lat - start.lat) * latScale;
  const span = endX * endX + endY * endY;
  const raw = span === 0 ? 0 : (pointX * endX + pointY * endY) / span;
  const ratio = Math.min(1, Math.max(0, raw));
  return { distance: Math.hypot(pointX - ratio * endX, pointY - ratio * endY), along: ratio * length };
};

const metersToSegment = (point: Coordinate, start: Coordinate, end: Coordinate): number => projectSegment(point, start, end).distance;

/** Metros ao longo da polilinha até a projeção mais perto. Empate fica com o ponto mais cedo. */
export const alongPolyline = (point: Coordinate, path: readonly Coordinate[]): number | null => {
  if (path.length < 2) return null;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestAlong = 0;
  let covered = 0;
  for (let index = 0; index < path.length - 1; index++) {
    const projected = projectSegment(point, path[index], path[index + 1]);
    if (projected.distance < bestDistance - 0.01) {
      bestDistance = projected.distance;
      bestAlong = covered + projected.along;
    }
    covered += haversine(path[index], path[index + 1]);
  }
  return bestAlong;
};

export const streetReuse = (legs: readonly { streetNames: readonly string[] }[]): StreetReuse[] => {
  const visits = new Map<string, number[]>();
  legs.forEach((leg, index) => {
    const seen = new Set<string>();
    for (const raw of leg.streetNames) {
      const name = raw.trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const list = visits.get(name) ?? [];
      list.push(index + 1);
      visits.set(name, list);
    }
  });
  const streets: StreetReuse[] = [];
  for (const [name, legNumbers] of visits) {
    if (legNumbers.length < 2) continue;
    let continuations = 0;
    let groups = 1;
    for (let index = 1; index < legNumbers.length; index++) {
      if (legNumbers[index] === legNumbers[index - 1] + 1) continuations += 1;
      else groups += 1;
    }
    streets.push({ name, legs: legNumbers, continuations, returns: groups - 1 });
  }
  streets.sort((a, b) => b.returns - a.returns || b.continuations - a.continuations || (a.name < b.name ? -1 : 1));
  return streets;
};

const finite = (value: number | null): value is number => value !== null && Number.isFinite(value);

/**
 * Tempo de veículo de tirar a parada de onde está e colocá-la entre `fromId` e `toId`.
 * `null` num extremo sem partida ou sem chegada vale 0. Caminho ausente na matriz devolve null.
 */
export const moveDeltaSeconds = (
  sequence: readonly string[],
  stopId: string,
  fromId: string | null,
  toId: string | null,
  travel: TravelSeconds,
): number | null => {
  const index = sequence.indexOf(stopId);
  if (index < 0 || stopId === fromId || stopId === toId) return null;
  const at = (from: string | null, to: string | null): number | null => {
    if (from === null && to === null) return 0;
    return travel(from, to);
  };
  const previous = index === 0 ? null : sequence[index - 1];
  const next = index === sequence.length - 1 ? null : sequence[index + 1];
  const leaving = at(previous, stopId);
  const arriving = at(stopId, next);
  const bridge = at(previous, next);
  const into = at(fromId, stopId);
  const out = at(stopId, toId);
  const direct = at(fromId, toId);
  if (!finite(leaving) || !finite(arriving) || !finite(bridge) || !finite(into) || !finite(out) || !finite(direct)) return null;
  const removed = leaving + arriving - bridge;
  const added = into + out - direct;
  return added - removed;
};

const vehicleRouteSeconds = (ids: readonly string[], travel: TravelSeconds): number | null => {
  let total = 0;
  let previous: string | null = null;
  for (const id of ids) {
    const hop = travel(previous, id);
    if (!finite(hop)) return null;
    total += hop;
    previous = id;
  }
  const end = travel(previous, null);
  if (!finite(end)) return null;
  return total + end;
};

/** Tira o grupo de onde está e o coloca, na ordem dada, imediatamente antes de `toId`. */
export const clusterDeltaSeconds = (sequence: readonly string[], toId: string, orderedIds: readonly string[], travel: TravelSeconds): number | null => {
  if (orderedIds.length < 2 || orderedIds.includes(toId)) return null;
  const moving = new Set(orderedIds);
  const rest = sequence.filter((id) => !moving.has(id));
  const at = rest.indexOf(toId);
  if (at < 0) return null;
  const before = vehicleRouteSeconds(sequence, travel);
  const after = vehicleRouteSeconds([...rest.slice(0, at), ...orderedIds, ...rest.slice(at)], travel);
  if (before === null || after === null) return null;
  return after - before;
};

export const buildRouteReading = (input: {
  readonly legs: readonly RouteReadingLeg[];
  readonly stops: readonly RouteReadingStop[];
  readonly doorMeters?: number;
  readonly anchorMeters?: number;
  readonly travelSeconds?: TravelSeconds;
  readonly diagnostics?: readonly string[];
}): RouteReading => {
  const doorMeters = input.doorMeters ?? DEFAULT_DOOR_PASS_METERS;
  const anchorMeters = input.anchorMeters ?? ANCHOR_PASS_METERS;
  const sequence = input.stops.map((stop) => stop.id);
  const byId = new Map(input.stops.map((stop) => [stop.id, stop]));
  const measured = input.legs.some((leg) => leg.path.length >= 2);
  const passes: PassWithoutStop[] = [];
  const clusters: ClusterOnPass[] = [];
  let closestPendingDoorMeters: number | null = null;
  if (measured) {
    input.legs.forEach((leg, index) => {
      if (!leg.toId || !byId.has(leg.toId) || leg.path.length < 2) return;
      const arrival = sequence.indexOf(leg.toId);
      for (const stop of input.stops) {
        const place = sequence.indexOf(stop.id);
        if (place <= arrival) continue;
        const anchorDistance = metersToPolyline(stop.anchor, leg.path);
        const doorDistance = stop.doors.reduce<number | null>((best, door) => {
          const distance = metersToPolyline(door, leg.path);
          if (distance === null) return best;
          return best === null ? distance : Math.min(best, distance);
        }, null);
        if (doorDistance !== null) closestPendingDoorMeters = closestPendingDoorMeters === null ? doorDistance : Math.min(closestPendingDoorMeters, doorDistance);
        const byAnchor = anchorDistance !== null && anchorDistance <= anchorMeters;
        const byDoor = doorDistance !== null && doorDistance <= doorMeters;
        if (!byAnchor && !byDoor) continue;
        passes.push({
          leg: index + 1,
          stopId: stop.id,
          label: stop.label,
          doorMeters: doorDistance,
          anchorMeters: anchorDistance ?? Number.POSITIVE_INFINITY,
          byDoor,
          byAnchor,
          vehicleDeltaSeconds: input.travelSeconds ? moveDeltaSeconds(sequence, stop.id, leg.fromId, leg.toId, input.travelSeconds) : null,
        });
      }
      if (!leg.toId) return;
      const covered: { id: string; label: string; along: number }[] = [];
      for (const stop of input.stops) {
        if (sequence.indexOf(stop.id) <= arrival) continue;
        const anchorDistance = metersToPolyline(stop.anchor, leg.path);
        if (anchorDistance === null || anchorDistance > anchorMeters) continue;
        const along = alongPolyline(stop.anchor, leg.path);
        if (along === null) continue;
        covered.push({ id: stop.id, label: stop.label, along });
      }
      if (covered.length < 2) return;
      covered.sort((a, b) => a.along - b.along || (a.id < b.id ? -1 : 1));
      const orderedIds = covered.map((stop) => stop.id);
      clusters.push({
        leg: index + 1,
        stopIds: orderedIds,
        labels: covered.map((stop) => stop.label),
        vehicleDeltaSeconds: input.travelSeconds ? clusterDeltaSeconds(sequence, leg.toId, orderedIds, input.travelSeconds) : null,
      });
    });
  }
  return {
    doorMeters,
    anchorMeters,
    streets: streetReuse(input.legs),
    passes,
    clusters,
    closestPendingDoorMeters: measured ? closestPendingDoorMeters : null,
    geometry: measured ? "medida" : "ausente",
    searchLines: (input.diagnostics ?? []).filter((line) => SEARCH_LINE.test(line)),
  };
};

const labelOf = (stop: LabStop, scenario: Scenario): string => {
  if (stop.notes?.trim()) return stop.notes.trim();
  const notes = stop.deliveryIds
    .map((id) => scenario.deliveries.find((delivery) => delivery.id === id)?.notes?.trim())
    .filter((note): note is string => Boolean(note));
  return notes[0] ?? stop.id;
};

export const buildRouteReadingFromAttempt = (
  attempt: { readonly routeSequence?: readonly string[]; readonly stops?: readonly LabStop[]; readonly legs?: readonly RouteLeg[]; readonly diagnostics?: readonly string[] },
  scenario: Scenario,
  options?: { readonly doorMeters?: number; readonly travelSeconds?: TravelSeconds },
): RouteReading | null => {
  const legs = attempt.legs ?? [];
  if (legs.length === 0) return null;
  const deliveries = new Map(scenario.deliveries.map((delivery) => [delivery.id, delivery]));
  const stopsById = new Map((attempt.stops ?? []).map((stop) => [stop.id, stop]));
  const stopIdByEndpoint = new Map<string, string>();
  for (const stop of attempt.stops ?? []) {
    stopIdByEndpoint.set(stop.id, stop.id);
    for (const deliveryId of stop.deliveryIds) stopIdByEndpoint.set(deliveryId, stop.id);
  }
  const endpoint = (id: string | null): string | null => (id === null ? null : (stopIdByEndpoint.get(id) ?? id));
  const ids = attempt.routeSequence ?? [];
  const stops: RouteReadingStop[] = [];
  for (const id of ids) {
    const stop = stopsById.get(id);
    if (stop) {
      stops.push({
        id: stop.id,
        label: labelOf(stop, scenario),
        anchor: stop.anchor.position,
        doors: stop.deliveryIds.flatMap((deliveryId) => {
          const delivery = deliveries.get(deliveryId);
          return delivery ? [delivery.coordinate] : [];
        }),
      });
      continue;
    }
    const delivery = deliveries.get(id);
    if (!delivery) continue;
    stops.push({
      id: delivery.id,
      label: delivery.notes?.trim() || delivery.pointId || delivery.id,
      anchor: walkTarget(delivery),
      doors: [delivery.coordinate],
    });
  }
  return buildRouteReading({
    legs: legs.map((leg) => ({
      fromId: endpoint(leg.fromDeliveryId),
      toId: endpoint(leg.toDeliveryId),
      streetNames: leg.streetNames ?? [],
      path: leg.vehiclePathCoordinates ?? [],
    })),
    stops,
    doorMeters: options?.doorMeters,
    travelSeconds: options?.travelSeconds,
    diagnostics: attempt.diagnostics,
  });
};

/** A geometria é sempre recalculada. O delta guardado na tentativa só entra quando a mesma parada no mesmo trecho reaparece. */
const clusterKey = (cluster: ClusterOnPass): string => `${cluster.leg}\u0000${[...cluster.stopIds].sort().join(",")}`;

export const mergeStoredDeltas = (reading: RouteReading, stored: RouteReading | undefined): RouteReading => {
  if (!stored) return reading;
  const delta = new Map((stored.passes ?? []).map((pass) => [`${pass.leg}\u0000${pass.stopId}`, pass.vehicleDeltaSeconds]));
  const storedClusters = new Map((stored.clusters ?? []).map((cluster) => [clusterKey(cluster), cluster.vehicleDeltaSeconds]));
  return {
    ...reading,
    passes: reading.passes.map((pass) => {
      const kept = delta.get(`${pass.leg}\u0000${pass.stopId}`);
      return kept === undefined ? pass : { ...pass, vehicleDeltaSeconds: kept };
    }),
    clusters: (reading.clusters ?? []).map((cluster) => {
      const kept = storedClusters.get(clusterKey(cluster));
      return kept === undefined ? cluster : { ...cluster, vehicleDeltaSeconds: kept };
    }),
  };
};

const meters = (value: number | null): string => (value === null || !Number.isFinite(value) ? "—" : `${Math.round(value)} m`);

export const formatDelta = (seconds: number | null): string => {
  if (seconds === null || !Number.isFinite(seconds)) return "sem matriz";
  const rounded = Math.round(seconds);
  if (rounded === 0) return "0 s";
  return `${rounded > 0 ? "+" : "-"}${Math.abs(rounded)} s`;
};

/** O mesmo Markdown da tela e do dossiê. */
export const formatRouteReading = (reading: RouteReading): string => {
  const lines: string[] = [];
  lines.push("## Leitura da rota");
  lines.push("");
  lines.push(
    `Porta a até **${reading.doorMeters} m** do traçado; âncora a até **${reading.anchorMeters} m**. Antecipar uma parada que já existe mexe só no tempo de veículo. A caminhada, o atendimento e os 30 s da parada continuam.`,
  );
  lines.push("");
  lines.push("### Limite da busca");
  lines.push("");
  if (reading.searchLines.length === 0) lines.push("_A receita não registrou avaliações, melhorias nem teto._");
  else for (const line of reading.searchLines) lines.push(`- ${line}`);
  lines.push("");
  lines.push("### Ruas que reaparecem");
  lines.push("");
  if (reading.streets.length === 0) {
    lines.push("_Nenhuma rua aparece em mais de um trecho._");
  } else {
    lines.push("| Rua | Trechos | Continuações | Retornos |");
    lines.push("|---|---|---:|---:|");
    for (const street of reading.streets) {
      lines.push(`| ${street.name} | ${street.legs.join(", ")} | ${street.continuations} | ${street.returns} |`);
    }
    lines.push("");
    lines.push("Continuação é a rua seguindo no trecho seguinte. Retorno é a rua que some e volta depois. O retorno é o indício.");
  }
  lines.push("");
  lines.push("### Passou sem parar");
  lines.push("");
  if (reading.geometry === "ausente") {
    lines.push("_Sem polilinha nos trechos: não deu para medir passagem._");
  } else if (reading.passes.length === 0) {
    const closest = reading.closestPendingDoorMeters;
    lines.push(
      closest !== null && Number.isFinite(closest)
        ? `_Nenhuma parada ainda não atendida fica perto do traçado. A porta mais próxima ficou a ${Math.round(closest)} m._`
        : "_Nenhuma parada ainda não atendida fica perto do traçado._",
    );
  } else {
    lines.push("| Trecho | Parada | Porta | Âncora | Delta se antecipar |");
    lines.push("|---:|---|---:|---:|---:|");
    for (const pass of reading.passes) {
      const how = [pass.byDoor ? "porta" : "", pass.byAnchor ? "âncora" : ""].filter(Boolean).join(" e ");
      lines.push(`| ${pass.leg} | ${pass.label} (${how}) | ${meters(pass.doorMeters)} | ${meters(pass.anchorMeters)} | ${formatDelta(pass.vehicleDeltaSeconds)} |`);
    }
    lines.push("");
    lines.push("Delta negativo: antecipar deixava o veículo mais rápido. Delta positivo: o traço cruza, e parar ali custa mais. `sem matriz` é rodada antiga, sem a duração guardada.");
  }
  lines.push("");
  lines.push("### Grupo na primeira passagem");
  lines.push("");
  const clusters = reading.clusters ?? [];
  if (reading.geometry === "ausente") {
    lines.push("_Sem polilinha nos trechos: não deu para medir o grupo._");
  } else if (clusters.length === 0) {
    lines.push("_Nenhum trecho cobre duas âncoras ainda não atendidas._");
  } else {
    lines.push("Âncoras a até o limite deste trecho, trazidas juntas para esta passagem, na ordem do traçado, e tiradas de onde estão. O delta é o tempo de veículo da rota inteira.");
    lines.push("");
    lines.push("| Trecho | Paradas | Delta do grupo |");
    lines.push("|---:|---|---:|");
    for (const cluster of clusters) {
      lines.push(`| ${cluster.leg} | ${cluster.labels.join("; ")} | ${formatDelta(cluster.vehicleDeltaSeconds)} |`);
    }
    lines.push("");
    lines.push("Uma parada sozinha pode dar 0 s e o grupo ainda assim economizar: a volta à rua some só quando todas saem de lá.");
  }
  lines.push("");
  return lines.join("\n");
};
