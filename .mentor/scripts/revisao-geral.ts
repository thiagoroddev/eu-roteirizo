import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { caminhos, existe, lerData, lerJson, lerTexto, listar, relativo } from './arquivos.ts'
import { perfilDeProcesso } from './politica-rigor.ts'
import type { Contexto, Tarefa } from './tipos.ts'

/**
 * A revisao geral audita o codigo atual da `main`, fixado num SHA. Substitui o lembrete de cadencia
 * do lote legado, que mandava auditar os diffs de tarefas antigas: com dezenas de tarefas o lote era
 * inviavel, e codigo ja' removido continuava gerando trabalho. Medido em campo em 09/10/26.
 *
 * O "desde quando" e' gerado: le o registro `RG-NNN.md` mais recente e conta as tarefas concluidas
 * que nao estavam concluidas no SHA examinado. Nada de contador escrito a mao no contexto, que ja'
 * guardou `"REV-001"` num campo numerico e fez a conta dar `NaN`, calando o lembrete.
 */

export interface RevisaoGeralRegistrada {
  id: string
  arquivo: string
  sha: string | null
  data: Date | null
}

export interface EstadoDaRevisaoGeral {
  ultima: RevisaoGeralRegistrada | null
  /** Tarefas concluidas depois da ultima revisao geral. Sem nenhuma, todas as concluidas. */
  desde: number
  /** Como `desde` foi contado: pelo SHA examinado, pela data do registro, ou desde o inicio. */
  base: 'sha' | 'data' | 'contexto' | 'inicio'
  estado: 'em-dia' | 'aviso' | 'atraso' | 'bloqueio'
}

export function pastaDasRevisoesGerais(): string {
  return join(caminhos().docs, 'arquitetura', 'revisoes-gerais')
}

/** Aceita `DD/MM/AA` (carimbo do pacote) e `AAAA-MM-DD` (o que o contexto antigo guarda). */
function lerDataLivre(texto: string | null | undefined): Date | null {
  if (!texto) return null
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto.trim())
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
  return lerData(texto)
}

export function revisoesGeraisRegistradas(): RevisaoGeralRegistrada[] {
  const pasta = pastaDasRevisoesGerais()
  if (!existe(pasta)) return []
  return listar(pasta, '.md').flatMap((arquivo) => {
    const id = /(RG-\d+)\.md$/.exec(arquivo)?.[1]
    if (!id) return []
    const texto = lerTexto(arquivo)
    const sha = /^sha:\s*([0-9a-f]{7,40})\s*$/m.exec(texto)?.[1] ?? null
    const data = lerDataLivre(/^data:\s*(\S+)/m.exec(texto)?.[1])
    return [{ id, arquivo, sha, data }]
  }).sort((a, b) => Number(a.id.slice(3)) - Number(b.id.slice(3)))
}

/** IDs das tarefas que ja' estavam concluidas na arvore do SHA. `null` se o git nao conseguir ler o SHA. */
function concluidasNoSha(sha: string): Set<string> | null {
  const c = caminhos()
  const r = spawnSync('git', ['ls-tree', '--name-only', sha, '--', `${relativo(c.concluidas)}/`], {
    cwd: c.raiz, encoding: 'utf8', timeout: 5_000,
  })
  if (r.status !== 0) return null
  return new Set(r.stdout.split('\n').flatMap((l) => /--(TASK-[A-Z]+-\d+)\.json$/.exec(l)?.[1] ?? []))
}

function concluidas(): Tarefa[] {
  return listar(caminhos().concluidas, '.json').flatMap((a) => {
    const t = lerJson<Tarefa>(a)
    return t.estado === 'concluida' ? [t] : []
  })
}

/** Fonte unica do lembrete: `doctor`, `finalizar` e vistas leem daqui. */
export function estadoDaRevisaoGeral(ctx: Contexto): EstadoDaRevisaoGeral {
  const feitas = concluidas()
  const ultima = revisoesGeraisRegistradas().at(-1) ?? null
  const depoisDe = (quando: Date) => feitas.filter((t) => {
    const em = lerData(t.concluida_em ?? null)
    return em !== null && em.getTime() > quando.getTime()
  }).length

  let desde = feitas.length
  let base: EstadoDaRevisaoGeral['base'] = 'inicio'
  const noSha = ultima?.sha ? concluidasNoSha(ultima.sha) : null
  const doContexto = lerDataLivre(ctx.revisao_geral?.ultima_em)
  if (noSha) {
    desde = feitas.filter((t) => !noSha.has(t.id)).length
    base = 'sha'
  } else if (ultima?.data) {
    desde = depoisDe(ultima.data)
    base = 'data'
  } else if (!ultima && doContexto) {
    desde = depoisDe(doContexto)
    base = 'contexto'
  }

  const r = ctx.revisao_geral
  const passou = (limite: number | undefined) => Number.isFinite(limite) && desde >= (limite as number)
  let estado: EstadoDaRevisaoGeral['estado'] = 'em-dia'
  if (passou(r?.bloqueio_em_tarefas)) estado = 'bloqueio'
  else if (passou(r?.atraso_em_tarefas)) estado = 'atraso'
  else if (passou(r?.aviso_em_tarefas)) estado = 'aviso'
  // Prototipo pessoal nao bloqueia por contagem: o lembrete continua, a decisao e' do mantenedor.
  if (estado === 'bloqueio' && perfilDeProcesso(ctx) === 'enxuto') estado = 'atraso'
  return { ultima, desde, base, estado }
}

/** Texto unico do lembrete, para o `doctor` e o `finalizar` dizerem a mesma coisa. */
export function lembreteDaRevisaoGeral(e: EstadoDaRevisaoGeral): string {
  const de = e.ultima
    ? `desde a ${e.ultima.id}${e.ultima.sha ? ` (main em ${e.ultima.sha.slice(0, 7)})` : ''}`
    : e.base === 'contexto' ? 'desde a ultima revisao geral declarada no contexto' : 'sem revisao geral registrada'
  return `${e.desde} tarefa(s) concluida(s) ${de}. Peca a revisao geral do codigo atual da main ` +
    '(.mentor/processos/revisao-geral.md)'
}
