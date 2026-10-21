/**
 * browser/components/LaboratoryMap.tsx - Mapa Leaflet isolado do laboratório de roteirização.
 *
 * Renderiza os pontos de entrega, extremos configurados e trajetos calculados pelos algoritmos,
 * permitindo inspeção visual direta de trechos sem acoplar ao mapa de produção.
 */

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Layers, X } from "lucide-react";
import { Button } from "../../../../src/components/ui/button";
import { cn } from "@/lib/utils";
import type { Scenario, ScenarioEndpoints, RouteLeg, Coordinate, NormalizedDelivery, LabStop, OperationalAssumptions } from "../../core/types";
import { situacaoDoTrecho } from "../../core/legSituation";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "../../core/types";
import { computeDeliveryServiceSeconds } from "../../core/evaluateGrouped";
import type { LabRunAttempt } from "../../core/manifest";
import type { StepDecisionTrace } from "../../core/trace";
import type { GroupingConfig } from "../../core/grouping";
import { computeHaversineMeters } from "../../core/trace";
import { anchorEvidenceFor, anchorWalkFor, countedFinalLegMeters, stopWalkTotals, type WalkTotals } from "../../core/walkBreakdown";
import { haversine } from "../../../../src/utils/routing/geo";
import { pointDominantType } from "../../../../src/utils/markers/roteiroModels";
import { roteiroColorForLocationType, ROTEIRO_TYPE_COLORS } from "../../../../src/utils/markers/markerColors";
import { ICON_KEYS } from "../../../../src/constants";
import { isReferenceAttempt } from "../../core/referenceEvaluation";
import { locationTypeLabel } from "../../../../src/utils/markers/markerModels";
import { escapeHtml } from "../../../../src/utils/escapeHtml";
import { rawPresentationModels, deliveryPointForPresentation, addressPackagesHtml } from "../referencePresentation";
import type { DraftDeliveryPoint } from "./ScenarioCreatorCard";
import {
  formatDist,
  formatDuration,
  walkTotalsHtml,
  formatFriendlyAddress,
  renderDeliveryServiceTimeHtml,
  buildAnchorTooltipHtml,
  buildAddressPinTooltipHtml,
  buildAnchorDistanceHtml,
  buildFarthestFromAnchorHtml,
  buildWalkLegTooltipHtml,
  buildAccessLineTooltipHtml,
  buildOwnStopsWalkLimitHtml,
  createAnchorIcon,
} from "./labMapPopups";
import { appliedGroupingLimits } from "../../core/eligibility";
import { resolveOperatorRouteAnchorsParameters } from "../../algorithms/operatorRouteAnchors";

export interface LaboratoryMapProps {
  readonly scenario: Scenario;
  /** Cenário da rodada (manifesto), com o ponto em frente a cada endereço e o trecho final que a conta usou (TASK-BG-043). */
  readonly executedScenario?: Scenario;
  readonly graphStatusText?: string;
  readonly endpoints?: ScenarioEndpoints;
  readonly attempts?: readonly LabRunAttempt[];
  readonly selectedAttemptId?: string | null;
  readonly activeStepTrace?: StepDecisionTrace | null;
  readonly assumptions?: OperationalAssumptions;
  readonly focusedStopId?: string | null;
  readonly focusedAddressIndex?: number;
  readonly onFocusStop?: (stopId: string, addressIndex?: number) => void;
  /** Configuração de agrupamento da rodada ativa */
  readonly groupingConfig?: GroupingConfig;
  /** Sequência ordenada de entregas da receita ativa */
  readonly activeSequence?: readonly string[];
  /** Modo de numeração dos pinos no mapa */
  readonly pinNumberingMode?: "route" | "original";
  readonly onTogglePinNumberingMode?: (mode: "route" | "original") => void;
  readonly showFullRoute?: boolean;
  readonly showStepRoute?: boolean;
  readonly showWalkCircuits?: boolean;
  readonly showActiveWalkLeg?: boolean;
  readonly showRoadDiscarded?: boolean;
  readonly showStraightDiscarded?: boolean;
  /** Compatibilidade legado */
  readonly showDiscardedCandidates?: boolean;
  readonly onSelectLeg?: (leg: RouteLeg, index: number) => void;
  readonly onSelectAttempt?: (attemptId: string) => void;
  /** Callback acionado ao clicar/tocar em uma entrega para defini-la como ponto inicial */
  readonly onSetStartEndpoint?: (deliveryId: string) => void;
  /** Callback acionado ao clicar livremente no mapa para definir coordenada externa de partida do veículo */
  readonly onSetExternalStartCoordinate?: (coord: Coordinate) => void;
  /** Indica se o mapa está em modo ativo de seleção de coordenada de partida */
  readonly isPickingStartCoordinate?: boolean;
  /** Callback para cancelar o modo de seleção de coordenada */
  readonly onCancelPickStartCoordinate?: () => void;
  /** Callback para liberar/limpar o ponto inicial ativo */
  readonly onClearStartEndpoint?: () => void;
  /** Paradas atualmente expandidas no mapa */
  readonly expandedStopIds?: ReadonlySet<string>;
  /** Callback para alternar expansão de parada agrupada */
  readonly onToggleExpandStop?: (stopId: string) => void;
  /** Callback para recolher todas as paradas expandidas */
  readonly onClearExpandedStops?: () => void;
  /** Disparo intencional de zoom ao navegar por trechos via botões < > */
  readonly intentionalLegNavigationTrigger?: number;
  /** Modo de edição interativa de romaneio no mapa */
  readonly isEditingScenario?: boolean;
  /** IDs das entregas marcadas como excluídas/podadas na edição */
  readonly excludedDeliveryIds?: ReadonlySet<string>;
  /** Índice da entrega atualmente focada no editor */
  readonly editingDeliveryIndex?: number;
  /** Callback acionado ao clicar em um pino durante o modo de edição */
  readonly onSelectEditingDeliveryIndex?: (index: number) => void;
  /** Modo de criação interativa de romaneio no mapa */
  readonly isCreatingScenario?: boolean;
  /** Pontos criados até o momento no modo de criação */
  readonly creationPoints?: readonly DraftDeliveryPoint[];
  /** Índice do ponto selecionado na criação */
  readonly selectedCreationIndex?: number;
  /** Callback acionado ao clicar no mapa no modo de criação para adicionar entrega */
  readonly onAddCreationPoint?: (coord: Coordinate) => void;
  /** Callback acionado ao clicar em um pino de criação */
  readonly onSelectCreationIndex?: (index: number) => void;
  /** Exibe régua multitrecho com nós sequenciais para medição. */
  readonly isRulerEnabled?: boolean;
  readonly onRulerDistanceChange?: (distanceMeters: number | null) => void;
  readonly onRulerSegmentsChange?: (segmentsCount: number) => void;
  readonly onRulerPointsChange?: (points: Coordinate[]) => void;
  readonly onRulerPointLabelsChange?: (labels: string[]) => void;
  readonly rulerResetKey?: number;
  /** Notifica atualização da coordenada de um ponto de criação após arrasto com botão direito */
  readonly onUpdateCreationPointCoordinate?: (index: number, coordinate: Coordinate) => void;
  /** Alterna o estado da régua (ex: via clique com botão direito em área livre do mapa) */
  readonly onToggleRuler?: (enabled: boolean) => void;
  readonly className?: string;
}

/** Camada das linhas a pé, acima da rota do veículo (overlayPane = 400). */
const WALKING_PANE = "walking";

const bindLineDetails = (line: L.Polyline, content: string, options: L.TooltipOptions): L.Polyline => {
  line.bindTooltip(content, options);
  if (typeof line.bindPopup === "function") line.bindPopup(content);
  return line;
};

const deliveryTypeKey = (delivery?: NormalizedDelivery): string => (delivery ? pointDominantType(deliveryPointForPresentation(delivery)) : ICON_KEYS.INDEFINITE);
const deliveryTypeLabel = (delivery?: NormalizedDelivery): string => locationTypeLabel(deliveryTypeKey(delivery));
const deliveryColor = (delivery?: NormalizedDelivery) => roteiroColorForLocationType(deliveryTypeKey(delivery));
const stopTypeKey = (stop: LabStop, deliveries: Map<string, NormalizedDelivery>): string => {
  const types = stop.deliveryIds.map((id) => deliveryTypeKey(deliveries.get(id)));
  if (types.some((key) => key === ICON_KEYS.OFFICE || key === ICON_KEYS.OFFICE_CORRECTED)) return ICON_KEYS.OFFICE;
  if (types.some((key) => key === ICON_KEYS.HOME || key === ICON_KEYS.HOME_CORRECTED)) return ICON_KEYS.HOME;
  return ICON_KEYS.INDEFINITE;
};

/**
 * Onde o veículo parou para cada entrega na modalidade individual (TASK-BG-035): o fim do trecho que
 * chega a ela ou, para a primeira entrega sem trecho de chegada, o início do trecho que sai dela. É a
 * ponta da linha do veículo desenhada no mapa, então o acesso a pé emenda exatamente nela.
 */
const vehicleStopsFromLegs = (legs: readonly RouteLeg[] | undefined): Map<string, Coordinate> => {
  const stops = new Map<string, Coordinate>();
  for (const leg of legs ?? []) {
    const path = leg.vehiclePathCoordinates;
    if (leg.toDeliveryId && path.length > 0) stops.set(leg.toDeliveryId, path[path.length - 1]);
  }
  for (const leg of legs ?? []) {
    const path = leg.vehiclePathCoordinates;
    if (leg.fromDeliveryId && path.length > 0 && !stops.has(leg.fromDeliveryId)) stops.set(leg.fromDeliveryId, path[0]);
  }
  return stops;
};

