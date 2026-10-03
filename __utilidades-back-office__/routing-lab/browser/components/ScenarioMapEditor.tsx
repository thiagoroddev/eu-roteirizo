/**
 * browser/components/ScenarioMapEditor.tsx - Card flutuante sobre o mapa para edição e poda interativa do romaneio.
 *
 * Permite navegar ponto a ponto com setas < >, visualizar coordenadas e notas no mapa,
 * alternar entre remover e reintegrar entregas (destacando-as em vermelho no mapa),
 * controlar explicitamente o sentido do auto-avanço (subindo/crescente 1➔N ou descendo/decrescente N➔1),
 * aplicar atalhos rápidos de poda e salvar uma cópia editada automaticamente na bancada.
 */

import { useState } from "react";
import type { Scenario } from "../../core/types";
import { LAB_LABELS } from "../labels";
import { ChevronLeft, ChevronRight, MapPin, Trash2, Undo2, Check, X, Scissors, RotateCcw, ArrowLeft, ArrowRight } from "lucide-react";

export interface ScenarioMapEditorProps {
  readonly scenario: Scenario;
  readonly selectedIndex: number;
  readonly excludedDeliveryIds: ReadonlySet<string>;
  readonly advanceDirection?: "forward" | "backward";
  readonly onSelectIndex: (index: number) => void;
  readonly onToggleExclude: (deliveryId: string) => void;
  readonly onAdvanceDirectionChange?: (dir: "forward" | "backward") => void;
  readonly onPruneToLimit?: (limit: number) => void;
  readonly onRestoreAll?: () => void;
  readonly onCancel: () => void;
  readonly onSave: () => void;
}

