/**
 * browser/components/EndpointControls.tsx - Controles interativos de extremos e políticas de rota.
 */

import type { Scenario, ScenarioEndpoints, EndpointPolicyKind } from "../../core/types";
import { LAB_LABELS } from "../labels";
import { Compass, MapPin } from "lucide-react";

export interface EndpointControlsProps {
  readonly scenario: Scenario;
  readonly endpoints: ScenarioEndpoints;
  readonly onChange: (endpoints: ScenarioEndpoints) => void;
  readonly disabled?: boolean;
  readonly isPickingStartCoordinate?: boolean;
  readonly onTogglePickStartCoordinate?: (active: boolean) => void;
}

export const EndpointControls = ({ scenario, endpoints, onChange, disabled = false, isPickingStartCoordinate = false, onTogglePickStartCoordinate }: EndpointControlsProps) => {
  const handleStartKindChange = (kind: EndpointPolicyKind) => {
    const firstDeliveryId = scenario.deliveries[0]?.id;
    const currentCoord = endpoints.start.externalCoordinate ??
      scenario.referenceRoute?.startEndpoint?.externalCoordinate ?? {
        lat: scenario.deliveries[0]?.coordinate.lat ?? -22.95,
        lng: scenario.deliveries[0]?.coordinate.lng ?? -43.19,
      };

    // Rota circular só é permitida com ponto de partida independente (externalCoordinate)
    const newEnd = kind !== "externalCoordinate" && endpoints.end.kind === "returnToOrigin" ? { kind: "free" as const } : endpoints.end;

    onChange({
      ...endpoints,
      start: {
        kind,
        deliveryId: kind === "fixedDelivery" ? (endpoints.start.deliveryId ?? firstDeliveryId) : undefined,
        externalCoordinate: kind === "externalCoordinate" ? currentCoord : undefined,
      },
      end: newEnd,
    });
  };

  const handleEndKindChange = (kind: EndpointPolicyKind) => {
    if (kind === "returnToOrigin" && endpoints.start.kind !== "externalCoordinate") {
      alert("Para selecionar a política de retorno ao início (rota circular), defina primeiro o ponto de partida do veículo no mapa.");
      return;
    }

    const lastDeliveryId = scenario.deliveries[scenario.deliveries.length - 1]?.id;
    const currentCoord = endpoints.end.externalCoordinate ?? {
      lat: scenario.deliveries[0]?.coordinate.lat ?? -22.95,
      lng: scenario.deliveries[0]?.coordinate.lng ?? -43.19,
    };

    onChange({
      ...endpoints,
      end: {
        kind,
        deliveryId: kind === "fixedDelivery" ? (endpoints.end.deliveryId ?? lastDeliveryId) : undefined,
        externalCoordinate: kind === "externalCoordinate" ? currentCoord : undefined,
      },
    });
  };

  return (
    <div className="p-4 rounded-lg border border-border bg-card">
      <div className="flex items-center gap-2 mb-3">
        <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-foreground">{LAB_LABELS.SECTIONS.ENDPOINTS}</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Política de Partida */}
        <div>
          <label htmlFor="start-policy-select" className="block text-xs font-medium text-foreground mb-1">
            {LAB_LABELS.ENDPOINTS.START_POLICY}
          </label>
          <select
            id="start-policy-select"
            disabled={disabled}
            value={endpoints.start.kind}
            onChange={(e) => handleStartKindChange(e.target.value as EndpointPolicyKind)}
            className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
          >
            <option value="free">{LAB_LABELS.ENDPOINTS.FREE}</option>
            <option value="fixedDelivery">{LAB_LABELS.ENDPOINTS.FIXED_DELIVERY}</option>
            <option value="externalCoordinate">{LAB_LABELS.ENDPOINTS.EXTERNAL_COORD}</option>
          </select>

          {endpoints.start.kind === "fixedDelivery" && (
            <div className="mt-2">
              <label htmlFor="start-delivery-select" className="block text-[11px] text-muted-foreground mb-0.5">
                Selecione a entrega inicial:
              </label>
              <select
                id="start-delivery-select"
                disabled={disabled}
                value={endpoints.start.deliveryId ?? ""}
                onChange={(e) =>
                  onChange({
                    ...endpoints,
                    start: { ...endpoints.start, deliveryId: e.target.value },
                  })
                }
                className="w-full text-xs rounded-md border border-input bg-background px-3 py-1 text-foreground"
              >
                {scenario.deliveries.map((d, index) => (
                  <option key={d.id} value={d.id}>
                    #{index + 1} - {d.pointId} ({d.coordinate.lat.toFixed(4)}, {d.coordinate.lng.toFixed(4)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {endpoints.start.kind === "externalCoordinate" && (
            <div className="mt-2 space-y-1 bg-muted/40 p-2 rounded border border-border text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <span>🚗</span> Ponto de Partida do Veículo:
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange({ ...endpoints, start: { kind: "free" }, end: endpoints.end.kind === "returnToOrigin" ? { kind: "free" } : endpoints.end })}
                  className="text-[10px] text-muted-foreground hover:text-foreground cursor-pointer underline"
                >
                  Liberar
                </button>
              </div>
              <div className="text-[11px] text-muted-foreground">
                {endpoints.start.externalCoordinate ? (
                  <span>
                    Lat: <strong className="text-foreground">{endpoints.start.externalCoordinate.lat.toFixed(5)}</strong>, Lng:{" "}
                    <strong className="text-foreground">{endpoints.start.externalCoordinate.lng.toFixed(5)}</strong>
                  </span>
                ) : (
                  <span className="italic">Nenhuma coordenada definida (clique abaixo para posicionar no mapa)</span>
                )}
              </div>
              <div className="pt-1.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onTogglePickStartCoordinate?.(!isPickingStartCoordinate)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                    isPickingStartCoordinate ? "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200" : "bg-background hover:bg-muted text-foreground border-input"
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  {isPickingStartCoordinate ? "Cancelar marcação" : endpoints.start.externalCoordinate ? "Alterar local no mapa" : "Posicionar no mapa"}
                </button>
                {isPickingStartCoordinate && <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium animate-pulse">Clique no mapa para marcar</span>}
              </div>
            </div>
          )}

          {scenario.referenceRoute?.startEndpoint?.externalCoordinate && endpoints.start.kind !== "externalCoordinate" && (
            <div className="mt-2 p-2 rounded bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
              <span className="text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1 font-medium truncate">
                <span>🚗</span> Partida do roteiro importado disponível
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  const refStart = scenario.referenceRoute?.startEndpoint;
                  if (!refStart?.externalCoordinate) return;
                  onChange({
                    ...endpoints,
                    start: {
                      kind: "externalCoordinate",
                      externalCoordinate: refStart.externalCoordinate,
                      roadProjection: refStart.roadProjection,
                    },
                  });
                }}
                className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded shrink-0 cursor-pointer"
              >
                Usar partida original
              </button>
            </div>
          )}
        </div>

        {/* Política de Chegada */}
        <div>
          <label htmlFor="end-policy-select" className="block text-xs font-medium text-foreground mb-1">
            {LAB_LABELS.ENDPOINTS.END_POLICY}
          </label>
          <select
            id="end-policy-select"
            disabled={disabled}
            value={endpoints.end.kind}
            onChange={(e) => handleEndKindChange(e.target.value as EndpointPolicyKind)}
            className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
          >
            <option value="free">{LAB_LABELS.ENDPOINTS.FREE}</option>
            <option value="returnToOrigin" disabled={endpoints.start.kind !== "externalCoordinate"}>
              {LAB_LABELS.ENDPOINTS.RETURN_TO_ORIGIN} {endpoints.start.kind !== "externalCoordinate" ? "(requer ponto independente 🚗)" : ""}
            </option>
            <option value="fixedDelivery">{LAB_LABELS.ENDPOINTS.FIXED_DELIVERY}</option>
            <option value="externalCoordinate">{LAB_LABELS.ENDPOINTS.EXTERNAL_COORD}</option>
          </select>

          {endpoints.end.kind === "returnToOrigin" && (
            <div className="mt-2 p-1.5 bg-red-500/10 border border-red-500/30 rounded text-[11px] text-red-700 dark:text-red-300">
              🔄 Rota Circular (Borda Vermelha): o veículo retorna ao ponto de partida ao concluir todas as entregas.
            </div>
          )}

          {endpoints.end.kind === "fixedDelivery" && (
            <div className="mt-2">
              <label htmlFor="end-delivery-select" className="block text-[11px] text-muted-foreground mb-0.5">
                Selecione a entrega final:
              </label>
              <select
                id="end-delivery-select"
                disabled={disabled}
                value={endpoints.end.deliveryId ?? ""}
                onChange={(e) =>
                  onChange({
                    ...endpoints,
                    end: { ...endpoints.end, deliveryId: e.target.value },
                  })
                }
                className="w-full text-xs rounded-md border border-input bg-background px-3 py-1 text-foreground"
              >
                {scenario.deliveries.map((d, index) => (
                  <option key={d.id} value={d.id}>
                    #{index + 1} - {d.pointId} ({d.coordinate.lat.toFixed(4)}, {d.coordinate.lng.toFixed(4)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
