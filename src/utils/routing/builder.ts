/**
 * utils/routing/builder.ts - Pure state machine for building a route ("Meu roteiro").
 *
 * Implements the construction flow of fluxo-roteirizacao.md §4 (draft stop with
 * chosen candidates, movable vehicle stop, commit/reopen) as a plain reducer, so
 * every context panel of §10.10 is a projection of this state. Design rules:
 *
 * - MAP MATCHING STAYS OUTSIDE: actions that depend on the road graph receive the
 *   already-resolved LatLng (see vehicleStop.ts); the graph never enters the state,
 *   keeping the reducer synchronous and trivially testable.
 * - CANDIDATES ARE DERIVED, not state: the radius only suggests (§8/§10); chosen
 *   points live in `draft.pointIds`.
 * - NO COMPLETENESS GATE anywhere (RF-33): saving is free; `isComplete` only feeds
 *   the "Iniciar rota" button (RF-009).
 * - EDITING = REOPEN AS DRAFT: a committed stop is edited by reopening it into the
 *   draft (single editing path); commit puts it back in place, preserving `order`.
 */

import type { DeliveryPoint, GestureRailSegment, LatLng, PlannedRoute, RouteStop, RoutingConfig } from "../../types/routing";
import { DEFAULT_ROUTING_CONFIG } from "../../types/routing";
import { haversine } from "./geo";
import { nearestFirstOrder } from "./walkOrder";
import { indexPointsById, pointsWithinRadius, unassignedPoints } from "./selectors";

/** The stop being created or edited (rendered faded on the map — fluxo §4). */
export interface StopDraft {
  /** Reused when reopening an existing stop; fresh (`stop_<seed>`) otherwise. */
  stopId: string;
  /** The tapped address that opened the draft; center of the radius circle. */
  seedPointId: string;
  /** Chosen points, in walking-visit order. */
  pointIds: string[];
  radiusMeters: number;
  vehicleStop: LatLng;
  /** False after move/make-anchor; true again after reset. While true, the
   *  caller may silently re-project the anchor when the road graph arrives.
   *  Also gates the "Resetar âncora" button (RF-006.6). */
  vehicleStopIsDefault: boolean;
  /** Walking SENSE (RF-006.6): false = clockwise sweep, true = counter-clockwise.
   *  A property, not an act — every re-sweep (anchor moved/made/reset, member
   *  added or removed) preserves it. There is no manual ordering. */
  reversed: boolean;
  /** Parked on the street with no seed address yet. The first included address becomes the seed. */
  parked?: boolean;
  /** Street plus distance label, computed by the caller (the reducer has no graph). */
  anchorLabel?: string;
  /** Neutral groups absorbed because their icon sat inside the radius. Kept so
   *  shrinking the circle does not split a group whose hexagon already left the map. */
  absorbedGroups?: Array<{ vehicleStop: LatLng; pointIds: string[] }>;
}

export interface RouteBuilderState {
  routeId: string;
  createdAt: string;
  /** Immutable source data (buildDeliveryPoints over the spreadsheet rows). */
  points: DeliveryPoint[];
  startPoint: LatLng | null;
  /** Committed stops; `order` is always contiguous 1..n. */
  stops: RouteStop[];
  draft: StopDraft | null;
  /** Point id the user pointed the next-stop suggestion at; null = automatic. */
  nextSuggestionOverride: string | null;
  config: RoutingConfig;
  /** Endereços ignorados pelo usuário (não contam para a conclusão do roteiro). */
  ignoredPointIds: string[];
  /** Traçado de arestas viárias percorrido no modo de roteirização por gestos. */
  gestureRailPath?: GestureRailSegment[];
}

export type RouteBuilderAction =
  | { type: "SET_START"; position: LatLng }
  | { type: "CLEAR_START" }
  | { type: "SET_NEXT_SUGGESTION"; pointId: string | null }
  | { type: "OPEN_STOP_DRAFT"; seedPointId: string; suggestedVehicleStop: LatLng }
  | { type: "OPEN_PARK_DRAFT"; stopId: string; vehicleStop: LatLng; anchorLabel: string }
  | { type: "SET_DRAFT_ANCHOR_LABEL"; label: string }
  | { type: "CREATE_STOP"; seedPointId: string; memberIds: string[]; vehicleStop: LatLng; radiusMeters: number; targetOrder?: number }
  | { type: "REORDER_STOP"; stopId: string; targetOrder: number }
  | { type: "REOPEN_STOP"; stopId: string }
  | { type: "SET_DRAFT_RADIUS"; radiusMeters: number }
  | { type: "TOGGLE_DRAFT_POINT"; pointId: string }
  | { type: "MOVE_VEHICLE_STOP"; position: LatLng }
  | { type: "MAKE_POINT_ANCHOR"; pointId: string }
  | { type: "RESET_VEHICLE_STOP"; suggestedVehicleStop: LatLng }
  | { type: "REPROJECT_DEFAULT_ANCHORS"; positions: Record<string, LatLng> }
  | { type: "REVERSE_DRAFT_ORDER" }
  | { type: "COMMIT_STOP" }
  | { type: "CANCEL_DRAFT" }
  | { type: "DISSOLVE_STOP"; stopId: string }
  | { type: "ADD_POINT_TO_STOP"; stopId: string; pointId: string }
  | { type: "IGNORE_POINT"; pointId: string }
  | { type: "UNIGNORE_POINT"; pointId: string }
  | { type: "HYDRATE"; route: PlannedRoute }
  | {
      type: "APPLY_GESTURE_STOPS";
      capturedGroups: Array<{
        groupId?: string;
        order?: number;
        seedPointId?: string;
        pointIds: string[];
        vehicleStop: LatLng;
        radiusMeters?: number;
        colorIndex?: number;
        pendingSequence?: boolean;
        polygon?: LatLng[];
      }>;
      neutralGroups?: Array<{
        groupId?: string;
        seedPointId?: string;
        pointIds: string[];
        vehicleStop: LatLng;
        radiusMeters?: number;
        colorIndex?: number;
        polygon?: LatLng[];
      }>;
      railPath?: GestureRailSegment[];
      /** Sequenced stops this rail session no longer covers. Retracting the trace drops them. */
      releasedStopIds?: string[];
      /** Doors the trace no longer covers. They leave the stop; addresses added by hand stay. */
      releasedPointIds?: string[];
      /** Live sync must not cancel an open edit. The explicit apply used to clear it. */
      preserveDraft?: boolean;
    }
  | {
      type: "SET_NEUTRAL_GESTURE_GROUPS";
      groups: Array<{
        groupId?: string;
        seedPointId?: string;
        pointIds: string[];
        vehicleStop: LatLng;
        radiusMeters?: number;
        colorIndex?: number;
        polygon?: LatLng[];
      }>;
    }
  | {
      type: "CAPTURE_GESTURE_STOP";
      stopId: string;
      targetOrder?: number;
    }
  | {
      type: "UNCAPTURE_GESTURE_STOP";
      stopId: string;
    }
  | {
      type: "SYNC_GESTURE_CAPTURES";
      capturedGroupIds: string[];
    }
  | { type: "CLEAR_STOPS" }
  | { type: "RESET" };

