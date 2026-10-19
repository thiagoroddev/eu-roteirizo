import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { agora, caminhoCorrespondeDeclaracao, caminhos, escreverJson, lerJson } from './arquivos.ts'
import { arquivoEhCodigo } from './cmd-hooks.ts'
import { baseDoEscopoDaTarefa } from './cobertura-incremental.ts'
import { HABILIDADES_DE_REVISAO, hashSha256 } from './revisao-incremental.ts'
import type { PerfilDeProcesso } from './politica-rigor.ts'
import { carregarContexto, carregarRequisitos, carregarTarefas } from './vistas.ts'
import type { AchadoDaRevisao, Contexto, Ferramenta, Requisito, RevisaoDeTask, Tarefa } from './tipos.ts'

/**
 * Revisao de task (TASK-CHORE-050): revisao leve so' do codigo que a tarefa criou e alterou,
 * antes do Portao 2. Monta o que a IA precisa e nada alem: o escopo, o lint so' nas linhas novas,
 * as habilidades e os padroes do que foi tocado, os RNF do projeto e, quando busca e nao encontra,
 * a sugestao de criar. Nao substitui a REV: quem revisa e' a mesma sessao que escreveu.
 */

export interface ArquivoTocado {
  caminho: string
  novo: boolean
  /** Faixas de linhas adicionadas, [inicio, fim] inclusive. */
  linhas: Array<[number, number]>
}

export interface Violacao {
  arquivo: string
  linha: number
  regra: string | null
  mensagem: string
}

export interface ItemDeCarga {
  nome: string
  caminho: string | null
  motivo: string
}

export interface CargaDaRevisao {
  habilidades: ItemDeCarga[]
  padroes: ItemDeCarga[]
  rnf: Array<{ id: string; enunciado: string; motivo?: string }>
  /** O que a revisao buscou e nao encontrou, com o comando para criar. */
  sugestoes: string[]
}


type SinaisDeTocado = { pacotes?: string[]; arquivos?: string[] }

interface ConfiguracaoDaRevisao {
  lint_json?: string | null
  inventario?: string[]
  /** RNF com sinais so' entram quando a tarefa toca a area deles; RNF sem entrada entra sempre. */
  rnf?: Record<string, SinaisDeTocado>
  /**
   * Habilidades do proprio projeto (docs-mentor/skills/) carregadas quando a tarefa toca os caminhos declarados
   * (TASK-CHORE-060). O gatilho fica no contexto do projeto: o pacote nao conhece caminhos de projeto.
   */
  habilidades?: Record<string, SinaisDeTocado>
}

