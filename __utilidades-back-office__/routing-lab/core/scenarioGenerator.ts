import { haversine } from "../../../src/utils/routing/geo";
import type { Edge, RoadGraph } from "../../../src/utils/routing/graph";
import { sha256 } from "./manifest";
import { assertCoordinate, assertEndpoints, createScenarioFromPoints, type CreationPoint } from "./scenarioCreation";
import type { Coordinate, NormalizedPackage, PathEndpoint, Scenario, ScenarioEndpoints } from "./types";

export const GENERATOR_CONFIG_FORMAT = "eu-roteirizo/lab-generator/v1";
export const GENERATED_SCENARIO_FORMAT = "eu-roteirizo/lab-generated/v1";
export interface GeneratorConfig {
  readonly format: typeof GENERATOR_CONFIG_FORMAT;
  readonly coordinateFormat: "lat-lng";
  readonly coordinateUnits: "degrees";
  readonly distanceUnits: "meters";
  readonly seed: number;
  readonly id: string;
  readonly title: string;
  readonly importedAt?: string;
  readonly atCodes?: readonly string[];
  readonly endpoints?: ScenarioEndpoints;
  readonly points?: readonly CreationPoint[];
  readonly layout?: {
    readonly kind: "grid" | "line" | "random";
    readonly addressCount: number;
    readonly packageCount: number;
    readonly origin: Coordinate;
    readonly spacingMeters: number;
    readonly coincidentEvery?: number;
    readonly estimatedAccessMeters?: number;
  };
  readonly graph?: { readonly direction: "both" | "forward" | "none"; readonly noMotorVehicle?: boolean };
}
export interface GeneratedArtifact {
  readonly format: typeof GENERATED_SCENARIO_FORMAT;
  readonly scenario: Scenario;
  readonly generation: { readonly config: GeneratorConfig; readonly graphSource: "synthetic" | "absent" };
}
export function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label}: esperado objeto.`);
  return value as Record<string, unknown>;
}
function keys(value: Record<string, unknown>, allowed: readonly string[], label: string): void {
  const extra = Object.keys(value).find((key) => !allowed.includes(key));
  if (extra) throw new Error(`${label}: campo desconhecido ${extra}.`);
}
function text(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label}: esperado texto não vazio.`);
  return value;
}
function number(value: unknown, label: string, min: number, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new Error(`${label}: número finito entre ${min} e ${max}.`);
  return value;
}
function integer(value: unknown, label: string, min: number, max: number): number {
  const result = number(value, label, min, max);
  if (!Number.isSafeInteger(result)) throw new Error(`${label}: esperado inteiro.`);
  return result;
}
function coordinate(value: unknown, label: string): Coordinate {
  const obj = object(value, label);
  keys(obj, ["lat", "lng"], label);
  assertCoordinate(obj as unknown as Coordinate, label);
  return { lat: obj.lat as number, lng: obj.lng as number };
}
function projection(value: unknown): PathEndpoint {
  const obj = object(value, "Âncora");
  keys(obj, ["position", "segment", "streetName"], "Âncora");
  coordinate(obj.position, "Âncora.position");
  if (obj.streetName !== undefined) text(obj.streetName, "Âncora.streetName");
  if (obj.segment !== undefined) {
    if (!Array.isArray(obj.segment) || obj.segment.length !== 2) throw new Error("Segmento da âncora requer duas coordenadas.");
    obj.segment.forEach((point) => coordinate(point, "Âncora.segment"));
  }
  return obj as unknown as PathEndpoint;
}
function packages(value: unknown): readonly NormalizedPackage[] {
  if (!Array.isArray(value) || !value.length) throw new Error("packages: esperado array não vazio.");
  return value.map((item) => {
    const pkg = object(item, "Pacote");
    keys(pkg, ["id", "trackingNumber", "sequence", "addressRaw", "locationType", "originalIndex", "deliveryUnitKey"], "Pacote");
    text(pkg.id, "Pacote.id");
    for (const field of ["trackingNumber", "addressRaw", "locationType", "deliveryUnitKey"]) if (pkg[field] !== undefined) text(pkg[field], `Pacote.${field}`);
    for (const field of ["sequence", "originalIndex"]) if (pkg[field] !== undefined) integer(pkg[field], `Pacote.${field}`, 0, Number.MAX_SAFE_INTEGER);
    return pkg as unknown as NormalizedPackage;
  });
}
function creationPoint(value: unknown): CreationPoint {
  const point = object(value, "Ponto");
  keys(point, ["pointId", "lat", "lng", "address", "locationType", "packages", "estimatedAccessMeters", "roadProjection"], "Ponto");
  assertCoordinate(point as unknown as Coordinate);
  for (const field of ["pointId", "address"]) if (point[field] !== undefined) text(point[field], `Ponto.${field}`);
  if (point.locationType !== undefined && point.locationType !== "RESIDENTIAL" && point.locationType !== "COMMERCIAL") throw new Error("Tipo do ponto inválido.");
  if (point.packages !== undefined) packages(point.packages);
  if (point.estimatedAccessMeters !== undefined) number(point.estimatedAccessMeters, "Acesso em metros", 0);
  if (point.roadProjection !== undefined) projection(point.roadProjection);
  return point as unknown as CreationPoint;
}
export function parseGeneratorConfig(value: unknown): GeneratorConfig {
  const config = object(value, "Configuração");
  keys(config, ["format", "coordinateFormat", "coordinateUnits", "distanceUnits", "seed", "id", "title", "importedAt", "atCodes", "endpoints", "points", "layout", "graph"], "Configuração");
  if (config.format !== GENERATOR_CONFIG_FORMAT || config.coordinateFormat !== "lat-lng" || config.coordinateUnits !== "degrees" || config.distanceUnits !== "meters") {
    throw new Error("Declare formato v1, coordinateFormat lat-lng, coordinateUnits degrees e distanceUnits meters.");
  }
  integer(config.seed, "seed", 0, 0xffffffff);
  text(config.id, "id");
  text(config.title, "title");
  if (config.importedAt !== undefined && !Number.isFinite(Date.parse(text(config.importedAt, "importedAt")))) throw new Error("Data inválida.");
  if (config.atCodes !== undefined && (!Array.isArray(config.atCodes) || config.atCodes.some((code) => typeof code !== "string" || !code.trim())))
    throw new Error("atCodes: esperado array de textos.");
  if ((config.points === undefined) === (config.layout === undefined)) throw new Error("Forneça points OU layout.");
  if (config.points !== undefined) {
    if (!Array.isArray(config.points) || config.points.length > 1000) throw new Error("points: até 1000 pontos.");
    config.points.forEach(creationPoint);
    if (config.points.reduce((sum, point) => sum + (point.packages?.length ?? 1), 0) > 10000) throw new Error("Até 10000 pacotes por cenário.");
  }
  if (config.layout !== undefined) {
    const layout = object(config.layout, "Layout");
    keys(layout, ["kind", "addressCount", "packageCount", "origin", "spacingMeters", "coincidentEvery", "estimatedAccessMeters"], "Layout");
    if (!["grid", "line", "random"].includes(String(layout.kind))) throw new Error("Layout desconhecido.");
    const count = integer(layout.addressCount, "addressCount", 0, 1000);
    const total = integer(layout.packageCount, "packageCount", count, 10000);
    if (!count && total) throw new Error("Sem endereços, packageCount deve ser zero.");
    const origin = coordinate(layout.origin, "Origem");
    if (Math.abs(origin.lat) >= 89) throw new Error("Layout métrico requer origem fora da região polar (latitude < 89 graus).");
    number(layout.spacingMeters, "spacingMeters", 0, 100000);
    if (layout.coincidentEvery !== undefined) integer(layout.coincidentEvery, "coincidentEvery", 2, 1000);
    if (layout.estimatedAccessMeters !== undefined) number(layout.estimatedAccessMeters, "estimatedAccessMeters", 0);
  }
  if (config.graph !== undefined) {
    const graph = object(config.graph, "Grafo");
    keys(graph, ["direction", "noMotorVehicle"], "Grafo");
    if (!["both", "forward", "none"].includes(String(graph.direction))) throw new Error("Direção do grafo inválida.");
    if (graph.noMotorVehicle !== undefined && typeof graph.noMotorVehicle !== "boolean") throw new Error("noMotorVehicle: esperado booleano.");
  }
  if (config.endpoints !== undefined) {
    const endpoints = object(config.endpoints, "Extremos");
    keys(endpoints, ["start", "end"], "Extremos");
    for (const side of ["start", "end"]) {
      const endpoint = object(endpoints[side], `Extremo ${side}`);
      if (endpoint.externalCoordinate !== undefined) coordinate(endpoint.externalCoordinate, `Extremo ${side}`);
      if (endpoint.roadProjection !== undefined) projection(endpoint.roadProjection);
    }
  }
  return config as unknown as GeneratorConfig;
}

