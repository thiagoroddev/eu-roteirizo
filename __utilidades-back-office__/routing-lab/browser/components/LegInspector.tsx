/**
 * browser/components/LegInspector.tsx - Painel de inspeção detalhada de um trecho viário.
 *
 * Suporta modo contraído (pílula compacta de navegação no mapa com botões < e >)
 * e modo expandido com telemetria analítica completa e relatório para IA.
 */

import { useState, useEffect } from "react";
import type { ObservedTravelPath, ObservedTravelSample, RouteLeg, LabStop, NormalizedDelivery, WalkLegBreakdown, Coordinate } from "../../core/types";
import type { WalkTotals } from "../../core/walkBreakdown";
import { Info, X, AlertTriangle, Copy, Check, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, MapPin, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateLegInspectionReport } from "../../core/exportReport";
import { formatDuration } from "../../core/formatDuration";
import { fingerprintObservedTravelPath, isObservedTravelLegEligible, type ObservedTravelSampleInput } from "../../core/observedTravelTime";
import { compareKinematicLeg, REFERENCE_MOTORCYCLE_PROFILE } from "../../core/kinematicTravelTime";
import { ObservedTravelDialog } from "./ObservedTravelDialog";
import { situacaoDoTrecho } from "../../core/legSituation";
import { copyToClipboard } from "../exportUtils";
import { haversine } from "../../../../src/utils/routing/geo";
import { LAB_LABELS } from "../labels";

import { formatDist, formatFriendlyAddress } from "./labMapPopups";
import { TIME_EVENT_LABELS, timeBreakdownLines, VALHALLA_SIGNALS_NOTE } from "../../core/timeAudit";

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
  readonly legFromCoordinate?: Coordinate;
  readonly legToCoordinate?: Coordinate;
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
  readonly onToggleExpandStop?: (stopId: string) => void;
  readonly isStopExpanded?: boolean;
  readonly fromLabelOverride?: string;
  readonly toLabelOverride?: string;
  readonly observedTravelSamples?: readonly ObservedTravelSample[];
  readonly observedTravelPaths?: readonly ObservedTravelPath[];
  readonly onSaveObservedTravelSample?: (sample: ObservedTravelSampleInput) => void | Promise<void>;
  readonly onDeleteObservedTravelSample?: (measurementId: string) => void | Promise<void>;
  readonly stopOverheadSeconds?: number;
  readonly walkingSpeedMps?: number;
}

const formatEstimatedMinutes = (seconds?: number): string => {
  if (seconds === undefined || isNaN(seconds) || !Number.isFinite(seconds)) return "—";
  const mins = (seconds / 60).toFixed(1);
  if (seconds < 60) {
    return `${mins} min (${Math.round(seconds)}s)`;
  }
  return `${mins} min`;
};

const kinematicNumber = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const formatKinematicValue = (value: number | null, unit: string): string => (value === null ? "—" : kinematicNumber.format(value) + " " + unit);

const googleMapsDirectionsUrl = (origin: Coordinate, destination: Coordinate, travelMode: "walking" | "driving"): string => {
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    travelmode: travelMode,
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
};

