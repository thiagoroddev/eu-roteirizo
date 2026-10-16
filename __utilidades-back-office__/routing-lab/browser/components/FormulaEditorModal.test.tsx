import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FormulaEditorModal } from "./FormulaEditorModal";
import { PRESET_BALANCED_TIME, PRESET_MODELED_TIME, PRESET_SPIKE003_HYPOTHESIS, PRESET_VEHICLE_DISTANCE } from "../../formulas/presets";
import type { FormulaDefinition, MetricField } from "../../formulas/definition";

const terms: readonly [MetricField, string][] = [
  ["vehicleDistanceMeters", "Distância percorrida pelo veículo"],
  ["vehicleTravelSeconds", "Tempo de deslocamento do veículo"],
  ["walkStreetMeters", "Distância a pé pela rede de ruas"],
  ["estimatedAccessMeters", "Distância estimada de acesso às entregas"],
  ["walkingSeconds", "Tempo de caminhada"],
  ["serviceSeconds", "Tempo de atendimento das entregas"],
  ["stopOverheadSeconds", "Tempo adicional por parada do veículo"],
  ["stopCount", "Número de paradas do veículo"],
  ["waitSeconds", "Tempo de espera"],
];
const allTerms: FormulaDefinition = { ...PRESET_MODELED_TIME, terms: terms.map(([metric]) => ({ metric, weight: 1 })) };

