import "fake-indexeddb/auto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock the network layer so loadRoadGraph's Overpass path is controlled.
vi.mock("../../utils/routing/osm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/routing/osm")>();
  return { ...actual, fetchRoadGraph: vi.fn() };
});

// Isola o diagnóstico (TASK-CHORE-006): aqui interessa QUE origem foi gravada,
// não a persistência — essa tem teste próprio em graphDiagnostics.test.ts.
vi.mock("../../services/graphDiagnostics", () => ({ recordGraphSample: vi.fn() }));

import { bboxKey, getCachedGraph, putCachedGraph, clearGraphCache, loadRoadGraph } from "../../services/graphCache";
import { recordGraphSample } from "../../services/graphDiagnostics";
import { fetchRoadGraph } from "../../utils/routing/osm";
import type { BBox } from "../../utils/routing/osm";
import { buildGraph } from "../../utils/routing/graph";

const BB: BBox = { south: -22.99, west: -43.21, north: -22.98, east: -43.19 };

/** A small two-way street, built through the real buildGraph (Maps inside). */
const sampleGraph = () =>
  buildGraph([
    {
      type: "way",
      nodes: [1, 2],
      geometry: [
        { lat: -22.984, lon: -43.204 },
        { lat: -22.984, lon: -43.203 },
      ],
      tags: { name: "Rua Teste" },
    },
  ]);

