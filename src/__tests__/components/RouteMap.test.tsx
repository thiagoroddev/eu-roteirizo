/**
 * Tests for RouteMap — the CONTROLLED embedded map of the `/mapa` screen
 * (rewritten in TASK-REF-011: the legacy fullscreen modal, its close button,
 * Escape handler and internal AddressSheet were removed; the MapPage owns the
 * interaction state and the panel shows the detail).
 *
 * 📚 Strategy: Leaflet is fully mocked (jsdom has no canvas) — we assert the
 * component calls the right map functions and EMITS the right transitions.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { RouteMap } from "../../components/RouteMap";
import { COLUMN_NAMES, UI_LABELS, MAP_CONFIG } from "../../constants";
import type { RowData } from "../../types";
import type { InteractionState } from "../../utils/markers/markerModels";
import { ROTEIRO_TYPE_COLORS } from "../../utils/markers/markerColors";

// =============================================================================
// 1. CRITICAL: MOCK LEAFLET
// =============================================================================

const mapMethods = {
  remove: vi.fn(),
  fitBounds: vi.fn(),
  invalidateSize: vi.fn(),
  addLayer: vi.fn(),
  getZoom: vi.fn(() => 16),
  on: vi.fn(),
  off: vi.fn(),
};

const layerGroupMethods = {
  addTo: vi.fn().mockReturnThis(),
  clearLayers: vi.fn(),
};

const markerMethods = {
  addTo: vi.fn().mockReturnThis(),
  bindTooltip: vi.fn().mockReturnThis(),
  // No bindPopup/openPopup on purpose: the detail lives in the MapPage panel
  // (TASK-RF-023.4). If RouteMap ever calls them again, TypeError = regression.
  on: vi.fn(),
  setIcon: vi.fn().mockReturnThis(),
  /** Where the anchor "lands" after a drag (RF-006.5) — the dragend handler reads it. */
  getLatLng: vi.fn(() => ({ lat: -22.5, lng: -43.5 })),
};

vi.mock("leaflet", () => ({
  default: {
    map: vi.fn(() => mapMethods),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    layerGroup: vi.fn(() => layerGroupMethods),
    latLng: vi.fn((lat, lng) => ({ lat, lng })),
    latLngBounds: vi.fn(() => ({ contains: vi.fn(() => true) })),
    marker: vi.fn(() => markerMethods),
    Icon: vi.fn(),
    divIcon: vi.fn(() => ({})),
    DivIcon: vi.fn(),
    polyline: vi.fn(() => ({ addTo: vi.fn(), setStyle: vi.fn() })),
    circle: vi.fn(() => ({ addTo: vi.fn() })),
    circleMarker: vi.fn(() => ({ addTo: vi.fn() })),
  },
}));

import L from "leaflet";

vi.mock("../../utils/inferLocationType", () => ({
  resolveLocationType: vi.fn(() => "RESIDENTIAL"),
  // groupRowsByStop reads the canonical address of each row (TASK-BG-056), which classifies by complement.
  resolveLocationTypeFromComplement: vi.fn(() => "RESIDENTIAL"),
  getCommercialDisplayStatus: vi.fn(() => "Não"),
}));

vi.mock("leaflet/dist/leaflet.css", () => ({}));
vi.mock("../../utils/markers/markerIcon.css", () => ({}));

// =============================================================================
// 2. FIXTURES & HELPERS
// =============================================================================

