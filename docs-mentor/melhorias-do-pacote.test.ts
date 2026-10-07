/**
 * Testes de integridade e correções do mentor-agent no projeto.
 *
 * Conforme a regra em docs-mentor/melhorias-do-pacote.md:
 * "Quando uma versão do pacote trouxer a correção, a tarefa que atualizar o mentor-agent
 * remove a entrada daqui e o teste dela."
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { problemasDeFormaDoPlano } from "../.mentor/scripts/cmd-plano.ts";
import { descreverContrato } from "../.mentor/scripts/cmd-tarefa.ts";
import { localizarArquivoDaTarefa } from "../.mentor/scripts/executor-gates.ts";
import type { Plano } from "../.mentor/scripts/tipos.ts";

function mentor(...args: string[]): { status: number; saida: string } {
  const res = spawnSync("node", ["mentor.mjs", ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, MENTOR_GATE_TIMEOUT_MS: "30000" },
  });
  return { status: res.status ?? 1, saida: (res.stdout ?? "") + (res.stderr ?? "") };
}

describe("integridade do mentor-agent no projeto piloto", () => {
  it("o pacote instalado e manifesto correspondem a versao v0.16.0", () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "node_modules", "mentor-agent", "package.json"), "utf8"));
    expect(pkg.version).toBe("0.16.0");

    const manifesto = JSON.parse(readFileSync(join(process.cwd(), ".mentor", "manifesto.json"), "utf8"));
    expect(manifesto.versao).toBe("0.16.0");
  });

  it("nenhum patch local fora do registro depois da v0.16.0", () => {
    const res = mentor("patch", "listar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("versao base 0.16.0");
    expect(res.saida).not.toContain("Sem Registro de Patch");
    expect(res.saida).not.toContain("Modificacao Alem do Registrado");
  });

  it("node mentor.mjs verificar aprova marcadores, tetos, integridade referencial e carregamento", () => {
    const res = mentor("verificar");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("APROVADO");
    expect(res.saida).toContain("Cinco familias");
  }, 30_000);

  it("node mentor.mjs doctor roda em modo somente leitura com saida 0", () => {
    const res = mentor("doctor");
    expect(res.status).toBe(0);
    expect(res.saida).toContain("SAUDE DO PROJETO");
  }, 60_000);
});

describe("TASK-CHORE-044: correcoes locais do CLI vistas na TASK-BG-052", () => {
  it("C044-1: descreverContrato mostra a forma do contrato e nunca undefined", () => {
    const contrato = { forma: "normalizeAddressImport(rows)", tipo: "codigo" as const, onde_vive: "src/utils/addressImport.ts", fatia_que_cria: "TASK-BG-052" };
    expect(descreverContrato(contrato)).toBe("normalizeAddressImport(rows) [codigo] · vive em src/utils/addressImport.ts");
    expect(descreverContrato({ forma: null, tipo: null, onde_vive: null, fatia_que_cria: null, dados_compartilhados: "legado" })).toBe("legado");
    expect(descreverContrato({ forma: null, tipo: null, onde_vive: null, fatia_que_cria: null })).toBe("(forma nao declarada)");
  });

  it("C044-2: problemasDeFormaDoPlano recusa texto corrido e nomeia os campos que faltam", () => {
    const completo = {
      estado_da_arte: { implementacoes_consolidadas: ["libpostal"], motivo_descarte: "servidor", o_que_resta_construir: "pino" },
      custo_de_oportunidade: { o_que_existe_pronto: "libpostal", custo_estimado: "MIT", dependencias_ou_infra: "WASM", tempo_substituido: "3 dias" },
    } as unknown as Partial<Plano>;
    expect(problemasDeFormaDoPlano(completo, true)).toEqual([]);

    const emTexto = { estado_da_arte: "libpostal descartado", custo_de_oportunidade: "nao compensa" } as unknown as Partial<Plano>;
    const problemas = problemasDeFormaDoPlano(emTexto, false);
    expect(problemas).toHaveLength(2);
    expect(problemas[0]).toContain('"estado_da_arte" precisa ser um objeto com implementacoes_consolidadas, motivo_descarte, o_que_resta_construir, nao texto corrido');
    expect(problemas[1]).toContain("o_que_existe_pronto, custo_estimado, dependencias_ou_infra, tempo_substituido");

    const incompleto = { estado_da_arte: { implementacoes_consolidadas: "libpostal", motivo_descarte: "servidor", o_que_resta_construir: " " } } as unknown as Partial<Plano>;
    expect(problemasDeFormaDoPlano(incompleto, false)).toEqual(['secao "estado_da_arte" incompleta no plano: falta implementacoes_consolidadas, o_que_resta_construir']);

    expect(problemasDeFormaDoPlano({}, false)).toEqual([]);
    expect(problemasDeFormaDoPlano({}, true)).toHaveLength(2);
  });

  it("C044-3: localizarArquivoDaTarefa acha tarefa concluida com prefixo de data", () => {
    const raiz = mkdtempSync(join(tmpdir(), "chore-044-"));
    try {
      const abertas = join(raiz, "abertas");
      const concluidas = join(raiz, "concluidas");
      mkdirSync(abertas);
      mkdirSync(concluidas);
      writeFileSync(join(abertas, "TASK-RF-001.json"), "{}");
      writeFileSync(join(concluidas, "2026-10-05--22h16--TASK-BG-052.json"), "{}");
      writeFileSync(join(concluidas, "2026-10-05--22h16--TASK-BG-0520.json"), "{}");
      const pastas = { abertas, concluidas };

      expect(localizarArquivoDaTarefa("TASK-RF-001", pastas)).toBe(join(abertas, "TASK-RF-001.json"));
      expect(localizarArquivoDaTarefa("TASK-BG-052", pastas)).toBe(join(concluidas, "2026-10-05--22h16--TASK-BG-052.json"));
      expect(localizarArquivoDaTarefa("TASK-BG-999", pastas)).toBeNull();
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });
});

describe("TASK-CHORE-048: dever de ponderar tudo no nucleo", () => {
  const ler = (caminho: string) => readFileSync(join(process.cwd(), caminho), "utf8");

  it("C048-1: o nucleo traz o dever de ponderar e nao traz mais o dever de contrariar", () => {
    const nucleo = ler(".mentor/nucleo.md");
    expect(nucleo).toContain("8. **O dever de ponderar tudo.**");
    expect(nucleo).not.toContain("O dever de contrariar");
    const principio = nucleo.slice(nucleo.indexOf("8. **O dever de ponderar tudo.**"), nucleo.indexOf("## 4 ·")).replace(/\s+/g, " ");
    for (const trecho of [
      "inclusive ordens curtas, diretas, aparentemente simples ou mudanças de direção",
      "*este problema tem nome? Existe biblioteca ou ferramenta consolidada? Por que não estamos usando?*",
      "objetivos, restrições explícitas e decisões informadas devem ser respeitados",
      "distinguindo evidência, hipótese e preferência",
      "sua exposição é proporcional ao risco e não cria novo portão",
      "Não reabra decisão informada sem nova evidência ou mudança material",
    ]) {
      expect(principio).toContain(trecho);
    }
  });

  it("C048-2: o §2 trata pedido curto como hipotese a avaliar", () => {
    const nucleo = ler(".mentor/nucleo.md");
    expect(nucleo).toContain("Solução sugerida pelo humano, longa ou curta, é hipótese a avaliar antes de planejar ou agir. Pedido curto não dispensa esse crivo.");
    expect(nucleo).toContain("nova evidência ou mudança material exige apresentar a objeção antes de prosseguir");
    expect(nucleo).not.toContain("Solução sugerida pelo humano é hipótese, não especificação;");
  });

  it("C048-3: AGENTS.md e os textos normativos do mentor sem o nome antigo", () => {
    expect(ler("AGENTS.md")).toContain("8. **O dever de ponderar tudo.**");
    expect(ler("AGENTS.md")).not.toContain("O dever de contrariar");
    expect(ler(".mentor/processos/tarefa.md")).toContain("sem exercer o dever de ponderar");
    const busca = spawnSync("git", ["grep", "-n", "dever de contrariar", "--", ".mentor/*.md", ".mentor/**/*.md", ".mentor/tetos.json"], { encoding: "utf8" });
    expect(busca.stdout).toBe("");
  });
});
