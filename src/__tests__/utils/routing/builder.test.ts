import { describe, it, expect } from "vitest";
import {
  createInitialBuilderState,
  routeBuilderReducer,
  draftCandidateIds,
  farChosenPointIds,
  suggestedNextPointId,
  suggestionOrigin,
  previousAnchorOrigin,
  remainingCounts,
  isComplete,
  toPlannedRoute,
  type RouteBuilderAction,
  type RouteBuilderState,
} from "../../../utils/routing/builder";
import { unassignedPoints } from "../../../utils/routing/selectors";
import { formatParkAnchorLabel } from "../../../utils/markers/roteiroModels";
import { nearestFirstOrder } from "../../../utils/routing/walkOrder";
import type { DeliveryPoint, LatLng, RouteStop } from "../../../types/routing";

const pt = (id: string, lat: number, lng: number, packageCount = 1): DeliveryPoint => ({ id, lat, lng, address: id, packageCount, packages: [] });

/**
 * Geography of the fixture (meters from `a`, which sits at the anchor):
 * - b: ~17 m north of a (inside the default 30 m radius)
 * - e: ~15 m east of a (inside the default radius)
 * - c: ~56 m north of a (outside 30 m, inside 60 m)
 * - d: ~1.5 km away (never a candidate)
 */
const a = pt("a", -22.98, -43.2, 2);
const b = pt("b", -22.97985, -43.2);
const e = pt("e", -22.98, -43.19985);
const c = pt("c", -22.9795, -43.2, 3);
const d = pt("d", -22.99, -43.21);
const POINTS = [a, b, c, d, e];

const START: LatLng = { lat: -22.9801, lng: -43.2001 };

const initial = (): RouteBuilderState => createInitialBuilderState(POINTS, undefined, { routeId: "route_test", createdAt: "2026-07-07T00:00:00.000Z" });

const run = (state: RouteBuilderState, ...actions: RouteBuilderAction[]): RouteBuilderState => actions.reduce(routeBuilderReducer, state);

const openDraftOnA = (state: RouteBuilderState): RouteBuilderState => run(state, { type: "OPEN_STOP_DRAFT", seedPointId: "a", suggestedVehicleStop: { lat: a.lat, lng: a.lng } });

/** Builds a committed stop over a+b, leaving c/d/e free. */
const withStopAB = (state: RouteBuilderState): RouteBuilderState => run(openDraftOnA(state), { type: "TOGGLE_DRAFT_POINT", pointId: "b" }, { type: "COMMIT_STOP" });

it("preserves neutral group metadata when editing and moving anchor", () => {
  const polygon = [a, b, c].map(({ lat, lng }) => ({ lat, lng }));
  const group: RouteStop = { id: "group_a", pointIds: [a.id, b.id], vehicleStop: a, radiusMeters: 30, pendingSequence: true, order: 0, colorIndex: 4, polygon };
  const before = { ...initial(), stops: [group], gestureRailPath: [{ from: 1, to: 2 }] };
  const after = run(before, { type: "REOPEN_STOP", stopId: group.id }, { type: "REVERSE_DRAFT_ORDER" }, { type: "MOVE_VEHICLE_STOP", position: c }, { type: "COMMIT_STOP" });
  expect(after.stops[0]).toMatchObject({ id: group.id, pendingSequence: true, order: 0, colorIndex: 4, polygon, vehicleStop: { lat: c.lat, lng: c.lng }, reversed: true });
  expect(after.gestureRailPath).toEqual(before.gestureRailPath);
});

it("dissolving neutral groups preserves sequenced stops and rail", () => {
  const sequenced = withStopAB(initial());
  const before = run({ ...sequenced, gestureRailPath: [{ from: 1, to: 2 }] }, { type: "SET_NEUTRAL_GESTURE_GROUPS", groups: [{ groupId: "neutral", pointIds: [c.id], vehicleStop: c }] });
  const after = run(before, { type: "DISSOLVE_STOP", stopId: "stop_neutral" });
  expect(after.stops).toEqual(sequenced.stops);
  expect(after.gestureRailPath).toEqual(before.gestureRailPath);
});

describe("createInitialBuilderState", () => {
  it("pins identity from init and starts empty with the default config", () => {
    const state = initial();
    expect(state.routeId).toBe("route_test");
    expect(state.createdAt).toBe("2026-07-07T00:00:00.000Z");
    expect(state.startPoint).toBeNull();
    expect(state.stops).toEqual([]);
    expect(state.draft).toBeNull();
    expect(state.config.autoRadiusMeters).toBe(30);
  });
});

describe("start and next suggestion", () => {
  it("SET_START defines where the route begins", () => {
    const state = run(initial(), { type: "SET_START", position: START });
    expect(state.startPoint).toEqual(START);
  });

  it("CLEAR_START drops the start entirely (TASK-RF-006.14)", () => {
    const started = run(initial(), { type: "SET_START", position: START });
    const cleared = run(started, { type: "CLEAR_START" });
    expect(cleared.startPoint).toBeNull();
    // With committed stops, clearing the start leaves them untouched.
    const withStop = withStopAB(run(initial(), { type: "SET_START", position: START }));
    expect(run(withStop, { type: "CLEAR_START" }).stops).toEqual(withStop.stops);
  });

  it("suggests nothing before a start exists", () => {
    expect(suggestedNextPointId(initial())).toBeNull();
  });

  it("suggests the nearest free point from the start", () => {
    const state = run(initial(), { type: "SET_START", position: START });
    expect(suggestedNextPointId(state)).toBe("a");
  });

  it("a valid manual override wins; an assigned one falls back to automatic", () => {
    const started = run(initial(), { type: "SET_START", position: START });
    expect(suggestedNextPointId(run(started, { type: "SET_NEXT_SUGGESTION", pointId: "c" }))).toBe("c");
    const overrideOnAssigned = run(withStopAB(started), { type: "SET_NEXT_SUGGESTION", pointId: "b" });
    expect(suggestedNextPointId(overrideOnAssigned)).toBe("e");
  });

  it("after a commit the suggestion departs from the last stop's anchor", () => {
    const state = run(withStopAB(initial()), { type: "SET_START", position: { lat: -22.99, lng: -43.2101 } });
    /** Start is next to d, but the vehicle is parked at a's anchor → e is nearest. */
    expect(suggestedNextPointId(state)).toBe("e");
  });

  it("with an open draft the suggestion departs from the draft anchor and skips its points AND the radius (rev. .4)", () => {
    const state = run(openDraftOnA(initial()), { type: "TOGGLE_DRAFT_POINT", pointId: "e" });
    // b sits INSIDE the 30 m radius (a candidate, not the next stop — fluxo §6),
    // so the nearest OUTSIDE wins: c (~56 m).
    expect(suggestedNextPointId(state)).toBe("c");
  });

  it("with a draft open the suggestion skips points INSIDE the radius (fluxo §6: fora do raio)", () => {
    const drafting = run(initial(), { type: "SET_START", position: START }, { type: "OPEN_STOP_DRAFT", seedPointId: "a", suggestedVehicleStop: { lat: a.lat, lng: a.lng } });
    // b/e sit inside the 30 m radius (candidates); the nearest OUTSIDE is c.
    expect(suggestedNextPointId(drafting)).toBe("c");
    // An override pointing inside the radius is ignored (falls back to c).
    expect(suggestedNextPointId(run(drafting, { type: "SET_NEXT_SUGGESTION", pointId: "b" }))).toBe("c");
    // Radius wide enough to cover everything → nothing left to suggest.
    expect(suggestedNextPointId(run(drafting, { type: "SET_DRAFT_RADIUS", radiusMeters: 5000 }))).toBeNull();
  });

  it("farChosenPointIds flags chosen points beyond max(2×radius, 150 m) of the anchor (RN-17)", () => {
    expect(farChosenPointIds(initial())).toEqual([]);
    const drafting = openDraftOnA(initial());
    expect(farChosenPointIds(drafting)).toEqual([]); // seed sits at the anchor
    const withNear = run(drafting, { type: "TOGGLE_DRAFT_POINT", pointId: "b" });
    expect(farChosenPointIds(withNear)).toEqual([]); // ~17 m
    const withFar = run(withNear, { type: "TOGGLE_DRAFT_POINT", pointId: "d" });
    expect(farChosenPointIds(withFar)).toEqual(["d"]); // ~1.5 km > 150 m
    expect(farChosenPointIds(run(withFar, { type: "TOGGLE_DRAFT_POINT", pointId: "d" }))).toEqual([]);
  });

  it("suggestionOrigin follows draft anchor > last stop anchor > start (null before)", () => {
    expect(suggestionOrigin(initial())).toBeNull();
    const started = run(initial(), { type: "SET_START", position: START });
    expect(suggestionOrigin(started)).toEqual(START);
    const committed = withStopAB(started);
    expect(suggestionOrigin(committed)).toEqual({ lat: a.lat, lng: a.lng });
    const drafting = run(committed, { type: "OPEN_STOP_DRAFT", seedPointId: "e", suggestedVehicleStop: { lat: e.lat, lng: e.lng } });
    expect(suggestionOrigin(drafting)).toEqual({ lat: e.lat, lng: e.lng });
  });
});

