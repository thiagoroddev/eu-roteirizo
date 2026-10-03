import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ScenarioEditor } from "./ScenarioEditor";
import type { Scenario, ScenarioEndpoints } from "../../core/types";

describe("ScenarioEditor component", () => {
  const mockScenario: Scenario = {
    id: "scen-editor-test",
    revision: 1,
    title: "Cenário de Teste",
    importedAt: new Date().toISOString(),
    deliveries: [
      {
        id: "del_1",
        pointId: "Ponto 1",
        coordinate: { lat: -23.55, lng: -46.63 },
        roadProjection: { position: { lat: -23.55, lng: -46.63 } },
        estimatedAccessMeters: 5,
        packages: [{ id: "pkg_1" }],
        importedSequence: 1,
      },
    ],
    importedOrder: ["del_1"],
    endpoints: { start: { kind: "free" }, end: { kind: "free" } },
  };

  it("desabilita botão de Rota Circular quando não há ponto de partida independente", () => {
    const endpoints: ScenarioEndpoints = {
      start: { kind: "free" },
      end: { kind: "free" },
    };
    const handleChangeEndpoints = vi.fn();

    render(<ScenarioEditor currentScenario={mockScenario} onSelectScenario={vi.fn()} endpoints={endpoints} onChangeEndpoints={handleChangeEndpoints} />);

    const circularBtn = screen.getByRole("button", { name: /Rota Circular/i });
    expect(circularBtn.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(/Rota circular exige veículo 🚗 posicionado no mapa/i)).toBeDefined();
  });

  it("habilita botão de Rota Circular quando ponto de partida do veículo está ativo", () => {
    const endpoints: ScenarioEndpoints = {
      start: { kind: "externalCoordinate", externalCoordinate: { lat: -23.54, lng: -46.62 } },
      end: { kind: "free" },
    };
    const handleChangeEndpoints = vi.fn();

    render(<ScenarioEditor currentScenario={mockScenario} onSelectScenario={vi.fn()} endpoints={endpoints} onChangeEndpoints={handleChangeEndpoints} />);

    const circularBtn = screen.getByRole("button", { name: /Rota Circular/i });
    expect(circularBtn.hasAttribute("disabled")).toBe(false);

    fireEvent.click(circularBtn);
    expect(handleChangeEndpoints).toHaveBeenCalledWith(
      expect.objectContaining({
        end: { kind: "returnToOrigin" },
      })
    );
  });

  it("ao liberar o ponto de partida, reverte rota circular para aberta", () => {
    const endpoints: ScenarioEndpoints = {
      start: { kind: "externalCoordinate", externalCoordinate: { lat: -23.54, lng: -46.62 } },
      end: { kind: "returnToOrigin" },
    };
    const handleChangeEndpoints = vi.fn();

    render(<ScenarioEditor currentScenario={mockScenario} onSelectScenario={vi.fn()} endpoints={endpoints} onChangeEndpoints={handleChangeEndpoints} />);

    const clearBtn = screen.getByRole("button", { name: /Liberar/i });
    fireEvent.click(clearBtn);

    expect(handleChangeEndpoints).toHaveBeenCalledWith(
      expect.objectContaining({
        start: { kind: "free" },
        end: { kind: "free" },
      })
    );
  });

  it("exibe atalho para usar partida original do roteiro exportado quando disponível e livre", () => {
    const scenWithRef: Scenario = {
      ...mockScenario,
      referenceRoute: {
        routeName: "Minha Rota",
        stops: [],
        sequence: [],
        coverage: {
          plannedDeliveryIds: [],
          unplannedDeliveryIds: [],
          isComplete: true,
          isPartial: false,
          isEmpty: true,
          universeDeliveryCount: 1,
          plannedDeliveryCount: 0,
          unknownUniverse: false,
        },
        startEndpoint: {
          kind: "externalCoordinate",
          externalCoordinate: { lat: -22.98, lng: -43.2 },
        },
      },
    };
    const endpoints: ScenarioEndpoints = {
      start: { kind: "free" },
      end: { kind: "free" },
    };
    const handleChangeEndpoints = vi.fn();

    render(<ScenarioEditor currentScenario={scenWithRef} onSelectScenario={vi.fn()} endpoints={endpoints} onChangeEndpoints={handleChangeEndpoints} />);

    const useOriginalBtn = screen.getByRole("button", { name: /Usar partida original/i });
    expect(useOriginalBtn).toBeDefined();

    fireEvent.click(useOriginalBtn);
    expect(handleChangeEndpoints).toHaveBeenCalledWith(
      expect.objectContaining({
        start: expect.objectContaining({
          kind: "externalCoordinate",
          externalCoordinate: { lat: -22.98, lng: -43.2 },
        }),
      })
    );
  });

  it("renderiza botão de editar romaneio no mapa e dispara callback", () => {
    const onStartEditing = vi.fn();
    render(<ScenarioEditor currentScenario={mockScenario} onSelectScenario={vi.fn()} onStartEditingScenario={onStartEditing} />);

    const editBtn = screen.getByRole("button", { name: /Editar Romaneio no Mapa/i });
    expect(editBtn).toBeDefined();

    fireEvent.click(editBtn);
    expect(onStartEditing).toHaveBeenCalledTimes(1);
  });

  it("indica quando o modo de edição no mapa já está ativo e quando é um romaneio editado", () => {
    const editedScenario: Scenario = {
      ...mockScenario,
      parentScenarioId: "scen-parent-123",
      title: "Cenário Editado",
    };

    const { rerender } = render(<ScenarioEditor currentScenario={editedScenario} onSelectScenario={vi.fn()} isEditingScenario={true} />);

    expect(screen.getByText(/Editando Romaneio no Mapa.../i)).toBeDefined();
    expect(screen.getByText(/Romaneio Editado/i)).toBeDefined();

    rerender(<ScenarioEditor currentScenario={mockScenario} onSelectScenario={vi.fn()} isEditingScenario={false} />);
    expect(screen.getByText(/Romaneio Padrão/i)).toBeDefined();
  });

  it("displays export spreadsheet button only when scenario is created or edited", () => {
    const onExport = vi.fn();

    // Cenário não exportável: botão NÃO deve estar no documento
    const { rerender } = render(<ScenarioEditor currentScenario={mockScenario} onSelectScenario={vi.fn()} isExportable={false} onExportSpreadsheet={onExport} />);
    expect(screen.queryByTestId("export-spreadsheet-btn")).toBeNull();

    // Cenário exportável: botão deve ser renderizado e clicável
    rerender(<ScenarioEditor currentScenario={mockScenario} onSelectScenario={vi.fn()} isExportable={true} onExportSpreadsheet={onExport} />);
    const exportBtn = screen.getByTestId("export-spreadsheet-btn");
    expect(exportBtn).toBeDefined();

    fireEvent.click(exportBtn);
    expect(onExport).toHaveBeenCalledTimes(1);
  });

  it("renderiza botão de criar romaneio e dispara onStartCreatingScenario", () => {
    const onStartCreating = vi.fn();
    render(<ScenarioEditor currentScenario={mockScenario} onSelectScenario={vi.fn()} onStartCreatingScenario={onStartCreating} />);

    const createBtn = screen.getByTestId("create-scenario-btn");
    expect(createBtn).toBeDefined();

    fireEvent.click(createBtn);
    expect(onStartCreating).toHaveBeenCalledTimes(1);
  });
});
