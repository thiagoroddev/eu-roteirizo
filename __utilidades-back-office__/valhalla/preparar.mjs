#!/usr/bin/env node
/**
 * valhalla/preparar.mjs - Prepara o Valhalla local do laboratório (TASK-SPIKE-004).
 *
 * Reproduzível em Windows e Linux a partir de um clone, sem Docker e sem sudo:
 * cria um ambiente Python isolado, instala o pyvalhalla com versão fixa, baixa o
 * recorte OSM do Rio e constrói os ladrilhos. Tudo fica em `.local/`, fora do git.
 *
 * Banco de países (TASK-BG-073): sem ele o Valhalla trata o Rio como mão inglesa (`drive_on_right` falso) e
 * calcula as conversões ao contrário. O recorte do Rio corta as fronteiras, então a do Brasil vem à parte.
 *
 * Uso: node __utilidades-back-office__/valhalla/preparar.mjs [--atualizar-recorte] [--atualizar-fronteira] [--reconstruir]
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
export const LOCAL = join(AQUI, ".local");
const WIN = process.platform === "win32";

/** Versão fixa: rodadas comparáveis exigem o mesmo motor. Trocar é decisão registrada. */
const PYVALHALLA = "pyvalhalla==3.9.0";
/** Recorte da cidade do Rio (BBBike, atualizado semanalmente): o hash vai para o manifesto. */
const RECORTE_URL = "https://download.bbbike.org/osm/bbbike/RiodeJaneiro/RiodeJaneiro.osm.pbf";
const ENDERECO = "tcp://127.0.0.1:8002";
/** Converte a fronteira (XML da Overpass) para PBF, o único formato que o valhalla_build_admins lê. */
const PYOSMIUM = "osmium==4.3.1";
/** Relação OSM do país Brasil (admin_level 2): a fronteira inteira, que o recorte do Rio não traz. */
const FRONTEIRA_RELACAO = 59470;
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];

export const caminhos = {
  venv: join(LOCAL, "venv"),
  python: join(LOCAL, "venv", WIN ? "Scripts/python.exe" : "bin/python"),
  buildConfig: join(LOCAL, "venv", WIN ? "Scripts/valhalla_build_config.exe" : "bin/valhalla_build_config"),
  recorte: join(LOCAL, "rio.osm.pbf"),
  fronteira: join(LOCAL, "fronteira-brasil.osm"),
  fronteiraPbf: join(LOCAL, "fronteira-brasil.osm.pbf"),
  admins: join(LOCAL, "admins.sqlite"),
  ladrilhos: join(LOCAL, "ladrilhos"),
  config: join(LOCAL, "valhalla.json"),
  manifesto: join(LOCAL, "manifesto.json"),
};

/**
 * Ambiente como se o venv estivesse ativado. O pyvalhalla 3.9.0 procura o executável com
 * `which()` no PATH; sem a pasta do venv nele, `python -m valhalla <exe>` falha no Windows.
 */
export function ambienteDoVenv() {
  const chave = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  return { ...process.env, [chave]: `${dirname(caminhos.python)}${WIN ? ";" : ":"}${process.env[chave] ?? ""}`, VIRTUAL_ENV: caminhos.venv };
}

const flags = new Set(process.argv.slice(2));

function rodar(comando, args, opcoes = {}) {
  const r = spawnSync(comando, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: ambienteDoVenv(), ...opcoes });
  if (r.error) throw new Error(`${comando} não executou: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${comando} ${args.join(" ")} saiu com ${r.status}:\n${r.stderr || r.stdout}`);
  return r.stdout;
}

/** Python >= 3.12: o pyvalhalla publica um único wheel abi3 a partir dessa versão. */
function acharPython() {
  const candidatos = WIN
    ? [
        ["py", ["-3"]],
        ["python", []],
      ]
    : [
        ["python3", []],
        ["python", []],
      ];
  for (const [cmd, prefixo] of candidatos) {
    const r = spawnSync(cmd, [...prefixo, "-c", "import sys; print('%d.%d' % sys.version_info[:2])"], { encoding: "utf8" });
    if (r.status !== 0) continue;
    const [maior, menor] = r.stdout.trim().split(".").map(Number);
    if (maior > 3 || (maior === 3 && menor >= 12)) return [cmd, prefixo, r.stdout.trim()];
  }
  throw new Error("Python 3.12 ou mais novo não encontrado. Windows: instale pelo python.org. Ubuntu 24.04: sudo apt install python3 python3-venv");
}

