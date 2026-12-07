import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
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

const mapHost = document.createElement("div");
const mapEvents = new EventTarget();
const mockHandler = (initial = true) => {
  let active = initial;
  return {
    enabled: vi.fn(() => active),
    enable: vi.fn(() => {
      active = true;
    }),
    disable: vi.fn(() => {
      active = false;
    }),
  };
};
const mockMap = {
  getContainer: () => mapHost,
  panBy: vi.fn(),
  latLngToContainerPoint: vi.fn((ll: LatLng) => ({
    x: ll.lng * 100000 + 100,
    y: ll.lat * 100000 + 200,
  })),
  containerPointToLatLng: vi.fn((pt: { x: number; y: number }) => ({
    lat: (pt.y - 200) / 100000,
    lng: (pt.x - 100) / 100000,
  })),
  getZoom: vi.fn(() => 16),
  setZoom: vi.fn(),
  getSize: vi.fn(() => ({ x: 800, y: 600 })),
  on: vi.fn((events: string, handler: () => void) => {
    for (const event of events.split(" ")) mapEvents.addEventListener(event, handler);
  }),
  off: vi.fn((events: string, handler: () => void) => {
    for (const event of events.split(" ")) mapEvents.removeEventListener(event, handler);
  }),
  dragging: mockHandler(),
  touchZoom: mockHandler(),
  scrollWheelZoom: mockHandler(),
  doubleClickZoom: mockHandler(false),
} as unknown as L.Map;

beforeEach(() => {
  vi.clearAllMocks();
  document.body.append(mapHost);
  for (const handler of [mockMap.dragging, mockMap.touchZoom, mockMap.scrollWheelZoom]) handler.enable();
  mockMap.doubleClickZoom.disable();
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

    fillRect: vi.fn(),
    strokeRect: vi.fn(),
  }) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

const drawLasso = (canvas: HTMLElement) => {
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 130, clientY: 190 });
  for (const [clientX, clientY] of [
    [170, 190],
    [170, 240],
    [130, 240],
    [135, 195],
  ])
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX, clientY });
  fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 135, clientY: 195 });
};

it("confirms a neutral group on completed lasso without Apply", () => {
  const onCreateGroup = vi.fn();
  render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[]} onApplyStops={vi.fn()} onClose={vi.fn()} onCreateGroup={onCreateGroup} onRemoveGroups={vi.fn()} />);
  const canvas = screen.getByTestId("gesture-canvas");
  drawLasso(canvas);
  fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 135, clientY: 195 });
  expect(onCreateGroup).toHaveBeenCalledTimes(1);
  expect(onCreateGroup.mock.calls[0][0]).toMatchObject({ pointIds: [p1.id, p2.id], polygon: expect.any(Array), vehicleStop: expect.any(Object) });
  expect(screen.queryByRole("button", { name: UI_LABELS.GESTURE_ROUTING.APPLY })).not.toBeInTheDocument();
});

it("generates distinct group IDs without secure-context crypto", () => {
  const onCreateGroup = vi.fn();
  vi.stubGlobal("crypto", undefined);
  const clock = vi.spyOn(Date, "now").mockReturnValue(123456);
  try {
    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[]} onApplyStops={vi.fn()} onClose={vi.fn()} onCreateGroup={onCreateGroup} onRemoveGroups={vi.fn()} />);
    drawLasso(screen.getByTestId("gesture-canvas"));
    drawLasso(screen.getByTestId("gesture-canvas"));
    expect(onCreateGroup).toHaveBeenCalledTimes(2);
    expect(onCreateGroup.mock.calls[0][0].id).not.toBe(onCreateGroup.mock.calls[1][0].id);
  } finally {
    clock.mockRestore();
    vi.unstubAllGlobals();
  }
});

it.each(["cancel", "pinch", "empty"])("cancelled or empty lasso does not confirm (%s)", (mode) => {
  const onCreateGroup = vi.fn();
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={mode === "empty" ? [] : points}
      stops={[]}
      onApplyStops={vi.fn()}
      onClose={vi.fn()}
      onCreateGroup={onCreateGroup}
      onRemoveGroups={vi.fn()}
    />
  );
  const canvas = screen.getByTestId("gesture-canvas");
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 130, clientY: 190 });
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 190 });
  if (mode === "cancel") fireEvent.pointerCancel(canvas, { pointerId: 1 });
  if (mode === "pinch") {
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 200, clientY: 200 });
    fireEvent.pointerUp(canvas, { pointerId: 2 });
  }
  for (const [clientX, clientY] of [
    [170, 240],
    [130, 240],
    [135, 195],
  ])
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX, clientY });
  fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 135, clientY: 195 });
  expect(onCreateGroup).not.toHaveBeenCalled();
});

