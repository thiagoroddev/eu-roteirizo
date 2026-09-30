/**
 * valhalla/medir.ts - Medição de viabilidade do Valhalla local (TASK-SPIKE-004).
 *
 * Para cada romaneio JSON: rotas por par consecutivo e matriz completa, carro e pedestre;
 * tempo de cruzamento com e sem semáforo pelo trace_attributes; comparação com o A* local
 * que as receitas usam hoje. Escreve relatorio.json e resumo.md em .mentor-saidas/valhalla-viabilidade/.
 *
 * Requer o serviço no ar (servir.mjs). Uso: npx tsx __utilidades-back-office__/valhalla/medir.ts [romaneio.json ...]
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseScenarioJson } from "../routing-lab/browser/scenarioImport";
import { LocalRoadProvider } from "../routing-lab/providers/localRoadProvider";
import { LocalWalkingProvider } from "../routing-lab/providers/localWalkingProvider";
import { buildGraph, type OsmElement, type RoadGraph } from "../../src/utils/routing/graph";
import { bboxFromPoints, buildOverpassQuery, type BBox } from "../../src/utils/routing/osm";
import { haversine } from "../../src/utils/routing/geo";

type Ponto = { lat: number; lng: number };
type Perfil = "auto" | "pedestrian";

const RAIZ = resolve(import.meta.dirname, "../..");
const VALHALLA = "http://127.0.0.1:8002";
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
/** Mesma margem da malha do app (src/hooks/useRoadGraph.ts). */
const MARGEM_M = 600;
/** Parâmetros padrão da bancada do laboratório. */
const VEICULO_KMH = 25;
const PEDESTRE_MPS = 1.0;
const LIMITE_DIVERGENCIA = 0.02;
const LIMITE_MATRIZ_MS = 5000;
const PADRAO = ["__utilidades-back-office__/romaneios/25-09-26/2026-09-25-9D6V-IPANEMA.json", "__utilidades-back-office__/romaneios/29-09-26/2026-09-29-ES9Q-IPANEMA.json"];

async function valhalla<T>(acao: string, corpo: unknown): Promise<T> {
  // text/plain evita a pré-checagem CORS, que o valhalla_service responde com 405.
  const r = await fetch(`${VALHALLA}/${acao}`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(corpo) });
  const json = (await r.json()) as T & { error?: string };
  if (!r.ok) throw new Error(`${acao}: ${json.error ?? r.status}`);
  return json;
}

/** Instâncias públicas sobrecarregam com frequência (504/429): alterna espelhos e espera entre tentativas. */
async function overpass(consulta: string): Promise<{ elements: OsmElement[] }> {
  const erros: string[] = [];
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const url = OVERPASS[tentativa % OVERPASS.length];
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", "User-Agent": "eu-roteirizo-laboratorio/valhalla-medicao" },
        body: "data=" + encodeURIComponent(consulta),
      });
      if (r.ok) return (await r.json()) as { elements: OsmElement[] };
      erros.push(`${url} ${r.status}`);
    } catch (e) {
      erros.push(`${url} ${(e as Error).message}`);
    }
    await new Promise((ok) => setTimeout(ok, 5000 * (tentativa + 1)));
  }
  throw new Error(`Overpass indisponível: ${erros.join("; ")}`);
}

/** Polyline com precisão 6, formato de shape do Valhalla. */
function decodificar(shape: string): Ponto[] {
  const pontos: Ponto[] = [];
  let i = 0,
    lat = 0,
    lng = 0;
  while (i < shape.length) {
    for (const eixo of [0, 1]) {
      let resultado = 0,
        deslocamento = 0,
        b: number;
      do {
        b = shape.charCodeAt(i++) - 63;
        resultado |= (b & 0x1f) << deslocamento;
        deslocamento += 5;
      } while (b >= 0x20);
      const delta = resultado & 1 ? ~(resultado >> 1) : resultado >> 1;
      if (eixo === 0) lat += delta;
      else lng += delta;
    }
    pontos.push({ lat: lat / 1e6, lng: lng / 1e6 });
  }
  return pontos;
}

/** Semáforos do OSM a até `raio` metros de algum vértice do caminho (vértices do OSM coincidem com os nós). */
function semaforosNoCaminho(caminho: readonly Ponto[], semaforos: readonly Ponto[], raio = 4): number {
  let n = 0;
  for (const s of semaforos) if (caminho.some((p) => haversine(p, s) <= raio)) n++;
  return n;
}

function memoriaDoServicoMB(): number | null {
  const r =
    process.platform === "win32"
      ? spawnSync("powershell", ["-NoProfile", "-Command", "(Get-Process valhalla_service -ErrorAction Stop | Measure-Object WorkingSet64 -Sum).Sum"], { encoding: "utf8" })
      : spawnSync("ps", ["-C", "valhalla_service", "-o", "rss="], { encoding: "utf8" });
  if (r.status !== 0) return null;
  const valor = r.stdout
    .trim()
    .split(/\s+/)
    .map(Number)
    .reduce((a, b) => a + b, 0);
  return process.platform === "win32" ? Math.round(valor / 1e6) : Math.round(valor / 1024);
}