beforeEach(async () => {
  await clearGraphCache();
  vi.mocked(fetchRoadGraph).mockReset();
  vi.mocked(recordGraphSample).mockClear();
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("bboxKey", () => {
  it("is deterministic and rounded to ~4 decimals", () => {
    expect(bboxKey({ south: -22.991234, west: -43.215678, north: -22.985, east: -43.19 })).toBe("-22.9912,-43.2157,-22.9850,-43.1900");
  });
});

describe("graph cache (IndexedDB)", () => {
  it("returns null on a miss", async () => {
    expect(await getCachedGraph(BB)).toBeNull();
  });

  it("stores and retrieves a graph with its Maps intact (structured clone)", async () => {
    await putCachedGraph(BB, sampleGraph());

    const g = await getCachedGraph(BB);
    expect(g).not.toBeNull();
    expect(g?.coords.size).toBe(2);
    expect(g?.coords.get(1)).toEqual({ lat: -22.984, lng: -43.204 });
    expect(g?.adj.get(1)?.some((e) => e.to === 2)).toBe(true);
  });

  it("treats an entry older than the TTL as stale", async () => {
    await putCachedGraph(BB, sampleGraph());
    expect(await getCachedGraph(BB, { ttlMs: 0 })).toBeNull();
  });

  it("clears all cached graphs", async () => {
    await putCachedGraph(BB, sampleGraph());
    expect(await getCachedGraph(BB)).not.toBeNull();

    await clearGraphCache();
    expect(await getCachedGraph(BB)).toBeNull();
  });
});

describe("loadRoadGraph — diagnóstico (TASK-CHORE-006)", () => {
  it("registra a carga de REDE com as métricas do fetch", async () => {
    vi.mocked(fetchRoadGraph).mockResolvedValue({
      graph: sampleGraph(),
      stats: { bboxKm2: 2.1, networkMs: 3100, totalMs: 3400, responseKb: 820, nodes: 2, edges: 2 },
    });

    await loadRoadGraph(BB);

    expect(recordGraphSample).toHaveBeenCalledTimes(1);
    expect(vi.mocked(recordGraphSample).mock.calls[0][0]).toMatchObject({ source: "rede", responseKb: 820, networkMs: 3100 });
  });

  it("registra o CACHE HIT — sem isso o painel fica vazio numa área já visitada", async () => {
    await putCachedGraph(BB, sampleGraph());

    await loadRoadGraph(BB);

    expect(fetchRoadGraph).not.toHaveBeenCalled();
    const sample = vi.mocked(recordGraphSample).mock.calls[0][0];
    expect(sample).toMatchObject({ source: "cache", networkMs: 0, responseKb: 0, nodes: 2, edges: 2 });
    expect(sample.bboxKm2).toBeGreaterThan(0);
  });

  it("registra a FALHA — 'às vezes nem carrega' só aparece se a carga morta deixar rastro", async () => {
    vi.mocked(fetchRoadGraph).mockResolvedValue({ error: "boom" });

    await loadRoadGraph(BB);

    expect(vi.mocked(recordGraphSample).mock.calls[0][0]).toMatchObject({ source: "erro", nodes: 0 });
  });
});

describe("loadRoadGraph", () => {
  it("fetches from Overpass on a miss and caches the result", async () => {
    vi.mocked(fetchRoadGraph).mockResolvedValue({ graph: sampleGraph() });

    const result = await loadRoadGraph(BB);

    expect(result.graph?.coords.size).toBe(2);
    expect(fetchRoadGraph).toHaveBeenCalledTimes(1);
    expect(await getCachedGraph(BB)).not.toBeNull(); // stored
  });

  it("serves a second load of the same area from cache (no second Overpass hit)", async () => {
    vi.mocked(fetchRoadGraph).mockResolvedValue({ graph: sampleGraph() });

    await loadRoadGraph(BB);
    await loadRoadGraph(BB);

    expect(fetchRoadGraph).toHaveBeenCalledTimes(1);
  });

  it("returns the error and caches nothing when the fetch fails", async () => {
    vi.mocked(fetchRoadGraph).mockResolvedValue({ error: "boom" });

    const result = await loadRoadGraph(BB);

    expect(result.error).toBe("boom");
    expect(result.graph).toBeUndefined();
    expect(await getCachedGraph(BB)).toBeNull();
  });
});

describe("BG-011 — evidencia do cache", () => {
  it("registra expiracao e falha de rede sem zerar metricas desconhecidas", async () => {
    await putCachedGraph(BB, sampleGraph());
    vi.mocked(fetchRoadGraph).mockResolvedValue({
      error: "timeout",
      diagnostics: { version: 1, attempts: [{ category: "timeout", httpStatus: null, headersMs: null, bodyMs: null, responseBytes: null, totalMs: 30000 }] },
    });
    await loadRoadGraph(BB, { ttlMs: 0 });
    expect(recordGraphSample).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: "erro", cacheState: "expired", networkMs: null, responseKb: null, diagnostics: expect.objectContaining({ version: 1 }) })
    );
    expect(await getCachedGraph(BB)).not.toBeNull();
  });
  it("cache valido funciona offline e preserva topologia", async () => {
    await putCachedGraph(BB, sampleGraph());
    vi.mocked(fetchRoadGraph).mockRejectedValue(new Error("offline"));
    const result = await loadRoadGraph(BB);
    expect(fetchRoadGraph).not.toHaveBeenCalled();
    expect(result.graph?.adj.get(1)?.[0].to).toBe(2);
    expect(recordGraphSample).toHaveBeenLastCalledWith(expect.objectContaining({ cacheState: "hit" }));
  });

  it("treats legacy cached records without schemaVersion as expired (TASK-BG-012)", async () => {
    const { openDB } = await import("idb");
    const db = await openDB("eu-roteirizo-routing", 2);
    await db.put("graphs", { graph: sampleGraph(), storedAt: Date.now() }, bboxKey(BB));
    expect(await getCachedGraph(BB)).toBeNull();
  });

  it("trata malha sem restricoes de conversao como expirada", async () => {
    const { openDB } = await import("idb");
    const db = await openDB("eu-roteirizo-routing", 2);
    await db.put("graphs", { graph: sampleGraph(), storedAt: Date.now(), schemaVersion: 2 }, bboxKey(BB));
    expect(await getCachedGraph(BB)).toBeNull();
  });
});