describe("CREATE_STOP (commit-on-create — RF-006.4.6)", () => {
  it("firma uma parada direto com semente + membros do raio, sem draft, ordem varrida", () => {
    const state = run(initial(), { type: "CREATE_STOP", seedPointId: "a", memberIds: ["b", "e"], vehicleStop: { lat: a.lat, lng: a.lng }, radiusMeters: 30 });
    expect(state.draft).toBeNull();
    expect(state.stops).toHaveLength(1);
    const [stop] = state.stops;
    expect(stop.id).toBe("stop_a");
    expect(stop.order).toBe(1);
    expect(stop.radiusMeters).toBe(30);
    expect([...stop.pointIds].sort()).toEqual(["a", "b", "e"]);
    // A ordem sai da âncora (não da entrada): mais próximo em 1º e o sentido
    // pelo 2º vizinho mais próximo (RF-006.17). `a` está sobre a âncora (1º);
    // `e` (~15 m) é mais perto de `a` que `b` (~17 m) → [a, e, b].
    expect(stop.pointIds).toEqual(nearestFirstOrder({ lat: a.lat, lng: a.lng }, [a, b, e], false));
    expect(stop.pointIds).toEqual(["a", "e", "b"]);
  });

  it("de-dupa a semente, ignora pontos já assinalados e é no-op para semente desconhecida/tomada", () => {
    // Semente incluída em memberIds não duplica.
    const deduped = run(initial(), { type: "CREATE_STOP", seedPointId: "a", memberIds: ["a", "b"], vehicleStop: { lat: a.lat, lng: a.lng }, radiusMeters: 30 });
    expect([...deduped.stops[0].pointIds].sort()).toEqual(["a", "b"]);

    // Ponto já em outra parada é filtrado (b pertence à parada a+b).
    const withAB = withStopAB(initial());
    const created = run(withAB, { type: "CREATE_STOP", seedPointId: "c", memberIds: ["b", "e"], vehicleStop: { lat: c.lat, lng: c.lng }, radiusMeters: 30 });
    expect(created.stops).toHaveLength(2);
    expect([...created.stops[1].pointIds].sort()).toEqual(["c", "e"]); // b ficou fora

    // Semente desconhecida ou já tomada → sem mudança.
    expect(run(initial(), { type: "CREATE_STOP", seedPointId: "nope", memberIds: [], vehicleStop: START, radiusMeters: 30 }).stops).toEqual([]);
    expect(run(withAB, { type: "CREATE_STOP", seedPointId: "b", memberIds: [], vehicleStop: START, radiusMeters: 30 })).toBe(withAB);
  });

  it("CREATE_STOP fixa o ponto semente como primeiro endereco da parada", () => {
    // Mesmo se a coordenada do veículo estiver mais perto de 'a', se a semente é 'b', 'b' deve ser 1º
    const state = run(initial(), {
      type: "CREATE_STOP",
      seedPointId: "b",
      memberIds: ["a", "e"],
      vehicleStop: { lat: a.lat, lng: a.lng },
      radiusMeters: 30,
    });
    expect(state.stops[0].pointIds[0]).toBe("b");
  });

  it("CREATE_STOP insere em posicao arbitraria e renumera paradas subsequentes", () => {
    const s1 = run(initial(), { type: "CREATE_STOP", seedPointId: "a", memberIds: [], vehicleStop: { lat: a.lat, lng: a.lng }, radiusMeters: 30 });
    const s2 = run(s1, { type: "CREATE_STOP", seedPointId: "c", memberIds: [], vehicleStop: { lat: c.lat, lng: c.lng }, radiusMeters: 30 });
    const s3 = run(s2, { type: "CREATE_STOP", seedPointId: "d", memberIds: [], vehicleStop: { lat: d.lat, lng: d.lng }, radiusMeters: 30 });
    expect(s3.stops.map((s) => s.id)).toEqual(["stop_a", "stop_c", "stop_d"]);
    expect(s3.stops.map((s) => s.order)).toEqual([1, 2, 3]);

    // Inserir nova parada 'e' com targetOrder: 2 (entre stop_a e stop_c)
    const insertedMid = run(s3, {
      type: "CREATE_STOP",
      seedPointId: "e",
      memberIds: [],
      vehicleStop: { lat: e.lat, lng: e.lng },
      radiusMeters: 30,
      targetOrder: 2,
    });
    expect(insertedMid.stops.map((s) => s.id)).toEqual(["stop_a", "stop_e", "stop_c", "stop_d"]);
    expect(insertedMid.stops.map((s) => s.order)).toEqual([1, 2, 3, 4]);

    // Inserir nova parada 'b' com targetOrder: 1 (no início)
    const insertedStart = run(s3, {
      type: "CREATE_STOP",
      seedPointId: "b",
      memberIds: [],
      vehicleStop: { lat: b.lat, lng: b.lng },
      radiusMeters: 30,
      targetOrder: 1,
    });
    expect(insertedStart.stops.map((s) => s.id)).toEqual(["stop_b", "stop_a", "stop_c", "stop_d"]);
    expect(insertedStart.stops.map((s) => s.order)).toEqual([1, 2, 3, 4]);
  });
});

describe("REORDER_STOP (reordenacao de paradas)", () => {
  it("REORDER_STOP reposiciona parada e normaliza sequencia 1..n", () => {
    const s1 = run(initial(), { type: "CREATE_STOP", seedPointId: "a", memberIds: [], vehicleStop: { lat: a.lat, lng: a.lng }, radiusMeters: 30 });
    const s2 = run(s1, { type: "CREATE_STOP", seedPointId: "b", memberIds: [], vehicleStop: { lat: b.lat, lng: b.lng }, radiusMeters: 30 });
    const s3 = run(s2, { type: "CREATE_STOP", seedPointId: "c", memberIds: [], vehicleStop: { lat: c.lat, lng: c.lng }, radiusMeters: 30 });
    const s4 = run(s3, { type: "CREATE_STOP", seedPointId: "d", memberIds: [], vehicleStop: { lat: d.lat, lng: d.lng }, radiusMeters: 30 });
    expect(s4.stops.map((s) => s.id)).toEqual(["stop_a", "stop_b", "stop_c", "stop_d"]);

    // Mover stop_d (ordem 4) para ordem 2
    const movedTo2 = run(s4, { type: "REORDER_STOP", stopId: "stop_d", targetOrder: 2 });
    expect(movedTo2.stops.map((s) => s.id)).toEqual(["stop_a", "stop_d", "stop_b", "stop_c"]);
    expect(movedTo2.stops.map((s) => s.order)).toEqual([1, 2, 3, 4]);

    // Mover stop_a (ordem 1) para ordem 4 (ao final)
    const movedToEnd = run(s4, { type: "REORDER_STOP", stopId: "stop_a", targetOrder: 4 });
    expect(movedToEnd.stops.map((s) => s.id)).toEqual(["stop_b", "stop_c", "stop_d", "stop_a"]);
    expect(movedToEnd.stops.map((s) => s.order)).toEqual([1, 2, 3, 4]);

    // No-op para ordem idêntica, stopId inexistente ou targetOrder fora de faixa
    expect(run(s4, { type: "REORDER_STOP", stopId: "stop_b", targetOrder: 2 })).toBe(s4);
    expect(run(s4, { type: "REORDER_STOP", stopId: "stop_unknown", targetOrder: 1 })).toBe(s4);
    expect(run(s4, { type: "REORDER_STOP", stopId: "stop_b", targetOrder: 0 })).toBe(s4);
    expect(run(s4, { type: "REORDER_STOP", stopId: "stop_b", targetOrder: 5 })).toBe(s4);
  });
});

