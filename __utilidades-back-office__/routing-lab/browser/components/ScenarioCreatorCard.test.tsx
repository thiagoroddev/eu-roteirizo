import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ScenarioCreatorCard, type DraftDeliveryPoint } from "./ScenarioCreatorCard";

describe("ScenarioCreatorCard", () => {
  const dummyPoints: DraftDeliveryPoint[] = [
    {
      id: "P1",
      lat: -22.971,
      lng: -43.185,
      locationType: "RESIDENTIAL",
      address: "Rua Ponto 1, 1, Apto 101",
    },
    {
      id: "P2",
      lat: -22.972,
      lng: -43.186,
      locationType: "COMMERCIAL",
      address: "Rua Ponto 2, 2, Loja 1",
    },
  ];

  it("renders empty state with click hint when points list is empty", () => {
    render(
      <ScenarioCreatorCard
        points={[]}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByText(/Clique no mapa para adicionar pontos de entrega/i)).toBeDefined();
    expect(screen.getByText(/0 entregas criadas/i)).toBeDefined();

    const saveBtn = screen.getByTestId("save-created-scenario-btn");
    expect(saveBtn.hasAttribute("disabled")).toBe(true);
  });

  it("renders point details and navigates between points", () => {
    const onSelect = vi.fn();
    render(
      <ScenarioCreatorCard
        points={dummyPoints}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={onSelect}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByText(/Ponto #1 de 2/i)).toBeDefined();
    expect(screen.getByText(/Rua Ponto 1, 1, Apto 101/i)).toBeDefined();

    const nextBtn = screen.getByLabelText(/Próximo ponto/i);
    fireEvent.click(nextBtn);
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it("toggles point classification between residential and commercial", () => {
    const onToggle = vi.fn();
    render(
      <ScenarioCreatorCard
        points={dummyPoints}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={onToggle}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    // P1 é RESIDENTIAL. Clicar no botão Comercial deve disparar onToggleType
    const commercialBtn = screen.getByRole("button", { name: /Comercial/i });
    fireEvent.click(commercialBtn);
    expect(onToggle).toHaveBeenCalledWith(0);
  });

  it("removes point from draft creation list", () => {
    const onRemove = vi.fn();
    render(
      <ScenarioCreatorCard
        points={dummyPoints}
        selectedIndex={1}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={onRemove}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const removeBtn = screen.getByRole("button", { name: /Remover este ponto da criação/i });
    fireEvent.click(removeBtn);
    expect(onRemove).toHaveBeenCalledWith(1);
  });

  it("displays loading spinner during road network validation", () => {
    render(
      <ScenarioCreatorCard
        points={dummyPoints}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        isValidatingNetwork={true}
      />
    );

    expect(screen.getByText(/Verificando atendimento na malha viária OSM.../i)).toBeDefined();
    const saveBtn = screen.getByTestId("save-created-scenario-btn");
    expect(saveBtn.hasAttribute("disabled")).toBe(true);
  });

  it("displays warning banner when road network validation finds unreachable points", () => {
    render(
      <ScenarioCreatorCard
        points={dummyPoints}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        networkValidationWarning="Ponto #2 está a 350m de qualquer via pública."
      />
    );

    expect(screen.getByText(/Ponto #2 está a 350m de qualquer via pública./i)).toBeDefined();
  });

  it("calls onSave when save button is clicked with points", () => {
    const onSave = vi.fn();
    render(
      <ScenarioCreatorCard
        points={dummyPoints}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={onSave}
      />
    );

    const saveBtn = screen.getByTestId("save-created-scenario-btn");
    expect(saveBtn.hasAttribute("disabled")).toBe(false);
    fireEvent.click(saveBtn);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("exibe o botão Limpar todos quando há mais de 1 ponto e dispara onClearAll", () => {
    const onClearAll = vi.fn();
    render(
      <ScenarioCreatorCard
        points={dummyPoints}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={onClearAll}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const clearAllBtn = screen.getByRole("button", { name: /Limpar todos/i });
    expect(clearAllBtn).toBeDefined();
    fireEvent.click(clearAllBtn);
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it("shows live ruler toggle and labels distance for multitrecho", () => {
    const onToggleRuler = vi.fn();
    const onClearRuler = vi.fn();
    const { rerender } = render(
      <ScenarioCreatorCard
        points={[]}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        isRulerEnabled={false}
        rulerDistanceMeters={null}
        onToggleRuler={onToggleRuler}
      />
    );

    const toggle = screen.getByRole("button", { name: /Medir trecho/i });
    expect(toggle).toBeEnabled();
    expect(screen.getByText(/Distância da régua/i)).toBeDefined();
    expect(screen.getByText("—")).toBeDefined();

    rerender(
      <ScenarioCreatorCard
        points={dummyPoints}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        isRulerEnabled={true}
        rulerDistanceMeters={123}
        rulerSegmentsCount={2}
        onToggleRuler={onToggleRuler}
        onClearRuler={onClearRuler}
      />
    );

    const enabledToggle = screen.getByRole("button", { name: /Medir trecho/i });
    expect(enabledToggle).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Distância da régua/i)).toBeDefined();
    expect(screen.getByText(/123 m \(2 trechos\)/i)).toBeDefined();

    const clearRulerBtn = screen.getByRole("button", { name: /Limpar régua/i });
    fireEvent.click(clearRulerBtn);
    expect(onClearRuler).toHaveBeenCalledTimes(1);

    rerender(
      <ScenarioCreatorCard
        points={[]}
        selectedIndex={0}
        scenarioTitle="Meu Romaneio Criado"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        isRulerEnabled={true}
        rulerDistanceMeters={null}
        onToggleRuler={onToggleRuler}
      />
    );

    expect(screen.getByText("Clique no mapa para marcar nós", { exact: true })).toBeDefined();
    expect(screen.getByText(/Botão esquerdo adiciona nós \(A, B\.\.\.\)\. 1º clique direito encerra traçado; 2º limpa o traçado\./i)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    expect(onToggleRuler).toHaveBeenCalledWith(false);
  });

  it("displays ruler breakdown with segments, street names, times and trade-off verdict", () => {
    const mockBreakdown = {
      totalDistanceMeters: 85,
      totalWalkSeconds: 85,
      totalVehicleDriveSeconds: 12,
      stopOverheadSeconds: 30,
      totalVehicleSeconds: 42,
      advantage: "walk" as const,
      timeDifferenceSeconds: 43,
      segments: [
        {
          fromLabel: "A",
          toLabel: "B",
          distanceMeters: 85,
          streetName: "Rua Visconde de Pirajá",
          highwayClass: "primary",
          vehicleSpeedKmH: 40,
          vehicleDriveSeconds: 12,
          walkSeconds: 85,
        },
      ],
    };

    render(
      <ScenarioCreatorCard
        points={[]}
        selectedIndex={0}
        scenarioTitle="Romaneio Teste"
        onTitleChange={vi.fn()}
        onSelectIndex={vi.fn()}
        onToggleType={vi.fn()}
        onRemovePoint={vi.fn()}
        onClearAll={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        isRulerEnabled={true}
        rulerDistanceMeters={85}
        rulerSegmentsCount={1}
        rulerBreakdown={mockBreakdown}
      />
    );

    expect(screen.getByRole("region", { name: /Decomposição Temporal & Vias/i })).toBeDefined();
    expect(screen.getByText(/A → B \(85 m\)/i)).toBeDefined();
    expect(screen.getByText("Rua Visconde de Pirajá")).toBeDefined();
    expect(screen.getByText(/Veículo \(40 km\/h\):/i)).toBeDefined();
    expect(screen.getByText("85s", { selector: "strong" })).toBeDefined();
    expect(screen.getByText("12s", { selector: "strong" })).toBeDefined();
    expect(screen.getByText(/Total veículo \(\+30s\):/i)).toBeDefined();
    expect(screen.getByText("42s")).toBeDefined();
    expect(screen.getByText("A pé economiza 43s")).toBeDefined();
  });
});
