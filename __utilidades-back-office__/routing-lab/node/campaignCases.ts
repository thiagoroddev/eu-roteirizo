import { createIndividualScenario, type RawDeliveryInput } from "../core/scenario";
import type { Scenario } from "../core/types";
import fc from "fast-check";
import type { NodeId, RoadGraph } from "../../../src/utils/routing/graph";

export interface PackageConservationCase {
  readonly scenario: Scenario;
  readonly sourcePackageIds: readonly string[];
  readonly canonicalPointCount: number;
}

export function makePackageConservationCase(packagesPerAddress: readonly number[]): PackageConservationCase {
  if (!packagesPerAddress.length || packagesPerAddress.some((count) => !Number.isInteger(count) || count < 1 || count > 50)) {
    throw new Error("Cada endereço precisa ter de 1 a 50 pacotes.");
  }

  const sourcePackageIds: string[] = [];
  const rawDeliveries: RawDeliveryInput[] = [];
  packagesPerAddress.forEach((count, addressIndex) => {
    const streetNumber = String(200 + addressIndex);
    const pointId = "rua-sintetica-" + (addressIndex + 1) + "-" + streetNumber;
    const coordinate = { lat: -23 + addressIndex / 1000, lng: -46 - addressIndex / 1000 };
    for (let packageIndex = 0; packageIndex < count; packageIndex++) {
      const packageId = "pkg-e1-" + (addressIndex + 1) + "-" + (packageIndex + 1);
      sourcePackageIds.push(packageId);
      rawDeliveries.push({
        pointId,
        coordinate,
        packages: [
          {
            id: packageId,
            trackingNumber: "SYN-E1-" + (addressIndex + 1) + "-" + (packageIndex + 1),
            addressRaw: "Rua Sintética " + (addressIndex + 1) + ", " + streetNumber,
            originalIndex: sourcePackageIds.length,
            deliveryUnitKey: pointId,
          },
        ],
      });
    }
  });

  const scenario = createIndividualScenario({
    id: "campaign-e1-package-conservation",
    title: "Conservação sintética por endereço canônico",
    importedAt: "2026-10-11T00:00:00.000Z",
    deliveries: rawDeliveries,
  });
  return {
    scenario,
    sourcePackageIds,
    canonicalPointCount: new Set(rawDeliveries.map((delivery) => delivery.pointId)).size,
  };
}

export type TopologyCaseKind = "oneway-reverse" | "node-no" | "node-only" | "via-way-no" | "via-way-only" | "unrestricted";

/** Plain serializable input: fast-check counterexamples can be written directly to the replay artifact. */
export interface TopologyCaseInput {
  readonly kind: TopologyCaseKind;
  readonly weights: readonly number[];
}

interface SyntheticEdge {
  readonly from: NodeId;
  readonly to: NodeId;
  readonly weight: number;
  readonly wayId: number;
  readonly wayName: string;
}

export interface BuiltTopologyCase {
  readonly input: TopologyCaseInput;
  readonly graph: RoadGraph;
  readonly unrestrictedGraph: RoadGraph;
  readonly start: NodeId;
  readonly goal: NodeId;
  readonly blockedControlPath: readonly NodeId[] | null;
  readonly forwardControl: { readonly start: NodeId; readonly goal: NodeId } | null;
  readonly edges: readonly SyntheticEdge[];
}

const cloneGraph = (graph: RoadGraph): RoadGraph => ({
  coords: new Map(graph.coords),
  adj: new Map([...graph.adj].map(([from, edges]) => [from, edges.map((edge) => ({ ...edge }))])),
  ...(graph.isPedestrian !== undefined ? { isPedestrian: graph.isPedestrian } : {}),
  ...(graph.turnRestrictions
    ? {
        turnRestrictions: {
          byNode: new Map([...graph.turnRestrictions.byNode].map(([node, rules]) => [node, rules.map((rule) => ({ ...rule }))])),
          byViaWay: new Map([...graph.turnRestrictions.byViaWay].map(([way, rules]) => [way, rules.map((rule) => ({ ...rule }))])),
        },
      }
    : {}),
});

const positiveWeight = (weights: readonly number[], index: number): number => {
  const value = weights[index];
  if (!Number.isInteger(value) || value === undefined || value < 1 || value > 31) {
    throw new Error("Os pesos sintéticos precisam ser inteiros de 1 a 31.");
  }
  return value;
};

const nodes = ["s", "a", "b", "x", "g"] as const;
const coordinates = (): Map<NodeId, { lat: number; lng: number }> => new Map(nodes.map((id) => [id, { lat: 0, lng: 0 }]));

function graphFromEdges(edges: readonly SyntheticEdge[], restrictions?: RoadGraph["turnRestrictions"]): RoadGraph {
  const adj = new Map<NodeId, { to: NodeId; weight: number; wayId: number; wayName: string }[]>();
  for (const node of nodes) adj.set(node, []);
  for (const edge of edges) adj.get(edge.from)!.push({ to: edge.to, weight: edge.weight, wayId: edge.wayId, wayName: edge.wayName });
  return { coords: coordinates(), adj, ...(restrictions ? { turnRestrictions: restrictions } : {}) };
}