describe("stop draft lifecycle", () => {
  it("OPEN_STOP_DRAFT seeds the draft with defaults", () => {
    const state = openDraftOnA(initial());
    expect(state.draft).toMatchObject({
      stopId: "stop_a",
      seedPointId: "a",
      pointIds: ["a"],
      radiusMeters: 30,
      vehicleStopIsDefault: true,
      reversed: false,
    });
  });

  it("is a no-op with a draft already open, an unknown seed or an assigned seed", () => {
    const withDraft = openDraftOnA(initial());
    expect(run(withDraft, { type: "OPEN_STOP_DRAFT", seedPointId: "b", suggestedVehicleStop: { lat: b.lat, lng: b.lng } })).toBe(withDraft);
    const fresh = initial();
    expect(run(fresh, { type: "OPEN_STOP_DRAFT", seedPointId: "nope", suggestedVehicleStop: START })).toBe(fresh);
    const committed = withStopAB(initial());
    expect(run(committed, { type: "OPEN_STOP_DRAFT", seedPointId: "b", suggestedVehicleStop: { lat: b.lat, lng: b.lng } })).toBe(committed);
  });

  it("SET_DRAFT_RADIUS engloba automaticamente novos enderecos ao expandir e remove ao reduzir", () => {
    // Reabre uma parada existente com a e b (raio 30 m)
    const withStop = withStopAB(initial());
    const editing = run(withStop, { type: "REOPEN_STOP", stopId: "stop_a" });
    expect(editing.draft?.pointIds).toEqual(["a", "b"]);

    // Expandir para 60 m engloba c (~56 m) e e (~15 m), que estao livres
    const wider = run(editing, { type: "SET_DRAFT_RADIUS", radiusMeters: 60 });
    expect(wider.draft?.pointIds).toEqual(["a", "e", "c", "b"]);
    expect(wider.draft?.radiusMeters).toBe(60);

    // Reduzir de volta para 30 m remove c (que ficou alem dos 30 m)
    const narrower = run(wider, { type: "SET_DRAFT_RADIUS", radiusMeters: 30 });
    expect(narrower.draft?.pointIds).toEqual(["a", "e", "b"]);

    // Ao salvar (COMMIT_STOP), a parada comitada mantem os pontos englobados
    const committed = run(wider, { type: "COMMIT_STOP" });
    const stopA = committed.stops.find((s) => s.id === "stop_a");
    expect(stopA?.pointIds).toEqual(["a", "e", "c", "b"]);
    expect(stopA?.radiusMeters).toBe(60);
  });

  it("brings a neutral group inside the radius into the stop and leaves a firmed stop alone", () => {
    const grouped = run(initial(), {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [
        { groupId: "near", pointIds: ["b"], vehicleStop: { lat: b.lat, lng: b.lng } },
        { groupId: "far", pointIds: ["c"], vehicleStop: { lat: c.lat, lng: c.lng } },
      ],
    });
    const parked = run(grouped, {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_1",
      vehicleStop: { lat: a.lat, lng: a.lng },
      anchorLabel: "Rua Reta",
    });
    expect(parked.draft?.pointIds).toContain("b");
    expect(parked.draft?.pointIds).not.toContain("c");
    expect(parked.stops.some((stop) => stop.pointIds.includes("b"))).toBe(true);
    expect(parked.stops.some((stop) => stop.pointIds.includes("c"))).toBe(true);

    const saved = run(parked, { type: "COMMIT_STOP" });
    expect(saved.stops.find((stop) => stop.id === "stop_park_1")?.pointIds).toContain("b");
    expect(saved.stops.find((stop) => stop.id === "stop_park_1")?.pointIds).not.toContain("c");
    expect(saved.stops.some((stop) => stop.pointIds.includes("b") && stop.id !== "stop_park_1")).toBe(false);
  });

  it("grupo com icone no raio entra inteiro mesmo com endereco fora", () => {
    const grouped = run(initial(), {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [{ groupId: "bloco", pointIds: ["b", "e", "c"], vehicleStop: { lat: b.lat, lng: b.lng } }],
    });
    const parked = run(grouped, {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_1",
      vehicleStop: { lat: a.lat, lng: a.lng },
      anchorLabel: "Rua Reta",
    });
    expect(parked.draft?.pointIds).toEqual(expect.arrayContaining(["b", "e", "c"]));
    expect(parked.draft?.pointIds).toHaveLength(4);
    expect(parked.stops.some((stop) => stop.pendingSequence && stop.pointIds.includes("b") && stop.pointIds.includes("e") && stop.pointIds.includes("c"))).toBe(true);

    const saved = run(parked, { type: "COMMIT_STOP" });
    expect(saved.stops.find((stop) => stop.id === "stop_park_1")?.pointIds).toEqual(expect.arrayContaining(["a", "b", "e", "c"]));
    expect(saved.stops.some((stop) => stop.id !== "stop_park_1" && (stop.pendingSequence || stop.order === 0))).toBe(false);
  });

  it("pino agrupado no raio com icone fora nao entra sozinho", () => {
    const grouped = run(initial(), {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [{ groupId: "bloco", pointIds: ["b", "c"], vehicleStop: { lat: c.lat, lng: c.lng } }],
    });
    const parked = run(grouped, {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_1",
      vehicleStop: { lat: a.lat, lng: a.lng },
      anchorLabel: "Rua Reta",
    });
    expect(parked.draft?.pointIds).not.toContain("b");
    expect(parked.draft?.pointIds).not.toContain("c");
    expect(parked.stops.some((stop) => stop.pendingSequence && stop.pointIds.includes("b") && stop.pointIds.includes("c"))).toBe(true);
  });

  it("grupo com icone fora do raio nao entra", () => {
    const grouped = run(initial(), {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [{ groupId: "longe", pointIds: ["c", "d"], vehicleStop: { lat: c.lat, lng: c.lng } }],
    });
    const parked = run(grouped, {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_1",
      vehicleStop: { lat: a.lat, lng: a.lng },
      anchorLabel: "Rua Reta",
    });
    expect(parked.draft?.pointIds).not.toContain("c");
    expect(parked.draft?.pointIds).not.toContain("d");
    expect(parked.stops.some((stop) => stop.pointIds.includes("c") && stop.pointIds.includes("d"))).toBe(true);
  });

  it("diminuir o raio sem tirar o icone nao parte o grupo", () => {
    const grouped = run(initial(), {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [{ groupId: "bloco", pointIds: ["b", "e", "c"], vehicleStop: { lat: b.lat, lng: b.lng } }],
    });
    const parked = run(grouped, {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_1",
      vehicleStop: { lat: a.lat, lng: a.lng },
      anchorLabel: "Rua Reta",
    });
    const wider = run(parked, { type: "SET_DRAFT_RADIUS", radiusMeters: 60 });
    const narrower = run(wider, { type: "SET_DRAFT_RADIUS", radiusMeters: 30 });
    expect(narrower.draft?.pointIds).toEqual(expect.arrayContaining(["b", "e", "c"]));
    expect(narrower.stops.some((stop) => stop.pendingSequence && stop.pointIds.includes("c"))).toBe(true);
  });

  it("cancelar a parada preserva o grupo", () => {
    const grouped = run(initial(), {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [{ groupId: "bloco", pointIds: ["b", "e", "c"], vehicleStop: { lat: b.lat, lng: b.lng } }],
    });
    const parked = run(grouped, {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_1",
      vehicleStop: { lat: a.lat, lng: a.lng },
      anchorLabel: "Rua Reta",
    });
    const cancelled = run(parked, { type: "CANCEL_DRAFT" });
    expect(cancelled.draft).toBeNull();
    expect(cancelled.stops.some((stop) => stop.pendingSequence && stop.pointIds.includes("b") && stop.pointIds.includes("e") && stop.pointIds.includes("c"))).toBe(true);
  });

  it("desmarcar um endereco do grupo absorvido nao o recoloca ao reaplicar o raio", () => {
    const grouped = run(initial(), {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [{ groupId: "bloco", pointIds: ["b", "e", "c"], vehicleStop: { lat: b.lat, lng: b.lng } }],
    });
    const parked = run(grouped, {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_1",
      vehicleStop: { lat: a.lat, lng: a.lng },
      anchorLabel: "Rua Reta",
    });
    const withoutC = run(parked, { type: "TOGGLE_DRAFT_POINT", pointId: "c" });
    const reapplied = run(withoutC, { type: "SET_DRAFT_RADIUS", radiusMeters: 30 });
    expect(reapplied.draft?.pointIds).not.toContain("c");
    expect(reapplied.draft?.pointIds).toEqual(expect.arrayContaining(["b", "e"]));
  });

  it("parada numerada com icone no raio nao e absorvida", () => {
    const sequenced = withStopAB(initial());
    const parked = run(sequenced, {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_1",
      vehicleStop: { lat: a.lat, lng: a.lng },
      anchorLabel: "Rua Reta",
    });
    expect(parked.draft?.pointIds).not.toContain("a");
    expect(parked.draft?.pointIds).not.toContain("b");
    expect(parked.stops.find((stop) => stop.id === "stop_a")?.pointIds).toEqual(["a", "b"]);
  });

  it("TOGGLE_DRAFT_POINT opts a candidate in (re-sweeping the order) and out", () => {
    const added = run(openDraftOnA(initial()), { type: "TOGGLE_DRAFT_POINT", pointId: "e" }, { type: "TOGGLE_DRAFT_POINT", pointId: "b" });
    /** Order from a's anchor (RF-006.17): a is at the anchor (1º); e (~15 m) is a
        nearer neighbour than b (~17 m), so the sense makes it 2º → [a, e, b]. */
    expect(added.draft?.pointIds).toEqual(["a", "e", "b"]);
    expect(draftCandidateIds(added)).toEqual([]);
    const removed = run(added, { type: "TOGGLE_DRAFT_POINT", pointId: "b" });
    expect(removed.draft?.pointIds).toEqual(["a", "e"]);
    expect(draftCandidateIds(removed)).toEqual(["b"]);
  });

  it("never lets a point join two stops (toggle on an assigned point is a no-op)", () => {
    const state = run(withStopAB(initial()), { type: "OPEN_STOP_DRAFT", seedPointId: "e", suggestedVehicleStop: { lat: e.lat, lng: e.lng } });
    const after = run(state, { type: "TOGGLE_DRAFT_POINT", pointId: "b" });
    expect(after.draft?.pointIds).toEqual(["e"]);
  });

  it("COMMIT_STOP fires the stop with contiguous order and clears draft + override", () => {
    const state = run(
      withStopAB(initial()),
      { type: "SET_NEXT_SUGGESTION", pointId: "c" },
      { type: "OPEN_STOP_DRAFT", seedPointId: "e", suggestedVehicleStop: { lat: e.lat, lng: e.lng } },
      { type: "COMMIT_STOP" }
    );
    expect(state.stops.map((s) => [s.id, s.order])).toEqual([
      ["stop_a", 1],
      ["stop_e", 2],
    ]);
    expect(state.draft).toBeNull();
    expect(state.nextSuggestionOverride).toBeNull();
  });

  it("committing an emptied draft is a no-op", () => {
    const state = run(openDraftOnA(initial()), { type: "TOGGLE_DRAFT_POINT", pointId: "a" });
    const after = run(state, { type: "COMMIT_STOP" });
    expect(after).toBe(state);
  });

  it("CANCEL_DRAFT drops the draft without touching committed stops", () => {
    const state = run(withStopAB(initial()), { type: "REOPEN_STOP", stopId: "stop_a" }, { type: "TOGGLE_DRAFT_POINT", pointId: "b" }, { type: "CANCEL_DRAFT" });
    expect(state.draft).toBeNull();
    expect(state.stops[0].pointIds).toEqual(["a", "b"]);
  });
});

