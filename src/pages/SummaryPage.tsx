import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import { RouteTable } from "../components/RouteTable";
import { RouteSimpleTable } from "../components/RouteSimpleTable";
import { OriginalInfo } from "../components/summary/OriginalInfo";
import { PlannedRouteInfo } from "../components/summary/PlannedRouteInfo";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { MapModeToggle, MODE_QUERY_PARAM, MODE_QUERY_ROTEIRO, type MapMode } from "../components/map/MapModeToggle";
import { useManifestFromUrl } from "../hooks/useManifestFromUrl";
import { useDeliverySettings } from "../contexts/DeliverySettingsContext";
import { useRoadGraph } from "../hooks/useRoadGraph";
import { saveRoteiroSummary } from "../services/routeStorage";
import { openAddressRoute } from "../services/addressRoute";
import { normalizeAddressImport } from "../utils/addressImport";
import { pedestrianGraph } from "../utils/routing/pedestrian";
import { plannedRouteTotals } from "../utils/routing/estimates";
import { plannedRouteStatus, getRoteiroPresentation } from "../utils/routing/status";
import { assignedPointIds } from "../utils/routing/selectors";
import { packagesByTypeFromPoints } from "../utils/markers/roteiroModels";
import { getVehicleType } from "../utils/formatters";
import { cn } from "@/lib/utils";
import type { RowData } from "../types";
import type { PlannedRoute, RoteiroSummary } from "../types/routing";
import { COLUMN_NAMES } from "../constants";
import { UI_LABELS } from "../constants/uiLabels";

/**
 * SummaryPage - the Sumário focus screen (TASK-RF-022.4, fluxo §15.1,
 * `4-detalhes-sumario.png`). Reached from a route chip in the Rotas tab via
 * `/sumario?romaneio={id}&rota={name}`; the bottom nav is hidden (FocusShell)
 * and the header back arrow returns to Rotas.
 *
 * Redesenhada na TASK-REF-017: duas seções — **Info Original** (dados do
 * romaneio, `OriginalInfo`) e **Info Meu Roteiro** (totais do roteiro salvo,
 * `PlannedRouteInfo`) — alternadas pelo MESMO toggle do mapa. Abre em "Meu
 * Roteiro" quando a rota já tem roteiro; sem roteiro o segmento fica desabilitado
 * e o CTA "Criar Roteiro" convida. "Ver no Mapa" SEGUE o toggle (leva
 * `&modo=roteiro` — TASK-RF-006.2 — quando se está vendo o roteiro).
 */
