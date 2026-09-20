import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RouteDetailsList } from "./RouteDetailsList";
import type { Scenario, RouteLeg } from "../../core/types";

describe("RouteDetailsList component", () => {
  const mockScenario: Scenario = {
    id: "scen-test",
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
      {
        id: "del_2",
        pointId: "Ponto 2",
        coordinate: { lat: -23.56, lng: -46.64 },
        roadProjection: { position: { lat: -23.56, lng: -46.64 } },
        estimatedAccessMeters: 5,
        packages: [{ id: "pkg_2" }, { id: "pkg_3" }],
        importedSequence: 2,
      },
    ],
    importedOrder: ["del_1", "del_2"],
    endpoints: { start: { kind: "free" }, end: { kind: "free" } },
  };

  const mockLegs: RouteLeg[] = [
    {
      fromDeliveryId: "del_1",
      toDeliveryId: "del_2",
      vehicleDistanceMeters: 1500,
      vehicleDurationSeconds: 180,
      walkDistanceMeters: 0,
      status: "connected",
      vehiclePathCoordinates: [],
      streetNames: ["Rua das Flores", "Av. Brasil"],
    },
  ];

  it("renderiza mensagem quando não há sequência", () => {
    render(<RouteDetailsList scenario={mockScenario} routeSequence={[]} />);
    expect(screen.getByText(/Nenhuma rota disponível/i)).toBeDefined();
  });

  it("renderiza tabela de paradas com pacotes, distâncias e nomes de ruas", () => {
    const handleSelectStep = vi.fn();
    render(<RouteDetailsList scenario={mockScenario} routeSequence={["del_1", "del_2"]} legs={mockLegs} currentStepIndex={1} onSelectStep={handleSelectStep} />);

    expect(screen.getByText(/Sequência Completa de Paradas \(2\)/i)).toBeDefined();
    expect(screen.getByText("Ponto 1")).toBeDefined();
    expect(screen.getByText("Ponto 2")).toBeDefined();
    expect(screen.getByText("Partida")).toBeDefined();
    expect(screen.getAllByText("1.50 km")).toHaveLength(2);
    expect(screen.getByText(/Via: Rua das Flores ➔ Av. Brasil/i)).toBeDefined();

    // Clicar na segunda parada seleciona o passo 1
    const row = screen.getByText("Ponto 2").closest("tr");
    if (row) {
      fireEvent.click(row);
      expect(handleSelectStep).toHaveBeenCalledWith(1);
    }
  });
});