describe("vehicle stop (anchor)", () => {
  it("MOVE_VEHICLE_STOP re-sweeps the walking order and clears the default flag", () => {
    const built = run(openDraftOnA(initial()), { type: "TOGGLE_DRAFT_POINT", pointId: "e" }, { type: "TOGGLE_DRAFT_POINT", pointId: "b" });
    /**
     * Move the anchor east of e (RF-006.17): now `e` is the NEAREST (~36 m) → 1º;
     * its nearer neighbour is `a` (~15 m vs b ~23 m), so the sense makes `a` 2º →
     * [e, a, b].
     */
    const moved = run(built, { type: "MOVE_VEHICLE_STOP", position: { lat: -22.98, lng: -43.1995 } });
    expect(moved.draft?.vehicleStopIsDefault).toBe(false);
    expect(moved.draft?.pointIds).toEqual(["e", "a", "b"]);
  });

  it("MAKE_POINT_ANCHOR assumes the exact address coordinate (members only)", () => {
    const built = run(openDraftOnA(initial()), { type: "TOGGLE_DRAFT_POINT", pointId: "b" });
    const anchored = run(built, { type: "MAKE_POINT_ANCHOR", pointId: "b" });
    expect(anchored.draft?.vehicleStop).toEqual({ lat: b.lat, lng: b.lng });
    expect(anchored.draft?.vehicleStopIsDefault).toBe(false);
    expect(run(built, { type: "MAKE_POINT_ANCHOR", pointId: "c" })).toBe(built);
  });

  it("RESET_VEHICLE_STOP restores the suggested default", () => {
    const moved = run(openDraftOnA(initial()), { type: "MOVE_VEHICLE_STOP", position: { lat: -22.9, lng: -43.1 } });
    const reset = run(moved, { type: "RESET_VEHICLE_STOP", suggestedVehicleStop: { lat: a.lat, lng: a.lng } });
    expect(reset.draft?.vehicleStop).toEqual({ lat: a.lat, lng: a.lng });
    expect(reset.draft?.vehicleStopIsDefault).toBe(true);
  });

  // RF-006.6 (supersede "a manual reorder survives toggles but not the next
  // anchor move"): não existe mais ordem manual. O SENTIDO (horário/anti-
  // horário) é propriedade da parada e sobrevive a TUDO que re-varre.
  it("o SENTIDO invertido sobrevive a toggles E à mudança de âncora (RF-006.6/.17)", () => {
    // 3 membros: com 2 o inverter é invisível (o mais próximo fica em 1º nos dois
    // sentidos — RF-006.17). Âncora sobre `a` (1º); `e` (~15 m) é vizinho mais
    // próximo que `b` (~17 m) → o sentido-padrão dá [a, e, b].
    const built = run(openDraftOnA(initial()), { type: "TOGGLE_DRAFT_POINT", pointId: "b" }, { type: "TOGGLE_DRAFT_POINT", pointId: "e" });
    expect(built.draft?.pointIds).toEqual(["a", "e", "b"]);
    expect(built.draft?.reversed).toBe(false);

    // Inverter mantém o 1º (mais próximo) e vira o sentido → [a, b, e].
    const reversed = run(built, { type: "REVERSE_DRAFT_ORDER" });
    expect(reversed.draft?.pointIds).toEqual(["a", "b", "e"]);
    expect(reversed.draft?.reversed).toBe(true);

    // Mover a âncora RE-VARRE mantendo o anti-horário: `e` vira o 1º (mais
    // próximo da nova posição) e o sentido invertido dá [e, b, a].
    const moved = run(reversed, { type: "MOVE_VEHICLE_STOP", position: { lat: -22.98, lng: -43.1995 } });
    expect(moved.draft?.reversed).toBe(true);
    expect(moved.draft?.pointIds).toEqual(["e", "b", "a"]);
  });

  it("inverter DE NOVO volta ao sentido-padrão (RF-006.6/.17)", () => {
    const twice = run(
      openDraftOnA(initial()),
      { type: "TOGGLE_DRAFT_POINT", pointId: "b" },
      { type: "TOGGLE_DRAFT_POINT", pointId: "e" },
      { type: "REVERSE_DRAFT_ORDER" },
      { type: "REVERSE_DRAFT_ORDER" }
    );
    expect(twice.draft?.reversed).toBe(false);
    expect(twice.draft?.pointIds).toEqual(["a", "e", "b"]);
  });

  // Rev. RF-006.15: as actions de âncora de parada FIRMADA (MOVE_STOP_ANCHOR,
  // MAKE_STOP_POINT_ANCHOR, RESET_STOP_ANCHOR, REVERSE_STOP_ORDER) foram
  // REMOVIDAS — editar a âncora = reabrir como rascunho. O que elas garantiam
  // (re-varredura + flags) agora flui pelo par REOPEN → action de draft →
  // COMMIT, coberto abaixo e pelos testes de draft acima.

  // `REORDER_DRAFT_POINT` foi REMOVIDA na RF-006.6 (decisão 17/07: "não deve
  // ser possível ordenar manualmente") — a ordem tem só duas entradas, a âncora
  // e o sentido.

  it("previousAnchorOrigin: de onde o veículo VEM para cada parada (RF-006.6)", () => {
    const started = run(initial(), { type: "SET_START", position: START });
    // Primeira parada: o veículo vem do INÍCIO.
    expect(previousAnchorOrigin(withStopAB(started), "stop_a")).toEqual(START);

    // Segunda parada: vem da âncora da anterior.
    const twoStops = run(withStopAB(started), { type: "OPEN_STOP_DRAFT", seedPointId: "c", suggestedVehicleStop: { lat: c.lat, lng: c.lng } }, { type: "COMMIT_STOP" });
    expect(previousAnchorOrigin(twoStops, "stop_c")).toEqual(twoStops.stops[0].vehicleStop);

    // Parada ainda não criada (id desconhecido): vem da ÚLTIMA parada…
    expect(previousAnchorOrigin(twoStops, null)).toEqual(twoStops.stops[1].vehicleStop);
    // …e sem paradas, do início.
    expect(previousAnchorOrigin(started, null)).toEqual(START);
  });

  it("a flag de PADRÃO da âncora flui commit→reopen→draft (RF-006.15): editar move a âncora, commit grava, reopen carrega", () => {
    const committed = withStopAB(initial());
    expect(committed.stops[0].vehicleStopIsDefault).toBe(true); // nasce no padrão → sem "Resetar" na edição

    // Editar (reopen) → mover a âncora no rascunho → firmar de volta.
    const moved = run(committed, { type: "REOPEN_STOP", stopId: "stop_a" }, { type: "MOVE_VEHICLE_STOP", position: { lat: -22.99, lng: -43.21 } });
    expect(moved.draft?.vehicleStopIsDefault).toBe(false); // fora do padrão → "Resetar" aparece
    const recommitted = run(moved, { type: "COMMIT_STOP" });
    expect(recommitted.stops[0].vehicleStopIsDefault).toBe(false); // a flag foi gravada na parada

    // Reabrir de novo carrega a flag; resetar no rascunho volta ao padrão.
    const resetInDraft = run(recommitted, { type: "REOPEN_STOP", stopId: "stop_a" }, { type: "RESET_VEHICLE_STOP", suggestedVehicleStop: { lat: a.lat, lng: a.lng } });
    expect(resetInDraft.draft?.vehicleStopIsDefault).toBe(true);
  });
});