it("lasso undo and clear remove canonical neutral IDs only", () => {
  const onRemoveGroups = vi.fn();
  const neutral: RouteStop = { id: "stop_group", pointIds: [p1.id], vehicleStop: p1, radiusMeters: 30, order: 0, pendingSequence: true };
  const sequenced: RouteStop = { id: "stop_ordered", pointIds: [p2.id], vehicleStop: p2, radiusMeters: 30, order: 1 };
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={points}
      stops={[sequenced, neutral]}
      onApplyStops={vi.fn()}
      onClose={vi.fn()}
      onCreateGroup={vi.fn()}
      onRemoveGroups={onRemoveGroups}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: UI_LABELS.GESTURE_ROUTING.UNDO_GROUP }));
  expect(onRemoveGroups).toHaveBeenLastCalledWith(["group"]);
  fireEvent.click(screen.getByRole("button", { name: UI_LABELS.GESTURE_ROUTING.CLEAR_GROUPS }));
  expect(onRemoveGroups).toHaveBeenLastCalledWith(["group"]);
});

it.each(["short", "complete"])("draws only the active lasso and leaves no persistent group decorations (%s)", (mode) => {
  let frame: FrameRequestCallback;
  const raf = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((callback) => {
    frame = callback;
    return 1;
  });
  const cancel = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
  try {
    const neutral: RouteStop = { id: "stop_group", pointIds: [p1.id, p2.id], vehicleStop: p1, radiusMeters: 30, order: 0, pendingSequence: true, polygon: [p1, p2, { lat: 0, lng: 0 }] };
    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[neutral]} onApplyStops={vi.fn()} onClose={vi.fn()} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} />);
    const canvas = screen.getByTestId("gesture-canvas") as HTMLCanvasElement;
    const ctx = canvas.getContext("2d")!;
    act(() => frame(0));
    expect(ctx.stroke).not.toHaveBeenCalled();
    expect(ctx.fillText).not.toHaveBeenCalled();
    expect(screen.queryByText(/Grupo 1:/)).not.toBeInTheDocument();
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 130, clientY: 190 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 190 });
    if (mode === "complete") {
      fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 240 });
      fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 130, clientY: 240 });
      fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 135, clientY: 195 });
    }
    act(() => frame(16));
    expect(ctx.stroke).toHaveBeenCalledTimes(1);
    vi.mocked(ctx.stroke).mockClear();
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 170, clientY: 190 });
    act(() => frame(32));
    expect(ctx.stroke).not.toHaveBeenCalled();
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 130, clientY: 190 });
    fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 170, clientY: 190 });
    fireEvent.pointerCancel(canvas, { pointerId: 2 });
    act(() => frame(48));
    expect(ctx.stroke).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: UI_LABELS.GESTURE_ROUTING.SUBMODE_RAIL })).not.toBeInTheDocument();
    act(() => frame(64));
    expect(ctx.stroke).not.toHaveBeenCalled();
    expect(ctx.fillText).not.toHaveBeenCalled();
  } finally {
    raf.mockRestore();
    cancel.mockRestore();
  }
});

