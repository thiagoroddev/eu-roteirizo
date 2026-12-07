import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { MapPin } from "lucide-react";
import type L from "leaflet";

import { RouteMap } from "../components/RouteMap";
import { GestureRouteOverlay, type GestureSubMode } from "../components/map/GestureRouteOverlay";
import { MapToast } from "../components/map/MapToast";
import { Button } from "../components/ui/button";
import { MapModeToggle, MODE_QUERY_PARAM, MODE_QUERY_ROTEIRO, type MapMode } from "../components/map/MapModeToggle";
import { RoutingMethodOnboardingDialog } from "../components/shell/RoutingMethodOnboardingDialog";
import { MapPanel, PANEL_COLLAPSED_PX, type PanelSnap } from "../components/map/panel/MapPanel";
import { ORIGINAL_PANEL_SIZING, ROTEIRO_PANEL_SIZING } from "../components/map/panel/panelSizing";
import { PanelModeBar } from "../components/map/panel/PanelModeBar";
import { PanelSection } from "../components/map/panel/PanelSection";
import { PanelTitle } from "../components/map/panel/PanelTitle";
import { RoteiroPanelHeader } from "../components/map/panel/RoteiroPanelHeader";
import { RoteiroStartSection, type StartPhase } from "../components/map/panel/RoteiroStartSection";
import { RoteiroPointSection, type StopOption } from "../components/map/panel/RoteiroPointSection";
import { RoteiroDraftHeader, RoteiroDraftBody, RoteiroDraftPick } from "../components/map/panel/RoteiroDraftSection";
import { RoteiroStopSection } from "../components/map/panel/RoteiroStopSection";
import { RoteiroOverviewSection, StartRow, type OverviewStopView, type OverviewStartView } from "../components/map/panel/RoteiroOverviewSection";
import { SuggestedStopSection, type SuggestedStopView } from "../components/map/panel/SuggestedStopCard";
import type { PanelMetric } from "../components/map/panel/PanelTitle";
import { StopItemList } from "../components/map/panel/StopItemList";
import { StopItemRow, StopItemDetail } from "../components/map/panel/StopItem";
import { useTransientMessage } from "../hooks/useTransientMessage";
import { useManifestFromUrl } from "../hooks/useManifestFromUrl";
import { useRouteBuilder } from "../hooks/useRouteBuilder";
import { useDeliverySettings } from "../contexts/DeliverySettingsContext";
import { useRoadGraph } from "../hooks/useRoadGraph";
import type { RowData } from "../types";
import type { DeliveryPoint, LatLng, RoteiroSummary } from "../types/routing";
import type { ManifestMeta } from "../types/manifest";
import { groupRowsByStop } from "../utils/markers/stopGrouping";
import { collapseInteraction, focusInteraction, regroupInteraction, type InteractionState, type MarkerModel } from "../utils/markers/markerModels";
import { adjacentStopKey, buildPanelItems, panelMetrics, smallestStopKey, stopPlaceSummary, type PanelMetrics, type StopItemData } from "../utils/markers/panelModels";
import {
  computeRoteiroMarkerModels,
  pointToStopItemData,
  addressLineOf,
  mapsDirectionsUrl,
  packagesByTypeFromPoints,
  stopPlaceSummaryFromPoints,
  walkEstimateLabel,
  orderedStopPoints,
  formatVehicleStopAddress,
  formatParkAnchorLabel,
  type FormattedVehicleStopAddress,
  stopColor,
} from "../utils/markers/roteiroModels";
import { Footprints, X } from "lucide-react";
import { normalizeAddressImport } from "../utils/addressImport";
import { ADDRESS_IDENTITY_VERSION, type AddressRouteMigrationReport } from "../utils/routing/migrateAddressRoute";
import type { RouteBuilderState } from "../utils/routing/builder";
import type { PlannedRoute } from "../types/routing";
import { openAddressRoute } from "../services/addressRoute";
import { suggestionOrigin, draftCandidateIds, farChosenPointIds, isComplete, toPlannedRoute, FAR_POINT_RADIUS_FACTOR, FAR_POINT_MIN_METERS } from "../utils/routing/builder";
import { saveRoteiro, deleteRoteiro, saveRoteiroSummary } from "../services/routeStorage";
import { createRouteExportPayload, downloadRouteJson, withActiveDeliverySettings } from "../services/routeExport";
import { routeProgress, nextStopSuggestion, suggestedNextSeed } from "../utils/routing/overview";
import { stopWalkEstimate, plannedRouteTotals, stopLegs } from "../utils/routing/estimates";
import { adjacentStopId, assignedPointIds, pointsWithinRadius } from "../utils/routing/selectors";
import { indexPointsById, nearestStopTo } from "../utils/routing/selectors";
import { suggestVehicleStop, defaultVehicleStop } from "../utils/routing/vehicleStop";
import { streetNameOf } from "../utils/routing/streets";
import { nearestWayName } from "../utils/routing/match";
import { nearestFirstOrder } from "../utils/routing/walkOrder";
import { pedestrianGraph } from "../utils/routing/pedestrian";
import { suggestionPath } from "../utils/routing/suggestion";
import { vehicleRouteLegs, footCircuitPath } from "../utils/routing/routePath";
import { haversine } from "../utils/routing/geo";
import { isWithinRioBounds } from "../utils/coordinates";
import { formatMeters } from "../utils/formatters";
import { UI_LABELS } from "../constants/uiLabels";
import { MAP_CONFIG, FOCUS_MAX_ZOOM, ADDRESS_MAX_ZOOM } from "../constants";

/** The panel's views (rev. 07/07 — TASK-RF-023.7; "overview" = RF-006.8's
    study panel: the idle roteiro's default body and "Ver detalhes" anywhere). */
type PanelView = "selected" | "list" | "overview";

/** Where the panel is, per mode (RF-006.4.18): height, view and card state. */
interface ModePanelUi {
  snap: PanelSnap;
  view: PanelView;
  cardExpanded: boolean;
}

const INITIAL_PANEL_UI: ModePanelUi = { snap: "collapsed", view: "selected", cardExpanded: false };

/** Auto-save debounce (RF-008): long enough to coalesce a burst of edits,
    short enough that closing the tab right after a change rarely loses it. */
const AUTOSAVE_DEBOUNCE_MS = 800;

const TYPE_LABELS = UI_LABELS.ROUTE_MAP.ADDRESS_SHEET.TYPE_LABELS;

/** Chips of package counts PER inferred type, omitting absent types (rev.
    07/07) — shared by the Original summary and the roteiro's stop summaries
    (RF-006.4.3: "exatamente a mesma coisa que no modo Original"). */
const typedPackageChips = (packagesByType: PanelMetrics["packagesByType"]): PanelMetric[] => [
  ...(packagesByType.residential > 0 ? [{ label: UI_LABELS.MAP_PANEL.METRIC_TYPED_PACKAGES(TYPE_LABELS.RESIDENTIAL, packagesByType.residential), kind: "residential" as const }] : []),
  ...(packagesByType.commercial > 0 ? [{ label: UI_LABELS.MAP_PANEL.METRIC_TYPED_PACKAGES(TYPE_LABELS.COMMERCIAL, packagesByType.commercial), kind: "commercial" as const }] : []),
  ...(packagesByType.indefinite > 0 ? [{ label: UI_LABELS.MAP_PANEL.METRIC_TYPED_PACKAGES(TYPE_LABELS.INDEFINITE, packagesByType.indefinite), kind: "indefinite" as const }] : []),
];

/**
 * MapPage - the map focus screen (TASK-RF-022.5 + RF-023 + RF-006.2, fluxo §11).
 * Reached via `/mapa?romaneio={id}&rota={name}` ("Ver Original") or with
 * `&modo=roteiro` appended (the Sumário's "Criar Roteiro").
 *
 * This outer component only loads the manifest and gates on loading/error/URL;
 * the actual screen state lives in MapScreen, keyed by manifest+route so the
 * route builder initializes over the REAL rows (never the loading-state []).
 */
function MapPage() {
  const { manifestId, routeName, routes, loading, error, manifestMeta, currentRows } = useManifestFromUrl();

  if (!manifestId || !routeName) return <Navigate to="/rotas" replace />;

  return (
    <div className="relative h-[calc(100vh-3.5rem)]">
      {loading && (
        <div className="flex h-full items-center justify-center gap-2 text-primary">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden />
          <span className="text-sm">{UI_LABELS.FILE_UPLOADER.LOADING}</span>
        </div>
      )}

      {error && <div className="m-4 rounded-md border border-destructive bg-destructive/10 p-3 text-center font-semibold text-destructive">{error}</div>}

      {!loading && !error && routes && <MapScreen key={`${manifestId}:${routeName}`} rows={currentRows} manifestId={manifestId} routeName={routeName} manifestMeta={manifestMeta} />}
    </div>
  );
}

const renderVehicleStreetNode = (addr: FormattedVehicleStopAddress, prefix?: string) => {
  const p = prefix ? `${prefix} - ` : "";
  if (!addr.distLabel) {
    return `${p}${addr.streetLine}`;
  }
  return (
    <span className="flex items-center gap-1">
      <span>
        {p}
        {addr.baseStreetLine}
      </span>
      <span className="inline-flex items-center gap-0.5 text-xs font-normal text-muted-foreground">
        <span>({addr.distanceMeters}m</span>
        <Footprints className="inline h-3 w-3 align-middle" aria-hidden />
        <span>)</span>
      </span>
    </span>
  );
};

/**
 * MapScreen - the loaded map screen; owns ALL the screen state (interaction,
 * panel, mode, builder). Two modes over the same structure (ADR-009):
 *
 * - **Original** (default): since TASK-RF-023.2 this screen OWNS the interaction
 *   state (lifted from RouteMap) so the map and the persistent MapPanel share one
 *   source of truth: `interaction` mirrors the markers; `panelStopKey` is the
 *   panel's memory — never cleared, so the panel is never empty. The panel has
 *   TWO VIEWS (rev. 07/07): selected (default) × full list.
 *
 * - **Meu roteiro** (TASK-RF-006.2): DERIVED from the `?modo=roteiro` query param
 *   (the URL is the source of truth — deep links and refresh keep the mode; the
 *   toggle writes it with `replace`). The builder state (useRouteBuilder) lives
 *   here — instantiated unconditionally so a draft survives toggling modes — and
 *   feeds RouteMap with external models (faded free points) and the panel with
 *   the remaining-work HUD. Falls back to Original when nothing is plottable.
 * */
/**
 * The route this screen persists or exports. Its points are canonical addresses, so it is marked with
 * the address identity version: the builder state does not carry it, and an unmarked save would be
 * migrated (and announced) again on every reopening (TASK-BG-054, device smoke of 06/10/26).
 */
const canonicalPlannedRoute = (state: RouteBuilderState): PlannedRoute => ({ ...toPlannedRoute(state), addressIdentityVersion: ADDRESS_IDENTITY_VERSION });

/** A dismissible notice over the map (TASK-BG-054). Tokens only; `role="status"` announces it politely. */
const AddressNotice = ({ title, detail, onDismiss }: { title: string; detail?: string; onDismiss: () => void }) => (
  <div role="status" className="flex items-start gap-2 rounded-lg border border-border bg-card/95 px-4 py-2 text-sm text-card-foreground shadow-lg backdrop-blur-sm">
    <div className="min-w-0 flex-1">
      <p className="font-medium">{title}</p>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </div>
    <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" aria-label={UI_LABELS.ADDRESS_IDENTITY.DISMISS} onClick={onDismiss}>
      <X aria-hidden className="h-4 w-4" />
    </Button>
  </div>
);