function git(raiz: string, args: string[]): string {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  // Buffer estourado chega em `r.error` (ENOBUFS) com stderr vazio: sem ele a mensagem so' repetia o comando.
  if (r.error || r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.error?.message ?? (r.stderr ?? '').trim()}`)
  return r.stdout ?? ''
}

/**
 * `git diff` gravado em arquivo e lido dali, sem passar pelo buffer do processo. O diff da integracao de
 * um epico com saidas de laboratorio passou de 64 MB (TASK-CHORE-065), e nenhum teto fixo serve a todos.
 */
function gitDiffEmArquivo(raiz: string, args: string[]): string {
  const pasta = mkdtempSync(join(tmpdir(), 'mentor-diff-'))
  try {
    const saida = join(pasta, 'diff.txt')
    git(raiz, ['diff', `--output=${saida}`, ...args])
    return readFileSync(saida, 'utf8')
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
}

/** Copias das skills geradas por `mentor gerar`: a fonte e' .mentor/skills/ ou docs-mentor/skills/. */
const COPIAS_GERADAS = ['.claude/skills/', '.agents/skills/']

function entraNaRevisao(caminho: string): boolean {
  return arquivoEhCodigo(caminho) && !caminho.startsWith('docs-mentor/') && !caminho.endsWith('.md') &&
    !COPIAS_GERADAS.some((pasta) => caminho.startsWith(pasta))
}

/** Faixas adicionadas de um `git diff -U0`, por arquivo. */
export function faixasAdicionadas(diff: string): Map<string, Array<[number, number]>> {
  const faixas = new Map<string, Array<[number, number]>>()
  let atual: string | null = null
  for (const linha of diff.split('\n')) {
    if (linha.startsWith('+++ ')) {
      const alvo = linha.slice(4).trim()
      atual = alvo === '/dev/null' ? null : alvo.replace(/^b\//, '')
      if (atual && !faixas.has(atual)) faixas.set(atual, [])
      continue
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(linha)
    if (hunk && atual) {
      const inicio = Number(hunk[1])
      const quantidade = hunk[2] === undefined ? 1 : Number(hunk[2])
      if (quantidade > 0) faixas.get(atual)!.push([inicio, inicio + quantidade - 1])
    }
  }
  return faixas
}

/** Codigo criado e alterado desde `base`, inclusive o nao commitado e o arquivo novo nao rastreado. */
export function escopoDaTarefa(raiz: string, base: string): ArquivoTocado[] {
  const tocados: ArquivoTocado[] = []
  // Arquivo apagado nao tem linha adicionada; fora do diff, a remocao em massa nao estoura o buffer (TASK-CHORE-053).
  // --relative: projeto numa subpasta do repositorio ve so' a propria pasta, como o ls-files abaixo.
  for (const [caminho, linhas] of faixasAdicionadas(gitDiffEmArquivo(raiz, ['-U0', '--no-color', '--no-ext-diff', '--diff-filter=d', '--relative', base, '--']))) {
    if (entraNaRevisao(caminho) && linhas.length) tocados.push({ caminho, novo: false, linhas })
  }
  for (const caminho of git(raiz, ['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)) {
    if (!entraNaRevisao(caminho)) continue
    const caminhoAbs = join(raiz, caminho)
    try {
      if (statSync(caminhoAbs).isDirectory()) continue
    } catch {
      continue
    }
    const texto = readFileSync(caminhoAbs, 'utf8')
    const total = texto.split('\n').length - (texto.endsWith('\n') ? 1 : 0)
    if (total > 0) tocados.push({ caminho, novo: true, linhas: [[1, total]] })
  }
  return tocados.sort((a, b) => a.caminho.localeCompare(b.caminho))
}

const naFaixa = (linha: number, faixas: Array<[number, number]>) => faixas.some(([i, f]) => linha >= i && linha <= f)

export interface ResultadoDoLint {
  violacoes: Violacao[]
  /** Arquivo do escopo que o lint nao conferiu (ignorado pela configuracao, ou mensagem sem linha). */
  naoConferidos: Array<{ arquivo: string; motivo: string }>
}

/**
 * Mensagens do `eslint -f json` que caem em linha adicionada. O legado do mesmo arquivo fica de fora.
 * Arquivo ignorado pelo lint vem sem linha: aparece como nao conferido, nunca como "sem violacao".
 */
export function filtrarLintPorLinhas(saidaJson: string, escopo: ArquivoTocado[], raiz: string): ResultadoDoLint {
  const porArquivo = new Map(escopo.map((a) => [a.caminho, a.linhas]))
  const resultados = JSON.parse(saidaJson) as Array<{ filePath: string; messages: Array<{ ruleId: string | null; message: string; line?: number }> }>
  const violacoes: Violacao[] = []
  const naoConferidos: Array<{ arquivo: string; motivo: string }> = []
  for (const r of resultados) {
    const arquivo = relative(raiz, r.filePath).replace(/\\/g, '/')
    const faixas = porArquivo.get(arquivo)
    if (!faixas) continue
    for (const m of r.messages) {
      if (m.line === undefined || m.line === null) naoConferidos.push({ arquivo, motivo: m.message })
      else if (naFaixa(m.line, faixas)) violacoes.push({ arquivo, linha: m.line, regra: m.ruleId, mensagem: m.message })
    }
  }
  return { violacoes, naoConferidos }
}

/** Nome do pacote de um especificador de import, ou null para relativo, alias e modulo do Node. */
export function pacoteDoImport(especificador: string): string | null {
  if (/^(\.|\/|@\/|node:|~)/.test(especificador)) return null
  const partes = especificador.split('/')
  return especificador.startsWith('@') ? partes.slice(0, 2).join('/') : partes[0]!
}

export function pacotesImportados(texto: string): string[] {
  const achados = new Set<string>()
  const padrao = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"]([^'"]+)['"]/g
  for (const m of texto.matchAll(padrao)) {
    const pacote = pacoteDoImport(m[1]!)
    if (pacote) achados.add(pacote)
  }
  return [...achados].sort()
}

function cobrePacote(padroes: string[], pacote: string): boolean {
  return padroes.some((p) => (p.endsWith('*') ? pacote.startsWith(p.slice(0, -1)) : p === pacote))
}

function localizarHabilidade(raiz: string, nome: string): string | null {
  for (const base of ['.mentor/skills', 'docs-mentor/skills']) {
    const caminho = `${base}/${nome}/SKILL.md`
    if (existsSync(join(raiz, caminho))) return caminho
  }
  return null
}

/** Dependencias declaradas no package.json: pacote importado fora delas e' do proprio projeto ou alias. */
function dependenciasDeclaradas(raiz: string): Set<string> {
  const arquivo = join(raiz, 'package.json')
  if (!existsSync(arquivo)) return new Set()
  const pkg = JSON.parse(readFileSync(arquivo, 'utf8')) as Record<string, Record<string, string> | undefined>
  return new Set([...Object.keys(pkg['dependencies'] ?? {}), ...Object.keys(pkg['devDependencies'] ?? {})])
}

/**
 * O que a revisao carrega para o que foi tocado: habilidade da area (e as do plano), padrao de
 * stack de cada ferramenta tocada e os RNF vigentes. O que falta vira sugestao com o comando.
 */
export function selecionarCarga(
  raiz: string,
  escopo: ArquivoTocado[],
  tarefa: Pick<Tarefa, 'plano'>,
  ferramentas: Ferramenta[],
  requisitos: Requisito[],
  sinaisDosRnf: Record<string, SinaisDeTocado> = {},
  sinaisDasHabilidades: Record<string, SinaisDeTocado> = {},
): CargaDaRevisao {
  const sugestoes: string[] = []
  const habilidades = new Map<string, ItemDeCarga>()
  const adicionarHabilidade = (nome: string, motivo: string, sugerirSeFaltar: boolean) => {
    const atual = habilidades.get(nome)
    if (atual) { atual.motivo += `; ${motivo}`; return }
    const caminho = localizarHabilidade(raiz, nome)
    if (!caminho && sugerirSeFaltar) {
      sugestoes.push(`habilidade "${nome}" (${motivo}) nao existe em .mentor/skills/ nem em docs-mentor/skills/: crie docs-mentor/skills/${nome}/SKILL.md`)
    }
    habilidades.set(nome, { nome, caminho, motivo })
  }
  adicionarHabilidade('revisao', 'roteiro do modo leve', false)
  for (const h of HABILIDADES_DE_REVISAO) {
    const tocou = escopo.find((a) => h.caminho(a.caminho))
    if (tocou) adicionarHabilidade(h.habilidade, `tocou ${tocou.caminho}`, true)
  }
  // Gatilhos do projeto (contexto.revisao_de_task.habilidades), mesmos sinais por arquivo dos RNF (TASK-CHORE-060).
  for (const [nome, sinais] of Object.entries(sinaisDasHabilidades)) {
    const tocou = escopo.find((a) => caminhoCorrespondeDeclaracao(a.caminho, sinais.arquivos ?? []))
    if (tocou) adicionarHabilidade(nome, `tocou ${tocou.caminho} (gatilho do projeto)`, true)
  }
  const habilidadesDeclaradas = tarefa.plano?.habilidades?.execucao as unknown[] | undefined
  for (const item of habilidadesDeclaradas ?? []) {
    const nome = typeof item === 'string'
      ? item
      : item !== null && typeof item === 'object' && !Array.isArray(item)
        ? (item as { nome?: unknown }).nome
        : undefined
    if (typeof nome === 'string' && nome.trim()) adicionarHabilidade(nome.trim(), 'declarada no plano', true)
  }

  const textos = new Map(escopo.map((a) => [a.caminho, existsSync(join(raiz, a.caminho)) ? readFileSync(join(raiz, a.caminho), 'utf8') : '']))
  const importados = new Set([...textos.values()].flatMap(pacotesImportados))
  const padroes: ItemDeCarga[] = []
  /** Por que os sinais casam com o que a tarefa tocou, ou null. */
  const tocadoPor = (sinais: SinaisDeTocado): string | null => {
    const porPacote = [...importados].find((p) => cobrePacote(sinais.pacotes ?? [], p))
    if (porPacote) return `importa ${porPacote}`
    const porArquivo = escopo.find((a) => caminhoCorrespondeDeclaracao(a.caminho, sinais.arquivos ?? []))
    return porArquivo ? `tocou ${porArquivo.caminho}` : null
  }
  for (const f of ferramentas) {
    const motivo = tocadoPor(f.sinais ?? {})
    if (!motivo) continue
    if (f.padrao) {
      padroes.push({ nome: f.nome, caminho: f.padrao, motivo })
    } else {
      sugestoes.push(
        `ferramenta "${f.nome}" (${motivo}) sem padrao escrito${f.dispensa_motivo ? ` (dispensa declarada: ${f.dispensa_motivo})` : ''}: ` +
        `node mentor.mjs stack ${JSON.stringify(f.nome)}`,
      )
    }
  }
  const dependencias = dependenciasDeclaradas(raiz)
  for (const pacote of [...importados].filter((p) => dependencias.has(p)).sort()) {
    if (!ferramentas.some((f) => cobrePacote(f.sinais?.pacotes ?? [], pacote))) {
      sugestoes.push(`pacote "${pacote}" importado nos arquivos tocados sem ferramenta em contexto.ferramentas que o cubra: declare a ferramenta (sinais.pacotes) e escreva o padrao (node mentor.mjs stack <nome>)`)
    }
  }

  const rnf: CargaDaRevisao['rnf'] = []
  for (const r of requisitos.filter((x) => x.tipo === 'RNF' && x.status !== 'cancelado')) {
    const sinais = sinaisDosRnf[r.id]
    if (!sinais) { rnf.push({ id: r.id, enunciado: r.enunciado }); continue }
    const motivo = tocadoPor(sinais)
    if (motivo) rnf.push({ id: r.id, enunciado: r.enunciado, motivo })
  }
  return { habilidades: [...habilidades.values()], padroes, rnf, sugestoes }
}

/** Exports alterados em arquivo que ja existia, e o codigo que os usa. Arquivo novo ainda nao tem quem o use. */
function quemUsaOQueMudou(raiz: string, escopo: ArquivoTocado[]): Array<{ nome: string; arquivo: string; usado_em: string[] }> {
  const usos: Array<{ nome: string; arquivo: string; usado_em: string[] }> = []
  for (const a of escopo.filter((x) => !x.novo)) {
    const linhas = readFileSync(join(raiz, a.caminho), 'utf8').split('\n')
    for (const [i, f] of a.linhas) {
      for (const linha of linhas.slice(i - 1, f)) {
        const m = /^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/.exec(linha)
        if (!m) continue
        const r = spawnSync('git', ['grep', '-l', '-w', m[1]!, '--', '.'], { cwd: raiz, encoding: 'utf8' })
        const usado_em = (r.stdout ?? '').split('\n').filter((x) => x && x !== a.caminho && arquivoEhCodigo(x))
        usos.push({ nome: m[1]!, arquivo: a.caminho, usado_em })
      }
    }
  }
  return usos
}


function inventario(raiz: string, globs: string[]): string[] {
  if (!globs.length) return []
  return git(raiz, ['ls-files']).split('\n')
    .filter((p) => p && caminhoCorrespondeDeclaracao(p, globs) && !/\.(test|spec)\.[cm]?[jt]sx?$/.test(p))
}

/** Uma linha por pasta, so' o nome de cada arquivo: cem arquivos cabem em poucas linhas. */
export function inventarioAgrupado(arquivos: string[]): string[] {
  const porPasta = new Map<string, string[]>()
  for (const a of arquivos) {
    const i = a.lastIndexOf('/')
    const pasta = i < 0 ? '.' : a.slice(0, i)
    porPasta.set(pasta, [...(porPasta.get(pasta) ?? []), a.slice(i + 1).replace(/\.[cm]?[jt]sx?$/, '')])
  }
  return [...porPasta].sort(([a], [b]) => a.localeCompare(b)).map(([pasta, nomes]) => `- ${pasta}/: ${nomes.join(', ')}`)
}

const LIMITE_DA_LISTA = 60
const resumirLista = (itens: string[]) =>
  itens.length > LIMITE_DA_LISTA ? [...itens.slice(0, LIMITE_DA_LISTA), `(+${itens.length - LIMITE_DA_LISTA})`] : itens

function rodarLint(raiz: string, comando: string, escopo: ArquivoTocado[]): ResultadoDoLint & { erro: string | null } {
  const r = spawnSync(`${comando} ${escopo.map((a) => JSON.stringify(a.caminho)).join(' ')}`, {
    cwd: raiz, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024,
  })
  const saida = (r.stdout ?? '').trim()
  if (!saida.startsWith('[')) return { violacoes: [], naoConferidos: [], erro: (r.stderr || saida || `saida ${r.status}`).trim().slice(0, 500) }
  return { ...filtrarLintPorLinhas(saida, escopo, raiz), erro: null }
}

/** O codigo revisado, por caminho e conteudo: mudou depois do registro, a revisao venceu. */
export function digestDoCodigo(raiz: string, escopo: ArquivoTocado[]): string {
  return hashSha256(escopo.map((a) => {
    const arquivo = join(raiz, a.caminho)
    return `${a.caminho}\n${existsSync(arquivo) ? readFileSync(arquivo, 'utf8') : ''}`
  }).join('\0'))
}

export interface PacoteDaRevisao {
  texto: string
  escopo: ArquivoTocado[]
  carga: CargaDaRevisao | null
  mecanica: RevisaoDeTask['mecanica']
  linhasAdicionadas: number
  duracaoMs: number
}

/** Monta o pacote da revisao sem imprimir: o texto e os dados que o registro guarda. */
export function montarPacote(raiz: string, tarefa: Tarefa, ctx: Contexto, requisitos: Requisito[]): PacoteDaRevisao {
  if (!tarefa.commit_base) throw new Error(`${tarefa.id} nao tem commit_base: a revisao recorta o diff a partir do inicio da tarefa (task iniciar).`)
  const inicio = Date.now()
  const config = ((ctx as unknown as Record<string, unknown>)['revisao_de_task'] ?? {}) as ConfiguracaoDaRevisao
  const ramoPrincipal = (ctx['versionamento'] as { ramo_principal?: string } | undefined)?.ramo_principal ?? 'main'
  const baseDaTarefa = baseDoEscopoDaTarefa(raiz, tarefa.commit_base, ramoPrincipal)
  const escopo = escopoDaTarefa(raiz, baseDaTarefa)
  const base = baseDaTarefa.slice(0, 7)
  const saida: string[] = [`# Revisao de task · ${tarefa.id}`, '', `Escopo: codigo criado e alterado desde ${base}, sem docs-mentor/ e sem .md.`, '']
  const mecanica: RevisaoDeTask['mecanica'] = { declarada: Boolean(config.lint_json), violacoes: 0, nao_conferidos: [], erro: null }
  if (!escopo.length) {
    saida.push('Nenhum codigo no escopo: nada a revisar.')
    return { texto: saida.join('\n'), escopo, carga: null, mecanica, linhasAdicionadas: 0, duracaoMs: Date.now() - inicio }
  }
  const linhasAdicionadas = escopo.reduce((n, a) => n + a.linhas.reduce((m, [i, f]) => m + f - i + 1, 0), 0)
  saida.push(`## Arquivos (${escopo.length}, ${linhasAdicionadas} linhas adicionadas)`, '')
  for (const a of escopo) saida.push(`- \`${a.caminho}\`${a.novo ? ' (novo)' : ''}: linhas ${a.linhas.map(([i, f]) => (i === f ? `${i}` : `${i}-${f}`)).join(', ')}`)
  saida.push('', `Diff: git diff ${base} -- <arquivo> (arquivo novo: leia inteiro).`, '')

  saida.push('## Camada mecanica (lint so nas linhas adicionadas)', '')
  if (!config.lint_json) {
    saida.push('Nao declarada: contexto.revisao_de_task.lint_json ausente. Nada foi conferido por regra.')
  } else {
    const lint = rodarLint(raiz, config.lint_json, escopo)
    mecanica.erro = lint.erro
    mecanica.violacoes = lint.violacoes.length
    mecanica.nao_conferidos = [...new Set(lint.naoConferidos.map((n) => n.arquivo))]
    if (lint.erro) {
      saida.push(`O comando nao devolveu JSON (${config.lint_json}): ${lint.erro}`)
    } else {
      const conferidos = escopo.length - mecanica.nao_conferidos.length
      if (conferidos === 0) saida.push(`Nenhum arquivo do escopo foi conferido pelo lint (${config.lint_json}).`)
      else if (!lint.violacoes.length) saida.push(`Nenhuma violacao em linha adicionada nos ${conferidos} arquivo(s) conferido(s) (${config.lint_json}).`)
      for (const v of lint.violacoes) saida.push(`- \`${v.arquivo}:${v.linha}\` ${v.regra ?? '(sem regra)'}: ${v.mensagem}`)
      for (const n of lint.naoConferidos) saida.push(`- nao conferido: \`${n.arquivo}\` (${n.motivo})`)
    }
  }

  const carga = selecionarCarga(raiz, escopo, tarefa, ctx.ferramentas ?? [], requisitos, config.rnf ?? {}, config.habilidades ?? {})
  saida.push('', '## Carregue antes de revisar (so o que a tarefa tocou)', '')
  for (const h of carga.habilidades) saida.push(`- habilidade \`${h.nome}\`${h.caminho ? `: ${h.caminho}` : ' (nao encontrada)'} · ${h.motivo}`)
  for (const p of carga.padroes) saida.push(`- padrao de ${p.nome}: ${p.caminho} · ${p.motivo}`)
  if (carga.sugestoes.length) {
    saida.push('', '## Buscado e nao encontrado: sugerir a criacao', '')
    for (const s of carga.sugestoes) saida.push(`- ${s}`)
  }
  if (carga.rnf.length) {
    saida.push('', '## Requisitos nao funcionais do projeto (conferir no codigo da tarefa)', '')
    for (const r of carga.rnf) saida.push(`- ${r.id}${r.motivo ? ` (${r.motivo})` : ''}: ${r.enunciado}`)
  }
  const usos = quemUsaOQueMudou(raiz, escopo)
  if (usos.length) {
    saida.push('', '## Quem usa o que mudou', '')
    for (const u of usos) saida.push(`- \`${u.nome}\` (${u.arquivo}): ${u.usado_em.length ? resumirLista(u.usado_em).join(', ') : 'sem uso fora do arquivo'}`)
  }
  const reuso = inventario(raiz, config.inventario ?? [])
  if (reuso.length) {
    saida.push('', `## Inventario de reuso (${reuso.length} arquivos de contexto.revisao_de_task.inventario)`, '')
    saida.push(...inventarioAgrupado(reuso))
  }
  saida.push(
    '',
    '## Roteiro',
    '',
    'Siga "Modo leve: revisao de task" em .mentor/skills/revisao/SKILL.md: no maximo 5 achados, cada um com problema concreto no codigo desta tarefa.',
    `Registre com: node mentor.mjs task revisar ${tarefa.id} --registrar <arquivo.json> ({ "escopo_examinado": "...", "achados": [...] }).`,
  )
  const duracaoMs = Date.now() - inicio
  saida.push('', `(montado em ${duracaoMs} ms)`)
  return { texto: saida.join('\n'), escopo, carga, mecanica, linhasAdicionadas, duracaoMs }
}

