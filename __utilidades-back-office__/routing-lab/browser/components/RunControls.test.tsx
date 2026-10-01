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
});
