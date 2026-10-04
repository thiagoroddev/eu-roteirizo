/**
 * browser/scenarioImport.ts - Adaptador inteligente de importação de cenários para o laboratório.
 *
 * Suporta múltiplos formatos:
 * 1. 'eu-roteirizo/roteiro/v1': preserves the configured route as a visual reference.
 *    Executable deliveries and importedOrder come from original rows or points, independently of human stops.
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
import { deliveryUnitKey } from "../../../src/utils/routing/estimates";
import { addressKeyFor } from "../../../src/utils/markers/stopGrouping";
import { normalizeColumnKeys } from "../../../src/utils/normalizeColumns";
import { parseAndValidateRouteJson } from "../../../src/services/routeExport";
import { normalizeRoutingConfig } from "../../../src/types/routing";
import { COLUMN_NAMES } from "../../../src/constants";
import type { RowData } from "../../../src/types";
import type { DeliveryPackage, DeliveryPoint } from "../../../src/types/routing";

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
        cleanKey === "destinationaddress" ||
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
 * Endereço e "Location Type" da linha original do pacote. O app normal classifica cada pacote pelo
 * próprio endereço e usa a coluna como fallback; sem isso o laboratório pinta de Indefinido o que o app
 * mostra como Residencial/Comercial. A chave de atendimento aplica a mesma distinção
 * comercial por complemento usada no cálculo do app.
 */
function packageSourceFields(rawData: unknown, pointAddress: string | undefined): { addressRaw?: string; locationType?: string; deliveryUnitKey: string } {
  const row = rawData && typeof rawData === "object" ? (rawData as Record<string, unknown>) : {};
  const address = row[COLUMN_NAMES.DESTINATION_ADDRESS];
  const locationType = row[COLUMN_NAMES.LOCATION_TYPE];
  return {
    addressRaw: typeof address === "string" && address.trim() ? address : pointAddress,
    ...(typeof locationType === "string" && locationType.trim() ? { locationType } : {}),
    deliveryUnitKey: deliveryUnitKey(row),
  };
}

/**
 * Endereço do laboratório = prédio, como no app (TASK-BG-042). As linhas do mesmo prédio (rua + número,
 * a mesma `addressKeyFor` do mapa do app) viram um endereço só, mesmo com complementos e pinos diferentes;
 * sem rua e número, decide a coordenada. Dois prédios geocodificados no mesmo ponto continuam separados.
 * A coordenada do endereço é a da primeira linha, como no app. O atendimento por tipo e complemento
 * sai da unidade de cada pacote (`deliveryUnitKey`), então nada muda no cálculo além do agrupamento.
 */
export interface BuildingAddress {
  readonly id: string;
  readonly coordinate: { readonly lat: number; readonly lng: number };
  readonly address: string;
  /** Cada pacote com o endereço do ponto de onde veio, para o pacote sem a linha original. */
  readonly packages: readonly { readonly pkg: DeliveryPackage; readonly sourceAddress: string }[];
  /** Pontos de origem (um por coordenada) que entraram no endereço: ligam a referência humana. */
  readonly sourcePointIds: readonly string[];
}

export function groupPointsByBuilding(points: readonly DeliveryPoint[]): BuildingAddress[] {
  const byKey = new Map<string, { id: string; coordinate: { lat: number; lng: number }; address: string; packages: BuildingAddress["packages"][number][]; sourcePointIds: string[] }>();
  const usedIds = new Set<string>();
  const uniqueId = (id: string): string => {
    let candidate = id;
    for (let n = 2; usedIds.has(candidate); n++) candidate = `${id}_${n}`;
    usedIds.add(candidate);
    return candidate;
  };

  for (const point of points) {
    const packages: (DeliveryPackage | undefined)[] = point.packages?.length ? point.packages : [undefined];
    for (const pkg of packages) {
      const row = (pkg?.rawData ?? {}) as RowData;
      const address = String(row[COLUMN_NAMES.DESTINATION_ADDRESS] ?? "").trim() || point.address || "";
      const key = addressKeyFor({ ...row, [COLUMN_NAMES.DESTINATION_ADDRESS]: address }, point.lat, point.lng);
      let group = byKey.get(key);
      if (!group) {
        group = { id: uniqueId(point.id), coordinate: { lat: point.lat, lng: point.lng }, address, packages: [], sourcePointIds: [] };
        byKey.set(key, group);
      }
      if (!group.sourcePointIds.includes(point.id)) group.sourcePointIds.push(point.id);
      if (pkg) group.packages.push({ pkg, sourceAddress: point.address || address });
      if (!group.address) group.address = address;
    }
  }
  return [...byKey.values()];
}