describe("editing committed stops", () => {
  it("REOPEN_STOP edits in place and COMMIT preserves the stop's order", () => {
    const twoStops = run(withStopAB(initial()), { type: "OPEN_STOP_DRAFT", seedPointId: "e", suggestedVehicleStop: { lat: e.lat, lng: e.lng } }, { type: "COMMIT_STOP" });
    const edited = run(twoStops, { type: "REOPEN_STOP", stopId: "stop_a" }, { type: "TOGGLE_DRAFT_POINT", pointId: "b" }, { type: "COMMIT_STOP" });
    expect(edited.stops.map((s) => [s.id, s.order])).toEqual([
      ["stop_a", 1],
      ["stop_e", 2],
    ]);
    expect(edited.stops[0].pointIds).toEqual(["a"]);
  });

  // Rev. RF-006.6: o REOPEN COPIA as flags do stop (antes forçava
  // `vehicleStopIsDefault: false`). O sentido e o "está no padrão?" são do
  // STOP — o draft não os inventa, senão o botão "Resetar" apareceria em toda
  // edição e o anti-horário morreria na primeira re-varredura.
  it("REOPEN_STOP carrega as flags do stop para o draft (âncora + sentido — RF-006.6)", () => {
    const state = run(withStopAB(initial()), { type: "REOPEN_STOP", stopId: "stop_a" });
    expect(state.draft?.vehicleStopIsDefault).toBe(true); // a âncora nasceu no padrão e ninguém a moveu
    expect(state.draft?.vehicleStop).toEqual({ lat: a.lat, lng: a.lng });
    expect(state.draft?.reversed).toBe(false);

    // Uma parada editada (âncora movida + sentido invertido no rascunho, firmada
    // de volta) reabre EXATAMENTE assim — as flags são do STOP (RF-006.15).
    const edited = run(
      withStopAB(initial()),
      { type: "REOPEN_STOP", stopId: "stop_a" },
      { type: "MOVE_VEHICLE_STOP", position: { lat: -22.99, lng: -43.21 } },
      { type: "REVERSE_DRAFT_ORDER" },
      { type: "COMMIT_STOP" }
    );
    const reopened = run(edited, { type: "REOPEN_STOP", stopId: "stop_a" });
    expect(reopened.draft?.vehicleStopIsDefault).toBe(false);
    expect(reopened.draft?.reversed).toBe(true);
  });

  it("DISSOLVE_STOP frees the points and renumbers the remainder", () => {
    const threeStops = run(
      withStopAB(initial()),
      { type: "OPEN_STOP_DRAFT", seedPointId: "e", suggestedVehicleStop: { lat: e.lat, lng: e.lng } },
      { type: "COMMIT_STOP" },
      { type: "OPEN_STOP_DRAFT", seedPointId: "c", suggestedVehicleStop: { lat: c.lat, lng: c.lng } },
      { type: "COMMIT_STOP" }
    );
    const dissolved = run(threeStops, { type: "DISSOLVE_STOP", stopId: "stop_e" });
    expect(dissolved.stops.map((s) => [s.id, s.order])).toEqual([
      ["stop_a", 1],
      ["stop_c", 2],
    ]);
    expect(unassignedPoints(dissolved.points, dissolved.stops).map((p) => p.id)).toContain("e");
    expect(run(threeStops, { type: "DISSOLVE_STOP", stopId: "ghost" })).toBe(threeStops);
  });

  it("ADD_POINT_TO_STOP incorporates an orphan and re-sweeps that stop", () => {
    const state = run(withStopAB(initial()), { type: "ADD_POINT_TO_STOP", stopId: "stop_a", pointId: "e" });
    expect(state.stops[0].pointIds).toEqual(["a", "e", "b"]); // re-varrido: e (~15 m) antes de b (~17 m)
    /** Assigned or draft-held points are rejected. */
    expect(run(state, { type: "ADD_POINT_TO_STOP", stopId: "stop_a", pointId: "b" })).toBe(state);
    const drafting = run(state, { type: "OPEN_STOP_DRAFT", seedPointId: "c", suggestedVehicleStop: { lat: c.lat, lng: c.lng } });
    expect(run(drafting, { type: "ADD_POINT_TO_STOP", stopId: "stop_a", pointId: "c" })).toBe(drafting);
  });
});

describe("counters, completeness and persistence bridge", () => {
  it("remainingCounts tracks addresses/packages outside committed stops", () => {
    expect(remainingCounts(initial())).toEqual({ addresses: 5, packages: 8 });
    expect(remainingCounts(withStopAB(initial()))).toEqual({ addresses: 3, packages: 5 });
  });

  it("isComplete requires everything committed and no open draft (RF-33: never gates saving)", () => {
    const allCommitted = run(
      withStopAB(initial()),
      { type: "OPEN_STOP_DRAFT", seedPointId: "e", suggestedVehicleStop: { lat: e.lat, lng: e.lng } },
      { type: "TOGGLE_DRAFT_POINT", pointId: "c" },
      { type: "SET_DRAFT_RADIUS", radiusMeters: 60 },
      { type: "TOGGLE_DRAFT_POINT", pointId: "d" }
    );
    expect(isComplete(allCommitted)).toBe(false); // draft still open
    const done = run(allCommitted, { type: "COMMIT_STOP" });
    expect(isComplete(done)).toBe(true);
    expect(isComplete(initial())).toBe(false); // no stops at all
  });

  it("toPlannedRoute → HYDRATE round-trips the construction", () => {
    const built = run(withStopAB(initial()), { type: "SET_START", position: START });
    const hydrated = run(initial(), { type: "HYDRATE", route: toPlannedRoute(built) });
    expect(hydrated.routeId).toBe(built.routeId);
    expect(hydrated.startPoint).toEqual(START);
    expect(hydrated.stops).toEqual(built.stops);
    expect(hydrated.config).toEqual(built.config);
    expect(hydrated.draft).toBeNull();
  });

  it("HYDRATE drops point ids the current spreadsheet doesn't have (and empty stops)", () => {
    const built = withStopAB(initial());
    const route = toPlannedRoute(built);
    const tampered = {
      ...route,
      stops: [
        { ...route.stops[0], pointIds: ["a", "ghost"] },
        { ...route.stops[0], id: "stop_ghost", pointIds: ["ghost"] },
      ],
    };
    const hydrated = run(initial(), { type: "HYDRATE", route: tampered });
    expect(hydrated.stops.map((s) => [s.id, s.order, s.pointIds])).toEqual([["stop_a", 1, ["a"]]]);
  });

  it("RESET clears the construction but keeps route identity and config", () => {
    const built = run(withStopAB(initial()), { type: "SET_START", position: START });
    const reset = run(built, { type: "RESET" });
    expect(reset.stops).toEqual([]);
    expect(reset.startPoint).toBeNull();
    expect(reset.routeId).toBe("route_test");
    expect(reset.config).toEqual(built.config);
  });

  it("CLEAR_STOPS clears all stops and draft but preserves startPoint, route identity and config", () => {
    const built = run(withStopAB(initial()), { type: "SET_START", position: START }, { type: "OPEN_STOP_DRAFT", seedPointId: "c", suggestedVehicleStop: { lat: c.lat, lng: c.lng } });
    const cleared = run(built, { type: "CLEAR_STOPS" });
    expect(cleared.stops).toEqual([]);
    expect(cleared.draft).toBeNull();
    expect(cleared.nextSuggestionOverride).toBeNull();
    expect(cleared.startPoint).toEqual(START);
    expect(cleared.routeId).toBe("route_test");
    expect(cleared.config).toEqual(built.config);
  });

  it("never mutates the previous state (reducer is pure)", () => {
    const before = withStopAB(initial());
    const snapshot = JSON.parse(JSON.stringify(before)) as unknown;
    run(before, { type: "REOPEN_STOP", stopId: "stop_a" }, { type: "TOGGLE_DRAFT_POINT", pointId: "e" }, { type: "COMMIT_STOP" }, { type: "DISSOLVE_STOP", stopId: "stop_a" });
    expect(JSON.parse(JSON.stringify(before))).toEqual(snapshot);
  });
});

