import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { LegInspector } from "./LegInspector";
import { timeLegFixture } from "../../core/__fixtures__/timeLeg";
import type { RouteLeg } from "../../core/types";
import { addObservedTravelSample } from "../../core/observedTravelTime";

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

  it("renderiza painel de inspeção de trecho a pé quando focusedStop for fornecido", () => {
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

    expect(screen.getByText("Trecho a Pé #1/3")).toBeDefined();
    expect(screen.getByText("(Parada #3/10)")).toBeDefined();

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

    expect(screen.getByText("Trecho #2/3")).toBeDefined();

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

  it("permite registrar somente caminho veicular conectado e confirmado", async () => {
    const onSave = vi.fn();
    const provenLeg: RouteLeg = {
      ...mockLeg,
      evidence: { source: "network", category: "network", providerId: "test-network", isNetworkProven: true, isCoincident: false },
    };
    const { rerender } = render(<LegInspector leg={provenLeg} legIndex={0} initialExpanded onSaveObservedTravelSample={onSave} />);

    fireEvent.click(screen.getByRole("button", { name: /registrar tempo observado/i }));
    fireEvent.change(screen.getByLabelText(/duração observada \(segundos\)/i), { target: { value: "31.75" } });
    fireEvent.change(screen.getByLabelText(/veículo ou perfil/i), { target: { value: "Honda CG 160; piloto 70 kg" } });
    const saveButton = screen.getByRole("button", { name: /salvar tempo observado/i });
    expect(saveButton).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByLabelText(/confirmei que segui o caminho exibido/i));
    expect(saveButton).toHaveProperty("disabled", false);
    fireEvent.click(saveButton);

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          durationSeconds: 31.75,
          followedDisplayedPath: true,
          vehicleProfile: "Honda CG 160; piloto 70 kg",
        })
      )
    );

    rerender(<LegInspector leg={{ ...provenLeg, evidence: { ...provenLeg.evidence!, isNetworkProven: false } }} legIndex={0} initialExpanded onSaveObservedTravelSample={onSave} />);
    expect(screen.queryByRole("button", { name: /registrar tempo observado/i })).toBeNull();
  });

  it("diferencia tempo observado de tempo estimado e informa falha ao excluir", async () => {
    const provenLeg: RouteLeg = {
      ...mockLeg,
      evidence: { source: "network", category: "network", providerId: "test-network", isNetworkProven: true, isCoincident: false },
    };
    const onDelete = vi.fn().mockRejectedValue(new Error("IndexedDB indisponível"));
    render(
      <LegInspector
        leg={provenLeg}
        legIndex={0}
        initialExpanded
        observedTravelSamples={[
          {
            measurementId: "measurement-1",
            durationSeconds: 31.75,
            observedAt: "2026-10-18T12:00:00.000Z",
            followedDisplayedPath: true,
            vehicleProfile: "Honda CG 160; piloto 70 kg",
            conditionsNotes: "Pista seca",
          },
        ]}
        onDeleteObservedTravelSample={onDelete}
      />
    );

    expect(screen.getByText("Tempo estimado:")).toBeDefined();
    expect(screen.queryByText("Tempo observado")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Registrar tempo observado" }));
    expect(screen.getByRole("dialog", { name: "Tempo observado" })).toBeDefined();
    expect(screen.getByText(/31,75 s/)).toBeDefined();
    expect(screen.getByText(/Honda CG 160; piloto 70 kg/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /excluir medição/i }));
    expect(onDelete).toHaveBeenCalledWith("measurement-1");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/não foi possível excluir/i));
  });

  it("apresenta previsão e medição observada lado a lado sem remover as amostras", () => {
    const provenLeg: RouteLeg = {
      ...mockLeg,
      vehicleDurationSeconds: 24,
      evidence: { source: "network", category: "network", providerId: "test-network", isNetworkProven: true, isCoincident: false },
    };
    let paths = addObservedTravelSample(undefined, provenLeg, {
      measurementId: "comparison-1",
      durationSeconds: 20,
      observedAt: "2026-10-18T12:00:00.000Z",
      followedDisplayedPath: true,
      vehicleProfile: "Honda CG 160",
      conditionsNotes: "Pista seca",
    });
    paths = addObservedTravelSample(paths, provenLeg, {
      measurementId: "comparison-2",
      durationSeconds: 24,
      observedAt: "2026-10-18T12:05:00.000Z",
      followedDisplayedPath: true,
      vehicleProfile: "Honda CG 160",
      conditionsNotes: "Pista seca",
    });

    render(<LegInspector leg={provenLeg} legIndex={0} initialExpanded observedTravelPaths={paths} observedTravelSamples={paths[0]?.samples} />);
    fireEvent.click(screen.getByRole("button", { name: "Registrar tempo observado" }));
    const container = screen.getByRole("dialog");

    expect(container.textContent).toContain("Previsão do motor: 24 s");
    expect(container.textContent).toContain("Mediana observada: 22 s");
    expect(container.textContent).toContain("Diferença (motor − observado): +2 s");
    expect(container.textContent).toContain("Erro absoluto: 2 s");
    expect(container.textContent).toContain("Erro percentual: +9,09%");
    expect(container.textContent).toContain("Erro percentual absoluto: 9,09%");
    expect(container.textContent).toContain("Amostras: 2 · faixa: 20–24 s");
    expect(container.textContent).toContain("Honda CG 160");
    expect(screen.getAllByText(/Pista seca/)).toHaveLength(3);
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

  it("card de inspecao mostra exclusivamente as métricas do trecho a pé (rede + trecho final)", () => {
    // Mesmos números do mapa: lidos de walkLegs (TASK-BG-043 e TASK-RF-089) sem repetição de totais gerais da parada.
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
    expect(text).toContain("Distância total do trecho: 45 m");
    expect(text).toContain("Tempo total do trecho: 45 s");
    expect(text).toContain("Pela rede: 9 m (9 s)");
    expect(text).toContain("• Saída (pino ➔ rua): 10 m (10 s)");
    expect(text).toContain("• Chegada (rua ➔ pino): 26 m (26 s)");
    // Totais redundantes da parada não são mais repetidos no card de trecho pedestre
    expect(text).not.toContain("Caminhada total (rede + trecho final):");
    expect(text).not.toContain("malha viária):");
  });

  it("renderiza botão de Desagrupar e Reagrupar quando onToggleExpandStop for fornecido", () => {
    const onToggle = vi.fn();
    const mockStop = {
      id: "stop_grouped_1",
      anchor: { position: { lat: -23.55, lng: -46.63 } },
      deliveryIds: ["del_1", "del_2"],
      packageCount: 2,
      kind: "grouped" as const,
    };

    const { rerender } = render(
      <LegInspector
        leg={null}
        legIndex={null}
        totalLegs={1}
        focusedStop={{
          stop: mockStop,
          stopIndex: 0,
          totalStops: 1,
          activeAddressIndex: 0,
          totalAddresses: 2,
        }}
        onToggleExpandStop={onToggle}
        isStopExpanded={false}
      />
    );

    const desagruparBtn = screen.getByRole("button", { name: /Desagrupar/i });
    expect(desagruparBtn).toBeDefined();
    fireEvent.click(desagruparBtn);
    expect(onToggle).toHaveBeenCalledWith("stop_grouped_1");

    // Rerenderiza com parada expandida
    rerender(
      <LegInspector
        leg={null}
        legIndex={null}
        totalLegs={1}
        focusedStop={{
          stop: mockStop,
          stopIndex: 0,
          totalStops: 1,
          activeAddressIndex: 0,
          totalAddresses: 2,
        }}
        onToggleExpandStop={onToggle}
        isStopExpanded={true}
      />
    );

    const reagruparBtn = screen.getByRole("button", { name: /Reagrupar/i });
    expect(reagruparBtn).toBeDefined();
    fireEvent.click(reagruparBtn);
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it("exibe endereços De e Para empilhados verticalmente sem truncamento nos modos compacto e expandido", () => {
    const leg: RouteLeg = {
      fromDeliveryId: "del_addr:Rua das Flores, 120, Centro",
      toDeliveryId: "del_addr:Avenida Paulista, 1578, Bela Vista",
      vehiclePathCoordinates: [{ lat: -23.55, lng: -46.63 }],
      vehicleDistanceMeters: 2500,
      vehicleDurationSeconds: 300,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: ["Rua das Flores", "Av. Paulista"],
    };

    const { container, rerender } = render(<LegInspector leg={leg} legIndex={0} totalLegs={1} initialExpanded={false} />);

    // Modo compacto: deve conter os endereços formatados sem corte
    expect(container.textContent).toContain("Rua das Flores, 120");
    expect(container.textContent).toContain("Avenida Paulista, 1578");

    // Modo expandido
    rerender(<LegInspector leg={leg} legIndex={0} totalLegs={1} initialExpanded={true} />);
    expect(container.textContent).toContain("Rua das Flores, 120");
    expect(container.textContent).toContain("Avenida Paulista, 1578");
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

  describe("TASK-RF-089: Ciclo completo a pé, paradas de 1 endereço e numeração consistente", () => {
    it("habilita botão de desagrupar/reagrupar mesmo para parada com 1 único endereço", () => {
      const onToggle = vi.fn();
      const singletonStop = {
        id: "stop_single_1",
        anchor: { position: { lat: -22.98, lng: -43.2 } },
        deliveryIds: ["del_single_1"],
        packageCount: 1,
        kind: "singleton" as const,
      };

      const { rerender } = render(
        <LegInspector
          leg={baseLeg}
          legIndex={0}
          focusedStop={{
            stop: singletonStop,
            stopIndex: 0,
            totalStops: 22,
            activeAddressIndex: 0,
            totalAddresses: 2,
          }}
          onToggleExpandStop={onToggle}
          isStopExpanded={false}
        />
      );

      const expandBtn = screen.getByRole("button", { name: /desagrupar/i });
      expect(expandBtn).toBeDefined();
      fireEvent.click(expandBtn);
      expect(onToggle).toHaveBeenCalledWith("stop_single_1");

      // Quando expandida, exibe botão Reagrupar
      rerender(
        <LegInspector
          leg={baseLeg}
          legIndex={0}
          focusedStop={{
            stop: singletonStop,
            stopIndex: 0,
            totalStops: 22,
            activeAddressIndex: 0,
            totalAddresses: 2,
          }}
          onToggleExpandStop={onToggle}
          isStopExpanded={true}
        />
      );
      expect(screen.getByRole("button", { name: /reagrupar/i })).toBeDefined();
    });

    it("exibe retorno à âncora no trecho a pé final e numeração exata da rota no cabeçalho", () => {
      const singletonStop = {
        id: "stop_single_1",
        anchor: { position: { lat: -22.98, lng: -43.2 } },
        deliveryIds: ["del_single_1"],
        packageCount: 1,
        kind: "singleton" as const,
      };

      render(
        <LegInspector
          leg={baseLeg}
          legIndex={0}
          focusedStop={{
            stop: singletonStop,
            stopIndex: 0, // Parada #1
            totalStops: 22,
            activeAddressIndex: 1, // Trecho 2/2: Retorno ao veículo
            totalAddresses: 2,
            legFrom: "📍 Endereço 1 (#del_single_1): Rua Barão da Torre, 450",
            legTo: "🚗 Âncora (Retorno ao Veículo): Rua Barão da Torre",
            walkingDistanceMeters: 45,
            walkingDurationSeconds: 38,
          }}
        />
      );

      // Cabeçalho com coerência estrita de numeração: Trecho #2/2 (Parada #1/22)
      expect(screen.getByText(/Trecho a Pé #2\/2/)).toBeDefined();
      expect(screen.getByText(/\(Parada #1\/22\)/)).toBeDefined();
      expect(screen.getByText("📍 Endereço 1 (#del_single_1): Rua Barão da Torre, 450")).toBeDefined();
      expect(screen.getByText("🚗 Âncora (Retorno ao Veículo): Rua Barão da Torre")).toBeDefined();
    });

    it("utiliza fromLabelOverride e toLabelOverride enriquecidos com número da parada e endereço", () => {
      render(<LegInspector leg={baseLeg} legIndex={0} totalLegs={22} fromLabelOverride="Partida 🚗" toLabelOverride="Parada #1 — Rua Barão da Torre, 450" />);

      expect(screen.getByText("Partida 🚗")).toBeDefined();
      expect(screen.getByText("Parada #1 — Rua Barão da Torre, 450")).toBeDefined();
    });
  });
});

describe("LegInspector - parcelas do motor por tempo (TASK-RF-091)", () => {
  it("mostra parcelas e linha do tempo do trecho por tempo", () => {
    render(<LegInspector leg={timeLegFixture()} legIndex={0} totalLegs={1} initialExpanded />);

    const parcelas = screen.getByTestId("leg-time-breakdown");
    expect(parcelas.textContent).toContain("Semáforos: 2 (30 s)");
    expect(parcelas.textContent).toContain("Conversões à esquerda: 1 (7 s)");
    expect(parcelas.textContent).toContain("fora do tempo");
    const eventos = screen.getAllByTestId("leg-time-event");
    expect(eventos).toHaveLength(3);
    expect(eventos[2].textContent).toContain("Conversão à esquerda");
    expect(eventos[2].textContent).toContain("Avenida Epitácio Pessoa");
    expect(eventos[2].textContent).toContain("300 m");
  });

  it("nao mostra parcelas em trecho de outro motor", () => {
    render(<LegInspector leg={{ ...timeLegFixture(), timeBreakdown: undefined, timeEvents: undefined }} legIndex={0} totalLegs={1} initialExpanded />);

    expect(screen.queryByTestId("leg-time-breakdown")).toBeNull();
  });
});

describe("LegInspector - comparação pedestre no Google Maps (TASK-BG-064)", () => {
  const stop = {
    id: "stop_1",
    anchor: { position: { lat: -22.9595544, lng: -43.2017207 } },
    deliveryIds: ["del_1", "del_2"],
    packageCount: 2,
    kind: "grouped" as const,
  };

  it("abre direções a pé com os endpoints do trecho focado", () => {
    render(
      <LegInspector
        leg={null}
        legIndex={null}
        focusedStop={{
          stop,
          stopIndex: 0,
          totalStops: 1,
          legFromCoordinate: { lat: -22.9595544, lng: -43.2017207 },
          legToCoordinate: { lat: -22.95961, lng: -43.2014009 },
        }}
      />
    );

    const link = screen.getByRole("link", { name: /comparar no google maps/i });
    const url = new URL((link as HTMLAnchorElement).href);
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("origin")).toBe("-22.9595544,-43.2017207");
    expect(url.searchParams.get("destination")).toBe("-22.95961,-43.2014009");
    expect(url.searchParams.get("travelmode")).toBe("walking");
  });

  it("atualiza a URL quando o trecho ativo muda, incluindo o retorno à âncora", () => {
    const { rerender } = render(
      <LegInspector
        leg={null}
        legIndex={null}
        focusedStop={{
          stop,
          stopIndex: 0,
          totalStops: 1,
          activeAddressIndex: 0,
          totalAddresses: 3,
          legFromCoordinate: { lat: -22.9595544, lng: -43.2017207 },
          legToCoordinate: { lat: -22.95961, lng: -43.2014009 },
        }}
      />
    );

    const link = screen.getByRole("link", { name: /comparar no google maps/i }) as HTMLAnchorElement;
    expect(new URL(link.href).searchParams.get("origin")).toBe("-22.9595544,-43.2017207");

    rerender(
      <LegInspector
        leg={null}
        legIndex={null}
        focusedStop={{
          stop,
          stopIndex: 0,
          totalStops: 1,
          activeAddressIndex: 2,
          totalAddresses: 3,
          legFromCoordinate: { lat: -22.95961, lng: -43.2014009 },
          legToCoordinate: { lat: -22.9595544, lng: -43.2017207 },
        }}
      />
    );

    const returnUrl = new URL((screen.getByRole("link", { name: /comparar no google maps/i }) as HTMLAnchorElement).href);
    expect(returnUrl.searchParams.get("origin")).toBe("-22.95961,-43.2014009");
    expect(returnUrl.searchParams.get("destination")).toBe("-22.9595544,-43.2017207");
  });

  it("expõe um link externo seguro e identificado para acessibilidade", () => {
    render(
      <LegInspector
        leg={null}
        legIndex={null}
        focusedStop={{
          stop,
          stopIndex: 0,
          totalStops: 1,
          legFromCoordinate: { lat: -22.9595544, lng: -43.2017207 },
          legToCoordinate: { lat: -22.95961, lng: -43.2014009 },
        }}
      />
    );

    const link = screen.getByRole("link", { name: "Comparar no Google Maps" }) as HTMLAnchorElement;
    expect(link.target).toBe("_blank");
    expect(link.rel).toContain("noopener");
    expect(link.rel).toContain("noreferrer");
    expect(link.textContent).toContain("Comparar no Google Maps");
  });
});

describe("LegInspector - comparação veicular no Google Maps (TASK-BG-064)", () => {
  const baseLeg: RouteLeg = {
    fromDeliveryId: "del_from",
    toDeliveryId: "del_to",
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
  const from = { lat: -22.9595544, lng: -43.2017207 };
  const via = { lat: -22.9597, lng: -43.2016 };
  const to = { lat: -22.95961, lng: -43.2014009 };

  it("abre direções de veículo com os extremos do traçado ativo", () => {
    render(<LegInspector leg={{ ...baseLeg, vehiclePathCoordinates: [from, via, to] }} legIndex={0} totalLegs={2} initialExpanded />);

    const link = screen.getByRole("link", { name: /comparar no google maps/i }) as HTMLAnchorElement;
    const url = new URL(link.href);
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("origin")).toBe(`${from.lat},${from.lng}`);
    expect(url.searchParams.get("destination")).toBe(`${to.lat},${to.lng}`);
    expect(url.searchParams.get("travelmode")).toBe("driving");
  });

  it("atualiza os endpoints do link quando muda a perna veicular", () => {
    const { rerender } = render(<LegInspector leg={baseLeg} legIndex={0} totalLegs={2} initialExpanded />);
    const link = screen.getByRole("link", { name: /comparar no google maps/i }) as HTMLAnchorElement;
    expect(new URL(link.href).searchParams.get("origin")).toBe("-23.55,-46.63");
    expect(new URL(link.href).searchParams.get("destination")).toBe("-23.56,-46.64");

    rerender(<LegInspector leg={{ ...baseLeg, vehiclePathCoordinates: [from, to] }} legIndex={1} totalLegs={2} initialExpanded />);
    const updatedUrl = new URL((screen.getByRole("link", { name: /comparar no google maps/i }) as HTMLAnchorElement).href);
    expect(updatedUrl.searchParams.get("origin")).toBe(`${from.lat},${from.lng}`);
    expect(updatedUrl.searchParams.get("destination")).toBe(`${to.lat},${to.lng}`);
  });

  it("omite o link quando o traçado não contém dois endpoints", () => {
    const { rerender } = render(<LegInspector leg={{ ...baseLeg, vehiclePathCoordinates: [] }} legIndex={0} initialExpanded />);
    expect(screen.queryByRole("link", { name: /comparar no google maps/i })).toBeNull();

    rerender(<LegInspector leg={{ ...baseLeg, vehiclePathCoordinates: [from] }} legIndex={0} initialExpanded />);
    expect(screen.queryByRole("link", { name: /comparar no google maps/i })).toBeNull();
  });

  it("abre em nova aba com atributos externos seguros", () => {
    render(<LegInspector leg={baseLeg} legIndex={0} initialExpanded />);
    const link = screen.getByRole("link", { name: "Comparar no Google Maps" }) as HTMLAnchorElement;
    expect(link.target).toBe("_blank");
    expect(link.rel).toContain("noopener");
    expect(link.rel).toContain("noreferrer");
  });

  describe("LegInspector - estabilidade dimensional e altura fixa (TASK-BG-074)", () => {
    it("mantem altura fixa e classes de estabilidade dimensional nos modos compacto e estendido", () => {
      const { container, rerender } = render(<LegInspector leg={baseLeg} legIndex={0} totalLegs={2} initialExpanded={false} />);
      const compactCard = container.firstElementChild as HTMLElement;
      expect(compactCard.className).toContain("h-14");

      rerender(<LegInspector leg={baseLeg} legIndex={0} totalLegs={2} initialExpanded={true} />);
      const expandedCard = container.firstElementChild as HTMLElement;
      expect(expandedCard.className).toContain("h-[460px]");
    });
  });
});

describe("LegInspector - referência cinemática automática", () => {
  const sampleLeg = (): RouteLeg => {
    const source = timeLegFixture();
    return {
      ...source,
      vehicleDistanceMeters: 262,
      vehicleDurationSeconds: 34,
      timeBreakdown: {
        ...source.timeBreakdown!,
        travel: { count: 1, seconds: 19 },
        signals: { count: 1, seconds: 15 },
        straight: { count: 0, seconds: 0 },
        rightTurns: { count: 0, seconds: 0 },
        leftTurns: { count: 0, seconds: 0 },
        uTurns: { count: 0, seconds: 0 },
      },
    };
  };

  it("mostra equivalências de movimento e total com penalidade, atualizando somente o cálculo derivado", () => {
    const input = sampleLeg();
    const save = vi.fn();
    const before = structuredClone(input);
    const { rerender } = render(<LegInspector leg={input} legIndex={0} initialExpanded onSaveObservedTravelSample={save} />);
    const reference = screen.getByRole("region", { name: "Referência com aceleração e frenagem" });
    expect(within(reference).getByText("49,64 km/h")).toBeDefined();
    expect(within(reference).getByText("27,75 s")).toBeDefined();
    expect(within(reference).getByText("42,75 s")).toBeDefined();
    expect(within(reference).getByText("33,99 km/h")).toBeDefined();
    expect(input).toEqual(before);
    expect(save).not.toHaveBeenCalled();

    rerender(
      <LegInspector
        leg={{ ...input, vehicleDistanceMeters: 100, timeBreakdown: { ...input.timeBreakdown!, signals: { count: 0, seconds: 0 } } }}
        legIndex={1}
        initialExpanded
        onSaveObservedTravelSample={save}
      />
    );
    expect(within(reference).queryByText("49,64 km/h")).toBeNull();
    expect(within(reference).getAllByText("13,17 s")).toHaveLength(2);
    expect(save).not.toHaveBeenCalled();
  });

  it("mantém registros fora do corpo do card e descarta rascunho ao trocar de caminho", () => {
    const input = sampleLeg();
    const { container, rerender } = render(<LegInspector leg={input} legIndex={0} initialExpanded onSaveObservedTravelSample={() => {}} />);
    expect(container.textContent).toContain("Referência com aceleração e frenagem");
    expect(container.textContent).not.toContain("Nenhuma medição registrada");
    fireEvent.click(screen.getByRole("button", { name: "Registrar tempo observado" }));
    fireEvent.change(screen.getByLabelText("Duração observada (segundos)"), { target: { value: "99" } });
    rerender(<LegInspector leg={{ ...input, toDeliveryId: "outra-parada" }} legIndex={1} initialExpanded onSaveObservedTravelSample={() => {}} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Registrar tempo observado" }));
    expect(screen.getByLabelText("Duração observada (segundos)")).toHaveProperty("value", "");
  });

  it("explica a ausência de parcelas em vez de apresentar total com eventos zerados", () => {
    render(<LegInspector leg={{ ...sampleLeg(), timeBreakdown: undefined }} legIndex={0} initialExpanded />);
    const reference = screen.getByRole("region", { name: "Referência com aceleração e frenagem" });
    expect(within(reference).getByText(/Este motor não forneceu parcelas temporais válidas/)).toBeDefined();
    expect(within(reference).queryByText("42,75 s")).toBeNull();
    expect(within(reference).getByText("27,75 s")).toBeDefined();
  });
});

describe("LegInspector - trecho sem caminho na malha (TASK-BG-094)", () => {
  const semCaminho: RouteLeg = {
    fromDeliveryId: "del_1",
    toDeliveryId: "del_2",
    vehiclePathCoordinates: [
      { lat: -23.55, lng: -46.63 },
      { lat: -23.56, lng: -46.64 },
    ],
    vehicleDistanceMeters: Infinity,
    vehicleDurationSeconds: Infinity,
    walkDistanceMeters: 0,
    status: "missing",
    streetNames: [],
    evidence: {
      source: "unavailable",
      category: "unavailable",
      providerId: "local-road-time",
      reason: "unreachable-no-network-path",
      isNetworkProven: false,
      isCoincident: false,
    },
  };

  it("barra e detalhes dizem sem caminho, nunca Infinity km nem linha reta", () => {
    render(<LegInspector leg={semCaminho} legIndex={0} totalLegs={33} onPrevLeg={() => {}} onNextLeg={() => {}} />);
    expect(screen.getByText("sem caminho")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /Detalhes/i }));
    expect(screen.queryByText(/Infinity/)).toBeNull();
    expect(screen.queryByText(/linha reta/i)).toBeNull();
    expect(screen.getByText("Sem caminho na malha")).toBeDefined();
  });

  it("aviso do trecho sem caminho manda carregar malha maior, sem falar em conexão direta", () => {
    render(<LegInspector leg={{ ...semCaminho, vehiclePathCoordinates: [] }} legIndex={0} totalLegs={33} onPrevLeg={() => {}} onNextLeg={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Detalhes/i }));
    expect(screen.queryByText(/conexão direta/i)).toBeNull();
    expect(screen.getByText("A malha carregada não liga estes dois pontos. Carregue uma malha que cubra os dois.")).toBeDefined();
  });

  it("trecho curto conectado continua em km na barra", () => {
    render(<LegInspector leg={{ ...semCaminho, vehicleDistanceMeters: 113, vehicleDurationSeconds: 30, status: "connected", evidence: undefined }} legIndex={0} totalLegs={33} />);
    expect(screen.getByText("0.11 km")).toBeDefined();
  });

  describe("TASK-RF-111: Comparativo pedestre com badge amarelo e overhead de parada", () => {
    const legCurto: RouteLeg = {
      fromDeliveryId: "del_1",
      toDeliveryId: "del_2",
      vehiclePathCoordinates: [
        { lat: -22.982227, lng: -43.206975 },
        { lat: -22.9824, lng: -43.2072 },
      ],
      vehicleDistanceMeters: 31,
      vehicleDurationSeconds: 4,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: ["Rua Barão da Torre"],
    };

    it("deve exibir o card de comparativo pedestre com badge amarelo e tempos calculados", () => {
      render(<LegInspector leg={legCurto} legIndex={0} totalLegs={2} initialExpanded walkingSpeedMps={1.0} />);

      // Título da seção
      expect(screen.getByText("Caminhada Pedestre de Referência")).toBeDefined();

      // Badge amarelo de alerta/informativo
      const badge = screen.getByText("Apenas Comparativo");
      expect(badge).toBeDefined();
      expect(badge.className).toContain("bg-amber-500/15");
      expect(badge.className).toContain("text-amber-600");

      // Nota explicativa
      expect(screen.getByText(/Não utilizada nos cálculos do motor de roteirização/i)).toBeDefined();

      // Rótulos de métricas
      expect(screen.getByText("Distância a pé (geodésica):")).toBeDefined();
      expect(screen.getByText("Tempo a pé contínuo:")).toBeDefined();
      expect(screen.getByText("Tempo a pé (ida e volta):")).toBeDefined();

      // Velocidade adotada no rodapé
      expect(screen.getByText(/Velocidade adotada: 1.0 m\/s \(3.6 km\/h\) · ida e volta/i)).toBeDefined();
    });

    it("deve exibir mensagem de indisponibilidade quando não houver coordenadas de traçado suficientes", () => {
      render(<LegInspector leg={{ ...legCurto, vehiclePathCoordinates: [{ lat: -22.98, lng: -43.2 }] }} legIndex={0} totalLegs={2} initialExpanded />);

      expect(screen.getByText("Coordenadas de origem e destino indisponíveis para calcular a referência a pé deste trecho.")).toBeDefined();
    });

    it("deve exibir o overhead de parada veicular somado ao tempo de transito viario", () => {
      render(<LegInspector leg={legCurto} legIndex={0} totalLegs={2} initialExpanded stopOverheadSeconds={60} />);

      const overheadEl = screen.getByTestId("leg-stop-overhead");
      expect(overheadEl).toBeDefined();
      expect(within(overheadEl).getByText("+60 s parada veicular")).toBeDefined();
      // 4s trânsito + 60s overhead = 1min 4s
      expect(within(overheadEl).getByText("1min 4s")).toBeDefined();
    });

    it("deve exibir feedback rápido indicando que a pé seria mais rápido quando o veículo tem overhead de parada", () => {
      render(<LegInspector leg={legCurto} legIndex={0} totalLegs={2} initialExpanded stopOverheadSeconds={60} walkingSpeedMps={1.0} />);

      const verdictEl = screen.getByTestId("walking-verdict");
      expect(verdictEl).toBeDefined();
      expect(within(verdictEl).getByText("Feedback rápido:")).toBeDefined();
      // A pé: ~60s (ida e volta). Veículo: 4s + 60s = 64s. A pé economiza 4s.
      expect(within(verdictEl).getByText("A pé seria 4 s mais rápido")).toBeDefined();
    });

    it("deve exibir feedback rápido indicando que a pé seria mais lento quando o veículo não tem overhead", () => {
      render(<LegInspector leg={legCurto} legIndex={0} totalLegs={2} initialExpanded stopOverheadSeconds={0} walkingSpeedMps={1.0} />);

      const verdictEl = screen.getByTestId("walking-verdict");
      expect(verdictEl).toBeDefined();
      // A pé: ~60s (ida e volta). Veículo: 4s. A pé é 56s mais lento.
      expect(within(verdictEl).getByText("A pé seria 56 s mais lento")).toBeDefined();
    });

    it("não exibe linha de overhead quando stopOverheadSeconds for 0 ou indefinido", () => {
      render(<LegInspector leg={legCurto} legIndex={0} totalLegs={2} initialExpanded />);

      expect(screen.queryByTestId("leg-stop-overhead")).toBeNull();
    });
  });
});