/**
 * Fresh builder state over the imported points. `init` pins id/timestamp for
 * deterministic tests and for RF-008 (which owns route identity on hydrate).
 */
export const createInitialBuilderState = (points: DeliveryPoint[], config: RoutingConfig = DEFAULT_ROUTING_CONFIG, init?: { routeId?: string; createdAt?: string }): RouteBuilderState => ({
  routeId: init?.routeId ?? `route_${Date.now().toString(36)}`,
  createdAt: init?.createdAt ?? new Date().toISOString(),
  points,
  startPoint: null,
  stops: [],
  draft: null,
  nextSuggestionOverride: null,
  config,
  ignoredPointIds: [],
});

/** Keeps `order` contiguous 1..n for sequenced stops; stops with pendingSequence: true stay at order: 0. */
const normalizeOrders = (stops: RouteStop[]): RouteStop[] => {
  let nextOrder = 1;
  return stops.map((stop) => {
    if (stop.pendingSequence) {
      return stop.order === 0 ? stop : { ...stop, order: 0 };
    }
    const targetOrder = nextOrder++;
    return stop.order === targetOrder ? stop : { ...stop, order: targetOrder };
  });
};

/** Keeps a hand-moved anchor's radius. While the car is still the trace's, the circle grows with the group. */
const radiusCovering = (saved: RouteStop | null, groupRadius: number | undefined, groupAnchor: LatLng, fallback: number): number => {
  if (!saved) return Math.max(0, groupRadius ?? fallback);
  const anchorMoved = saved.vehicleStop.lat !== groupAnchor.lat || saved.vehicleStop.lng !== groupAnchor.lng;
  if (anchorMoved) return saved.radiusMeters;
  return Math.max(saved.radiusMeters, groupRadius ?? 0);
};

/** Ids assigned to any stop other than `excludeStopId` (a point lives in ONE stop). */
const idsAssignedElsewhere = (stops: RouteStop[], excludeStopId: string | null): Set<string> => {
  const ids = new Set<string>();
  for (const stop of stops) {
    if (stop.id === excludeStopId) continue;
    for (const id of stop.pointIds) ids.add(id);
  }
  return ids;
};

/** A firmed stop on the route. A neutral group is not one: its addresses can still join a stop. */
const isSequencedStop = (stop: RouteStop): boolean => !stop.pendingSequence && stop.order > 0;

/** Points already in a firmed stop. Neutral groups are left out on purpose. */
const sequencedPointIds = (stops: RouteStop[], excludeStopId: string | null): Set<string> => {
  const ids = new Set<string>();
  for (const stop of stops) {
    if (stop.id === excludeStopId || !isSequencedStop(stop)) continue;
    for (const id of stop.pointIds) ids.add(id);
  }
  return ids;
};

type AbsorbedGroup = { vehicleStop: LatLng; pointIds: string[] };

/** Neutral groups whose hexagon sits inside the circle. The group enters whole,
 *  even when one address pin is outside the radius. */
const groupsWithIconInRadius = (
  stops: RouteStop[],
  center: LatLng,
  radiusMeters: number,
  excludeStopId: string | null,
  assigned: ReadonlySet<string>,
  ignored: ReadonlySet<string>,
  known: ReadonlyMap<string, DeliveryPoint>
): AbsorbedGroup[] => {
  const absorbed: AbsorbedGroup[] = [];
  for (const stop of stops) {
    if (stop.id === excludeStopId || isSequencedStop(stop)) continue;
    if (haversine(center, stop.vehicleStop) > radiusMeters) continue;
    const pointIds = stop.pointIds.filter((id) => known.has(id) && !assigned.has(id) && !ignored.has(id));
    if (pointIds.length === 0) continue;
    absorbed.push({ vehicleStop: stop.vehicleStop, pointIds });
  }
  return absorbed;
};

const memberIdsOf = (groups: readonly AbsorbedGroup[]): string[] => {
  const ids: string[] = [];
  for (const group of groups) {
    for (const id of group.pointIds) {
      if (!ids.includes(id)) ids.push(id);
    }
  }
  return ids;
};

const mergeAbsorbedGroups = (previous: readonly AbsorbedGroup[] | undefined, incoming: readonly AbsorbedGroup[]): AbsorbedGroup[] => {
  const merged = [...(previous ?? [])];
  for (const group of incoming) {
    const already = merged.some((kept) => kept.pointIds.length === group.pointIds.length && kept.pointIds.every((id) => group.pointIds.includes(id)));
    if (!already) merged.push(group);
  }
  return merged;
};

const absorbedMembersStillCovered = (groups: readonly AbsorbedGroup[] | undefined, center: LatLng, radiusMeters: number): Set<string> => {
  const ids = new Set<string>();
  for (const group of groups ?? []) {
    if (haversine(center, group.vehicleStop) > radiusMeters) continue;
    for (const id of group.pointIds) ids.add(id);
  }
  return ids;
};

/** Addresses that belong to a neutral group. On a parked stop the radius
 *  sees only the group icon, never these original pins. */
const neutralGroupMemberIds = (stops: RouteStop[]): Set<string> => {
  const ids = new Set<string>();
  for (const stop of stops) {
    if (isSequencedStop(stop)) continue;
    for (const id of stop.pointIds) ids.add(id);
  }
  return ids;
};

const neutralGroupOf = (stops: RouteStop[], pointId: string): RouteStop | undefined => stops.find((stop) => !isSequencedStop(stop) && stop.pointIds.includes(pointId));

/** Drops the given addresses from neutral groups. A group left empty is removed. */
const withoutNeutralPoints = (stops: RouteStop[], taken: ReadonlySet<string>, keepStopId: string | null): RouteStop[] => {
  if (taken.size === 0) return stops;
  let changed = false;
  const next: RouteStop[] = [];
  for (const stop of stops) {
    if (stop.id === keepStopId || isSequencedStop(stop) || !stop.pointIds.some((id) => taken.has(id))) {
      next.push(stop);
      continue;
    }
    changed = true;
    const pointIds = stop.pointIds.filter((id) => !taken.has(id));
    if (pointIds.length > 0) next.push({ ...stop, pointIds });
  }
  return changed ? next : stops;
};

/** Resolves draft point ids to points (drops unknown ids defensively). */
const draftPoints = (state: RouteBuilderState, pointIds: string[]): DeliveryPoint[] => {
  const byId = indexPointsById(state.points);
  return pointIds.map((id) => byId.get(id)).filter((p): p is DeliveryPoint => p !== undefined);
};

