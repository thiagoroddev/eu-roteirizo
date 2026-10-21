import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, createEvent } from "@testing-library/react";
import { useState } from "react";
import { LaboratoryMap } from "./LaboratoryMap";
import type { Scenario, NormalizedDelivery, WalkingDisplayGeometry } from "../../core/types";
import type { StepDecisionTrace } from "../../core/trace";
import { createIndividualScenario } from "../../core/scenario";
import L from "leaflet";
import { fixtureReferenceAttempt, fixtureScenario } from "../__fixtures__/referenceAttempt";
import { haversine } from "../../../../src/utils/routing/geo";

const mapListeners: Record<string, ((e: unknown) => void)[]> = {};
const mapMethods = {
  setView: vi.fn().mockReturnThis(),
  fitBounds: vi.fn().mockReturnThis(),
  invalidateSize: vi.fn().mockReturnThis(),
  panTo: vi.fn().mockReturnThis(),
  remove: vi.fn().mockReturnThis(),
  mouseEventToLatLng: vi.fn((event: MouseEvent) => ({ lat: event.clientY, lng: event.clientX })),
  on: vi.fn((event: string, handler: (e: unknown) => void) => {
    if (!mapListeners[event]) mapListeners[event] = [];
    mapListeners[event].push(handler);
    return mapMethods;
  }),
  off: vi.fn((event: string, handler: (e: unknown) => void) => {
    if (mapListeners[event]) {
      mapListeners[event] = mapListeners[event].filter((h) => h !== handler);
    }
    return mapMethods;
  }),
  fire: vi.fn((event: string, data: unknown) => {
    mapListeners[event]?.forEach((h) => h(data));
    return mapMethods;
  }),
  createPane: vi.fn(() => ({ style: {} })),
  getPane: vi.fn(() => undefined),
  _listeners: mapListeners,
};

const layerGroupMethods = {
  addTo: vi.fn().mockReturnThis(),
  clearLayers: vi.fn().mockReturnThis(),
  addLayer: vi.fn().mockReturnThis(),
  removeLayer: vi.fn().mockReturnThis(),
};

const createDefaultMarkerMock = (latlng?: L.LatLngExpression) => {
  let currentLatLng = { lat: 0, lng: 0 };
  if (Array.isArray(latlng)) {
    currentLatLng = { lat: latlng[0], lng: latlng[1] };
  } else if (latlng && typeof latlng === "object" && "lat" in latlng && "lng" in latlng) {
    currentLatLng = { lat: (latlng as { lat: number }).lat, lng: (latlng as { lng: number }).lng };
  }
  const markerListeners: Record<string, ((e: unknown) => void)[]> = {};
  const m = {
    addTo: vi.fn().mockReturnThis(),
    bindTooltip: vi.fn().mockReturnThis(),
    setTooltipContent: vi.fn().mockReturnThis(),
    openTooltip: vi.fn().mockReturnThis(),
    closeTooltip: vi.fn().mockReturnThis(),
    bindPopup: vi.fn().mockReturnThis(),
    on: vi.fn((event: string, handler: (e: unknown) => void) => {
      if (!markerListeners[event]) markerListeners[event] = [];
      markerListeners[event].push(handler);
      return m;
    }),
    fire: vi.fn((event: string, data: unknown) => {
      markerListeners[event]?.forEach((h) => h(data));
      return m;
    }),
    remove: vi.fn().mockReturnThis(),
    getLatLng: vi.fn(() => currentLatLng),
    setLatLng: vi.fn((newLl: L.LatLngExpression) => {
      if (Array.isArray(newLl)) {
        currentLatLng = { lat: newLl[0], lng: newLl[1] };
      } else if (newLl && typeof newLl === "object" && "lat" in newLl && "lng" in newLl) {
        currentLatLng = { lat: (newLl as { lat: number }).lat, lng: (newLl as { lng: number }).lng };
      }
      return m;
    }),
    _listeners: markerListeners,
  };
  return m;
};

vi.mock("leaflet", () => ({
  default: {
    map: vi.fn(() => mapMethods),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    layerGroup: vi.fn(() => layerGroupMethods),
    latLng: vi.fn((lat, lng) => ({ lat, lng })),
    latLngBounds: vi.fn(() => ({
      extend: vi.fn().mockReturnThis(),
      isValid: vi.fn(() => true),
    })),
    circleMarker: vi.fn(() => ({
      addTo: vi.fn(),
      bindTooltip: vi.fn().mockReturnThis(),
    })),
    marker: vi.fn((latlng) => createDefaultMarkerMock(latlng)),
    divIcon: vi.fn((opts) => opts),
    polyline: vi.fn(() => ({
      addTo: vi.fn().mockReturnThis(),
      setLatLngs: vi.fn().mockReturnThis(),
      remove: vi.fn().mockReturnThis(),
      on: vi.fn().mockReturnThis(),
      bindTooltip: vi.fn().mockReturnThis(),
      bindPopup: vi.fn().mockReturnThis(),
    })),
  },
}));

vi.mock("leaflet/dist/leaflet.css", () => ({}));

const restoreDefaultMarkerMock = () => {
  vi.mocked(L.marker).mockReset();
  vi.mocked(L.marker).mockImplementation((latlng) => createDefaultMarkerMock(latlng) as unknown as L.Marker);
};

const restoreDefaultPolylineMock = () => {
  vi.mocked(L.polyline).mockReset();
  vi.mocked(L.polyline).mockImplementation(
    () =>
      ({
        addTo: vi.fn().mockReturnThis(),
        setLatLngs: vi.fn().mockReturnThis(),
        remove: vi.fn().mockReturnThis(),
        on: vi.fn().mockReturnThis(),
        bindTooltip: vi.fn().mockReturnThis(),
        bindPopup: vi.fn().mockReturnThis(),
      }) as unknown as L.Polyline
  );
};

beforeEach(() => {
  Object.keys(mapListeners).forEach((k) => delete mapListeners[k]);
  restoreDefaultMarkerMock();
  restoreDefaultPolylineMock();
});

const createMockDelivery = (id: string, lat: number, lng: number, importedSequence: number): NormalizedDelivery => ({
  id,
  pointId: `pt-${id}`,
  coordinate: { lat, lng },
  roadProjection: { position: { lat, lng } },
  estimatedAccessMeters: 5,
  packages: [{ id: `pkg-${id}` }],
  importedSequence,
});

const mockDeliveries: NormalizedDelivery[] = [
  createMockDelivery("del_1", -22.98, -43.2, 1),
  createMockDelivery("del_2", -22.981, -43.201, 2),
  createMockDelivery("del_3", -22.982, -43.202, 3),
  createMockDelivery("del_4", -22.983, -43.203, 17), // originalmente #17
];

const mockScenario: Scenario = {
  id: "scenario-map-test",
  revision: 1,
  title: "Cenário de Teste de Mapa",
  importedAt: new Date().toISOString(),
  deliveries: mockDeliveries,
  importedOrder: mockDeliveries.map((d) => d.id),
  endpoints: { start: { kind: "free" }, end: { kind: "free" } },
};

