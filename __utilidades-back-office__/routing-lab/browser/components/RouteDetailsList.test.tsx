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

  it("renderiza ponto de partida independente do veículo quando configurado (3 itens no itinerário)", () => {
    const handleSelectStep = vi.fn();
    const endpointsWithVehicle = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -23.54, lng: -46.62 } },
      end: { kind: "free" as const },
    };
    const legsFromVehicle: RouteLeg[] = [
      {
        fromDeliveryId: null,
        toDeliveryId: "del_1",
        vehicleDistanceMeters: 800,
        vehicleDurationSeconds: 120,
        walkDistanceMeters: 0,
        status: "connected",
        vehiclePathCoordinates: [],
        streetNames: [],
      },
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehicleDistanceMeters: 1500,
        vehicleDurationSeconds: 180,
        walkDistanceMeters: 0,
        status: "connected",
        vehiclePathCoordinates: [],
        streetNames: [],
      },
    ];

    render(<RouteDetailsList scenario={mockScenario} routeSequence={["del_1", "del_2"]} legs={legsFromVehicle} endpoints={endpointsWithVehicle} onSelectStep={handleSelectStep} />);

    // 1 ponto do veículo + 2 entregas = 3 itens
    expect(screen.getByText(/Sequência Completa de Paradas \(3\)/i)).toBeDefined();
    expect(screen.getByText(/Ponto de Partida do Veículo/i)).toBeDefined();
    expect(screen.getByText("Ponto 1")).toBeDefined();
    expect(screen.getByText("Ponto 2")).toBeDefined();
  });

  it("renderiza retorno ao veículo em rota circular (4 itens no itinerário)", () => {
    const handleSelectStep = vi.fn();
    const circularEndpoints = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -23.54, lng: -46.62 } },
      end: { kind: "returnToOrigin" as const },
    };
    const circularLegs: RouteLeg[] = [
      {
        fromDeliveryId: null,
        toDeliveryId: "del_1",
        vehicleDistanceMeters: 800,
        vehicleDurationSeconds: 120,
        walkDistanceMeters: 0,
        status: "connected",
        vehiclePathCoordinates: [],
        streetNames: [],
      },
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehicleDistanceMeters: 1500,
        vehicleDurationSeconds: 180,
        walkDistanceMeters: 0,
        status: "connected",
        vehiclePathCoordinates: [],
        streetNames: [],
      },
      {
        fromDeliveryId: "del_2",
        toDeliveryId: null,
        vehicleDistanceMeters: 1200,
        vehicleDurationSeconds: 150,
        walkDistanceMeters: 0,
        status: "connected",
        vehiclePathCoordinates: [],
        streetNames: [],
      },
    ];

    render(<RouteDetailsList scenario={mockScenario} routeSequence={["del_1", "del_2"]} legs={circularLegs} endpoints={circularEndpoints} onSelectStep={handleSelectStep} />);

    // 1 veículo partida + 2 entregas + 1 veículo retorno = 4 itens
    expect(screen.getByText(/Sequência Completa de Paradas \(4\)/i)).toBeDefined();
    expect(screen.getByText(/Ponto de Partida do Veículo/i)).toBeDefined();
    expect(screen.getByText(/Retorno ao Veículo \/ Base/i)).toBeDefined();

    // Clicar no retorno seleciona o passo final
    const returnRow = screen.getByText(/Retorno ao Veículo \/ Base/i).closest("tr");
    if (returnRow) {
      fireEvent.click(returnRow);
      expect(handleSelectStep).toHaveBeenCalledWith(3);
    }
  });

  it("soma cada perna uma vez com origem externa e retorno", () => {
    const circularEndpoints = {
      start: { kind: "externalCoordinate" as const, externalCoordinate: { lat: -23.54, lng: -46.62 } },
      end: { kind: "returnToOrigin" as const },
    };
    const legs: RouteLeg[] = [
      {
        fromDeliveryId: null,
        toDeliveryId: "del_1",
        vehicleDistanceMeters: 800,
        vehicleDurationSeconds: 100,
        walkDistanceMeters: 0,
        status: "connected",
        vehiclePathCoordinates: [],
        streetNames: [],
      },
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehicleDistanceMeters: 1500,
        vehicleDurationSeconds: 200,
        walkDistanceMeters: 0,
        status: "connected",
        vehiclePathCoordinates: [],
        streetNames: [],
      },
      {
        fromDeliveryId: "del_2",
        toDeliveryId: null,
        vehicleDistanceMeters: 1200,
        vehicleDurationSeconds: 150,
        walkDistanceMeters: 0,
        status: "connected",
        vehiclePathCoordinates: [],
        streetNames: [],
      },
    ];

    render(<RouteDetailsList scenario={mockScenario} routeSequence={["del_1", "del_2"]} legs={legs} endpoints={circularEndpoints} />);

    // Verifica que cada trecho individual e acumulado é exibido corretamente
    // Trecho 1 (externo -> del_1): 800m (trecho e acumulado)
    // Trecho 2 (del_1 -> del_2): 1500m (1.50 km)
    // Trecho 3 (del_2 -> retorno): 1200m (1.20 km)
    // Acumulado final: 800 + 1500 + 1200 = 3500m (3.50 km)
    expect(screen.getAllByText("800 m")).toHaveLength(2);
    expect(screen.getByText("1.50 km")).toBeDefined();
    expect(screen.getByText("2.30 km")).toBeDefined();
    expect(screen.getByText("1.20 km")).toBeDefined();
    expect(screen.getByText("3.50 km")).toBeDefined();

    // Confere que a linha de retorno possui a distância final exata de 3.50 km
    const returnRow = screen.getByText(/Retorno ao Veículo \/ Base/i).closest("tr")!;
    expect(returnRow.textContent).toContain("1.20 km");
    expect(returnRow.textContent).toContain("3.50 km");
  });

  it("renderiza paradas agrupadas com contagem correta de pacotes e título descritivo", () => {
    const mockStops = [
      {
        id: "stop_group_1",
        anchor: { position: { lat: -23.55, lng: -46.63 } },
        deliveryIds: ["del_1", "del_2"],
        packageCount: 3,
        kind: "grouped" as const,
        notes: "Parada Grupo 1 (2 endereços)",
      },
    ];

    render(
      <RouteDetailsList
        scenario={mockScenario}
        routeSequence={["stop_group_1"]}
        stops={mockStops}
        legs={[
          {
            fromDeliveryId: null,
            toDeliveryId: "stop_group_1",
            vehicleDistanceMeters: 500,
            vehicleDurationSeconds: 60,
            walkDistanceMeters: 100,
            status: "connected",
            vehiclePathCoordinates: [],
            streetNames: ["Rua Principal"],
          },
        ]}
      />
    );

    expect(screen.getByText("Parada Grupo 1 (2 endereços)")).toBeDefined();
    expect(screen.getByText(/2 endereços atendidos a pé nesta parada/i)).toBeDefined();
    expect(screen.getByText("3")).toBeDefined(); // Contagem agregada de pacotes da parada
  });
});
