import { GENERATED_SCENARIO_FORMAT, parseGeneratedArtifact } from "../core/scenarioGenerator";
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
import { normalizeColumnKeys } from "../../../src/utils/normalizeColumns";
import { parseAndValidateRouteJson } from "../../../src/services/routeExport";
import { normalizeRoutingConfig } from "../../../src/types/routing";
import { normalizeAddressImport, type AddressImportResult } from "../../../src/utils/addressImport";
import { addressDeliveryUnitKey } from "../../../src/utils/addressDelivery";
import { migrateAddressRoute } from "../../../src/utils/routing/migrateAddressRoute";
import { COLUMN_NAMES } from "../../../src/constants";
import type { RowData } from "../../../src/types";
import type { DeliveryPoint } from "../../../src/types/routing";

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
 * Endereço e "Location Type" da linha original do pacote. O tipo exibido nos popups continua vindo da
 * coluna, como no app (limitação conhecida até a F4a/F4b da BG-049); o atendimento usa a chave da F1.
 */
function packageSourceFields(row: RowData, pointAddress: string | undefined): { addressRaw?: string; locationType?: string } {
  const address = row[COLUMN_NAMES.DESTINATION_ADDRESS];
  const locationType = row[COLUMN_NAMES.LOCATION_TYPE];
  return {
    addressRaw: typeof address === "string" && address.trim() ? address : pointAddress,
    ...(typeof locationType === "string" && locationType.trim() ? { locationType } : {}),
  };
}

/**
 * Linhas de pontos do app (TASK-BG-055): cada pacote vira a linha dele, com a coordenada do ponto, o endereço do
 * ponto quando a linha não tem, e o rastreio (ou o id do pacote, que é o rastreio no app). Os pontos devolvidos
 * guardam os ids originais apontando para essas linhas, para os aliases da F1 ligarem roteiros antigos.
 */
function rowsFromPoints(points: readonly DeliveryPoint[]): { rows: RowData[]; legacy: DeliveryPoint[] } {
  const rows: RowData[] = [];
  const legacy = points.map((point) => {
    const sources = point.packages?.length ? point.packages : [undefined];
    const packages = sources.map((pkg, index) => {
      const raw = (pkg?.rawData ?? {}) as RowData;
      const tracking = String(raw[COLUMN_NAMES.SPX_TN] ?? "").trim() || pkg?.tracking || pkg?.id || "";
      const row: RowData = {
        ...raw,
        [COLUMN_NAMES.LATITUDE]: point.lat,
        [COLUMN_NAMES.LONGITUDE]: point.lng,
        [COLUMN_NAMES.DESTINATION_ADDRESS]: String(raw[COLUMN_NAMES.DESTINATION_ADDRESS] ?? "").trim() || point.address || "",
        [COLUMN_NAMES.SPX_TN]: tracking,
      };
      rows.push(row);
      return { id: pkg?.id ?? `${point.id}_${index}`, ...(tracking ? { tracking } : {}), rawData: row };
    });
    return { ...point, packageCount: packages.length, packages };
  });
  return { rows, legacy };
}

/** Pacotes sem localização: não entram no universo executável, mas são contados (lista na F4b). */
const unlocatedPackageCount = (imported: AddressImportResult): number => imported.pending.reduce((sum, address) => sum + address.occurrences.length, 0);

/**
 * Entradas do cenário: um endereço canônico do app por entrega (TASK-BG-055, F3 da BG-049), no pino dele,
 * com todas as ocorrências. Rua + número decide; proximidade nunca junta (`utils/addressImport.ts`).
 */
function canonicalDeliveryInputs(imported: AddressImportResult): RawDeliveryInput[] {
  return imported.addresses
    .filter((address) => address.pin)
    .map((address, idx) => ({
      pointId: address.id,
      coordinate: { ...address.pin! },
      roadProjection: { position: { ...address.pin! } },
      estimatedAccessMeters: 0,
      packages: address.occurrences.map((occurrence) => ({
        id: occurrence.packageId,
        trackingNumber: occurrence.tracking,
        ...packageSourceFields(occurrence.row, address.displayAddress),
        // A mesma unidade de atendimento do app (pointDeliverySeconds sobre o endereço canônico).
        deliveryUnitKey: addressDeliveryUnitKey(address.id, occurrence.locationType, occurrence.complement),
        originalIndex: idx + 1,
      })),
      importedSequence: idx + 1,
      notes: address.displayAddress || (address.occurrences.length > 1 ? `${address.occurrences.length} pacotes` : undefined),
    }));
}