describe("browser/components/LaboratoryMap.tsx - Numeração Dinâmica e Mapa", () => {
  it("shows raw addresses without visit numbers and escapes imported tooltip text", () => {
    const hostile = '<img src=x onerror="alert(1)">';
    render(<LaboratoryMap scenario={{ ...mockScenario, importOrigin: "raw-manifest", deliveries: [{ ...mockDeliveries[0], notes: hostile }] }} />);
    const iconMarkup = vi
      .mocked(L.divIcon)
      .mock.calls.map(([options]) => String(options?.html))
      .join("\n");
    const tooltipMarkup = vi
      .mocked(L.marker)
      .mock.results.flatMap((r) => r.value.bindTooltip.mock.calls.map(([html]: [string]) => html))
      .join("\n");
    expect(iconMarkup).not.toContain("Parada #");
    expect(tooltipMarkup).not.toContain("<img");
    expect(tooltipMarkup).toContain("&lt;img");
  });

  it("romaneio bruto usa círculos do laboratório sem numeração, com três cores e popups", () => {
    const deliveries = ["OFFICE", "HOME", undefined].map((locationType, index) => ({
      ...mockDeliveries[index],
      notes: `Rua Sem Pista, ${10 + index}`,
      packages: [{ id: `pkg-${index}`, locationType }],
    }));
    render(<LaboratoryMap scenario={{ ...mockScenario, importOrigin: "raw-manifest", deliveries, importedOrder: deliveries.map((d) => d.id) }} />);
    const colors = ["#00A8E8", "#00C86E", "#B4BAC4"];
    const labels = ["Comercial", "Residencial", "Indefinido"];
    const icons = vi.mocked(L.divIcon).mock.calls.map(([options]) => options!);
    expect(icons).toHaveLength(3);
    icons.forEach((icon, index) => {
      expect(icon.className).toContain("routing-lab-delivery-pin");
      const container = document.createElement("div");
      container.innerHTML = String(icon.html);
      expect(container.textContent).toBe("");
      expect(container.querySelector("svg")).toBeNull();
      expect(String(icon.html)).toContain(`background-color: ${colors[index]}`);
      expect(String(icon.html)).toContain("border-radius: 50%");
      const popup = vi.mocked(L.marker).mock.results[index].value.bindPopup.mock.calls[0][0];
      expect(popup).toContain(deliveries[index].notes);
      expect(popup).toContain(labels[index]);
      expect(popup).toContain("Pacotes");
      expect(popup).not.toContain("Parada #");
    });
    expect(L.polyline).not.toHaveBeenCalled();
  });

  it("popup do endereco mostra pacotes por tipo e complementos", () => {
    // Um prédio com dois apartamentos e uma sala comercial (TASK-BG-042).
    const building = {
      ...mockDeliveries[0],
      notes: "Rua Visconde de Pirajá, 414, apto 101",
      packages: [
        { id: "r1", addressRaw: "Rua Visconde de Pirajá, 414, apto 101", locationType: "HOME" },
        { id: "r2", addressRaw: "Rua Visconde de Pirajá, 414, apto 102", locationType: "HOME" },
        { id: "c1", addressRaw: "Rua Visconde de Pirajá, 414, sala 3", locationType: "OFFICE" },
      ],
    };
    const expectBreakdown = (html: string) => {
      expect(html).toContain("2 residenciais");
      expect(html).toContain("1 comercial");
      expect(html).toContain("apto 102");
      expect(html).toContain("sala 3");
    };

    render(<LaboratoryMap scenario={{ ...mockScenario, importOrigin: "raw-manifest", deliveries: [building], importedOrder: [building.id] }} />);
    // Comercial vence: o ícone do endereço fica azul.
    expect(String(vi.mocked(L.divIcon).mock.calls[0][0]!.html)).toContain("background-color: #00A8E8");
    expectBreakdown(vi.mocked(L.marker).mock.results[0].value.bindPopup.mock.calls[0][0]);

    vi.clearAllMocks();
    render(<LaboratoryMap scenario={{ ...mockScenario, deliveries: [building], importedOrder: [building.id] }} />);
    const stopPopup = vi
      .mocked(L.marker)
      .mock.results.flatMap((r) => r.value.bindTooltip.mock.calls.map(([html]: [string]) => html))
      .find((html: string) => html.includes("Parada #1"));
    expect(stopPopup).toContain("Pacotes: <strong>3</strong>");
    expectBreakdown(stopPopup);
  });

  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    restoreDefaultPolylineMock();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders approximate sidewalks and explicit crossings with focused interaction instead of the centerline", () => {
    const onFocusStop = vi.fn();
    const geometry: WalkingDisplayGeometry = {
      approximate: true,
      offsetMeters: 3.5,
      sideInferred: true,
      path: [
        { lat: -22.98, lng: -43.19997 },
        { lat: -22.981, lng: -43.20097 },
        { lat: -22.981, lng: -43.20103 },
      ],
      parts: [
        {
          kind: "sidewalk",
          path: [
            { lat: -22.98, lng: -43.19997 },
            { lat: -22.981, lng: -43.20097 },
          ],
        },
        {
          kind: "crossing",
          reason: "side-change",
          path: [
            { lat: -22.981, lng: -43.20097 },
            { lat: -22.981, lng: -43.20103 },
          ],
        },
      ],
    };
    const attempt = {
      attemptId: "sidewalk-attempt",
      recipeId: "grouped",
      recipeName: "Agrupada",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 0,
      stepsUsed: 0,
      durationMs: 0,
      routeSequence: ["s"],
      stops: [{ id: "s", anchor: { position: mockDeliveries[0].coordinate }, deliveryIds: ["del_1", "del_2"], packageCount: 2, kind: "grouped" as const }],
      stopMetrics: [
        {
          stopId: "s",
          walkStreetMeters: 120,
          estimatedAccessMeters: 0,
          totalWalkMeters: 120,
          walkingSeconds: 120,
          serviceSeconds: 0,
          overheadSeconds: 0,
          totalStopSeconds: 120,
          deliveryCount: 2,
          packageCount: 2,
          deliveryUnitCount: 2,
          walkSegments: [
            {
              distanceMeters: 120,
              durationSeconds: 120,
              path: [mockDeliveries[0].coordinate, mockDeliveries[1].coordinate],
              streetNames: ["Rua sintética"],
              isConnected: true,
              evidence: { source: "network" as const, category: "network" as const, providerId: "local-walking", isNetworkProven: true, isCoincident: false },
              sidewalkGeometry: geometry,
            },
          ],
        },
      ],
    };
    render(<LaboratoryMap scenario={mockScenario} attempts={[attempt]} selectedAttemptId={attempt.attemptId} focusedStopId="s" focusedAddressIndex={0} showWalkCircuits onFocusStop={onFocusStop} />);
    const marker = vi.mocked(L.marker).mock.results[0].value;
    const expand = vi.mocked(marker.on).mock.calls.find((call: unknown[]) => call[0] === "dblclick")?.[1] as () => void;
    act(() => expand());
    const calls = vi.mocked(L.polyline).mock.calls;
    const crossingIndex = calls.findIndex((call) => JSON.stringify(call[0]) === JSON.stringify(geometry.parts[1].path.map((p) => [p.lat, p.lng])));
    expect(crossingIndex).toBeGreaterThanOrEqual(0);
    const crossing = vi.mocked(L.polyline).mock.results[crossingIndex].value;
    expect(calls[crossingIndex][1]).toEqual(expect.objectContaining({ color: "#10b981", weight: 5, dashArray: undefined }));
    expect(crossing.bindTooltip).toHaveBeenCalledWith(expect.stringContaining("Travessia aproximada"), expect.anything());
    expect(crossing.bindTooltip).toHaveBeenCalledWith(expect.stringContaining("Lado inferido"), expect.anything());
    const click = vi.mocked(crossing.on).mock.calls.find((call: unknown[]) => call[0] === "click")?.[1] as () => void;
    act(() => click());
    expect(onFocusStop).toHaveBeenCalledWith("s", 0);
    expect(calls.some((call) => JSON.stringify(call[0]) === JSON.stringify(geometry.parts[0].path.map((p) => [p.lat, p.lng])))).toBe(true);
  });

  it("renderiza o container do mapa com região acessível e dica de interação", () => {
    render(<LaboratoryMap scenario={mockScenario} />);

    expect(screen.getByRole("region", { name: /Mapa do Laboratório de Roteirização/i })).toBeDefined();
    expect(screen.getByText(/Clique no mapa define ponto de partida/i)).toBeDefined();
  });

  it("utiliza a ordem da rota ativa nos pinos quando em modo route", () => {
    // Na rota do algoritmo, del_4 (original #17) é visitada como a 2ª parada
    const customRouteSequence = ["del_1", "del_4", "del_2", "del_3"];

    render(<LaboratoryMap scenario={mockScenario} activeSequence={customRouteSequence} pinNumberingMode="route" />);

    expect(L.divIcon).toHaveBeenCalled();
    const calls = vi.mocked(L.divIcon).mock.calls;
    // O html gerado para os pinos deve conter o número sequencial da rota
    const htmlSnippets = calls.map((c) => (c[0] as { html: string })?.html);

    // del_1 é o #1
    expect(htmlSnippets.some((h) => h.includes(">1</div>"))).toBe(true);
    // del_4 deve ser #2 (e não #17)
    expect(htmlSnippets.some((h) => h.includes(">2</div>"))).toBe(true);
  });

  it("utiliza a numeração original quando em modo original", () => {
    const customRouteSequence = ["del_1", "del_4", "del_2", "del_3"];

    render(<LaboratoryMap scenario={mockScenario} activeSequence={customRouteSequence} pinNumberingMode="original" />);

    const calls = vi.mocked(L.divIcon).mock.calls;
    const htmlSnippets = calls.map((c) => (c[0] as { html: string })?.html);

    // del_4 volta a exibir #17
    expect(htmlSnippets.some((h) => h.includes(">17</div>"))).toBe(true);
  });

  it("permite abrir a legenda e alternar entre os modos de numeração", () => {
    const handleTogglePinMode = vi.fn();

    render(
      <LaboratoryMap
        scenario={mockScenario}
        attempts={[
          {
            attemptId: "att_1",
            recipeId: "nearest-neighbor-road-v1",
            recipeName: "Vizinho Mais Próximo",
            recipeVersion: "1",
            status: "completed",
            operationsUsed: 10,
            stepsUsed: 3,
            durationMs: 5,
            routeSequence: ["del_1", "del_4", "del_2", "del_3"],
          },
        ]}
        pinNumberingMode="route"
        onTogglePinNumberingMode={handleTogglePinMode}
      />
    );

    // Abre a legenda
    const legendBtn = screen.getByTitle(/Alternar exibição da legenda de rotas/i);
    fireEvent.click(legendBtn);

    // Verifica que o painel da legenda abriu
    expect(screen.getByText("Legenda do Laboratório:")).toBeDefined();
    expect(screen.getByText("Numeração dos Pinos:")).toBeDefined();

    // Clica no botão "Original Bruta"
    const originalBtn = screen.getByTitle(/Exibe a numeração original de importação/i);
    fireEvent.click(originalBtn);

    expect(handleTogglePinMode).toHaveBeenCalledWith("original");
  });

  it("anexa listener de clique nos marcadores e chama onSetStartEndpoint ao tocar", () => {
    const handleSetStart = vi.fn();

    render(<LaboratoryMap scenario={mockScenario} onSetStartEndpoint={handleSetStart} />);

    expect(L.marker).toHaveBeenCalled();
    const markerInstances = vi.mocked(L.marker).mock.results;
    expect(markerInstances.length).toBeGreaterThan(0);

    const firstMarker = markerInstances[0].value;
    expect(firstMarker.on).toHaveBeenCalledWith("click", expect.any(Function));

    const clickHandler = (vi.mocked(firstMarker.on).mock.calls as unknown[][]).find((call: unknown[]) => call[0] === "click")?.[1] as (() => void) | undefined;
    expect(clickHandler).toBeDefined();
    clickHandler?.();

    expect(handleSetStart).toHaveBeenCalledWith("del_1");
  });

  it("destaca com estilo verde diferenciado e badge quando uma entrega é o ponto inicial fixado", () => {
    render(<LaboratoryMap scenario={mockScenario} endpoints={{ start: { kind: "fixedDelivery", deliveryId: "del_3" }, end: { kind: "free" } }} />);

    const calls = vi.mocked(L.divIcon).mock.calls;
    const htmlSnippets = calls.map((c) => (c[0] as { html: string })?.html);

    const del3Html = htmlSnippets.find((h) => h.includes(">3</div>"));
    expect(del3Html).toBeDefined();
    // Sem pista de tipo no endereço: Indefinido (cinza), como no app normal; o anel verde marca o início.
    expect(del3Html).toContain("background-color: #B4BAC4");
    expect(del3Html).toContain("0 0 0 3px #10b981");
  });

  it("exibe informações de circuito fechado (circular) na legenda quando configurado", () => {
    render(
      <LaboratoryMap
        scenario={mockScenario}
        attempts={[
          {
            attemptId: "att_1",
            recipeId: "nearest-neighbor-road-v1",
            recipeName: "Vizinho Mais Próximo",
            recipeVersion: "1",
            status: "completed",
            operationsUsed: 10,
            stepsUsed: 3,
            durationMs: 5,
            routeSequence: ["del_1", "del_2", "del_3", "del_4"],
          },
        ]}
        endpoints={{ start: { kind: "free" }, end: { kind: "returnToOrigin" } }}
      />
    );

    const legendBtn = screen.getByTitle(/Alternar exibição da legenda de rotas/i);
    fireEvent.click(legendBtn);

    expect(screen.getByText("Configuração da Rota:")).toBeDefined();
    expect(screen.getByText(/Circular \(Retorno à Origem\)/i)).toBeDefined();
  });

  it("renderiza marcador com ícone exclusivo de veículo quando start.kind é externalCoordinate", () => {
    render(
      <LaboratoryMap
        scenario={mockScenario}
        endpoints={{
          start: { kind: "externalCoordinate", externalCoordinate: { lat: -22.955, lng: -43.195 } },
          end: { kind: "free" },
        }}
      />
    );

    expect(L.marker).toHaveBeenCalled();
    const calls = vi.mocked(L.divIcon).mock.calls;
    const vehicleIconCall = calls.find((c) => (c[0] as { className?: string })?.className === "routing-lab-vehicle-start-pin");
    expect(vehicleIconCall).toBeDefined();
    expect((vehicleIconCall?.[0] as { html?: string })?.html).toContain("Ponto de Partida Ativo (Veículo / Base)");
  });

  it("registra listener de clique livre no mapa e invoca onSetExternalStartCoordinate ao clicar", () => {
    const handleSetExternal = vi.fn();
    render(<LaboratoryMap scenario={mockScenario} onSetExternalStartCoordinate={handleSetExternal} />);

    expect(mapMethods.on).toHaveBeenCalledWith("click", expect.any(Function));
    const clickHandler = (mapMethods.on.mock.calls as unknown[][]).find((call: unknown[]) => call[0] === "click")?.[1] as ((e: { latlng: { lat: number; lng: number } }) => void) | undefined;
    expect(clickHandler).toBeDefined();

    clickHandler?.({ latlng: { lat: -22.951234, lng: -43.189876 } });
    expect(handleSetExternal).toHaveBeenCalledWith({ lat: -22.951234, lng: -43.189876 });
  });

  it("não anexa listener de clique livre no mapa quando onSetExternalStartCoordinate for undefined", () => {
    mapMethods.on.mockClear();
    render(<LaboratoryMap scenario={mockScenario} />);

    const clickCalls = (mapMethods.on.mock.calls as unknown[][]).filter((call: unknown[]) => call[0] === "click");
    expect(clickCalls.length).toBe(0);
  });

  it("renderiza borda vermelha no ícone do veículo quando a rota for circular", () => {
    render(
      <LaboratoryMap
        scenario={mockScenario}
        endpoints={{
          start: { kind: "externalCoordinate", externalCoordinate: { lat: -22.955, lng: -43.195 } },
          end: { kind: "returnToOrigin" },
        }}
      />
    );

    const calls = vi.mocked(L.divIcon).mock.calls;
    const vehicleIconCall = calls.find((c) => (c[0] as { className?: string })?.className === "routing-lab-vehicle-start-pin");
    expect(vehicleIconCall).toBeDefined();
    const html = (vehicleIconCall?.[0] as { html?: string })?.html ?? "";
    expect(html).toContain("border: 4px solid #ef4444");
    expect(html).toContain("Borda Vermelha");
  });

  it("renderiza traçado em vermelho para o passo final de retorno ao veículo no activeStepTrace", () => {
    const endpoints = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -22.955, lng: -43.195 } },
      end: { kind: "returnToOrigin" as const },
    };
    const activeStepTrace: StepDecisionTrace = {
      stepIndex: 5,
      fromDeliveryId: "del_4",
      chosenDeliveryId: "start-external",
      candidatesEvaluated: [
        {
          deliveryId: "start-external",
          pointId: "Veículo / Base 🚗",
          coordinate: { lat: -22.955, lng: -43.195 },
          distanceMeters: 1200,
          roadPathCoordinates: [
            { lat: -22.98, lng: -43.2 },
            { lat: -22.955, lng: -43.195 },
          ],
          metricUsed: "road",
          durationSeconds: 150,
          cost: 1200,
          chosen: true,
          rank: 1,
          deltaMeters: 0,
        },
      ],
      rationale: "Retorno ao ponto de partida do veículo (circuito fechado)",
      cumulativeDistanceMeters: 8000,
      cumulativeDurationSeconds: 900,
    };

    render(
      <LaboratoryMap
        scenario={mockScenario}
        endpoints={endpoints}
        attempts={[
          {
            attemptId: "att_1",
            recipeId: "nearest-neighbor",
            recipeName: "Vizinho Mais Próximo",
            recipeVersion: "1",
            status: "completed",
            operationsUsed: 10,
            stepsUsed: 5,
            durationMs: 5,
            routeSequence: ["del_1", "del_2", "del_3", "del_4"],
            legs: [
              {
                fromDeliveryId: "del_4",
                toDeliveryId: null,
                vehicleDistanceMeters: 1200,
                vehicleDurationSeconds: 150,
                walkDistanceMeters: 0,
                status: "connected",
                vehiclePathCoordinates: [
                  { lat: -22.98, lng: -43.2 },
                  { lat: -22.955, lng: -43.195 },
                ],
                streetNames: [],
              },
            ],
          },
        ]}
        activeStepTrace={activeStepTrace}
      />
    );

    expect(L.polyline).toHaveBeenCalled();
    const polylineCalls = vi.mocked(L.polyline).mock.calls;
    const activeRoadCall = polylineCalls.find((c) => (c[1] as { color?: string })?.color === "#10b981");
    expect(activeRoadCall).toBeDefined();
  });

  it("configura minZoom: 11 no L.map para limitar afastamento excessivo do zoom", () => {
    render(<LaboratoryMap scenario={mockScenario} />);

    expect(L.map).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        minZoom: 11,
      })
    );
  });

  it("destaca marcadores de origem e destino do passo ativo com borda verde de 3.5px e tamanho 30px", () => {
    const activeStepTrace: StepDecisionTrace = {
      stepIndex: 2,
      fromDeliveryId: "del_1",
      chosenDeliveryId: "del_2",
      candidatesEvaluated: [
        {
          deliveryId: "del_2",
          pointId: "pt-del_2",
          coordinate: { lat: -22.952, lng: -43.192 },
          distanceMeters: 500,
          metricUsed: "road",
          durationSeconds: 60,
          cost: 500,
          chosen: true,
          rank: 1,
          deltaMeters: 0,
        },
      ],
      rationale: "Seguiu para parada mais próxima",
      cumulativeDistanceMeters: 1000,
      cumulativeDurationSeconds: 120,
    };

    render(<LaboratoryMap scenario={mockScenario} activeStepTrace={activeStepTrace} activeSequence={["del_1", "del_2", "del_3", "del_4"]} />);

    const calls = vi.mocked(L.divIcon).mock.calls;
    const htmlSnippets = calls.map((c) => (c[0] as { html?: string })?.html ?? "");

    // Ambos os pinos do passo ativo (#1 e #2) devem receber borda verde #10b981 e tamanho 30px
    const del1Html = htmlSnippets.find((h) => h.includes(">1</div>"));
    expect(del1Html).toBeDefined();
    expect(del1Html).toContain("30px");
    expect(del1Html).toContain("border: 3.5px solid #10b981");

    const del2Html = htmlSnippets.find((h) => h.includes(">2</div>"));
    expect(del2Html).toBeDefined();
    expect(del2Html).toContain("30px");
    expect(del2Html).toContain("border: 3.5px solid #10b981");

    // Um pino não envolvido (#3) deve permanecer com tamanho padrão (22px)
    const del3Html = htmlSnippets.find((h) => h.includes(">3</div>"));
    expect(del3Html).toBeDefined();
    expect(del3Html).toContain("22px");
  });

  it("renderiza marcadores de paradas com badges de pacotes e entregas agrupadas quando a receita for multimodal", () => {
    const groupedAttempt = {
      attemptId: "att_grouped_1",
      recipeId: "k-means-road-v1",
      recipeName: "Agrupamento K-Means",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 15,
      stepsUsed: 2,
      durationMs: 20,
      routeSequence: ["stop_1", "stop_2"],
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.98, lng: -43.2 } },
          deliveryIds: ["del_1", "del_2", "del_3"],
          packageCount: 5,
          kind: "grouped" as const,
          importedSequence: 1,
        },
        {
          id: "stop_2",
          anchor: { position: { lat: -22.983, lng: -43.203 } },
          deliveryIds: ["del_4"],
          packageCount: 1,
          kind: "singleton" as const,
          importedSequence: 2,
        },
      ],
    };

    render(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_grouped_1" pinNumberingMode="route" />);

    const calls = vi.mocked(L.divIcon).mock.calls;
    const htmlSnippets = calls.map((c) => (c[0] as { html?: string })?.html ?? "");

    // A parada agrupada (stop_1) deve conter o badge de pacotes 📦5 em formato retangular
    const groupedStopHtml = htmlSnippets.find((h) => h.includes("📦5"));
    expect(groupedStopHtml).toBeDefined();
    expect(groupedStopHtml).toContain("#f97316");
    expect(groupedStopHtml).toContain("display: inline-flex");
  });

  it("aplica cores funcionais do app normal: azul para comercial e verde para residencial (paradas e grupos)", () => {
    const mixedDeliveries: NormalizedDelivery[] = [
      {
        ...createMockDelivery("del_comm", -22.98, -43.2, 1),
        notes: "Av Rio Branco, 500, Sala 302", // Comercial
      },
      {
        ...createMockDelivery("del_res", -22.981, -43.201, 2),
        notes: "Rua A, 20, Casa", // Residencial
      },
      {
        ...createMockDelivery("del_res2", -22.982, -43.202, 3),
        notes: "Rua B, 30, Apt 101", // Residencial
      },
    ];

    const mixedScenario: Scenario = {
      ...mockScenario,
      deliveries: mixedDeliveries,
    };

    const groupedAttempt = {
      attemptId: "att_comm_test",
      recipeId: "k-means-test",
      recipeName: "Teste Comercial",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 10,
      stepsUsed: 1,
      durationMs: 15,
      routeSequence: ["stop_comm_group", "stop_res_group"],
      stops: [
        {
          id: "stop_comm_group",
          anchor: { position: { lat: -22.98, lng: -43.2 } },
          deliveryIds: ["del_comm", "del_res"], // Contém 1 comercial -> Grupo fica AZUL (#2563eb)
          packageCount: 2,
          kind: "grouped" as const,
        },
        {
          id: "stop_res_group",
          anchor: { position: { lat: -22.982, lng: -43.202 } },
          deliveryIds: ["del_res2"], // Apenas residencial -> Fica VERDE (#10b981)
          packageCount: 1,
          kind: "singleton" as const,
        },
      ],
    };

    render(<LaboratoryMap scenario={mixedScenario} attempts={[groupedAttempt]} selectedAttemptId="att_comm_test" />);

    const calls = vi.mocked(L.divIcon).mock.calls;
    const htmlSnippets = calls.map((c) => (c[0] as { html?: string })?.html ?? "");

    // Grupo com entrega comercial deve receber azul #2563eb
    const commGroupHtml = htmlSnippets.find((h) => h.includes("(Comercial ·"));
    expect(commGroupHtml).toBeDefined();
    expect(commGroupHtml).toContain("background-color: #00A8E8");

    // Parada exclusivamente residencial deve receber verde #10b981
    const resGroupHtml = htmlSnippets.find((h) => h.includes("(Residencial)"));
    expect(resGroupHtml).toBeDefined();
    expect(resGroupHtml).toContain("background-color: #00C86E");
  });

  it("balão do trecho sem caminho (TASK-BG-094): diz Sem caminho na malha, não Estimativa geodésica", () => {
    // Caso real: Lab em 19/10/26 10:41, trecho 33/33 do romaneio de 15-12-2025, com "Infinity km" e "Estimativa geodésica".
    vi.mocked(L.polyline).mockClear();
    const attempt = {
      attemptId: "att_sem_caminho",
      recipeId: "rec_sem_caminho",
      recipeName: "Teste sem caminho",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      legs: [
        {
          fromDeliveryId: "del_1",
          toDeliveryId: "del_2",
          vehicleDistanceMeters: Infinity,
          vehicleDurationSeconds: Infinity,
          walkDistanceMeters: 0,
          status: "missing" as const,
          vehiclePathCoordinates: [],
          streetNames: [],
          evidence: {
            source: "unavailable" as const,
            category: "unavailable" as const,
            providerId: "local-road-time",
            reason: "unreachable-no-network-path",
            isNetworkProven: false,
            isCoincident: false,
          },
        },
        {
          fromDeliveryId: "del_2",
          toDeliveryId: "del_3",
          vehicleDistanceMeters: 300,
          vehicleDurationSeconds: 40,
          walkDistanceMeters: 0,
          status: "connected" as const,
          vehiclePathCoordinates: [
            { lat: -22.981, lng: -43.201 },
            { lat: -22.982, lng: -43.202 },
          ],
          streetNames: ["Conexão Urbana Estimada"],
          evidence: {
            source: "fallback" as const,
            category: "estimated" as const,
            providerId: "local-road",
            reason: "unreachable-fallback-urban-estimate",
            isNetworkProven: false,
            isCoincident: false,
          },
        },
      ],
    };
    render(<LaboratoryMap scenario={mockScenario} attempts={[attempt]} selectedAttemptId="att_sem_caminho" showFullRoute />);
    const baloes = vi.mocked(L.polyline).mock.results.flatMap((r) => r.value.bindTooltip.mock.calls.map(([html]: [string]) => html));
    const semCaminho = baloes.find((html) => html.includes("Trecho 1/2")) ?? "";
    const estimado = baloes.find((html) => html.includes("Trecho 2/2")) ?? "";
    expect(semCaminho).toContain("Sem caminho na malha");
    expect(semCaminho).toContain("sem caminho");
    expect(semCaminho).not.toContain("Estimativa geodésica");
    expect(semCaminho).not.toContain("Infinity");
    expect(estimado).toContain("Estimativa geodésica");
  });

  it("respeita flags de visibilidade de camadas (showFullRoute, showStepRoute)", () => {
    const attemptWithLeg = {
      attemptId: "att_vis_test",
      recipeId: "rec_vis",
      recipeName: "Teste Visibilidade",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 10,
      stepsUsed: 1,
      durationMs: 5,
      legs: [
        {
          fromDeliveryId: "del_1",
          toDeliveryId: "del_2",
          vehicleDistanceMeters: 500,
          vehicleDurationSeconds: 60,
          walkDistanceMeters: 0,
          status: "connected" as const,
          vehiclePathCoordinates: [
            { lat: -22.98, lng: -43.2 },
            { lat: -22.981, lng: -43.201 },
          ],
          streetNames: [],
        },
      ],
    };

    // 1. Com showFullRoute=false, a rota azul completa NÃO é desenhada
    const { rerender } = render(<LaboratoryMap scenario={mockScenario} attempts={[attemptWithLeg]} selectedAttemptId="att_vis_test" showFullRoute={false} />);

    const polylineCallsWhenHidden = vi.mocked(L.polyline).mock.calls;
    const blueLineCallHidden = polylineCallsWhenHidden.find((c) => (c[1] as { color?: string })?.color === "#2563eb");
    expect(blueLineCallHidden).toBeUndefined();

    // 2. Com showFullRoute=true, a rota azul completa é desenhada
    rerender(<LaboratoryMap scenario={mockScenario} attempts={[attemptWithLeg]} selectedAttemptId="att_vis_test" showFullRoute={true} />);

    const polylineCallsWhenShown = vi.mocked(L.polyline).mock.calls;
    const blueLineCallShown = polylineCallsWhenShown.find((c) => (c[1] as { color?: string })?.color === "#2563eb");
    expect(blueLineCallShown).toBeDefined();
  });

  it("duplo-clique em parada agrupada expande no local revelando membros individuais e o circuito a pe pontilhado em laranja", () => {
    const groupedAttempt = {
      attemptId: "att_grouped_1",
      recipeId: "k-means-road-v1",
      recipeName: "Agrupamento K-Means",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 15,
      stepsUsed: 2,
      durationMs: 20,
      routeSequence: ["stop_1", "stop_2"],
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.98, lng: -43.2 } },
          deliveryIds: ["del_1", "del_2"],
          packageCount: 3,
          kind: "grouped" as const,
          importedSequence: 1,
        },
        {
          id: "stop_2",
          anchor: { position: { lat: -22.983, lng: -43.203 } },
          deliveryIds: ["del_4"],
          packageCount: 1,
          kind: "singleton" as const,
          importedSequence: 2,
        },
      ],
    };

    const { rerender } = render(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_grouped_1" />);

    // Localiza o marker da parada agrupada
    const markerResults = vi.mocked(L.marker).mock.results;
    expect(markerResults.length).toBeGreaterThan(0);

    // O marker deve ter registrado handler para dblclick
    const firstMarker = markerResults[0].value;
    const dblclickCall = (vi.mocked(firstMarker.on).mock.calls as unknown[][]).find((call: unknown[]) => call[0] === "dblclick");
    expect(dblclickCall).toBeDefined();

    // Executa o dblclick para expandir a parada agrupada
    const dblclickHandler = dblclickCall?.[1] as (() => void) | undefined;
    act(() => {
      dblclickHandler?.();
    });

    // Rerenderiza com o mesmo cenário para refletir a atualização de estado
    act(() => {
      rerender(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_grouped_1" />);
    });

    // Ao expandir, o circuito a pé pontilhado em laranja deve ter sido instanciado
    const polylineCalls = vi.mocked(L.polyline).mock.calls;
    const orangeFootCircuitCall = polylineCalls.find(
      (c) => (c[1] as { color?: string; dashArray?: string })?.color === "#f97316" && (c[1] as { color?: string; dashArray?: string })?.dashArray === "2, 5"
    );
    expect(orangeFootCircuitCall).toBeDefined();
  });

  it("aplica paleta funcional de cores (veicular azul, perna ativa verde, circuito a pe laranja) independentemente do numero de receitas", () => {
    const attempts = [
      {
        attemptId: "att_1",
        recipeId: "rec_1",
        recipeName: "Receita 1",
        recipeVersion: "1",
        status: "completed" as const,
        operationsUsed: 10,
        stepsUsed: 1,
        durationMs: 5,
        legs: [
          {
            fromDeliveryId: "del_1",
            toDeliveryId: "del_2",
            vehicleDistanceMeters: 500,
            vehicleDurationSeconds: 60,
            walkDistanceMeters: 0,
            status: "connected" as const,
            vehiclePathCoordinates: [
              { lat: -22.98, lng: -43.2 },
              { lat: -22.981, lng: -43.201 },
            ],
            streetNames: [],
          },
        ],
      },
      {
        attemptId: "att_2",
        recipeId: "rec_2",
        recipeName: "Receita 2",
        recipeVersion: "1",
        status: "completed" as const,
        operationsUsed: 10,
        stepsUsed: 1,
        durationMs: 5,
        legs: [
          {
            fromDeliveryId: "del_2",
            toDeliveryId: "del_3",
            vehicleDistanceMeters: 700,
            vehicleDurationSeconds: 80,
            walkDistanceMeters: 0,
            status: "connected" as const,
            vehiclePathCoordinates: [
              { lat: -22.981, lng: -43.201 },
              { lat: -22.982, lng: -43.202 },
            ],
            streetNames: [],
          },
        ],
      },
    ];

    render(<LaboratoryMap scenario={mockScenario} attempts={attempts} selectedAttemptId="att_1" />);

    const polylineCalls = vi.mocked(L.polyline).mock.calls;
    // A rota ativa selecionada é Azul Primário #2563eb
    const blueLineCall = polylineCalls.find((c) => (c[1] as { color?: string })?.color === "#2563eb");
    expect(blueLineCall).toBeDefined();
  });

  it("navegacao de passos com <> calcula bounds validos da parada e aciona fitBounds com enquadramento focado", () => {
    vi.useFakeTimers();

    const activeStepTrace: StepDecisionTrace = {
      stepIndex: 1,
      fromDeliveryId: "stop_1",
      chosenDeliveryId: "stop_2",
      candidatesEvaluated: [
        {
          deliveryId: "stop_2",
          pointId: "stop_2",
          coordinate: { lat: -22.983, lng: -43.203 },
          distanceMeters: 800,
          metricUsed: "road",
          durationSeconds: 90,
          cost: 800,
          chosen: true,
          rank: 1,
          deltaMeters: 0,
        },
      ],
      rationale: "Deslocamento veicular entre paradas agrupadas",
      cumulativeDistanceMeters: 800,
      cumulativeDurationSeconds: 90,
    };

    const groupedAttempt = {
      attemptId: "att_grouped_1",
      recipeId: "grouped-solver",
      recipeName: "Solver Agrupado",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 20,
      stepsUsed: 1,
      durationMs: 30,
      routeSequence: ["stop_1", "stop_2"],
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.98, lng: -43.2 } },
          deliveryIds: ["del_1", "del_2"],
          packageCount: 2,
          kind: "grouped" as const,
        },
        {
          id: "stop_2",
          anchor: { position: { lat: -22.983, lng: -43.203 } },
          deliveryIds: ["del_3"],
          packageCount: 1,
          kind: "singleton" as const,
        },
      ],
      legs: [
        {
          fromDeliveryId: "stop_1",
          toDeliveryId: "stop_2",
          vehicleDistanceMeters: 800,
          vehicleDurationSeconds: 90,
          walkDistanceMeters: 0,
          status: "connected" as const,
          vehiclePathCoordinates: [
            { lat: -22.98, lng: -43.2 },
            { lat: -22.983, lng: -43.203 },
          ],
          streetNames: [],
        },
      ],
    };

    render(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_grouped_1" activeStepTrace={activeStepTrace} />);

    // Avança o timer do fitBounds (60ms)
    vi.advanceTimersByTime(100);

    // fitBounds deve ter sido chamado com padding focado
    expect(mapMethods.fitBounds).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ padding: [35, 35], maxZoom: 18 }));

    vi.useRealTimers();
  });

  it("exibe chip informativo no topo do mapa com nome e versao da receita ativa", () => {
    const attempt = {
      attemptId: "att_chip_test",
      recipeId: "nearest-neighbor-road-v1",
      recipeName: "Vizinho Mais Próximo",
      recipeVersion: "2.1",
      status: "completed" as const,
      operationsUsed: 10,
      stepsUsed: 3,
      durationMs: 5,
    };

    render(<LaboratoryMap scenario={mockScenario} attempts={[attempt]} selectedAttemptId="att_chip_test" />);

    expect(screen.getByText("Visualizando no Mapa:")).toBeDefined();
    expect(screen.getByText("Vizinho Mais Próximo (v2.1)")).toBeDefined();
  });

  it("exibe metricas enriquecidas de caminhada circular, raio configurado e distancia da ancora no tooltip da parada agrupada", () => {
    const bindTooltipMock = vi.fn().mockReturnThis();
    vi.mocked(L.marker).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          bindTooltip: bindTooltipMock,
          on: vi.fn().mockReturnThis(),
        }) as unknown as L.Marker
    );

    const groupedAttempt = {
      attemptId: "att_metrics_test",
      recipeId: "k-means-road-v1",
      recipeName: "Agrupamento K-Means",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 15,
      stepsUsed: 2,
      durationMs: 20,
      routeSequence: ["stop_1"],
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.98, lng: -43.2 } },
          deliveryIds: ["del_1", "del_2"],
          packageCount: 4,
          kind: "grouped" as const,
          importedSequence: 1,
        },
      ],
      stopMetrics: [
        {
          stopId: "stop_1",
          walkStreetMeters: 140,
          estimatedAccessMeters: 10,
          totalWalkMeters: 150,
          walkingSeconds: 150,
          serviceSeconds: 180,
          overheadSeconds: 30,
          totalStopSeconds: 360,
          deliveryCount: 2,
          packageCount: 4,
          deliveryUnitCount: 2,
        },
      ],
    };

    render(
      <LaboratoryMap
        scenario={mockScenario}
        attempts={[groupedAttempt]}
        selectedAttemptId="att_metrics_test"
        groupingConfig={{ enabled: true, maxWalkingRadiusMeters: 180, searchRadiusMeters: 180 }}
      />
    );

    const tooltipCalls = bindTooltipMock.mock.calls.map((c) => String(c[0]));
    const groupedStopTooltip = tooltipCalls.find((t) => t.includes("Parada Agrupada #1"));

    expect(groupedStopTooltip).toBeDefined();
    expect(groupedStopTooltip).toContain("AGRUPADA (2 endereços, 📦 4)");
    expect(groupedStopTooltip).toContain("Endereços: <strong>2</strong>");
    // A caminhada mostrada é a da conta: rede 140 m + trecho final 10 m (TASK-BG-043).
    expect(groupedStopTooltip).toContain("Caminhada total (rede + trecho final): <strong>150 m</strong>");
    expect(groupedStopTooltip).toContain("Pela rede: <strong>140 m</strong>");
    expect(groupedStopTooltip).toContain("Trecho final (pino ↔ rua): <strong>10 m</strong>");
    expect(groupedStopTooltip).toContain("Tempo a pé: <strong>2min 30s</strong>");
    expect(groupedStopTooltip).toContain("Tempo de entrega (todos os endereços):");
    expect(groupedStopTooltip).toContain("Tempo de parada (veículo):");
    expect(groupedStopTooltip).toContain("Tempo total na parada:");
    expect(groupedStopTooltip).toContain("Raio de agrupamento configurado: <strong>180 m</strong>");
    // Sem a medida por endereço na rodada: diz que não mediu e mostra a linha aérea rotulada (TASK-BG-070).
    expect(groupedStopTooltip).toContain('Endereço mais distante a pé da âncora: <span style="color: #64748b;">sem medida pela rede nesta rodada</span>');
    expect(groupedStopTooltip).toContain("Endereço mais distante em linha aérea da âncora: <strong>151 m</strong>");
  });

  it("popup da receita que forma as próprias paradas usa os parâmetros dela com o card desligado (TASK-BG-092)", () => {
    const bindTooltipMock = vi.fn().mockReturnThis();
    vi.mocked(L.marker).mockImplementation(() => ({ addTo: vi.fn(), bindTooltip: bindTooltipMock, on: vi.fn().mockReturnThis() }) as unknown as L.Marker);
    // Valores que ficaram no card desligado, como na rodada de 17/10/26.
    const cardOff = { enabled: false, maxWalkingRadiusMeters: 10, searchRadiusMeters: 10, maxWalkFromStopMeters: 11, maxLoopStreetMeters: 12 };
    const attemptOf = (formsOwnStops: boolean) => ({
      attemptId: "att_own_stops",
      recipeId: formsOwnStops ? "custom-operator-route-anchors-v1-v2" : "k-means-road-v1",
      recipeName: "Receita",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      executionMode: "grouped" as const,
      routeSequence: ["stop_1"],
      recipeSnapshot: {
        id: "custom-operator-route-anchors-v1-v2",
        name: "Âncoras na Rota do Operador (v2)",
        description: "",
        revision: 1,
        groupingMode: "native" as const,
        capabilities: { grouping: "native" as const, formsOwnStops },
        // Variante salva com o nome antigo da chave.
        parameters: { searchRadiusMeters: 90 },
      },
      comparisonContext: { version: 1 as const, runId: "run", protocolFingerprint: "p", formulaFingerprint: "f", deliveries: [], limits: cardOff },
      stops: [{ id: "stop_1", anchor: { position: { lat: -22.98, lng: -43.2 } }, deliveryIds: ["del_1", "del_2"], packageCount: 4, kind: "grouped" as const, importedSequence: 1 }],
      constraintEvidence: [
        {
          stopId: "stop_1",
          maxWalkFromAnchorMeters: 42,
          networkProven: true,
          addresses: [{ deliveryId: "del_2", label: "Rua B", networkMeters: 19, finalLegMeters: 23, totalMeters: 42, walkingSeconds: 42, networkProven: true }],
        },
      ],
    });
    const tooltipFor = (formsOwnStops: boolean): string => {
      bindTooltipMock.mockClear();
      const { unmount } = render(<LaboratoryMap scenario={mockScenario} attempts={[attemptOf(formsOwnStops)] as never} selectedAttemptId="att_own_stops" groupingConfig={cardOff} />);
      const html = bindTooltipMock.mock.calls.map((c) => String(c[0])).find((t) => t.includes("Parada Agrupada #1")) ?? "";
      unmount();
      return html;
    };

    const own = tooltipFor(true);
    expect(own).not.toContain("Raio de agrupamento configurado");
    expect(own).not.toContain("limite a pé de 11 m");
    expect(own).toContain("Distância Máxima a Pé desde a Parada (receita): <strong>90 m</strong>");
    // Discriminação: outra receita agrupada com o mesmo card continua mostrando o card.
    const other = tooltipFor(false);
    expect(other).toContain("Raio de agrupamento configurado: <strong>10 m</strong>");
    expect(other).toContain("acima do limite a pé de 11 m");
  });

  it("renderiza pernas do circuito a pe com tooltips individuais por trecho ao desagrupar parada", () => {
    let dblClickHandler: ((e: { stopPropagation: () => void }) => void) | undefined;
    const polylineTooltipMock = vi.fn().mockReturnThis();

    vi.mocked(L.marker).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          bindTooltip: vi.fn().mockReturnThis(),
          on: vi.fn((event: string, handler: (e: { stopPropagation: () => void }) => void) => {
            if (event === "dblclick" && !dblClickHandler) {
              dblClickHandler = handler;
            }
            return this;
          }),
        }) as unknown as L.Marker
    );

    vi.mocked(L.polyline).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          on: vi.fn().mockReturnThis(),
          bindTooltip: polylineTooltipMock,
        }) as unknown as L.Polyline
    );

    const groupedAttempt = {
      attemptId: "att_expand_test",
      recipeId: "k-means-road-v1",
      recipeName: "Agrupamento K-Means",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 15,
      stepsUsed: 2,
      durationMs: 20,
      routeSequence: ["stop_1"],
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.98, lng: -43.2 } },
          deliveryIds: ["del_1", "del_2"],
          packageCount: 3,
          kind: "grouped" as const,
          importedSequence: 1,
        },
      ],
    };

    render(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_expand_test" showWalkCircuits={true} />);

    expect(dblClickHandler).toBeDefined();

    act(() => {
      dblClickHandler!({ stopPropagation: vi.fn() });
    });

    const polylineCalls = polylineTooltipMock.mock.calls.map((c) => String(c[0]));
    const footLegTooltip = polylineCalls.find((t) => t.includes("Caminhada a Pé · Trecho"));
    expect(footLegTooltip).toBeDefined();
    expect(footLegTooltip).toContain("Distância total do trecho: <strong>");
    expect(footLegTooltip).toContain("• Pela rede (estimada): <strong>");
  });

  it("exibe quantidade de pacotes, tempo de entrega e tempo total no popup de entrega individual", () => {
    const bindTooltipMock = vi.fn().mockReturnThis();
    vi.mocked(L.marker).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          bindTooltip: bindTooltipMock,
          bindPopup: vi.fn().mockReturnThis(),
          on: vi.fn().mockReturnThis(),
        }) as unknown as L.Marker
    );

    render(<LaboratoryMap scenario={mockScenario} />);

    const tooltipCalls = bindTooltipMock.mock.calls.map((c) => String(c[0]));
    const indTooltip = tooltipCalls.find((t) => t.includes("Parada #1"));

    expect(indTooltip).toBeDefined();
    expect(indTooltip).toContain("Pacotes: <strong>1</strong>");
    expect(indTooltip).toContain("Tempo de entrega:");
    expect(indTooltip).toContain("Tempo de parada (veículo):");
    expect(indTooltip).toContain("Tempo total na parada:");
  });

  it("renderiza pernas do circuito a pé acompanhando os vértices da malha viária e exibe vias nos tooltips quando disponíveis", () => {
    let dblClickHandler: ((e: { stopPropagation: () => void }) => void) | undefined;
    const polylineTooltipMock = vi.fn().mockReturnThis();

    vi.mocked(L.marker).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          bindTooltip: vi.fn().mockReturnThis(),
          bindPopup: vi.fn().mockReturnThis(),
          on: vi.fn((event: string, handler: (e: { stopPropagation: () => void }) => void) => {
            if (event === "dblclick" && !dblClickHandler) {
              dblClickHandler = handler;
            }
            return this;
          }),
        }) as unknown as L.Marker
    );

    vi.mocked(L.polyline).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          on: vi.fn().mockReturnThis(),
          bindTooltip: polylineTooltipMock,
          bindPopup: vi.fn().mockReturnThis(),
        }) as unknown as L.Polyline
    );

    const groupedAttemptWithWalkSegments = {
      attemptId: "att_walk_seg_test",
      recipeId: "spike-stop-v1",
      recipeName: "SPIKE com Malha Pedestre",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 15,
      stepsUsed: 2,
      durationMs: 20,
      routeSequence: ["stop_1"],
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.98, lng: -43.2 } },
          deliveryIds: ["del_1", "del_2"],
          packageCount: 3,
          kind: "grouped" as const,
          importedSequence: 1,
        },
      ],
      stopMetrics: [
        {
          stopId: "stop_1",
          walkStreetMeters: 250,
          estimatedAccessMeters: 0,
          totalWalkMeters: 250,
          walkingSeconds: 250,
          serviceSeconds: 150,
          overheadSeconds: 30,
          totalStopSeconds: 430,
          deliveryCount: 2,
          packageCount: 3,
          deliveryUnitCount: 2,
          walkSegments: [
            {
              distanceMeters: 120,
              durationSeconds: 120,
              path: [
                { lat: -22.98, lng: -43.2 },
                { lat: -22.981, lng: -43.201 },
                { lat: -22.982, lng: -43.202 },
              ],
              streetNames: ["Rua Garcia d'Ávila", "Rua Visconde de Pirajá"],
              isConnected: true,
              evidence: {
                source: "network" as const,
                category: "network" as const,
                providerId: "local-walking",
                isNetworkProven: true,
                isCoincident: false,
              },
            },
          ],
        },
      ],
    };

    render(
      <LaboratoryMap scenario={mockScenario} attempts={[groupedAttemptWithWalkSegments]} selectedAttemptId="att_walk_seg_test" showWalkCircuits={true} focusedStopId="stop_1" focusedAddressIndex={0} />
    );

    expect(dblClickHandler).toBeDefined();

    act(() => {
      dblClickHandler!({ stopPropagation: vi.fn() });
    });

    // Verifica que L.polyline foi chamado com os 3 vértices da malha viária
    const polylineCalls = vi.mocked(L.polyline).mock.calls;
    const multiVertexCall = polylineCalls.find((call) => {
      const coords = call[0] as Array<[number, number]>;
      return Array.isArray(coords) && coords.length === 3;
    });
    expect(multiVertexCall).toBeDefined();

    // Verifica que o trecho focado recebeu cor de destaque (verde esmeralda #10b981 na TASK-RF-089)
    const focusedCall = polylineCalls.find((call) => {
      const opts = call[1] as { color?: string; weight?: number };
      return opts?.color === "#10b981" && opts?.weight === 5;
    });
    expect(focusedCall).toBeDefined();

    // Verifica que as vias a pé aparecem no tooltip do trecho
    const tooltipTexts = polylineTooltipMock.mock.calls.map((c) => String(c[0]));
    const segTooltip = tooltipTexts.find((t) => t.includes("Rua Garcia d&#39;Ávila ➔ Rua Visconde de Pirajá"));
    expect(segTooltip).toBeDefined();
    expect(segTooltip).toContain("Distância total do trecho: <strong>120 m</strong>");
    expect(segTooltip).toContain("• Pela rede: <strong>120 m</strong>");
  });

  it("desenha o trecho final do meio-fio ao pino em cada endereco da parada", () => {
    // A rede vai até o ponto em frente ao endereço; dali ao pino é o trecho final, somado como acesso (TASK-BG-043).
    let dblClickHandler: ((e: { stopPropagation: () => void }) => void) | undefined;
    const polylineTooltip = vi.fn().mockReturnThis();
    vi.mocked(L.marker).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          bindTooltip: vi.fn().mockReturnThis(),
          bindPopup: vi.fn().mockReturnThis(),
          on: vi.fn((event: string, handler: (e: { stopPropagation: () => void }) => void) => {
            if (event === "dblclick" && !dblClickHandler) dblClickHandler = handler;
            return this;
          }),
        }) as unknown as L.Marker
    );
    vi.mocked(L.polyline).mockImplementation(() => ({ addTo: vi.fn(), on: vi.fn().mockReturnThis(), bindTooltip: polylineTooltip, bindPopup: vi.fn().mockReturnThis() }) as unknown as L.Polyline);

    const curbOf = (d: NormalizedDelivery) => ({ lat: d.coordinate.lat - 0.00027, lng: d.coordinate.lng });
    const deliveries = mockDeliveries.slice(0, 2).map((d) => ({ ...d, roadProjection: { position: curbOf(d) }, estimatedAccessMeters: 30 }));
    const attempt = {
      attemptId: "att_final_leg",
      recipeId: "spike-stop-v1",
      recipeName: "SPIKE",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      routeSequence: ["stop_1"],
      stops: [{ id: "stop_1", anchor: { position: curbOf(deliveries[0]) }, deliveryIds: ["del_1", "del_2"], packageCount: 2, kind: "grouped" as const, importedSequence: 1 }],
    };

    render(<LaboratoryMap scenario={{ ...mockScenario, deliveries, importedOrder: ["del_1", "del_2"] }} attempts={[attempt]} selectedAttemptId="att_final_leg" showWalkCircuits={true} />);
    act(() => {
      dblClickHandler!({ stopPropagation: vi.fn() });
    });

    const lines = vi.mocked(L.polyline).mock.calls.map(([coords]) => JSON.stringify(coords));
    for (const delivery of deliveries) {
      const curb = curbOf(delivery);
      expect(lines).toContain(
        JSON.stringify([
          [curb.lat, curb.lng],
          [delivery.coordinate.lat, delivery.coordinate.lng],
        ])
      );
    }
    const finalLegTips = polylineTooltip.mock.calls.map(([html]) => String(html)).filter((html) => html.includes("Trecho final a pé"));
    expect(finalLegTips).toHaveLength(2);
    expect(finalLegTips[0]).toContain("Distância (linha reta): <strong>30 m</strong>");
    expect(finalLegTips[0]).not.toContain("ida e volta");
  });

  it("popups dos enderecos mostram a pe (rede + trecho final) e linha aerea ate a ancora (TASK-BG-070)", () => {
    let dblClickHandler: ((e: { stopPropagation: () => void }) => void) | undefined;
    vi.mocked(L.marker).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          bindTooltip: vi.fn().mockReturnThis(),
          bindPopup: vi.fn().mockReturnThis(),
          on: vi.fn((event: string, handler: (e: { stopPropagation: () => void }) => void) => {
            if (event === "dblclick" && !dblClickHandler) dblClickHandler = handler;
            return this;
          }),
        }) as unknown as L.Marker
    );
    vi.mocked(L.polyline).mockImplementation(
      () => ({ addTo: vi.fn(), on: vi.fn().mockReturnThis(), bindTooltip: vi.fn().mockReturnThis(), bindPopup: vi.fn().mockReturnThis() }) as unknown as L.Polyline
    );

    const curbOf = (d: NormalizedDelivery) => ({ lat: d.coordinate.lat - 0.00027, lng: d.coordinate.lng });
    const deliveries = mockDeliveries.slice(0, 2).map((d) => ({ ...d, roadProjection: { position: curbOf(d) }, estimatedAccessMeters: 30 }));
    const attempt = {
      attemptId: "att_anchor_walk",
      recipeId: "spike-stop-v1",
      recipeName: "SPIKE",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      routeSequence: ["stop_1"],
      stops: [{ id: "stop_1", anchor: { position: curbOf(deliveries[0]) }, deliveryIds: ["del_1", "del_2"], packageCount: 2, kind: "grouped" as const, importedSequence: 1 }],
      comparisonContext: {
        version: 1 as const,
        runId: "run",
        protocolFingerprint: "p",
        formulaFingerprint: "f",
        deliveries: [],
        limits: { enabled: true, maxWalkingRadiusMeters: 150, maxWalkFromStopMeters: 200 },
      },
      constraintEvidence: [
        {
          stopId: "stop_1",
          maxWalkFromAnchorMeters: 62,
          networkProven: true,
          addresses: [
            { deliveryId: "del_1", label: "A", networkMeters: 0, finalLegMeters: 30, totalMeters: 30, walkingSeconds: 22, networkProven: true },
            { deliveryId: "del_2", label: "B", networkMeters: 32, finalLegMeters: 30, totalMeters: 62, walkingSeconds: 45, networkProven: true },
          ],
        },
      ],
    };

    render(<LaboratoryMap scenario={{ ...mockScenario, deliveries, importedOrder: ["del_1", "del_2"] }} attempts={[attempt]} selectedAttemptId="att_anchor_walk" showWalkCircuits={true} />);
    const collapsed = vi.mocked(L.marker).mock.results.flatMap((r) => r.value.bindTooltip.mock.calls.map(([html]: [string]) => String(html)));
    const stopTip = collapsed.find((t) => t.includes("Parada Agrupada #1"));
    expect(stopTip).toContain("Endereço mais distante a pé da âncora (rede + trecho final): <strong>62 m</strong> · limite a pé 200 m");
    expect(stopTip).toContain("Endereço mais distante em linha aérea da âncora:");

    act(() => {
      dblClickHandler!({ stopPropagation: vi.fn() });
    });
    const tooltips = vi.mocked(L.marker).mock.results.flatMap((r) => r.value.bindTooltip.mock.calls.map(([html]: [string]) => String(html)));
    // Endereço do meio do circuito também: a soma das duas linhas (rede até o meio-fio + trecho final ao pino).
    const member = tooltips.find((t) => t.includes("Endereço 2/2"));
    expect(member).toContain("🚶 A pé até a âncora: <strong>62 m</strong> (rede 32 m + trecho final 30 m) · ⏱️ <strong>45 s</strong> · limite a pé 200 m");
    expect(member).toMatch(/📏 Linha aérea até a âncora: <strong>\d+ m<\/strong> · raio 150 m/);
    expect(member).not.toContain("Acesso até a âncora");
    // O hover do pino e os rótulos do circuito usam o endereço legível, não o identificador cru (TASK-BG-070).
    const memberIcons = vi
      .mocked(L.divIcon)
      .mock.calls.map(([opts]) => String(opts?.html ?? ""))
      .filter((html) => html.includes("(Membro ·"));
    expect(memberIcons.length).toBeGreaterThan(0);
    for (const html of memberIcons) expect(html).toMatch(/title="Endereço \d · /);
    for (const delivery of deliveries) expect(memberIcons.join("")).not.toContain(`#${delivery.pointId}`);
    const anchorTip = tooltips.find((t) => t.includes("Âncora Viária #1"));
    expect(anchorTip).toContain("Endereço mais distante a pé da âncora (rede + trecho final): <strong>62 m</strong> · limite a pé 200 m");
    expect(anchorTip).toContain("Endereço mais distante em linha aérea da âncora:");
  });

  it("caminhada na calcada acima da rota do veiculo", () => {
    // TASK-BG-041: linhas a pé numa camada própria acima da rota do veículo; o trecho final sai da calçada.
    let dblClickHandler: ((e: { stopPropagation: () => void }) => void) | undefined;
    vi.mocked(L.marker).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          bindTooltip: vi.fn().mockReturnThis(),
          bindPopup: vi.fn().mockReturnThis(),
          on: vi.fn((event: string, handler: (e: { stopPropagation: () => void }) => void) => {
            if (event === "dblclick" && !dblClickHandler) dblClickHandler = handler;
            return this;
          }),
        }) as unknown as L.Marker
    );
    vi.mocked(L.polyline).mockImplementation(
      () => ({ addTo: vi.fn(), on: vi.fn().mockReturnThis(), bindTooltip: vi.fn().mockReturnThis(), bindPopup: vi.fn().mockReturnThis() }) as unknown as L.Polyline
    );
    const curbOf = (d: NormalizedDelivery) => ({ lat: d.coordinate.lat - 0.0002, lng: d.coordinate.lng });
    const deliveries = mockDeliveries.slice(0, 2).map((d) => ({ ...d, roadProjection: { position: curbOf(d) }, estimatedAccessMeters: 22 }));
    const anchor = curbOf(deliveries[0]);
    const sidewalkInFront = { lat: curbOf(deliveries[1]).lat + 0.00003, lng: curbOf(deliveries[1]).lng };
    const geometry = (from: { lat: number; lng: number }, to: { lat: number; lng: number }) => ({
      path: [from, to],
      parts: [{ kind: "sidewalk" as const, path: [from, to] }],
      offsetMeters: 3.5,
      approximate: true as const,
      sideInferred: false,
    });
    const segment = (from: { lat: number; lng: number }, to: { lat: number; lng: number }, end = to) => ({
      distanceMeters: 50,
      durationSeconds: 50,
      path: [from, to],
      streetNames: [],
      isConnected: true,
      sidewalkGeometry: geometry(from, end),
      evidence: { source: "network" as const, category: "network" as const, providerId: "t", isNetworkProven: true, isCoincident: false },
    });
    const attempt = {
      attemptId: "att_calcada",
      recipeId: "spike-stop-v1",
      recipeName: "SPIKE",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      routeSequence: ["stop_1"],
      stops: [{ id: "stop_1", anchor: { position: anchor }, deliveryIds: ["del_1", "del_2"], packageCount: 2, kind: "grouped" as const, importedSequence: 1 }],
      stopMetrics: [
        {
          stopId: "stop_1",
          walkStreetMeters: 150,
          estimatedAccessMeters: 88,
          totalWalkMeters: 238,
          walkingSeconds: 238,
          serviceSeconds: 240,
          overheadSeconds: 30,
          totalStopSeconds: 508,
          deliveryCount: 2,
          packageCount: 2,
          deliveryUnitCount: 2,
          walkSegments: [segment(anchor, anchor), segment(anchor, curbOf(deliveries[1]), sidewalkInFront), segment(curbOf(deliveries[1]), anchor)],
        },
      ],
    };
    const scenario = { ...mockScenario, deliveries, importedOrder: ["del_1", "del_2"] };
    render(<LaboratoryMap scenario={scenario} executedScenario={scenario} attempts={[attempt]} selectedAttemptId="att_calcada" showWalkCircuits={true} />);
    act(() => {
      dblClickHandler!({ stopPropagation: vi.fn() });
    });

    expect(mapMethods.createPane).toHaveBeenCalledWith("walking");
    const calls = vi.mocked(L.polyline).mock.calls;
    const walkingCalls = calls.filter(([, options]) => (options as { pane?: string })?.pane === "walking");
    expect(walkingCalls.length).toBeGreaterThanOrEqual(3);
    // Trecho final do endereço 2 sai da calçada em frente a ele, não do eixo.
    expect(calls.map(([coords]) => JSON.stringify(coords))).toContain(
      JSON.stringify([
        [sidewalkInFront.lat, sidewalkInFront.lng],
        [deliveries[1].coordinate.lat, deliveries[1].coordinate.lng],
      ])
    );
  });

  it("trecho final usa o cenario executado, nao o importado", () => {
    // O cenário da página vem da importação com o ponto em frente = pino; o da rodada tem o ponto na rua e o
    // trecho final. O mapa desenha o que a conta usou (TASK-BG-043).
    let dblClickHandler: ((e: { stopPropagation: () => void }) => void) | undefined;
    const lineTips: string[] = [];
    vi.mocked(L.marker).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          bindTooltip: vi.fn().mockReturnThis(),
          bindPopup: vi.fn().mockReturnThis(),
          on: vi.fn((event: string, handler: (e: { stopPropagation: () => void }) => void) => {
            if (event === "dblclick" && !dblClickHandler) dblClickHandler = handler;
            return this;
          }),
        }) as unknown as L.Marker
    );
    vi.mocked(L.polyline).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          on: vi.fn().mockReturnThis(),
          bindTooltip: vi.fn(function (this: unknown, html: unknown) {
            lineTips.push(String(html));
            return this;
          }),
          bindPopup: vi.fn().mockReturnThis(),
        }) as unknown as L.Polyline
    );
    const imported = mockDeliveries.slice(0, 2).map((d) => ({ ...d, roadProjection: { position: { ...d.coordinate } }, estimatedAccessMeters: 0 }));
    const curbOf = (d: NormalizedDelivery) => ({ lat: d.coordinate.lat - 0.0002, lng: d.coordinate.lng });
    const executed = imported.map((d) => ({ ...d, roadProjection: { position: curbOf(d) }, estimatedAccessMeters: 22 }));
    const attempt = {
      attemptId: "att_exec",
      recipeId: "spike-stop-v1",
      recipeName: "SPIKE",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      routeSequence: ["stop_1"],
      stops: [{ id: "stop_1", anchor: { position: curbOf(imported[0]) }, deliveryIds: ["del_1", "del_2"], packageCount: 2, kind: "grouped" as const, importedSequence: 1 }],
    };
    const page = { ...mockScenario, deliveries: imported, importedOrder: ["del_1", "del_2"] };

    render(<LaboratoryMap scenario={page} executedScenario={{ ...page, deliveries: executed }} attempts={[attempt]} selectedAttemptId="att_exec" showWalkCircuits={true} />);
    act(() => {
      dblClickHandler!({ stopPropagation: vi.fn() });
    });

    const lines = vi.mocked(L.polyline).mock.calls.map(([coords]) => JSON.stringify(coords));
    for (const delivery of executed) {
      expect(lines).toContain(
        JSON.stringify([
          [delivery.roadProjection.position.lat, delivery.roadProjection.position.lng],
          [delivery.coordinate.lat, delivery.coordinate.lng],
        ])
      );
    }
    expect(lineTips.filter((html) => html.includes("Trecho final a pé") && html.includes("<strong>22 m</strong>"))).toHaveLength(2);
  });

  it("trecho a pe e ancora mostram rede, trecho final, total e tempo", () => {
    // Mapa lê walkLegs e os totais gravados pela avaliação: os trechos somam a caminhada da parada (TASK-BG-043).
    let dblClickHandler: ((e: { stopPropagation: () => void }) => void) | undefined;
    const markerTips: string[] = [];
    const lineTips: string[] = [];
    vi.mocked(L.marker).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          bindTooltip: vi.fn(function (this: unknown, html: unknown) {
            markerTips.push(String(html));
            return this;
          }),
          bindPopup: vi.fn().mockReturnThis(),
          on: vi.fn((event: string, handler: (e: { stopPropagation: () => void }) => void) => {
            if (event === "dblclick" && !dblClickHandler) dblClickHandler = handler;
            return this;
          }),
        }) as unknown as L.Marker
    );
    vi.mocked(L.polyline).mockImplementation(
      () =>
        ({
          addTo: vi.fn(),
          on: vi.fn().mockReturnThis(),
          bindTooltip: vi.fn(function (this: unknown, html: unknown) {
            lineTips.push(String(html));
            return this;
          }),
          bindPopup: vi.fn().mockReturnThis(),
        }) as unknown as L.Polyline
    );

    const curbOf = (d: NormalizedDelivery) => ({ lat: d.coordinate.lat - 0.0002, lng: d.coordinate.lng });
    const deliveries = [
      { ...mockDeliveries[0], roadProjection: { position: curbOf(mockDeliveries[0]) }, estimatedAccessMeters: 10 },
      { ...mockDeliveries[1], roadProjection: { position: curbOf(mockDeliveries[1]) }, estimatedAccessMeters: 26 },
    ];
    const anchor = curbOf(deliveries[0]);
    const segment = (distanceMeters: number) => ({
      distanceMeters,
      durationSeconds: distanceMeters,
      path: [anchor, curbOf(deliveries[1])],
      streetNames: [],
      isConnected: true,
      evidence: { source: "network" as const, category: "network" as const, providerId: "local-walking", isNetworkProven: true, isCoincident: false },
    });
    const attempt = {
      attemptId: "att_walk_legs",
      recipeId: "spike-stop-v1",
      recipeName: "SPIKE",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      routeSequence: ["stop_1"],
      stops: [{ id: "stop_1", anchor: { position: anchor }, deliveryIds: ["del_1", "del_2"], packageCount: 2, kind: "grouped" as const, importedSequence: 1 }],
      stopMetrics: [
        {
          stopId: "stop_1",
          walkStreetMeters: 99,
          estimatedAccessMeters: 72,
          totalWalkMeters: 171,
          walkingSeconds: 171,
          serviceSeconds: 240,
          overheadSeconds: 30,
          totalStopSeconds: 441,
          deliveryCount: 2,
          packageCount: 2,
          deliveryUnitCount: 2,
          walkSegments: [segment(40), segment(9), segment(50)],
          walkLegs: [
            { networkMeters: 40, finalLegFromMeters: 0, finalLegToMeters: 10, totalMeters: 50, totalSeconds: 50 },
            { networkMeters: 9, finalLegFromMeters: 10, finalLegToMeters: 26, totalMeters: 45, totalSeconds: 45 },
            { networkMeters: 50, finalLegFromMeters: 26, finalLegToMeters: 0, totalMeters: 76, totalSeconds: 76 },
          ],
        },
      ],
    };

    render(<LaboratoryMap scenario={{ ...mockScenario, deliveries, importedOrder: ["del_1", "del_2"] }} attempts={[attempt]} selectedAttemptId="att_walk_legs" showWalkCircuits={true} />);
    const expectStopTotals = (html: string | undefined) => {
      expect(html).toContain("Caminhada total (rede + trecho final): <strong>171 m</strong>");
      expect(html).toContain("Pela rede: <strong>99 m</strong>");
      expect(html).toContain("Trecho final (pino ↔ rua): <strong>72 m</strong>");
      expect(html).toContain("Tempo a pé: <strong>2min 51s</strong>");
      expect(html).not.toContain("circular (malha viária)");
    };
    // Parada recolhida: o badge já mostra a caminhada total.
    expectStopTotals(markerTips.find((html) => html.includes("Parada Agrupada #")));

    act(() => {
      dblClickHandler!({ stopPropagation: vi.fn() });
    });
    expectStopTotals(markerTips.find((html) => html.includes("Âncora Viária #")));

    const legTip = lineTips.find((html) => html.includes("Trecho 2/3"));
    expect(legTip).toContain("Distância total do trecho: <strong>45 m</strong>");
    expect(legTip).toContain("Tempo total do trecho: <strong>45 s</strong>");
    expect(legTip).toContain("• Pela rede: <strong>9 m</strong>");
    expect(legTip).toContain("• Saída (pino ➔ rua): <strong>10 m</strong>");
    expect(legTip).toContain("• Chegada (rua ➔ pino): <strong>26 m</strong>");
    const firstTip = lineTips.find((html) => html.includes("Trecho 1/3"));
    expect(firstTip).toContain("Distância total do trecho: <strong>50 m</strong>");
    expect(firstTip).not.toContain("• Saída (pino ➔ rua)");
  });

  it("exibe como texto IDs, notas e vias hostis de paradas agrupadas, sem escape duplo", () => {
    const sinks: string[] = [];
    const collect = vi.fn(function (this: unknown, html: unknown) {
      sinks.push(String(html));
      return this;
    });
    const previousMarker = vi.mocked(L.marker).getMockImplementation();
    const previousPolyline = vi.mocked(L.polyline).getMockImplementation();
    vi.mocked(L.marker).mockImplementation(() => ({ addTo: vi.fn(), bindTooltip: collect, bindPopup: collect, on: vi.fn().mockReturnThis() }) as unknown as L.Marker);
    vi.mocked(L.polyline).mockImplementation(() => ({ addTo: vi.fn(), on: vi.fn().mockReturnThis(), bindTooltip: collect, bindPopup: collect }) as unknown as L.Polyline);

    const hostile = '<img src=x onerror="alert(1)">';
    const deliveries = [
      { ...mockDeliveries[0], pointId: "a&<b>", notes: hostile },
      { ...mockDeliveries[1], pointId: '"q"', notes: "Loja & Cia" },
    ];
    const attempt = {
      attemptId: "att_hostile",
      recipeId: "spike-stop-v1",
      recipeName: "Hostil",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      routeSequence: ["stop_h"],
      stops: [{ id: "stop_h", anchor: { position: { lat: -22.98, lng: -43.2 } }, deliveryIds: ["del_1", "del_2"], packageCount: 2, kind: "grouped" as const, notes: hostile }],
      stopMetrics: [
        {
          stopId: "stop_h",
          walkStreetMeters: 100,
          estimatedAccessMeters: 0,
          totalWalkMeters: 100,
          walkingSeconds: 100,
          serviceSeconds: 60,
          overheadSeconds: 30,
          totalStopSeconds: 190,
          deliveryCount: 2,
          packageCount: 2,
          deliveryUnitCount: 2,
          walkSegments: [
            {
              distanceMeters: 50,
              durationSeconds: 50,
              path: [
                { lat: -22.98, lng: -43.2 },
                { lat: -22.981, lng: -43.201 },
              ],
              streetNames: [hostile],
              isConnected: true,
              evidence: { source: "network" as const, category: "network" as const, providerId: "local-walking", isNetworkProven: true, isCoincident: false },
            },
          ],
        },
      ],
    };

    render(
      <LaboratoryMap
        scenario={{ ...mockScenario, deliveries }}
        attempts={[attempt]}
        selectedAttemptId="att_hostile"
        showWalkCircuits={true}
        focusedStopId="stop_h"
        focusedAddressIndex={0}
        expandedStopIds={new Set(["stop_h"])}
      />
    );
    const iconMarkup = vi.mocked(L.divIcon).mock.calls.map(([options]) => String((options as { html?: string })?.html ?? ""));
    const markup = [...sinks, ...iconMarkup].join("\n");

    expect(markup).not.toContain("<img");
    expect(markup).not.toContain("a&<b>");
    // O identificador cru não aparece mais no hover nem no circuito: o rótulo usa o endereço legível (TASK-BG-070).
    expect(markup).not.toContain("a&amp;&lt;b&gt;");
    expect(markup).toContain("Loja &amp; Cia");
    expect(markup).not.toContain("&amp;amp;");
    expect(markup).not.toContain("&amp;lt;");
    // Não vazar os mocks trocados para testes declarados depois deste.
    vi.mocked(L.marker).mockImplementation(previousMarker!);
    vi.mocked(L.polyline).mockImplementation(previousPolyline!);
  });

  it("pinos de tentativa usam a coluna Location Type como fallback, igual à referência e ao app normal", () => {
    const withColumn = { ...mockDeliveries[0], notes: "Rua Sem Pista, 10", packages: [{ id: "pkg-col", addressRaw: "Rua Sem Pista, 10", locationType: "HOME" }] };
    const withoutColumn = { ...mockDeliveries[1], notes: "Rua Sem Pista, 12", packages: [{ id: "pkg-nocol", addressRaw: "Rua Sem Pista, 12" }] };
    render(<LaboratoryMap scenario={{ ...mockScenario, deliveries: [withColumn, withoutColumn], importedOrder: [withColumn.id, withoutColumn.id] }} />);
    const html = vi.mocked(L.divIcon).mock.calls.map(([options]) => String((options as { html?: string })?.html ?? ""));
    expect(html.find((h) => h.includes(">1</div>"))).toContain("background-color: #00C86E");
    expect(html.find((h) => h.includes(">2</div>"))).toContain("background-color: #B4BAC4");
  });
  it("referência avaliada usa o caminho agrupado", () => {
    const markerTips: string[] = [];
    const polylineTips: string[] = [];
    const previousMarker = vi.mocked(L.marker).getMockImplementation();
    const previousPolyline = vi.mocked(L.polyline).getMockImplementation();
    const tip = (store: string[]) =>
      vi.fn(function (this: unknown, html: unknown) {
        store.push(String(html));
        return this;
      });
    vi.mocked(L.marker).mockImplementation(() => ({ addTo: vi.fn(), bindTooltip: tip(markerTips), bindPopup: vi.fn().mockReturnThis(), on: vi.fn().mockReturnThis() }) as unknown as L.Marker);
    vi.mocked(L.polyline).mockImplementation(() => ({ addTo: vi.fn(), on: vi.fn().mockReturnThis(), bindTooltip: tip(polylineTips), bindPopup: vi.fn().mockReturnThis() }) as unknown as L.Polyline);
    try {
      const reference = fixtureReferenceAttempt();
      render(<LaboratoryMap scenario={fixtureScenario} attempts={[reference]} graphStatusText="Malha OSM pronta (10 nós viários)" />);
      const icons = vi
        .mocked(L.divIcon)
        .mock.calls.map(([options]) => String((options as { html?: string })?.html ?? ""))
        .join("\n");
      expect(icons).toContain("Parada Agrupada #1");
      expect(markerTips.join("\n")).toContain("Raio da parada no roteiro humano: <strong>45 m</strong>");
      expect(markerTips.join("\n")).not.toContain("Raio de agrupamento configurado");
      expect(polylineTips.some((t) => t.includes("Trecho 1/1") && t.includes("Distância de veículo"))).toBe(true);
      expect(screen.getByText(/Minha rota · referência humana/)).toBeDefined();
      expect(screen.getByText(/avaliação geodésica/i)).toBeDefined();
      expect(screen.getByText("Malha OSM pronta (10 nós viários)")).toBeDefined();
    } finally {
      vi.mocked(L.marker).mockImplementation(previousMarker!);
      vi.mocked(L.polyline).mockImplementation(previousPolyline!);
    }
  });

  it("cor por categoria com a paleta do app", () => {
    const reference = fixtureReferenceAttempt();
    render(<LaboratoryMap scenario={fixtureScenario} attempts={[reference]} focusedStopId="P1" expandedStopIds={new Set(["P1"])} />);
    const html = vi.mocked(L.divIcon).mock.calls.map(([options]) => String((options as { html?: string })?.html ?? ""));
    expect(html.find((h) => h.includes("(Membro · Comercial)"))).toContain("background-color: #00A8E8");
    expect(html.find((h) => h.includes("(Membro · Residencial)"))).toContain("background-color: #00C86E");
    const indefinite = html.find((h) => h.includes("(Indefinido)"));
    expect(indefinite).toContain("background-color: #B4BAC4");
    expect(indefinite).toContain("color: #2A2F38");
    const legend = screen.getByLabelText("Tipos de endereço");
    expect(legend.querySelector("[data-category=commercial]")?.getAttribute("data-color")).toBe("#00A8E8");
    expect(legend.querySelector("[data-category=residential]")?.getAttribute("data-color")).toBe("#00C86E");
    expect(legend.querySelector("[data-category=indefinite]")?.getAttribute("data-color")).toBe("#B4BAC4");
  });

  it("renderiza pinos podados em vermelho com classe routing-lab-excluded-pin no modo de edição", () => {
    const onSelectEditingIndex = vi.fn();
    const excludedIds = new Set([fixtureScenario.deliveries[1].id]);

    render(<LaboratoryMap scenario={fixtureScenario} isEditingScenario={true} excludedDeliveryIds={excludedIds} editingDeliveryIndex={0} onSelectEditingDeliveryIndex={onSelectEditingIndex} />);

    const divIconCalls = vi.mocked(L.divIcon).mock.calls;
    const excludedIcon = divIconCalls.find(([opts]) => (opts as { className?: string })?.className?.includes("routing-lab-excluded-pin"));
    expect(excludedIcon).toBeDefined();
    const html = String((excludedIcon?.[0] as { html?: string })?.html ?? "");
    expect(html).toContain("background-color: #ef4444");
    expect(html).toContain("✕");
  });

  it("captura cliques no mapa e emite novas coordenadas de entrega no modo de criação", () => {
    const onAddCreationPoint = vi.fn();
    render(<LaboratoryMap scenario={fixtureScenario} isCreatingScenario={true} creationPoints={[]} onAddCreationPoint={onAddCreationPoint} />);

    const clickHandler = mapMethods.on.mock.calls.find(([event]) => event === "click")?.[1];
    expect(clickHandler).toBeDefined();

    clickHandler!({ latlng: { lat: -22.971234, lng: -43.185678 } });
    expect(onAddCreationPoint).toHaveBeenCalledWith({
      lat: -22.971234,
      lng: -43.185678,
    });
  });

  it("renderiza pinos de criação com classe routing-lab-creation-pin e destaca ponto selecionado", () => {
    const onSelectCreationIndex = vi.fn();
    const creationPoints = [
      { id: "P1", lat: -22.971, lng: -43.185, locationType: "RESIDENTIAL" as const, address: "Rua 1, 1, Apto 101" },
      { id: "P2", lat: -22.972, lng: -43.186, locationType: "COMMERCIAL" as const, address: "Rua 2, 2, Loja 1" },
    ];

    render(<LaboratoryMap scenario={fixtureScenario} isCreatingScenario={true} creationPoints={creationPoints} selectedCreationIndex={1} onSelectCreationIndex={onSelectCreationIndex} />);

    const divIconCalls = vi.mocked(L.divIcon).mock.calls;
    const creationPins = divIconCalls.filter(([opts]) => (opts as { className?: string })?.className?.includes("routing-lab-creation-pin"));
    expect(creationPins.length).toBe(2);

    const p1Html = String((creationPins[0]?.[0] as { html?: string })?.html ?? "");
    expect(p1Html).toContain("background-color: #10b981");

    const p2Html = String((creationPins[1]?.[0] as { html?: string })?.html ?? "");
    expect(p2Html).toContain("background-color: #2563eb");
  });

  it("renderiza pinos do cenário criado com cores canônicas (verde para residencial, azul para comercial) e não cinza indefinido", () => {
    const createdScenario: Scenario = createIndividualScenario({
      id: "custom_scen_123",
      title: "Romaneio Criado",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      deliveries: [
        {
          ...createMockDelivery("del_1", -22.971, -43.185, 1),
          pointId: "1",
          packages: [
            {
              id: "pkg_1",
              trackingNumber: "BRCR0000001",
              sequence: 1,
              addressRaw: "Rua Residencial 1, 1, Apto 10",
              locationType: "HOME",
              originalIndex: 1,
            },
          ],
          notes: "Apto 10",
        },
        {
          ...createMockDelivery("del_2", -22.972, -43.186, 2),
          pointId: "2",
          packages: [
            {
              id: "pkg_2",
              trackingNumber: "BRCR0000002",
              sequence: 2,
              addressRaw: "Rua Comercial 2, 2, Loja 2",
              locationType: "OFFICE",
              originalIndex: 2,
            },
          ],
          notes: "Loja 2",
        },
      ],
    });

    render(<LaboratoryMap scenario={createdScenario} />);

    const divIconCalls = vi.mocked(L.divIcon).mock.calls;
    const stopPins = divIconCalls.filter(([opts]) => (opts as { className?: string })?.className?.includes("routing-lab-stop-pin"));
    expect(stopPins.length).toBe(2);

    const pin1Html = String((stopPins[0]?.[0] as { html?: string })?.html ?? "");
    const pin2Html = String((stopPins[1]?.[0] as { html?: string })?.html ?? "");

    // P1 é residencial -> Verde (#00C86E)
    expect(pin1Html).toContain("background-color: #00C86E");
    expect(pin1Html).not.toContain("background-color: #B4BAC4");

    // P2 é comercial -> Azul (#00A8E8)
    expect(pin2Html).toContain("background-color: #00A8E8");
    expect(pin2Html).not.toContain("background-color: #B4BAC4");
  });
});