export function generateScenario(value: unknown): { artifact: GeneratedArtifact; graph: RoadGraph | null } {
  const config = structuredClone(parseGeneratorConfig(value));
  let state = config.seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  let points = config.points;
  if (config.layout) {
    const layout = config.layout;
    const width = Math.max(1, Math.ceil(Math.sqrt(layout.addressCount)));
    const metersPerDegree = (6371000 * Math.PI) / 180;
    const generated: CreationPoint[] = [];
    let sequence = 0;
    for (let index = 0; index < layout.addressCount; index++) {
      const x = layout.kind === "random" ? random() * width : layout.kind === "line" ? index : index % width;
      const y = layout.kind === "random" ? random() * width : layout.kind === "line" ? 0 : Math.floor(index / width);
      const position =
        layout.coincidentEvery && index > 0 && index % layout.coincidentEvery === 0
          ? generated[index - 1]
          : {
              lat: layout.origin.lat + (y * layout.spacingMeters) / metersPerDegree,
              lng: layout.origin.lng + (x * layout.spacingMeters) / (metersPerDegree * Math.cos((layout.origin.lat * Math.PI) / 180)),
            };
      const count = Math.floor(layout.packageCount / layout.addressCount) + (index < layout.packageCount % layout.addressCount ? 1 : 0);
      const pkg = Array.from({ length: count }, (_, offset) => {
        sequence++;
        return {
          id: `pkg_created_${sequence}`,
          trackingNumber: `BRCR${String(sequence).padStart(7, "0")}`,
          sequence,
          addressRaw: `Rua Sintética ${index + 1}, ${index + 1}, Apto ${offset + 1}`,
          locationType: "HOME",
          originalIndex: sequence,
        };
      });
      generated.push({ lat: position.lat, lng: position.lng, packages: pkg, estimatedAccessMeters: layout.estimatedAccessMeters });
    }
    points = generated;
  }
  let scenario = createScenarioFromPoints({
    id: config.id,
    title: config.title,
    importedAt: config.importedAt ?? "2000-01-01T00:00:00.000Z",
    points: points!,
    endpoints: config.endpoints,
    atCodes: config.atCodes,
  });
  let graph: RoadGraph | null = null;
  if (config.graph) {
    graph = { coords: new Map(), adj: new Map() };
    for (const delivery of scenario.deliveries) {
      graph.coords.set(delivery.pointId, delivery.roadProjection.position);
      graph.adj.set(delivery.pointId, []);
    }
    const add = (from: string, to: string) => {
      const edge: Edge = {
        to,
        weight: haversine(graph!.coords.get(from)!, graph!.coords.get(to)!),
        wayName: "Via sintética",
        highway: "residential",
        noMotorVehicle: config.graph!.noMotorVehicle ?? false,
      };
      graph!.adj.get(from)!.push(edge);
    };
    if (config.graph.direction !== "none")
      for (let index = 1; index < scenario.deliveries.length; index++) {
        const from = scenario.deliveries[index - 1].pointId;
        const to = scenario.deliveries[index].pointId;
        add(from, to);
        if (config.graph.direction === "both") add(to, from);
      }
    // Include edges, direction and access flags. A coordinate-only fingerprint cannot distinguish these fixtures.
    scenario = { ...scenario, snapshotId: `synthetic:${config.id}`, snapshotHash: sha256(JSON.stringify(serializeSyntheticGraph(graph))) };
  }
  return { artifact: { format: GENERATED_SCENARIO_FORMAT, scenario, generation: { config, graphSource: graph ? "synthetic" : "absent" } }, graph };
}
export function serializeSyntheticGraph(graph: RoadGraph): { format: string; source: "synthetic"; coords: [string | number, Coordinate][]; adj: [string | number, Edge[]][] } {
  return { format: "eu-roteirizo/synthetic-road-graph/v1", source: "synthetic", coords: [...graph.coords], adj: [...graph.adj] };
}

