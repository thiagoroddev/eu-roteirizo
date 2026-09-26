/**
 * browser/scenarioImport.ts - Adaptador inteligente de importação de cenários para o laboratório.
 *
 * Suporta múltiplos formatos:
 * 1. 'eu-roteirizo/roteiro/v1': Roteiro exportado da tela oficial (ex: HWGA, rota única),
 *    preservando a ordem humana otimizada das paradas em 'importedOrder'.
 * 2. 'eu-roteirizo/lab-experiment/v1': Pacote completo do laboratório.
 * 3. Cenário JSON com array 'deliveries'.
 * 4. Planilha ou JSON de romaneio bruto:
 *    - XLSX, XLS e CSV de romaneios brutos (ex: extraídos de transportadoras ou TMS).
 *    - JSON de romaneio cru (array de linhas ou objeto com 'rows', 'entregas', 'points').
 */

import * as XLSX from "xlsx";
import type { EndpointPolicy, ExportedRouteReference, LabStop, Scenario } from "../core/types";
import { createIndividualScenario, type RawDeliveryInput } from "../core/scenario";
import { ROUTE_EXPORT_SCHEMA_V1, type ExportedRoutePayloadV1 } from "../../../src/types/routeExport";
import { importExperimentPackage, LAB_EXPERIMENT_PACKAGE_FORMAT, LAB_EXPERIMENT_PACKAGE_V1_FORMAT, LAB_EXPERIMENT_PACKAGE_V2_FORMAT } from "./importExport";
import { processExcelFile } from "../../../src/utils/excelProcessor";
import { buildDeliveryPoints } from "../../../src/utils/routing/points";
import { normalizeColumnKeys } from "../../../src/utils/normalizeColumns";
import { COLUMN_NAMES } from "../../../src/constants";
import type { RowData } from "../../../src/types";

export interface ScenarioImportResult {
  readonly scenario: Scenario;
  readonly formatDetected: string;
  readonly description: string;
}

/**
 * Converte de forma resiliente coordenadas em formatos numéricos ou textos com vírgula/ponto.
 */
function parseRawCoord(val: unknown): number | undefined {
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : undefined;
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const normalized = trimmed.replace(",", ".");
    const num = parseFloat(normalized);
    return Number.isFinite(num) ? num : undefined;
  }
  return undefined;
}

/**
 * Extrai campos de uma linha de romaneio bruto tolerando variações de cabeçalho.
 */
function extractRowFields(
  row: Record<string, unknown>,
  index: number
): {
  lat: number | undefined;
  lng: number | undefined;
  pointId: string;
  tracking: string;
  notes: string;
} {
  let lat: number | undefined;
  let lng: number | undefined;
  let pointId: string | undefined;
  let tracking: string | undefined;
  let notes: string | undefined;

  for (const [key, val] of Object.entries(row)) {
    const cleanKey = key
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[_\s-]+/g, "");

    // Latitude
    if (lat === undefined && (cleanKey === "lat" || cleanKey === "latitude" || cleanKey === "coordy" || cleanKey === "y")) {
      lat = parseRawCoord(val);
    }
    // Longitude
    if (lng === undefined && (cleanKey === "lng" || cleanKey === "lon" || cleanKey === "longitude" || cleanKey === "coordx" || cleanKey === "x")) {
      lng = parseRawCoord(val);
    }
    // Identificador de Ponto
    if (!pointId && (cleanKey === "pointid" || cleanKey === "id" || cleanKey === "codigo" || cleanKey === "ponto")) {
      if (val !== undefined && val !== null && String(val).trim()) {
        pointId = String(val).trim();
      }
    }
    // Rastreamento / Pacote / Pedido
    if (
      !tracking &&
      (cleanKey === "tracking" || cleanKey === "trackingcode" || cleanKey === "ordernumber" || cleanKey === "pedido" || cleanKey === "pacote" || cleanKey === "remessa" || cleanKey === "spxtn")
    ) {
      if (val !== undefined && val !== null && String(val).trim()) {
        tracking = String(val).trim();
      }
    }
    // Endereço / Observações / Bairro
    if (
      !notes &&
      (cleanKey === "notes" ||
        cleanKey === "address" ||
        cleanKey === "endereco" ||
        cleanKey === "deliveryaddress" ||
        cleanKey === "logradouro" ||
        cleanKey === "rua" ||
        cleanKey === "destinatario" ||
        cleanKey === "cliente")
    ) {
      if (val !== undefined && val !== null && String(val).trim()) {
        notes = String(val).trim();
      }
    }
  }

  const defaultPointId = `PONTO_${String(index + 1).padStart(3, "0")}`;
  const finalPointId = pointId || tracking || defaultPointId;
  const finalTracking = tracking || pointId || `PKG_${index + 1}`;

  return {
    lat,
    lng,
    pointId: finalPointId,
    tracking: finalTracking,
    notes: notes ?? "",
  };
}