describe("GestureRouteOverlay", () => {
  it("GestureRouteOverlay alterna entre submodos Laço e Trilho e arbitragem de ponteiros permite desenho com 1 dedo e pan com 2 dedos", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={onClose} />);

    const lassoBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.SUBMODE_LASSO);
    expect(lassoBtn).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: UI_LABELS.GESTURE_ROUTING.SUBMODE_RAIL })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: UI_LABELS.GESTURE_ROUTING.APPLY })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: UI_LABELS.GESTURE_ROUTING.PARK_HERE })).toBeInTheDocument();

    fireEvent.click(lassoBtn);
    expect(lassoBtn).toHaveAttribute("data-state", "active");

    // Canvas presente e escuta eventos de ponteiro
    const canvas = screen.getByTestId("gesture-canvas");
    expect(canvas).toBeInTheDocument();

    // Simula 2 ponteiros (gesto de pinça/pan com 2 dedos)
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 200, clientY: 200 });

    // Com 2 dedos, o canvas não captura traço e libera Leaflet
    expect(mockMap.touchZoom.enabled()).toBe(true);
    expect(mockMap.dragging.enabled()).toBe(false);
  });

  it("submodo Trilho manipula cursor guiado no grafo viário exibindo feedback de bloqueio e capturando grupos", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(
      <GestureRouteOverlay
        map={mockMap}
        roadGraph={graph}
        points={points}
        stops={stops}
        startPoint={{ lat: 0, lng: 0 }}
        onApplyStops={onApply}
        onCreateGroup={vi.fn()}
        onRemoveGroups={vi.fn()}
        onClose={onClose}
        subMode="rail"
      />
    );

    const canvas = screen.getByTestId("gesture-canvas");

    // Inicia toque próximo ao nó A (100, 200) na aresta A -> B
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 200 });

    // Puxa ao norte de B em direção a D (x = 200, y = 280), onde só existe D -> B (contramão!)
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 200, clientY: 280 });

    // Aviso de contramão exibido
    expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.BLOCKED_WRONG_WAY)).toBeInTheDocument();
  });

  it("não há botão Aplicar; fechar o modo continua no menu", () => {
    const onClose = vi.fn();

    render(
      <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} subMode="rail" onApplyStops={vi.fn()} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={onClose} />
    );

    expect(screen.queryByRole("button", { name: UI_LABELS.GESTURE_ROUTING.APPLY })).not.toBeInTheDocument();

    const closeBtn = screen.getByText(UI_LABELS.GESTURE_ROUTING.EXIT_MODE);
    fireEvent.click(closeBtn);

    expect(onClose).toHaveBeenCalledTimes(1);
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

    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={existingStops} onApplyStops={onApply} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={onClose} subMode="rail" />);

    const canvas = screen.getByTestId("gesture-canvas");

    // Avança o trilho puxando ao longo da aresta A -> B (lng 0 -> 0.001)
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 150, clientY: 200 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 150, clientY: 200 });

    expect(onApply).toHaveBeenCalled();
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

    render(
      <GestureRouteOverlay
        map={mockMap}
        roadGraph={graph}
        points={points}
        stops={existingStops}
        onApplyStops={onApply}
        onCreateGroup={vi.fn()}
        onRemoveGroups={vi.fn()}
        onClose={onClose}
        subMode="rail"
      />
    );

    const canvas = screen.getByTestId("gesture-canvas");

    // Avança o trilho puxando ao longo da aresta A -> B (lng 0 -> 0.001) capturando ponto
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 150, clientY: 200 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 150, clientY: 200 });

    expect(onApply).toHaveBeenCalled();
    const captured = onApply.mock.calls[onApply.mock.calls.length - 1][0];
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

    render(
      <GestureRouteOverlay
        map={mockMap}
        roadGraph={graph}
        points={points}
        stops={stops}
        onApplyStops={onApply}
        onCreateGroup={vi.fn()}
        onRemoveGroups={vi.fn()}
        onClose={onClose}
        onSubModeChange={onSubModeChange}
      />
    );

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

  it("does not raise the zoom when the trace opens below the street level", () => {
    mockMap.getZoom.mockReturnValue(14);
    render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={vi.fn()} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={vi.fn()} />);
    expect(mockMap.setZoom).not.toHaveBeenCalled();
  });

  it("drawing modes keep zoom controls active", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(
      <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={onClose} subMode="pan" />
    );

    // No modo pan, dragging está habilitado
    expect(mockMap.dragging.enable).toHaveBeenCalled();

    // Alterna para laço
    rerender(
      <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={onClose} subMode="lasso" />
    );

    // No modo laço, dragging é desabilitado para traçado estável
    expect(mockMap.dragging.disable).toHaveBeenCalled();
    const canvas = screen.getByTestId("gesture-canvas");
    expect(canvas).toHaveClass("pointer-events-auto");

    // Alterna para trilho
    rerender(
      <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={onClose} subMode="rail" />
    );

    expect(mockMap.dragging.disable).toHaveBeenCalled();
    expect(canvas).toHaveClass("pointer-events-auto");
    expect(mapHost.contains(canvas)).toBe(true);
    expect(mockMap.touchZoom.enabled()).toBe(true);
    expect(mockMap.scrollWheelZoom.enabled()).toBe(true);
    expect(mockMap.doubleClickZoom.enabled()).toBe(false);
  });
});

