/**
 * browser/components/LegInspector.tsx - Painel de inspeção detalhada de um trecho viário.
 */

import type { RouteLeg } from "../../core/types";
import { Info, X, AlertTriangle, ArrowRight } from "lucide-react";

export interface LegInspectorProps {
  readonly leg: RouteLeg | null;
  readonly legIndex: number | null;
  readonly onClose: () => void;
}

export const LegInspector = ({ leg, legIndex, onClose }: LegInspectorProps) => {
  if (!leg || legIndex === null) return null;

  return (
    <div className="p-3 rounded-lg border border-border bg-card shadow-md space-y-2 text-xs">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          <Info className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Inspeção do Trecho #{legIndex + 1}</span>
        </div>
        <button type="button" onClick={onClose} className="rounded p-0.5 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 font-mono text-[11px] bg-muted/40 p-2 rounded">
        <span>{leg.fromDeliveryId ?? "ORIGEM"}</span>
        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
        <span>{leg.toDeliveryId ?? "DESTINO"}</span>
      </div>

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
          <strong className={leg.status === "connected" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"}>{leg.status === "connected" ? "Conectado à via" : "Estimado"}</strong>
        </div>
      </div>

      {leg.streetNames && leg.streetNames.length > 0 && (
        <div className="text-[11px] text-muted-foreground bg-muted/20 p-2 rounded">
          <span className="font-medium text-foreground">Vias percorridas: </span>
          <span>{leg.streetNames.join(" ➔ ")}</span>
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
