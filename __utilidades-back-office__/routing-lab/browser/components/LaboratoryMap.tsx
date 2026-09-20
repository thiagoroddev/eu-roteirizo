/**
 * browser/components/LaboratoryMap.tsx - Mapa Leaflet isolado do laboratório de roteirização.
 *
 * Renderiza os pontos de entrega, extremos configurados e trajetos calculados pelos algoritmos,
 * permitindo inspeção visual direta de trechos sem acoplar ao mapa de produção.
 */

import { useState, useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Layers, X } from "lucide-react";
import type { Scenario, ScenarioEndpoints, RouteLeg } from "../../core/types";
import type { LabRunAttempt } from "../../core/manifest";

export interface LaboratoryMapProps {
  readonly scenario: Scenario;
  readonly endpoints?: ScenarioEndpoints;
  readonly attempts?: readonly LabRunAttempt[];
  readonly selectedAttemptId?: string | null;
  readonly onSelectLeg?: (leg: RouteLeg, index: number) => void;
  readonly onSelectAttempt?: (attemptId: string) => void;
  readonly className?: string;
}

const ROUTE_COLORS = [
  "#2563eb", // blue-600
  "#7c3aed", // violet-600
  "#059669", // emerald-600
  "#d97706", // amber-600
  "#dc2626", // red-600
  "#db2777", // pink-600
];