/**
 * Extrai códigos AT únicos das linhas brutas da planilha ou romaneio.
 * Tolera nomes de colunas variados (Planned AT, AT ID, Manifesto, etc.)
 * e valores no padrão AT (ex: AT20251114..., AT01, etc.).
 */
export function extractAtCodesFromRows(rows: Array<Record<string, unknown>>): string[] {
  const atSet = new Set<string>();
  const AT_REGEX = /^AT[A-Z0-9_-]+/i;

  for (const row of rows) {
    for (const [key, val] of Object.entries(row)) {
      if (val === null || val === undefined) continue;
      const strVal = String(val).trim();
      if (!strVal) continue;

      const cleanKey = key
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[_\s-]+/g, "");

      const isKnownAtCol =
        cleanKey === "plannedat" ||
        cleanKey === "atid" ||
        cleanKey === "codigoat" ||
        cleanKey === "at" ||
        cleanKey === "manifest" ||
        cleanKey === "manifesto" ||
        cleanKey === "codigodomanifesto" ||
        cleanKey === "manifestnumber";

      const parts = strVal
        .split(/[,;\s/]+/)
        .map((p) => p.trim())
        .filter(Boolean);
      for (const part of parts) {
        if (isKnownAtCol) {
          atSet.add(part);
        } else if (AT_REGEX.test(part)) {
          atSet.add(part);
        }
      }
    }
  }

  return Array.from(atSet);
}

/**
 * Converte DeliveryPoint[] gerados pelos utilitários nativos em um Scenario para o laboratório.
 */
