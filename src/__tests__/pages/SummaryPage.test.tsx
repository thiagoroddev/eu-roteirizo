import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { UI_LABELS, COLUMN_NAMES } from "../../constants";
import { haversine } from "../../utils/routing/geo";
import { vehicleRoutePath } from "../../utils/routing/routePath";
import { formatMeters } from "../../utils/formatters";
import { squareGraph, COORDS, A, B } from "../utils/routing/__fixtures__/syntheticGraph";
import type { LatLng } from "../../types/routing";
import type { RowData } from "../../types";

/** A point a hair off a fixture node, so matching lands it on the street
 *  (same convention as estimates.test.ts, which exercises the same fixture). */
const nearNode = (n: number): LatLng => ({ lat: COORDS[n as keyof typeof COORDS].lat + 0.00002, lng: COORDS[n as keyof typeof COORDS].lng + 0.00002 });

const rowsA1: RowData[] = [
  {
    [COLUMN_NAMES.SEQUENCE]: 1,
    [COLUMN_NAMES.STOP]: 1,
    [COLUMN_NAMES.LATITUDE]: -229000000,
    [COLUMN_NAMES.LONGITUDE]: -431000000,
    [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A, 123",
    [COLUMN_NAMES.ZIPCODE]: "22041-001",
    [COLUMN_NAMES.PLANNED_VEHICLE_TYPE]: "Moto",
  },
];

const uploaderState = {
  routes: { "A-1": rowsA1 } as Record<string, RowData[]> | null,
  loading: false,
  error: null as string | null,
  manifestSave: null,
  availableCols: [COLUMN_NAMES.LATITUDE, COLUMN_NAMES.LONGITUDE, COLUMN_NAMES.SEQUENCE, COLUMN_NAMES.STOP, COLUMN_NAMES.PLANNED_VEHICLE_TYPE] as string[] | null,
  missingCols: [] as string[],
  isSingleRoute: false,
  handleFileUpload: vi.fn(),
  loadManifest: vi.fn().mockResolvedValue(true),
};

vi.mock("../../hooks/useRouteUploader", () => ({
  useRouteUploader: () => uploaderState,
}));

// routeStorage (RF-008): controlado pelo teste — adapta o botão e alimenta o Info.
const { routeStorageState } = vi.hoisted(() => ({
  routeStorageState: {
    saved: null as unknown,
    saveSummaryCalls: [] as { manifestId: string; routeName: string; summary: unknown }[],
    /** Routes saved by the address identity migration (TASK-BG-054), in call order. */
    migratedCalls: [] as { pointIds: string[][] }[],
  },
}));
vi.mock("../../services/routeStorage", () => ({
  getRoteiro: vi.fn(() => Promise.resolve(routeStorageState.saved)),
  saveMigratedRoteiro: vi.fn((_manifestId: string, _routeName: string, route: { stops: { pointIds: string[] }[] }) => {
    routeStorageState.migratedCalls.push({ pointIds: route.stops.map((stop) => stop.pointIds) });
    routeStorageState.saved = route;
    return Promise.resolve({ status: "saved" as const });
  }),
  saveRoteiroSummary: vi.fn((manifestId: string, routeName: string, summary: unknown) => {
    routeStorageState.saveSummaryCalls.push({ manifestId, routeName, summary });
    return Promise.resolve({ status: "saved" as const });
  }),
}));

// Road graph (RF-006.7 / TASK-BG-014): controlado pelo teste — sem ele os
// totais caem para linha reta; com ele, distâncias reais pelas ruas. Espelha
// o mock de MapPage.test.tsx (mesmo hook).
const roadGraphState = {
  graph: null as import("../../utils/routing/graph").RoadGraph | null,
  status: "ready" as "idle" | "loading" | "ready" | "error",
  error: null as string | null,
  retry: vi.fn(),
};
vi.mock("../../hooks/useRoadGraph", () => ({
  useRoadGraph: () => roadGraphState,
}));

import SummaryPage from "../../pages/SummaryPage";

/** The /mapa stub also exposes the search string, so navigation params are assertable. */
const MapPageStub = () => <div data-testid="map-page-stub">{useLocation().search}</div>;

const renderPage = (initialPath = "/sumario?romaneio=hash-1&rota=A-1") =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/sumario" element={<SummaryPage />} />
        <Route path="/rotas" element={<div data-testid="rotas-page-stub" />} />
        <Route path="/mapa" element={<MapPageStub />} />
      </Routes>
    </MemoryRouter>
  );

