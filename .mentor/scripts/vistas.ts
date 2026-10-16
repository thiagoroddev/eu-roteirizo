import { agora, caminhos, escreverJson, escreverTexto, existe, lerData, lerJson, lerTexto, listar, relogioDoPacote } from './arquivos.ts'
import { existsSync, readdirSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { estadoDaRevisaoGeral } from './revisao-geral.ts'
import type { Contexto, DividaTecnica, Invariante, Recusa, ReferenciaExterna, Requisito, RiscoAceito, Tarefa } from './tipos.ts'

const AVISO = '<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->'

export function carregarTarefas(): Tarefa[] {
  const c = caminhos()
  return [...listar(c.abertas, '.json'), ...listar(c.concluidas, '.json')].map((a) => lerJson<Tarefa>(a))
}

export function carregarRequisitos(): Requisito[] {
  const c = caminhos()
  if (!existe(c.requisitos)) return []
  const dados = lerJson<any>(c.requisitos)
  return Array.isArray(dados) ? dados : (dados?.requisitos ?? [])
}

export function carregarReferencias(): ReferenciaExterna[] {
  const c = caminhos()
  return existe(c.referencias) ? lerJson<ReferenciaExterna[]>(c.referencias) : []
}

export function carregarInvariantes(): Invariante[] {
  const c = caminhos()
  return existe(c.invariantes) ? lerJson<Invariante[]>(c.invariantes) : []
}

export function carregarDividas(): DividaTecnica[] {
  const c = caminhos()
  return existe(c.dividas) ? lerJson<DividaTecnica[]>(c.dividas) : []
}

export function carregarRiscos(): RiscoAceito[] {
  const c = caminhos()
  return existe(c.riscos) ? lerJson<RiscoAceito[]>(c.riscos) : []
}

/**
 * O estado do prazo de um risco, **em um lugar so'**. O `doctor` e o `ra` tinham cada um a sua
 * conta, e as duas discordavam; quem usasse o comando era punido por isso.
 *
 * `ilegivel` existe separado de proposito: **nao conseguir ler uma data nao e' o mesmo que a data
 * ter passado**. Fundir os dois esconde o defeito do registro atras de um prazo que nunca existiu.
 */
export type EstadoDoPrazo = 'encerrado' | 'no_prazo' | 'vencido' | 'ilegivel'

export function estadoDoPrazo(r: RiscoAceito): EstadoDoPrazo {
  if (r.encerrado_em) return 'encerrado'
  const revisao = lerData(r.data_revisao)
  if (!revisao) return 'ilegivel'
  return revisao.getTime() < relogioDoPacote().getTime() ? 'vencido' : 'no_prazo'
}

/** Vencido e' pior que o problema original: a revisao parou de funcionar. Ilegivel nao e' vencido. */
export function riscoVencido(r: RiscoAceito): boolean {
  return estadoDoPrazo(r) === 'vencido'
}

export function carregarRecusas(): Recusa[] {
  const c = caminhos()
  if (existe(c.recusas)) {
    const texto = lerTexto(c.recusas).trim()
    if (!texto) return []
    const linhas = texto.split('\n').map((l) => l.trim()).filter(Boolean)
    const recusas: Recusa[] = []
    for (const linha of linhas) {
      try {
        recusas.push(JSON.parse(linha))
      } catch {
        // ignora linha malformada em merge
      }
    }
    return recusas
  }
  if (existe(c.recusasLegado)) {
    try {
      return lerJson<Recusa[]>(c.recusasLegado)
    } catch {
      return []
    }
  }
  return []
}

/**
 * Grava a recusa no momento em que ela acontece em formato JSON Lines (recusas.jsonl).
 * E' o unico registro do pacote que so' cresce. O uso de JSON Lines com merge=union
 * permite concorrencia append-only segura entre branches irmas.
 */
export function registrarRecusa(comando: string, alvo: string, impedimentos: string[]): void {
  const c = caminhos()
  const nova: Recusa = { quando: agora().log, comando, alvo, impedimentos }
  const linhaNova = JSON.stringify(nova) + '\n'

  if (existe(c.recusas)) {
    const atual = lerTexto(c.recusas).trimEnd()
    escreverTexto(c.recusas, (atual ? atual + '\n' : '') + linhaNova)
  } else if (existe(c.recusasLegado)) {
    const anteriores = carregarRecusas()
    anteriores.push(nova)
    const conteudo = anteriores.map((r) => JSON.stringify(r)).join('\n') + '\n'
    escreverTexto(c.recusas, conteudo)
  } else {
    escreverTexto(c.recusas, linhaNova)
  }
}

export function carregarContexto(): Contexto {
  const c = caminhos()
  if (!existe(c.contexto)) {
    throw new Error('docs-mentor/contexto.json nao existe neste projeto. Rode "mentor init" primeiro.')
  }
  return lerJson<Contexto>(c.contexto)
}

const PESO_VALOR = { critico: 0, importante: 1, desejavel: 2 } as const
const PESO_ESFORCO = { P: 0, M: 1, G: 2, XG: 3 } as const

const viva = (t: Tarefa) => t.estado === 'aberta' || t.estado === 'em-execucao' || t.estado === 'pausada'

/** Uma tarefa com fatias abertas nao se executa: ela e' o epico. Sai da fila e vira cabecalho. */
function fatiasVivasDe(id: string, todas: Tarefa[]): Tarefa[] {
  return todas.filter((f) => f.fatia_de === id && viva(f))
}

/**
 * "fatia 2 de 5" e' **calculado na hora de gerar**, nunca guardado.
 * Guardar seria denominador movel: a sexta fatia obrigaria a reescrever as cinco anteriores.
 * Pelo mesmo motivo isso nao entra em nome de arquivo, que carrega so' data e ID, os dois imutaveis.
 */
function posicaoNaFatia(t: Tarefa, todas: Tarefa[]): string {
  if (!t.fatia_de) return '-'
  const irmas = todas
    .filter((f) => f.fatia_de === t.fatia_de)
    .sort((a, b) => a.id.localeCompare(b.id))
  const indice = irmas.findIndex((f) => f.id === t.id)
  return indice < 0 ? t.fatia_de : `${indice + 1}/${irmas.length} de ${t.fatia_de}`
}

/**
 * A ordem da tabela E' a ordem de execucao, e sai de criterios fixos, nunca de opiniao:
 * ordem fixada a mao primeiro, depois urgencia, dependencias resolvidas, valor, e menor esforco.
 * XG cai sempre para o fim: ele nao se executa, se divide.
 */
function ordenar(tarefas: Tarefa[], todas: Tarefa[]): Tarefa[] {
  const concluidas = new Set(todas.filter((t) => t.estado === 'concluida').map((t) => t.id))
  const livre = (t: Tarefa) => t.depende_de.every((d) => concluidas.has(d))
  return [...tarefas].sort((a, b) => {
    const oa = a.ordem ?? Number.POSITIVE_INFINITY
    const ob = b.ordem ?? Number.POSITIVE_INFINITY
    if (oa !== ob) return oa - ob
    const xa = a.esforco.ia === 'XG' ? 1 : 0
    const xb = b.esforco.ia === 'XG' ? 1 : 0
    if (xa !== xb) return xa - xb
    if (a.urgencia !== b.urgencia) return a.urgencia === 'imediata' ? -1 : 1
    if (livre(a) !== livre(b)) return livre(a) ? -1 : 1
    if (a.valor !== b.valor) return PESO_VALOR[a.valor] - PESO_VALOR[b.valor]
    return PESO_ESFORCO[a.esforco.ia] - PESO_ESFORCO[b.esforco.ia]
  })
}

/**
 * Fixa uma tarefa no topo da fila. So' as fixadas carregam `ordem`: a marca e' rara de proposito,
 * porque ordem fixada a mao e' a unica parte da fila que pode discordar dos criterios e envelhecer.
 */
export function fixar(id: string, posicao: number): Tarefa[] {
  const todas = carregarTarefas()
  const alvo = todas.find((t) => t.id === id)
  if (!alvo) throw new Error(`${id} nao encontrada.`)
  if (alvo.estado === 'concluida' || alvo.estado === 'cancelada') throw new Error(`${id} esta ${alvo.estado}.`)
  const fixadas = todas
    .filter((t) => t.ordem !== null && t.id !== id && (t.estado === 'aberta' || t.estado === 'em-execucao' || t.estado === 'pausada'))
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
  const nova = [...fixadas.slice(0, posicao - 1), alvo, ...fixadas.slice(posicao - 1)]
  nova.forEach((t, i) => { t.ordem = i + 1 })
  return nova
}

/** Devolve a tarefa a' ordem calculada. */
export function soltar(id: string): Tarefa[] {
  const alvo = carregarTarefas().find((t) => t.id === id)
  if (!alvo) throw new Error(`${id} nao encontrada.`)
  alvo.ordem = null
  return [alvo]
}

export function gerarBacklog(): void {
  const c = caminhos()
  const todas = carregarTarefas()
  // O epico aparece mesmo estando na reserva: o que o traz para a vista sao as fatias no ciclo.
  const epicos = todas.filter(
    (t) => viva(t) && fatiasVivasDe(t.id, todas).some((f) => f.fila === 'ciclo'),
  )
  const noCiclo = todas.filter((t) => viva(t) && t.fila === 'ciclo')
  const fila = ordenar(noCiclo.filter((t) => fatiasVivasDe(t.id, todas).length === 0), todas)
  const concluidas = new Set(todas.filter((t) => t.estado === 'concluida').map((t) => t.id))

  const linhas = ['# Backlog', '', AVISO, '']

  if (epicos.length) {
    linhas.push('## Epicos em fatias', '', '| ID | Titulo | Fatias abertas |', '|---|---|---|')
    for (const e of epicos) {
      const fatias = fatiasVivasDe(e.id, todas)
      const marcadas = fatias.map((f) => (f.fila === 'ciclo' ? f.id : `${f.id} (reserva)`))
      linhas.push(`| \`${e.id}\` | ${e.titulo} | ${marcadas.join(', ')} |`)
    }
    linhas.push('', '> Epico nao se executa: executam-se as fatias. Por isso ele nao entra na fila.', '')
  }

  linhas.push(
    '## Fila',
    '',
    '> A ordem da tabela e a ordem de execucao. Ela e calculada, nunca digitada.',
    '> Criterios, nesta ordem: ordem fixada a mao · XG por ultimo · urgencia · dependencia resolvida · valor · menor esforco.',
    '',
    '| # | ID | Titulo | Fatia | Valor | Urgencia | Esforco H/IA | Bloqueada por | Origem |',
    '|--:|---|---|---|---|---|---|---|---|',
  )
  fila.forEach((t, i) => {
    const presos = t.depende_de.filter((d) => !concluidas.has(d))
    const espera = t.validacao === 'pendente' ? ' 🔍' : ''
    const pausa = t.estado === 'pausada' ? ' ⏸️ [PAUSADA]' : ''
    const trava = t.bloqueada_por?.length ? t.bloqueada_por.join(', ') : (presos.length ? presos.join(', ') : '-')
    const fixa = t.ordem === null ? '' : '📌'
    const aviso = t.esforco.ia === 'XG' ? ' ⚠️ dividir antes' : ''
    linhas.push(
      `| ${i + 1}${fixa} | \`${t.id}\` | ${t.titulo}${aviso}${espera}${pausa} | ${posicaoNaFatia(t, todas)} | ${t.valor} | ${t.urgencia} | ${t.esforco.humano}/${t.esforco.ia} | ${trava} | ${t.origem} |`,
    )
  })
  if (fila.length === 0) linhas.push('| | | Nenhuma tarefa na fila | | | | | | |')
  escreverTexto(c.backlog, linhas.join('\n'))
}

/**
 * A reserva e' lembrete, e **nao entra no contexto da IA**. Ela existe em disco para o humano
 * consultar; o custo de ordenar a fila nunca inclui o que esta' aqui.
 */
export function gerarReserva(): void {
  const c = caminhos()
  const todas = carregarTarefas()
  // O epico so' sai daqui quando ja' aparece como cabecalho do backlog, isto e', quando alguma
  // fatia dele foi puxada. Antes disso ele fica visivel aqui, senao sumiria das duas vistas.
  const guardadas = todas
    .filter((t) => t.estado === 'aberta' && t.fila === 'reserva')
    .filter((t) => !fatiasVivasDe(t.id, todas).some((f) => f.fila === 'ciclo'))
  const linhas = [
    '# Reserva',
    '',
    AVISO,
    '',
    '> Lembretes sem compromisso. Nao entram no contexto: puxe com `mentor task puxar <ID>`.',
    '> Requisito pendente nao precisa de tarefa aqui: `requisitos/pendentes.md` ja e o lembrete dele.',
    '',
    '| ID | Titulo | Fatia | Tipo | Valor | Esforco H/IA | Origem |',
    '|---|---|---|---|---|---|---|',
  ]
  for (const t of guardadas) {
    const fatias = fatiasVivasDe(t.id, todas)
    const marca = fatias.length ? `epico, ${fatias.length} fatias` : posicaoNaFatia(t, todas)
    linhas.push(`| \`${t.id}\` | ${t.titulo} | ${marca} | ${t.tipo} | ${t.valor} | ${t.esforco.humano}/${t.esforco.ia} | ${t.origem} |`)
  }
  if (guardadas.length === 0) linhas.push('| | Nada guardado | | | | | |')
  escreverTexto(c.reservaMd, linhas.join('\n'))
}

/** Linhas no indice principal; o historico completo fica nos arquivos mensais (TASK-CHORE-068). */
export const LINHAS_NO_INDICE = 100

/** `dd/mm/aa hh:mm` vira `aaaammddhhmm`: ordenar o texto original poe o dia antes do mes. */
const chaveDeData = (quando: string | null | undefined): string => {
  const m = /^(\d{2})\/(\d{2})\/(\d{2})(?: (\d{2}):(\d{2}))?/.exec(quando ?? '')
  return m ? `20${m[3]}${m[2]}${m[1]}${m[4] ?? '00'}${m[5] ?? '00'}` : ''
}

/** `AAAA-MM` do encerramento; tarefa sem data cai em `sem-data`, para nunca sumir do historico. */
const mesDe = (quando: string | null | undefined): string => {
  const chave = chaveDeData(quando)
  return chave ? `${chave.slice(0, 4)}-${chave.slice(4, 6)}` : 'sem-data'
}

const arquivoDoMes = (mes: string): string => `0-indice-${mes}.md`

/**
 * Monta o indice das encerradas e um arquivo por mes, sem tocar o disco. O indice traz as `limite`
 * mais recentes, da mais nova para a mais antiga; cada mes traz todas as encerradas dele. O indice
 * substitui o `0-indice-concluidas.md` mantido a mao e absorve os "Numeros aposentados": cancelada e
 * absorvida aparecem aqui, e o numero nunca volta a ser usado.
 */
export function montarIndicesDeConcluidas(todas: Tarefa[], limite = LINHAS_NO_INDICE): { indice: string; meses: Map<string, string> } {
  const encerradas = todas
    .filter((t) => t.estado === 'concluida' || t.estado === 'cancelada')
    .sort((a, b) => chaveDeData(b.concluida_em).localeCompare(chaveDeData(a.concluida_em)) || b.id.localeCompare(a.id))
  const cabecalho = ['| Encerrada em | ID | Tipo | Titulo | Fatia | Desfecho | Validacao |', '|---|---|---|---|---|---|---|']
  const linha = (t: Tarefa) => {
    const desfecho =
      t.estado === 'concluida' ? 'concluida'
      : t.absorvida_por ? `absorvida por ${t.absorvida_por}`
      : `cancelada: ${t.cancelamento_motivo ?? 'sem motivo'}`
    const registro = t.narrativa ? `[\`${t.id}\`](./${t.narrativa})` : `\`${t.id}\``
    return `| ${t.concluida_em ?? '-'} | ${registro} | ${t.tipo} | ${t.titulo} | ${posicaoNaFatia(t, todas)} | ${desfecho} | ${t.validacao} |`
  }

  const porMes = new Map<string, Tarefa[]>()
  for (const t of encerradas) porMes.set(mesDe(t.concluida_em), [...(porMes.get(mesDe(t.concluida_em)) ?? []), t])
  const meses = new Map<string, string>()
  for (const [mes, lista] of porMes) {
    meses.set(mes, [`# Tarefas encerradas em ${mes}`, '', AVISO, '', ...cabecalho, ...lista.map(linha)].join('\n'))
  }

  const recentes = encerradas.slice(0, limite)
  const indice = [
    '# Tarefas encerradas',
    '',
    AVISO,
    '',
    porMes.size ? `Historico completo por mes: ${[...porMes.keys()].map((mes) => `[${mes}](./${arquivoDoMes(mes)})`).join(' · ')}` : '',
    '',
    `As ${recentes.length} mais recentes, da mais nova para a mais antiga.`,
    '',
    ...cabecalho,
    ...(recentes.length ? recentes.map(linha) : ['| | | | Nada encerrado ainda | | | |']),
  ].join('\n')
  return { indice, meses }
}

/** Grava o indice e os arquivos mensais, e apaga arquivo mensal que nao foi gerado agora. */
export function gerarIndiceDeConcluidas(): string[] {
  const c = caminhos()
  const { indice, meses } = montarIndicesDeConcluidas(carregarTarefas())
  const pasta = dirname(c.indiceConcluidas)
  const gerados = [c.indiceConcluidas]
  escreverTexto(c.indiceConcluidas, indice)
  for (const [mes, texto] of meses) {
    const caminho = join(pasta, arquivoDoMes(mes))
    escreverTexto(caminho, texto)
    gerados.push(caminho)
  }
  if (existsSync(pasta)) {
    for (const nome of readdirSync(pasta)) {
      if (/^0-indice-(\d{4}-\d{2}|sem-data)\.md$/.test(nome) && !gerados.includes(join(pasta, nome))) unlinkSync(join(pasta, nome))
    }
  }
  return gerados
}

export function gerarVistasDeRequisitos(): void {
  const c = caminhos()
  const reqs = carregarRequisitos()
  const todasTarefas = carregarTarefas()
  const monta = (titulo: string, lista: Requisito[], colunaTarefa: string) => {
    const l = [`# ${titulo}`, '', AVISO, '', `| ID | Tipo | Enunciado | Prioridade | ${colunaTarefa} |`, '|---|---|---|---|---|']
    for (const r of lista) {
      const tarefasVinculadas = new Set(r.tarefas)
      for (const t of todasTarefas) {
        if (t.requisitos.includes(r.id) || t.origem.includes(r.id)) {
          tarefasVinculadas.add(t.id)
        }
      }
      const t = tarefasVinculadas.size ? [...tarefasVinculadas].join(', ') : '-'
      l.push(`| \`${r.id}\` | ${r.tipo} | ${r.enunciado} | ${r.prioridade} | ${t} |`)
    }
    if (lista.length === 0) l.push('| | | Nenhum ainda | | |')
    return l.join('\n')
  }
  const base = c.docs + '/requisitos'
  escreverTexto(base + '/implementados.md', monta('Requisitos implementados', reqs.filter((r) => r.status === 'implementado'), 'Tarefas'))
  escreverTexto(base + '/pendentes.md', monta('Requisitos ainda nao implementados', reqs.filter((r) => r.status !== 'implementado' && r.status !== 'cancelado'), 'Tarefa prevista'))
}

export function gerarReferenciasMd(): void {
  const c = caminhos()
  const refs = carregarReferencias()
  const l = [
    '# Referencias e Documentos do Projeto',
    '',
    AVISO,
    '',
    '> Mapa de links para documentos historicos, externos e complementares do projeto.',
    '',
    '| ID | Descricao | Link / Localizacao | Sistema |',
    '|---|---|---|---|',
  ]
  for (const ref of refs) {
    const link = ref.onde.startsWith('http')
      ? `[${ref.onde}](${ref.onde})`
      : `[\`${ref.onde}\`](../${ref.onde})`
    l.push(`| \`${ref.id}\` | ${ref.titulo ?? '-'} | ${link} | ${ref.sistema ?? '-'} |`)
  }
  if (refs.length === 0) l.push('| | | Nenhuma referencia externa registrada | |')
  escreverTexto(c.docs + '/referencias.md', l.join('\n'))
}

const IGNORAR = (chave: string) =>
  chave.startsWith('_') || chave.endsWith('_possiveis') || chave.endsWith('_aceita') ||
  chave === 'nota' || chave === 'guia'

/** Blocos que a vista resume no cabecalho e nao repete na lista de decisoes. */
const RESUMIDOS = ['estado.portoes', 'contagens', 'auditoria']

type Achatado = { rotulo: string; valor: string }

/**
 * O valor que o **esquema entrega pronto**, para o mesmo caminho de campo.
 * Existe porque campo preenchido pelo pacote e campo respondido pela pessoa sao coisas diferentes,
 * e o contador que os soma faz o projeto parecer decidido sem ninguem ter decidido nada. O primeiro
 * `contexto.md` de um projeto real dizia "Decidido: 25 campos" com **zero** decisao tomada.
 */
function valorDoEsquema(rotulo: string): string | null {
  const arquivo = join(caminhos().esquemas, 'contexto.json')
  if (!existe(arquivo)) return null
  let no: unknown = lerJson<Record<string, unknown>>(arquivo)
  for (const parte of rotulo.split('.')) {
    if (no === null || typeof no !== 'object') return null
    no = (no as Record<string, unknown>)[parte]
  }
  if (no === null || no === undefined) return null
  if (Array.isArray(no)) return `${no.length} item(s)`
  if (typeof no === 'object') return null
  return String(no)
}

/** Devolve so' o que foi decidido, e conta o que nao foi. Campo null e' pauta, nao conteudo. */
function achatar(no: unknown, prefixo: string, cheios: Achatado[], vazios: string[]): void {
  if (no === null || no === undefined) { vazios.push(prefixo); return }
  if (Array.isArray(no)) {
    if (no.length === 0) vazios.push(prefixo)
    else cheios.push({ rotulo: prefixo, valor: `${no.length} item(s)` })
    return
  }
  if (typeof no === 'object') {
    if (RESUMIDOS.includes(prefixo)) return
    for (const [chave, filho] of Object.entries(no as Record<string, unknown>)) {
      if (IGNORAR(chave)) continue
      achatar(filho, prefixo ? `${prefixo}.${chave}` : chave, cheios, vazios)
    }
    return
  }
  cheios.push({ rotulo: prefixo, valor: String(no) })
}

export function gerarContextoMd(): { cheios: number; vazios: number } {
  const c = caminhos()
  const ctx = carregarContexto()
  const cheios: Achatado[] = []
  const vazios: string[] = []
  achatar(ctx, '', cheios, vazios)

  // Padrao do pacote nao e' decisao. Igual ao esquema = ninguem olhou ainda.
  const padroes = cheios.filter((f) => valorDoEsquema(f.rotulo) === f.valor)
  const respondidos = cheios.filter((f) => valorDoEsquema(f.rotulo) !== f.valor)

  const portoesAbertos = ctx.estado?.portoes
    ? Object.entries(ctx.estado.portoes)
        .filter(([, p]) => p.status === 'aberto')
        .map(([nome]) => nome)
    : []

  const linhas = [
    '# Contexto do projeto',
    '',
    AVISO,
    '',
    `**Fase:** ${ctx.estado?.fase ?? 'nao definida'} · **Rigor:** ${ctx.rigor?.nivel ?? 'nao definido'}`,
    `**Respondido por voce:** ${respondidos.length} · **Padrao do pacote:** ${padroes.length} · **Em aberto:** ${vazios.length}`,
    '',
    portoesAbertos.length
      ? `⚠️ **Portoes ainda abertos:** ${portoesAbertos.join(' · ')}. Cada um tem arquivo em \`.mentor/guia/00-indice.md\`.`
      : 'Todos os portoes foram respondidos ou dispensados com motivo.',
    '',
    '## Respondido por voce',
    '',
  ]
  if (respondidos.length === 0) {
    linhas.push('Nenhum campo ainda. Tudo o que esta preenchido veio pronto do pacote.', '')
  }
  for (const { rotulo, valor } of respondidos) linhas.push(`- \`${rotulo}\`: ${valor}`)
  // Os padroes sao contados, nunca listados. Esta vista entra em contexto a cada sessao, e listar
  // 25 valores que ninguem escolheu custa caracteres para nao dizer nada. O numero ja' diz tudo:
  // eles existem, e nenhum foi decidido.
  if (padroes.length) {
    linhas.push(`${padroes.length} campo(s) vieram preenchidos pelo pacote e ainda nao foram olhados.`)
    linhas.push('Valem enquanto ninguem decidir outra coisa.')
  }
  linhas.push('', '> O JSON completo, com os campos em aberto, esta' + "'" + ' em `docs-mentor/contexto.json`.')
  escreverTexto(c.contextoMd, linhas.join('\n'))
  return { cheios: cheios.length, vazios: vazios.length }
}

export function atualizarContagens(): Contexto {
  const c = caminhos()
  const ctx = carregarContexto()
  const tarefas = carregarTarefas()
  const reqs = carregarRequisitos()
  const concluidas = tarefas.filter((t) => t.estado === 'concluida').length
  const { vazios } = gerarContextoMd()

  const dividas = carregarDividas()
  const riscos = carregarRiscos()
  const vivas = tarefas.filter((t) => t.estado === 'aberta' || t.estado === 'em-execucao' || t.estado === 'pausada')

  ctx.contagens = {
    _gerado_por_script: true,
    tarefas_concluidas: concluidas,
    tarefas_abertas: vivas.length,
    tarefas_no_ciclo: vivas.filter((t) => t.fila === 'ciclo').length,
    tarefas_na_reserva: vivas.filter((t) => t.fila === 'reserva').length,
    validacoes_pendentes: tarefas.filter((t) => t.validacao === 'pendente').length,
    requisitos_total: reqs.length,
    requisitos_implementados: reqs.filter((r) => r.status === 'implementado').length,
    requisitos_pendentes: reqs.filter((r) => r.status === 'pendente').length,
    divida_tecnica_aberta: dividas.filter((d) => !d.paga_em).length,
    riscos_aceitos_ativos: riscos.filter((r) => !r.encerrado_em && !riscoVencido(r)).length,
    riscos_aceitos_vencidos: riscos.filter((r) => riscoVencido(r)).length,
    tarefas_desde_revisao_geral: estadoDaRevisaoGeral(ctx).desde,
    adrs: listar(c.adr, '.md').length,
    ferramentas_sem_padrao: (ctx.ferramentas ?? []).filter((f) => !f.padrao && !f.dispensa_motivo).length,
    campos_nulos_do_contexto: vazios,
    // Preenchidos pelo doctor (fase 4), que e' quem classifica achado por severidade.
    divida_tecnica_com_gatilho_vencido: ctx.contagens?.['divida_tecnica_com_gatilho_vencido'] ?? null,
  }
  // Sem cadencia de lote legado desde a TASK-CHORE-061: o lembrete e' o da revisao geral.
  if (ctx.auditoria) ctx.auditoria.proxima_em_tarefa = null
  // A versao vem do manifesto do pacote INSTALADO, a cada geracao. Era gravada so' pelo `init`, e o
  // `init` recusa rodar em projeto que ja' existe: atualizar o pacote nunca atualizava o numero.
  // Achado em campo com a 0.1.3 instalada e o contexto ainda dizendo 0.1.2, o que faz o relatorio
  // atribuir defeito a versao errada e destroi a unica coisa que o campo mede. Gerado, nao lembrado.
  const manifesto = join(c.pacote, 'manifesto.json')
  if (existe(manifesto)) {
    ctx._meta['versao_do_pacote'] = lerJson<{ versao?: string }>(manifesto).versao ?? 'desconhecida'
  }
  // Sem carimbo de hora: regravar a data a cada comando fazia dois ramos sem mudanca real em comum
  // conflitarem nessa linha. Nenhum codigo le o campo, e a data da ultima mudanca sai do `git log`.
  // `null` tambem limpa a data congelada de quem vem de versao anterior. Medido em campo, e corrigido
  // primeiro como patch local no projeto que o encontrou.
  ctx._meta.atualizado_em = null
  escreverJson(c.contexto, ctx)
  return ctx
}

export function regenerarTudo(): void {
  gerarBacklog()
  gerarReserva()
  gerarIndiceDeConcluidas()
  gerarVistasDeRequisitos()
  gerarReferenciasMd()
  atualizarContagens()
}