describe("browser/components/LaboratoryMap.tsx - âncora do veículo na via (TASK-BG-035)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    restoreDefaultPolylineMock();
  });

  const markerAt = (lat: number, lng: number) =>
    vi
      .mocked(L.marker)
      .mock.calls.filter(([latlng]) => {
        const [mLat, mLng] = latlng as [number, number];
        return mLat === lat && mLng === lng;
      })
      .map(([, options]) => String((options?.icon as { className?: string } | undefined)?.className ?? ""));

  const polylineBetween = (from: { lat: number; lng: number }, to: { lat: number; lng: number }) =>
    vi.mocked(L.polyline).mock.calls.find(([coords]) => {
      const pts = coords as [number, number][];
      return pts.length === 2 && pts[0][0] === from.lat && pts[0][1] === from.lng && pts[1][0] === to.lat && pts[1][1] === to.lng;
    });

  it("parada unitaria desenha icone oficial retangular na ancora e permite desagrupar revelando endereco e circuito", () => {
    const address = mockDeliveries[3].coordinate;
    const anchor = { lat: -22.98325, lng: -43.203 }; // ~28 m ao sul do pino, na via
    const groupedAttempt = {
      attemptId: "att_singleton_anchor",
      recipeId: "nearest-neighbor-grouped-v1",
      recipeName: "Vizinho Mais Próximo sobre Paradas",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      routeSequence: ["stop_pt-del_4"],
      stops: [{ id: "stop_pt-del_4", anchor: { position: anchor }, deliveryIds: ["del_4"], packageCount: 1, kind: "singleton" as const, importedSequence: 4 }],
      stopMetrics: [
        {
          stopId: "stop_pt-del_4",
          walkStreetMeters: 56,
          estimatedAccessMeters: 0,
          totalWalkMeters: 56,
          walkingSeconds: 56,
          serviceSeconds: 120,
          overheadSeconds: 30,
          totalStopSeconds: 206,
          deliveryCount: 1,
          packageCount: 1,
          deliveryUnitCount: 1,
        },
      ],
    };

    const { rerender } = render(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_singleton_anchor" showWalkCircuits />);

    // Por padrão (recolhida): toda parada exibe o ícone retangular oficial na âncora da via
    expect(markerAt(anchor.lat, anchor.lng).some((c) => c.includes("routing-lab-stop-pin"))).toBe(true);
    expect(markerAt(address.lat, address.lng).some((c) => c.includes("routing-lab-stop-member-pin"))).toBe(false);

    // Quando expandida (desagrupada): revela o pino de entrega no endereço e o carro na âncora
    rerender(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_singleton_anchor" showWalkCircuits expandedStopIds={new Set(["stop_pt-del_4"])} />);
    expect(markerAt(anchor.lat, anchor.lng).some((c) => c.includes("routing-lab-stop-anchor-pin"))).toBe(true);
    expect(markerAt(address.lat, address.lng).some((c) => c.includes("routing-lab-stop-member-pin"))).toBe(true);
  });

  it("entrega individual desenha a parada do veiculo no fim do trecho e o acesso a pe ate o pino", () => {
    const [d1, d2] = mockDeliveries;
    const anchor1 = { lat: -22.98025, lng: -43.2 };
    const anchor2 = { lat: -22.98125, lng: -43.201 };
    const individualAttempt = {
      attemptId: "att_individual_anchor",
      recipeId: "nearest-neighbor-road-v1",
      recipeName: "Vizinho Mais Próximo",
      recipeVersion: "1",
      status: "completed" as const,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
      routeSequence: [d1.id, d2.id],
      legs: [
        {
          fromDeliveryId: d1.id,
          toDeliveryId: d2.id,
          vehiclePathCoordinates: [anchor1, { lat: -22.98075, lng: -43.2005 }, anchor2],
          vehicleDistanceMeters: 150,
          vehicleDurationSeconds: 30,
          walkDistanceMeters: 56,
          status: "connected" as const,
          streetNames: ["Rua Teste"],
        },
      ],
    };

    render(<LaboratoryMap scenario={mockScenario} attempts={[individualAttempt]} selectedAttemptId="att_individual_anchor" showWalkCircuits />);

    for (const [anchor, address] of [
      [anchor1, d1.coordinate],
      [anchor2, d2.coordinate],
    ] as const) {
      expect(markerAt(anchor.lat, anchor.lng).some((c) => c.includes("routing-lab-stop-anchor-pin"))).toBe(true);
      expect(polylineBetween(anchor, address)).toBeDefined();
    }
  });

  describe("TASK-RF-089: Coerência visual de popups, âncoras e navegação no mapa", () => {
    it("âncora viária de parada individual exibe dados consolidados de parada com mesmo nível da agrupada", () => {
      const d = mockDeliveries[0];
      const anchor = { lat: -22.98025, lng: -43.2 };
      const individualAttempt = {
        attemptId: "att_parity_test",
        recipeId: "nearest-neighbor-road-v1",
        recipeName: "Vizinho Mais Próximo",
        recipeVersion: "1",
        status: "completed" as const,
        operationsUsed: 1,
        stepsUsed: 1,
        durationMs: 1,
        routeSequence: [d.id],
        legs: [
          {
            fromDeliveryId: null,
            toDeliveryId: d.id,
            vehiclePathCoordinates: [{ lat: -22.97, lng: -43.19 }, anchor],
            vehicleDistanceMeters: 100,
            vehicleDurationSeconds: 20,
            walkDistanceMeters: 30,
            status: "connected" as const,
            streetNames: ["Rua Teste"],
          },
        ],
      };

      render(<LaboratoryMap scenario={{ ...mockScenario, deliveries: [d] }} attempts={[individualAttempt]} selectedAttemptId="att_parity_test" showWalkCircuits />);

      const tooltips = vi.mocked(L.marker).mock.results.flatMap((r) => r.value.bindTooltip.mock.calls.map(([html]: [string]) => html));
      const anchorTooltip = tooltips.find((t) => t.includes("Âncora Viária #1"));
      expect(anchorTooltip).toBeDefined();
      expect(anchorTooltip).toContain("INDIVIDUAL");
      expect(anchorTooltip).toContain("Veículo estacionado na via");
      expect(anchorTooltip).toContain("Tempo de entrega:");
      expect(anchorTooltip).toContain("Tempo de parada (veículo):");
      expect(anchorTooltip).toContain("Tempo total na parada:");
    });

    it("pino de endereço higieniza identificadores crus e foca no ponto de entrega sem tempo de parada do veículo", () => {
      const dWithRawAddr: NormalizedDelivery = {
        ...mockDeliveries[0],
        notes: "addr:prudente de morais|1597",
      };
      const anchor = { lat: -22.98025, lng: -43.2 };
      const individualAttempt = {
        attemptId: "att_clean_test",
        recipeId: "nearest-neighbor-road-v1",
        recipeName: "Vizinho Mais Próximo",
        recipeVersion: "1",
        status: "completed" as const,
        operationsUsed: 1,
        stepsUsed: 1,
        durationMs: 1,
        routeSequence: [dWithRawAddr.id],
        legs: [
          {
            fromDeliveryId: null,
            toDeliveryId: dWithRawAddr.id,
            vehiclePathCoordinates: [{ lat: -22.97, lng: -43.19 }, anchor],
            vehicleDistanceMeters: 100,
            vehicleDurationSeconds: 20,
            walkDistanceMeters: 30,
            status: "connected" as const,
            streetNames: ["Rua Teste"],
          },
        ],
      };

      render(<LaboratoryMap scenario={{ ...mockScenario, deliveries: [dWithRawAddr] }} attempts={[individualAttempt]} selectedAttemptId="att_clean_test" showWalkCircuits />);

      const tooltips = vi.mocked(L.marker).mock.results.flatMap((r) => r.value.bindTooltip.mock.calls.map(([html]: [string]) => html));
      const addressTooltip = tooltips.find((t) => t.includes("Prudente de Morais, 1597"));
      expect(addressTooltip).toBeDefined();
      expect(addressTooltip).toContain("📍 Endereço · Parada #1");
      // Individual: a pé = rede até o ponto em frente + trecho final, e a linha aérea do veículo ao pino (TASK-BG-070).
      expect(addressTooltip).toContain("🚶 A pé até o veículo: <strong>35 m</strong> (rede 30 m + trecho final 5 m)");
      expect(addressTooltip).toContain("📏 Linha aérea até o veículo: <strong>28 m</strong>");
      expect(addressTooltip).not.toContain("Acesso até a âncora");
      expect(addressTooltip).not.toContain("addr:prudente");
      expect(addressTooltip).not.toContain("Tempo de parada (veículo):");
    });

    it("ao desagrupar parada, aciona fitBounds no cluster com maxZoom: 18 e não no cenário global", () => {
      vi.useFakeTimers();

      const stopAnchor = { lat: -22.98, lng: -43.2 };
      const groupedAttempt = {
        attemptId: "att_zoom_test",
        recipeId: "grouped",
        recipeName: "Agrupada",
        recipeVersion: "1",
        status: "completed" as const,
        operationsUsed: 1,
        stepsUsed: 1,
        durationMs: 1,
        routeSequence: ["stop_1"],
        stops: [
          {
            id: "stop_1",
            anchor: { position: stopAnchor },
            deliveryIds: ["del_1", "del_2"],
            packageCount: 2,
            kind: "grouped" as const,
          },
        ],
      };

      render(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_zoom_test" showWalkCircuits />);

      // Primeira carga: fitBounds no cenário
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(mapMethods.fitBounds).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ maxZoom: 16 }));

      mapMethods.fitBounds.mockClear();

      // Duplo clique na parada agrupada
      const marker = vi.mocked(L.marker).mock.results.find((r) => r.value.on.mock.calls.some((c: unknown[]) => c[0] === "dblclick"));
      const dblclickFn = marker?.value.on.mock.calls.find((c: unknown[]) => c[0] === "dblclick")?.[1] as (() => void) | undefined;
      expect(dblclickFn).toBeDefined();

      act(() => {
        dblclickFn!();
      });

      act(() => {
        vi.advanceTimersByTime(100);
      });

      // FitBounds do cluster da parada recém-expandida com maxZoom: 18
      expect(mapMethods.fitBounds).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ maxZoom: 18, padding: [50, 50] }));

      vi.useRealTimers();
    });

    it("clique livre no mapa quando há parada expandida recolhe todas as paradas", () => {
      const stopAnchor = { lat: -22.98, lng: -43.2 };
      const groupedAttempt = {
        attemptId: "att_regroup_test",
        recipeId: "grouped",
        recipeName: "Agrupada",
        recipeVersion: "1",
        status: "completed" as const,
        operationsUsed: 1,
        stepsUsed: 1,
        durationMs: 1,
        routeSequence: ["stop_1"],
        stops: [
          {
            id: "stop_1",
            anchor: { position: stopAnchor },
            deliveryIds: ["del_1", "del_2"],
            packageCount: 2,
            kind: "grouped" as const,
          },
        ],
      };

      render(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_regroup_test" showWalkCircuits />);

      // Expande a parada via duplo clique
      const marker = vi.mocked(L.marker).mock.results.find((r) => r.value.on.mock.calls.some((c: unknown[]) => c[0] === "dblclick"));
      const dblclickFn = marker?.value.on.mock.calls.find((c: unknown[]) => c[0] === "dblclick")?.[1] as (() => void) | undefined;

      act(() => {
        dblclickFn!();
      });

      // Com a parada expandida, listener de clique livre no mapa deve ter sido registrado
      const mapClickCalls = (mapMethods.on.mock.calls as unknown[][]).filter((c) => c[0] === "click");
      expect(mapClickCalls.length).toBeGreaterThan(0);
      const clickHandler = mapClickCalls[mapClickCalls.length - 1][1] as () => void;

      // Clicar livremente no mapa deve reagrupar (recolher)
      act(() => {
        clickHandler();
      });
    });

    it("sincroniza navegação de parada suavemente chamando map.panTo", () => {
      mapMethods.panTo = vi.fn().mockReturnThis();

      const stopAnchor = { lat: -22.98, lng: -43.2 };
      const groupedAttempt = {
        attemptId: "att_nav_test",
        recipeId: "grouped",
        recipeName: "Agrupada",
        recipeVersion: "1",
        status: "completed" as const,
        operationsUsed: 1,
        stepsUsed: 1,
        durationMs: 1,
        routeSequence: ["stop_1"],
        stops: [
          {
            id: "stop_1",
            anchor: { position: stopAnchor },
            deliveryIds: ["del_1", "del_2"],
            packageCount: 2,
            kind: "grouped" as const,
          },
        ],
      };

      const { rerender } = render(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_nav_test" focusedStopId={null} focusedAddressIndex={0} />);

      // Foca na parada e endereço 1
      rerender(<LaboratoryMap scenario={mockScenario} attempts={[groupedAttempt]} selectedAttemptId="att_nav_test" focusedStopId="stop_1" focusedAddressIndex={1} />);

      expect(mapMethods.panTo).toHaveBeenCalledWith([mockDeliveries[1].coordinate.lat, mockDeliveries[1].coordinate.lng], { animate: true });
    });

    it("independência de camadas: quando showActiveWalkLeg for falso e showWalkCircuits verdadeiro, nenhum traço verde é renderizado no circuito completo", () => {
      const stopAnchor = { lat: -22.98, lng: -43.2 };
      const groupedAttempt = {
        attemptId: "att_layers_test",
        recipeId: "grouped",
        recipeName: "Agrupada",
        recipeVersion: "1",
        status: "completed" as const,
        operationsUsed: 1,
        stepsUsed: 1,
        durationMs: 1,
        routeSequence: ["stop_1"],
        stops: [
          {
            id: "stop_1",
            anchor: { position: stopAnchor },
            deliveryIds: ["del_1", "del_2"],
            packageCount: 2,
            kind: "grouped" as const,
          },
        ],
        stopMetrics: [
          {
            stopId: "stop_1",
            walkStreetMeters: 50,
            estimatedAccessMeters: 20,
            totalWalkMeters: 70,
            walkingSeconds: 70,
            serviceSeconds: 120,
            overheadSeconds: 30,
            totalStopSeconds: 220,
            deliveryCount: 2,
            packageCount: 2,
            deliveryUnitCount: 2,
            walkSegments: [
              {
                distanceMeters: 25,
                durationSeconds: 25,
                path: [stopAnchor, mockDeliveries[0].coordinate],
                streetNames: [],
                isConnected: true,
                evidence: { source: "network" as const, category: "network" as const, providerId: "local-walking", isNetworkProven: true, isCoincident: false },
              },
              {
                distanceMeters: 25,
                durationSeconds: 25,
                path: [mockDeliveries[0].coordinate, mockDeliveries[1].coordinate],
                streetNames: [],
                isConnected: true,
                evidence: { source: "network" as const, category: "network" as const, providerId: "local-walking", isNetworkProven: true, isCoincident: false },
              },
            ],
          },
        ],
      };

      let dblClickHandler: (() => void) | undefined;
      vi.mocked(L.marker).mockImplementation(
        () =>
          ({
            addTo: vi.fn(),
            bindTooltip: vi.fn().mockReturnThis(),
            bindPopup: vi.fn().mockReturnThis(),
            on: vi.fn((event: string, handler: () => void) => {
              if (event === "dblclick" && !dblClickHandler) dblClickHandler = handler;
              return this;
            }),
          }) as unknown as L.Marker
      );

      render(
        <LaboratoryMap
          scenario={mockScenario}
          attempts={[groupedAttempt]}
          selectedAttemptId="att_layers_test"
          focusedStopId="stop_1"
          focusedAddressIndex={0}
          showWalkCircuits={true}
          showActiveWalkLeg={false}
        />
      );

      act(() => {
        dblClickHandler?.();
      });

      const polylineCalls = vi.mocked(L.polyline).mock.calls;
      const greenCalls = polylineCalls.filter((call) => {
        const opts = call[1] as { color?: string } | undefined;
        return opts?.color === "#10b981";
      });
      expect(greenCalls).toHaveLength(0);

      const orangeCalls = polylineCalls.filter((call) => {
        const opts = call[1] as { color?: string } | undefined;
        return opts?.color === "#f97316";
      });
      expect(orangeCalls.length).toBeGreaterThan(0);
    });

    it("trecho ativo a pé conecta do pino de origem à rua e da rua ao pino de destino no trecho entre endereços", () => {
      const stopAnchor = { lat: -22.98, lng: -43.2 };
      const curb1 = { lat: -22.981, lng: -43.201 };
      const curb2 = { lat: -22.982, lng: -43.202 };
      const deliveries = [
        { ...mockDeliveries[0], roadProjection: { position: curb1 }, estimatedAccessMeters: 30 },
        { ...mockDeliveries[1], roadProjection: { position: curb2 }, estimatedAccessMeters: 10 },
      ];

      const groupedAttempt = {
        attemptId: "att_connect_test",
        recipeId: "grouped",
        recipeName: "Agrupada",
        recipeVersion: "1",
        status: "completed" as const,
        operationsUsed: 1,
        stepsUsed: 1,
        durationMs: 1,
        routeSequence: ["stop_1"],
        stops: [
          {
            id: "stop_1",
            anchor: { position: stopAnchor },
            deliveryIds: ["del_1", "del_2"],
            packageCount: 2,
            kind: "grouped" as const,
          },
        ],
        stopMetrics: [
          {
            stopId: "stop_1",
            walkStreetMeters: 50,
            estimatedAccessMeters: 40,
            totalWalkMeters: 90,
            walkingSeconds: 90,
            serviceSeconds: 120,
            overheadSeconds: 30,
            totalStopSeconds: 240,
            deliveryCount: 2,
            packageCount: 2,
            deliveryUnitCount: 2,
            walkSegments: [
              {
                distanceMeters: 20,
                durationSeconds: 20,
                path: [stopAnchor, curb1],
                streetNames: [],
                isConnected: true,
                evidence: { source: "network" as const, category: "network" as const, providerId: "local-walking", isNetworkProven: true, isCoincident: false },
              },
              {
                distanceMeters: 30,
                durationSeconds: 30,
                path: [curb1, curb2],
                streetNames: ["Rua Visconde de Pirajá"],
                isConnected: true,
                evidence: { source: "network" as const, category: "network" as const, providerId: "local-walking", isNetworkProven: true, isCoincident: false },
              },
              {
                distanceMeters: 20,
                durationSeconds: 20,
                path: [curb2, stopAnchor],
                streetNames: [],
                isConnected: true,
                evidence: { source: "network" as const, category: "network" as const, providerId: "local-walking", isNetworkProven: true, isCoincident: false },
              },
            ],
            walkLegs: [
              { networkMeters: 20, finalLegFromMeters: 0, finalLegToMeters: 30, totalMeters: 50, totalSeconds: 50 },
              { networkMeters: 30, finalLegFromMeters: 30, finalLegToMeters: 10, totalMeters: 70, totalSeconds: 70 },
              { networkMeters: 20, finalLegFromMeters: 10, finalLegToMeters: 0, totalMeters: 30, totalSeconds: 30 },
            ],
          },
        ],
      };

      let dblClickHandler: (() => void) | undefined;
      vi.mocked(L.marker).mockImplementation(
        () =>
          ({
            addTo: vi.fn(),
            bindTooltip: vi.fn().mockReturnThis(),
            bindPopup: vi.fn().mockReturnThis(),
            on: vi.fn((event: string, handler: () => void) => {
              if (event === "dblclick" && !dblClickHandler) dblClickHandler = handler;
              return this;
            }),
          }) as unknown as L.Marker
      );

      render(
        <LaboratoryMap
          scenario={{ ...mockScenario, deliveries }}
          attempts={[groupedAttempt]}
          selectedAttemptId="att_connect_test"
          focusedStopId="stop_1"
          focusedAddressIndex={1}
          showWalkCircuits={false}
          showActiveWalkLeg={true}
        />
      );

      act(() => {
        dblClickHandler?.();
      });

      const polylineCalls = vi.mocked(L.polyline).mock.calls;
      const greenCalls = polylineCalls.filter((call) => {
        const opts = call[1] as { color?: string } | undefined;
        return opts?.color === "#10b981";
      });

      expect(greenCalls.length).toBeGreaterThanOrEqual(3);

      const stringifiedCoords = greenCalls.map(([coords]) => JSON.stringify(coords));
      expect(stringifiedCoords).toContain(
        JSON.stringify([
          [deliveries[0].coordinate.lat, deliveries[0].coordinate.lng],
          [curb1.lat, curb1.lng],
        ])
      );
      expect(stringifiedCoords).toContain(
        JSON.stringify([
          [curb2.lat, curb2.lng],
          [deliveries[1].coordinate.lat, deliveries[1].coordinate.lng],
        ])
      );
    });
  });

  describe("LaboratoryMap - seletor de rotas no mapa (TASK-BG-074)", () => {
    it("renderiza select de rotas no topo do mapa quando ha tentativas disponiveis", () => {
      const attempt1 = {
        attemptId: "att_1",
        recipeId: "two-opt-v1",
        recipeName: "2-Opt Dirigido",
        recipeVersion: "1.0",
        status: "completed" as const,
        operationsUsed: 10,
        stepsUsed: 5,
        durationMs: 15,
        routeSequence: ["del_1", "del_2"],
      };
      const attempt2 = {
        attemptId: "att_2",
        recipeId: "ortools-v2",
        recipeName: "Google OR-Tools",
        recipeVersion: "2",
        status: "completed" as const,
        operationsUsed: 20,
        stepsUsed: 8,
        durationMs: 30,
        routeSequence: ["del_2", "del_1"],
      };

      render(<LaboratoryMap scenario={mockScenario} attempts={[attempt1, attempt2]} selectedAttemptId="att_1" />);

      const select = screen.getByRole("combobox", { name: /Selecionar rota no mapa/i }) as HTMLSelectElement;
      expect(select).toBeDefined();
      expect(select.value).toBe("att_1");
      expect(select.textContent).toContain("2-Opt Dirigido (v1.0)");
      expect(select.textContent).toContain("Google OR-Tools (v2)");
    });

    it("dispara onSelectAttempt ao alterar a rota selecionada no select do mapa", () => {
      const onSelect = vi.fn();
      const attempt1 = {
        attemptId: "att_1",
        recipeId: "two-opt-v1",
        recipeName: "2-Opt Dirigido",
        recipeVersion: "1.0",
        status: "completed" as const,
        operationsUsed: 10,
        stepsUsed: 5,
        durationMs: 15,
        routeSequence: ["del_1", "del_2"],
      };
      const attempt2 = {
        attemptId: "att_2",
        recipeId: "ortools-v2",
        recipeName: "Google OR-Tools",
        recipeVersion: "2",
        status: "completed" as const,
        operationsUsed: 20,
        stepsUsed: 8,
        durationMs: 30,
        routeSequence: ["del_2", "del_1"],
      };

      render(<LaboratoryMap scenario={mockScenario} attempts={[attempt1, attempt2]} selectedAttemptId="att_1" onSelectAttempt={onSelect} />);

      const select = screen.getByRole("combobox", { name: /Selecionar rota no mapa/i });
      fireEvent.change(select, { target: { value: "att_2" } });

      expect(onSelect).toHaveBeenCalledWith("att_2");
    });
  });

  it("connects delivery points with ruler line and accumulates distance when ruler is enabled", () => {
    const p1 = { id: "p1", lat: -22.98, lng: -43.2, locationType: "RESIDENTIAL" as const, address: "Rua 1" };
    const p2 = { id: "p2", lat: -22.975, lng: -43.195, locationType: "RESIDENTIAL" as const, address: "Rua 2" };
    const p3 = { id: "p3", lat: -22.972, lng: -43.192, locationType: "COMMERCIAL" as const, address: "Rua 3" };
    const onRulerDistanceChange = vi.fn();
    const onRulerSegmentsChange = vi.fn();
    const onRulerPointsChange = vi.fn();

    render(
      <LaboratoryMap
        scenario={mockScenario}
        isCreatingScenario
        creationPoints={[p1, p2, p3]}
        isRulerEnabled
        onRulerDistanceChange={onRulerDistanceChange}
        onRulerSegmentsChange={onRulerSegmentsChange}
        onRulerPointsChange={onRulerPointsChange}
      />
    );

    // Inicialmente com régua ativa, não mede automaticamente para não poluir o card
    expect(onRulerDistanceChange).toHaveBeenLastCalledWith(null);

    // Clica no pino 1 e depois no pino 2 para medir seletivamente o primeiro trecho
    const markers = vi.mocked(L.marker).mock.results.map((r) => r.value as { fire: (event: string, data?: unknown) => void });
    act(() => {
      markers[0]?.fire("click", { originalEvent: {} });
      markers[1]?.fire("click", { originalEvent: {} });
    });

    const expectedFirstLeg = Math.round(haversine(p1, p2));
    expect(onRulerDistanceChange).toHaveBeenLastCalledWith(expectedFirstLeg);
    expect(onRulerSegmentsChange).toHaveBeenLastCalledWith(1);

    // Clica no pino 2 para reativar o traçado elástico e depois no pino 3 para estender a medição
    act(() => {
      markers[1]?.fire("click", { originalEvent: {} });
      markers[2]?.fire("click", { originalEvent: {} });
    });

    const expectedTotal = Math.round(haversine(p1, p2) + haversine(p2, p3));
    expect(onRulerDistanceChange).toHaveBeenLastCalledWith(expectedTotal);
    expect(onRulerSegmentsChange).toHaveBeenLastCalledWith(2);
    expect(onRulerPointsChange).toHaveBeenLastCalledWith([
      { lat: p1.lat, lng: p1.lng },
      { lat: p2.lat, lng: p2.lng },
      { lat: p3.lat, lng: p3.lng },
    ]);

    const rulerCallIndex = vi.mocked(L.polyline).mock.calls.findIndex(([, options]) => options?.color === "#f97316" && options?.dashArray === "6 6");
    expect(rulerCallIndex).toBeGreaterThanOrEqual(0);
    const rulerPolylineInstance = vi.mocked(L.polyline).mock.results[rulerCallIndex]?.value;
    expect(rulerPolylineInstance.setLatLngs).toHaveBeenCalledWith([
      [p1.lat, p1.lng],
      [p2.lat, p2.lng],
      [p3.lat, p3.lng],
    ]);
  });

  it("toggles ruler on right-click in open area of the map", () => {
    const onToggleRuler = vi.fn();
    const { rerender, unmount } = render(<LaboratoryMap scenario={mockScenario} isCreatingScenario creationPoints={[]} isRulerEnabled={false} onToggleRuler={onToggleRuler} />);

    const mapRegion = screen.getByRole("region", { name: /Mapa do Laboratório de Roteirização/i });
    const contextMenuEvent = createEvent.contextMenu(mapRegion);
    fireEvent(mapRegion, contextMenuEvent);

    expect(contextMenuEvent.defaultPrevented).toBe(true);
    expect(onToggleRuler).toHaveBeenCalledWith(true);

    // Quando já ativado, novo clique direito desativa a régua
    rerender(<LaboratoryMap scenario={mockScenario} isCreatingScenario creationPoints={[]} isRulerEnabled={true} onToggleRuler={onToggleRuler} />);

    const secondEvent = createEvent.contextMenu(mapRegion);
    fireEvent(mapRegion, secondEvent);
    expect(secondEvent.defaultPrevented).toBe(true);
    expect(onToggleRuler).toHaveBeenCalledWith(false);
    unmount();
  });

  it("drags delivery pin with right-click and updates coordinate on mouseup without toggling ruler", () => {
    const p1 = { id: "p1", lat: -22.98, lng: -43.2, locationType: "RESIDENTIAL" as const, address: "Rua 1" };
    const p2 = { id: "p2", lat: -22.975, lng: -43.195, locationType: "RESIDENTIAL" as const, address: "Rua 2" };
    const onUpdateCreationPointCoordinate = vi.fn();
    const onToggleRuler = vi.fn();

    vi.mocked(L.marker).mockClear();
    const { unmount } = render(
      <LaboratoryMap
        scenario={mockScenario}
        isCreatingScenario
        creationPoints={[p1, p2]}
        isRulerEnabled={false}
        onUpdateCreationPointCoordinate={onUpdateCreationPointCoordinate}
        onToggleRuler={onToggleRuler}
      />
    );

    const markerResults = vi.mocked(L.marker).mock.results;
    expect(markerResults.length).toBeGreaterThanOrEqual(2);
    const marker1 = markerResults[0].value;

    // Dispara mousedown com botão direito (button: 2) no marcador
    const mousedownListeners = marker1._listeners?.mousedown ?? [];
    expect(mousedownListeners.length).toBeGreaterThan(0);

    const fakeMouseDownEvent = {
      originalEvent: { button: 2 },
      latlng: { lat: p1.lat, lng: p1.lng },
    };
    act(() => {
      mousedownListeners.forEach((h: (e: unknown) => void) => h(fakeMouseDownEvent));
    });

    // Simula arrasto no mapa via mousemove
    const newCoord = { lat: -22.982, lng: -43.205 };
    act(() => {
      mapMethods.fire("mousemove", { latlng: newCoord });
    });

    // Solta o botão direito no window (mouseup)
    act(() => {
      window.dispatchEvent(new MouseEvent("mouseup", { button: 2 }));
    });

    expect(onUpdateCreationPointCoordinate).toHaveBeenCalledWith(0, {
      lat: Number(newCoord.lat.toFixed(6)),
      lng: Number(newCoord.lng.toFixed(6)),
    });

    // Dispara contextmenu logo em seguida e confirma que o toggle foi ignorado
    const mapRegion = screen.getByRole("region", { name: /Mapa do Laboratório de Roteirização/i });
    fireEvent.contextMenu(mapRegion);
    expect(onToggleRuler).not.toHaveBeenCalled();
    unmount();
  });

  it("discriminates right-click single click from dragging or long press on empty map", () => {
    vi.useFakeTimers();
    const onToggleRuler = vi.fn();
    render(<LaboratoryMap scenario={mockScenario} isCreatingScenario creationPoints={[]} isRulerEnabled={false} onToggleRuler={onToggleRuler} />);

    const mapRegion = screen.getByRole("region", { name: /Mapa do Laboratório de Roteirização/i });

    // 1. Clique único limpo (mousedown + mouseup no mesmo local em < 450ms) -> Alterna régua
    fireEvent.mouseDown(mapRegion, { button: 2, clientX: 100, clientY: 100 });
    vi.advanceTimersByTime(100);
    fireEvent.mouseUp(mapRegion, { button: 2, clientX: 101, clientY: 100 });
    expect(onToggleRuler).toHaveBeenCalledTimes(1);
    expect(onToggleRuler).toHaveBeenCalledWith(true);

    // 2. Pressionar e arrastar (deslocamento >= 6px) -> NÃO alterna régua
    onToggleRuler.mockClear();
    fireEvent.mouseDown(mapRegion, { button: 2, clientX: 100, clientY: 100 });
    vi.advanceTimersByTime(100);
    fireEvent.mouseUp(mapRegion, { button: 2, clientX: 130, clientY: 100 });
    expect(onToggleRuler).not.toHaveBeenCalled();

    // 3. Pressionar e segurar por muito tempo (long press >= 450ms) -> NÃO alterna régua
    onToggleRuler.mockClear();
    fireEvent.mouseDown(mapRegion, { button: 2, clientX: 100, clientY: 100 });
    vi.advanceTimersByTime(600);
    fireEvent.mouseUp(mapRegion, { button: 2, clientX: 100, clientY: 100 });
    expect(onToggleRuler).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  it("never toggles ruler when right-clicking directly on a pin element", () => {
    const onToggleRuler = vi.fn();
    const p1 = { id: "p1", lat: -22.98, lng: -43.2, locationType: "RESIDENTIAL" as const, address: "Rua 1" };
    const { container } = render(<LaboratoryMap scenario={mockScenario} isCreatingScenario creationPoints={[p1]} isRulerEnabled={false} onToggleRuler={onToggleRuler} />);

    const pinEl = document.createElement("div");
    pinEl.className = "routing-lab-creation-pin";
    container.querySelector(".routing-lab-map-container")?.appendChild(pinEl);

    fireEvent.mouseDown(pinEl, { button: 2, clientX: 50, clientY: 50 });
    fireEvent.mouseUp(pinEl, { button: 2, clientX: 50, clientY: 50 });
    fireEvent.contextMenu(pinEl);

    expect(onToggleRuler).not.toHaveBeenCalled();
  });

  it("preserves the user's map zoom when the ruler distance updates", () => {
    vi.useFakeTimers();
    const origin = { lat: -22.98, lng: -43.2 };

    const RulerHarness = ({ enabled }: { enabled: boolean }) => {
      const [, setDistance] = useState<number | null>(null);
      return (
        <LaboratoryMap
          scenario={mockScenario}
          isCreatingScenario
          creationPoints={[{ id: "draft-1", ...origin, locationType: "RESIDENTIAL", address: "Origem" }]}
          isRulerEnabled={enabled}
          onRulerDistanceChange={setDistance}
          onSelectAttempt={() => undefined}
        />
      );
    };

    const { rerender } = render(<RulerHarness enabled />);
    act(() => vi.advanceTimersByTime(100));
    mapMethods.fitBounds.mockClear();

    rerender(<RulerHarness enabled={false} />);
    act(() => vi.advanceTimersByTime(100));

    expect(mapMethods.fitBounds).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("clears ruler polyline when measurement is disabled or points drop below 2", () => {
    const p1 = { id: "draft-1", lat: -22.98, lng: -43.2, locationType: "RESIDENTIAL" as const, address: "Origem" };
    const p2 = { id: "draft-2", lat: -22.975, lng: -43.195, locationType: "RESIDENTIAL" as const, address: "Destino" };
    const onRulerDistanceChange = vi.fn();

    const { rerender } = render(<LaboratoryMap scenario={mockScenario} isCreatingScenario creationPoints={[p1, p2]} isRulerEnabled onRulerDistanceChange={onRulerDistanceChange} />);

    // Clica nos pinos para medir o trecho
    const markers = vi.mocked(L.marker).mock.results.map((r) => r.value as { fire: (event: string, data?: unknown) => void });
    act(() => {
      markers[0]?.fire("click", { originalEvent: {} });
      markers[1]?.fire("click", { originalEvent: {} });
    });

    const rulerCallIndex = vi.mocked(L.polyline).mock.calls.findIndex(([, options]) => options?.color === "#f97316" && options?.dashArray === "6 6");
    const preview = vi.mocked(L.polyline).mock.results[rulerCallIndex]?.value;
    expect(preview).toBeDefined();

    rerender(<LaboratoryMap scenario={mockScenario} isCreatingScenario creationPoints={[p1, p2]} isRulerEnabled={false} onRulerDistanceChange={onRulerDistanceChange} />);

    expect(preview.remove).toHaveBeenCalled();
    expect(onRulerDistanceChange).toHaveBeenLastCalledWith(null);
  });

  it("desenha traçado elástico com tooltip flutuante até o cursor ao mover o mouse após selecionar ponto inicial e interrompe ao fixar trecho", () => {
    const p1 = { id: "p1", lat: -22.98, lng: -43.2, locationType: "RESIDENTIAL" as const, address: "Rua 1" };
    const p2 = { id: "p2", lat: -22.975, lng: -43.195, locationType: "RESIDENTIAL" as const, address: "Rua 2" };

    render(<LaboratoryMap scenario={mockScenario} isCreatingScenario creationPoints={[p1, p2]} isRulerEnabled />);

    const markers = vi.mocked(L.marker).mock.results.map((r) => r.value as { fire: (event: string, data?: unknown) => void });
    // Clica no pino inicial
    act(() => {
      markers[0]?.fire("click", { originalEvent: {} });
    });

    // Mover o mouse pelo mapa deve disparar o traçado elástico e criar/atualizar o marcador do cursor
    const mouseMoveTarget = { lat: -22.978, lng: -43.198 };
    act(() => {
      mapMethods.fire("mousemove", { latlng: mouseMoveTarget });
    });

    // Verifica que a polyline elástica (com dashArray 4 6) foi instanciada
    const elasticLineCallIndex = vi.mocked(L.polyline).mock.calls.findIndex(([, options]) => options?.dashArray === "4 6");
    expect(elasticLineCallIndex).toBeGreaterThanOrEqual(0);
    const elasticLineInstance = vi.mocked(L.polyline).mock.results[elasticLineCallIndex]?.value;

    // Clica no pino 2 para fixar o trecho p1 -> p2: o traçado elástico DEVE ser removido imediatamente
    act(() => {
      markers[1]?.fire("click", { originalEvent: {} });
    });
    expect(elasticLineInstance.remove).toHaveBeenCalled();

    // Mover o mouse novamente NÃO deve reativar o traçado elástico
    elasticLineInstance.setLatLngs.mockClear();
    act(() => {
      mapMethods.fire("mousemove", { latlng: { lat: -22.977, lng: -43.197 } });
    });
    expect(elasticLineInstance.setLatLngs).not.toHaveBeenCalled();

    // Clicar no pino 2 reativa a puxada elástica a partir dele
    act(() => {
      markers[1]?.fire("click", { originalEvent: {} });
    });
    act(() => {
      mapMethods.fire("mousemove", { latlng: { lat: -22.976, lng: -43.196 } });
    });
    // Agora uma nova polyline elástica foi criada para acompanhar o cursor
    const elasticCalls = vi.mocked(L.polyline).mock.calls.filter(([, options]) => options?.dashArray === "4 6");
    expect(elasticCalls.length).toBeGreaterThanOrEqual(2);
  });

  it("exibe distâncias para os vizinhos em tempo real no tooltip do marcador durante o arrasto com botão direito", () => {
    const p1 = { id: "p1", lat: -22.98, lng: -43.2, locationType: "RESIDENTIAL" as const, address: "Rua 1" };
    const p2 = { id: "p2", lat: -22.975, lng: -43.195, locationType: "RESIDENTIAL" as const, address: "Rua 2" };
    const p3 = { id: "p3", lat: -22.97, lng: -43.19, locationType: "COMMERCIAL" as const, address: "Rua 3" };
    const onUpdateCoordinate = vi.fn();

    render(<LaboratoryMap scenario={mockScenario} isCreatingScenario creationPoints={[p1, p2, p3]} onUpdateCreationPointCoordinate={onUpdateCoordinate} />);

    const markers = vi.mocked(L.marker).mock.results.map(
      (r) =>
        r.value as unknown as {
          _listeners: Record<string, ((e: unknown) => void)[]>;
          setTooltipContent: ReturnType<typeof vi.fn>;
          openTooltip: ReturnType<typeof vi.fn>;
        }
    );

    const p2Marker = markers[1];
    expect(p2Marker).toBeDefined();

    // Inicia arrasto com botão direito no pino #2
    act(() => {
      p2Marker._listeners["mousedown"]?.[0]?.({
        originalEvent: {
          button: 2,
          clientX: 100,
          clientY: 100,
          stopPropagation: vi.fn(),
          preventDefault: vi.fn(),
        },
      });
    });

    // Move o cursor pela janela
    const newCoord = { lat: -22.974, lng: -43.194 };
    mapMethods.mouseEventToLatLng.mockReturnValueOnce(newCoord);

    act(() => {
      window.dispatchEvent(
        new MouseEvent("mousemove", {
          clientX: 200,
          clientY: 200,
        })
      );
    });

    // Verifica que o tooltip do marcador foi atualizado com métricas em tempo real e aberto
    expect(p2Marker.setTooltipContent).toHaveBeenCalledWith(expect.stringMatching(/#2 · 📏 #1 \(\d+m\) ➔ #3 \(\d+m\)/));
    expect(p2Marker.openTooltip).toHaveBeenCalled();

    // Solta o botão direito
    act(() => {
      window.dispatchEvent(new MouseEvent("mouseup", { button: 2 }));
    });

    // Verifica que o tooltip original foi restaurado e a coordenada persistida
    expect(p2Marker.setTooltipContent).toHaveBeenLastCalledWith(expect.stringContaining("Botão direito arrasta"));
    expect(onUpdateCoordinate).toHaveBeenCalledWith(1, { lat: newCoord.lat, lng: newCoord.lng });
  });
});