export const NIVEIS_DE_ACHADO: AchadoDaRevisao['nivel'][] = ['bloqueante', 'recomendacao', 'observacao']
export const DESTINOS_DE_ACHADO_DA_REVISAO: AchadoDaRevisao['destino'][] = ['corrigir', 'divida', 'tarefa', 'descartar']
const LIMITE_DE_ACHADOS = 5

const textoPreenchido = (v: unknown) => typeof v === 'string' && v.trim().length > 0

/** O que impede gravar a revisao. Lista vazia: pode gravar. */
export function problemasDoRegistro(entrada: unknown): string[] {
  const e = entrada as { achados?: unknown } | null
  if (!e || !Array.isArray(e.achados)) return ['o registro precisa de "achados" (lista, pode ser vazia)']
  const problemas: string[] = []
  if (e.achados.length > LIMITE_DE_ACHADOS) problemas.push(`${e.achados.length} achados: o modo leve aceita no maximo ${LIMITE_DE_ACHADOS}, os mais relevantes`)
  e.achados.forEach((bruto, i) => {
    const a = (bruto ?? {}) as Record<string, unknown>
    if (!NIVEIS_DE_ACHADO.includes(a['nivel'] as never)) problemas.push(`achado ${i + 1}: nivel deve ser ${NIVEIS_DE_ACHADO.join(', ')}`)
    for (const campo of ['arquivo', 'problema', 'sugestao']) {
      if (!textoPreenchido(a[campo])) problemas.push(`achado ${i + 1}: "${campo}" vazio`)
    }
    if (a['linha'] !== undefined && a['linha'] !== null && !Number.isInteger(a['linha'])) problemas.push(`achado ${i + 1}: "linha" deve ser numero ou null`)
    if (!DESTINOS_DE_ACHADO_DA_REVISAO.includes(a['destino'] as never)) problemas.push(`achado ${i + 1}: destino deve ser ${DESTINOS_DE_ACHADO_DA_REVISAO.join(', ')}`)
    if (a['destino'] === 'descartar' && !textoPreenchido(a['motivo'])) problemas.push(`achado ${i + 1}: descartar exige "motivo"`)
  })
  return problemas
}

