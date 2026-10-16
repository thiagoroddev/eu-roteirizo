/**
 * Integracao da tarefa ao fechar (TASK-CHORE-069).
 *
 * Fechar uma tarefa num worktree passou a ser um comando so': trazer a main para o ramo, fechar,
 * levar o ramo a main da pasta principal, enviar e limpar. Antes, so' o fechamento era comando; o
 * resto dependia de a IA lembrar, e tarefas concluidas ficaram dias fora da main.
 *
 * Cada passo para sem perder nada: conflito em codigo desfaz o merge, e worktree e ramo so' sao
 * apagados depois de conferido que o ramo esta na main (e na origin, quando ha remoto).
 */

import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, readlinkSync } from 'node:fs'
import { resolve, sep } from 'node:path'

const git = (cwd: string, ...args: string[]) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' })
  return { ok: r.status === 0, saida: (r.stdout ?? '').trim(), erro: (r.stderr ?? '').trim() || r.error?.message || '' }
}

const exigir = (cwd: string, ...args: string[]): string => {
  const r = git(cwd, ...args)
  if (!r.ok) throw new Error(`git ${args.join(' ')}: ${r.erro}`)
  return r.saida
}

/** Mensagem do commit de fechamento: `<tipo>(<ID>): <descricao>`, a convencao do nucleo §2. */
export function conferirMensagemDeCommit(id: string, mensagem: string | undefined): string {
  if (!mensagem || mensagem === 'true') throw new Error(`Informe a mensagem do commit de fechamento: --commit "<tipo>(${id}): <descricao>".`)
  const escapado = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (!new RegExp(`^[a-z]+\\(${escapado}\\): \\S`).test(mensagem)) {
    throw new Error(`A mensagem do commit precisa seguir <tipo>(${id}): <descricao>. Recebida: "${mensagem}".`)
  }
  return mensagem
}

/** Pasta do worktree que esta no ramo principal: a arvore de integracao. */
export function arvoreDeIntegracao(raiz: string, ramoPrincipal: string): string | null {
  const lista = git(raiz, 'worktree', 'list', '--porcelain')
  if (!lista.ok) return null
  let atual: string | null = null
  for (const linha of lista.saida.split('\n')) {
    if (linha.startsWith('worktree ')) atual = linha.slice('worktree '.length)
    else if (linha === `branch refs/heads/${ramoPrincipal}` && atual) return atual
  }
  return null
}

/** A pasta principal precisa estar no ramo principal e sem alteracao rastreada: outra sessao pode estar nela. */
export function conferirArvoreDeIntegracao(arvore: string, ramoPrincipal: string): void {
  const ramo = exigir(arvore, 'rev-parse', '--abbrev-ref', 'HEAD')
  if (ramo !== ramoPrincipal) throw new Error(`A pasta principal (${arvore}) esta no ramo "${ramo}", nao em "${ramoPrincipal}". Volte-a para ${ramoPrincipal} antes de fechar.`)
  const sujos = exigir(arvore, 'status', '--porcelain', '--untracked-files=no')
  if (sujos) throw new Error(`A pasta principal (${arvore}) tem alterações não commitadas, talvez de outra sessão:\n${sujos}\nNada foi fechado.`)
}

export const temRemoto = (raiz: string): boolean => git(raiz, 'remote', 'get-url', 'origin').ok

const conflitos = (raiz: string): string[] => exigir(raiz, 'diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean)

/**
 * Traz `origin/<principal>` e `<principal>` para o ramo da tarefa. Conflito so' em arquivo gerado e'
 * resolvido por `resolverGerados`; conflito em codigo desfaz o merge e lanca, sem mudar nada.
 */
export function trazerPrincipal(raiz: string, ramoPrincipal: string, resolverGerados: () => void): void {
  const refs: string[] = []
  if (temRemoto(raiz)) {
    exigir(raiz, 'fetch', '-q', 'origin')
    if (git(raiz, 'rev-parse', '--verify', '-q', `origin/${ramoPrincipal}`).ok) refs.push(`origin/${ramoPrincipal}`)
  }
  refs.push(ramoPrincipal)
  for (const ref of refs) {
    const merge = git(raiz, 'merge', '--no-edit', '-q', ref)
    if (merge.ok) continue
    // Sem conflito e sem MERGE_HEAD o merge nem comecou (sem identidade git, alteracao local que seria
    // sobrescrita): seguir faria a main parecer integrada (TASK-CHORE-073).
    if (!conflitos(raiz).length && !git(raiz, 'rev-parse', '-q', '--verify', 'MERGE_HEAD').ok) {
      throw new Error(`O merge de ${ref} não começou e o ramo não mudou: ${merge.erro}`)
    }
    if (conflitos(raiz).length) resolverGerados()
    const restantes = conflitos(raiz)
    if (restantes.length) {
      git(raiz, 'merge', '--abort')
      throw new Error(`Conflito ao trazer ${ref} para o ramo, em: ${restantes.join(', ')}. O merge foi desfeito e a tarefa continua aberta: resolva no ramo e rode o finalizar de novo.`)
    }
    const fechar = git(raiz, 'commit', '--no-edit', '-q')
    if (!fechar.ok && git(raiz, 'rev-parse', '-q', '--verify', 'MERGE_HEAD').ok) {
      git(raiz, 'merge', '--abort')
      throw new Error(`O merge de ${ref} não pôde ser concluído: ${fechar.erro}. Ele foi desfeito.`)
    }
  }
}

/**
 * Leva o ramo a main da pasta principal (fast-forward) e envia. Se a main ou a origin andaram,
 * traz de novo para o ramo e tenta outra vez.
 */
export function integrarEEnviar(
  raiz: string,
  arvore: string,
  ramo: string,
  ramoPrincipal: string,
  opcoes: { push: boolean; resolverGerados: () => void; tentativas?: number },
): { hash: string; enviado: boolean } {
  const tentativas = opcoes.tentativas ?? 3
  let ultimoErro = ''
  for (let i = 0; i < tentativas; i++) {
    if (i > 0) trazerPrincipal(raiz, ramoPrincipal, opcoes.resolverGerados)
    const ff = git(arvore, 'merge', '--ff-only', '-q', ramo)
    if (!ff.ok) { ultimoErro = ff.erro; continue }
    const hash = exigir(arvore, 'rev-parse', '--short', 'HEAD')
    if (!opcoes.push || !temRemoto(arvore)) return { hash, enviado: false }
    const envio = git(arvore, 'push', '-q', 'origin', ramoPrincipal)
    if (envio.ok) return { hash, enviado: true }
    ultimoErro = envio.erro
    git(raiz, 'fetch', '-q', 'origin')
  }
  throw new Error(`Não foi possível levar ${ramo} para ${ramoPrincipal} e enviar depois de ${tentativas} tentativa(s): ${ultimoErro}. A tarefa ficou concluída no ramo; rode o finalizar de novo para retomar a integração.`)
}

/** O processo atual e seus ancestrais: a propria sessao que pediu o fechamento. */
const ancestrais = (): Set<number> => {
  const vistos = new Set<number>([process.pid])
  let pid = process.ppid
  while (pid > 1 && !vistos.has(pid)) {
    vistos.add(pid)
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
      pid = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1])
    } catch {
      const r = spawnSync('ps', ['-o', 'ppid=', '-p', String(pid)], { encoding: 'utf8' })
      pid = Number((r.stdout ?? '').trim())
      if (!Number.isFinite(pid)) break
    }
  }
  return vistos
}

