import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ComparisonScopeControls } from "./ComparisonScopeControls";
import { createIndividualScenario } from "../../core/scenario";
import type { Scenario } from "../../core/types";

describe("ComparisonScopeControls component", () => {
  const mockScenario: Scenario = createIndividualScenario({
    id: "scen_test_coverage",
    title: "Cenário de Teste de Cobertura",
    deliveries: [
      { pointId: "P1", coordinate: { lat: -22.95, lng: -43.19 } },
      { pointId: "P2", coordinate: { lat: -22.96, lng: -43.2 } },
      { pointId: "P3", coordinate: { lat: -22.97, lng: -43.21 } },
      { pointId: "P4", coordinate: { lat: -22.98, lng: -43.22 } },
      { pointId: "P5", coordinate: { lat: -22.99, lng: -43.23 } },
    ],
    referenceRoute: {
      routeName: "Roteiro Ipanema Parcial",
      stops: [
        {
          id: "stop_1",
          anchor: { position: { lat: -22.95, lng: -43.19 } },
          deliveryIds: ["del_P1", "del_P2"],
          packageCount: 2,
          kind: "grouped",
          importedSequence: 1,
        },
      ],
      sequence: ["del_P1", "del_P2"],
      coverage: {
        plannedDeliveryIds: ["del_P1", "del_P2"],
        unplannedDeliveryIds: ["del_P3", "del_P4", "del_P5"],
        isComplete: false,
        isPartial: true,
        isEmpty: false,
        universeDeliveryCount: 5,
        plannedDeliveryCount: 2,
        unknownUniverse: false,
      },
    },
  });

  it("exibe badge de cobertura parcial e alterna entre universo e recorte", () => {
    const handleToggle = vi.fn();

    render(<ComparisonScopeControls scenario={mockScenario} baseScenario={mockScenario} scopeMode="universe" onToggleScope={handleToggle} />);

    // 1. Renderiza o badge de cobertura com contagem e percentual (2 de 5 = 40%)
    const badge = screen.getByTestId("scope-coverage-badge");
    expect(badge).toBeDefined();
    expect(badge.textContent).toContain("2 de 5 endereços");
    expect(badge.textContent).toContain("40%");
    expect(badge.textContent).toContain("3 não planejados");

    // 2. Renderiza botões de alternância e textos com contagens reais interpoladas (2 de 5)
    expect(screen.getByText(/todo o romaneio \(5 entregas\)/i)).toBeDefined();

    const universeBtn = screen.getByRole("button", { name: /Universo Completo \(5\)/i });
    const subsetBtn = screen.getByRole("button", { name: /Recorte do Roteiro \(2\)/i });

    expect(universeBtn.getAttribute("aria-pressed")).toBe("true");
    expect(subsetBtn.getAttribute("aria-pressed")).toBe("false");

    // 3. Ao clicar no recorte, dispara callback com 'reference_subset'
    fireEvent.click(subsetBtn);
    expect(handleToggle).toHaveBeenCalledTimes(1);
    expect(handleToggle).toHaveBeenCalledWith("reference_subset");
  });

  it("interpola dinamicamente plannedDeliveryCount e universeDeliveryCount no modo reference_subset", () => {
    render(<ComparisonScopeControls scenario={mockScenario} baseScenario={mockScenario} scopeMode="reference_subset" onToggleScope={vi.fn()} />);

    expect(screen.getByText(/apenas sobre as 2 entregas da referência/i)).toBeDefined();
  });

  it("não renderiza controles quando o cenário não possui referência exportada", () => {
    const plainScenario = createIndividualScenario({
      id: "scen_sem_ref",
      title: "Sem Referência",
      deliveries: [{ pointId: "P1", coordinate: { lat: -22.95, lng: -43.19 } }],
    });

    const { container } = render(<ComparisonScopeControls scenario={plainScenario} baseScenario={plainScenario} scopeMode="universe" onToggleScope={vi.fn()} />);

    expect(container.firstChild).toBeNull();
  });
});