describe("ignored points", () => {
  it("IGNORE_POINT adds point to ignoredPointIds and UNIGNORE_POINT removes it", () => {
    const state = initial();
    const ignored = run(state, { type: "IGNORE_POINT", pointId: "d" });
    expect(ignored.ignoredPointIds).toEqual(["d"]);

    // Idempotent
    const ignoredAgain = run(ignored, { type: "IGNORE_POINT", pointId: "d" });
    expect(ignoredAgain.ignoredPointIds).toEqual(["d"]);

    const unignored = run(ignored, { type: "UNIGNORE_POINT", pointId: "d" });
    expect(unignored.ignoredPointIds).toEqual([]);
  });

  it("IGNORE_POINT removes the point from committed stops and cleans empty stops", () => {
    const state = withStopAB(initial()); // stop_a with ["a", "b"]
    const ignoredB = run(state, { type: "IGNORE_POINT", pointId: "b" });
    expect(ignoredB.stops[0]?.pointIds).toEqual(["a"]);

    const ignoredA = run(ignoredB, { type: "IGNORE_POINT", pointId: "a" });
    expect(ignoredA.stops).toEqual([]);
  });

  it("IGNORE_POINT cancels draft if the seed is ignored", () => {
    const state = openDraftOnA(initial());
    const ignored = run(state, { type: "IGNORE_POINT", pointId: "a" });
    expect(ignored.draft).toBeNull();
  });

  it("remainingCounts and isComplete disregard ignored points", () => {
    // POINTS: [a, b, c, d, e] (5 points)
    // Create stop with a, b, c, e (4 points)
    let state = run(
      openDraftOnA(initial()),
      { type: "TOGGLE_DRAFT_POINT", pointId: "b" },
      { type: "TOGGLE_DRAFT_POINT", pointId: "c" },
      { type: "TOGGLE_DRAFT_POINT", pointId: "e" },
      { type: "COMMIT_STOP" }
    );
    // Only d remains unassigned
    expect(remainingCounts(state).addresses).toBe(1);
    expect(isComplete(state)).toBe(false);

    // Ignore d
    state = run(state, { type: "IGNORE_POINT", pointId: "d" });
    expect(remainingCounts(state).addresses).toBe(0);
    expect(isComplete(state)).toBe(true);
  });

  it("toPlannedRoute persists ignoredPointIds and HYDRATE restores them", () => {
    const state = run(initial(), { type: "IGNORE_POINT", pointId: "d" });
    const planned = toPlannedRoute(state);
    expect(planned.ignoredPointIds).toEqual(["d"]);

    const hydrated = run(initial(), { type: "HYDRATE", route: planned });
    expect(hydrated.ignoredPointIds).toEqual(["d"]);
  });
});

describe("REPROJECT_DEFAULT_ANCHORS (TASK-BG-016)", () => {
  /** Duas paradas firmadas: stop_a (a+b) e stop_e (e). */
  const twoStops = (): RouteBuilderState => run(withStopAB(initial()), { type: "OPEN_STOP_DRAFT", seedPointId: "e", suggestedVehicleStop: { lat: e.lat, lng: e.lng } }, { type: "COMMIT_STOP" });
  const NEW_A: LatLng = { lat: -22.9799, lng: -43.2001 };
  const NEW_E: LatLng = { lat: -22.9799, lng: -43.1999 };

  it("reancora as paradas ainda marcadas como padrão", () => {
    const reprojected = run(twoStops(), { type: "REPROJECT_DEFAULT_ANCHORS", positions: { stop_a: NEW_A, stop_e: NEW_E } });
    expect(reprojected.stops.find((s) => s.id === "stop_a")?.vehicleStop).toEqual(NEW_A);
    expect(reprojected.stops.find((s) => s.id === "stop_e")?.vehicleStop).toEqual(NEW_E);
    // Continuam padrão: reprojetar é recalcular o padrão, não editar.
    expect(reprojected.stops.every((s) => s.vehicleStopIsDefault !== false)).toBe(true);
  });

  // A posição que o usuário escolheu à mão é decisão dele — corrigir a raiz do
  // padrão nunca pode desfazer uma edição explícita.
  it("NÃO toca em parada que o usuário moveu à mão", () => {
    const moved = run(twoStops(), { type: "REOPEN_STOP", stopId: "stop_a" }, { type: "MOVE_VEHICLE_STOP", position: { lat: -22.99, lng: -43.21 } }, { type: "COMMIT_STOP" });
    const reprojected = run(moved, { type: "REPROJECT_DEFAULT_ANCHORS", positions: { stop_a: NEW_A, stop_e: NEW_E } });
    const stopA = reprojected.stops.find((s) => s.id === "stop_a");
    expect(stopA?.vehicleStop).toEqual({ lat: -22.99, lng: -43.21 }); // intacta
    expect(stopA?.vehicleStopIsDefault).toBe(false);
    expect(reprojected.stops.find((s) => s.id === "stop_e")?.vehicleStop).toEqual(NEW_E); // a padrão corrigiu
  });

  it("parada sem posição nova no mapa de posições fica como está", () => {
    const before = twoStops();
    const reprojected = run(before, { type: "REPROJECT_DEFAULT_ANCHORS", positions: { stop_a: NEW_A } });
    expect(reprojected.stops.find((s) => s.id === "stop_e")?.vehicleStop).toEqual(before.stops.find((s) => s.id === "stop_e")?.vehicleStop);
  });

  it("sem nenhuma mudança efetiva, devolve o MESMO estado (não dispara auto-save à toa)", () => {
    const before = twoStops();
    const anchorA = before.stops.find((s) => s.id === "stop_a")!.vehicleStop;
    expect(run(before, { type: "REPROJECT_DEFAULT_ANCHORS", positions: { stop_a: anchorA } })).toBe(before);
    expect(run(before, { type: "REPROJECT_DEFAULT_ANCHORS", positions: {} })).toBe(before);
  });

  // A âncora padrão É a projeção do endereço-semente na rua, então reprojetar
  // não pode trocar quem é a semente: `formatVehicleStopAddress` herda o
  // endereço de `pointIds[0]`, e o rótulo mudaria de endereço sozinho. Mesma
  // convenção de `resweepDraft` e `ADD_POINT_TO_STOP` para âncora padrão.
  it("re-varre a ordem a pé mantendo o endereço-semente em 1º", () => {
    const nearB: LatLng = { lat: b.lat, lng: b.lng };
    const reprojected = run(twoStops(), { type: "REPROJECT_DEFAULT_ANCHORS", positions: { stop_a: nearB } });
    const stopA = reprojected.stops.find((s) => s.id === "stop_a");
    expect(stopA?.vehicleStop).toEqual(nearB);
    expect(stopA?.pointIds[0]).toBe("a");
    expect([...(stopA?.pointIds ?? [])].sort()).toEqual(["a", "b"]); // nenhum membro se perdeu
  });
});

describe("canonical addresses at the same coordinate (TASK-BG-054)", () => {
  it("keeps independent state for canonical addresses at the same coordinates", () => {
    // Two addresses whose winning pin is the same source coordinate (ids as in utils/addressImport.ts).
    const house = pt("addr:rua teste|10", -22.98, -43.2);
    const shop = pt("addr:rua teste|12", -22.98, -43.2);
    const hydrated = run(createInitialBuilderState([house, shop], undefined, { routeId: "route_test", createdAt: "2026-07-07T00:00:00.000Z" }), {
      type: "HYDRATE",
      route: {
        id: "route_test",
        startPoint: null,
        stops: [{ id: "s1", order: 1, vehicleStop: { lat: -22.9801, lng: -43.2 }, pointIds: [house.id, shop.id], radiusMeters: 30 }],
        config: initial().config,
        createdAt: "2026-07-07T00:00:00.000Z",
        addressIdentityVersion: 1,
      },
    });

    // Ignoring the house never takes the shop at the same pin with it.
    const ignored = run(hydrated, { type: "IGNORE_POINT", pointId: house.id });
    expect(ignored.ignoredPointIds).toEqual([house.id]);
    expect(ignored.stops.map((s) => s.pointIds)).toEqual([[shop.id]]);
    expect(remainingCounts(ignored).addresses).toBe(0);

    // Restoring it brings back only the house, as a free address.
    const restored = run(ignored, { type: "UNIGNORE_POINT", pointId: house.id });
    expect(restored.ignoredPointIds).toEqual([]);
    expect(restored.stops.map((s) => s.pointIds)).toEqual([[shop.id]]);
    expect(remainingCounts(restored).addresses).toBe(1);
  });
});