describe("contenção: malha guardada que cobre a área pedida (TASK-BG-090)", () => {
  /** Área pedida, dentro de BB. */
  const INNER: BBox = { south: -22.986, west: -43.206, north: -22.983, east: -43.2 };
  /** Contém INNER e é menor que BB. */
  const MIDDLE: BBox = { south: -22.988, west: -43.208, north: -22.982, east: -43.198 };
  /** Cruza INNER sem contê-la. */
  const PARTIAL: BBox = { south: -22.985, west: -43.21, north: -22.98, east: -43.19 };

  const graphWithNodes = (count: number) => {
    const graph = sampleGraph();
    for (let i = 0; i < count; i++) graph.coords.set(`extra-${i}`, { lat: -22.985, lng: -43.2 });
    return graph;
  };

  it("serve a área contida sem chamar a Overpass", async () => {
    await putCachedGraph(BB, sampleGraph());
    const result = await loadRoadGraph(INNER);
    expect(fetchRoadGraph).not.toHaveBeenCalled();
    expect(result.graph?.coords.size).toBe(2);
    expect(recordGraphSample).toHaveBeenLastCalledWith(expect.objectContaining({ source: "cache", cacheState: "contained" }));
    expect(await getCachedGraph(INNER)).not.toBeNull();
  });

  it("entre várias malhas que contêm a área, usa a de menor área", async () => {
    await putCachedGraph(BB, graphWithNodes(5));
    await putCachedGraph(MIDDLE, graphWithNodes(1));
    expect((await getCachedGraph(INNER))?.coords.size).toBe(3);
  });

  it("a área exata continua com prioridade sobre a que a contém", async () => {
    await putCachedGraph(BB, graphWithNodes(5));
    await putCachedGraph(INNER, sampleGraph());
    await loadRoadGraph(INNER);
    expect(recordGraphSample).toHaveBeenLastCalledWith(expect.objectContaining({ cacheState: "hit" }));
    expect((await getCachedGraph(INNER))?.coords.size).toBe(2);
  });

  it("malha que só cruza a área não serve", async () => {
    await putCachedGraph(PARTIAL, sampleGraph());
    expect(await getCachedGraph(INNER)).toBeNull();
  });

  it("malha que contém a área mas venceu não serve, e a válida seguinte é usada", async () => {
    await putCachedGraph(MIDDLE, graphWithNodes(1));
    const { openDB } = await import("idb");
    const db = await openDB("eu-roteirizo-routing", 2);
    await db.put("graphs", { graph: graphWithNodes(5), storedAt: Date.now(), schemaVersion: 3 }, bboxKey(BB));
    // MIDDLE fica velha; BB, maior, continua válida.
    const middle = await db.get("graphs", bboxKey(MIDDLE));
    await db.put("graphs", { ...middle, storedAt: 0 }, bboxKey(MIDDLE));
    expect((await getCachedGraph(INNER))?.coords.size).toBe(7);
  });

  it("malha de versão antiga que contém a área não serve", async () => {
    const { openDB } = await import("idb");
    const db = await openDB("eu-roteirizo-routing", 2);
    await db.put("graphs", { graph: sampleGraph(), storedAt: Date.now(), schemaVersion: 2 }, bboxKey(BB));
    expect(await getCachedGraph(INNER)).toBeNull();
  });

  it("com cobertura mínima, serve a malha que cobre as entregas mesmo sem conter toda a folga do download", async () => {
    // Malha guardada do tamanho de MIDDLE; o pedido é BB (download com folga), mas basta cobrir INNER.
    await putCachedGraph(MIDDLE, graphWithNodes(1));
    expect(await getCachedGraph(BB)).toBeNull();
    const result = await loadRoadGraph(BB, { coverage: INNER });
    expect(fetchRoadGraph).not.toHaveBeenCalled();
    expect(result.graph?.coords.size).toBe(3);
    expect(recordGraphSample).toHaveBeenLastCalledWith(expect.objectContaining({ cacheState: "contained" }));
  });

  it("a cobertura mínima não aceita malha que deixa entregas de fora", async () => {
    await putCachedGraph(PARTIAL, sampleGraph());
    expect(await getCachedGraph(BB, { coverage: INNER })).toBeNull();
  });
});
