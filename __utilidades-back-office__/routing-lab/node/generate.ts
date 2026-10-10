import { isWithinRioBounds } from "../../../src/utils/coordinates";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { generateScenario, serializeSyntheticGraph } from "../core/scenarioGenerator";
import { exportScenarioToRawSpreadsheet } from "../browser/exportSpreadsheet";

const HELP =
  "npm run lab:generate -- --config entrada.json --output-dir saida-vazia [--json-only]\nConfiguração eu-roteirizo/lab-generator/v1: lat-lng em degrees; distâncias em meters; seed explícita; points OU layout. Gera scenario.json, romaneio.xlsx (se houver pacotes), graph.json (se solicitado) e summary.json. Sem rede/geocodificação. Código 0 = geração concluída; 2 = configuração/I/O inválida, nunca certificação de roteamento.";
export function generateCli(args: readonly string[]): { exitCode: 0 | 2; outputDir?: string; error?: string; help?: string } {
  try {
    if (args.length === 1 && args[0] === "--help") return { exitCode: 0, help: HELP };
    const options: Record<string, string> = {};
    let jsonOnly = false;
    for (let index = 0; index < args.length; index++) {
      const flag = args[index];
      if (flag === "--json-only") {
        if (jsonOnly) throw new Error("--json-only duplicado.");
        jsonOnly = true;
        continue;
      }
      const value = args[++index];
      if (!["--config", "--output-dir"].includes(flag) || options[flag] !== undefined || !value || value.startsWith("--")) throw new Error(`Argumento inválido/duplicado: ${flag}. ${HELP}`);
      options[flag] = value;
    }
    if (!options["--config"] || !options["--output-dir"]) throw new Error(HELP);
    const configPath = resolve(options["--config"]);
    if (statSync(configPath).size > 16 * 1024 * 1024) throw new Error("Configuração excede 16 MiB.");
    const config: unknown = JSON.parse(readFileSync(configPath, "utf8"));
    const { artifact, graph } = generateScenario(config);
    if (!jsonOnly && artifact.scenario.deliveries.some((d) => !isWithinRioBounds(d.coordinate.lat, d.coordinate.lng)))
      throw new Error("XLSX fora dos limites operacionais do Rio não possui round trip canônico; use --json-only para a fixture sintética.");
    const outputDir = resolve(options["--output-dir"]);
    if (existsSync(outputDir) && readdirSync(outputDir).length) throw new Error("Diretório de saída não está vazio; evidências não serão sobrescritas.");
    const files: { name: string; bytes: Uint8Array }[] = [{ name: "scenario.json", bytes: Buffer.from(JSON.stringify(artifact, null, 2) + "\n") }];
    if (!jsonOnly && artifact.scenario.deliveries.length) files.push({ name: "romaneio.xlsx", bytes: exportScenarioToRawSpreadsheet(artifact.scenario) });
    if (graph) files.push({ name: "graph.json", bytes: Buffer.from(JSON.stringify(serializeSyntheticGraph(graph), null, 2) + "\n") });
    mkdirSync(outputDir, { recursive: true });
    for (const file of files) writeFileSync(join(outputDir, file.name), file.bytes, { flag: "wx" });
    const summary = {
      format: "eu-roteirizo/lab-generation-summary/v1",
      status: "complete",
      seed: artifact.generation.config.seed,
      addressCount: artifact.scenario.deliveries.length,
      packageCount: artifact.scenario.deliveries.reduce((sum, d) => sum + d.packages.length, 0),
      graphSource: artifact.generation.graphSource,
      xlsx: jsonOnly ? "not-requested" : artifact.scenario.deliveries.length ? "written" : "not-applicable-empty",
      files: files.map((file) => ({ name: file.name, bytes: file.bytes.length, sha256: createHash("sha256").update(file.bytes).digest("hex") })),
      limitations: [
        "Grafo/layout sintéticos não comprovam legalidade OSM real.",
        "XLSX usa a área operacional do Rio e preserva pacotes/endereço/coordenadas/tipo/AT; extremos, acesso e âncoras pertencem ao JSON.",
        "Gerar uma fixture não certifica resultado de receita/motor; use o executor e o auditor.",
      ],
    };
    writeFileSync(join(outputDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n", { flag: "wx" });
    return { exitCode: 0, outputDir };
  } catch (error) {
    return { exitCode: 2, error: error instanceof Error ? error.message : "Falha na geração." };
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = generateCli(process.argv.slice(2));
  console.log(result.help ?? JSON.stringify(result));
  process.exitCode = result.exitCode;
}
