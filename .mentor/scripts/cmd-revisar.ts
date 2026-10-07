import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { caminhoCorrespondeDeclaracao, caminhos } from './arquivos.ts'
import { arquivoEhCodigo } from './cmd-hooks.ts'
import { HABILIDADES_DE_REVISAO } from './revisao-incremental.ts'
import { carregarContexto, carregarRequisitos, carregarTarefas } from './vistas.ts'
import type { Ferramenta, Requisito, Tarefa } from './tipos.ts'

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
  rnf: Array<{ id: string; enunciado: string }>
  /** O que a revisao buscou e nao encontrou, com o comando para criar. */
  sugestoes: string[]
}


interface ConfiguracaoDaRevisao { lint_json?: string | null; inventario?: string[] }

function git(raiz: string, args: string[]): string {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${(r.stderr ?? '').trim()}`)
  return r.stdout ?? ''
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
  for (const [caminho, linhas] of faixasAdicionadas(git(raiz, ['diff', '-U0', '--no-color', '--no-ext-diff', base, '--']))) {
    if (entraNaRevisao(caminho) && linhas.length) tocados.push({ caminho, novo: false, linhas })
  }
  for (const caminho of git(raiz, ['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)) {
    if (!entraNaRevisao(caminho)) continue
    const texto = readFileSync(join(raiz, caminho), 'utf8')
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
  for (const h of tarefa.plano?.habilidades?.execucao ?? []) adicionarHabilidade(h.nome, 'declarada no plano', true)

  const textos = new Map(escopo.map((a) => [a.caminho, existsSync(join(raiz, a.caminho)) ? readFileSync(join(raiz, a.caminho), 'utf8') : '']))
  const importados = new Set([...textos.values()].flatMap(pacotesImportados))
  const padroes: ItemDeCarga[] = []
  for (const f of ferramentas) {
    const sinais = f.sinais ?? {}
    const porPacote = [...importados].find((p) => cobrePacote(sinais.pacotes ?? [], p))
    const porArquivo = escopo.find((a) => caminhoCorrespondeDeclaracao(a.caminho, sinais.arquivos ?? []))
    if (!porPacote && !porArquivo) continue
    const motivo = porPacote ? `importa ${porPacote}` : `tocou ${porArquivo!.caminho}`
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

  const rnf = requisitos
    .filter((r) => r.tipo === 'RNF' && r.status !== 'cancelado')
    .map((r) => ({ id: r.id, enunciado: r.enunciado }))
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

export function revisar(id: string): number {
  const raiz = caminhos().raiz
  const tarefa = carregarTarefas().find((t) => t.id === id)
  if (!tarefa) throw new Error(`Tarefa ${id} nao encontrada.`)
  if (!tarefa.commit_base) throw new Error(`${id} nao tem commit_base: a revisao recorta o diff a partir do inicio da tarefa (task iniciar).`)
  const inicio = Date.now()
  const ctx = carregarContexto()
  const config = ((ctx as unknown as Record<string, unknown>)['revisao_de_task'] ?? {}) as ConfiguracaoDaRevisao
  const escopo = escopoDaTarefa(raiz, tarefa.commit_base)
  const saida: string[] = [`# Revisao de task · ${id}`, '', `Escopo: codigo criado e alterado desde ${tarefa.commit_base.slice(0, 7)}, sem docs-mentor/ e sem .md.`, '']
  if (!escopo.length) {
    console.log([...saida, 'Nenhum codigo no escopo: nada a revisar.'].join('\n'))
    return 0
  }
  const linhasNovas = escopo.reduce((n, a) => n + a.linhas.reduce((m, [i, f]) => m + f - i + 1, 0), 0)
  saida.push(`## Arquivos (${escopo.length}, ${linhasNovas} linhas adicionadas)`, '')
  for (const a of escopo) saida.push(`- \`${a.caminho}\`${a.novo ? ' (novo)' : ''}: linhas ${a.linhas.map(([i, f]) => (i === f ? `${i}` : `${i}-${f}`)).join(', ')}`)
  saida.push('', `Diff: git diff ${tarefa.commit_base.slice(0, 7)} -- <arquivo> (arquivo novo: leia inteiro).`, '')

  saida.push('## Camada mecanica (lint so nas linhas adicionadas)', '')
  if (!config.lint_json) {
    saida.push('Nao declarada: contexto.revisao_de_task.lint_json ausente. Nada foi conferido por regra.')
  } else {
    const lint = rodarLint(raiz, config.lint_json, escopo)
    if (lint.erro) {
      saida.push(`O comando nao devolveu JSON (${config.lint_json}): ${lint.erro}`)
    } else {
      const conferidos = escopo.length - new Set(lint.naoConferidos.map((n) => n.arquivo)).size
      if (conferidos === 0) saida.push(`Nenhum arquivo do escopo foi conferido pelo lint (${config.lint_json}).`)
      else if (!lint.violacoes.length) saida.push(`Nenhuma violacao em linha adicionada nos ${conferidos} arquivo(s) conferido(s) (${config.lint_json}).`)
      for (const v of lint.violacoes) saida.push(`- \`${v.arquivo}:${v.linha}\` ${v.regra ?? '(sem regra)'}: ${v.mensagem}`)
      for (const n of lint.naoConferidos) saida.push(`- nao conferido: \`${n.arquivo}\` (${n.motivo})`)
    }
  }

  const carga = selecionarCarga(raiz, escopo, tarefa, ctx.ferramentas ?? [], carregarRequisitos() as Requisito[])
  saida.push('', '## Carregue antes de revisar (so o que a tarefa tocou)', '')
  for (const h of carga.habilidades) saida.push(`- habilidade \`${h.nome}\`${h.caminho ? `: ${h.caminho}` : ' (nao encontrada)'} · ${h.motivo}`)
  for (const p of carga.padroes) saida.push(`- padrao de ${p.nome}: ${p.caminho} · ${p.motivo}`)
  if (carga.sugestoes.length) {
    saida.push('', '## Buscado e nao encontrado: sugerir a criacao', '')
    for (const s of carga.sugestoes) saida.push(`- ${s}`)
  }
  if (carga.rnf.length) {
    saida.push('', '## Requisitos nao funcionais do projeto (conferir no codigo da tarefa)', '')
    for (const r of carga.rnf) saida.push(`- ${r.id}: ${r.enunciado}`)
  }
  const usos = quemUsaOQueMudou(raiz, escopo)
  if (usos.length) {
    saida.push('', '## Quem usa o que mudou', '')
    for (const u of usos) saida.push(`- \`${u.nome}\` (${u.arquivo}): ${u.usado_em.length ? resumirLista(u.usado_em).join(', ') : 'sem uso fora do arquivo'}`)
  }
  const reuso = inventario(raiz, config.inventario ?? [])
  if (reuso.length) {
    saida.push('', '## Inventario de reuso (contexto.revisao_de_task.inventario)', '')
    saida.push(resumirLista(reuso).join(' · '))
  }
  saida.push(
    '',
    '## Roteiro',
    '',
    'Siga "Modo leve: revisao de task" em .mentor/skills/revisao/SKILL.md: no maximo 5 achados, cada um com problema concreto no codigo desta tarefa.',
    '',
    `(montado em ${Date.now() - inicio} ms)`,
  )
  console.log(saida.join('\n'))
  return 0
}