async function baixar(url, destino) {
  const resposta = await fetch(url, { headers: { "User-Agent": "eu-roteirizo-laboratorio/valhalla" } });
  if (!resposta.ok || !resposta.body) throw new Error(`download falhou (${resposta.status}): ${url}`);
  const temporario = `${destino}.parcial`;
  await pipeline(Readable.fromWeb(resposta.body), createWriteStream(temporario));
  rmSync(destino, { force: true });
  renameSync(temporario, destino);
}

/** Fronteira do Brasil pela Overpass, com espelho de reserva; a Overpass recusa (406) pedido sem User-Agent. */
async function baixarFronteira(destino) {
  const consulta = `[timeout:280];relation(${FRONTEIRA_RELACAO});(._;>;);out body;`;
  const falhas = [];
  for (const url of OVERPASS) {
    try {
      const resposta = await fetch(url, {
        method: "POST",
        headers: { "User-Agent": "eu-roteirizo-laboratorio/valhalla", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: consulta }),
      });
      const texto = resposta.ok ? await resposta.text() : "";
      if (texto.includes(`<relation id="${FRONTEIRA_RELACAO}"`)) {
        writeFileSync(destino, texto);
        return url;
      }
      falhas.push(`${url}: HTTP ${resposta.status}`);
    } catch (erro) {
      falhas.push(`${url}: ${erro.message}`);
    }
  }
  throw new Error(`Fronteira do Brasil não baixou pela Overpass (${falhas.join("; ")}). Sem ela os ladrilhos sairiam com mão inglesa.`);
}

/** Países do banco gerado, lidos pelo sqlite3 do próprio Python do venv. */
function paisesDoBanco() {
  const script = `import json,sqlite3,sys; c=sqlite3.connect(sys.argv[1]); print(json.dumps(c.execute("select name, iso_code, drive_on_right from admins where admin_level=2").fetchall()))`;
  return JSON.parse(rodar(caminhos.python, ["-c", script, caminhos.admins])).map(([nome, iso, maoDireita]) => ({ nome, iso, mao_direita: maoDireita === 1 }));
}

function sha256(arquivo) {
  return createHash("sha256").update(readFileSync(arquivo)).digest("hex");
}