describe("SummaryPage (focus screen)", () => {
  beforeEach(() => {
    uploaderState.loadManifest.mockClear();
    uploaderState.routes = { "A-1": rowsA1 };
    uploaderState.error = null;
    uploaderState.loading = false;
    roadGraphState.graph = null;
    routeStorageState.saveSummaryCalls = [];
    routeStorageState.migratedCalls = [];
  });

  it("loads the manifest from the URL and shows the summary of the requested route", () => {
    renderPage();

    expect(uploaderState.loadManifest).toHaveBeenCalledWith("hash-1", "A-1");
    // REF-017: o título duplicado saiu (o header já mostra a rota); a tela é
    // identificada pelo toggle das duas seções, abrindo em "Info Original".
    expect(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.SECTION_ORIGINAL })).toHaveAttribute("aria-pressed", "true");
  });

  it("'Ver no Mapa' navigates to the map focus screen (TASK-RF-022.5)", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.VIEW_ON_MAP }));
    expect(screen.getByTestId("map-page-stub")).toBeInTheDocument();
  });

  it("opens the original table modal", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.ORIGINAL_TABLE }));
    expect(screen.getByText(UI_LABELS.ROUTE_TABLE.TITLE("A-1"))).toBeInTheDocument();
  });

  it("'Criar Roteiro' opens the map in the Meu roteiro mode (TASK-RF-006.2)", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.CREATE_ROTEIRO }));

    const stub = screen.getByTestId("map-page-stub");
    expect(stub.textContent).toContain("romaneio=hash-1");
    expect(stub.textContent).toContain("rota=A-1");
    expect(stub.textContent).toContain("modo=roteiro");
  });

  it("'Criar Roteiro' is disabled without coordinate columns (same gate as the map)", () => {
    uploaderState.availableCols = [COLUMN_NAMES.SEQUENCE, COLUMN_NAMES.STOP];
    renderPage();

    expect(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.CREATE_ROTEIRO })).toBeDisabled();
    uploaderState.availableCols = [COLUMN_NAMES.LATITUDE, COLUMN_NAMES.LONGITUDE, COLUMN_NAMES.SEQUENCE, COLUMN_NAMES.STOP, COLUMN_NAMES.PLANNED_VEHICLE_TYPE];
  });

  // REF-017: sem roteiro a seção não é alcançável — o segmento fica DESABILITADO
  // (antes a seção simplesmente não era renderizada abaixo do card).
  it("sem Roteiro salvo: o segmento 'Info Meu Roteiro' fica desabilitado e a tela abre no Original", () => {
    renderPage();

    expect(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.NO_ROTEIRO_YET })).toBeDisabled();
    expect(screen.queryByText(UI_LABELS.ROTEIRO_INFO.CARD_ADDRESSES)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.SECTION_ORIGINAL })).toHaveAttribute("aria-pressed", "true");
  });

  // RF-008 + REF-017: com roteiro salvo a tela ABRE na seção Meu Roteiro.
  it("com roteiro salvo: abre em 'Info Meu Roteiro' com os cards de totais e sem o CTA de criação", async () => {
    routeStorageState.saved = {
      id: "route_saved",
      startPoint: { lat: -22.9, lng: -43.1 },
      stops: [{ id: "s1", order: 1, vehicleStop: { lat: -22.9, lng: -43.1 }, pointIds: ["pt_-22.90000,-43.10000"], radiusMeters: 30 }],
      config: { walkingSpeedKmh: 5, deliveryBaseSeconds: 40, deliveryPerPackageSeconds: 15, vehicleSpeedKmh: 25, autoRadiusMeters: 30 },
      createdAt: "2026-07-10T10:00:00.000Z",
    };
    renderPage();

    expect(await screen.findByText(UI_LABELS.ROTEIRO_INFO.CARD_ADDRESSES)).toBeInTheDocument();
    expect(screen.getByText(UI_LABELS.ROTEIRO_INFO.CARD_STOPS)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.CREATE_ROTEIRO })).not.toBeInTheDocument();
    // o toggle TROCA a seção (não empilha): o segmento do roteiro está ativo
    expect(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.SECTION_ROTEIRO })).toHaveAttribute("aria-pressed", "true");
    routeStorageState.saved = null;
  });

  it("REF-017: o toggle alterna de volta para o Original", async () => {
    routeStorageState.saved = {
      id: "route_saved",
      startPoint: { lat: -22.9, lng: -43.1 },
      stops: [{ id: "s1", order: 1, vehicleStop: { lat: -22.9, lng: -43.1 }, pointIds: ["pt_-22.90000,-43.10000"], radiusMeters: 30 }],
      config: { walkingSpeedKmh: 5, deliveryBaseSeconds: 40, deliveryPerPackageSeconds: 15, vehicleSpeedKmh: 25, autoRadiusMeters: 30 },
      createdAt: "2026-07-10T10:00:00.000Z",
    };
    renderPage();

    await screen.findByText(UI_LABELS.ROTEIRO_INFO.CARD_ADDRESSES);
    fireEvent.click(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.SECTION_ORIGINAL }));
    expect(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.SECTION_ORIGINAL })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText(UI_LABELS.ROTEIRO_INFO.CARD_ADDRESSES)).not.toBeInTheDocument();
    routeStorageState.saved = null;
  });

  it("shows the error state when the manifest cannot be reopened", () => {
    uploaderState.routes = null;
    uploaderState.error = UI_LABELS.FILE_UPLOADER.MANIFEST_NOT_FOUND;

    renderPage("/sumario?romaneio=nao-existe&rota=A-1");

    expect(screen.getByText(UI_LABELS.FILE_UPLOADER.MANIFEST_NOT_FOUND)).toBeInTheDocument();
  });

  it("redirects to the Rotas tab when the URL is malformed", () => {
    renderPage("/sumario");

    expect(screen.getByTestId("rotas-page-stub")).toBeInTheDocument();
    expect(uploaderState.loadManifest).not.toHaveBeenCalled();
  });

  it("oculta o botão 'Tabela Original' quando em 'Info Meu Roteiro' e exibe quando em 'Info Original' (RF-013)", async () => {
    routeStorageState.saved = {
      id: "route_saved",
      startPoint: { lat: -22.9, lng: -43.1 },
      stops: [{ id: "s1", order: 1, vehicleStop: { lat: -22.9, lng: -43.1 }, pointIds: ["pt_-22.90000,-43.10000"], radiusMeters: 30 }],
      config: { walkingSpeedKmh: 5, deliveryBaseSeconds: 40, deliveryPerPackageSeconds: 15, vehicleSpeedKmh: 25, autoRadiusMeters: 30 },
      createdAt: "2026-07-10T10:00:00.000Z",
    };
    renderPage();

    await screen.findByText(UI_LABELS.ROTEIRO_INFO.CARD_ADDRESSES);
    // Em Info Meu Roteiro: Tabela Original NÃO aparece, aparece Tabela Meu Roteiro
    expect(screen.queryByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.ORIGINAL_TABLE })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.ROTEIRO_TABLE })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.SIMPLE_TABLE })).not.toBeInTheDocument();

    // Alterna para Info Original: Tabela Original aparece, sem tabela simplificada/roteiro
    fireEvent.click(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.SECTION_ORIGINAL }));
    expect(screen.getByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.ORIGINAL_TABLE })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.ROTEIRO_TABLE })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: UI_LABELS.ROUTE_SUMMARY.SIMPLE_TABLE })).not.toBeInTheDocument();

    routeStorageState.saved = null;
  });

  // TASK-BG-014: o Sumário e o painel do mapa chamavam a MESMA função de totais
  // (plannedRouteTotals) mas com argumentos diferentes — o mapa passava o grafo
  // de ruas, o Sumário não. As duas telas mostravam números diferentes para o
  // MESMO roteiro. O fixture é a rua de mão única (squareGraph): ir de B para A
  // reto é ~111 m; pelas ruas (respeitando a contramão) é o desvio B→D→C→A,
  // ~316 m — se a tela mostrar a reta com o grafo carregado, a asserção abaixo
  // falha, denunciando a divergência.
  it("usa as distâncias pelas ruas quando o grafo está disponível (RF-006.7)", async () => {
    roadGraphState.graph = squareGraph;
    routeStorageState.saved = {
      id: "route_streets",
      // Already on the address identity (TASK-BG-054): this test is about graph totals, and a legacy
      // stop without addresses would be dropped by the migration, as the map's HYDRATE drops it.
      addressIdentityVersion: 1,
      startPoint: nearNode(B),
      stops: [{ id: "s1", order: 1, vehicleStop: nearNode(A), pointIds: [], radiusMeters: 30 }],
      config: { walkingSpeedKmh: 5, deliveryBaseSeconds: 40, deliveryPerPackageSeconds: 15, vehicleSpeedKmh: 25, autoRadiusMeters: 30 },
      createdAt: "2026-07-10T10:00:00.000Z",
    };
    renderPage();

    await screen.findByText(UI_LABELS.ROTEIRO_INFO.CARD_ADDRESSES);

    const straightMeters = haversine(nearNode(B), nearNode(A));
    const streetMeters = vehicleRoutePath(squareGraph, nearNode(B), [nearNode(A)]).distanceMeters;
    expect(streetMeters).toBeGreaterThan(straightMeters * 2); // confere que o fixture realmente diverge

    expect(screen.getByText(formatMeters(streetMeters))).toBeInTheDocument();
    expect(screen.queryByText(formatMeters(straightMeters))).not.toBeInTheDocument();
    expect(screen.getByText(UI_LABELS.MAP_PANEL.ROTEIRO_OVERVIEW.TOTALS_NOTE_STREETS)).toBeInTheDocument();

    roadGraphState.graph = null;
    routeStorageState.saved = null;
  });

  it("cai para linha reta com legenda honesta quando não há grafo (RF-006.7)", async () => {
    // roadGraphState.graph já é null no beforeEach — mimetiza cache ausente e
    // rede indisponível: o hook fica com o graph nulo (sem quebrar a tela).
    routeStorageState.saved = {
      id: "route_straight",
      // Already on the address identity (TASK-BG-054): this test is about graph totals, and a legacy
      // stop without addresses would be dropped by the migration, as the map's HYDRATE drops it.
      addressIdentityVersion: 1,
      startPoint: nearNode(B),
      stops: [{ id: "s1", order: 1, vehicleStop: nearNode(A), pointIds: [], radiusMeters: 30 }],
      config: { walkingSpeedKmh: 5, deliveryBaseSeconds: 40, deliveryPerPackageSeconds: 15, vehicleSpeedKmh: 25, autoRadiusMeters: 30 },
      createdAt: "2026-07-10T10:00:00.000Z",
    };
    renderPage();

    await screen.findByText(UI_LABELS.ROTEIRO_INFO.CARD_ADDRESSES);

    const straightMeters = haversine(nearNode(B), nearNode(A));
    expect(screen.getByText(formatMeters(straightMeters))).toBeInTheDocument();
    expect(screen.getByText(UI_LABELS.MAP_PANEL.ROTEIRO_OVERVIEW.TOTALS_NOTE)).toBeInTheDocument();
    routeStorageState.saved = null;
  });

  it("grava o resumo do roteiro salvo quando os totais com malha sao calculados", async () => {
    roadGraphState.graph = squareGraph;
    routeStorageState.saved = {
      id: "route_with_streets",
      startPoint: nearNode(B),
      stops: [{ id: "s1", order: 1, vehicleStop: nearNode(A), pointIds: ["pt_-22.90000,-43.10000"], radiusMeters: 30 }],
      config: { walkingSpeedKmh: 5, deliveryBaseSeconds: 40, deliveryPerPackageSeconds: 15, vehicleSpeedKmh: 25, autoRadiusMeters: 30 },
      createdAt: "2026-07-10T10:00:00.000Z",
    };

    renderPage();

    await screen.findByText(UI_LABELS.ROTEIRO_INFO.CARD_ADDRESSES);

    await waitFor(() => {
      expect(routeStorageState.saveSummaryCalls.length).toBeGreaterThan(0);
    });

    const lastCall = routeStorageState.saveSummaryCalls[routeStorageState.saveSummaryCalls.length - 1];
    expect(lastCall.manifestId).toBe("hash-1");
    expect(lastCall.routeName).toBe("A-1");
    expect(lastCall.summary).toMatchObject({
      stops: 1,
      vehicleMeters: expect.any(Number),
      walkMeters: expect.any(Number),
      totalMinutes: expect.any(Number),
      progressRatio: 1,
    });
    expect(Number.isNaN(Date.parse((lastCall.summary as { computedAt: string }).computedAt))).toBe(false);

    roadGraphState.graph = null;
    routeStorageState.saved = null;
  });
});

