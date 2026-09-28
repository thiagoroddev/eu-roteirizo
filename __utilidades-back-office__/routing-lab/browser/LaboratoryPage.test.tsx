import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import "fake-indexeddb/auto";
import { LaboratoryPage } from "./LaboratoryPage";
import { clearActiveLabSession, saveActiveLabSession, saveLabRun, saveScenario } from "./storage";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import { generateSyntheticScenario } from "./syntheticScenarios";
import { parseScenarioJson } from "./scenarioImport";
import { projectExecutableScenario } from "../core/scenario";
import type { LabRunManifest } from "../core/manifest";
import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
import { COLUMN_NAMES, ICON_KEYS } from "../../../src/constants";
import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";

const mapMethods = {
  setView: vi.fn().mockReturnThis(),
  fitBounds: vi.fn().mockReturnThis(),
  remove: vi.fn(),
  on: vi.fn().mockReturnThis(),
  off: vi.fn().mockReturnThis(),
  invalidateSize: vi.fn().mockReturnThis(),
};

const layerGroupMethods = {
  addTo: vi.fn().mockReturnThis(),
  clearLayers: vi.fn().mockReturnThis(),
  addLayer: vi.fn().mockReturnThis(),
  removeLayer: vi.fn().mockReturnThis(),
};

vi.mock("leaflet", () => ({
  default: {
    map: vi.fn(() => mapMethods),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    layerGroup: vi.fn(() => layerGroupMethods),
    latLng: vi.fn((lat, lng) => ({ lat, lng })),
    latLngBounds: vi.fn(() => ({
      extend: vi.fn().mockReturnThis(),
      isValid: vi.fn(() => true),
    })),
    circleMarker: vi.fn(() => ({
      addTo: vi.fn(),
      bindTooltip: vi.fn().mockReturnThis(),
    })),
    marker: vi.fn(() => ({
      addTo: vi.fn(),
      bindTooltip: vi.fn().mockReturnThis(),
      on: vi.fn().mockReturnThis(),
    })),
    divIcon: vi.fn(() => ({})),
    polyline: vi.fn(() => ({
      addTo: vi.fn(),
      on: vi.fn().mockReturnThis(),
    })),
  },
}));

vi.mock("leaflet/dist/leaflet.css", () => ({}));

vi.mock("../../../src/services/graphCache", () => ({
  getCachedGraph: vi.fn().mockResolvedValue(null),
  loadRoadGraph: vi.fn().mockResolvedValue({ graph: null, error: "Modo sintético para teste" }),
}));

const downloadFileMock = vi.fn();
vi.mock("./exportUtils", () => ({
  downloadFile: (...args: unknown[]) => downloadFileMock(...args),
  copyToClipboard: vi.fn().mockResolvedValue(true),
}));

let mockLabRunnerOverride: Record<string, unknown> | null = null;
vi.mock("./hooks/useLabRunner", () => ({
  useLabRunner: () => {
    if (mockLabRunnerOverride) return mockLabRunnerOverride;
    return {
      status: "idle",
      manifest: null,
      progress: null,
      completedAttempts: [],
      error: null,
      startRun: vi.fn(),
      cancelRun: vi.fn(),
      reevaluateRun: vi.fn(),
      resetRun: vi.fn(),
      setManifest: vi.fn(),
    };
  },
}));

