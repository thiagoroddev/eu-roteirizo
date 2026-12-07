/**
 * components/map/GestureRouteOverlay.tsx - Interactive 60fps canvas overlay for gesture routing.
 *
 * Part of TASK-RF-116 (Gesture Routing Prototype).
 * Supports:
 * - Lasso grouping (free hand drawing to cluster delivery points)
 * - Graph-constrained rail cursor with physical collision resistance on wrong-way, curb, and turns
 * - Magnetic capture and anchor projection along the street
 * - Immediate neutral grouping and explicit application of the traced rail
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import L from "leaflet";
import { createPortal } from "react-dom";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import type { DeliveryPoint, RouteStop, LatLng, GestureRailSegment } from "../../types/routing";
import type { RoadGraph } from "../../utils/routing/graph";
import { type LassoGroup, type ScreenPoint, simplifyLassoPolygon, isLassoClosed, isPointInPolygon } from "../../utils/routing/gestureLasso";
import { type RailCursorState, type RailSegment, createRailGraphIndex, initRailCursor, stepRailCursor, evaluateIntersectionCandidates } from "../../utils/routing/gestureRail";
import { type CapturedGroup, type CaptureRailOptions, captureGroupsAlongRail, foldAddressCaptures } from "../../utils/routing/gestureCapture";
import { nearestEdge } from "../../utils/routing/match";
import { addressFront } from "../../utils/routing/vehicleStop";
import { UI_LABELS } from "../../constants/uiLabels";
import { assignedPointIds, indexPointsById } from "../../utils/routing/selectors";
import { Car, Hand, Lasso, SquareDashedMousePointer, Undo2, RotateCcw, X, AlertTriangle, MapPin } from "lucide-react";

export type GestureSubMode = "pan" | "lasso" | "rail" | "pick";

export interface GestureRouteOverlayProps {
  map: L.Map;
  roadGraph: RoadGraph;
  points: DeliveryPoint[];
  stops: RouteStop[];
  initialRailPath?: GestureRailSegment[];
  onApplyStops: (capturedGroups: CapturedGroup[], neutralGroups?: LassoGroup[], railPath?: GestureRailSegment[], releasedStopIds?: string[], releasedPointIds?: string[]) => void;
  /** Short tap on the car, or the menu button. The position is where the car already sits. */
  onParkHere?: (position: LatLng) => void;
  parkDisabled?: boolean;
  /** Park draft is open: one black car, and the trace does not move until save or cancel. */
  traceLocked?: boolean;
  /** Any stop edit is open. The lasso slot selects addresses for it instead of creating a group. */
  draftOpen?: boolean;
  onCreateGroup: (group: LassoGroup) => void;
  /** Edit mode: free addresses inside the loop join the open stop. Does not create a group. */
  onPickAddresses?: (pointIds: string[]) => void;
  /** Addresses already in the stop being edited. A second loop must not remove them. */
  draftPointIds?: string[];
  onRemoveGroups: (groupIds: string[]) => void;
  onClose: () => void;
  subMode?: GestureSubMode;
  onSubModeChange?: (mode: GestureSubMode) => void;
  startPoint?: LatLng | null;
  onSetStartPoint?: (coord: LatLng) => void;
}

function buildLassoGroups(stops: RouteStop[]): LassoGroup[] {
  return stops
    .filter((stop) => stop.pendingSequence)
    .map((stop) => ({
      id: stop.id.startsWith("stop_") ? stop.id.slice(5) : stop.id,
      pointIds: stop.pointIds,
      polygon: stop.polygon ?? [],
      center: stop.vehicleStop,
      colorIndex: stop.colorIndex,
      vehicleStop: stop.vehicleStop,
    }));
}