/** Entradas do cenário, uma por endereço, nos três caminhos de importação. */
function addressDeliveryInputs(addresses: readonly BuildingAddress[]): RawDeliveryInput[] {
  return addresses.map((address, idx) => {
    const customPointId = (address.packages[0]?.pkg.rawData as Record<string, unknown> | undefined)?._pointId as string | undefined;
    const packageCount = address.packages.length;
    return {
      pointId: customPointId || address.id,
      coordinate: { ...address.coordinate },
      roadProjection: { position: { ...address.coordinate } },
      estimatedAccessMeters: 0,
      packages: packageCount
        ? address.packages.map(({ pkg, sourceAddress }, pIdx) => ({
            id: pkg.id || `pkg_${idx + 1}_${pIdx + 1}`,
            trackingNumber: pkg.tracking,
            ...packageSourceFields(pkg.rawData, sourceAddress),
            originalIndex: idx + 1,
          }))
        : undefined,
      importedSequence: idx + 1,
      notes: address.address || (packageCount > 1 ? `${packageCount} pacotes` : undefined),
    };
  });
}

/**
 * Converte DeliveryPoint[] gerados pelos utilitários nativos em um Scenario para o laboratório,
 * com um endereço por prédio.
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

  const rawDeliveries = addressDeliveryInputs(groupPointsByBuilding(points));

  const totalPackages = points.reduce((acc, p) => acc + p.packageCount, 0);

  const rawRowsFromPackages = points.flatMap((p) => p.packages.map((pkg) => pkg.rawData).filter((r): r is Record<string, unknown> => !!r && typeof r === "object"));
  const inferredAtCodes = extraInfo?.atCodes && extraInfo.atCodes.length > 0 ? extraInfo.atCodes : extractAtCodesFromRows(rawRowsFromPackages);

  const scenario = createIndividualScenario({
    id: `romaneio_${Date.now()}_${title.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
    title: `Romaneio: ${title} (${rawDeliveries.length} paradas, ${totalPackages} pacotes)`,
    deliveries: rawDeliveries,
    endpoints: {
      start: { kind: "free" },
      end: { kind: "free" },
    },
    atCodes: inferredAtCodes.length > 0 ? inferredAtCodes : undefined,
    sourceFileName: extraInfo?.sourceFileName,
    importOrigin: "raw-manifest",
  });

  const routeDetail = extraInfo?.routeName
    ? extraInfo.totalRoutes && extraInfo.totalRoutes > 1
      ? ` (Rota "${extraInfo.routeName}" de ${extraInfo.totalRoutes} rotas encontradas)`
      : ` (${extraInfo.routeName})`
    : "";

  return {
    scenario,
    formatDetected: "romaneio-bruto",
    description: `Romaneio bruto "${title}" importado com sucesso via utilitários do sistema: ${rawDeliveries.length} endereços e ${totalPackages} pacotes${routeDetail}. Extremos neutros (livres para simulação).`,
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
    // Validate using the normal app contract; legacy unversioned exports retain their existing compatibility path.
    if (data.schema === ROUTE_EXPORT_SCHEMA_V1 && typeof data.manifestId === "string") {
      const validation = parseAndValidateRouteJson(jsonString);
      if (!validation.ok) throw new Error(validation.error);
    }
    const payload = data as unknown as ExportedRoutePayloadV1;
    const routeName = payload.routeName || "Rota Importada";
    const points = payload.points ?? [];
    const stops = payload.route?.stops ?? [];
    const sourceRows = payload.rows?.length ? payload.rows : payload.routes?.[routeName];
    const rowPoints = sourceRows?.length ? buildDeliveryPoints(normalizeColumnKeys(sourceRows)) : [];
    if (sourceRows?.length && rowPoints.length === 0) throw new Error("As linhas originais do roteiro não contêm pontos válidos.");
    const sourcePoints = rowPoints.length ? rowPoints : points;
    const diagnostics: string[] = [];
    const finiteCoordinate = (point: { lat: number; lng: number }) => Number.isFinite(point.lat) && Number.isFinite(point.lng);
    if (sourcePoints.some((point) => !finiteCoordinate(point))) throw new Error("Roteiro contém coordenadas de entrega inválidas.");
    const addresses = groupPointsByBuilding(sourcePoints);
    const addressInputs = addressDeliveryInputs(addresses);
    const base = rowPoints.length
      ? convertDeliveryPointsToScenario(rowPoints, routeName, { sourceFileName: payload.meta?.manifestFileName || fileName }).scenario
      : createIndividualScenario({ id: "route_points", title: routeName, deliveries: addressInputs });
    if (base.deliveries.length === 0) throw new Error("Roteiro exportado não contém pontos de entrega válidos.");
    const locationKey = (point: { lat: number; lng: number }) => point.lat.toFixed(5) + "," + point.lng.toFixed(5);
    const deliveryByPointId = new Map(base.deliveries.map((d) => [d.pointId, d.id]));
    // Ponto do app (um por coordenada) -> endereços do lab (um por prédio); um ponto com dois prédios aponta para os dois.
    const deliveriesBySourcePoint = new Map<string, string[]>();
    addresses.forEach((address, index) => {
      const deliveryId = deliveryByPointId.get(addressInputs[index].pointId);
      if (!deliveryId) return;
      for (const sourcePointId of address.sourcePointIds) {
        const linked = deliveriesBySourcePoint.get(sourcePointId) ?? [];
        if (!linked.includes(deliveryId)) linked.push(deliveryId);
        deliveriesBySourcePoint.set(sourcePointId, linked);
      }
    });
    const sourcePointByLocation = new Map(sourcePoints.map((pt) => [locationKey(pt), pt.id]));
    const appPointById = new Map(points.map((pt) => [pt.id, pt]));
    const resolvePoint = (pid: string): readonly string[] => {
      const appPoint = appPointById.get(pid);
      const linked = deliveriesBySourcePoint.get(pid) ?? (appPoint ? deliveriesBySourcePoint.get(sourcePointByLocation.get(locationKey(appPoint)) ?? "") : undefined);
      if (linked) return linked;
      const byPointId = deliveryByPointId.get(pid);
      return byPointId ? [byPointId] : [];
    };
    const deliveryMap = new Map(base.deliveries.map((d) => [d.id, d]));
    const seenMembers = new Set<string>();
    const seenPointIds = new Set<string>();
    const seenStops = new Set<string>();
    const labStops: LabStop[] = stops.map((stop, index) => {
      if (!stop.vehicleStop || !finiteCoordinate(stop.vehicleStop)) throw new Error("Parada da referência contém âncora inválida.");
      if (!Array.isArray(stop.pointIds)) throw new Error("Parada da referência sem membros válidos.");
      const id = stop.id || "stop_" + (index + 1);
      if (seenStops.has(id)) throw new Error("ID de parada duplicado na referência.");
      seenStops.add(id);
      const deliveryIds: string[] = [];
      for (const pid of stop.pointIds) {
        const resolved = resolvePoint(pid);
        if (resolved.length === 0) {
          diagnostics.push("Ponto da referência ausente do universo: " + pid);
          deliveryIds.push("unresolved_" + pid);
          continue;
        }
        if (seenPointIds.has(pid)) {
          diagnostics.push("Entrega repetida na referência: " + pid);
          deliveryIds.push(...resolved);
          continue;
        }
        seenPointIds.add(pid);
        for (const deliveryId of resolved) {
          // Outro ponto do mesmo prédio na mesma parada: o endereço já está nela.
          if (deliveryIds.includes(deliveryId)) continue;
          if (seenMembers.has(deliveryId)) diagnostics.push("Mesmo prédio em mais de uma parada da referência: " + pid);
          seenMembers.add(deliveryId);
          deliveryIds.push(deliveryId);
        }
      }
      return {
        id,
        anchor: { position: { ...stop.vehicleStop } },
        deliveryIds,
        packageCount: deliveryIds.reduce((sum, id) => sum + (deliveryMap.get(id)?.packages.length ?? 0), 0),
        kind: deliveryIds.length > 1 ? "grouped" : "singleton",
        importedSequence: stop.order ?? index + 1,
      };
    });
    const plannedDeliveryIds = Array.from(seenMembers);
    const unplannedDeliveryIds = base.deliveries.map((d) => d.id).filter((id) => !seenMembers.has(id));
    const startCoord = payload.route?.startPoint;
    if (startCoord && !finiteCoordinate(startCoord)) throw new Error("Início da referência contém coordenadas inválidas.");
    const startEndpoint: EndpointPolicy | undefined = startCoord ? { kind: "externalCoordinate", externalCoordinate: { ...startCoord }, roadProjection: { position: { ...startCoord } } } : undefined;
    const sourceFileName = payload.meta?.manifestFileName || fileName;
    // Keep only presentation fields, not the complete spreadsheet payload, in the human snapshot.
    const presentationPoints = points.length ? points : rowPoints;
    const referenceRoute: ExportedRouteReference = {
      routeName,
      stops: labStops,
      sequence: labStops.flatMap((stop) => stop.deliveryIds),
      coverage: {
        plannedDeliveryIds,
        unplannedDeliveryIds,
        isComplete: unplannedDeliveryIds.length === 0 && labStops.length > 0 && diagnostics.length === 0,
        isPartial: plannedDeliveryIds.length > 0 && (unplannedDeliveryIds.length > 0 || diagnostics.length > 0),
        isEmpty: labStops.length === 0,
        universeDeliveryCount: base.deliveries.length,
        plannedDeliveryCount: plannedDeliveryIds.length,
        unknownUniverse: false,
      },
      startEndpoint,
      sourceFileName,
      exportedAt: payload.exportedAt,
      orderSource: rowPoints.length ? "rows" : "points",
      diagnostics,
      sourceRoute: { ...payload.route, config: normalizeRoutingConfig(payload.route?.config), stops: stops.map((stop) => ({ ...stop, pointIds: [...stop.pointIds] })) },
      sourcePoints: presentationPoints.map((point) => ({
        ...point,
        packages: (point.packages ?? []).map((pkg) => ({
          id: pkg.id,
          tracking: pkg.tracking,
          rawData: {
            [COLUMN_NAMES.DESTINATION_ADDRESS]: pkg.rawData?.[COLUMN_NAMES.DESTINATION_ADDRESS] ?? point.address,
            [COLUMN_NAMES.LOCATION_TYPE]: pkg.rawData?.[COLUMN_NAMES.LOCATION_TYPE] ?? "",
          },
        })),
      })),
    };
    const atCodes = Array.from(
      new Set([
        ...(sourceRows ? extractAtCodesFromRows(sourceRows) : []),
        ...(payload.meta?.at ? [payload.meta.at.trim()] : []),
        ...(payload.manifestId && /^AT/i.test(payload.manifestId) ? [payload.manifestId.trim()] : []),
      ])
    );
    const scenario: Scenario = {
      ...base,
      id: "route_" + (payload.manifestId || Date.now()) + "_" + routeName.replace(/\s+/g, "_"),
      title: "Roteiro: " + routeName + " (" + base.deliveries.length + " entregas)",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      stops: undefined,
      importOrigin: "configured-route",
      referenceRoute,
      sourceFileName,
      atCodes: atCodes.length ? atCodes : undefined,
    };
    return {
      scenario,
      formatDetected: "eu-roteirizo/roteiro/v1",
      description: "Roteiro configurado preservado como referência visual; universo bruto independente com " + base.deliveries.length + " entregas. Extremos das receitas livres.",
    };
  }

  // 2. Formato Pacote do Laboratório (eu-roteirizo/lab-experiment/v1 ou v2)
  if (data.format === LAB_EXPERIMENT_PACKAGE_FORMAT || data.format === LAB_EXPERIMENT_PACKAGE_V1_FORMAT || data.format === LAB_EXPERIMENT_PACKAGE_V2_FORMAT) {
    // Delega obrigatoriamente para importExperimentPackage, que valida checksum SHA-256 e integridade estrutural
    const { scenario } = importExperimentPackage(jsonString);
    return {
      // Legacy experiment packages preserve their saved operational partition; explicit human origins stay isolated.
      scenario: { ...scenario, importOrigin: scenario.importOrigin ?? "lab-experiment" },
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
      importOrigin: "raw-manifest",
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