/** Grava a revisao na tarefa como evidencia, presa ao codigo revisado pelo digest. */
export function registrarRevisao(raiz: string, tarefa: Tarefa, ctx: Contexto, requisitos: Requisito[], entrada: unknown, caminhoDaTarefa: string): RevisaoDeTask {
  const problemas = problemasDoRegistro(entrada)
  if (problemas.length) throw new Error(`Revisao nao registrada:\n  - ${problemas.join('\n  - ')}`)
  const pacote = montarPacote(raiz, tarefa, ctx, requisitos)
  const e = entrada as { escopo_examinado?: string | null; achados: AchadoDaRevisao[] }
  const revisao: RevisaoDeTask = {
    em: agora().log,
    commit_base: tarefa.commit_base!,
    digest_do_codigo: digestDoCodigo(raiz, pacote.escopo),
    duracao_ms: pacote.duracaoMs,
    linhas_adicionadas: pacote.linhasAdicionadas,
    arquivos: pacote.escopo.map((a) => a.caminho),
    carregado: [
      ...(pacote.carga?.habilidades ?? []).map((h) => `habilidade:${h.nome}`),
      ...(pacote.carga?.padroes ?? []).map((p) => `padrao:${p.nome}`),
    ],
    mecanica: pacote.mecanica,
    escopo_examinado: textoPreenchido(e.escopo_examinado) ? e.escopo_examinado! : null,
    achados: e.achados.map((a) => ({ ...a, linha: a.linha ?? null, motivo: a.motivo ?? null })),
  }
  escreverJson(caminhoDaTarefa, { ...lerJson<Tarefa>(caminhoDaTarefa), revisao_de_task: revisao })
  return revisao
}