export const GestureRouteOverlay: React.FC<GestureRouteOverlayProps> = ({
  map,
  roadGraph,
  points,
  stops,
  initialRailPath,
  onApplyStops,
  onCreateGroup,
  onPickAddresses,
  draftPointIds = [],
  onRemoveGroups,
  onClose,
  subMode: subModeProp,
  onSubModeChange,
  startPoint,
  onSetStartPoint,
  onParkHere,
  parkDisabled = false,
  traceLocked = false,
  draftOpen = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [internalSubMode, setInternalSubMode] = useState<GestureSubMode>(subModeProp ?? "lasso");
  const subMode = subModeProp ?? internalSubMode;
  const selecting = draftOpen || traceLocked;
  const areaGesture = subMode === "lasso" || subMode === "pick";
  const canvasLive = subMode === "pick" || (!traceLocked && subMode !== "pan");

  const handleSubModeChange = useCallback(
    (newMode: GestureSubMode) => {
      setInternalSubMode(newMode);
      onSubModeChange?.(newMode);
    },
    [onSubModeChange]
  );

  const railGraphIndex = useMemo(() => createRailGraphIndex(roadGraph), [roadGraph]);
  const pointsById = useMemo(() => indexPointsById(points), [points]);

  const lassoGroups = useMemo(() => buildLassoGroups(stops), [stops]);
  const [railState, setRailState] = useState<RailCursorState | null>(() => {
    if (!initialRailPath || initialRailPath.length === 0) return null;
    const lastEdge = initialRailPath[initialRailPath.length - 1]!;
    const lastCoord = roadGraph.coords.get(lastEdge.to);
    const committedPath: RailSegment[] = initialRailPath.map((s) => ({
      from: s.from,
      to: s.to,
      wayName: s.wayName ?? "",
      distanceMeters: s.distanceMeters ?? 0,
    }));
    return {
      committedPath,
      activeEdge: lastCoord
        ? {
            from: lastEdge.from,
            to: lastEdge.to,
            t: 1,
            point: lastCoord,
            wayName: lastEdge.wayName ?? "",
          }
        : null,
      status: "IDLE",
      blockedAttemptVector: null,
    };
  });
  const railStateRef = useRef<RailCursorState | null>(railState);
  useEffect(() => {
    railStateRef.current = railState;
  }, [railState]);
  const ownedIdsRef = useRef<string[]>([]);
  const publishedKeyRef = useRef("");
  const publishedAddressIdsRef = useRef<Set<string>>(new Set());
  const pointsByIdRef = useRef(pointsById);
  pointsByIdRef.current = pointsById;
  const onApplyStopsRef = useRef(onApplyStops);
  const captureSuspendedRef = useRef(parkDisabled);
  const carRef = useRef<HTMLButtonElement>(null);
  onApplyStopsRef.current = onApplyStops;
  captureSuspendedRef.current = parkDisabled;

  const [capturedGroups, setCapturedGroups] = useState<CapturedGroup[]>([]);
  const capturedRef = useRef<CapturedGroup[]>(capturedGroups);
  const [blockingBanner, setBlockingBanner] = useState<string | null>(null);

  const confirmedStops = useMemo(() => stops.filter((s) => !s.pendingSequence && s.order > 0), [stops]);
  const hasConfirmedStops = confirmedStops.length > 0;

  const instructionRailText = useMemo(() => {
    if (!hasConfirmedStops) {
      if (!startPoint) {
        return UI_LABELS.GESTURE_ROUTING.INSTRUCTION_SET_START;
      }
      if (!railState) {
        return UI_LABELS.GESTURE_ROUTING.INSTRUCTION_START_TAP;
      }
    }
    return UI_LABELS.GESTURE_ROUTING.INSTRUCTION_RAIL;
  }, [hasConfirmedStops, startPoint, railState]);

  const activePointersRef = useRef<Map<number, ScreenPoint>>(new Map());
  const activeLassoStrokeRef = useRef<ScreenPoint[]>([]);
  const groupSequenceRef = useRef(0);
  const lastPointerLatLngRef = useRef<LatLng | null>(null);
  const lastVibrateTimeRef = useRef<number>(0);

  const navigationRef = useRef(false);
  const autoPanningRef = useRef(false);
  const pendingStartRef = useRef<LatLng | null>(null);
  const gestureCheckpointRef = useRef<{ rail: RailCursorState | null; captures: CapturedGroup[] } | null>(null);

  const suspendDrawing = useCallback(() => {
    navigationRef.current = activePointersRef.current.size > 0;
    activeLassoStrokeRef.current = [];
    lastPointerLatLngRef.current = null;
    pendingStartRef.current = null;
    const checkpoint = gestureCheckpointRef.current;
    if (checkpoint) {
      railStateRef.current = checkpoint.rail;
      setRailState(checkpoint.rail);
      capturedRef.current = checkpoint.captures;
      setCapturedGroups(checkpoint.captures);
      publishRail(checkpoint.captures, checkpoint.rail, true);
      gestureCheckpointRef.current = null;
    }
  }, []);

  useEffect(() => {
    suspendDrawing();
    const canvas = canvasRef.current;
    const activePointers = activePointersRef.current;
    return () => {
      for (const id of activePointers.keys()) {
        if (canvas?.hasPointerCapture?.(id)) canvas.releasePointerCapture(id);
      }
      activePointers.clear();
      activeLassoStrokeRef.current = [];
      pendingStartRef.current = null;
    };
  }, [subMode, suspendDrawing]);

  // Points that have not been assigned to confirmed stops or lasso groups
  const assignedToLasso = useMemo(() => {
    const ids = new Set<string>();
    for (const g of lassoGroups) {
      for (const id of g.pointIds) ids.add(id);
    }
    return ids;
  }, [lassoGroups]);

  const assignedInSequencedStops = useMemo(() => assignedPointIds(stops.filter((s) => !s.pendingSequence && s.order > 0)), [stops]);

  const freePoints = useMemo(() => {
    return points.filter((p) => !assignedInSequencedStops.has(p.id) && !assignedToLasso.has(p.id));
  }, [points, assignedInSequencedStops, assignedToLasso]);

  const remainingCount = freePoints.length;

  const virtualAnchors = useMemo(() => {
    const anchors = new Map<string, LatLng>();
    for (const p of points) {
      anchors.set(p.id, addressFront(roadGraph, p));
    }
    return anchors;
  }, [points, roadGraph]);

  const existingMaxOrder = useMemo(() => {
    const owned = new Set(capturedGroups.map((capture) => (capture.groupId.startsWith("stop_") ? capture.groupId : `stop_${capture.groupId}`)));
    const sequenced = stops.filter((stop) => !stop.pendingSequence && stop.order > 0 && !owned.has(stop.id));
    return sequenced.length > 0 ? Math.max(...sequenced.map((stop) => stop.order)) : 0;
  }, [stops, capturedGroups]);

  const captureOptions = useMemo<CaptureRailOptions>(
    () => ({
      freePoints,
      virtualAnchors,
      orderOffset: existingMaxOrder,
    }),
    [freePoints, virtualAnchors, existingMaxOrder]
  );

  const publishRail = (captures: CapturedGroup[], rail: RailCursorState | null, forcePath: boolean) => {
    if (captureSuspendedRef.current) return;
    const folded = foldAddressCaptures(captures, pointsByIdRef.current);
    const ids = folded.map((capture) => (capture.groupId.startsWith("stop_") ? capture.groupId : `stop_${capture.groupId}`));
    const key = folded.map((capture, index) => `${ids[index]}:${capture.pointIds.join("+")}`).join(",");
    const nextAddressIds = new Set<string>();
    for (const capture of captures) for (const id of capture.pointIds) nextAddressIds.add(id);
    const releasedPoints: string[] = [];
    for (const id of publishedAddressIdsRef.current) if (!nextAddressIds.has(id)) releasedPoints.push(id);
    publishedAddressIdsRef.current = nextAddressIds;
    if (!forcePath && releasedPoints.length === 0 && key === publishedKeyRef.current) return;
    const released = ownedIdsRef.current.filter((id) => !ids.includes(id));
    ownedIdsRef.current = ids;
    publishedKeyRef.current = key;
    onApplyStopsRef.current(folded, undefined, rail?.committedPath, released, releasedPoints);
  };

  const rememberCaptures = (captures: CapturedGroup[], rail: RailCursorState | null) => {
    capturedRef.current = captures;
    setCapturedGroups(captures);
    publishRail(captures, rail, false);
  };

  // Converts LatLng to canvas pixel coordinates
  const latLngToScreen = useCallback(
    (coord: LatLng): ScreenPoint => {
      try {
        const pt = map.latLngToContainerPoint(coord);
        return { x: pt.x, y: pt.y };
      } catch {
        return { x: 0, y: 0 };
      }
    },
    [map]
  );

  // Converts canvas pixel coordinates to LatLng
  const screenToLatLng = useCallback(
    (pt: ScreenPoint): LatLng => {
      try {
        const ll = map.containerPointToLatLng(L.point(pt.x, pt.y));
        return { lat: ll.lat, lng: ll.lng };
      } catch {
        return { lat: 0, lng: 0 };
      }
    },
    [map]
  );

  // Trigger haptic feedback when blocked
  const triggerHaptic = useCallback(() => {
    const now = Date.now();
    if (now - lastVibrateTimeRef.current > 400) {
      lastVibrateTimeRef.current = now;
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate([15, 35, 20]);
      }
    }
  }, []);

  // Update blocking banner text based on rail status
  useEffect(() => {
    if (!railState) {
      setBlockingBanner(null);
      return;
    }
    switch (railState.status) {
      case "BLOCKED_WRONG_WAY":
        setBlockingBanner(UI_LABELS.GESTURE_ROUTING.BLOCKED_WRONG_WAY);
        triggerHaptic();
        break;
      case "BLOCKED_TURN":
        setBlockingBanner(UI_LABELS.GESTURE_ROUTING.BLOCKED_TURN);
        triggerHaptic();
        break;
      case "BLOCKED_NO_MOTOR_VEHICLE":
        setBlockingBanner(UI_LABELS.GESTURE_ROUTING.BLOCKED_NO_MOTOR_VEHICLE);
        triggerHaptic();
        break;
      case "BLOCKED_CURB":
        setBlockingBanner(UI_LABELS.GESTURE_ROUTING.BLOCKED_CURB);
        triggerHaptic();
        break;
      default:
        setBlockingBanner(null);
    }
  }, [railState, triggerHaptic]);

  // Zoom is native Leaflet; drawing only owns the single-pointer drag.
  useEffect(() => {
    const handlers = [map.dragging, map.touchZoom, map.scrollWheelZoom, map.doubleClickZoom];
    const original = handlers.map((handler) => handler.enabled());
    map.touchZoom.enable();
    map.scrollWheelZoom.enable();
    if (subMode !== "pan") map.doubleClickZoom.disable();
    if (subMode === "pan") map.dragging.enable();
    else map.dragging.disable();
    return () => {
      handlers.forEach((handler, index) => {
        if (original[index]) handler.enable();
        else handler.disable();
      });
    };
  }, [map, subMode]);

  useEffect(() => {
    const onViewportStart = () => {
      if (!autoPanningRef.current) suspendDrawing();
    };
    const container = map.getContainer();
    map.on("zoomstart movestart", onViewportStart);
    container.addEventListener("wheel", onViewportStart, { capture: true, passive: true });
    return () => {
      map.off("zoomstart movestart", onViewportStart);
      container.removeEventListener("wheel", onViewportStart, true);
    };
  }, [map, suspendDrawing]);

  // Listen on the map itself so right-drag also works with the transparent Pan canvas.
  useEffect(() => {
    const container = map.getContainer();
    let drag: { id: number; x: number; y: number } | null = null;
    const onControl = (target: EventTarget | null) => target instanceof Element && !!target.closest(".leaflet-control");
    const release = () => {
      if (!drag) return;
      const id = drag.id;
      drag = null;
      if (container.hasPointerCapture?.(id)) container.releasePointerCapture(id);
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 2 || onControl(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      suspendDrawing();
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      container.setPointerCapture?.(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      event.preventDefault();
      event.stopPropagation();
      const delta: [number, number] = [drag.x - event.clientX, drag.y - event.clientY];
      drag.x = event.clientX;
      drag.y = event.clientY;
      map.panBy(delta, { animate: false });
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId !== drag?.id) return;
      event.stopPropagation();
      release();
    };
    const contextMenu = (event: MouseEvent) => {
      if (!onControl(event.target)) event.preventDefault();
    };
    container.addEventListener("pointerdown", down, true);
    container.addEventListener("pointermove", move, true);
    container.addEventListener("pointerup", end, true);
    container.addEventListener("pointercancel", end, true);
    container.addEventListener("lostpointercapture", end, true);
    container.addEventListener("contextmenu", contextMenu);
    window.addEventListener("blur", release);
    return () => {
      release();
      container.removeEventListener("pointerdown", down, true);
      container.removeEventListener("pointermove", move, true);
      container.removeEventListener("pointerup", end, true);
      container.removeEventListener("pointercancel", end, true);
      container.removeEventListener("lostpointercapture", end, true);
      container.removeEventListener("contextmenu", contextMenu);
      window.removeEventListener("blur", release);
    };
  }, [map, suspendDrawing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || subMode === "pan") return;
    const stopMapClick = (event: MouseEvent) => event.stopPropagation();
    canvas.addEventListener("click", stopMapClick);
    canvas.addEventListener("dblclick", stopMapClick);
    return () => {
      canvas.removeEventListener("click", stopMapClick);
      canvas.removeEventListener("dblclick", stopMapClick);
    };
  }, [subMode]);

  // Auto-initialize rail cursor from last confirmed stop checkpoint if available
  useEffect(() => {
    if (subMode === "rail" && !railState) {
      const lastStop = hasConfirmedStops ? confirmedStops[confirmedStops.length - 1]! : null;
      if (lastStop) {
        const init = initRailCursor(lastStop.vehicleStop, roadGraph, { startAnchor: lastStop.vehicleStop });
        if (init.activeEdge) {
          setRailState(init);
          railStateRef.current = init;
        }
      }
    }
  }, [subMode, railState, hasConfirmedStops, confirmedStops, roadGraph]);

  // Pointer event handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.button !== undefined) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt: ScreenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };

    if (activePointersRef.current.size === 0) navigationRef.current = false;
    activePointersRef.current.set(e.pointerId, pt);
    if (activePointersRef.current.size > 1) {
      suspendDrawing();
      return;
    }
    if (navigationRef.current) return;
    gestureCheckpointRef.current = { rail: railStateRef.current, captures: capturedGroups };

    if (activePointersRef.current.size === 1) {
      if (typeof e.currentTarget.setPointerCapture === "function") {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer capture fails in test/headless environments
        }
      }

      if (areaGesture) {
        activeLassoStrokeRef.current = [pt];
      } else if (subMode === "rail") {
        const latLng = screenToLatLng(pt);
        lastPointerLatLngRef.current = latLng;

        // 1. Sem ponto de partida definido e sem paradas prévias: primeiro toque define o ponto de partida
        if (!startPoint && !hasConfirmedStops) {
          // A touch may still become a pinch. Commit the start only on a clean release.
          pendingStartRef.current = latLng;
          return;
        }

        // 2. Com ponto de partida e sem paradas prévias: exige toque sobre o ponto de partida (carro azul)
        if (!hasConfirmedStops && !railState) {
          if (startPoint) {
            const startScreen = latLngToScreen(startPoint);
            const distPx = Math.hypot(pt.x - startScreen.x, pt.y - startScreen.y);
            const START_HIT_RADIUS_PX = 40;

            if (distPx <= START_HIT_RADIUS_PX) {
              const init = initRailCursor(startPoint, roadGraph, { startAnchor: startPoint });
              setRailState(init);
              railStateRef.current = init;
            } else {
              triggerHaptic();
            }
          }
          return;
        }

        // 3. Trilho ativo ou continuidade de paradas já confirmadas
        if (!railState) {
          const init = initRailCursor(latLng, roadGraph);
          setRailState(init);
          railStateRef.current = init;
        } else {
          const next = stepRailCursor(railState, latLng, roadGraph, railGraphIndex);
          setRailState(next);
          railStateRef.current = next;
          const newCaptures = captureGroupsAlongRail(lassoGroups, next, roadGraph, pointsById, capturedRef.current, captureOptions);
          rememberCaptures(newCaptures, next);
        }
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activePointersRef.current.has(e.pointerId) || navigationRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt: ScreenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };

    activePointersRef.current.set(e.pointerId, pt);

    if (activePointersRef.current.size === 1) {
      if (areaGesture) {
        if (activeLassoStrokeRef.current.length > 0) activeLassoStrokeRef.current.push(pt);
      } else if (subMode === "rail") {
        const currentRailState = railStateRef.current ?? railState;
        if (currentRailState) {
          const latLng = screenToLatLng(pt);
          lastPointerLatLngRef.current = latLng;
          const next = stepRailCursor(currentRailState, latLng, roadGraph, railGraphIndex);
          setRailState(next);
          railStateRef.current = next;

          const newCaptures = captureGroupsAlongRail(lassoGroups, next, roadGraph, pointsById, capturedRef.current, captureOptions);
          rememberCaptures(newCaptures, next);
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activePointersRef.current.delete(e.pointerId)) return;
    lastPointerLatLngRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (navigationRef.current) {
      if (activePointersRef.current.size === 0) {
        navigationRef.current = false;
        if (subMode === "rail") publishRail(capturedRef.current, railStateRef.current, true);
      }
      return;
    }
    if (pendingStartRef.current) {
      onSetStartPoint?.(pendingStartRef.current);
      pendingStartRef.current = null;
    }
    gestureCheckpointRef.current = null;

    if (areaGesture && activeLassoStrokeRef.current.length >= 3) {
      const stroke = activeLassoStrokeRef.current;
      const simplified = simplifyLassoPolygon(stroke);

      // Check if lasso is closed or can be closed
      const closed = isLassoClosed(stroke) || simplified.length >= 4;

      if (closed && simplified.length >= 3) {
        const polygonLatLng = simplified.map(screenToLatLng);

        // Find unassigned delivery points strictly enclosed in this polygon
        const enclosedIds: string[] = [];
        let sumLat = 0;
        let sumLng = 0;

        for (const p of freePoints) {
          if (isPointInPolygon(p, polygonLatLng)) {
            enclosedIds.push(p.id);
            sumLat += p.lat;
            sumLng += p.lng;
          }
        }

        if (subMode === "pick" || (draftOpen && subMode === "lasso")) {
          const already = new Set(draftPointIds);
          const picked = new Set<string>();
          for (const p of points) {
            if (already.has(p.id) || assignedInSequencedStops.has(p.id)) continue;
            if (isPointInPolygon(p, polygonLatLng)) picked.add(p.id);
          }
          for (const stop of stops) {
            if (stop.pendingSequence === true || stop.order === 0) {
              if (!isPointInPolygon(stop.vehicleStop, polygonLatLng)) continue;
              for (const id of stop.pointIds) {
                if (!already.has(id) && !assignedInSequencedStops.has(id)) picked.add(id);
              }
            }
          }
          if (picked.size > 0) onPickAddresses?.([...picked]);
        } else if (enclosedIds.length > 0) {
          const center = {
            lat: sumLat / enclosedIds.length,
            lng: sumLng / enclosedIds.length,
          };
          const match = nearestEdge(roadGraph, center);
          const vehicleStop = match ? match.point : center;

          const newGroup: LassoGroup = {
            id: `g_${Date.now().toString(36)}_${++groupSequenceRef.current}`,
            pointIds: enclosedIds,
            polygon: polygonLatLng,
            center,
            vehicleStop,
          };

          onCreateGroup(newGroup);
        }
      }
    }
    activeLassoStrokeRef.current = [];
    if (subMode === "rail") publishRail(capturedRef.current, railStateRef.current, true);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    suspendDrawing();
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size === 0) navigationRef.current = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // Undo action
  const handleUndo = () => {
    if (subMode === "lasso" && lassoGroups.length > 0) {
      const removed = lassoGroups[lassoGroups.length - 1]!;
      onRemoveGroups([removed.id]);
      setCapturedGroups((previous) => previous.filter((capture) => capture.groupId !== removed.id));
    } else if (railStateRef.current) {
      setRailState(null);
      railStateRef.current = null;
      capturedRef.current = [];
      setCapturedGroups([]);
      publishRail([], null, true);
    }
  };

  // Clear action
  const handleClear = () => {
    if (subMode === "lasso") {
      onRemoveGroups(lassoGroups.map((group) => group.id));
      const removed = new Set(lassoGroups.map((group) => group.id));
      setCapturedGroups((previous) => previous.filter((capture) => !removed.has(capture.groupId)));
      return;
    }
    setRailState(null);
    railStateRef.current = null;
    capturedRef.current = [];
    setCapturedGroups([]);
    publishRail([], null, true);
  };

  // 60fps canvas render loop
  useEffect(() => {
    let animId: number;
    let frameCount = 0;

    const renderCanvas = () => {
      frameCount++;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const size = map.getSize?.() ?? { x: window.innerWidth, y: window.innerHeight };
      if (canvas.width !== size.x || canvas.height !== size.y) {
        canvas.width = size.x;
        canvas.height = size.y;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const head = railState?.activeEdge?.point ?? (hasConfirmedStops ? confirmedStops[confirmedStops.length - 1]!.vehicleStop : (startPoint ?? null));
      if (carRef.current) {
        if (!head) {
          carRef.current.style.display = "none";
        } else {
          const headScreen = latLngToScreen(head);
          carRef.current.style.display = "flex";
          carRef.current.style.transform = `translate(${headScreen.x}px, ${headScreen.y}px) translate(-50%, -50%)`;
        }
      }

      // Auto-pan viewport if pointer is actively dragging near screen boundaries
      if (activePointersRef.current.size === 1 && !navigationRef.current && !pendingStartRef.current) {
        const pt = Array.from(activePointersRef.current.values())[0]!;
        const EDGE_MARGIN = 85;
        const MAX_SPEED = 14;

        let panX = 0;
        let panY = 0;

        if (pt.x < EDGE_MARGIN) {
          const ratio = (EDGE_MARGIN - pt.x) / EDGE_MARGIN;
          panX = -Math.round(Math.max(2, MAX_SPEED * ratio));
        } else if (pt.x > canvas.width - EDGE_MARGIN) {
          const ratio = (pt.x - (canvas.width - EDGE_MARGIN)) / EDGE_MARGIN;
          panX = Math.round(Math.max(2, MAX_SPEED * ratio));
        }

        if (pt.y < EDGE_MARGIN) {
          const ratio = (EDGE_MARGIN - pt.y) / EDGE_MARGIN;
          panY = -Math.round(Math.max(2, MAX_SPEED * ratio));
        } else if (pt.y > canvas.height - EDGE_MARGIN) {
          const ratio = (pt.y - (canvas.height - EDGE_MARGIN)) / EDGE_MARGIN;
          panY = Math.round(Math.max(2, MAX_SPEED * ratio));
        }

        if (panX !== 0 || panY !== 0) {
          autoPanningRef.current = true;
          try {
            map.panBy?.([panX, panY], { animate: false });
          } finally {
            autoPanningRef.current = false;
          }
          activeLassoStrokeRef.current = activeLassoStrokeRef.current.map((point) => ({ x: point.x - panX, y: point.y - panY }));

          // Refresh coordinates and advance cursor while panning
          if (subMode === "rail" && railState) {
            const currentLatLng = screenToLatLng(pt);
            lastPointerLatLngRef.current = currentLatLng;
            const next = stepRailCursor(railState, currentLatLng, roadGraph, railGraphIndex);
            setRailState(next);
            railStateRef.current = next;
            const newCaptures = captureGroupsAlongRail(lassoGroups, next, roadGraph, pointsById, capturedRef.current, captureOptions);
            rememberCaptures(newCaptures, next);
          } else if (areaGesture) {
            if (activeLassoStrokeRef.current.length > 0) activeLassoStrokeRef.current.push(pt);
          }
        }
      }

      // 1b. Desenha âncoras fictícias na via para endereços avulsos livres no modo trilho
      if (subMode === "rail") {
        const capturedPids = new Set(capturedGroups.flatMap((c) => c.pointIds));
        for (const freePt of freePoints) {
          if (capturedPids.has(freePt.id)) continue;
          const vAnchor = virtualAnchors.get(freePt.id);
          if (!vAnchor) continue;
          const ptScreen = latLngToScreen(freePt);
          const anchorScreen = latLngToScreen(vAnchor);

          // Linha guia tracejada sutil do pino para sua âncora fictícia na via
          ctx.beginPath();
          ctx.moveTo(ptScreen.x, ptScreen.y);
          ctx.lineTo(anchorScreen.x, anchorScreen.y);
          ctx.strokeStyle = "rgba(16, 185, 129, 0.4)";
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Ponto discreto da âncora fictícia no leito da via
          ctx.fillStyle = "#10B981";
          ctx.beginPath();
          ctx.arc(anchorScreen.x, anchorScreen.y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // 2. Draw active lasso stroke in progress
      if (areaGesture && activeLassoStrokeRef.current.length >= 2) {
        ctx.beginPath();
        const s0 = activeLassoStrokeRef.current[0]!;
        ctx.moveTo(s0.x, s0.y);
        for (let i = 1; i < activeLassoStrokeRef.current.length; i++) {
          const si = activeLassoStrokeRef.current[i]!;
          ctx.lineTo(si.x, si.y);
        }
        ctx.strokeStyle = "#10B981"; // Emerald
        ctx.lineWidth = 3;
        ctx.setLineDash([2, 2]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 2.1. Target halo on start point (carro azul) when rail hasn't started and there are no confirmed stops
      if (subMode === "rail" && startPoint && !railState && !hasConfirmedStops) {
        const startScreen = latLngToScreen(startPoint);
        const pulse = (Math.sin(frameCount * 0.08) + 1) * 0.5;
        const haloRadius = 24 + pulse * 10;

        ctx.save();
        // Outer pulsing ring
        ctx.beginPath();
        ctx.arc(startScreen.x, startScreen.y, haloRadius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(37, 99, 235, ${0.12 + (1 - pulse) * 0.15})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(37, 99, 235, ${0.4 + (1 - pulse) * 0.4})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Inner solid ring
        ctx.beginPath();
        ctx.arc(startScreen.x, startScreen.y, 18, 0, Math.PI * 2);
        ctx.strokeStyle = "#2563EB";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      // 3. Draw rail track if active
      if (railState) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        const startAnchorCoord = railState.startAnchor ?? (hasConfirmedStops ? confirmedStops[confirmedStops.length - 1]!.vehicleStop : startPoint);

        // Committed segments
        for (let i = 0; i < railState.committedPath.length; i++) {
          const seg = railState.committedPath[i]!;
          const fromCoord = i === 0 && startAnchorCoord ? startAnchorCoord : roadGraph.coords.get(seg.from);
          const toCoord = roadGraph.coords.get(seg.to);
          if (fromCoord && toCoord) {
            const ptA = latLngToScreen(fromCoord);
            const ptB = latLngToScreen(toCoord);

            ctx.beginPath();
            ctx.moveTo(ptA.x, ptA.y);
            ctx.lineTo(ptB.x, ptB.y);
            ctx.strokeStyle = "#10B981"; // Neon emerald
            ctx.lineWidth = 10;
            ctx.stroke();
          }
        }

        // Active edge
        if (railState.activeEdge) {
          const fromCoord = railState.committedPath.length === 0 && startAnchorCoord ? startAnchorCoord : roadGraph.coords.get(railState.activeEdge.from);
          const cTo = roadGraph.coords.get(railState.activeEdge.to);
          if (fromCoord) {
            const ptA = latLngToScreen(fromCoord);
            const ptHead = latLngToScreen(railState.activeEdge.point);

            ctx.beginPath();
            ctx.moveTo(ptA.x, ptA.y);
            ctx.lineTo(ptHead.x, ptHead.y);
            ctx.strokeStyle = "#10B981";
            ctx.lineWidth = 10;
            ctx.stroke();

            // Pulsing handle at active head
            const pulse = 10 + Math.sin(frameCount * 0.15) * 3;
            ctx.beginPath();
            ctx.arc(ptHead.x, ptHead.y, pulse, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(16, 185, 129, 0.4)";
            ctx.fill();

            // The white disc is gone: the car button is the head.

            // Resistance shake animation if blocked
            if (railState.status.startsWith("BLOCKED") && railState.blockedAttemptVector) {
              const shake = Math.sin(frameCount * 0.6) * 4;
              const vec = railState.blockedAttemptVector;

              ctx.beginPath();
              ctx.moveTo(ptHead.x, ptHead.y);
              ctx.lineTo(ptHead.x + vec.dLng * 20000 + shake, ptHead.y + vec.dLat * 20000 + shake);
              ctx.strokeStyle = "#EF4444"; // Red tension
              ctx.lineWidth = 4;
              ctx.stroke();
            }

            // Directional hints along remaining active edge and upcoming intersection
            if (cTo) {
              const ptB = latLngToScreen(cTo);

              // 1. Forward chevrons along active segment towards next intersection
              const remDx = ptB.x - ptHead.x;
              const remDy = ptB.y - ptHead.y;
              const remDist = Math.hypot(remDx, remDy);
              if (remDist > 24) {
                const ux = remDx / remDist;
                const uy = remDy / remDist;
                ctx.strokeStyle = "rgba(16, 185, 129, 0.6)";
                ctx.lineWidth = 2.5;
                ctx.lineCap = "round";
                const step = 28;
                for (let d = 16; d < remDist - 12; d += step) {
                  const cx = ptHead.x + ux * d;
                  const cy = ptHead.y + uy * d;
                  const arm = 5;
                  ctx.beginPath();
                  ctx.moveTo(cx - ux * arm - uy * arm, cy - uy * arm + ux * arm);
                  ctx.lineTo(cx, cy);
                  ctx.lineTo(cx - ux * arm + uy * arm, cy - uy * arm - ux * arm);
                  ctx.stroke();
                }
              }

              // 2. Visual guidance at upcoming intersection (Permitted vs Contramão)
              const vNode = railState.activeEdge.to;
              const pointerCoord = lastPointerLatLngRef.current || railState.activeEdge.point;
              const candidates = evaluateIntersectionCandidates(vNode, pointerCoord, roadGraph, railGraphIndex, railState.activeEdge.from);

              for (const candidate of candidates) {
                const targetCoord = roadGraph.coords.get(candidate.to);
                if (!targetCoord) continue;
                const targetPt = latLngToScreen(targetCoord);

                const cDx = targetPt.x - ptB.x;
                const cDy = targetPt.y - ptB.y;
                const cLen = Math.hypot(cDx, cDy);
                if (cLen < 8) continue;
                const ux = cDx / cLen;
                const uy = cDy / cLen;
                const px = -uy;
                const py = ux;

                if (candidate.kind === "OUTGOING_ALLOWED") {
                  // Permitted street: glowing green arrow radiating from junction
                  const stemLen = Math.min(cLen * 0.6, 42);
                  const startX = ptB.x + ux * 8;
                  const startY = ptB.y + uy * 8;
                  const endX = ptB.x + ux * stemLen;
                  const endY = ptB.y + uy * stemLen;

                  const isDominant = candidate.dot > 0.2;
                  const arrowColor = isDominant ? "#10B981" : "rgba(16, 185, 129, 0.75)";
                  const arrowWidth = isDominant ? 4.5 : 3;

                  ctx.beginPath();
                  ctx.moveTo(startX, startY);
                  ctx.lineTo(endX, endY);
                  ctx.strokeStyle = arrowColor;
                  ctx.lineWidth = arrowWidth;
                  ctx.lineCap = "round";
                  ctx.stroke();

                  // Arrowhead
                  const headSize = isDominant ? 8 : 6.5;
                  ctx.beginPath();
                  ctx.moveTo(endX + ux * headSize, endY + uy * headSize);
                  ctx.lineTo(endX - ux * (headSize * 0.4) + px * (headSize * 0.7), endY - uy * (headSize * 0.4) + py * (headSize * 0.7));
                  ctx.lineTo(endX - ux * (headSize * 0.4) - px * (headSize * 0.7), endY - uy * (headSize * 0.4) - py * (headSize * 0.7));
                  ctx.closePath();
                  ctx.fillStyle = arrowColor;
                  ctx.fill();

                  // Pulse halo if user is actively pointing at this permitted branch
                  if (isDominant) {
                    ctx.beginPath();
                    ctx.arc(endX, endY, 12, 0, Math.PI * 2);
                    ctx.fillStyle = "rgba(16, 185, 129, 0.25)";
                    ctx.fill();
                  }
                } else if (candidate.kind === "WRONG_WAY") {
                  // Only display on true vehicular one-way streets entering the junction (not on sidewalks or behind us)
                  if (candidate.to === railState.activeEdge.from || candidate.edge.noMotorVehicle) {
                    continue;
                  }

                  // Contramão: red prohibition stem with official ⛔ icon
                  const signDist = Math.max(22, Math.min(cLen * 0.45, 34));
                  const signX = ptB.x + ux * signDist;
                  const signY = ptB.y + uy * signDist;

                  ctx.beginPath();
                  ctx.moveTo(ptB.x + ux * 6, ptB.y + uy * 6);
                  ctx.lineTo(signX, signY);
                  ctx.strokeStyle = "rgba(239, 68, 68, 0.75)";
                  ctx.lineWidth = 2.5;
                  ctx.setLineDash([3, 3]);
                  ctx.stroke();
                  ctx.setLineDash([]);

                  // ⛔ Red circle
                  const r = 8;
                  ctx.beginPath();
                  ctx.arc(signX, signY, r, 0, Math.PI * 2);
                  ctx.fillStyle = "#EF4444";
                  ctx.fill();
                  ctx.strokeStyle = "#FFFFFF";
                  ctx.lineWidth = 1.5;
                  ctx.stroke();

                  // ⛔ White horizontal bar
                  ctx.beginPath();
                  ctx.moveTo(signX - r * 0.6, signY);
                  ctx.lineTo(signX + r * 0.6, signY);
                  ctx.strokeStyle = "#FFFFFF";
                  ctx.lineWidth = 2.2;
                  ctx.lineCap = "round";
                  ctx.stroke();
                }
              }
            }
          }
        }
      }

      animId = requestAnimationFrame(renderCanvas);
      return () => cancelAnimationFrame(animId);
    };

    animId = requestAnimationFrame(renderCanvas);
    return () => cancelAnimationFrame(animId);
  }, [
    map,
    lassoGroups,
    railState,
    capturedGroups,
    roadGraph,
    railGraphIndex,
    latLngToScreen,
    screenToLatLng,
    subMode,
    pointsById,
    freePoints,
    virtualAnchors,
    captureOptions,
    startPoint,
    hasConfirmedStops,
    confirmedStops,
  ]);

  const carDragRef = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const headVisible = railState?.activeEdge?.point ?? (hasConfirmedStops ? confirmedStops[confirmedStops.length - 1]!.vehicleStop : (startPoint ?? null));
  const headScreen = headVisible ? latLngToScreen(headVisible) : null;

  const headCoordinate = (): LatLng | null => {
    const rail = railStateRef.current;
    if (rail?.activeEdge) return rail.activeEdge.point;
    if (confirmedStops.length > 0) return confirmedStops[confirmedStops.length - 1]!.vehicleStop;
    return startPoint ?? null;
  };

  const advanceFromScreen = (pt: ScreenPoint) => {
    const latLng = screenToLatLng(pt);
    let current = railStateRef.current;
    if (!current) {
      const origin = confirmedStops.length > 0 ? confirmedStops[confirmedStops.length - 1]!.vehicleStop : startPoint;
      if (!origin) return;
      current = initRailCursor(origin, roadGraph, { startAnchor: origin });
    }
    const next = stepRailCursor(current, latLng, roadGraph, railGraphIndex);
    railStateRef.current = next;
    setRailState(next);
    const newCaptures = captureGroupsAlongRail(lassoGroups, next, roadGraph, pointsById, capturedRef.current, captureOptions);
    rememberCaptures(newCaptures, next);
  };

  const handleCarPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (traceLocked) return;
    if (e.button !== 0 && e.button !== undefined) return;
    e.stopPropagation();
    carDragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Headless tests may not implement capture.
    }
    gestureCheckpointRef.current = { rail: railStateRef.current, captures: capturedRef.current };
  };

  const handleCarPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = carDragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    drag.moved = true;
    const rect = map.getContainer().getBoundingClientRect();
    advanceFromScreen({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const handleCarPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = carDragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    carDragRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!drag.moved) {
      gestureCheckpointRef.current = null;
      const head = headCoordinate();
      if (head && !parkDisabled) onParkHere?.(head);
      return;
    }
    gestureCheckpointRef.current = null;
    publishRail(capturedRef.current, railStateRef.current, true);
  };

  return (
    <div className="absolute inset-0 z-1200 overflow-hidden pointer-events-none">
      <button
        ref={carRef}
        type="button"
        data-testid="gesture-car"
        aria-label={traceLocked ? UI_LABELS.GESTURE_ROUTING.CAR_PARKED : UI_LABELS.GESTURE_ROUTING.CAR}
        data-parked={traceLocked ? "true" : "false"}
        className={`absolute left-0 top-0 z-1400 h-8 w-8 items-center justify-center rounded-full border-2 shadow-md ${traceLocked ? "pointer-events-none border-neutral-950 bg-neutral-950 text-white" : "pointer-events-auto border-emerald-600 bg-white text-emerald-700"}`}
        style={headScreen ? { display: "flex", transform: `translate(${headScreen.x}px, ${headScreen.y}px) translate(-50%, -50%)` } : { display: "none" }}
        onPointerDown={handleCarPointerDown}
        onPointerMove={handleCarPointerMove}
        onPointerUp={handleCarPointerUp}
        onPointerCancel={handleCarPointerUp}
      >
        <Car className="h-4 w-4" aria-hidden />
      </button>
      {/* 60fps Canvas for gesture drawing and feedback */}
      {createPortal(
        <canvas
          ref={canvasRef}
          data-testid="gesture-canvas"
          className={`absolute inset-0 z-650 w-full h-full ${canvasLive ? "pointer-events-auto touch-none cursor-crosshair" : "pointer-events-none cursor-default"}`}
          onPointerDown={canvasLive ? handlePointerDown : undefined}
          onPointerMove={canvasLive ? handlePointerMove : undefined}
          onPointerUp={canvasLive ? handlePointerUp : undefined}
          onPointerCancel={canvasLive ? handlePointerCancel : undefined}
          onLostPointerCapture={canvasLive ? handlePointerCancel : undefined}
        />,
        map.getContainer()
      )}

      {/* Photoshop-style Lateral Floating Toolbar */}
      <div
        className="absolute left-3.5 top-28 z-1300 flex flex-col items-center gap-1.5 p-1.5 rounded-2xl bg-card/95 border border-border shadow-2xl backdrop-blur-md pointer-events-auto"
        role="toolbar"
        aria-label="Ferramentas de roteirização por gestos"
      >
        {/* Mode 0: Navegar e Selecionar (Mãozinha) */}
        <Button
          size="icon"
          variant={subMode === "pan" ? "default" : "ghost"}
          data-state={subMode === "pan" ? "active" : "inactive"}
          onClick={() => handleSubModeChange("pan")}
          className="h-9 w-9 p-0 rounded-xl relative group"
          aria-label={UI_LABELS.GESTURE_ROUTING.SUBMODE_PAN}
        >
          <Hand className="h-4 w-4" />
          <span
            data-state={subMode === "pan" ? "active" : "inactive"}
            className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-popover text-popover-foreground text-xs font-medium shadow-md border border-border whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-1400"
          >
            {UI_LABELS.GESTURE_ROUTING.SUBMODE_PAN}
          </span>
        </Button>

        {/* Mode 1: Laço no traçado; selecionador em massa só na edição da parada */}
        {selecting ? (
          <Button
            size="icon"
            variant={subMode === "pick" ? "default" : "ghost"}
            data-state={subMode === "pick" ? "active" : "inactive"}
            onClick={() => handleSubModeChange("pick")}
            className="h-9 w-9 p-0 rounded-xl relative group"
            aria-label={UI_LABELS.GESTURE_ROUTING.SUBMODE_PICK}
          >
            <SquareDashedMousePointer className="h-4 w-4" />
            <span
              data-state={subMode === "pick" ? "active" : "inactive"}
              className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-popover text-popover-foreground text-xs font-medium shadow-md border border-border whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-1400"
            >
              {UI_LABELS.GESTURE_ROUTING.SUBMODE_PICK}
            </span>
          </Button>
        ) : (
          <Button
            size="icon"
            variant={subMode === "lasso" ? "default" : "ghost"}
            data-state={subMode === "lasso" ? "active" : "inactive"}
            onClick={() => handleSubModeChange("lasso")}
            className="h-9 w-9 p-0 rounded-xl relative group"
            aria-label={UI_LABELS.GESTURE_ROUTING.SUBMODE_LASSO}
          >
            <Lasso className="h-4 w-4" />
            <span
              data-state={subMode === "lasso" ? "active" : "inactive"}
              className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-popover text-popover-foreground text-xs font-medium shadow-md border border-border whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-1400"
            >
              {UI_LABELS.GESTURE_ROUTING.SUBMODE_LASSO}
            </span>
          </Button>
        )}

        <Button
          size="icon"
          variant="ghost"
          onClick={() => {
            const head = railState?.activeEdge?.point ?? (hasConfirmedStops ? confirmedStops[confirmedStops.length - 1]!.vehicleStop : (startPoint ?? null));
            if (head) onParkHere?.(head);
          }}
          disabled={parkDisabled || !(railState?.activeEdge || hasConfirmedStops || startPoint)}
          className="h-9 w-9 p-0 rounded-xl relative group text-muted-foreground hover:text-foreground"
          aria-label={UI_LABELS.GESTURE_ROUTING.PARK_HERE}
        >
          <MapPin className="h-4 w-4" />
          <span className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-popover text-popover-foreground text-xs font-medium shadow-md border border-border whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-1400">
            {UI_LABELS.GESTURE_ROUTING.PARK_HERE}
          </span>
        </Button>

        <div className="w-6 h-px bg-border my-0.5" />

        {/* Undo */}
        <Button
          size="icon"
          variant="ghost"
          onClick={handleUndo}
          disabled={traceLocked || (subMode === "lasso" ? lassoGroups.length === 0 : !railState)}
          className="h-9 w-9 p-0 rounded-xl relative group text-muted-foreground hover:text-foreground"
          aria-label={subMode === "lasso" ? UI_LABELS.GESTURE_ROUTING.UNDO_GROUP : UI_LABELS.GESTURE_ROUTING.UNDO}
        >
          <Undo2 className="h-4 w-4" />
          <span className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-popover text-popover-foreground text-xs font-medium shadow-md border border-border whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-1400">
            {subMode === "lasso" ? UI_LABELS.GESTURE_ROUTING.UNDO_GROUP : UI_LABELS.GESTURE_ROUTING.UNDO}
          </span>
        </Button>

        {/* Clear */}
        <Button
          size="icon"
          variant="ghost"
          onClick={handleClear}
          disabled={traceLocked || (subMode === "lasso" ? lassoGroups.length === 0 : !railState)}
          className="h-9 w-9 p-0 rounded-xl relative group text-muted-foreground hover:text-foreground"
          aria-label={subMode === "lasso" ? UI_LABELS.GESTURE_ROUTING.CLEAR_GROUPS : UI_LABELS.GESTURE_ROUTING.CLEAR}
        >
          <RotateCcw className="h-4 w-4" />
          <span className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-popover text-popover-foreground text-xs font-medium shadow-md border border-border whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-1400">
            {subMode === "lasso" ? UI_LABELS.GESTURE_ROUTING.CLEAR_GROUPS : UI_LABELS.GESTURE_ROUTING.CLEAR}
          </span>
        </Button>

        <div className="w-6 h-px bg-border my-0.5" />

        {/* Close */}
        <Button
          size="icon"
          variant="ghost"
          onClick={onClose}
          className="h-9 w-9 p-0 rounded-xl relative group text-muted-foreground hover:text-destructive"
          aria-label={UI_LABELS.GESTURE_ROUTING.EXIT_MODE}
        >
          <X className="h-4 w-4" />
          <span className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-popover text-popover-foreground text-xs font-medium shadow-md border border-border whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-1400">
            {UI_LABELS.GESTURE_ROUTING.EXIT_MODE}
          </span>
        </Button>

        {/* Remaining points count badge */}
        <div className="relative group mt-0.5" title={UI_LABELS.GESTURE_ROUTING.REMAINING_POINTS(remainingCount)}>
          <Badge variant={remainingCount === 0 ? "secondary" : "outline"} className="h-6 px-1.5 text-[10px] font-bold">
            {remainingCount}
          </Badge>
          <span className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-popover text-popover-foreground text-xs font-medium shadow-md border border-border whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-1400">
            {UI_LABELS.GESTURE_ROUTING.REMAINING_POINTS(remainingCount)}
          </span>
        </div>
      </div>

      {/* Contextual instruction hint at top, positioned below MapModeToggle (top-3) without overlapping */}
      <div className="absolute top-16 left-1/2 -translate-x-1/2 z-1300 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-card/90 border border-border px-4 py-1.5 text-xs font-medium shadow-md backdrop-blur pointer-events-none text-foreground/85 text-center">
        {subMode === "pick" ? (
          UI_LABELS.GESTURE_ROUTING.INSTRUCTION_PICK
        ) : traceLocked ? (
          UI_LABELS.GESTURE_ROUTING.INSTRUCTION_PARK_EDIT
        ) : (
          <>
            {subMode === "pan" && UI_LABELS.GESTURE_ROUTING.INSTRUCTION_DRIVE}
            {subMode === "lasso" && UI_LABELS.GESTURE_ROUTING.INSTRUCTION_LASSO}
            {subMode === "rail" && instructionRailText}
          </>
        )}
      </div>

      {/* Floating blocking alert banner */}
      {blockingBanner && (
        <div
          role="alert"
          className="absolute top-28 left-1/2 -translate-x-1/2 z-1300 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl bg-destructive text-destructive-foreground px-4 py-2 text-sm font-semibold shadow-xl animate-bounce pointer-events-auto"
        >
          <AlertTriangle className="h-4 w-4" />
          {blockingBanner}
        </div>
      )}

      {/* Discreet guidance legend in rail mode */}
      {subMode === "rail" && (
        <div className="absolute bottom-6 right-4 z-1300 hidden sm:flex items-center gap-2.5 rounded-full bg-card/85 border border-border px-3 py-1 text-xs font-medium shadow-md backdrop-blur pointer-events-none">
          <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            Setas verdes: Permitidas
          </span>
          <span className="text-muted-foreground/40">•</span>
          <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-semibold">
            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
            ⛔: Contramão
          </span>
        </div>
      )}
    </div>
  );
};
