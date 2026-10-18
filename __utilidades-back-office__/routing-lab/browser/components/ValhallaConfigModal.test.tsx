import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ValhallaConfigModal } from "./ValhallaConfigModal";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "../../core/types";
import { TIME_COST_SETTINGS } from "../../providers/timeCostSettings";

describe("browser/components/ValhallaConfigModal.tsx", () => {
  it("renders inputs with safe limits and contextual help in Valhalla mode", () => {
    const handleClose = vi.fn();
    const handleSave = vi.fn();

    render(<ValhallaConfigModal isOpen={true} routingEngine="valhalla" assumptions={DEFAULT_OPERATIONAL_ASSUMPTIONS} onClose={handleClose} onSave={handleSave} />);

    // Título e abas do Valhalla presentes
    expect(screen.getByText("Ajustes do Motor e Premissas Operacionais")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Veicular \(Valhalla\)/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pedestre \(Valhalla\)/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Atendimento e Paradas/i })).toBeInTheDocument();

    // Valores veiculares padrão visíveis
    expect(screen.getByText("50 km/h")).toBeInTheDocument();
    expect(screen.getAllByText("15 s").length).toBeGreaterThanOrEqual(1);

    // Botão de ajuda expande texto didático
    const helpBtn = screen.getByRole("button", { name: /Ajuda sobre Velocidade Máxima/i });
    expect(helpBtn).toBeInTheDocument();
    fireEvent.click(helpBtn);
    expect(screen.getByText(/Corta a velocidade máxima do veículo/i)).toBeInTheDocument();

    // Alterna para aba pedestre
    const pedTab = screen.getByRole("button", { name: /Pedestre \(Valhalla\)/i });
    fireEvent.click(pedTab);

    // Campos de pedestre presentes
    expect(screen.getByText(/Velocidade a Pé/i)).toBeInTheDocument();
    expect(screen.getByText("3.6 km/h")).toBeInTheDocument();
    expect(screen.getByText(/Penalidade por Escadarias/i)).toBeInTheDocument();

    // Alterna para aba de atendimento
    const serviceTab = screen.getByRole("button", { name: /Atendimento e Paradas/i });
    fireEvent.click(serviceTab);
    expect(screen.getByRole("spinbutton", { name: "Tempo Base da 1ª Entrega (segundos)" })).toHaveValue(120);
    expect(screen.getByRole("spinbutton", { name: "Tempo Extra por Pacote Adicional (segundos)" })).toHaveValue(30);
    expect(screen.getByRole("spinbutton", { name: "Tempo de Manobra e Estacionamento por Parada (segundos)" })).toHaveValue(30);

    // Salva configurações
    const saveBtn = screen.getByRole("button", { name: /Salvar Configurações/i });
    fireEvent.click(saveBtn);
    expect(handleSave).toHaveBeenCalledTimes(1);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("renders Local engine mode with displacement and service tabs", () => {
    const handleClose = vi.fn();
    const handleSave = vi.fn();

    render(<ValhallaConfigModal isOpen={true} routingEngine="local" assumptions={DEFAULT_OPERATIONAL_ASSUMPTIONS} onClose={handleClose} onSave={handleSave} />);

    // Abas do modo local
    expect(screen.getByRole("button", { name: /Deslocamento \(Local A\*\)/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Atendimento e Paradas/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Veicular \(Valhalla\)/i })).not.toBeInTheDocument();

    // Nota informativa do motor local
    expect(screen.getByText(/Modelo Cinemático Simplificado/i)).toBeInTheDocument();

    // Altera velocidade média usando seletor do slider
    const vehSpeedInput = screen.getByRole("slider", { name: "Velocidade Média do Carro (km/h)" });
    fireEvent.change(vehSpeedInput, { target: { value: "35" } });

    // Salva
    const saveBtn = screen.getByRole("button", { name: /Salvar Configurações/i });
    fireEvent.click(saveBtn);
    expect(handleSave).toHaveBeenCalledWith(
      expect.objectContaining({
        vehicleSpeedKmH: 35,
      }),
      expect.anything()
    );
  });

  it("resets to defaults when clicking reset button", () => {
    const handleClose = vi.fn();
    const handleSave = vi.fn();

    render(
      <ValhallaConfigModal
        isOpen={true}
        routingEngine="valhalla"
        assumptions={{
          ...DEFAULT_OPERATIONAL_ASSUMPTIONS,
          baseDeliverySeconds: 300,
          valhallaAdvanced: {
            auto: { top_speed: 30, traffic_signal_penalty: 45, maneuver_penalty: 10, use_highways: 0.1, service_penalty: 20 },
            pedestrian: { walking_speed: 2.0, step_penalty: 25, crossing_penalty: 30, use_hills: 0.2 },
          },
        }}
        onClose={handleClose}
        onSave={handleSave}
      />
    );

    // Valores customizados iniciais
    expect(screen.getByText("30 km/h")).toBeInTheDocument();
    expect(screen.getByText("45 s")).toBeInTheDocument();

    // Clica em Restaurar Padrões
    const resetBtn = screen.getByRole("button", { name: /Restaurar Padrões/i });
    fireEvent.click(resetBtn);

    // Deve voltar para 50 km/h e 15 s
    expect(screen.getByText("50 km/h")).toBeInTheDocument();
    expect(screen.getAllByText("15 s").length).toBeGreaterThanOrEqual(1);

    // Salva e confere retorno
    const saveBtn = screen.getByRole("button", { name: /Salvar Configurações/i });
    fireEvent.click(saveBtn);
    expect(handleSave).toHaveBeenCalledWith(
      expect.objectContaining({
        baseDeliverySeconds: 120,
        valhallaAdvanced: expect.objectContaining({
          auto: expect.objectContaining({
            top_speed: 50,
            traffic_signal_penalty: 15,
          }),
        }),
      }),
      expect.objectContaining({
        auto: expect.objectContaining({
          top_speed: 50,
          traffic_signal_penalty: 15,
        }),
      })
    );
  });

  it("mostra o efeito medido das opcoes do Valhalla (TASK-BG-063)", () => {
    render(<ValhallaConfigModal isOpen={true} routingEngine="valhalla" assumptions={DEFAULT_OPERATIONAL_ASSUMPTIONS} onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.getByTestId("valhalla-signal-no-effect").textContent).toContain("Sem efeito no Valhalla 3.9");
    expect(screen.getByTestId("valhalla-maneuver-path-only").textContent).toContain("Só na escolha do caminho");
    fireEvent.click(screen.getByRole("button", { name: /Pedestre \(Valhalla\)/i }));
    expect(screen.getByTestId("valhalla-crossing-no-effect").textContent).toContain("Sem efeito no Valhalla 3.9");
  });
  it("A* por tempo mostra um controle por custo e salva os custos (TASK-RF-101)", () => {
    const handleSave = vi.fn();
    render(
      <ValhallaConfigModal
        isOpen={true}
        routingEngine="local-time"
        assumptions={{ ...DEFAULT_OPERATIONAL_ASSUMPTIONS, vehicleSpeedKmH: 45, timeCosts: { signalSeconds: 25 } }}
        onClose={vi.fn()}
        onSave={handleSave}
      />
    );

    expect(screen.getByRole("button", { name: /Deslocamento \(A\* por tempo\)/i })).toBeInTheDocument();
    expect(screen.queryByRole("slider", { name: "Velocidade Média do Carro (km/h)" })).not.toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Velocidade da Caminhada a Pé (km/h)" })).toBeInTheDocument();
    expect(screen.getByText(/não usa a velocidade média do carro/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Avançado/i }));
    // Por rótulo: getByRole com nome em 54 controles passa do tempo do teste na suíte cheia.
    for (const setting of TIME_COST_SETTINGS) {
      expect(screen.getByLabelText(setting.label)).toHaveAttribute("type", "range");
      expect(screen.getByLabelText(`${setting.label} (valor)`)).toHaveAttribute("type", "number");
    }
    expect(screen.getByTestId("time-cost-signalSeconds")).toHaveTextContent(/alterado/i);
    expect(screen.getByTestId("time-cost-classSpeedsKmH.residential")).not.toHaveTextContent(/alterado/i);

    fireEvent.change(screen.getByLabelText("Residencial"), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText("Retorno: tempo (valor)"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar Configurações/i }));
    expect(handleSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ vehicleSpeedKmH: 45, timeCosts: { signalSeconds: 25, uTurnSeconds: 30, classSpeedsKmH: { residential: 20 } } }),
      expect.anything()
    );
  });

  it("Restaurar Padrões volta todos os custos do A* por tempo (TASK-RF-101)", () => {
    const handleSave = vi.fn();
    render(
      <ValhallaConfigModal
        isOpen={true}
        routingEngine="local-time"
        assumptions={{ ...DEFAULT_OPERATIONAL_ASSUMPTIONS, timeCosts: { signalSeconds: 25, classSpeedsKmH: { residential: 20 } } }}
        onClose={vi.fn()}
        onSave={handleSave}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Restaurar Padrões/i }));
    expect(screen.getByTestId("time-cost-signalSeconds")).not.toHaveTextContent(/alterado/i);
    fireEvent.click(screen.getByRole("button", { name: /Salvar Configurações/i }));
    expect(handleSave.mock.calls[0][0].timeCosts).toBeUndefined();
  });

  it("campo numérico não corta o valor no meio da digitação e limita ao sair (TASK-RF-101)", () => {
    const handleSave = vi.fn();
    render(<ValhallaConfigModal isOpen={true} routingEngine="local-time" assumptions={DEFAULT_OPERATIONAL_ASSUMPTIONS} onClose={vi.fn()} onSave={handleSave} />);
    fireEvent.click(screen.getByRole("button", { name: /Avançado/i }));
    const angle = screen.getByLabelText("Ângulo mínimo de retorno (valor)");

    // Digitando 120 num campo de mínimo 90: o "1" intermediário não pode virar 90.
    fireEvent.change(angle, { target: { value: "1" } });
    expect(angle).toHaveValue(1);
    fireEvent.change(angle, { target: { value: "12" } });
    fireEvent.change(angle, { target: { value: "120" } });
    fireEvent.blur(angle);
    expect(angle).toHaveValue(120);

    // Valor fora da faixa fica no limite ao sair do campo.
    fireEvent.change(angle, { target: { value: "5" } });
    fireEvent.blur(angle);
    expect(angle).toHaveValue(90);
    fireEvent.change(angle, { target: { value: "150" } });
    fireEvent.blur(angle);
    fireEvent.click(screen.getByRole("button", { name: /Salvar Configurações/i }));
    expect(handleSave.mock.calls[0][0].timeCosts).toEqual({ uTurnAngleDegrees: 150 });
  });

  it("aba do Local A* não diz que semáforo e curva só existem no Valhalla (TASK-RF-101)", () => {
    render(<ValhallaConfigModal isOpen={true} routingEngine="local" assumptions={DEFAULT_OPERATIONAL_ASSUMPTIONS} onClose={vi.fn()} onSave={vi.fn()} />);

    expect(screen.queryByText(/alternar para o motor Valhalla/i)).not.toBeInTheDocument();
    expect(screen.getByText(/A\* por tempo/i)).toBeInTheDocument();
  });
});
