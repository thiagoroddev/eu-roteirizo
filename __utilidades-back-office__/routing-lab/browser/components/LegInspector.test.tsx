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
});
