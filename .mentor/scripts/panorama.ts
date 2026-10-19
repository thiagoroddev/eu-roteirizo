/**
 * Tarefas abertas no repositorio inteiro (TASK-CHORE-070).
 *
 * O estado de uma tarefa (em execucao, pausada) fica no JSON dentro do ramo dela, nao no ramo
 * principal: de outro worktree ninguem via que a CHORE-060 estava pausada havia dias. Esta vista le
 * os ramos locais, os worktrees e o registro de posse, e e' mostrada sempre que uma tarefa e' aberta.
 */

import { spawnSync } from 'node:child_process'
import { diagnosticar, identidadeDoWorktree } from './posse-de-execucao.ts'
import { temRemoto } from './integracao.ts'

export type SituacaoAberta = 'em-execucao' | 'pausada' | 'concluida-fora-da-main'

export interface TarefaAberta {
  readonly id: string
  readonly situacao: SituacaoAberta
  readonly ramo: string
  readonly worktree: string | null
  readonly ultimoCommit: string
  readonly motivo: string | null
  /** Epico de que a tarefa e' fatia: fatias do mesmo epico ocupam uma vaga so' no repositorio. */
  readonly epico?: string | null
}

export interface Panorama {
  readonly abertas: readonly TarefaAberta[]
  /** Tarefas com posse de um worktree que nao existe mais. */
  readonly possesOrfas: readonly string[]
  readonly temRemoto: boolean
}

export interface LimitesDeAbertas {
  readonly emExecucaoNoRepositorio: number
  readonly pausadasNoRepositorio: number
  readonly emExecucaoPorWorktree: number
  readonly pausadasPorWorktree: number
}

const git = (cwd: string, ...args: string[]): string => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' })
  return r.status === 0 ? (r.stdout ?? '').trim() : ''
}

const linhas = (texto: string): string[] => texto.split('\n').map((l) => l.trim()).filter(Boolean)

/** Ramo → pasta do worktree em que ele esta. */
const worktreesPorRamo = (raiz: string): Map<string, string> => {
  const mapa = new Map<string, string>()
  let atual: string | null = null
  for (const linha of linhas(git(raiz, 'worktree', 'list', '--porcelain'))) {
    if (linha.startsWith('worktree ')) atual = linha.slice('worktree '.length)
    else if (linha.startsWith('branch refs/heads/') && atual) mapa.set(linha.slice('branch refs/heads/'.length), atual)
  }
  return mapa
}

const idDoArquivo = (caminho: string): string | null => /(TASK-[A-Z]+-\d+)(?:--ABSORVIDA)?\.json$/.exec(caminho)?.[1] ?? null

/**
 * Le as tarefas abertas dos ramos locais. So' conta a tarefa cujo JSON mudou no ramo desde que ele
 * saiu do principal: um ramo velho carrega os estados de quando nasceu, que nao sao dele.
 */
