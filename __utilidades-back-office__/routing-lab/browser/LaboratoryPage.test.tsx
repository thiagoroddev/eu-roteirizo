import { generateScenario, GENERATOR_CONFIG_FORMAT } from "../core/scenarioGenerator";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, waitFor, within } from "@testing-library/react";
import "fake-indexeddb/auto";
import { LaboratoryPage } from "./LaboratoryPage";
import L from "leaflet";
import { clearActiveLabSession, saveActiveLabSession, loadLabAssumptions, saveLabAssumptions, getScenario, saveLabRun } from "./storage";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import { createIndividualScenario } from "../core/scenario";
import { generateSyntheticScenario } from "./syntheticScenarios";
import { DEFAULT_DEMO_SCENARIO } from "./demoScenario";
import { parseScenarioJson } from "./scenarioImport";
import { computeScenarioFingerprint, createLabRunManifest, type LabRunAttempt, type LabRunManifest } from "../core/manifest";
import { exportExperimentPackage, importExperimentPackage } from "./importExport";
import type { NodeId, RoadGraph } from "../../../src/utils/routing/graph";
import { getCachedGraph, loadRoadGraph } from "../../../src/services/graphCache";
import { fixtureCandidate, fixtureHumanStart, fixtureHumanStops, fixtureReference, fixtureReferenceAttempt, fixtureScenario } from "./__fixtures__/referenceAttempt";
import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
import { COLUMN_NAMES, ICON_KEYS } from "../../../src/constants";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS, type RouteLeg } from "../core/types";
import { DEFAULT_ROUTING_CONFIG } from "../../../src/types/routing";
import { haversine } from "../../../src/utils/routing/geo";

const mapMethods = {
  setView: vi.fn().mockReturnThis(),
  fitBounds: vi.fn().mockReturnThis(),
  panTo: vi.fn().mockReturnThis(),
  remove: vi.fn(),
  mouseEventToLatLng: vi.fn((event: MouseEvent) => ({ lat: event.clientY, lng: event.clientX })),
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
    marker: vi.fn(() => {
      const listeners: Record<string, ((e: unknown) => void)[]> = {};
      const m = {
        addTo: vi.fn(),
        bindTooltip: vi.fn().mockReturnThis(),
        setTooltipContent: vi.fn().mockReturnThis(),
        openTooltip: vi.fn().mockReturnThis(),
        closeTooltip: vi.fn().mockReturnThis(),
        bindPopup: vi.fn().mockReturnThis(),
        on: vi.fn((event: string, handler: (e: unknown) => void) => {
          if (!listeners[event]) listeners[event] = [];
          listeners[event].push(handler);
          return m;
        }),
        fire: vi.fn((event: string, data?: unknown) => {
          listeners[event]?.forEach((h) => h(data));
          return m;
        }),
        getLatLng: vi.fn(() => ({ lat: 0, lng: 0 })),
        setLatLng: vi.fn().mockReturnThis(),
      };
      return m;
    }),
    divIcon: vi.fn((opts) => ({ ...opts, options: opts })),
    polyline: vi.fn(() => ({
      addTo: vi.fn().mockReturnThis(),
      setLatLngs: vi.fn().mockReturnThis(),
      remove: vi.fn().mockReturnThis(),
      on: vi.fn().mockReturnThis(),
      bindTooltip: vi.fn().mockReturnThis(),
      bindPopup: vi.fn().mockReturnThis(),
    })),
  },
}));

vi.mock("leaflet/dist/leaflet.css", () => ({}));

const findLatestRulerPolylineCallIndex = () => {
  const calls = vi.mocked(L.polyline).mock.calls;
  for (let index = calls.length - 1; index >= 0; index -= 1) {
    const options = calls[index]?.[1];
    if (options?.color === "#f97316" && options.dashArray === "6 6") return index;
  }
  return -1;
};

const getLatestCreationMarkers = (count: number) => {
  const calls = vi.mocked(L.marker).mock.calls;
  const results = vi.mocked(L.marker).mock.results;
  const creationIndices: number[] = [];
  calls.forEach((call, i) => {
    const opts = call[1] as { icon?: { className?: string; options?: { className?: string } } } | undefined;
    const className = opts?.icon?.className || opts?.icon?.options?.className;
    if (className?.includes("routing-lab-creation-pin")) {
      creationIndices.push(i);
    }
  });
  return creationIndices.slice(-count).map((i) => results[i]?.value as { fire: (event: string, data?: unknown) => void });
};

vi.mock("../../../src/services/graphCache", () => ({
  CACHE_COVERAGE_MARGIN_METERS: 150,
  getCachedGraph: vi.fn().mockResolvedValue(null),
  loadRoadGraph: vi.fn().mockResolvedValue({ graph: null, error: "Modo sintético para teste" }),
  putCachedGraph: vi.fn().mockResolvedValue(true),
}));

const downloadFileMock = vi.fn();
const downloadBinaryFileMock = vi.fn();
vi.mock("./exportUtils", () => ({
  downloadFile: (...args: unknown[]) => downloadFileMock(...args),
  downloadBinaryFile: (...args: unknown[]) => downloadBinaryFileMock(...args),
  copyToClipboard: vi.fn().mockResolvedValue(true),
}));