describe("routeBuilderReducer · APPLY_GESTURE_STOPS", () => {
  it("consolida grupos capturados em paradas do roteiro", () => {
    // Estado inicial com pontos [a, b, c, d, e]
    const state = initial();

    const capturedGroups = [
      {
        groupId: "g1",
        seedPointId: "a",
        pointIds: ["a", "b"],
        vehicleStop: { lat: -22.98005, lng: -43.2 },
        radiusMeters: 40,
      },
      {
        groupId: "g2",
        seedPointId: "c",
        pointIds: ["c"],
        vehicleStop: { lat: -22.97955, lng: -43.2 },
        radiusMeters: 30,
      },
    ];

    const updated = run(state, {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups,
    });

    // 2 paradas criadas com ordem 1 e 2
    expect(updated.stops).toHaveLength(2);
    expect(updated.stops[0]!.order).toBe(1);
    expect(updated.stops[0]!.pointIds).toEqual(["a", "b"]);
    expect(updated.stops[0]!.vehicleStop).toEqual({ lat: -22.98005, lng: -43.2 });
    expect(updated.stops[0]!.radiusMeters).toBe(40);

    expect(updated.stops[1]!.order).toBe(2);
    expect(updated.stops[1]!.pointIds).toEqual(["c"]);
    expect(updated.stops[1]!.vehicleStop).toEqual({ lat: -22.97955, lng: -43.2 });

    // Draft limpo
    expect(updated.draft).toBeNull();

    // Endereços não capturados (d e e) permanecem livres
    const free = unassignedPoints(updated.points, updated.stops);
    expect(free.map((p) => p.id).sort()).toEqual(["d", "e"]);
  });

  it("regravar o traco conserva enderecos incluidos depois da captura", () => {
    const captured = run(initial(), {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups: [
        {
          groupId: "g1",
          seedPointId: "a",
          pointIds: ["a", "b"],
          vehicleStop: { lat: -22.98005, lng: -43.2 },
          radiusMeters: 40,
        },
      ],
    });
    const edited = {
      ...captured,
      stops: captured.stops.map((stop) => (stop.id === "stop_g1" ? { ...stop, pointIds: ["a", "b", "e"], vehicleStop: { lat: -22.981, lng: -43.201 } } : stop)),
    };

    const again = run(edited, {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups: [
        {
          groupId: "g1",
          seedPointId: "a",
          pointIds: ["a", "b"],
          vehicleStop: { lat: -22.98005, lng: -43.2 },
          radiusMeters: 40,
        },
        {
          groupId: "g2",
          seedPointId: "c",
          pointIds: ["c"],
          vehicleStop: { lat: -22.97955, lng: -43.2 },
          radiusMeters: 30,
        },
      ],
    });

    expect(again.stops.find((stop) => stop.id === "stop_g1")?.pointIds).toEqual(["a", "b", "e"]);
    expect(again.stops.find((stop) => stop.id === "stop_g1")?.vehicleStop).toEqual({ lat: -22.981, lng: -43.201 });
    expect(again.stops.find((stop) => stop.id === "stop_g2")?.pointIds).toEqual(["c"]);
    expect(unassignedPoints(again.points, again.stops).map((point) => point.id)).toEqual(["d"]);
  });

  it("o traco acrescenta a porta seguinte e o recuo tira so ela", () => {
    const captured = run(initial(), {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups: [
        {
          groupId: "point_a",
          seedPointId: "a",
          pointIds: ["a"],
          vehicleStop: { lat: a.lat, lng: a.lng },
          radiusMeters: 10,
        },
      ],
    });

    const grown = run(captured, {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups: [
        {
          groupId: "point_a",
          seedPointId: "a",
          pointIds: ["a", "b"],
          vehicleStop: { lat: a.lat, lng: a.lng },
          radiusMeters: 20,
        },
      ],
    });
    expect(grown.stops.find((stop) => stop.id === "stop_point_a")?.pointIds).toEqual(["a", "b"]);
    expect(grown.stops.find((stop) => stop.id === "stop_point_a")?.vehicleStop).toEqual({ lat: a.lat, lng: a.lng });

    const retracted = run(grown, {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups: [
        {
          groupId: "point_a",
          seedPointId: "a",
          pointIds: ["a"],
          vehicleStop: { lat: a.lat, lng: a.lng },
          radiusMeters: 10,
        },
      ],
      releasedPointIds: ["b"],
    });
    expect(retracted.stops.find((stop) => stop.id === "stop_point_a")?.pointIds).toEqual(["a"]);
  });

  it("persiste gestureRailPath em state e plannedRoute", () => {
    const state = initial();
    const railPath = [
      { from: "n1", to: "n2", wayName: "Rua A", distanceMeters: 100 },
      { from: "n2", to: "n3", wayName: "Rua B", distanceMeters: 150 },
    ];

    const updated = run(state, {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups: [
        {
          groupId: "g1",
          pointIds: ["a"],
          vehicleStop: { lat: -22.98005, lng: -43.2 },
        },
      ],
      railPath,
    });

    expect(updated.gestureRailPath).toEqual(railPath);
  });

  it("sincroniza numeração sequencial continuando a partir das paradas já existentes (ex: P15 após P1..P14)", () => {
    // Cria 15 pontos de entrega
    const points: DeliveryPoint[] = Array.from({ length: 15 }, (_, i) => ({
      id: `pt_${i + 1}`,
      lat: -22.98 + i * 0.001,
      lng: -43.2,
      address: `Rua Teste, ${i + 1}`,
      packageCount: 1,
      packages: [],
    }));

    // Cria 14 paradas já existentes no estado
    const existingStops: RouteStop[] = Array.from({ length: 14 }, (_, i) => ({
      id: `stop_pt_${i + 1}`,
      order: i + 1,
      pointIds: [`pt_${i + 1}`],
      vehicleStop: { lat: -22.98 + i * 0.001, lng: -43.2 },
      radiusMeters: 30,
      reversed: false,
      vehicleStopIsDefault: true,
    }));

    const state = {
      ...initial(),
      points,
      stops: existingStops,
    };

    // Aplica novo grupo capturado para o 15º ponto
    const updated = run(state, {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups: [
        {
          groupId: "g_new",
          pointIds: ["pt_15"],
          vehicleStop: { lat: -22.98 + 14 * 0.001, lng: -43.2 },
          order: 15,
        },
      ],
    });

    expect(updated.stops).toHaveLength(15);
    // As 14 paradas preservadas mantêm orders 1..14
    for (let i = 0; i < 14; i++) {
      expect(updated.stops[i]!.order).toBe(i + 1);
      expect(updated.stops[i]!.pointIds).toEqual([`pt_${i + 1}`]);
    }
    // A nova parada capturada recebe order 15
    expect(updated.stops[14]!.order).toBe(15);
    expect(updated.stops[14]!.pointIds).toEqual(["pt_15"]);
  });
});

describe("routeBuilderReducer · neutral gesture groups", () => {
  it("creates neutral groups with colorIndex and pendingSequence at order 0", () => {
    const state = initial();

    const groups = [
      {
        groupId: "g1",
        seedPointId: "a",
        pointIds: ["a", "b"],
        vehicleStop: { lat: -22.98005, lng: -43.2 },
        radiusMeters: 40,
        colorIndex: 2,
      },
      {
        groupId: "g2",
        seedPointId: "c",
        pointIds: ["c"],
        vehicleStop: { lat: -22.97955, lng: -43.2 },
        radiusMeters: 30,
        colorIndex: 4,
      },
    ];

    const updated = run(state, {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups,
    });

    expect(updated.stops).toHaveLength(2);

    expect(updated.stops[0]!.id).toBe("stop_g1");
    expect(updated.stops[0]!.order).toBe(0);
    expect(updated.stops[0]!.pendingSequence).toBe(true);
    expect(updated.stops[0]!.colorIndex).toBe(2);
    expect(updated.stops[0]!.pointIds).toEqual(["a", "b"]);

    expect(updated.stops[1]!.id).toBe("stop_g2");
    expect(updated.stops[1]!.order).toBe(0);
    expect(updated.stops[1]!.pendingSequence).toBe(true);
    expect(updated.stops[1]!.colorIndex).toBe(4);
    expect(updated.stops[1]!.pointIds).toEqual(["c"]);

    // Draft limpo
    expect(updated.draft).toBeNull();
  });

  it("preserves existing neutral groups when additional neutral groups are created in subsequent rounds", () => {
    const state = initial();

    // Rodada 1: usuário agrupa 'a' e 'b'
    const round1 = run(state, {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [
        {
          groupId: "g1",
          seedPointId: "a",
          pointIds: ["a", "b"],
          vehicleStop: { lat: -22.98005, lng: -43.2 },
          radiusMeters: 40,
          colorIndex: 0,
        },
      ],
    });

    expect(round1.stops).toHaveLength(1);
    expect(round1.stops[0]!.id).toBe("stop_g1");

    // Rodada 2: usuário agrupa 'c' sem desenhar trilho
    const round2 = run(round1, {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [
        {
          groupId: "g2",
          seedPointId: "c",
          pointIds: ["c"],
          vehicleStop: { lat: -22.97955, lng: -43.2 },
          radiusMeters: 30,
          colorIndex: 1,
        },
      ],
    });

    // AMBOS os grupos neutros devem estar preservados!
    expect(round2.stops).toHaveLength(2);
    expect(round2.stops[0]!.id).toBe("stop_g1");
    expect(round2.stops[0]!.order).toBe(0);
    expect(round2.stops[0]!.pendingSequence).toBe(true);

    expect(round2.stops[1]!.id).toBe("stop_g2");
    expect(round2.stops[1]!.order).toBe(0);
    expect(round2.stops[1]!.pendingSequence).toBe(true);
  });

  describe("routeBuilderReducer · integridade de grupos gestuais", () => {
    it("preserva múltiplos grupos neutros e paradas sequenciadas sem descarte", () => {
      const state = initial();

      // Dois grupos neutros existentes: g1 e g2
      const withNeutrals = run(state, {
        type: "SET_NEUTRAL_GESTURE_GROUPS",
        groups: [
          {
            groupId: "g1",
            seedPointId: "a",
            pointIds: ["a", "b"],
            vehicleStop: { lat: -22.98005, lng: -43.2 },
            colorIndex: 0,
          },
          {
            groupId: "g2",
            seedPointId: "c",
            pointIds: ["c"],
            vehicleStop: { lat: -22.97955, lng: -43.2 },
            colorIndex: 1,
          },
        ],
      });

      // O trilho captura apenas g1 e um ponto avulso d
      const applied = run(withNeutrals, {
        type: "APPLY_GESTURE_STOPS",
        capturedGroups: [
          {
            groupId: "g1",
            pointIds: ["a", "b"],
            vehicleStop: { lat: -22.98005, lng: -43.2 },
          },
          {
            groupId: "point_d",
            pointIds: ["d"],
            vehicleStop: { lat: -22.981, lng: -43.2 },
          },
        ],
      });

      // 2 sequenciadas (P1: g1, P2: point_d) + 1 grupo neutro preservado (g2: order 0)
      expect(applied.stops).toHaveLength(3);

      expect(applied.stops[0]!.id).toBe("stop_g1");
      expect(applied.stops[0]!.order).toBe(1);
      expect(applied.stops[0]!.pendingSequence).toBeUndefined();

      expect(applied.stops[1]!.id).toBe("stop_point_d");
      expect(applied.stops[1]!.order).toBe(2);
      expect(applied.stops[1]!.pendingSequence).toBeUndefined();

      expect(applied.stops[2]!.id).toBe("stop_g2");
      expect(applied.stops[2]!.order).toBe(0);
      expect(applied.stops[2]!.pendingSequence).toBe(true);
    });
  });
});