export function convertDeliveryPointsToScenario(
  points: ReturnType<typeof buildDeliveryPoints>,
  title: string,
  extraInfo?: {
    routeName?: string;
    totalRoutes?: number;
    atCodes?: string[];
    sourceFileName?: string;
  }
): ScenarioImportResult {
  if (points.length === 0) {
    throw new Error(`O romaneio "${title}" não contém pontos com coordenadas geográficas válidas dentro dos limites operacionais.`);
  }

  const rawDeliveries: RawDeliveryInput[] = points.map((point, idx) => {
    const customPointId = (point.packages[0]?.rawData as Record<string, unknown> | undefined)?._pointId as string | undefined;
    const finalPointId = customPointId || point.id;

    return {
      pointId: finalPointId,
      coordinate: { lat: point.lat, lng: point.lng },
      roadProjection: { position: { lat: point.lat, lng: point.lng } },
      estimatedAccessMeters: 0,
      packages: point.packages.map((pkg, pIdx) => ({
        id: pkg.id || `pkg_${idx + 1}_${pIdx + 1}`,
        trackingNumber: pkg.tracking,
        addressRaw: point.address,
        originalIndex: idx + 1,
      })),
      importedSequence: idx + 1,
      notes: point.address || (point.packageCount > 1 ? `${point.packageCount} pacotes` : undefined),
    };
  });

  const totalPackages = points.reduce((acc, p) => acc + p.packageCount, 0);

  const rawRowsFromPackages = points.flatMap((p) => p.packages.map((pkg) => pkg.rawData).filter((r): r is Record<string, unknown> => !!r && typeof r === "object"));
  const inferredAtCodes = extraInfo?.atCodes && extraInfo.atCodes.length > 0 ? extraInfo.atCodes : extractAtCodesFromRows(rawRowsFromPackages);

  const scenario = createIndividualScenario({
    id: `romaneio_${Date.now()}_${title.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
    title: `Romaneio: ${title} (${points.length} paradas, ${totalPackages} pacotes)`,
    deliveries: rawDeliveries,
    endpoints: {
      start: { kind: "free" },
      end: { kind: "free" },
    },
    atCodes: inferredAtCodes.length > 0 ? inferredAtCodes : undefined,
    sourceFileName: extraInfo?.sourceFileName,
  });

  const routeDetail = extraInfo?.routeName
    ? extraInfo.totalRoutes && extraInfo.totalRoutes > 1
      ? ` (Rota "${extraInfo.routeName}" de ${extraInfo.totalRoutes} rotas encontradas)`
      : ` (${extraInfo.routeName})`
    : "";

  return {
    scenario,
    formatDetected: "romaneio-bruto",
    description: `Romaneio bruto "${title}" importado com sucesso via utilitários do sistema: ${points.length} paradas e ${totalPackages} pacotes${routeDetail}. Extremos neutros (livres para simulação).`,
  };
}

/**
 * Constrói um cenário a partir de linhas de romaneio cru reutilizando utilitários do sistema.
 */
export function parseRawRows(rows: Array<Record<string, unknown>>, title = "Romaneio", options?: { sourceFileName?: string }): ScenarioImportResult {
  const atCodes = extractAtCodesFromRows(rows);

  const mappedRows: RowData[] = rows.map((row, idx) => {
    const fields = extractRowFields(row, idx);
    return {
      ...row,
      [COLUMN_NAMES.LATITUDE]: fields.lat,
      [COLUMN_NAMES.LONGITUDE]: fields.lng,
      [COLUMN_NAMES.DESTINATION_ADDRESS]: fields.notes,
      [COLUMN_NAMES.SPX_TN]: fields.tracking,
      _pointId: fields.pointId,
    } as RowData;
  });

  const normalized = normalizeColumnKeys(mappedRows);
  const points = buildDeliveryPoints(normalized);

  if (points.length > 0) {
    return convertDeliveryPointsToScenario(points, title, {
      atCodes: atCodes.length > 0 ? atCodes : undefined,
      sourceFileName: options?.sourceFileName,
    });
  }

  // Fallback resiliente caso as coordenadas estejam fora do Rio (ex: testes sintéticos ou mock)
  const rawDeliveries: RawDeliveryInput[] = [];
  rows.forEach((row, idx) => {
    const { lat, lng, pointId, tracking, notes } = extractRowFields(row, idx);
    if (lat !== undefined && lng !== undefined) {
      rawDeliveries.push({
        pointId,
        coordinate: { lat, lng },
        roadProjection: { position: { lat, lng } },
        estimatedAccessMeters: 0,
        packages: [{ id: tracking }],
        importedSequence: rawDeliveries.length + 1,
        notes: notes || undefined,
      });
    }
  });

  if (rawDeliveries.length === 0) {
    throw new Error("O romaneio importado não contém coordenadas geográficas válidas (colunas de Latitude/Longitude ausentes ou corrompidas).");
  }

  const scenario = createIndividualScenario({
    id: `romaneio_${Date.now()}_${title.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
    title: `Romaneio Bruto: ${title} (${rawDeliveries.length} entregas)`,
    deliveries: rawDeliveries,
    endpoints: {
      start: { kind: "free" },
      end: { kind: "free" },
    },
    atCodes: atCodes.length > 0 ? atCodes : undefined,
    sourceFileName: options?.sourceFileName,
  });

  return {
    scenario,
    formatDetected: "romaneio-bruto",
    description: `Romaneio bruto "${title}" importado com sucesso: ${rawDeliveries.length} entregas geolocalizadas em sequência original neutra.`,
  };
}

/**
 * Processa arquivo de planilha (XLSX, XLS ou CSV) gerando um cenário para o laboratório.
 */
export function parseRawSpreadsheet(arrayBuffer: ArrayBuffer | Uint8Array, fileName = "romaneio.xlsx"): ScenarioImportResult {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(arrayBuffer, { type: "array" });
  } catch (err) {
    throw new Error(`Falha ao ler planilha Excel/CSV: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error("A planilha não possui abas de dados válidas.");
  }

  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const rawData = XLSX.utils.sheet_to_json(worksheet, { defval: "" }) as Array<Record<string, unknown>>;

  if (!rawData || rawData.length === 0) {
    throw new Error(`A aba "${firstSheetName}" da planilha está vazia.`);
  }

  return parseRawRows(rawData, fileName.replace(/\.[^.]+$/, ""), { sourceFileName: fileName });
}

export function parseScenarioJson(jsonString: string, fileName = "arquivo.json"): ScenarioImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch (err) {
    throw new Error(`Arquivo JSON corrompido ou malformatado: ${err instanceof Error ? err.message : String(err)}`);
  }

  // Se o JSON for um array de linhas cruas diretamente
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      throw new Error("Array JSON de romaneio vazio.");
    }
    return parseRawRows(parsed as Array<Record<string, unknown>>, fileName.replace(/\.[^.]+$/, ""));
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Conteúdo JSON inválido (esperado objeto raiz ou array de linhas).");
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

    // 1.1 Constrói as paradas do laboratório (LabStop) a partir do roteiro exportado
    const labStops: LabStop[] = [];
    for (let sIdx = 0; sIdx < stops.length; sIdx++) {
      const stop = stops[sIdx];
      const pointIds = stop.pointIds ?? [];
      const deliveryIds: string[] = [];

      for (const pid of pointIds) {
        deliveryIds.push(`del_${pid}`);
        if (!seenPointIds.has(pid)) {
          seenPointIds.add(pid);
          const pt = pointsMap.get(pid);
          if (pt) {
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

      const stopPackageCount = pointIds.reduce((acc, pid) => {
        const pt = pointsMap.get(pid);
        return acc + (pt?.packageCount ?? pt?.packages?.length ?? 1);
      }, 0);

      labStops.push({
        id: stop.id || `stop_${sIdx + 1}`,
        anchor: stop.vehicleStop ? { position: { lat: stop.vehicleStop.lat, lng: stop.vehicleStop.lng } } : { position: { lat: 0, lng: 0 } },
        deliveryIds,
        packageCount: stopPackageCount,
        kind: deliveryIds.length > 1 ? "grouped" : "singleton",
        importedSequence: stop.order ?? sIdx + 1,
      });
    }

    // 1.2 Adiciona pontos do romaneio não planejados no roteiro exportado ao universo de entregas
    for (const pt of points) {
      if (!seenPointIds.has(pt.id)) {
        seenPointIds.add(pt.id);
        rawDeliveries.push({
          pointId: pt.id,
          coordinate: { lat: pt.lat, lng: pt.lng },
          roadProjection: { position: { lat: pt.lat, lng: pt.lng } },
          estimatedAccessMeters: 0,
          packages: pt.packages?.map((pkg: { id: string }) => ({ id: pkg.id })) ?? [{ id: `pkg_${pt.id}` }],
          importedSequence: rawDeliveries.length + 1,
          notes: pt.address,
        });
      }
    }

    if (rawDeliveries.length === 0) {
      throw new Error(`Roteiro exportado "${routeName}" não contém pontos de entrega válidos.`);
    }

    // 1.3 Extrai o ponto de início do roteiro exportado para permitir alinhamento entre receitas
    const startCoord = payload.route?.startPoint
      ? { lat: payload.route.startPoint.lat, lng: payload.route.startPoint.lng }
      : stops[0]?.vehicleStop
        ? { lat: stops[0].vehicleStop.lat, lng: stops[0].vehicleStop.lng }
        : undefined;

    const startEndpoint: EndpointPolicy | undefined = startCoord
      ? {
          kind: "externalCoordinate",
          externalCoordinate: startCoord,
          roadProjection: { position: startCoord },
        }
      : undefined;

    // 1.4 Cobertura da referência do roteiro exportado
    const plannedDeliveryIds = Array.from(new Set(labStops.flatMap((s) => s.deliveryIds)));
    const plannedSet = new Set(plannedDeliveryIds);
    const unplannedDeliveryIds = rawDeliveries.map((d) => `del_${d.pointId}`).filter((id) => !plannedSet.has(id));

    const isComplete = unplannedDeliveryIds.length === 0 && labStops.length > 0;
    const isPartial = plannedDeliveryIds.length > 0 && unplannedDeliveryIds.length > 0;
    const isEmpty = labStops.length === 0;

    const sourceFileName = payload.meta?.manifestFileName || fileName;

    const referenceRoute: ExportedRouteReference = {
      routeName,
      stops: labStops,
      sequence: labStops.flatMap((s) => s.deliveryIds),
      coverage: {
        plannedDeliveryIds,
        unplannedDeliveryIds,
        isComplete,
        isPartial,
        isEmpty,
        universeDeliveryCount: rawDeliveries.length,
        plannedDeliveryCount: plannedDeliveryIds.length,
        unknownUniverse: stops.length === 0,
      },
      startEndpoint,
      sourceFileName,
      exportedAt: payload.exportedAt,
    };

    const atCodesFromRows = payload.rows ? extractAtCodesFromRows(payload.rows) : [];
    const directAt = payload.meta?.at ? [payload.meta.at.trim()] : [];
    const manifestAt = payload.manifestId && /^AT/i.test(payload.manifestId) ? [payload.manifestId.trim()] : [];
    const combinedAts = Array.from(new Set([...directAt, ...manifestAt, ...atCodesFromRows]));

    const scenario = createIndividualScenario({
      id: `route_${payload.manifestId || Date.now()}_${routeName.replace(/\s+/g, "_")}`,
      title: `Roteiro: ${routeName} (${rawDeliveries.length} entregas)`,
      deliveries: rawDeliveries,
      endpoints: {
        start: startEndpoint ?? { kind: "free" },
        end: { kind: "free" },
      },
      atCodes: combinedAts.length > 0 ? combinedAts : undefined,
      sourceFileName,
      referenceRoute,
      stops: labStops,
    });

    console.info(`[routing-lab] Roteiro exportado "${routeName}" importado com sucesso: ${rawDeliveries.length} entregas (${labStops.length} paradas na referência).`);

    return {
      scenario,
      formatDetected: "eu-roteirizo/roteiro/v1",
      description: `Roteiro exportado "${routeName}" com ${rawDeliveries.length} entregas no universo e ${labStops.length} paradas na referência. Ponto de partida ${startCoord ? "preservado para alinhamento justo" : "livre"}.`,
    };
  }

  // 2. Formato Pacote do Laboratório (eu-roteirizo/lab-experiment/v1 ou v2)
  if (data.format === LAB_EXPERIMENT_PACKAGE_FORMAT || data.format === LAB_EXPERIMENT_PACKAGE_V1_FORMAT || data.format === LAB_EXPERIMENT_PACKAGE_V2_FORMAT) {
    // Delega obrigatoriamente para importExperimentPackage, que valida checksum SHA-256 e integridade estrutural
    const { scenario } = importExperimentPackage(jsonString);
    return {
      scenario,
      formatDetected: String(data.format),
      description: `Pacote de experimento com cenário "${scenario.title}" (${scenario.deliveries.length} entregas).`,
    };
  }

  // 3. Cenário com array 'deliveries' direto
  if (Array.isArray(data.deliveries) && data.deliveries.length > 0) {
    const rawDeliveries = data.deliveries as RawDeliveryInput[];
    const scenario = createIndividualScenario({
      id: (typeof data.id === "string" ? data.id : null) ?? `scenario_${Date.now()}`,
      title: (typeof data.title === "string" ? data.title : null) ?? fileName,
      deliveries: rawDeliveries,
      atCodes: Array.isArray(data.atCodes) ? (data.atCodes as string[]) : undefined,
      sourceFileName: typeof data.sourceFileName === "string" ? data.sourceFileName : fileName,
    });

    return {
      scenario,
      formatDetected: "scenario-json",
      description: `Cenário com ${rawDeliveries.length} entregas.`,
    };
  }

  // 4. Arquivo de Romaneio com array 'rows', 'entregas' ou 'points'
  const candidateRows = Array.isArray(data.rows) ? data.rows : Array.isArray(data.entregas) ? data.entregas : Array.isArray(data.points) ? data.points : null;

  if (candidateRows && candidateRows.length > 0) {
    return parseRawRows(candidateRows as Array<Record<string, unknown>>, fileName.replace(/\.[^.]+$/, ""), { sourceFileName: fileName });
  }

  throw new Error(
    "Formato de arquivo não reconhecido. O laboratório aceita: (1) Planilha de romaneio cru (.xlsx, .xls, .csv); (2) Roteiro exportado do app (.json); (3) Pacote de experimento do laboratório; ou (4) JSON com lista de entregas."
  );
}

/**
 * Função unificada que lê e converte qualquer arquivo suportado (planilhas ou JSON).
 */
export async function parseScenarioFile(file: File): Promise<ScenarioImportResult> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls") || lowerName.endsWith(".csv")) {
    try {
      const result = await processExcelFile(file);
      if (!result.error && result.routes && Object.keys(result.routes).length > 0) {
        const routeNames = Object.keys(result.routes);
        const chosenRoute = routeNames[0];
        const rows = result.routes[chosenRoute];
        const atCodes = extractAtCodesFromRows(rows);
        const points = buildDeliveryPoints(rows);
        if (points.length > 0) {
          return convertDeliveryPointsToScenario(points, file.name.replace(/\.[^.]+$/, ""), {
            routeName: chosenRoute,
            totalRoutes: routeNames.length,
            atCodes: atCodes.length > 0 ? atCodes : undefined,
            sourceFileName: file.name,
          });
        }
      }
    } catch {
      // Fallback gracioso para leitura direta de buffer
    }
    const buffer = await file.arrayBuffer();
    return parseRawSpreadsheet(buffer, file.name);
  }

  if (lowerName.endsWith(".json")) {
    const text = await file.text();
    return parseScenarioJson(text, file.name);
  }

  // Fallback: tenta como texto JSON primeiro, e depois como planilha binária
  try {
    const text = await file.text();
    return parseScenarioJson(text, file.name);
  } catch {
    const buffer = await file.arrayBuffer();
    return parseRawSpreadsheet(buffer, file.name);
  }
}