const mockRowsWithCoordinates: RowData[] = [
  {
    [COLUMN_NAMES.SEQUENCE]: 1,
    [COLUMN_NAMES.STOP]: 1,
    [COLUMN_NAMES.LATITUDE]: -229000000, // -22.9 (Excel format)
    [COLUMN_NAMES.LONGITUDE]: -431000000, // -43.1 (Excel format)
    [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A, 123",
    [COLUMN_NAMES.NEIGHBORHOOD]: "Copacabana",
    [COLUMN_NAMES.ZIPCODE]: "22041-001",
    [COLUMN_NAMES.LOCATION_TYPE]: "Residential",
  },
  {
    [COLUMN_NAMES.SEQUENCE]: 2,
    [COLUMN_NAMES.STOP]: 2,
    [COLUMN_NAMES.LATITUDE]: -22.8, // Already float
    [COLUMN_NAMES.LONGITUDE]: -43.2,
    [COLUMN_NAMES.DESTINATION_ADDRESS]: "Av B, 456",
    [COLUMN_NAMES.NEIGHBORHOOD]: "Ipanema",
    [COLUMN_NAMES.ZIPCODE]: "22410-001",
    [COLUMN_NAMES.LOCATION_TYPE]: "Commercial",
  },
];

const mockRowsInvalid: RowData[] = [
  {
    [COLUMN_NAMES.SEQUENCE]: 3,
    [COLUMN_NAMES.DESTINATION_ADDRESS]: "Nowhere",
    [COLUMN_NAMES.LATITUDE]: "invalid",
    [COLUMN_NAMES.LONGITUDE]: null,
  },
];

const collapsed: InteractionState = { expandedStopKey: null, selectedAddressKey: null };

const renderRouteMap = (rows: RowData[] = mockRowsWithCoordinates, props: Partial<React.ComponentProps<typeof RouteMap>> = {}) =>
  render(<RouteMap rows={rows} interaction={collapsed} onInteractionChange={vi.fn()} {...props} />);

/** Invokes the click handler RouteMap registered on the first marker. */
const clickFirstMarker = () => {
  const call = markerMethods.on.mock.calls.find(([event]) => event === "click");
  expect(call).toBeDefined();
  act(() => {
    (call![1] as () => void)();
  });
};

describe("RouteMap (controlled embedded map)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // INITIALIZATION & CONFIGURATION
  // ==========================================================================

  it("renders as a region filling the parent — no dialog, no internal close button", () => {
    renderRouteMap();

    expect(screen.getByRole("region", { name: UI_LABELS.ROUTE_MAP.FULLSCREEN_ARIA })).toBeInTheDocument();
    expect(screen.getByTestId("map-container")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(L.map).toHaveBeenCalled();
    expect(L.tileLayer).toHaveBeenCalled();
    expect(L.layerGroup).toHaveBeenCalled();
  });

  it("initializes the map with the Rio bounds and zoom limits", () => {
    renderRouteMap();

    expect(L.map).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({
        maxBounds: expect.any(Object),
        maxBoundsViscosity: 1.0,
        maxZoom: 19,
        minZoom: 14,
        bounceAtZoomLimits: false,
      })
    );
  });

  it("configures the tile proxy layer with the correct settings", () => {
    renderRouteMap();

    expect(L.tileLayer).toHaveBeenCalledWith(
      "https://1-teste-prototipo.thiagorod-dev.workers.dev/tiles/{z}/{x}/{y}.png",
      expect.objectContaining({ maxZoom: 19, minZoom: 14, tileSize: 256, updateWhenIdle: true, keepBuffer: 2 })
    );
  });

  // ==========================================================================
  // MARKERS & BOUNDS
  // ==========================================================================

  it("creates markers for valid rows and none for invalid coordinates", () => {
    renderRouteMap();
    expect(L.marker).toHaveBeenCalled();

    vi.clearAllMocks();
    renderRouteMap(mockRowsInvalid);
    expect(L.marker).not.toHaveBeenCalled();
  });

  it("fits bounds with the bottom obstruction padding (collapsed panel — RF-023.5)", () => {
    renderRouteMap(mockRowsWithCoordinates, { bottomObstructionPx: 200 });

    expect(mapMethods.fitBounds).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ paddingTopLeft: [50, 50], paddingBottomRight: [50, 250] }));
  });

  it("does NOT fit bounds when no markers are valid", () => {
    renderRouteMap(mockRowsInvalid);
    expect(mapMethods.fitBounds).not.toHaveBeenCalled();
  });

  it("survives malformed and extreme row data without crashing", () => {
    const malformedRows: RowData[] = [
      {},
      { [COLUMN_NAMES.LATITUDE]: null, [COLUMN_NAMES.LONGITUDE]: undefined, [COLUMN_NAMES.DESTINATION_ADDRESS]: "" },
      { [COLUMN_NAMES.LATITUDE]: NaN, [COLUMN_NAMES.LONGITUDE]: Infinity },
      { [COLUMN_NAMES.LATITUDE]: 90000000, [COLUMN_NAMES.LONGITUDE]: 44000000 }, // out of Rio bounds
    ];
    renderRouteMap(malformedRows);

    expect(screen.getByRole("region", { name: UI_LABELS.ROUTE_MAP.FULLSCREEN_ARIA })).toBeInTheDocument();
  });

  it("handles large datasets (100 stops) without crashing", () => {
    const largeDataset: RowData[] = Array.from({ length: 100 }, (_, i) => ({
      [COLUMN_NAMES.SEQUENCE]: i + 1,
      [COLUMN_NAMES.STOP]: i + 1,
      [COLUMN_NAMES.LATITUDE]: -22.9 + i * 0.001,
      [COLUMN_NAMES.LONGITUDE]: -43.1 + i * 0.001,
      [COLUMN_NAMES.DESTINATION_ADDRESS]: `Address ${i}, ${i}`,
    }));
    renderRouteMap(largeDataset);

    expect(screen.getByRole("region", { name: UI_LABELS.ROUTE_MAP.FULLSCREEN_ARIA })).toBeInTheDocument();
  });

  // ==========================================================================
  // CONTROLLED INTERACTION (TASK-RF-023.2 / REF-011)
  // ==========================================================================

  it("single click FOCUSES a stop (grouped) selecting its first address — DEFERRED (RF-006.4.10)", () => {
    const onChange = vi.fn();
    renderRouteMap(mockRowsWithCoordinates, { onInteractionChange: onChange });

    // The single click is deferred so a double-click can pre-empt it.
    vi.useFakeTimers();
    clickFirstMarker();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    vi.useRealTimers();

    // Focus keeps the stop GROUPED (expandedStopKey null); the parent decides the rest.
    expect(onChange).toHaveBeenCalledWith({ expandedStopKey: null, selectedAddressKey: "0:0" });
  });

  it("double click EXPANDS a stop into its addresses (RF-006.4.10)", () => {
    const onChange = vi.fn();
    renderRouteMap(mockRowsWithCoordinates, { onInteractionChange: onChange });

    const dblcall = markerMethods.on.mock.calls.find(([event]) => event === "dblclick");
    expect(dblcall).toBeDefined();
    act(() => {
      (dblcall![1] as () => void)();
    });
    expect(onChange).toHaveBeenCalledWith({ expandedStopKey: "0", selectedAddressKey: "0:0" });
  });

  it("empty-map click emits the collapse transition", () => {
    const onChange = vi.fn();
    renderRouteMap(mockRowsWithCoordinates, { onInteractionChange: onChange });

    const mapClick = mapMethods.on.mock.calls.find(([event]) => event === "click");
    expect(mapClick).toBeDefined();
    act(() => {
      (mapClick![1] as () => void)();
    });

    expect(onChange).toHaveBeenCalledWith({ expandedStopKey: null, selectedAddressKey: null });
  });

  it("refits to the expanded stop when the controlled interaction changes", () => {
    const { rerender } = renderRouteMap();
    vi.clearAllMocks();

    rerender(<RouteMap rows={mockRowsWithCoordinates} interaction={{ expandedStopKey: "0", selectedAddressKey: "0:0" }} onInteractionChange={vi.fn()} />);

    // An EXPANDED stop shows its individual addresses, so it frames them at the
    // map's max zoom (RF-006.4.20). Only a GROUPED focus stops short (see below).
    expect(mapMethods.fitBounds).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ paddingTopLeft: [40, 40], maxZoom: MAP_CONFIG.ZOOM.MAX }));
  });

  // ==========================================================================
  // EXTERNAL MODELS — Meu roteiro mode (TASK-RF-006.2, ADR-009)
  // ==========================================================================

  const externalModels = [
    {
      key: "pt_a",
      kind: "address" as const,
      lat: -22.95,
      lng: -43.15,
      stopIndex: -1,
      iconProps: { shape: "circle" as const, color: { top: "#D9DDE3", bottom: "#B4BAC4", glow: "rgba(0,0,0,.10)" }, number: null, badge: null },
      tooltipHtml: "<div>tooltip-a</div>",
    },
    {
      key: "pt_b",
      kind: "address" as const,
      lat: -22.96,
      lng: -43.16,
      stopIndex: -1,
      iconProps: { shape: "circle" as const, color: { top: "#D9DDE3", bottom: "#B4BAC4", glow: "rgba(0,0,0,.10)" }, number: null, badge: { kind: "packages" as const, count: 2 } },
    },
  ];

  it("draws the EXTERNAL models (not the internal stop grouping) when `models` is provided", () => {
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels });

    // One marker per external model, at the models' positions (not the rows').
    expect(L.marker).toHaveBeenCalledTimes(2);
    expect(L.marker).toHaveBeenCalledWith([-22.95, -43.15], expect.anything());
    expect(L.marker).toHaveBeenCalledWith([-22.96, -43.16], expect.anything());
  });

  it("focusBounds zooms CLOSE to the focused stop at MAX zoom (RF-006.4.11)", () => {
    renderRouteMap(mockRowsWithCoordinates, {
      models: externalModels,
      focusBounds: [
        { lat: -22.95, lng: -43.15 },
        { lat: -22.951, lng: -43.151 },
      ],
    });
    // The last fit targets the focus at FOCUS zoom (close, but not maxed out),
    // not the whole-route DEFAULT (RF-006.4.19).
    expect(mapMethods.fitBounds).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ maxZoom: MAP_CONFIG.ZOOM.MAX - 2 }));
  });

  it("does NOT bind marker click handlers for external models (no-op until RF-006.3/.4)", () => {
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels });

    const markerClicks = markerMethods.on.mock.calls.filter(([event]) => event === "click");
    expect(markerClicks).toHaveLength(0);
  });

  it("fits bounds over the external models with the obstruction padding", () => {
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels, bottomObstructionPx: 224 });

    expect(L.latLng).toHaveBeenCalledWith(-22.95, -43.15);
    expect(mapMethods.fitBounds).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ paddingTopLeft: [50, 50], paddingBottomRight: [50, 274] }));
  });

  it("binds the tooltip of external models when present", () => {
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels });

    expect(markerMethods.bindTooltip).toHaveBeenCalledTimes(1);
    expect(markerMethods.bindTooltip).toHaveBeenCalledWith("<div>tooltip-a</div>", expect.anything());
  });

  it("skips fitBounds for an empty external model list without crashing", () => {
    renderRouteMap(mockRowsWithCoordinates, { models: [] });

    expect(mapMethods.fitBounds).not.toHaveBeenCalled();
    expect(L.marker).not.toHaveBeenCalled();
  });

  // ==========================================================================
  // ROTEIRO INTERACTIONS + OVERLAY (TASK-RF-006.3)
  // ==========================================================================

  it("map click forwards the tapped coordinate to onMapTap (and still collapses)", () => {
    const onMapTap = vi.fn();
    const onChange = vi.fn();
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels, onMapTap, onInteractionChange: onChange });

    const mapClick = mapMethods.on.mock.calls.find(([event]) => event === "click");
    expect(mapClick).toBeDefined();
    act(() => {
      (mapClick![1] as (e?: { latlng: { lat: number; lng: number } }) => void)({ latlng: { lat: -22.94, lng: -43.18 } });
    });

    expect(onMapTap).toHaveBeenCalledWith({ lat: -22.94, lng: -43.18 });
    expect(onChange).toHaveBeenCalledWith({ expandedStopKey: null, selectedAddressKey: null });
  });

  it("binds clicks on EXTERNAL markers only when onModelTap is given", () => {
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels });
    expect(markerMethods.on.mock.calls.filter(([event]) => event === "click")).toHaveLength(0);

    vi.clearAllMocks();
    const onModelTap = vi.fn();
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels, onModelTap });

    const clicks = markerMethods.on.mock.calls.filter(([event]) => event === "click");
    expect(clicks).toHaveLength(2);
    // The single tap is DEFERRED (RF-006.4.8) so a double-tap can pre-empt it.
    vi.useFakeTimers();
    act(() => {
      (clicks[0][1] as () => void)();
      vi.advanceTimersByTime(300);
    });
    vi.useRealTimers();
    expect(onModelTap).toHaveBeenCalledWith(externalModels[0]);
  });

  it("double-tapping an EXTERNAL marker fires onModelExpand immediately (RF-006.4.8)", () => {
    const onModelExpand = vi.fn();
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels, onModelTap: vi.fn(), onModelExpand });

    const dblclicks = markerMethods.on.mock.calls.filter(([event]) => event === "dblclick");
    expect(dblclicks).toHaveLength(2);
    act(() => {
      (dblclicks[0][1] as () => void)();
    });
    expect(onModelExpand).toHaveBeenCalledWith(externalModels[0]);
  });

  it("draws the start marker and the dashed suggestion line on the overlay layer", () => {
    renderRouteMap(mockRowsWithCoordinates, {
      models: externalModels,
      roteiroOverlay: {
        start: { lat: -22.9, lng: -43.2 },
        suggestionPath: [
          { lat: -22.9, lng: -43.2 },
          { lat: -22.95, lng: -43.15 },
        ],
      },
    });

    // Two layer groups now exist: markers + overlay.
    expect(L.layerGroup).toHaveBeenCalledTimes(2);
    expect(L.marker).toHaveBeenCalledWith([-22.9, -43.2], expect.anything());
    expect(L.polyline).toHaveBeenCalledWith(
      [
        [-22.9, -43.2],
        [-22.95, -43.15],
      ],
      expect.objectContaining({ dashArray: "6 8" })
    );
  });

  it("frames the start together with the external models (GPS may sit outside the envelope)", () => {
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels, roteiroOverlay: { start: { lat: -22.7, lng: -43.4 }, suggestionPath: null } });

    expect(L.latLng).toHaveBeenCalledWith(-22.7, -43.4);
    expect(mapMethods.fitBounds).toHaveBeenCalled();
  });

  it("draws nothing extra without an overlay (no polyline)", () => {
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels });
    expect(L.polyline).not.toHaveBeenCalled();
  });

  describe("traçado do veículo por perna (RF-006.7, RF-043)", () => {
    const legA = [
      { lat: -22.9, lng: -43.2 },
      { lat: -22.91, lng: -43.21 },
    ];
    const legB = [
      { lat: -22.91, lng: -43.21 },
      { lat: -22.92, lng: -43.2 },
    ];
    const footCircuit = [
      { lat: -22.9, lng: -43.2 },
      { lat: -22.901, lng: -43.199 },
      { lat: -22.9, lng: -43.2 },
    ];
    const suggestionPath = [
      { lat: -22.9, lng: -43.2 },
      { lat: -22.95, lng: -43.15 },
    ];
    const pairs = (p: { lat: number; lng: number }[]) => p.map((q) => [q.lat, q.lng]);
    /** Every add-order index of a drawn path (a leg can be drawn twice: as a leg and as the highlight). */
    const indicesOf = (p: { lat: number; lng: number }[]) =>
      vi
        .mocked(L.polyline)
        .mock.calls.map((call, index) => (JSON.stringify(call[0]) === JSON.stringify(pairs(p)) ? index : -1))
        .filter((index) => index >= 0);
    const styleAt = (index: number) => vi.mocked(L.polyline).mock.calls[index][1]!;

    it("desenha uma polilinha por perna (contínua e translúcida) e o circuito a pé, empilhados pernas→circuito→sugestão (RF-043)", () => {
      renderRouteMap(mockRowsWithCoordinates, {
        models: externalModels,
        roteiroOverlay: { start: null, suggestionPath, vehicleRoute: [legA, legB], footCircuit, suggestionFaded: false },
      });

      // One polyline PER LEG: canvas only adds opacity up between separate strokes, so a
      // street driven twice darkens; translucent so the tile's names and one-way arrows show.
      for (const leg of [legA, legB]) {
        expect(indicesOf(leg)).toHaveLength(1);
        expect(styleAt(indicesOf(leg)[0])).not.toHaveProperty("dashArray");
        expect(styleAt(indicesOf(leg)[0]).opacity).toBeLessThan(0.5);
      }
      expect(L.polyline).toHaveBeenCalledWith(pairs(footCircuit), expect.objectContaining({ dashArray: "6 8", color: "#F59E0B" }));
      // Stacking (canvas add order): legs < foot circuit < suggestion.
      expect(indicesOf(legB)[0]).toBeLessThan(indicesOf(footCircuit)[0]);
      expect(indicesOf(footCircuit)[0]).toBeLessThan(indicesOf(suggestionPath)[0]);
    });

    it("destaca a perna da parada em verde contínuo acima das pernas esmaecidas (RF-043)", () => {
      const { rerender } = renderRouteMap(mockRowsWithCoordinates, {
        models: externalModels,
        roteiroOverlay: { start: null, suggestionPath, vehicleRoute: [legA, legB], footCircuit, suggestionFaded: false },
      });
      const plainLegOpacity = styleAt(indicesOf(legA)[0]).opacity!;

      vi.mocked(L.polyline).mockClear();
      rerender(
        <RouteMap
          rows={mockRowsWithCoordinates}
          interaction={collapsed}
          onInteractionChange={vi.fn()}
          models={externalModels}
          roteiroOverlay={{ start: null, suggestionPath, vehicleRoute: [legA, legB], vehicleRouteHighlight: legB, footCircuit, suggestionFaded: false }}
        />
      );

      const [legBIndex, highlightIndex] = indicesOf(legB);
      const highlight = styleAt(highlightIndex);
      // The rest of the route fades so the highlighted leg reads first.
      expect(styleAt(indicesOf(legA)[0]).opacity).toBeLessThan(plainLegOpacity);
      // Continuous green, thicker than a leg ("continuous = where the car goes; dashed = hypothesis or walking").
      expect(highlight).not.toHaveProperty("dashArray");
      expect(highlight.color).toBe(ROTEIRO_TYPE_COLORS.residential.bottom);
      expect(highlight.weight).toBeGreaterThan(styleAt(legBIndex).weight!);
      // Above every leg, below the foot circuit and the suggestion.
      expect(highlightIndex).toBeGreaterThan(legBIndex);
      expect(highlightIndex).toBeLessThan(indicesOf(footCircuit)[0]);
      expect(indicesOf(footCircuit)[0]).toBeLessThan(indicesOf(suggestionPath)[0]);
    });

    it("engrossa o traçado do veículo com o zoom perto, mantendo o destaque mais grosso (RF-043)", () => {
      renderRouteMap(mockRowsWithCoordinates, {
        models: externalModels,
        roteiroOverlay: { start: null, suggestionPath: null, vehicleRoute: [legA, legB], vehicleRouteHighlight: legB, suggestionFaded: false },
      });
      const [legBIndex, highlightIndex] = indicesOf(legB);
      const legAtDefault = styleAt(indicesOf(legA)[0]).weight!;
      const highlightAtDefault = styleAt(highlightIndex).weight!;
      const lineAt = (index: number) => vi.mocked(L.polyline).mock.results[index].value as { setStyle: ReturnType<typeof vi.fn> };

      // Zooming to street level re-widths the drawn lines on `zoomend`.
      mapMethods.getZoom.mockReturnValue(MAP_CONFIG.ZOOM.MAX);
      try {
        act(() => {
          mapMethods.on.mock.calls.filter(([event]) => event === "zoomend").forEach(([, handler]) => (handler as () => void)());
        });
      } finally {
        mapMethods.getZoom.mockReturnValue(16);
      }

      const legAtMax = lineAt(indicesOf(legA)[0]).setStyle.mock.lastCall![0].weight;
      const highlightAtMax = lineAt(highlightIndex).setStyle.mock.lastCall![0].weight;
      expect(legAtMax).toBeGreaterThan(legAtDefault);
      expect(highlightAtMax).toBeGreaterThan(highlightAtDefault);
      expect(highlightAtMax).toBeGreaterThan(lineAt(legBIndex).setStyle.mock.lastCall![0].weight);
    });
  });

  it("a sugestão é FORTE fora do rascunho (RF-006.7)", () => {
    const suggestionPath = [
      { lat: -22.9, lng: -43.2 },
      { lat: -22.95, lng: -43.15 },
    ];
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels, roteiroOverlay: { start: null, suggestionPath, suggestionFaded: false } });
    expect(L.polyline).toHaveBeenCalledWith(
      suggestionPath.map((p) => [p.lat, p.lng]),
      expect.objectContaining({ weight: 4, opacity: 0.9 })
    );
  });

  it("a sugestão é DESBOTADA no rascunho (RF-006.7)", () => {
    const suggestionPath = [
      { lat: -22.9, lng: -43.2 },
      { lat: -22.95, lng: -43.15 },
    ];
    renderRouteMap(mockRowsWithCoordinates, { models: externalModels, roteiroOverlay: { start: null, suggestionPath, suggestionFaded: true } });
    expect(L.polyline).toHaveBeenCalledWith(
      suggestionPath.map((p) => [p.lat, p.lng]),
      expect.objectContaining({ weight: 3, opacity: 0.55 })
    );
  });

  it("draws the draft's DASHED radius circle in real meters and its anchor with the shared VEHICLE marker (RF-006.4.1)", () => {
    renderRouteMap(mockRowsWithCoordinates, {
      models: externalModels,
      roteiroOverlay: { start: null, suggestionPath: null, radiusCircle: { center: { lat: -22.94, lng: -43.18 }, meters: 40 }, anchor: { lat: -22.941, lng: -43.181 } },
    });

    expect(L.circle).toHaveBeenCalledWith([-22.94, -43.18], expect.objectContaining({ radius: 40, dashArray: "6 8" }));
    // The anchor uses the SAME vehicle icon as the route start (decision 08/07).
    expect(L.marker).toHaveBeenCalledWith([-22.941, -43.181], expect.anything());
  });

  it("the anchor car is DRAGGABLE only when anchorDraggable (the draft); dragend emits the dropped coordinate (RF-006.5/.16)", () => {
    const onAnchorDragEnd = vi.fn();
    renderRouteMap(mockRowsWithCoordinates, {
      models: externalModels,
      onAnchorDragEnd,
      roteiroOverlay: { start: null, suggestionPath: null, anchor: { lat: -22.941, lng: -43.181 }, anchorDraggable: true },
    });

    // The anchor marker asks Leaflet for the drag (Leaflet pauses the map pan
    // by itself during a marker drag).
    const draggableAnchor = (L.marker as ReturnType<typeof vi.fn>).mock.calls.find(
      ([latlng, options]) => Array.isArray(latlng) && latlng[0] === -22.941 && (options as { draggable?: boolean })?.draggable === true
    );
    expect(draggableAnchor).toBeTruthy();
    // …and it rises ABOVE the addresses (RF-006.19) so a member sitting on top
    // can't intercept the grab — not the usual "car parks below" z.
    expect((draggableAnchor?.[1] as { zIndexOffset?: number })?.zIndexOffset).toBeGreaterThan(200000);

    const dragends = markerMethods.on.mock.calls.filter(([event]) => event === "dragend");
    expect(dragends.length).toBeGreaterThan(0);
    (dragends[dragends.length - 1][1] as () => void)();
    // RAW coordinate out (the mock's getLatLng): street projection is the caller's.
    expect(onAnchorDragEnd).toHaveBeenCalledWith({ lat: -22.5, lng: -43.5 });
  });

  it("an expanded firmed stop SHOWS the anchor car but it does NOT drag (anchorDraggable false — RF-006.16)", () => {
    const onAnchorDragEnd = vi.fn();
    renderRouteMap(mockRowsWithCoordinates, {
      models: externalModels,
      onAnchorDragEnd,
      roteiroOverlay: { start: null, suggestionPath: null, anchor: { lat: -22.941, lng: -43.181 }, anchorDraggable: false },
    });

    // Marker created NOT draggable, and no dragend handler wired.
    expect(
      (L.marker as ReturnType<typeof vi.fn>).mock.calls.some(([latlng, options]) => Array.isArray(latlng) && latlng[0] === -22.941 && (options as { draggable?: boolean })?.draggable === true)
    ).toBe(false);
    expect(markerMethods.on.mock.calls.filter(([event]) => event === "dragend").length).toBe(0);
  });

  it("does NOT refit when the models change identity with the same keys (candidate toggles)", () => {
    const { rerender } = render(<RouteMap rows={mockRowsWithCoordinates} interaction={collapsed} onInteractionChange={vi.fn()} models={externalModels} />);
    expect(mapMethods.fitBounds).toHaveBeenCalledTimes(1);

    // Same keys, new array/objects (a candidate toggle re-colors markers only).
    const recolored = externalModels.map((model) => ({ ...model, iconProps: { ...model.iconProps, selected: true } }));
    rerender(<RouteMap rows={mockRowsWithCoordinates} interaction={collapsed} onInteractionChange={vi.fn()} models={recolored} />);
    expect(mapMethods.fitBounds).toHaveBeenCalledTimes(1);

    // A stop commits (keys change) → refit is expected.
    rerender(<RouteMap rows={mockRowsWithCoordinates} interaction={collapsed} onInteractionChange={vi.fn()} models={externalModels.slice(0, 1)} />);
    expect(mapMethods.fitBounds).toHaveBeenCalledTimes(2);
  });

  // ==========================================================================
  // CLEANUP
  // ==========================================================================

  it("removes the map instance on unmount", () => {
    const { unmount } = renderRouteMap();
    unmount();

    expect(mapMethods.remove).toHaveBeenCalled();
  });
});