export const ScenarioMapEditor = ({
  scenario,
  selectedIndex,
  excludedDeliveryIds,
  advanceDirection,
  onSelectIndex,
  onToggleExclude,
  onAdvanceDirectionChange,
  onPruneToLimit,
  onRestoreAll,
  onCancel,
  onSave,
}: ScenarioMapEditorProps) => {
  const deliveries = scenario.deliveries;
  const totalDeliveries = deliveries.length;
  const safeIndex = Math.max(0, Math.min(selectedIndex, totalDeliveries - 1));
  const currentDelivery = deliveries[safeIndex];

  // Direção de avanço automático ao remover: 'forward' (subindo 1 ➔ N) ou 'backward' (descendo N ➔ 1)
  const [internalDirection, setInternalDirection] = useState<"forward" | "backward">("forward");
  const effectiveDirection = advanceDirection ?? internalDirection;

  const setDirection = (newDir: "forward" | "backward") => {
    setInternalDirection(newDir);
    onAdvanceDirectionChange?.(newDir);
  };

  const hasPrev = safeIndex > 0;
  const hasNext = safeIndex < totalDeliveries - 1;

  const isCurrentExcluded = currentDelivery ? excludedDeliveryIds.has(currentDelivery.id) : false;
  const removedCount = excludedDeliveryIds.size;
  const activeCount = Math.max(0, totalDeliveries - removedCount);

  /**
   * Encontra a próxima entrega ativa (não excluída) a partir do índice atual na direção configurada.
   * Não inverte o sentido silenciosamente: se não houver na direção pedida, retorna null.
   */
  const findNextActiveIndex = (currentIndex: number, direction: "forward" | "backward"): number | null => {
    const step = direction === "forward" ? 1 : -1;
    let idx = currentIndex + step;
    while (idx >= 0 && idx < totalDeliveries) {
      const candidate = deliveries[idx];
      if (candidate && !excludedDeliveryIds.has(candidate.id) && candidate.id !== currentDelivery?.id) {
        return idx;
      }
      idx += step;
    }
    return null;
  };

  const targetForwardIndex = findNextActiveIndex(safeIndex, "forward");
  const targetBackwardIndex = findNextActiveIndex(safeIndex, "backward");
  const currentTargetIndex = effectiveDirection === "forward" ? targetForwardIndex : targetBackwardIndex;

  const handleRemoveWithAutoAdvance = () => {
    if (!currentDelivery) return;
    onToggleExclude(currentDelivery.id);

    // Auto-avança imediatamente para o próximo ponto ainda não removido na direção configurada
    const nextIdx = findNextActiveIndex(safeIndex, effectiveDirection);
    if (nextIdx !== null && nextIdx !== safeIndex) {
      onSelectIndex(nextIdx);
    }
  };

  return (
    <div
      data-testid="scenario-map-editor"
      className="p-3 rounded-lg border border-border bg-card/95 backdrop-blur-md shadow-2xl text-xs space-y-2.5 select-none max-w-sm w-full animate-in fade-in duration-150"
    >
      {/* 1. Cabeçalho com Navegação < > e Fechar */}
      <div className="flex items-center justify-between border-b border-border pb-1.5">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          <MapPin className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold text-foreground whitespace-nowrap">{LAB_LABELS.SCENARIO_MAP_EDITOR.TITLE}</span>
          <div className="flex items-center gap-1 ml-1.5">
            <button
              type="button"
              onClick={() => onSelectIndex(safeIndex - 1)}
              disabled={!hasPrev}
              aria-label={LAB_LABELS.SCENARIO_MAP_EDITOR.PREV_DELIVERY}
              title="Entrega anterior no romaneio"
              className="p-1 rounded border border-border bg-background hover:bg-muted text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-3 w-3" />
            </button>
            <span className="font-mono text-xs px-1 whitespace-nowrap font-bold">
              #{safeIndex + 1}/{totalDeliveries}
            </span>
            <button
              type="button"
              onClick={() => onSelectIndex(safeIndex + 1)}
              disabled={!hasNext}
              aria-label={LAB_LABELS.SCENARIO_MAP_EDITOR.NEXT_DELIVERY}
              title="Próxima entrega no romaneio"
              className="p-1 rounded border border-border bg-background hover:bg-muted text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer transition-colors"
          aria-label={LAB_LABELS.SCENARIO_MAP_EDITOR.EXIT_EDIT}
          title="Descartar alterações e sair do modo de edição"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* 2. Barra de Configuração da Seta de Auto-Avanço (Crescente vs Decrescente) */}
      <div className="flex items-center justify-between gap-1 px-2 py-1.5 rounded bg-muted/40 border border-border/70 text-[11px]">
        <span className="text-[10px] text-muted-foreground font-medium shrink-0">{LAB_LABELS.SCENARIO_MAP_EDITOR.AUTO_ADVANCE_LABEL}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="advance-backward-btn"
            aria-label="Configurar auto-avanço decrescente (descendo a ordem)"
            onClick={() => setDirection("backward")}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold transition-all cursor-pointer ${
              effectiveDirection === "backward"
                ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500 font-bold shadow-xs ring-1 ring-amber-500/50"
                : "bg-background text-muted-foreground border-border hover:bg-muted hover:text-foreground"
            }`}
            title={`Sentido decrescente (N➔1): ao remover, salta para o endereço ativo anterior (${targetBackwardIndex !== null ? `vai pro #${targetBackwardIndex + 1}` : "início da rota"})`}
          >
            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
            <span>Descendo {targetBackwardIndex !== null ? `(#${safeIndex + 1}➔#${targetBackwardIndex + 1})` : "(N➔1)"}</span>
          </button>

          <button
            type="button"
            data-testid="advance-forward-btn"
            aria-label="Configurar auto-avanço crescente (subindo a ordem)"
            onClick={() => setDirection("forward")}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold transition-all cursor-pointer ${
              effectiveDirection === "forward"
                ? "bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500 font-bold shadow-xs ring-1 ring-blue-500/50"
                : "bg-background text-muted-foreground border-border hover:bg-muted hover:text-foreground"
            }`}
            title={`Sentido crescente (1➔N): ao remover, salta para o próximo endereço ativo (${targetForwardIndex !== null ? `vai pro #${targetForwardIndex + 1}` : "fim da rota"})`}
          >
            <span>Subindo {targetForwardIndex !== null ? `(#${safeIndex + 1}➔#${targetForwardIndex + 1})` : "(1➔N)"}</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 3. Detalhes do Ponto Selecionado */}
      {currentDelivery && (
        <div className="space-y-1.5 bg-muted/30 p-2 rounded border border-border/60">
          <div className="flex items-center justify-between gap-1">
            <div className="font-mono font-bold text-foreground truncate max-w-[190px]">
              #{safeIndex + 1} · {currentDelivery.pointId || currentDelivery.id}
            </div>
            {isCurrentExcluded ? (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30">{LAB_LABELS.SCENARIO_MAP_EDITOR.STATUS_REMOVED}</span>
            ) : (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                {LAB_LABELS.SCENARIO_MAP_EDITOR.STATUS_ACTIVE}
              </span>
            )}
          </div>

          {currentDelivery.notes && (
            <p className="text-[11px] text-muted-foreground line-clamp-2" title={currentDelivery.notes}>
              {currentDelivery.notes}
            </p>
          )}

          <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono pt-0.5">
            <span>
              📍 {currentDelivery.coordinate.lat.toFixed(5)}, {currentDelivery.coordinate.lng.toFixed(5)}
            </span>
            <span>📦 {currentDelivery.packages.length} pacote(s)</span>
          </div>

          {/* Botão de Alternância no Ponto: Remover ↔ Reintegrar */}
          <div className="pt-1">
            {isCurrentExcluded ? (
              <button
                type="button"
                onClick={() => onToggleExclude(currentDelivery.id)}
                className="w-full py-1.5 px-2 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{LAB_LABELS.SCENARIO_MAP_EDITOR.REINTEGRATE_DELIVERY}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRemoveWithAutoAdvance}
                className="w-full py-1.5 px-2 rounded border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-700 dark:text-red-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                title={`Remover da rota e avançar para o próximo endereço ativo (${effectiveDirection === "forward" ? "subindo 1 ➔ N" : "descendo N ➔ 1"})`}
              >
                <Trash2 className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                <span>{LAB_LABELS.SCENARIO_MAP_EDITOR.REMOVE_DELIVERY}</span>
                <span className="text-[10px] font-mono font-normal opacity-90">
                  {currentTargetIndex !== null ? `(➔ pula #${currentTargetIndex + 1})` : `(${effectiveDirection === "forward" ? "fim da rota" : "início da rota"})`}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4. Atalhos Rápidos de Poda */}
      {onPruneToLimit && totalDeliveries > 5 && (
        <div className="pt-1 border-t border-border/60 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground font-medium">
            <span className="flex items-center gap-1">
              <Scissors className="h-3 w-3 text-amber-500" />
              {LAB_LABELS.SCENARIO_MAP_EDITOR.PRUNE_SHORTCUTS}
            </span>
            {removedCount > 0 && onRestoreAll && (
              <button type="button" onClick={onRestoreAll} className="inline-flex items-center gap-0.5 text-[10px] text-primary hover:underline cursor-pointer">
                <RotateCcw className="h-2.5 w-2.5" />
                <span>Restaurar Todas</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {[5, 10, 15, 30]
              .filter((preset) => preset < totalDeliveries)
              .map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onPruneToLimit(preset)}
                  className="px-2 py-0.5 text-[10px] rounded font-mono font-medium border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
                  title={`Manter apenas as primeiras ${preset} entregas do arquivo`}
                >
                  Primeiras {preset}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* 5. Resumo e Botões de Salvar / Cancelar */}
      <div className="pt-1.5 border-t border-border space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">Entregas no novo romaneio:</span>
          <strong className="font-mono text-foreground">
            {activeCount} de {totalDeliveries}
            {removedCount > 0 && <span className="text-red-500 ml-1">(-{removedCount})</span>}
          </strong>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="py-1 px-2 rounded border border-border bg-background hover:bg-muted text-foreground font-medium text-xs transition-colors cursor-pointer text-center"
          >
            {LAB_LABELS.SCENARIO_MAP_EDITOR.CANCEL}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={activeCount === 0}
            className="py-1 px-2 rounded bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1 disabled:opacity-40 disabled:pointer-events-none shadow-xs text-center"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{LAB_LABELS.SCENARIO_MAP_EDITOR.SAVE_EDITED}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
