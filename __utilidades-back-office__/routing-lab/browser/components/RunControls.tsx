/**
 * browser/components/RunControls.tsx - Painel de controle de execução e progresso em tempo real.
 */

import type { LabRunnerStatus } from "../hooks/useLabRunner";
import type { LabAttemptProgress } from "../../core/runner";
import type { FormulaDefinition } from "../../formulas/definition";
import { LAB_LABELS } from "../labels";
import { Play, Square, Sliders, Loader2, Globe, AlertTriangle } from "lucide-react";

export interface RunControlsProps {
  readonly status: LabRunnerStatus;
  readonly progress: LabAttemptProgress | null;
  readonly selectedCount: number;
  readonly formula: FormulaDefinition;
  readonly roadGraphStatus?: "idle" | "loading" | "ready" | "fallback";
  readonly roadGraphInfo?: string | null;
  readonly onDownloadRoadGraph?: () => void;
  readonly onRun: () => void;
  readonly onCancel: () => void;
  readonly onOpenFormulaEditor: () => void;
}

export const RunControls = ({ status, progress, selectedCount, formula, roadGraphStatus, roadGraphInfo, onDownloadRoadGraph, onRun, onCancel, onOpenFormulaEditor }: RunControlsProps) => {
  const isRunning = status === "running";

  return (
    <div className="p-4 rounded-lg border border-border bg-card space-y-4">
      {/* Indicador de Status da Malha Viária OSM */}
      {roadGraphInfo && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-md bg-muted/40 border border-border">
          <div className="flex items-center gap-2">
            {roadGraphStatus === "loading" && <Loader2 className="h-4 w-4 animate-spin text-primary flex-shrink-0" />}
            {roadGraphStatus === "ready" && <Globe className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />}
            {roadGraphStatus === "fallback" && <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0" />}
            <span
              className={
                roadGraphStatus === "ready"
                  ? "text-emerald-700 dark:text-emerald-300 font-medium"
                  : roadGraphStatus === "fallback"
                    ? "text-amber-700 dark:text-amber-300 font-medium"
                    : "text-muted-foreground"
              }
            >
              {roadGraphInfo}
            </span>
          </div>
          {roadGraphStatus === "fallback" && onDownloadRoadGraph && !isRunning && (
            <button type="button" onClick={onDownloadRoadGraph} className="text-xs text-primary font-semibold hover:underline bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded transition-colors">
              Baixar Malha OSM
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Informações da Fórmula Ativa */}
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-primary" aria-hidden="true" />
          <div className="text-xs">
            <span className="text-muted-foreground">Fórmula: </span>
            <span className="font-semibold text-foreground">{formula.name}</span>
            <span className="text-muted-foreground ml-1">({formula.unit})</span>
          </div>
          <button type="button" disabled={isRunning} onClick={onOpenFormulaEditor} className="text-[11px] text-primary hover:underline ml-1 font-medium">
            {LAB_LABELS.ACTIONS.EDIT_FORMULA}
          </button>
        </div>

        {/* Botões de Ação */}
        <div className="flex items-center gap-2">
          {isRunning ? (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors shadow-sm"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {LAB_LABELS.ACTIONS.CANCEL}
            </button>
          ) : (
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={onRun}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {LAB_LABELS.ACTIONS.RUN_ALL} ({selectedCount})
            </button>
          )}
        </div>
      </div>

      {/* Região de Progresso (aria-live) */}
      <div aria-live="polite" className="text-xs">
        {isRunning && progress && (
          <div className="space-y-2 rounded-md bg-muted/40 p-3 border border-border">
            <div className="flex items-center justify-between font-medium text-foreground">
              <div className="flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                <span>
                  Receita {progress.currentRecipeIndex + 1} de {progress.totalRecipes}: <strong>{progress.recipeId}</strong>
                </span>
              </div>
              <span className="font-mono text-[11px] text-muted-foreground">{Math.round(progress.percentComplete)}%</span>
            </div>

            {/* Barra de Progresso */}
            <div className="w-full bg-input rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-primary h-1.5 rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(0, Math.round(progress.percentComplete)))}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Fase: {LAB_LABELS.STATUS.RUNNING}</span>
              <span>Operações lógicas: {progress.operationsUsed.toLocaleString()}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