// The 550 of the real romaneio, synthetic (TASK-BG-056): 6 packages in stop 10 at pin A, 2 in stop 11 at pin B
// (~95 m away), and the 547 written three ways at three pins, all in stop 11.
const PIN_A = { lat: -22.9841, lng: -43.2012 };
const PIN_B = { lat: Number((-22.9841 + 95 / 111_320).toFixed(7)), lng: -43.2012 };
const at547 = (north: number) => ({ lat: Number((-22.9845 + north / 111_320).toFixed(7)), lng: -43.2014 });
let seq550 = 0;
const row550 = (stop: number, address: string, pin: { lat: number; lng: number }): RowData => ({
  [COLUMN_NAMES.STOP]: stop,
  [COLUMN_NAMES.SEQUENCE]: ++seq550,
  [COLUMN_NAMES.LATITUDE]: pin.lat,
  [COLUMN_NAMES.LONGITUDE]: pin.lng,
  [COLUMN_NAMES.DESTINATION_ADDRESS]: address,
  [COLUMN_NAMES.SPX_TN]: `BRORIG${String(seq550).padStart(3, "0")}`,
});
const rows550 = (): RowData[] => {
  seq550 = 0;
  return [
    ...Array.from({ length: 6 }, (_, i) => row550(10, `Rua Visconde Teste, 550, sala ${i + 1}`, PIN_A)),
    row550(11, "Rua Visconde Teste, 550, sala 9", PIN_B),
    row550(11, "Rua Visconde Teste, 550, sala 10", PIN_B),
    row550(11, "Rua Visconde Teste, 547, sala 1", at547(0)),
    row550(11, "Rua Visconde Teste 547 lj L, Lj L", at547(5)),
    row550(11, "Rua Visconde Teste, 547, 547, sala 702", at547(10)),
  ];
};

describe("Original over the canonical address identity (TASK-BG-056)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the occurrence pin with a divergence warning without merging original stop markers", () => {
    const rows = rows550();
    const { rerender } = renderRouteMap(rows);
    // Collapsed: one square per spreadsheet stop, the 550 in two stops is not merged into one marker.
    expect(vi.mocked(L.marker)).toHaveBeenCalledTimes(2);

    vi.clearAllMocks();
    rerender(<RouteMap rows={rows} interaction={{ expandedStopKey: "1", selectedAddressKey: null }} onInteractionChange={vi.fn()} />);
    const positions = vi.mocked(L.marker).mock.calls.map(([latLng]) => latLng);
    expect(positions).toContainEqual([PIN_B.lat, PIN_B.lng]);
    const tooltips = markerMethods.bindTooltip.mock.calls.map(([html]) => String(html));
    expect(tooltips.some((html) => html.includes(UI_LABELS.MAP_PANEL.ITEM.PIN_DIVERGENCE_TITLE))).toBe(true);
  });
});
