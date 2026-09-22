import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LaboratoryMap } from "./LaboratoryMap";
import type { Scenario, NormalizedDelivery } from "../../core/types";
import type { StepDecisionTrace } from "../../core/trace";
import L from "leaflet";

const mapMethods = {
  setView: vi.fn().mockReturnThis(),
  fitBounds: vi.fn().mockReturnThis(),
  invalidateSize: vi.fn().mockReturnThis(),
  remove: vi.fn().mockReturnThis(),
  on: vi.fn().mockReturnThis(),
};

const layerGroupMethods = {
  addTo: vi.fn().mockReturnThis(),
  clearLayers: vi.fn().mockReturnThis(),
  addLayer: vi.fn().mockReturnThis(),
  removeLayer: vi.fn().mockReturnThis(),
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
    marker: vi.fn(() => ({
      addTo: vi.fn(),
      bindTooltip: vi.fn().mockReturnThis(),
      on: vi.fn().mockReturnThis(),
    })),
    divIcon: vi.fn((opts) => opts),
    polyline: vi.fn(() => ({
      addTo: vi.fn(),
      on: vi.fn().mockReturnThis(),
      bindTooltip: vi.fn().mockReturnThis(),
    })),
  },
}));

vi.mock("leaflet/dist/leaflet.css", () => ({}));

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
  beforeEach(() => {
    vi.clearAllMocks();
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
    expect(del3Html).toContain("background-color: #10b981");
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
    const redPathCall = polylineCalls.find((c) => (c[1] as { color?: string })?.color === "#ef4444");
    expect(redPathCall).toBeDefined();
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
});