describe("GestureRouteOverlay · marcador veicular temporário", () => {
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

      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    render(
      <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={onClose} subMode="pan" />
    );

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

    render(
      <GestureRouteOverlay
        map={mockMap}
        roadGraph={graph}
        points={points}
        stops={stops}
        initialRailPath={initialRailPath}
        onApplyStops={onApply}
        onCreateGroup={vi.fn()}
        onRemoveGroups={vi.fn()}
        onClose={onClose}
        subMode="rail"
      />
    );

    expect(screen.queryByRole("button", { name: UI_LABELS.GESTURE_ROUTING.APPLY })).not.toBeInTheDocument();
    expect(screen.getByTestId("gesture-car")).toBeInTheDocument();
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

      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    render(
      <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={onClose} subMode="rail" />
    );

    // No modo trilho, arcMock é chamado com raio 4 para as âncoras fictícias dos pontos livres
    await vi.waitFor(() => {
      const arcRadii = arcMock.mock.calls.map((c) => c[2]);
      expect(arcRadii).toContain(4);
    });
  });

  it("posiciona o badge de instrução contextual abaixo do MapModeToggle com top-16", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(
      <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={stops} onApplyStops={onApply} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} onClose={onClose} subMode="lasso" />
    );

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
      <GestureRouteOverlay
        map={mockMap}
        roadGraph={graph}
        points={points}
        stops={[]}
        startPoint={null}
        onSetStartPoint={onSetStartPoint}
        onApplyStops={onApply}
        onCreateGroup={vi.fn()}
        onRemoveGroups={vi.fn()}
        onClose={onClose}
        subMode="rail"
      />
    );

    // Banner orienta o operador a definir o ponto de partida
    expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.INSTRUCTION_SET_START)).toBeInTheDocument();

    const canvas = screen.getByTestId("gesture-canvas");

    // Primeiro toque no mapa
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 150, clientY: 250 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 150, clientY: 250 });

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

    render(
      <GestureRouteOverlay
        map={mockMap}
        roadGraph={graph}
        points={points}
        stops={[]}
        startPoint={startPoint}
        onApplyStops={onApply}
        onCreateGroup={vi.fn()}
        onRemoveGroups={vi.fn()}
        onClose={onClose}
        subMode="rail"
      />
    );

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

      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    render(
      <GestureRouteOverlay
        map={mockMap}
        roadGraph={graph}
        points={points}
        stops={[]}
        startPoint={startPoint}
        onApplyStops={onApply}
        onCreateGroup={vi.fn()}
        onRemoveGroups={vi.fn()}
        onClose={onClose}
        subMode="rail"
      />
    );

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

it.each(["lasso", "rail", "pan"] as const)("right-button drag pans without drawing (%s)", (subMode) => {
  const onCreateGroup = vi.fn();
  const onSetStartPoint = vi.fn();
  const { unmount } = render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={points}
      stops={[]}
      onApplyStops={vi.fn()}
      onClose={vi.fn()}
      onCreateGroup={onCreateGroup}
      onRemoveGroups={vi.fn()}
      onSetStartPoint={onSetStartPoint}
      subMode={subMode}
    />
  );
  const target = subMode === "pan" ? mapHost : screen.getByTestId("gesture-canvas");
  fireEvent.pointerDown(target, { pointerId: 20, pointerType: "mouse", button: 2, buttons: 2, clientX: 250, clientY: 250 });
  fireEvent.pointerMove(mapHost, { pointerId: 20, pointerType: "mouse", buttons: 2, clientX: 300, clientY: 270 });
  expect(mockMap.panBy).toHaveBeenLastCalledWith([-50, -20], { animate: false });
  expect(mockMap.scrollWheelZoom.enabled()).toBe(true);
  fireEvent.pointerUp(mapHost, { pointerId: 20, button: 2 });
  vi.mocked(mockMap.panBy).mockClear();
  fireEvent.pointerMove(mapHost, { pointerId: 20, clientX: 400, clientY: 400 });
  expect(mockMap.panBy).not.toHaveBeenCalled();
  expect(onCreateGroup).not.toHaveBeenCalled();
  expect(onSetStartPoint).not.toHaveBeenCalled();
  unmount();
});

