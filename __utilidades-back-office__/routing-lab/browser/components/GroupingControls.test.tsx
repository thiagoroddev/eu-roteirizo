import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { GroupingControls } from "./GroupingControls";
import { DEFAULT_GROUPING_CONFIG, type GroupingConfig } from "../../core/grouping";
import { GROUPING_STRATEGIES, SEQUENTIAL_GROUPING_ID } from "../../grouping/strategies";

describe("browser/components/GroupingControls.tsx", () => {
  it("seletor lista as receitas de agrupamento do catalogo e grava a escolhida", () => {
    // Receitas de agrupamento inicial, separadas das receitas de ordem (TASK-BG-046).
    const handleChange = vi.fn();
    render(<GroupingControls config={{ ...DEFAULT_GROUPING_CONFIG, enabled: true }} onChange={handleChange} />);
    const select = screen.getByLabelText(/Receita de agrupamento inicial/i) as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.value)).toEqual(GROUPING_STRATEGIES.map((s) => s.id));
    for (const strategy of GROUPING_STRATEGIES) expect(screen.getByRole("option", { name: strategy.name })).toBeDefined();
    fireEvent.change(select, { target: { value: SEQUENTIAL_GROUPING_ID } });
    expect(handleChange).toHaveBeenCalledWith(expect.objectContaining({ strategy: SEQUENTIAL_GROUPING_ID }));
  });

  it("preserva limites personalizados fora dos presets", () => {
    let currentConfig: GroupingConfig = {
      ...DEFAULT_GROUPING_CONFIG,
      enabled: true,
      searchRadiusMeters: 150,
      maxWalkFromStopMeters: 60,
      maxLoopStreetMeters: 120,
    };

    const handleChange = vi.fn((newConfig: GroupingConfig) => {
      currentConfig = newConfig;
    });

    const { rerender } = render(<GroupingControls config={currentConfig} onChange={handleChange} />);

    // 1. Altera o raio de busca para um valor fora de qualquer preset (73 m)
    const searchRadiusInput = screen.getByLabelText(/Raio de Busca Espacial/i);
    fireEvent.change(searchRadiusInput, { target: { value: "73" } });
    expect(handleChange).toHaveBeenCalled();
    expect(currentConfig.searchRadiusMeters).toBe(73);

    rerender(<GroupingControls config={currentConfig} onChange={handleChange} />);

    // 2. Altera a distância máxima a pé para um valor arbitrário (45 m)
    const maxWalkInput = screen.getByLabelText(/Distância Máxima a Pé desde a Parada/i);
    fireEvent.change(maxWalkInput, { target: { value: "45" } });
    expect(currentConfig.maxWalkFromStopMeters).toBe(45);

    rerender(<GroupingControls config={currentConfig} onChange={handleChange} />);

    // 3. Altera o limite de circuito na rede para um valor não padrão (145 m)
    const maxLoopInput = screen.getByLabelText(/Limite de Circuito a Pé/i);
    fireEvent.change(maxLoopInput, { target: { value: "145" } });
    expect(currentConfig.maxLoopStreetMeters).toBe(145);

    rerender(<GroupingControls config={currentConfig} onChange={handleChange} />);

    // 4. Define um limite de pacotes arbitrário (12 pacotes)
    const maxPackagesInput = screen.getByLabelText(/Máximo de Pacotes por Parada/i);
    fireEvent.change(maxPackagesInput, { target: { value: "12" } });
    expect(currentConfig.maxPackagesPerStop).toBe(12);

    // Comprova que todos os valores customizados foram preservados
    expect(currentConfig.searchRadiusMeters).toBe(73);
    expect(currentConfig.maxWalkFromStopMeters).toBe(45);
    expect(currentConfig.maxLoopStreetMeters).toBe(145);
    expect(currentConfig.maxPackagesPerStop).toBe(12);
  });

  it("card mostra o valor aplicado e ignora entrada vazia", () => {
    const handleChange = vi.fn();
    // Configuracao sem os dois limites (como a sessao antiga): o card mostra o padrao que a rodada aplica.
    render(<GroupingControls config={{ enabled: true, maxWalkingRadiusMeters: 150, searchRadiusMeters: 150 }} onChange={handleChange} />);
    const maxLoopInput = screen.getByLabelText(/Limite de Circuito a Pé/i) as HTMLInputElement;
    const maxWalkInput = screen.getByLabelText(/Distância Máxima a Pé desde a Parada/i) as HTMLInputElement;
    expect(maxLoopInput.value).toBe(String(DEFAULT_GROUPING_CONFIG.maxLoopStreetMeters));
    expect(maxWalkInput.value).toBe(String(DEFAULT_GROUPING_CONFIG.maxWalkFromStopMeters));

    // Apagar o campo nao pode virar 0 (que o agrupamento le como "sem limite").
    fireEvent.change(maxLoopInput, { target: { value: "" } });
    fireEvent.change(maxWalkInput, { target: { value: "0" } });
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("card so tem limite de pacotes com padrao 15", () => {
    // Capacidade da parada em pacotes, a sacola ou o carrinho (TASK-BG-045): o limite de entregas saiu.
    const handleChange = vi.fn();
    render(<GroupingControls config={{ enabled: true, maxWalkingRadiusMeters: 150, searchRadiusMeters: 150 }} onChange={handleChange} />);
    expect(screen.queryByLabelText(/Máximo de Entregas/i)).toBeNull();
    const maxPackagesInput = screen.getByLabelText(/Máximo de Pacotes por Parada/i) as HTMLInputElement;
    expect(maxPackagesInput.value).toBe("15");

    // Vazio ou zero nao vira "sem limite": fica so no campo e volta ao valor ao sair dele.
    fireEvent.change(maxPackagesInput, { target: { value: "0" } });
    fireEvent.change(maxPackagesInput, { target: { value: "" } });
    expect(handleChange).not.toHaveBeenCalled();
    fireEvent.blur(maxPackagesInput);
    expect(maxPackagesInput.value).toBe("15");

    fireEvent.change(maxPackagesInput, { target: { value: "20" } });
    expect(handleChange).toHaveBeenLastCalledWith(expect.objectContaining({ maxPackagesPerStop: 20 }));
  });
});