export interface EstadoDaRevisao {
  situacao: 'sem-codigo' | 'ausente' | 'vencida' | 'atual'
  /** Bloqueante com destino "corrigir" e o codigo igual ao revisado: nao foi corrigido. */
  bloqueantes: AchadoDaRevisao[]
}

/** Mesma base do pacote da revisao: o merge-base com o ramo principal depois de traze-lo (TASK-BG-095). */
export function estadoDaRevisao(raiz: string, tarefa: Tarefa, ramoPrincipal = 'main'): EstadoDaRevisao {
  const escopo = tarefa.commit_base ? escopoDaTarefa(raiz, baseDoEscopoDaTarefa(raiz, tarefa.commit_base, ramoPrincipal)) : []
  if (!escopo.length) return { situacao: 'sem-codigo', bloqueantes: [] }
  const revisao = tarefa.revisao_de_task
  if (!revisao) return { situacao: 'ausente', bloqueantes: [] }
  if (revisao.digest_do_codigo !== digestDoCodigo(raiz, escopo)) return { situacao: 'vencida', bloqueantes: [] }
  return { situacao: 'atual', bloqueantes: revisao.achados.filter((a) => a.nivel === 'bloqueante' && a.destino === 'corrigir') }
}

export function revisar(id: string, flags: { registrar?: string } = {}): number {
  const c = caminhos()
  const tarefa = carregarTarefas().find((t) => t.id === id)
  if (!tarefa) throw new Error(`Tarefa ${id} nao encontrada.`)
  const ctx = carregarContexto()
  const requisitos = carregarRequisitos() as Requisito[]
  if (flags.registrar) {
    const caminhoDaTarefa = join(c.abertas, `${id}.json`)
    if (!existsSync(caminhoDaTarefa)) throw new Error(`${id} nao esta aberta: a revisao se registra antes do fechamento.`)
    const revisao = registrarRevisao(c.raiz, tarefa, ctx, requisitos, JSON.parse(readFileSync(flags.registrar, 'utf8')), caminhoDaTarefa)
    const porNivel = NIVEIS_DE_ACHADO.map((n) => `${revisao.achados.filter((a) => a.nivel === n).length} ${n}`).join(', ')
    console.log(`Revisao de ${id} registrada: ${revisao.arquivos.length} arquivo(s), ${revisao.achados.length} achado(s) (${porNivel}).`)
    return 0
  }
  console.log(montarPacote(c.raiz, tarefa, ctx, requisitos).texto)
  return 0
}

/**
 * O que a revisao cobra no fechamento. Ausente ou vencida: aviso, e impedimento so' no perfil
 * estrito. Bloqueante a corrigir com o codigo igual ao revisado: impedimento em qualquer perfil.
 */
export function faltasDaRevisao(id: string, estado: EstadoDaRevisao, perfil: PerfilDeProcesso): { impedimentos: string[]; avisos: string[] } {
  const faltas: string[] = []
  if (estado.situacao === 'ausente') faltas.push(`revisao de task ausente: rode node mentor.mjs task revisar ${id} e registre com --registrar`)
  if (estado.situacao === 'vencida') faltas.push(`revisao de task vencida: o codigo mudou depois do registro. Rode de novo: node mentor.mjs task revisar ${id}`)
  const bloqueantes = estado.bloqueantes.map((b) =>
    `achado bloqueante da revisao a corrigir, e o codigo continua o revisado: ${b.arquivo}${b.linha ? `:${b.linha}` : ''} ${b.problema}`)
  return perfil === 'estrito' ? { impedimentos: [...faltas, ...bloqueantes], avisos: [] } : { impedimentos: bloqueantes, avisos: faltas }
}
