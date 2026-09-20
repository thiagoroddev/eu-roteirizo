/**
 * browser/scenarioImport.ts - Adaptador inteligente de importação de cenários para o laboratório.
 *
 * Suporta múltiplos formatos:
 * 1. 'eu-roteirizo/roteiro/v1': Roteiro exportado da tela oficial (ex: HWGA, rota única),
 *    preservando a ordem humana otimizada das paradas em 'importedOrder'.
 * 2. 'eu-roteirizo/lab-experiment/v1': Pacote completo do laboratório.
 * 3. Cenário JSON com array 'deliveries'.
 * 4. Planilha normalizada com array 'rows'.
 */

import type { Scenario } from "../core/types";
import { createIndividualScenario, type RawDeliveryInput } from "../core/scenario";
import type { ExportedRoutePayloadV1 } from "../../../src/types/routeExport";
import { ROUTE_EXPORT_SCHEMA_V1 } from "../../../src/types/routeExport";
import { LAB_EXPERIMENT_PACKAGE_FORMAT, type LabExperimentPackageV1 } from "./importExport";

export interface ScenarioImportResult {
  readonly scenario: Scenario;
  readonly formatDetected: string;
  readonly description: string;
}

export function parseScenarioJson(jsonString: string, fileName = "arquivo.json"): ScenarioImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch (err) {
    throw new Error(`Arquivo JSON corrompido ou malformatado: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Conteúdo JSON inválido (esperado objeto raiz).");
  }

  const data = parsed as Record<string, unknown>;

  // 1. Formato Roteiro Exportado da Aplicação Principal (eu-roteirizo/roteiro/v1)
  if (data.schema === ROUTE_EXPORT_SCHEMA_V1 || (data.route && Array.isArray((data.route as { stops?: unknown[] })?.stops))) {
    const payload = data as unknown as ExportedRoutePayloadV1;
    const routeName = payload.routeName || "Rota Importada";
    const stops = payload.route?.stops ?? [];
    const points = payload.points ?? [];
    const pointsMap = new Map(points.map((p) => [p.id, p]));

    const rawDeliveries: RawDeliveryInput[] = [];
    const seenPointIds = new Set<string>();

    // Extrai os pontos respeitando a sequência das paradas (ordem humana / HWGA)
    for (const stop of stops) {
      const pointIds = stop.pointIds ?? [];
      for (const pid of pointIds) {
        if (seenPointIds.has(pid)) continue;
        const pt = pointsMap.get(pid);
        if (pt) {
          seenPointIds.add(pid);
          rawDeliveries.push({
            pointId: pt.id,
            coordinate: { lat: pt.lat, lng: pt.lng },
            roadProjection: stop.vehicleStop ? { position: { lat: stop.vehicleStop.lat, lng: stop.vehicleStop.lng } } : { position: { lat: pt.lat, lng: pt.lng } },
            estimatedAccessMeters: 0,
            packages: pt.packages?.map((pkg: { id: string }) => ({ id: pkg.id })) ?? [{ id: `pkg_${pt.id}` }],
            importedSequence: rawDeliveries.length + 1,
            notes: pt.address,
          });
        }
      }
    }

    // Adiciona eventuais pontos ausentes nas paradas
    for (const pt of points) {
      if (!seenPointIds.has(pt.id)) {
        seenPointIds.add(pt.id);
        rawDeliveries.push({
          pointId: pt.id,
          coordinate: { lat: pt.lat, lng: pt.lng },
          packages: pt.packages?.map((pkg: { id: string }) => ({ id: pkg.id })) ?? [{ id: `pkg_${pt.id}` }],
          importedSequence: rawDeliveries.length + 1,
          notes: pt.address,
        });
      }
    }

    if (rawDeliveries.length === 0) {
      throw new Error(`Roteiro exportado "${routeName}" não contém pontos de entrega válidos.`);
    }

    const scenario = createIndividualScenario({
      id: `route_${payload.manifestId || Date.now()}_${routeName.replace(/\s+/g, "_")}`,
      title: `Roteiro: ${routeName} (${rawDeliveries.length} entregas)`,
      deliveries: rawDeliveries,
    });

    console.info(`[routing-lab] Roteiro exportado "${routeName}" importado com sucesso: ${rawDeliveries.length} entregas.`);

    return {
      scenario,
      formatDetected: "eu-roteirizo/roteiro/v1",
      description: `Roteiro exportado "${routeName}" com ${rawDeliveries.length} entregas. A sequência humana original foi preservada como baseline na receita 'Ordem Original de Importação'.`,
    };
  }

  // 2. Formato Pacote do Laboratório (eu-roteirizo/lab-experiment/v1)
  if (data.format === LAB_EXPERIMENT_PACKAGE_FORMAT && data.scenario) {
    const pkg = data as unknown as LabExperimentPackageV1;
    return {
      scenario: pkg.scenario,
      formatDetected: LAB_EXPERIMENT_PACKAGE_FORMAT,
      description: `Pacote de experimento com cenário "${pkg.scenario.title}" (${pkg.scenario.deliveries.length} entregas).`,
    };
  }

  // 3. Cenário com array 'deliveries' direto
  if (Array.isArray(data.deliveries) && data.deliveries.length > 0) {
    const rawDeliveries = data.deliveries as RawDeliveryInput[];
    const scenario = createIndividualScenario({
      id: (typeof data.id === "string" ? data.id : null) ?? `scenario_${Date.now()}`,
      title: (typeof data.title === "string" ? data.title : null) ?? fileName,
      deliveries: rawDeliveries,
    });

    return {
      scenario,
      formatDetected: "scenario-json",
      description: `Cenário com ${rawDeliveries.length} entregas.`,
    };
  }

  // 4. Arquivo de Romaneio com array 'rows'
  if (Array.isArray(data.rows) && data.rows.length > 0) {
    const rows = data.rows as Array<{ lat?: number; lng?: number; latitude?: number; longitude?: number; id?: string; tracking?: string; endereco?: string }>;
    const rawDeliveries: RawDeliveryInput[] = [];

    rows.forEach((row, idx) => {
      const lat = row.lat ?? row.latitude;
      const lng = row.lng ?? row.longitude;
      if (typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)) {
        const pointId = row.id ?? `PONTO_${String(idx + 1).padStart(3, "0")}`;
        rawDeliveries.push({
          pointId,
          coordinate: { lat, lng },
          packages: [{ id: row.tracking ?? `PKG_${idx + 1}` }],
          importedSequence: idx + 1,
          notes: row.endereco,
        });
      }
    });

    if (rawDeliveries.length === 0) {
      throw new Error("O array 'rows' do arquivo não contém coordenadas geográficas válidas (lat/lng).");
    }

    const scenario = createIndividualScenario({
      id: `romaneio_${Date.now()}`,
      title: fileName,
      deliveries: rawDeliveries,
    });

    return {
      scenario,
      formatDetected: "romaneio-rows",
      description: `Planilha de romaneio com ${rawDeliveries.length} pontos geolocalizados.`,
    };
  }

  throw new Error(
    "Formato de arquivo não reconhecido. O laboratório aceita: (1) Roteiro exportado do app (.json); (2) Pacote de experimento do laboratório; (3) JSON de cenário com campo 'deliveries'; ou (4) JSON com campo 'rows'."
  );
}
