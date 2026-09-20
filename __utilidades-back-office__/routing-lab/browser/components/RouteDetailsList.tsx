/**
 * browser/components/RouteDetailsList.tsx - Listagem detalhada e ordenada das paradas da rota.
 *
 * Exibe cada parada na sequência percorrida, métricas de cada trecho,
 * logradouros percorridos e permite seleção direta para navegação sincronizada no mapa.
 */

import React from "react";
import { ListOrdered, Package, MapPin } from "lucide-react";
import type { Scenario, RouteLeg } from "../../core/types";

export interface RouteDetailsListProps {
  readonly scenario: Scenario;
  readonly routeSequence?: readonly string[];
  readonly legs?: readonly RouteLeg[];
  readonly currentStepIndex?: number;
  readonly onSelectStep?: (stepIndex: number) => void;
  readonly className?: string;
}

export const RouteDetailsList: React.FC<RouteDetailsListProps> = ({ scenario, routeSequence = [], legs = [], currentStepIndex, onSelectStep, className = "" }) => {
  if (routeSequence.length === 0) {
    return <div className={`p-4 rounded-lg border border-border bg-card text-muted-foreground text-xs text-center ${className}`}>Nenhuma rota disponível para listagem.</div>;
  }

  const deliveryMap = new Map(scenario.deliveries.map((d) => [d.id, d]));

  // Pré-computa distâncias acumuladas a partir das pernas (legs)
  let cumulativeDist = 0;
  const cumulativeDistances: number[] = [0];

  legs.forEach((leg) => {
    const dist = leg.vehicleDistanceMeters + (leg.walkDistanceMeters || 0);
    cumulativeDist += dist;
    cumulativeDistances.push(cumulativeDist);
  });

  const formatDistance = (meters: number): string => {
    return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${meters.toFixed(0)} m`;
  };

  return (
    <div className={`rounded-lg border border-border bg-card p-4 space-y-3 shadow-sm ${className}`}>
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <div className="flex items-center gap-2">
          <ListOrdered className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">Sequência Completa de Paradas ({routeSequence.length})</h3>
        </div>
        <span className="text-[11px] text-muted-foreground">Clique numa parada para focar o trecho</span>
      </div>

      <div className="max-h-72 overflow-y-auto border border-border rounded-md">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted text-muted-foreground sticky top-0 border-b border-border z-10">
            <tr>
              <th className="py-2 px-2.5 font-medium w-12 text-center">#</th>
              <th className="py-2 px-2.5 font-medium">Parada / Endereço</th>
              <th className="py-2 px-2.5 font-medium text-center">Pacotes</th>
              <th className="py-2 px-2.5 font-medium text-right">Trecho</th>
              <th className="py-2 px-2.5 font-medium text-right">Acumulado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {routeSequence.map((deliveryId, idx) => {
              const delivery = deliveryMap.get(deliveryId);
              const leg = idx > 0 ? legs[idx - 1] : undefined;
              const legDist = leg ? leg.vehicleDistanceMeters + (leg.walkDistanceMeters || 0) : 0;
              const cumDist = cumulativeDistances[idx] ?? 0;
              const isSelectedStep = currentStepIndex !== undefined && idx === currentStepIndex;

              return (
                <tr
                  key={`${deliveryId}-${idx}`}
                  onClick={() => idx > 0 && onSelectStep?.(idx)}
                  className={`cursor-pointer transition-colors ${isSelectedStep ? "bg-primary/20 font-medium" : "hover:bg-muted/50"}`}
                  title={idx > 0 ? `Clique para inspecionar trecho até a parada ${idx + 1}` : undefined}
                >
                  <td className="py-2 px-2.5 text-center">
                    <span
                      className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${
                        idx === 0 ? "bg-emerald-600 text-white" : idx === routeSequence.length - 1 ? "bg-red-600 text-white" : "bg-muted text-foreground border border-border"
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </td>

                  <td className="py-2 px-2.5">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                      <span>{delivery?.pointId ?? deliveryId.replace("del_", "")}</span>
                    </div>
                    {delivery?.notes && <span className="block text-[11px] text-muted-foreground truncate max-w-[200px] sm:max-w-xs">{delivery.notes}</span>}
                    {leg && leg.streetNames && leg.streetNames.length > 0 && (
                      <span className="block text-[10px] text-primary/80 truncate max-w-[200px] sm:max-w-xs">Via: {leg.streetNames.join(" ➔ ")}</span>
                    )}
                  </td>

                  <td className="py-2 px-2.5 text-center">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Package className="h-3 w-3 text-muted-foreground" />
                      {delivery?.packages.length ?? 0}
                    </span>
                  </td>

                  <td className="py-2 px-2.5 text-right font-mono text-muted-foreground">{idx === 0 ? "Partida" : formatDistance(legDist)}</td>

                  <td className="py-2 px-2.5 text-right font-mono font-medium text-foreground">{formatDistance(cumDist)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