it("pinch suspends drawing until all pointers end without setting start", () => {
  const onSetStartPoint = vi.fn();
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={points}
      stops={[]}
      onApplyStops={vi.fn()}
      onClose={vi.fn()}
      onCreateGroup={vi.fn()}
      onRemoveGroups={vi.fn()}
      onSetStartPoint={onSetStartPoint}
      subMode="rail"
    />
  );
  const canvas = screen.getByTestId("gesture-canvas");
  fireEvent.pointerDown(canvas, { pointerId: 1, pointerType: "touch", clientX: 150, clientY: 200 });
  fireEvent.pointerDown(canvas, { pointerId: 2, pointerType: "touch", clientX: 200, clientY: 200 });
  fireEvent.pointerUp(canvas, { pointerId: 2, pointerType: "touch" });
  fireEvent.pointerMove(canvas, { pointerId: 1, pointerType: "touch", clientX: 250, clientY: 200 });
  fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "touch" });
  expect(onSetStartPoint).not.toHaveBeenCalled();
  fireEvent.pointerDown(canvas, { pointerId: 3, pointerType: "touch", clientX: 150, clientY: 200 });
  fireEvent.pointerUp(canvas, { pointerId: 3, pointerType: "touch", clientX: 150, clientY: 200 });
  expect(onSetStartPoint).toHaveBeenCalledTimes(1);
});

it("viewport navigation cannot commit or extend a stroke", () => {
  const onCreateGroup = vi.fn();
  render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[]} onApplyStops={vi.fn()} onClose={vi.fn()} onCreateGroup={onCreateGroup} onRemoveGroups={vi.fn()} />);
  const canvas = screen.getByTestId("gesture-canvas");
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 130, clientY: 190 });
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 190 });
  act(() => {
    mapEvents.dispatchEvent(new Event("zoomstart"));
  });
  for (const [clientX, clientY] of [
    [170, 240],
    [130, 240],
    [135, 195],
  ])
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX, clientY });
  fireEvent.pointerUp(canvas, { pointerId: 1 });
  expect(onCreateGroup).not.toHaveBeenCalled();
  drawLasso(canvas);
  expect(onCreateGroup).toHaveBeenCalledTimes(1);
});

it("restores original Leaflet handler state on cleanup", () => {
  mockMap.dragging.disable();
  mockMap.scrollWheelZoom.disable();
  const { unmount } = render(
    <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[]} onApplyStops={vi.fn()} onClose={vi.fn()} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} />
  );
  expect(mockMap.scrollWheelZoom.enabled()).toBe(true);
  unmount();
  expect(mockMap.dragging.enabled()).toBe(false);
  expect(mockMap.scrollWheelZoom.enabled()).toBe(false);
  expect(mockMap.touchZoom.enabled()).toBe(true);
  expect(mockMap.doubleClickZoom.enabled()).toBe(false);
});

it("pinch restores the stable rail path and does not resume on the remaining finger", () => {
  const onApplyStops = vi.fn();
  const initialRailPath = [{ from: "A", to: "B", wayName: "Rua Principal", distanceMeters: 111 }];
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={points}
      stops={[]}
      initialRailPath={initialRailPath}
      startPoint={{ lat: 0, lng: 0 }}
      subMode="rail"
      onApplyStops={onApplyStops}
      onClose={vi.fn()}
      onCreateGroup={vi.fn()}
      onRemoveGroups={vi.fn()}
    />
  );
  const canvas = screen.getByTestId("gesture-canvas");
  fireEvent.pointerDown(canvas, { pointerId: 1, pointerType: "touch", clientX: 210, clientY: 200 });
  fireEvent.pointerMove(canvas, { pointerId: 1, pointerType: "touch", clientX: 300, clientY: 200 });
  fireEvent.pointerDown(canvas, { pointerId: 2, pointerType: "touch", clientX: 350, clientY: 200 });
  fireEvent.pointerUp(canvas, { pointerId: 2, pointerType: "touch" });
  fireEvent.pointerMove(canvas, { pointerId: 1, pointerType: "touch", clientX: 300, clientY: 200 });
  fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "touch" });
  const lastPath = onApplyStops.mock.calls.at(-1)?.[2];
  expect(lastPath).toEqual(initialRailPath);
});

