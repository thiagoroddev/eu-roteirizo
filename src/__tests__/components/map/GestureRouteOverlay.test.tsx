import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { GestureRouteOverlay } from "../../../components/map/GestureRouteOverlay";
import type { DeliveryPoint, RouteStop, LatLng } from "../../../types/routing";
import type { RoadGraph } from "../../../utils/routing/graph";
import { UI_LABELS } from "../../../constants/uiLabels";

const p1: DeliveryPoint = { id: "p1", lat: 0.0001, lng: 0.0005, address: "P1", packageCount: 1, packages: [] };
const p2: DeliveryPoint = { id: "p2", lat: 0.0002, lng: 0.0005, address: "P2", packageCount: 1, packages: [] };
const points = [p1, p2];
const stops: RouteStop[] = [];

const graph: RoadGraph = {
  coords: new Map([
    ["A", { lat: 0, lng: 0 }],
    ["B", { lat: 0, lng: 0.001 }],
    ["C", { lat: 0, lng: 0.002 }],
    ["D", { lat: 0.001, lng: 0.001 }],
  ]),
  adj: new Map([
    ["A", [{ to: "B", weight: 111, wayName: "Rua Principal", wayId: 1 }]],
    ["B", [{ to: "C", weight: 111, wayName: "Rua Principal", wayId: 1 }]],
    ["C", []],
    ["D", [{ to: "B", weight: 111, wayName: "Rua Transversal", wayId: 2 }]],
  ]),
};

const mockMap = {
  latLngToContainerPoint: vi.fn((ll: LatLng) => ({
    x: ll.lng * 100000 + 100,
    y: ll.lat * 100000 + 200,
  })),
  containerPointToLatLng: vi.fn((pt: { x: number; y: number }) => ({
    lat: (pt.y - 200) / 100000,
    lng: (pt.x - 100) / 100000,
  })),
  getZoom: vi.fn(() => 16),
  getSize: vi.fn(() => ({ x: 800, y: 600 })),
  on: vi.fn(),
  off: vi.fn(),
  dragging: {
    enable: vi.fn(),
    disable: vi.fn(),
  },
  touchZoom: {
    enable: vi.fn(),
    disable: vi.fn(),
  },
} as unknown as L.Map;

beforeEach(() => {
  vi.clearAllMocks();
  // Mock HTMLCanvasElement getContext
  HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    setLineDash: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    measureText: vi.fn().mockReturnValue({ width: 40 }),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
  }) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

describe("GestureRouteOverlay", () => {
  it("GestureRouteOverlay alterna entre submodos Laço e Trilho e arbitragem de ponteiros permite desenho com 1 dedo e pan com 2 dedos", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} />);

    // Botões dos submodos presentes
    const lassoBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.SUBMODE_LASSO);
    const railBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.SUBMODE_RAIL);
    expect(lassoBtn).toBeInTheDocument();
    expect(railBtn).toBeInTheDocument();

    // Alterna para Trilho
    fireEvent.click(railBtn);
    expect(railBtn).toHaveAttribute("data-state", "active");

    // Alterna de volta para Laço
    fireEvent.click(lassoBtn);
    expect(lassoBtn).toHaveAttribute("data-state", "active");

    // Canvas presente e escuta eventos de ponteiro
    const canvas = screen.getByTestId("gesture-canvas");
    expect(canvas).toBeInTheDocument();

    // Simula 2 ponteiros (gesto de pinça/pan com 2 dedos)
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 200, clientY: 200 });

    // Com 2 dedos, o canvas não captura traço e libera Leaflet
    expect(mockMap.dragging.enable).toHaveBeenCalled();
  });

  it("submodo Laço agrupa pontos livres cercados gerando LassoGroup com polígono e centroide", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} />);

    const canvas = screen.getByTestId("gesture-canvas");

    // Desenha um polígono retangular cercando p1 (150, 210) e p2 (150, 220)
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 130, clientY: 190 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 190 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 240 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 130, clientY: 240 });
    // Fecha próximo ao início (<40px)
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 135, clientY: 195 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 135, clientY: 195 });

    // Grupo criado com pontos p1 e p2
    expect(screen.getByText(/Grupo 1/i)).toBeInTheDocument();
  });

  it("submodo Trilho manipula cursor guiado no grafo viário exibindo feedback de bloqueio e capturando grupos", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} startPoint={{ lat: 0, lng: 0 }} onApplyStops={onApply} onClose={onClose} />);

    // Muda para trilho
    const railBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.SUBMODE_RAIL);
    fireEvent.click(railBtn);

    const canvas = screen.getByTestId("gesture-canvas");

    // Inicia toque próximo ao nó A (100, 200) na aresta A -> B
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 200 });

    // Puxa ao norte de B em direção a D (x = 200, y = 280), onde só existe D -> B (contramão!)
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 200, clientY: 280 });

    // Aviso de contramão exibido
    expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.BLOCKED_WRONG_WAY)).toBeInTheDocument();
  });

  it("botão Aplicar consolida grupos capturados no routeBuilderReducer e encerra o modo de gestos", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} />);

    // Clica em aplicar
    const applyBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.APPLY);
    fireEvent.click(applyBtn);

    expect(onApply).toHaveBeenCalledTimes(1);

    // Clica em fechar
    const closeBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.EXIT_MODE);
    fireEvent.click(closeBtn);

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("GestureRouteOverlay · gesture mode isolation", () => {
  it("disables manual pin taps and creates neutral chromatic groups", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} />);

    const canvas = screen.getByTestId("gesture-canvas");
    expect(canvas).toBeInTheDocument();

    // Circula p1 e p2
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 130, clientY: 190 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 190 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 240 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 130, clientY: 240 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 135, clientY: 195 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 135, clientY: 195 });

    // Grupo cromático criado sem número ordinal prematuro
    expect(screen.getByText(/Grupo 1/i)).toBeInTheDocument();
  });
});

