import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LegInspector } from "./LegInspector";
import type { RouteLeg } from "../../core/types";

describe("LegInspector component", () => {
  const mockLeg: RouteLeg = {
    fromDeliveryId: "del_1",
    toDeliveryId: "del_2",
    vehiclePathCoordinates: [
      { lat: -23.55, lng: -46.63 },
      { lat: -23.56, lng: -46.64 },
    ],
    vehicleDistanceMeters: 1500,
    vehicleDurationSeconds: 180,
    walkDistanceMeters: 0,
    status: "connected",
    streetNames: ["Rua das Flores", "Av. Paulista"],
  };

  it("não renderiza nada quando leg ou legIndex é nulo", () => {
    const { container } = render(<LegInspector leg={null} legIndex={null} />);
    expect(container.firstChild).toBeNull();
  });

  it("nasce em modo contraído exibindo navegação compacta e botão Detalhes", () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();

    render(<LegInspector leg={mockLeg} legIndex={0} totalLegs={5} onPrevLeg={onPrev} onNextLeg={onNext} />);

    // Deve exibir o indicador compacto de trecho #1/5
    expect(screen.getByText("#1/5")).toBeDefined();
    expect(screen.getByText("1.50 km")).toBeDefined();
    expect(screen.getByText("(3.0 min)")).toBeDefined();

    // Botão anterior desabilitado no primeiro trecho (índice 0)
    const prevBtn = screen.getByRole("button", { name: /trecho anterior/i });
    expect(prevBtn).toHaveProperty("disabled", true);

    // Botão próximo habilitado
    const nextBtn = screen.getByRole("button", { name: /próximo trecho/i });
    expect(nextBtn).toHaveProperty("disabled", false);

    fireEvent.click(nextBtn);
    expect(onNext).toHaveBeenCalledTimes(1);

    // Detalhes não devem estar expandidos inicialmente
    expect(screen.queryByText(/Vias percorridas:/i)).toBeNull();
    expect(screen.getByRole("button", { name: /Detalhes/i })).toBeDefined();
  });

  it("expande para exibir detalhes completos e permite recolher", () => {
    render(<LegInspector leg={mockLeg} legIndex={1} totalLegs={5} onPrevLeg={() => {}} onNextLeg={() => {}} />);

    // Clica em Detalhes para expandir
    const expandBtn = screen.getByRole("button", { name: /Detalhes/i });
    fireEvent.click(expandBtn);

    // Agora deve exibir vias e métricas detalhadas
    expect(screen.getByText(/Vias percorridas:/i)).toBeDefined();
    expect(screen.getByText(/Rua das Flores ➔ Av. Paulista/i)).toBeDefined();
    expect(screen.getByText("Trecho #2/5")).toBeDefined();

    // Clica em Recolher
    const collapseBtn = screen.getByRole("button", { name: /Recolher/i });
    fireEvent.click(collapseBtn);

    // Volta ao modo compacto
    expect(screen.queryByText(/Vias percorridas:/i)).toBeNull();
    expect(screen.getByRole("button", { name: /Detalhes/i })).toBeDefined();
  });

  it("renderiza painel de inspeção de parada quando focusedStop for fornecido", () => {
    const onClear = vi.fn();
    const mockStop = {
      id: "stop_1",
      anchor: { position: { lat: -23.55, lng: -46.63 } },
      deliveryIds: ["del_1", "del_2", "del_3"],
      packageCount: 5,
      kind: "grouped" as const,
    };

    render(
      <LegInspector
        leg={mockLeg}
        legIndex={0}
        totalLegs={5}
        focusedStop={{
          stop: mockStop,
          stopIndex: 2,
          totalStops: 10,
          walkDistanceMeters: 180,
          walkDurationSeconds: 120,
          searchRadiusMeters: 150,
          maxDistToAnchorMeters: 65,
        }}
        onClearFocusedStop={onClear}
      />
    );

    expect(screen.getByText("Inspeção da Parada #3/10")).toBeDefined();
    expect(screen.getByText(/3 endereços/)).toBeDefined();
    expect(screen.getByText("180 m")).toBeDefined();
    expect(screen.getByText("2 min")).toBeDefined();
    expect(screen.getByText("150 m")).toBeDefined();
    expect(screen.getByText("65 m")).toBeDefined();

    const verTrechoBtn = screen.getByRole("button", { name: /Ver Trecho/i });
    fireEvent.click(verTrechoBtn);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("permite navegar entre endereços de uma parada usando < e >", () => {
    const onPrevAddr = vi.fn();
    const onNextAddr = vi.fn();
    const mockStop = {
      id: "stop_1",
      anchor: { position: { lat: -23.55, lng: -46.63 } },
      deliveryIds: ["del_1", "del_2", "del_3"],
      packageCount: 5,
      kind: "grouped" as const,
    };

    render(
      <LegInspector
        leg={mockLeg}
        legIndex={0}
        totalLegs={5}
        focusedStop={{
          stop: mockStop,
          stopIndex: 0,
          totalStops: 3,
          activeAddressIndex: 1,
          totalAddresses: 3,
          stopWalkMeters: 180,
          stopWalkSeconds: 120,
        }}
        onPrevAddress={onPrevAddr}
        onNextAddress={onNextAddr}
      />
    );

    expect(screen.getByText("Endereço #2/3")).toBeDefined();

    const prevBtn = screen.getByRole("button", { name: /endereço anterior/i });
    expect(prevBtn).toHaveProperty("disabled", false);
    fireEvent.click(prevBtn);
    expect(onPrevAddr).toHaveBeenCalledTimes(1);

    const nextBtn = screen.getByRole("button", { name: /próximo endereço/i });
    expect(nextBtn).toHaveProperty("disabled", false);
    fireEvent.click(nextBtn);
    expect(onNextAddr).toHaveBeenCalledTimes(1);
  });

  it("exibe vias percorridas a pé no trecho pedestre da parada", () => {
    const mockStop = {
      id: "stop_1",
      anchor: { position: { lat: -23.55, lng: -46.63 } },
      deliveryIds: ["del_1", "del_2"],
      packageCount: 3,
      kind: "grouped" as const,
    };

    render(
      <LegInspector
        leg={mockLeg}
        legIndex={0}
        totalLegs={5}
        focusedStop={{
          stop: mockStop,
          stopIndex: 0,
          totalStops: 2,
          activeAddressIndex: 0,
          totalAddresses: 2,
          walkingDistanceMeters: 45,
          walkingDurationSeconds: 45,
          streetNames: ["Rua Visconde de Pirajá", "Rua Garcia d'Ávila"],
        }}
      />
    );

    expect(screen.getByText(/Vias a pé:/i)).toBeDefined();
    expect(screen.getByText("Rua Visconde de Pirajá ➔ Rua Garcia d'Ávila")).toBeDefined();
  });

  it("exibe segundos entre parênteses quando o tempo estimado do trecho veicular for menor que 1 minuto", () => {
    const shortLeg: RouteLeg = {
      ...mockLeg,
      vehicleDistanceMeters: 113,
      vehicleDurationSeconds: 18,
    };

    render(<LegInspector leg={shortLeg} legIndex={0} totalLegs={5} onPrevLeg={() => {}} onNextLeg={() => {}} />);

    // Compacto: (0.3 min (18s))
    expect(screen.getByText("(0.3 min (18s))")).toBeDefined();

    // Expande para ver o grid
    fireEvent.click(screen.getByRole("button", { name: /Detalhes/i }));
    expect(screen.getByText("0.3 min (18s)")).toBeDefined();
  });
});

describe("LegInspector - caminhada da âncora ao endereço (TASK-BG-035)", () => {
  it("trecho mostra caminhada da ancora ao endereco", () => {
    const leg: RouteLeg = {
      fromDeliveryId: "del_1",
      toDeliveryId: "del_2",
      vehiclePathCoordinates: [
        { lat: -23.55, lng: -46.63 },
        { lat: -23.56, lng: -46.64 },
      ],
      vehicleDistanceMeters: 1500,
      vehicleDurationSeconds: 180,
      walkDistanceMeters: 62,
      status: "connected",
      streetNames: ["Rua das Flores"],
    };
    render(<LegInspector leg={leg} legIndex={0} totalLegs={1} />);
    fireEvent.click(screen.getByRole("button", { name: /Detalhes/i }));

    // O veículo para na via; o trecho a pé até o endereço aparece separado da distância de veículo.
    expect(screen.getByText(/Caminhada da âncora ao endereço/i)).toBeDefined();
    expect(screen.getByText("62 m (ida e volta)")).toBeDefined();
    expect(screen.getByText(/1.50 km \(1500m\)/)).toBeDefined();
  });

  it("card de inspecao mostra o trecho e o total da parada com o trecho final", () => {
    // Mesmos números do mapa: lidos de walkLegs e dos totais da parada (TASK-BG-043).
    const { container } = render(
      <LegInspector
        leg={null}
        legIndex={null}
        totalLegs={5}
        focusedStop={{
          stop: { id: "stop_1", anchor: { position: { lat: -23.55, lng: -46.63 } }, deliveryIds: ["del_1", "del_2"], packageCount: 2, kind: "grouped" as const },
          stopIndex: 0,
          totalStops: 3,
          activeAddressIndex: 1,
          totalAddresses: 2,
          legFrom: "Endereço 1",
          legTo: "Endereço 2",
          walkLeg: { networkMeters: 9, finalLegFromMeters: 10, finalLegToMeters: 26, totalMeters: 45, totalSeconds: 45 },
          stopWalk: { networkMeters: 99, finalLegMeters: 72, totalMeters: 171, walkingSeconds: 171 },
        }}
      />
    );
    const text = container.textContent ?? "";
    expect(text).toContain("Distância do trecho (rede + trecho final): 45 m");
    expect(text).toContain("Tempo do trecho: 45s");
    expect(text).toContain("Pela rede: 9 m");
    expect(text).toContain("Trecho final de saída (pino → rua): 10 m");
    expect(text).toContain("Trecho final de chegada (rua → pino): 26 m");
    expect(text).toContain("Caminhada total (rede + trecho final): 171 m");
    expect(text).toContain("Pela rede: 99 m");
    expect(text).toContain("Trecho final (pino ↔ rua): 72 m");
    expect(text).toContain("Tempo a pé: 3 min");
    expect(text).not.toContain("malha viária):");
  });

  it("trecho individual mostra rede e trecho final ate o endereco", () => {
    const leg: RouteLeg = {
      fromDeliveryId: "del_1",
      toDeliveryId: "del_2",
      vehiclePathCoordinates: [{ lat: -23.55, lng: -46.63 }],
      vehicleDistanceMeters: 1500,
      vehicleDurationSeconds: 180,
      walkDistanceMeters: 0,
      accessWalkMeters: 60,
      status: "connected",
      streetNames: [],
    };
    render(<LegInspector leg={leg} legIndex={0} totalLegs={1} />);
    fireEvent.click(screen.getByRole("button", { name: /Detalhes/i }));
    // O carro para em frente ao endereço: rede 0 e trecho final ida e volta (TASK-BG-043).
    expect(screen.getByText(/Caminhada da âncora ao endereço/i)).toBeDefined();
    expect(screen.getByText("60 m (ida e volta)")).toBeDefined();
    expect(screen.getByText(/rede 0 m · trecho final 60 m/)).toBeDefined();
  });

  it("sem caminhada (veículo no próprio endereço) não exibe a linha", () => {
    const leg: RouteLeg = {
      fromDeliveryId: "del_1",
      toDeliveryId: "del_2",
      vehiclePathCoordinates: [{ lat: -23.55, lng: -46.63 }],
      vehicleDistanceMeters: 100,
      vehicleDurationSeconds: 20,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: [],
    };
    render(<LegInspector leg={leg} legIndex={0} totalLegs={1} />);
    fireEvent.click(screen.getByRole("button", { name: /Detalhes/i }));
    expect(screen.queryByText(/Caminhada da âncora ao endereço/i)).toBeNull();
  });
});

describe("LegInspector - botões shadcn e layout (TASK-RF-087)", () => {
  const baseLeg: RouteLeg = {
    fromDeliveryId: "del_1",
    toDeliveryId: "del_2",
    vehiclePathCoordinates: [
      { lat: -23.55, lng: -46.63 },
      { lat: -23.56, lng: -46.64 },
    ],
    vehicleDistanceMeters: 1500,
    vehicleDurationSeconds: 180,
    walkDistanceMeters: 0,
    status: "connected",
    streetNames: ["Rua das Flores"],
  };

  it("aciona Ver Trecho e Fechar no cabeçalho da inspeção de parada", () => {
    const onClear = vi.fn();
    const onClose = vi.fn();
    const mockStop = {
      id: "stop_1",
      anchor: { position: { lat: -23.55, lng: -46.63 } },
      deliveryIds: ["del_1"],
      packageCount: 1,
      kind: "singleton" as const,
    };

    render(
      <LegInspector
        leg={baseLeg}
        legIndex={0}
        totalLegs={1}
        focusedStop={{
          stop: mockStop,
          stopIndex: 0,
          totalStops: 1,
          walkDistanceMeters: 0,
          walkDurationSeconds: 0,
        }}
        onClearFocusedStop={onClear}
        onClose={onClose}
      />
    );

    const verTrechoBtn = screen.getByRole("button", { name: /ver trecho/i });
    expect(verTrechoBtn).toBeDefined();
    fireEvent.click(verTrechoBtn);
    expect(onClear).toHaveBeenCalledTimes(1);

    const closeBtn = screen.getByRole("button", { name: /fechar inspeção/i });
    expect(closeBtn).toBeDefined();
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("aciona onInspectStopAddresses nos modos contraído e expandido", () => {
    const onInspect = vi.fn();
    render(<LegInspector leg={baseLeg} legIndex={0} totalLegs={2} onInspectStopAddresses={onInspect} />);

    // No modo contraído
    const compactInspectBtn = screen.getByRole("button", { name: /endereços/i });
    expect(compactInspectBtn).toBeDefined();
    fireEvent.click(compactInspectBtn);
    expect(onInspect).toHaveBeenCalledTimes(1);

    // Expande
    fireEvent.click(screen.getByRole("button", { name: /Detalhes/i }));

    // No modo expandido
    const expandedInspectBtn = screen.getByRole("button", { name: /inspecionar endereços desta parada a pé/i });
    expect(expandedInspectBtn).toBeDefined();
    fireEvent.click(expandedInspectBtn);
    expect(onInspect).toHaveBeenCalledTimes(2);
  });
});