/** Processos que rodam de dentro da pasta: pasta atual em `/proc` (Linux) ou o caminho na linha de comando. */
export function processosDaPasta(pasta: string): number[] {
  const alvo = resolve(pasta)
  const dentro = (caminho: string) => caminho === alvo || caminho.startsWith(alvo + sep)
  const achados = new Set<number>()
  if (existsSync('/proc')) {
    for (const nome of readdirSync('/proc')) {
      if (!/^\d+$/.test(nome)) continue
      try {
        if (dentro(readlinkSync(`/proc/${nome}/cwd`))) { achados.add(Number(nome)); continue }
      } catch { /* processo de outro usuario ou ja encerrado */ }
      try {
        if (readFileSync(`/proc/${nome}/cmdline`, 'utf8').split('\0').some(dentro)) achados.add(Number(nome))
      } catch { /* idem */ }
    }
  } else {
    const r = spawnSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' })
    for (const linha of (r.stdout ?? '').split('\n')) {
      const [pid, ...args] = linha.trim().split(/\s+/)
      if (pid && args.some(dentro)) achados.add(Number(pid))
    }
  }
  return [...achados]
}

/** Grupo de processos (pgrp): os processos de uma mesma linha de comando compartilham o grupo. */
const grupoDe = (pid: number): number | null => {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
    return Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[2])
  } catch {
    const r = spawnSync('ps', ['-o', 'pgid=', '-p', String(pid)], { encoding: 'utf8' })
    const grupo = Number((r.stdout ?? '').trim())
    return Number.isFinite(grupo) && grupo > 0 ? grupo : null
  }
}

/**
 * Encerra o que roda da pasta (laboratorio, servidor de desenvolvimento), nunca a propria sessao: nem
 * os ancestrais nem o grupo de processos de quem chamou. Sem o grupo, o `| tail` da propria chamada
 * do finalizar foi encerrado e a linha final se perdeu (TASK-CHORE-070).
 */
export function encerrarProcessosDaPasta(pasta: string): number[] {
  const preservar = ancestrais()
  const meuGrupo = grupoDe(process.pid)
  const alvos = processosDaPasta(pasta).filter((pid) => !preservar.has(pid) && (meuGrupo === null || grupoDe(pid) !== meuGrupo))
  for (const pid of alvos) {
    try { process.kill(pid, 'SIGTERM') } catch { /* ja encerrado */ }
  }
  const limite = Date.now() + 2000
  const vivo = (pid: number) => { try { process.kill(pid, 0); return true } catch { return false } }
  while (Date.now() < limite && alvos.some(vivo)) spawnSync('sleep', ['0.1'])
  for (const pid of alvos.filter(vivo)) {
    try { process.kill(pid, 'SIGKILL') } catch { /* ja encerrado */ }
  }
  return alvos
}

/**
 * Apaga worktree e ramo so' se o ramo estiver na main (e na origin, se `exigirRemoto`). E' o unico
 * ato irreversivel do fechamento, e a conferencia vem antes dele.
 */
export function removerWorktreeIntegrado(arvore: string, pasta: string, ramo: string, ramoPrincipal: string, exigirRemoto: boolean): void {
  if (!git(arvore, 'merge-base', '--is-ancestor', ramo, ramoPrincipal).ok) {
    throw new Error(`O ramo ${ramo} não está em ${ramoPrincipal}: worktree e ramo não foram apagados.`)
  }
  if (exigirRemoto && temRemoto(arvore)) {
    git(arvore, 'fetch', '-q', 'origin')
    if (!git(arvore, 'merge-base', '--is-ancestor', ramo, `origin/${ramoPrincipal}`).ok) {
      throw new Error(`O ramo ${ramo} não está em origin/${ramoPrincipal}: worktree e ramo não foram apagados.`)
    }
  }
  exigir(arvore, 'worktree', 'remove', pasta)
  exigir(arvore, 'branch', '-d', ramo)
}