async function main() {
  mkdirSync(LOCAL, { recursive: true });
  const manifesto = existsSync(caminhos.manifesto) ? JSON.parse(readFileSync(caminhos.manifesto, "utf8")) : {};

  if (!existsSync(caminhos.python)) {
    const [cmd, prefixo, versao] = acharPython();
    console.log(`Criando ambiente Python ${versao} em .local/venv`);
    rodar(cmd, [...prefixo, "-m", "venv", caminhos.venv]);
  }
  console.log(`Instalando ${PYVALHALLA}`);
  rodar(caminhos.python, ["-m", "pip", "install", "--disable-pip-version-check", "-q", PYVALHALLA]);
  manifesto.pyvalhalla = rodar(caminhos.python, ["-m", "valhalla", "--version"]).trim();
  rodar(caminhos.python, ["-m", "pip", "install", "--disable-pip-version-check", "-q", PYOSMIUM]);

  if (!existsSync(caminhos.recorte) || flags.has("--atualizar-recorte")) {
    console.log(`Baixando recorte do Rio: ${RECORTE_URL}`);
    await baixar(RECORTE_URL, caminhos.recorte);
    manifesto.recorte = {
      url: RECORTE_URL,
      baixado_em: new Date().toISOString(),
      bytes: statSync(caminhos.recorte).size,
      sha256: sha256(caminhos.recorte),
    };
    flags.add("--reconstruir");
  } else if (!manifesto.recorte) {
    // Recorte baixado por uma execução interrompida: registra o que existe, sem baixar de novo.
    const info = statSync(caminhos.recorte);
    manifesto.recorte = { url: RECORTE_URL, baixado_em: info.mtime.toISOString(), bytes: info.size, sha256: sha256(caminhos.recorte) };
  }

  const config = JSON.parse(rodar(caminhos.buildConfig, ["--mjolnir-tile-dir", caminhos.ladrilhos, "--httpd-service-listen", ENDERECO]));
  // Sem extrato tar nem fusos: o serviço lê a pasta de ladrilhos. O banco de países é obrigatório: sem ele o
  // Valhalla zera drive_on_right e calcula o Rio como mão inglesa (medido em 09/10/26; TASK-BG-073).
  config.mjolnir.tile_extract = "";
  config.mjolnir.traffic_extract = "";
  config.mjolnir.admin = caminhos.admins;
  config.mjolnir.timezone = join(LOCAL, "fusos.sqlite");
  // Matriz de um romaneio inteiro e enriquecimento multi-stop de pernas (sem limite restrito de 20 locais).
  for (const perfil of ["auto", "pedestrian"]) {
    config.service_limits[perfil].max_matrix_location_pairs = 40000;
    config.service_limits[perfil].max_locations = 200;
  }
  // Com a memória reservada entre requisições, o costmatrix do Windows passou a responder "bad allocation"
  // já a partir de 45 pontos depois da primeira falha (30/09/26). Liberando a cada requisição, 65 pontos estáveis.
  config.thor.clear_reserved_memory = true;
  writeFileSync(caminhos.config, JSON.stringify(config, null, 2) + "\n");

  // Banco de países antes dos ladrilhos (TASK-BG-073): fronteira do Brasil -> PBF -> admins.sqlite, conferido.
  if (!existsSync(caminhos.fronteira) || flags.has("--atualizar-fronteira")) {
    console.log(`Baixando a fronteira do Brasil (relação OSM ${FRONTEIRA_RELACAO}) pela Overpass`);
    const fonte = await baixarFronteira(caminhos.fronteira);
    manifesto.fronteira = { fonte, relacao: FRONTEIRA_RELACAO, baixada_em: new Date().toISOString(), bytes: statSync(caminhos.fronteira).size, sha256: sha256(caminhos.fronteira) };
    rmSync(caminhos.admins, { force: true });
  }
  if (!existsSync(caminhos.admins) || !manifesto.admins) {
    console.log("Gerando o banco de países (valhalla_build_admins)");
    rmSync(caminhos.fronteiraPbf, { force: true });
    rmSync(caminhos.admins, { force: true });
    const converter = `import osmium,sys
w=osmium.SimpleWriter(sys.argv[2])
class H(osmium.SimpleHandler):
    def node(s,n): w.add_node(n)
    def way(s,x): w.add_way(x)
    def relation(s,r): w.add_relation(r)
H().apply_file(sys.argv[1]); w.close()`;
    rodar(caminhos.python, ["-c", converter, caminhos.fronteira, caminhos.fronteiraPbf]);
    rodar(caminhos.python, ["-m", "valhalla", "valhalla_build_admins", "-c", caminhos.config, caminhos.fronteiraPbf]);
    const paises = paisesDoBanco();
    if (!paises.some((p) => p.iso === "BR" && p.mao_direita)) {
      throw new Error(`Banco de países sem o Brasil com mão à direita (${JSON.stringify(paises)}). Os ladrilhos não foram reconstruídos.`);
    }
    manifesto.admins = { gerado_em: new Date().toISOString(), paises };
    flags.add("--reconstruir");
  }

  if (!existsSync(caminhos.ladrilhos) || flags.has("--reconstruir")) {
    rmSync(caminhos.ladrilhos, { recursive: true, force: true });
    console.log("Construindo ladrilhos (alguns minutos)");
    const inicio = Date.now();
    rodar(caminhos.python, ["-m", "valhalla", "valhalla_build_tiles", "--quiet", "-c", caminhos.config, caminhos.recorte], { stdio: "inherit" });
    manifesto.ladrilhos = { construidos_em: new Date().toISOString(), duracao_s: Math.round((Date.now() - inicio) / 1000) };
  }

  writeFileSync(caminhos.manifesto, JSON.stringify(manifesto, null, 2) + "\n");
  console.log(`Pronto. Suba o serviço com: node __utilidades-back-office__/valhalla/servir.mjs (${ENDERECO.replace("tcp", "http")})`);
}

const executadoDireto = process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (executadoDireto) {
  main().catch((erro) => {
    console.error(erro.message);
    process.exit(1);
  });
}