export function lerPanorama(raiz: string, ramoPrincipal: string, docs = 'docs-mentor'): Panorama {
  const worktrees = worktreesPorRamo(raiz)
  const naPrincipal = new Set(linhas(git(raiz, 'ls-tree', '-r', '--name-only', ramoPrincipal, '--', `${docs}/tarefas/concluidas`)).map((f) => f.replace(/^.*\//, '')))
  const abertas: TarefaAberta[] = []
  const vistas = new Set<string>()
  for (const ramo of linhas(git(raiz, 'for-each-ref', '--format=%(refname:short)', 'refs/heads'))) {
    if (ramo === ramoPrincipal) continue
    const ultimoCommit = git(raiz, 'log', '-1', '--format=%cd', '--date=format:%d/%m/%y %H:%M', ramo)
    const base = { ramo, worktree: worktrees.get(ramo) ?? null, ultimoCommit }
    const mudados = linhas(git(raiz, 'diff', '--name-only', '--diff-filter=AM', `${ramoPrincipal}...${ramo}`, '--', `${docs}/tarefas/abertas`, `${docs}/tarefas/concluidas`))
    for (const arquivo of mudados.filter((f) => f.endsWith('.json'))) {
      const id = idDoArquivo(arquivo)
      if (!id || vistas.has(id)) continue
      if (arquivo.includes('/tarefas/concluidas/')) {
        if (!naPrincipal.has(arquivo.replace(/^.*\//, '')) && !arquivo.endsWith('--ABSORVIDA.json')) {
          abertas.push({ id, situacao: 'concluida-fora-da-main', motivo: null, epico: null, ...base })
          vistas.add(id)
        }
        continue
      }
      let tarefa: { estado?: string; fatia_de?: string | null; pausas?: Array<{ motivo?: string }> }
      try {
        tarefa = JSON.parse(git(raiz, 'show', `${ramo}:${arquivo}`))
      } catch {
        continue
      }
      if (tarefa.estado !== 'em-execucao' && tarefa.estado !== 'pausada') continue
      const motivo = tarefa.estado === 'pausada' ? (tarefa.pausas?.at(-1)?.motivo ?? null) : null
      abertas.push({ id, situacao: tarefa.estado, motivo, epico: tarefa.fatia_de ?? null, ...base })
      vistas.add(id)
    }
  }
  const posse = diagnosticar(raiz)
  return { abertas, possesOrfas: posse ? posse.orfas.map((r) => r.tarefa) : [], temRemoto: temRemoto(raiz) }
}

const ROTULO: Record<SituacaoAberta, string> = { 'em-execucao': 'em execução', pausada: 'pausada', 'concluida-fora-da-main': 'concluída fora da main' }

export function textoDoPanorama(p: Panorama): string[] {
  const conta = (s: SituacaoAberta) => p.abertas.filter((t) => t.situacao === s).length
  const saida = [
    `Tarefas abertas no repositório: ${conta('em-execucao')} em execução, ${conta('pausada')} pausada(s), ${conta('concluida-fora-da-main')} concluída(s) fora da main.`,
  ]
  for (const t of p.abertas) {
    const onde = t.worktree ? `worktree ${t.worktree}` : `ramo ${t.ramo} (sem worktree)`
    saida.push(`  - ${t.id} · ${ROTULO[t.situacao]} · ${onde} · último commit ${t.ultimoCommit || '-'}${t.motivo ? ` · motivo: ${t.motivo}` : ''}`)
  }
  for (const id of p.possesOrfas) saida.push(`  - ${id} · posse órfã: o worktree dela não existe mais`)
  return saida
}

const outras = (p: Panorama, id: string) => p.abertas.filter((t) => t.id !== id)

/**
 * O teto do repositorio conta unidades: o epico, para as fatias dele, ou a propria tarefa. A unidade
 * de quem abre nao conta, porque a fatia nova entra na vaga que o epico ja ocupa.
 */
function unidadesAlemDe(tarefas: readonly TarefaAberta[], id: string, epico: string | null): string[] {
  const propria = epico ?? id
  return [...new Set(tarefas.map((t) => t.epico ?? t.id))].filter((u) => u !== propria)
}

/** O que impede abrir (iniciar ou retomar) uma tarefa. A propria tarefa nao conta. */
export function bloqueiosParaAbrir(p: Panorama, id: string, worktreeAtual: string, operacao: 'iniciar' | 'retomar', limites: LimitesDeAbertas, epico: string | null = null): string[] {
  const resto = outras(p, id)
  const bloqueios: string[] = []
  const fora = resto.filter((t) => t.situacao === 'concluida-fora-da-main')
  if (fora.length) {
    bloqueios.push(`${fora.length} tarefa(s) concluída(s) fora da main: ${fora.map((t) => `${t.id} (${t.ramo})`).join(', ')}. Termine a integração rodando task finalizar <ID> no worktree dela.`)
  }
  if (p.possesOrfas.length) bloqueios.push(`posse órfã de ${p.possesOrfas.join(', ')}: libere com node mentor.mjs posse liberar <ID> --motivo "..."`)
  if (!p.temRemoto) bloqueios.push('o repositório não tem remoto (origin): o trabalho daqui não chegaria ao GitHub. Trabalhe no repositório principal.')
  const emExecucao = resto.filter((t) => t.situacao === 'em-execucao')
  const unidadesEmExecucao = unidadesAlemDe(emExecucao, id, epico)
  if (unidadesEmExecucao.length >= limites.emExecucaoNoRepositorio) {
    bloqueios.push(`já há ${unidadesEmExecucao.length} tarefa(s) em execução no repositório (limite ${limites.emExecucaoNoRepositorio}; fatias do mesmo épico contam como uma): feche ou pause uma antes.`)
  }
  const pausadas = unidadesAlemDe(resto.filter((t) => t.situacao === 'pausada'), id, epico)
  if (operacao === 'iniciar' && pausadas.length >= limites.pausadasNoRepositorio) {
    bloqueios.push(`já há ${pausadas.length} tarefa(s) pausada(s) no repositório (limite ${limites.pausadasNoRepositorio}; fatias do mesmo épico contam como uma): retome, feche ou cancele uma antes de começar outra.`)
  }
  const noWorktree = emExecucao.filter((t) => t.worktree === worktreeAtual)
  if (noWorktree.length >= limites.emExecucaoPorWorktree) {
    bloqueios.push(`este worktree já tem ${noWorktree.map((t) => t.id).join(', ')} em execução (limite ${limites.emExecucaoPorWorktree}).`)
  }
  return bloqueios
}

/** O que impede pausar: pausadas demais no repositorio ou outra pausada neste worktree. */
export function bloqueiosParaPausar(p: Panorama, id: string, worktreeAtual: string, limites: LimitesDeAbertas, epico: string | null = null): string[] {
  const pausadas = outras(p, id).filter((t) => t.situacao === 'pausada')
  const bloqueios: string[] = []
  const unidadesPausadas = unidadesAlemDe(pausadas, id, epico)
  if (unidadesPausadas.length >= limites.pausadasNoRepositorio) {
    bloqueios.push(`já há ${unidadesPausadas.length} tarefa(s) pausada(s) no repositório (limite ${limites.pausadasNoRepositorio}; fatias do mesmo épico contam como uma): feche esta ou retome e feche outra.`)
  }
  const noWorktree = pausadas.filter((t) => t.worktree === worktreeAtual)
  if (noWorktree.length >= limites.pausadasPorWorktree) {
    bloqueios.push(`este worktree já tem ${noWorktree.map((t) => t.id).join(', ')} pausada (limite ${limites.pausadasPorWorktree} por worktree).`)
  }
  return bloqueios
}

/** `task nova` e outras operacoes de cadastro so' na pasta principal: em worktree, o ID pode colidir. */
export function exigirPastaPrincipal(raiz: string, operacao: string): void {
  const id = identidadeDoWorktree(raiz)
  if (id && !id.integracao) {
    throw new Error(`${operacao} só na pasta principal (o ramo principal), para o ID não colidir com outra sessão. Esta pasta é o worktree do ramo ${id.ramo ?? '?'}.`)
  }
}