it("wheel immediately cancels lasso before Leaflet's delayed zoom", () => {
  const onCreateGroup = vi.fn();
  render(<GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[]} onApplyStops={vi.fn()} onClose={vi.fn()} onCreateGroup={onCreateGroup} onRemoveGroups={vi.fn()} />);
  const canvas = screen.getByTestId("gesture-canvas");
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 130, clientY: 190 });
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 170, clientY: 190 });
  fireEvent.wheel(canvas, { deltaY: 120 });
  for (const [clientX, clientY] of [
    [170, 240],
    [130, 240],
    [135, 195],
  ])
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX, clientY });
  fireEvent.pointerUp(canvas, { pointerId: 1 });
  expect(onCreateGroup).not.toHaveBeenCalled();
});

it.each(["pointerCancel", "lostPointerCapture", "blur"] as const)("right pan ends on %s and excludes native controls", (end) => {
  const { unmount } = render(
    <GestureRouteOverlay map={mockMap} roadGraph={graph} points={points} stops={[]} onApplyStops={vi.fn()} onClose={vi.fn()} onCreateGroup={vi.fn()} onRemoveGroups={vi.fn()} />
  );
  const controls = document.createElement("div");
  controls.className = "leaflet-control";
  mapHost.append(controls);
  fireEvent.pointerDown(controls, { pointerId: 1, button: 2, clientX: 100, clientY: 200 });
  fireEvent.pointerMove(mapHost, { pointerId: 1, buttons: 2, clientX: 200, clientY: 200 });
  expect(mockMap.panBy).not.toHaveBeenCalled();
  fireEvent.pointerDown(mapHost, { pointerId: 2, button: 2, clientX: 100, clientY: 200 });
  if (end === "blur") fireEvent.blur(window);
  else fireEvent[end](mapHost, { pointerId: 2 });
  fireEvent.pointerMove(mapHost, { pointerId: 2, buttons: 2, clientX: 200, clientY: 200 });
  expect(mockMap.panBy).not.toHaveBeenCalled();
  controls.remove();
  unmount();
  fireEvent.pointerDown(mapHost, { pointerId: 3, button: 2, clientX: 100, clientY: 200 });
  fireEvent.pointerMove(mapHost, { pointerId: 3, buttons: 2, clientX: 200, clientY: 200 });
  expect(mockMap.panBy).not.toHaveBeenCalled();
});

it("toque curto no carro pede parada e arrastar publica o trilho sem botão de aplicar", () => {
  const onPark = vi.fn();
  const onApply = vi.fn();
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={points}
      stops={[]}
      startPoint={{ lat: 0, lng: 0 }}
      subMode="pan"
      onApplyStops={onApply}
      onParkHere={onPark}
      onCreateGroup={vi.fn()}
      onRemoveGroups={vi.fn()}
      onClose={vi.fn()}
    />
  );
  const car = screen.getByTestId("gesture-car");
  expect(screen.getByTestId("gesture-canvas")).toHaveClass("pointer-events-none");
  fireEvent.pointerDown(car, { pointerId: 1, clientX: 100, clientY: 200 });
  fireEvent.pointerUp(car, { pointerId: 1, clientX: 102, clientY: 201 });
  expect(onPark).toHaveBeenCalledWith({ lat: 0, lng: 0 });
  expect(onApply).not.toHaveBeenCalled();

  fireEvent.pointerDown(car, { pointerId: 2, clientX: 100, clientY: 200 });
  fireEvent.pointerMove(car, { pointerId: 2, clientX: 160, clientY: 200 });
  fireEvent.pointerUp(car, { pointerId: 2, clientX: 160, clientY: 200 });
  expect(onApply).toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: UI_LABELS.GESTURE_ROUTING.APPLY })).not.toBeInTheDocument();
});

it("com a parada em edição o carro fica preto e o traço não anda", () => {
  const onApply = vi.fn();
  const onPark = vi.fn();
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={points}
      stops={[]}
      startPoint={{ lat: 0, lng: 0 }}
      subMode="pan"
      traceLocked
      onApplyStops={onApply}
      onParkHere={onPark}
      onCreateGroup={vi.fn()}
      onRemoveGroups={vi.fn()}
      onClose={vi.fn()}
    />
  );
  const car = screen.getByTestId("gesture-car");
  expect(car).toHaveAttribute("data-parked", "true");
  expect(car.className).toContain("bg-neutral-950");
  fireEvent.pointerDown(car, { pointerId: 1, clientX: 100, clientY: 200 });
  fireEvent.pointerMove(car, { pointerId: 1, clientX: 180, clientY: 200 });
  fireEvent.pointerUp(car, { pointerId: 1, clientX: 180, clientY: 200 });
  expect(onApply).not.toHaveBeenCalled();
  expect(onPark).not.toHaveBeenCalled();
  expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.INSTRUCTION_PARK_EDIT)).toBeInTheDocument();
});