describe("SummaryPage over the address identity (TASK-BG-054)", () => {
  // One building written two ways at two pins: two legacy points, one canonical address.
  const rowsBuilding: RowData[] = [
    { [COLUMN_NAMES.SEQUENCE]: 1, [COLUMN_NAMES.STOP]: 1, [COLUMN_NAMES.LATITUDE]: -22.9, [COLUMN_NAMES.LONGITUDE]: -43.1, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A, 123, apto 1" },
    { [COLUMN_NAMES.SEQUENCE]: 2, [COLUMN_NAMES.STOP]: 1, [COLUMN_NAMES.LATITUDE]: -22.90015, [COLUMN_NAMES.LONGITUDE]: -43.1, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A 123 apto 2" },
  ];

  beforeEach(() => {
    uploaderState.routes = { "A-1": rowsBuilding };
    uploaderState.error = null;
    uploaderState.loading = false;
    roadGraphState.graph = null;
    routeStorageState.saveSummaryCalls = [];
    routeStorageState.migratedCalls = [];
  });

  it("migrates before displaying totals and rejects legacy summaries", async () => {
    routeStorageState.saved = {
      id: "route_saved",
      startPoint: { lat: -22.9, lng: -43.1 },
      stops: [{ id: "s1", order: 1, vehicleStop: { lat: -22.9, lng: -43.1 }, pointIds: ["pt_-22.90000,-43.10000", "pt_-22.90015,-43.10000"], radiusMeters: 30 }],
      config: { walkingSpeedKmh: 5, deliveryBaseSeconds: 40, deliveryPerPackageSeconds: 15, vehicleSpeedKmh: 25, autoRadiusMeters: 30 },
      createdAt: "2026-07-10T10:00:00.000Z",
    };
    renderPage();

    const addressesLabel = await screen.findByText(UI_LABELS.ROTEIRO_INFO.CARD_ADDRESSES);
    // The two legacy pins of the building were saved as ONE address before any total was shown.
    expect(routeStorageState.migratedCalls).toEqual([{ pointIds: [["addr:a|123"]] }]);
    expect(addressesLabel.nextElementSibling?.textContent).toBe("1");
    // Without the road graph nothing is persisted as summary: no total computed over the legacy points survives.
    expect(routeStorageState.saveSummaryCalls).toEqual([]);
    routeStorageState.saved = null;
  });
});

describe("pacotes sem localizacao no fim do Sumario (TASK-BG-057)", () => {
  beforeEach(() => {
    uploaderState.error = null;
    uploaderState.loading = false;
    roadGraphState.graph = null;
    routeStorageState.saved = null;
  });

  it("lists every unlocated package at the end of the route summary with its spreadsheet order and stop", () => {
    uploaderState.routes = {
      "A-1": [
        { [COLUMN_NAMES.SEQUENCE]: 1, [COLUMN_NAMES.STOP]: 1, [COLUMN_NAMES.LATITUDE]: -22.9, [COLUMN_NAMES.LONGITUDE]: -43.1, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua A, 123" },
        { [COLUMN_NAMES.SEQUENCE]: 7, [COLUMN_NAMES.STOP]: 4, [COLUMN_NAMES.LATITUDE]: "", [COLUMN_NAMES.LONGITUDE]: "", [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua B, 20" },
        { [COLUMN_NAMES.SEQUENCE]: 3, [COLUMN_NAMES.STOP]: 2, [COLUMN_NAMES.LATITUDE]: -10, [COLUMN_NAMES.LONGITUDE]: -40, [COLUMN_NAMES.DESTINATION_ADDRESS]: "Rua C, 30" },
      ],
    };
    renderPage();

    const LABELS = UI_LABELS.ADDRESS_IDENTITY;
    const notice = screen.getByRole("region", { name: LABELS.UNLOCATED_PACKAGES(2) });
    // In spreadsheet order, with Ordem and Parada to find each row in the table, and the reason in text.
    const items = within(notice)
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(items).toEqual([LABELS.UNLOCATED_ROW("3", "2", LABELS.UNLOCATED_REASONS.outside_area), LABELS.UNLOCATED_ROW("7", "4", LABELS.UNLOCATED_REASONS.missing)]);
    uploaderState.routes = { "A-1": rowsA1 };
  });
});
