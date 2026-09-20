/**
 * browser/syntheticScenarios.ts - Gerador de cenários sintéticos para testes rápidos na bancada.
 */

import type { Scenario } from "../core/types";
import { createIndividualScenario } from "../core/scenario";

export function generateSyntheticScenario(pointCount: number, title: string): Scenario {
  const baseLat = -22.965;
  const baseLng = -43.185;

  const deliveries = Array.from({ length: pointCount }, (_, i) => {
    const latOffset = Math.sin(i * 1.3) * 0.015 + i * 0.001;
    const lngOffset = Math.cos(i * 1.7) * 0.015 + i * 0.001;
    return {
      pointId: `PONTO_${String(i + 1).padStart(3, "0")}`,
      coordinate: {
        lat: Number((baseLat + latOffset).toFixed(6)),
        lng: Number((baseLng + lngOffset).toFixed(6)),
      },
      packages: [{ id: `PKG_${i + 1}` }],
    };
  });

  return createIndividualScenario({
    id: `synthetic_${pointCount}pts_${Date.now()}`,
    title,
    deliveries,
  });
}
