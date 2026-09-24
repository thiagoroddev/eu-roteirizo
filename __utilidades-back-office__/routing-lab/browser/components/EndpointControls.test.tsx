import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EndpointControls } from "./EndpointControls";
import type { Scenario, ScenarioEndpoints } from "../../core/types";

describe("EndpointControls component", () => {
  const mockScenario: Scenario = {
    id: "scen-endpoint-test",
    revision: 1,
    title: "Cenário de Teste de Extremos",
    importedAt: new Date().toISOString(),
    deliveries: [
      {
        id: "del_1",
        pointId: "PONTO_001",
        coordinate: { lat: -22.95, lng: -43.19 },
        roadProjection: { position: { lat: -22.95, lng: -43.19 } },
        estimatedAccessMeters: 5,
        packages: [{ id: "pkg_1" }],
        importedSequence: 1,
      },
      {
        id: "del_2",
        pointId: "PONTO_002",
        coordinate: { lat: -22.96, lng: -43.2 },
        roadProjection: { position: { lat: -22.96, lng: -43.2 } },
        estimatedAccessMeters: 10,
        packages: [{ id: "pkg_2" }],
        importedSequence: 2,
      },
    ],
    importedOrder: ["del_1", "del_2"],
    endpoints: { start: { kind: "free" }, end: { kind: "free" } },
  };

  it("permite mudar política de início para coordenada externa utilizando ponto de referência quando presente", () => {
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
          universeDeliveryCount: 2,
          plannedDeliveryCount: 0,
          unknownUniverse: false,
        },
        startEndpoint: {
          kind: "externalCoordinate",
          externalCoordinate: { lat: -22.9822, lng: -43.2069 },
        },
      },
    };

    const endpoints: ScenarioEndpoints = {
      start: { kind: "free" },
      end: { kind: "free" },
    };
    const handleChange = vi.fn();

    render(<EndpointControls scenario={scenWithRef} endpoints={endpoints} onChange={handleChange} />);

    // Deve exibir o atalho para usar partida original
    const useOriginalBtn = screen.getByRole("button", { name: /Usar partida original/i });
    expect(useOriginalBtn).toBeDefined();

    fireEvent.click(useOriginalBtn);
    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({
        start: expect.objectContaining({
          kind: "externalCoordinate",
          externalCoordinate: { lat: -22.9822, lng: -43.2069 },
        }),
      })
    );
  });

  it("ao selecionar política de coordenada externa no select, adota coordenada da referência", () => {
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
          universeDeliveryCount: 2,
          plannedDeliveryCount: 0,
          unknownUniverse: false,
        },
        startEndpoint: {
          kind: "externalCoordinate",
          externalCoordinate: { lat: -22.9822, lng: -43.2069 },
        },
      },
    };

    const endpoints: ScenarioEndpoints = {
      start: { kind: "free" },
      end: { kind: "free" },
    };
    const handleChange = vi.fn();

    render(<EndpointControls scenario={scenWithRef} endpoints={endpoints} onChange={handleChange} />);

    const select = screen.getByLabelText(/Ponto de Partida/i);
    fireEvent.change(select, { target: { value: "externalCoordinate" } });

    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({
        start: expect.objectContaining({
          kind: "externalCoordinate",
          externalCoordinate: { lat: -22.9822, lng: -43.2069 },
        }),
      })
    );
  });
});