function SummaryPage() {
  const navigate = useNavigate();
  const { manifestId, routeName, routes, loading, error, availableCols, isSingleRoute, currentRows } = useManifestFromUrl();
  const { settings: deliverySettings } = useDeliverySettings();

  const [showTable, setShowTable] = useState(false);
  const [showSimpleTable, setShowSimpleTable] = useState(false);

  /** The saved roteiro of THIS route (RF-008) — adapts the button and feeds
      the "Info Meu Roteiro" section. Null while loading or none saved. */
  const [savedRoteiro, setSavedRoteiro] = useState<PlannedRoute | null>(null);
  /** O roteiro salvo não pôde ser convertido para endereços (TASK-BG-054): a seção mostra o erro. */
  const [openFailed, setOpenFailed] = useState(false);

  /** Endereços canônicos do romaneio atual (TASK-BG-054): um ponto por endereço, memoizados uma vez e
      reusados pelos totais, o estado do roteiro e a ordenação da tabela. */
  const imported = useMemo(() => normalizeAddressImport(currentRows), [currentRows]);
  const points = imported.points;
  /** Pacotes que não entram no roteiro, na ordem da planilha, com Ordem e Parada para achar a linha na tabela (TASK-BG-057). */
  const unlocatedRows = useMemo(
    () =>
      imported.pending
        .flatMap((address) =>
          address.occurrences.map((occurrence) => ({
            key: occurrence.packageId,
            sequence: String(occurrence.row[COLUMN_NAMES.SEQUENCE] ?? "").trim(),
            stop: String(occurrence.row[COLUMN_NAMES.STOP] ?? "").trim(),
            reason: occurrence.coordinateStatus === "valid" ? "missing" : occurrence.coordinateStatus,
          }))
        )
        .sort((a, b) => (Number(a.sequence) || Infinity) - (Number(b.sequence) || Infinity)),
    [imported]
  );

  /** Abre o roteiro já na identidade de endereço, migrando e gravando ANTES de qualquer total. Só depois
      das linhas carregadas: migrar contra um romaneio ainda vazio esvaziaria o roteiro. */
  const rowsReady = !loading && currentRows.length > 0;
  useEffect(() => {
    if (!manifestId || !routeName || !rowsReady) return;
    let cancelled = false;
    void openAddressRoute(manifestId, routeName, imported).then((opened) => {
      if (cancelled) return;
      setOpenFailed(opened.status === "error");
      setSavedRoteiro(opened.status === "ready" ? opened.route : null);
    });
    return () => {
      cancelled = true;
    };
  }, [manifestId, routeName, rowsReady, imported]);

  /** Seção visível (REF-017). `null` = o usuário ainda não escolheu → segue o
      dado: abre em "Meu Roteiro" quando a rota já tem roteiro salvo. Como o
      `savedRoteiro` chega assíncrono, derivar (em vez de efeito) evita o flash. */
  const [pickedMode, setPickedMode] = useState<MapMode | null>(null);
  const infoMode: MapMode = pickedMode ?? (savedRoteiro ? "roteiro" : "original");

  /** Grafo de ruas (RF-006.7/TASK-BG-014): carregado só quando a seção Meu
      Roteiro está em foco com um roteiro salvo — cache-first (IndexedDB 7d),
      igual ao mapa (`useRoadGraph`), então uma área já visitada no mapa não
      bate na rede de novo aqui. Sem grafo, os totais caem para linha reta
      (nunca bloqueia a tela) — é a MESMA fonte que o painel do mapa usa, então
      as duas telas não podem mais divergir. */
  const { graph } = useRoadGraph(points, infoMode === "roteiro" && savedRoteiro !== null);
  const pedGraph = useMemo(() => (graph ? pedestrianGraph(graph) : null), [graph]);
  /** Se os totais mostrados vieram do grafo (ruas reais) ou da reta — decide a legenda. */
  const viaStreets = graph !== null;

  const roteiroInfo = useMemo(() => {
    if (!savedRoteiro || savedRoteiro.stops.length === 0) return null;
    // Delivery times come from the GLOBAL preference (RF-007.2), not the stored route.
    return plannedRouteTotals({ ...savedRoteiro, config: { ...savedRoteiro.config, ...deliverySettings } }, points, { graph, pedGraph });
  }, [savedRoteiro, points, deliverySettings, graph, pedGraph]);

  /** Estado do roteiro (rascunho × completo) e quantos pacotes são comerciais
      DENTRO dele — ambos derivados dos pontos do romaneio atual (REF-017). */
  const roteiroFacts = useMemo(() => {
    if (!savedRoteiro) return null;
    const assigned = assignedPointIds(savedRoteiro.stops);
    const committed = points.filter((point) => assigned.has(point.id));
    return {
      // `deliveredRatio` fica de fora até a RF-009 registrar entregas concluídas.
      status: plannedRouteStatus(savedRoteiro, points),
      packages: committed.reduce((sum, point) => sum + point.packageCount, 0),
      commercialPackages: packagesByTypeFromPoints(committed).commercial,
    };
  }, [savedRoteiro, points]);

  /** Persiste o resumo do roteiro quando calculado com a malha viária real (RF-61 / TASK-RF-047). */
  useEffect(() => {
    if (!manifestId || !routeName || !savedRoteiro || !roteiroInfo || !viaStreets || !roteiroFacts) return;
    const summary: RoteiroSummary = {
      stops: roteiroInfo.vehicleStops,
      vehicleMeters: Math.round(roteiroInfo.distanceVehicleKm * 1000),
      walkMeters: Math.round(roteiroInfo.distanceWalkKm * 1000),
      totalMinutes: Math.round(roteiroInfo.timeTotalMin),
      progressRatio: roteiroFacts.status.ratio,
      computedAt: new Date().toISOString(),
    };
    void saveRoteiroSummary(manifestId, routeName, summary);
  }, [manifestId, routeName, savedRoteiro, roteiroInfo, viaStreets, roteiroFacts]);

  /** Linhas ordenadas pela sequência do roteiro planejado (ordem das paradas e entregas). */
  const roteiroRows = useMemo(() => {
    if (!savedRoteiro || savedRoteiro.stops.length === 0) return currentRows;
    const pointMap = new Map(points.map((p) => [p.id, p]));
    const sortedStops = [...savedRoteiro.stops].sort((a, b) => a.order - b.order);
    const result: RowData[] = [];
    let seq = 1;
    for (const stop of sortedStops) {
      for (const pid of stop.pointIds) {
        const pt = pointMap.get(pid);
        if (!pt) continue;
        for (const pkg of pt.packages) {
          result.push({
            ...pkg.rawData,
            [COLUMN_NAMES.STOP]: stop.order,
            [COLUMN_NAMES.SEQUENCE]: seq++,
          });
        }
      }
    }
    return result;
  }, [savedRoteiro, currentRows, points]);

  const displayedSimpleRows = infoMode === "roteiro" ? roteiroRows : currentRows;

  // A malformed URL has nothing to show — go back to the saved list.
  if (!manifestId || !routeName) return <Navigate to="/rotas" replace />;

  const mapAvailable = !!(availableCols?.includes(COLUMN_NAMES.LATITUDE) && availableCols?.includes(COLUMN_NAMES.LONGITUDE));
  const vehicleType = getVehicleType(currentRows, availableCols);
  /** Link do mapa; `roteiro` decide se abre em Meu roteiro (`&modo=roteiro`). */
  const mapHref = (roteiro: boolean): string => `/mapa?romaneio=${encodeURIComponent(manifestId)}&rota=${encodeURIComponent(routeName)}${roteiro ? `&${MODE_QUERY_PARAM}=${MODE_QUERY_ROTEIRO}` : ""}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      {loading && (
        <div className="flex items-center justify-center gap-2 py-10 text-primary">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden />
          <span className="text-sm">{UI_LABELS.FILE_UPLOADER.LOADING}</span>
        </div>
      )}

      {error && <div className="m-2 rounded-md border border-destructive bg-destructive/10 p-3 text-center font-semibold text-destructive">{error}</div>}

      {!loading && !error && routes && (
        <>
          {/* Identidade: nome da rota + ESTADO do roteiro (smoke 19/07 — este era
              o lugar certo; antes vazava um "Sem dados" do tipo de veículo). */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{routeName}</h2>
            {(() => {
              const presentation = getRoteiroPresentation(roteiroFacts?.status);
              if (presentation.kind === "none") {
                return <Badge variant="outline">{presentation.label}</Badge>;
              }
              return (
                <>
                  <Badge
                    variant={presentation.badgeVariant}
                    className={cn(
                      presentation.kind === "building" && "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
                      presentation.kind === "executing" && "bg-primary/15 text-primary border-primary/30"
                    )}
                  >
                    {presentation.label}
                  </Badge>
                  {presentation.kind === "building" && presentation.coverageText && <span className="text-xs text-muted-foreground">{presentation.coverageText}</span>}
                </>
              );
            })()}
          </div>

          {/* Toggle Info Original × Info Meu Roteiro (REF-017) — o MESMO controle
              do mapa, com textos próprios. Desabilita o roteiro quando não há. */}
          <div className="mb-4 flex justify-center">
            <MapModeToggle
              mode={infoMode}
              onModeChange={setPickedMode}
              roteiroEnabled={savedRoteiro !== null}
              originalLabel={UI_LABELS.ROUTE_SUMMARY.SECTION_ORIGINAL}
              roteiroLabel={UI_LABELS.ROUTE_SUMMARY.SECTION_ROTEIRO}
              ariaLabel={UI_LABELS.ROUTE_SUMMARY.TOGGLE_ARIA}
              disabledHint={UI_LABELS.ROUTE_SUMMARY.NO_ROTEIRO_YET}
            />
          </div>

          {/* Pendências e falha de abertura (TASK-BG-054): nenhum pacote some calado. */}
          {openFailed && (
            <p role="alert" className="mb-4 rounded-md border border-destructive bg-destructive/10 p-3 text-center text-sm font-semibold text-destructive">
              {UI_LABELS.ADDRESS_IDENTITY.ROUTE_MIGRATION_FAILED}
            </p>
          )}

          {infoMode === "roteiro" ? (
            <PlannedRouteInfo info={roteiroInfo} packages={roteiroFacts?.packages ?? 0} commercialPackages={roteiroFacts?.commercialPackages ?? 0} viaStreets={viaStreets} />
          ) : (
            <OriginalInfo rows={currentRows} availableCols={availableCols} isSingleRoute={isSingleRoute} vehicleType={vehicleType} />
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {/* "Ver no Mapa" SEGUE o toggle (REF-017): leva ao modo que está sendo visto. */}
            <Button disabled={!mapAvailable} title={mapAvailable ? undefined : UI_LABELS.ROUTE_SUMMARY.NO_COORDINATES} onClick={() => navigate(mapHref(infoMode === "roteiro"))}>
              {mapAvailable ? UI_LABELS.ROUTE_SUMMARY.VIEW_ON_MAP : UI_LABELS.ROUTE_SUMMARY.NO_COORDINATES}
            </Button>

            {/* Sem roteiro, o CTA de criação é o convite (o segmento fica desabilitado). */}
            {!savedRoteiro && (
              <Button variant="outline" disabled={!mapAvailable} title={mapAvailable ? undefined : UI_LABELS.ROUTE_SUMMARY.NO_COORDINATES} onClick={() => navigate(mapHref(true))}>
                {UI_LABELS.ROUTE_SUMMARY.CREATE_ROTEIRO}
              </Button>
            )}

            {infoMode === "roteiro" && (
              <Button variant="outline" onClick={() => setShowSimpleTable(true)}>
                {UI_LABELS.ROUTE_SUMMARY.ROTEIRO_TABLE}
              </Button>
            )}
            {infoMode === "original" && (
              <Button variant="outline" onClick={() => setShowTable(true)}>
                {UI_LABELS.ROUTE_SUMMARY.ORIGINAL_TABLE}
              </Button>
            )}
          </div>

          {/* No fim do Sumário (TASK-BG-057): cada pacote que não entra no roteiro, com Ordem e Parada da planilha
              para achá-lo na tabela e o motivo em texto. Nenhum pacote some calado. */}
          {unlocatedRows.length > 0 && (
            <section
              aria-label={UI_LABELS.ADDRESS_IDENTITY.UNLOCATED_PACKAGES(unlocatedRows.length)}
              className="mt-6 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400"
            >
              <p className="font-medium">{UI_LABELS.ADDRESS_IDENTITY.UNLOCATED_PACKAGES(unlocatedRows.length)}</p>
              <ul className="mt-1 list-disc pl-5">
                {unlocatedRows.map((row) => (
                  <li key={row.key}>{UI_LABELS.ADDRESS_IDENTITY.UNLOCATED_ROW(row.sequence, row.stop, UI_LABELS.ADDRESS_IDENTITY.UNLOCATED_REASONS[row.reason])}</li>
                ))}
              </ul>
            </section>
          )}

          {showTable && <RouteTable selectedRoute={routeName} rows={currentRows} onClose={() => setShowTable(false)} />}
          {showSimpleTable && <RouteSimpleTable rows={displayedSimpleRows} selectedRoute={routeName} onClose={() => setShowSimpleTable(false)} />}
        </>
      )}
    </div>
  );
}

export default SummaryPage;