type Trecho = { tempo_s: number; distancia_m: number; forma: Ponto[] };

async function rota(perfil: Perfil, a: Ponto, b: Ponto): Promise<Trecho & { cruzamentos: { semaforo: number[]; outros: number[] } }> {
  const r = await valhalla<{ trip: { summary: { time: number; length: number }; legs: { shape: string }[] } }>("route", {
    locations: [
      { lat: a.lat, lon: a.lng },
      { lat: b.lat, lon: b.lng },
    ],
    costing: perfil,
  });
  const shape = r.trip.legs[0].shape;
  const t = await valhalla<{ edges: { length: number; speed: number; traffic_signal?: boolean; end_node?: { transition_time?: number; traffic_signal?: boolean } }[] }>("trace_attributes", {
    encoded_polyline: shape,
    costing: perfil,
    shape_match: "walk_or_snap",
  });
  const cruzamentos = { semaforo: [] as number[], outros: [] as number[] };
  for (const e of t.edges) {
    if (!e.end_node || e.end_node.transition_time === undefined) continue;
    (e.traffic_signal || e.end_node.traffic_signal ? cruzamentos.semaforo : cruzamentos.outros).push(e.end_node.transition_time);
  }
  return { tempo_s: r.trip.summary.time, distancia_m: r.trip.summary.length * 1000, forma: decodificar(shape), cruzamentos };
}

async function matriz(perfil: Perfil, pontos: readonly Ponto[]) {
  const locais = pontos.map((p) => ({ lat: p.lat, lon: p.lng }));
  const inicio = performance.now();
  const r = await valhalla<{ sources_to_targets: { time: number | null; distance: number | null }[][] }>("sources_to_targets", {
    sources: locais,
    targets: locais,
    costing: perfil,
  });
  return { ms: Math.round(performance.now() - inicio), tabela: r.sources_to_targets };
}

/** Forma do resumo por romaneio, usada só para escrever o resumo.md. */
type ResumoPerfil = {
  matriz_ms: number;
  pares_acima_de_2pct: number;
  divergencia_maxima: number;
  transicao_media_s: { com_semaforo: number | null; sem_semaforo: number | null; n_com_semaforo: number };
  totais: Record<"valhalla" | "a_estrela", { tempo_s: number; distancia_m: number }>;
};
type ResumoRomaneio = {
  arquivo: string;
  pontos: number;
  semaforos_osm_no_retangulo: number;
  memoria_servico_mb: { antes: number | null; depois: number | null };
} & Record<Perfil, ResumoPerfil>;

const media = (v: number[]) => (v.length ? Number((v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)) : null);

async function medirRomaneio(arquivo: string) {
  const cenario = parseScenarioJson(readFileSync(join(RAIZ, arquivo), "utf8"), basename(arquivo)).scenario;
  const pontos: Ponto[] = [];
  for (const d of cenario.deliveries) {
    const p = { lat: d.coordinate.lat, lng: d.coordinate.lng };
    if (!pontos.some((q) => q.lat === p.lat && q.lng === p.lng)) pontos.push(p);
  }
  const bbox = bboxFromPoints(pontos, MARGEM_M) as BBox;
  const vias = await overpass(buildOverpassQuery(bbox));
  const grafo: RoadGraph = buildGraph(vias.elements);
  const controle = await overpass(`[out:json][timeout:25];node["highway"="traffic_signals"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});out;`);
  const semaforos = controle.elements.map((e) => ({ lat: (e as unknown as { lat: number }).lat, lng: (e as unknown as { lon: number }).lon }));
  const estrada = new LocalRoadProvider(grafo, { fallbackOnUnreachable: true, vehicleSpeedKmH: VEICULO_KMH });
  const calcada = new LocalWalkingProvider(grafo, { fallbackOnUnreachable: true, walkingSpeedMps: PEDESTRE_MPS });

  const memoriaAntes = memoriaDoServicoMB();
  const resultado: Record<string, unknown> = { arquivo, pontos: pontos.length, semaforos_osm_no_retangulo: semaforos.length };
  for (const perfil of ["auto", "pedestrian"] as const) {
    const m = await matriz(perfil, pontos);
    const pares = [];
    const cruz = { semaforo: [] as number[], outros: [] as number[] };
    for (let i = 0; i < pontos.length - 1; i++) {
      const [a, b] = [pontos[i], pontos[i + 1]];
      const v = await rota(perfil, a, b);
      cruz.semaforo.push(...v.cruzamentos.semaforo);
      cruz.outros.push(...v.cruzamentos.outros);
      const tempoMatriz = m.tabela[i][i + 1].time ?? NaN;
      const local = perfil === "auto" ? estrada.findRoute(a, b) : calcada.findWalkingSegment(a, b);
      pares.push({
        de: i,
        para: i + 1,
        valhalla_rota: { tempo_s: v.tempo_s, distancia_m: Math.round(v.distancia_m), semaforos: semaforosNoCaminho(v.forma, semaforos) },
        valhalla_matriz_tempo_s: tempoMatriz,
        divergencia_matriz_rota: v.tempo_s > 0 ? Number((Math.abs(tempoMatriz - v.tempo_s) / v.tempo_s).toFixed(4)) : 0,
        a_estrela: {
          tempo_s: Math.round(local.durationSeconds),
          distancia_m: Math.round(local.distanceMeters),
          semaforos: perfil === "auto" ? semaforosNoCaminho(local.path, semaforos) : null,
          na_malha: local.evidence?.isNetworkProven ?? null,
        },
      });
    }
    const acima = pares.filter((p) => p.divergencia_matriz_rota > LIMITE_DIVERGENCIA);
    resultado[perfil] = {
      matriz_ms: m.ms,
      matriz_passa: m.ms <= LIMITE_MATRIZ_MS,
      pares_acima_de_2pct: acima.length,
      divergencia_maxima: Math.max(...pares.map((p) => p.divergencia_matriz_rota)),
      transicao_media_s: { com_semaforo: media(cruz.semaforo), sem_semaforo: media(cruz.outros), n_com_semaforo: cruz.semaforo.length },
      totais: {
        valhalla: { tempo_s: Math.round(pares.reduce((s, p) => s + p.valhalla_rota.tempo_s, 0)), distancia_m: pares.reduce((s, p) => s + p.valhalla_rota.distancia_m, 0) },
        a_estrela: { tempo_s: pares.reduce((s, p) => s + p.a_estrela.tempo_s, 0), distancia_m: pares.reduce((s, p) => s + p.a_estrela.distancia_m, 0) },
      },
      pares,
    };
  }
  resultado.memoria_servico_mb = { antes: memoriaAntes, depois: memoriaDoServicoMB() };
  return resultado;
}

