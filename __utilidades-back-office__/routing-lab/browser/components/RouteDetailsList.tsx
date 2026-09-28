/**
 * browser/components/RouteDetailsList.tsx - Listagem detalhada e ordenada das paradas da rota.
 *
 * Exibe cada parada na sequência percorrida, métricas de cada trecho,
 * logradouros percorridos e permite seleção direta para navegação sincronizada no mapa.
 * Inclui o ponto de partida do veículo e o retorno à base quando configurados.
 */

import React, { useState } from "react";
import { ListOrdered, Package, MapPin, Copy, Check } from "lucide-react";
import type { Scenario, RouteLeg, ScenarioEndpoints, LabStop } from "../../core/types";
import { generateSequenceReport } from "../../core/exportReport";
import { copyToClipboard } from "../exportUtils";

export interface RouteDetailsListProps {
  readonly scenario: Scenario;
  readonly routeSequence?: readonly string[];
  readonly legs?: readonly RouteLeg[];
  readonly stops?: readonly LabStop[];
  readonly currentStepIndex?: number;
  readonly onSelectStep?: (stepIndex: number) => void;
  readonly endpoints?: ScenarioEndpoints;
  readonly className?: string;
}

interface ItineraryRow {
  readonly id: string;
  readonly type: "start-vehicle" | "delivery" | "return-vehicle";
  readonly rowNumber: number;
  readonly badgeNode: React.ReactNode;
  readonly title: string;
  readonly subtitle?: string;
  readonly viaStreet?: string;
  readonly packagesCount: number | null;
  readonly legDistText: string;
  readonly cumDistText: string;
  readonly stepToSelect?: number;
  readonly isSelected: boolean;
}

