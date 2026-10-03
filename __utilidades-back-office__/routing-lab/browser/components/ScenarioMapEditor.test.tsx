import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ScenarioMapEditor } from "./ScenarioMapEditor";
import { createIndividualScenario } from "../../core/scenario";
import type { Scenario } from "../../core/types";

describe("ScenarioMapEditor component", () => {
  const mockScenario: Scenario = createIndividualScenario({
    id: "scen-map-editor-test",
    title: "Romaneio Teste Edição",
    deliveries: [
      { pointId: "DEL_01", coordinate: { lat: -22.96, lng: -43.18 }, notes: "Rua A, 100", packages: [{ id: "PKG_1" }] },
      { pointId: "DEL_02", coordinate: { lat: -22.97, lng: -43.19 }, notes: "Rua B, 200", packages: [{ id: "PKG_2" }] },
      { pointId: "DEL_03", coordinate: { lat: -22.98, lng: -43.2 }, notes: "Rua C, 300", packages: [{ id: "PKG_3" }] },
      { pointId: "DEL_04", coordinate: { lat: -22.99, lng: -43.21 }, notes: "Rua D, 400", packages: [{ id: "PKG_4" }] },
      { pointId: "DEL_05", coordinate: { lat: -23.0, lng: -43.22 }, notes: "Rua E, 500", packages: [{ id: "PKG_5" }] },
      { pointId: "DEL_06", coordinate: { lat: -23.01, lng: -43.23 }, notes: "Rua F, 600", packages: [{ id: "PKG_6" }] },
    ],
  });

  it("renderiza o card com navegação e detalhes do primeiro ponto", () => {
    const handleSelectIndex = vi.fn();
    const handleToggleExclude = vi.fn();

    render(
      <ScenarioMapEditor
        scenario={mockScenario}
        selectedIndex={0}
        excludedDeliveryIds={new Set()}
        onSelectIndex={handleSelectIndex}
        onToggleExclude={handleToggleExclude}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByTestId("scenario-map-editor")).toBeDefined();
    expect(screen.getByText(/#1\/6/)).toBeDefined();
    expect(screen.getByText(/DEL_01/)).toBeDefined();
    expect(screen.getByText(/Rua A, 100/)).toBeDefined();
    expect(screen.getByText(/Ativa na Rota/i)).toBeDefined();

    // Botão anterior desabilitado no primeiro ponto
    const prevBtn = screen.getByRole("button", { name: /Entrega anterior/i });
    expect(prevBtn.hasAttribute("disabled")).toBe(true);

    // Botão próximo habilitado
    const nextBtn = screen.getByRole("button", { name: /Próxima entrega/i });
    expect(nextBtn.hasAttribute("disabled")).toBe(false);

    fireEvent.click(nextBtn);
    expect(handleSelectIndex).toHaveBeenCalledWith(1);
  });

  it("permite alternar entre remover e reintegrar entrega", () => {
    const handleToggleExclude = vi.fn();

    // 1. Ponto ativo
    const { rerender } = render(
      <ScenarioMapEditor scenario={mockScenario} selectedIndex={0} excludedDeliveryIds={new Set()} onSelectIndex={vi.fn()} onToggleExclude={handleToggleExclude} onCancel={vi.fn()} onSave={vi.fn()} />
    );

    const removeBtn = screen.getByRole("button", { name: /Remover da Rota/i });
    fireEvent.click(removeBtn);
    expect(handleToggleExclude).toHaveBeenCalledWith(mockScenario.deliveries[0].id);

    // 2. Rerenderiza com o ponto 0 marcado como excluído
    rerender(
      <ScenarioMapEditor
        scenario={mockScenario}
        selectedIndex={0}
        excludedDeliveryIds={new Set([mockScenario.deliveries[0].id])}
        onSelectIndex={vi.fn()}
        onToggleExclude={handleToggleExclude}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByText(/Removida da Rota/i)).toBeDefined();
    const reintegrateBtn = screen.getByRole("button", { name: /Reintegrar na Rota/i });
    fireEvent.click(reintegrateBtn);
    expect(handleToggleExclude).toHaveBeenCalledWith(mockScenario.deliveries[0].id);
  });

  it("dispara atalho de poda rápida", () => {
    const handlePrune = vi.fn();

    render(
      <ScenarioMapEditor
        scenario={mockScenario}
        selectedIndex={0}
        excludedDeliveryIds={new Set()}
        onSelectIndex={vi.fn()}
        onToggleExclude={vi.fn()}
        onPruneToLimit={handlePrune}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const prune5Btn = screen.getByRole("button", { name: /Primeiras 5/i });
    fireEvent.click(prune5Btn);
    expect(handlePrune).toHaveBeenCalledWith(5);
  });

  it("aciona callbacks de salvar e cancelar", () => {
    const handleSave = vi.fn();
    const handleCancel = vi.fn();

    render(
      <ScenarioMapEditor scenario={mockScenario} selectedIndex={0} excludedDeliveryIds={new Set()} onSelectIndex={vi.fn()} onToggleExclude={vi.fn()} onCancel={handleCancel} onSave={handleSave} />
    );

    fireEvent.click(screen.getByRole("button", { name: /Salvar Romaneio Editado/i }));
    expect(handleSave).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Cancelar Edição/i }));
    expect(handleCancel).toHaveBeenCalledTimes(1);
  });

  it("desabilita botão de salvar quando todas as entregas são removidas", () => {
    const allExcluded = new Set(mockScenario.deliveries.map((d) => d.id));

    render(<ScenarioMapEditor scenario={mockScenario} selectedIndex={0} excludedDeliveryIds={allExcluded} onSelectIndex={vi.fn()} onToggleExclude={vi.fn()} onCancel={vi.fn()} onSave={vi.fn()} />);

    const saveBtn = screen.getByRole("button", { name: /Salvar Romaneio Editado/i });
    expect(saveBtn.hasAttribute("disabled")).toBe(true);
  });

  it("ao remover um endereço no sentido crescente (1➔N), auto-avança para a próxima entrega ativa", () => {
    const handleToggleExclude = vi.fn();
    const handleSelectIndex = vi.fn();

    // Suponha que a entrega 1 já está excluída; estamos na 0; a próxima ativa é a 2
    const excluded = new Set([mockScenario.deliveries[1].id]);

    render(
      <ScenarioMapEditor
        scenario={mockScenario}
        selectedIndex={0}
        excludedDeliveryIds={excluded}
        onSelectIndex={handleSelectIndex}
        onToggleExclude={handleToggleExclude}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    // Feedback indica direção crescente
    expect(screen.getByTestId("advance-forward-btn")).toBeDefined();
    expect(screen.getByText(/Subindo/i)).toBeDefined();

    const removeBtn = screen.getByRole("button", { name: /Remover da Rota/i });
    fireEvent.click(removeBtn);

    expect(handleToggleExclude).toHaveBeenCalledWith(mockScenario.deliveries[0].id);
    // Pula para a entrega 2 (pois a 1 já estava excluída)
    expect(handleSelectIndex).toHaveBeenCalledWith(2);
  });

  it("permite alternar o sentido para decrescente (N➔1) e auto-avança para a entrega ativa anterior", () => {
    const handleToggleExclude = vi.fn();
    const handleSelectIndex = vi.fn();
    const handleDirectionChange = vi.fn();

    render(
      <ScenarioMapEditor
        scenario={mockScenario}
        selectedIndex={3}
        excludedDeliveryIds={new Set()}
        onSelectIndex={handleSelectIndex}
        onToggleExclude={handleToggleExclude}
        onAdvanceDirectionChange={handleDirectionChange}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    // Clica no botão de alternar sentido para decrescente
    const backwardBtn = screen.getByTestId("advance-backward-btn");
    fireEvent.click(backwardBtn);
    expect(handleDirectionChange).toHaveBeenCalledWith("backward");
    expect(screen.getByText(/Descendo/i)).toBeDefined();

    // Clica em remover na posição 3 (#4): deve pular para a posição 2 (#3)
    const removeBtn = screen.getByRole("button", { name: /Remover da Rota/i });
    fireEvent.click(removeBtn);

    expect(handleToggleExclude).toHaveBeenCalledWith(mockScenario.deliveries[3].id);
    expect(handleSelectIndex).toHaveBeenCalledWith(2);
  });

  it("ao remover no sentido decrescente, pula entregas já removidas", () => {
    const handleToggleExclude = vi.fn();
    const handleSelectIndex = vi.fn();

    // Entrega #3 (index 2) já está excluída; estamos na #4 (index 3); a anterior ativa é a #2 (index 1)
    const excluded = new Set([mockScenario.deliveries[2].id]);

    render(
      <ScenarioMapEditor
        scenario={mockScenario}
        selectedIndex={3}
        excludedDeliveryIds={excluded}
        advanceDirection="backward"
        onSelectIndex={handleSelectIndex}
        onToggleExclude={handleToggleExclude}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const removeBtn = screen.getByRole("button", { name: /Remover da Rota/i });
    fireEvent.click(removeBtn);

    expect(handleToggleExclude).toHaveBeenCalledWith(mockScenario.deliveries[3].id);
    // Pula para o índice 1 (pois o índice 2 já estava excluído)
    expect(handleSelectIndex).toHaveBeenCalledWith(1);
  });

  it("não faz fallback silencioso para a frente se não houver entregas anteriores no sentido decrescente", () => {
    const handleToggleExclude = vi.fn();
    const handleSelectIndex = vi.fn();

    render(
      <ScenarioMapEditor
        scenario={mockScenario}
        selectedIndex={0}
        excludedDeliveryIds={new Set()}
        advanceDirection="backward"
        onSelectIndex={handleSelectIndex}
        onToggleExclude={handleToggleExclude}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const removeBtn = screen.getByRole("button", { name: /Remover da Rota/i });
    fireEvent.click(removeBtn);

    // Exclui a entrega 0, mas NÃO chama onSelectIndex com índice à frente (não inverte o sentido!)
    expect(handleToggleExclude).toHaveBeenCalledWith(mockScenario.deliveries[0].id);
    expect(handleSelectIndex).not.toHaveBeenCalled();
  });
});
