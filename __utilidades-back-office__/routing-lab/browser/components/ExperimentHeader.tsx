/**
 * browser/components/ExperimentHeader.tsx - Cabeçalho do laboratório de roteirização.
 */

import type { Scenario } from "../../core/types";
import type { LabRunnerStatus } from "../hooks/useLabRunner";
import { LAB_LABELS } from "../labels";
import { FlaskConical, History, Download, RefreshCw } from "lucide-react";

export interface ExperimentHeaderProps {
  readonly scenario: Scenario;
  readonly status: LabRunnerStatus;
  readonly onOpenHistory: () => void;
  readonly onExport: () => void;
  readonly onReset: () => void;
  readonly canExport: boolean;
}

export const ExperimentHeader = ({ scenario, status, onOpenHistory, onExport, onReset, canExport }: ExperimentHeaderProps) => {
  const getStatusBadge = () => {
    switch (status) {
      case "running":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 animate-pulse">{LAB_LABELS.STATUS.RUNNING}</span>;
      case "completed":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">{LAB_LABELS.STATUS.COMPLETED}</span>;
      case "cancelled":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">{LAB_LABELS.STATUS.CANCELLED}</span>;
      case "failed":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">{LAB_LABELS.STATUS.FAILED}</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{LAB_LABELS.STATUS.IDLE}</span>;
    }
  };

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
          <p className="text-xs text-muted-foreground">
            Cenário: <span className="font-semibold text-foreground">{scenario.title}</span> ({scenario.deliveries.length} entregas,{" "}
            {scenario.deliveries.reduce((sum, d) => sum + d.packages.length, 0)} pacotes)
          </p>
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