const formatNodeLabel = (id?: string | null): string => {
  if (!id) return "Partida / Retorno";
  if (id === "start-external") return "Partida 🚗";
  if (id.startsWith("stop_")) return `Parada #${id.replace("stop_", "")}`;
  if (id.startsWith("del_addr:")) return formatFriendlyAddress(id.replace("del_addr:", ""));
  if (id.startsWith("del_")) return formatFriendlyAddress(id.replace("del_", ""));
  if (id.startsWith("addr:")) return formatFriendlyAddress(id);
  return formatFriendlyAddress(id);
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
  onToggleExpandStop,
  isStopExpanded = false,
  fromLabelOverride,
  toLabelOverride,
  observedTravelSamples = [],
  observedTravelPaths = [],
  onSaveObservedTravelSample,
  onDeleteObservedTravelSample,
  stopOverheadSeconds,
  walkingSpeedMps,
}: LegInspectorProps) => {
  const [isExpanded, setIsExpanded] = useState(initialExpanded);
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    setIsExpanded(initialExpanded);
  }, [initialExpanded]);

  // Se houver parada focada, exibe o painel de inspeção de parada com navegação entre endereços
  if (focusedStop) {
    const {
      stop,
      stopIndex,
      totalStops,
      activeAddressIndex,
      totalAddresses,
      legFrom,
      legTo,
      legFromCoordinate,
      legToCoordinate,
      walkingDistanceMeters,
      walkingDurationSeconds,
      isWalkingStreet = true,
      streetNames,
      walkLeg,
    } = focusedStop;

    const activeAddrIdx = activeAddressIndex ?? 0;
    const totalAddr = totalAddresses ?? stop.deliveryIds.length;
    const hasPrevAddr = onPrevAddress !== undefined && activeAddrIdx > 0;
    const hasNextAddr = onNextAddress !== undefined && activeAddrIdx < totalAddr - 1;

    return (
      <div className="h-[460px] p-3 rounded-lg border border-border bg-card/95 backdrop-blur-md shadow-2xl text-xs flex flex-col select-none max-w-sm w-full animate-in fade-in duration-150">
        {/* Cabeçalho com Título, Ações e Navegação de Endereços */}
        <div className="border-b border-border pb-2 space-y-1.5 shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-foreground min-w-0">
              <MapPin className="h-4 w-4 text-orange-500 shrink-0" aria-hidden="true" />
              <div className="flex items-baseline gap-1 truncate">
                <span className="text-xs font-semibold text-foreground">
                  Trecho a Pé #{activeAddrIdx + 1}/{totalAddr}
                </span>
                <span className="text-[10px] text-muted-foreground font-normal">
                  (Parada #{stopIndex + 1}/{totalStops})
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {onToggleExpandStop && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onToggleExpandStop(stop.id)}
                  className="h-6 px-2 text-[10px] font-semibold text-orange-600 dark:text-orange-400 border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/20"
                  title={isStopExpanded ? "Reagrupar paradas no mapa" : "Desagrupar paradas no mapa"}
                >
                  {isStopExpanded ? "Reagrupar" : "Desagrupar"}
                </Button>
              )}
              {onClearFocusedStop && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onClearFocusedStop}
                  className="h-6 px-2 text-[10px] font-semibold text-primary"
                  title="Voltar para a navegação de trechos veiculares entre paradas"
                >
                  Ver Trecho
                </Button>
              )}
              {onClose && (
                <Button type="button" variant="ghost" size="icon" onClick={onClose} className="h-6 w-6 text-muted-foreground hover:text-foreground" aria-label="Fechar inspeção">
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>

          {/* Navegação entre endereços da parada */}
          <div className="flex items-center justify-between bg-muted/30 px-2 py-1 rounded text-[11px]">
            <span className="text-muted-foreground font-medium">Navegação:</span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={onPrevAddress}
                disabled={!hasPrevAddr}
                aria-label="Endereço anterior"
                title="Endereço anterior na parada"
                className="h-5 w-5 rounded"
              >
                <ChevronLeft className="h-3 w-3" />
              </Button>
              <span className="font-mono text-xs px-1 whitespace-nowrap text-foreground font-medium">
                Trecho #{activeAddrIdx + 1}/{totalAddr}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={onNextAddress}
                disabled={!hasNextAddr}
                aria-label="Próximo endereço"
                title="Próximo endereço na parada"
                className="h-5 w-5 rounded"
              >
                <ChevronRight className="h-3 w-3" />
              </Button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0 space-y-2.5 pr-1 pt-2.5">
          {/* Trecho Pedestre De ➔ Para (empilhados verticalmente sem truncamento) */}
          {legFrom && legTo && (
            <div className="bg-muted/40 p-2 rounded space-y-1.5 text-xs border border-border/40 font-mono">
              <div className="flex items-start gap-1.5 leading-tight text-foreground">
                <span className="shrink-0">{activeAddrIdx === 0 ? "🚗" : "📍"}</span>
                <span className="font-medium break-words">{legFrom}</span>
              </div>
              <div className="flex items-start gap-1.5 leading-tight text-foreground">
                <span className="shrink-0 text-emerald-600 dark:text-emerald-400">➔</span>
                <span className="font-medium break-words">{legTo}</span>
              </div>
            </div>
          )}

          {legFromCoordinate && legToCoordinate && (
            <Button asChild variant="outline" size="sm" className="w-full h-7 text-[10px] font-semibold">
              <a href={googleMapsDirectionsUrl(legFromCoordinate, legToCoordinate, "walking")} target="_blank" rel="noopener noreferrer" title="Abrir trajeto a pé no Google Maps em uma nova aba">
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>Comparar no Google Maps</span>
              </a>
            </Button>
          )}

          {/* Métricas do Trecho a Pé do Endereço Focal: como a conta usou, rede + trecho final (TASK-BG-043) */}
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-muted-foreground bg-muted/20 p-2 rounded">
            {walkLeg ? (
              (() => {
                const totalSec = Math.round(walkLeg.totalSeconds);
                const netSec = Math.round((walkLeg.networkMeters / (walkLeg.totalMeters || 1)) * walkLeg.totalSeconds);
                const fromSec = walkLeg.finalLegFromMeters > 0 ? Math.round((walkLeg.finalLegFromMeters / (walkLeg.totalMeters || 1)) * walkLeg.totalSeconds) : 0;
                const toSec = walkLeg.finalLegToMeters > 0 ? Math.max(0, totalSec - netSec - fromSec) : 0;

                return (
                  <>
                    <div>
                      <span>Distância total do trecho:</span> <strong className="text-foreground font-mono">{formatDist(walkLeg.totalMeters)}</strong>
                    </div>
                    <div>
                      <span>Tempo total do trecho:</span> <strong className="text-foreground font-mono">{formatDuration(walkLeg.totalSeconds)}</strong>
                    </div>
                    <div className="col-span-2 text-[10px] space-y-0.5 border-t border-border/30 pt-1 mt-0.5">
                      {walkLeg.finalLegFromMeters > 0 && (
                        <div>
                          <span>• Saída (pino ➔ rua):</span> <strong className="text-foreground font-mono">{formatDist(walkLeg.finalLegFromMeters)}</strong> ({formatDuration(fromSec)})
                        </div>
                      )}
                      <div>
                        <span>• Pela rede{isWalkingStreet ? "" : " (estimada)"}:</span> <strong className="text-foreground font-mono">{formatDist(walkLeg.networkMeters)}</strong> (
                        {formatDuration(netSec)})
                      </div>
                      {walkLeg.finalLegToMeters > 0 && (
                        <div>
                          <span>• Chegada (rua ➔ pino):</span> <strong className="text-foreground font-mono">{formatDist(walkLeg.finalLegToMeters)}</strong> ({formatDuration(toSec)})
                        </div>
                      )}
                    </div>
                  </>
                );
              })()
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
          </div>

          {/* Vias Percorridas a Pé no Trecho */}
          {streetNames && streetNames.length > 0 && (
            <div className="text-[11px] bg-muted/30 p-1.5 px-2 rounded border border-border/50 text-muted-foreground">
              <span className="font-semibold text-foreground">Vias a pé:</span> <span className="text-foreground/90 font-medium italic">{streetNames.join(" ➔ ")}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!leg || legIndex === null) return null;

  const total = totalLegs ?? 1;
  const hasPrev = onPrevLeg !== undefined && legIndex > 0;
  const hasNext = onNextLeg !== undefined && legIndex < total - 1;

  const fromLabel = fromLabelOverride ?? (leg.fromDeliveryId ? formatNodeLabel(leg.fromDeliveryId) : "Partida 🚗");
  const toLabel = toLabelOverride ?? (leg.toDeliveryId ? formatNodeLabel(leg.toDeliveryId) : "Retorno 🏁");
  const isEstimated = leg.streetNames?.includes("Conexão Geodésica Estimada") || leg.status !== "connected";
  const semCaminho = situacaoDoTrecho(leg) === "sem-caminho";
  const vehicleFromCoordinate = leg.vehiclePathCoordinates.length > 1 ? leg.vehiclePathCoordinates[0] : undefined;
  const vehicleToCoordinate = leg.vehiclePathCoordinates.length > 1 ? leg.vehiclePathCoordinates[leg.vehiclePathCoordinates.length - 1] : undefined;
  const canShowObservedTime = isObservedTravelLegEligible(leg);
  const kinematic = compareKinematicLeg(leg);

  // 1. Modo Contraído: Pílula compacta para navegação rápida sobre o mapa
  if (!isExpanded) {
    return (
      <div className="h-14 p-1.5 px-2.5 rounded-lg border border-border bg-card/95 backdrop-blur-md shadow-xl flex items-center gap-2 text-xs select-none max-w-xl w-auto">
        {/* Controles de Navegação < Trecho X/Y > */}
        <div className="flex items-center gap-0.5 shrink-0">
          <Button type="button" variant="outline" size="icon" onClick={onPrevLeg} disabled={!hasPrev} aria-label="Trecho anterior" title="Navegar para o trecho anterior" className="h-6 w-6 rounded">
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="font-semibold text-foreground text-[11px] whitespace-nowrap px-1 font-mono">
            #{legIndex + 1}/{total}
          </span>
          <Button type="button" variant="outline" size="icon" onClick={onNextLeg} disabled={!hasNext} aria-label="Próximo trecho" title="Navegar para o próximo trecho" className="h-6 w-6 rounded">
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Resumo De ➔ Para (empilhado verticalmente com altura fixa e truncate) */}
        <div className="flex flex-col justify-center gap-0.5 font-mono text-[11px] text-muted-foreground border-l border-border pl-2 min-w-0 max-w-xs overflow-hidden">
          <div className="flex items-center gap-1 text-foreground font-medium truncate" title={fromLabel}>
            <span className="shrink-0">🚗</span>
            <span className="truncate whitespace-nowrap leading-tight">{fromLabel}</span>
          </div>
          <div className="flex items-center gap-1 text-foreground font-medium truncate" title={toLabel}>
            <span className="shrink-0 text-emerald-600 dark:text-emerald-400">➔</span>
            <span className="truncate whitespace-nowrap leading-tight">{toLabel}</span>
          </div>
        </div>
        <div className="flex flex-col justify-center text-[10px] text-foreground font-semibold border-l border-border pl-1.5 leading-tight whitespace-nowrap shrink-0">
          <span>{semCaminho ? formatDist(leg.vehicleDistanceMeters) : `${(leg.vehicleDistanceMeters / 1000).toFixed(2)} km`}</span>
          <span className="text-muted-foreground font-normal">({formatEstimatedMinutes(leg.vehicleDurationSeconds)})</span>
        </div>

        {/* Botão de Inspecionar Endereços da Parada, Expansão e Fechar */}
        <div className="flex items-center gap-1 border-l border-border pl-1.5 ml-auto shrink-0">
          {onInspectStopAddresses && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onInspectStopAddresses}
              className="inline-flex items-center gap-1 h-6 px-1.5 border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 text-[10px] font-medium"
              title="Inspecionar endereços a pé desta parada"
            >
              <MapPin className="h-3 w-3" />
              <span>Endereços</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsExpanded(true)}
            className="inline-flex items-center gap-1 h-6 px-2 text-foreground text-[10px] font-medium"
            title="Expandir detalhes técnicos do trecho"
          >
            <span>Detalhes</span>
            <ChevronUp className="h-3 w-3" />
          </Button>
          {onClose && (
            <Button type="button" variant="ghost" size="icon" onClick={onClose} className="h-6 w-6 text-muted-foreground hover:text-foreground" aria-label="Fechar inspeção">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    );
  }

  // 2. Modo Expandido: Card rico com todas as métricas analíticas e vias
  return (
    <div className="h-[460px] p-3 rounded-lg border border-border bg-card shadow-2xl flex flex-col text-xs max-w-lg w-full animate-in fade-in duration-150">
      {/* Cabeçalho com Navegação Integrada e Ações */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 shrink-0">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          <Info className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <div className="flex items-center gap-1">
            <Button type="button" variant="outline" size="icon" onClick={onPrevLeg} disabled={!hasPrev} aria-label="Trecho anterior" title="Trecho anterior" className="h-6 w-6 rounded">
              <ChevronLeft className="h-3 w-3" />
            </Button>
            <span className="font-mono text-xs">
              Trecho #{legIndex + 1}/{total}
            </span>
            <Button type="button" variant="outline" size="icon" onClick={onNextLeg} disabled={!hasNext} aria-label="Próximo trecho" title="Próximo trecho" className="h-6 w-6 rounded">
              <ChevronRight className="h-3 w-3" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={async () => {
              const text = generateLegInspectionReport(leg, legIndex, { walkingSpeedMps, stopOverheadSeconds });
              const ok = await copyToClipboard(text);

              if (ok) {
                setIsCopied(true);
                setTimeout(() => setIsCopied(false), 2000);
              }
            }}
            className="inline-flex items-center gap-1 h-6 px-1.5 text-foreground text-[10px]"
            title="Copiar dados deste trecho em Markdown para IA"
          >
            {isCopied ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
            <span>{isCopied ? "Copiado!" : "Copiar"}</span>
          </Button>

          {canShowObservedTime && (
            <ObservedTravelDialog
              key={JSON.stringify([leg.fromDeliveryId, leg.toDeliveryId, fingerprintObservedTravelPath(leg.vehiclePathCoordinates)])}
              leg={leg}
              samples={observedTravelSamples}
              paths={observedTravelPaths}
              onSave={onSaveObservedTravelSample}
              onDelete={onDeleteObservedTravelSample}
            />
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsExpanded(false)}
            className="inline-flex items-center gap-0.5 h-6 px-1.5 text-foreground text-[10px]"
            title="Recolher para modo compacto"
          >
            <span>Recolher</span>
            <ChevronDown className="h-3 w-3" />
          </Button>

          {onClose && (
            <Button type="button" variant="ghost" size="icon" onClick={onClose} className="h-6 w-6 text-muted-foreground hover:text-foreground" aria-label="Fechar inspeção">
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 space-y-2.5 pr-1 pt-2.5">
        {/* Trajeto De ➔ Para (empilhado verticalmente com truncate) */}
        <div className="bg-muted/40 p-2 rounded space-y-1.5 text-xs border border-border/40 font-mono shrink-0">
          <div className="flex items-start gap-1.5 leading-tight text-foreground" title={fromLabel}>
            <span className="shrink-0">🚗</span>
            <span className="font-medium truncate whitespace-nowrap">{fromLabel}</span>
          </div>
          <div className="flex items-start gap-1.5 leading-tight text-foreground" title={toLabel}>
            <span className="shrink-0 text-emerald-600 dark:text-emerald-400">➔</span>
            <span className="font-medium truncate whitespace-nowrap">{toLabel}</span>
          </div>
        </div>

        {vehicleFromCoordinate && vehicleToCoordinate && (
          <Button asChild variant="outline" size="sm" className="w-full h-7 text-[10px] font-semibold">
            <a
              href={googleMapsDirectionsUrl(vehicleFromCoordinate, vehicleToCoordinate, "driving")}
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir trajeto de veículo no Google Maps em uma nova aba"
            >
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
              <span>Comparar no Google Maps</span>
            </a>
          </Button>
        )}

        {/* Botão de Ação Rápida para Inspecionar Endereços da Parada de Destino (se for parada agrupada) */}
        {onInspectStopAddresses && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onInspectStopAddresses}
            className="w-full h-8 border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 font-semibold text-xs flex items-center justify-center gap-1.5"
          >
            <MapPin className="h-3.5 w-3.5 text-orange-500" />
            <span>Inspecionar Endereços desta Parada a Pé</span>
          </Button>
        )}

        {/* Grid de Métricas Principais */}
        <div className="grid grid-cols-2 gap-2 text-muted-foreground text-[11px]">
          <div>
            <span>Distância de veículo{semCaminho ? "" : ` (${isEstimated ? "linha reta/aérea" : "malha viária"})`}:</span>{" "}
            <strong className="text-foreground font-mono">
              {semCaminho ? formatDist(leg.vehicleDistanceMeters) : `${(leg.vehicleDistanceMeters / 1000).toFixed(2)} km (${leg.vehicleDistanceMeters.toFixed(0)}m)`}
            </strong>
          </div>
          <div>
            <span>Tempo estimado{stopOverheadSeconds !== undefined && stopOverheadSeconds > 0 && leg.toDeliveryId ? " (trânsito)" : ""}:</span>{" "}
            <strong className="text-foreground font-mono">{formatEstimatedMinutes(leg.vehicleDurationSeconds)}</strong>
            {stopOverheadSeconds !== undefined && stopOverheadSeconds > 0 && leg.toDeliveryId && (
              <div className="text-[10px] text-muted-foreground mt-0.5" data-testid="leg-stop-overhead">
                <span>+{stopOverheadSeconds} s parada veicular</span>{" "}
                <span>
                  (Total: <strong className="text-foreground font-mono">{formatDuration(leg.vehicleDurationSeconds + stopOverheadSeconds)}</strong>)
                </span>
              </div>
            )}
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
              {semCaminho
                ? "Sem caminho na malha"
                : leg.streetNames?.includes("Conexão Geodésica Estimada")
                  ? "Estimativa Geodésica (Linha Reta)"
                  : leg.status === "connected"
                    ? "Conectado à via"
                    : "Estimado"}
            </strong>
          </div>
        </div>

        <section aria-labelledby="kinematic-travel-heading" className="rounded-lg border border-primary/30 bg-primary/5 p-2.5 flex flex-col gap-2">
          <h4 id="kinematic-travel-heading" className="font-semibold text-foreground">
            {LAB_LABELS.KINEMATIC_TRAVEL.TITLE}
          </h4>
          <p className="text-[10px] text-muted-foreground">
            {LAB_LABELS.KINEMATIC_TRAVEL.ASSUMPTIONS(
              kinematicNumber.format(REFERENCE_MOTORCYCLE_PROFILE.maxSpeedKmh),
              kinematicNumber.format(REFERENCE_MOTORCYCLE_PROFILE.accelerationMps2),
              kinematicNumber.format(REFERENCE_MOTORCYCLE_PROFILE.brakingMps2)
            )}
          </p>
          {kinematic ? (
            <>
              <div className="rounded border border-border/50 bg-background/60 p-2 flex flex-col gap-1">
                <h5 className="text-[11px] font-semibold">{LAB_LABELS.KINEMATIC_TRAVEL.MOTOR_EQUIVALENT}</h5>
                <strong className="font-mono text-sm">{formatKinematicValue(kinematic.motorEquivalentSpeedKmh, "km/h")}</strong>
                <p className="text-[10px] text-muted-foreground">
                  {LAB_LABELS.KINEMATIC_TRAVEL.MOTOR_MOVEMENT} {formatKinematicValue(kinematic.motorMovementSeconds, "s")}
                </p>
                {kinematic.motorEquivalentSpeedKmh === null && <p className="text-[10px] text-muted-foreground">{LAB_LABELS.KINEMATIC_TRAVEL.MOTOR_UNAVAILABLE}</p>}
              </div>
              <div className="rounded border border-border/50 bg-background/60 p-2 flex flex-col gap-1">
                <h5 className="text-[11px] font-semibold">{LAB_LABELS.KINEMATIC_TRAVEL.DYNAMIC_TIME}</h5>
                <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
                  <dt className="text-muted-foreground">{LAB_LABELS.KINEMATIC_TRAVEL.MOVEMENT}</dt>
                  <dd className="font-mono text-right">{formatKinematicValue(kinematic.movement.movementSeconds, "s")}</dd>
                  <dt className="text-muted-foreground">{LAB_LABELS.KINEMATIC_TRAVEL.PENALTIES}</dt>
                  <dd className="font-mono text-right">{formatKinematicValue(kinematic.eventPenaltySeconds, "s")}</dd>
                  <dt className="font-semibold">{LAB_LABELS.KINEMATIC_TRAVEL.TOTAL}</dt>
                  <dd className="font-mono font-semibold text-right text-primary">{formatKinematicValue(kinematic.totalSeconds, "s")}</dd>
                </dl>
                {kinematic.eventPenaltySeconds === null && <p className="text-[10px] text-muted-foreground">{LAB_LABELS.KINEMATIC_TRAVEL.EVENTS_UNAVAILABLE}</p>}
                <dl className="grid grid-cols-2 gap-x-2 gap-y-0.5 border-t border-border/40 pt-1 text-[10px] text-muted-foreground">
                  <dt>{LAB_LABELS.KINEMATIC_TRAVEL.ACCELERATION}</dt>
                  <dd className="text-right">
                    {formatKinematicValue(kinematic.movement.acceleration.durationSeconds, "s")} · {formatKinematicValue(kinematic.movement.acceleration.distanceMeters, "m")}
                  </dd>
                  <dt>{LAB_LABELS.KINEMATIC_TRAVEL.CRUISE}</dt>
                  <dd className="text-right">
                    {formatKinematicValue(kinematic.movement.cruise.durationSeconds, "s")} · {formatKinematicValue(kinematic.movement.cruise.distanceMeters, "m")}
                  </dd>
                  <dt>{LAB_LABELS.KINEMATIC_TRAVEL.BRAKING}</dt>
                  <dd className="text-right">
                    {formatKinematicValue(kinematic.movement.braking.durationSeconds, "s")} · {formatKinematicValue(kinematic.movement.braking.distanceMeters, "m")}
                  </dd>
                  <dt>{LAB_LABELS.KINEMATIC_TRAVEL.PEAK_SPEED}</dt>
                  <dd className="text-right">{formatKinematicValue(kinematic.movement.peakSpeedKmh, "km/h")}</dd>
                </dl>
              </div>
              <div className="rounded border border-primary/20 bg-background/60 p-2 flex flex-col gap-1">
                <h5 className="text-[11px] font-semibold">{LAB_LABELS.KINEMATIC_TRAVEL.DYNAMIC_EQUIVALENT}</h5>
                <strong className="font-mono text-sm text-primary">{formatKinematicValue(kinematic.equivalentSpeedKmh, "km/h")}</strong>
                <p className="text-[10px] text-muted-foreground">{LAB_LABELS.KINEMATIC_TRAVEL.EQUIVALENCE_NOTE}</p>
              </div>
              <p className="text-[10px] text-muted-foreground">{LAB_LABELS.KINEMATIC_TRAVEL.LIMITS}</p>
            </>
          ) : (
            <p className="text-[11px] text-muted-foreground">{LAB_LABELS.KINEMATIC_TRAVEL.UNAVAILABLE}</p>
          )}
        </section>

        <section aria-labelledby="walking-comparison-heading" className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-1.5">
            <h4 id="walking-comparison-heading" className="font-semibold text-foreground">
              {LAB_LABELS.WALKING_COMPARISON.TITLE}
            </h4>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
              {LAB_LABELS.WALKING_COMPARISON.BADGE}
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground">{LAB_LABELS.WALKING_COMPARISON.NOTE}</p>
          {vehicleFromCoordinate && vehicleToCoordinate ? (
            (() => {
              const straightMeters = haversine(vehicleFromCoordinate, vehicleToCoordinate);
              const speedMps = walkingSpeedMps ?? 1.0;
              const continuousSeconds = straightMeters / speedMps;
              const roundTripSeconds = (straightMeters * 2) / speedMps;
              const totalVehicleSeconds = leg.vehicleDurationSeconds + (stopOverheadSeconds !== undefined && stopOverheadSeconds > 0 && leg.toDeliveryId ? stopOverheadSeconds : 0);
              const diffSeconds = Math.round(roundTripSeconds - totalVehicleSeconds);
              const verdictText =
                diffSeconds > 0
                  ? LAB_LABELS.WALKING_COMPARISON.VERDICT_WALK_SLOWER(formatDuration(diffSeconds))
                  : diffSeconds < 0
                    ? LAB_LABELS.WALKING_COMPARISON.VERDICT_WALK_FASTER(formatDuration(Math.abs(diffSeconds)))
                    : LAB_LABELS.WALKING_COMPARISON.VERDICT_TIED;
              return (
                <div className="rounded border border-border/50 bg-background/60 p-2 flex flex-col gap-1.5">
                  <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
                    <dt className="text-muted-foreground">{LAB_LABELS.WALKING_COMPARISON.DISTANCE}</dt>
                    <dd className="font-mono text-right font-medium text-foreground">{formatDist(straightMeters)}</dd>
                    <dt className="text-muted-foreground">{LAB_LABELS.WALKING_COMPARISON.CONTINUOUS_TIME}</dt>
                    <dd className="font-mono text-right font-medium text-foreground">{formatDuration(continuousSeconds)}</dd>
                    <dt className="text-muted-foreground">{LAB_LABELS.WALKING_COMPARISON.ROUND_TRIP_TIME}</dt>
                    <dd className="font-mono text-right font-medium text-foreground">{formatDuration(roundTripSeconds)}</dd>
                  </dl>

                  {/* Feedback rápido comparativo: a pé (ida e volta) vs veículo total */}
                  <div data-testid="walking-verdict" className="rounded border border-amber-500/25 bg-amber-500/10 dark:bg-amber-950/30 p-1.5 px-2 flex items-center justify-between gap-1 text-[11px]">
                    <span className="text-muted-foreground font-medium">{LAB_LABELS.WALKING_COMPARISON.VERDICT_LABEL}</span>
                    <strong
                      className={
                        diffSeconds > 0
                          ? "text-amber-700 dark:text-amber-300 font-semibold"
                          : diffSeconds < 0
                            ? "text-emerald-700 dark:text-emerald-300 font-semibold"
                            : "text-foreground font-semibold"
                      }
                    >
                      {verdictText}
                    </strong>
                  </div>

                  <p className="text-[10px] text-muted-foreground border-t border-border/40 pt-1 mt-0.5">
                    {LAB_LABELS.WALKING_COMPARISON.SPEED_NOTE(speedMps)} · {LAB_LABELS.WALKING_COMPARISON.VERDICT_HINT}
                  </p>
                </div>
              );
            })()
          ) : (
            <p className="text-[11px] text-muted-foreground">{LAB_LABELS.WALKING_COMPARISON.UNAVAILABLE}</p>
          )}
        </section>

        {/* Parcelas e linha do tempo do trecho: A* por tempo (TASK-RF-091) ou Valhalla, lidas do trace_attributes (TASK-BG-063) */}
        {leg.timeBreakdown && (
          <div className="text-[11px] text-muted-foreground bg-muted/20 p-2 rounded space-y-1">
            <div data-testid="leg-time-breakdown">
              <span className="font-medium text-foreground">Tempo do trecho por tipo: </span>
              <span>{timeBreakdownLines(leg.timeBreakdown).join(" · ")}</span>
            </div>
            {leg.timeEvents && leg.timeEvents.length > 0 && (
              <ol className="list-decimal pl-4 space-y-0.5">
                {leg.timeEvents.map((event, i) => (
                  <li key={i} data-testid="leg-time-event">
                    {TIME_EVENT_LABELS[event.kind]} aos {Math.round(event.atMeters)} m ({Math.round(event.atSeconds)} s)
                    {event.kind === "signal" ? (event.toStreet ? ` · ${event.toStreet}` : "") : ` · ${event.fromStreet ?? "?"} ➔ ${event.toStreet ?? "?"}`} · +{Math.round(event.seconds)} s
                    {event.kind === "signal" && leg.timeBreakdown?.source === "valhalla" ? ` (${VALHALLA_SIGNALS_NOTE})` : ""}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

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
            <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-500 shrink-0" />
            <span>Malha viária OSM não carregada para esta região: este trecho é uma linha reta aproximada.</span>
          </div>
        )}

        {(semCaminho || leg.vehiclePathCoordinates.length <= 1) && (
          <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] flex items-start gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-600 shrink-0" />
            <span>
              {semCaminho
                ? "A malha carregada não liga estes dois pontos. Carregue uma malha que cubra os dois."
                : "Trecho sem geometria detalhada na malha (conexão direta entre os pontos de entrega)."}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