/**
 * The walking order of a set of points around an anchor, honoring the SENSE
 * (RF-006.6/.17): the NEAREST address to the anchor is 1st and `reversed` picks
 * the sweep sense (see `nearestFirstOrder`). Every order in this reducer goes
 * through here — the order is DERIVED, always (anchor + sense are its only two
 * inputs; there is no manual reordering).
 */
const sweepWithSense = (anchor: LatLng, points: DeliveryPoint[], reversed: boolean, anchorPointId?: string): string[] => nearestFirstOrder(anchor, points, reversed, anchorPointId);

/** Re-sweeps the draft's walking order from its (possibly new) anchor, keeping the sense. */
const resweepDraft = (state: RouteBuilderState, draft: StopDraft): StopDraft => ({
  ...draft,
  pointIds: sweepWithSense(draft.vehicleStop, draftPoints(state, draft.pointIds), draft.reversed, draft.vehicleStopIsDefault ? draft.seedPointId : undefined),
});

export const routeBuilderReducer = (state: RouteBuilderState, action: RouteBuilderAction): RouteBuilderState => {
  switch (action.type) {
    case "SET_START":
      return { ...state, startPoint: action.position };

    /** "Apagar início" (TASK-RF-006.14): drops the start entirely — its marker
     *  disappears and the panel returns to the definition flow. Every origin
     *  selector already degrades without a start (suggestion falls back to the
     *  last stop, then null), so no cleanup is needed here. */
    case "CLEAR_START":
      return { ...state, startPoint: null };

    case "SET_NEXT_SUGGESTION":
      return { ...state, nextSuggestionOverride: action.pointId };

    case "OPEN_STOP_DRAFT": {
      if (state.draft) return state;
      const seed = state.points.find((p) => p.id === action.seedPointId);
      if (!seed || idsAssignedElsewhere(state.stops, null).has(seed.id)) return state;
      const draft: StopDraft = {
        stopId: `stop_${seed.id}`,
        seedPointId: seed.id,
        pointIds: [seed.id],
        radiusMeters: state.config.autoRadiusMeters,
        vehicleStop: action.suggestedVehicleStop,
        vehicleStopIsDefault: true,
        reversed: false,
      };
      return { ...state, draft };
    }

    case "OPEN_PARK_DRAFT": {
      if (state.draft) return state;
      const radiusMeters = state.config.autoRadiusMeters;
      const taken = sequencedPointIds(state.stops, action.stopId);
      const ignored = new Set(state.ignoredPointIds);
      const known = indexPointsById(state.points);
      const grouped = neutralGroupMemberIds(state.stops);
      const inside = pointsWithinRadius(action.vehicleStop, state.points, radiusMeters).filter((point) => !taken.has(point.id) && !ignored.has(point.id) && !grouped.has(point.id));
      const absorbedGroups = groupsWithIconInRadius(state.stops, action.vehicleStop, radiusMeters, action.stopId, taken, ignored, known);
      const memberIds = [...inside.map((point) => point.id), ...memberIdsOf(absorbedGroups).filter((id) => !inside.some((point) => point.id === id))];
      const pointIds = sweepWithSense(action.vehicleStop, draftPoints(state, memberIds), false);
      const draft: StopDraft = {
        stopId: action.stopId,
        seedPointId: pointIds[0] ?? "",
        pointIds,
        radiusMeters,
        vehicleStop: action.vehicleStop,
        vehicleStopIsDefault: false,
        reversed: false,
        parked: true,
        anchorLabel: action.anchorLabel,
        absorbedGroups,
      };
      return { ...state, draft };
    }

    case "SET_DRAFT_ANCHOR_LABEL": {
      if (!state.draft || state.draft.anchorLabel === action.label) return state;
      return { ...state, draft: { ...state.draft, anchorLabel: action.label } };
    }

    case "CREATE_STOP": {
      /** Commit-on-create (RF-006.4.6): the seed + its radius members become a
       *  firmed stop directly — no draft. Reverses §8 "candidates by choice":
       *  what the radius showed enters as members; the user refines later via
       *  REOPEN (radius + list ±). The walking order sweeps from the anchor. */
      const seed = state.points.find((p) => p.id === action.seedPointId);
      const assigned = idsAssignedElsewhere(state.stops, null);
      if (!seed || assigned.has(seed.id)) return state;
      const stopId = `stop_${seed.id}`;
      if (state.stops.some((s) => s.id === stopId)) return state;
      const byId = indexPointsById(state.points);
      /** Seed first, then the radius members; de-duped and filtered to free, known points. */
      const memberIds = [seed.id, ...action.memberIds].filter((id, i, arr) => arr.indexOf(id) === i && byId.has(id) && !assigned.has(id));
      const pointIds = sweepWithSense(action.vehicleStop, draftPoints(state, memberIds), false, seed.id);
      /** Born clockwise and at the DEFAULT anchor: the caller passes the
       *  `defaultAnchorSeed` projection, so "Resetar âncora" stays hidden until
       *  the user actually moves it (RF-006.6). */
      const committed: RouteStop = { id: stopId, order: 0, vehicleStop: action.vehicleStop, pointIds, radiusMeters: Math.max(0, action.radiusMeters), reversed: false, vehicleStopIsDefault: true };
      let stops: RouteStop[];
      if (typeof action.targetOrder === "number" && action.targetOrder >= 1 && action.targetOrder <= state.stops.length) {
        const targetIndex = action.targetOrder - 1;
        stops = [...state.stops.slice(0, targetIndex), committed, ...state.stops.slice(targetIndex)];
      } else {
        stops = [...state.stops, committed];
      }
      return { ...state, stops: normalizeOrders(stops), nextSuggestionOverride: null };
    }

    case "REORDER_STOP": {
      const currentIndex = state.stops.findIndex((s) => s.id === action.stopId);
      if (currentIndex === -1) return state;
      const targetIndex = action.targetOrder - 1;
      if (targetIndex < 0 || targetIndex >= state.stops.length || targetIndex === currentIndex) {
        return state;
      }
      const stopToMove = state.stops[currentIndex];
      const withoutStop = state.stops.filter((_, i) => i !== currentIndex);
      const reordered = [...withoutStop.slice(0, targetIndex), stopToMove, ...withoutStop.slice(targetIndex)];
      return { ...state, stops: normalizeOrders(reordered) };
    }

    case "REOPEN_STOP": {
      if (state.draft) return state;
      const stop = state.stops.find((s) => s.id === action.stopId);
      if (!stop || stop.pointIds.length === 0) return state;
      const draft: StopDraft = {
        stopId: stop.id,
        seedPointId: stop.pointIds[0],
        pointIds: stop.pointIds,
        radiusMeters: stop.radiusMeters,
        vehicleStop: stop.vehicleStop,
        /** The stop's own flags carry into the edit (RF-006.6): the sense and
         *  whether the anchor is still the default belong to the STOP, so the
         *  draft must not invent them (it used to force `false`, which hid the
         *  reset button's condition and dropped the sense on the next sweep). */
        vehicleStopIsDefault: stop.vehicleStopIsDefault ?? true,
        reversed: stop.reversed ?? false,
      };
      return { ...state, draft };
    }

    case "SET_DRAFT_RADIUS": {
      const { draft } = state;
      if (!draft) return state;
      const newRadius = Math.max(0, action.radiusMeters);
      const oldRadius = draft.radiusMeters;
      const seed = state.points.find((p) => p.id === draft.seedPointId);
      // A parked stop measures the radius from the car. An address-born stop
      // measures it from the seed; without one there is nothing to sweep.
      const center = draft.parked ? draft.vehicleStop : seed;
      if (!center) return newRadius === oldRadius ? state : { ...state, draft: { ...draft, radiusMeters: newRadius } };

      const assignedElsewhere = sequencedPointIds(state.stops, draft.stopId);
      const ignoredSet = new Set(state.ignoredPointIds);
      const known = indexPointsById(state.points);
      const grouped = draft.parked ? neutralGroupMemberIds(state.stops) : new Set<string>();

      let updatedPointIds = [...draft.pointIds];

      if (newRadius > oldRadius) {
        // Engloba novos candidatos livres dentro do raio expandido
        const inNewRadius = pointsWithinRadius(center, state.points, newRadius).filter(
          (p) => !assignedElsewhere.has(p.id) && !ignoredSet.has(p.id) && !updatedPointIds.includes(p.id) && !grouped.has(p.id)
        );
        updatedPointIds = [...updatedPointIds, ...inNewRadius.map((p) => p.id)];
      } else if (newRadius < oldRadius) {
        // Ao reduzir o raio, remove os pontos que estavam no raio anterior mas ficaram além do novo raio.
        // A semente de uma parada nascida de endereço fica; na parada do carro, quem saiu do raio sai da parada.
        // Membro de grupo fica enquanto o ícone do grupo continuar no círculo.
        const coveredByGroup = absorbedMembersStillCovered(draft.absorbedGroups, center, newRadius);
        const absorbedMemberIds = new Set((draft.absorbedGroups ?? []).flatMap((group) => group.pointIds));
        updatedPointIds = updatedPointIds.filter((id) => {
          if (!draft.parked && id === draft.seedPointId) return true;
          if (draft.parked) {
            const group = neutralGroupOf(state.stops, id);
            if (group) return haversine(center, group.vehicleStop) <= newRadius;
          }
          if (coveredByGroup.has(id)) return true;
          const point = state.points.find((p) => p.id === id);
          if (!point) return false;
          const dist = haversine(center, point);
          if (dist <= newRadius) return true;
          if (absorbedMemberIds.has(id)) return false;
          if (dist > newRadius && dist <= oldRadius) {
            return false;
          }
          return true;
        });
      }

      // A group whose icon is inside the circle is not a stop yet: it joins whole.
      const newlyAbsorbed = groupsWithIconInRadius(state.stops, center, newRadius, draft.stopId, assignedElsewhere, ignoredSet, known);
      const absorbedGroups = mergeAbsorbedGroups(draft.absorbedGroups, newlyAbsorbed).filter((group) => haversine(center, group.vehicleStop) <= newRadius);
      if (!draft.parked || newRadius > oldRadius) {
        for (const id of memberIdsOf(newlyAbsorbed)) {
          if (!updatedPointIds.includes(id)) updatedPointIds.push(id);
        }
      }
      // Restore a dissolved group only when the circle grows back over its icon.
      // Reapplying the same radius (the map does this on every draft change)
      // must not put back an address the operator just unchecked.
      if (newRadius > oldRadius) {
        for (const id of absorbedMembersStillCovered(absorbedGroups, center, newRadius)) {
          if (!assignedElsewhere.has(id) && !ignoredSet.has(id) && !updatedPointIds.includes(id)) updatedPointIds.push(id);
        }
      }

      const sameMembers = updatedPointIds.length === draft.pointIds.length && updatedPointIds.every((id) => draft.pointIds.includes(id));
      if (sameMembers && newRadius === oldRadius) return state;

      const seedPointId = draft.parked ? (updatedPointIds.includes(draft.seedPointId) ? draft.seedPointId : (updatedPointIds[0] ?? "")) : draft.seedPointId;
      const updatedDraft: StopDraft = {
        ...draft,
        radiusMeters: newRadius,
        pointIds: updatedPointIds,
        seedPointId,
        absorbedGroups,
      };

      return {
        ...state,
        stops: draft.parked ? state.stops : withoutNeutralPoints(state.stops, new Set(updatedPointIds), draft.stopId),
        draft: resweepDraft(state, updatedDraft),
      };
    }

    case "TOGGLE_DRAFT_POINT": {
      const { draft } = state;
      if (!draft) return state;
      if (draft.pointIds.includes(action.pointId)) {
        const pointIds = draft.pointIds.filter((id) => id !== action.pointId);
        const seedPointId = draft.seedPointId === action.pointId ? (pointIds[0] ?? "") : draft.seedPointId;
        return { ...state, draft: resweepDraft(state, { ...draft, pointIds, seedPointId }) };
      }
      const point = state.points.find((p) => p.id === action.pointId);
      if (!point || sequencedPointIds(state.stops, draft.stopId).has(point.id)) return state;
      /** The order is always derived: a new member takes its place in the sweep
       *  (RF-006.6 — the old "append when manual" branch died with manual order).
       *  A park draft has no seed until the first address is included. */
      const seedPointId = draft.seedPointId || point.id;
      const stops = draft.parked ? state.stops : withoutNeutralPoints(state.stops, new Set([point.id]), draft.stopId);
      return { ...state, stops, draft: resweepDraft(state, { ...draft, seedPointId, pointIds: [...draft.pointIds, point.id] }) };
    }

    case "MOVE_VEHICLE_STOP": {
      if (!state.draft) return state;
      const moved: StopDraft = { ...state.draft, vehicleStop: action.position, vehicleStopIsDefault: false };
      return { ...state, draft: resweepDraft(state, moved) };
    }

    case "MAKE_POINT_ANCHOR": {
      const { draft } = state;
      if (!draft || !draft.pointIds.includes(action.pointId)) return state;
      const point = state.points.find((p) => p.id === action.pointId);
      if (!point) return state;
      const anchored: StopDraft = { ...draft, vehicleStop: { lat: point.lat, lng: point.lng }, vehicleStopIsDefault: false };
      return { ...state, draft: resweepDraft(state, anchored) };
    }

    case "RESET_VEHICLE_STOP": {
      if (!state.draft) return state;
      const reset: StopDraft = { ...state.draft, vehicleStop: action.suggestedVehicleStop, vehicleStopIsDefault: true };
      return { ...state, draft: resweepDraft(state, reset) };
    }

    /**
     * Reancora as paradas ainda no PADRÃO nas posições recalculadas (TASK-BG-016).
     *
     * Nasceu porque a regra do padrão mudou (a parada vai para a via nomeada em
     * frente ao pino, não para a via interna do condomínio) e roteiro já salvo — inclusive
     * importado de um export antigo — ficaria com a âncora velha para sempre.
     * O reducer segue puro: quem tem o grafo calcula as posições e passa prontas,
     * como em RESET_VEHICLE_STOP.
     *
     * Parada que o usuário moveu à mão (`vehicleStopIsDefault === false`) NUNCA é
     * tocada: corrigir o padrão não pode desfazer decisão explícita de ninguém.
     * Sem mudança efetiva devolve o MESMO objeto de estado, senão o auto-save
     * (que observa `builderState`) gravaria a cada carga de grafo.
     */
    case "REPROJECT_DEFAULT_ANCHORS": {
      let changed = false;
      const stops = state.stops.map((stop) => {
        if (stop.vehicleStopIsDefault === false) return stop;
        const position = action.positions[stop.id];
        if (!position || (position.lat === stop.vehicleStop.lat && position.lng === stop.vehicleStop.lng)) return stop;
        changed = true;
        return {
          ...stop,
          vehicleStop: position,
          // A âncora nova re-varre a ordem a pé: o 1º endereço é o mais próximo dela.
          pointIds: sweepWithSense(position, draftPoints(state, stop.pointIds), stop.reversed ?? false, stop.pointIds[0]),
        };
      });
      return changed ? { ...state, stops } : state;
    }

    /** "Inverter ordem" (RF-006.6/.17): flips the walking SENSE. It RE-SWEEPS
     *  with the toggled flag — a plain array reverse would drop the nearest
     *  address from 1st, which the nearest-first order must keep (RF-006.17).
     *  The flag is what makes the sense survive the next anchor move.
     *
     *  Anchor editing (move/make-anchor/reset/reverse) lives ONLY in the draft
     *  (TASK-RF-006.15 — "editar = reabrir como rascunho"): the committed-stop
     *  variants of these actions were removed. A firmed stop is read-only until
     *  reopened. */
    case "REVERSE_DRAFT_ORDER": {
      if (!state.draft) return state;
      return { ...state, draft: resweepDraft(state, { ...state.draft, reversed: !state.draft.reversed }) };
    }

    case "COMMIT_STOP": {
      const { draft } = state;
      if (!draft) return state;
      /** Defensive: a point grabbed by another firmed stop meanwhile can't be committed twice.
       *  Addresses that only sat in a neutral group leave that group and stay. */
      const stops = withoutNeutralPoints(state.stops, new Set(draft.pointIds), draft.stopId);
      const taken = sequencedPointIds(stops, draft.stopId);
      const pointIds = draft.pointIds.filter((id) => !taken.has(id));
      if (pointIds.length === 0) return state;
      const original = state.stops.find((stop) => stop.id === draft.stopId);
      const committed: RouteStop = {
        ...original,
        id: draft.stopId,
        order: original?.order ?? 0, // normalized below
        vehicleStop: draft.vehicleStop,
        pointIds,
        radiusMeters: draft.radiusMeters,
        /** The sense and the anchor's default-ness belong to the STOP (RF-006.6). */
        reversed: draft.reversed,
        vehicleStopIsDefault: draft.vehicleStopIsDefault,
        anchorLabel: draft.anchorLabel,
      };
      const existingIndex = stops.findIndex((s) => s.id === draft.stopId);
      const nextStops = existingIndex === -1 ? [...stops, committed] : stops.map((s, i) => (i === existingIndex ? committed : s));
      return { ...state, stops: normalizeOrders(nextStops), draft: null, nextSuggestionOverride: null };
    }

    case "CANCEL_DRAFT":
      return state.draft ? { ...state, draft: null } : state;

    case "DISSOLVE_STOP": {
      const stops = state.stops.filter((s) => s.id !== action.stopId);
      if (stops.length === state.stops.length) return state;
      /** Dissolving the stop being edited also drops its draft. */
      const draft = state.draft?.stopId === action.stopId ? null : state.draft;
      return { ...state, stops: normalizeOrders(stops), draft };
    }

    case "ADD_POINT_TO_STOP": {
      const stop = state.stops.find((s) => s.id === action.stopId);
      const point = state.points.find((p) => p.id === action.pointId);
      if (!stop || !point) return state;
      if (idsAssignedElsewhere(state.stops, null).has(point.id)) return state;
      if (state.draft?.pointIds.includes(point.id)) return state;
      /** Incorporating an orphan re-sweeps that stop's walking order, keeping
       *  its sense (fluxo §6; RF-006.6). The anchor does NOT move (§9). */
      const pointIds = sweepWithSense(stop.vehicleStop, draftPoints(state, [...stop.pointIds, point.id]), stop.reversed ?? false, stop.vehicleStopIsDefault !== false ? stop.pointIds[0] : undefined);
      const stops = state.stops.map((s) => (s.id === stop.id ? { ...s, pointIds } : s));
      return { ...state, stops };
    }

    case "IGNORE_POINT": {
      if (state.ignoredPointIds.includes(action.pointId)) return state;
      const ignoredPointIds = [...state.ignoredPointIds, action.pointId];

      let draft = state.draft;
      if (draft && draft.pointIds.includes(action.pointId)) {
        const remainingIds = draft.pointIds.filter((id) => id !== action.pointId);
        if (remainingIds.length === 0 || draft.seedPointId === action.pointId) {
          draft = null;
        } else {
          draft = { ...draft, pointIds: remainingIds };
        }
      }

      const stops = state.stops.map((s) => ({ ...s, pointIds: s.pointIds.filter((id) => id !== action.pointId) })).filter((s) => s.pointIds.length > 0);

      const nextSuggestionOverride = state.nextSuggestionOverride === action.pointId ? null : state.nextSuggestionOverride;

      return {
        ...state,
        ignoredPointIds,
        stops: normalizeOrders(stops),
        draft,
        nextSuggestionOverride,
      };
    }

    case "UNIGNORE_POINT": {
      if (!state.ignoredPointIds.includes(action.pointId)) return state;
      const ignoredPointIds = state.ignoredPointIds.filter((id) => id !== action.pointId);
      return { ...state, ignoredPointIds };
    }

    case "HYDRATE": {
      const byId = indexPointsById(state.points);
      /** Defensive: drop ids the current spreadsheet doesn't have, then empty
       *  stops. Fields added later default here (RF-006.6): routes saved before
       *  the sense/default-anchor flags read as clockwise, anchor-as-the-app-put-it. */
      const stops = action.route.stops
        .map((s) => ({ ...s, pointIds: s.pointIds.filter((id) => byId.has(id)), reversed: s.reversed ?? false, vehicleStopIsDefault: s.vehicleStopIsDefault ?? true }))
        .filter((s) => s.pointIds.length > 0);
      return {
        ...state,
        routeId: action.route.id,
        createdAt: action.route.createdAt,
        startPoint: action.route.startPoint,
        stops: normalizeOrders(stops),
        draft: null,
        nextSuggestionOverride: null,
        config: action.route.config,
        ignoredPointIds: action.route.ignoredPointIds?.filter((id) => byId.has(id)) ?? [],
        gestureRailPath: action.route.gestureRailPath,
      };
    }

    case "CLEAR_STOPS":
      /** Clears all stops, active draft and suggestion override, but keeps startPoint,
       *  routeId, points and config intact. */
      return { ...state, stops: [], draft: null, nextSuggestionOverride: null, gestureRailPath: undefined };

    case "APPLY_GESTURE_STOPS": {
      const byId = indexPointsById(state.points);
      const ignored = new Set(state.ignoredPointIds);
      const released = new Set(action.releasedStopIds ?? []);
      const releasedPoints = new Set(action.releasedPointIds ?? []);
      const incomingPointIds = new Set<string>();
      for (const group of action.capturedGroups) {
        for (const id of group.pointIds) incomingPointIds.add(id);
      }
      const assignedIds = new Set<string>();

      // Track incoming captured points and IDs
      const capturedPointIds = new Set<string>();
      const capturedStopIds = new Set<string>();
      for (const group of action.capturedGroups) {
        if (group.groupId) {
          capturedStopIds.add(group.groupId);
          capturedStopIds.add(group.groupId.startsWith("stop_") ? group.groupId : `stop_${group.groupId}`);
        }
        for (const id of group.pointIds) {
          capturedPointIds.add(id);
        }
      }

      // Track incoming neutral points and IDs if any
      const incomingNeutralPointIds = new Set<string>();
      const incomingNeutralGroupIds = new Set<string>();
      for (const group of action.neutralGroups ?? []) {
        if (group.groupId) {
          incomingNeutralGroupIds.add(group.groupId);
          incomingNeutralGroupIds.add(group.groupId.startsWith("stop_") ? group.groupId : `stop_${group.groupId}`);
        }
        for (const id of group.pointIds) {
          incomingNeutralPointIds.add(id);
        }
      }

      // 1. Preserve existing sequenced stops that were NOT captured or modified
      const preservedSequencedStops: RouteStop[] = [];
      for (const s of state.stops) {
        if (s.pendingSequence || s.order <= 0) continue;
        if (released.has(s.id)) continue;
        if (capturedStopIds.has(s.id)) continue;
        if (s.pointIds.some((id) => capturedPointIds.has(id) || incomingNeutralPointIds.has(id))) continue;
        preservedSequencedStops.push(s);
        for (const id of s.pointIds) assignedIds.add(id);
      }
      preservedSequencedStops.sort((a, b) => a.order - b.order);

      // 2. Build new sequenced stops from action.capturedGroups.
      // The trace sends the doors it currently holds. Addresses added by hand stay.
      // A door the trace lets go of is listed in releasedPointIds and leaves.
      // The anchor the user moved stays where they left it.
      const newSequencedStops: RouteStop[] = [];
      for (let i = 0; i < action.capturedGroups.length; i++) {
        const group = action.capturedGroups[i]!;
        const provisionalSeed = group.seedPointId && byId.has(group.seedPointId) ? group.seedPointId : group.pointIds.find((id) => byId.has(id));
        const stopId = group.groupId ? (group.groupId.startsWith("stop_") ? group.groupId : `stop_${group.groupId}`) : provisionalSeed ? `stop_${provisionalSeed}` : "";
        if (!stopId) continue;
        const existing = state.stops.find((s) => s.id === stopId);
        const saved = existing && !existing.pendingSequence && existing.order > 0 ? existing : null;
        const manualIds = saved ? saved.pointIds.filter((id) => !releasedPoints.has(id) && !incomingPointIds.has(id)) : [];
        const sourceIds = saved ? [...group.pointIds, ...manualIds] : group.pointIds;
        const validPointIds: string[] = [];
        for (const id of sourceIds) {
          if (byId.has(id) && !ignored.has(id) && !assignedIds.has(id)) {
            validPointIds.push(id);
            assignedIds.add(id);
          }
        }

        if (validPointIds.length === 0) continue;

        const isPending = saved ? false : group.pendingSequence === true;

        newSequencedStops.push({
          id: stopId,
          order: isPending ? 0 : preservedSequencedStops.length + newSequencedStops.filter((s) => !s.pendingSequence).length + 1,
          vehicleStop: saved ? saved.vehicleStop : group.vehicleStop,
          pointIds: validPointIds,
          radiusMeters: radiusCovering(saved, group.radiusMeters, group.vehicleStop, state.config.autoRadiusMeters ?? 30),
          reversed: saved ? (saved.reversed ?? false) : false,
          vehicleStopIsDefault: saved ? (saved.vehicleStopIsDefault ?? true) : true,
          anchorLabel: saved ? saved.anchorLabel : undefined,
          colorIndex: saved ? (saved.colorIndex ?? group.colorIndex) : group.colorIndex,
          pendingSequence: isPending || undefined,
          polygon: saved ? (saved.polygon ?? group.polygon) : group.polygon,
        });
      }

      // 3. Preserve existing neutral stops that were not captured and not replaced
      const preservedNeutralStops: RouteStop[] = [];
      for (const s of state.stops) {
        if (!s.pendingSequence) continue;
        if (released.has(s.id)) continue;
        if (capturedStopIds.has(s.id) || incomingNeutralGroupIds.has(s.id)) continue;
        if (s.pointIds.some((id) => capturedPointIds.has(id) || incomingNeutralPointIds.has(id))) continue;
        preservedNeutralStops.push(s);
        for (const id of s.pointIds) assignedIds.add(id);
      }

      // 4. Build new neutral stops from action.neutralGroups (if supplied)
      const newNeutralStops: RouteStop[] = [];
      for (let i = 0; i < (action.neutralGroups ?? []).length; i++) {
        const group = action.neutralGroups![i]!;
        const validPointIds: string[] = [];
        for (const id of group.pointIds) {
          if (byId.has(id) && !ignored.has(id) && !assignedIds.has(id)) {
            validPointIds.push(id);
            assignedIds.add(id);
          }
        }
        if (validPointIds.length === 0) continue;

        const seedId = group.seedPointId && byId.has(group.seedPointId) ? group.seedPointId : validPointIds[0]!;
        const stopId = group.groupId ? (group.groupId.startsWith("stop_") ? group.groupId : `stop_${group.groupId}`) : `stop_${seedId}`;
        const pointIds = sweepWithSense(group.vehicleStop, draftPoints(state, validPointIds), false, seedId);

        newNeutralStops.push({
          id: stopId,
          order: 0,
          pendingSequence: true,
          colorIndex: group.colorIndex ?? (preservedNeutralStops.length + i) % 6,
          vehicleStop: group.vehicleStop,
          pointIds,
          radiusMeters: Math.max(0, group.radiusMeters ?? state.config.autoRadiusMeters ?? 30),
          reversed: false,
          vehicleStopIsDefault: true,
          polygon: group.polygon,
        });
      }

      const allSequenced = normalizeOrders([...preservedSequencedStops, ...newSequencedStops.filter((s) => !s.pendingSequence)]);
      const allNeutral = [...newSequencedStops.filter((s) => s.pendingSequence), ...preservedNeutralStops, ...newNeutralStops];

      return {
        ...state,
        stops: [...allSequenced, ...allNeutral],
        draft: action.preserveDraft ? state.draft : null,
        nextSuggestionOverride: action.preserveDraft ? state.nextSuggestionOverride : null,
        gestureRailPath: action.railPath ?? state.gestureRailPath,
      };
    }

    case "SET_NEUTRAL_GESTURE_GROUPS": {
      const byId = indexPointsById(state.points);
      const ignored = new Set(state.ignoredPointIds);

      // Preserve already sequenced stops that are not pending
      const sequencedStops = state.stops.filter((s) => !s.pendingSequence && s.order > 0);
      const assignedIds = new Set<string>();
      for (const s of sequencedStops) {
        for (const id of s.pointIds) assignedIds.add(id);
      }

      // Collect points and stop IDs in the incoming action.groups
      const incomingPointIds = new Set<string>();
      const incomingGroupIds = new Set<string>();
      for (const group of action.groups) {
        if (group.groupId) {
          incomingGroupIds.add(group.groupId);
          incomingGroupIds.add(group.groupId.startsWith("stop_") ? group.groupId : `stop_${group.groupId}`);
        }
        for (const id of group.pointIds) incomingPointIds.add(id);
      }

      // Preserve existing neutral stops that do not overlap with incoming groups
      const preservedNeutralStops: RouteStop[] = [];
      for (const existingStop of state.stops) {
        if (!existingStop.pendingSequence) continue;
        if (incomingGroupIds.has(existingStop.id)) continue;
        const hasOverlap = existingStop.pointIds.some((id) => incomingPointIds.has(id));
        if (hasOverlap) continue;

        preservedNeutralStops.push(existingStop);
        for (const id of existingStop.pointIds) assignedIds.add(id);
      }

      const newNeutralStops: RouteStop[] = [];

      for (let i = 0; i < action.groups.length; i++) {
        const group = action.groups[i]!;
        const validPointIds: string[] = [];
        for (const id of group.pointIds) {
          if (byId.has(id) && !ignored.has(id) && !assignedIds.has(id)) {
            validPointIds.push(id);
            assignedIds.add(id);
          }
        }

        if (validPointIds.length === 0) continue;

        const seedId = group.seedPointId && byId.has(group.seedPointId) ? group.seedPointId : validPointIds[0]!;
        const stopId = group.groupId ? (group.groupId.startsWith("stop_") ? group.groupId : `stop_${group.groupId}`) : `stop_${seedId}`;

        // Walk order around the vehicleStop anchor
        const pointIds = sweepWithSense(group.vehicleStop, draftPoints(state, validPointIds), false, seedId);

        newNeutralStops.push({
          id: stopId,
          order: 0,
          pendingSequence: true,
          colorIndex: group.colorIndex ?? (preservedNeutralStops.length + i) % 6,
          vehicleStop: group.vehicleStop,
          pointIds,
          radiusMeters: Math.max(0, group.radiusMeters ?? state.config.autoRadiusMeters ?? 30),
          reversed: false,
          vehicleStopIsDefault: true,
          polygon: group.polygon,
        });
      }

      return {
        ...state,
        stops: [...sequencedStops, ...preservedNeutralStops, ...newNeutralStops],
        draft: null,
        nextSuggestionOverride: null,
      };
    }

    case "CAPTURE_GESTURE_STOP": {
      const stopIndex = state.stops.findIndex((s) => s.id === action.stopId || s.id === `stop_${action.stopId}`);
      if (stopIndex === -1) return state;

      const stop = state.stops[stopIndex]!;
      if (!stop.pendingSequence && stop.order > 0) {
        return state;
      }

      const capturedStop: RouteStop = {
        ...stop,
        pendingSequence: false,
      };

      const withoutStop = state.stops.filter((_, i) => i !== stopIndex);
      const sequencedCount = withoutStop.filter((s) => !s.pendingSequence && s.order > 0).length;

      let newStops: RouteStop[];
      if (typeof action.targetOrder === "number" && action.targetOrder >= 1 && action.targetOrder <= sequencedCount + 1) {
        const targetIdx = action.targetOrder - 1;
        newStops = [...withoutStop.slice(0, targetIdx), capturedStop, ...withoutStop.slice(targetIdx)];
      } else {
        newStops = [...withoutStop.slice(0, sequencedCount), capturedStop, ...withoutStop.slice(sequencedCount)];
      }

      return {
        ...state,
        stops: normalizeOrders(newStops),
      };
    }

    case "UNCAPTURE_GESTURE_STOP": {
      const stopIndex = state.stops.findIndex((s) => s.id === action.stopId || s.id === `stop_${action.stopId}`);
      if (stopIndex === -1) return state;

      const stop = state.stops[stopIndex]!;
      if (stop.pendingSequence) {
        return state;
      }

      const uncapturedStop: RouteStop = {
        ...stop,
        order: 0,
        pendingSequence: true,
      };

      const withoutStop = state.stops.filter((_, i) => i !== stopIndex);
      const newStops = [...withoutStop, uncapturedStop];

      return {
        ...state,
        stops: normalizeOrders(newStops),
      };
    }

    case "SYNC_GESTURE_CAPTURES": {
      const stopMap = new Map<string, RouteStop>();
      for (const stop of state.stops) {
        stopMap.set(stop.id, stop);
        if (stop.id.startsWith("stop_")) {
          stopMap.set(stop.id.slice(5), stop);
        }
      }

      const sequencedStops: RouteStop[] = [];
      for (const rawId of action.capturedGroupIds) {
        const stop = stopMap.get(rawId);
        if (stop && !sequencedStops.some((s) => s.id === stop.id)) {
          sequencedStops.push({
            ...stop,
            pendingSequence: false,
          });
        }
      }

      const pendingStops: RouteStop[] = [];
      for (const stop of state.stops) {
        if (!sequencedStops.some((s) => s.id === stop.id)) {
          pendingStops.push({
            ...stop,
            order: 0,
            pendingSequence: true,
          });
        }
      }

      return {
        ...state,
        stops: normalizeOrders([...sequencedStops, ...pendingStops]),
      };
    }

    case "RESET":
      /** Start construction over; route identity and config survive (RN-21: the roteiro of this rota). */
      return { ...state, startPoint: null, stops: [], draft: null, nextSuggestionOverride: null, ignoredPointIds: [] };
  }
};

