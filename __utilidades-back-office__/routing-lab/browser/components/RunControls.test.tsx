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

  describe("malha em arquivo (TASK-BG-089)", () => {
    const graphFile = () => new File([JSON.stringify({ format: "eu-roteirizo/routing-graph-snapshot/v1" })], "malha.json", { type: "application/json" });

    it("com malha pronta, salva em arquivo e permite carregar outra", () => {
      const onSaveRoadGraph = vi.fn();
      const onLoadRoadGraphFile = vi.fn();
      render(<RunControls {...baseProps} roadGraphStatus="ready" roadGraphInfo="Malha OSM pronta (855 nós viários)" onSaveRoadGraph={onSaveRoadGraph} onLoadRoadGraphFile={onLoadRoadGraphFile} />);

      fireEvent.click(screen.getByRole("button", { name: "Salvar malha em arquivo" }));
      expect(onSaveRoadGraph).toHaveBeenCalledTimes(1);
      expect(onSaveRoadGraph).toHaveBeenCalledWith();

      const file = graphFile();
      fireEvent.change(screen.getByLabelText("Carregar malha de arquivo"), { target: { files: [file] } });
      expect(onLoadRoadGraphFile).toHaveBeenCalledWith(file);
    });

    it("sem malha (modo sintético), carrega de arquivo e mantém o Baixar Malha OSM como nova tentativa", () => {
      const onDownloadRoadGraph = vi.fn();
      render(
        <RunControls
          {...baseProps}
          roadGraphStatus="fallback"
          roadGraphInfo="Sem malha OSM. Modo sintético ativo."
          onDownloadRoadGraph={onDownloadRoadGraph}
          onSaveRoadGraph={vi.fn()}
          onLoadRoadGraphFile={vi.fn()}
        />
      );

      expect(screen.queryByRole("button", { name: "Salvar malha em arquivo" })).not.toBeInTheDocument();
      expect(screen.getByLabelText("Carregar malha de arquivo")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Baixar Malha OSM" }));
      expect(onDownloadRoadGraph).toHaveBeenCalledTimes(1);
      expect(screen.getAllByRole("button", { name: /Baixar Malha OSM/ })).toHaveLength(1);
    });

    it("durante a execução, não troca nem salva a malha", () => {
      render(<RunControls {...baseProps} status="running" roadGraphStatus="ready" roadGraphInfo="Malha OSM pronta" onSaveRoadGraph={vi.fn()} onLoadRoadGraphFile={vi.fn()} />);
      expect(screen.queryByRole("button", { name: "Salvar malha em arquivo" })).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Carregar malha de arquivo")).not.toBeInTheDocument();
    });

    it("exibe botão de copiar comando de malha local quando comando é fornecido em modo fallback", () => {
      render(
        <RunControls
          {...baseProps}
          roadGraphStatus="fallback"
          roadGraphInfo="Sem malha OSM. Modo sintético ativo."
          localGraphCommand="npm run lab:malha-local -- --pbf test.pbf --romaneio test.xlsx"
        />
      );

      expect(screen.getByRole("button", { name: /Copiar comando CLI da malha/ })).toBeInTheDocument();
    });

    it("copia comando para o clipboard com feedback visual temporário", async () => {
      const writeTextMock = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, {
        clipboard: {
          writeText: writeTextMock,
        },
      });

      render(<RunControls {...baseProps} roadGraphStatus="fallback" roadGraphInfo="Sem malha OSM. Modo sintético ativo." localGraphCommand="npm run lab:malha-local -- --pbf test.pbf" />);

      const copyBtn = screen.getByRole("button", { name: /Copiar comando CLI da malha/ });
      fireEvent.click(copyBtn);

      expect(writeTextMock).toHaveBeenCalledWith("npm run lab:malha-local -- --pbf test.pbf");
      expect(await screen.findByRole("button", { name: /Comando copiado!/ })).toBeInTheDocument();
    });
  });
});
