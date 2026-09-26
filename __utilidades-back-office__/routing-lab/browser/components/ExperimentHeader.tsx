/**
 * browser/components/ExperimentHeader.tsx - Cabeçalho do laboratório de roteirização.
 */

import type { Scenario, ScenarioEndpoints } from "../../core/types";
import type { LabRunnerStatus } from "../hooks/useLabRunner";
import { LAB_LABELS } from "../labels";
import { FlaskConical, History, Download, RefreshCw, FileSpreadsheet, Tag } from "lucide-react";

export interface ExperimentHeaderProps {
  readonly scenario: Scenario;
  readonly endpoints?: ScenarioEndpoints;
  readonly status: LabRunnerStatus;
  readonly error?: string | null;
  readonly onOpenHistory: () => void;
  readonly onExport: () => void;
  readonly onReset: () => void;
  readonly canExport: boolean;
}

export const ExperimentHeader = ({ scenario, endpoints, status, error, onOpenHistory, onExport, onReset, canExport }: ExperimentHeaderProps) => {
  const getStatusBadge = () => {
    switch (status) {
      case "running":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 animate-pulse">{LAB_LABELS.STATUS.RUNNING}</span>;
      case "completed":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">{LAB_LABELS.STATUS.COMPLETED}</span>;
      case "cancelled":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">{LAB_LABELS.STATUS.CANCELLED}</span>;
      case "failed":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 cursor-help" title={error ?? "Falha na execução da rodada"}>
            {LAB_LABELS.STATUS.FAILED}
          </span>
        );
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{LAB_LABELS.STATUS.IDLE}</span>;
    }
  };

  const activeEndpoints = endpoints ?? scenario.endpoints;
  const isVehicleStart = activeEndpoints?.start.kind === "externalCoordinate" && !!activeEndpoints.start.externalCoordinate;
  const isCircular = isVehicleStart && activeEndpoints?.end.kind === "returnToOrigin";
  const totalPackages = scenario.deliveries.reduce((sum, d) => sum + d.packages.length, 0);

  return (
    <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 border-b border-border bg-card">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-primary/10 text-primary">
          <FlaskConical className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold tracking-tight text-foreground">{LAB_LABELS.TITLE}</h1>
            {getStatusBadge()}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5 text-xs text-muted-foreground">
            <span>
              Cenário: <span className="font-semibold text-foreground">{scenario.title}</span>
            </span>
            {scenario.sourceFileName && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-muted/80 font-mono text-[11px] text-foreground border border-border"
                title={`Arquivo de romaneio importado: ${scenario.sourceFileName}`}
              >
                <FileSpreadsheet className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span>{scenario.sourceFileName}</span>
              </span>
            )}
            {scenario.atCodes && scenario.atCodes.length > 0 && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono text-[11px] font-bold border border-blue-500/25"
                title={`Código(s) AT do manifesto: ${scenario.atCodes.join(", ")}`}
              >
                <Tag className="h-3 w-3 text-blue-500" />
                <span>AT: {scenario.atCodes.join(", ")}</span>
              </span>
            )}
            {isVehicleStart && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[11px] font-medium border border-emerald-500/25">
                🚗 Partida Veículo
              </span>
            )}
            {isCircular && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 font-mono text-[11px] font-bold border border-rose-500/25">
                🔄 Circuito Fechado
              </span>
            )}
            <span>
              ({scenario.deliveries.length} entregas, {totalPackages} pacotes)
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onOpenHistory}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors"
        >
          <History className="h-4 w-4" aria-hidden="true" />
          {LAB_LABELS.ACTIONS.HISTORY}
        </button>

        {canExport && (
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {LAB_LABELS.ACTIONS.EXPORT}
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {LAB_LABELS.ACTIONS.RESET}
        </button>
      </div>
    </header>
  );
};
