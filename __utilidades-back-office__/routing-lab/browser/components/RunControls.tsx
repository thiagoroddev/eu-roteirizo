/**
 * browser/components/RunControls.tsx - Painel de controle de execução e progresso em tempo real.
 */

import { useEffect, useRef, useState } from "react";
import type { LabRunnerStatus } from "../hooks/useLabRunner";
import type { LabAttemptProgress } from "../../core/runner";
import type { FormulaDefinition } from "../../formulas/definition";
import type { RoutingEngineId } from "../../core/types";
import { LAB_LABELS } from "../labels";
import { Play, Square, Sliders, Loader2, Globe, AlertTriangle, Settings, Copy, Check } from "lucide-react";

export interface RunControlsProps {
  readonly status: LabRunnerStatus;
  readonly progress: LabAttemptProgress | null;
  readonly selectedCount: number;
  readonly formula: FormulaDefinition;
  readonly roadGraphStatus?: "idle" | "loading" | "ready" | "fallback";
  readonly roadGraphInfo?: string | null;
  readonly routingEngine?: RoutingEngineId;
  readonly onRoutingEngineChange?: (engine: RoutingEngineId) => void;
  readonly anchorSolver?: "typescript" | "rust";
  readonly onAnchorSolverChange?: (solver: "typescript" | "rust") => void;
  readonly valhallaStatus?: "checking" | "online" | "offline";
  readonly onOpenValhallaConfig?: () => void;
  readonly isValhallaCustomized?: boolean;
  readonly onDownloadRoadGraph?: () => void;
  /** Salva a malha da rodada no formato eu-roteirizo/routing-graph-snapshot/v1 (TASK-BG-089). */
  readonly onSaveRoadGraph?: () => void;
  /** Carrega uma malha salva, para calcular sem a Overpass (TASK-BG-089). */
  readonly onLoadRoadGraphFile?: (file: File) => void;
  /** Comando CLI para gerar malha local quando em modo fallback ou sob demanda (TASK-RF-112). */
  readonly localGraphCommand?: string | null;
  readonly onRun: () => void;
  readonly onCancel: () => void;
  readonly onOpenFormulaEditor: () => void;
}

