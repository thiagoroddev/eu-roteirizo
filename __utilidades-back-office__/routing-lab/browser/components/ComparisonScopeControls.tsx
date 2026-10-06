/**
 * browser/components/ComparisonScopeControls.tsx - Controles visuais de escopo comparável e cobertura.
 *
 * Permite inspecionar a cobertura do roteiro exportado de referência (ex: 29 de 43 entregas, 67%)
 * e alternar entre o universo completo e o recorte justo da referência.
 */

import type { ComparisonScopeMode, Scenario } from "../../core/types";
import { Layers, CheckCircle2, AlertCircle, Info } from "lucide-react";
import { referenceImportNotices } from "../referencePresentation";

export interface ComparisonScopeControlsProps {
  readonly scenario: Scenario;
  readonly baseScenario: Scenario;
  readonly scopeMode: ComparisonScopeMode;
  readonly onToggleScope: (mode: ComparisonScopeMode) => void;
  readonly disabled?: boolean;
}

export const ComparisonScopeControls = ({ scenario, baseScenario, scopeMode, onToggleScope, disabled = false }: ComparisonScopeControlsProps) => {
  const reference = baseScenario.referenceRoute ?? scenario.referenceRoute;
  if (!reference) {
    return null;
  }

  const { coverage, routeName } = reference;
  const { warnings } = referenceImportNotices(reference);
  const { plannedDeliveryCount, universeDeliveryCount, isPartial, isComplete } = coverage;

  const percentage = universeDeliveryCount > 0 ? Math.round((plannedDeliveryCount / universeDeliveryCount) * 100) : 0;
  const unplannedCount = Math.max(0, universeDeliveryCount - plannedDeliveryCount);

  return (
    <div className="p-3 bg-muted/40 rounded-lg border border-border space-y-2.5">
      {/* 1. Indicador de Cobertura do Roteiro */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold text-foreground">
            Cobertura da Referência: <span className="font-normal text-muted-foreground">"{routeName}"</span>
          </span>
        </div>

        {isPartial ? (
          <div
            data-testid="scope-coverage-badge"
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30"
          >
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Roteiro em construção:{" "}
              <strong>
                {plannedDeliveryCount} de {universeDeliveryCount} endereços
              </strong>{" "}
              ({percentage}%) · {unplannedCount} {unplannedCount === 1 ? "não planejado" : "não planejados"}
            </span>
          </div>
        ) : isComplete ? (
          <div
            data-testid="scope-coverage-badge"
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Roteiro completo:{" "}
              <strong>
                {plannedDeliveryCount} de {universeDeliveryCount} endereços
              </strong>{" "}
              (100%)
            </span>
          </div>
        ) : null}
      </div>

      {/* Ajustes da conversão para endereços (TASK-BG-055): avisos, não falta de cobertura. */}
      {warnings.length > 0 && (
        <ul data-testid="scope-migration-warnings" aria-label="Ajustes da conversão para endereços" className="space-y-0.5 text-[11px] text-muted-foreground">
          {warnings.map((warning) => (
            <li key={warning} className="flex items-start gap-1.5">
              <Info className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
              <span>{warning}</span>
            </li>
          ))}
        </ul>
      )}

      {/* 2. Alternador de Escopo de Comparação (se parcial) */}
      {isPartial && (
        <div className="pt-2 border-t border-border/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-foreground block">Escopo da Bateria de Algoritmos:</span>
              <p className="text-[11px] text-muted-foreground">
                {scopeMode === "reference_subset"
                  ? `✓ Comparação justa: Todas as receitas calculam trajetos apenas sobre as ${plannedDeliveryCount} entregas da referência.`
                  : `⚠️ Comparação ampla: Heurísticas calculam sobre todo o romaneio (${universeDeliveryCount} entregas).`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-background p-1 rounded-md border border-border shrink-0">
              <button
                type="button"
                disabled={disabled}
                aria-pressed={scopeMode === "universe"}
                onClick={() => onToggleScope("universe")}
                className={`px-2.5 py-1 text-xs rounded transition-all cursor-pointer font-medium ${
                  scopeMode === "universe" ? "bg-primary text-primary-foreground font-semibold shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Universo Completo ({universeDeliveryCount})
              </button>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={scopeMode === "reference_subset"}
                onClick={() => onToggleScope("reference_subset")}
                className={`px-2.5 py-1 text-xs rounded transition-all cursor-pointer font-medium ${
                  scopeMode === "reference_subset" ? "bg-primary text-primary-foreground font-semibold shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Recorte do Roteiro ({plannedDeliveryCount})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