export const RouteDetailsList: React.FC<RouteDetailsListProps> = ({ scenario, routeSequence = [], legs = [], stops = [], currentStepIndex, onSelectStep, endpoints, className = "" }) => {
  const [isCopied, setIsCopied] = useState(false);

  if (routeSequence.length === 0) {
    return <div className={`p-4 rounded-lg border border-border bg-card text-muted-foreground text-xs text-center ${className}`}>Nenhuma rota disponível para listagem.</div>;
  }

  const activeEndpoints = endpoints ?? scenario.endpoints;
  const deliveryMap = new Map(scenario.deliveries.map((d) => [d.id, d]));
  const stopMap = new Map((stops ?? []).map((s) => [s.id, s]));

  const isExternalStart = activeEndpoints?.start.kind === "externalCoordinate" && !!activeEndpoints.start.externalCoordinate;
  const isCircular = isExternalStart && activeEndpoints?.end.kind === "returnToOrigin";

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

  const rows: ItineraryRow[] = [];
  let rowIndex = 1;

  // 1. Ponto de Partida Independente do Veículo (se ativo)
  if (isExternalStart && activeEndpoints.start.externalCoordinate) {
    const startCoord = activeEndpoints.start.externalCoordinate;
    rows.push({
      id: "row-start-vehicle",
      type: "start-vehicle",
      rowNumber: rowIndex++,
      badgeNode: (
        <span
          className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${isCircular ? "bg-emerald-600 text-white ring-2 ring-red-500" : "bg-emerald-600 text-white"}`}
          title={isCircular ? "Ponto de Partida e Retorno do Veículo (Circuito Circular - Borda Vermelha)" : "Ponto de Partida do Veículo"}
        >
          🚗
        </span>
      ),
      title: "Ponto de Partida do Veículo",
      subtitle: `Coordenadas: ${startCoord.lat.toFixed(5)}, ${startCoord.lng.toFixed(5)}`,
      packagesCount: null,
      legDistText: "Partida",
      cumDistText: "0 m",
      stepToSelect: 1,
      isSelected: currentStepIndex === 1,
    });
  }

  // 2. Entregas da sequência
  routeSequence.forEach((deliveryId, idx) => {
    const delivery = deliveryMap.get(deliveryId) ?? scenario.deliveries.find((d) => d.id === deliveryId || `stop_${d.id}` === deliveryId || d.pointId === deliveryId.replace("stop_", ""));
    const stop = stopMap.get(deliveryId) ?? stops?.find((s) => s.id === deliveryId || s.deliveryIds.includes(deliveryId));
    const leg = isExternalStart ? legs[idx] : idx > 0 ? legs[idx - 1] : undefined;
    const legDist = leg ? leg.vehicleDistanceMeters + (leg.walkDistanceMeters || 0) : 0;
    const cumDist = isExternalStart ? (cumulativeDistances[idx + 1] ?? 0) : (cumulativeDistances[idx] ?? 0);

    const stepNumber = isExternalStart ? idx + 1 : idx > 0 ? idx : undefined;
    const isSelected = currentStepIndex !== undefined && stepNumber !== undefined && currentStepIndex === stepNumber;

    const isLastDelivery = idx === routeSequence.length - 1;
    const badgeBg = !isExternalStart && idx === 0 ? "bg-emerald-600 text-white" : isLastDelivery && !isCircular ? "bg-red-600 text-white" : "bg-muted text-foreground border border-border";

    let title = delivery?.pointId ?? deliveryId.replace("del_", "");
    let subtitle = delivery?.notes;
    let packagesCount = delivery?.packages.length ?? 0;

    if (stop) {
      packagesCount = stop.packageCount;
      if (stop.notes) {
        title = stop.notes;
        subtitle = `${stop.deliveryIds.length} endereços atendidos a pé nesta parada`;
      } else if (stop.deliveryIds.length > 1) {
        title = `Parada #${idx + 1} (${stop.deliveryIds.length} endereços)`;
        subtitle = stop.anchor.streetName ? `Âncora: ${stop.anchor.streetName}` : `Coordenadas: ${stop.anchor.position.lat.toFixed(5)}, ${stop.anchor.position.lng.toFixed(5)}`;
      } else {
        const memberDel = deliveryMap.get(stop.deliveryIds[0]) ?? delivery;
        title = memberDel?.pointId ?? `Parada #${idx + 1}`;
        subtitle = memberDel?.notes ?? (stop.anchor.streetName ? `Âncora: ${stop.anchor.streetName}` : `Coordenadas: ${stop.anchor.position.lat.toFixed(5)}, ${stop.anchor.position.lng.toFixed(5)}`);
      }
    }

    rows.push({
      id: `row-del-${deliveryId}-${idx}`,
      type: "delivery",
      rowNumber: rowIndex++,
      badgeNode: <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${badgeBg}`}>{idx + 1}</span>,
      title,
      subtitle,
      viaStreet: leg && leg.streetNames && leg.streetNames.length > 0 ? `Via: ${leg.streetNames.join(" ➔ ")}` : undefined,
      packagesCount,
      legDistText: !isExternalStart && idx === 0 ? "Partida" : formatDistance(legDist),
      cumDistText: formatDistance(cumDist),
      stepToSelect: stepNumber,
      isSelected,
    });
  });

  // 3. Ponto de Retorno ao Veículo (se rota circular ativa)
  if (isCircular && activeEndpoints.start.externalCoordinate) {
    const startCoord = activeEndpoints.start.externalCoordinate;
    const returnLegIndex = legs.length - 1;
    const returnLeg = returnLegIndex >= 0 ? legs[returnLegIndex] : undefined;
    const returnDist = returnLeg ? returnLeg.vehicleDistanceMeters + (returnLeg.walkDistanceMeters || 0) : 0;
    const totalCumDist = cumulativeDistances[cumulativeDistances.length - 1] ?? 0;
    const returnStep = legs.length;
    const isSelected = currentStepIndex !== undefined && currentStepIndex === returnStep;

    rows.push({
      id: "row-return-vehicle",
      type: "return-vehicle",
      rowNumber: rowIndex++,
      badgeNode: (
        <span
          className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold bg-red-600 text-white ring-2 ring-red-400"
          title="Retorno ao Veículo / Base (Circuito Fechado)"
        >
          🏁
        </span>
      ),
      title: "Retorno ao Veículo / Base",
      subtitle: `Coordenadas: ${startCoord.lat.toFixed(5)}, ${startCoord.lng.toFixed(5)} (Circuito Fechado)`,
      viaStreet: returnLeg && returnLeg.streetNames && returnLeg.streetNames.length > 0 ? `Via: ${returnLeg.streetNames.join(" ➔ ")}` : undefined,
      packagesCount: null,
      legDistText: formatDistance(returnDist),
      cumDistText: formatDistance(totalCumDist),
      stepToSelect: returnStep,
      isSelected,
    });
  }

  return (
    <div className={`flex flex-col rounded-lg border border-border bg-card p-4 space-y-3 shadow-sm ${className}`}>
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <div className="flex items-center gap-2">
          <ListOrdered className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">Sequência Completa de Paradas ({rows.length})</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const text = generateSequenceReport(scenario, routeSequence, legs, activeEndpoints, stops);
              const ok = await copyToClipboard(text);
              if (ok) {
                setIsCopied(true);
                setTimeout(() => setIsCopied(false), 2000);
              }
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
            title="Copiar sequência ordenada completa de paradas em Markdown para IA"
          >
            {isCopied ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
            <span>{isCopied ? "Copiado!" : "Copiar Sequência"}</span>
          </button>
          <span className="text-[11px] text-muted-foreground hidden sm:inline">Clique numa parada para focar</span>
        </div>
      </div>

      <div className="max-h-[440px] overflow-y-auto border border-border rounded-md">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted text-muted-foreground sticky top-0 border-b border-border z-10">
            <tr>
              <th className="py-2 px-2.5 font-medium w-12 text-center">#</th>
              <th className="py-2 px-2.5 font-medium">Parada / Posto</th>
              <th className="py-2 px-2.5 font-medium text-center">Pacotes</th>
              <th className="py-2 px-2.5 font-medium text-right" title="Distância do trecho (veículo + caminhada) (malha viária)">
                Dist. Trecho (malha viária)
              </th>
              <th className="py-2 px-2.5 font-medium text-right" title="Distância acumulada (veículo + caminhada) (malha viária)">
                Dist. Acumulada (malha viária)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => row.stepToSelect !== undefined && onSelectStep?.(row.stepToSelect)}
                className={`cursor-pointer transition-colors ${row.isSelected ? "bg-primary/20 font-medium" : "hover:bg-muted/50"}`}
                title={row.stepToSelect !== undefined ? `Clique para inspecionar trecho até ${row.title}` : undefined}
              >
                <td className="py-2 px-2.5 text-center">{row.badgeNode}</td>

                <td className="py-2 px-2.5">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                    <span>{row.title}</span>
                  </div>
                  {row.subtitle && <span className="block text-[11px] text-muted-foreground truncate max-w-[200px] sm:max-w-xs">{row.subtitle}</span>}
                  {row.viaStreet && <span className="block text-[10px] text-primary/80 truncate max-w-[200px] sm:max-w-xs">{row.viaStreet}</span>}
                </td>

                <td className="py-2 px-2.5 text-center">
                  {row.packagesCount !== null ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Package className="h-3 w-3 text-muted-foreground" />
                      {row.packagesCount}
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">—</span>
                  )}
                </td>

                <td className="py-2 px-2.5 text-right font-mono text-muted-foreground">{row.legDistText}</td>

                <td className="py-2 px-2.5 text-right font-mono font-medium text-foreground">{row.cumDistText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
