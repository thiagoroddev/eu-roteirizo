/**
 * browser/components/LegInspector.tsx - Painel de inspeção detalhada de um trecho viário.
 *
 * Suporta modo contraído (pílula compacta de navegação no mapa com botões < e >)
 * e modo expandido com telemetria analítica completa e relatório para IA.
 */

import { useState } from "react";
import type { RouteLeg, LabStop, NormalizedDelivery, WalkLegBreakdown } from "../../core/types";
import type { WalkTotals } from "../../core/walkBreakdown";
import { Info, X, AlertTriangle, ArrowRight, Copy, Check, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, MapPin } from "lucide-react";
import { generateLegInspectionReport } from "../../core/exportReport";
import { copyToClipboard } from "../exportUtils";

export interface StopInspectionInfo {
  readonly stop: LabStop;
  readonly stopIndex: number;
  readonly totalStops: number;
  readonly activeAddressIndex?: number;
  readonly totalAddresses?: number;
  readonly walkDistanceMeters?: number;
  readonly walkDurationSeconds?: number;
  readonly activeDelivery?: NormalizedDelivery;
  readonly legFrom?: string;
  readonly legTo?: string;
  readonly walkingDistanceMeters?: number;
  readonly walkingDurationSeconds?: number;
  readonly isWalkingStreet?: boolean;
  readonly deliveryServiceSeconds?: number;
  readonly deliveryPackageCount?: number;
  readonly stopWalkMeters?: number;
  readonly stopWalkSeconds?: number;
  readonly stopServiceSeconds?: number;
  readonly stopOverheadSeconds?: number;
  readonly stopTotalSeconds?: number;
  readonly searchRadiusMeters?: number;
  readonly maxDistToAnchorMeters?: number;
  readonly streetNames?: readonly string[];
  /** Trecho focado como a conta usou: rede + trecho final de saída e de chegada (TASK-BG-043). */
  readonly walkLeg?: WalkLegBreakdown;
  /** Caminhada da parada como a conta usou: rede + trecho final e tempo a pé. */
  readonly stopWalk?: WalkTotals;
}

export interface LegInspectorProps {
  readonly leg: RouteLeg | null;
  readonly legIndex: number | null;
  readonly totalLegs?: number;
  readonly onPrevLeg?: () => void;
  readonly onNextLeg?: () => void;
  readonly onClose?: () => void;
  readonly initialExpanded?: boolean;
  readonly focusedStop?: StopInspectionInfo | null;
  readonly onPrevAddress?: () => void;
  readonly onNextAddress?: () => void;
  readonly onClearFocusedStop?: () => void;
  readonly onInspectStopAddresses?: () => void;
}

const formatDist = (meters?: number): string => {
  if (meters === undefined || isNaN(meters)) return "—";
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
};

const formatDuration = (seconds?: number): string => {
  if (seconds === undefined || isNaN(seconds) || !Number.isFinite(seconds)) return "—";
  const mins = Math.round(seconds / 60);
  if (seconds < 60) return `${Math.round(seconds)}s`;
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}min` : `${mins} min`;
};

const formatEstimatedMinutes = (seconds?: number): string => {
  if (seconds === undefined || isNaN(seconds) || !Number.isFinite(seconds)) return "—";
  const mins = (seconds / 60).toFixed(1);
  if (seconds < 60) {
    return `${mins} min (${Math.round(seconds)}s)`;
  }
  return `${mins} min`;
};

const formatNodeLabel = (id?: string | null): string => {
  if (!id) return "Partida / Retorno";
  if (id === "start-external") return "Partida 🚗";
  if (id.startsWith("stop_")) return `Parada #${id.replace("stop_", "")}`;
  if (id.startsWith("del_")) return `#${id.replace("del_", "")}`;
  return `#${id}`;
};

