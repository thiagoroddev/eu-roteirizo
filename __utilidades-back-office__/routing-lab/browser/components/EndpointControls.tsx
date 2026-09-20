/**
 * browser/components/EndpointControls.tsx - Controles interativos de extremos e políticas de rota.
 */

import type { Scenario, ScenarioEndpoints, EndpointPolicyKind } from "../../core/types";
import { LAB_LABELS } from "../labels";
import { Compass } from "lucide-react";

export interface EndpointControlsProps {
  readonly scenario: Scenario;
  readonly endpoints: ScenarioEndpoints;
  readonly onChange: (endpoints: ScenarioEndpoints) => void;
  readonly disabled?: boolean;
}

export const EndpointControls = ({ scenario, endpoints, onChange, disabled = false }: EndpointControlsProps) => {
  const handleStartKindChange = (kind: EndpointPolicyKind) => {
    const firstDeliveryId = scenario.deliveries[0]?.id;
    const currentCoord = endpoints.start.externalCoordinate ?? {
      lat: scenario.deliveries[0]?.coordinate.lat ?? -22.95,
      lng: scenario.deliveries[0]?.coordinate.lng ?? -43.19,
    };

    onChange({
      ...endpoints,
      start: {
        kind,
        deliveryId: kind === "fixedDelivery" ? (endpoints.start.deliveryId ?? firstDeliveryId) : undefined,
        externalCoordinate: kind === "externalCoordinate" ? currentCoord : undefined,
      },
    });
  };

  const handleEndKindChange = (kind: EndpointPolicyKind) => {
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
            className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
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
            className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="free">{LAB_LABELS.ENDPOINTS.FREE}</option>
            <option value="returnToOrigin">{LAB_LABELS.ENDPOINTS.RETURN_TO_ORIGIN}</option>
            <option value="fixedDelivery">{LAB_LABELS.ENDPOINTS.FIXED_DELIVERY}</option>
            <option value="externalCoordinate">{LAB_LABELS.ENDPOINTS.EXTERNAL_COORD}</option>
          </select>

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
