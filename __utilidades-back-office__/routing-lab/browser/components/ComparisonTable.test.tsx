import { timeLegFixture } from "../../core/__fixtures__/timeLeg";
import { valhallaTimeLegFixture } from "../../core/__fixtures__/valhallaTraceAttributes";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { ComparisonTable } from "./ComparisonTable";
import type { LabRunAttempt } from "../../core/manifest";
import type { FormulaDefinition } from "../../formulas/definition";
import { fixtureCandidate, fixtureContext, fixturePartialReference, fixtureReferenceAttempt } from "../__fixtures__/referenceAttempt";
import { PRESET_MODELED_TIME } from "../../formulas/presets";

// Layout transposto (TASK-BG-067): receitas nas colunas, métricas nas linhas.
const headerIndex = (attemptId: string) => screen.getAllByRole("columnheader").findIndex((th) => th.getAttribute("data-testid") === `column-${attemptId}`);
const columnHead = (attemptId: string) => screen.getByTestId(`column-${attemptId}`);
const cellOf = (rowId: string, attemptId: string): HTMLElement => {
  const cells = Array.from(screen.getByTestId(`row-${rowId}`).children) as HTMLElement[];
  return cells[headerIndex(attemptId)]!;
};
const freeEndpoints = { start: { kind: "free" as const }, end: { kind: "free" as const } };
const makeLeg = (fromDeliveryId: string | null, toDeliveryId: string | null): NonNullable<LabRunAttempt["legs"]>[number] => ({
  fromDeliveryId,
  toDeliveryId,
  vehiclePathCoordinates: [],
  vehicleDistanceMeters: 1,
  vehicleDurationSeconds: 1,
  walkDistanceMeters: 0,
  status: "connected",
  streetNames: [],
  evidence: { source: "network", category: "network", providerId: "test", isNetworkProven: true, isCoincident: false },
});
const makeChain = (ids: readonly string[]) => ids.slice(1).map((id, index) => makeLeg(ids[index], id));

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

  it("mostra a referência avaliada como primeira coluna, base dos deltas e cards com valores avaliados", () => {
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

    // A referência fica sempre na primeira coluna, antes do candidato, e não disputa ranking.
    expect(headerIndex(reference.attemptId)).toBe(1);
    expect(headerIndex(candidate.attemptId)).toBeGreaterThan(1);
    const referenceHead = columnHead(reference.attemptId);
    expect(within(referenceHead).getByText("Ref")).toBeDefined();
    expect(within(referenceHead).getByText("BASELINE")).toBeDefined();
    expect(within(referenceHead).getByText("Fora do ranking · referência avaliada")).toBeDefined();
    expect(cellOf("delta", reference.attemptId).textContent).toBe("base");
    expect(cellOf("delta", candidate.attemptId).textContent).toContain("+20.0%");
    expect(screen.getByText(/Baseline de comparação:/).textContent).toContain(reference.recipeName);
  });
  it("referência parcial não gera delta e rodada sem malha fica identificada", () => {
    const partial = fixtureReferenceAttempt(fixturePartialReference, fixtureContext);
    const candidate = fixtureCandidate(fixtureReferenceAttempt());
    render(<ComparisonTable attempts={[candidate, partial]} formula={PRESET_MODELED_TIME} onSelectAttempt={vi.fn()} />);
    expect(cellOf("delta", candidate.attemptId).textContent).toBe("—");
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
      endpoints: freeEndpoints,
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["del_1", "del_2", "del_3", "del_4", "del_5"],
    legs: makeChain(["del_1", "del_2", "del_3", "del_4", "del_5"]),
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
      endpoints: freeEndpoints,
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["del_1", "del_2", "del_3", "del_4", "del_5"],
    legs: makeChain(["del_1", "del_2", "del_3", "del_4", "del_5"]),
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
      endpoints: freeEndpoints,
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["del_1", "del_2", "del_3", "del_4", "del_5"],
    legs: makeChain(["del_1", "del_2", "del_3", "del_4", "del_5"]),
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
      endpoints: freeEndpoints,
      deliveries: ["del_1", "del_2", "del_3", "del_4", "del_5"].map((id) => ({ id, packageIds: [id + "_pkg"] })),
    },
    routeSequence: ["stop_1", "stop_2"],
    legs: [makeLeg("del_1", "del_3")],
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

    // O indicador de baseline nomeia a Ordem Original; a coluna dela leva o selo BASELINE
    expect(screen.getAllByText("Ordem Original").length).toBeGreaterThanOrEqual(1);
    expect(within(columnHead("att_baseline")).getByText("BASELINE")).toBeDefined();

    // A baseline é a base dos deltas; o NN fica -20.0% contra ela
    expect(cellOf("delta", "att_baseline").textContent).toBe("base");
    expect(cellOf("delta", "att_nn").textContent).toContain("-20.0%");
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

    // Botão "Definir base" na linha Ações, na coluna do Vizinho Mais Próximo
    fireEvent.click(within(cellOf("actions", "att_nn")).getByRole("button", { name: /Definir base/i }));

    // Agora Vizinho Mais Próximo vira a baseline
    expect(within(columnHead("att_nn")).getByText("BASELINE")).toBeDefined();
    expect(cellOf("delta", "att_nn").textContent).toBe("base");

    // 2-Opt agora tem delta calculado contra o NN: (750 - 800) / 800 = -6.25% -> -6.3%
    expect(cellOf("delta", "att_two_opt").textContent).toContain("-6.3%");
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

    // Tab Agrupadas: só a coluna da receita agrupada
    fireEvent.click(screen.getByRole("button", { name: /Agrupadas/i }));
    expect(screen.queryByTestId("column-att_grouped")).not.toBeNull();
    expect(screen.queryByTestId("column-att_nn")).toBeNull();

    // Tab Individuais
    fireEvent.click(screen.getByRole("button", { name: /Individuais/i }));
    expect(screen.queryByTestId("column-att_two_opt")).not.toBeNull();
    expect(screen.queryByTestId("column-att_nn")).not.toBeNull();
    expect(screen.queryByTestId("column-att_grouped")).toBeNull();

    // Tab Referências
    fireEvent.click(screen.getByRole("button", { name: /Referências/i }));
    expect(screen.queryByTestId("column-att_baseline")).not.toBeNull();
    expect(screen.queryByTestId("column-att_nn")).toBeNull();
  });
  it("ordena as colunas pelo ranking com o 1º colocado destacado", () => {
    render(<ComparisonTable attempts={[attemptNN, attemptTwoOpt]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // 2-Opt (melhor) vem antes do NN e recebe o selo de 1º colocado
    expect(headerIndex("att_two_opt")).toBeLessThan(headerIndex("att_nn"));
    expect(within(columnHead("att_two_opt")).getByText("1º colocado")).toBeDefined();
    expect(within(columnHead("att_nn")).getByText("2º")).toBeDefined();
  });
  it("garante que receitas de referência recebem badge Ref e não disputam troféu #1 com algoritmos", () => {
    // attemptBaseline tem score 1000, mas mesmo se tivesse menor score que attemptNN, não deve receber #1
    const baselineMelhorScore: LabRunAttempt = {
      ...attemptBaseline,
      score: 500, // score melhor que NN
    };

    render(<ComparisonTable attempts={[baselineMelhorScore, attemptNN]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // Referência na primeira coluna com selo Ref, sem o 1º colocado
    expect(headerIndex("att_baseline")).toBe(1);
    expect(within(columnHead("att_baseline")).getByText("Ref")).toBeDefined();
    expect(within(columnHead("att_baseline")).queryByText("1º colocado")).toBeNull();

    // Vizinho Mais Próximo é o algoritmo campeão
    expect(within(columnHead("att_nn")).getByText("1º colocado")).toBeDefined();
  });
  it("exibe distância total, do veículo e a pé, e os tempos separados em linhas", () => {
    render(<ComparisonTable attempts={[attemptGrouped]} formula={mockFormula} onSelectAttempt={() => {}} />);

    // Dist total: 2200m veículo + 450m a pé = 2650m -> 2.65 km
    expect(cellOf("distance-total", "att_grouped").textContent).toContain("2.65 km");
    expect(cellOf("distance-vehicle", "att_grouped").textContent).toContain("2.20 km");
    expect(cellOf("distance-walk", "att_grouped").textContent).toContain("450 m");
    // Tempo veículo: 280s -> 4min 40s; tempo a pé: 270s -> 4min 30s
    expect(cellOf("time-vehicle", "att_grouped").textContent).toContain("4min 40s");
    expect(cellOf("time-walk", "att_grouped").textContent).toContain("4min 30s");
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
    // Semáforo fora do selo: sem efeito no Valhalla 3.9 (TASK-BG-063); manobra só na escolha do caminho.
    expect(badge.textContent).not.toContain("semáforo");
    expect(badge.textContent).toContain("manobra 8s (escolha do caminho, fora do tempo)");
  });

  it("abre o tempo do veiculo por tipo e avisa rodada sem semaforos (TASK-RF-091)", () => {
    const comTempo = { ...attemptNN, legs: [timeLegFixture(239, 2), timeLegFixture(239, 1)] };
    const { rerender } = render(<ComparisonTable attempts={[comTempo]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="local-time" />);

    // Parcelas do A* por tempo em linhas próprias (TASK-BG-067)
    expect(cellOf("time-signals", "att_nn").textContent).toContain("3 (45 s)");
    // Direita e esquerda separadas (TASK-BG-073): 1 direita 2 s e 1 esquerda 7 s por trecho, 2 trechos.
    expect(cellOf("time-right-turns", "att_nn").textContent).toContain("2 (4 s)");
    expect(cellOf("time-left-turns", "att_nn").textContent).toContain("2 (15 s)");
    expect(screen.getByTestId("row-time-uturns")).toBeDefined();
    expect(screen.queryByTestId("no-signals-warning")).toBeNull();

    rerender(<ComparisonTable attempts={[{ ...attemptNN, legs: [timeLegFixture(0, 0)] }]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="local-time" />);
    expect(screen.getByTestId("no-signals-warning").textContent).toContain("sem semáforos");
  });

  it("mostra motor e fórmula no cabeçalho do card mesmo fora do Valhalla (TASK-BG-067)", () => {
    render(<ComparisonTable attempts={[attemptNN]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="local-time" />);
    expect(screen.getByTestId("engine-badge-local-time").textContent).toContain("A* por tempo");
    const formulaBadge = screen.getByTestId("formula-badge");
    expect(formulaBadge.textContent).toContain(mockFormula.name);
    expect(formulaBadge.textContent).toContain(mockFormula.unit);
    expect(screen.queryByTestId("valhalla-costing-badge")).toBeNull();
  });

  it("o motor do cabeçalho vem da evidência da rodada, não da seleção atual da tela", () => {
    const comTempo = { ...attemptNN, legs: [timeLegFixture(239, 2)] };
    render(<ComparisonTable attempts={[comTempo]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="local" />);
    expect(screen.getByTestId("engine-badge-local-time").textContent).toContain("A* por tempo");
    expect(screen.queryByTestId("engine-badge-local")).toBeNull();
  });

  it("rodada Valhalla mostra conversoes e semaforos sem tempo (TASK-BG-063)", () => {
    render(<ComparisonTable attempts={[{ ...attemptNN, legs: [valhallaTimeLegFixture()] }]} formula={mockFormula} onSelectAttempt={() => {}} routingEngine="valhalla" />);
    expect(cellOf("time-signals", "att_nn").textContent).toContain("1 (não somam tempo no Valhalla)");
    expect(cellOf("time-right-turns", "att_nn").textContent).toContain("2 (11 s)");
    expect(cellOf("time-left-turns", "att_nn").textContent).toContain("1 (2 s)");
    // Soma das parcelas do /route: 90 s no trecho real (89,5 s), ao lado do tempo do veículo da matriz.
    expect(cellOf("time-parcels-sum", "att_nn").textContent).toContain("90 s");
    expect(screen.getByTestId("row-time-parcels-sum").textContent).toContain("arredonda cada trecho");
  });

  it("exibe a versao da receita no cabecalho da coluna (TASK-BG-074)", () => {
    render(<ComparisonTable attempts={[attemptTwoOpt, attemptNN]} formula={mockFormula} onSelectAttempt={() => {}} />);
    expect(within(columnHead("att_two_opt")).getByText("v1.0.0")).toBeDefined();
    expect(within(columnHead("att_nn")).getByText("v1.0.0")).toBeDefined();
  });

  it("exibe a versao nos cards de destaque de melhor receita (TASK-BG-074)", () => {
    render(<ComparisonTable attempts={[attemptTwoOpt, attemptGrouped]} formula={mockFormula} onSelectAttempt={() => {}} />);
    expect(screen.getByText("Melhor Individual").parentElement?.parentElement?.textContent).toContain("(v1.0.0)");
    expect(screen.getByText("Melhor Agrupada").parentElement?.parentElement?.textContent).toContain("(v1.0.0)");
  });

  it("falha da tentativa abre popup e copia o erro (TASK-BG-093)", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const error = 'Sem caminho na malha para o veículo (Local A*, malha OSM de 723 nós).\n- Parada de "Clube, S/n" (-22.970000, -43.210000): não há caminho da partida até ela dentro da malha.';
    const failed: LabRunAttempt = { ...attemptNN, attemptId: "att_fail", recipeName: "Receita Com Falha", status: "failed", validity: "invalid", error };

    render(<ComparisonTable attempts={[attemptNN, failed]} formula={mockFormula} onSelectAttempt={() => {}} />);

    const head = columnHead("att_fail");
    expect(within(head).getByText("Falhou")).toBeDefined();
    // Só a tentativa com falha tem o botão.
    expect(within(columnHead(attemptNN.attemptId)).queryByRole("button", { name: /Ver erro/ })).toBeNull();
    fireEvent.click(within(head).getByRole("button", { name: /Ver erro/ }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/Receita Com Falha/)).toBeDefined();
    expect(dialog.textContent).toContain("não há caminho da partida até ela dentro da malha");
    fireEvent.click(within(dialog).getByRole("button", { name: /Copiar erro/ }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(error));
    expect(await within(dialog).findByText("Copiado!")).toBeDefined();
  });
});