/** Cenário de romaneio sobre os endereços canônicos de uma importação. */
function scenarioFromImport(
  imported: AddressImportResult,
  title: string,
  extraInfo?: {
    routeName?: string;
    totalRoutes?: number;
    atCodes?: string[];
    sourceFileName?: string;
  }
): ScenarioImportResult {
  if (imported.points.length === 0) {
    throw new Error(`O romaneio "${title}" não contém pontos com coordenadas geográficas válidas dentro dos limites operacionais.`);
  }

  const rawDeliveries = canonicalDeliveryInputs(imported);
  const totalPackages = rawDeliveries.reduce((acc, delivery) => acc + (delivery.packages?.length ?? 0), 0);
  const unlocated = unlocatedPackageCount(imported);

  const rawRows = imported.addresses.flatMap((address) => address.occurrences.map((occurrence) => occurrence.row as Record<string, unknown>));
  const inferredAtCodes = extraInfo?.atCodes && extraInfo.atCodes.length > 0 ? extraInfo.atCodes : extractAtCodesFromRows(rawRows);

  const scenario: Scenario = {
    ...createIndividualScenario({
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
    }),
    // Shown in the scenario editor, so nothing disappears silently in the lab either (TASK-BG-057).
    ...(unlocated > 0 ? { unlocatedPackageCount: unlocated } : {}),
  };

  const routeDetail = extraInfo?.routeName
    ? extraInfo.totalRoutes && extraInfo.totalRoutes > 1
      ? ` (Rota "${extraInfo.routeName}" de ${extraInfo.totalRoutes} rotas encontradas)`
      : ` (${extraInfo.routeName})`
    : "";
  const unlocatedDetail = unlocated > 0 ? ` ${unlocated} ${unlocated === 1 ? "pacote sem localização ficou" : "pacotes sem localização ficaram"} fora do universo.` : "";

  return {
    scenario,
    formatDetected: "romaneio-bruto",
    description: `Romaneio bruto "${title}" importado com sucesso via utilitários do sistema: ${rawDeliveries.length} endereços e ${totalPackages} pacotes${routeDetail}. Extremos neutros (livres para simulação).${unlocatedDetail}`,
  };
}

/**
 * Converte DeliveryPoint[] (do app ou de um roteiro exportado) num Scenario do laboratório, sobre os
 * endereços canônicos do app.
 */