describe("routeBuilderReducer · capture and uncapture", () => {
  it("captures neutral stop and uncaptures upon retraction", () => {
    const state = initial();

    const groups = [
      {
        groupId: "g1",
        seedPointId: "a",
        pointIds: ["a", "b"],
        vehicleStop: { lat: -22.98005, lng: -43.2 },
        radiusMeters: 40,
        colorIndex: 0,
      },
      {
        groupId: "g2",
        seedPointId: "c",
        pointIds: ["c"],
        vehicleStop: { lat: -22.97955, lng: -43.2 },
        radiusMeters: 30,
        colorIndex: 1,
      },
    ];

    const withNeutral = run(state, {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups,
    });

    expect(withNeutral.stops[0]!.order).toBe(0);
    expect(withNeutral.stops[0]!.pendingSequence).toBe(true);
    expect(withNeutral.stops[1]!.order).toBe(0);
    expect(withNeutral.stops[1]!.pendingSequence).toBe(true);

    // Captura g1 pelo trilho
    const captured1 = run(withNeutral, {
      type: "CAPTURE_GESTURE_STOP",
      stopId: "stop_g1",
    });

    expect(captured1.stops[0]!.id).toBe("stop_g1");
    expect(captured1.stops[0]!.order).toBe(1);
    expect(captured1.stops[0]!.pendingSequence).toBe(false);

    // g2 continua pendente com order 0
    expect(captured1.stops[1]!.id).toBe("stop_g2");
    expect(captured1.stops[1]!.order).toBe(0);
    expect(captured1.stops[1]!.pendingSequence).toBe(true);

    // Captura g2
    const captured2 = run(captured1, {
      type: "CAPTURE_GESTURE_STOP",
      stopId: "stop_g2",
    });

    expect(captured2.stops[0]!.order).toBe(1);
    expect(captured2.stops[0]!.pendingSequence).toBe(false);
    expect(captured2.stops[1]!.order).toBe(2);
    expect(captured2.stops[1]!.pendingSequence).toBe(false);

    // Retrai trilho desfazendo g2
    const retracted = run(captured2, {
      type: "UNCAPTURE_GESTURE_STOP",
      stopId: "stop_g2",
    });

    // g1 continua P1
    expect(retracted.stops[0]!.id).toBe("stop_g1");
    expect(retracted.stops[0]!.order).toBe(1);
    expect(retracted.stops[0]!.pendingSequence).toBe(false);

    // g2 voltou a ser neutro com order 0
    expect(retracted.stops[1]!.id).toBe("stop_g2");
    expect(retracted.stops[1]!.order).toBe(0);
    expect(retracted.stops[1]!.pendingSequence).toBe(true);

    // Teste de SYNC_GESTURE_CAPTURES: inverte ordem e sincroniza
    const synced = run(withNeutral, {
      type: "SYNC_GESTURE_CAPTURES",
      capturedGroupIds: ["stop_g2", "stop_g1"],
    });

    expect(synced.stops[0]!.id).toBe("stop_g2");
    expect(synced.stops[0]!.order).toBe(1);
    expect(synced.stops[0]!.pendingSequence).toBe(false);

    expect(synced.stops[1]!.id).toBe("stop_g1");
    expect(synced.stops[1]!.order).toBe(2);
    expect(synced.stops[1]!.pendingSequence).toBe(false);
  });
});

describe("routeBuilderReducer · estimates with neutral stops", () => {
  it("only counts sequenced stops for vehicle legs and origins", () => {
    const state = initial();

    const withNeutral = run(state, {
      type: "SET_NEUTRAL_GESTURE_GROUPS",
      groups: [
        {
          groupId: "g1",
          seedPointId: "a",
          pointIds: ["a", "b"],
          vehicleStop: { lat: -22.98005, lng: -43.2 },
          radiusMeters: 40,
        },
      ],
    });

    // Sem paradas sequenciadas, suggestionOrigin e previousAnchorOrigin recaem em startPoint (null)
    expect(suggestionOrigin(withNeutral)).toBeNull();
    expect(previousAnchorOrigin(withNeutral, null)).toBeNull();

    // isComplete deve ser false enquanto houver paradas pendentes
    expect(isComplete(withNeutral)).toBe(false);

    // Captura g1
    const captured = run(withNeutral, {
      type: "CAPTURE_GESTURE_STOP",
      stopId: "stop_g1",
    });

    // Agora g1 é a origem do veículo
    expect(suggestionOrigin(captured)).toEqual({ lat: -22.98005, lng: -43.2 });
  });
});

describe("park draft on the car", () => {
  it("detects the addresses inside the park radius and saves them", () => {
    const empty = run(initial(), {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_far",
      vehicleStop: { lat: 0, lng: 0 },
      anchorLabel: "Rua Vazia",
    });
    expect(empty.draft?.pointIds).toEqual([]);
    const refused = run(empty, { type: "COMMIT_STOP" });
    expect(refused.stops).toEqual([]);
    expect(refused.draft?.stopId).toBe("stop_park_far");

    const opened = run(initial(), {
      type: "OPEN_PARK_DRAFT",
      stopId: "stop_park_1",
      vehicleStop: { lat: a.lat, lng: a.lng },
      anchorLabel: "Rua Reta",
    });
    expect(opened.draft?.pointIds).toEqual(["a", "e", "b"]);
    expect(opened.draft?.seedPointId).toBe("a");
    expect(draftCandidateIds(opened)).toEqual([]);

    const wider = run(opened, { type: "SET_DRAFT_RADIUS", radiusMeters: 60 });
    expect(wider.draft?.pointIds).toContain("c");
    const narrower = run(wider, { type: "SET_DRAFT_RADIUS", radiusMeters: 30 });
    expect(narrower.draft?.pointIds).toEqual(["a", "e", "b"]);

    const label = formatParkAnchorLabel("Rua Visconde de Pirajá", { address: "Visconde de Pirajá, 623", meters: 40 });
    expect(label).toBe("Rua Visconde de Pirajá, a 40 m de Visconde de Pirajá, 623");
    const saved = run(opened, { type: "SET_DRAFT_ANCHOR_LABEL", label }, { type: "COMMIT_STOP" });
    expect(saved.draft).toBeNull();
    expect(saved.stops[0]).toMatchObject({ id: "stop_park_1", pointIds: ["a", "e", "b"], anchorLabel: label, order: 1 });
  });

  it("retracting the rail drops the captured stop and keeps the open park draft", () => {
    const parked = run(initial(), { type: "OPEN_PARK_DRAFT", stopId: "stop_park_1", vehicleStop: { lat: 0, lng: 0 }, anchorLabel: "Rua Reta" });
    const captured = run(parked, {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups: [{ groupId: "point_b", seedPointId: "b", pointIds: ["b"], vehicleStop: { lat: b.lat, lng: b.lng } }],
      preserveDraft: true,
    });
    expect(captured.draft?.stopId).toBe("stop_park_1");
    expect(captured.stops.map((stop) => stop.id)).toContain("stop_point_b");
    const retracted = run(captured, {
      type: "APPLY_GESTURE_STOPS",
      capturedGroups: [],
      releasedStopIds: ["stop_point_b"],
      railPath: [],
      preserveDraft: true,
    });
    expect(retracted.stops.map((stop) => stop.id)).not.toContain("stop_point_b");
    expect(retracted.draft?.stopId).toBe("stop_park_1");
    expect(retracted.gestureRailPath).toEqual([]);
  });
});
