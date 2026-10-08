import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ExperimentHistoryModal } from "./ExperimentHistoryModal";
import { formatScenarioDisplayName, extractShortAtCode, extractManifestNeighborhood, isManifestEdited, getRoutingEngineLabel, sortRunsNewestFirst } from "../historyHelpers";
import type { LabRunManifest } from "../../core/manifest";
import { PRESET_VEHICLE_DISTANCE } from "../../formulas/presets";
import { createIndividualScenario } from "../../core/scenario";

describe("ExperimentHistoryModal helpers", () => {
  it("formatScenarioDisplayName limpa sufixos redundantes de contagem de paradas e pacotes", () => {
    expect(formatScenarioDisplayName("Romaneio: 19-11-2025 (51 paradas, 65 pacotes) (Editado - 17 paradas)")).toBe("19-11-2025");
    expect(formatScenarioDisplayName("Roteiro: Minha Rota (30 paradas, 40 pacotes) [Recorte 10 entregas]")).toBe("Minha Rota");
  });

  it("extractShortAtCode extrai os últimos 4 caracteres de códigos AT", () => {
    const manifestWithAt: Partial<LabRunManifest> = {
      scenarioName: "Romaneio Teste",
      atCodes: ["AT-ES9Q"],
    };
    expect(extractShortAtCode(manifestWithAt as LabRunManifest).shortAt).toBe("ES9Q");

    const manifestWithFullAt: Partial<LabRunManifest> = {
      scenarioName: "Romaneio Teste",
      scenario: createIndividualScenario({
        id: "scen-test",
        title: "Cenário Teste",
        deliveries: [],
        atCodes: ["AT20269D6V"],
      }),
    };
    expect(extractShortAtCode(manifestWithFullAt as LabRunManifest).shortAt).toBe("9D6V");

    const manifestWithTitleAt: Partial<LabRunManifest> = {
      scenarioName: "Romaneio [HWGA]",
    };
    expect(extractShortAtCode(manifestWithTitleAt as LabRunManifest).shortAt).toBe("HWGA");
  });

  it("extractManifestNeighborhood detecta bairros conhecidos do Rio de Janeiro", () => {
    const manifest: Partial<LabRunManifest> = {
      scenarioName: "Romaneio: 19-11-2025",
      scenario: createIndividualScenario({
        id: "scen-neigh",
        title: "Cenário Ipanema",
        deliveries: [
          {
            pointId: "P1",
            coordinate: { lat: -22.98, lng: -43.2 },
            notes: "Rua Visconde de Pirajá, 100 - Ipanema",
            packages: [{ id: "PKG1" }],
          },
          {
            pointId: "P2",
            coordinate: { lat: -22.98, lng: -43.21 },
            notes: "Rua Garcia D'Ávila, 50 - Ipanema",
            packages: [{ id: "PKG2" }],
          },
        ],
      }),
    };
    expect(extractManifestNeighborhood(manifest as LabRunManifest)).toBe("Ipanema");
  });

  it("isManifestEdited detecta cenários editados", () => {
    const originalRun: Partial<LabRunManifest> = {
      runId: "run_123",
      scenarioName: "Romaneio: 19-11-2025 (51 paradas, 65 pacotes)",
      scenario: createIndividualScenario({
        id: "scen_orig",
        title: "Romaneio: 19-11-2025",
        deliveries: [],
      }),
    };
    expect(isManifestEdited(originalRun as LabRunManifest)).toBe(false);

    const editedRun: Partial<LabRunManifest> = {
      runId: "run_456",
      scenarioName: "Romaneio: 19-11-2025 (Editado - 17 paradas)",
      scenario: createIndividualScenario({
        id: "scen_edited_789",
        title: "Romaneio: 19-11-2025 (Editado - 17 paradas)",
        deliveries: [],
        parentScenarioId: "scen_orig",
      }),
    };
    expect(isManifestEdited(editedRun as LabRunManifest)).toBe(true);
  });

  it("ordena cópia por data decrescente, desempata por id e deixa datas inválidas no fim", () => {
    const runs = [
      { runId: "b", createdAt: "2026-10-01T10:00:00Z" },
      { runId: "z", createdAt: "data-inválida" },
      { runId: "a", createdAt: "2026-10-02T10:00:00Z" },
      { runId: "c", createdAt: "2026-10-01T10:00:00Z" },
    ] as LabRunManifest[];
    const originalOrder = runs.map((run) => run.runId);

    expect(sortRunsNewestFirst(runs).map((run) => run.runId)).toEqual(["a", "b", "c", "z"]);
    expect(runs.map((run) => run.runId)).toEqual(originalOrder);
  });

  it("identifica apenas fingerprints conhecidos e usa fallback neutro", () => {
    expect(getRoutingEngineLabel("valhalla:local")).toBe("Valhalla (Local)");
    expect(getRoutingEngineLabel("synthetic_geodesic_v1")).toBe("Geodésico (Sintético)");
    expect(getRoutingEngineLabel("a".repeat(64))).toBe("Local (A*)");
    expect(getRoutingEngineLabel(`${"a".repeat(64)}:time`)).toBe("A* por tempo (protótipo)");
    expect(getRoutingEngineLabel("rg1")).toBe("não identificado");
    expect(getRoutingEngineLabel(undefined)).toBe("não identificado");
  });
});