export const LaboratoryMap = ({
  scenario,
  endpoints,
  attempts = [],
  selectedAttemptId,
  onSelectLeg,
  onSelectAttempt,
  className = "w-full rounded-lg border border-border overflow-hidden",
}: LaboratoryMapProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersGroupRef = useRef<L.LayerGroup | null>(null);
  const [isLegendOpen, setIsLegendOpen] = useState(false);

  // Inicialização do mapa Leaflet
  useEffect(() => {
    if (!containerRef.current) return;

    try {
      const map = L.map(containerRef.current, {
        center: [-22.97, -43.2],
        zoom: 13,
        zoomControl: true,
        attributionControl: false,
        preferCanvas: true,
      });

      // OpenStreetMap mirror sem marca d'água e com CORS liberado
      const tileLayer = L.tileLayer("https://tile.openstreetmap.de/{z}/{x}/{y}.png", {
        maxZoom: 19,
        updateWhenIdle: true,
      });

      tileLayer.addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      layersGroupRef.current = layerGroup;
      mapRef.current = map;

      // Invalidação periódica e observação de redimensionamento do container
      const resizeObserver = new ResizeObserver(() => {
        try {
          map.invalidateSize();
        } catch {
          // ignore
        }
      });
      resizeObserver.observe(containerRef.current);

      const initTimeout = setTimeout(() => {
        try {
          map.invalidateSize();
        } catch {
          // ignore
        }
      }, 100);

      return () => {
        clearTimeout(initTimeout);
        resizeObserver.disconnect();
        map.remove();
        mapRef.current = null;
        layersGroupRef.current = null;
      };
    } catch {
      // Em ambientes de teste jsdom onde L.map pode falhar
      return undefined;
    }
  }, []);

  // Atualização dos marcadores e trajetos
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersGroupRef.current;
    if (!map || !layers) return;

    layers.clearLayers();

    const bounds = L.latLngBounds([]);

    // 1. Renderiza marcadores de entregas com numeração visível direta
    scenario.deliveries.forEach((delivery, index) => {
      const latlng: L.LatLngExpression = [delivery.coordinate.lat, delivery.coordinate.lng];
      bounds.extend(latlng);

      const isStart = endpoints?.start.deliveryId === delivery.id || (index === 0 && !endpoints?.start.deliveryId);
      const isEnd = endpoints?.end.deliveryId === delivery.id || (index === scenario.deliveries.length - 1 && !endpoints?.end.deliveryId);

      let fillColor = "#2563eb"; // blue
      if (isStart) fillColor = "#10b981"; // green
      if (isEnd) fillColor = "#ef4444"; // red

      const seqNumber = delivery.importedSequence ?? index + 1;

      // Pin circular numerado visível no mapa
      const pinIcon = L.divIcon({
        className: "routing-lab-stop-pin",
        html: `<div style="background-color: ${fillColor}; color: #ffffff; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #ffffff; box-shadow: 0 1px 4px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; font-size: ${seqNumber >= 100 ? "9px" : "11px"}; font-weight: 700; font-family: system-ui, sans-serif; cursor: pointer;">${seqNumber}</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const marker = L.marker(latlng, { icon: pinIcon });

      const tooltipContent = `<strong>#${seqNumber}</strong>${delivery.notes ? ` - ${delivery.notes}` : ` (${delivery.pointId})`}<br/>Pacotes: ${delivery.packages.length}`;
      marker.bindTooltip(tooltipContent, { direction: "top", offset: [0, -10] });

      layers.addLayer(marker);
    });

    // 2. Coordenadas externas de extremos (se configuradas)
    if (endpoints?.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate) {
      const startCoord = endpoints.start.externalCoordinate;
      bounds.extend([startCoord.lat, startCoord.lng]);
      const marker = L.circleMarker([startCoord.lat, startCoord.lng], {
        radius: 10,
        fillColor: "#059669",
        color: "#ffffff",
        weight: 3,
        fillOpacity: 0.9,
      }).bindTooltip("Origem Externa (Hub)", { permanent: true, direction: "bottom" });
      layers.addLayer(marker);
    }

    if (endpoints?.end.kind === "externalCoordinate" && endpoints.end.externalCoordinate) {
      const endCoord = endpoints.end.externalCoordinate;
      bounds.extend([endCoord.lat, endCoord.lng]);
      const marker = L.circleMarker([endCoord.lat, endCoord.lng], {
        radius: 10,
        fillColor: "#dc2626",
        color: "#ffffff",
        weight: 3,
        fillOpacity: 0.9,
      }).bindTooltip("Destino Externo", { permanent: true, direction: "bottom" });
      layers.addLayer(marker);
    }

    // 3. Trajetos das tentativas
    // Se selectedAttemptId estiver preenchido, desenhamos todas (com destaque para a selecionada),
    // ou se for null, desenhamos todas com espessura padrão para comparação simultânea
    const completedAttempts = attempts.filter((a) => a.status === "completed");

    completedAttempts.forEach((attempt) => {
      const attemptIndexInAll = attempts.findIndex((a) => a.attemptId === attempt.attemptId);
      const color = ROUTE_COLORS[(attemptIndexInAll >= 0 ? attemptIndexInAll : 0) % ROUTE_COLORS.length];
      const isSelected = selectedAttemptId === attempt.attemptId;
      const hasSpecificSelection = !!selectedAttemptId;

      // Se uma tentativa específica foi escolhida, ocultamos ou atenuamos as demais
      const isVisible = !hasSpecificSelection || isSelected;
      if (!isVisible) return;

      const legs = (attempt as { legs?: readonly RouteLeg[] }).legs ?? [];
      legs.forEach((leg, legIdx) => {
        let pathPoints: [number, number][] = [];
        let isDashed = false;

        if (leg.vehiclePathCoordinates && leg.vehiclePathCoordinates.length > 1) {
          pathPoints = leg.vehiclePathCoordinates.map((c) => [c.lat, c.lng]);
        } else {
          // Fallback visual: se as coordenadas viárias estiverem vazias ou tiverem <= 1 ponto,
          // conecta diretamente as coordenadas reais das entregas para visibilidade garantida
          const fromDel = scenario.deliveries.find((d) => d.id === leg.fromDeliveryId);
          const toDel = scenario.deliveries.find((d) => d.id === leg.toDeliveryId);
          if (fromDel && toDel) {
            pathPoints = [
              [fromDel.coordinate.lat, fromDel.coordinate.lng],
              [toDel.coordinate.lat, toDel.coordinate.lng],
            ];
            isDashed = true;
          }
        }

        if (pathPoints.length >= 2) {
          pathPoints.forEach((p) => bounds.extend(p));

          const polyline = L.polyline(pathPoints, {
            color,
            weight: isSelected ? 4.5 : 2.5,
            opacity: isSelected ? 0.95 : 0.65,
            dashArray: isDashed ? "5, 5" : undefined,
          });

          polyline.on("click", () => {
            onSelectLeg?.(leg, legIdx);
          });

          layers.addLayer(polyline);
        }
      });
    });

    // Ajusta o enquadramento do mapa com invalidateSize para garantir renderização
    const fitTimeout = setTimeout(() => {
      try {
        map.invalidateSize();
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [35, 35], maxZoom: 16 });
        }
      } catch {
        // ignore
      }
    }, 60);

    return () => clearTimeout(fitTimeout);
  }, [scenario, endpoints, attempts, selectedAttemptId, onSelectLeg]);

  return (
    <div className="relative w-full rounded-lg border border-border overflow-hidden bg-muted/20" style={{ height: "480px", minHeight: "480px" }}>
      <div ref={containerRef} className={className} style={{ height: "100%", minHeight: "480px", width: "100%" }} role="region" aria-label="Mapa do Laboratório de Roteirização" />
      {attempts.length > 0 && (
        <div className="absolute top-3 right-3 z-[400] flex flex-col items-end">
          <button
            type="button"
            onClick={() => setIsLegendOpen(!isLegendOpen)}
            className="flex items-center gap-1.5 bg-background/95 hover:bg-background backdrop-blur border border-border px-2.5 py-1.5 rounded-md shadow-md text-xs font-medium text-foreground transition-all cursor-pointer"
            title="Alternar exibição da legenda de rotas"
            aria-expanded={isLegendOpen}
          >
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Rotas ({attempts.length})</span>
            {selectedAttemptId && <span className="w-2 h-2 rounded-full bg-primary" />}
          </button>

          {isLegendOpen && (
            <div className="mt-1.5 bg-background/95 backdrop-blur border border-border p-2.5 rounded-md shadow-lg text-[11px] space-y-2 w-64 animate-in fade-in">
              <div className="flex items-center justify-between border-b border-border pb-1">
                <span className="font-semibold text-foreground">Legenda de Rotas:</span>
                <div className="flex items-center gap-2">
                  {selectedAttemptId && (
                    <button type="button" onClick={() => onSelectAttempt?.("")} className="text-[10px] text-primary hover:underline font-medium cursor-pointer">
                      Ver Todas
                    </button>
                  )}
                  <button type="button" onClick={() => setIsLegendOpen(false)} className="text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer" title="Fechar legenda">
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="space-y-1 max-h-56 overflow-y-auto">
                {attempts.map((att, i) => {
                  const isSelected = selectedAttemptId === att.attemptId;
                  return (
                    <div
                      key={att.attemptId}
                      onClick={() => onSelectAttempt?.(isSelected ? "" : att.attemptId)}
                      title={`Clique para ${isSelected ? "ver todas as rotas" : "focar apenas esta receita"}`}
                      className={`flex items-center justify-between gap-1.5 cursor-pointer rounded px-1.5 py-1 transition-colors ${isSelected ? "bg-primary/20 font-bold text-foreground" : "hover:bg-muted text-muted-foreground"}`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="w-3 h-1.5 rounded flex-shrink-0" style={{ backgroundColor: ROUTE_COLORS[i % ROUTE_COLORS.length] }} />
                        <span className="truncate">{att.recipeName}</span>
                      </div>
                      {isSelected && <span className="text-[9px] text-primary font-bold">ATIVA</span>}
                    </div>
                  );
                })}
              </div>

              {/* Legenda explicativa dos círculos */}
              <div className="border-t border-border pt-2 mt-2 space-y-1.5">
                <span className="font-semibold text-foreground block text-[10px]">Legenda dos Círculos (Paradas):</span>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-emerald-500 border border-white flex items-center justify-center text-[9px] text-white font-bold flex-shrink-0">1</span>
                  <span>Ponto inicial / 1ª parada</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-blue-600 border border-white flex items-center justify-center text-[9px] text-white font-bold flex-shrink-0">N</span>
                  <span>Paradas intermediárias</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-red-500 border border-white flex items-center justify-center text-[9px] text-white font-bold flex-shrink-0">F</span>
                  <span>Ponto final / Última parada</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