describe("GestureRouteOverlay · checkpoint continuity", () => {
  it("initializes rail cursor at last checkpoint and sequences stops", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    // Rota com parada existente P1 ancorada no nó A (lat 0, lng 0)
    const existingStops: RouteStop[] = [
      {
        id: "stop_p0",
        order: 1,
        vehicleStop: { lat: 0, lng: 0 },
        pointIds: ["p0"],
        radiusMeters: 30,
        reversed: false,
        vehicleStopIsDefault: true,
      },
    ];

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={existingStops} onApplyStops={onApply} onClose={onClose} />);

    // Entra em modo trilho
    const railBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.SUBMODE_RAIL);
    fireEvent.click(railBtn);

    const canvas = screen.getByTestId("gesture-canvas");

    // Avança o trilho puxando ao longo da aresta A -> B (lng 0 -> 0.001)
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 150, clientY: 200 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 150, clientY: 200 });

    // Clica em aplicar
    const applyBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.APPLY);
    fireEvent.click(applyBtn);

    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("numera paradas capturadas em continuidade às já salvas (ex: P15 em diante)", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const fillTextMock = vi.fn();

    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      setLineDash: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      fillText: fillTextMock,
      strokeText: vi.fn(),
      measureText: vi.fn().mockReturnValue({ width: 30 }),
      roundRect: vi.fn(),
      rect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    // Roteiro já possui 14 paradas salvas (a última parada está ancorada no nó A)
    const existingStops: RouteStop[] = Array.from({ length: 14 }, (_, i) => ({
      id: `stop_${i + 1}`,
      order: i + 1,
      pointIds: [`existing_${i + 1}`],
      vehicleStop: { lat: 0, lng: 0 },
      radiusMeters: 30,
    }));

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={existingStops} onApplyStops={onApply} onClose={onClose} subMode="rail" />);

    const canvas = screen.getByTestId("gesture-canvas");

    // Avança o trilho puxando ao longo da aresta A -> B (lng 0 -> 0.001) capturando ponto
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 150, clientY: 200 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 150, clientY: 200 });

    // Aplica paradas
    const applyBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.APPLY);
    fireEvent.click(applyBtn);

    expect(onApply).toHaveBeenCalledTimes(1);
    const captured = onApply.mock.calls[0][0];
    expect(captured.length).toBeGreaterThan(0);
    // Primeira parada nova recebe order 15 em continuidade às 14 salvas
    expect(captured[0].order).toBe(15);
  });
});