async function main() {
  const arquivos = process.argv.slice(2).length ? process.argv.slice(2) : PADRAO;
  const status = await (await fetch(`${VALHALLA}/status`)).json();
  const saida = join(RAIZ, ".mentor-saidas/valhalla-viabilidade", new Date().toISOString().replace(/[:.]/g, "-"));
  mkdirSync(saida, { recursive: true });
  writeFileSync(join(RAIZ, ".mentor-saidas/valhalla-viabilidade/.gitignore"), "*\n");
  const manifesto = JSON.parse(readFileSync(join(import.meta.dirname, ".local/manifesto.json"), "utf8"));
  const romaneios = [];
  for (const a of arquivos) {
    console.log(`Medindo ${a}`);
    romaneios.push(await medirRomaneio(a));
  }
  const relatorio = { gerado_em: new Date().toISOString(), plataforma: process.platform, valhalla: status, manifesto, parametros_a_estrela: { VEICULO_KMH, PEDESTRE_MPS }, romaneios };
  writeFileSync(join(saida, "relatorio.json"), JSON.stringify(relatorio, null, 2));

  const linhas = [
    `# Viabilidade do Valhalla — ${relatorio.gerado_em}`,
    "",
    `Plataforma ${process.platform}; Valhalla ${status.version}; recorte sha256 ${manifesto.recorte?.sha256?.slice(0, 12)}.`,
    "",
  ];
  for (const r of romaneios as unknown as ResumoRomaneio[]) {
    linhas.push(
      `## ${r.arquivo}`,
      "",
      `${r.pontos} pontos; ${r.semaforos_osm_no_retangulo} semáforos do OSM no retângulo; memória do serviço ${r.memoria_servico_mb.antes} → ${r.memoria_servico_mb.depois} MB.`,
      ""
    );
    linhas.push("| Perfil | Matriz (ms) | Pares > 2% | Divergência máx. | Transição média com / sem semáforo (s) | Valhalla total | A* total |", "|---|---:|---:|---:|---|---|---|");
    for (const perfil of ["auto", "pedestrian"] as const) {
      const p = r[perfil];
      linhas.push(
        `| ${perfil} | ${p.matriz_ms} | ${p.pares_acima_de_2pct} | ${(p.divergencia_maxima * 100).toFixed(1)}% | ${p.transicao_media_s.com_semaforo} (${p.transicao_media_s.n_com_semaforo}) / ${p.transicao_media_s.sem_semaforo} | ${p.totais.valhalla.tempo_s} s, ${p.totais.valhalla.distancia_m} m | ${p.totais.a_estrela.tempo_s} s, ${p.totais.a_estrela.distancia_m} m |`
      );
    }
    linhas.push("");
  }
  writeFileSync(join(saida, "resumo.md"), linhas.join("\n") + "\n");
  console.log(`Relatório: ${saida}`);
  console.log(linhas.join("\n"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
