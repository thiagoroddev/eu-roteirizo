import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RunControls } from "./RunControls";
import { PRESET_MODELED_TIME } from "../../formulas/presets";

describe("browser/components/RunControls.tsx", () => {
  const baseProps = {
    status: "idle" as const,
    progress: null,
    selectedCount: 2,
    formula: PRESET_MODELED_TIME,
    onRun: vi.fn(),
    onCancel: vi.fn(),
    onOpenFormulaEditor: vi.fn(),
  };

  it("renders engine selector and connection status", () => {
    const handleEngineChange = vi.fn();
    const { rerender } = render(<RunControls {...baseProps} routingEngine="local" onRoutingEngineChange={handleEngineChange} />);

    // Botoes do motor presentes
    const localBtn = screen.getByRole("button", { name: "Local (A*)" });
    const valhallaBtn = screen.getByRole("button", { name: "Valhalla (Local)" });
    expect(localBtn).toBeInTheDocument();
    expect(valhallaBtn).toBeInTheDocument();

    // Clicar em Valhalla chama onRoutingEngineChange("valhalla")
    fireEvent.click(valhallaBtn);
    expect(handleEngineChange).toHaveBeenCalledWith("valhalla");

    // Rerender com Valhalla online
    rerender(<RunControls {...baseProps} routingEngine="valhalla" onRoutingEngineChange={handleEngineChange} valhallaStatus="online" />);
    expect(screen.getByText(/Valhalla pronto/i)).toBeInTheDocument();

    // Rerender com Valhalla offline
    rerender(<RunControls {...baseProps} routingEngine="valhalla" onRoutingEngineChange={handleEngineChange} valhallaStatus="offline" />);
    expect(screen.getByText(/Valhalla offline/i)).toBeInTheDocument();
  });

  it("Cancelar não repassa o evento do clique", () => {
    // O motivo do cancelamento atravessa o postMessage do worker: um evento não pode ser clonado (TASK-BG-083).
    const onCancel = vi.fn();
    render(<RunControls {...baseProps} status="running" onCancel={onCancel} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar Execução" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledWith();
  });

  it("renders settings button and calls onOpenValhallaConfig for both engines", () => {
    const handleOpenConfig = vi.fn();
    const { rerender } = render(<RunControls {...baseProps} routingEngine="valhalla" onOpenValhallaConfig={handleOpenConfig} isValhallaCustomized={true} />);

    const configBtn = screen.getByRole("button", { name: "Ajustes do motor e premissas" });
    expect(configBtn).toBeInTheDocument();
    fireEvent.click(configBtn);
    expect(handleOpenConfig).toHaveBeenCalledTimes(1);

    // Também disponível no motor local
    rerender(<RunControls {...baseProps} routingEngine="local" onOpenValhallaConfig={handleOpenConfig} />);
    const localConfigBtn = screen.getByRole("button", { name: "Ajustes do motor e premissas" });
    expect(localConfigBtn).toBeInTheDocument();
    fireEvent.click(localConfigBtn);
    expect(handleOpenConfig).toHaveBeenCalledTimes(2);
  });
});