export const LaboratoryMap = ({
  scenario,
  executedScenario,
  graphStatusText,
  endpoints,
  attempts = [],
  selectedAttemptId,
  activeStepTrace,
  assumptions,
  focusedStopId,
  focusedAddressIndex,
  onFocusStop,
  groupingConfig,
  activeSequence,
  pinNumberingMode,
  onTogglePinNumberingMode,
  showFullRoute = true,
  showStepRoute = true,
  showWalkCircuits = true,
  showActiveWalkLeg = true,
  showRoadDiscarded = false,
  showStraightDiscarded = false,
  showDiscardedCandidates,
  onSelectLeg,
  onSelectAttempt,
  onSetStartEndpoint,
  onSetExternalStartCoordinate,
  isPickingStartCoordinate = false,
  onCancelPickStartCoordinate,
  onClearStartEndpoint,
  expandedStopIds: propExpandedStopIds,
  onToggleExpandStop: propOnToggleExpandStop,
  onClearExpandedStops: propOnClearExpandedStops,
  intentionalLegNavigationTrigger,
  isEditingScenario = false,
  excludedDeliveryIds,
  editingDeliveryIndex,
  onSelectEditingDeliveryIndex,
  isCreatingScenario = false,
  creationPoints = [],
  selectedCreationIndex,
  onAddCreationPoint,
  onSelectCreationIndex,
  isRulerEnabled = false,
  onRulerDistanceChange,
  onRulerSegmentsChange,
  onRulerPointsChange,
  onRulerPointLabelsChange,
  rulerResetKey = 0,
  onUpdateCreationPointCoordinate,
  onToggleRuler,
  className = "w-full rounded-lg border border-border overflow-hidden",
}: LaboratoryMapProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersGroupRef = useRef<L.LayerGroup | null>(null);
  const allBoundsRef = useRef<L.LatLngBounds | null>(null);
  const lastFittedViewKeyRef = useRef<string | null>(null);
  const lastFittedCreationPointsKeyRef = useRef<string | null>(null);
  const rulerLineRef = useRef<L.Polyline | null>(null);
  const elasticLineRef = useRef<L.Polyline | null>(null);
  const elasticMarkerRef = useRef<L.Marker | null>(null);
  const rulerSelectedIndicesRef = useRef<number[]>([]);
  const elasticOriginIndexRef = useRef<number | null>(null);
  const lastRulerDistanceRef = useRef<number | null>(null);
  const didDragPinRef = useRef<boolean>(false);
  const handleRulerPinClickRef = useRef<(index: number) => void>(() => undefined);
  const updateRulerFixedLineRef = useRef<(indices: number[], overrideDrag?: { index: number; latlng: L.LatLng }) => void>(() => undefined);
  const [isLegendOpen, setIsLegendOpen] = useState(false);
  const [internalPinMode, setInternalPinMode] = useState<"route" | "original">("route");
  const [internalExpandedStopIds, setInternalExpandedStopIds] = useState<Set<string>>(new Set());
  const [newlyExpandedStopId, setNewlyExpandedStopId] = useState<string | null>(null);
  const viewKey = `${selectedAttemptId ?? "raw"}:${scenario.id}:${scenario.importedAt}`;
  const [prevAttemptId, setPrevAttemptId] = useState(viewKey);

  // Paradas efetivamente expandidas: usa prop externa se fornecida, senão estado interno
  const effectiveExpandedStopIds = useMemo(() => {
    if (propExpandedStopIds) {
      return new Set(propExpandedStopIds);
    }
    return internalExpandedStopIds;
  }, [propExpandedStopIds, internalExpandedStopIds]);

  // Redefine paradas expandidas ao alternar a receita ativa sem acionar setState em useEffect
  if (viewKey !== prevAttemptId) {
    setPrevAttemptId(viewKey);
    setInternalExpandedStopIds(new Set());
    setNewlyExpandedStopId(null);
  }

  const toggleStopExpansion = useCallback(
    (stopId: string) => {
      if (propOnToggleExpandStop) {
        propOnToggleExpandStop(stopId);
        if (!effectiveExpandedStopIds.has(stopId)) {
          setNewlyExpandedStopId(stopId);
        } else {
          setNewlyExpandedStopId(null);
        }
        return;
      }
      setInternalExpandedStopIds((prev) => {
        const next = new Set(prev);
        if (next.has(stopId)) {
          next.delete(stopId);
          setNewlyExpandedStopId(null);
        } else {
          next.add(stopId);
          setNewlyExpandedStopId(stopId);
        }
        return next;
      });
    },
    [propOnToggleExpandStop, effectiveExpandedStopIds]
  );

  const activeAttempt = useMemo(() => {
    if (selectedAttemptId) {
      return attempts.find((a) => a.attemptId === selectedAttemptId) ?? null;
    }
    return attempts.find((a) => a.status === "completed") ?? null;
  }, [selectedAttemptId, attempts]);

  const effectivePinMode = pinNumberingMode ?? internalPinMode;

  const handleTogglePinMode = (mode: "route" | "original") => {
    if (onTogglePinNumberingMode) {
      onTogglePinNumberingMode(mode);
    } else {
      setInternalPinMode(mode);
    }
  };

  const effectiveRoadDiscarded = showRoadDiscarded ?? showDiscardedCandidates ?? false;
  const effectiveStraightDiscarded = showStraightDiscarded ?? showDiscardedCandidates ?? false;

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
        minZoom: 11,
        maxZoom: 19,
        zoomControl: true,
        attributionControl: false,
        preferCanvas: true,
        doubleClickZoom: false, // Desativa zoom duplo padrão do Leaflet para permitir duplo-clique limpo nos marcadores
      });

      // OpenStreetMap mirror com alta disponibilidade e CORS liberado
      const tileLayer = L.tileLayer("https://tile.openstreetmap.de/{z}/{x}/{y}.png", {
        minZoom: 11,
        maxZoom: 19,
        updateWhenIdle: true,
      });

      tileLayer.addTo(map);

      // Caminhada numa camada própria acima da rota do veículo, para ver e passar o mouse (TASK-BG-041)
      if (typeof map.createPane === "function") {
        const walkingPane = map.createPane(WALKING_PANE);
        if (walkingPane?.style) walkingPane.style.zIndex = "450";
      }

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

  // Régua de criação unificada: seleção seletiva de pinos de entrega, traçado elástico em tempo real até o cursor,
  // e atalho de ativação/desativação via clique único com botão direito no mapa.
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;

    const clearElastic = () => {
      if (elasticLineRef.current) {
        elasticLineRef.current.remove();
        elasticLineRef.current = null;
      }
      if (elasticMarkerRef.current) {
        elasticMarkerRef.current.remove();
        elasticMarkerRef.current = null;
      }
    };

    const clearRulerVisuals = () => {
      if (rulerLineRef.current) {
        rulerLineRef.current.remove();
        rulerLineRef.current = null;
      }
      clearElastic();
    };

    const clearRuler = () => {
      clearRulerVisuals();
      rulerSelectedIndicesRef.current = [];
      elasticOriginIndexRef.current = null;
      lastRulerDistanceRef.current = null;
      onRulerDistanceChange?.(null);
      onRulerSegmentsChange?.(0);
      onRulerPointsChange?.([]);
      onRulerPointLabelsChange?.([]);
    };

    const updateRulerFixedLine = (indices: number[], overrideDrag?: { index: number; latlng: L.LatLng }) => {
      if (!map) return;
      if (indices.length >= 2) {
        const latlngs: L.LatLngExpression[] = indices.map((idx) => {
          if (overrideDrag && overrideDrag.index === idx) {
            return [overrideDrag.latlng.lat, overrideDrag.latlng.lng];
          }
          const p = creationPoints[idx];
          return p ? [p.lat, p.lng] : [0, 0];
        });

        if (!rulerLineRef.current) {
          rulerLineRef.current = L.polyline(latlngs, {
            color: "#f97316",
            weight: 3,
            opacity: 0.95,
            dashArray: "6 6",
            interactive: false,
            pane: "overlayPane",
          }).addTo(map);
        } else {
          rulerLineRef.current.setLatLngs(latlngs);
        }

        let totalDist = 0;
        for (let i = 1; i < indices.length; i++) {
          const idxA = indices[i - 1];
          const idxB = indices[i];
          const coordA = overrideDrag && overrideDrag.index === idxA ? { lat: overrideDrag.latlng.lat, lng: overrideDrag.latlng.lng } : creationPoints[idxA];
          const coordB = overrideDrag && overrideDrag.index === idxB ? { lat: overrideDrag.latlng.lat, lng: overrideDrag.latlng.lng } : creationPoints[idxB];
          if (coordA && coordB) {
            totalDist += haversine(coordA, coordB);
          }
        }
        const rounded = Math.round(totalDist);
        if (lastRulerDistanceRef.current !== rounded || overrideDrag) {
          lastRulerDistanceRef.current = rounded;
          onRulerDistanceChange?.(rounded);
          onRulerSegmentsChange?.(indices.length - 1);
          onRulerPointsChange?.(
            indices.map((idx) =>
              overrideDrag && overrideDrag.index === idx ? { lat: overrideDrag.latlng.lat, lng: overrideDrag.latlng.lng } : { lat: creationPoints[idx].lat, lng: creationPoints[idx].lng }
            )
          );
          onRulerPointLabelsChange?.(indices.map((idx) => `#${idx + 1}`));
        }
      } else {
        if (rulerLineRef.current) {
          rulerLineRef.current.remove();
          rulerLineRef.current = null;
        }
        lastRulerDistanceRef.current = null;
        onRulerDistanceChange?.(null);
        onRulerSegmentsChange?.(0);
        onRulerPointsChange?.([]);
        onRulerPointLabelsChange?.([]);
      }
    };
    updateRulerFixedLineRef.current = updateRulerFixedLine;

    const handleRulerPinClick = (index: number) => {
      const current = rulerSelectedIndicesRef.current;
      const elasticOrigin = elasticOriginIndexRef.current;

      // 1. Se nenhum ponto estava selecionado, inicia a régua com este ponto e ativa a puxada elástica a partir dele
      if (current.length === 0) {
        rulerSelectedIndicesRef.current = [index];
        elasticOriginIndexRef.current = index;
        updateRulerFixedLine(rulerSelectedIndicesRef.current);
        return;
      }

      // 2. Se a linha elástica estiver puxando ativamente a partir de um ponto:
      if (elasticOrigin !== null) {
        if (elasticOrigin === index) {
          // Clicou no próprio ponto de origem: desativa a puxada elástica sem perder a medição existente
          elasticOriginIndexRef.current = null;
          clearElastic();
          if (current.length === 1) {
            rulerSelectedIndicesRef.current = [];
            updateRulerFixedLine([]);
          }
          return;
        }

        // Clicou em outro ponto: conecta e fixa o trecho!
        const lastIdx = current[current.length - 1];
        if (elasticOrigin === lastIdx) {
          // Estende o trecho existente (ex: #1 -> #2 -> #3)
          rulerSelectedIndicesRef.current = [...current, index];
        } else {
          // Iniciou a partir de outro ponto avulso (ex: #4 -> #5)
          rulerSelectedIndicesRef.current = [elasticOrigin, index];
        }

        // Ao ligar o ponto, para a puxada elástica imediatamente (o traçado elástico não fica solto seguindo o cursor)
        elasticOriginIndexRef.current = null;
        clearElastic();
        updateRulerFixedLine(rulerSelectedIndicesRef.current);
        return;
      }

      // 3. Se a linha elástica NÃO estava puxando (régua fixa já concluída):
      const lastIdx = current[current.length - 1];
      if (index === lastIdx) {
        // Clicou no último ponto da régua existente: reativa o traçado elástico a partir dele para estender a outro ponto
        elasticOriginIndexRef.current = index;
      } else {
        // Clicou em outro ponto: inicia nova medição a partir deste ponto
        rulerSelectedIndicesRef.current = [index];
        elasticOriginIndexRef.current = index;
        updateRulerFixedLine(rulerSelectedIndicesRef.current);
      }
    };
    handleRulerPinClickRef.current = handleRulerPinClick;

    if (!map || !container || !isCreatingScenario) {
      clearRuler();
      if (container) container.style.cursor = "";
      return undefined;
    }

    if (isRulerEnabled) {
      container.style.cursor = "default";
      // Remove índices que possam ter ficado fora dos limites após exclusão de pontos
      rulerSelectedIndicesRef.current = rulerSelectedIndicesRef.current.filter((i) => i < creationPoints.length);
      if (elasticOriginIndexRef.current !== null && elasticOriginIndexRef.current >= creationPoints.length) {
        elasticOriginIndexRef.current = null;
        clearElastic();
      }
      updateRulerFixedLine(rulerSelectedIndicesRef.current);
    } else {
      clearRuler();
      container.style.cursor = "";
    }

    const onMapMouseMove = (e: L.LeafletMouseEvent) => {
      if (!isRulerEnabled || elasticOriginIndexRef.current === null) {
        clearElastic();
        return;
      }

      const originIdx = elasticOriginIndexRef.current;
      const originPoint = creationPoints[originIdx];
      if (!originPoint) {
        clearElastic();
        return;
      }

      const cursorLatLng = e.latlng;
      const dist = haversine(originPoint, { lat: cursorLatLng.lat, lng: cursorLatLng.lng });
      const roundedDist = Math.round(dist);
      const walkMinutes = Math.max(1, Math.round(dist / 60));
      const tooltipText = `📏 ${roundedDist} m · ~${walkMinutes}min a pé`;

      const lineCoords: L.LatLngExpression[] = [
        [originPoint.lat, originPoint.lng],
        [cursorLatLng.lat, cursorLatLng.lng],
      ];

      if (!elasticLineRef.current) {
        elasticLineRef.current = L.polyline(lineCoords, {
          color: "#f97316",
          weight: 2,
          opacity: 0.85,
          dashArray: "4 6",
          interactive: false,
          pane: "overlayPane",
        }).addTo(map);
      } else {
        elasticLineRef.current.setLatLngs(lineCoords);
      }

      if (!elasticMarkerRef.current) {
        elasticMarkerRef.current = L.marker(cursorLatLng, {
          icon: L.divIcon({
            className: "routing-lab-ruler-cursor-node",
            html: `<div style="width: 8px; height: 8px; border-radius: 50%; background: #f97316; border: 2px solid #ffffff; box-shadow: 0 0 4px rgba(0,0,0,0.5);"></div>`,
            iconSize: [8, 8],
            iconAnchor: [4, 4],
          }),
          interactive: false,
        }).addTo(map);
        if (typeof elasticMarkerRef.current.bindTooltip === "function") {
          elasticMarkerRef.current.bindTooltip(tooltipText, {
            permanent: true,
            direction: "top",
            offset: [0, -8],
            className: "routing-lab-ruler-tooltip text-xs font-semibold",
          });
          if (typeof elasticMarkerRef.current.openTooltip === "function") {
            elasticMarkerRef.current.openTooltip();
          }
        }
      } else {
        if (typeof elasticMarkerRef.current.setLatLng === "function") {
          elasticMarkerRef.current.setLatLng(cursorLatLng);
        }
        if (typeof elasticMarkerRef.current.setTooltipContent === "function") {
          elasticMarkerRef.current.setTooltipContent(tooltipText);
        }
      }
    };

    const onMapMouseOut = () => {
      clearElastic();
    };

    map.on("mousemove", onMapMouseMove);
    map.on("mouseout", onMapMouseOut);

    const rightClickStartRef = { current: null as { x: number; y: number; time: number } | null };

    const onContainerMouseDown = (event: MouseEvent) => {
      if (event.button !== 2) return;
      const target = event.target as HTMLElement | null;
      const isPin = Boolean(target?.closest(".routing-lab-creation-pin, .leaflet-marker-icon"));
      if (isPin) {
        rightClickStartRef.current = null;
        return;
      }
      rightClickStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        time: Date.now(),
      };
    };

    const onContainerMouseUp = (event: MouseEvent) => {
      if (event.button !== 2) return;
      if (didDragPinRef.current) {
        rightClickStartRef.current = null;
        return;
      }
      const start = rightClickStartRef.current;
      rightClickStartRef.current = null;
      if (!start) return;

      const dx = Math.abs(event.clientX - start.x);
      const dy = Math.abs(event.clientY - start.y);
      const dt = Date.now() - start.time;

      // Discrimina clique único (< 450ms e deslocamento < 6px) de pressionar/arrastar
      if (dx < 6 && dy < 6 && dt < 450) {
        // Se a puxada elástica estiver ativa com trecho fixo já existente, o clique direito cancela a puxada sem sumir com os trechos
        if (isRulerEnabled && elasticOriginIndexRef.current !== null && rulerSelectedIndicesRef.current.length >= 2) {
          elasticOriginIndexRef.current = null;
          clearElastic();
          return;
        }

        onToggleRuler?.(!isRulerEnabled);
      }
    };

    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      // Em testes com disparos sintéticos (isTrusted === false), mantém a resposta imediata
      if (!event.isTrusted && !didDragPinRef.current) {
        const target = event.target as HTMLElement | null;
        const isPin = Boolean(target?.closest(".routing-lab-creation-pin, .leaflet-marker-icon"));
        if (!isPin && rightClickStartRef.current === null) {
          if (isRulerEnabled && elasticOriginIndexRef.current !== null && rulerSelectedIndicesRef.current.length >= 2) {
            elasticOriginIndexRef.current = null;
            clearElastic();
            return;
          }
          onToggleRuler?.(!isRulerEnabled);
        }
      }
    };

    container.addEventListener("mousedown", onContainerMouseDown);
    container.addEventListener("mouseup", onContainerMouseUp);
    container.addEventListener("contextmenu", onContextMenu);

    return () => {
      map.off("mousemove", onMapMouseMove);
      map.off("mouseout", onMapMouseOut);
      container.removeEventListener("mousedown", onContainerMouseDown);
      container.removeEventListener("mouseup", onContainerMouseUp);
      container.removeEventListener("contextmenu", onContextMenu);
      clearRuler();
    };
  }, [isCreatingScenario, isRulerEnabled, creationPoints, onRulerDistanceChange, onRulerSegmentsChange, onRulerPointsChange, onRulerPointLabelsChange, onToggleRuler, rulerResetKey]);

  // Helper para resolver coordenadas, rótulos e nós de enquadramento do passo ativo
  const resolveStepCoordinateAndLabel = (
    nodeId: string | null | undefined,
    isOrigin: boolean,
    stepTrace: StepDecisionTrace,
    scen: Scenario,
    att: LabRunAttempt | null,
    endp: ScenarioEndpoints | undefined,
    seqMap: Map<string, number>,
    isCircular: boolean
  ): { coord: [number, number] | undefined; label: string; boundsNodes?: [number, number][] } => {
    // 1. Partida externa do veículo
    if (nodeId === "start-external" || (!nodeId && endp?.start.kind === "externalCoordinate")) {
      if (endp?.start.externalCoordinate) {
        return {
          coord: [endp.start.externalCoordinate.lat, endp.start.externalCoordinate.lng],
          label: "Ponto de Partida do Veículo 🚗",
        };
      }
    }

    // 2. Retorno ao início (circuito fechado ou destino nulo/retorno)
    if (!isOrigin && (nodeId === "start-external" || nodeId === null || nodeId?.endsWith("-return") || (isCircular && att?.legs && stepTrace.stepIndex === att.legs.length))) {
      if (endp?.start.kind === "externalCoordinate" && endp.start.externalCoordinate) {
        return {
          coord: [endp.start.externalCoordinate.lat, endp.start.externalCoordinate.lng],
          label: "Retorno ao Veículo / Base 🏁",
        };
      }
      if (endp?.start.kind === "fixedDelivery" && endp.start.deliveryId) {
        const startDel = scen.deliveries.find((d) => d.id === endp.start.deliveryId);
        if (startDel) {
          return {
            coord: [startDel.coordinate.lat, startDel.coordinate.lng],
            label: `#${seqMap.get(startDel.id) ?? startDel.pointId ?? startDel.id.replace("del_", "")} (Retorno à Origem)`,
          };
        }
      }
      const firstDelId = att?.routeSequence?.[0] ?? scen.deliveries[0]?.id;
      const firstDel = scen.deliveries.find((d) => d.id === firstDelId);
      if (firstDel) {
        return {
          coord: [firstDel.coordinate.lat, firstDel.coordinate.lng],
          label: `#${seqMap.get(firstDel.id) ?? firstDel.pointId ?? firstDel.id.replace("del_", "")} (Retorno à Origem)`,
        };
      }
    }

    // 3. Parada agrupada (se activeAttempt possuir stops)
    if (att?.stops && att.stops.length > 0 && nodeId) {
      const stop = att.stops.find((s) => s.id === nodeId || s.deliveryIds.includes(nodeId));
      if (stop) {
        const stopSeq = seqMap.get(stop.id) ?? seqMap.get(stop.deliveryIds[0]) ?? att.stops.indexOf(stop) + 1;
        const coord: [number, number] = [stop.anchor.position.lat, stop.anchor.position.lng];
        const boundsNodes: [number, number][] = [coord];
        for (const dId of stop.deliveryIds) {
          const del = scen.deliveries.find((d) => d.id === dId);
          if (del) boundsNodes.push([del.coordinate.lat, del.coordinate.lng]);
        }
        const label = stop.deliveryIds.length > 1 ? `Parada Agrupada #${stopSeq} (${stop.deliveryIds.length} endereços, 📦 ${stop.packageCount})` : `Parada #${stopSeq}`;
        return { coord, label, boundsNodes };
      }
    }

    // 4. Entrega em scen.deliveries
    if (nodeId) {
      const del = scen.deliveries.find((d) => d.id === nodeId);
      if (del) {
        const seq = seqMap.get(del.id) ?? del.importedSequence ?? del.pointId ?? del.id.replace("del_", "");
        return {
          coord: [del.coordinate.lat, del.coordinate.lng],
          label: `#${seq}`,
        };
      }
    }

    // 5. Candidato avaliado de fallback
    const chosenCand = stepTrace.candidatesEvaluated.find((c) => c.chosen);
    if (!isOrigin && chosenCand?.coordinate) {
      return {
        coord: [chosenCand.coordinate.lat, chosenCand.coordinate.lng],
        label: chosenCand.pointId ? `#${chosenCand.pointId}` : "Destino",
      };
    }

    return { coord: undefined, label: isOrigin ? "Partida" : "Destino" };
  };

  // Atualização dos marcadores e trajetos
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersGroupRef.current;
    if (!map || !layers) return;

    layers.clearLayers();

    const bounds = L.latLngBounds([]);

    // Detecção de circuito fechado (rota circular ou extremos idênticos)
    const isCircularRoute =
      endpoints?.end.kind === "returnToOrigin" || (endpoints?.end.kind === "fixedDelivery" && endpoints?.start.kind === "fixedDelivery" && endpoints.start.deliveryId === endpoints.end.deliveryId);

    // 0. Modo de Criação Interativa de Romaneio do Zero no Mapa
    if (isCreatingScenario) {
      const creationPointsKey = creationPoints.map((point) => `${point.id}:${point.lat}:${point.lng}`).join("|");
      let clickHandler: ((e: L.LeafletMouseEvent) => void) | null = null;
      if (onAddCreationPoint && !isRulerEnabled) {
        clickHandler = (e: L.LeafletMouseEvent) => {
          onAddCreationPoint({
            lat: Number(e.latlng.lat.toFixed(6)),
            lng: Number(e.latlng.lng.toFixed(6)),
          });
        };
        map.on("click", clickHandler);
      }

      creationPoints.forEach((point, index) => {
        const coordinate: L.LatLngExpression = [point.lat, point.lng];
        bounds.extend(coordinate);

        const isSelected = selectedCreationIndex === index;
        const seqNumber = index + 1;
        const isCommercial = point.locationType === "COMMERCIAL";

        const pinSize = isSelected ? 28 : 22;
        const pinAnchor = Math.round(pinSize / 2);
        const fillColor = isCommercial ? "#2563eb" : "#10b981";
        const borderColor = isSelected ? (isCommercial ? "#93c5fd" : "#a7f3d0") : "#ffffff";
        const borderWidth = isSelected ? "3.5px" : "2px";
        const boxShadow = isSelected
          ? isCommercial
            ? "0 0 0 4px rgba(37, 99, 235, 0.65), 0 4px 12px rgba(37, 99, 235, 0.5)"
            : "0 0 0 4px rgba(16, 185, 129, 0.65), 0 4px 12px rgba(16, 185, 129, 0.5)"
          : "0 1px 4px rgba(0,0,0,0.4)";
        const zIndexOffset = isSelected ? 800 : 200;

        const iconHtml = `<div style="background-color: ${fillColor}; color: #ffffff; width: ${pinSize}px; height: ${pinSize}px; border-radius: 50%; border: ${borderWidth} solid ${borderColor}; box-shadow: ${boxShadow}; display: flex; align-items: center; justify-content: center; font-size: ${pinSize >= 28 ? "12px" : seqNumber >= 100 ? "9px" : "11px"}; font-weight: 800; font-family: system-ui, sans-serif; cursor: pointer;" title="Ponto #${escapeHtml(String(seqNumber))} (${isCommercial ? "Comercial" : "Residencial"})">${escapeHtml(String(seqNumber))}</div>`;

        const pinIcon = L.divIcon({
          className: "routing-lab-stop-pin routing-lab-creation-pin",
          html: iconHtml,
          iconSize: [pinSize, pinSize],
          iconAnchor: [pinAnchor, pinAnchor],
        });

        const marker = L.marker(coordinate, { icon: pinIcon, zIndexOffset });
        let isDraggingThisPin = false;

        const startDraggingPin = (originalEvent: MouseEvent) => {
          if (originalEvent.button !== 2) return;
          if (isDraggingThisPin) return;
          isDraggingThisPin = true;

          if (L.DomEvent) {
            try {
              L.DomEvent.stopPropagation(originalEvent);
              L.DomEvent.preventDefault(originalEvent);
            } catch {
              // ignore
            }
          }
          if (typeof originalEvent.stopPropagation === "function") {
            originalEvent.stopPropagation();
          }
          if (typeof originalEvent.preventDefault === "function") {
            originalEvent.preventDefault();
          }

          const mapDragging = map.dragging;
          const wasDraggingEnabled = mapDragging && typeof mapDragging.enabled === "function" ? mapDragging.enabled() : true;
          if (wasDraggingEnabled && mapDragging && typeof mapDragging.disable === "function") {
            mapDragging.disable();
          }

          if (containerRef.current) {
            containerRef.current.style.cursor = "grabbing";
          }

          let hasMoved = false;
          const startX = originalEvent.clientX;
          const startY = originalEvent.clientY;
          const originalLatLng = typeof marker.getLatLng === "function" ? marker.getLatLng() : L.latLng(point.lat, point.lng);

          const updatePinPosition = (latlng: L.LatLng) => {
            hasMoved = true;
            if (typeof marker.setLatLng === "function") {
              marker.setLatLng(latlng);
            }

            // 1. Tooltip em tempo real no marcador sendo arrastado com distâncias para vizinhos
            const prevPoint = index > 0 ? creationPoints[index - 1] : null;
            const nextPoint = index < creationPoints.length - 1 ? creationPoints[index + 1] : null;
            const currentCoord = { lat: latlng.lat, lng: latlng.lng };

            let dragTooltip = `Ponto #${seqNumber}`;
            if (prevPoint && nextPoint) {
              const dPrev = Math.round(haversine(prevPoint, currentCoord));
              const dNext = Math.round(haversine(currentCoord, nextPoint));
              dragTooltip = `#${seqNumber} · 📏 #${index} (${dPrev}m) ➔ #${index + 2} (${dNext}m)`;
            } else if (prevPoint) {
              const dPrev = Math.round(haversine(prevPoint, currentCoord));
              dragTooltip = `#${seqNumber} · 📏 de #${index}: ${dPrev}m`;
            } else if (nextPoint) {
              const dNext = Math.round(haversine(currentCoord, nextPoint));
              dragTooltip = `#${seqNumber} · 📏 até #${index + 2}: ${dNext}m`;
            } else {
              dragTooltip = `#${seqNumber} (${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)})`;
            }

            if (typeof marker.setTooltipContent === "function") {
              marker.setTooltipContent(dragTooltip);
            }
            if (typeof marker.openTooltip === "function") {
              marker.openTooltip();
            }

            // 2. Se a régua estiver ativada e este pino estiver nos índices medidos, atualiza a régua em tempo real
            if (isRulerEnabled && rulerSelectedIndicesRef.current.includes(index)) {
              updateRulerFixedLineRef.current?.(rulerSelectedIndicesRef.current, { index, latlng });
            }
          };

          const onMapMouseMove = (moveEvt: L.LeafletMouseEvent) => {
            if (!isDraggingThisPin) return;
            updatePinPosition(moveEvt.latlng);
          };

          const onWindowMouseMove = (moveEvt: MouseEvent) => {
            if (!isDraggingThisPin) return;
            const dist = Math.hypot(moveEvt.clientX - startX, moveEvt.clientY - startY);
            if (dist < 3) return;

            moveEvt.preventDefault();
            moveEvt.stopPropagation();

            if (typeof map.mouseEventToLatLng === "function") {
              try {
                const currentLatLng = map.mouseEventToLatLng(moveEvt);
                updatePinPosition(currentLatLng);
              } catch {
                // ignore
              }
            }
          };

          const onWindowMouseUp = (upEvt: MouseEvent) => {
            if (upEvt.button !== 2 && upEvt.buttons !== 0) return;
            isDraggingThisPin = false;

            if (typeof map.off === "function") {
              map.off("mousemove", onMapMouseMove);
            }
            window.removeEventListener("mousemove", onWindowMouseMove, { capture: true });
            window.removeEventListener("mouseup", onWindowMouseUp, { capture: true });

            if (containerRef.current) {
              containerRef.current.style.cursor = isRulerEnabled ? "default" : "";
            }
            if (wasDraggingEnabled && mapDragging && typeof mapDragging.enable === "function") {
              mapDragging.enable();
            }

            didDragPinRef.current = true;
            setTimeout(() => {
              didDragPinRef.current = false;
            }, 350);

            // Restaura tooltip padrão do marcador
            if (typeof marker.setTooltipContent === "function") {
              marker.setTooltipContent(`Ponto #${seqNumber} (${isCommercial ? "Comercial" : "Residencial"}) · Botão direito arrasta`);
            }

            if (hasMoved) {
              const finalLatLng = typeof marker.getLatLng === "function" ? marker.getLatLng() : null;
              if (finalLatLng) {
                onUpdateCreationPointCoordinate?.(index, {
                  lat: Number(finalLatLng.lat.toFixed(6)),
                  lng: Number(finalLatLng.lng.toFixed(6)),
                });
              }
            } else if (typeof marker.setLatLng === "function") {
              marker.setLatLng(originalLatLng);
            }
          };

          if (typeof map.on === "function") {
            map.on("mousemove", onMapMouseMove);
          }
          window.addEventListener("mousemove", onWindowMouseMove, { capture: true });
          window.addEventListener("mouseup", onWindowMouseUp, { capture: true });
        };

        const handlePinClick = () => {
          if (didDragPinRef.current) return;
          onSelectCreationIndex?.(index);
          if (isRulerEnabled) {
            handleRulerPinClickRef.current?.(index);
          }
        };

        if (typeof marker.on === "function") {
          marker.on("click", (e: L.LeafletMouseEvent) => {
            if (L.DomEvent) {
              L.DomEvent.stopPropagation(e);
            }
            handlePinClick();
          });

          // Arrasto de pino de entrega com o botão direito (TASK-RF-110)
          marker.on("mousedown", (e: L.LeafletMouseEvent) => {
            const originalEvent = e.originalEvent;
            if (originalEvent) startDraggingPin(originalEvent);
          });

          marker.on("contextmenu", (e: L.LeafletMouseEvent) => {
            const domEvt = e.originalEvent;
            if (domEvt) {
              if (L.DomEvent) {
                L.DomEvent.stopPropagation(domEvt);
                L.DomEvent.preventDefault(domEvt);
              } else {
                domEvt.stopPropagation();
                domEvt.preventDefault();
              }
            }
          });
        }
        marker.bindTooltip(`Ponto #${seqNumber} (${isCommercial ? "Comercial" : "Residencial"}) · Botão direito arrasta`, { direction: "top", offset: [0, -pinAnchor] });
        layers.addLayer(marker);

        const markerDomEl = typeof marker.getElement === "function" ? marker.getElement() : null;
        if (markerDomEl) {
          markerDomEl.addEventListener("mousedown", (domEvt: MouseEvent) => {
            startDraggingPin(domEvt);
          });
          markerDomEl.addEventListener("contextmenu", (domEvt: MouseEvent) => {
            domEvt.preventDefault();
            domEvt.stopPropagation();
          });
          markerDomEl.addEventListener("click", (domEvt: MouseEvent) => {
            domEvt.stopPropagation();
            handlePinClick();
          });
        }
      });

      const fitTimeout = setTimeout(() => {
        try {
          // Callbacks de criação mudam a cada rerender; só reenquadra quando os pontos mudam.
          if (creationPointsKey !== lastFittedCreationPointsKeyRef.current && bounds.isValid() && mapRef.current) {
            lastFittedCreationPointsKeyRef.current = creationPointsKey;
            mapRef.current.fitBounds(bounds, { padding: [35, 35], maxZoom: 16 });
          }
        } catch {
          // ignore
        }
      }, 60);

      return () => {
        clearTimeout(fitTimeout);
        if (clickHandler) {
          map.off("click", clickHandler);
        }
      };
    }

    const hasGroupedStops = !!(activeAttempt?.stops && activeAttempt.stops.length > 0);
    const deliveriesMap = new Map(scenario.deliveries.map((d) => [d.id, d]));
    // A caminhada desenhada é a da rodada: o cenário da página vem da importação, com o ponto em frente = pino
    const executedDeliveries = new Map((executedScenario ?? scenario).deliveries.map((d) => [d.id, d]));

    // Toda entrega é parada, com 1 ou mais endereços (TASK-BG-035): o carro fica na âncora, na via, e
    // o trecho até o pino é caminhada, tracejada como os circuitos a pé.
    const drawVehicleAccess = (
      anchor: Coordinate,
      address: Coordinate,
      seqNumber: number,
      walk?: WalkTotals,
      delivery?: NormalizedDelivery,
      stopMetric?: {
        serviceSeconds?: number;
        overheadSeconds?: number;
        totalStopSeconds?: number;
      }
    ): void => {
      const straightMeters = computeHaversineMeters(anchor, address);
      if (straightMeters <= 1) return;
      const anchorLatLng: [number, number] = [anchor.lat, anchor.lng];
      bounds.extend(anchorLatLng);

      const effectiveAssumptions = assumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;
      const walkHtml = walk && Number.isFinite(walk.totalMeters) ? walkTotalsHtml(walk) : `📏 Âncora → endereço em linha reta: <strong>${formatDist(straightMeters)}</strong><br/>`;

      const serviceSeconds = stopMetric?.serviceSeconds ?? (delivery ? computeDeliveryServiceSeconds(delivery, effectiveAssumptions).serviceSeconds : 0);
      const overheadSeconds = stopMetric?.overheadSeconds ?? effectiveAssumptions.stopOverheadSeconds;
      const totalStopSeconds = stopMetric?.totalStopSeconds ?? (walk?.walkingSeconds ?? 0) + serviceSeconds + overheadSeconds;

      const serviceTimeHtml = delivery ? renderDeliveryServiceTimeHtml(delivery, effectiveAssumptions) : `⏱️ Tempo de entrega: <strong>${formatDuration(serviceSeconds)}</strong>`;

      const anchorTooltip = buildAnchorTooltipHtml({
        seqNumber,
        isGrouped: false,
        addressCount: 1,
        packageCount: delivery?.packages?.length ?? 1,
        walkHtml,
        serviceTimeHtml,
        overheadSeconds,
        totalStopSeconds,
        isCollapsible: false,
      });

      const anchorMarker = L.marker(anchorLatLng, {
        icon: createAnchorIcon({
          seqNumber,
          size: 24,
          title: `Âncora do veículo da Parada #${escapeHtml(String(seqNumber))}`,
        }),
        zIndexOffset: 150,
      });
      anchorMarker.bindTooltip(anchorTooltip, {
        direction: "top",
        offset: [0, -12],
      });
      if (typeof anchorMarker.bindPopup === "function") {
        anchorMarker.bindPopup(anchorTooltip);
      }
      if (typeof anchorMarker.on === "function") {
        anchorMarker.on("click", (e: L.LeafletMouseEvent) => {
          if (L.DomEvent) L.DomEvent.stopPropagation(e);
        });
      }
      layers.addLayer(anchorMarker);

      if (showWalkCircuits) {
        const accessLine = L.polyline([anchorLatLng, [address.lat, address.lng]], {
          color: "#f97316",
          weight: 3,
          opacity: 0.85,
          dashArray: "2, 5",
          pane: WALKING_PANE,
        }).bindTooltip(`<strong>Caminhada a pé · Âncora ➔ endereço (Parada #${escapeHtml(String(seqNumber))})</strong><br/>${walkHtml}`, { direction: "top", sticky: true });
        layers.addLayer(accessLine);
      }
    };

    // 0. Modo de Edição Interativa do Romaneio no Mapa
    if (isEditingScenario) {
      scenario.deliveries.forEach((delivery, index) => {
        const coordinate: L.LatLngExpression = [delivery.coordinate.lat, delivery.coordinate.lng];
        bounds.extend(coordinate);

        const isExcluded = excludedDeliveryIds?.has(delivery.id);
        const isSelected = editingDeliveryIndex === index;
        const seqNumber = index + 1;

        const pinSize = isSelected ? 28 : isExcluded ? 20 : 22;
        const pinAnchor = Math.round(pinSize / 2);
        const fillColor = isExcluded ? "#ef4444" : deliveryColor(delivery).bottom;
        const borderColor = isSelected ? "#3b82f6" : "#ffffff";
        const borderWidth = isSelected ? "3.5px" : "2px";
        const boxShadow = isSelected
          ? isExcluded
            ? "0 0 0 4px rgba(239, 68, 68, 0.65), 0 4px 12px rgba(239, 68, 68, 0.5)"
            : "0 0 0 4px rgba(59, 130, 246, 0.65), 0 4px 12px rgba(59, 130, 246, 0.5)"
          : isExcluded
            ? "0 0 0 2px #ef4444, 0 2px 4px rgba(0,0,0,0.35)"
            : "0 1px 4px rgba(0,0,0,0.4)";
        const zIndexOffset = isSelected ? 800 : isExcluded ? 50 : 200;
        const opacityStyle = isExcluded ? "opacity: 0.65;" : "";
        const textDecoration = isExcluded ? "text-decoration: line-through;" : "";

        const iconHtml = `<div style="background-color: ${fillColor}; color: #ffffff; width: ${pinSize}px; height: ${pinSize}px; border-radius: 50%; border: ${borderWidth} solid ${borderColor}; box-shadow: ${boxShadow}; display: flex; align-items: center; justify-content: center; font-size: ${pinSize >= 28 ? "12px" : seqNumber >= 100 ? "9px" : "11px"}; font-weight: 800; font-family: system-ui, sans-serif; cursor: pointer; ${opacityStyle} ${textDecoration}" title="Entrega #${escapeHtml(String(seqNumber))} (${isExcluded ? "Removida da Rota" : "Ativa"})">${isExcluded ? "✕" : escapeHtml(String(seqNumber))}</div>`;

        const pinIcon = L.divIcon({
          className: `routing-lab-stop-pin ${isExcluded ? "routing-lab-excluded-pin" : ""}`,
          html: iconHtml,
          iconSize: [pinSize, pinSize],
          iconAnchor: [pinAnchor, pinAnchor],
        });

        const marker = L.marker(coordinate, { icon: pinIcon, zIndexOffset });

        const statusBadge = isExcluded
          ? `<span style="background: #ef4444; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">REMOVIDA DA ROTA</span>`
          : `<span style="background: #10b981; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">ATIVA NA ROTA</span>`;

        const actionHint = isExcluded
          ? `<br/><span style="color: #10b981; font-size: 10px; font-weight: 600;">👆 Toque para reintegrar ao romaneio</span>`
          : `<br/><span style="color: #ef4444; font-size: 10px; font-weight: 600;">👆 Toque para inspecionar / remover da rota</span>`;

        const tooltipContent =
          `<strong>Entrega #${escapeHtml(String(seqNumber))}</strong> ${statusBadge}<br/>` +
          `Identificador: <code>${escapeHtml(String(delivery.pointId || delivery.id))}</code><br/>` +
          `${delivery.notes ? `Endereço/Notas: <strong>${escapeHtml(String(delivery.notes))}</strong><br/>` : ""}` +
          addressPackagesHtml(delivery) +
          actionHint;

        marker.bindTooltip(tooltipContent, { direction: "top", offset: [0, -10] });
        if (typeof marker.bindPopup === "function") {
          marker.bindPopup(tooltipContent);
        }

        if (typeof marker.on === "function") {
          marker.on("click", (e: L.LeafletMouseEvent) => {
            if (L.DomEvent) {
              L.DomEvent.stopPropagation(e);
            }
            onSelectEditingDeliveryIndex?.(index);
          });
        }

        layers.addLayer(marker);
      });

      if (endpoints?.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate) {
        const startCoord = endpoints.start.externalCoordinate;
        bounds.extend([startCoord.lat, startCoord.lng]);
        const vehicleMarker = L.marker([startCoord.lat, startCoord.lng], {
          icon: L.divIcon({
            className: "routing-lab-vehicle-start-pin",
            html: `<div style="background-color: #10b981; color: #ffffff; width: 26px; height: 26px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 0 3px #10b981, 0 2px 8px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; font-size: 13px; cursor: pointer;">🚗</div>`,
            iconSize: [26, 26],
            iconAnchor: [13, 13],
          }),
          zIndexOffset: 900,
        });
        vehicleMarker.bindTooltip("🚗 Ponto de Partida Inicial", { direction: "top", offset: [0, -13] });
        layers.addLayer(vehicleMarker);
      }

      const fitTimeout = setTimeout(() => {
        try {
          if (bounds.isValid() && mapRef.current) {
            mapRef.current.fitBounds(bounds, { padding: [35, 35], maxZoom: 16 });
          }
        } catch {
          // ignore
        }
      }, 60);

      return () => {
        clearTimeout(fitTimeout);
      };
    }

    // 1.A. Renderização quando a rota ativa for Multimodal / Agrupada
    const rawView = !activeAttempt && !effectiveSequence && (scenario.importOrigin === "raw-manifest" || scenario.importOrigin === "configured-route");
    if (rawView) {
      for (const model of rawPresentationModels(scenario)) {
        const coordinate: L.LatLngExpression = [model.lat, model.lng];
        bounds.extend(coordinate);
        const delivery = deliveriesMap.get(model.key);
        const icon = L.divIcon({
          className: "routing-lab-delivery-pin",
          html: `<div style="background-color: ${deliveryColor(delivery).bottom}; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #ffffff; box-shadow: 0 2px 4px rgba(0,0,0,0.35); cursor: pointer;" title="${escapeHtml(deliveryTypeLabel(delivery))}"></div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        const marker = L.marker(coordinate, { icon });
        if (model.tooltipHtml) {
          marker.bindTooltip(model.tooltipHtml);
          if (typeof marker.bindPopup === "function") marker.bindPopup(model.tooltipHtml);
        }
        if (typeof marker.on === "function" && onSetStartEndpoint)
          marker.on("click", (event: L.LeafletMouseEvent) => {
            L.DomEvent?.stopPropagation(event);
            onSetStartEndpoint(model.key);
          });
        layers.addLayer(marker);
      }
    } else if (hasGroupedStops && activeAttempt?.stops) {
      activeAttempt.stops.forEach((stop, index) => {
        const anchorCoord: L.LatLngExpression = [stop.anchor.position.lat, stop.anchor.position.lng];
        bounds.extend(anchorCoord);

        const isExpanded = effectiveExpandedStopIds.has(stop.id);
        const originalOrder = stop.importedSequence ?? index + 1;
        const routeOrder = sequenceIndexMap.get(stop.id) ?? sequenceIndexMap.get(stop.deliveryIds[0]);
        const isRouteMode = effectivePinMode === "route" && routeOrder !== undefined;
        const seqNumber = isRouteMode ? routeOrder : originalOrder;

        const isStart = (isRouteMode && routeOrder === 1) || (index === 0 && (!endpoints?.start.kind || endpoints.start.kind === "free"));
        const isEnd = !isCircularRoute && ((isRouteMode && effectiveSequence && routeOrder === effectiveSequence.length) || index === activeAttempt.stops!.length - 1);

        // Regra de cores: se contiver entrega comercial, fica Azul (#2563eb); caso contrário, Verde (#10b981)
        const stopType = locationTypeLabel(stopTypeKey(stop, deliveriesMap));
        const fillColor = roteiroColorForLocationType(stopTypeKey(stop, deliveriesMap)).bottom;

        const isStepOrigin = !!(
          activeStepTrace &&
          (activeStepTrace.fromDeliveryId === stop.id || stop.deliveryIds.includes(activeStepTrace.fromDeliveryId ?? "") || (!activeStepTrace.fromDeliveryId && index === 0))
        );
        const isStepDestination = !!(activeStepTrace && (activeStepTrace.chosenDeliveryId === stop.id || stop.deliveryIds.includes(activeStepTrace.chosenDeliveryId ?? "")));
        const isStepActive = isStepOrigin || isStepDestination;

        let borderWidth = "2px";
        let borderColor = "#ffffff";
        let boxShadow = "0 2px 6px rgba(0,0,0,0.4)";
        let zIndexOffset = 200;

        if (isStepActive) {
          borderWidth = "3px";
          borderColor = "#10b981";
          boxShadow = "0 0 0 3px #10b981, 0 3px 10px rgba(0,0,0,0.6)";
          zIndexOffset = 600;
        } else if (isStart) {
          borderWidth = "2.5px";
          borderColor = "#ffffff";
          boxShadow = "0 0 0 3px #10b981, 0 2px 8px rgba(16, 185, 129, 0.5)";
          zIndexOffset = 400;
        } else if (isEnd) {
          borderWidth = "2.5px";
          borderColor = "#ffffff";
          boxShadow = "0 0 0 3px #ef4444, 0 2px 8px rgba(239, 68, 68, 0.5)";
          zIndexOffset = 300;
        }

        const isGrouped = stop.deliveryIds.length > 1;
        const memberDeliveries = stop.deliveryIds.map((dId) => scenario.deliveries.find((d) => d.id === dId)).filter((d): d is NormalizedDelivery => d !== undefined);

        // Distâncias dos membros em relação à âncora
        const distancesToAnchor = memberDeliveries.map((del) => computeHaversineMeters(stop.anchor.position, del.coordinate));
        const maxDistToAnchor = distancesToAnchor.length > 0 ? Math.max(...distancesToAnchor) : 0;
        // A pé da âncora até cada endereço, como a conta e o limite a pé usam (TASK-BG-070); a linha aérea confere o raio.
        const anchorEvidence = anchorEvidenceFor(activeAttempt, stop.id);
        // Card desligado e receita que forma as próprias paradas: vale o limite dela, não o do card (TASK-BG-092).
        const ownStopsWalkLimit =
          activeAttempt?.recipeSnapshot?.capabilities?.formsOwnStops && !appliedGroupingLimits(activeAttempt)
            ? resolveOperatorRouteAnchorsParameters(activeAttempt.recipeSnapshot.parameters).maxWalkFromStopMeters
            : undefined;
        const walkLimitMeters = isGrouped && ownStopsWalkLimit === undefined ? (activeAttempt?.comparisonContext?.limits?.maxWalkFromStopMeters ?? groupingConfig?.maxWalkFromStopMeters) : undefined;

        // Métricas da parada (se calculadas na execução ativa)
        const stopMetric = activeAttempt?.stopMetrics?.find((m) => m.stopId === stop.id);
        const effectiveAssumptions = assumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;

        // Caminhada da parada como a conta usou (rede + trecho final); sem rodada, estimativa em linha reta
        const stopWalk = stopMetric ? stopWalkTotals(stopMetric) : undefined;
        let walkDistanceMeters = stopWalk?.totalMeters;
        let walkDurationSeconds = stopWalk?.walkingSeconds;

        if (!stopWalk) {
          // Sem métricas da rodada: circuito [âncora, ...membros, âncora] em linha reta
          let circuitMeters = 0;
          let currentPt = stop.anchor.position;
          for (const mem of memberDeliveries) {
            circuitMeters += computeHaversineMeters(currentPt, mem.coordinate);
            currentPt = mem.coordinate;
          }
          if (memberDeliveries.length > 0) {
            circuitMeters += computeHaversineMeters(currentPt, stop.anchor.position);
          }
          walkDistanceMeters = circuitMeters;
          walkDurationSeconds = Math.round(circuitMeters / (effectiveAssumptions.walkingSpeedMps || 1.0));
        }

        // Tempos decompostos sem omitir nenhuma parcela
        const stopServiceSeconds = stopMetric?.serviceSeconds ?? memberDeliveries.reduce((sum, d) => sum + computeDeliveryServiceSeconds(d, effectiveAssumptions).serviceSeconds, 0);
        const stopOverheadSeconds = stopMetric?.overheadSeconds ?? effectiveAssumptions.stopOverheadSeconds;
        const totalStopSeconds = (walkDurationSeconds ?? 0) + stopServiceSeconds + stopOverheadSeconds;

        const humanReference = isReferenceAttempt(activeAttempt) ? activeAttempt : null;
        const radiusMeters = humanReference?.referenceProvenance.stopRadiusMeters[stop.id] ?? groupingConfig?.searchRadiusMeters ?? groupingConfig?.maxWalkingRadiusMeters ?? 150;
        const radiusLabel = humanReference ? "Raio da parada no roteiro humano" : "Raio de agrupamento configurado";
        const distWalkStr = formatDist(walkDistanceMeters);
        const timeWalkStr = formatDuration(walkDurationSeconds);
        const serviceTimeStr = formatDuration(stopServiceSeconds);
        const overheadTimeStr = formatDuration(stopOverheadSeconds);
        const totalStopTimeStr = formatDuration(totalStopSeconds);
        const stopWalkHtml = stopWalk
          ? walkTotalsHtml(stopWalk)
          : `🚶 Caminhada estimada (linha reta/aérea, sem rodada): <strong>${distWalkStr}</strong><br/>⏱️ Tempo a pé: <strong>${timeWalkStr}</strong><br/>`;

        if (!isExpanded) {
          // Badge Retangular Oficial de Parada (elimina sobreposição: número da parada + bloco de pacotes)
          const badgeHeight = isStepActive ? 28 : 22;
          const badgeTitle = isGrouped
            ? `Parada Agrupada #${escapeHtml(String(seqNumber))} (${stopType} · ${stop.deliveryIds.length} endereços, 📦 ${stop.packageCount})`
            : `Parada #${escapeHtml(String(seqNumber))} (${stopType})`;

          const badgeIcon = L.divIcon({
            className: `routing-lab-stop-pin ${isGrouped ? "routing-lab-grouped-stop-pin" : "routing-lab-singleton-stop-pin"} ${isStepActive ? "routing-lab-step-active-pin" : ""}`,
            html: `<div style="display: inline-flex; align-items: stretch; height: ${badgeHeight}px; background-color: ${fillColor}; border: ${borderWidth} solid ${borderColor}; border-radius: 5px; box-shadow: ${boxShadow}; overflow: hidden; cursor: pointer; white-space: nowrap; font-family: system-ui, sans-serif; user-select: none;" title="${badgeTitle}"><span style="display: flex; align-items: center; justify-content: center; min-width: ${isStepActive ? "24px" : "20px"}; padding: 0 4px; color: ${roteiroColorForLocationType(stopTypeKey(stop, deliveriesMap)).numberInk ?? "#ffffff"}; font-size: ${isStepActive ? "12px" : "11px"}; font-weight: 800;">${escapeHtml(String(seqNumber))}</span><span style="display: flex; align-items: center; gap: 2px; background-color: #f97316; color: #ffffff; padding: 0 4px; font-size: ${isStepActive ? "10px" : "9px"}; font-weight: 700; border-left: 1px solid rgba(255,255,255,0.7);">📦${stop.packageCount}</span></div>`,
            iconSize: [isStepActive ? 56 : 48, badgeHeight],
            iconAnchor: [isStepActive ? 28 : 24, Math.round(badgeHeight / 2)],
          });

          const marker = L.marker(anchorCoord, { icon: badgeIcon, zIndexOffset });

          const typeBadge = `<span style="background: ${roteiroColorForLocationType(stopTypeKey(stop, deliveriesMap)).bottom}; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">${stopType.toUpperCase()}</span>`;
          const statusBadge = isGrouped
            ? `<span style="background: #ea580c; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">AGRUPADA (${stop.deliveryIds.length} endereços, 📦 ${stop.packageCount})</span>`
            : `<span style="background: #64748b; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">1 ENDEREÇO (📦 ${stop.packageCount})</span>`;

          const cleanStopAddress =
            !isGrouped && memberDeliveries[0] ? `<br/>📍 <strong>${formatFriendlyAddress(memberDeliveries[0].notes || memberDeliveries[0].pointId || memberDeliveries[0].id)}</strong>` : "";

          const titlePrefix = isGrouped ? `<strong>Parada Agrupada #${escapeHtml(String(seqNumber))}</strong>` : `<strong>Parada #${escapeHtml(String(seqNumber))}</strong>`;

          const distToAnchorLabel = isGrouped
            ? buildFarthestFromAnchorHtml({ maxWalkMeters: anchorEvidence?.maxWalkFromAnchorMeters, maxAirMeters: maxDistToAnchor, walkLimitMeters })
            : buildAnchorDistanceHtml({ walk: memberDeliveries[0] ? anchorWalkFor(activeAttempt, memberDeliveries[0].id) : undefined, airMeters: maxDistToAnchor });

          const tooltipContent =
            `${titlePrefix} ${typeBadge} ${statusBadge}${cleanStopAddress}<br/>` +
            `Endereços: <strong>${stop.deliveryIds.length}</strong> · Pacotes: <strong>${stop.packageCount}</strong><br/>` +
            stopWalkHtml +
            `📦 Tempo de entrega${isGrouped ? " (todos os endereços)" : ""}: <strong>${serviceTimeStr}</strong><br/>` +
            `🛑 Tempo de parada (veículo): <strong>${overheadTimeStr}</strong><br/>` +
            `⏳ Tempo total na parada: <strong>${totalStopTimeStr}</strong> (caminhada + entrega + parada)<br/>` +
            (isGrouped ? (ownStopsWalkLimit !== undefined ? buildOwnStopsWalkLimitHtml(ownStopsWalkLimit) : `🎯 ${radiusLabel}: <strong>${radiusMeters} m</strong><br/>`) : "") +
            distToAnchorLabel +
            (stop.notes ? `${escapeHtml(String(stop.notes))}<br/>` : "") +
            `<span style="color: #ea580c; font-size: 10px; font-weight: 600;">👆 Clique para inspecionar no painel · Duplo-clique para desagrupar</span>`;

          marker.bindTooltip(tooltipContent, { direction: "top", offset: [0, -10] });
          if (typeof marker.bindPopup === "function") {
            marker.bindPopup(tooltipContent);
          }

          if (typeof marker.on === "function") {
            marker.on("click", (e: L.LeafletMouseEvent) => {
              if (L.DomEvent) L.DomEvent.stopPropagation(e);
              onFocusStop?.(stop.id, 0);
            });
            marker.on("dblclick", (e: L.LeafletMouseEvent) => {
              if (L.DomEvent) L.DomEvent.stopPropagation(e);
              toggleStopExpansion(stop.id);
              onFocusStop?.(stop.id, 0);
            });
          }

          layers.addLayer(marker);
        } else {
          // Parada agrupada expandida no local
          // 1. Âncora viária do veículo
          const anchorIcon = createAnchorIcon({
            seqNumber,
            size: 28,
            title: `Âncora da Parada #${escapeHtml(String(seqNumber))} (Veículo estacionado) - Duplo clique para recolher`,
          });

          const anchorMarker = L.marker(anchorCoord, { icon: anchorIcon, zIndexOffset: 700 });
          const anchorTooltip = buildAnchorTooltipHtml({
            seqNumber,
            isGrouped: true,
            addressCount: stop.deliveryIds.length,
            packageCount: stop.packageCount,
            walkHtml: stopWalkHtml,
            serviceTimeHtml: `📦 Tempo de entrega (todos os endereços): <strong>${serviceTimeStr}</strong>`,
            overheadSeconds: stopOverheadSeconds,
            totalStopSeconds: totalStopSeconds,
            radiusMeters,
            radiusLabel,
            maxDistAnchorMeters: maxDistToAnchor,
            maxWalkFromAnchorMeters: anchorEvidence?.maxWalkFromAnchorMeters,
            walkLimitMeters,
            ownStopsWalkLimitMeters: ownStopsWalkLimit,
            isCollapsible: true,
          });

          anchorMarker.bindTooltip(anchorTooltip, { direction: "top", offset: [0, -14] });
          if (typeof anchorMarker.bindPopup === "function") {
            anchorMarker.bindPopup(anchorTooltip);
          }
          if (typeof anchorMarker.on === "function") {
            anchorMarker.on("click", (e: L.LeafletMouseEvent) => {
              if (L.DomEvent) L.DomEvent.stopPropagation(e);
              onFocusStop?.(stop.id, 0);
            });
            anchorMarker.on("dblclick", (e: L.LeafletMouseEvent) => {
              if (L.DomEvent) L.DomEvent.stopPropagation(e);
              toggleStopExpansion(stop.id);
            });
          }
          layers.addLayer(anchorMarker);

          // 2. Membros e Nós do Circuito a Pé
          interface CircuitNode {
            readonly coord: [number, number];
            readonly label: string;
          }
          const circuitNodes: CircuitNode[] = [{ coord: [stop.anchor.position.lat, stop.anchor.position.lng], label: `🚗 Âncora (Veículo Estacionado #${seqNumber})` }];

          stop.deliveryIds.forEach((dId, memIdx) => {
            const del = scenario.deliveries.find((d) => d.id === dId);
            if (!del) return;

            const memLatlng: [number, number] = [del.coordinate.lat, del.coordinate.lng];
            bounds.extend(memLatlng);
            // Sem o identificador cru (addr:...|...): o endereço legível vem do próprio endereço (TASK-BG-070).
            const cleanAddress = formatFriendlyAddress(del.notes || del.pointId || del.id);
            const delLabel = `📍 Endereço ${memIdx + 1}: ${cleanAddress}`;
            circuitNodes.push({ coord: memLatlng, label: delLabel });

            // Cores do membro individual: verde residencial ou azul comercial + anel laranja de pertencimento ao grupo
            const deliveryType = deliveryTypeLabel(del);
            const memberBg = deliveryColor(del).bottom;
            const distToAnchor = computeHaversineMeters(stop.anchor.position, del.coordinate);
            const isMemFocused = focusedStopId === stop.id && (focusedAddressIndex ?? 0) === memIdx;

            const memberIcon = L.divIcon({
              className: `routing-lab-stop-member-pin ${isMemFocused ? "routing-lab-member-focused" : ""}`,
              html: `<div style="background-color: ${memberBg}; color: ${deliveryColor(del).numberInk ?? "#ffffff"}; width: ${isMemFocused ? "26px" : "22px"}; height: ${isMemFocused ? "26px" : "22px"}; border-radius: 50%; border: ${isMemFocused ? "3px" : "2px"} solid #ffffff; box-shadow: 0 0 0 ${isMemFocused ? "4px #f97316" : "3px #f97316"}, 0 2px 8px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; font-size: ${isMemFocused ? "12px" : "10px"}; font-weight: 800; cursor: pointer;" title="Endereço ${memIdx + 1} · ${escapeHtml(cleanAddress)} (Membro · ${deliveryType})">${memIdx + 1}</div>`,
              iconSize: [isMemFocused ? 26 : 22, isMemFocused ? 26 : 22],
              iconAnchor: [isMemFocused ? 13 : 11, isMemFocused ? 13 : 11],
            });

            const memMarker = L.marker(memLatlng, { icon: memberIcon, zIndexOffset: isMemFocused ? 800 : 500 });
            const memServiceTimeHtml = renderDeliveryServiceTimeHtml(del, effectiveAssumptions);

            const memTooltip = buildAddressPinTooltipHtml({
              seqNumber,
              isGrouped: true,
              memberIndex: memIdx,
              memberTotal: stop.deliveryIds.length,
              locationTypeLabel: deliveryType,
              locationTypeColor: deliveryColor(del).bottom,
              formattedAddress: cleanAddress,
              notes: del.notes,
              packagesHtml: addressPackagesHtml(del),
              serviceTimeHtml: memServiceTimeHtml,
              anchorDistance: { walk: anchorWalkFor(activeAttempt, del.id), airMeters: distToAnchor, walkLimitMeters, radiusMeters: ownStopsWalkLimit === undefined ? radiusMeters : undefined },
              isFocused: isMemFocused,
            });

            memMarker.bindTooltip(memTooltip, { direction: "top", offset: [0, -10] });
            if (typeof memMarker.bindPopup === "function") {
              memMarker.bindPopup(memTooltip);
            }
            if (typeof memMarker.on === "function") {
              memMarker.on("click", (e: L.LeafletMouseEvent) => {
                if (L.DomEvent) L.DomEvent.stopPropagation(e);
                onFocusStop?.(stop.id, memIdx);
              });
              memMarker.on("dblclick", (e: L.LeafletMouseEvent) => {
                if (L.DomEvent) L.DomEvent.stopPropagation(e);
                toggleStopExpansion(stop.id);
              });
            }
            layers.addLayer(memMarker);

            // Trecho final: a rede vai até o ponto em frente ao endereço; dali ao pino entra na conta como acesso (TASK-BG-043)
            const walkDelivery = executedDeliveries.get(del.id) ?? del;
            const curb = walkDelivery.roadProjection?.position;
            if (curb) {
              bounds.extend([curb.lat, curb.lng]);
              if (showWalkCircuits) {
                const finalLegMeters = walkDelivery.estimatedAccessMeters ?? computeHaversineMeters(curb, del.coordinate);
                const finalLegSeconds = Math.round(finalLegMeters / (effectiveAssumptions.walkingSpeedMps || 1.0));
                const accessTooltip = buildAccessLineTooltipHtml({
                  addressLabel: delLabel,
                  stopSeqNumber: seqNumber,
                  accessMeters: finalLegMeters,
                  accessSeconds: finalLegSeconds,
                });
                const sidewalkInFront = stopMetric?.walkSegments?.[memIdx]?.sidewalkGeometry?.path.at(-1) ?? curb;
                const finalLegLine = L.polyline(
                  [
                    [sidewalkInFront.lat, sidewalkInFront.lng],
                    [del.coordinate.lat, del.coordinate.lng],
                  ],
                  {
                    color: "#f97316",
                    weight: 3,
                    opacity: 0.85,
                    dashArray: "2, 5",
                    pane: WALKING_PANE,
                  }
                );
                bindLineDetails(finalLegLine, accessTooltip, { direction: "top", sticky: true });
                if (typeof finalLegLine.on === "function") {
                  finalLegLine.on("click", (e: L.LeafletMouseEvent) => {
                    if (L.DomEvent) L.DomEvent.stopPropagation(e);
                    onFocusStop?.(stop.id, memIdx);
                  });
                }
                layers.addLayer(finalLegLine);
              }
            }
          });

          // Fecha o circuito a pé retornando à âncora
          circuitNodes.push({ coord: [stop.anchor.position.lat, stop.anchor.position.lng], label: "🚗 Retorno ao Veículo" });

          // 3. Traçado do Circuito Pedestre Completo (Camada Laranja)
          if (showWalkCircuits && circuitNodes.length >= 2) {
            const totalSegs = circuitNodes.length - 1;
            for (let segIdx = 0; segIdx < totalSegs; segIdx++) {
              const fromNode = circuitNodes[segIdx];
              const toNode = circuitNodes[segIdx + 1];
              const walkSeg = stopMetric?.walkSegments?.[segIdx];
              const isNetwork = walkSeg?.evidence?.category === "network";
              if (walkSeg?.evidence?.category === "unavailable") continue;
              if (showActiveWalkLeg && focusedStopId === stop.id && focusedAddressIndex === segIdx) continue;

              const segDist = walkSeg?.distanceMeters ?? computeHaversineMeters({ lat: fromNode.coord[0], lng: fromNode.coord[1] }, { lat: toNode.coord[0], lng: toNode.coord[1] });
              const segSeconds = walkSeg?.durationSeconds ?? Math.round(segDist / (effectiveAssumptions.walkingSpeedMps || 1.0));

              // Geometria da polilinha: se o walkSeg contiver os nós viários da malha OSM, utiliza o traçado de rua real
              const sidewalkGeometry = isNetwork ? walkSeg?.sidewalkGeometry : undefined;
              const displayParts = sidewalkGeometry?.parts.length
                ? sidewalkGeometry.parts.map((part) => ({ kind: part.kind, reason: part.reason, coords: part.path.map((pt) => [pt.lat, pt.lng] as [number, number]) }))
                : [
                    {
                      kind: "legacy" as const,
                      reason: undefined,
                      coords: walkSeg?.path && walkSeg.path.length >= 2 ? walkSeg.path.map((pt) => [pt.lat, pt.lng] as [number, number]) : [fromNode.coord, toNode.coord],
                    },
                  ];

              // Estende bounds com os vértices da caminhada para garantir enquadramento fiel
              displayParts.forEach((part) => part.coords.forEach((pt) => bounds.extend(pt)));

              const walkLeg = stopMetric?.walkLegs?.[segIdx];
              const totalDist = walkLeg?.totalMeters ?? segDist;
              const totalSec = walkLeg?.totalSeconds ?? segSeconds;
              const netDist = walkLeg?.networkMeters ?? segDist;
              const netSec = Math.round((netDist / (totalDist || 1)) * totalSec);
              const fromDist = walkLeg?.finalLegFromMeters ?? (segIdx > 0 ? (memberDeliveries[segIdx - 1]?.estimatedAccessMeters ?? 0) : 0);
              const fromSec = fromDist > 0 ? Math.round((fromDist / (totalDist || 1)) * totalSec) : 0;
              const toDist = walkLeg?.finalLegToMeters ?? (segIdx < stop.deliveryIds.length ? (memberDeliveries[segIdx]?.estimatedAccessMeters ?? 0) : 0);
              const toSec = toDist > 0 ? Math.max(0, Math.round(totalSec) - netSec - fromSec) : 0;

              const segTooltip = buildWalkLegTooltipHtml({
                legIndex: segIdx,
                totalLegs: totalSegs,
                fromLabel: fromNode.label,
                toLabel: toNode.label,
                totalMeters: totalDist,
                totalSeconds: totalSec,
                networkMeters: netDist,
                networkSeconds: netSec,
                finalLegFromMeters: fromDist > 0 ? fromDist : undefined,
                finalLegFromSeconds: fromDist > 0 ? fromSec : undefined,
                finalLegToMeters: toDist > 0 ? toDist : undefined,
                finalLegToSeconds: toDist > 0 ? toSec : undefined,
                isNetwork,
                streetNames: walkSeg?.streetNames,
                stopSeqNumber: seqNumber,
                stopTotalMeters: walkDistanceMeters,
                stopTotalSeconds: walkDurationSeconds,
              });

              for (const part of displayParts) {
                const approximationText = sidewalkGeometry
                  ? `<br/><strong>${part.kind === "crossing" ? "Travessia aproximada" : part.kind === "access" ? "Acesso ao endereço/veículo" : "Calçada aproximada"}</strong>` +
                    (part.reason ? ` · ${part.reason === "side-change" ? "troca de lado" : "interseção"}` : "") +
                    `<br/>Deslocamento lateral: ${sidewalkGeometry.offsetMeters.toLocaleString("pt-BR")} m · ${sidewalkGeometry.sideInferred ? "Lado inferido" : "Lado pelas coordenadas"}` +
                    `<br/>Geometria estimada; métricas calculadas no eixo viário.`
                  : "";
                const segmentLine = L.polyline(part.coords, {
                  color: "#f97316", // Sempre laranja no circuito completo!
                  weight: 3.5,
                  opacity: 0.85,
                  dashArray: part.kind === "crossing" ? undefined : part.kind === "access" ? "2, 5" : isNetwork ? "4, 6" : "2, 5",
                  pane: WALKING_PANE,
                }).bindTooltip(segTooltip + approximationText, { direction: "top", sticky: true, offset: [0, -20] });

                if (typeof segmentLine.bindPopup === "function") {
                  segmentLine.bindPopup(segTooltip + approximationText);
                }

                if (typeof segmentLine.on === "function") {
                  segmentLine.on("click", (e: L.LeafletMouseEvent) => {
                    if (L.DomEvent) L.DomEvent.stopPropagation(e);
                    onFocusStop?.(stop.id, segIdx);
                  });
                }

                layers.addLayer(segmentLine);
              }
            }
          }

          // 4. Traçado do Trecho a Pé Ativo em Verde (Camada Independente)
          if (showActiveWalkLeg && focusedStopId === stop.id && focusedAddressIndex !== undefined && circuitNodes.length >= 2) {
            const activeSegIdx = focusedAddressIndex;
            const totalSegs = circuitNodes.length - 1;
            if (activeSegIdx >= 0 && activeSegIdx < totalSegs) {
              const fromNode = circuitNodes[activeSegIdx];
              const toNode = circuitNodes[activeSegIdx + 1];
              const walkSeg = stopMetric?.walkSegments?.[activeSegIdx];
              const isNetwork = walkSeg?.evidence?.category === "network";

              const segDist = walkSeg?.distanceMeters ?? computeHaversineMeters({ lat: fromNode.coord[0], lng: fromNode.coord[1] }, { lat: toNode.coord[0], lng: toNode.coord[1] });
              const segSeconds = walkSeg?.durationSeconds ?? Math.round(segDist / (effectiveAssumptions.walkingSpeedMps || 1.0));

              const walkLeg = stopMetric?.walkLegs?.[activeSegIdx];
              const totalDist = walkLeg?.totalMeters ?? segDist;
              const totalSec = walkLeg?.totalSeconds ?? segSeconds;
              const netDist = walkLeg?.networkMeters ?? segDist;
              const netSec = Math.round((netDist / (totalDist || 1)) * totalSec);
              const fromDist = walkLeg?.finalLegFromMeters ?? (activeSegIdx > 0 ? (memberDeliveries[activeSegIdx - 1]?.estimatedAccessMeters ?? 0) : 0);
              const fromSec = fromDist > 0 ? Math.round((fromDist / (totalDist || 1)) * totalSec) : 0;
              const toDist = walkLeg?.finalLegToMeters ?? (activeSegIdx < stop.deliveryIds.length ? (memberDeliveries[activeSegIdx]?.estimatedAccessMeters ?? 0) : 0);
              const toSec = toDist > 0 ? Math.max(0, Math.round(totalSec) - netSec - fromSec) : 0;

              const activeTooltip = buildWalkLegTooltipHtml({
                legIndex: activeSegIdx,
                totalLegs: totalSegs,
                fromLabel: fromNode.label,
                toLabel: toNode.label,
                totalMeters: totalDist,
                totalSeconds: totalSec,
                networkMeters: netDist,
                networkSeconds: netSec,
                finalLegFromMeters: fromDist > 0 ? fromDist : undefined,
                finalLegFromSeconds: fromDist > 0 ? fromSec : undefined,
                finalLegToMeters: toDist > 0 ? toDist : undefined,
                finalLegToSeconds: toDist > 0 ? toSec : undefined,
                isNetwork,
                streetNames: walkSeg?.streetNames,
                stopSeqNumber: seqNumber,
                stopTotalMeters: walkDistanceMeters,
                stopTotalSeconds: walkDurationSeconds,
              });

              // Geometria da via
              const sidewalkGeometry = isNetwork ? walkSeg?.sidewalkGeometry : undefined;
              const displayParts = sidewalkGeometry?.parts.length
                ? sidewalkGeometry.parts.map((part) => ({ kind: part.kind, reason: part.reason, coords: part.path.map((pt) => [pt.lat, pt.lng] as [number, number]) }))
                : [
                    {
                      kind: "legacy" as const,
                      reason: undefined,
                      coords: walkSeg?.path && walkSeg.path.length >= 2 ? walkSeg.path.map((pt) => [pt.lat, pt.lng] as [number, number]) : [fromNode.coord, toNode.coord],
                    },
                  ];

              const streetFirstCoord = displayParts[0]?.coords[0] ?? fromNode.coord;
              const streetLastCoord = displayParts.at(-1)?.coords.at(-1) ?? toNode.coord;

              // 4.A. Trecho de saída (pino de origem -> início da via) se a origem for um endereço (activeSegIdx > 0)
              if (activeSegIdx > 0 && activeSegIdx - 1 < memberDeliveries.length) {
                const delFrom = memberDeliveries[activeSegIdx - 1];
                if (delFrom) {
                  const originPinCoord: [number, number] = [delFrom.coordinate.lat, delFrom.coordinate.lng];
                  const accessFromLine = L.polyline([originPinCoord, streetFirstCoord], {
                    color: "#10b981",
                    weight: 5,
                    opacity: 1,
                    dashArray: undefined,
                    pane: WALKING_PANE,
                  });
                  bindLineDetails(accessFromLine, activeTooltip, { direction: "top", sticky: true, offset: [0, -20] });
                  if (typeof accessFromLine.on === "function") {
                    accessFromLine.on("click", (e: L.LeafletMouseEvent) => {
                      if (L.DomEvent) L.DomEvent.stopPropagation(e);
                      onFocusStop?.(stop.id, activeSegIdx);
                    });
                  }
                  layers.addLayer(accessFromLine);
                }
              }

              // 4.B. Traçado na via (calçada / rua) em verde contínuo
              for (const part of displayParts) {
                const approximationText = sidewalkGeometry
                  ? `<br/><strong>${part.kind === "crossing" ? "Travessia aproximada" : part.kind === "access" ? "Acesso ao endereço/veículo" : "Calçada aproximada"}</strong>` +
                    (part.reason ? ` · ${part.reason === "side-change" ? "troca de lado" : "interseção"}` : "") +
                    `<br/>Deslocamento lateral: ${sidewalkGeometry.offsetMeters.toLocaleString("pt-BR")} m · ${sidewalkGeometry.sideInferred ? "Lado inferido" : "Lado pelas coordenadas"}` +
                    `<br/>Geometria estimada; métricas calculadas no eixo viário.`
                  : "";

                const activeSegmentLine = L.polyline(part.coords, {
                  color: "#10b981",
                  weight: 5,
                  opacity: 1,
                  dashArray: undefined,
                  pane: WALKING_PANE,
                }).bindTooltip(activeTooltip + approximationText, { direction: "top", sticky: true, offset: [0, -20] });

                if (typeof activeSegmentLine.bindPopup === "function") {
                  activeSegmentLine.bindPopup(activeTooltip + approximationText);
                }

                if (typeof activeSegmentLine.on === "function") {
                  activeSegmentLine.on("click", (e: L.LeafletMouseEvent) => {
                    if (L.DomEvent) L.DomEvent.stopPropagation(e);
                    onFocusStop?.(stop.id, activeSegIdx);
                  });
                }

                layers.addLayer(activeSegmentLine);
              }

              // 4.C. Trecho de chegada (fim da via -> pino de destino) se o destino for um endereço (activeSegIdx < memberDeliveries.length)
              if (activeSegIdx < memberDeliveries.length) {
                const delTo = memberDeliveries[activeSegIdx];
                if (delTo) {
                  const destPinCoord: [number, number] = [delTo.coordinate.lat, delTo.coordinate.lng];
                  const accessToLine = L.polyline([streetLastCoord, destPinCoord], {
                    color: "#10b981",
                    weight: 5,
                    opacity: 1,
                    dashArray: undefined,
                    pane: WALKING_PANE,
                  });
                  bindLineDetails(accessToLine, activeTooltip, { direction: "top", sticky: true, offset: [0, -20] });
                  if (typeof accessToLine.on === "function") {
                    accessToLine.on("click", (e: L.LeafletMouseEvent) => {
                      if (L.DomEvent) L.DomEvent.stopPropagation(e);
                      onFocusStop?.(stop.id, activeSegIdx);
                    });
                  }
                  layers.addLayer(accessToLine);
                }
              }
            }
          }
        }
      });
    } else {
      // 1.B. Modo Individual (renderização padrão de entregas individuais)
      const vehicleStops = vehicleStopsFromLegs(activeAttempt?.legs);
      const anchorWalkByDelivery = new Map((activeAttempt?.legs ?? []).flatMap((leg) => (leg.toDeliveryId ? [[leg.toDeliveryId, leg.walkDistanceMeters] as const] : [])));
      scenario.deliveries.forEach((delivery, index) => {
        const latlng: L.LatLngExpression = [delivery.coordinate.lat, delivery.coordinate.lng];
        bounds.extend(latlng);

        const originalOrder = delivery.importedSequence ?? index + 1;
        const routeOrder = sequenceIndexMap.get(delivery.id);

        const isRouteMode = effectivePinMode === "route" && routeOrder !== undefined;
        const seqNumber = isRouteMode ? routeOrder : originalOrder;

        // Ponto explicitamente fixado como início
        const isExplicitFixedStart = endpoints?.start.kind === "fixedDelivery" && endpoints.start.deliveryId === delivery.id;

        let isStart = false;
        let isEnd = false;

        if (isExplicitFixedStart) {
          isStart = true;
        } else if (isRouteMode && effectiveSequence) {
          isStart = routeOrder === 1;
          isEnd = !isCircularRoute && routeOrder === effectiveSequence.length;
        } else {
          isStart = index === 0 && (!endpoints?.start.kind || endpoints.start.kind === "free");
          isEnd = !isCircularRoute && (endpoints?.end.deliveryId === delivery.id || (index === scenario.deliveries.length - 1 && !endpoints?.end.deliveryId));
        }

        // Classificação: comercial (azul #2563eb) vs residencial (verde #10b981)
        const deliveryType = deliveryTypeLabel(delivery);
        const fillColor = deliveryColor(delivery).bottom;

        // Identificação se a parada faz parte do passo ativo (origem ou destino)
        const isStepOrigin = !!(activeStepTrace && (activeStepTrace.fromDeliveryId === delivery.id || (!activeStepTrace.fromDeliveryId && index === 0)));
        const isStepDestination = !!(activeStepTrace && activeStepTrace.chosenDeliveryId === delivery.id);
        const isStepActive = isStepOrigin || isStepDestination;

        let pinSize = 22;
        let borderWidth = "2px";
        let borderColor = "#ffffff";
        let boxShadow = "0 1px 4px rgba(0,0,0,0.4)";
        let zIndexOffset = 100;

        if (isStepActive) {
          pinSize = 30;
          borderWidth = "3.5px";
          borderColor = "#10b981"; // Borda verde vibrante destacada
          boxShadow = "0 0 0 4px rgba(16, 185, 129, 0.5), 0 4px 12px rgba(0,0,0,0.6)";
          zIndexOffset = 600;
        } else if (isExplicitFixedStart) {
          pinSize = 26;
          borderWidth = "3px";
          borderColor = "#ffffff";
          boxShadow = "0 0 0 3px #10b981, 0 2px 8px rgba(0,0,0,0.5)";
          zIndexOffset = 400;
        } else if (isEnd) {
          pinSize = 24;
          borderWidth = "2.5px";
          borderColor = "#ffffff";
          boxShadow = "0 0 0 2px #ef4444, 0 2px 6px rgba(0,0,0,0.4)";
          zIndexOffset = 300;
        }

        const pinAnchor = Math.round(pinSize / 2);

        const pinIcon = L.divIcon({
          className: `routing-lab-stop-pin ${isStepActive ? "routing-lab-step-active-pin" : ""}`,
          html: `<div style="background-color: ${fillColor}; color: ${deliveryColor(delivery).numberInk ?? "#ffffff"}; width: ${pinSize}px; height: ${pinSize}px; border-radius: 50%; border: ${borderWidth} solid ${borderColor}; box-shadow: ${boxShadow}; display: flex; align-items: center; justify-content: center; font-size: ${pinSize >= 30 ? "13px" : seqNumber >= 100 ? "9px" : isExplicitFixedStart ? "12px" : "11px"}; font-weight: 700; font-family: system-ui, sans-serif; cursor: pointer;" title="Parada #${escapeHtml(String(seqNumber))} (${deliveryType}${isStepOrigin ? " - Origem do Passo Ativo" : isStepDestination ? " - Destino do Passo Ativo" : isStart ? (isCircularRoute ? " - Início e Retorno" : " - Ponto de Partida") : isEnd ? " - Ponto de Término" : ""})">${escapeHtml(String(seqNumber))}</div>`,
          iconSize: [pinSize, pinSize],
          iconAnchor: [pinAnchor, pinAnchor],
        });

        const marker = L.marker(latlng, { icon: pinIcon, zIndexOffset });

        const startActionHint = onSetStartEndpoint
          ? isStart
            ? `<br/><span style="color: #10b981; font-size: 10px; font-weight: 600;">🚩 Ponto de partida ativo (toque em outro pino para mudar)</span>`
            : `<br/><span style="color: #059669; font-size: 10px; font-weight: 600;">👆 Toque para definir como ponto de partida</span>`
          : "";

        const startBadgeText = isCircularRoute && isStart ? "INÍCIO & RETORNO 🔄" : "INÍCIO";
        const isLastStopBeforeReturn = isCircularRoute && isRouteMode && effectiveSequence && routeOrder === effectiveSequence.length;
        const lastStopHint = isLastStopBeforeReturn ? `<br/><span style="color: #0ea5e9; font-size: 10px; font-weight: 600;">↩️ Última entrega antes do retorno ao ponto de partida</span>` : "";

        const stepBadge = isStepOrigin
          ? ` <span style="background: #10b981; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">ORIGEM DO PASSO 🚩</span>`
          : isStepDestination
            ? ` <span style="background: #059669; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;">DESTINO DO PASSO 🎯</span>`
            : "";

        const commercialBadge = ` <span style="background: ${deliveryColor(delivery).bottom}; color: white; padding: 1px 4px; border-radius: 3px; font-size: 10px;">${deliveryType}</span>`;

        const effectiveAssumptions = assumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;
        const delServiceSeconds = computeDeliveryServiceSeconds(delivery, effectiveAssumptions).serviceSeconds;
        const delOverheadSeconds = effectiveAssumptions.stopOverheadSeconds;
        const delTotalSeconds = delServiceSeconds + delOverheadSeconds;

        const cleanAddress = formatFriendlyAddress(delivery.notes || delivery.pointId || delivery.id);
        const vehicleStop = vehicleStops.get(delivery.id);
        // Individual: o veículo para em frente ao endereço; a pé = rede até o ponto em frente (em geral 0) + trecho
        // final só de ida, e a linha aérea do veículo ao pino (TASK-BG-070).
        const airToVehicle = vehicleStop ? computeHaversineMeters(vehicleStop, delivery.coordinate) : undefined;
        const networkToVehicle = anchorWalkByDelivery.get(delivery.id) ?? 0;
        const finalLegToVehicle = (executedDeliveries.get(delivery.id) ?? delivery).estimatedAccessMeters ?? 0;
        const walkToVehicle = vehicleStop
          ? {
              networkMeters: networkToVehicle,
              finalLegMeters: finalLegToVehicle,
              totalMeters: networkToVehicle + finalLegToVehicle,
              walkingSeconds: (networkToVehicle + finalLegToVehicle) / (effectiveAssumptions.walkingSpeedMps || DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps),
            }
          : undefined;

        const hasVehicleLegs = !!(activeAttempt?.legs && activeAttempt.legs.length > 0);
        let tooltipContent: string;
        if (hasVehicleLegs) {
          tooltipContent =
            buildAddressPinTooltipHtml({
              seqNumber,
              isGrouped: false,
              locationTypeLabel: deliveryType,
              locationTypeColor: fillColor,
              formattedAddress: cleanAddress,
              notes: delivery.notes,
              packagesHtml: addressPackagesHtml(delivery),
              serviceTimeHtml: renderDeliveryServiceTimeHtml(delivery, effectiveAssumptions),
              anchorDistance: vehicleStop ? { walk: walkToVehicle, airMeters: airToVehicle, target: "veículo" } : undefined,
            }) +
            startActionHint +
            lastStopHint;
        } else {
          tooltipContent =
            `<strong>Parada #${escapeHtml(String(seqNumber))}</strong>${commercialBadge}${stepBadge}${
              isStart ? ` <span style="background: #10b981; color: white; padding: 1px 4px; border-radius: 3px; font-size: 10px; font-weight: bold;">${startBadgeText}</span>` : ""
            }${
              isRouteMode && routeOrder !== originalOrder ? ` <span style="font-size: 10px; color: #94a3b8;">(Original: #${escapeHtml(String(originalOrder))})</span>` : ""
            }${delivery.notes ? `<br/>${escapeHtml(String(cleanAddress))}` : ` (${escapeHtml(String(delivery.pointId))})`}<br/>` +
            `Endereços: <strong>1</strong> · ${addressPackagesHtml(delivery)}<br/>` +
            `⏱️ Tempo de entrega: <strong>${formatDuration(delServiceSeconds)}</strong><br/>` +
            `🛑 Tempo de parada (veículo): <strong>${formatDuration(delOverheadSeconds)}</strong><br/>` +
            `⏳ Tempo total na parada: <strong>${formatDuration(delTotalSeconds)}</strong> (entrega + parada)` +
            `${startActionHint}${lastStopHint}`;
        }

        marker.bindTooltip(tooltipContent, { direction: "top", offset: [0, -10] });
        if (typeof marker.bindPopup === "function") {
          marker.bindPopup(tooltipContent);
        }

        if (onSetStartEndpoint && typeof marker.on === "function") {
          marker.on("click", (e: L.LeafletMouseEvent) => {
            if (L.DomEvent) {
              L.DomEvent.stopPropagation(e);
            }
            onSetStartEndpoint(delivery.id);
          });
        }

        layers.addLayer(marker);
        if (vehicleStop) {
          // Individual: rede da âncora ao ponto em frente (em geral 0) + trecho final que a conta usa (TASK-BG-043)
          const networkMeters = anchorWalkByDelivery.get(delivery.id) ?? 0;
          const finalLegMeters = countedFinalLegMeters(executedDeliveries.get(delivery.id) ?? delivery, effectiveAssumptions);
          const totalMeters = networkMeters + finalLegMeters;
          drawVehicleAccess(
            vehicleStop,
            delivery.coordinate,
            seqNumber,
            { networkMeters, finalLegMeters, totalMeters, walkingSeconds: totalMeters / (effectiveAssumptions.walkingSpeedMps || 1) },
            delivery
          );
        }
      });
    }

    // 2. Coordenadas externas de extremos (se configuradas)
    if (endpoints?.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate) {
      const startCoord = endpoints.start.externalCoordinate;
      bounds.extend([startCoord.lat, startCoord.lng]);

      const isStepVehicleOrigin = !!(activeStepTrace && (activeStepTrace.fromDeliveryId === "start-external" || (!activeStepTrace.fromDeliveryId && activeStepTrace.stepIndex === 1)));
      const isStepVehicleDest = !!(activeStepTrace && activeStepTrace.chosenDeliveryId === "start-external");
      const isVehicleStepActive = isStepVehicleOrigin || isStepVehicleDest;

      const isCircular = isCircularRoute;
      const borderColor = isVehicleStepActive ? "#10b981" : isCircular ? "#ef4444" : "#ffffff";
      const borderWidth = isVehicleStepActive ? "4.5px" : isCircular ? "4px" : "3px";
      const ringGlow = isVehicleStepActive
        ? "0 0 0 6px rgba(16, 185, 129, 0.65), 0 4px 12px rgba(0,0,0,0.6)"
        : isCircular
          ? "0 0 0 5px rgba(239, 68, 68, 0.7), 0 3px 10px rgba(0,0,0,0.55)"
          : "0 0 0 4px rgba(16, 185, 129, 0.45), 0 3px 8px rgba(0,0,0,0.5)";
      const pinSize = isVehicleStepActive ? 42 : isCircular ? 38 : 34;
      const pinAnchor = Math.round(pinSize / 2);

      const vehicleStartIcon = L.divIcon({
        className: "routing-lab-vehicle-start-pin",
        html: `<div style="
          background-color: #10b981;
          color: #ffffff;
          width: ${pinSize}px;
          height: ${pinSize}px;
          border-radius: 50%;
          border: ${borderWidth} solid ${borderColor};
          box-shadow: ${ringGlow};
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        " title="${isCircular ? "Ponto de Partida e Retorno do Veículo (Rota Circular - Borda Vermelha) - Clique para liberar" : "Ponto de Partida Ativo (Veículo / Base) - Clique para liberar"}">
          <svg xmlns="http://www.w3.org/2000/svg" width="${isCircular ? 22 : 19}" height="${isCircular ? 22 : 19}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C2.1 10.9 2 11.2 2 11.5V16c0 .6.4 1 1 1h2"/>
            <circle cx="7" cy="17" r="2"/>
            <path d="M9 17h6"/>
            <circle cx="17" cy="17" r="2"/>
          </svg>
        </div>`,
        iconSize: [pinSize, pinSize],
        iconAnchor: [pinAnchor, pinAnchor],
      });

      const vehicleMarker = L.marker([startCoord.lat, startCoord.lng], {
        icon: vehicleStartIcon,
        zIndexOffset: isVehicleStepActive ? 1000 : 800,
      });

      const vehicleTooltip = isCircular
        ? "🚗 <strong>Ponto de Partida e Retorno</strong> <span style='background: #ef4444; color: white; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-weight: bold;'>INÍCIO & RETORNO 🔄 (Borda Vermelha)</span><br/><span style='font-size: 11px;'>Veículo / Base (Circuito Fechado)</span><br/><span style='font-size: 10px; color: #ef4444; font-weight: 600;'>A rota inicia e finaliza neste ponto. Clique para liberar.</span>"
        : "🚗 <strong>Ponto de Partida Ativo</strong><br/><span style='font-size: 11px;'>Veículo / Base / Garagem</span><br/><span style='font-size: 10px; color: #10b981;'>Clique no mapa para mover ou toque no ícone para liberar</span>";

      vehicleMarker.bindTooltip(vehicleTooltip, { direction: "top", offset: [0, -pinAnchor] });

      if (onClearStartEndpoint && typeof vehicleMarker.on === "function") {
        vehicleMarker.on("click", (e: L.LeafletMouseEvent) => {
          if (L.DomEvent) {
            L.DomEvent.stopPropagation(e);
          }
          onClearStartEndpoint();
        });
      }

      layers.addLayer(vehicleMarker);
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

    // Listener de clique no mapa para definir coordenada externa de partida do veículo
    // Registrado estritamente quando onSetExternalStartCoordinate for fornecido (modo ativo de posicionamento)
    let mapClickHandler: ((e: L.LeafletMouseEvent) => void) | null = null;
    if (onSetExternalStartCoordinate) {
      mapClickHandler = (e: L.LeafletMouseEvent) => {
        onSetExternalStartCoordinate({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      };
      map.on("click", mapClickHandler);
    }

    // Listener de clique livre no mapa: reagrupa paradas expandidas se houver alguma aberta
    let regroupClickHandler: ((e: L.LeafletMouseEvent) => void) | null = null;
    if (!isCreatingScenario && !isPickingStartCoordinate && !onSetExternalStartCoordinate && effectiveExpandedStopIds.size > 0) {
      regroupClickHandler = () => {
        if (propOnClearExpandedStops) {
          propOnClearExpandedStops();
        } else {
          setInternalExpandedStopIds(new Set());
        }
        setNewlyExpandedStopId(null);
      };
      map.on("click", regroupClickHandler);
    }

    // 3. Trajetos das tentativas com paleta semântica funcional (azul primário e cinza neutro)
    const completedAttempts = attempts.filter((a) => a.status === "completed");

    completedAttempts.forEach((attempt) => {
      const isSelected = selectedAttemptId === attempt.attemptId;
      const hasSpecificSelection = !!selectedAttemptId;

      const isVisible = !hasSpecificSelection || isSelected;
      if (!isVisible) return;

      // Paleta Semântica Funcional (elimina o arco-íris confuso):
      // A rota ativa/focada ou vencedora recebe Azul Primário (#2563eb).
      // As demais concorrentes visíveis quando nenhuma estiver selecionada recebem Cinza Neutro (#94a3b8).
      const isPrimary = isSelected || (!hasSpecificSelection && attempt.attemptId === completedAttempts[0]?.attemptId);
      const color = isPrimary ? "#2563eb" : "#94a3b8";
      const weight = isPrimary ? (isSelected ? 4.5 : 3.5) : 2;
      const opacity = isPrimary ? (isSelected ? 0.95 : 0.85) : 0.45;

      const legs = (attempt as { legs?: readonly RouteLeg[] }).legs ?? [];
      legs.forEach((leg, legIdx) => {
        let pathPoints: [number, number][] = [];
        let isDashed = leg.evidence?.isNetworkProven === false;

        if (leg.vehiclePathCoordinates && leg.vehiclePathCoordinates.length > 1) {
          pathPoints = leg.vehiclePathCoordinates.map((c) => [c.lat, c.lng]);
        } else {
          // Fallback visual com suporte a ponto inicial externo e retorno à base
          let fromCoord: { lat: number; lng: number } | undefined;
          let toCoord: { lat: number; lng: number } | undefined;

          if (leg.fromDeliveryId) {
            const fromDel = scenario.deliveries.find((d) => d.id === leg.fromDeliveryId);
            const fromStop = attempt.stops?.find((s) => s.id === leg.fromDeliveryId || s.deliveryIds.includes(leg.fromDeliveryId!));
            fromCoord = fromDel ? fromDel.coordinate : fromStop ? fromStop.anchor.position : undefined;
          } else if (endpoints?.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate) {
            fromCoord = endpoints.start.externalCoordinate;
          }

          if (leg.toDeliveryId) {
            const toDel = scenario.deliveries.find((d) => d.id === leg.toDeliveryId);
            const toStop = attempt.stops?.find((s) => s.id === leg.toDeliveryId || s.deliveryIds.includes(leg.toDeliveryId!));
            toCoord = toDel ? toDel.coordinate : toStop ? toStop.anchor.position : undefined;
          } else if (endpoints?.end.kind === "returnToOrigin" || leg.toDeliveryId === null || isCircularRoute) {
            if (endpoints?.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate) {
              toCoord = endpoints.start.externalCoordinate;
            } else if (endpoints?.start.kind === "fixedDelivery" && endpoints.start.deliveryId) {
              const startDel = scenario.deliveries.find((d) => d.id === endpoints.start.deliveryId);
              toCoord = startDel?.coordinate;
            } else {
              const firstDelId = effectiveSequence?.[0] ?? scenario.deliveries[0]?.id;
              const firstDel = scenario.deliveries.find((d) => d.id === firstDelId);
              toCoord = firstDel?.coordinate;
            }
          } else if (endpoints?.end.kind === "externalCoordinate" && endpoints.end.externalCoordinate) {
            toCoord = endpoints.end.externalCoordinate;
          }

          if (fromCoord && toCoord) {
            pathPoints = [
              [fromCoord.lat, fromCoord.lng],
              [toCoord.lat, toCoord.lng],
            ];
            isDashed = true;
          }
        }

        if (showFullRoute && pathPoints.length >= 2) {
          pathPoints.forEach((p) => bounds.extend(p));

          const polyline = L.polyline(pathPoints, {
            color,
            weight,
            opacity,
            dashArray: isDashed ? "5, 5" : undefined,
          });

          polyline.on("click", () => {
            onSelectLeg?.(leg, legIdx);
          });

          const legText = `<strong>Trecho ${legIdx + 1}/${legs.length}</strong><br/>Distância de veículo: <strong>${formatDist(leg.vehicleDistanceMeters)}</strong><br/>Tempo de veículo: <strong>${formatDuration(leg.vehicleDurationSeconds)}</strong><br/>${situacaoDoTrecho(leg) === "sem-caminho" ? "Sem caminho na malha" : isDashed ? "Estimativa geodésica" : "Malha viária"}${leg.streetNames?.length ? `<br/>Vias: ${escapeHtml(leg.streetNames.join(" ➔ "))}` : ""}`;
          polyline.bindTooltip(legText, { sticky: true });
          if (typeof polyline.bindPopup === "function") polyline.bindPopup(legText);
          layers.addLayer(polyline);
        }
      });
    });

    allBoundsRef.current = bounds;

    // 4. Renderização do passo ativo e opções descartadas para explicabilidade algorítmica
    if (activeStepTrace) {
      // 4.1. Resolução robusta de origem e destino (suporta entregas, paradas e extremos)
      const fromNode = resolveStepCoordinateAndLabel(
        activeStepTrace.fromDeliveryId ?? (endpoints?.start.kind === "externalCoordinate" ? "start-external" : undefined),
        true,
        activeStepTrace,
        scenario,
        activeAttempt,
        endpoints,
        sequenceIndexMap,
        isCircularRoute
      );
      const fromCoord = fromNode.coord;
      const fromLabel = fromNode.label;

      const chosenCand = activeStepTrace.candidatesEvaluated.find((c) => c.chosen);
      const chosenNode = resolveStepCoordinateAndLabel(activeStepTrace.chosenDeliveryId, false, activeStepTrace, scenario, activeAttempt, endpoints, sequenceIndexMap, isCircularRoute);
      const chosenCoord = chosenNode.coord ?? (chosenCand?.coordinate ? [chosenCand.coordinate.lat, chosenCand.coordinate.lng] : undefined);
      const chosenLabel = chosenNode.label;

      if (fromCoord && chosenCoord) {
        // Bounds dedicados exclusivamente para o enquadramento do passo atual
        const stepBounds = L.latLngBounds([fromCoord, chosenCoord]);
        if (fromNode.boundsNodes) fromNode.boundsNodes.forEach((p) => stepBounds.extend(p));
        if (chosenNode.boundsNodes) chosenNode.boundsNodes.forEach((p) => stepBounds.extend(p));

        // Localiza a perna correspondente na tentativa ativa para extrair o trajeto viário real
        const correspondingLeg =
          activeAttempt?.legs?.[activeStepTrace.stepIndex - 1] ??
          activeAttempt?.legs?.find(
            (l) =>
              (l.fromDeliveryId === activeStepTrace.fromDeliveryId || (!l.fromDeliveryId && activeStepTrace.fromDeliveryId === "start-external")) &&
              (l.toDeliveryId === activeStepTrace.chosenDeliveryId || (!l.toDeliveryId && activeStepTrace.chosenDeliveryId === "start-external"))
          );

        // A. Trajeto do Vencedor na Malha Viária (Perna ativa verde #10b981)
        if (showStepRoute) {
          let winnerRoadCoords: [number, number][] = [];
          if (correspondingLeg?.vehiclePathCoordinates && correspondingLeg.vehiclePathCoordinates.length > 1) {
            winnerRoadCoords = correspondingLeg.vehiclePathCoordinates.map((c) => [c.lat, c.lng]);
          } else if (chosenCand?.roadPathCoordinates && chosenCand.roadPathCoordinates.length > 1) {
            winnerRoadCoords = chosenCand.roadPathCoordinates.map((c) => [c.lat, c.lng]);
          }

          if (winnerRoadCoords.length >= 2) {
            winnerRoadCoords.forEach((p) => stepBounds.extend(p));
            const roadLine = bindLineDetails(
              L.polyline(winnerRoadCoords, {
                color: "#10b981", // Verde vibrante da perna ativa do passo
                weight: 6,
                opacity: 0.95,
                lineCap: "round",
                lineJoin: "round",
              }),
              `<strong>Passo ${activeStepTrace.stepIndex}: Perna Ativa na Malha Viária</strong><br/>` +
                `De: ${escapeHtml(String(fromLabel))} ➔ Para: ${escapeHtml(String(chosenLabel))}<br/>` +
                `Distância de veículo (malha viária): <strong>${formatDist(correspondingLeg?.vehicleDistanceMeters ?? chosenCand?.distanceMeters ?? activeStepTrace.cumulativeDistanceMeters)}</strong><br/>` +
                `<span style="font-size: 10px; color: #444;">${escapeHtml(String(activeStepTrace.rationale))}</span>`,
              { direction: "top", offset: [0, -20] }
            );
            layers.addLayer(roadLine);
          } else {
            // Fallback em linha reta se não houver coordenadas viárias intermediárias
            const fallbackLine = bindLineDetails(
              L.polyline([fromCoord, chosenCoord], {
                color: "#10b981",
                weight: 6,
                opacity: 0.95,
                dashArray: "5, 5",
              }),
              `Passo ${activeStepTrace.stepIndex}: ${escapeHtml(String(activeStepTrace.rationale))}`,
              {
                direction: "top",
                offset: [0, -20],
              }
            );
            layers.addLayer(fallbackLine);
          }
        }

        // B. Linha Reta Aérea do Vencedor (Ciano tracejado de referência)
        if (showStraightDiscarded && effectiveStraightDiscarded) {
          const winnerCand = activeStepTrace.candidatesEvaluated.find((c) => c.chosen);
          const straightMeters = winnerCand?.straightLineDistanceMeters ?? computeHaversineMeters({ lat: fromCoord[0], lng: fromCoord[1] }, { lat: chosenCoord[0], lng: chosenCoord[1] });

          const straightLine = bindLineDetails(
            L.polyline([fromCoord, chosenCoord], {
              color: "#0ea5e9", // Ciano tracejado
              weight: 2.5,
              opacity: 0.85,
              dashArray: "4, 4",
            }),
            `<strong>Passo ${activeStepTrace.stepIndex}: Linha Reta Aérea (Referência)</strong><br/>` + `Distância de veículo (linha reta/aérea): <strong>${formatDist(straightMeters)}</strong>`,
            {
              direction: "top",
              sticky: true,
              offset: [0, -20],
            }
          );
          layers.addLayer(straightLine);
        }

        // C. Opções Concorrentes Descartadas pelo Algoritmo
        if (activeStepTrace.candidatesEvaluated) {
          activeStepTrace.candidatesEvaluated.forEach((c) => {
            if (c.chosen) return;
            let candCoord = c.coordinate ?? scenario.deliveries.find((d) => d.id === c.deliveryId)?.coordinate;
            if (!candCoord && activeAttempt?.stops) {
              const stop = activeAttempt.stops.find((s) => s.id === c.deliveryId || s.deliveryIds.includes(c.deliveryId));
              if (stop) candCoord = stop.anchor.position;
            }
            if (!candCoord) return;

            const toCoord: [number, number] = [candCoord.lat, candCoord.lng];
            const originalCandOrder = scenario.deliveries.find((d) => d.id === c.deliveryId)?.importedSequence;
            const routeCandOrder = sequenceIndexMap.get(c.deliveryId);
            const label = effectivePinMode === "route" && routeCandOrder !== undefined ? `${routeCandOrder}` : (c.pointId ?? c.deliveryId.replace("del_", ""));

            // C.1. Trajeto na Malha Viária dos Descartados (Pontilhado Roxo)
            if (showRoadDiscarded && effectiveRoadDiscarded && c.roadPathCoordinates && c.roadPathCoordinates.length > 1) {
              const candRoadPath: [number, number][] = c.roadPathCoordinates.map((p) => [p.lat, p.lng]);
              const roadRay = bindLineDetails(
                L.polyline(candRoadPath, {
                  color: "#9333ea", // Roxo
                  weight: 3.5,
                  opacity: 0.85,
                  dashArray: "4, 4",
                }),
                `<strong>Opção Descartada na Malha Viária: #${escapeHtml(String(label))}</strong>${originalCandOrder ? ` <span style="font-size: 10px; color: #ccc;">(Original #${escapeHtml(String(originalCandOrder))})</span>` : ""}<br/>` +
                  `Distância de veículo (malha viária): <strong>${formatDist(c.distanceMeters)}</strong> (${c.deltaMeters !== undefined && c.deltaMeters > 0 ? `+${Math.round(c.deltaMeters)}m` : ""})<br/>` +
                  `<span style="font-size: 10px; color: #444;">${escapeHtml(String(c.reason ?? "Preterida pelo algoritmo"))}</span>`,
                { direction: "top", sticky: true, offset: [0, -20] }
              );
              layers.addLayer(roadRay);
            }

            // C.2. Linha Reta Aérea dos Descartados (Pontilhado Âmbar)
            if (showStraightDiscarded && effectiveStraightDiscarded) {
              const candStraightMeters = c.straightLineDistanceMeters ?? computeHaversineMeters({ lat: fromCoord[0], lng: fromCoord[1] }, candCoord);
              const straightRay = bindLineDetails(
                L.polyline([fromCoord, toCoord], {
                  color: "#f59e0b", // Âmbar
                  weight: 2,
                  opacity: 0.75,
                  dashArray: "4, 4",
                }),
                `<strong>Opção Descartada em Linha Reta: #${escapeHtml(String(label))}</strong>${originalCandOrder ? ` <span style="font-size: 10px; color: #ccc;">(Original #${escapeHtml(String(originalCandOrder))})</span>` : ""}<br/>` +
                  `Distância de veículo (linha reta/aérea): <strong>${formatDist(candStraightMeters)}</strong><br/>` +
                  `<span style="font-size: 10px; color: #444;">${escapeHtml(String(c.reason ?? "Preterida pelo algoritmo"))}</span>`,
                { direction: "top", sticky: true, offset: [0, -20] }
              );
              layers.addLayer(straightRay);
            }
          });
        }
      }
    }

    // Se nenhum passo específico estiver ativo, enquadra o cluster ao expandir ou todo o cenário na primeira carga
    const fitTimeout = setTimeout(() => {
      try {
        map.invalidateSize();
        if (newlyExpandedStopId && activeAttempt?.stops) {
          const newlyExpandedStop = activeAttempt.stops.find((s) => s.id === newlyExpandedStopId);
          if (newlyExpandedStop) {
            const clusterBounds = L.latLngBounds([[newlyExpandedStop.anchor.position.lat, newlyExpandedStop.anchor.position.lng]]);
            for (const dId of newlyExpandedStop.deliveryIds) {
              const del = scenario.deliveries.find((d) => d.id === dId);
              if (del) clusterBounds.extend([del.coordinate.lat, del.coordinate.lng]);
            }
            if (clusterBounds.isValid()) {
              map.fitBounds(clusterBounds, { padding: [50, 50], maxZoom: 18 });
              return;
            }
          }
        }

        if (viewKey !== lastFittedViewKeyRef.current) {
          lastFittedViewKeyRef.current = viewKey;
          if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [35, 35], maxZoom: 16 });
          }
        }
      } catch {
        // ignore
      }
    }, 60);

    return () => {
      clearTimeout(fitTimeout);
      if (mapClickHandler && typeof map.off === "function") {
        map.off("click", mapClickHandler);
      }
      if (regroupClickHandler && typeof map.off === "function") {
        map.off("click", regroupClickHandler);
      }
    };
  }, [
    scenario,
    executedScenario,
    graphStatusText,
    endpoints,
    attempts,
    activeAttempt,
    selectedAttemptId,
    effectiveExpandedStopIds,
    propExpandedStopIds,
    propOnClearExpandedStops,
    toggleStopExpansion,
    newlyExpandedStopId,
    viewKey,
    onSelectLeg,
    onSetStartEndpoint,
    activeStepTrace,
    effectiveRoadDiscarded,
    effectiveStraightDiscarded,
    effectivePinMode,
    sequenceIndexMap,
    effectiveSequence,
    onClearStartEndpoint,
    onSetExternalStartCoordinate,
    showFullRoute,
    showStepRoute,
    showWalkCircuits,
    showActiveWalkLeg,
    showRoadDiscarded,
    showStraightDiscarded,
    groupingConfig?.maxWalkingRadiusMeters,
    groupingConfig?.searchRadiusMeters,
    groupingConfig?.maxWalkFromStopMeters,
    focusedAddressIndex,
    focusedStopId,
    onFocusStop,
    assumptions,
    isEditingScenario,
    excludedDeliveryIds,
    editingDeliveryIndex,
    onSelectEditingDeliveryIndex,
    isCreatingScenario,
    isRulerEnabled,
    isPickingStartCoordinate,
    creationPoints,
    selectedCreationIndex,
    onAddCreationPoint,
    onSelectCreationIndex,
    onUpdateCreationPointCoordinate,
  ]);

  // Enquadramento suave no trecho do veículo acionado sob navegação intencional (< >)
  const lastNavTriggerRef = useRef<number | undefined>(intentionalLegNavigationTrigger);
  const prevStepIndexRef = useRef<number | null>(null);

  useEffect(() => {
    const currentStepIndex = activeStepTrace?.stepIndex ?? null;

    if (intentionalLegNavigationTrigger !== undefined) {
      if (intentionalLegNavigationTrigger === lastNavTriggerRef.current) return;
      lastNavTriggerRef.current = intentionalLegNavigationTrigger;
    } else {
      if (currentStepIndex === null || currentStepIndex === prevStepIndexRef.current) return;
      prevStepIndexRef.current = currentStepIndex;
    }

    const map = mapRef.current;
    if (!map || currentStepIndex === null || !activeAttempt?.legs) return;
    const legIndex = currentStepIndex - 1;
    const leg = activeAttempt.legs[legIndex];
    if (!leg || !leg.vehiclePathCoordinates.length) return;
    const stepBounds = L.latLngBounds(leg.vehiclePathCoordinates.map((c) => [c.lat, c.lng] as [number, number]));
    if (stepBounds.isValid()) {
      try {
        map.invalidateSize();
        map.fitBounds(stepBounds, { padding: [35, 35], maxZoom: 18 });
      } catch {
        // ignore
      }
    }
  }, [intentionalLegNavigationTrigger, activeStepTrace?.stepIndex, activeAttempt?.legs]);

  // Centraliza o mapa suavemente na parada ou endereço focado na navegação do inspetor
  useEffect(() => {
    if (!focusedStopId) return;
    const map = mapRef.current;
    if (!map || typeof map.panTo !== "function") return;

    // 1. Se houver tentativa com paradas agrupadas
    if (activeAttempt?.stops) {
      const stop = activeAttempt.stops.find((s) => s.id === focusedStopId);
      if (stop) {
        if (focusedAddressIndex !== undefined && focusedAddressIndex >= 0 && focusedAddressIndex < stop.deliveryIds.length) {
          const targetDelId = stop.deliveryIds[focusedAddressIndex];
          const del = scenario.deliveries.find((d) => d.id === targetDelId);
          if (del) {
            map.panTo([del.coordinate.lat, del.coordinate.lng], { animate: true });
            return;
          }
        }
        map.panTo([stop.anchor.position.lat, stop.anchor.position.lng], { animate: true });
        return;
      }
    }

    // 2. Se for uma entrega individual direta pelo ID
    const directDel = scenario.deliveries.find((d) => d.id === focusedStopId);
    if (directDel) {
      map.panTo([directDel.coordinate.lat, directDel.coordinate.lng], { animate: true });
    }
  }, [focusedStopId, focusedAddressIndex, activeAttempt?.stops, scenario.deliveries]);

  // Centraliza o mapa suavemente na entrega focada durante o modo de edição
  useEffect(() => {
    if (!isEditingScenario || editingDeliveryIndex === undefined || editingDeliveryIndex === null) return;
    const map = mapRef.current;
    if (!map || typeof map.panTo !== "function") return;
    const targetDelivery = scenario.deliveries[editingDeliveryIndex];
    if (targetDelivery) {
      map.panTo([targetDelivery.coordinate.lat, targetDelivery.coordinate.lng], { animate: true });
    }
  }, [isEditingScenario, editingDeliveryIndex, scenario.deliveries]);

  // Centraliza o mapa suavemente no ponto focado durante o modo de criação
  useEffect(() => {
    if (!isCreatingScenario || selectedCreationIndex === undefined || selectedCreationIndex === null || !creationPoints.length) return;
    const map = mapRef.current;
    if (!map || typeof map.panTo !== "function") return;
    const targetPoint = creationPoints[selectedCreationIndex];
    if (targetPoint) {
      map.panTo([targetPoint.lat, targetPoint.lng], { animate: true });
    }
  }, [isCreatingScenario, selectedCreationIndex, creationPoints]);

  return (
    <div className="relative w-full rounded-lg border border-border overflow-hidden bg-muted/20" style={{ height: "580px", minHeight: "580px" }}>
      <div
        ref={containerRef}
        className={`${className} ${isPickingStartCoordinate ? "cursor-crosshair" : ""}`}
        style={{ height: "100%", minHeight: "580px", width: "100%" }}
        role="region"
        aria-label="Mapa do Laboratório de Roteirização"
      />

      {/* Banner flutuante no topo quando em modo ativo de posicionamento no mapa */}
      {isPickingStartCoordinate && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-500 bg-amber-600 text-white px-4 py-2 rounded-full shadow-2xl text-xs font-semibold flex items-center gap-3 animate-pulse pointer-events-auto">
          <span>📍 Modo de Posicionamento: Clique no mapa no ponto inicial do veículo</span>
          {onCancelPickStartCoordinate && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancelPickStartCoordinate}
              className="bg-black/30 hover:bg-black/50 text-white border-white/20 h-6 px-2 py-0 text-[11px] font-bold"
            >
              Cancelar
            </Button>
          )}
        </div>
      )}

      {/* Chip informativo flutuante / seletor de rotas no topo do mapa */}
      <div className="absolute top-3 left-12 z-400 max-w-[calc(100%-140px)] sm:max-w-md select-none pointer-events-none">
        <div className="bg-background/90 hover:bg-background backdrop-blur-sm border border-border px-3 py-1.5 rounded-md shadow-md text-xs font-medium text-foreground flex items-center gap-2 pointer-events-auto truncate">
          {isCreatingScenario ? (
            <>
              <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-emerald-600 animate-pulse" />
              <div className="truncate">
                <span className="text-muted-foreground text-[11px] mr-1">Visualizando no Mapa:</span>
                <strong className="text-foreground font-semibold">Criação de Romaneio · Marcando pontos no mapa</strong>
                <span className="ml-1.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
                  · {creationPoints.length} {creationPoints.length === 1 ? "ponto marcado" : "pontos marcados"}
                </span>
              </div>
            </>
          ) : attempts.length > 0 ? (
            <div className="flex items-center gap-1.5 min-w-0 w-full" onClick={(e) => e.stopPropagation()}>
              <span
                className={cn(
                  "w-2.5 h-2.5 rounded-full shrink-0",
                  activeAttempt
                    ? isReferenceAttempt(activeAttempt)
                      ? "bg-purple-600"
                      : activeAttempt.executionMode === "grouped" || (activeAttempt.stops && activeAttempt.stops.length > 0)
                        ? "bg-emerald-600"
                        : "bg-blue-600"
                    : "bg-muted-foreground"
                )}
              />
              <label htmlFor="map-route-selector" className="text-muted-foreground text-[11px] shrink-0 font-medium cursor-pointer">
                Visualizando no Mapa:
              </label>
              <select
                id="map-route-selector"
                aria-label="Selecionar rota no mapa"
                value={selectedAttemptId ?? activeAttempt?.attemptId ?? ""}
                onChange={(e) => {
                  e.stopPropagation();
                  onSelectAttempt?.(e.target.value);
                }}
                className="bg-transparent font-semibold text-foreground text-xs focus:ring-1 focus:ring-primary focus:outline-hidden cursor-pointer max-w-[200px] sm:max-w-[260px] truncate border-0 p-0 pr-4"
              >
                {attempts.map((att) => {
                  const isRef = isReferenceAttempt(att);
                  const versionLabel = att.recipeVersion ? (att.recipeVersion.toLowerCase().startsWith("v") ? att.recipeVersion : `v${att.recipeVersion}`) : "";
                  const stopInfo = att.stops && att.stops.length > 0 ? ` · ${att.stops.length} paradas` : "";
                  const label = isRef ? `${att.referenceProvenance.routeName} · referência humana` : `${att.recipeName} (${versionLabel})${stopInfo}`;
                  return (
                    <option key={att.attemptId} value={att.attemptId} className="bg-popover text-popover-foreground">
                      {label}
                    </option>
                  );
                })}
                <option value="" className="bg-popover text-popover-foreground">
                  Nenhum roteiro · endereços livres
                </option>
              </select>
              {activeAttempt && (
                <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                  {isReferenceAttempt(activeAttempt)
                    ? `· avaliação ${activeAttempt.referenceProvenance.evaluationSource === "network" ? "viária" : "geodésica"}`
                    : activeAttempt.metrics?.totalModeledTimeSeconds
                      ? `· ${Math.round(activeAttempt.metrics.totalModeledTimeSeconds / 60)}min`
                      : ""}
                </span>
              )}
            </div>
          ) : (
            <>
              <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-blue-600" />
              <div className="truncate">
                <span className="text-muted-foreground text-[11px] mr-1">Visualizando no Mapa:</span>
                <strong className="text-foreground font-semibold">{scenario.deliveries.length > 0 ? "Endereços livres · sem roteiro" : "Nenhum endereço · bancada vazia"}</strong>
              </div>
            </>
          )}
        </div>
      </div>

      {graphStatusText && <p className="absolute top-14 left-12 z-400 bg-background/90 px-2 py-1 rounded text-xs">{graphStatusText}</p>}

      {/* Dica discreta de interação */}
      <div aria-label="Tipos de endereço" className="absolute bottom-2 left-2 z-300 bg-background/90 text-[10px] px-2 py-1 rounded border border-border flex gap-2">
        {Object.entries(ROTEIRO_TYPE_COLORS).map(([category, color]) => (
          <span key={category} data-category={category} data-color={color.bottom} className="inline-flex items-center gap-1">
            <i className="h-2 w-2 rounded-full" style={{ backgroundColor: color.bottom }} />
            {category === "commercial" ? "Comercial" : category === "residential" ? "Residencial" : "Indefinido"}
          </span>
        ))}
      </div>
      <div className="absolute bottom-2 right-2 z-300 bg-background/80 backdrop-blur-sm text-[10px] text-muted-foreground px-2 py-0.5 rounded border border-border pointer-events-none select-none">
        Clique no mapa define ponto de partida · Duplo-clique em parada desagrupa circuito a pé · Duplo-clique no mapa enquadra tudo
      </div>

      {attempts.length > 0 && (
        <div className="absolute top-3 right-3 z-400 flex flex-col items-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsLegendOpen(!isLegendOpen)}
            className="flex items-center gap-1.5 bg-background/95 hover:bg-background backdrop-blur-sm border-border px-2.5 h-8 text-xs font-medium text-foreground shadow-md"
            title="Alternar exibição da legenda de rotas"
            aria-expanded={isLegendOpen}
          >
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Rotas ({attempts.length})</span>
            {selectedAttemptId && <span className="w-2 h-2 rounded-full bg-primary" />}
          </Button>

          {isLegendOpen && (
            <div className="mt-1.5 bg-background/95 backdrop-blur-sm border border-border p-2.5 rounded-md shadow-lg text-[11px] space-y-2 w-72 animate-in fade-in">
              <div className="flex items-center justify-between border-b border-border pb-1">
                <span className="font-semibold text-foreground">Legenda do Laboratório:</span>
                <div className="flex items-center gap-2">
                  {selectedAttemptId && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => onSelectAttempt?.("")} className="text-[10px] text-primary hover:underline font-medium h-5 px-1.5">
                      Ver Todas
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsLegendOpen(false)}
                    className="text-muted-foreground hover:text-foreground h-5 w-5 p-0.5 rounded"
                    title="Fechar legenda"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {/* Lista de Receitas Executadas */}
              <div className="space-y-1 max-h-44 overflow-y-auto">
                {attempts.map((att, i) => {
                  const isSelected = selectedAttemptId === att.attemptId;
                  const isWinningOrPrimary = isSelected || (!selectedAttemptId && i === 0);
                  return (
                    <div
                      key={att.attemptId}
                      onClick={() => onSelectAttempt?.(isSelected ? "" : att.attemptId)}
                      title={`Clique para ${isSelected ? "ver todas as rotas" : "focar apenas esta receita"}`}
                      className={`flex items-center justify-between gap-1.5 cursor-pointer rounded px-1.5 py-1 transition-colors ${isSelected ? "bg-primary/20 font-bold text-foreground" : "hover:bg-muted text-muted-foreground"}`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span className={`w-3 h-1.5 rounded shrink-0 ${isWinningOrPrimary ? "bg-blue-600" : "bg-slate-400"}`} />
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
                  <Button
                    type="button"
                    variant={effectivePinMode === "route" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => handleTogglePinMode("route")}
                    className={`h-6 px-1.5 text-[10px] font-medium text-center ${
                      effectivePinMode === "route" ? "bg-background text-foreground shadow-xs font-semibold" : "text-muted-foreground hover:text-foreground"
                    }`}
                    title="Exibe o número da parada na sequência do algoritmo ativo (1, 2, 3...)"
                  >
                    Ordem da Rota
                  </Button>
                  <Button
                    type="button"
                    variant={effectivePinMode === "original" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => handleTogglePinMode("original")}
                    className={`h-6 px-1.5 text-[10px] font-medium text-center ${
                      effectivePinMode === "original" ? "bg-background text-foreground shadow-xs font-semibold" : "text-muted-foreground hover:text-foreground"
                    }`}
                    title="Exibe a numeração original de importação"
                  >
                    Original Bruta
                  </Button>
                </div>
              </div>

              {/* Legenda explicativa das camadas de decisão */}
              <div className="border-t border-border pt-2 space-y-1.5">
                <span className="font-semibold text-foreground block text-[10px]">Cores Funcionais no Mapa:</span>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-blue-600 rounded shrink-0" />
                  <span>Trajeto Veicular Principal (Azul)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-emerald-500 rounded shrink-0" />
                  <span>Perna Ativa do Passo (Verde)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-orange-500 rounded shrink-0" />
                  <span>Circuito a Pé da Parada (Laranja)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-sky-500 rounded shrink-0" />
                  <span>Linha Reta Aérea (Referência)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-purple-600 rounded shrink-0" />
                  <span>Descartado na Malha Viária</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-1 bg-amber-500 rounded shrink-0" />
                  <span>Descartado em Linha Reta</span>
                </div>
              </div>

              {/* Legenda explicativa dos círculos */}
              <div className="border-t border-border pt-2 space-y-1.5">
                <span className="font-semibold text-foreground block text-[10px]">Marcadores no Mapa:</span>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-blue-600 border border-white flex items-center justify-center text-[8px] text-white font-bold shrink-0">📦</span>
                  <span>Parada Agrupada (duplo-clique expande)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-orange-500 border border-white flex items-center justify-center text-[8px] text-white font-bold shrink-0">1</span>
                  <span>Entrega membro a pé da parada</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-emerald-500 border border-white flex items-center justify-center text-[10px] text-white shrink-0">🚗</span>
                  <span>Ponto de Partida Livre (Veículo)</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-emerald-500 border border-white flex items-center justify-center text-[9px] text-white font-bold shrink-0">1</span>
                  <span>{effectivePinMode === "route" ? "1ª parada da rota ativa" : "Ponto inicial original"}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="w-4 h-4 rounded-full bg-red-500 border border-white flex items-center justify-center text-[9px] text-white font-bold shrink-0">F</span>
                  <span>{effectivePinMode === "route" ? "Última parada da rota ativa" : "Ponto final original"}</span>
                </div>
              </div>

              {/* Configuração de Extremos Ativa */}
              <div className="border-t border-border pt-2 space-y-1">
                <span className="font-semibold text-foreground block text-[10px]">Configuração da Rota:</span>
                <div className="text-[10px] text-muted-foreground">
                  Circuito: <strong className="text-foreground">{endpoints?.end.kind === "returnToOrigin" ? "🔄 Circular (Retorno à Origem)" : "🚪 Rota Aberta (Termina na última entrega)"}</strong>
                </div>
                {endpoints?.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate && (
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                    🚗 Partida livre ativa ({endpoints.start.externalCoordinate.lat.toFixed(4)}, {endpoints.start.externalCoordinate.lng.toFixed(4)})
                  </div>
                )}
                {endpoints?.start.kind === "fixedDelivery" && endpoints.start.deliveryId && (
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">🚩 Ponto inicial fixado em entrega específica</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