export function convertDeliveryPointsToScenario(
  points: readonly DeliveryPoint[],
  title: string,
  extraInfo?: {
    routeName?: string;
    totalRoutes?: number;
    atCodes?: string[];
    sourceFileName?: string;
  }
): ScenarioImportResult {
  const { rows, legacy } = rowsFromPoints(points);
  return scenarioFromImport(normalizeAddressImport(rows, legacy), title, extraInfo);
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

  const imported = normalizeAddressImport(normalizeColumnKeys(mappedRows));

  if (imported.points.length > 0) {
    return scenarioFromImport(imported, title, {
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

  if (data.format === GENERATED_SCENARIO_FORMAT) {
    const { scenario } = parseGeneratedArtifact(data);
    return { scenario, formatDetected: GENERATED_SCENARIO_FORMAT, description: `Cenário sintético reproduzível: ${scenario.deliveries.length} endereços.` };
  }
  if (typeof data.format === "string" && data.format.startsWith("eu-roteirizo/lab-generated/")) throw new Error("Versão de cenário gerado não suportada.");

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
    const finiteCoordinate = (point: { lat: number; lng: number }) => Number.isFinite(point.lat) && Number.isFinite(point.lng);
    if (points.some((point) => !finiteCoordinate(point))) throw new Error("Roteiro contém coordenadas de entrega inválidas.");

    // Universo = endereços canônicos do app (TASK-BG-055), das linhas originais ou, sem elas, dos pacotes dos pontos.
    const fromPoints = sourceRows?.length ? null : rowsFromPoints(points);
    const universe = sourceRows?.length ? normalizeAddressImport(normalizeColumnKeys(sourceRows)) : normalizeAddressImport(fromPoints!.rows, fromPoints!.legacy);
    if (sourceRows?.length && universe.points.length === 0) throw new Error("As linhas originais do roteiro não contêm pontos válidos.");
    const base = scenarioFromImport(universe, routeName, { sourceFileName: payload.meta?.manifestFileName || fileName }).scenario;
    if (base.deliveries.length === 0) throw new Error("Roteiro exportado não contém pontos de entrega válidos.");

    for (const [index, stop] of stops.entries()) {
      if (!stop.vehicleStop || !finiteCoordinate(stop.vehicleStop)) throw new Error("Parada da referência contém âncora inválida.");
      if (!Array.isArray(stop.pointIds)) throw new Error("Parada da referência sem membros válidos.");
      if (stops.findIndex((other, otherIndex) => (other.id || "stop_" + (otherIndex + 1)) === (stop.id || "stop_" + (index + 1))) !== index) throw new Error("ID de parada duplicado na referência.");
    }

    // Pontos do app que os aliases das linhas não alcançam (ids de outra origem): pelo pacote, depois pela coordenada.
    const locationKey = (point: { lat: number; lng: number }) => point.lat.toFixed(5) + "," + point.lng.toFixed(5);
    const addressByPackage = new Map<string, string>();
    const addressesByLocation = new Map<string, string[]>();
    for (const address of universe.addresses) {
      for (const occurrence of address.occurrences) {
        addressByPackage.set(occurrence.packageId, address.id);
        if (occurrence.tracking) addressByPackage.set(occurrence.tracking, address.id);
        if (!occurrence.coordinate) continue;
        const atLocation = addressesByLocation.get(locationKey(occurrence.coordinate)) ?? [];
        if (!atLocation.includes(address.id)) atLocation.push(address.id);
        addressesByLocation.set(locationKey(occurrence.coordinate), atLocation);
      }
    }
    const knownIds = new Set(universe.addresses.map((address) => address.id));
    const aliases = { ...universe.aliases };
    for (const point of points) {
      if (aliases[point.id] || knownIds.has(point.id)) continue;
      const byPackage = [...new Set((point.packages ?? []).map((pkg) => addressByPackage.get(pkg.tracking ?? pkg.id)).filter((id): id is string => !!id))];
      const linked = byPackage.length ? byPackage : (addressesByLocation.get(locationKey(point)) ?? []);
      if (linked.length) aliases[point.id] = linked;
    }

    // O roteiro humano passa pela mesma conversão do app (F2a): o endereço fica na 1ª parada que o planeja.
    const exportedRoute = payload.route ?? { id: routeName, startPoint: null, stops: [], config: normalizeRoutingConfig(undefined), createdAt: payload.exportedAt ?? "" };
    const migration = migrateAddressRoute({ ...exportedRoute, stops }, { ...universe, aliases });
    const diagnostics: string[] = [];
    const migrationWarnings: string[] = [];
    // Id repetido literalmente é erro do dado; pinos diferentes do mesmo prédio são só junção.
    const seenLegacyIds = new Set<string>();
    for (const stop of stops) {
      for (const pid of stop.pointIds) {
        if (seenLegacyIds.has(pid)) diagnostics.push("Entrega repetida na referência: " + pid);
        seenLegacyIds.add(pid);
      }
    }
    for (const { stopId, pointId, reason } of migration.report.unresolved) {
      const text = reason === "unknown" ? "Ponto da referência ausente do universo: " + pointId : "Ponto da referência sem endereço localizado: " + pointId;
      if (stopId === null) migrationWarnings.push(text + " (ignorado)");
      else diagnostics.push(text);
    }
    for (const { keptInStopId, droppedFromStopId } of migration.report.duplicatePlanned) {
      migrationWarnings.push(`Mesmo prédio em mais de uma parada: mantido na parada ${keptInStopId}, retirado da ${droppedFromStopId}.`);
    }
    for (const { id } of migration.report.removedStops) migrationWarnings.push(`Parada ${id} ficou sem endereço na conversão e saiu.`);
    for (const addressId of migration.report.plannedAndIgnored) migrationWarnings.push(`Endereço planejado e ignorado ficou planejado: ${addressId}.`);

    const deliveryByPointId = new Map(base.deliveries.map((d) => [d.pointId, d.id]));
    const deliveryMap = new Map(base.deliveries.map((d) => [d.id, d]));
    const labStops: LabStop[] = migration.route.stops.map((stop, index) => {
      const deliveryIds = stop.pointIds.map((pid) => deliveryByPointId.get(pid)).filter((id): id is string => !!id);
      // Membro que nada resolve continua visível à avaliação (fora do universo), nunca some calado.
      for (const unresolved of migration.report.unresolved) if (unresolved.stopId === stop.id) deliveryIds.push("unresolved_" + unresolved.pointId);
      return {
        id: stop.id || "stop_" + (index + 1),
        anchor: { position: { ...stop.vehicleStop } },
        deliveryIds,
        packageCount: deliveryIds.reduce((sum, id) => sum + (deliveryMap.get(id)?.packages.length ?? 0), 0),
        kind: deliveryIds.length > 1 ? "grouped" : "singleton",
        importedSequence: stop.order ?? index + 1,
      };
    });
    const planned = new Set(labStops.flatMap((stop) => stop.deliveryIds).filter((id) => deliveryMap.has(id)));
    const plannedDeliveryIds = Array.from(planned);
    const unplannedDeliveryIds = base.deliveries.map((d) => d.id).filter((id) => !planned.has(id));
    const startCoord = payload.route?.startPoint;
    if (startCoord && !finiteCoordinate(startCoord)) throw new Error("Início da referência contém coordenadas inválidas.");
    const startEndpoint: EndpointPolicy | undefined = startCoord ? { kind: "externalCoordinate", externalCoordinate: { ...startCoord }, roadProjection: { position: { ...startCoord } } } : undefined;
    const sourceFileName = payload.meta?.manifestFileName || fileName;
    // Keep only presentation fields, not the complete spreadsheet payload, in the human snapshot.
    const presentationPoints = points.length ? points : universe.points;
    const referenceRoute: ExportedRouteReference = {
      routeName,
      stops: labStops,
      sequence: labStops.flatMap((stop) => stop.deliveryIds),
      coverage: {
        plannedDeliveryIds,
        unplannedDeliveryIds,
        // Avisos de conversão não tiram a completude; só problemas de cobertura (TASK-BG-055).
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
      orderSource: sourceRows?.length ? "rows" : "points",
      diagnostics,
      migrationWarnings,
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
        const imported = normalizeAddressImport(rows);
        if (imported.points.length > 0) {
          return scenarioFromImport(imported, file.name.replace(/\.[^.]+$/, ""), {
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
