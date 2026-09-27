/**
 * browser/components/LegInspector.tsx - Painel de inspeção detalhada de um trecho viário.
 *
 * Suporta modo contraído (pílula compacta de navegação no mapa com botões < e >)
 * e modo expandido com telemetria analítica completa e relatório para IA.
 */

import { useState } from "react";
import type { RouteLeg } from "../../core/types";
import { Info, X, AlertTriangle, ArrowRight, Copy, Check, ChevronLeft, ChevronRight, ChevronUp, ChevronDown } from "lucide-react";
import { generateLegInspectionReport } from "../../core/exportReport";
import { copyToClipboard } from "../exportUtils";

export interface LegInspectorProps {
  readonly leg: RouteLeg | null;
  readonly legIndex: number | null;
  readonly totalLegs?: number;
  readonly onPrevLeg?: () => void;
  readonly onNextLeg?: () => void;
  readonly onClose?: () => void;
  readonly initialExpanded?: boolean;
}

export const LegInspector = ({ leg, legIndex, totalLegs, onPrevLeg, onNextLeg, onClose, initialExpanded = false }: LegInspectorProps) => {
  const [isExpanded, setIsExpanded] = useState(initialExpanded);
  const [isCopied, setIsCopied] = useState(false);

  if (!leg || legIndex === null) return null;

  const total = totalLegs ?? 1;
  const hasPrev = onPrevLeg !== undefined && legIndex > 0;
  const hasNext = onNextLeg !== undefined && legIndex < total - 1;

  const fromLabel = leg.fromDeliveryId ? leg.fromDeliveryId.replace("del_", "#") : "Partida 🚗";
  const toLabel = leg.toDeliveryId ? leg.toDeliveryId.replace("del_", "#") : "Retorno 🏁";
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
          <span className="text-muted-foreground text-[10px]">({(leg.vehicleDurationSeconds / 60).toFixed(1)} min)</span>
        </div>

        {/* Botão de Expansão e Fechar */}
        <div className="flex items-center gap-1 border-l border-border pl-1.5 ml-auto">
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

      {/* Grid de Métricas Principais */}
      <div className="grid grid-cols-2 gap-2 text-muted-foreground text-[11px]">
        <div>
          <span>Distância:</span>{" "}
          <strong className="text-foreground font-mono">
            {(leg.vehicleDistanceMeters / 1000).toFixed(2)} km ({leg.vehicleDistanceMeters.toFixed(0)}m)
          </strong>
        </div>
        <div>
          <span>Tempo estimado:</span> <strong className="text-foreground font-mono">{(leg.vehicleDurationSeconds / 60).toFixed(1)} min</strong>
        </div>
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
