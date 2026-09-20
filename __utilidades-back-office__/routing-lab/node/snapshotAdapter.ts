/**
 * node/snapshotAdapter.ts - Adaptador de malha viária e snapshots para execução CLI em Node.js.
 *
 * Permite instanciar o LocalRoadProvider a partir de grafos serializados ou sintéticos,
 * computando fingerprints SHA-256 estáveis sem depender de infraestrutura de navegador.
 */

import type { RoadGraph } from "../../../src/utils/routing/graph";
import { LocalRoadProvider, type RoadRoutingProvider } from "../providers/localRoadProvider";
import { sha256 } from "../core/manifest";

/**
 * Computa um fingerprint determinístico SHA-256 do grafo viário.
 */
export function computeRoadGraphFingerprint(graph: RoadGraph | null): string {
  if (!graph || graph.coords.size === 0) {
    return sha256("graph-null-or-empty");
  }

  // Ordena nós para garantir estabilidade
  const nodeEntries: string[] = [];
  const sortedNodeIds = Array.from(graph.coords.keys()).sort();

  for (const nodeId of sortedNodeIds) {
    const coord = graph.coords.get(nodeId);
    if (coord) {
      nodeEntries.push(`${nodeId}:${coord.lat.toFixed(6)},${coord.lng.toFixed(6)}`);
    }
  }

  return sha256(`road-graph-v1:${nodeEntries.join(";")}`);
}

/**
 * Cria o provedor viário a partir de um grafo ou modo nulo.
 */
export function createRoadProviderFromGraph(graph: RoadGraph | null): RoadRoutingProvider {
  return new LocalRoadProvider(graph);
}
