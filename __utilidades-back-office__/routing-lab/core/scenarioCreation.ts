import { COLUMN_NAMES } from "../../../src/constants";
import { normalizeAddressImport } from "../../../src/utils/addressImport";
import { createIndividualScenario, type RawDeliveryInput } from "./scenario";
import type { Coordinate, NormalizedPackage, PathEndpoint, Scenario, ScenarioEndpoints } from "./types";

export interface CreationPoint extends Coordinate {
  readonly pointId?: string;
  readonly address?: string;
  readonly locationType?: "RESIDENTIAL" | "COMMERCIAL";
  readonly packages?: readonly NormalizedPackage[];
  readonly estimatedAccessMeters?: number;
  readonly roadProjection?: PathEndpoint;
}

export function assertCoordinate(value: Coordinate, label = "Coordenada"): void {
  if (!value || typeof value !== "object" || !Number.isFinite(value.lat) || !Number.isFinite(value.lng) || Math.abs(value.lat) > 90 || Math.abs(value.lng) > 180) {
    throw new Error(`${label}: latitude/longitude devem ser números finitos em graus, nos limites geográficos.`);
  }
}

export function assertEndpoints(endpoints: ScenarioEndpoints, deliveryIds: readonly string[]): void {
  if (!endpoints || typeof endpoints !== "object") throw new Error("Extremos inválidos.");
  for (const [side, endpoint] of Object.entries(endpoints)) {
    if (side !== "start" && side !== "end") throw new Error(`Extremo desconhecido: ${side}`);
    if (!endpoint || typeof endpoint !== "object") throw new Error(`Extremo ${side} inválido.`);
    if (endpoint.kind === "externalCoordinate") assertCoordinate(endpoint.externalCoordinate!, `Extremo ${side}`);
    else if (endpoint.kind === "fixedDelivery") {
      if (!deliveryIds.includes(endpoint.deliveryId!)) throw new Error(`Extremo ${side} referencia entrega inexistente.`);
    } else if (endpoint.kind !== "free" && !(side === "end" && endpoint.kind === "returnToOrigin")) throw new Error(`Política de extremo ${side} inválida.`);
    if (endpoint.roadProjection) assertCoordinate(endpoint.roadProjection.position, `Âncora do extremo ${side}`);
    const allowed = endpoint.kind === "fixedDelivery" ? ["kind", "deliveryId", "roadProjection"] : endpoint.kind === "externalCoordinate" ? ["kind", "externalCoordinate", "roadProjection"] : ["kind"];
    if (Object.keys(endpoint).some((key) => !allowed.includes(key))) throw new Error(`Campos conflitantes no extremo ${side}.`);
  }
  if (!endpoints.start || !endpoints.end) throw new Error("Declare início e fim.");
  if (deliveryIds.length > 1 && endpoints.start.kind === "fixedDelivery" && endpoints.end.kind === "fixedDelivery" && endpoints.start.deliveryId === endpoints.end.deliveryId) {
    throw new Error("Mesma entrega fixada no início e fim: use returnToOrigin.");
  }
}