const formatRoundClock = (elapsedMs: number): string => {
  const ms = Math.max(0, Math.floor(elapsedMs));
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = ms % 1000;
  const clock = `${minutes}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
  return `${ms.toLocaleString("pt-BR")} ms (${clock})`;
};

export const RunControls = ({
  status,
  progress,
  selectedCount,
  formula,
  roadGraphStatus,
  roadGraphInfo,
  routingEngine,
  onRoutingEngineChange,
  anchorSolver,
  onAnchorSolverChange,
  valhallaStatus,
  onOpenValhallaConfig,
  isValhallaCustomized,
  onDownloadRoadGraph,
  onSaveRoadGraph,
  onLoadRoadGraphFile,
  localGraphCommand,
  onRun,
  onCancel,
  onOpenFormulaEditor,
}: RunControlsProps) => {
  const isRunning = status === "running";
  const [copiedCommand, setCopiedCommand] = useState(false);
  const startedAtRef = useRef<number | null>(null);
  const [roundMs, setRoundMs] = useState(0);

  useEffect(() => {
    if (!isRunning) {
      if (startedAtRef.current !== null) {
        setRoundMs(Date.now() - startedAtRef.current);
        startedAtRef.current = null;
      }
      return;
    }
    const startedAt = Date.now();
    startedAtRef.current = startedAt;
    setRoundMs(0);
    const id = window.setInterval(() => setRoundMs(Date.now() - startedAt), 50);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const handleCopyCommand = async () => {
    if (!localGraphCommand) return;
    try {
      await navigator.clipboard.writeText(localGraphCommand);
      setCopiedCommand(true);
      setTimeout(() => setCopiedCommand(false), 2000);
    } catch (err) {
      console.warn("[routing-lab] Falha ao copiar comando CLI de malha local:", err);
    }
  };

  return (
    <div className="p-4 rounded-lg border border-border bg-card space-y-4">
      {/* Indicador de Status da Malha Viária OSM */}
      {roadGraphInfo && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-md bg-muted/40 border border-border">
          <div className="flex items-center gap-2">
            {roadGraphStatus === "loading" && <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />}
            {roadGraphStatus === "ready" && <Globe className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
            {roadGraphStatus === "fallback" && <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />}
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
          {!isRunning && (
            <div className="flex flex-wrap items-center gap-2">
              {roadGraphStatus === "fallback" && onDownloadRoadGraph && (
                <button
                  type="button"
                  onClick={onDownloadRoadGraph}
                  className="text-xs text-primary font-semibold hover:underline bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded transition-colors"
                >
                  Baixar Malha OSM
                </button>
              )}
              {roadGraphStatus === "fallback" && localGraphCommand && (
                <button
                  type="button"
                  onClick={handleCopyCommand}
                  title="Copia o comando CLI para gerar a malha local deste romaneio a partir do PBF"
                  className={`text-xs font-semibold px-2.5 py-1 rounded transition-colors inline-flex items-center gap-1.5 ${
                    copiedCommand
                      ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                      : "text-amber-700 dark:text-amber-300 hover:underline bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20"
                  }`}
                >
                  {copiedCommand ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      Comando copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      Copiar comando CLI da malha
                    </>
                  )}
                </button>
              )}
              {roadGraphStatus === "ready" && onSaveRoadGraph && (
                <button
                  type="button"
                  onClick={() => onSaveRoadGraph()}
                  className="text-xs text-primary font-semibold hover:underline bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded transition-colors"
                >
                  Salvar malha em arquivo
                </button>
              )}
              {onLoadRoadGraphFile && (
                <label className="text-xs text-primary font-semibold hover:underline bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded transition-colors cursor-pointer">
                  Carregar malha de arquivo
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      // Limpa a escolha para o mesmo arquivo poder ser carregado de novo.
                      event.target.value = "";
                      if (file) onLoadRoadGraphFile(file);
                    }}
                  />
                </label>
              )}
            </div>
          )}
        </div>
      )}

      {/* Seletor de Motor de Rotas e Status do Valhalla */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-md bg-muted/30 border border-border">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground font-medium">Motor de Rotas:</span>
          <div className="inline-flex rounded-md shadow-xs" role="group" aria-label="Motor de Rotas">
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onRoutingEngineChange?.("local")}
              className={`px-2.5 py-1 text-xs font-medium rounded-l-md border transition-colors ${
                (routingEngine ?? "local") === "local" ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              Local (A*)
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onRoutingEngineChange?.("local-time")}
              title="Protótipo (TASK-SPIKE-006): decide pelo menor tempo, somando conversões e semáforos do OSM; valores estimados"
              className={`px-2.5 py-1 text-xs font-medium border-t border-r border-b transition-colors ${
                routingEngine === "local-time" ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              A* por tempo
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onRoutingEngineChange?.("valhalla")}
              className={`px-2.5 py-1 text-xs font-medium rounded-r-md border-t border-r border-b transition-colors ${
                routingEngine === "valhalla" ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              Valhalla (Local)
            </button>
          </div>
          {onOpenValhallaConfig && (
            <button
              type="button"
              disabled={isRunning}
              onClick={onOpenValhallaConfig}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
              title={routingEngine === "valhalla" ? "Ajustes do motor Valhalla e premissas operacionais" : "Ajustes de velocidade e premissas operacionais"}
              aria-label="Ajustes do motor e premissas"
            >
              <Settings className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Ajustes</span>
              {isValhallaCustomized && routingEngine === "valhalla" && <span className="h-1.5 w-1.5 rounded-full bg-primary" title="Opções customizadas ativas" />}
            </button>
          )}
        </div>

        {routingEngine === "valhalla" && (
          <div className="flex items-center gap-1.5 text-[11px]" aria-label="Status Valhalla">
            {valhallaStatus === "checking" && (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                <span className="text-muted-foreground">Verificando Valhalla...</span>
              </>
            )}
            {valhallaStatus === "online" && (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-emerald-700 dark:text-emerald-300 font-medium">Valhalla pronto (127.0.0.1:8002)</span>
              </>
            )}
            {valhallaStatus === "offline" && (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                <span className="text-amber-700 dark:text-amber-300 font-medium">Valhalla offline (rode servir.mjs)</span>
              </>
            )}
          </div>
        )}
      </div>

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
          <span className="font-mono text-xs tabular-nums text-foreground px-2.5 py-2 rounded-md border border-border bg-muted/40" aria-label="Tempo da rodada">
            {formatRoundClock(roundMs)}
          </span>
          {onAnchorSolverChange && (
            <div className="inline-flex rounded-md shadow-xs" role="group" aria-label="Conta da receita">
              <button
                type="button"
                disabled={isRunning}
                onClick={() => onAnchorSolverChange("typescript")}
                className={`px-2.5 py-2 text-xs font-medium rounded-l-md border transition-colors ${
                  (anchorSolver ?? "rust") === "typescript" ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:bg-muted"
                }`}
              >
                TypeScript
              </button>
              <button
                type="button"
                disabled={isRunning}
                onClick={() => onAnchorSolverChange("rust")}
                className={`px-2.5 py-2 text-xs font-medium rounded-r-md border-t border-r border-b transition-colors ${
                  (anchorSolver ?? "rust") === "rust" ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:bg-muted"
                }`}
              >
                Rust
              </button>
            </div>
          )}
          {isRunning ? (
            <button
              type="button"
              // Sem repassar o evento: o motivo do cancelamento atravessa o postMessage do worker (TASK-BG-083).
              onClick={() => onCancel()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors shadow-xs"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {LAB_LABELS.ACTIONS.CANCEL}
            </button>
          ) : (
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={onRun}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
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