/** Explicit versioned import; legacy unversioned JSON keeps its existing adapter. */
export function parseGeneratedArtifact(value: unknown): GeneratedArtifact {
  const root = object(value, "Artefato gerado");
  keys(root, ["format", "scenario", "generation"], "Artefato gerado");
  if (root.format !== GENERATED_SCENARIO_FORMAT) throw new Error("Formato gerado desconhecido.");
  const generation = object(root.generation, "Proveniência");
  keys(generation, ["config", "graphSource"], "Proveniência");
  const config = parseGeneratorConfig(generation.config);
  if (generation.graphSource !== (config.graph ? "synthetic" : "absent")) throw new Error("Origem do grafo inconsistente.");
  const expected = generateScenario(config).artifact;
  // Generated data is a fixture, not a hand-edited legacy Scenario. Verify all fields against its recorded input.
  const scenario = object(root.scenario, "Cenário");
  const deliveries = scenario.deliveries;
  if (!Array.isArray(deliveries)) throw new Error("Entregas ausentes.");
  for (const value of deliveries) {
    const d = object(value, "Entrega");
    assertCoordinate(d.coordinate as Coordinate);
    projection(d.roadProjection);
    number(d.estimatedAccessMeters, "Acesso", 0);
    packages(d.packages);
  }
  assertEndpoints(
    scenario.endpoints as ScenarioEndpoints,
    deliveries.map((d) => text(object(d, "Entrega").id, "Entrega.id"))
  );
  // JSON serialization removes undefined optional fields; normalize both sides before comparing.
  const normalized = (input: unknown): unknown => JSON.parse(JSON.stringify(input));
  const stable = (input: unknown): string =>
    JSON.stringify(input, (_key, item: unknown) => {
      if (item && typeof item === "object" && !Array.isArray(item)) return Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)));
      return item;
    });
  if (stable(normalized(scenario)) !== stable(normalized(expected.scenario))) throw new Error("Cenário diverge da configuração de geração registrada.");
  return { format: GENERATED_SCENARIO_FORMAT, scenario: scenario as unknown as Scenario, generation: { config, graphSource: config.graph ? "synthetic" : "absent" } };
}