/** Builds bounded directed fixtures with a known legal alternative and a discriminating restriction control. */
export function buildTopologyCase(input: TopologyCaseInput): BuiltTopologyCase {
  if (input.weights.length !== 6) throw new Error("Cada caso topológico exige seis pesos sintéticos.");
  const w = input.weights.map((_, index) => positiveWeight(input.weights, index));
  const low = (index: number): number => 1 + (w[index]! % 5);
  const high = (index: number): number => 20 + w[index]!;
  let edges: SyntheticEdge[];
  let restrictions: RoadGraph["turnRestrictions"];
  let start: NodeId = "s";
  let goal: NodeId = "g";
  let blockedControlPath: readonly NodeId[] | null = null;
  let forwardControl: { start: NodeId; goal: NodeId } | null = null;

  if (input.kind === "oneway-reverse") {
    edges = [{ from: "s", to: "g", weight: low(0), wayId: 10, wayName: "synthetic-oneway" }];
    start = "g";
    goal = "s";
    forwardControl = { start: "s", goal: "g" };
  } else if (input.kind === "node-no" || input.kind === "node-only" || input.kind === "unrestricted") {
    edges = [
      { from: "s", to: "a", weight: low(0), wayId: 10, wayName: "incoming" },
      { from: "a", to: "g", weight: low(1), wayId: 20, wayName: "shortcut" },
      { from: "a", to: "x", weight: high(2), wayId: 30, wayName: "detour" },
      { from: "x", to: "g", weight: high(3), wayId: 40, wayName: "detour-exit" },
    ];
    if (input.kind === "node-no") {
      restrictions = { byNode: new Map([["a", [{ fromWay: 10, toWay: 20, only: false }]]]), byViaWay: new Map() };
      blockedControlPath = ["s", "a", "g"];
    } else if (input.kind === "node-only") {
      restrictions = { byNode: new Map([["a", [{ fromWay: 10, toWay: 30, only: true }]]]), byViaWay: new Map() };
      blockedControlPath = ["s", "a", "g"];
    }
  } else {
    const directExitWeight = input.kind === "via-way-only" ? high(2) : low(2);
    const detourWeight = input.kind === "via-way-only" ? low(3) : high(3);
    const detourExitWeight = input.kind === "via-way-only" ? low(4) : high(4);
    edges = [
      { from: "s", to: "a", weight: low(0), wayId: 10, wayName: "incoming" },
      { from: "a", to: "b", weight: low(1), wayId: 20, wayName: "via-way" },
      { from: "b", to: "g", weight: directExitWeight, wayId: 40, wayName: "direct-exit" },
      { from: "b", to: "x", weight: detourWeight, wayId: 30, wayName: "alternate-exit" },
      { from: "x", to: "g", weight: detourExitWeight, wayId: 50, wayName: "alternate-final" },
    ];
    restrictions = {
      byNode: new Map(),
      byViaWay: new Map([[20, [{ fromWay: 10, viaWay: 20, toWay: 40, only: input.kind === "via-way-only" }]]]),
    };
    blockedControlPath = input.kind === "via-way-only" ? ["s", "a", "b", "x", "g"] : ["s", "a", "b", "g"];
  }

  const graph = graphFromEdges(edges, restrictions);
  const unrestrictedGraph = graphFromEdges(edges);
  return { input, graph, unrestrictedGraph, start, goal, blockedControlPath, forwardControl, edges };
}

const topologyWeights = fc.array(fc.integer({ min: 1, max: 31 }), { minLength: 6, maxLength: 6 });

export const topologyCaseArbitrary = fc.record({
  kind: fc.constantFrom<TopologyCaseKind>("oneway-reverse", "node-no", "node-only", "via-way-no", "via-way-only", "unrestricted"),
  weights: topologyWeights,
});

export const restrictedTopologyCaseArbitrary = fc.record({
  kind: fc.constantFrom<TopologyCaseKind>("node-no", "node-only", "via-way-no", "via-way-only"),
  weights: topologyWeights,
});

export interface EdgeRemovalCaseInput {
  readonly topology: TopologyCaseInput;
  readonly edgeIndex: number;
}

export const edgeRemovalCaseArbitrary = topologyCaseArbitrary.chain((topology) => {
  const edgeCount = topology.kind === "oneway-reverse" ? 1 : topology.kind.startsWith("via-way") ? 5 : 4;
  return fc.integer({ min: 0, max: edgeCount - 1 }).map((edgeIndex) => ({ topology, edgeIndex }));
});

export function removeTopologyEdge(testCase: BuiltTopologyCase, edgeIndex: number): RoadGraph {
  const removed = testCase.edges[edgeIndex];
  if (!removed) throw new Error("Índice de aresta sintética fora do grafo.");
  const graph = cloneGraph(testCase.graph);
  graph.adj.set(
    removed.from,
    (graph.adj.get(removed.from) ?? []).filter((edge) => !(edge.to === removed.to && edge.wayId === removed.wayId))
  );
  return graph;
}