describe("ExperimentHistoryModal component", () => {
  const mockRuns: LabRunManifest[] = [
    {
      runId: "run_orig_001",
      createdAt: "2026-10-02T20:00:00.000Z",
      scenarioFingerprint: "fp1",
      scenarioName: "Romaneio: 19-11-2025 (51 paradas, 65 pacotes)",
      deliveryCount: 51,
      packageCount: 65,
      roadGraphFingerprint: "valhalla:local",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_VEHICLE_DISTANCE,
      status: "completed",
      commonPreparationMs: 10,
      totalDurationMs: 100,
      attempts: [{ attemptId: "att_1", recipeId: "rec_1", recipeName: "Receita 1", recipeVersion: "1.0", status: "completed", operationsUsed: 10, stepsUsed: 5, durationMs: 50 }],
      atCodes: ["AT-ES9Q"],
      scenario: createIndividualScenario({
        id: "scen_orig",
        title: "Romaneio: 19-11-2025 (51 paradas, 65 pacotes)",
        deliveries: [{ pointId: "P1", coordinate: { lat: -22.98, lng: -43.2 }, notes: "Rua Visconde de Pirajá - Ipanema", packages: [{ id: "PKG1" }] }],
        atCodes: ["AT-ES9Q"],
      }),
    },
    {
      runId: "run_edited_002",
      createdAt: "2026-10-02T20:45:14.000Z",
      scenarioFingerprint: "fp2",
      scenarioName: "Romaneio: 19-11-2025 (51 paradas, 65 pacotes) (Editado - 17 paradas)",
      deliveryCount: 17,
      packageCount: 23,
      roadGraphFingerprint: "a".repeat(64),
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_VEHICLE_DISTANCE,
      status: "completed",
      commonPreparationMs: 10,
      totalDurationMs: 100,
      attempts: [
        { attemptId: "att_2", recipeId: "rec_1", recipeName: "Receita 1", recipeVersion: "1.0", status: "completed", operationsUsed: 10, stepsUsed: 5, durationMs: 50 },
        { attemptId: "att_3", recipeId: "rec_2", recipeName: "Receita 2", recipeVersion: "1.0", status: "completed", operationsUsed: 10, stepsUsed: 5, durationMs: 50 },
      ],
      atCodes: ["AT-ES9Q"],
      scenario: createIndividualScenario({
        id: "scen_edited_002",
        title: "Romaneio: 19-11-2025 (Editado - 17 paradas)",
        deliveries: [{ pointId: "P1", coordinate: { lat: -22.98, lng: -43.2 }, notes: "Rua Garcia D'Ávila - Ipanema", packages: [{ id: "PKG1" }] }],
        parentScenarioId: "scen_orig",
        atCodes: ["AT-ES9Q"],
      }),
    },
  ];

  it("renderiza o modal com os itens identificados, incluindo código AT, bairro e badge de editado", () => {
    const handleLoadRun = vi.fn();
    const handleDeleteRun = vi.fn();
    const handleExportRun = vi.fn();
    const handleClose = vi.fn();

    render(
      <ExperimentHistoryModal
        isOpen={true}
        savedRuns={mockRuns}
        isLoading={false}
        onClose={handleClose}
        onLoadRun={handleLoadRun}
        onDeleteRun={handleDeleteRun}
        onExportRun={handleExportRun}
        onImportPackage={vi.fn()}
      />
    );

    // Ambos exibem o título limpo "19-11-2025"
    const titles = screen.getAllByText("19-11-2025");
    expect(titles.length).toBe(2);

    // O segundo item é editado: exibe o badge EDITADO
    const badgeEdited = screen.getByTestId("badge-edited");
    expect(badgeEdited).toBeDefined();
    expect(badgeEdited.textContent).toContain("EDITADO");

    // Ambos exibem o código AT com os últimos 4 caracteres "ES9Q"
    const atBadges = screen.getAllByTestId("badge-at");
    expect(atBadges.length).toBe(2);
    expect(atBadges[0].textContent).toContain("AT: ES9Q");

    // Ambos identificam o bairro "Ipanema"
    const neighBadges = screen.getAllByTestId("badge-neighborhood");
    expect(neighBadges.length).toBe(2);
    expect(neighBadges[0].textContent).toContain("Ipanema");

    // O editado exibe a quantidade ATIVA real (17 paradas ativas), e NÃO 51 paradas
    expect(screen.getByText(/17 paradas ativas/i)).toBeDefined();
    expect(screen.getByText(/23 pacotes/i)).toBeDefined();

    // O original exibe 51 paradas
    expect(screen.getByText(/51 paradas/i)).toBeDefined();
  });

  it("permite filtrar as rodadas pelo campo de busca", () => {
    render(<ExperimentHistoryModal isOpen={true} savedRuns={mockRuns} isLoading={false} onClose={vi.fn()} onLoadRun={vi.fn()} onDeleteRun={vi.fn()} onExportRun={vi.fn()} onImportPackage={vi.fn()} />);

    const searchInput = screen.getByPlaceholderText(/Filtrar por nome/i);
    fireEvent.change(searchInput, { target: { value: "run_edited" } });

    // Apenas a rodada editada deve aparecer
    expect(screen.getByText(/17 paradas ativas/i)).toBeDefined();
    expect(screen.queryByText(/51 paradas/i)).toBeNull();
  });

  it("mostra primeiro a rodada mais nova, identifica o motor e preserva a ordem no filtro", () => {
    const savedRuns = [...mockRuns];
    render(
      <ExperimentHistoryModal isOpen={true} savedRuns={savedRuns} isLoading={false} onClose={vi.fn()} onLoadRun={vi.fn()} onDeleteRun={vi.fn()} onExportRun={vi.fn()} onImportPackage={vi.fn()} />
    );

    const cards = screen.getAllByTestId(/^history-card-/);
    expect(cards.map((card) => card.getAttribute("data-testid"))).toEqual(["history-card-run_edited_002", "history-card-run_orig_001"]);
    expect(screen.getAllByTestId("badge-engine").map((badge) => badge.textContent)).toEqual(["Motor: Local (A*)", "Motor: Valhalla (Local)"]);
    expect(savedRuns.map((run) => run.runId)).toEqual(["run_orig_001", "run_edited_002"]);

    fireEvent.change(screen.getByPlaceholderText(/Filtrar por nome/i), { target: { value: "19-11-2025" } });
    expect(screen.getAllByTestId(/^history-card-/).map((card) => card.getAttribute("data-testid"))).toEqual(["history-card-run_edited_002", "history-card-run_orig_001"]);
  });

  it("dispara callbacks de abrir, exportar e excluir", () => {
    const handleLoadRun = vi.fn();
    const handleDeleteRun = vi.fn();
    const handleExportRun = vi.fn();
    const handleClose = vi.fn();

    render(
      <ExperimentHistoryModal
        isOpen={true}
        savedRuns={mockRuns}
        isLoading={false}
        onClose={handleClose}
        onLoadRun={handleLoadRun}
        onDeleteRun={handleDeleteRun}
        onExportRun={handleExportRun}
        onImportPackage={vi.fn()}
      />
    );

    const openButtons = screen.getAllByRole("button", { name: /Abrir/i });
    fireEvent.click(openButtons[0]);
    expect(handleLoadRun).toHaveBeenCalledWith(mockRuns[1]);
    expect(handleClose).toHaveBeenCalled();

    const exportBtn = screen.getByLabelText(`Exportar rodada ${mockRuns[1].runId}`);
    fireEvent.click(exportBtn);
    expect(handleExportRun).toHaveBeenCalledWith(mockRuns[1]);

    const deleteBtn = screen.getByLabelText(`Excluir rodada ${mockRuns[1].runId}`);
    fireEvent.click(deleteBtn);
    expect(handleDeleteRun).toHaveBeenCalledWith(mockRuns[1].runId);
  });
});