/* ------------------------------- selectors ------------------------------- */

/** Ids of the points inside the open draft's radius circle.
 *  A parked stop stays centered on the car; every other draft, on its seed. */
const idsWithinDraftRadius = (state: RouteBuilderState): Set<string> => {
  const { draft } = state;
  if (!draft) return new Set();
  const seed = state.points.find((p) => p.id === draft.seedPointId);
  const center = draft.parked ? draft.vehicleStop : seed;
  if (!center) return new Set();
  return new Set(pointsWithinRadius(center, state.points, draft.radiusMeters).map((p) => p.id));
};

/**
 * Candidate ids the radius suggests for the open draft (fluxo §8): unassigned
 * points within `radiusMeters` of the SEED address, not yet chosen. Empty
 * without a draft. The user opts each one in via TOGGLE_DRAFT_POINT.
 */
export const draftCandidateIds = (state: RouteBuilderState): string[] => {
  const { draft } = state;
  if (!draft) return [];
  const inRadius = idsWithinDraftRadius(state);
  const taken = sequencedPointIds(state.stops, draft.stopId);
  const grouped = draft.parked ? neutralGroupMemberIds(state.stops) : new Set<string>();
  return state.points.filter((p) => inRadius.has(p.id) && !taken.has(p.id) && !grouped.has(p.id) && !draft.pointIds.includes(p.id)).map((p) => p.id);
};

