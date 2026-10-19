import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { agora } from './arquivos.ts'
import { descobrirWorktrees } from './worktrees.ts'

/**
 * Posse da vaga de execucao (TASK-CHORE-049).
 *
 * O estado `em-execucao` do JSON da tarefa e' historico versionado: viaja por merge e fica velho
 * em worktree criado antes de uma pausa. A ocupacao da vaga e' atividade local e muda antes do
 * proximo merge. Por isso ela vive aqui, fora do que o git versiona, na area que o git ja
 * compartilha entre os worktrees do mesmo repositorio (`git rev-parse --git-common-dir`).
 *
 * - Uma reserva por tarefa, criada com `wx` (criacao exclusiva, a mesma tecnica do index.lock).
 * - Ler, contar e criar acontecem dentro de uma trava curta por `mkdir` atomico.
 * - Nada expira sozinho: reserva orfa ou de operacao interrompida so' sai por liberacao explicita.
 * - Registro ausente nao e' "tudo livre": iniciar e retomar migram antes de conferir, e o caso ambiguo recusa.
 * - Um registro por projeto: projeto numa subpasta do repositorio (monorepo, exemplos de teste) tem
 *   o seu, e o da raiz continua em `mentor/posse/`.
 */

export type OperacaoDePosse = 'iniciar' | 'retomar' | 'migrar'

export interface Reserva {
  tarefa: string
  /** git-dir absoluto do worktree dono: unico por worktree. */
  worktree: string
  caminho: string
  ramo: string | null
  desde: string
  operacao: OperacaoDePosse
  /** Epico de que a tarefa e' fatia: no limite do repositorio, as fatias dele contam como uma. */
  epico?: string | null
}

export interface IdentidadeDoWorktree {
  gitDir: string
  comum: string
  caminho: string
  ramo: string | null
  /** A arvore principal (git-dir igual ao comum), onde as tarefas nascem e se integram. */
  integracao: boolean
  /** Pasta do projeto relativa a raiz do worktree, com `/`; vazia quando o projeto e' a raiz. */
  projeto: string
}

export interface DiagnosticoDePosse {
  iniciado: boolean
  reservas: Reserva[]
  /** Reserva cujo worktree nao existe mais. */
  orfas: Reserva[]
  /** Reserva cujo JSON, no worktree dono, nao esta em execucao: operacao interrompida no meio. */
  interrompidas: Reserva[]
  /** Tarefa em execucao num worktree que nao tem a reserva dela: copia velha, nao ocupa vaga. */
  copiasAntigas: Array<{ tarefa: string; caminhos: string[] }>
}

const ESPERA_DA_TRAVA_MS = 5_000
const PASSO_DA_TRAVA_MS = 50

function git(raiz: string, args: string[]): string | null {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' })
  return r.status === 0 && r.stdout ? r.stdout.trim() : null
}

function real(caminho: string): string {
  try {
    return realpathSync(caminho)
  } catch {
    return resolve(caminho)
  }
}

/** Identidade do worktree em `raiz`, ou null fora de repositorio git. */
export function identidadeDoWorktree(raiz: string): IdentidadeDoWorktree | null {
  const gitDir = git(raiz, ['rev-parse', '--absolute-git-dir'])
  const comumBruto = git(raiz, ['rev-parse', '--git-common-dir'])
  const caminho = git(raiz, ['rev-parse', '--show-toplevel'])
  if (!gitDir || !comumBruto || !caminho) return null
  const comum = real(isAbsolute(comumBruto) ? comumBruto : join(raiz, comumBruto))
  const ramo = git(raiz, ['branch', '--show-current']) || null
  const projeto = relative(real(caminho), real(raiz)).replace(/\\/g, '/')
  return { gitDir: real(gitDir), comum, caminho: real(caminho), ramo, integracao: real(gitDir) === comum, projeto }
}

