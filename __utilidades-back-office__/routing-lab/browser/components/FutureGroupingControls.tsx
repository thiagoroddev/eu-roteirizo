/**
 * browser/components/FutureGroupingControls.tsx - Controles visuais de agrupamento futuro.
 *
 * Explicita na interface o contrato de capacidades de agrupamento, demonstrando claramente
 * que a fatia individual atual não realiza agrupamento oculto e preserva transparência absoluta.
 */

import { LAB_LABELS } from "../labels";
import { Layers, AlertCircle } from "lucide-react";

export const FutureGroupingControls = () => {
  return (
    <div className="p-4 rounded-lg border border-dashed border-border bg-muted/30">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">{LAB_LABELS.SECTIONS.GROUPING}</h3>
        </div>
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">Recurso Futuro (Fatia F+)</span>
      </div>

      <p className="text-xs text-muted-foreground mb-3">{LAB_LABELS.NOTICES.FUTURE_GROUPING}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 opacity-60 pointer-events-none">
        <div>
          <label htmlFor="grouping-stage-select" className="block text-xs font-medium text-foreground mb-1">
            Estratégia de Agrupamento
          </label>
          <select id="grouping-stage-select" disabled className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-muted-foreground" defaultValue="none">
            <option value="none">Nenhum (Percurso Único Individual)</option>
            <option value="cluster-first">Agrupamento Prévio (Cluster-First)</option>
            <option value="route-first">Roteirização Prévia e Particionamento</option>
          </select>
        </div>

        <div>
          <label htmlFor="grouping-radius-input" className="block text-xs font-medium text-foreground mb-1">
            Raio Máximo de Agrupamento (m)
          </label>
          <input id="grouping-radius-input" type="number" disabled value={50} className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-muted-foreground" readOnly />
        </div>
      </div>

      <div className="mt-3 flex items-start gap-1.5 text-[11px] text-muted-foreground">
        <AlertCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0 text-amber-600" aria-hidden="true" />
        <span>
          Todos os algoritmos ativos nesta bancada operam sob a capacidade <code>grouping: "none"</code>.
        </span>
      </div>
    </div>
  );
};