/** How far a chosen point can sit from the anchor before the soft warning (RN-17). */
export const FAR_POINT_RADIUS_FACTOR = 2;
export const FAR_POINT_MIN_METERS = 150;

/**
 * Chosen draft points that sit suspiciously far from the anchor (RN-17): beyond
 * max(2 × radius, 150 m). Feeds the SOFT warning — inclusion is never blocked.
 */
export const farChosenPointIds = (state: RouteBuilderState): string[] => {
  const { draft } = state;
  if (!draft) return [];
  const threshold = Math.max(FAR_POINT_RADIUS_FACTOR * draft.radiusMeters, FAR_POINT_MIN_METERS);
  return draftPoints(state, draft.pointIds)
    .filter((p) => haversine(draft.vehicleStop, p) > threshold)
    .map((p) => p.id);
};

/**
 * Where the vehicle currently "is" — the origin both the suggestion RANK and
 * the drawn suggestion line depart from (fluxo §6: draft's anchor, else the
 * last stop's anchor, else the start point). Null before a start is chosen.
 */
export const suggestionOrigin = (state: RouteBuilderState): LatLng | null => {
  if (state.draft?.vehicleStop) return state.draft.vehicleStop;
  const sequenced = state.stops.filter((s) => !s.pendingSequence && s.order > 0);
  return sequenced.length > 0 ? sequenced[sequenced.length - 1]!.vehicleStop : state.startPoint;
};