/** Pure creation used by map clicks and Node. Network validation and clocks belong to adapters. */
export function createScenarioFromPoints(options: {
  readonly id: string;
  readonly title: string;
  readonly importedAt: string;
  readonly points: readonly CreationPoint[];
  readonly endpoints?: ScenarioEndpoints;
  readonly atCodes?: readonly string[];
}): Scenario {
  if (!options.id.trim() || !Number.isFinite(Date.parse(options.importedAt))) throw new Error("Identidade/data de criação inválida.");
  const packageIds = new Set<string>();
  const pointIds = new Set<string>();
  const inputs: RawDeliveryInput[] = options.points.map((point, index) => {
    assertCoordinate(point, `Ponto #${index + 1}`);
    if (point.roadProjection) assertCoordinate(point.roadProjection.position, `Âncora #${index + 1}`);
    if (point.estimatedAccessMeters !== undefined && (!Number.isFinite(point.estimatedAccessMeters) || point.estimatedAccessMeters < 0))
      throw new Error("Acesso deve ser finito, não negativo, em metros.");
    const pointId = point.pointId?.trim() ?? String(index + 1);
    if (!pointId || pointIds.has(pointId)) throw new Error("PointId vazio ou duplicado na criação.");
    pointIds.add(pointId);
    const commercial = point.locationType === "COMMERCIAL";
    const complement = commercial ? `Loja ${index + 1}` : `Apto ${(index + 1) * 10}`;
    const fallback = commercial ? `Rua Comercial ${index + 1}, ${index + 1}, Loja ${index + 1}` : `Rua Residencial ${index + 1}, ${index + 1}, Apto ${(index + 1) * 10}`;
    const address = point.address?.includes(",") ? point.address : fallback;
    const packages = point.packages ?? [
      {
        id: `pkg_created_${index + 1}`,
        trackingNumber: `BRCR${String(index + 1).padStart(7, "0")}`,
        sequence: index + 1,
        addressRaw: address,
        locationType: commercial ? "OFFICE" : "HOME",
        originalIndex: index + 1,
      },
    ];
    if (!packages.length) throw new Error("Ponto criado precisa conter ao menos um pacote.");
    for (const pkg of packages) {
      if (!pkg.id?.trim() || pkg.id !== pkg.id.trim() || packageIds.has(pkg.id)) throw new Error("ID de pacote vazio ou duplicado na criação.");
      packageIds.add(pkg.id);
    }
    return {
      pointId,
      coordinate: { lat: point.lat, lng: point.lng },
      roadProjection: point.roadProjection,
      estimatedAccessMeters: point.estimatedAccessMeters,
      packages: packages.map((pkg) => ({ ...pkg, addressRaw: pkg.addressRaw || address })),
      notes: complement,
      importedSequence: index + 1,
    };
  });
  // Use the app's canonical identity AND pin selection. Coordinate coincidence is not identity.
  const owners: number[] = [];
  const rows = inputs.flatMap((input, index) =>
    input.packages!.map((pkg) => {
      owners.push(index);
      return {
        [COLUMN_NAMES.DESTINATION_ADDRESS]: pkg.addressRaw!,
        [COLUMN_NAMES.SPX_TN]: pkg.id,
        [COLUMN_NAMES.LOCATION_TYPE]: pkg.locationType ?? "",
        [COLUMN_NAMES.LATITUDE]: input.coordinate.lat,
        [COLUMN_NAMES.LONGITUDE]: input.coordinate.lng,
      };
    })
  );
  const canonical = normalizeAddressImport(rows);
  const ownerAddresses = new Map<number, string>();
  for (const address of canonical.addresses)
    for (const occurrence of address.occurrences) {
      const owner = owners[occurrence.index];
      if (ownerAddresses.has(owner) && ownerAddresses.get(owner) !== address.id) throw new Error("Um ponto contém pacotes de endereços diferentes.");
      ownerAddresses.set(owner, address.id);
    }
  const grouped: RawDeliveryInput[] = canonical.addresses.map((address) => {
    const first = inputs[owners[address.occurrences[0].index]];
    const sourceIndices = [...new Set(address.occurrences.map((occurrence) => owners[occurrence.index]))];
    // Conflicting access/anchors for the same building cannot be silently discarded.
    for (const index of sourceIndices) {
      const other = inputs[index];
      if ((other.estimatedAccessMeters ?? 0) !== (first.estimatedAccessMeters ?? 0) || JSON.stringify(other.roadProjection) !== JSON.stringify(first.roadProjection)) {
        throw new Error("Mesmo endereço com acessos/âncoras conflitantes; forneça um ponto com todos os pacotes.");
      }
    }
    return {
      ...first,
      coordinate: address.pin ?? first.coordinate,
      packages: address.occurrences.map((occurrence) => {
        const input = inputs[owners[occurrence.index]];
        return input.packages!.find((pkg) => pkg.id === occurrence.tracking)!;
      }),
    };
  });
  const scenario = createIndividualScenario({
    id: options.id,
    title: options.title.trim() || `Romaneio Criado (${grouped.length} paradas)`,
    importedAt: options.importedAt,
    importOrigin: "synthetic",
    deliveries: grouped,
    endpoints: options.endpoints,
    atCodes: options.atCodes,
  });
  assertEndpoints(
    scenario.endpoints,
    scenario.deliveries.map((delivery) => delivery.id)
  );
  return scenario;
}
