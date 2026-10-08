/**
 * node/compararTempo.ts - Medicao do A* por tempo contra o A* atual (TASK-SPIKE-006, prototipo).
 *
 * Para cada romaneio: baixa a malha e os semaforos do OSM, mede a montagem da matriz nos dois motores
 * (criterio: ate 2x), conta pares com caminho diferente e roda as receitas padrao com a formula de tempo
 * modelado nos dois motores, comparando ordem e tempos. Escreve relatorio.json e resumo.md em
 * .mentor-saidas/spike-006/ (so ids de receita, contagens e tempos; nada de nome ou CPF).
 *
 * Uso: npx tsx __utilidades-back-office__/routing-lab/node/compararTempo.ts [romaneio.json ...]
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { parseScenarioJson } from "../browser/scenarioImport";
import { collectScenarioPoints } from "../core/scenario";
import { assignVehicleAnchors } from "../core/vehicleAnchor";
import type { LabRunManifest } from "../core/manifest";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import { LocalRoadProvider, type RoadRoutingProvider } from "../providers/localRoadProvider";
import { buildDirectedDistanceMatrix, type DirectedDistanceMatrix } from "../providers/matrix";
import { TimeAwareRoadProvider } from "../providers/timeAwareRoadProvider";
import { fetchTrafficSignals } from "../providers/trafficSignals";
import { bboxFromPoints, fetchRoadGraph } from "../../../src/utils/routing/osm";
import { runLabCli } from "./run";

const RAIZ = resolve(import.meta.dirname, "../../..");
const SAIDA = join(RAIZ, ".mentor-saidas/spike-006");
const PADRAO = [
  "__utilidades-back-office__/romaneios/06-07-26/dadas/2026-07-06-V6CY-IPANEMA.json",
  "__utilidades-back-office__/romaneios/25-09-26/2026-09-25-9D6V-IPANEMA.json",
  "__utilidades-back-office__/romaneios/29-09-26/2026-09-29-ES9Q-IPANEMA.json",
];

const medirMatriz = (provider: RoadRoutingProvider, pontos: { id: string; coordinate: { lat: number; lng: number } }[]): { ms: number; matriz: DirectedDistanceMatrix } => {
  const inicio = performance.now();
  // O motor por tempo calcula a matriz numa busca por origem; o tempo de preparo entra na conta.
  if (provider instanceof TimeAwareRoadProvider) provider.preparar(pontos.map((p) => p.coordinate));
  const matriz = buildDirectedDistanceMatrix(pontos, provider);
  return { ms: Math.round(performance.now() - inicio), matriz };
};

const resumoDaRodada = (m: LabRunManifest) =>
  Object.fromEntries(
    m.attempts
      .filter((a) => a.status === "completed" && a.metrics)
      .map((a) => [
        a.recipeId,
        {
          sequencia: a.routeSequence ?? [],
          tempo_total_s: Math.round(a.metrics!.totalModeledTimeSeconds),
          veiculo_s: Math.round(a.metrics!.vehicleTravelSeconds),
          veiculo_m: Math.round(a.metrics!.vehicleDistanceMeters),
        },
      ])
  );

async function medir(arquivo: string) {
  const cenario = parseScenarioJson(readFileSync(join(RAIZ, arquivo), "utf8"), basename(arquivo)).scenario;
  const bbox = bboxFromPoints(
    cenario.deliveries.map((d) => d.coordinate),
    600
  );
  if (!bbox) throw new Error(`${arquivo}: sem pontos`);
  const malha = await fetchRoadGraph(bbox, { timeoutMs: 60_000 });
  if (!malha.graph || malha.graph.coords.size === 0) throw new Error(`${arquivo}: malha indisponivel (${malha.error ?? "vazia"})`);
  const grafo = malha.graph;
  const semaforos = await fetchTrafficSignals(bbox);
  const semaforosNaMalha = [...semaforos.ids].filter((id) => grafo.coords.has(id)).length;

  const ancorado = assignVehicleAnchors(cenario, grafo).scenario;
  const pontos = collectScenarioPoints(ancorado).map((coordinate, i) => ({ id: `p${i}`, coordinate }));
  const atual = medirMatriz(new LocalRoadProvider(grafo, { fallbackOnUnreachable: true }), pontos);
  const porTempo = medirMatriz(new TimeAwareRoadProvider(grafo, { fallbackOnUnreachable: true, signals: semaforos.ids }), pontos);

  let pares = 0;
  let caminhoDiferente = 0;
  for (const [chave, a] of atual.matriz.getAllEntries()) {
    if (a.fromId === a.toId) continue;
    pares++;
    const b = porTempo.matriz.getAllEntries().get(chave);
    // Distancia, nao coordenadas: o caminho preparado inclui os pontos das outras paradas que ficam nele.
    if (!b || Math.abs(b.distanceMeters - a.distanceMeters) > 1) caminhoDiferente++;
  }

  const tmp = mkdtempSync(join(tmpdir(), "spike006-"));
  try {
    const rodada = (motor: "local" | "local-time") =>
      runLabCli({ runId: `spike006_${motor}`, scenario: cenario, roadGraph: grafo, motor, trafficSignals: semaforos.ids, formula: PRESET_MODELED_TIME, outputDir: tmp });
    const rodadaAtual = resumoDaRodada(await rodada("local"));
    const rodadaPorTempo = resumoDaRodada(await rodada("local-time"));
    const receitas = Object.keys(rodadaAtual).map((id) => {
      const a = rodadaAtual[id];
      const b = rodadaPorTempo[id];
      return {
        receita: id,
        ordem_mudou: !b || a.sequencia.join(",") !== b.sequencia.join(","),
        atual: { tempo_total_s: a.tempo_total_s, veiculo_s: a.veiculo_s, veiculo_m: a.veiculo_m },
        por_tempo: b ? { tempo_total_s: b.tempo_total_s, veiculo_s: b.veiculo_s, veiculo_m: b.veiculo_m } : null,
      };
    });
    return {
      arquivo: basename(arquivo),
      pontos_na_matriz: pontos.length,
      semaforos: { fonte: semaforos.source, no_retangulo: semaforos.ids.size, na_malha: semaforosNaMalha, erro: semaforos.error ?? null },
      matriz_ms: { atual: atual.ms, por_tempo: porTempo.ms, razao: Number((porTempo.ms / Math.max(1, atual.ms)).toFixed(2)) },
      pares: { total: pares, caminho_diferente: caminhoDiferente },
      receitas,
    };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

async function main() {
  const arquivos = process.argv.slice(2).length > 0 ? process.argv.slice(2) : PADRAO;
  const resultados = [];
  for (const arquivo of arquivos) {
    console.info(`[compararTempo] ${basename(arquivo)}...`);
    resultados.push(await medir(arquivo));
  }
  mkdirSync(SAIDA, { recursive: true });
  writeFileSync(join(SAIDA, "relatorio.json"), JSON.stringify({ gerado_em: new Date().toISOString(), resultados }, null, 2) + "\n");
  const linhas = ["# TASK-SPIKE-006 · A* por tempo contra A* atual", "", `Gerado em ${new Date().toISOString()}. Valores de custo: estimativas (DEFAULT_TIME_COSTS).`, ""];
  for (const r of resultados) {
    linhas.push(`## ${r.arquivo}`, "");
    linhas.push(`- Pontos na matriz: ${r.pontos_na_matriz}; semaforos: ${r.semaforos.na_malha} na malha de ${r.semaforos.no_retangulo} no retangulo (${r.semaforos.fonte})`);
    linhas.push(`- Matriz: atual ${r.matriz_ms.atual} ms, por tempo ${r.matriz_ms.por_tempo} ms (**${r.matriz_ms.razao}x**)`);
    linhas.push(`- Pares com distancia diferente (> 1 m): ${r.pares.caminho_diferente} de ${r.pares.total}`, "");
    linhas.push("| Receita | Ordem mudou | Tempo total atual (s) | Tempo total por tempo (s) | Veiculo atual (m) | Veiculo por tempo (m) |", "|---|---|---|---|---|---|");
    for (const x of r.receitas)
      linhas.push(`| ${x.receita} | ${x.ordem_mudou ? "sim" : "nao"} | ${x.atual.tempo_total_s} | ${x.por_tempo?.tempo_total_s ?? "-"} | ${x.atual.veiculo_m} | ${x.por_tempo?.veiculo_m ?? "-"} |`);
    linhas.push("");
  }
  writeFileSync(join(SAIDA, "resumo.md"), linhas.join("\n"));
  console.info(`[compararTempo] resumo em ${join(SAIDA, "resumo.md")}`);
}

if (process.argv[1]?.endsWith("compararTempo.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