/**
 * Where the vehicle COMES FROM for a given stop (TASK-RF-006.6): the anchor of
 * the stop before it in the route, or the start point for the first one. Feeds
 * `defaultAnchorSeed` — the default anchor is the stop's address nearest to
 * this origin. Null when there is no previous stop and no start yet.
 *
 * @param stopId - A committed stop's id; an id being drafted (or unknown, i.e.
 *                 a stop not yet created) falls back to the LAST stop's anchor,
 *                 which is where the vehicle would arrive from.
 */
export const previousAnchorOrigin = (state: RouteBuilderState, stopId: string | null): LatLng | null => {
  const sequenced = state.stops.filter((s) => !s.pendingSequence && s.order > 0);
  const index = stopId !== null ? sequenced.findIndex((s) => s.id === stopId) : -1;
  if (index === -1) return sequenced.length > 0 ? sequenced[sequenced.length - 1]!.vehicleStop : state.startPoint;
  return index === 0 ? state.startPoint : sequenced[index - 1]!.vehicleStop;
};

/**
 * The free points eligible to SEED the next stop (fluxo §4 passo 2 / §6):
 * unassigned, not in the open draft, and — while drafting — OUTSIDE its radius
 * (those inside are the draft's candidates, not the next stop). Pure, no graph —
 * the graph-aware rank (RF-006.12) lives in `overview.suggestedNextSeed`.
 */