let mockLabRunnerOverride: Record<string, unknown> | null = null;
vi.mock("./hooks/useLabRunner", () => ({
  useLabRunner: () => {
    const referenceDefaults = { referenceAttempt: null, referenceStatus: "idle", referenceError: null, evaluateReference: vi.fn(), clearReference: vi.fn() };
    if (mockLabRunnerOverride) return { ...referenceDefaults, ...mockLabRunnerOverride };
    return {
      ...referenceDefaults,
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

  it("abre com a fórmula do tempo total do operador, a mesma do CLI (TASK-BG-087)", () => {
    render(<LaboratoryPage />);

    expect(screen.getAllByText(PRESET_MODELED_TIME.name).length).toBeGreaterThan(0);
    expect(screen.queryByText("Distância Veicular Pura")).toBeNull();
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
    saveActiveLabSession({
      scenario: DEFAULT_DEMO_SCENARIO,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: [],
    });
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

  it("limpa tentativas, traçados e reseta extremos ao reiniciar a sessão com Nova Rodada", () => {
    saveActiveLabSession({
      scenario: DEFAULT_DEMO_SCENARIO,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: [],
    });
    render(<LaboratoryPage />);

    // Fixa um ponto inicial no cenário atual
    const startSelect = screen.getByLabelText(/Seletor de ponto inicial/i) as HTMLSelectElement;
    fireEvent.change(startSelect, { target: { value: startSelect.options[1].value } });
    expect(screen.getByText(/Início Fixado:/i)).toBeDefined();

    // Clica em Nova Rodada
    const resetBtn = screen.getByRole("button", { name: /Nova Rodada/i });
    fireEvent.click(resetBtn);

    // O início fixado anterior foi limpo e os extremos voltam a ser livres
    expect(screen.queryByText(/Início Fixado:/i)).toBeNull();
  });

  it("exibe informações do status da malha viária nos controles de execução", () => {
    saveActiveLabSession({
      scenario: DEFAULT_DEMO_SCENARIO,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: [],
    });
    render(<LaboratoryPage />);

    expect(screen.getAllByText(/Verificando malha viária|Malha local ativa|Malha viária indisponível/i).length).toBeGreaterThan(0);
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

    saveActiveLabSession({
      scenario: DEFAULT_DEMO_SCENARIO,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: [],
    });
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

    saveActiveLabSession({
      scenario: DEFAULT_DEMO_SCENARIO,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: ["nearest-neighbor-road-v1"],
    });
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

    saveActiveLabSession({
      scenario: DEFAULT_DEMO_SCENARIO,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: ["nearest-neighbor-road-v1"],
    });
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

const FREE = { start: { kind: "free" as const }, end: { kind: "free" as const } };

/** JSON exportado pelo app: um grupo humano com dois endereços, início e perfil com tempo base de 150 s. */
const humanRoutePayload = () => {
  const point = (id: string, lng: number, address: string, type: string) => ({
    id,
    lat: -22.98,
    lng,
    address,
    packageCount: 1,
    packages: [{ id: `p-${id}`, rawData: { [COLUMN_NAMES.DESTINATION_ADDRESS]: address, [COLUMN_NAMES.LOCATION_TYPE]: type } }],
  });
  return {
    schema: ROUTE_EXPORT_SCHEMA_V1,
    version: 1,
    manifestId: "page-fixture",
    routeName: "Roteiro humano salvo",
    points: [point("a", -43.2, "Rua A, 1, casa", ICON_KEYS.HOME), point("b", -43.201, "Rua B, 2, loja", ICON_KEYS.OFFICE)],
    route: {
      id: "human",
      createdAt: "2026-09-28",
      startPoint: { lat: -22.979, lng: -43.199 },
      config: { ...DEFAULT_ROUTING_CONFIG, deliveryBaseSeconds: 150 },
      ignoredPointIds: [],
      stops: [{ id: "group", order: 1, vehicleStop: { lat: -22.9801, lng: -43.2005 }, pointIds: ["b", "a"], radiusMeters: 80 }],
    },
  };
};
const configuredRouteScenario = () => parseScenarioJson(JSON.stringify(humanRoutePayload())).scenario;
const fixtureSession = () => ({ ...fixtureScenario, importOrigin: "configured-route" as const, referenceRoute: fixtureReference });

function runnerWith(overrides: Record<string, unknown> = {}) {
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
    referenceAttempt: null,
    referenceStatus: "idle",
    referenceError: null,
    evaluateReference: vi.fn(),
    clearReference: vi.fn(),
    ...overrides,
  };
}

const manifestWith = (attempts: readonly LabRunAttempt[]) =>
  ({
    runId: "run_fixture",
    createdAt: "2026-09-28T12:00:00.000Z",
    scenarioFingerprint: "s",
    scenarioName: fixtureScenario.title,
    deliveryCount: 3,
    packageCount: 3,
    roadGraphFingerprint: "synthetic_geodesic_v1",
    endpoints: FREE,
    formula: PRESET_MODELED_TIME,
    status: "completed",
    commonPreparationMs: 1,
    totalDurationMs: 1,
    attempts,
  }) as LabRunManifest;

describe("browser/LaboratoryPage.tsx - referência avaliada como tentativa (TASK-BG-033)", () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
    vi.clearAllMocks();
    clearActiveLabSession();
    saveLabAssumptions(DEFAULT_OPERATIONAL_ASSUMPTIONS);
    mockLabRunnerOverride = null;
  });

  it("importar JSON configurado aplica parâmetros e pede a avaliação", async () => {
    const evaluateReference = vi.fn();
    const startRun = vi.fn();
    mockLabRunnerOverride = runnerWith({ evaluateReference, startRun });
    render(<LaboratoryPage />);
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Importar Romaneio Bruto/i), { target: { files: [new File([JSON.stringify(humanRoutePayload())], "rota.json", { type: "application/json" })] } });
    });
    await waitFor(() => expect(evaluateReference.mock.calls.some(([p]) => p.reference?.routeName === "Roteiro humano salvo")).toBe(true));
    const payload = evaluateReference.mock.calls.at(-1)![0];
    expect(payload.scenario.referenceRoute).toBeUndefined();
    expect(payload.scenario.stops).toBeUndefined();
    expect(payload.reference.stops).toHaveLength(1);
    expect(payload.endpoints).toEqual({ start: configuredRouteScenario().referenceRoute!.startEndpoint, end: FREE.end });
    expect((screen.getByLabelText("Ponto de Partida") as HTMLSelectElement).value).toBe("externalCoordinate");
    // A velocidade a pé fica a da bancada; o resto do perfil do app é aplicado (TASK-BG-087).
    expect(payload.assumptions).toMatchObject({ walkingSpeedMps: 1.0, baseDeliverySeconds: 150 });
    expect(loadLabAssumptions()).toMatchObject({ walkingSpeedMps: 1.0, baseDeliverySeconds: 150 });
    expect(screen.getByText(/Parâmetros do app carregados do JSON/)).toBeDefined();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Executar Receitas Selecionadas/i }));
    });
    await waitFor(() => expect(startRun).toHaveBeenCalledTimes(1));
    expect(startRun.mock.calls[0][0].endpoints).toEqual(payload.endpoints);

    fireEvent.change(screen.getByLabelText("Ponto de Partida"), { target: { value: "free" } });
    await waitFor(() => expect(evaluateReference.mock.calls.at(-1)![0].endpoints).toEqual(FREE));
  });

  it("JSON sem partida mantém início livre mesmo após importar outro JSON com partida", async () => {
    const evaluateReference = vi.fn();
    mockLabRunnerOverride = runnerWith({ evaluateReference });
    render(<LaboratoryPage />);
    const payload = humanRoutePayload();
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Importar Romaneio Bruto/i), { target: { files: [new File([JSON.stringify(payload)], "com-partida.json", { type: "application/json" })] } });
    });
    await waitFor(() => expect((screen.getByLabelText("Ponto de Partida") as HTMLSelectElement).value).toBe("externalCoordinate"));

    const withoutStart = { ...payload, routeName: "Roteiro sem partida", route: { ...payload.route, startPoint: undefined } };
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Importar Romaneio Bruto/i), { target: { files: [new File([JSON.stringify(withoutStart)], "sem-partida.json", { type: "application/json" })] } });
    });
    await waitFor(() => expect(evaluateReference.mock.calls.at(-1)![0].reference.routeName).toBe("Roteiro sem partida"));
    expect(evaluateReference.mock.calls.at(-1)![0].endpoints).toEqual(FREE);
    expect((screen.getByLabelText("Ponto de Partida") as HTMLSelectElement).value).toBe("free");
  });

  it("referência inicial navegável antes dos cálculos e selecionável depois", () => {
    const startRun = vi.fn();
    const reference = fixtureReferenceAttempt();
    mockLabRunnerOverride = runnerWith({ startRun, referenceAttempt: reference, referenceStatus: "ready" });
    saveActiveLabSession({ scenario: fixtureSession(), endpoints: FREE, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
    render(<LaboratoryPage />);
    expect(screen.getByRole("heading", { name: /Explicabilidade Algorítmica e Sequência Completa \(Referência humana · Minha rota\)/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Próximo trecho/ })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Ver no mapa/ }));
    expect(startRun).not.toHaveBeenCalled();
  });

  it("START_RUN com referência separada", async () => {
    const startRun = vi.fn();
    mockLabRunnerOverride = runnerWith({ startRun });
    const scenario = configuredRouteScenario();
    saveActiveLabSession({ scenario, endpoints: FREE, formula: PRESET_MODELED_TIME, selectedRecipeIds: ["nearest-neighbor-road-v1"] });
    render(<LaboratoryPage />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Executar Receitas Selecionadas/i }));
    });
    await waitFor(() => expect(startRun).toHaveBeenCalledTimes(1));
    const payload = startRun.mock.calls[0][0];
    expect(payload.scenario.referenceRoute).toBeUndefined();
    expect(payload.scenario.stops).toBeUndefined();
    expect(payload.scenario.importOrigin).toBeUndefined();
    expect(payload.reference).toEqual(scenario.referenceRoute);
    expect(payload.endpoints).toEqual(FREE);
  });

  it("fórmula nova reescora pela via do hook, mesmo sem rodada", () => {
    const reevaluateRun = vi.fn();
    const startRun = vi.fn();
    mockLabRunnerOverride = runnerWith({ reevaluateRun, startRun, referenceAttempt: fixtureReferenceAttempt(), referenceStatus: "ready" });
    saveActiveLabSession({ scenario: fixtureSession(), endpoints: FREE, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
    render(<LaboratoryPage />);
    fireEvent.click(screen.getByText("Ajustar pesos da avaliação"));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar pesos" }));
    expect(reevaluateRun).toHaveBeenCalledTimes(1);
    expect(startRun).not.toHaveBeenCalled();
  });

  it("receitas ocultas fora do catálogo", () => {
    mockLabRunnerOverride = runnerWith();
    saveActiveLabSession({
      scenario: generateSyntheticScenario(5, "Catálogo"),
      endpoints: FREE,
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: ["imported-order-individual", "nearest-neighbor-road-v1"],
    });
    render(<LaboratoryPage />);
    expect(screen.queryByRole("checkbox", { name: /Ordem Original de Importação/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Executar Receitas Selecionadas \(1\)/ })).toBeDefined();
  });

  it("rodada aguarda a malha em carga e identifica o estado da malha junto do mapa", async () => {
    let resolveGraph: (graph: RoadGraph) => void = () => {};
    vi.mocked(getCachedGraph).mockImplementationOnce(() => new Promise<RoadGraph>((resolve) => (resolveGraph = resolve)));
    const startRun = vi.fn();
    mockLabRunnerOverride = runnerWith({ startRun });
    saveActiveLabSession({ scenario: generateSyntheticScenario(5, "Carga"), endpoints: FREE, formula: PRESET_MODELED_TIME, selectedRecipeIds: ["nearest-neighbor-road-v1"] });
    render(<LaboratoryPage />);
    expect(screen.getAllByText("Verificando malha viária...").length).toBeGreaterThanOrEqual(2);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Executar Receitas Selecionadas/i }));
    });
    expect(startRun).not.toHaveBeenCalled();
    expect(vi.mocked(getCachedGraph)).toHaveBeenCalledTimes(1);
    const graph: RoadGraph = { coords: new Map([["n1", { lat: -22.9, lng: -43.1 }]]), adj: new Map([["n1", []]]) };
    await act(async () => resolveGraph(graph));
    await waitFor(() => expect(startRun).toHaveBeenCalledTimes(1));
    expect(startRun.mock.calls[0][0].roadGraph).toBe(graph);
  });

  it("trocar o escopo durante a carga da malha não roda o cenário antigo", async () => {
    let resolveGraph: (graph: RoadGraph | null) => void = () => {};
    vi.mocked(getCachedGraph).mockImplementationOnce(() => new Promise<RoadGraph | null>((resolve) => (resolveGraph = resolve)));
    const startRun = vi.fn();
    mockLabRunnerOverride = runnerWith({ startRun });
    const planned = fixtureHumanStops.slice(0, 1);
    saveActiveLabSession({
      scenario: {
        ...fixtureSession(),
        referenceRoute: {
          ...fixtureReference,
          stops: planned,
          coverage: {
            ...fixtureReference.coverage,
            isComplete: false,
            isPartial: true,
            plannedDeliveryIds: planned[0].deliveryIds,
            plannedDeliveryCount: 2,
            unplannedDeliveryIds: [fixtureScenario.importedOrder[2]],
          },
        },
      },
      endpoints: FREE,
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: ["nearest-neighbor-road-v1"],
    });
    render(<LaboratoryPage />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Executar Receitas Selecionadas/i }));
    });
    fireEvent.click(screen.getByRole("button", { name: /Recorte do Roteiro \(2\)/i }));
    await act(async () => resolveGraph(null));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(startRun).not.toHaveBeenCalled();
  });

  it("referência vem do manifesto exibido", () => {
    const reference = fixtureReferenceAttempt();
    const candidate = fixtureCandidate(reference);
    mockLabRunnerOverride = runnerWith({ status: "completed", manifest: manifestWith([candidate, reference]) });
    saveActiveLabSession({ scenario: fixtureSession(), endpoints: FREE, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
    const { unmount } = render(<LaboratoryPage />);
    expect(screen.getAllByText(reference.recipeName).length).toBeGreaterThan(0);
    unmount();

    // Rodada antiga sem referência: a avaliação avulsa do cenário atual não entra na tabela.
    mockLabRunnerOverride = runnerWith({ status: "completed", manifest: manifestWith([candidate]), referenceAttempt: reference, referenceStatus: "ready" });
    render(<LaboratoryPage />);
    expect(screen.queryByText(reference.recipeName)).toBeNull();
  });

  it("início com referência avulsa", () => {
    mockLabRunnerOverride = runnerWith({ referenceAttempt: fixtureReferenceAttempt(), referenceStatus: "ready" });
    saveActiveLabSession({ scenario: fixtureSession(), endpoints: FREE, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
    render(<LaboratoryPage />);
    const clicks = mapMethods.on.mock.calls.filter(([event]) => event === "click");
    const onMapClick = clicks.at(-1)?.[1] as ((e: { latlng: { lat: number; lng: number } }) => void) | undefined;
    expect(onMapClick).toBeDefined();
    act(() => onMapClick!({ latlng: { lat: -22.97, lng: -43.19 } }));
    expect((screen.getByLabelText("Ponto de Partida") as HTMLSelectElement).value).toBe("externalCoordinate");
  });

  it("início escolhido no card vale para referência e receitas", async () => {
    const evaluateReference = vi.fn();
    mockLabRunnerOverride = runnerWith({ evaluateReference });
    saveActiveLabSession({ scenario: fixtureSession(), endpoints: FREE, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
    render(<LaboratoryPage />);
    await waitFor(() => expect(evaluateReference).toHaveBeenCalled());
    fireEvent.click(screen.getAllByRole("button", { name: /Usar partida original/ })[0]);
    await waitFor(() => expect(evaluateReference.mock.calls.at(-1)![0].endpoints.start).toMatchObject({ kind: "externalCoordinate", externalCoordinate: fixtureHumanStart }));
  });

  it("importação inválida preserva o cenário; clicar em Nova Rodada limpa a avaliação", async () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const clearReference = vi.fn();
    mockLabRunnerOverride = runnerWith({ clearReference, referenceAttempt: fixtureReferenceAttempt(), referenceStatus: "ready" });
    saveActiveLabSession({ scenario: fixtureSession(), endpoints: FREE, formula: PRESET_MODELED_TIME, selectedRecipeIds: [] });
    render(<LaboratoryPage />);
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Importar Romaneio Bruto/i), { target: { files: [new File(["{"], "quebrado.json", { type: "application/json" })] } });
    });
    await waitFor(() => expect(alertSpy).toHaveBeenCalled());
    expect(clearReference).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Nova Rodada/i }));
    });
    expect(clearReference).toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  it("permite abrir o editor no mapa, podar entregas, salvar e substituir automaticamente o cenário ativo (TASK-BG-034)", async () => {
    saveActiveLabSession({
      scenario: DEFAULT_DEMO_SCENARIO,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: [],
    });
    render(<LaboratoryPage />);

    // 1. Clica no botão de edição de romaneio no mapa
    const editBtn = screen.getByRole("button", { name: /Editar Romaneio no Mapa/i });
    expect(editBtn).toBeDefined();
    fireEvent.click(editBtn);

    // 2. O card flutuante do editor surge sobre o mapa
    expect(screen.getByText("Edição do Romaneio no Mapa")).toBeDefined();
    expect(screen.getByText(/#1\/15/)).toBeDefined();
    expect(screen.getByText(/Ativa na Rota/i)).toBeDefined();

    // 3. Remove a primeira entrega: auto-avança automaticamente para a próxima ativa (#2/15)
    const removeBtn = screen.getByRole("button", { name: /Remover da Rota/i });
    fireEvent.click(removeBtn);
    expect(screen.getByText(/#2\/15/)).toBeDefined();
    expect(screen.getByText(/14 de 15/)).toBeDefined();

    // 4. Salva o romaneio editado
    const saveBtn = screen.getByRole("button", { name: /Salvar Romaneio Editado/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    // 5. O modo de edição fecha e o novo cenário é aplicado na bancada com 14 entregas
    await waitFor(() => expect(screen.queryByText("Edição do Romaneio no Mapa")).toBeNull());
    expect(screen.getAllByText(/14 entregas/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Romaneio Editado/i)).toBeDefined();
  });

  it("não exibe botão de exportar planilha para cenário demo inalterado, mas exibe após podar o cenário (TASK-RF-082)", async () => {
    saveActiveLabSession({
      scenario: DEFAULT_DEMO_SCENARIO,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: [],
    });
    render(<LaboratoryPage />);

    // 1. Cenário demo inalterado: botão de exportar planilha não deve estar presente
    expect(screen.queryByRole("button", { name: /Exportar Planilha \(\.xlsx\)/i })).toBeNull();

    // 2. Abre o editor no mapa e poda uma entrega
    const editBtn = screen.getByRole("button", { name: /Editar Romaneio no Mapa/i });
    fireEvent.click(editBtn);

    const removeBtn = screen.getByRole("button", { name: /Remover da Rota/i });
    fireEvent.click(removeBtn);

    const saveBtn = screen.getByRole("button", { name: /Salvar Romaneio Editado/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    // 3. Após a edição ser salva, o botão de exportar planilha torna-se visível. Salvar leva mais de 1 s com a
    // suíte inteira rodando: espera até 5 s em vez do limite padrão de 1 s (falhava por tempo; TASK-BG-063).
    const exportBtn = await screen.findByRole("button", { name: /Exportar Planilha \(\.xlsx\)/i }, { timeout: 5000 });
    expect(exportBtn).toBeDefined();

    // 4. Clicar no botão aciona downloadBinaryFile
    fireEvent.click(exportBtn);
    expect(downloadBinaryFileMock).toHaveBeenCalledWith(expect.stringMatching(/\.xlsx$/), expect.any(Uint8Array), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });

  it("permite criar romaneio do zero no mapa, valida nós navegáveis da malha viária OSM e substitui o cenário ativo (TASK-RF-082)", async () => {
    const storage = await import("./storage");
    const saveSpy = vi.spyOn(storage, "saveScenario");
    // Grafo mockado com nós viários próximos para validação
    const mockRoadGraph: RoadGraph = {
      coords: new Map<NodeId, { lat: number; lng: number }>([
        [1 as NodeId, { lat: -22.97, lng: -43.19 }],
        [2 as NodeId, { lat: -22.98, lng: -43.2 }],
      ]),
      adj: new Map(),
    };

    vi.mocked(loadRoadGraph).mockResolvedValue({ graph: mockRoadGraph });

    render(<LaboratoryPage />);

    // 1. Clica no botão "Criar Romaneio"
    const createBtn = screen.getByRole("button", { name: /Criar Romaneio/i });
    expect(createBtn).toBeDefined();
    fireEvent.click(createBtn);

    // 2. O card de criação do zero surge sobre o mapa
    expect(screen.getByText("Criação de Romaneio no Mapa")).toBeDefined();
    expect(screen.getByText(/Clique no mapa para adicionar pontos de entrega/i)).toBeDefined();

    // 3. Simula cliques no mapa para adicionar pontos
    const clicks = mapMethods.on.mock.calls.filter(([event]) => event === "click");
    const onMapClick = clicks.at(-1)?.[1] as (e: { latlng: { lat: number; lng: number } }) => void;
    expect(onMapClick).toBeDefined();

    act(() => onMapClick({ latlng: { lat: -22.9701, lng: -43.1901 } })); // Ponto 1 perto do nó 1
    act(() => onMapClick({ latlng: { lat: -22.9801, lng: -43.2001 } })); // Ponto 2 perto do nó 2

    // 4. Dois pontos adicionados
    expect(screen.getByText(/Ponto #2 de 2/i)).toBeDefined();

    // 5. Salva o romaneio criado
    const saveCreatedBtn = screen.getByRole("button", { name: /Salvar Romaneio Criado/i });
    await act(async () => {
      fireEvent.click(saveCreatedBtn);
    });

    const saved = saveSpy.mock.calls.at(-1)?.[0];
    expect(saved).toMatchObject({
      title: "Romaneio Criado no Mapa",
      importOrigin: "synthetic",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      importedOrder: ["del_1", "del_2"],
      deliveries: [
        {
          id: "del_1",
          pointId: "1",
          coordinate: { lat: -22.9701, lng: -43.1901 },
          roadProjection: { position: { lat: -22.9701, lng: -43.1901 } },
          estimatedAccessMeters: 0,
          notes: "Apto 10",
          importedSequence: 1,
          packages: [{ id: "pkg_created_1", trackingNumber: "BRCR0000001", sequence: 1, locationType: "HOME", originalIndex: 1 }],
        },
        { id: "del_2", pointId: "2", coordinate: { lat: -22.9801, lng: -43.2001 }, notes: "Apto 20", packages: [{ id: "pkg_created_2", trackingNumber: "BRCR0000002" }] },
      ],
    });
    expect(
      generateScenario({
        format: GENERATOR_CONFIG_FORMAT,
        coordinateFormat: "lat-lng",
        coordinateUnits: "degrees",
        distanceUnits: "meters",
        seed: 0,
        id: saved!.id,
        title: saved!.title,
        importedAt: saved!.importedAt,
        points: [
          { lat: -22.9701, lng: -43.1901 },
          { lat: -22.9801, lng: -43.2001 },
        ],
      }).artifact.scenario
    ).toEqual(saved);
    saveSpy.mockRestore();

    // 6. O criador fecha e o novo cenário é aplicado na bancada
    await waitFor(() => expect(screen.queryByText("Criação de Romaneio no Mapa")).toBeNull());
    expect(screen.getAllByText(/Romaneio Criado no Mapa/i).length).toBeGreaterThan(0);

    // 7. O botão de exportar planilha passa a estar disponível
    const exportBtn = await screen.findByRole("button", { name: /Exportar Planilha \(\.xlsx\)/i });
    expect(exportBtn).toBeDefined();

    fireEvent.click(exportBtn);
    expect(downloadBinaryFileMock).toHaveBeenCalledWith(expect.stringMatching(/\.xlsx$/), expect.any(Uint8Array), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });

  it("o laboratório inicia sem nenhum romaneio ou json embutido por padrão (TASK-RF-082)", () => {
    render(<LaboratoryPage />);

    // 1. Título e contadores indicam estado limpo
    expect(screen.getAllByText("Nenhum Romaneio Carregado").length).toBeGreaterThan(0);
    expect(screen.getByText(/0 entregas, 0 pacotes/i)).toBeDefined();
    expect(screen.getByText(/Nenhum romaneio ativo/i)).toBeDefined();

    // 2. O botão de editar romaneio fica desabilitado
    const editBtn = screen.getByRole("button", { name: /Editar Romaneio no Mapa/i });
    expect(editBtn).toBeDisabled();

    // 3. O botão de executar receitas fica desabilitado
    const runBtn = screen.getByRole("button", { name: /Executar Receitas Selecionadas/i });
    expect(runBtn).toBeDisabled();

    // 4. O botão de criar romaneio e o input de importação estão totalmente disponíveis
    const createBtn = screen.getByRole("button", { name: /Criar Romaneio/i });
    expect(createBtn).not.toBeDisabled();
    expect(screen.getByLabelText(/Importar Romaneio Bruto/i)).not.toBeDisabled();
  });

  it("ao clicar em 'Criar Romaneio', descarta imediatamente qualquer romaneio ou json ativo em uso (TASK-RF-082)", () => {
    // 1. Inicia com um romaneio existente carregado em sessão
    saveActiveLabSession({
      scenario: DEFAULT_DEMO_SCENARIO,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: [],
    });

    render(<LaboratoryPage />);

    // 2. Confirma que o romaneio anterior está ativo
    expect(screen.getAllByText("Romaneio Exemplo: Copacabana e Ipanema (15 entregas)").length).toBeGreaterThan(0);
    expect(screen.getByText(/15 entregas · 15 pacotes/i)).toBeDefined();

    // 3. Clica no botão "Criar Romaneio"
    const createBtn = screen.getByRole("button", { name: /Criar Romaneio/i });
    fireEvent.click(createBtn);

    // 4. O modal/card de criação é aberto
    expect(screen.getByText("Criação de Romaneio no Mapa")).toBeDefined();

    // 5. O romaneio anterior foi IMEDIATAMENTE removido: bancada limpa e sem dados anteriores
    expect(screen.queryByText("Romaneio Exemplo: Copacabana e Ipanema (15 entregas)")).toBeNull();
    expect(screen.getByText("Nenhum romaneio ativo")).toBeDefined();
    expect(screen.getByText("Criação de Romaneio · Marcando pontos no mapa")).toBeDefined();

    // 6. Se o usuário cancelar a criação, a bancada permanece no estado limpo (sem restaurar o anterior descartado)
    const cancelBtn = screen.getByRole("button", { name: /Cancelar/i });
    fireEvent.click(cancelBtn);

    expect(screen.queryByText("Criação de Romaneio no Mapa")).toBeNull();
    expect(screen.getAllByText("Nenhum Romaneio Carregado").length).toBeGreaterThan(0);
    expect(screen.getByText(/0 entregas, 0 pacotes/i)).toBeDefined();
    expect(screen.getByText("Nenhum romaneio ativo")).toBeDefined();
  });

  it("exibe no card de inspeção veicular a numeração ordinal correta das paradas da rota ativa (Parada #1 e #2) em vez do ID bruto de agrupamento (stop_7, stop_44)", () => {
    const mockScenario = {
      ...DEFAULT_DEMO_SCENARIO,
      deliveries: [
        {
          id: "del_7",
          pointId: "P7",
          coordinate: { lat: -22.98, lng: -43.2 },
          notes: "Rua Maria Quitéria, 74",
          packages: [{ id: "pkg_1" }, { id: "pkg_2" }],
          importedSequence: 7,
        },
        {
          id: "del_44",
          pointId: "P44",
          coordinate: { lat: -22.985, lng: -43.205 },
          notes: "Rua Visconde de Pirajá, 110",
          packages: [{ id: "pkg_3" }],
          importedSequence: 44,
        },
      ],
    };

    const stopA = {
      id: "stop_7",
      anchor: { position: { lat: -22.98, lng: -43.2 }, streetName: "Rua Maria Quitéria" },
      deliveryIds: ["del_7"],
      packageCount: 2,
      kind: "singleton" as const,
      importedSequence: 7,
    };

    const stopB = {
      id: "stop_44",
      anchor: { position: { lat: -22.985, lng: -43.205 }, streetName: "Rua Visconde de Pirajá" },
      deliveryIds: ["del_44"],
      packageCount: 1,
      kind: "singleton" as const,
      importedSequence: 44,
    };

    const mockAttempt: LabRunAttempt = {
      attemptId: "att_recipe_1",
      recipeId: "rec_1",
      recipeName: "Receita Teste",
      recipeVersion: "1.0",
      status: "completed",
      validity: "valid",
      routeSequence: ["stop_7", "stop_44"],
      stops: [stopB, stopA],
      legs: [
        {
          fromDeliveryId: null,
          toDeliveryId: "del_7",
          vehiclePathCoordinates: [{ lat: -22.98, lng: -43.2 }],
          vehicleDistanceMeters: 500,
          vehicleDurationSeconds: 60,
          walkDistanceMeters: 0,
          status: "connected",
          streetNames: ["Rua Maria Quitéria"],
        },
        {
          fromDeliveryId: "del_7",
          toDeliveryId: "del_44",
          vehiclePathCoordinates: [{ lat: -22.985, lng: -43.205 }],
          vehicleDistanceMeters: 800,
          vehicleDurationSeconds: 120,
          walkDistanceMeters: 0,
          status: "connected",
          streetNames: ["Rua Visconde de Pirajá"],
        },
      ],
      operationsUsed: 10,
      stepsUsed: 2,
      durationMs: 50,
    };

    mockLabRunnerOverride = {
      status: "completed",
      manifest: {
        runId: "run_test_ordinal",
        createdAt: new Date().toISOString(),
        scenarioFingerprint: "fingerprint_1",
        scenarioName: "Cenário Teste Ordinal",
        deliveryCount: 2,
        packageCount: 3,
        scenario: mockScenario,
        endpoints: { start: { kind: "externalCoordinate", externalCoordinate: { lat: -22.97, lng: -43.19 } }, end: { kind: "free" } },
        formula: PRESET_MODELED_TIME,
        attempts: [mockAttempt],
        winningAttemptId: "att_recipe_1",
      },
      completedAttempts: [mockAttempt],
    };

    render(<LaboratoryPage />);

    // Trecho #1/2: De Partida 🚗 para a 1ª parada
    // Deve exibir Parada #1 e NÃO Parada #7!
    expect(screen.getByText("Partida 🚗")).toBeDefined();
    expect(screen.getByText(/Parada #1 — Rua Maria Quitéria/i)).toBeDefined();
    expect(screen.queryByText(/Parada #7/i)).toBeNull();

    // Navega para o Trecho #2/2
    const nextBtn = screen.getByRole("button", { name: /próximo trecho/i });
    fireEvent.click(nextBtn);

    // No trecho #2/2: De Parada #1 para Parada #2 (e NÃO Parada #44)!
    expect(screen.getByText(/Parada #1 — Rua Maria Quitéria/i)).toBeDefined();
    expect(screen.getByText(/Parada #2 — Rua Visconde de Pirajá/i)).toBeDefined();
    expect(screen.queryByText(/Parada #44/i)).toBeNull();
  });

  it("salva observação sem invalidar ou reexecutar a tentativa e mantém exportações corrente e histórica separadas", async () => {
    const scenario = createIndividualScenario({
      id: "scenario-observed-page",
      title: "Cenário observado",
      deliveries: [
        { pointId: "a", coordinate: { lat: -22.98, lng: -43.2 } },
        { pointId: "b", coordinate: { lat: -22.979, lng: -43.199 } },
      ],
    });
    const eligibleLeg: RouteLeg = {
      fromDeliveryId: null,
      toDeliveryId: scenario.deliveries[0].id,
      vehiclePathCoordinates: [
        { lat: -22.981, lng: -43.201 },
        { lat: -22.98, lng: -43.2 },
      ],
      vehicleDistanceMeters: 160,
      vehicleDurationSeconds: 24,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: ["Rua de teste"],
      evidence: { source: "network", category: "network", providerId: "test-network", isNetworkProven: true, isCoincident: false },
    };
    const attempt = {
      attemptId: "attempt-observed-page",
      recipeId: "nearest-neighbor-road-v1",
      recipeName: "Vizinho Mais Próximo",
      recipeVersion: "1.0.0",
      status: "completed",
      validity: "valid",
      routeSequence: scenario.importedOrder,
      legs: [eligibleLeg],
      score: 100,
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 10,
    } as LabRunAttempt;
    const manifest = createLabRunManifest({
      runId: "run-observed-page",
      scenario,
      roadGraphFingerprint: "graph-observed-page",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      status: "completed",
      attempts: [attempt],
    });
    const startRun = vi.fn();
    const reevaluateRun = vi.fn();
    const initialFingerprint = computeScenarioFingerprint(scenario);

    mockLabRunnerOverride = { status: "completed", manifest, startRun, reevaluateRun, setManifest: vi.fn() };
    await saveLabRun(manifest);
    saveActiveLabSession({
      scenario,
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_MODELED_TIME,
      selectedRecipeIds: [],
      manifest: null,
    });
    render(<LaboratoryPage />);

    fireEvent.click(screen.getByRole("button", { name: /detalhes/i }));
    fireEvent.click(screen.getByRole("button", { name: /registrar tempo observado/i }));
    fireEvent.change(screen.getByLabelText(/duração observada \(segundos\)/i), { target: { value: "29.5" } });
    fireEvent.click(screen.getByLabelText(/confirmei que segui o caminho exibido/i));
    fireEvent.click(screen.getByRole("button", { name: /salvar tempo observado/i }));

    await waitFor(async () => {
      expect((await getScenario(scenario.id))?.observedTravelPaths?.[0].samples[0].durationSeconds).toBe(29.5);
    });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByText("29,5 s")).toBeNull();
    const currentScenario = await getScenario(scenario.id);
    expect(currentScenario).toBeDefined();
    expect(computeScenarioFingerprint(currentScenario!)).toBe(initialFingerprint);
    expect(manifest.scenario?.observedTravelPaths).toBeUndefined();
    expect(startRun).not.toHaveBeenCalled();
    expect(reevaluateRun).not.toHaveBeenCalled();
    expect(manifest.attempts[0]?.score).toBe(100);
    expect(screen.getByRole("region", { name: /calibração com tempos observados/i })).toBeDefined();
    expect(screen.getByText(/1 \/ 1 trechos com correspondência/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /Baixar Dossiê \(\.md\)/i }));
    const [, reportContent] = downloadFileMock.mock.calls.at(-1) as [string, string];
    expect(reportContent).toContain("Observações atuais da sessão");
    expect(reportContent).toContain("29,5 s");
    expect(manifest.scenario?.observedTravelPaths).toBeUndefined();

    const currentExport = importExperimentPackage(exportExperimentPackage(manifest, currentScenario!));
    const historicalExport = importExperimentPackage(exportExperimentPackage(manifest, manifest.scenario!));
    expect(currentExport.scenario.observedTravelPaths).toEqual(currentScenario?.observedTravelPaths);
    expect(historicalExport.scenario.observedTravelPaths).toBeUndefined();

    fireEvent.click(screen.getByText("Histórico"));
    const historyCard = await screen.findByTestId("history-card-run-observed-page");
    fireEvent.click(within(historyCard).getByTitle("Carregar para a bancada"));
    await waitFor(() => expect(screen.getByText(/1 \/ 1 trechos com correspondência/)).toBeDefined());
    expect(screen.queryByText("29,5 s")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Registrar tempo observado" }));
    await waitFor(() => expect(within(screen.getByRole("dialog")).getAllByText("29,5 s")).toHaveLength(2));
  }, 15000);

  it("measures draft delivery points sequentially when ruler is enabled and updates distance reactively", () => {
    render(<LaboratoryPage />);
    fireEvent.click(screen.getByRole("button", { name: /Criar Romaneio/i }));

    const addPointAt = (lat: number, lng: number) => {
      const clickCalls = vi.mocked(mapMethods.on).mock.calls.filter(([event]) => event === "click");
      const onMapClick = clickCalls.at(-1)?.[1] as ((event: { latlng: { lat: number; lng: number } }) => void) | undefined;
      expect(onMapClick).toBeDefined();
      act(() => onMapClick!({ latlng: { lat, lng } }));
    };

    addPointAt(-22.9701, -43.1901);
    addPointAt(-22.9801, -43.2001);

    // Ativa a régua: inicialmente aguarda seleção seletiva de pinos
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    expect(screen.getByText(/Clique em uma entrega para iniciar a medição/i)).toBeDefined();

    // Clica nos pinos para medir o trecho desejado
    const markers = getLatestCreationMarkers(2);
    act(() => {
      markers[0]?.fire("click", { originalEvent: {} });
      markers[1]?.fire("click", { originalEvent: {} });
    });

    const expectedDist = Math.round(haversine({ lat: -22.9701, lng: -43.1901 }, { lat: -22.9801, lng: -43.2001 }));
    expect(screen.getByText(new RegExp(`${expectedDist} m`, "i"))).toBeDefined();

    const rulerCallIndex = findLatestRulerPolylineCallIndex();
    expect(rulerCallIndex).toBeGreaterThanOrEqual(0);
    expect(vi.mocked(L.polyline).mock.calls[rulerCallIndex]?.[0]).toEqual([
      [-22.9701, -43.1901],
      [-22.9801, -43.2001],
    ]);

    // Desativa a régua para poder adicionar 3º ponto com o clique
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    addPointAt(-22.985, -43.205);

    // Reativa a régua e seleciona os 3 pontos
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    const updatedMarkers = getLatestCreationMarkers(3);
    act(() => {
      updatedMarkers[0]?.fire("click", { originalEvent: {} });
      updatedMarkers[1]?.fire("click", { originalEvent: {} });
      updatedMarkers[1]?.fire("click", { originalEvent: {} });
      updatedMarkers[2]?.fire("click", { originalEvent: {} });
    });

    const totalExpected = Math.round(haversine({ lat: -22.9701, lng: -43.1901 }, { lat: -22.9801, lng: -43.2001 }) + haversine({ lat: -22.9801, lng: -43.2001 }, { lat: -22.985, lng: -43.205 }));
    const formattedTotal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(totalExpected);
    expect(screen.getByText(new RegExp(`${formattedTotal} m`, "i"))).toBeDefined();
  });

  it("clears ruler on disable, clear, cancel, and handles empty points state", async () => {
    render(<LaboratoryPage />);
    fireEvent.click(screen.getByRole("button", { name: /Criar Romaneio/i }));

    const addPointAt = (lat: number, lng: number) => {
      const clickCalls = vi.mocked(mapMethods.on).mock.calls.filter(([event]) => event === "click");
      const onMapClick = clickCalls.at(-1)?.[1] as ((event: { latlng: { lat: number; lng: number } }) => void) | undefined;
      expect(onMapClick).toBeDefined();
      act(() => onMapClick!({ latlng: { lat, lng } }));
    };

    addPointAt(-22.9701, -43.1901);
    addPointAt(-22.9801, -43.2001);
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));

    // Desativa a régua
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    expect(screen.getByText("—")).toBeDefined();

    // Reativa a régua
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    expect(screen.queryByText("—")).toBeNull();

    // Limpar todos mantém toggle acessível e reseta a régua para o estado inicial
    fireEvent.click(screen.getByRole("button", { name: /Limpar todos/i }));
    expect(screen.getByRole("button", { name: /Medir trecho/i })).toBeEnabled();
    expect(screen.getByText("—")).toBeDefined();

    // Cancelar criação fecha o card
    fireEvent.click(screen.getByRole("button", { name: /Cancelar Criação/i }));
    expect(screen.queryByRole("status", { name: /Distância (da régua|em linha reta)/i })).toBeNull();
  });

  it("updates and displays ruler temporal breakdown reactively for delivery points", () => {
    render(<LaboratoryPage />);
    fireEvent.click(screen.getByRole("button", { name: /Criar Romaneio/i }));

    const addPointAt = (lat: number, lng: number) => {
      const clickCalls = vi.mocked(mapMethods.on).mock.calls.filter(([event]) => event === "click");
      const onMapClick = clickCalls.at(-1)?.[1] as ((event: { latlng: { lat: number; lng: number } }) => void) | undefined;
      expect(onMapClick).toBeDefined();
      act(() => onMapClick!({ latlng: { lat, lng } }));
    };

    // 1 ponto adicionado: com régua ativa, ainda não tem decomposição (precisa >= 2)
    addPointAt(-22.972, -43.192);
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    expect(screen.queryByRole("region", { name: /Decomposição Temporal & Vias/i })).toBeNull();

    // Desativa a régua para adicionar o 2º ponto
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    addPointAt(-22.975, -43.195);

    // Ativa régua e clica nos 2 pontos: forma trecho #1 → #2
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    let markers = getLatestCreationMarkers(2);
    act(() => {
      markers[0]?.fire("click", { originalEvent: {} });
      markers[1]?.fire("click", { originalEvent: {} });
    });
    expect(screen.getByRole("region", { name: /Decomposição Temporal & Vias/i })).toBeDefined();
    expect(screen.getByText(/#1 → #2/i)).toBeDefined();
    expect(screen.getByText(/Total a pé/i)).toBeDefined();
    expect(screen.getByText(/Total veículo \(\+30s\):/i)).toBeDefined();

    // Desativa a régua para adicionar o 3º ponto
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    addPointAt(-22.978, -43.198);

    // Reativa régua e clica nos 3 pontos: forma #1 → #2 e #2 → #3 (2 trechos acumulados)
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    markers = getLatestCreationMarkers(3);
    act(() => {
      markers[0]?.fire("click", { originalEvent: {} });
      markers[1]?.fire("click", { originalEvent: {} });
      markers[1]?.fire("click", { originalEvent: {} });
      markers[2]?.fire("click", { originalEvent: {} });
    });
    expect(screen.getAllByText(/2 trechos/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/#2 → #3/i)).toBeDefined();

    // Abre painel de calibração interativa e marca retorno à partida
    const calibToggleBtn = screen.getByRole("button", { name: /Calibração e hipóteses/i });
    fireEvent.click(calibToggleBtn);
    const calibRegion = screen.getByRole("region", { name: /Calibração Operacional/i });
    expect(calibRegion).toBeDefined();

    const returnCheckbox = within(calibRegion).getByRole("checkbox");
    fireEvent.click(returnCheckbox);
    expect(screen.getByText(/Retorno à partida/i)).toBeDefined();

    // Desativar régua remove a decomposição
    fireEvent.click(screen.getByRole("button", { name: /Medir trecho/i }));
    expect(screen.queryByRole("region", { name: /Decomposição Temporal & Vias/i })).toBeNull();
  });
});