describe("FormulaEditorModal", () => {
  it("explica a fórmula sem converter tempo em metros nem prometer busca por tempo", () => {
    render(<FormulaEditorModal isOpen formula={PRESET_MODELED_TIME} onClose={vi.fn()} onSave={vi.fn()} />);
    const help = screen.getByRole("button", { name: "Como funciona esta fórmula" });
    expect(help).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(help);
    expect(help).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Não há conversão automática de segundos em metros/)).toBeInTheDocument();
    expect(screen.getByText(/peso 1 mantém o tempo calculado/)).toBeInTheDocument();
    expect(screen.getByText(/As receitas atuais que fazem busca escolhem a sequência por distância/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hipótese SPIKE-003" }));
    expect(screen.getByText(/400 metros equivalentes por parada/)).toBeInTheDocument();
  });

  it("explica atendimento caminhada e espera sem alterar pesos", () => {
    const onSave = vi.fn();
    render(<FormulaEditorModal isOpen formula={PRESET_MODELED_TIME} onClose={vi.fn()} onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: "Sobre Tempo de atendimento das entregas" }));
    expect(screen.getByText(/60 segundos por entrega/)).toBeInTheDocument();
    expect(screen.getByText(/600 segundos/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sobre Tempo de caminhada" }));
    expect(screen.getByText(/1,2 m\/s/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sobre Tempo de espera" }));
    expect(screen.getByText(/não é a espera pelo cliente/)).toBeInTheDocument();
    expect(screen.getByText(/fixado em zero/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aplicar pesos" }));
    expect(onSave).toHaveBeenCalledWith(PRESET_MODELED_TIME);
  });

  it("oferece ajuda para os nove termos e separa metadado legado do peso", () => {
    render(<FormulaEditorModal isOpen formula={allTerms} onClose={vi.fn()} onSave={vi.fn()} />);
    for (const [, label] of terms) {
      const help = screen.getByRole("button", { name: `Sobre ${label}` });
      fireEvent.click(help);
      expect(document.getElementById(help.getAttribute("aria-controls")!)).toBeVisible();
      fireEvent.click(help);
      expect(help).toHaveAttribute("aria-expanded", "false");
    }
    expect(screen.getByText(/1× mantém o valor calculado/)).toBeInTheDocument();
    expect(screen.queryByText(/Unidade registrada do coeficiente/)).not.toBeInTheDocument();
  });

  it("traduz todos os termos e unidades sem trocar suas chaves", () => {
    const onSave = vi.fn();
    render(<FormulaEditorModal isOpen formula={allTerms} onClose={vi.fn()} onSave={onSave} />);
    for (const [, label] of terms) expect(screen.getByRole("spinbutton", { name: `Peso: ${label}` })).toHaveValue(1);
    expect(screen.getByText("Segundos", { exact: true })).toBeInTheDocument();
    expect(screen.queryByText(/O termo 'stopCount'/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aplicar pesos" }));
    expect(onSave).toHaveBeenCalledWith(allTerms);
  });

  it("não aplica fórmula inválida", () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(<FormulaEditorModal isOpen formula={PRESET_VEHICLE_DISTANCE} onClose={onClose} onSave={onSave} />);
    const input = screen.getByRole("spinbutton", { name: /Distância percorrida pelo veículo/i });
    fireEvent.change(input, { target: { value: "-2" } });
    expect(screen.getByRole("alert")).toHaveTextContent("não pode ser negativo");
    expect(screen.getByRole("alert")).toHaveTextContent("Distância percorrida pelo veículo");
    fireEvent.click(screen.getByRole("button", { name: "Aplicar pesos" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "" } });
    expect(input).toHaveDisplayValue("");
    expect(screen.getByRole("button", { name: "Aplicar pesos" })).toBeDisabled();
    fireEvent.change(input, { target: { value: "2.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar pesos" }));
    expect(onSave.mock.calls[0][0].terms[0].weight).toBe(2.5);
  });

  it.each([NaN, Infinity])("bloqueia peso não finito %s recebido na fórmula", (weight) => {
    render(<FormulaEditorModal isOpen formula={{ ...PRESET_VEHICLE_DISTANCE, terms: [{ metric: "vehicleDistanceMeters", weight }] }} onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Aplicar pesos" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("número finito");
  });

  it("traduz unidades dos presets sem confundir custo com distância física", () => {
    const view = render(<FormulaEditorModal isOpen formula={PRESET_VEHICLE_DISTANCE} onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.getByText("Metros", { exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hipótese SPIKE-003" }));
    expect(screen.getByText("Metros equivalentes (custo)", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Peso: Número de paradas do veículo" })).toHaveValue(PRESET_SPIKE003_HYPOTHESIS.terms.find((term) => term.metric === "stopCount")!.weight);
    view.unmount();
  });

  it("ajustar pesos comuns não altera fórmula de receita alguma", () => {
    const recipeObjective: FormulaDefinition = {
      id: "recipe-local-obj",
      revision: 1,
      name: "Objetivo Local da Receita",
      description: "Minimiza veículo",
      unit: "meters",
      terms: [{ metric: "vehicleDistanceMeters", weight: 1.0, enabled: true }],
    };

    const commonBenchmarkFormula: FormulaDefinition = {
      id: "common-eval-formula",
      revision: 1,
      name: "Avaliação da Rodada",
      description: "Régua comum de comparação",
      unit: "meters",
      terms: [{ metric: "vehicleDistanceMeters", weight: 1.0 }],
    };

    const onSave = vi.fn();
    const onClose = vi.fn();

    render(<FormulaEditorModal isOpen={true} formula={commonBenchmarkFormula} onClose={onClose} onSave={onSave} />);

    const input = screen.getByRole("spinbutton", { name: /Distância percorrida pelo veículo/i });
    fireEvent.change(input, { target: { value: "3.5" } });

    const applyBtn = screen.getByRole("button", { name: "Aplicar pesos" });
    fireEvent.click(applyBtn);

    expect(onSave).toHaveBeenCalledTimes(1);
    const updatedCommon = onSave.mock.calls[0][0] as FormulaDefinition;
    expect(updatedCommon.terms[0].weight).toBe(3.5);

    // Garante que a fórmula local da receita não foi alterada nem teve referência compartilhada
    expect(recipeObjective.terms[0].weight).toBe(1.0);
    expect(recipeObjective.id).toBe("recipe-local-obj");
  });

  it("aplica presets canônicos de Distância Total e Tempo Balanceado com fidelidade aos termos", () => {
    const onSave = vi.fn();
    render(<FormulaEditorModal isOpen={true} formula={PRESET_VEHICLE_DISTANCE} onClose={vi.fn()} onSave={onSave} />);

    // 1. Clica no preset Distância Total
    const totalDistBtn = screen.getByRole("button", { name: "Distância Total: Carro + A Pé (m)" });
    fireEvent.click(totalDistBtn);

    // Deve conter os 3 termos de distância
    expect(screen.getByRole("spinbutton", { name: /Distância percorrida pelo veículo/i })).toHaveValue(1);
    expect(screen.getByRole("spinbutton", { name: /Distância a pé pela rede de ruas/i })).toHaveValue(1);
    expect(screen.getByRole("spinbutton", { name: /Distância estimada de acesso às entregas/i })).toHaveValue(1);

    // 2. Clica no preset Tempo Balanceado
    const balancedBtn = screen.getByRole("button", { name: "Tempo Balanceado (s)" });
    fireEvent.click(balancedBtn);

    expect(screen.getByRole("spinbutton", { name: /Tempo de caminhada/i })).toHaveValue(1.5);
    expect(screen.getByRole("spinbutton", { name: /Tempo de deslocamento do veículo/i })).toHaveValue(1);
  });

  it("ao abrir, marca o modelo da fórmula ativa, mesmo que ela tenha mudado com o modal fechado (TASK-BG-087)", () => {
    const props = { onClose: vi.fn(), onSave: vi.fn() };
    const { rerender } = render(<FormulaEditorModal isOpen formula={PRESET_BALANCED_TIME} {...props} />);
    rerender(<FormulaEditorModal isOpen={false} formula={PRESET_BALANCED_TIME} {...props} />);
    rerender(<FormulaEditorModal isOpen formula={PRESET_MODELED_TIME} {...props} />);
    expect(screen.getByRole("button", { name: "Tempo Modelado (s)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Tempo Balanceado (s)" })).toHaveAttribute("aria-pressed", "false");

    // Trocar de modelo e fechar sem salvar não muda a fórmula ativa: ao reabrir, volta a ela.
    fireEvent.click(screen.getByRole("button", { name: "Distância Veicular (m)" }));
    rerender(<FormulaEditorModal isOpen={false} formula={PRESET_MODELED_TIME} {...props} />);
    rerender(<FormulaEditorModal isOpen formula={PRESET_MODELED_TIME} {...props} />);
    expect(screen.getByRole("button", { name: "Tempo Modelado (s)" })).toHaveAttribute("aria-pressed", "true");
    expect(props.onSave).not.toHaveBeenCalled();
  });
});
