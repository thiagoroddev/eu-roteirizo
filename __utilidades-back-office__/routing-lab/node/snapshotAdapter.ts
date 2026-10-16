/**
 * node/snapshotAdapter.ts - Adaptador de malha viária e snapshots para execução CLI em Node.js.
 *
 * Permite instanciar o LocalRoadProvider a partir de grafos serializados ou sintéticos,
 * computando fingerprints SHA-256 estáveis sem depender de infraestrutura de navegador.
 */

import { readFileSync } from "node:fs";
import { buildGraph, type Edge, type NodeId, type NodeTurnRule, type OsmElement, type RoadGraph, type TurnRestrictions, type WayTurnRule } from "../../../src/utils/routing/graph";
import type { LatLng } from "../../../src/types/routing";
import { LocalRoadProvider, type RoadRoutingProvider } from "../providers/localRoadProvider";

export { computeRoadGraphFingerprint } from "../core/manifest";

/**
 * Cria o provedor viário a partir de um grafo ou modo nulo.
 */
export function createRoadProviderFromGraph(graph: RoadGraph | null): RoadRoutingProvider {
  return new LocalRoadProvider(graph);
}

/**
 * Carrega e deserializa um grafo viário OSM a partir de um arquivo JSON.
 */
export function loadRoadGraphFromJson(filePath: string): RoadGraph {
  const content = readFileSync(filePath, "utf8");
  const parsed = JSON.parse(content);

  // Se já for estrutura de RoadGraph serializada com mapas convertidos
  if (parsed.coords && parsed.adj) {
    const coordsMap = new Map<NodeId, LatLng>(Array.isArray(parsed.coords) ? parsed.coords : Object.entries(parsed.coords).map(([k, v]) => [k, v as LatLng]));
    const adjMap = new Map<NodeId, Edge[]>(Array.isArray(parsed.adj) ? parsed.adj : Object.entries(parsed.adj).map(([k, v]) => [k, v as Edge[]]));
    const turnRestrictions: TurnRestrictions | undefined = parsed.turnRestrictions
      ? {
          byNode: new Map<NodeId, NodeTurnRule[]>(Array.isArray(parsed.turnRestrictions.byNode) ? parsed.turnRestrictions.byNode : Object.entries(parsed.turnRestrictions.byNode ?? {})),
          byViaWay: new Map<number, WayTurnRule[]>(
            (Array.isArray(parsed.turnRestrictions.byViaWay) ? parsed.turnRestrictions.byViaWay : Object.entries(parsed.turnRestrictions.byViaWay ?? {})).map(
              ([viaWay, rules]: [string | number, WayTurnRule[]]) => [Number(viaWay), rules]
            )
          ),
        }
      : undefined;
    return {
      coords: coordsMap,
      adj: adjMap,
      isPedestrian: Boolean(parsed.isPedestrian),
      ...(turnRestrictions ? { turnRestrictions } : {}),
    };
  }

  // Se for array de OsmElements ou objeto com elements
  const elements = Array.isArray(parsed) ? parsed : parsed.elements;
  if (Array.isArray(elements)) {
    return buildGraph(elements as OsmElement[]);
  }

  throw new Error(`Formato de grafo viário não reconhecido em: "${filePath}"`);
}