describe("browser/LaboratoryPage.tsx - Bancada Visual", () => {
  it("shows the saved human reference and dossier before running recipes", () => {
    const scenario = generateSyntheticScenario(2, "Human import");
    const points = scenario.deliveries.map((d) => ({ id: d.id, ...d.coordinate, address: "Casa", packageCount: 1, packages: [{ id: d.id, rawData: {} }] }));
    saveActiveLabSession({
      scenario: {
        ...scenario,
        importOrigin: "configured-route",
        referenceRoute: {
          routeName: "Minha referência visual",
          stops: [],
          sequence: [],
          coverage: {
            plannedDeliveryIds: [],
            unplannedDeliveryIds: scenario.importedOrder,
            isComplete: false,
            isPartial: false,
            isEmpty: true,
            universeDeliveryCount: 2,
            plannedDeliveryCount: 0,
            unknownUniverse: false,
          },
          sourcePoints: points,
          sourceRoute: {
            id: "human",
            createdAt: "2026-09-28",
            startPoint: null,
            stops: [],
            config: { walkingSpeedKmh: 5, vehicleSpeedKmh: 30, deliveryBaseSeconds: 120, deliveryPerPackageSeconds: 30, autoRadiusMeters: 150 },
          },
        },
      },
      endpoints: scenario.endpoints,
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: [],
      manifest: null,
      selectedAttemptId: null,
      currentStepIndex: 1,
    });
    render(<LaboratoryPage />);
    expect(screen.getByRole("heading", { name: "Minha referência visual" })).toBeDefined();
    expect(screen.getByText("Referência humana · comparação visual")).toBeDefined();
    expect(screen.getByRole("button", { name: /Baixar Dossiê/i })).toBeDefined();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    clearActiveLabSession();
    mockLabRunnerOverride = null;
  });

  it("renderiza o cabeçalho, seletor de cenário, catálogo e controles sem erros", () => {
    render(<LaboratoryPage />);

    expect(screen.getByText("Laboratório de Roteirização")).toBeDefined();
    expect(screen.getByText("1. Cenário e Entregas")).toBeDefined();
    expect(screen.getByText("2. Extremos e Políticas de Início/Fim")).toBeDefined();
    expect(screen.getByText("Modo e Limites de Agrupamento")).toBeDefined();
    expect(screen.getByText("4. Catálogo de Receitas")).toBeDefined();
    expect(screen.getByText(/Executar Receitas Selecionadas/i)).toBeDefined();
  });

  it("exibe controles executáveis de agrupamento com modo individual por padrão", () => {
    render(<LaboratoryPage />);

    expect(screen.getByText("Modo e Limites de Agrupamento")).toBeDefined();
    expect(screen.getByText("Individual")).toBeDefined();
    expect(screen.getByLabelText(/Estratégia de Agrupamento:/i)).toBeDefined();
  });

  it("permite marcar e desmarcar receitas no catálogo", () => {
    render(<LaboratoryPage />);

    const selectAllBtn = screen.getByText("Selecionar Todas");
    fireEvent.click(selectAllBtn);
    expect(screen.getByText(/\d+ de \d+ receitas selecionadas/i)).toBeDefined();

    const deselectAllBtn = screen.getByText("Desmarcar Todas");
    fireEvent.click(deselectAllBtn);
    expect(screen.getByText(/0 de \d+ receitas selecionadas/i)).toBeDefined();
    expect(screen.getByText(/Selecione ao menos uma receita para iniciar a rodada/i)).toBeDefined();
  });

  it("abre e fecha o editor de fórmulas", () => {
    render(<LaboratoryPage />);

    const editFormulaBtn = screen.getByText("Ajustar pesos da avaliação");
    fireEvent.click(editFormulaBtn);

    expect(screen.getByText("Pesos da avaliação da rodada")).toBeDefined();
    expect(screen.getByText("Carregar modelo de fórmula:")).toBeDefined();

    const cancelBtn = screen.getByText("Cancelar");
    fireEvent.click(cancelBtn);

    expect(screen.queryByText("Pesos da avaliação da rodada")).toBeNull();
  });

  it("abre e fecha o modal de histórico de experimentos", () => {
    render(<LaboratoryPage />);

    const historyBtn = screen.getByText("Histórico");
    fireEvent.click(historyBtn);

    expect(screen.getByText("Histórico de Experimentos")).toBeDefined();
    expect(screen.getByText("Intercâmbio de Experimentos Offline")).toBeDefined();

    const closeBtn = screen.getByText("Fechar");
    fireEvent.click(closeBtn);

    expect(screen.queryByText("Histórico de Experimentos")).toBeNull();
  });

  it("permite alternar entre rota aberta e circuito fechado circular", () => {
    render(<LaboratoryPage />);

    // Inicialmente sem veículo independente, Rota Circular deve estar desabilitada
    const circularBtn = screen.getByText("Rota Circular").closest("button")!;
    expect(circularBtn.hasAttribute("disabled")).toBe(true);

    // Simula posicionamento do veículo clicando no mapa
    const clickHandler = (mapMethods.on.mock.calls as unknown[][]).find((call: unknown[]) => call[0] === "click")?.[1] as ((e: { latlng: { lat: number; lng: number } }) => void) | undefined;
    expect(clickHandler).toBeDefined();
    act(() => {
      clickHandler?.({ latlng: { lat: -22.95, lng: -43.19 } });
    });

    // Com veículo independente definido, o botão é habilitado
    expect(circularBtn.hasAttribute("disabled")).toBe(false);

    fireEvent.click(circularBtn);

    // O botão circular agora fica ativo com aria-pressed="true"
    expect(circularBtn.getAttribute("aria-pressed")).toBe("true");

    const openBtn = screen.getByText("Rota Aberta").closest("button")!;
    fireEvent.click(openBtn);
    expect(openBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("permite selecionar e liberar o ponto inicial interativamente", () => {
    render(<LaboratoryPage />);

    const startSelect = screen.getByLabelText(/Seletor de ponto inicial/i) as HTMLSelectElement;
    expect(startSelect).toBeDefined();

    // Seleciona a primeira entrega disponível no select
    const targetOption = startSelect.options[1];
    expect(targetOption).toBeDefined();
    fireEvent.change(startSelect, { target: { value: targetOption.value } });

    // Deve exibir o badge de ponto inicial fixado e o botão Liberar
    expect(screen.getByText(/Início Fixado:/i)).toBeDefined();

    const clearBtn = screen.getByRole("button", { name: /Liberar/i });
    fireEvent.click(clearBtn);

    // O badge desaparece após liberar
    expect(screen.queryByText(/Início Fixado:/i)).toBeNull();
  });

  it("limpa tentativas, traçados e reseta extremos ao selecionar outro cenário", () => {
    render(<LaboratoryPage />);

    // Fixa um ponto inicial no cenário atual
    const startSelect = screen.getByLabelText(/Seletor de ponto inicial/i) as HTMLSelectElement;
    fireEvent.change(startSelect, { target: { value: startSelect.options[1].value } });
    expect(screen.getByText(/Início Fixado:/i)).toBeDefined();

    // Seleciona um preset diferente (Cenário Pequeno)
    const presetSelect = screen.getByLabelText(/Cenários Sintéticos Rápidos/i);
    fireEvent.change(presetSelect, { target: { value: "tiny" } });

    // O início fixado anterior foi limpo e os extremos voltam a ser livres
    expect(screen.queryByText(/Início Fixado:/i)).toBeNull();
  });

  it("exibe informações do status da malha viária nos controles de execução", () => {
    render(<LaboratoryPage />);

    expect(screen.getByText(/Verificando malha viária|Malha local ativa|Malha viária indisponível/i)).toBeDefined();
  });

  it("edição de origem não reescreve rodada exportada", () => {
    mockLabRunnerOverride = {
      status: "completed",
      manifest: {
        runId: "run_past_executed_123",
        createdAt: "2026-09-24T10:00:00.000Z",
        scenarioFingerprint: "fp_test",
        scenarioName: "Cenário Executado Passado",
        deliveryCount: 2,
        packageCount: 2,
        roadGraphFingerprint: "fp_road",
        endpoints: {
          start: { kind: "free" },
          end: { kind: "free" },
        },
        formula: {
          id: "formula_executada",
          revision: 1,
          name: "Fórmula da Rodada Passada",
          unit: "meters",
          terms: [],
        },
        status: "completed",
        commonPreparationMs: 5,
        totalDurationMs: 50,
        attempts: [
          {
            attemptId: "att_1",
            recipeId: "imported-order-individual",
            recipeName: "Ordem Original",
            recipeVersion: "1.0.0",
            status: "completed",
            score: 100,
            durationMs: 10,
            operationsUsed: 1,
            stepsUsed: 1,
            routeSequence: ["del_1", "del_2"],
          },
        ],
      },
      progress: null,
      completedAttempts: [],
      error: null,
      startRun: vi.fn(),
      cancelRun: vi.fn(),
      reevaluateRun: vi.fn(),
      resetRun: vi.fn(),
      setManifest: vi.fn(),
    };

    render(<LaboratoryPage />);

    // Verifica que o botão de baixar dossiê está disponível
    const downloadBtn = screen.getByText("Baixar Dossiê (.md)");
    expect(downloadBtn).toBeDefined();

    // Edita o formulário de ponto inicial na página para fixar em uma entrega
    const startSelect = screen.getByLabelText(/Seletor de ponto inicial/i) as HTMLSelectElement;
    expect(startSelect.options.length).toBeGreaterThan(1);
    fireEvent.change(startSelect, { target: { value: startSelect.options[1].value } });

    // Clica para baixar o dossiê da rodada anterior
    fireEvent.click(downloadBtn);

    expect(downloadFileMock).toHaveBeenCalledTimes(1);
    const [, reportContent] = downloadFileMock.mock.calls[0] as [string, string];

    // O relatório exportado da rodada executada preserva os endpoints livres da execução
    expect(reportContent).toContain("run_past_executed_123");
    expect(reportContent).toContain("Fórmula da Rodada Passada");
    expect(reportContent).toContain("- **Ponto de Partida**: Neutro / Primeira Parada Livre");
  });

  it("alterna entre universo completo e recorte da referência quando há roteiro parcial", async () => {
    const { createIndividualScenario } = await import("../core/scenario");
    const partialScenario = createIndividualScenario({
      id: "scen_partial",
      title: "Cenário com Roteiro Parcial",
      deliveries: [
        { pointId: "P1", coordinate: { lat: -22.9, lng: -43.1 } },
        { pointId: "P2", coordinate: { lat: -22.91, lng: -43.11 } },
        { pointId: "P3", coordinate: { lat: -22.92, lng: -43.12 } },
      ],
      referenceRoute: {
        routeName: "Roteiro Parcial",
        stops: [
          {
            id: "stop_1",
            anchor: { position: { lat: -22.9, lng: -43.1 } },
            deliveryIds: ["del_P1", "del_P2"],
            packageCount: 2,
            kind: "grouped",
            importedSequence: 1,
          },
        ],
        sequence: ["del_P1", "del_P2"],
        coverage: {
          plannedDeliveryIds: ["del_P1", "del_P2"],
          unplannedDeliveryIds: ["del_P3"],
          isComplete: false,
          isPartial: true,
          isEmpty: false,
          universeDeliveryCount: 3,
          plannedDeliveryCount: 2,
          unknownUniverse: false,
        },
      },
    });

    const { saveActiveLabSession } = await import("./storage");
    const { PRESET_VEHICLE_DISTANCE } = await import("../formulas/presets");

    saveActiveLabSession({
      scenario: partialScenario,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_VEHICLE_DISTANCE,
      selectedRecipeIds: ["imported-order-individual"],
      manifest: null,
      selectedAttemptId: null,
      currentStepIndex: 1,
    });

    render(<LaboratoryPage />);

    // Verifica que os controles de escopo de comparação são renderizados
    const badge = screen.getByTestId("scope-coverage-badge");
    expect(badge).toBeDefined();
    expect(badge.textContent).toContain("2 de 3 endereços");
    expect(badge.textContent).toContain("67%");
    expect(badge.textContent).toContain("1 não planejado");

    const universeBtn = screen.getByRole("button", { name: /Universo Completo \(3\)/i });
    const subsetBtn = screen.getByRole("button", { name: /Recorte do Roteiro \(2\)/i });

    expect(universeBtn).toBeDefined();
    expect(subsetBtn).toBeDefined();

    // Inicialmente no modo universo: 3 endereços listados no seletor de ponto inicial
    const startSelect = screen.getByLabelText(/Seletor de ponto inicial/i) as HTMLSelectElement;
    expect(startSelect.options.length).toBe(4); // 1 neutro + 3 entregas

    // Alterna para o recorte da referência
    fireEvent.click(subsetBtn);

    // Agora o seletor de ponto inicial do cenário ativo tem apenas as 2 entregas do recorte
    expect(startSelect.options.length).toBe(3); // 1 neutro + 2 entregas
  });

  it("editar configuração não altera snapshot da rodada anterior", () => {
    const executedManifest = {
      runId: "run_snapshot_immutability_test",
      createdAt: "2026-09-26T12:00:00.000Z",
      scenarioFingerprint: "fp_original",
      scenarioName: "Cenário da Rodada",
      deliveryCount: 3,
      packageCount: 3,
      roadGraphFingerprint: "fp_road_test",
      endpoints: {
        start: { kind: "free" as const },
        end: { kind: "free" as const },
      },
      groupingConfig: {
        enabled: false,
      },
      formula: {
        id: "preset-vehicle-distance",
        revision: 1,
        name: "Distância Veicular Pura",
        unit: "meters" as const,
        terms: [{ metric: "vehicleDistanceMeters", weight: 1.0 }],
      },
      status: "completed" as const,
      commonPreparationMs: 10,
      totalDurationMs: 100,
      attempts: [
        {
          attemptId: "att_1",
          recipeId: "imported-order-individual",
          recipeName: "Ordem Original",
          recipeVersion: "1.0.0",
          status: "completed" as const,
          score: 1500,
          durationMs: 25,
          operationsUsed: 1,
          stepsUsed: 1,
          routeSequence: ["del_1", "del_2", "del_3"],
        },
      ],
    };

    mockLabRunnerOverride = {
      status: "completed",
      manifest: executedManifest,
      progress: null,
      completedAttempts: [],
      error: null,
      startRun: vi.fn(),
      cancelRun: vi.fn(),
      reevaluateRun: vi.fn(),
      resetRun: vi.fn(),
      setManifest: vi.fn(),
    };

    render(<LaboratoryPage />);

    // Altera ponto de início
    const startSelect = screen.getByLabelText(/Seletor de ponto inicial/i) as HTMLSelectElement;
    if (startSelect.options.length > 1) {
      fireEvent.change(startSelect, { target: { value: startSelect.options[1].value } });
    }

    // Altera modo de agrupamento nos controles
    const groupingSelect = screen.getByLabelText(/Estratégia de Agrupamento:/i) as HTMLSelectElement;
    fireEvent.change(groupingSelect, { target: { value: "cluster-first" } });

    // Altera raio nos controles de agrupamento
    const radiusInput = screen.getByLabelText(/Raio de Busca Espacial/i);
    fireEvent.change(radiusInput, { target: { value: "350" } });

    // O manifesto da rodada anterior em labRunner.manifest NÃO é alterado
    expect(executedManifest.endpoints.start.kind).toBe("free");
    expect(executedManifest.groupingConfig?.enabled).toBe(false);
    expect(executedManifest.formula.terms[0].weight).toBe(1.0);
    expect(executedManifest.runId).toBe("run_snapshot_immutability_test");
    expect(executedManifest.attempts[0].score).toBe(1500);
  });

  it("distingue reavaliação de nova busca", async () => {
    const startRunMock = vi.fn();
    const reevaluateRunMock = vi.fn();

    const executedManifest = {
      runId: "run_distinguish_test",
      createdAt: "2026-09-26T12:00:00.000Z",
      scenarioFingerprint: "fp_test",
      scenarioName: "Cenário Teste",
      deliveryCount: 3,
      packageCount: 3,
      roadGraphFingerprint: "fp_road",
      endpoints: { start: { kind: "free" as const }, end: { kind: "free" as const } },
      formula: {
        id: "preset-vehicle-distance",
        revision: 1,
        name: "Distância Veicular Pura",
        unit: "meters" as const,
        terms: [{ metric: "vehicleDistanceMeters", weight: 1.0 }],
      },
      status: "completed" as const,
      commonPreparationMs: 5,
      totalDurationMs: 40,
      attempts: [],
    };

    mockLabRunnerOverride = {
      status: "completed",
      manifest: executedManifest,
      progress: null,
      completedAttempts: [],
      error: null,
      startRun: startRunMock,
      cancelRun: vi.fn(),
      reevaluateRun: reevaluateRunMock,
      resetRun: vi.fn(),
      setManifest: vi.fn(),
    };

    render(<LaboratoryPage />);

    // 1. Testa reavaliação (host-only) ao ajustar pesos no modal de fórmula
    const editFormulaBtn = screen.getByText("Ajustar pesos da avaliação");
    fireEvent.click(editFormulaBtn);

    const applyBtn = screen.getByRole("button", { name: "Aplicar pesos" });
    fireEvent.click(applyBtn);

    // reevaluateRun foi chamado para reponderar as métricas no host sem reiniciar o Worker nem disparar nova busca
    expect(reevaluateRunMock).toHaveBeenCalledTimes(1);
    expect(startRunMock).not.toHaveBeenCalled();

    // 2. Testa nova busca ao clicar em Executar
    const runBtn = screen.getByRole("button", { name: /Executar Receitas Selecionadas/i });
    await act(async () => {
      fireEvent.click(runBtn);
    });

    // startRun é chamado para acionar o Web Worker com nova rodada de busca
    expect(startRunMock).toHaveBeenCalledTimes(1);
  });

  it("preserva e restaura seleções de receitas independentemente ao alternar entre modo individual e agrupado", async () => {
    saveActiveLabSession({
      scenario: generateSyntheticScenario(15, "Cenário Médio (15 entregas)"),
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: ["imported-order-individual", "nearest-neighbor-road-v1", "two-opt-directed-v1"],
    });

    render(<LaboratoryPage />);

    // 1. Em modo individual, desmarca todas e seleciona apenas uma receita individual
    const deselectBtn = screen.getByRole("button", { name: "Desmarcar Todas" });
    fireEvent.click(deselectBtn);

    const individualCheckbox = screen.getByRole("checkbox", { name: /Inserção Mais Econômica \(Cheapest Insertion\)/i });
    fireEvent.click(individualCheckbox);
    expect(individualCheckbox).toBeChecked();

    // 2. Alterna para modo agrupado (Cluster-First)
    const modeSelect = screen.getByLabelText("Estratégia de Agrupamento:");
    await act(async () => {
      fireEvent.change(modeSelect, { target: { value: "cluster-first" } });
    });

    // 3. Em modo agrupado, desmarca todas e seleciona apenas uma receita de paradas
    fireEvent.click(screen.getByRole("button", { name: "Desmarcar Todas" }));
    const groupedCheckbox = screen.getByRole("checkbox", { name: /SPIKE Adaptada para Paradas/i });
    fireEvent.click(groupedCheckbox);
    expect(groupedCheckbox).toBeChecked();

    // 4. Retorna para modo individual e verifica que apenas a receita escolhida no individual continua marcada
    await act(async () => {
      fireEvent.change(modeSelect, { target: { value: "none" } });
    });

    const individualCheckboxAfter = screen.getByRole("checkbox", { name: /Inserção Mais Econômica \(Cheapest Insertion\)/i });
    expect(individualCheckboxAfter).toBeChecked();

    // 5. Retorna para modo agrupado e verifica que a escolha feita no agrupado continua preservada
    await act(async () => {
      fireEvent.change(modeSelect, { target: { value: "cluster-first" } });
    });

    const groupedCheckboxAfter = screen.getByRole("checkbox", { name: /SPIKE Adaptada para Paradas/i });
    expect(groupedCheckboxAfter).toBeChecked();
  }, 15000);

  it("bloqueia a execução quando nenhuma receita compatível estiver selecionada", async () => {
    const startRunMock = vi.fn();
    mockLabRunnerOverride = {
      status: "idle",
      manifest: null,
      progress: null,
      completedAttempts: [],
      error: null,
      startRun: startRunMock,
      cancelRun: vi.fn(),
      reevaluateRun: vi.fn(),
      resetRun: vi.fn(),
      setManifest: vi.fn(),
    };

    render(<LaboratoryPage />);

    // Desmarca todas as receitas
    fireEvent.click(screen.getByRole("button", { name: "Desmarcar Todas" }));

    const runBtn = screen.getByRole("button", { name: /Executar Receitas Selecionadas/i });
    expect(runBtn).toBeDisabled();

    await act(async () => {
      fireEvent.click(runBtn);
    });

    expect(startRunMock).not.toHaveBeenCalled();
    expect(screen.getByText(/Selecione ao menos uma receita para iniciar a rodada/i)).toBeInTheDocument();
  });
});

function configuredRouteScenario() {
  const point = (id: string, lng: number, address: string, type: string) => ({
    id,
    lat: 0,
    lng,
    address,
    packageCount: 1,
    packages: [{ id: `p-${id}`, rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: address, [COLUMN_NAMES.LOCATION_TYPE]: type } }],
  });
  return parseScenarioJson(
    JSON.stringify({
      schema: ROUTE_EXPORT_SCHEMA_V1,
      version: 1,
      manifestId: "page-fixture",
      routeName: "Roteiro humano salvo",
      points: [point("a", 0, "Rua A, 1, casa", ICON_KEYS.HOME), point("b", 0.001, "Rua B, 2, loja", ICON_KEYS.OFFICE)],
      route: {
        id: "human",
        createdAt: "2026-09-28",
        startPoint: { lat: 0, lng: -0.001 },
        config: { ...DEFAULT_ROUTING_CONFIG },
        ignoredPointIds: [],
        stops: [{ id: "group", order: 1, vehicleStop: { lat: 0, lng: 0.0005 }, pointIds: ["b", "a"], radiusMeters: 80 }],
      },
    })
  ).scenario;
}

/** Valores exibidos nos cards da referência (sem o rótulo do botão de visibilidade). */
function referenceIndicators(): string[] {
  const region = screen.getByRole("region", { name: "Referência humana" });
  return Array.from(region.querySelectorAll("strong")).map((value) => value.textContent ?? "");
}

function idleRunner(overrides: Record<string, unknown> = {}) {
  return {
    status: "idle",
    manifest: null,
    progress: null,
    completedAttempts: [],
    error: null,
    startRun: vi.fn(),
    cancelRun: vi.fn(),
    reevaluateRun: vi.fn(),
    resetRun: vi.fn(),
    setManifest: vi.fn(),
    ...overrides,
  };
}

describe("browser/LaboratoryPage.tsx - referência humana independente dos cálculos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearActiveLabSession();
    mockLabRunnerOverride = null;
  });

  it("alterna a referência e muda a fórmula sem disparar cálculo nem alterar indicadores; START_RUN recebe só a projeção executável", async () => {
    const scenario = configuredRouteScenario();
    const startRun = vi.fn();
    mockLabRunnerOverride = idleRunner({ startRun });
    saveActiveLabSession({ scenario, endpoints: { start: { kind: "free" }, end: { kind: "free" } }, formula: PRESET_MODELED_TIME, selectedRecipeIds: ["imported-order-individual"] });
    render(<LaboratoryPage />);

    const indicators = referenceIndicators;
    const before = indicators();
    expect(screen.getByRole("heading", { name: "Roteiro humano salvo" })).toBeDefined();
    expect(before).not.toContain("N/D");

    const toggle = screen.getByRole("button", { name: /Ocultar referência no mapa/i });
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: /Mostrar referência no mapa/i }));
    expect(startRun).not.toHaveBeenCalled();
    expect(indicators()).toEqual(before);

    // O artefato humano não é receita executável.
    expect(screen.queryByRole("checkbox", { name: /Roteiro humano salvo/i })).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Executar Receitas Selecionadas/i }));
    });
    expect(startRun).toHaveBeenCalledTimes(1);
    const payload = startRun.mock.calls[0][0];
    expect(payload.scenario.referenceRoute).toBeUndefined();
    expect(payload.scenario.importOrigin).toBeUndefined();
    expect(payload.scenario.stops).toBeUndefined();
    expect(payload.endpoints).toEqual({ start: { kind: "free" }, end: { kind: "free" } });
    expect(payload.scenario.deliveries.map((d: { id: string }) => d.id)).toEqual(scenario.deliveries.map((d) => d.id));
    expect(indicators()).toEqual(before);
  });

  it("reavaliar com outra fórmula não recalcula o perfil humano", () => {
    const scenario = configuredRouteScenario();
    const reevaluateRun = vi.fn();
    const manifest = {
      runId: "run_formula_ref",
      createdAt: "2026-09-28T12:00:00.000Z",
      scenarioFingerprint: "fp",
      scenarioName: scenario.title,
      deliveryCount: scenario.deliveries.length,
      packageCount: 2,
      roadGraphFingerprint: "synthetic_geodesic_v1",
      endpoints: { start: { kind: "free" as const }, end: { kind: "free" as const } },
      formula: PRESET_MODELED_TIME,
      status: "completed" as const,
      commonPreparationMs: 1,
      totalDurationMs: 1,
      attempts: [],
    };
    mockLabRunnerOverride = idleRunner({ status: "completed", manifest, reevaluateRun });
    saveActiveLabSession({ scenario, endpoints: { start: { kind: "free" }, end: { kind: "free" } }, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
    render(<LaboratoryPage />);

    const indicators = referenceIndicators;
    const before = indicators();
    fireEvent.click(screen.getByText("Ajustar pesos da avaliação"));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar pesos" }));
    expect(reevaluateRun).toHaveBeenCalledTimes(1);
    expect(indicators()).toEqual(before);
  });

  it("reabre do histórico o snapshot com referência da mesma revisão, não a projeção salva no manifesto", async () => {
    const scenario = configuredRouteScenario();
    const projected = projectExecutableScenario(scenario);
    await saveLabRun({
      runId: "run_history_reference",
      createdAt: "2026-09-28T12:00:00.000Z",
      scenarioFingerprint: "fp",
      scenarioName: scenario.title,
      deliveryCount: scenario.deliveries.length,
      packageCount: 2,
      roadGraphFingerprint: "synthetic_geodesic_v1",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      status: "completed",
      commonPreparationMs: 1,
      totalDurationMs: 1,
      attempts: [],
      scenario: projected,
    } as LabRunManifest);
    await saveScenario(scenario);

    mockLabRunnerOverride = idleRunner();
    render(<LaboratoryPage />);
    expect(screen.queryByRole("region", { name: "Referência humana" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Histórico/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Abrir/i }, { timeout: 5000 }));
    expect(await screen.findByRole("heading", { name: "Roteiro humano salvo" }, { timeout: 5000 })).toBeDefined();
  }, 15000);

  it("importação inválida preserva o cenário coerente; trocar para cenário sem referência remove os indicadores humanos", async () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockLabRunnerOverride = idleRunner();
    saveActiveLabSession({ scenario: configuredRouteScenario(), endpoints: { start: { kind: "free" }, end: { kind: "free" } }, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
    render(<LaboratoryPage />);
    const before = referenceIndicators();

    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Importar Romaneio Bruto/i), { target: { files: [new File(["{"], "quebrado.json", { type: "application/json" })] } });
    });
    await waitFor(() => expect(alertSpy).toHaveBeenCalled());
    expect(referenceIndicators()).toEqual(before);

    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Cenários Sintéticos Rápidos/i), { target: { value: "tiny" } });
    });
    expect(screen.queryByRole("region", { name: "Referência humana" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Roteiro humano salvo" })).toBeNull();
    alertSpy.mockRestore();
  });
});
