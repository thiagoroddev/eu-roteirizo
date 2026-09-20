import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "fake-indexeddb/auto";
import { LaboratoryPage } from "./LaboratoryPage";

const mapMethods = {
  setView: vi.fn().mockReturnThis(),
  fitBounds: vi.fn().mockReturnThis(),
  remove: vi.fn(),
  on: vi.fn().mockReturnThis(),
  off: vi.fn().mockReturnThis(),
  invalidateSize: vi.fn().mockReturnThis(),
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
    divIcon: vi.fn(() => ({})),
    polyline: vi.fn(() => ({
      addTo: vi.fn(),
      on: vi.fn().mockReturnThis(),
    })),
  },
}));

vi.mock("leaflet/dist/leaflet.css", () => ({}));

describe("browser/LaboratoryPage.tsx - Bancada Visual", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza o cabeçalho, seletor de cenário, catálogo e controles sem erros", () => {
    render(<LaboratoryPage />);

    expect(screen.getByText("Laboratório de Roteirização")).toBeDefined();
    expect(screen.getByText("1. Cenário e Entregas")).toBeDefined();
    expect(screen.getByText("2. Extremos e Políticas de Início/Fim")).toBeDefined();
    expect(screen.getByText("3. Agrupamento (Fatia Futura)")).toBeDefined();
    expect(screen.getByText("4. Catálogo de Receitas")).toBeDefined();
    expect(screen.getByText(/Executar Receitas Selecionadas/i)).toBeDefined();
  });

  it("exibe aviso claro de que agrupamento é recurso futuro inativo na fatia individual", () => {
    render(<LaboratoryPage />);

    expect(screen.getByText(/Recurso Futuro/i)).toBeDefined();
    expect(screen.getByText(/O agrupamento prévio\/posterior é uma etapa futura/i)).toBeDefined();
    expect(screen.getByText(/Nenhum \(Percurso Único Individual\)/i)).toBeDefined();
  });

  it("permite marcar e desmarcar receitas no catálogo", () => {
    render(<LaboratoryPage />);

    const selectAllBtn = screen.getByText("Selecionar Todas");
    fireEvent.click(selectAllBtn);
    expect(screen.getByText(/\d+ de \d+ receitas selecionadas/i)).toBeDefined();

    const deselectAllBtn = screen.getByText("Desmarcar Todas");
    fireEvent.click(deselectAllBtn);
    expect(screen.getByText(/0 de \d+ receitas selecionadas/i)).toBeDefined();
    expect(screen.getByText(/Selecione ao menos uma receita para iniciar a rodada/i)).toBeDefined();
  });

  it("abre e fecha o editor de fórmulas", () => {
    render(<LaboratoryPage />);

    const editFormulaBtn = screen.getByText("Editar Fórmula");
    fireEvent.click(editFormulaBtn);

    expect(screen.getByText("Editor de Fórmula de Avaliação")).toBeDefined();
    expect(screen.getByText("Carregar Preset Canônico:")).toBeDefined();

    const cancelBtn = screen.getByText("Cancelar");
    fireEvent.click(cancelBtn);

    expect(screen.queryByText("Editor de Fórmula de Avaliação")).toBeNull();
  });

  it("abre e fecha o modal de histórico de experimentos", () => {
    render(<LaboratoryPage />);

    const historyBtn = screen.getByText("Histórico");
    fireEvent.click(historyBtn);

    expect(screen.getByText("Histórico de Experimentos")).toBeDefined();
    expect(screen.getByText("Intercâmbio de Experimentos Offline")).toBeDefined();

    const closeBtn = screen.getByText("Fechar");
    fireEvent.click(closeBtn);

    expect(screen.queryByText("Histórico de Experimentos")).toBeNull();
  });
});
