import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import "fake-indexeddb/auto";
import { LaboratoryPage } from "./LaboratoryPage";
import { clearActiveLabSession } from "./storage";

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
      on: vi.fn().mockReturnThis(),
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
    clearActiveLabSession();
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

    const editFormulaBtn = screen.getByText("Ajustar pesos da avaliação");
    fireEvent.click(editFormulaBtn);

    expect(screen.getByText("Pesos da avaliação da rodada")).toBeDefined();
    expect(screen.getByText("Carregar modelo de fórmula:")).toBeDefined();

    const cancelBtn = screen.getByText("Cancelar");
    fireEvent.click(cancelBtn);

    expect(screen.queryByText("Pesos da avaliação da rodada")).toBeNull();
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

  it("permite alternar entre rota aberta e circuito fechado circular", () => {
    render(<LaboratoryPage />);

    // Inicialmente sem veículo independente, Rota Circular deve estar desabilitada
    const circularBtn = screen.getByText("Rota Circular").closest("button")!;
    expect(circularBtn.hasAttribute("disabled")).toBe(true);

    // Simula posicionamento do veículo clicando no mapa
    const clickHandler = (mapMethods.on.mock.calls as unknown[][]).find((call: unknown[]) => call[0] === "click")?.[1] as ((e: { latlng: { lat: number; lng: number } }) => void) | undefined;
    expect(clickHandler).toBeDefined();
    act(() => {
      clickHandler?.({ latlng: { lat: -22.95, lng: -43.19 } });
    });

    // Com veículo independente definido, o botão é habilitado
    expect(circularBtn.hasAttribute("disabled")).toBe(false);

    fireEvent.click(circularBtn);

    // O botão circular agora fica ativo com aria-pressed="true"
    expect(circularBtn.getAttribute("aria-pressed")).toBe("true");

    const openBtn = screen.getByText("Rota Aberta").closest("button")!;
    fireEvent.click(openBtn);
    expect(openBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("permite selecionar e liberar o ponto inicial interativamente", () => {
    render(<LaboratoryPage />);

    const startSelect = screen.getByLabelText(/Seletor de ponto inicial/i) as HTMLSelectElement;
    expect(startSelect).toBeDefined();

    // Seleciona a primeira entrega disponível no select
    const targetOption = startSelect.options[1];
    expect(targetOption).toBeDefined();
    fireEvent.change(startSelect, { target: { value: targetOption.value } });

    // Deve exibir o badge de ponto inicial fixado e o botão Liberar
    expect(screen.getByText(/Início Fixado:/i)).toBeDefined();

    const clearBtn = screen.getByRole("button", { name: /Liberar/i });
    fireEvent.click(clearBtn);

    // O badge desaparece após liberar
    expect(screen.queryByText(/Início Fixado:/i)).toBeNull();
  });

  it("limpa tentativas, traçados e reseta extremos ao selecionar outro cenário", () => {
    render(<LaboratoryPage />);

    // Fixa um ponto inicial no cenário atual
    const startSelect = screen.getByLabelText(/Seletor de ponto inicial/i) as HTMLSelectElement;
    fireEvent.change(startSelect, { target: { value: startSelect.options[1].value } });
    expect(screen.getByText(/Início Fixado:/i)).toBeDefined();

    // Seleciona um preset diferente (Cenário Pequeno)
    const presetSelect = screen.getByLabelText(/Cenários Sintéticos Rápidos/i);
    fireEvent.change(presetSelect, { target: { value: "tiny" } });

    // O início fixado anterior foi limpo e os extremos voltam a ser livres
    expect(screen.queryByText(/Início Fixado:/i)).toBeNull();
  });

  it("exibe informações do status da malha viária nos controles de execução", () => {
    render(<LaboratoryPage />);

    expect(screen.getByText(/Malha|Verificando/i)).toBeDefined();
  });
});