export const LegInspector = ({
  leg,
  legIndex,
  totalLegs,
  onPrevLeg,
  onNextLeg,
  onClose,
  initialExpanded = false,
  focusedStop,
  onPrevAddress,
  onNextAddress,
  onClearFocusedStop,
  onInspectStopAddresses,
}: LegInspectorProps) => {
  const [isExpanded, setIsExpanded] = useState(initialExpanded);
  const [isCopied, setIsCopied] = useState(false);

  // Se houver parada focada, exibe o painel de inspeção de parada com navegação entre endereços
  if (focusedStop) {
    const {
      stop,
      stopIndex,
      totalStops,
      activeAddressIndex,
      totalAddresses,
      activeDelivery,
      legFrom,
      legTo,
      walkingDistanceMeters,
      walkingDurationSeconds,
      isWalkingStreet = true,
      deliveryServiceSeconds,
      deliveryPackageCount,
      stopWalkMeters,
      stopWalkSeconds,
      stopServiceSeconds,
      stopOverheadSeconds,
      stopTotalSeconds,
      searchRadiusMeters,
      maxDistToAnchorMeters,
      streetNames,
      walkLeg,
      stopWalk,
    } = focusedStop;

    const activeAddrIdx = activeAddressIndex ?? 0;
    const totalAddr = totalAddresses ?? stop.deliveryIds.length;
    const hasPrevAddr = onPrevAddress !== undefined && activeAddrIdx > 0;
    const hasNextAddr = onNextAddress !== undefined && activeAddrIdx < totalAddr - 1;
    const finalStopWalkMeters = stopWalkMeters ?? focusedStop.walkDistanceMeters;
    const finalStopWalkSeconds = stopWalkSeconds ?? focusedStop.walkDurationSeconds;

    return (
      <div className="p-3 rounded-lg border border-border bg-card/95 backdrop-blur-md shadow-2xl text-xs space-y-2.5 select-none max-w-sm w-full animate-in fade-in duration-150">
        {/* Cabeçalho com Navegação de Endereços < > */}
        <div className="flex items-center justify-between border-b border-border pb-1.5">
          <div className="flex items-center gap-1.5 font-semibold text-foreground">
            <MapPin className="h-4 w-4 text-orange-500 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-foreground whitespace-nowrap">
              Inspeção da Parada #{stopIndex + 1}/{totalStops}
            </span>
            <div className="flex items-center gap-1 ml-1">
              <button
                type="button"
                onClick={onPrevAddress}
                disabled={!hasPrevAddr}
                aria-label="Endereço anterior"
                title="Endereço anterior na parada"
                className="p-1 rounded border border-border bg-background hover:bg-muted text-foreground disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <span className="font-mono text-xs px-0.5 whitespace-nowrap">
                Endereço #{activeAddrIdx + 1}/{totalAddr}
              </span>
              <button
                type="button"
                onClick={onNextAddress}
                disabled={!hasNextAddr}
                aria-label="Próximo endereço"
                title="Próximo endereço na parada"
                className="p-1 rounded border border-border bg-background hover:bg-muted text-foreground disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
              >
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onClearFocusedStop && (
              <button
                type="button"
                onClick={onClearFocusedStop}
                className="px-2 py-0.5 rounded border border-border bg-background hover:bg-muted text-primary text-[10px] font-semibold transition-colors cursor-pointer"
                title="Voltar para a navegação de trechos veiculares entre paradas"
              >
                Ver Trecho
              </button>
            )}
            {onClose && (
              <button type="button" onClick={onClose} className="rounded p-0.5 text-muted-foreground hover:bg-muted cursor-pointer" aria-label="Fechar inspeção">
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Trecho Pedestre De ➔ Para */}
        {legFrom && legTo && (
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] bg-muted/40 p-1.5 px-2 rounded">
            <span className="truncate max-w-[130px]" title={legFrom}>
              {legFrom}
            </span>
            <ArrowRight className="h-3 w-3 text-orange-500 flex-shrink-0" />
            <span className="truncate max-w-[130px]" title={legTo}>
              {legTo}
            </span>
          </div>
        )}

        {/* Métricas do Trecho a Pé do Endereço Focal: como a conta usou, rede + trecho final (TASK-BG-043) */}
        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-muted-foreground bg-muted/20 p-2 rounded">
          {walkLeg ? (
            <>
              <div>
                <span>Distância do trecho (rede + trecho final):</span> <strong className="text-foreground font-mono">{formatDist(walkLeg.totalMeters)}</strong>
              </div>
              <div>
                <span>Tempo do trecho:</span> <strong className="text-foreground font-mono">{formatDuration(walkLeg.totalSeconds)}</strong>
              </div>
              <div className="col-span-2 text-[10px]">
                <span>Pela rede{isWalkingStreet ? "" : " (estimada, linha reta/aérea)"}:</span> <strong className="text-foreground font-mono">{formatDist(walkLeg.networkMeters)}</strong>
                {walkLeg.finalLegFromMeters > 0 && (
                  <>
                    {" · "}
                    <span>Trecho final de saída (pino → rua):</span> <strong className="text-foreground font-mono">{formatDist(walkLeg.finalLegFromMeters)}</strong>
                  </>
                )}
                {walkLeg.finalLegToMeters > 0 && (
                  <>
                    {" · "}
                    <span>Trecho final de chegada (rua → pino):</span> <strong className="text-foreground font-mono">{formatDist(walkLeg.finalLegToMeters)}</strong>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div>
                <span>Distância de caminhada ({isWalkingStreet ? "malha viária" : "linha reta/aérea"}):</span>{" "}
                <strong className="text-foreground font-mono">{formatDist(walkingDistanceMeters)}</strong>
              </div>
              <div>
                <span>Tempo de caminhada:</span> <strong className="text-foreground font-mono">{formatDuration(walkingDurationSeconds)}</strong>
              </div>
            </>
          )}
          {deliveryPackageCount !== undefined && (
            <div>
              <span>Pacotes no endereço:</span> <strong className="text-foreground font-mono">📦 {deliveryPackageCount}</strong>
            </div>
          )}
          {deliveryServiceSeconds !== undefined && (
            <div>
              <span>Tempo de entrega:</span> <strong className="text-foreground font-mono">⏱️ {formatDuration(deliveryServiceSeconds)}</strong>
            </div>
          )}
        </div>

        {/* Vias Percorridas a Pé no Trecho */}
        {streetNames && streetNames.length > 0 && (
          <div className="text-[11px] bg-muted/30 p-1.5 px-2 rounded border border-border/50 text-muted-foreground">
            <span className="font-semibold text-foreground">Vias a pé:</span> <span className="text-foreground/90 font-medium italic">{streetNames.join(" ➔ ")}</span>
          </div>
        )}

        {/* Endereço / Notas do Endereço Ativo */}
        {activeDelivery && (
          <div className="text-[11px] text-muted-foreground px-1 space-y-0.5">
            <div>
              <span className="font-semibold text-foreground">Identificador:</span> #{activeDelivery.pointId ?? activeDelivery.importedSequence}
            </div>
            {activeDelivery.notes && (
              <div className="truncate max-w-sm text-foreground/80 font-medium" title={activeDelivery.notes}>
                {activeDelivery.notes}
              </div>
            )}
          </div>
        )}

        {/* Totais Consolidados da Parada */}
        <div className="border-t border-border pt-1.5 space-y-1 text-[11px] text-muted-foreground">
          <div className="font-semibold text-foreground text-[10px] uppercase tracking-wider">
            Totais da Parada #{stopIndex + 1} ({stop.deliveryIds.length} endereços · 📦 {stop.packageCount} pacotes)
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
            {stopWalk ? (
              <>
                <div>
                  <span>Caminhada total (rede + trecho final):</span> <strong className="text-foreground">{formatDist(stopWalk.totalMeters)}</strong>
                </div>
                <div>
                  <span>Tempo a pé:</span> <strong className="text-foreground">{formatDuration(stopWalk.walkingSeconds)}</strong>
                </div>
                <div>
                  <span>Pela rede:</span> <strong className="text-foreground">{formatDist(stopWalk.networkMeters)}</strong>
                </div>
                <div>
                  <span>Trecho final (pino ↔ rua):</span> <strong className="text-foreground">{formatDist(stopWalk.finalLegMeters)}</strong>
                </div>
              </>
            ) : (
              <>
                <div>
                  <span>Caminhada estimada (linha reta/aérea):</span> <strong className="text-foreground">{formatDist(finalStopWalkMeters)}</strong>
                </div>
                <div>
                  <span>Tempo a pé:</span> <strong className="text-foreground">{formatDuration(finalStopWalkSeconds)}</strong>
                </div>
              </>
            )}
            <div>
              <span>Tempo de entrega:</span> <strong className="text-foreground">{formatDuration(stopServiceSeconds)}</strong>
            </div>
            <div>
              <span>Tempo de parada (veículo):</span> <strong className="text-foreground">{formatDuration(stopOverheadSeconds)}</strong>
            </div>
            <div className="col-span-2 pt-0.5 border-t border-border/50 flex items-center justify-between text-foreground font-medium text-[11px]">
              <span>Tempo total na parada:</span>
              <strong className="font-mono text-emerald-600 dark:text-emerald-400">{formatDuration(stopTotalSeconds)}</strong>
            </div>
            <div>
              <span>Raio configurado:</span> <strong className="text-foreground">{searchRadiusMeters ?? 150} m</strong>
            </div>
            <div>
              <span>Mais distante da âncora:</span> <strong className="text-foreground">{formatDist(maxDistToAnchorMeters)}</strong>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!leg || legIndex === null) return null;

  const total = totalLegs ?? 1;
  const hasPrev = onPrevLeg !== undefined && legIndex > 0;
  const hasNext = onNextLeg !== undefined && legIndex < total - 1;

  const fromLabel = leg.fromDeliveryId ? formatNodeLabel(leg.fromDeliveryId) : "Partida 🚗";
  const toLabel = leg.toDeliveryId ? formatNodeLabel(leg.toDeliveryId) : "Retorno 🏁";
  const isEstimated = leg.streetNames?.includes("Conexão Geodésica Estimada") || leg.status !== "connected";

  // 1. Modo Contraído: Pílula compacta para navegação rápida sobre o mapa
  if (!isExpanded) {
    return (
      <div className="p-1.5 px-2.5 rounded-lg border border-border bg-card/95 backdrop-blur-md shadow-xl flex items-center gap-2 text-xs select-none">
        {/* Controles de Navegação < Trecho X/Y > */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onPrevLeg}
            disabled={!hasPrev}
            aria-label="Trecho anterior"
            title="Navegar para o trecho anterior"
            className="p-1 rounded border border-border bg-background hover:bg-muted text-foreground disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="font-semibold text-foreground text-[11px] whitespace-nowrap px-1 font-mono">
            #{legIndex + 1}/{total}
          </span>
          <button
            type="button"
            onClick={onNextLeg}
            disabled={!hasNext}
            aria-label="Próximo trecho"
            title="Navegar para o próximo trecho"
            className="p-1 rounded border border-border bg-background hover:bg-muted text-foreground disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Resumo De ➔ Para */}
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground border-l border-border pl-2">
          <span className="truncate max-w-[85px] text-foreground font-medium" title={leg.fromDeliveryId ?? "Ponto de Partida"}>
            {fromLabel}
          </span>
          <ArrowRight className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          <span className="truncate max-w-[85px] text-foreground font-medium" title={leg.toDeliveryId ?? "Retorno à Base"}>
            {toLabel}
          </span>
          <span className="border-l border-border pl-1.5 text-foreground font-semibold">{(leg.vehicleDistanceMeters / 1000).toFixed(2)} km</span>
          <span className="text-muted-foreground text-[10px]">({formatEstimatedMinutes(leg.vehicleDurationSeconds)})</span>
        </div>

        {/* Botão de Inspecionar Endereços da Parada, Expansão e Fechar */}
        <div className="flex items-center gap-1 border-l border-border pl-1.5 ml-auto">
          {onInspectStopAddresses && (
            <button
              type="button"
              onClick={onInspectStopAddresses}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 text-[10px] font-medium transition-colors cursor-pointer"
              title="Inspecionar endereços a pé desta parada"
            >
              <MapPin className="h-3 w-3" />
              <span>Endereços</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer text-[10px] font-medium"
            title="Expandir detalhes técnicos do trecho"
          >
            <span>Detalhes</span>
            <ChevronUp className="h-3 w-3" />
          </button>
          {onClose && (
            <button type="button" onClick={onClose} className="rounded p-0.5 text-muted-foreground hover:bg-muted cursor-pointer" aria-label="Fechar inspeção">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // 2. Modo Expandido: Card rico com todas as métricas analíticas e vias
  return (
    <div className="p-3 rounded-lg border border-border bg-card shadow-2xl space-y-2.5 text-xs max-w-md w-full animate-in fade-in duration-150">
      {/* Cabeçalho com Navegação Integrada e Ações */}
      <div className="flex items-center justify-between border-b border-border pb-2">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          <Info className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onPrevLeg}
              disabled={!hasPrev}
              aria-label="Trecho anterior"
              title="Trecho anterior"
              className="p-0.5 rounded border border-border bg-background hover:bg-muted disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronLeft className="h-3 w-3" />
            </button>
            <span className="font-mono text-xs">
              Trecho #{legIndex + 1}/{total}
            </span>
            <button
              type="button"
              onClick={onNextLeg}
              disabled={!hasNext}
              aria-label="Próximo trecho"
              title="Próximo trecho"
              className="p-0.5 rounded border border-border bg-background hover:bg-muted disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={async () => {
              const text = generateLegInspectionReport(leg, legIndex);
              const ok = await copyToClipboard(text);
              if (ok) {
                setIsCopied(true);
                setTimeout(() => setIsCopied(false), 2000);
              }
            }}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer text-[10px]"
            title="Copiar dados deste trecho em Markdown para IA"
          >
            {isCopied ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
            <span>{isCopied ? "Copiado!" : "Copiar"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer text-[10px]"
            title="Recolher para modo compacto"
          >
            <span>Recolher</span>
            <ChevronDown className="h-3 w-3" />
          </button>

          {onClose && (
            <button type="button" onClick={onClose} className="rounded p-0.5 text-muted-foreground hover:bg-muted cursor-pointer" aria-label="Fechar inspeção">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Trajeto De ➔ Para */}
      <div className="flex items-center justify-between gap-2 font-mono text-[11px] bg-muted/40 p-2 rounded">
        <span className="truncate">{leg.fromDeliveryId ?? "Ponto de Partida 🚗"}</span>
        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
        <span className="truncate">{leg.toDeliveryId ?? "Retorno à Base 🏁"}</span>
      </div>

      {/* Botão de Ação Rápida para Inspecionar Endereços da Parada de Destino (se for parada agrupada) */}
      {onInspectStopAddresses && (
        <button
          type="button"
          onClick={onInspectStopAddresses}
          className="w-full py-1.5 px-2.5 rounded border border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <MapPin className="h-3.5 w-3.5 text-orange-500" />
          <span>Inspecionar Endereços desta Parada a Pé</span>
        </button>
      )}

      {/* Grid de Métricas Principais */}
      <div className="grid grid-cols-2 gap-2 text-muted-foreground text-[11px]">
        <div>
          <span>Distância de veículo ({isEstimated ? "linha reta/aérea" : "malha viária"}):</span>{" "}
          <strong className="text-foreground font-mono">
            {(leg.vehicleDistanceMeters / 1000).toFixed(2)} km ({leg.vehicleDistanceMeters.toFixed(0)}m)
          </strong>
        </div>
        <div>
          <span>Tempo estimado:</span> <strong className="text-foreground font-mono">{formatEstimatedMinutes(leg.vehicleDurationSeconds)}</strong>
        </div>
        {leg.toDeliveryId && leg.walkDistanceMeters + (leg.accessWalkMeters ?? 0) > 0 && (
          // O veículo para na via (âncora); o trecho a pé até o pino é caminhada, não veículo: rede até o ponto em
          // frente ao endereço + trecho final até o pino (TASK-BG-035, TASK-BG-043).
          <div className="col-span-2">
            <span>Caminhada da âncora ao endereço:</span> <strong className="text-foreground font-mono">{Math.round(leg.walkDistanceMeters + (leg.accessWalkMeters ?? 0))} m (ida e volta)</strong>
            {leg.accessWalkMeters !== undefined && (
              <span className="text-[10px]">
                {" "}
                (rede {Math.round(leg.walkDistanceMeters)} m · trecho final {Math.round(leg.accessWalkMeters)} m)
              </span>
            )}
          </div>
        )}
        <div>
          <span>Pontos no traçado:</span> <strong className="text-foreground font-mono">{leg.vehiclePathCoordinates.length}</strong>
        </div>
        <div>
          <span>Status:</span>{" "}
          <strong className={isEstimated ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}>
            {leg.streetNames?.includes("Conexão Geodésica Estimada") ? "Estimativa Geodésica (Linha Reta)" : leg.status === "connected" ? "Conectado à via" : "Estimado"}
          </strong>
        </div>
      </div>

      {/* Nomes das Vias */}
      {leg.streetNames && leg.streetNames.length > 0 && (
        <div className="text-[11px] text-muted-foreground bg-muted/20 p-2 rounded">
          <span className="font-medium text-foreground">Vias percorridas: </span>
          <span>{leg.streetNames.join(" ➔ ")}</span>
        </div>
      )}

      {/* Avisos Técnicos de Traçado */}
      {leg.streetNames?.includes("Conexão Geodésica Estimada") && (
        <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] flex items-start gap-1.5 font-medium">
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-500 flex-shrink-0" />
          <span>Malha viária OSM não carregada para esta região: este trecho é uma linha reta aproximada.</span>
        </div>
      )}

      {leg.vehiclePathCoordinates.length <= 1 && (
        <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] flex items-start gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-600 flex-shrink-0" />
          <span>Trecho sem geometria detalhada na malha (conexão direta entre os pontos de entrega).</span>
        </div>
      )}
    </div>
  );
};
