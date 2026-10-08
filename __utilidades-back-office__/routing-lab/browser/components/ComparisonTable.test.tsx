import { timeLegFixture } from "../../core/__fixtures__/timeLeg";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { ComparisonTable } from "./ComparisonTable";
import type { LabRunAttempt } from "../../core/manifest";
import type { FormulaDefinition } from "../../formulas/definition";
import { fixtureCandidate, fixtureContext, fixturePartialReference, fixtureReferenceAttempt } from "../__fixtures__/referenceAttempt";
import { PRESET_MODELED_TIME } from "../../formulas/presets";

describe("ComparisonTable component", () => {
  it("mostra caminhada em km/h, ancora editada e duracao com transporte de minutos", () => {
    const original = fixtureReferenceAttempt();
    const reference = {
      ...original,
      referenceProvenance: { ...original.referenceProvenance, hasEditedAnchors: true },
      metrics: { ...original.metrics!, totalModeledTimeSeconds: 3 * 3600 + 59 * 60 + 40 },
    };
    render(<ComparisonTable attempts={[reference]} formula={PRESET_MODELED_TIME} onSelectAttempt={vi.fn()} />);
    const panel = screen.getByRole("region", { name: "Referência humana avaliada" });
    expect(within(panel).getByText(/Velocidade a pé \(km\/h\): 5/)).toBeDefined();
    expect(within(panel).getByText(/âncoras ajustadas manualmente/)).toBeDefined();
    expect(within(panel).getByText("4h 0min")).toBeDefined();
    expect(within(panel).queryByText(/3h 60min/)).toBeNull();
  });

  it("mostra a referência avaliada como linha própria, base dos deltas e cards com valores avaliados", () => {
    const reference = fixtureReferenceAttempt();
    const candidate = fixtureCandidate(reference);
    const select = vi.fn();
    render(<ComparisonTable attempts={[candidate, reference]} formula={PRESET_MODELED_TIME} onSelectAttempt={select} />);

    const panel = screen.getByRole("region", { name: "Referência humana avaliada" });
    expect(within(panel).getByRole("heading", { name: "Minha rota" })).toBeDefined();
    expect(within(panel).getByText(/Avaliação geodésica/)).toBeDefined();
    expect(within(panel).getByText(/Velocidade a pé/)).toBeDefined();
    expect(within(panel).getByText(/Perfil exportado pelo app/)).toBeDefined();
    expect(within(panel).queryByText(/linha reta/)).toBeNull();
    fireEvent.click(within(panel).getByRole("button", { name: /Ver no mapa/ }));
    expect(select).toHaveBeenCalledWith(reference.attemptId);

    const rows = screen.getAllByRole("row");
    const referenceRow = rows.find((row) => within(row).queryByText(reference.recipeName))!;
    expect(within(referenceRow).getByText("Ref")).toBeDefined();
    expect(within(referenceRow).getByText("BASELINE")).toBeDefined();
    expect(within(referenceRow).getByText("Fora do ranking · referência avaliada")).toBeDefined();
    const candidateRow = rows.find((row) => within(row).queryByText(candidate.recipeName))!;
    expect(within(candidateRow).getByText("+20.0%")).toBeDefined();
    expect(screen.getByText(/Baseline de comparação:/).textContent).toContain(reference.recipeName);
  });

  it("referência parcial não gera delta e rodada sem malha fica identificada", () => {
    const partial = fixtureReferenceAttempt(fixturePartialReference, fixtureContext);
    const candidate = fixtureCandidate(fixtureReferenceAttempt());
    render(<ComparisonTable attempts={[candidate, partial]} formula={PRESET_MODELED_TIME} onSelectAttempt={vi.fn()} />);
    const candidateRow = screen.getAllByRole("row").find((row) => within(row).queryByText(candidate.recipeName))!;
    expect(within(candidateRow).queryByText(/%$/)).toBeNull();
    expect(within(screen.getByRole("region", { name: "Referência humana avaliada" })).getByText(/Roteiro parcial/)).toBeDefined();
    expect(screen.getByText(/Rodada sem malha viária/)).toBeDefined();
  });
  const mockFormula: FormulaDefinition = {
    id: "formula_test",
    revision: 1,
    name: "Fórmula Teste",
    description: "Fórmula de teste para ComparisonTable",
    unit: "points",
    terms: [],
  };

  const attemptBaseline: LabRunAttempt = {
    comparisonRole: "reference",
    executionMode: "individual",
    comparisonContext: {
      version: 1,
      runId: "run",
      protocolFingerprint: "same",
      formulaFingerprint: "formula",
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["del_1", "del_2", "del_3", "del_4", "del_5"],
    legs: [
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehiclePathCoordinates: [],
        vehicleDistanceMeters: 1,
        vehicleDurationSeconds: 1,
        walkDistanceMeters: 0,
        status: "connected",
        streetNames: [],
        evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
      },
    ],
    attemptId: "att_baseline",
    recipeId: "imported-order-individual",
    recipeName: "Ordem Original",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 1000,
    durationMs: 50,
    operationsUsed: 10,
    stepsUsed: 5,
    metrics: {
      vehicleDistanceMeters: 5000,
      vehicleTravelSeconds: 600,
      walkStreetMeters: 0,
      estimatedAccessMeters: 0,
      walkingSeconds: 0,
      serviceSeconds: 300,
      stopOverheadSeconds: 150,
      stopCount: 5,
      deliveryCount: 5,
      packageCount: 5,
      waitSeconds: 0,
      totalModeledTimeSeconds: 1050,
    },
  };

  const attemptNN: LabRunAttempt = {
    comparisonRole: "candidate",
    executionMode: "individual",
    comparisonContext: {
      version: 1,
      runId: "run",
      protocolFingerprint: "same",
      formulaFingerprint: "formula",
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["del_1", "del_2", "del_3", "del_4", "del_5"],
    legs: [
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehiclePathCoordinates: [],
        vehicleDistanceMeters: 1,
        vehicleDurationSeconds: 1,
        walkDistanceMeters: 0,
        status: "connected",
        streetNames: [],
        evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
      },
    ],
    attemptId: "att_nn",
    recipeId: "nearest-neighbor-road-v1",
    recipeName: "Vizinho Mais Próximo",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 800,
    durationMs: 30,
    operationsUsed: 25,
    stepsUsed: 5,
    metrics: {
      vehicleDistanceMeters: 4000,
      vehicleTravelSeconds: 480,
      walkStreetMeters: 0,
      estimatedAccessMeters: 0,
      walkingSeconds: 0,
      serviceSeconds: 300,
      stopOverheadSeconds: 150,
      stopCount: 5,
      deliveryCount: 5,
      packageCount: 5,
      waitSeconds: 0,
      totalModeledTimeSeconds: 930,
    },
  };

  const attemptTwoOpt: LabRunAttempt = {
    comparisonRole: "candidate",
    executionMode: "individual",
    comparisonContext: {
      version: 1,
      runId: "run",
      protocolFingerprint: "same",
      formulaFingerprint: "formula",
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["del_1", "del_2", "del_3", "del_4", "del_5"],
    legs: [
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehiclePathCoordinates: [],
        vehicleDistanceMeters: 1,
        vehicleDurationSeconds: 1,
        walkDistanceMeters: 0,
        status: "connected",
        streetNames: [],
        evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
      },
    ],
    attemptId: "att_two_opt",
    recipeId: "two-opt-directed-v1",
    recipeName: "2-Opt Refinado",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 750,
    durationMs: 80,
    operationsUsed: 100,
    stepsUsed: 10,
    metrics: {
      vehicleDistanceMeters: 3800,
      vehicleTravelSeconds: 450,
      walkStreetMeters: 0,
      estimatedAccessMeters: 0,
      walkingSeconds: 0,
      serviceSeconds: 300,
      stopOverheadSeconds: 150,
      stopCount: 5,
      deliveryCount: 5,
      packageCount: 5,
      waitSeconds: 0,
      totalModeledTimeSeconds: 900,
    },
  };

  const attemptGrouped: LabRunAttempt = {
    comparisonRole: "candidate",
    executionMode: "grouped",
    comparisonContext: {
      version: 1,
      runId: "run",
      protocolFingerprint: "same",
      formulaFingerprint: "formula",
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["stop_1", "stop_2"],
    legs: [
      {
        fromDeliveryId: "del_1",
        toDeliveryId: "del_2",
        vehiclePathCoordinates: [],
        vehicleDistanceMeters: 1,
        vehicleDurationSeconds: 1,
        walkDistanceMeters: 0,
        status: "connected",
        streetNames: [],
        evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
      },
    ],
    attemptId: "att_grouped",
    recipeId: "two-opt-stops-adapted-v1",
    recipeName: "2-Opt Agrupado",
    recipeVersion: "1.0.0",
    status: "completed",
    score: 650,
    durationMs: 60,
    operationsUsed: 80,
    stepsUsed: 5,
    stopMetrics: [
      {
        stopId: "stop_1",
        walkStreetMeters: 400,
        estimatedAccessMeters: 0,
        totalWalkMeters: 400,
        walkingSeconds: 240,
        serviceSeconds: 300,
        overheadSeconds: 60,
        totalStopSeconds: 600,
        deliveryCount: 5,
        packageCount: 5,
        deliveryUnitCount: 5,
        walkSegments: [
          {
            distanceMeters: 400,
            durationSeconds: 240,
            path: [],
            streetNames: [],
            isConnected: true,
            evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
          },
        ],
      },
    ],
    stops: [
      {
        id: "stop_1",
        anchor: { position: { lat: -23.55, lng: -46.63 } },
        deliveryIds: ["del_1", "del_2"],
        packageCount: 2,
        kind: "grouped",
      },
      {
        id: "stop_2",
        anchor: { position: { lat: -23.56, lng: -46.64 } },
        deliveryIds: ["del_3", "del_4", "del_5"],
        packageCount: 3,
        kind: "grouped",
      },
    ],
    metrics: {
      vehicleDistanceMeters: 2200,
      vehicleTravelSeconds: 280,
      walkStreetMeters: 450,
      estimatedAccessMeters: 0,
      walkingSeconds: 270,
      serviceSeconds: 300,
      stopOverheadSeconds: 60,
      stopCount: 2,
      deliveryCount: 5,
      packageCount: 5,
      waitSeconds: 0,
      totalModeledTimeSeconds: 910,
    },
  };

  it("modality winners and comparable deltas", () => {
    render(<ComparisonTable attempts={[attemptTwoOpt, attemptNN, attemptGrouped]} formula={mockFormula} onSelectAttempt={() => {}} />);
    expect(screen.getByText(/Individual Vence/)).toBeDefined();
    expect(screen.getByRole("button", { name: "Ranking operacional" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Ranking experimental" }));
    expect(screen.getByRole("button", { name: "Ranking experimental" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/Individual Vence/)).toBeDefined();
    expect(screen.getByText(/sem promoção automática/)).toBeDefined();
  });

  it("labels tied winners directly on their badges", () => {
    render(<ComparisonTable attempts={[attemptTwoOpt, { ...attemptTwoOpt, attemptId: "tie", recipeName: "Empatada" }]} formula={mockFormula} onSelectAttempt={() => {}} />);
    expect(screen.getAllByText("Empate #1")).toHaveLength(2);
  });

  it("renderiza mensagem amigável quando não há tentativas", () => {
    render(<ComparisonTable attempts={[]} formula={mockFormula} onSelectAttempt={() => {}} />);
    expect(screen.getByText(/Nenhuma tentativa executada nesta rodada/i)).toBeDefined();
  });

  it("identifica baseline padrão pela receita canônica imported-order-individual concluída", () => {
    render(<ComparisonTable attempts={[attemptNN, attemptBaseline]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // Header e linha exibem Ordem Original
    expect(screen.getAllByText("Ordem Original").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("BASELINE")).toBeDefined();

    // Delta da baseline é 0.0% e do NN é -20.0%
    expect(screen.getByText("0.0%")).toBeDefined();
    expect(screen.getByText("-20.0%")).toBeDefined();
  });

  it("baseline ausente não é substituída pela primeira tentativa", () => {
    render(<ComparisonTable attempts={[attemptNN, attemptTwoOpt]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // A baseline de comparação deve indicar explicitamente "Nenhum"
    const baselineIndicator = screen.getByText(/Baseline de comparação:/i);
    expect(baselineIndicator.parentElement?.textContent).toContain("Nenhum");

    // Nenhuma das tentativas concluídas deve ser arbitrariamente promovida a BASELINE
    expect(screen.queryByText("BASELINE")).toBeNull();

    // Como não há baseline, não calcula deltas percentuais arbitrários (exibe "—")
    const deltaCells = screen.getAllByText("—");
    expect(deltaCells.length).toBeGreaterThanOrEqual(2);
  });

  it("permite definir manualmente outra tentativa como baseline ao clicar em Definir Base", () => {
    render(<ComparisonTable attempts={[attemptNN, attemptTwoOpt]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // Procura a linha que contém "Vizinho Mais Próximo" e clica no botão "Definir Base" dela
    const rowNN = screen.getByText("Vizinho Mais Próximo").closest("tr")!;
    const btnNN = within(rowNN).getByRole("button", { name: /Definir Base/i });
    fireEvent.click(btnNN);

    // Agora Vizinho Mais Próximo vira a baseline
    expect(screen.getByText("BASELINE")).toBeDefined();
    expect(screen.getByText("0.0%")).toBeDefined();

    // 2-Opt agora tem delta calculado contra o NN: (750 - 800) / 800 = -6.25% -> -6.3%
    expect(screen.getByText("-6.3%")).toBeDefined();
  });

  it("renderiza cards analíticos no topo: Melhor Individual, Melhor Agrupada e Balanço Multimodal", () => {
    render(<ComparisonTable attempts={[attemptBaseline, attemptNN, attemptTwoOpt, attemptGrouped]} formula={mockFormula} onSelectAttempt={() => {}} scenarioDeliveryCount={5} />);

    // Card 1: Melhor Individual é 2-Opt Refinado (score 750 vs 800 do NN)
    expect(screen.getByText("Melhor Individual")).toBeDefined();
    expect(screen.getByText("#1 Individual")).toBeDefined();

    // Card 2: Melhor Agrupada é 2-Opt Agrupado (score 650)
    expect(screen.getByText("Melhor Agrupada")).toBeDefined();
    expect(screen.getByText("#1 Agrupada")).toBeDefined();

    // Card 3: Balanço Multimodal (Trade-off) com veredito
    expect(screen.getByText("Balanço Multimodal (Trade-off)")).toBeDefined();
    expect(screen.getByText(/Individual Vence/i)).toBeDefined();
    expect(screen.getByText(/Consolidação de Paradas:/i)).toBeDefined();
    expect(screen.getByText(/-3 paradas/i)).toBeDefined(); // de 5 para 2 paradas
  });

  it("filtra receitas por tabs de modalidades (Individuais, Agrupadas, Referências)", () => {
    render(<ComparisonTable attempts={[attemptBaseline, attemptNN, attemptTwoOpt, attemptGrouped]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // Clica na tab Agrupadas
    const tabGrouped = screen.getByRole("button", { name: /Agrupadas/i });
    fireEvent.click(tabGrouped);

    // Na tabela só deve constar a receita agrupada
    const tableBody = screen.getByRole("table");
    expect(within(tableBody).getByText("2-Opt Agrupado")).toBeDefined();
    expect(within(tableBody).queryByText("Vizinho Mais Próximo")).toBeNull();

    // Clica na tab Individuais
    const tabIndividual = screen.getByRole("button", { name: /Individuais/i });
    fireEvent.click(tabIndividual);

    expect(within(tableBody).getByText("2-Opt Refinado")).toBeDefined();
    expect(within(tableBody).getByText("Vizinho Mais Próximo")).toBeDefined();
    expect(within(tableBody).queryByText("2-Opt Agrupado")).toBeNull();

    // Clica na tab Referências
    const tabReference = screen.getByRole("button", { name: /Referências/i });
    fireEvent.click(tabReference);

    expect(within(tableBody).getByText("Ordem Original")).toBeDefined();
    expect(within(tableBody).queryByText("Vizinho Mais Próximo")).toBeNull();
  });

  it("ordena receitas do menor score para o maior score com badges de ranking", () => {
    render(<ComparisonTable attempts={[attemptNN, attemptTwoOpt]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // 2-Opt (score 750) deve vir antes de NN (score 800) e ter o badge 🏆 #1
    const rows = screen.getAllByRole("row");
    // row 0 é o thead, row 1 é o 1º colocado (2-Opt), row 2 é o 2º colocado (NN)
    expect(rows[1].textContent).toContain("2-Opt Refinado");
    expect(rows[1].textContent).toContain("🏆 #1");
    expect(rows[2].textContent).toContain("Vizinho Mais Próximo");
    expect(rows[2].textContent).toContain("#2");
  });

  it("garante que receitas de referência recebem badge Ref e não disputam troféu #1 com algoritmos", () => {
    // attemptBaseline tem score 1000, mas mesmo se tivesse menor score que attemptNN, não deve receber #1
    const baselineMelhorScore: LabRunAttempt = {
      ...attemptBaseline,
      score: 500, // score melhor que NN
    };

    render(<ComparisonTable attempts={[baselineMelhorScore, attemptNN]} formula={mockFormula} onSelectAttempt={() => {}} />);

    const table = screen.getByRole("table");
    const rowBaseline = within(table).getByText("Ordem Original").closest("tr")!;
    const rowNN = within(table).getByText("Vizinho Mais Próximo").closest("tr")!;

    // Baseline tem badge 'Ref' na primeira coluna (#), não #1
    expect(within(rowBaseline).getByText("Ref")).toBeDefined();
    expect(within(rowBaseline).queryByText("🏆 #1")).toBeNull();

    // Vizinho Mais Próximo é o algoritmo campeão e recebe 🏆 #1
    expect(within(rowNN).getByText("🏆 #1")).toBeDefined();
  });

  it("exibe colunas detalhadas de Dist. Total, Tempo Veículo e Tempo a Pé", () => {
    render(<ComparisonTable attempts={[attemptGrouped]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // Cabeçalhos devem existir
    expect(screen.getByText(/Dist\. Total/i)).toBeDefined();
    expect(screen.getByText("Tempo Veículo")).toBeDefined();
    expect(screen.getByText("Tempo a Pé")).toBeDefined();

    const table = screen.getByRole("table");
    const row = within(table).getByText("2-Opt Agrupado").closest("tr")!;
    // Dist total: 2200m veículo + 450m a pé = 2650m -> 2.65 km
    expect(within(row).getByText("2.65 km")).toBeDefined();
    // Dist veículo: 2200m -> 2.20 km
    expect(within(row).getByText("2.20 km")).toBeDefined();
    // Dist a pé: 450m
    expect(within(row).getByText("450 m")).toBeDefined();
    // Tempo veículo: 280s -> 4min 40s
    expect(within(row).getByText("4min 40s")).toBeDefined();
    // Tempo a pé: 270s -> 4min 30s
    expect(within(row).getByText("4min 30s")).toBeDefined();
  });

  it("exibe badge de motor ativo para Valhalla e Local", () => {
    const { rerender } = render(<ComparisonTable attempts={[attemptNN]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="valhalla" />);
    expect(screen.getByTestId("engine-badge-valhalla")).toBeDefined();
    expect(screen.getByText("Valhalla (Local)")).toBeDefined();

    rerender(<ComparisonTable attempts={[attemptNN]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="local" />);
    expect(screen.getByTestId("engine-badge-local")).toBeDefined();
    expect(screen.getByText("Local (A*)")).toBeDefined();
  });

  it("exibe badge proprio para o A* por tempo (TASK-SPIKE-006)", () => {
    render(<ComparisonTable attempts={[attemptNN]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="local-time" />);
    expect(screen.getByTestId("engine-badge-local-time")).toBeDefined();
    expect(screen.getByText("A* por tempo")).toBeDefined();
  });

  it("exibe badge de costing options do Valhalla com parâmetros ativos", () => {
    render(
      <ComparisonTable
        attempts={[attemptNN]}
        formula={mockFormula}
        onSelectAttempt={() => {}}
        routingEngine="valhalla"
        assumptions={{
          valhallaAdvanced: {
            auto: { top_speed: 40, traffic_signal_penalty: 25, maneuver_penalty: 8 },
          },
        }}
      />
    );
    const badge = screen.getByTestId("valhalla-costing-badge");
    expect(badge).toBeDefined();
    expect(badge.textContent).toContain("40 km/h");
    expect(badge.textContent).toContain("25s");
    expect(badge.textContent).toContain("8s");
  });

  it("abre o tempo do veiculo por tipo e avisa rodada sem semaforos (TASK-RF-091)", () => {
    const comTempo = { ...attemptNN, legs: [timeLegFixture(239, 2), timeLegFixture(239, 1)] };
    const { rerender } = render(<ComparisonTable attempts={[comTempo]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="local-time" />);

    const linha = screen.getByTestId("time-breakdown-att_nn");
    expect(linha.textContent).toContain("🚦 3");
    expect(linha.textContent).toContain("↰ 2");
    expect(linha.getAttribute("title")).toContain("Semáforos: 3 (45 s)");
    expect(screen.queryByTestId("no-signals-warning")).toBeNull();

    rerender(<ComparisonTable attempts={[{ ...attemptNN, legs: [timeLegFixture(0, 0)] }]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="local-time" />);
    expect(screen.getByTestId("no-signals-warning").textContent).toContain("sem semáforos");
  });
});