function MapScreen({ rows, manifestId, routeName, manifestMeta }: { rows: RowData[]; manifestId: string; routeName: string; manifestMeta?: ManifestMeta | null }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Lifted interaction state (TASK-RF-023.2): map + panel, one source of truth.
  const [interaction, setInteraction] = useState<InteractionState>(collapseInteraction());
  /** The panel's "last stop" memory — never cleared (nunca "nenhuma selecionada"). */
  const [panelStopKey, setPanelStopKey] = useState<string | null>(null);
  /** Bumped so the list view re-scrolls to the selected item when it opens. */
  const [scrollSignal, setScrollSignal] = useState(0);

  // ------- Meu roteiro domain (ADR-009: DeliveryPoint/RouteStop, never StopGroup) -------
  /** One point per canonical ADDRESS (TASK-BG-054, épico BG-049): street + number, pinned where most
      of its own packages are. Rows without a usable coordinate become `pending`, never dropped silently. */
  const imported = useMemo(() => normalizeAddressImport(rows), [rows]);
  const points = imported.points;
  const unlocatedPackages = useMemo(() => imported.pending.reduce((sum, address) => sum + address.occurrences.length, 0), [imported]);
  const { state: builderState, dispatch } = useRouteBuilder(points);
  /** GLOBAL delivery times (RF-007.2 — the ⚙️) overlaid on the route's config;
      walking/vehicle speeds stay the config's code defaults. All delivery-time
      estimates read `estimateConfig`, not `builderState.config`. */
  const { settings: deliverySettings, updateSettings } = useDeliverySettings();
  const estimateConfig = useMemo(() => ({ ...builderState.config, ...deliverySettings }), [builderState.config, deliverySettings]);
  const roteiroAvailable = points.length > 0;
  const modeParam = searchParams.get(MODE_QUERY_PARAM);
  const mode: MapMode = modeParam === MODE_QUERY_ROTEIRO && roteiroAvailable ? "roteiro" : "original";
  /** Construction progress (RF-006.8): the concise header's %/bar and the
      overview's stat cards — the old "Faltando" HUD flipped to done/total. */
  const progress = routeProgress(builderState);
  const pointsById = useMemo(() => indexPointsById(points), [points]);

  // ------- Roteiro persistence (TASK-RF-008): hydrate on mount + auto-save -------
  /**
   * Auto-save only starts AFTER the load resolves (found or not): the very
   * first render holds an empty builder, and letting the save effect see it
   * before hydration would DELETE the stored roteiro it was about to load.
   */
  const [persistReady, setPersistReady] = useState(false);
  /** What the address identity migration changed when this roteiro was opened (shown until dismissed). */
  const [migrationReport, setMigrationReport] = useState<AddressRouteMigrationReport | null>(null);
  /** The saved roteiro could not be converted: nothing hydrated, auto-save stays OFF (TASK-BG-054). */
  const [openFailed, setOpenFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const [unlocatedDismissed, setUnlocatedDismissed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    // Legacy roteiros are migrated and saved (with a recovery copy) BEFORE hydrating: the builder never
    // sees ids of the old per-coordinate points (TASK-BG-054, ADR-011).
    void openAddressRoute(manifestId, routeName, imported).then((opened) => {
      if (cancelled) return;
      if (opened.status === "error") {
        // No HYDRATE and no persistReady: saving the empty builder would overwrite or delete the roteiro.
        if (import.meta.env.DEV) console.warn(`addressRoute: abertura falhou — ${opened.reason}`);
        setOpenFailed(true);
        return;
      }
      // Regardless of the current mode — entering by the Original and toggling
      // later must find the roteiro too (item 4 do feedback 08/07).
      if (opened.status === "ready") {
        dispatch({ type: "HYDRATE", route: opened.route });
        if (opened.migrated) setMigrationReport(opened.report);
      }
      setPersistReady(true);
    });
    return () => {
      cancelled = true;
    };
    // Screen-scoped: MapScreen is keyed by manifest:rota and mounts with its rows loaded, so this runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `imported` derives from those rows; reopening on a new rows identity would migrate the same roteiro again
  }, [manifestId, routeName, dispatch]);

  /** RF-33: saving is free — every meaningful change persists, debounced.
      PAUSED while an edit draft is open: REOPEN_STOP moves the stop out of
      `stops`, so a mid-edit snapshot would save the roteiro WITHOUT the stop
      being edited; the pre-edit snapshot stays until Save/Cancel closes it.
      An emptied builder deletes the record, so the chip/button turn off too. */
  useEffect(() => {
    if (!persistReady || builderState.draft !== null) return;
    const meaningful = builderState.startPoint !== null || builderState.stops.length > 0 || builderState.ignoredPointIds.length > 0;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (meaningful) {
        void saveRoteiro(manifestId, routeName, canonicalPlannedRoute(builderState)).then((result) => {
          if (!cancelled) setSaveFailed(result.status === "error");
          if (result.status === "error" && import.meta.env.DEV) console.warn(`routeStorage: auto-save falhou — ${result.reason}`);
        });
      } else {
        void deleteRoteiro(manifestId, routeName);
      }
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [persistReady, builderState, manifestId, routeName, saveAttempt]);

  /**
   * Panel UI kept PER MODE (RF-006.4.18). Each mode looks at a different thing —
   * the Original at a stop of the manifest, Meu roteiro at a stop being built —
   * so sharing one snap/view/card made a toggle destroy the other side's place.
   * Toggling now only swaps which bucket is read; nothing is reset.
   */
  const [panelUi, setPanelUi] = useState<Record<MapMode, ModePanelUi>>(() => ({ original: { ...INITIAL_PANEL_UI }, roteiro: { ...INITIAL_PANEL_UI } }));
  const { snap: panelSnap, view: panelView, cardExpanded } = panelUi[mode];
  /** Writes land in the ACTIVE mode's bucket; the other one keeps its place. */
  const updatePanelUi = useCallback(
    (patch: Partial<ModePanelUi> | ((current: ModePanelUi) => Partial<ModePanelUi>)) =>
      setPanelUi((previous) => {
        const current = previous[mode];
        return { ...previous, [mode]: { ...current, ...(typeof patch === "function" ? patch(current) : patch) } };
      }),
    [mode]
  );
  const setPanelSnap = useCallback(
    (next: PanelSnap | ((current: PanelSnap) => PanelSnap)) => updatePanelUi((current) => ({ snap: typeof next === "function" ? next(current.snap) : next })),
    [updatePanelUi]
  );
  const setPanelView = useCallback((view: PanelView) => updatePanelUi({ view }), [updatePanelUi]);
  const setCardExpanded = useCallback((expanded: boolean) => updatePanelUi({ cardExpanded: expanded }), [updatePanelUi]);

  // ------- Orphan/stop selection + stop draft (TASK-RF-006.4/.4.2, telas 8–9) -------
  /** The tapped free point (tela 8) — ephemeral UI, never in the reducer. */
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  /** The tapped committed stop (RF-006.4.2) — ephemeral UI too. */
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  /** The firmed stop shown UNGROUPED on the map (RF-006.4.8): double-tap the
      square or "Ver lista completa" sets it; regrouping clears it. */
  const [expandedRoteiroStopId, setExpandedRoteiroStopId] = useState<string | null>(null);
  /** The selected member of the expanded stop (RF-006.4.16) — tapping a member
      picks it; null = the anchor (1st). Cleared with the expansion. */
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  /** Brief feedback for group creation, walking reorder and editing guidance. */
  const [mapNotice, showMapNotice] = useTransientMessage();
  /** Zoom the edit (draft) opens at (RF-006.18 smoke): captured from the stop's
      view on "Editar parada", so entering the edit doesn't jump the zoom. */
  const [draftEntryMaxZoom, setDraftEntryMaxZoom] = useState<number>(FOCUS_MAX_ZOOM);
  /** The START selected by tapping its map marker (RF-006.11): the panel shows
      "parada 0" + the redefine action. Cleared by any other selection. */
  const [startSelected, setStartSelected] = useState(false);
  /** The grouping radius of the "Parada sugerida" preview — adjustable BEFORE
      creating (RF-006.4.6). Ephemeral; resets to the default per selected orphan. */
  const [previewRadiusMeters, setPreviewRadiusMeters] = useState(builderState.config.autoRadiusMeters);
  /** The address awaiting "Partir deste endereço" (RF-21). Lives up here with the
      other selections because it IS one — it feeds the markers and the focus. */
  const [pendingPointId, setPendingPointId] = useState<string | null>(null);
  /** The free point tapped DURING the edit draft (RF-006.4.23) — tapping only
      selects; the panel's "Adicionar a esta parada" is what edits (Q2 of .4.9
      preserved). Kept after adding on purpose: clearing would drop the focus
      to null and refit the whole route mid-draft (the old RF-006.4 zoom bug). */
  const [draftSelectedPointId, setDraftSelectedPointId] = useState<string | null>(null);

  /**
   * The address the user is looking at: awaiting start confirmation, or a freely
   * selected orphan. Both wear the SAME chrome (solid ring + glow + raise) and
   * get the same max-zoom focus — one selected address, one visual language
   * (RF-006.4.21). Without this the point awaiting confirmation was drawn as any
   * other free point, indistinguishable among its neighbours.
   */
  const selectedAddressId = pendingPointId ?? selectedPointId;
  const draft = builderState.draft;
  const editingStop = draft ? builderState.stops.find((stop) => stop.id === draft.stopId) : undefined;
  const draftIsGroup = !!editingStop && (editingStop.pendingSequence === true || editingStop.order === 0);
  const hasNeutralGroups = builderState.stops.some((stop) => stop.pendingSequence || stop.order === 0);
  const farIds = farChosenPointIds(builderState);
  const selectedPoint = selectedPointId !== null ? (pointsById.get(selectedPointId) ?? null) : null;
  const draftSelectedPoint = draft && draftSelectedPointId !== null ? (pointsById.get(draftSelectedPointId) ?? null) : null;
  /** Already a member? The "add" section hides itself (it happens right after
      "Adicionar", which keeps the selection for focus stability). */
  const draftSelectedIsMember = draftSelectedPoint !== null && (draft?.pointIds.includes(draftSelectedPoint.id) ?? false);
  /** Defensive: a dissolved/reopened stop drops the selection to the next context. */
  const selectedStop = selectedStopId !== null ? (builderState.stops.find((s) => s.id === selectedStopId) ?? null) : null;
  /** The selected member, guarded to the selected stop (RF-006.4.16 — a stale id
      from another stop is ignored; null falls back to the anchor). */
  const effectiveSelectedMemberId = selectedStop && selectedMemberId !== null && selectedStop.pointIds.includes(selectedMemberId) ? selectedMemberId : null;

  /** Radius PREVIEW (U6): selecting an orphan already shows the circle and its
      candidates BEFORE creating — pure derivation, the reducer stays untouched. */
  const previewCandidateIds = useMemo(() => {
    if (draft || !selectedPoint) return [];
    const assigned = assignedPointIds(builderState.stops);
    return pointsWithinRadius(selectedPoint, points, previewRadiusMeters)
      .filter((p) => p.id !== selectedPoint.id && !assigned.has(p.id))
      .map((p) => p.id);
  }, [draft, selectedPoint, points, builderState.stops, previewRadiusMeters]);

  const candidateIds = draft ? draftCandidateIds(builderState) : previewCandidateIds;

  const roteiroModels = useMemo(
    () =>
      computeRoteiroMarkerModels(points, builderState.stops, {
        draft,
        candidateIds,
        selectedPointId: selectedAddressId,
        selectedStopId,
        expandedStopId: expandedRoteiroStopId,
        selectedMemberId: effectiveSelectedMemberId,
        draftSelectedPointId,
        ignoredPointIds: builderState.ignoredPointIds,
      }),
    // candidateIds is derived fresh each render; its CONTENT tracks draft/points.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [points, builderState.stops, draft, selectedAddressId, selectedStopId, expandedRoteiroStopId, effectiveSelectedMemberId, draftSelectedPointId, builderState.ignoredPointIds, candidateIds.join("|")]
  );

  // Road graph — lazy on the roteiro enter (ADR-009 decision B); everything
  // below works with graph === null (straight-line fallbacks).
  const { graph, status: graphLoadStatus, error: graphError, retry: retryGraph } = useRoadGraph(points, mode === "roteiro", builderState.startPoint);
  const pedGraph = useMemo(() => (graph ? pedestrianGraph(graph) : null), [graph]);

  // ------- Start-definition flow (RF-21) — ephemeral UI state, never in the reducer -------
  // (`pendingPointId` lives with the other selections above — it drives markers/focus.)
  const [armedMapTap, setArmedMapTap] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [startNotice, setStartNotice] = useState<string | null>(null);
  const [redefining, setRedefining] = useState(false);
  const routingMethod = deliverySettings.routingMethod ?? "classic";
  const gestureModeActive = mode === "roteiro" && routingMethod === "gestures";
  const [gestureSubMode, setGestureSubMode] = useState<GestureSubMode>("pan");
  const [mapInstance, setMapInstance] = useState<L.Map | null>(null);
  // While a stop is open the lasso selects addresses for it. Closing the edit
  // returns the next loop to grouping. The current radius also takes neutral
  // groups that sit inside it: they are not stops yet.
  useEffect(() => {
    if (!draft) {
      if (gestureSubMode === "pick") setGestureSubMode("pan");
      return;
    }
    if (gestureSubMode === "lasso") setGestureSubMode("pick");
    dispatch({ type: "SET_DRAFT_RADIUS", radiusMeters: draft.radiusMeters });
  }, [draft, gestureSubMode]);

  const resetStartUi = useCallback(() => {
    setArmedMapTap(false);
    setPendingPointId(null);
    setGpsBusy(false);
    setStartNotice(null);
    setRedefining(false);
  }, []);

  const hasStart = builderState.startPoint !== null;
  const pendingPoint = pendingPointId !== null ? (pointsById.get(pendingPointId) ?? null) : null;
  const startPhase: StartPhase = gpsBusy ? "locating" : pendingPointId !== null ? "confirm-point" : armedMapTap ? "arming" : !hasStart || redefining ? "no-start" : "has-start";

  const defineStart = useCallback(
    (position: LatLng) => {
      dispatch({ type: "SET_START", position });
      resetStartUi();
    },
    [dispatch, resetStartUi]
  );

  /** GPS is the primary path (fluxo §10.5/RN-20 — never paid geocoding). */
  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setStartNotice(UI_LABELS.ROUTING.GPS_UNAVAILABLE);
      return;
    }
    setGpsBusy(true);
    setStartNotice(null);
    setArmedMapTap(false);
    setPendingPointId(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsBusy(false);
        const { latitude, longitude } = position.coords;
        if (!isWithinRioBounds(latitude, longitude)) {
          setStartNotice(UI_LABELS.ROUTING.GPS_OUT_OF_BOUNDS);
          return;
        }
        defineStart({ lat: latitude, lng: longitude });
      },
      (gpsError) => {
        setGpsBusy(false);
        setStartNotice(gpsError.code === 1 ? UI_LABELS.ROUTING.GPS_DENIED : gpsError.code === 3 ? UI_LABELS.ROUTING.GPS_TIMEOUT : UI_LABELS.ROUTING.GPS_UNAVAILABLE);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 }
    );
  };

  /** Armed map tap → the tapped coordinate becomes the start (decision 08/07);
      otherwise an empty-map tap deselects EVERYTHING: the whole route frames
      and the panel shows the idle state (header + suggested-stop card).
      ⚠️ Supersedes the .4.10/.4.16 "regroup keeping the focus" (decision 12/07,
      RF-006.11: "mapa vazio → cabeçalho + card da sugestão"). */
  const handleMapTap = (latlng: LatLng) => {
    if (armedMapTap) {
      defineStart(latlng);
      return;
    }
    setExpandedRoteiroStopId(null);
    setSelectedMemberId(null);
    setSelectedPointId(null);
    setSelectedStopId(null);
    setStartSelected(false);
    setPanelView("selected");
  };

  /** Tap on the START marker (RF-006.11): selects it — the panel shows "parada
      0" with the redefine action; the focus closes on the start point. */
  const handleStartTap = () => {
    setStartSelected(true);
    setSelectedPointId(null);
    setSelectedStopId(null);
    setExpandedRoteiroStopId(null);
    setSelectedMemberId(null);
    setCardExpanded(false);
    setPanelView("selected");
  };

  /** "Apagar início" (RF-006.14): drops the start entirely — its car marker
      disappears and the panel returns to the definition flow (GPS / map tap).
      This is what the old single "Redefinir" implied but never did (it kept the
      car and only re-armed, reading as a bug — smoke 15/07). */
  const handleDeleteStart = () => {
    dispatch({ type: "CLEAR_START" });
    setStartSelected(false);
    resetStartUi();
    setPanelView("selected");
    setPanelSnap("collapsed");
  };
  /** "Mudar posição do início" (RF-006.14): the SAME event as "Tocar no mapa" —
      arms the tap directly; the current start (and its marker) stays until a
      new tap lands. `redefining` also lets a tapped delivery point become the
      new start ("partir deste endereço"), exactly like the fresh flow. */
  const handleRepositionStart = () => {
    setStartSelected(false);
    setRedefining(true);
    setArmedMapTap(true);
    setPendingPointId(null);
    setStartNotice(null);
    setPanelView("selected");
    setPanelSnap("collapsed");
  };

  /** Double-tap a firmed stop → ungroup it on the MAP ONLY, focused (RF-006.4.11):
      the panel STAYS on the summary (the full list would hide the map — they are
      distinct events). Regroup by tapping the empty map. */
  const handleExpandRoteiroStop = (stopId: string) => {
    setSelectedStopId(stopId);
    setSelectedPointId(null);
    setExpandedRoteiroStopId(stopId);
    setSelectedMemberId(null); // a fresh expand starts on the anchor (RF-006.4.16)
    setStartSelected(false);
  };
  const handleModelExpand = (model: MarkerModel) => {
    if (model.kind !== "stop" || draft) return; // only firmed squares expand
    handleExpandRoteiroStop(model.key);
  };

  /** "Ver lista completa" (roteiro): open the panel's full list — a DISTINCT
      event from the map ungroup; the list hides the map (RF-006.4.11). */
  const handleShowRoteiroList = () => {
    setPanelView("list");
    setPanelSnap("full");
    setScrollSignal((count) => count + 1);
  };
  /** "Esconder lista" (roteiro): back to the summary and REGROUP the map. Lands
      on the collapsed-fit snap (RF-006.4.15) — it shows the whole summary, no
      cut and no empty gap. */
  const handleHideRoteiroList = () => {
    setExpandedRoteiroStopId(null);
    setPanelView("selected");
    setPanelSnap("collapsed");
  };

  /** "Ver detalhes" (RF-006.8): opens the overview body from ANY roteiro
      context — the mirror of "Ver lista completa" (full snap, scroll to top). */
  const handleShowOverview = () => {
    setPanelView("overview");
    setPanelSnap("full");
    setScrollSignal((count) => count + 1);
  };
  /** "Esconder detalhes": back to the context's own body at the collapsed fit. */
  const handleHideOverview = () => {
    setPanelView("selected");
    setPanelSnap("collapsed");
  };

  /** Overview "Ver no mapa" (RF-006.8): select the stop and drop the panel back
      to the summary at the collapsed fit — the user asked to SEE the map. */
  const handleShowRoteiroStopOnMap = (stopId: string) => {
    setSelectedStopId(stopId);
    setSelectedPointId(null);
    setExpandedRoteiroStopId(null);
    setSelectedMemberId(null);
    setStartSelected(false);
    setCardExpanded(false);
    setPanelView("selected");
    setPanelSnap("collapsed");
  };

  /** Header StopStepper ‹ › (TASK-RF-044, RF-58): the neighbouring firmed stop,
      circular (the roteiro is viewed, not executed — execution won't wrap), shown
      exactly as "Ver no mapa" shows it. One stop → arrows disabled; none → hidden. */
  const handleStepRoteiroStop = (direction: 1 | -1) => {
    const nextId = adjacentStopId(builderState.stops, selectedStopId, direction);
    if (nextId !== null) handleShowRoteiroStopOnMap(nextId);
  };
  const roteiroStepper = builderState.stops.length > 0 ? { onPrevStop: () => handleStepRoteiroStop(-1), onNextStop: () => handleStepRoteiroStop(1), stepDisabled: builderState.stops.length < 2 } : {};

  /** Suggestion card's map icon (RF-006.11): selects the SEED on the map — the
      tela 8 preview (radius, incorporation) opens exactly as a manual tap would. */
  const handleShowSuggestedOnMap = () => {
    if (!overviewSuggestion) return;
    setSelectedPointId(overviewSuggestion.seed.id);
    setSelectedStopId(null);
    setExpandedRoteiroStopId(null);
    setSelectedMemberId(null);
    setStartSelected(false);
    setPreviewRadiusMeters(builderState.config.autoRadiusMeters);
    setCardExpanded(false);
    setPanelView("selected");
    setPanelSnap("collapsed");
  };

  const handleToggleIgnorePoint = useCallback(
    (pointId: string) => {
      if (builderState.ignoredPointIds.includes(pointId)) {
        dispatch({ type: "UNIGNORE_POINT", pointId });
      } else {
        dispatch({ type: "IGNORE_POINT", pointId });
      }
    },
    [builderState.ignoredPointIds, dispatch]
  );

  const handleFocusIgnoredPointOnMap = useCallback(
    (pointId: string) => {
      setSelectedPointId(pointId);
      setSelectedStopId(null);
      setExpandedRoteiroStopId(null);
      setSelectedMemberId(null);
      setStartSelected(false);
      setCardExpanded(false);
      setPanelView("selected");
      setPanelSnap("collapsed");
    },
    [setCardExpanded, setPanelSnap, setPanelView]
  );

  /** Tap on a marker, by context (RF-006.4): during a draft it toggles the
      point in/out (spec §4 p.4 — map taps choose candidates); without a start
      (or redefining) it asks for confirmation ("partir deste endereço"); with a
      start it SELECTS the orphan (tela 8) and re-points the suggestion (§6 —
      "comparar destinos é só tocar"). Committed-stop squares are inert until
      the edit slice (.6). */
  const handleModelTap = (model: MarkerModel) => {
    if (model.kind === "stop") {
      // Committed stop tapped (RF-006.4.2): single tap FOCUSES it, grouped —
      // regrouping any other expanded stop (double-tap expands, RF-006.4.8).
      // During an edit the map is inert to taps (membership = radius + list, RF-006.4.9).
      if (draft) return;
      setSelectedStopId(model.key);
      setSelectedPointId(null);
      setExpandedRoteiroStopId(null);
      setSelectedMemberId(null); // a focused (grouped) stop shows the anchor (RF-006.4.16)
      setStartSelected(false);
      setCardExpanded(false);
      setPanelView("selected"); // a fresh stop opens on its summary, not the list
      // No auto-raise: the collapsed snap now FITS the summary (RF-006.4.12).
      return;
    }
    // An address of the EXPANDED stop is a MEMBER: tapping it SELECTS it (RF-006.4.16)
    // — highlighted on the map, shown in the panel — never re-points/toggles.
    const expandedStop = expandedRoteiroStopId !== null ? builderState.stops.find((s) => s.id === expandedRoteiroStopId) : null;
    if (expandedStop && expandedStop.pointIds.includes(model.key)) {
      setSelectedMemberId(model.key);
      setStartSelected(false);
      setCardExpanded(false);
      return;
    }
    // During an EDIT the map never toggles membership (Q2 09/07 — RF-006.4.9).
    // But tapping a FREE point now SELECTS it (RF-006.4.23): the panel offers
    // "Adicionar a esta parada" — the tap looks, the button edits. Members of
    // the draft stay inert (removal is the list's −). ⚠️ This early return also
    // shields the creation branch below (SET_NEXT_SUGGESTION must never fire
    // while drafting).
    if (draft) {
      // Tap SELECTS the point (RF-006.19): a FREE one to "Adicionar a esta
      // parada", a MEMBER to see it + "Tornar âncora"/"Remover". Membership is
      // still never TOGGLED by the tap (RF-006.4.9) — the tap looks, the buttons
      // edit; members used to be inert here, which read as "the map is dead".
      setDraftSelectedPointId(model.key);
      return;
    }
    if (!hasStart || redefining) {
      setPendingPointId(model.key);
      setArmedMapTap(false);
      setStartNotice(null);
      return;
    }
    setSelectedPointId(model.key);
    setSelectedStopId(null);
    setExpandedRoteiroStopId(null);
    setStartSelected(false);
    setPreviewRadiusMeters(builderState.config.autoRadiusMeters); // each orphan starts at the default radius
    setCardExpanded(false);
    setPanelView("selected"); // a map tap means "looking at the map" — leave the overview (RF-006.8)
    // No auto-raise: the collapsed snap now FITS the summary (RF-006.4.12).
    dispatch({ type: "SET_NEXT_SUGGESTION", pointId: model.key });
  };

  /** "Criar parada" now COMMITS on the spot (RF-006.4.6): the seed + the preview
      radius members become a firmed stop directly (no draft), and the panel
      focuses that grouped stop. Radius was tuned in the preview; further edits
      go through "Editar parada" (REOPEN). Reverses §8 (candidates by choice). */
  const handleCreateStop = (targetOrder?: number) => {
    if (!selectedPoint || !suggestedAnchor) return;
    const stopId = `stop_${selectedPoint.id}`;
    if (gestureModeActive) {
      dispatch({
        type: "SET_NEUTRAL_GESTURE_GROUPS",
        groups: [{ groupId: stopId, seedPointId: selectedPoint.id, pointIds: [selectedPoint.id, ...previewCandidateIds], vehicleStop: suggestedAnchor, radiusMeters: previewRadiusMeters }],
      });
      showMapNotice(UI_LABELS.GESTURE_ROUTING.GROUP_CREATED);
    } else {
      dispatch({
        type: "CREATE_STOP",
        seedPointId: selectedPoint.id,
        memberIds: previewCandidateIds,
        // The DEFAULT anchor (RF-006.6) — exactly what the preview showed.
        vehicleStop: suggestedAnchor,
        radiusMeters: previewRadiusMeters,
        targetOrder,
      });
    }
    setSelectedPointId(null);
    setSelectedStopId(stopId); // focus the freshly firmed, grouped stop
    setExpandedRoteiroStopId(null);
    setStartSelected(false);
    setCardExpanded(false);
    setPanelView("selected");
    // No auto-raise: the collapsed snap now FITS the summary (RF-006.4.12).
  };

  const handleParkHere = (position: LatLng) => {
    if (draft) {
      showMapNotice(UI_LABELS.GESTURE_ROUTING.FINISH_EDIT);
      return;
    }
    const way = nearestWayName(graph, position) ?? UI_LABELS.MAP_PANEL.VEHICLE_STOP_STREET_FALLBACK;
    dispatch({
      type: "OPEN_PARK_DRAFT",
      stopId: `stop_park_${Math.round(position.lat * 1e6)}_${Math.round(position.lng * 1e6)}`,
      vehicleStop: position,
      anchorLabel: way,
    });
    setSelectedPointId(null);
    setSelectedStopId(null);
    setExpandedRoteiroStopId(null);
    setStartSelected(false);
    setCardExpanded(false);
    setGestureSubMode("pan");
    setPanelView("selected");
    setPanelSnap("half");
  };

  /** Committed-stop actions (RF-006.4.2 — fluxo §9; REOPEN/DISSOLVE were ready). */
  const handleEditStop = () => {
    if (!selectedStop) return;
    // Open the edit at the SAME zoom the stop was showing (RF-006.18 smoke): a
    // tapped address / ungrouped stop is close, a grouped one wider — otherwise
    // the draft always refit to FOCUS_MAX and jumped the zoom on entry.
    setDraftEntryMaxZoom(effectiveSelectedMemberId ? ADDRESS_MAX_ZOOM : expandedRoteiroStopId === selectedStop.id ? MAP_CONFIG.ZOOM.MAX : FOCUS_MAX_ZOOM);
    dispatch({ type: "REOPEN_STOP", stopId: selectedStop.id });
    setSelectedStopId(null);
    setExpandedRoteiroStopId(null);
    setDraftSelectedPointId(null); // a fresh edit starts with nothing picked (RF-006.4.23)
    setCardExpanded(false);
    setPanelView("selected");
  };
  const handleDissolveStop = () => {
    if (!selectedStop) return;
    const remainingStops = builderState.stops.filter((s) => s.id !== selectedStop.id);
    dispatch({ type: "DISSOLVE_STOP", stopId: selectedStop.id });
    setExpandedRoteiroStopId(null);
    setCardExpanded(false);
    if (remainingStops.length > 0) {
      const nextLastStop = remainingStops[remainingStops.length - 1];
      setSelectedStopId(nextLastStop.id);
      setPanelView("selected");
    } else {
      setSelectedStopId(null);
      setPanelView("selected");
    }
  };

  const handleResetRoute = () => {
    dispatch({ type: "CLEAR_STOPS" });
    setSelectedStopId(null);
    setExpandedRoteiroStopId(null);
    setSelectedPointId(null);
    setDraftSelectedPointId(null);
    setCardExpanded(false);
    setPanelView("selected");
  };

  /** Tela 8: join an existing stop (fluxo §9; ADD re-sweeps that stop's order). */
  const handleIncorporate = (stopId: string) => {
    if (!selectedPoint) return;
    dispatch({ type: "ADD_POINT_TO_STOP", stopId, pointId: selectedPoint.id });
    setSelectedPointId(null);
  };

  /** Leaving the edit SELECTS the stop back (RF-006.4.24): the panel returns to
      its summary and the focus stays on its frame — dropping to "nothing
      selected" would refit the whole route, a zoom jump on the way out. Same
      continuity handleCreateStop already gives a freshly firmed stop. */
  const handleSaveStop = () => {
    const stopId = draft?.stopId ?? null;
    dispatch({ type: "COMMIT_STOP" });
    setDraftSelectedPointId(null); // the draft is gone; so is its pick (RF-006.4.23)
    if (stopId !== null) setSelectedStopId(stopId);
  };
  const handleCancelDraft = () => {
    const stopId = draft?.stopId ?? null;
    dispatch({ type: "CANCEL_DRAFT" });
    setDraftSelectedPointId(null);
    if (stopId !== null) setSelectedStopId(stopId);
  };
  /** "Adicionar a esta parada" (RF-006.4.23): the ONLY map-originated way into a
      draft — same TOGGLE the list's ± uses (re-sweeps the walk order, anchor
      intact; RN-17 warns by itself if far). The selection is kept: the point is
      now a member, the section hides, and the focus stays put (no mid-draft
      refit to the whole route). */
  const handleAddSelectedToDraft = () => {
    if (!draftSelectedPoint || draftSelectedIsMember) return;
    dispatch({ type: "TOGGLE_DRAFT_POINT", pointId: draftSelectedPoint.id });
  };

  /**
   * ADR-009 decision C: while the draft's anchor is still the DEFAULT one, keep
   * it ON the default — re-projected as soon as the graph arrives (a stop
   * created offline holds a raw coordinate until then), and re-seeded when the
   * membership changes (the default IS "the member nearest to where the vehicle
   * comes from", so it moves with the members — RF-006.6). A user-moved anchor
   * is never touched (`vehicleStopIsDefault` false), and the equality guard
   * keeps this from dispatching when the anchor already sits where it belongs.
   *
   * ⚠️ No longer inert (RF-006.6): REOPEN_STOP now CARRIES the stop's flag
   * instead of forcing `false`, so reopening a default-anchored stop lands here.
   */
  const draftAnchorIsDefault = draft?.vehicleStopIsDefault ?? false;
  const draftPointsSignature = draft?.pointIds.join("|") ?? "";
  useEffect(() => {
    if (!graph || !draftAnchorIsDefault || !draft) return;
    const members = draft.pointIds.map((id) => pointsById.get(id)).filter((p): p is DeliveryPoint => p !== undefined);
    const seed = members.find((m) => m.id === draft.seedPointId) ?? members[0];
    if (!seed) return;
    const projected = defaultVehicleStop(graph, seed, streetNameOf(seed.address));
    if (projected.lat === draft.vehicleStop.lat && projected.lng === draft.vehicleStop.lng) return;
    dispatch({ type: "RESET_VEHICLE_STOP", suggestedVehicleStop: projected });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires on graph arrival / membership change; the default flag + the equality guard above stop it from looping
  }, [graph, draftAnchorIsDefault, draftPointsSignature, pointsById, dispatch]);

  /**
   * O mesmo, para as paradas JÁ FIRMADAS (TASK-BG-016): quando o grafo chega,
   * toda parada ainda no padrão é reancorada pela regra atual (TASK-BG-022: via
   * nomeada em frente ao pino). Sem isto, um
   * roteiro salvo (ou importado de um export antigo) ficaria para sempre com a
   * âncora na via interna do condomínio, porque a regra do padrão mudou depois
   * de ele ter sido criado. Decisão do humano em 11/09: corrigir da raiz, já que
   * o projeto ainda está em teste com um usuário só.
   *
   * Parada movida à mão não é tocada (o reducer garante), o auto-save persiste a
   * correção, e o REPROJECT devolve o mesmo estado quando nada muda — então isto
   * não fica gravando a cada carga de grafo.
   */
  const stopsSignature = builderState.stops.map((s) => s.id).join("|");
  useEffect(() => {
    if (!graph || builderState.draft || builderState.stops.length === 0) return;
    const positions: Record<string, LatLng> = {};
    for (const stop of builderState.stops) {
      if (stop.vehicleStopIsDefault === false) continue;
      const seed = pointsById.get(stop.pointIds[0]);
      if (!seed) continue;
      positions[stop.id] = defaultVehicleStop(graph, seed, streetNameOf(seed.address));
    }
    if (Object.keys(positions).length > 0) dispatch({ type: "REPROJECT_DEFAULT_ANCHORS", positions });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- roda na chegada do grafo e quando o conjunto de paradas muda; o reducer devolve o MESMO estado sem mudança efetiva, então não há laço
  }, [graph, stopsSignature, pointsById, dispatch]);

  const handleConfirmPoint = () => {
    if (!pendingPoint) return;
    defineStart({ lat: pendingPoint.lat, lng: pendingPoint.lng });
  };

  const handleCancelStartAction = () => {
    setArmedMapTap(false);
    setPendingPointId(null);
    setStartNotice(null);
    setRedefining(false);
  };

  // ------- Suggestion line (RF-22): rank is straight-line (selector); the path
  // and the real walking distance are computed for the chosen target only. -----
  const origin = suggestionOrigin(builderState);
  /** The suggested next stop's seed — ranked over the DIRECTED graph so it
      respects one-way (RF-006.12); straight-line without a graph. Memoized: the
      rank runs an A* over the top-N candidates. Shared with the overview seed. */
  const suggestedId = useMemo(() => suggestedNextSeed(builderState, graph), [builderState, graph]);
  const suggestedPoint = suggestedId !== null ? (pointsById.get(suggestedId) ?? null) : null;
  // The suggestion PATH (dashed map line) follows the VEHICLE graph (directed,
  // respects one-way — RF-006.7/.12), matching the ranked target; its text label
  // left the panel with RF-006.11 (the SuggestedStopCard carries that now).
  const suggestion = useMemo(() => (origin && suggestedPoint ? suggestionPath(graph, origin, { lat: suggestedPoint.lat, lng: suggestedPoint.lng }) : null), [graph, origin, suggestedPoint]);

  /** The draft's SEED — the tapped address the radius circle is centered on. */
  const draftSeed = draft ? (pointsById.get(draft.seedPointId) ?? null) : null;
  /** The firmed stop shown UNGROUPED on the map (double-tapped): its car shows
      too (RF-006.16 — where the vehicle parks), but it doesn't drag. */
  const expandedStop = expandedRoteiroStopId !== null ? (builderState.stops.find((s) => s.id === expandedRoteiroStopId) ?? null) : null;

  // ------- Route traces (RF-006.7) -------
  /** Vehicle route: start → each anchor over the DIRECTED graph (respects one-
      way; straight fallback without a graph), as SEPARATE legs so a street driven
      twice reads darker on the map (RF-043). Drawn whenever a stop is firmed;
      the legs' distance is reused for the overview's real vehicle km. */
  const vehicleLegs = useMemo(() => {
    const anchors = builderState.stops.map((s) => s.vehicleStop);
    return anchors.length > 0 ? vehicleRouteLegs(graph, builderState.startPoint, anchors) : null;
  }, [graph, builderState.startPoint, builderState.stops]);
  const vehicleRouteMeters = vehicleLegs?.reduce((sum, leg) => sum + leg.distanceMeters, 0);
  /** Foot circuit (dashed loop) of the stop in FOCUS: the DRAFT while building/
      editing (follows the chosen points live), else the selected/expanded firmed
      stop — over the PEDESTRIAN graph (ignores one-way). */
  const footCircuit = useMemo(() => {
    if (draft) {
      const ordered = draft.pointIds.map((id) => pointsById.get(id)).filter((p): p is DeliveryPoint => p !== undefined);
      return ordered.length > 0 ? footCircuitPath(pedGraph, draft.vehicleStop, ordered) : null;
    }
    const stop = selectedStop ?? expandedStop;
    if (!stop) return null;
    const ordered = orderedStopPoints(stop, pointsById);
    return ordered.length > 0 ? footCircuitPath(pedGraph, stop.vehicleStop, ordered) : null;
  }, [draft, selectedStop, expandedStop, pedGraph, pointsById]);
  /** The leg that LEAVES the firmed stop in focus, towards the next one (RF-043):
      highlighted so "how do I get to the next stop" reads first. None in a draft
      (the foot circuit follows the edit) nor on the last stop (no leg leaves it). */
  const vehicleRouteHighlight = useMemo(() => {
    const stop = draft ? null : (selectedStop ?? expandedStop);
    if (gestureModeActive || !stop || !vehicleLegs) return null;
    const stopIndex = builderState.stops.findIndex((s) => s.id === stop.id);
    return vehicleLegs.find((leg) => leg.fromStopIndex === stopIndex)?.path ?? null;
  }, [draft, selectedStop, expandedStop, vehicleLegs, builderState.stops, gestureModeActive]);

  const roteiroOverlay = useMemo(
    () => ({
      start: builderState.startPoint,
      suggestionPath: suggestion?.path ?? null,
      // Route traces (RF-006.7): vehicle backbone + the focused stop's foot loop;
      // the suggestion is faded while a draft is open, stronger once firmed (§6).
      // When a gesture rail path was drawn by the user, render that exact trajectory.
      vehicleRoute:
        builderState.gestureRailPath && builderState.gestureRailPath.length > 0 && graph
          ? [
              builderState.gestureRailPath.flatMap((seg, idx) => {
                const cFrom = idx === 0 && builderState.startPoint ? builderState.startPoint : graph.coords.get(seg.from);
                const cTo = graph.coords.get(seg.to);
                if (!cFrom || !cTo) return [];
                return idx === 0 ? [cFrom, cTo] : [cTo];
              }),
            ]
          : gestureModeActive
            ? null
            : (vehicleLegs?.map((leg) => leg.path) ?? null),
      vehicleRouteHighlight,
      footCircuit: footCircuit?.path ?? null,
      suggestionFaded: draft !== null,
      // The radius circle also PREVIEWS on the selected orphan, before creating (U6).
      radiusCircle:
        draft?.parked
          ? { center: draft.vehicleStop, meters: draft.radiusMeters }
          : draft && draftSeed
            ? { center: { lat: draftSeed.lat, lng: draftSeed.lng }, meters: draft.radiusMeters }
            : selectedPoint
              ? { center: { lat: selectedPoint.lat, lng: selectedPoint.lng }, meters: previewRadiusMeters }
              : null,
      // A stop parked on the street keeps the gesture car (it turns black). The
      // map must not draw a second vehicle marker, and that anchor does not move.
      // Address-born drafts still show the draggable car (RF-006.16).
      // In Meu roteiro the car shows only while editing. Selecting a saved stop
      // does not. Classic mode still shows it when the stop is ungrouped.
      anchor: draft?.parked ? null : (draft?.vehicleStop ?? (gestureModeActive ? null : (expandedStop?.vehicleStop ?? null))),
      anchorDraggable: !draft?.parked && (draft !== null || (!gestureModeActive && expandedStop !== null)),
    }),
    [
      builderState.startPoint,
      builderState.gestureRailPath,
      graph,
      previewRadiusMeters,
      suggestion,
      draft,
      draftSeed,
      selectedPoint,
      expandedStop,
      selectedStop,
      vehicleLegs,
      vehicleRouteHighlight,
      footCircuit,
      gestureModeActive,
    ]
  );

  /** Anchor drag (RF-006.5): street-project the dropped point (map matching
      lives OUTSIDE the reducer — nearestEdge via suggestVehicleStop; raw point
      without a graph) and move the anchor. In draft moves draft anchor; in gesture pan
      mode reopens and repositions the selected stop's anchor. */
  const handleAnchorDragEnd = (latlng: LatLng) => {
    const targetStop = draft ?? selectedStop ?? expandedStop;
    if (!targetStop) return;
    const position = suggestVehicleStop(graph, latlng);
    if (draft) {
      const members = draft.pointIds.map((id) => pointsById.get(id)).filter((p): p is DeliveryPoint => p !== undefined);
      const reordered = nearestFirstOrder(position, members, draft.reversed);
      dispatch({ type: "MOVE_VEHICLE_STOP", position });
      if (draft.pointIds.length === reordered.length && draft.pointIds.some((id, i) => id !== reordered[i])) {
        showMapNotice(UI_LABELS.MAP_PANEL.REORDERED_NOTICE);
      }
    } else if (selectedStop) {
      dispatch({ type: "REOPEN_STOP", stopId: selectedStop.id });
      dispatch({ type: "MOVE_VEHICLE_STOP", position });
    }
  };
  /** The vehicle anchor icon on the map selects the 1st delivery point (RF-53 / TASK-RF-038). */
  const handleAnchorTap = () => {
    if (selectedStop) {
      setSelectedMemberId(selectedStop.pointIds[0] ?? null);
    }
  };

  // ------- Anchor/sense gestures INSIDE the edit (draft — RF-006.6) -------
  /** Same DEFAULT rule as the firmed stop's reset, over the draft's members. */
  const handleResetDraftAnchor = () => {
    if (!draft) return;
    const members = draft.pointIds.map((id) => pointsById.get(id)).filter((p): p is DeliveryPoint => p !== undefined);
    const seed = members.find((m) => m.id === draft.seedPointId) ?? members[0];
    if (!seed) return;
    dispatch({ type: "RESET_VEHICLE_STOP", suggestedVehicleStop: defaultVehicleStop(graph, seed, streetNameOf(seed.address)) });
  };
  const handleReverseDraftOrder = () => dispatch({ type: "REVERSE_DRAFT_ORDER" });
  const handleMakeDraftAnchor = (pointId: string) => dispatch({ type: "MAKE_POINT_ANCHOR", pointId });

  // ------- Roteiro panel context (RF-006.4/.4.2) -------
  const roteiroContext: "drafting" | "stop-selected" | "point-selected" | "start-flow" = draft
    ? "drafting"
    : selectedStop
      ? "stop-selected"
      : selectedPoint && hasStart && !redefining
        ? "point-selected"
        : "start-flow";

  /** Tela 8 targets: every committed stop, nearest first pre-selected; `far` = RN-17 hint. */
  const stopOptions: StopOption[] = selectedPoint
    ? builderState.stops.map((stop) => ({
        id: stop.id,
        label:
          stop.pendingSequence || stop.order === 0
            ? `Grupo neutro (${stop.pointIds.length} ${stop.pointIds.length === 1 ? "endereço" : "endereços"})`
            : UI_LABELS.MAP_PANEL.ROTEIRO_POINT.STOP_OPTION(stop.order, stop.pointIds.length),
        far: haversine(selectedPoint, stop.vehicleStop) > Math.max(FAR_POINT_RADIUS_FACTOR * stop.radiusMeters, FAR_POINT_MIN_METERS),
      }))
    : [];
  const defaultStopId = selectedPoint ? (nearestStopTo(selectedPoint, builderState.stops)?.id ?? null) : null;

  /** Draft body/header data (tela 9). The lists render through the Original's
      full-list structure (RF-006.4.3), so points are adapted to StopItemData —
      members with their walking ordinal, candidates plain. */
  const chosenPoints = draft ? draft.pointIds.map((id) => pointsById.get(id)).filter((p): p is NonNullable<typeof p> => p !== undefined) : [];
  const candidatePoints = candidateIds.map((id) => pointsById.get(id)).filter((p): p is NonNullable<typeof p> => p !== undefined);
  /** Walking legs between the draft's ordered members (RF-006.10). */
  const chosenLegs = stopLegs(chosenPoints, pedGraph);
  const chosenItems = chosenPoints.map((point, index) => pointToStopItemData(point, { ordinal: index + 1, leg: chosenLegs[index] }));
  const candidateItems = candidatePoints.map((point) => pointToStopItemData(point));
  /** The VEHICLE-ANCHOR row (RF-006.9): the vehicle is a point on the STREET, so
      its row shows the street of ITS OWN coordinate (from the loaded graph, no
      geocoding) and a "Como chegar" link to that coordinate — NOT the 1st
      delivery's address/pin, which was wrong once the anchor is moved. Packages/
      marker still come from the delivery it parks by (the 1st — RF-006.18); only
      the address line + maps link reflect the anchor. Neutral label when the
      street has no name / the graph isn't loaded (the link still works). */
  const buildAnchorItem = (basePoint: DeliveryPoint, anchorCoord: LatLng): StopItemData => ({
    ...pointToStopItemData(basePoint),
    complement: UI_LABELS.ROUTE_MAP.ADDRESS_SHEET.NO_COMPLEMENT,
    addressLine: draft?.parked && draft.anchorLabel ? draft.anchorLabel : (nearestWayName(graph, anchorCoord) ?? UI_LABELS.MAP_PANEL.VEHICLE_STOP_STREET_FALLBACK),
    mapsUrl: mapsDirectionsUrl(anchorCoord),
  });
  /** The draft's ANCHOR row (RF-006.6) — the circuit's start AND end. */
  const draftAnchorItem = draft && chosenPoints[0] ? buildAnchorItem(chosenPoints[0], draft.vehicleStop) : null;
  const draftPackages = chosenPoints.reduce((sum, p) => sum + p.packageCount, 0);
  /** "~min · m a pé" of the draft's walking circuit: by the streets once the graph loads, the same as the totals (TASK-BG-050). */
  const draftEstimate = draft && chosenPoints.length > 0 ? stopWalkEstimate(draft.vehicleStop, chosenPoints, estimateConfig, pedGraph) : null;
  useEffect(() => {
    if (!draft?.parked) return;
    const way = nearestWayName(graph, draft.vehicleStop) ?? UI_LABELS.MAP_PANEL.VEHICLE_STOP_STREET_FALLBACK;
    let nearest: { address: string; meters: number } | null = null;
    for (const id of draft.pointIds) {
      const point = pointsById.get(id);
      if (!point) continue;
      const meters = Math.round(haversine(draft.vehicleStop, point));
      if (!nearest || meters < nearest.meters) nearest = { address: point.address, meters };
    }
    const label = formatParkAnchorLabel(way, nearest);
    if (label !== draft.anchorLabel) dispatch({ type: "SET_DRAFT_ANCHOR_LABEL", label });
  }, [draft, graph, pointsById]);

  const draftMetrics: PanelMetric[] = [
    { label: UI_LABELS.MAP_PANEL.METRIC_ADDRESSES(chosenPoints.length) },
    { label: UI_LABELS.MAP_PANEL.METRIC_PACKAGES(draftPackages) },
    ...(draftEstimate ? [{ label: walkEstimateLabel(draftEstimate) }] : []),
  ];

  /** Tela 8: the point through the Original panel's vocabulary (one visual language). */
  const selectedPointItem = selectedPoint ? pointToStopItemData(selectedPoint) : null;

  /** Selected committed stop (RF-006.4.2): Original-structure summary data —
      typed package chips, exactly like the Original (RF-006.4.3), plus the
      walking-estimate chip. */
  const stopPoints = selectedStop ? orderedStopPoints(selectedStop, pointsById) : [];

  /** The member of an expanded stop the user tapped (RF-006.4.16) — an ADDRESS,
      even though a stop is selected around it. */
  const selectedMemberPoint = effectiveSelectedMemberId !== null ? (pointsById.get(effectiveSelectedMemberId) ?? null) : null;

  /**
   * What the roteiro map frames, and how close (RF-006.4.20/.4.21).
   *
   * Precedence by what is SELECTED, not by which state holds it: a single
   * ADDRESS always wins — the one awaiting start confirmation, a free one, or a
   * member of an expanded stop. A stop only frames when no address is chosen.
   *
   * ⚠️ `maxZoom` is a CEILING, not a target: `fitBounds` picks the zoom that
   * makes the bounds fit and then clamps it. A single point has zero-sized
   * bounds, so it always lands on the ceiling (`ADDRESS_MAX_ZOOM` — one level
   * below the max: the full max was too tight on a phone, smoke 10/07). Several
   * addresses fit at whatever their spread allows — raising the ceiling for an
   * expanded stop lets it go as close as its members permit, no closer.
   */
  /**
   * The frame of the stop being EDITED, frozen at entry (RF-006.4.24). Entering
   * the edit used to drop the focus to null → whole-route refit ("zoom fica
   * distante"). This keeps the stop framed at the SAME zoom as selecting it —
   * and since REOPEN copies the stop's pointIds, the coords (and therefore the
   * focus signature) are identical, so entering the edit doesn't even refit.
   * FROZEN on purpose: re-deriving from the live membership would refit on
   * every ± toggle (the old mid-draft zoom-jump bug, RF-006.4).
   */
  const draftFrame = useMemo(
    () => (draft ? draft.pointIds.map((id) => pointsById.get(id)).filter((p): p is DeliveryPoint => p !== undefined) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- frozen per draft (keyed by stopId), never by membership
    [draft?.stopId, pointsById]
  );

  // The draft-time pick joins the chain (RF-006.4.23): kept after "Adicionar",
  // so the focus never drops to null (→ whole-route refit) mid-draft. The
  // selected START (RF-006.11) is one more single-point selection up front.
  const focusAddress = (startSelected ? builderState.startPoint : null) ?? pendingPoint ?? selectedPoint ?? selectedMemberPoint ?? draftSelectedPoint;
  const roteiroFocus: { bounds: LatLng[]; maxZoom: number } | null = focusAddress
    ? { bounds: [{ lat: focusAddress.lat, lng: focusAddress.lng }], maxZoom: ADDRESS_MAX_ZOOM }
    : draft && draftFrame && draftFrame.length > 0
      ? { bounds: draftFrame.map((p) => ({ lat: p.lat, lng: p.lng })), maxZoom: draftEntryMaxZoom }
      : selectedStop && stopPoints.length > 0
        ? { bounds: stopPoints.map((p) => ({ lat: p.lat, lng: p.lng })), maxZoom: expandedRoteiroStopId === selectedStop.id ? MAP_CONFIG.ZOOM.MAX : FOCUS_MAX_ZOOM }
        : null;

  const stopEstimate = selectedStop && stopPoints.length > 0 ? stopWalkEstimate(selectedStop.vehicleStop, stopPoints, estimateConfig, pedGraph) : null;
  const stopPlace = stopPlaceSummaryFromPoints(stopPoints);
  const selectedStopAddress = selectedStop ? formatVehicleStopAddress(selectedStop, pointsById, graph) : null;
  const stopTitle = selectedStopAddress ? renderVehicleStreetNode(selectedStopAddress) : undefined;
  const stopSubtitle = selectedStopAddress?.placeLine || undefined;
  const selectedStopColor = selectedStop ? stopColor(selectedStop, pointsById) : undefined;
  const stopMetrics: PanelMetric[] = [
    { label: UI_LABELS.MAP_PANEL.METRIC_ADDRESSES(stopPoints.length) },
    ...typedPackageChips(packagesByTypeFromPoints(stopPoints)),
    ...(stopEstimate ? [{ label: walkEstimateLabel(stopEstimate) }] : []),
  ];
  const vehicleDeliveryPoint = stopPoints[0] ?? null;
  /** The stop's full address list ("Ver parada" — RF-006.4.7), ordinals in visit
      order, each with its walking leg from the previous (RF-006.10). */
  const stopListLegs = stopLegs(stopPoints, pedGraph);
  const stopListItems = stopPoints.map((point, index) => pointToStopItemData(point, { ordinal: index + 1, leg: stopListLegs[index] }));
  /** "Endereço selecionado" of a firmed stop (RF-006.18, revised RF-53 / TASK-RF-038):
      The card only renders when ungrouped/expanded; the 1st delivery point is selected
      by default without vehicle stop badge. */
  const selectedMemberIndex = effectiveSelectedMemberId ? stopPoints.findIndex((p) => p.id === effectiveSelectedMemberId) : -1;
  const stopSelectedKind: "member" | "coincident" | "vehicle" = selectedMemberIndex <= 0 ? "member" : "member";
  const stopSelectedItem =
    selectedMemberIndex >= 0 ? pointToStopItemData(stopPoints[selectedMemberIndex], { ordinal: selectedMemberIndex + 1 }) : stopPoints[0] ? pointToStopItemData(stopPoints[0], { ordinal: 1 }) : null;

  // ------- Suggested-stop preview (3ª seção do painel — RF-006.4.3/.4.4) -------
  /** How the stop WOULD look if created now: the summary aggregates the seed
      AND the radius candidates (what the circle shows — rev. 08/07 .4.4), in
      the default walking sweep around the suggested anchor (the reducer's own
      rule). Creating still seeds only the selected point — candidates enter by
      choice (§8, decision 26/06). */
  const suggestedOrder = builderState.stops.length + 1;
  /** The would-be members: the tapped seed + whatever the radius circle shows. */
  const previewMembers = useMemo(
    () => (selectedPoint ? [selectedPoint, ...previewCandidateIds.map((id) => pointsById.get(id)).filter((p): p is DeliveryPoint => p !== undefined)] : []),
    [selectedPoint, previewCandidateIds, pointsById]
  );
  /** The anchor this stop is BORN with (RF-52): the address chosen by the user
      (selectedPoint) — projected onto the street in front of it. */
  const suggestedAnchor = useMemo(() => {
    return selectedPoint ? defaultVehicleStop(graph, selectedPoint, streetNameOf(selectedPoint.address)) : null;
  }, [graph, selectedPoint]);
  const suggestedPoints = useMemo(() => {
    if (!suggestedAnchor || previewMembers.length === 0) return [];
    const byId = indexPointsById(previewMembers);
    return nearestFirstOrder(suggestedAnchor, previewMembers, false, selectedPoint?.id)
      .map((id) => byId.get(id))
      .filter((p): p is DeliveryPoint => p !== undefined);
  }, [suggestedAnchor, previewMembers, selectedPoint]);
  const suggestedEstimate = suggestedAnchor && suggestedPoints.length > 0 ? stopWalkEstimate(suggestedAnchor, suggestedPoints, estimateConfig, pedGraph) : null;
  const suggestedPlace = stopPlaceSummaryFromPoints(suggestedPoints);
  const suggestedMetrics: PanelMetric[] = selectedPoint
    ? [
        { label: UI_LABELS.MAP_PANEL.METRIC_ADDRESSES(suggestedPoints.length) },
        ...typedPackageChips(packagesByTypeFromPoints(suggestedPoints)),
        ...(suggestedEstimate ? [{ label: walkEstimateLabel(suggestedEstimate) }] : []),
      ]
    : [];
  /** VEHICLE leg: last committed stop (or the start) → the suggested anchor.
      The raw graph is directed, so one-way streets are respected; without it
      the straight-line fallback is labeled "(linha reta)". Shown beside the
      section label with the car icon as the qualifier (rev. 08/07 4ª rodada). */
  const lastStop = builderState.stops.length > 0 ? builderState.stops[builderState.stops.length - 1] : null;
  const vehicleOrigin = lastStop?.vehicleStop ?? builderState.startPoint;
  const vehicleLeg = useMemo(() => (vehicleOrigin && suggestedAnchor ? suggestionPath(graph, vehicleOrigin, suggestedAnchor) : null), [graph, vehicleOrigin, suggestedAnchor]);
  const vehicleDistanceLabel = vehicleLeg
    ? `${UI_LABELS.MAP_PANEL.ROTEIRO_POINT.DISTANCE_TO_HERE(formatMeters(vehicleLeg.distanceMeters))}${vehicleLeg.viaStreets ? "" : ` ${UI_LABELS.MAP_PANEL.ROTEIRO_START.SUGGESTION_STRAIGHT}`}`
    : null;

  // ------- Overview data (TASK-RF-006.8): the roteiro's study panel -------
  /** Committed stops through the panel's own vocabulary — PanelTitle + typed
      chips + walking estimate, with the address drill-down in visit order. */
  const overviewStops: OverviewStopView[] = useMemo(
    () =>
      builderState.stops.map((stop, stopIndex) => {
        const stopPts = orderedStopPoints(stop, pointsById);
        const estimate = stopPts.length > 0 ? stopWalkEstimate(stop.vehicleStop, stopPts, estimateConfig, pedGraph) : null;
        const legs = stopLegs(stopPts, pedGraph);
        const place = stopPlaceSummaryFromPoints(stopPts);
        const vehicleAddr = formatVehicleStopAddress(stop, pointsById, graph);
        const streetNode = renderVehicleStreetNode(vehicleAddr);
        // "P{N}" moved to the stop's node on the timeline rail (RF-045): the title keeps the street.
        const titleNode = (
          <span className="flex items-center gap-1.5 font-semibold truncate">
            <span className="truncate">{streetNode}</span>
          </span>
        );
        const leg = vehicleLegs?.find((l) => l.fromStopIndex === stopIndex);
        return {
          id: stop.id,
          order: stop.order,
          pendingSequence: stop.pendingSequence,
          color: stopColor(stop, pointsById),
          // The SAME legs the map draws (RF-043) — no extra A* (RF-045).
          outgoingLeg: leg ? { meters: leg.distanceMeters, viaStreets: leg.viaStreets } : null,
          titleOverride: titleNode,
          neighborhoods: place.neighborhoods,
          zipcodes: place.zipcodes,
          metrics: [
            { label: UI_LABELS.MAP_PANEL.METRIC_ADDRESSES(stopPts.length) },
            ...typedPackageChips(packagesByTypeFromPoints(stopPts)),
            ...(estimate ? [{ label: walkEstimateLabel(estimate) }] : []),
          ],
          items: stopPts.map((point, index) => pointToStopItemData(point, { ordinal: index + 1, leg: legs[index] })),
          /** The vehicle parks by the 1st (nearest-first) — its "Parada do
              veículo" badge in the drill-down, like the firmed-stop view (RF-006.18). */
          vehicleStopKey: stopPts[0]?.id ?? null,
        };
      }),
    [builderState.stops, estimateConfig, pointsById, pedGraph, graph, vehicleLegs]
  );

  /** The would-be NEXT stop (RF-006.8 — numbered in sequence, stops.length + 1):
      the reducer's suggested seed + default-radius candidates, the same preview
      shape tela 8 shows for a tapped orphan. Null before a start / when done. */
  const overviewSuggestion = useMemo(() => (mode === "roteiro" ? nextStopSuggestion(builderState, graph, suggestedId) : null), [mode, builderState, graph, suggestedId]);
  const overviewVehicleLeg = useMemo(() => (vehicleOrigin && overviewSuggestion ? suggestionPath(graph, vehicleOrigin, overviewSuggestion.anchor) : null), [graph, vehicleOrigin, overviewSuggestion]);
  /** The suggestion as its CARD view (RF-006.11): the SEED's street + number
      (no complement — decision 12/07), the summary chips and the vehicle leg. */
  const overviewSuggestionView: SuggestedStopView | null =
    !gestureModeActive && overviewSuggestion
      ? {
          addressLine: addressLineOf(overviewSuggestion.seed.address),
          metrics: [
            { label: UI_LABELS.MAP_PANEL.METRIC_ADDRESSES(overviewSuggestion.points.length) },
            ...typedPackageChips(packagesByTypeFromPoints(overviewSuggestion.points)),
            { label: walkEstimateLabel(stopWalkEstimate(overviewSuggestion.anchor, overviewSuggestion.points, estimateConfig, pedGraph)) },
          ],
          vehicleDistanceLabel: overviewVehicleLeg
            ? `${UI_LABELS.MAP_PANEL.ROTEIRO_POINT.DISTANCE_TO_HERE(formatMeters(overviewVehicleLeg.distanceMeters))}${overviewVehicleLeg.viaStreets ? "" : ` ${UI_LABELS.MAP_PANEL.ROTEIRO_START.SUGGESTION_STRAIGHT}`}`
            : null,
        }
      : null;

  /** Current sums for the "Detalhes" subsection (RF-006.11) — the SAME function
      the Sumário uses (RF-008), so the two screens can never disagree. Null
      before the first stop: there is nothing to sum yet. */
  const overviewTotals = useMemo(
    () =>
      mode === "roteiro" && builderState.stops.length > 0
        ? // Real street km (RF-006.7) only while "Ver detalhes" is open (the only
          // consumer) — the vehicle A* chain is reused from the drawn route, so
          // opening the panel costs one pass of the foot circuits, not two.
          // Override the route's delivery times with the GLOBAL preference (RF-007.2).
          plannedRouteTotals({ ...toPlannedRoute(builderState), config: estimateConfig }, points, panelView === "overview" ? { graph, pedGraph, vehicleMetersOverride: vehicleRouteMeters } : undefined)
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toPlannedRoute reads only stops/startPoint/config (routeId/createdAt are stable); narrowing off the whole builderState keeps draft edits from recomputing the graph totals.
    [mode, builderState.stops, builderState.startPoint, estimateConfig, points, panelView, graph, pedGraph, vehicleRouteMeters]
  );
  /** Whether the shown totals came from the street graph (RF-006.7) — drives the
      honest "Detalhes" caption (streets vs the straight-line fallback). */
  const overviewViaStreets = graph !== null;

  /** Persiste o resumo do roteiro quando "Ver detalhes" calcula os totais com a malha viária real (RF-61 / TASK-RF-047). */
  useEffect(() => {
    if (!manifestId || !routeName || mode !== "roteiro" || panelView !== "overview" || !overviewTotals || !overviewViaStreets) {
      return;
    }
    const summary: RoteiroSummary = {
      stops: overviewTotals.vehicleStops,
      vehicleMeters: Math.round(overviewTotals.distanceVehicleKm * 1000),
      walkMeters: Math.round(overviewTotals.distanceWalkKm * 1000),
      totalMinutes: Math.round(overviewTotals.timeTotalMin),
      progressRatio: progress.ratio,
      computedAt: new Date().toISOString(),
    };
    void saveRoteiroSummary(manifestId, routeName, summary);
  }, [manifestId, routeName, mode, panelView, overviewTotals, overviewViaStreets, progress.ratio]);

  /** Commercial-hours packages among the COMMITTED points — the overview's
      "Comercial" stat card (RF-006.20). Mirrors the typed chips' counting. */
  const overviewCommercialPackages = useMemo(() => {
    const assigned = assignedPointIds(builderState.stops);
    return packagesByTypeFromPoints(points.filter((p) => assigned.has(p.id))).commercial;
  }, [builderState.stops, points]);

  /** The start as an ADDRESS, when it is one ("Partir deste endereço" copies
      the point's coords verbatim — exact match is the honest detection). */
  const startAddressPoint = useMemo(() => {
    const start = builderState.startPoint;
    if (!start) return null;
    return points.find((p) => p.lat === start.lat && p.lng === start.lng) ?? null;
  }, [points, builderState.startPoint]);
  /** "Parada 0" (RF-006.11): the start row of the overview / start selection. */
  /** The start → P1 vehicle leg (fromStopIndex null), shown on the overview rail (RF-045). */
  const startLeg = vehicleLegs?.find((leg) => leg.fromStopIndex === null);
  const overviewStart: OverviewStartView | null = builderState.startPoint
    ? {
        addressLine: startAddressPoint ? addressLineOf(startAddressPoint.address) : UI_LABELS.MAP_PANEL.ROTEIRO_START.DEFINED,
        outgoingLeg: startLeg ? { meters: startLeg.distanceMeters, viaStreets: startLeg.viaStreets } : null,
      }
    : null;

  /** Endereços ignorados pelo usuário (aparecem em último lugar no overview). */
  const overviewIgnoredItems: StopItemData[] = useMemo(() => {
    return (builderState.ignoredPointIds ?? [])
      .map((id) => pointsById.get(id))
      .filter((p): p is DeliveryPoint => p !== undefined)
      .map((p) => pointToStopItemData(p));
  }, [builderState.ignoredPointIds, pointsById]);

  /** Overview CTA (RF-006.8): commits the SUGGESTED stop — the exact commit
      tela 8's "Criar parada" performs (seed + default-radius candidates,
      create-time snapped anchor), no tap required. The overview already shows
      what this creates, so the button does what it says. */
  const handleCreateSuggested = () => {
    if (!overviewSuggestion) return;
    const stopId = `stop_${overviewSuggestion.seed.id}`;
    dispatch({
      type: "CREATE_STOP",
      seedPointId: overviewSuggestion.seed.id,
      memberIds: overviewSuggestion.points.filter((p) => p.id !== overviewSuggestion.seed.id).map((p) => p.id),
      vehicleStop: overviewSuggestion.anchor,
      radiusMeters: builderState.config.autoRadiusMeters,
    });
    setSelectedPointId(null);
    setSelectedStopId(stopId); // focus the freshly firmed stop (same as handleCreateStop)
    setExpandedRoteiroStopId(null);
    setStartSelected(false);
    setCardExpanded(false);
    setPanelView("selected");
  };

  const handleExportRoute = useCallback(() => {
    const planned = withActiveDeliverySettings(canonicalPlannedRoute(builderState), deliverySettings);
    const meta = {
      configSource: "active-settings" as const,
      ...(manifestMeta ? { manifestFileName: manifestMeta.fileName, importedAt: manifestMeta.importedAt } : {}),
    };
    const payload = createRouteExportPayload(manifestId, routeName, planned, points, rows, undefined, meta);
    downloadRouteJson(payload, manifestMeta ? { fileName: manifestMeta.fileName, importedAt: manifestMeta.importedAt } : undefined);
  }, [manifestId, routeName, builderState, deliverySettings, points, rows, manifestMeta]);

  /** Roteiro state header (feedback 08/07: the panel always says the next step). */
  const roteiroComplete = isComplete(builderState);
  const roteiroModeLabel = roteiroComplete ? UI_LABELS.MAP_MODE.MY_ROTEIRO : UI_LABELS.MAP_PANEL.MODE_ROTEIRO_DRAFT;
  const roteiroStatusHint = roteiroComplete
    ? UI_LABELS.MAP_PANEL.ROTEIRO_STATE_COMPLETE
    : hasStart && !redefining
      ? gestureModeActive
        ? UI_LABELS.MAP_PANEL.ROTEIRO_STATE_GROUPING
        : UI_LABELS.MAP_PANEL.ROTEIRO_STATE_BUILDING
      : null;

  /** Tela 8 card tap: same sizing rule as the Original's selected-address card. */
  const handleRoteiroCardTap = () => {
    // The ACTIVE context decides which card the tap expands (RF-006.4.2).
    const activeItem = roteiroContext === "stop-selected" ? stopSelectedItem : selectedPointItem;
    if (!activeItem) return;
    if (cardExpanded) {
      setCardExpanded(false);
      return;
    }
    setCardExpanded(true);
    const target: PanelSnap = activeItem.packageCount > 2 ? "full" : "half";
    setPanelSnap((current) => (current === "full" ? "full" : target));
  };

  /** Discreet graph status for the header (ready/idle = silence). */
  const graphStatus =
    graphLoadStatus === "loading"
      ? { text: UI_LABELS.ROUTING.LOADING_STREETS }
      : graphLoadStatus === "error"
        ? { text: `${graphError ?? UI_LABELS.ROUTING.NETWORK_ERROR} ${UI_LABELS.ROUTING.APPROXIMATE_PATH}`, onRetry: retryGraph }
        : null;

  /** Shared transition: updates the markers and the panel's stop memory. The
      panel follows the FOCUSED or expanded stop (RF-006.4.10 — a single click
      now focuses without expanding, so the memory tracks selectedAddressKey's
      stop). A full collapse (both null) keeps the last stop — memory only moves. */
  const applyInteraction = useCallback((next: InteractionState) => {
    setInteraction(next);
    const stopKey = next.expandedStopKey ?? (next.selectedAddressKey !== null ? next.selectedAddressKey.split(":")[0] : null);
    if (stopKey !== null) setPanelStopKey(stopKey);
  }, []);

  /** MAP-originated transitions only (marker/empty-map clicks). Selecting on
      the map just updates the card's content — the panel NEVER changes snap or
      expands by itself (rev. 07/07: only taps INSIDE the panel do that). It
      only leaves the list view, since the user is now looking at the map. */
  const handleMapInteraction = useCallback(
    (next: InteractionState) => {
      applyInteraction(next);
      if (next.selectedAddressKey !== null) setPanelView("selected");
    },
    [applyInteraction, setPanelView]
  );

  /** Toggle handler: the URL carries the mode (replace — back leaves the map,
      it doesn't "un-toggle").

      Each mode KEEPS its place (RF-006.4.18): the Original's focused stop and
      the roteiro's selected stop/point/expansion all survive the round trip, and
      the panel reads a per-mode bucket. Only the transient start-flow UI (armed
      map tap, GPS spinner, pending confirmation) is dropped — leaving the mode
      is an implicit "cancel" of a gesture the user is halfway through. */
  const handleModeChange = (next: MapMode) => {
    if (next === mode) return;
    resetStartUi();
    setSearchParams(
      (params) => {
        const nextParams = new URLSearchParams(params);
        if (next === "roteiro") nextParams.set(MODE_QUERY_PARAM, MODE_QUERY_ROTEIRO);
        else nextParams.delete(MODE_QUERY_PARAM);
        return nextParams;
      },
      { replace: true }
    );
  };

  // Escape steps DOWN before leaving (design §5, rev. 07/07): list view →
  // selected view; taller snap → collapsed; collapsed → same destination as the
  // header back arrow. Selection is untouched — the panel never empties.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (panelView === "list" || panelView === "overview") {
        applyInteraction(regroupInteraction(interaction)); // Original: regroup, keep focus (RF-006.4.10)
        setPanelView("selected");
        setExpandedRoteiroStopId(null); // roteiro: regroup too (RF-006.4.8)
        setPanelSnap("half");
      } else if (panelSnap !== "collapsed") {
        setPanelSnap("collapsed");
      } else {
        navigate(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelView, panelSnap, navigate, interaction, applyInteraction, setPanelSnap, setPanelView]);

  const stops = useMemo(() => groupRowsByStop(rows), [rows]);

  // Initial selection = smallest numeric stop (decision 05/07). Derived — no
  // state until the user interacts; panel-only (the map doesn't focus it).
  const effectivePanelStopKey = panelStopKey ?? smallestStopKey(stops);

  const panelStop = effectivePanelStopKey !== null ? (stops[Number(effectivePanelStopKey)] ?? null) : null;
  const metrics = panelMetrics(panelStop);
  const place = stopPlaceSummary(panelStop);
  const panelItems = buildPanelItems(stops, effectivePanelStopKey);
  // Chips: address total + package counts PER TYPE, omitting absent types
  // (rev. 07/07 — a mall stop mixes residential and commercial packages).
  const metricChips = panelStop ? [{ label: UI_LABELS.MAP_PANEL.METRIC_ADDRESSES(metrics.addressCount) }, ...typedPackageChips(metrics.packagesByType)] : [];
  // Selected-address card: the SELECTED address, or the first by Sequence while
  // nothing is selected — the card is never empty.
  const selectedItem = panelItems.find((item) => item.addressKey === interaction.selectedAddressKey) ?? panelItems[0] ?? null;

  /** StopStepper: FOCUSES the target on the map, GROUPED (RF-006.4.10 — single
      click doesn't expand anymore), selecting its first address for the panel. */
  const handleStepStop = (direction: 1 | -1) => {
    const nextKey = adjacentStopKey(stops, effectivePanelStopKey, direction);
    if (nextKey === null) return;
    applyInteraction(focusInteraction(Number(nextKey), stops));
  };

  /** Selected-address card tap: toggles its detail in the panel itself; opening
      raises the panel ENOUGH for the package list (rev. 07/07: ≤2 packages fit
      the half snap; more → full) and mirrors the selection on the map. */
  const handleCardTap = () => {
    if (!selectedItem) return;
    if (cardExpanded) {
      setCardExpanded(false);
      return;
    }
    // Tapping the card shows its detail; it does NOT expand the map (RF-006.4.10)
    // — the map only ungroups via double-click / "Ver lista completa".
    applyInteraction({ expandedStopKey: interaction.expandedStopKey, selectedAddressKey: selectedItem.addressKey });
    setCardExpanded(true);
    const target: PanelSnap = selectedItem.packageCount > 2 ? "full" : "half";
    setPanelSnap((current) => (current === "full" ? "full" : target));
  };

  /** "Ver lista completa" (Original): opens the panel's full list — a DISTINCT
      event from the map ungroup (double-click); the list hides the map, so it
      does NOT expand the markers (RF-006.4.11). */
  const handleShowList = () => {
    setPanelView("list");
    setPanelSnap("full");
    setScrollSignal((count) => count + 1);
  };

  /** "Esconder lista": back to the selected view at half, REGROUPING the map
      while keeping the focus (RF-006.4.10/.4.11). */
  const handleHideList = () => {
    applyInteraction(regroupInteraction(interaction));
    setPanelView("selected");
    setPanelSnap("half");
  };

  /** "Ver no mapa" (list view): selects the address and returns to the selected
      view at half — map focused, card open (rev. 07/07). */
  const handleShowOnMap = (addressKey: string) => {
    applyInteraction({ expandedStopKey: effectivePanelStopKey, selectedAddressKey: addressKey });
    setCardExpanded(true);
    setPanelView("selected");
    setPanelSnap("half");
  };

  /** Drag settle: leaving the full snap while in the list/overview view returns
      to the selected view — both are useless below full (rev. 07/07; RF-006.8:
      "Escape/arrasto saem, como no list"). */
  const handleSnapChange = (next: PanelSnap) => {
    setPanelSnap(next);
    if (next !== "full" && (panelView === "list" || panelView === "overview")) {
      applyInteraction(regroupInteraction(interaction)); // Original: regroup on leaving the list (RF-006.4.10)
      setPanelView("selected");
      setExpandedRoteiroStopId(null); // roteiro: regroup too (RF-006.4.8)
    }
  };

  /** Original-mode panel header (TWO views — rev. 07/07). Sections render
      through PanelSection (RF-006.4.3), the shared chrome of BOTH modes. */
  const originalHeader = (
    <div className="pt-1">
      <PanelModeBar modeLabel={UI_LABELS.MAP_PANEL.MODE_VIEW} onPrevStop={() => handleStepStop(-1)} onNextStop={() => handleStepStop(1)} />

      {/* Section 1 — Resumo da parada. The list toggle lives BESIDE the
          section label (rev. 07/07) and never disappears: it flips to
          "Esconder lista" while the list view is open. */}
      <PanelSection
        label={UI_LABELS.MAP_PANEL.SECTION_STOP}
        divider={false}
        actions={
          <Button type="button" variant="outline" size="sm" data-vaul-no-drag onClick={panelView === "list" ? handleHideList : handleShowList}>
            {panelView === "list" ? UI_LABELS.MAP_PANEL.HIDE_FULL_LIST : UI_LABELS.MAP_PANEL.VIEW_FULL_LIST}
          </Button>
        }
      >
        <PanelTitle stopNumber={panelStop && panelStop.hasStop ? panelStop.stop : null} neighborhoods={place.neighborhoods} zipcodes={place.zipcodes} metrics={metricChips} />
      </PanelSection>

      {/* Section 2 — Endereço selecionado (selected view only: the list
          view IS the addresses; no duplication anywhere). */}
      {panelView === "selected" && selectedItem && (
        <PanelSection label={UI_LABELS.MAP_PANEL.SECTION_SELECTED}>
          <StopItemRow item={selectedItem} onTap={handleCardTap} highlighted={cardExpanded} expanded={cardExpanded} />
        </PanelSection>
      )}
    </div>
  );

  return (
    <>
      {/* Controlled map; fitBounds pads the bottom so the route never frames
          behind the collapsed panel. Escape/back are this screen's handlers.
          In the roteiro mode the models come from outside (ADR-009). */}
      <RouteMap
        rows={rows}
        interaction={interaction}
        onInteractionChange={handleMapInteraction}
        bottomObstructionPx={PANEL_COLLAPSED_PX}
        models={mode === "roteiro" ? roteiroModels : undefined}
        // Original: the panel's current stop square gets the ring/glow (RF-006.4.13).
        highlightedStopKey={mode === "original" ? effectivePanelStopKey : undefined}
        // WHAT to frame and HOW CLOSE, by selection context (RF-006.4.20).
        focusBounds={mode === "roteiro" && roteiroFocus ? roteiroFocus.bounds : undefined}
        focusMaxZoom={mode === "roteiro" && roteiroFocus ? roteiroFocus.maxZoom : undefined}
        onMapTap={mode === "roteiro" && (!gestureModeActive || (gestureSubMode !== "lasso" && gestureSubMode !== "pick")) ? handleMapTap : undefined}
        onModelTap={mode === "roteiro" && (!gestureModeActive || (gestureSubMode !== "lasso" && gestureSubMode !== "pick")) ? handleModelTap : undefined}
        onModelExpand={mode === "roteiro" && (!gestureModeActive || (gestureSubMode !== "lasso" && gestureSubMode !== "pick")) ? handleModelExpand : undefined}
        onStartTap={mode === "roteiro" && (!gestureModeActive || (gestureSubMode !== "lasso" && gestureSubMode !== "pick")) ? handleStartTap : undefined}
        onAnchorDragEnd={mode === "roteiro" && (!gestureModeActive || (gestureSubMode !== "lasso" && gestureSubMode !== "pick")) ? handleAnchorDragEnd : undefined}
        onAnchorTap={mode === "roteiro" && (!gestureModeActive || (gestureSubMode !== "lasso" && gestureSubMode !== "pick")) ? handleAnchorTap : undefined}
        roteiroOverlay={mode === "roteiro" ? roteiroOverlay : undefined}
        onMapReady={setMapInstance}
      >
        {gestureModeActive && mapInstance && graph && (
          <GestureRouteOverlay
            map={mapInstance}
            roadGraph={graph}
            points={builderState.points}
            stops={builderState.stops}
            initialRailPath={builderState.gestureRailPath}
            subMode={gestureSubMode}
            onSubModeChange={setGestureSubMode}
            startPoint={builderState.startPoint}
            onSetStartPoint={defineStart}
            onParkHere={handleParkHere}
            parkDisabled={draft !== null}
            traceLocked={draft?.parked === true}
            draftOpen={draft !== null}
            draftPointIds={draft?.pointIds ?? []}
            onPickAddresses={(pointIds) => {
              if (!draft) return;
              const members = new Set(draft.pointIds);
              for (const pointId of pointIds) {
                if (!members.has(pointId)) dispatch({ type: "TOGGLE_DRAFT_POINT", pointId });
              }
            }}
            onApplyStops={(capturedGroups, neutralGroups, railPath, releasedStopIds, releasedPointIds) => {
              const mappedNeutrals = neutralGroups?.map((g) => ({
                groupId: g.id,
                pointIds: g.pointIds,
                vehicleStop: g.vehicleStop ?? g.center,
                colorIndex: g.colorIndex,
                polygon: g.polygon,
              }));

              dispatch({
                type: "APPLY_GESTURE_STOPS",
                capturedGroups,
                neutralGroups: mappedNeutrals,
                railPath,
                releasedStopIds,
                releasedPointIds,
                preserveDraft: true,
              });
            }}
            onCreateGroup={(group) => {
              if (draft) {
                showMapNotice(UI_LABELS.GESTURE_ROUTING.FINISH_EDIT);
                return;
              }
              dispatch({
                type: "SET_NEUTRAL_GESTURE_GROUPS",
                groups: [{ groupId: group.id, pointIds: group.pointIds, vehicleStop: group.vehicleStop ?? group.center, colorIndex: group.colorIndex, polygon: group.polygon }],
              });
              showMapNotice(UI_LABELS.GESTURE_ROUTING.GROUP_CREATED);
            }}
            onRemoveGroups={(groupIds) => {
              if (draft) {
                showMapNotice(UI_LABELS.GESTURE_ROUTING.FINISH_EDIT);
                return;
              }
              const ids = new Set(groupIds.flatMap((id) => [id, `stop_${id}`]));
              for (const stop of builderState.stops) {
                if (stop.pendingSequence && ids.has(stop.id)) dispatch({ type: "DISSOLVE_STOP", stopId: stop.id });
              }
            }}
            onClose={() => {}}
          />
        )}
      </RouteMap>

      {/* Toggle floats OVER the map (fluxo §15.4: dominant map, compact overlays —
          no dedicated bar). z-index above Leaflet's panes/controls (~1000). */}
      <div className="absolute left-1/2 top-3 z-1100 flex -translate-x-1/2 items-center gap-2">
        <MapModeToggle mode={mode} onModeChange={handleModeChange} roteiroEnabled={roteiroAvailable} originalEnabled={rows.length > 0} />
      </div>

      {saveFailed && (
        <div role="alert" className="absolute top-28 left-1/2 z-1300 w-[min(28rem,90%)] -translate-x-1/2 rounded-lg border border-destructive bg-card px-4 py-2 text-sm text-foreground">
          <p>{UI_LABELS.MAP_PANEL.SAVE_FAILED}</p>
          <Button type="button" variant="outline" size="sm" className="mt-2" disabled={draft !== null} onClick={() => setSaveAttempt((attempt) => attempt + 1)}>
            {UI_LABELS.ROUTING.RETRY}
          </Button>
        </div>
      )}

      {/* Transient feedback below gesture instructions; storage failures take priority. */}
      {mapNotice && !saveFailed && <MapToast message={mapNotice} className={gestureModeActive ? "top-28 z-1400" : undefined} />}

      {/* Address identity notices (TASK-BG-054): they stay until dismissed — a conversion of the
          saved roteiro and packages left out of it must not pass unnoticed. */}
      {/* The migration notices belong to Meu roteiro (where the roteiro exists); the unlocated-packages one shows in
          BOTH modes, so no package disappears silently in the Original either (TASK-BG-057). */}
      {((mode === "roteiro" && (openFailed || migrationReport)) || (unlocatedPackages > 0 && !unlocatedDismissed)) && (
        <div className="absolute left-1/2 top-28 z-1100 flex w-[min(28rem,90%)] -translate-x-1/2 flex-col gap-2">
          {mode === "roteiro" && openFailed && (
            <div role="alert" className="rounded-lg border border-destructive bg-card/95 px-4 py-2 text-sm font-medium text-destructive shadow-lg backdrop-blur-sm">
              {UI_LABELS.ADDRESS_IDENTITY.ROUTE_MIGRATION_FAILED}
            </div>
          )}
          {mode === "roteiro" && migrationReport && (
            <AddressNotice
              title={UI_LABELS.ADDRESS_IDENTITY.ROUTE_MIGRATED_TITLE}
              detail={UI_LABELS.ADDRESS_IDENTITY.ROUTE_MIGRATED_DETAIL({
                changed: migrationReport.changedStopIds.length,
                removed: migrationReport.removedStops.length,
                repeated: migrationReport.duplicatePlanned.length,
                plannedAndIgnored: migrationReport.plannedAndIgnored.length,
                unresolved: migrationReport.unresolved.length,
              })}
              onDismiss={() => setMigrationReport(null)}
            />
          )}
          {unlocatedPackages > 0 && !unlocatedDismissed && <AddressNotice title={UI_LABELS.ADDRESS_IDENTITY.UNLOCATED_PACKAGES(unlocatedPackages)} onDismiss={() => setUnlocatedDismissed(true)} />}
        </div>
      )}

      {/* Persistent bottom panel. Hidden during active gesture drawing (lasso/rail) to grant full-screen canvas. */}
      {(!gestureModeActive || gestureSubMode !== "lasso") && (
        <MapPanel
          snap={panelSnap}
          onSnapChange={handleSnapChange}
          // Each mode fills the header differently, so each gets its own snap
          // heights (⚙️ tune them in panelSizing.ts).
          sizing={mode === "roteiro" ? ROTEIRO_PANEL_SIZING : ORIGINAL_PANEL_SIZING}
          header={
            mode === "roteiro" ? (
              roteiroContext === "drafting" && draft ? (
                <div>
                  <RoteiroDraftHeader
                    groupOnly={draftIsGroup}
                    stopNumber={editingStop?.order ?? builderState.stops.length + 1}
                    metrics={draftMetrics}
                    addresses={chosenPoints.length}
                    radiusMeters={draft.radiusMeters}
                    onRadiusChange={(meters) => dispatch({ type: "SET_DRAFT_RADIUS", radiusMeters: meters })}
                    candidateCount={candidatePoints.length}
                    farWarning={farIds.length > 0}
                    canSave={draft.pointIds.length > 0}
                    onSave={handleSaveStop}
                    onCancel={handleCancelDraft}
                  />
                  {/* A FREE point tapped on the map gets the header pick with
                    "Adicionar" (RF-006.4.24). A MEMBER tapped instead SELECTS it
                    (RF-006.19) — highlighted in the "Endereços da parada" list
                    below, where its "Tornar âncora"/"Remover" already live (no
                    duplicate pick). */}
                  {draftSelectedPoint && !draftSelectedIsMember && (
                    <RoteiroDraftPick
                      item={pointToStopItemData(draftSelectedPoint)}
                      actions={
                        <Button type="button" size="sm" className="h-7 px-2 text-xs" data-vaul-no-drag onClick={handleAddSelectedToDraft}>
                          {draftIsGroup ? UI_LABELS.MAP_PANEL.ROTEIRO_DRAFT.ADD_TO_GROUP : UI_LABELS.MAP_PANEL.ROTEIRO_DRAFT.ADD_TO_STOP}
                        </Button>
                      }
                    />
                  )}
                </div>
              ) : panelView === "overview" ? (
                // "Ver detalhes" = a DEDICATED clean state (RF-006.11): only the
                // concise header, whatever was selected — the body carries the
                // whole study panel. Hiding it returns to the untouched context.
                <div>
                  <RoteiroPanelHeader
                    progress={progress.ratio}
                    modeLabel={roteiroModeLabel}
                    graphStatus={graphStatus}
                    detailsOpen
                    onToggleDetails={handleHideOverview}
                    hasGroups={hasNeutralGroups}
                    stopsCount={builderState.stops.length}
                    onResetRoute={handleResetRoute}
                    {...roteiroStepper}
                  />
                </div>
              ) : startSelected && overviewStart ? (
                // The START selected on the map (RF-006.11): "parada 0" + redefine.
                <div>
                  <RoteiroPanelHeader
                    progress={progress.ratio}
                    modeLabel={roteiroModeLabel}
                    graphStatus={graphStatus}
                    detailsOpen={false}
                    onToggleDetails={handleShowOverview}
                    hasGroups={hasNeutralGroups}
                    stopsCount={builderState.stops.length}
                    onResetRoute={handleResetRoute}
                    {...roteiroStepper}
                  />
                  <PanelSection label={UI_LABELS.MAP_PANEL.ROTEIRO_OVERVIEW.SECTION_START}>
                    <StartRow start={overviewStart} onDelete={handleDeleteStart} onReposition={handleRepositionStart} />
                  </PanelSection>
                </div>
              ) : roteiroContext === "stop-selected" && selectedStop ? (
                <div>
                  {/* detailsOpen is impossible here: the overview branch above
                    owns panelView === "overview" (RF-006.11). */}
                  <RoteiroPanelHeader
                    progress={progress.ratio}
                    modeLabel={roteiroModeLabel}
                    graphStatus={graphStatus}
                    detailsOpen={false}
                    onToggleDetails={handleShowOverview}
                    hasGroups={hasNeutralGroups}
                    stopsCount={builderState.stops.length}
                    onResetRoute={handleResetRoute}
                    {...roteiroStepper}
                  />
                  <RoteiroStopSection
                    groupOnly={selectedStop.pendingSequence || selectedStop.order === 0}
                    stopOrder={selectedStop.order}
                    neighborhoods={stopPlace.neighborhoods}
                    zipcodes={stopPlace.zipcodes}
                    metrics={stopMetrics}
                    selectedItem={stopSelectedItem}
                    selectedKind={stopSelectedKind}
                    expanded={cardExpanded}
                    onTapCard={handleRoteiroCardTap}
                    onEdit={handleEditStop}
                    onDissolve={handleDissolveStop}
                    listOpen={panelView === "list"}
                    onToggleList={panelView === "list" ? handleHideRoteiroList : handleShowRoteiroList}
                    titleOverride={stopTitle}
                    subtitleOverride={stopSubtitle}
                    isExpanded={expandedRoteiroStopId === selectedStop.id}
                    stopColor={selectedStopColor}
                    isIgnored={stopSelectedItem ? builderState.ignoredPointIds.includes(stopSelectedItem.addressKey) : false}
                    onToggleIgnore={stopSelectedItem ? () => handleToggleIgnorePoint(stopSelectedItem.addressKey) : undefined}
                  />
                </div>
              ) : roteiroContext === "point-selected" && selectedPointItem ? (
                <div>
                  <RoteiroPanelHeader
                    progress={progress.ratio}
                    modeLabel={roteiroModeLabel}
                    graphStatus={graphStatus}
                    detailsOpen={false}
                    onToggleDetails={handleShowOverview}
                    hasGroups={hasNeutralGroups}
                    stopsCount={builderState.stops.length}
                    onResetRoute={handleResetRoute}
                    {...roteiroStepper}
                  />
                  <RoteiroPointSection
                    key={selectedPointItem.addressKey} // key-reset: the select re-anchors per point
                    item={selectedPointItem}
                    expanded={cardExpanded}
                    onTapCard={handleRoteiroCardTap}
                    groupOnly={gestureModeActive}
                    suggestedOrder={suggestedOrder}
                    totalStops={builderState.stops.length}
                    suggestedPlace={suggestedPlace}
                    suggestedMetrics={suggestedMetrics}
                    vehicleDistanceLabel={vehicleDistanceLabel}
                    radiusMeters={previewRadiusMeters}
                    onRadiusChange={setPreviewRadiusMeters}
                    stopOptions={stopOptions}
                    defaultStopId={defaultStopId}
                    onCreateStop={handleCreateStop}
                    onIncorporate={handleIncorporate}
                    isStart={startAddressPoint !== null && selectedPoint?.id === startAddressPoint.id}
                    onDeleteStart={handleDeleteStart}
                    onRepositionStart={handleRepositionStart}
                    isIgnored={selectedPoint ? builderState.ignoredPointIds.includes(selectedPoint.id) : false}
                    onToggleIgnore={selectedPoint ? () => handleToggleIgnorePoint(selectedPoint.id) : undefined}
                  />
                </div>
              ) : (
                <div>
                  <RoteiroPanelHeader
                    progress={progress.ratio}
                    modeLabel={roteiroModeLabel}
                    statusHint={roteiroStatusHint}
                    graphStatus={graphStatus}
                    detailsOpen={false}
                    onToggleDetails={handleShowOverview}
                    hasGroups={hasNeutralGroups}
                    stopsCount={builderState.stops.length}
                    onResetRoute={handleResetRoute}
                    {...roteiroStepper}
                  />
                  {/* The definition FLOW only (RF-006.11): the settled "Início
                    definido | Redefinir" row left the idle header — the start
                    now lives as "parada 0" (details) and on its map marker. */}
                  {startPhase !== "has-start" && (
                    <RoteiroStartSection
                      phase={startPhase}
                      notice={startNotice}
                      pendingAddress={pendingPoint?.address}
                      onUseGps={handleUseGps}
                      onArmMapTap={() => {
                        setArmedMapTap(true);
                        setPendingPointId(null);
                        setStartNotice(null);
                      }}
                      onConfirmPoint={handleConfirmPoint}
                      onCancel={handleCancelStartAction}
                    />
                  )}
                </div>
              )
            ) : (
              originalHeader
            )
          }
        >
          {mode === "roteiro" ? (
            roteiroContext === "drafting" && draft ? (
              <RoteiroDraftBody
                groupOnly={draftIsGroup}
                chosen={chosenItems}
                candidates={candidateItems}
                onTogglePoint={(pointId) => dispatch({ type: "TOGGLE_DRAFT_POINT", pointId })}
                anchorItem={draftAnchorItem}
                onResetAnchor={handleResetDraftAnchor}
                onReverseOrder={handleReverseDraftOrder}
                onMakeAnchor={handleMakeDraftAnchor}
                anchorMoved={!draft.vehicleStopIsDefault}
                anchorFixed={draft.parked === true}
                selectedMemberKey={draftSelectedIsMember ? draftSelectedPointId : null}
              />
            ) : panelView === "overview" ? (
              // "Ver detalhes" — the DEDICATED study panel (RF-006.8/.11): the
              // same three sections from any context, nothing else.
              <RoteiroOverviewSection
                progress={progress}
                totals={overviewTotals}
                totalsViaStreets={overviewViaStreets}
                commercialPackages={overviewCommercialPackages}
                start={overviewStart}
                onDeleteStart={handleDeleteStart}
                onRepositionStart={handleRepositionStart}
                stops={overviewStops}
                startKey={startAddressPoint?.id ?? null}
                suggestion={overviewSuggestionView}
                onShowStopOnMap={handleShowRoteiroStopOnMap}
                onShowSuggestedOnMap={handleShowSuggestedOnMap}
                onCreateSuggested={handleCreateSuggested}
                onExportRoute={handleExportRoute}
                ignoredItems={overviewIgnoredItems}
                onShowPointOnMap={handleFocusIgnoredPointOnMap}
                onUnignorePoint={handleToggleIgnorePoint}
              />
            ) : roteiroContext === "start-flow" && !startSelected ? (
              // Idle (RF-006.11): ONLY the suggested-next-stop card — the lean
              // panel the empty-map tap lands on. Null before a start exists.
              overviewSuggestionView ? (
                <SuggestedStopSection suggestion={overviewSuggestionView} onShowOnMap={handleShowSuggestedOnMap} onCreate={handleCreateSuggested} />
              ) : null
            ) : roteiroContext === "stop-selected" && panelView === "list" ? (
              // "Ver parada" (RF-006.4.7): the stop's addresses by visit order; the
              // 1st (where the vehicle parks — RF-006.18) carries the "Parada do
              // veículo" badge.
              <StopItemList items={stopListItems} selectedKey={null} scrollSignal={scrollSignal} neon startKey={startAddressPoint?.id ?? null} vehicleStopKey={vehicleDeliveryPoint?.id ?? null} />
            ) : null
          ) : panelView === "list" ? (
            <StopItemList
              items={panelItems}
              selectedKey={interaction.selectedAddressKey}
              scrollSignal={scrollSignal}
              itemTrailing={(item) => (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  data-vaul-no-drag
                  aria-label={UI_LABELS.MAP_PANEL.VIEW_ON_MAP}
                  title={UI_LABELS.MAP_PANEL.VIEW_ON_MAP}
                  onClick={() => handleShowOnMap(item.addressKey)}
                >
                  <MapPin aria-hidden />
                </Button>
              )}
            />
          ) : (
            cardExpanded && selectedItem && <StopItemDetail item={selectedItem} />
          )}
        </MapPanel>
      )}

      <RoutingMethodOnboardingDialog
        open={mode === "roteiro" && deliverySettings.routingMethod === undefined && !import.meta.env.VITEST}
        onSelect={(method) => updateSettings({ ...deliverySettings, routingMethod: method })}
      />
    </>
  );
}

export default MapPage;
