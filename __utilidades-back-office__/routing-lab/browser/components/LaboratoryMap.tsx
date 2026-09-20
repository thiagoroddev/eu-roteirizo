/**
 * browser/components/LaboratoryMap.tsx - Mapa Leaflet isolado do laboratório de roteirização.
 *
 * Renderiza os pontos de entrega, extremos configurados e trajetos calculados pelos algoritmos,
 * permitindo inspeção visual direta de trechos sem acoplar ao mapa de produção.
 */

import { useState, useEffect, useRef, useMemo } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Layers, X } from "lucide-react";
import type { Scenario, ScenarioEndpoints, RouteLeg } from "../../core/types";
import type { LabRunAttempt } from "../../core/manifest";
import type { StepDecisionTrace } from "../../core/trace";
import { computeHaversineMeters } from "../../core/trace";

export interface LaboratoryMapProps {
  readonly scenario: Scenario;
  readonly endpoints?: ScenarioEndpoints;
  readonly attempts?: readonly LabRunAttempt[];
  readonly selectedAttemptId?: string | null;
  readonly activeStepTrace?: StepDecisionTrace | null;
  /** Sequência ordenada de entregas da receita ativa */
  readonly activeSequence?: readonly string[];
  /** Modo de numeração dos pinos no mapa */
  readonly pinNumberingMode?: "route" | "original";
  readonly onTogglePinNumberingMode?: (mode: "route" | "original") => void;
  readonly showRoadDiscarded?: boolean;
  readonly showStraightDiscarded?: boolean;
  /** Compatibilidade legado */
  readonly showDiscardedCandidates?: boolean;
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

const formatDist = (meters?: number): string => {
  if (meters === undefined || isNaN(meters)) return "—";
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
};

export const LaboratoryMap = ({
  scenario,
  endpoints,
  attempts = [],
  selectedAttemptId,
  activeStepTrace,
  activeSequence,
  pinNumberingMode,
  onTogglePinNumberingMode,
  showRoadDiscarded = true,
  showStraightDiscarded = true,
  showDiscardedCandidates,
  onSelectLeg,
  onSelectAttempt,
  className = "w-full rounded-lg border border-border overflow-hidden",
}: LaboratoryMapProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersGroupRef = useRef<L.LayerGroup | null>(null);
  const allBoundsRef = useRef<L.LatLngBounds | null>(null);
  const [isLegendOpen, setIsLegendOpen] = useState(false);
  const [internalPinMode, setInternalPinMode] = useState<"route" | "original">("route");

  const effectivePinMode = pinNumberingMode ?? internalPinMode;

  const handleTogglePinMode = (mode: "route" | "original") => {
    if (onTogglePinNumberingMode) {
      onTogglePinNumberingMode(mode);
    } else {
      setInternalPinMode(mode);
    }
  };

  const effectiveRoadDiscarded = showRoadDiscarded ?? showDiscardedCandidates ?? true;
  const effectiveStraightDiscarded = showStraightDiscarded ?? showDiscardedCandidates ?? true;

  // Determina a sequência ativa da rota para ordenar os pinos dinamicamente
  const effectiveSequence = useMemo(() => {
    if (activeSequence && activeSequence.length > 0) return activeSequence;
    if (selectedAttemptId) {
      const att = attempts.find((a) => a.attemptId === selectedAttemptId);
      if (att?.routeSequence && att.routeSequence.length > 0) return att.routeSequence;
    }
    const completed = attempts.find((a) => a.status === "completed");
    return completed?.routeSequence ?? undefined;
  }, [activeSequence, selectedAttemptId, attempts]);

  const sequenceIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    if (effectiveSequence && effectiveSequence.length > 0) {
      effectiveSequence.forEach((delId, idx) => {
        map.set(delId, idx + 1);
      });
    }
    return map;
  }, [effectiveSequence]);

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
        doubleClickZoom: false, // Desativa zoom duplo padrão para suportar re-enquadramento no duplo clique
      });

      // Duplo clique em qualquer lugar do mapa re-enquadra todas as paradas do cenário
      map.on("dblclick", () => {
        if (allBoundsRef.current && allBoundsRef.current.isValid()) {
          map.fitBounds(allBoundsRef.current, { padding: [35, 35], maxZoom: 16 });
        }
      });

      // OpenStreetMap mirror com alta disponibilidade e CORS liberado
      const tileLayer = L.tileLayer("https://tile.openstreetmap.de/{z}/{x}/{y}.png", {
        maxZoom: 19,
        updateWhenIdle: true,
      });

      tileLayer.addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      layersGroupRef.current = layerGroup;
      mapRef.current = map;

      // Observação de redimensionamento do container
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

    // 1. Renderiza marcadores de entregas com numeração dinâmica pela rota ativa
    scenario.deliveries.forEach((delivery, index) => {
      const latlng: L.LatLngExpression = [delivery.coordinate.lat, delivery.coordinate.lng];
      bounds.extend(latlng);

      const originalOrder = delivery.importedSequence ?? index + 1;
      const routeOrder = sequenceIndexMap.get(delivery.id);

      const isRouteMode = effectivePinMode === "route" && routeOrder !== undefined;
      const seqNumber = isRouteMode ? routeOrder : originalOrder;

      let isStart = false;
      let isEnd = false;

      if (isRouteMode && effectiveSequence) {
        isStart = routeOrder === 1;
        isEnd = routeOrder === effectiveSequence.length;
      } else {
        isStart = endpoints?.start.deliveryId === delivery.id || (index === 0 && !endpoints?.start.deliveryId);
        isEnd = endpoints?.end.deliveryId === delivery.id || (index === scenario.deliveries.length - 1 && !endpoints?.end.deliveryId);
      }

      let fillColor = "#2563eb"; // blue
      if (isStart) fillColor = "#10b981"; // green
      if (isEnd) fillColor = "#ef4444"; // red

      // Pin circular numerado visível no mapa
      const pinIcon = L.divIcon({
        className: "routing-lab-stop-pin",
        html: `<div style="background-color: ${fillColor}; color: #ffffff; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #ffffff; box-shadow: 0 1px 4px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; font-size: ${seqNumber >= 100 ? "9px" : "11px"}; font-weight: 700; font-family: system-ui, sans-serif; cursor: pointer;" title="Parada #${seqNumber}">${seqNumber}</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const marker = L.marker(latlng, { icon: pinIcon });

      const tooltipContent = `<strong>Parada #${seqNumber}</strong>${
        isRouteMode && routeOrder !== originalOrder ? ` <span style="font-size: 10px; color: #94a3b8;">(Original: #${originalOrder})</span>` : ""
      }${delivery.notes ? `<br/>${delivery.notes}` : ` (${delivery.pointId})`}<br/>Pacotes: ${delivery.packages.length}`;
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
    const completedAttempts = attempts.filter((a) => a.status === "completed");

    completedAttempts.forEach((attempt) => {
      const attemptIndexInAll = attempts.findIndex((a) => a.attemptId === attempt.attemptId);
      const color = ROUTE_COLORS[(attemptIndexInAll >= 0 ? attemptIndexInAll : 0) % ROUTE_COLORS.length];
      const isSelected = selectedAttemptId === attempt.attemptId;
      const hasSpecificSelection = !!selectedAttemptId;

      const isVisible = !hasSpecificSelection || isSelected;
      if (!isVisible) return;

      const legs = (attempt as { legs?: readonly RouteLeg[] }).legs ?? [];
      legs.forEach((leg, legIdx) => {
        let pathPoints: [number, number][] = [];
        let isDashed = false;

        if (leg.vehiclePathCoordinates && leg.vehiclePathCoordinates.length > 1) {
          pathPoints = leg.vehiclePathCoordinates.map((c) => [c.lat, c.lng]);
        } else {
          // Fallback visual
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

    allBoundsRef.current = bounds;

    // 4. Renderização do passo ativo e opções descartadas para explicabilidade algorítmica
    if (activeStepTrace) {
      const fromDel = activeStepTrace.fromDeliveryId ? scenario.deliveries.find((d) => d.id === activeStepTrace.fromDeliveryId) : scenario.deliveries[0];
      const chosenDel = scenario.deliveries.find((d) => d.id === activeStepTrace.chosenDeliveryId);

      if (fromDel && chosenDel) {
        const fromCoord: [number, number] = [fromDel.coordinate.lat, fromDel.coordinate.lng];
        const chosenCoord: [number, number] = [chosenDel.coordinate.lat, chosenDel.coordinate.lng];

        // Bounds dedicados exclusivamente para o enquadramento do passo atual
        const stepBounds = L.latLngBounds([fromCoord, chosenCoord]);

        // Localiza a perna correspondente na tentativa ativa para extrair o trajeto viário real
        const activeAttempt = attempts.find((a) => a.attemptId === selectedAttemptId) || attempts.find((a) => a.status === "completed");
        const correspondingLeg =
          activeAttempt?.legs?.[activeStepTrace.stepIndex - 1] ??
          activeAttempt?.legs?.find((l) => l.fromDeliveryId === activeStepTrace.fromDeliveryId && l.toDeliveryId === activeStepTrace.chosenDeliveryId);

        // A. Trajeto do Vencedor na Malha Viária (Ruas reais)
        let winnerRoadCoords: [number, number][] = [];
        if (correspondingLeg?.vehiclePathCoordinates && correspondingLeg.vehiclePathCoordinates.length > 1) {
          winnerRoadCoords = correspondingLeg.vehiclePathCoordinates.map((c) => [c.lat, c.lng]);
        } else {
          const chosenCand = activeStepTrace.candidatesEvaluated.find((c) => c.chosen);
          if (chosenCand?.roadPathCoordinates && chosenCand.roadPathCoordinates.length > 1) {
            winnerRoadCoords = chosenCand.roadPathCoordinates.map((c) => [c.lat, c.lng]);
          }
        }

        if (winnerRoadCoords.length >= 2) {
          winnerRoadCoords.forEach((p) => stepBounds.extend(p));
          const roadLine = L.polyline(winnerRoadCoords, {
            color: "#ef4444", // Vermelho vibrante para rota na malha viária
            weight: 6,
            opacity: 0.95,
            lineCap: "round",
            lineJoin: "round",
          }).bindTooltip(
            `<strong>Passo ${activeStepTrace.stepIndex}: Trajeto na Malha Viária</strong><br/>` +
              `De: #${sequenceIndexMap.get(fromDel.id) ?? fromDel.pointId ?? fromDel.id.replace("del_", "")} ➔ Para: #${sequenceIndexMap.get(chosenDel.id) ?? chosenDel.pointId ?? chosenDel.id.replace("del_", "")}<br/>` +
              `Distância Ruas: ${formatDist(correspondingLeg?.vehicleDistanceMeters ?? activeStepTrace.cumulativeDistanceMeters)}<br/>` +
              `<span style="font-size: 10px; color: #444;">${activeStepTrace.rationale}</span>`,
            { direction: "top", offset: [0, -10] }
          );
          layers.addLayer(roadLine);
        } else {
          // Fallback em linha reta se não houver coordenadas viárias intermediárias
          const fallbackLine = L.polyline([fromCoord, chosenCoord], {
            color: "#ef4444",
            weight: 6,
            opacity: 0.95,
          }).bindTooltip(`Passo ${activeStepTrace.stepIndex}: ${activeStepTrace.rationale}`, {
            direction: "top",
            offset: [0, -10],
          });
          layers.addLayer(fallbackLine);
        }

        // B. Linha Reta Aérea do Vencedor (para comparação direta e transparente com a rua)
        if (effectiveStraightDiscarded) {
          const winnerCand = activeStepTrace.candidatesEvaluated.find((c) => c.chosen);
          const straightMeters = winnerCand?.straightLineDistanceMeters ?? computeHaversineMeters({ lat: fromCoord[0], lng: fromCoord[1] }, { lat: chosenCoord[0], lng: chosenCoord[1] });

          const straightLine = L.polyline([fromCoord, chosenCoord], {
            color: "#0ea5e9", // Ciano tracejado
            weight: 2.5,
            opacity: 0.85,
            dashArray: "5, 5",
          }).bindTooltip(`<strong>Passo ${activeStepTrace.stepIndex}: Linha Reta Aérea</strong><br/>` + `Distância Aérea: ${formatDist(straightMeters)}`, {
            direction: "center",
            sticky: true,
          });
          layers.addLayer(straightLine);
        }

        // C. Opções Concorrentes Descartadas pelo Algoritmo
        if (activeStepTrace.candidatesEvaluated) {
          activeStepTrace.candidatesEvaluated.forEach((c) => {
            if (c.chosen) return;
            const candCoord = c.coordinate ?? scenario.deliveries.find((d) => d.id === c.deliveryId)?.coordinate;
            if (!candCoord) return;

            const toCoord: [number, number] = [candCoord.lat, candCoord.lng];
            const originalCandOrder = scenario.deliveries.find((d) => d.id === c.deliveryId)?.importedSequence;
            const routeCandOrder = sequenceIndexMap.get(c.deliveryId);
            const label = effectivePinMode === "route" && routeCandOrder !== undefined ? `${routeCandOrder}` : (c.pointId ?? c.deliveryId.replace("del_", ""));

            // C.1. Trajeto na Malha Viária dos Descartados (Pontilhado Roxo)
            if (effectiveRoadDiscarded && c.roadPathCoordinates && c.roadPathCoordinates.length > 1) {
              const candRoadPath: [number, number][] = c.roadPathCoordinates.map((p) => [p.lat, p.lng]);
              candRoadPath.forEach((p) => stepBounds.extend(p));
              const roadRay = L.polyline(candRoadPath, {
                color: "#9333ea", // Roxo
                weight: 3.5,
                opacity: 0.85,
                dashArray: "5, 5",
              }).bindTooltip(
                `<strong>Opção Descartada na Malha Viária: #${label}</strong>${originalCandOrder ? ` <span style="font-size: 10px; color: #ccc;">(Original #${originalCandOrder})</span>` : ""}<br/>` +
                  `Distância Ruas: ${formatDist(c.distanceMeters)} (${c.deltaMeters !== undefined && c.deltaMeters > 0 ? `+${Math.round(c.deltaMeters)}m` : ""})<br/>` +
                  `<span style="font-size: 10px; color: #444;">${c.reason ?? "Preterida pelo algoritmo"}</span>`,
                { direction: "center", sticky: true }
              );
              layers.addLayer(roadRay);
            }

            // C.2. Linha Reta Aérea dos Descartados (Pontilhado Âmbar)
            if (effectiveStraightDiscarded) {
              stepBounds.extend(toCoord);
              const candStraightMeters = c.straightLineDistanceMeters ?? computeHaversineMeters({ lat: fromCoord[0], lng: fromCoord[1] }, candCoord);
              const straightRay = L.polyline([fromCoord, toCoord], {
                color: "#f59e0b", // Âmbar
                weight: 2,
                opacity: 0.75,
                dashArray: "6, 6",
              }).bindTooltip(
                `<strong>Opção Descartada em Linha Reta: #${label}</strong>${originalCandOrder ? ` <span style="font-size: 10px; color: #ccc;">(Original #${originalCandOrder})</span>` : ""}<br/>` +
                  `Distância Aérea: ${formatDist(candStraightMeters)}<br/>` +
                  `<span style="font-size: 10px; color: #444;">${c.reason ?? "Preterida pelo algoritmo"}</span>`,
                { direction: "center", sticky: true }
              );
              layers.addLayer(straightRay);
            }
          });
        }

        // Ao selecionar ou navegar por passos, enquadra 2 níveis mais próximo do chão (zoom 19, nível de rua/lote)
        const fitTimeout = setTimeout(() => {
          try {
            map.invalidateSize();
            if (stepBounds.isValid()) {
              map.fitBounds(stepBounds, { padding: [40, 40], maxZoom: 19 });
            }
          } catch {
            // ignore
          }
        }, 60);

        return () => clearTimeout(fitTimeout);
      }
    }

    // Se nenhum passo específico estiver ativo, enquadra todo o cenário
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
  }, [scenario, endpoints, attempts, selectedAttemptId, onSelectLeg, activeStepTrace, effectiveRoadDiscarded, effectiveStraightDiscarded, effectivePinMode, sequenceIndexMap, effectiveSequence]);

  return (
    <div className="relative w-full rounded-lg border border-border overflow-hidden bg-muted/20" style={{ height: "580px", minHeight: "580px" }}>
      <div ref={containerRef} className={className} style={{ height: "100%", minHeight: "580px", width: "100%" }} role="region" aria-label="Mapa do Laboratório de Roteirização" />

      {/* Dica discreta de interação */}
      <div className="absolute bottom-2 right-2 z-[300] bg-background/80 backdrop-blur text-[10px] text-muted-foreground px-2 py-0.5 rounded border border-border pointer-events-none select-none">
        Duplo clique no mapa enquadra todas as paradas
      </div>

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
            <div className="mt-1.5 bg-background/95 backdrop-blur border border-border p-2.5 rounded-md shadow-lg text-[11px] space-y-2 w-72 animate-in fade-in">
              <div className="flex items-center justify-between border-b border-border pb-1">
                <span className="font-semibold text-foreground">Legenda do Laboratório:</span>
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

              {/* Lista de Receitas Executadas */}
              <div className="space-y-1 max-h-44 overflow-y-auto">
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

              {/* Alternador de Numeração dos Pinos */}
              <div className="border-t border-border pt-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground block text-[10px]">Numeração dos Pinos:</span>
                  <span className="text-[9px] text-muted-foreground font-mono">{effectivePinMode === "route" ? "Ordem da Rota" : "Original"}</span>
                </div>
                <div className="grid grid-cols-2 gap-1 bg-muted p-0.5 rounded border border-border">
                  <button
                    type="button"
                    onClick={() => handleTogglePinMode("route")}
                    className={`px-1.5 py-1 text-[10px] font-medium rounded transition-colors cursor-pointer text-center ${
                      effectivePinMode === "route" ? "bg-background text-foreground shadow-xs font-semibold" : "text-muted-foreground hover:text-foreground"
                    }`}
                    title="Exibe o número da parada na sequência do algoritmo ativo (1, 2, 3...)"
                  >
                    Ordem da Rota
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePinMode("original")}
                    className={`px-1.5 py-1 text-[10px] font-medium rounded transition-colors cursor-pointer text-center ${
                      effectivePinMode === "original" ? "bg-background text-foreground shadow-xs font-semibold" : "text-muted-foreground hover:text-foreground"
                    }`}
                    title="Exibe a numeração original de importação"
                  >
                    Original Bruta
                  </button>
                </div>
              </div>

              {/* Legenda explicativa das camadas de decisão */}
              <div className="border-t border-border pt-2 space-y-1.5">
                <span className="font-semibold text-foreground block text-[10px]">Trilha do Passo Selecionado:</span>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-red-500 rounded flex-shrink-0" />
                  <span>Vencedor na Malha Viária (Ruas)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-sky-500 rounded flex-shrink-0" />
                  <span>Linha Reta Aérea (Referência)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-purple-600 rounded flex-shrink-0" />
                  <span>Descartado na Malha Viária</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-amber-500 rounded flex-shrink-0" />
                  <span>Descartado em Linha Reta</span>
                </div>
              </div>

              {/* Legenda explicativa dos círculos */}
              <div className="border-t border-border pt-2 space-y-1.5">
                <span className="font-semibold text-foreground block text-[10px]">Círculos de Parada:</span>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-emerald-500 border border-white flex items-center justify-center text-[9px] text-white font-bold flex-shrink-0">1</span>
                  <span>{effectivePinMode === "route" ? "1ª parada da rota ativa" : "Ponto inicial original"}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-blue-600 border border-white flex items-center justify-center text-[9px] text-white font-bold flex-shrink-0">N</span>
                  <span>{effectivePinMode === "route" ? "Paradas sequenciais da rota" : "Paradas intermediárias"}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-red-500 border border-white flex items-center justify-center text-[9px] text-white font-bold flex-shrink-0">F</span>
                  <span>{effectivePinMode === "route" ? "Última parada da rota ativa" : "Ponto final original"}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
