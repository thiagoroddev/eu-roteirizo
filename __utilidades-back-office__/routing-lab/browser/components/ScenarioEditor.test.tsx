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
});