describe("GestureRouteOverlay · navegação de câmera e ferramentas", () => {
  it("alterna para ferramenta Navegar e Selecionar liberando o Leaflet e pointerEvents", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const onSubModeChange = vi.fn();

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} onSubModeChange={onSubModeChange} />);

    const panBtn = screen.getByLabelText(UI_LABELS.GESTURE_ROUTING.SUBMODE_PAN);
    expect(panBtn).toBeInTheDocument();

    // Ativa o submodo pan (Mãozinha)
    fireEvent.click(panBtn);
    expect(panBtn).toHaveAttribute("data-state", "active");
    expect(onSubModeChange).toHaveBeenCalledWith("pan");

    // Canvas fica transparente para eventos (pointer-events-none)
    const canvas = screen.getByTestId("gesture-canvas");
    expect(canvas).toHaveClass("pointer-events-none");

    // Leaflet tem movimentação e zoom habilitados
    expect(mockMap.dragging.enable).toHaveBeenCalled();
    expect(mockMap.touchZoom.enable).toHaveBeenCalled();
  });

  it("congela a câmera do Leaflet nos modos laço e trilho", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} subMode="pan" />);

    // No modo pan, dragging está habilitado
    expect(mockMap.dragging.enable).toHaveBeenCalled();

    // Alterna para laço
    rerender(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} subMode="lasso" />);

    // No modo laço, dragging é desabilitado para traçado estável
    expect(mockMap.dragging.disable).toHaveBeenCalled();
    const canvas = screen.getByTestId("gesture-canvas");
    expect(canvas).toHaveClass("pointer-events-auto");

    // Alterna para trilho
    rerender(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} subMode="rail" />);

    expect(mockMap.dragging.disable).toHaveBeenCalled();
    expect(canvas).toHaveClass("pointer-events-auto");
  });
});

describe("GestureRouteOverlay · badges com ícones", () => {
  it("renderiza badge com contagem de endereços e pacotes no Canvas", async () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    const multiPkgPoints: DeliveryPoint[] = [
      { id: "p1", lat: 0.0001, lng: 0.0005, address: "P1", packageCount: 3, packages: [] },
      { id: "p2", lat: 0.0002, lng: 0.0005, address: "P2", packageCount: 2, packages: [] },
    ];

    const fillTextMock = vi.fn();
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      setLineDash: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      fillText: fillTextMock,
      strokeText: vi.fn(),
      measureText: vi.fn().mockReturnValue({ width: 30 }),
      roundRect: vi.fn(),
      rect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={multiPkgPoints} stops={stops} onApplyStops={onApply} onClose={onClose} subMode="lasso" />);

    const canvas = screen.getByTestId("gesture-canvas");

    // Circula p1 e p2
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 130, clientY: 190 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 190 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 240 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 130, clientY: 240 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 135, clientY: 195 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 135, clientY: 195 });

    // Verifica que o badge inferior exibe endereços e pacotes
    expect(await screen.findByText(/Grupo 1: 📍 2 • 📦 5/i)).toBeInTheDocument();

    // Verifica que no Canvas 2D fillText desenhou com os ícones 📍 2 e 📦 5
    await vi.waitFor(() => {
      const calls = fillTextMock.mock.calls.map((c) => c[0]);
      expect(calls).toContain("📍 2");
      expect(calls).toContain("📦 5");
    });
  });

  it("não renderiza badges de paradas P1 no Canvas em modo pan (não concorre com Leaflet)", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const fillTextMock = vi.fn();

    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      setLineDash: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      fillText: fillTextMock,
      strokeText: vi.fn(),
      measureText: vi.fn().mockReturnValue({ width: 30 }),
      roundRect: vi.fn(),
      rect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} subMode="pan" />);

    // No modo pan, nenhum texto no formato P1, P2 ou badges de laço (📍/📦) deve ser desenhado no canvas
    const drawnTexts = fillTextMock.mock.calls.map((c) => String(c[0]));
    const hasPBadge = drawnTexts.some((t) => /^P\d+$/.test(t));
    expect(hasPBadge).toBe(false);
    const hasLassoBadge = drawnTexts.some((t) => t.includes("📍") || t.includes("📦"));
    expect(hasLassoBadge).toBe(false);
  });

  it("restaura trilho inicial a partir de initialRailPath", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const initialRailPath = [{ from: "A", to: "B", wayName: "Rua Principal", distanceMeters: 111 }];

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} initialRailPath={initialRailPath} onApplyStops={onApply} onClose={onClose} subMode="rail" />);

    // O botão Aplicar deve estar habilitado porque há trilho inicial
    const applyBtn = screen.getByRole("button", { name: UI_LABELS.GESTURE_ROUTING.APPLY });
    expect(applyBtn).toBeInTheDocument();
    expect(applyBtn).not.toBeDisabled();
  });

  it("desenha âncoras fictícias na via no Canvas para endereços livres no modo trilho", async () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const arcMock = vi.fn();

    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: arcMock,
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      setLineDash: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: vi.fn().mockReturnValue({ width: 30 }),
      roundRect: vi.fn(),
      rect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} subMode="rail" />);

    // No modo trilho, arcMock é chamado com raio 4 para as âncoras fictícias dos pontos livres
    await vi.waitFor(() => {
      const arcRadii = arcMock.mock.calls.map((c) => c[2]);
      expect(arcRadii).toContain(4);
    });
  });

  it("posiciona o badge de instrução contextual abaixo do MapModeToggle com top-16", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onClose={onClose} subMode="lasso" />);

    const instructionEl = screen.getByText(UI_LABELS.GESTURE_ROUTING.INSTRUCTION_LASSO);
    expect(instructionEl).toBeInTheDocument();
    expect(instructionEl).toHaveClass("top-16");
    expect(instructionEl).not.toHaveClass("top-4");
  });
});