it("edit mode lasso selects free addresses instead of creating a group", () => {
  const onCreateGroup = vi.fn();
  const onPickAddresses = vi.fn();
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={points}
      stops={[]}
      traceLocked
      onApplyStops={vi.fn()}
      onClose={vi.fn()}
      onCreateGroup={onCreateGroup}
      onRemoveGroups={vi.fn()}
      onPickAddresses={onPickAddresses}
    />
  );
  const button = screen.getByRole("button", { name: UI_LABELS.GESTURE_ROUTING.SUBMODE_PICK });
  expect(button).toBeEnabled();
  expect(screen.queryByRole("button", { name: UI_LABELS.GESTURE_ROUTING.SUBMODE_LASSO })).not.toBeInTheDocument();
  fireEvent.click(button);
  expect(screen.getByText(UI_LABELS.GESTURE_ROUTING.INSTRUCTION_PICK)).toBeInTheDocument();
  const canvas = screen.getByTestId("gesture-canvas");
  expect(canvas).toHaveClass("pointer-events-auto");
  drawLasso(canvas);
  expect(onCreateGroup).not.toHaveBeenCalled();
  expect(onPickAddresses).toHaveBeenCalledWith([p1.id, p2.id]);
});

it("edit mode lasso ignores addresses already in this stop or in another stop", () => {
  const p3: DeliveryPoint = { id: "p3", lat: 0.00015, lng: 0.0005, address: "P3", packageCount: 1, packages: [] };
  const onPickAddresses = vi.fn();
  const onCreateGroup = vi.fn();
  const otherStop: RouteStop = {
    id: "s-other",
    order: 1,
    vehicleStop: { lat: 0, lng: 0 },
    pointIds: [p2.id],
    radiusMeters: 30,
  };
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={[p1, p2, p3]}
      stops={[otherStop]}
      traceLocked
      draftPointIds={[p1.id]}
      subMode="pick"
      onApplyStops={vi.fn()}
      onClose={vi.fn()}
      onCreateGroup={onCreateGroup}
      onRemoveGroups={vi.fn()}
      onPickAddresses={onPickAddresses}
    />
  );
  drawLasso(screen.getByTestId("gesture-canvas"));
  expect(onCreateGroup).not.toHaveBeenCalled();
  expect(onPickAddresses).toHaveBeenCalledWith([p3.id]);
});

it("an open edit turns the lasso into an address picker", () => {
  const onCreateGroup = vi.fn();
  const onPickAddresses = vi.fn();
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={points}
      stops={[]}
      draftOpen
      onApplyStops={vi.fn()}
      onClose={vi.fn()}
      onCreateGroup={onCreateGroup}
      onRemoveGroups={vi.fn()}
      onPickAddresses={onPickAddresses}
    />
  );
  const button = screen.getByRole("button", { name: UI_LABELS.GESTURE_ROUTING.SUBMODE_PICK });
  expect(button).toBeEnabled();
  expect(screen.queryByRole("button", { name: UI_LABELS.GESTURE_ROUTING.SUBMODE_LASSO })).not.toBeInTheDocument();
  fireEvent.click(button);
  drawLasso(screen.getByTestId("gesture-canvas"));
  expect(onCreateGroup).not.toHaveBeenCalled();
  expect(onPickAddresses).toHaveBeenCalledWith([p1.id, p2.id]);
});

it("edit mode lasso takes a neutral group inside the loop", () => {
  const onPickAddresses = vi.fn();
  const group: RouteStop = {
    id: "g-near",
    order: 0,
    pendingSequence: true,
    vehicleStop: { lat: p2.lat, lng: p2.lng },
    pointIds: [p2.id],
    radiusMeters: 30,
  };
  render(
    <GestureRouteOverlay
      map={mockMap}
      roadGraph={graph}
      points={points}
      stops={[group]}
      draftOpen
      subMode="pick"
      onApplyStops={vi.fn()}
      onClose={vi.fn()}
      onCreateGroup={vi.fn()}
      onRemoveGroups={vi.fn()}
      onPickAddresses={onPickAddresses}
    />
  );
  drawLasso(screen.getByTestId("gesture-canvas"));
  expect(onPickAddresses).toHaveBeenCalledWith([p1.id, p2.id]);
});