/** O mesmo projeto tem a mesma pasta em todos os worktrees: a subpasta e' igual em cada um. */
export function pastaDePosse(id: IdentidadeDoWorktree): string {
  const raizDoRegistro = join(id.comum, 'mentor', 'posse')
  return id.projeto ? join(raizDoRegistro, 'projetos', id.projeto.replace(/\//g, '__')) : raizDoRegistro
}

const marcaDeInicio = (pasta: string) => join(pasta, '.iniciado')
const arquivoDaReserva = (pasta: string, tarefa: string) => join(pasta, `${tarefa}.json`)

export function registroIniciado(pasta: string): boolean {
  return existsSync(marcaDeInicio(pasta))
}

/**
 * Este worktree executa alguma tarefa agora? Fora de git ou antes da migracao nao ha como saber, e
 * a resposta e' sim (o aviso de quem pergunta continua aparecendo, como antes do registro).
 */
export function temPosseNesteWorktree(raiz: string): boolean {
  const identidade = identidadeDoWorktree(raiz)
  if (!identidade || !registroIniciado(pastaDePosse(identidade))) return true
  return listarReservas(pastaDePosse(identidade)).some((r) => r.worktree === identidade.gitDir)
}

export function listarReservas(pasta: string): Reserva[] {
  if (!existsSync(pasta)) return []
  return readdirSync(pasta)
    .filter((n) => n.endsWith('.json'))
    .map((n) => JSON.parse(readFileSync(join(pasta, n), 'utf8')) as Reserva)
    .sort((a, b) => a.tarefa.localeCompare(b.tarefa))
}

function dormir(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function processoVivo(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (e: any) {
    return e?.code === 'EPERM'
  }
}

/**
 * Exclusao mutua curta entre processos: `mkdir` e' atomico. Trava de processo morto no mesmo
 * host e' quebrada com aviso; trava viva espera e depois falha dizendo quem a segura.
 */
export function comTrava<T>(pasta: string, fn: () => T, esperaMs = ESPERA_DA_TRAVA_MS): T {
  mkdirSync(pasta, { recursive: true })
  const trava = join(pasta, '.trava')
  const limite = Date.now() + esperaMs
  for (;;) {
    try {
      mkdirSync(trava)
      writeFileSync(join(trava, 'dono.json'), JSON.stringify({ pid: process.pid, host: hostname(), desde: new Date().toISOString() }))
      break
    } catch (e: any) {
      if (e?.code !== 'EEXIST') throw e
      let dono: { pid?: number; host?: string; desde?: string } | null = null
      try {
        dono = JSON.parse(readFileSync(join(trava, 'dono.json'), 'utf8'))
      } catch {
        // trava recem-criada, dono ainda nao escrito: conta como viva
      }
      if (dono?.pid && dono.host === hostname() && !processoVivo(dono.pid)) {
        console.warn(`! Trava de posse deixada pelo processo ${dono.pid}, que nao existe mais: removida.`)
        rmSync(trava, { recursive: true, force: true })
        continue
      }
      if (Date.now() >= limite) {
        throw new Error(
          `Trava de posse ocupada${dono?.pid ? ` pelo processo ${dono.pid} em ${dono.host} desde ${dono.desde}` : ''}. ` +
          `Se nenhum comando do mentor estiver rodando, apague ${trava}`,
        )
      }
      dormir(PASSO_DA_TRAVA_MS)
    }
  }
  try {
    return fn()
  } finally {
    rmSync(trava, { recursive: true, force: true })
  }
}

export interface OpcoesDeReserva {
  limite: number
  /** Limite contado so' entre as reservas do proprio worktree (contexto.versionamento.worktree_por_tarefa). */
  porWorktree: boolean
  operacao: OperacaoDePosse
  epico?: string | null
}

function descreverDono(r: Reserva): string {
  return `${r.caminho}${r.ramo ? ` (${r.ramo})` : ''} desde ${r.desde}`
}

function exigirIniciado(pasta: string): void {
  if (!registroIniciado(pasta)) {
    throw new Error(
      'O registro de posse da vaga de execucao ainda nao foi migrado. Registro ausente nao significa vaga livre: ' +
      'rode node mentor.mjs posse migrar (reconcilia as tarefas em execucao de todos os worktrees).',
    )
  }
}

/**
 * Conferencia somente-leitura, para falhar cedo antes do trabalho do iniciar. Sem registro, migra
 * antes: projeto novo ou recem-atualizado nao depende de alguem lembrar do `posse migrar`, e o caso
 * ambiguo continua recusando com --dono.
 */
export function conferirVaga(id: IdentidadeDoWorktree, tarefa: string, opcoes: OpcoesDeReserva): void {
  const pasta = pastaDePosse(id)
  if (!registroIniciado(pasta)) {
    const { reservadas } = migrar(join(id.caminho, id.projeto))
    console.log(
      `Registro de posse iniciado agora (posse migrar): ${reservadas.length ? reservadas.map((r) => `${r.tarefa} em ${r.caminho}`).join(', ') : 'nenhuma tarefa em execucao'}.`,
    )
  }
  exigirIniciado(pasta)
  impedimentoDaReserva(listarReservas(pasta), id, tarefa, opcoes)
}

function impedimentoDaReserva(reservas: Reserva[], id: IdentidadeDoWorktree, tarefa: string, opcoes: OpcoesDeReserva): Reserva | null {
  const propria = reservas.find((r) => r.tarefa === tarefa)
  if (propria) {
    if (propria.worktree === id.gitDir) return propria
    throw new Error(`${tarefa} ja tem dono: ${descreverDono(propria)}. Uma tarefa tem um dono so.`)
  }
  const ocupadas = reservas.filter((r) => !opcoes.porWorktree || r.worktree === id.gitDir)
  // No repositorio, fatias do mesmo epico ocupam uma vaga; a fatia nova entra na do epico dela.
  const unidade = (r: { tarefa: string; epico?: string | null }) => r.epico ?? r.tarefa
  const unidadePropria = opcoes.epico ?? tarefa
  const contadas = opcoes.porWorktree ? ocupadas.length : new Set(ocupadas.map(unidade).filter((u) => u !== unidadePropria)).size
  if (contadas >= opcoes.limite) {
    const onde = opcoes.porWorktree ? 'neste worktree' : 'no repositorio'
    throw new Error(
      `Ja ha ${contadas} tarefa(s) em execucao ${onde} (limite ${opcoes.limite}${opcoes.porWorktree ? '' : '; fatias do mesmo epico contam como uma'}): ` +
      `${ocupadas.map((r) => `${r.tarefa} em ${descreverDono(r)}`).join('; ')}. Feche ou pause antes de abrir outra.`,
    )
  }
  return null
}

/**
 * Reserva a vaga para `tarefa` no worktree de `raiz`. Repetir no mesmo worktree reaproveita a
 * reserva (operacao interrompida antes de gravar o JSON).
 */
export function reservar(raiz: string, tarefa: string, opcoes: OpcoesDeReserva): { reserva: Reserva; reaproveitada: boolean } {
  const id = identidadeDoWorktree(raiz)
  if (!id) throw new Error('Posse de execucao exige repositorio git.')
  const pasta = pastaDePosse(id)
  return comTrava(pasta, () => {
    exigirIniciado(pasta)
    const existente = impedimentoDaReserva(listarReservas(pasta), id, tarefa, opcoes)
    if (existente) return { reserva: existente, reaproveitada: true }
    const reserva: Reserva = { tarefa, worktree: id.gitDir, caminho: id.caminho, ramo: id.ramo, desde: agora().log, operacao: opcoes.operacao, epico: opcoes.epico ?? null }
    writeFileSync(arquivoDaReserva(pasta, tarefa), JSON.stringify(reserva, null, 2) + '\n', { flag: 'wx' })
    return { reserva, reaproveitada: false }
  })
}

export type ResultadoDaLiberacao = 'liberada' | 'ausente' | 'de-outro-worktree' | 'sem-registro'

/** Libera a reserva do proprio worktree. Reserva de outro worktree fica e e' informada. */
export function liberar(raiz: string, tarefa: string): ResultadoDaLiberacao {
  const id = identidadeDoWorktree(raiz)
  if (!id) return 'sem-registro'
  const pasta = pastaDePosse(id)
  if (!registroIniciado(pasta)) return 'sem-registro'
  return comTrava(pasta, () => {
    const arquivo = arquivoDaReserva(pasta, tarefa)
    if (!existsSync(arquivo)) return 'ausente'
    const reserva = JSON.parse(readFileSync(arquivo, 'utf8')) as Reserva
    if (reserva.worktree !== id.gitDir) return 'de-outro-worktree'
    rmSync(arquivo)
    return 'liberada'
  })
}

/** Liberacao explicita, de qualquer worktree, para reserva orfa ou interrompida. Motivo vai ao historico local. */
export function liberarManualmente(raiz: string, tarefa: string, motivo: string): Reserva {
  if (!motivo.trim()) throw new Error('Falta --motivo. Liberar posse alheia sem motivo escrito nao deixa rastro.')
  const id = identidadeDoWorktree(raiz)
  if (!id) throw new Error('Posse de execucao exige repositorio git.')
  const pasta = pastaDePosse(id)
  return comTrava(pasta, () => {
    const arquivo = arquivoDaReserva(pasta, tarefa)
    if (!existsSync(arquivo)) throw new Error(`${tarefa} nao tem reserva.`)
    const reserva = JSON.parse(readFileSync(arquivo, 'utf8')) as Reserva
    rmSync(arquivo)
    appendFileSync(join(pasta, 'historico.jsonl'), JSON.stringify({ em: agora().log, liberada: reserva, por: id.caminho, motivo }) + '\n')
    return reserva
  })
}

function contemId(ramo: string | null, tarefa: string): boolean {
  return Boolean(ramo && ramo.toLowerCase().includes(tarefa.toLowerCase()))
}

/** Le reservas e worktrees e aponta o que diverge. Somente-leitura. */
export function diagnosticar(raiz: string): DiagnosticoDePosse | null {
  const id = identidadeDoWorktree(raiz)
  if (!id) return null
  const pasta = pastaDePosse(id)
  const reservas = listarReservas(pasta)
  const wts = descobrirWorktrees(raiz).worktrees.filter((w) => w.disponivel)
  const porCaminho = new Map(wts.map((w) => [real(w.caminho), w]))
  const orfas: Reserva[] = []
  const interrompidas: Reserva[] = []
  for (const r of reservas) {
    const dono = porCaminho.get(real(r.caminho))
    if (!dono) orfas.push(r)
    else if (!dono.tarefasEmExecucao.includes(r.tarefa)) interrompidas.push(r)
  }
  const iniciado = registroIniciado(pasta)
  const copias = new Map<string, string[]>()
  // Antes da migracao nao ha posse com que comparar: toda tarefa em execucao pareceria copia.
  for (const w of iniciado ? wts : []) {
    for (const t of w.tarefasEmExecucao) {
      const reserva = reservas.find((r) => r.tarefa === t)
      if (reserva && real(reserva.caminho) === real(w.caminho)) continue
      copias.set(t, [...(copias.get(t) ?? []), w.caminho])
    }
  }
  return {
    iniciado,
    reservas,
    orfas,
    interrompidas,
    copiasAntigas: [...copias].map(([tarefa, caminhos]) => ({ tarefa, caminhos })),
  }
}

export interface ResultadoDaMigracao {
  jaIniciado: boolean
  reservadas: Reserva[]
  copiasAntigas: Array<{ tarefa: string; caminhos: string[] }>
}

/**
 * Reconcilia as tarefas em execucao de todos os worktrees e inicia o registro.
 * Dono: o de `donos` (ID -> caminho); senao o worktree cujo ramo tem o ID, se o JSON dele estiver
 * em execucao; senao a unica copia em execucao. Mais de uma copia sem ramo que decida: recusa.
 */
export function migrar(raiz: string, donos: Record<string, string> = {}): ResultadoDaMigracao {
  const id = identidadeDoWorktree(raiz)
  if (!id) throw new Error('Posse de execucao exige repositorio git.')
  const pasta = pastaDePosse(id)
  return comTrava(pasta, () => {
    if (registroIniciado(pasta)) return { jaIniciado: true, reservadas: [], copiasAntigas: [] }
    const wts = descobrirWorktrees(raiz).worktrees.filter((w) => w.disponivel)
    const tarefas = [...new Set(wts.flatMap((w) => w.tarefasEmExecucao))].sort()
    const donosEscolhidos: Array<{ tarefa: string; caminho: string; ramo: string | null }> = []
    const copiasAntigas: Array<{ tarefa: string; caminhos: string[] }> = []
    const ambiguas: string[] = []
    for (const tarefa of tarefas) {
      const comCopia = wts.filter((w) => w.tarefasEmExecucao.includes(tarefa))
      const explicito = donos[tarefa]
      if (explicito) {
        const w = wts.find((x) => real(x.caminho) === real(explicito))
        if (!w) throw new Error(`--dono ${tarefa}=${explicito}: esse caminho nao e' um worktree deste repositorio.`)
        donosEscolhidos.push({ tarefa, caminho: w.caminho, ramo: w.branch })
        continue
      }
      const peloRamo = wts.filter((w) => contemId(w.branch, tarefa))
      if (peloRamo.length === 1) {
        const w = peloRamo[0]!
        if (w.tarefasEmExecucao.includes(tarefa)) donosEscolhidos.push({ tarefa, caminho: w.caminho, ramo: w.branch })
        else copiasAntigas.push({ tarefa, caminhos: comCopia.map((x) => x.caminho) })
        continue
      }
      if (peloRamo.length === 0 && comCopia.length === 1) {
        donosEscolhidos.push({ tarefa, caminho: comCopia[0]!.caminho, ramo: comCopia[0]!.branch })
        continue
      }
      ambiguas.push(`${tarefa} em ${comCopia.map((x) => x.caminho).join(', ')}`)
    }
    if (ambiguas.length) {
      throw new Error(
        `Nao da para decidir o dono de: ${ambiguas.join('; ')}. ` +
        'Rode de novo com --dono <ID>=<caminho do worktree> para cada uma.',
      )
    }
    const reservadas: Reserva[] = []
    for (const d of donosEscolhidos) {
      const gitDir = identidadeDoWorktree(d.caminho)?.gitDir ?? d.caminho
      const reserva: Reserva = { tarefa: d.tarefa, worktree: gitDir, caminho: real(d.caminho), ramo: d.ramo, desde: agora().log, operacao: 'migrar' }
      writeFileSync(arquivoDaReserva(pasta, d.tarefa), JSON.stringify(reserva, null, 2) + '\n', { flag: 'wx' })
      reservadas.push(reserva)
    }
    writeFileSync(marcaDeInicio(pasta), JSON.stringify({ em: agora().log, reservadas: reservadas.map((r) => r.tarefa), copias_antigas: copiasAntigas }, null, 2) + '\n')
    return { jaIniciado: false, reservadas, copiasAntigas }
  })
}

/** Linhas de recuperacao, usadas pelo `posse listar` e pelo doctor. */
export function problemasDaPosse(d: DiagnosticoDePosse): string[] {
  const linhas: string[] = []
  if (!d.iniciado) linhas.push('registro de posse nao migrado: o proximo iniciar ou retomar migra; para escolher os donos antes, rode node mentor.mjs posse migrar')
  for (const r of d.orfas) linhas.push(`posse orfa de ${r.tarefa}: o worktree ${r.caminho} nao existe mais. Libere com node mentor.mjs posse liberar ${r.tarefa} --motivo "..."`)
  for (const r of d.interrompidas) linhas.push(`posse de ${r.tarefa} sem execucao em ${r.caminho}: operacao interrompida. Rode o iniciar/retomar de novo la, ou node mentor.mjs posse liberar ${r.tarefa} --motivo "..."`)
  for (const c of d.copiasAntigas) linhas.push(`copia antiga: ${c.tarefa} aparece em execucao em ${c.caminhos.join(', ')} sem a posse; nao ocupa vaga`)
  return linhas
}

export function relatarPosse(raiz: string): number {
  const d = diagnosticar(raiz)
  if (!d) { console.log('Fora de repositorio git: a vaga de execucao e contada pelos JSON das tarefas.'); return 0 }
  console.log(d.reservas.length ? `Posse de execucao (${d.reservas.length}):` : 'Nenhuma tarefa com posse de execucao.')
  for (const r of d.reservas) console.log(`  ${r.tarefa.padEnd(18)} ${r.caminho}${r.ramo ? ` (${r.ramo})` : ''} desde ${r.desde} [${r.operacao}]`)
  for (const linha of problemasDaPosse(d)) console.log(`! ${linha}`)
  return 0
}