export const suggestionCandidates = (state: RouteBuilderState): DeliveryPoint[] => {
  const inRadius = idsWithinDraftRadius(state);
  const ignored = new Set(state.ignoredPointIds);
  return unassignedPoints(state.points, state.stops).filter((p) => !ignored.has(p.id) && !state.draft?.pointIds.includes(p.id) && !inRadius.has(p.id));
};

/**
 * The point the next-stop suggestion should target (fluxo §4 passo 2): a valid
 * manual override wins; otherwise the nearest free point by STRAIGHT LINE from
 * the suggestion origin. This is the graph-free base — respecting the street
 * sense (one-way) is `overview.suggestedNextSeed` (RF-006.12), which re-ranks
 * these candidates over the directed graph. Null before a start or when empty.
 */
export const suggestedNextPointId = (state: RouteBuilderState): string | null => {
  const free = suggestionCandidates(state);
  if (free.length === 0) return null;

  if (state.nextSuggestionOverride !== null && free.some((p) => p.id === state.nextSuggestionOverride)) {
    return state.nextSuggestionOverride;
  }

  const origin = suggestionOrigin(state);
  if (!origin) return null;

  let best = free[0];
  let bestDistance = haversine(origin, best);
  for (const point of free.slice(1)) {
    const distance = haversine(origin, point);
    if (distance < bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  return best.id;
};

/** HUD counters (RF-32): addresses/packages not yet in a COMMITTED stop. */
export const remainingCounts = (state: RouteBuilderState): { addresses: number; packages: number } => {
  const ignored = new Set(state.ignoredPointIds);
  const free = unassignedPoints(state.points, state.stops).filter((p) => !ignored.has(p.id));
  return { addresses: free.length, packages: free.reduce((sum, p) => sum + p.packageCount, 0) };
};

/**
 * True when every point is committed to a stop and nothing is being edited.
 * Gates ONLY the "Iniciar rota" button (RF-009) — never saving (RF-33).
 */
export const isComplete = (state: RouteBuilderState): boolean => {
  const ignored = new Set(state.ignoredPointIds);
  const free = unassignedPoints(state.points, state.stops).filter((p) => !ignored.has(p.id));
  const hasPending = state.stops.some((s) => s.pendingSequence);
  return state.draft === null && state.stops.length > 0 && free.length === 0 && !hasPending;
};

/** The persistable shape (RF-008/RF-33 bridge; HYDRATE is the way back). */
export const toPlannedRoute = (state: RouteBuilderState): PlannedRoute => ({
  id: state.routeId,
  startPoint: state.startPoint,
  stops: state.stops,
  config: state.config,
  createdAt: state.createdAt,
  ignoredPointIds: state.ignoredPointIds,
  gestureRailPath: state.gestureRailPath,
});