describe("GestureRouteOverlay · ancoragem no ponto de partida", () => {
  it("orienta e define ponto de partida no primeiro toque quando startPoint for nulo", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const onSetStartPoint = vi.fn();

    render(
      <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[]} startPoint={null} onSetStartPoint={onSetStartPoint} onApplyStops={onApply} onClose={onClose} subMode="rail" />
    );

    // Banner orienta o operador a definir o ponto de partida
    expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.INSTRUCTION_SET_START)).toBeInTheDocument();

    const canvas = screen.getByTestId("gesture-canvas");

    // Primeiro toque no mapa
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 150, clientY: 250 });

    // Dispara callback de definição de ponto de partida com as coordenadas tocadas
    expect(onSetStartPoint).toHaveBeenCalledTimes(1);
    const coord = onSetStartPoint.mock.calls[0]![0];
    expect(coord).toHaveProperty("lat");
    expect(coord).toHaveProperty("lng");

    // Banner continua instruindo e nenhum trilho ou aviso de via foi ativado
    expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.INSTRUCTION_SET_START)).toBeInTheDocument();
    expect(screen.queryByText(UI_LABELS.GESTURE_ROUTING.BLOCKED_WRONG_WAY)).not.toBeInTheDocument();
  });

  it("inicia o trilho verde exclusivamente a partir de toque sobre o ponto de partida", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const startPoint: LatLng = { lat: 0, lng: 0 }; // tela: (100, 200)

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[]} startPoint={startPoint} onApplyStops={onApply} onClose={onClose} subMode="rail" />);

    // Banner orienta a tocar no carro azul
    expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.INSTRUCTION_START_TAP)).toBeInTheDocument();

    const canvas = screen.getByTestId("gesture-canvas");

    // 1. Toque distante do ponto de partida (ex: 300, 400 - distante > 40px)
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 300, clientY: 400 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 200, clientY: 280 });

    // Trilho NÃO deve iniciar e instrução permanece pedindo para tocar na partida
    expect(screen.queryByText(UI_LABELS.GESTURE_ROUTING.BLOCKED_WRONG_WAY)).not.toBeInTheDocument();
    expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.INSTRUCTION_START_TAP)).toBeInTheDocument();

    fireEvent.pointerUp(canvas, { pointerId: 1 });

    // 2. Toque sobre o ponto de partida (110, 205 - distância ~11px <= 40px)
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 110, clientY: 205 });

    // Puxa em direção a D (contramão)
    fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 200, clientY: 280 });

    // Agora o trilho iniciou a partir da partida e detectou o movimento na via
    expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.BLOCKED_WRONG_WAY)).toBeInTheDocument();
  });

  it("inicia o desenho do traçado verde exatamente no ponto de partida (não no cruzamento anterior)", async () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    // Ponto de partida no meio da aresta A -> B (nó A: 100, 200; nó B: 200, 200)
    const startPoint: LatLng = { lat: 0, lng: 0.0005 }; // tela: (150, 200)
    const moveToCalls: Array<[number, number]> = [];
    const lineToCalls: Array<[number, number]> = [];

    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn((x, y) => moveToCalls.push([Math.round(x), Math.round(y)])),
      lineTo: vi.fn((x, y) => lineToCalls.push([Math.round(x), Math.round(y)])),
      closePath: vi.fn(),
      setLineDash: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: vi.fn().mockReturnValue({ width: 30 }),
      roundRect: vi.fn(),
      rect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[]} startPoint={startPoint} onApplyStops={onApply} onClose={onClose} subMode="rail" />);

    const canvas = screen.getByTestId("gesture-canvas");

    // Toque no carro azul (150, 200) e arrasto para frente (180, 200)
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 150, clientY: 200 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 180, clientY: 200 });

    // O moveTo do traçado ativo deve partir de (150, 200) e NÃO do cruzamento anterior A (100, 200)
    await vi.waitFor(() => {
      const hasStartAtCar = moveToCalls.some(([x, y]) => x === 150 && y === 200);
      expect(hasStartAtCar).toBe(true);
      const hasStartAtPreviousIntersection = moveToCalls.some(([x, y]) => x === 100 && y === 200);
      expect(hasStartAtPreviousIntersection).toBe(false);
    });
  });
});
