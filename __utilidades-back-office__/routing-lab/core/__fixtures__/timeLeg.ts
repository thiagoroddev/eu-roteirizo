/** Trecho do motor A* por tempo com parcelas e eventos, para testes de exibicao (TASK-RF-091). */
import type { RouteLeg, TimeBreakdown } from "../types";

export const timeBreakdownFixture = (signals = 2): TimeBreakdown => ({
  travel: { count: 6, seconds: 60 },
  straight: { count: 1, seconds: 0.1 },
  rightTurns: { count: 1, seconds: 2.1 },
  leftTurns: { count: 1, seconds: 7.3 },
  uTurns: { count: 0, seconds: 0 },
  signals: { count: signals, seconds: signals * 15 },
  protections: { count: 1, seconds: 216 },
});

export const timeLegFixture = (signalsLoaded = 239, signals = 2): RouteLeg => ({
  fromDeliveryId: "del_1",
  toDeliveryId: "del_2",
  vehiclePathCoordinates: [
    { lat: -22.98, lng: -43.2 },
    { lat: -22.981, lng: -43.201 },
  ],
  vehicleDistanceMeters: 420,
  vehicleDurationSeconds: 60 + 0.1 + 2.1 + 7.3 + signals * 15,
  walkDistanceMeters: 0,
  status: "connected",
  streetNames: ["Rua Barão da Torre", "Avenida Epitácio Pessoa"],
  timeBreakdown: timeBreakdownFixture(signals),
  timeEvents: [
    { kind: "right", seconds: 2.1, atMeters: 90, atSeconds: 12, position: { lat: -22.98, lng: -43.2 }, fromStreet: "Rua Barão da Torre", toStreet: "Rua Garcia d'Ávila" },
    { kind: "signal", seconds: 15, atMeters: 210, atSeconds: 31, position: { lat: -22.98, lng: -43.2 }, toStreet: "Rua Garcia d'Ávila" },
    { kind: "left", seconds: 7.3, atMeters: 300, atSeconds: 55, position: { lat: -22.98, lng: -43.2 }, fromStreet: "Rua Garcia d'Ávila", toStreet: "Avenida Epitácio Pessoa" },
  ],
  evidence: { source: "network", category: "network", providerId: "local-road-time", profileId: `time:speed=25:signal=15:signals=${signalsLoaded}`, isNetworkProven: true, isCoincident: false },
});
