import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LaboratoryMap } from "./LaboratoryMap";
import type { Scenario, NormalizedDelivery } from "../../core/types";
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
    expect(screen.getByText(/Duplo clique no mapa enquadra todas as paradas/i)).toBeDefined();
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
});
