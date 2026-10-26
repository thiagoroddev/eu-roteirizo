import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'
import {
  agora, caminhos, caminhoCorrespondeDeclaracao, extrairCaminhosDeclarados, escreverJson,
  escreverTexto, existe, lerJson, lerTexto, listar, NOME_DOS_DOCUMENTOS,
} from './arquivos.ts'
import { proximoIdDeTarefa } from './ids.ts'
import { carregarContexto, carregarRequisitos, carregarTarefas, fixar, regenerarTudo, registrarRecusa, soltar } from './vistas.ts'
import {
  DESTINOS_DE_ACHADO, ESCALA, MARCADOR, METODOS_COM_VERMELHO, ROTULOS, ROTULOS_DE_EXECUCAO,
  ROTULOS_QUE_EXIGEM_MOTIVO, ROTULOS_QUE_NAO_FECHAM, TIPOS_TAREFA,
} from './tipos.ts'
import type {
  Cerimonia, Contexto, RestricaoReavaliada, ContratoEntreFatias, Escala, MetodoDeTeste, PerfilTarefa, Requisito, Rotulo, Tarefa, TipoTarefa, Urgencia, ValorTarefa,
} from './tipos.ts'
import { estadoDaRevisaoGeral, lembreteDaRevisaoGeral } from './revisao-geral.ts'
import { arquivoIntactoDoPacote } from './cmd-pacote.ts'
import { categoriasSensiveis, MOTIVO_MINIMO_DE_DISPENSA } from './sensivel.ts'
import { foraDoLaboratorio, laboratorioDe, problemasDaSaidaDoSpike } from './laboratorio.ts'
import { lerCasosDeValidacao } from './casos.ts'
import { lembreteDeRestricoes, validarRestricoesNoFechamento } from './restricoes.ts'
import { problemasDeFormaDoPlano, resolverPlano } from './cmd-plano.ts'
import { calcularFingerprintDosInsumos } from './fingerprint.ts'
import { baseDoEscopoDaTarefa, caminhosAuditaveisEntre, escopoExclusivoDoMentor, fonteLocal, lightApenasFormatacao, nomesAlteradosLocais, verificarCobertura } from './cobertura-incremental.ts'
import { politicaDaTarefa } from './politica-rigor.ts'
import { origemNaoResolve } from './cmd-fila.ts'
import { extrairMemoriaOperacional, incorporarPlanoNaNarrativa } from './narrativa.ts'
import { pastaDeLogs, recortarResumo } from './executor-gates.ts'
import { estadoDaRevisao, faltasDaRevisao } from './cmd-revisar.ts'
import { conferirVaga, identidadeDoWorktree, liberar, reservar, temPosseNesteWorktree } from './posse-de-execucao.ts'
import type { OperacaoDePosse } from './posse-de-execucao.ts'
import { arvoreDeIntegracao, conferirArvoreDeIntegracao, conferirMensagemDeCommit, encerrarProcessosDaPasta, integrarEEnviar, removerWorktreeIntegrado, temRemoto, trazerPrincipal } from './integracao.ts'
import { resolverGerados } from './cmd-resolver.ts'
import { bloqueiosParaAbrir, bloqueiosParaPausar, exigirPastaPrincipal, lerPanorama, textoDoPanorama, type LimitesDeAbertas } from './panorama.ts'

/**
 * Recupera o log completo de uma evidência (de critério ou gate).
 * Se possuir `log_ref` e o arquivo existir em disco, lê o conteúdo integral do arquivo.
 * Caso contrário, faz fallback seguro para o campo `saida`.
 */
export function obterLogDeEvidencia(
  evidencia: { saida?: string | null; log_ref?: string | null } | null | undefined,
  raiz?: string,
): string {
  if (!evidencia) return ''
  const c = raiz ? { raiz } : caminhos()
  if (evidencia.log_ref) {
    const caminhoAbs = isAbsolute(evidencia.log_ref)
      ? evidencia.log_ref
      : join(c.raiz, evidencia.log_ref)
    if (existsSync(caminhoAbs)) {
      try {
        return readFileSync(caminhoAbs, 'utf8')
      } catch {
        // fallback para saida
      }
    }
  }
  return evidencia.saida ?? ''
}

type Flags = Record<string, string | undefined>

/** Exclusao explicita de entradas locais: nunca automatica por extensao ou por pasta. */
export function artefatosLocaisForaDaTarefa(candidatos: string[], naoRastreados: Set<string>, caminhosDoLab: string[]): string[] {
  return [...new Set(candidatos)].map((candidato) => {
    const arquivo = candidato.trim().replace(/\\/g, '/')
    const nome = arquivo.split('/').at(-1) ?? ''
    if (!arquivo || isAbsolute(arquivo) || arquivo.split('/').includes('..') || /[*?]/.test(arquivo) ||
      !naoRastreados.has(arquivo) || !caminhoCorrespondeDeclaracao(arquivo, caminhosDoLab) ||
      !/\.(?:xlsx|csv|tsv|pdf|png|jpe?g|webp|json)$/i.test(nome) || nome.startsWith('.') ||
      /^(?:package(?:-lock)?|(?:ts|js)config(?:\..*)?|.*(?:config|settings))\.json$/i.test(nome)) {
      throw new Error(`Artefato local invalido: ${arquivo}. Indique somente caminhos exatos de dados nao rastreados no laboratorio; fontes, configuracoes e arquivos rastreados continuam no plano.`)
    }
    return arquivo
  })
}

/**
 * Linha do contrato entre fatias no `task iniciar` (TASK-CHORE-044). Lia `dados_compartilhados`, campo
 * que o esqueleto do epico nem cria, e imprimia "undefined" (TASK-BG-052, 05/10/26).
 * @param contrato - Contrato do plano do epico
 * @returns Forma do contrato, com tipo e onde vive quando declarados
 */
// Movida para cobertura-incremental.ts (TASK-BG-095), onde o cmd-revisar tambem a alcanca.
export { baseDoEscopoDaTarefa }

export function descreverContrato(contrato: ContratoEntreFatias): string {
  const forma = contrato.forma?.trim() || contrato.dados_compartilhados?.trim() || '(forma nao declarada)'
  const tipo = contrato.tipo ? ` [${contrato.tipo}]` : ''
  const ondeVive = contrato.onde_vive?.trim() ? ` · vive em ${contrato.onde_vive.trim()}` : ''
  return `${forma}${tipo}${ondeVive}`
}

function exigir(flags: Flags, nome: string): string {
  const v = flags[nome]
  if (!v) throw new Error(`Falta --${nome}`)
  return v
}

function umDe<T extends string>(valor: string, aceitos: readonly T[], campo: string): T {
  if (!(aceitos as readonly string[]).includes(valor)) {
    throw new Error(`${campo} invalido: "${valor}". Aceitos: ${aceitos.join(' | ')}`)
  }
  return valor as T
}

function localizar(id: string): { caminho: string; tarefa: Tarefa } {
  const c = caminhos()
  for (const arquivo of [...listar(c.abertas, '.json'), ...listar(c.concluidas, '.json')]) {
    const tarefa = lerJson<Tarefa>(arquivo)
    if (tarefa.id === id) return { caminho: arquivo, tarefa }
  }
  throw new Error(`Tarefa ${id} nao encontrada.`)
}

const narrativaDe = (caminhoJson: string) => caminhoJson.replace(/\.json$/, '.md')

/** Confere o tipo e a existencia do catalogo de casos sem passar dado invalido ao path.resolve. */
export function problemasDoCatalogoDeCasos(
  casos: unknown,
  raiz: string,
  arquivoExiste: (caminho: string) => boolean = existe,
): string[] {
  if (casos == null || casos === '') return []
  if (typeof casos !== 'string') {
    const forma = Array.isArray(casos) ? 'lista de cenarios' : typeof casos
    return [`meio_de_validacao.casos invalido: esperado caminho textual do catalogo; recebido ${forma}`]
  }
  const caminho = isAbsolute(casos) ? casos : resolve(raiz, casos)
  return arquivoExiste(caminho)
    ? []
    : [`meio_de_validacao: catalogo de casos declarado nao encontrado no disco: ${casos}`]
}

const CAMPOS_DA_DISCORDANCIA = [
  'o_que_faria_diferente',
  'o_que_preocupa',
  'o_que_existe_pronto_80_porcento',
] as const

/** Valida a secao obrigatoria do plano e aponta chaves ausentes ou vazias pelo nome do contrato. */
export function problemasDaDiscordancia(perfil: PerfilTarefa | null | undefined, discordancia: unknown): string[] {
  if (perfil === 'compacto') return []

  const valores = discordancia && typeof discordancia === 'object' && !Array.isArray(discordancia)
    ? discordancia as Record<string, unknown>
    : {}
  const ausentes = CAMPOS_DA_DISCORDANCIA.filter((campo) => {
    const valor = valores[campo]
    return typeof valor !== 'string' || !valor.trim()
  })
  if (!ausentes.length) return []
  return [`plano sem secao "discordancia" completa; campos ausentes ou vazios: ${ausentes.join(', ')}`]
}

/** O commit atual, ou `null` se o projeto ainda nao tem git. Nunca lanca: git ausente nao trava tarefa. */
function cabecaDoGit(): string | null {
  const r = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: caminhos().raiz, encoding: 'utf8' })
  return r.status === 0 ? (r.stdout ?? '').trim() || null : null
}

/**
 * A arvore do codigo como esta' agora: os rastreados com as mudancas locais e os nao rastreados que o
 * `.gitignore` nao esconde, **sem a pasta de documentos do mentor**.
 *
 * ⚠️ Ate' a 0.7.0 era `git stash create`, que tem dois furos medidos em campo: inclui `docs-mentor/`,
 * e cada `task gate` grava o registro ali, entao dois gates seguidos nunca tinham o mesmo hash; e deixa
 * de fora o arquivo novo nao rastreado. O hash era gravado e nunca dava para conferir.
 *
 * Indice temporario copiado do real: o `git add` reaproveita o cache de stat em vez de reler o
 * repositorio inteiro, e o indice de verdade nao e' tocado. `null` sem git.
 */
export function hashDaArvoreAtual(): string | null {
  return calcularFingerprintDosInsumos()?.arvore_hash ?? null
}

/** O que todo registro de execucao grava para provar em que codigo rodou. */
function rastroDaExecucao() {
  return { commit_execucao: cabecaDoGit(), arvore_hash: hashDaArvoreAtual(), arvore_sem_documentos: true }
}

/** Arquivos do projeto que diferem entre duas arvores. `null` se uma delas nao existe mais. */
function arquivosEntreArvores(antes: string, depois: string): string[] | null {
  const c = caminhos()
  const r = spawnSync('git', ['-c', 'core.quotepath=false', 'diff-tree', '-r', '--name-only', '--no-renames', antes, depois], { cwd: c.raiz, encoding: 'utf8' })
  if (r.status !== 0) return null
  // As arvores sao do repositorio inteiro; o projeto pode ser uma subpasta dele.
  const prefixo = (spawnSync('git', ['rev-parse', '--show-prefix'], { cwd: c.raiz, encoding: 'utf8' }).stdout ?? '').trim()
  return (r.stdout ?? '').split('\n').map((s) => s.trim()).filter((s) => s && s.startsWith(prefixo)).map((s) => s.slice(prefixo.length))
}

export { caminhoCorrespondeDeclaracao, extrairCaminhosDeclarados } from './arquivos.ts'

// ---------------------------------------------------------------- nova

// ---------------------------------------------------------------- vaga de execucao

/**
 * A vaga de execucao e' a posse local (posse-de-execucao.ts, TASK-CHORE-049), nunca o estado
 * `em-execucao` dos JSON, que e' historico versionado e chega velho por merge. Fora de git, a
 * contagem pelos JSON continua como antes.
 */
/** Epico da tarefa: as fatias dele ocupam uma vaga so' no limite do repositorio. */
const epicoDa = (id: string): string | null => carregarTarefas().find((t) => t.id === id)?.fatia_de ?? null

function opcoesDaVaga(operacao: OperacaoDePosse, id: string | null = null) {
  const ctx = carregarContexto()
  const porWorktree = (ctx['versionamento'] as { worktree_por_tarefa?: boolean } | undefined)?.worktree_por_tarefa === true
  return { limite: ctx.limites.em_execucao, porWorktree, operacao, epico: id ? epicoDa(id) : null }
}

/** Limites de tarefas abertas (TASK-CHORE-070); sem declaracao no contexto, valem os do operador. */
function limitesDeAbertas(ctx: Contexto): LimitesDeAbertas {
  const l = ctx.limites as Contexto['limites'] & { em_execucao_no_repositorio?: number; pausadas_no_repositorio?: number; pausadas_por_worktree?: number }
  return {
    emExecucaoNoRepositorio: l.em_execucao_no_repositorio ?? 3,
    pausadasNoRepositorio: l.pausadas_no_repositorio ?? 3,
    emExecucaoPorWorktree: l.em_execucao ?? 1,
    pausadasPorWorktree: l.pausadas_por_worktree ?? 1,
  }
}

/** Panorama das tarefas abertas no repositorio, lido dos ramos locais. */
function panoramaDoRepositorio() {
  const c = caminhos()
  const ctx = carregarContexto()
  const principal = (ctx['versionamento'] as { ramo_principal?: string | null } | undefined)?.ramo_principal ?? 'main'
  return { ctx, panorama: lerPanorama(c.raiz, principal, relative(c.raiz, c.docs)) }
}

export function exigirVaga(id: string, operacao: OperacaoDePosse): void {
  const opcoes = opcoesDaVaga(operacao, id)
  const identidade = identidadeDoWorktree(caminhos().raiz)
  if (!identidade) {
    const emExecucao = carregarTarefas().filter((t) => t.estado === 'em-execucao')
    if (emExecucao.length >= opcoes.limite) {
      throw new Error(
        `Ja ha ${emExecucao.length} tarefa(s) em execucao (limite ${opcoes.limite}): ${emExecucao.map((t) => t.id).join(', ')}. Feche ou pause antes de abrir outra.`,
      )
    }
    return
  }
  if (opcoes.porWorktree && identidade.integracao) {
    throw new Error(
      `Esta e' a arvore de integracao (contexto.versionamento.worktree_por_tarefa): aqui as tarefas nascem e se integram, nao executam. ` +
      `Crie um worktree para ${id} e rode o ${operacao} la: git worktree add <pasta do worktree> -b task/${id} <ramo principal>`,
    )
  }
  conferirVaga(identidade, id, opcoes)
  if (opcoes.porWorktree && operacao !== 'migrar') {
    // Toda abertura mostra o que esta aberto no repositorio: nada fica esquecido (TASK-CHORE-070).
    const { ctx, panorama } = panoramaDoRepositorio()
    for (const linha of textoDoPanorama(panorama)) console.log(linha)
    const bloqueios = bloqueiosParaAbrir(panorama, id, identidade.caminho, operacao, limitesDeAbertas(ctx), opcoes.epico)
    if (bloqueios.length) throw new Error(`Nao da para ${operacao} ${id}:\n  - ${bloqueios.join('\n  - ')}`)
  }
}

function ocuparVaga(id: string, operacao: OperacaoDePosse): void {
  if (!identidadeDoWorktree(caminhos().raiz)) return
  const { reaproveitada } = reservar(caminhos().raiz, id, opcoesDaVaga(operacao, id))
  if (reaproveitada) console.log(`Posse de ${id} reaproveitada: a operacao anterior neste worktree parou antes de gravar a tarefa.`)
}

/** Chamada depois de gravar a tarefa fora de execucao. Reserva de outro worktree nao e' tocada. */
export function liberarVaga(id: string): void {
  const resultado = liberar(caminhos().raiz, id)
  if (resultado === 'de-outro-worktree') {
    console.warn(`! A posse de ${id} e' de outro worktree e continua la. Se ele nao existe mais: node mentor.mjs posse liberar ${id} --motivo "..."`)
  }
}

export function nova(flags: Flags): void {
  const c = caminhos()
  // Em worktree, o proximo ID pode colidir com o de outra sessao (TASK-CHORE-070).
  if (opcoesDaVaga('iniciar').porWorktree) exigirPastaPrincipal(c.raiz, 'task nova')
  const tipo = umDe<TipoTarefa>(exigir(flags, 'tipo'), TIPOS_TAREFA, 'tipo')
  const [humano, ia] = exigir(flags, 'esforco').split('/')
  const reqs = (flags.requisitos ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  let semRequisitoMotivo: string | null = null

  if (['RF', 'RN', 'RNF'].includes(tipo)) {
    if (reqs.length === 0) {
      if (flags['sem-requisito'] && flags.motivo && flags.motivo.trim()) {
        semRequisitoMotivo = flags.motivo.trim()
      } else {
        throw new Error(
          `Tarefa do tipo "${tipo}" exige --requisitos <ID> ou --sem-requisito --motivo "<justificativa>". Funcionalidade e regra de negocio precisam estar rastreadas no catalogo de requisitos.`,
        )
      }
    } else if (existe(c.requisitos)) {
      try {
        const catalogo = lerJson<Array<{ id?: string }>>(c.requisitos)
        const ids = new Set(catalogo.map((r) => r.id).filter(Boolean))
        if (ids.size > 0) {
          for (const rid of reqs) {
            if (!ids.has(rid)) {
              throw new Error(
                `Requisito "${rid}" nao encontrado no catalogo (${c.requisitos}). Cadastre primeiro com "mentor req nova" ou vincule a um ID existente.`,
              )
            }
          }
        }
      } catch (e: any) {
        if (e.message?.includes('Requisito "')) throw e
      }
    }
  }

  let ordemMotivo: string | null = null
  if (flags['fatia-de'] && flags.depende && flags.depende.trim()) {
    const mot = (flags['motivo-ordem'] ?? '').trim()
    if (!mot) {
      throw new Error('Dependencia entre fatias exige --motivo-ordem "<motivo>" explicitando a dependencia real de codigo.')
    }
    ordemMotivo = mot
  }

  try {
    const rRamo = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: c.raiz, encoding: 'utf8' })
    const ramoAtual = rRamo.status === 0 && rRamo.stdout ? rRamo.stdout.trim() : ''
    if (ramoAtual && ramoAtual !== 'main' && ramoAtual !== 'master' && !ramoAtual.startsWith('plan/')) {
      const emExecucao = carregarTarefas().some((x) => x.estado === 'em-execucao')
      // A copia em-execucao pode ser velha (chegou por merge); o aviso vale so' com a reserva viva neste worktree.
      if (emExecucao && !flags['fatia-de'] && temPosseNesteWorktree(caminhos().raiz)) {
        console.warn(
          '! Aviso de planejamento: ha tarefa em execucao neste ramo. Planejamento independente deve ser criado a partir da main em ramo plan/<data>-<tema> (via worktree ou apos merge) para nao ficar preso neste ramo (processos/entrega.md).',
        )
      }
    }
  } catch {
    // continua
  }

  const perfil = flags.perfil
    ? umDe<PerfilTarefa>(flags.perfil, ['compacto', 'completo'], 'perfil')
    : (flags.compacto ? 'compacto' : null)

  // A mesma regra do `puxar`. Antes a origem em texto livre passava aqui e so' falhava la', com a
  // tarefa ja' criada: medido em campo, seis tarefas num dia so' nasceram assim.
  const origemQuebrada = origemNaoResolve(exigir(flags, 'origem'))
  if (origemQuebrada) {
    registrarRecusa('task nova', exigir(flags, 'titulo'), [origemQuebrada])
    throw new Error(`Tarefa nao criada: ${origemQuebrada}. Use IDs que resolvem (RF-, DT-, RA-, INV-, ADR-, REV-, referencia) ou o token titulo-autossuficiente.`)
  }

  const t: Tarefa = {
    id: proximoIdDeTarefa(tipo),
    revisao_incremental_requerida: carregarContexto().auditoria?.revisao_incremental_ativa === true,
    tipo,
    // O marcador de fatia e' do script: o titulo carrega so o que a tarefa faz.
    titulo: exigir(flags, 'titulo').replace(/^\[fatia de [^\]]+\]\s*/i, ''),
    fatia_de: flags['fatia-de'] ?? null,
    estado: 'aberta',
    cerimonia: umDe<Cerimonia>(flags.cerimonia ?? 'Standard', ['Light', 'Standard', 'Strict'], 'cerimonia'),
    perfil,
    valor: umDe<ValorTarefa>(flags.valor ?? 'importante', ['critico', 'importante', 'desejavel'], 'valor'),
    urgencia: umDe<Urgencia>(flags.urgencia ?? 'normal', ['imediata', 'normal'], 'urgencia'),
    esforco: {
      humano: umDe<Escala>(humano ?? '', ESCALA, 'esforco humano'),
      ia: umDe<Escala>(ia ?? '', ESCALA, 'esforco IA'),
    },
    depende_de: (flags.depende ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    ordem_motivo: ordemMotivo,
    // Nasce sempre na reserva: registrar nunca e' bloqueado, inchar o ciclo sim.
    fila: 'reserva',
    ordem: null,
    origem: exigir(flags, 'origem'),
    requisitos: reqs,
    sem_requisito_motivo: semRequisitoMotivo,
    criada_em: agora().log,
    iniciada_em: null,
    commit_base: null,
    concluida_em: null,
    plano: { muda: [], criterios_aceite: [], impacto: null, riscos: [], dependencias_novas: [], proporcionalidade: null },
    gates: {},
    achados: [],
    validacao: 'nao_requer',
    validado_em: null,
    validacao_motivo: null,
    tarefas_geradas: [],
    adrs: [],
    divida_tecnica: [],
    riscos_aceitos: [],
    absorvida_por: null,
    cancelamento_motivo: null,
    narrativa: null,
  }
  if (t.esforco.ia === 'XG') {
    console.log('AVISO: esforco XG para IA e sinal de divisao obrigatoria. Quebre antes de executar.')
  }
  escreverJson(`${c.abertas}/${t.id}.json`, t)
  regenerarTudo()
  console.log(`Criada ${t.id} na reserva. Para trazer ao ciclo: mentor task puxar ${t.id}`)
}

// ---------------------------------------------------------------- iniciar

export function iniciar(id: string, flags: Flags = {}): void {
  const { caminho, tarefa } = localizar(id)
  if (tarefa.estado !== 'aberta') throw new Error(`${id} esta em "${tarefa.estado}", nao em "aberta".`)
  if (tarefa.fila !== 'ciclo') {
    throw new Error(`${id} esta na reserva. Puxe primeiro: mentor task puxar ${id}`)
  }
  const todasTarefas = carregarTarefas()

  // Conferencia de dependencias declaradas
  for (const depId of tarefa.depende_de) {
    const dep = todasTarefas.find((x) => x.id === depId)
    if (!dep) {
      throw new Error(`Dependencia ${depId} nao encontrada no projeto.`)
    }
    if (dep.estado !== 'concluida' && dep.estado !== 'cancelada') {
      throw new Error(
        `Dependencia ${depId} ainda esta em estado "${dep.estado}". Ela deve ser concluida ou cancelada antes de iniciar ${id}.`,
      )
    }
  }

  // Aviso de ramo principal
  try {
    const rRamo = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: caminhos().raiz, encoding: 'utf8' })
    const ramoAtual = rRamo.status === 0 && rRamo.stdout ? rRamo.stdout.trim() : ''
    if (ramoAtual === 'main' || ramoAtual === 'master') {
      console.warn(
        `! Aviso: iniciando tarefa diretamente no ramo principal (${ramoAtual}). Recomenda-se trabalhar em ramo proprio (ex: feat/... ou plan/...) para manter isolamento.`,
      )
    }
  } catch {
    // continua
  }

  // Aviso de SPIKE dependendo de SPIKE sem epico fatiado
  if (tarefa.tipo === 'SPIKE' && !tarefa.fatia_de) {
    const depSpike = tarefa.depende_de.some((dId) => todasTarefas.find((x) => x.id === dId)?.tipo === 'SPIKE')
    if (depSpike) {
      console.warn(
        '! Aviso: SPIKE dependendo de outro SPIKE sem compor epico fatiado. Considere agrupar em epico fatiado ou validar se a investigacao nao deve ser unificada.',
      )
    }
  }

  // M6: Bloqueio por reincidência de spikes inconclusivos consecutivos
  if (tarefa.tipo === 'SPIKE') {
    const c = caminhos()
    const spikesConcluidos = todasTarefas.filter((t) => t.tipo === 'SPIKE' && t.estado === 'concluida')
    if (spikesConcluidos.length >= 2) {
      const ultimos2 = spikesConcluidos.slice(-2)
      const inconclusivos = ultimos2.filter((s) => {
        const nar = s.narrativa ? join(c.concluidas, s.narrativa) : null
        const txt = nar && existe(nar) ? lerTexto(nar).toLowerCase() : ''
        return (
          txt.includes('inconclusivo') ||
          txt.includes('sem conclusao') ||
          s.achados.some((a) => a.descricao?.toLowerCase().includes('inconclusivo'))
        )
      })
      if (inconclusivos.length >= 2 && !flags['estrategia-revisada']) {
        throw new Error(
          'Reincidencia de spikes inconclusivos: os ultimos 2 spikes fecharam inconclusivos. Abra revisao de estrategia antes de abrir novo spike (ou use: mentor task iniciar ' +
            id +
            ' --estrategia-revisada).',
        )
      }
    }
  }

  // Governanca de fatias de epico (Frente B)
  if (tarefa.fatia_de) {
    const pai = todasTarefas.find((x) => x.id === tarefa.fatia_de)
    if (pai && pai.plano_do_epico) {
      if (pai.plano_do_epico.contrato_entre_fatias) {
        console.log(`[epico ${pai.id}] Contrato entre fatias definido: ${descreverContrato(pai.plano_do_epico.contrato_entre_fatias)}`)
      }
      const irmas = todasTarefas.filter((x) => x.fatia_de === tarefa.fatia_de && x.id !== tarefa.id)
      const nenhumaIrmaConcluida = !irmas.some((x) => x.estado === 'concluida')
      if (nenhumaIrmaConcluida) {
        const marcadoresEpico: string[] = []
        marcadoresEm(pai.plano_do_epico, 'plano_do_epico', marcadoresEpico)
        if (marcadoresEpico.length > 0) {
          throw new Error(
            `Plano do epico ${pai.id} contem marcador ${MARCADOR} nao preenchido em: ${marcadoresEpico.join(', ')}. Preencha o plano_do_epico antes de iniciar a primeira fatia.`,
          )
        }
      }
      const irmaDesvio = irmas.find((x) => x.plano?.composicao?.a_direcao_se_mantem === false)
      if (irmaDesvio) {
        const jaRevisado = (pai.plano_do_epico.revisoes_de_estrategia ?? []).some((r) => r.apos_fatia === irmaDesvio.id)
        if (!jaRevisado) {
          if (flags['estrategia-revisada']) {
            const motivoRevisao = (flags.motivo ?? '').trim()
            if (!motivoRevisao) {
              throw new Error(
                `--estrategia-revisada exige --motivo "<explicacao>" detalhando a nova direcao do epico apos o desvio na fatia ${irmaDesvio.id}.`,
              )
            }
            if (!pai.plano_do_epico.revisoes_de_estrategia) {
              pai.plano_do_epico.revisoes_de_estrategia = []
            }
            pai.plano_do_epico.revisoes_de_estrategia.push({
              apos_fatia: irmaDesvio.id,
              data: agora().log,
              nova_direcao: motivoRevisao,
              aprovado_por_humano: true,
            })
            const { caminho: camPai } = localizar(pai.id)
            escreverJson(camPai, pai)
            console.log(`Revisao de estrategia registrada no epico ${pai.id} apos ${irmaDesvio.id}.`)
          } else {
            throw new Error(
              `A fatia anterior ${irmaDesvio.id} indicou que a direcao do epico nao se mantem (composicao.a_direcao_se_mantem = false). E obrigatorio revisar a estrategia do epico antes de iniciar novas fatias (use: mentor task iniciar ${id} --estrategia-revisada --motivo "<nova direcao>").`,
            )
          }
        }
      }
    }
  }

  // Trabalho parado pela metade e' o desperdicio mais invisivel, porque parece progresso (guia ES-50).
  exigirVaga(id, 'iniciar')
  const statusGit = spawnSync('git', ['status', '--porcelain'], { cwd: caminhos().raiz, encoding: 'utf8' })
  if (statusGit.status === 0 && statusGit.stdout && statusGit.stdout.trim()) {
    console.warn('! Aviso: a arvore de trabalho possui alteracoes locais nao commitadas. Certifique-se de que correspondem a esta tarefa.')
  }
  if (tarefa.tipo === 'SPIKE' && laboratorioDe(carregarContexto()).caminhos === null) {
    console.warn('! Aviso: contexto.laboratorio.caminhos nao declarado. Sem ele, o finalizar nao sabe o que deste spike e produto (processos/laboratorio.md).')
  }
  tarefa.estado = 'em-execucao'
  tarefa.iniciada_em = agora().log
  // Marca o ponto de partida no historico. Sem ele a auditoria nao consegue recortar o diff da
  // tarefa e so' sobraria "o repositorio inteiro", que e' exatamente o escopo que gera o loop.
  tarefa.commit_base = cabecaDoGit()
  const validacaoManual = carregarContexto().gates['validacao_manual'] as { existe?: boolean } | undefined
  if (validacaoManual?.existe === true && tarefa.validacao === 'nao_requer') {
    tarefa.validacao = 'pendente'
  }
  const ehSpike = tarefa.tipo === 'SPIKE'
  const ehGrande = tarefa.esforco.ia === 'G' || tarefa.esforco.ia === 'XG'
  const ehSpikeDeMedicao = ehSpike && /\b(melhor|ganh|otimiz|reduz|desempenho|latenci|taxa|bench|med)/i.test(tarefa.titulo)

  // O plano nasce sem restricoes copiadas: semear todas como reconfirmadas inflava a regra M3 e exigia
  // ADR de tarefa que nao reavaliou nada (TASK-CHORE-064, absorvida pela TASK-CHORE-071). O lembrete
  // mostra as vigentes; a tarefa inclui so' as que reavalia.
  const restricoesIniciais: RestricaoReavaliada[] = []
  for (const linha of lembreteDeRestricoes(todasTarefas, caminhos())) console.log(linha)

  // Plano preenchido antes do inicio e' o que o humano aprovou no portao 1: o modelo so' semeia plano vazio.
  const planoPreenchido = (tarefa.plano?.muda?.length ?? 0) > 0 || (tarefa.plano?.criterios_aceite?.length ?? 0) > 0

  if (tarefa.plano_ref) {
    const planoRes = resolverPlano(tarefa)
    if (!planoRes.revisao_valida) {
      throw new Error(`Revisao do plano invalida para ${id}: ${planoRes.diagnosticos.join(', ')}`)
    }
    if (!tarefa.plano) {
      tarefa.plano = {
        versao: planoRes.versao,
        muda: planoRes.muda,
        criterios_aceite: planoRes.criterios_aceite,
        impacto: planoRes.impacto,
        riscos: planoRes.riscos,
        dependencias_novas: planoRes.dependencias_novas,
        proporcionalidade: planoRes.proporcionalidade,
        decisoes_aplicaveis: planoRes.decisoes_aplicaveis,
        reuso: planoRes.reuso,
        habilidades: planoRes.habilidades,
        avaliacao: planoRes.avaliacao,
      }
    } else {
      if (planoRes.versao !== undefined && tarefa.plano.versao === undefined) tarefa.plano.versao = planoRes.versao
      if (planoRes.decisoes_aplicaveis !== undefined && tarefa.plano.decisoes_aplicaveis === undefined) tarefa.plano.decisoes_aplicaveis = planoRes.decisoes_aplicaveis
      if (planoRes.reuso !== undefined && tarefa.plano.reuso === undefined) tarefa.plano.reuso = planoRes.reuso
      if (planoRes.habilidades !== undefined && tarefa.plano.habilidades === undefined) tarefa.plano.habilidades = planoRes.habilidades
      if (planoRes.avaliacao !== undefined && tarefa.plano.avaliacao === undefined) tarefa.plano.avaliacao = planoRes.avaliacao
    }
  } else if (planoPreenchido) {
    // Mantem o plano aprovado; os campos que faltarem aparecem nas travas do finalizar.
  } else if (tarefa.perfil === 'compacto') {
    tarefa.plano = {
      muda: [`${MARCADOR} caminho/arquivo.ext - o que muda nele, em uma linha`],
      criterios_aceite: [
        ehSpike
          ? { texto: `${MARCADOR} a pergunta que este spike responde`, teste: 'nao se aplica: spike' }
          : {
              texto: `${MARCADOR} como saberemos que esta pronto`,
              teste: `${MARCADOR} arquivo > nome do teste, ou "nao se aplica: <motivo>"`,
            },
      ],
      impacto: `${MARCADOR} modulos afetados ou impacto local`,
      riscos: [`${MARCADOR} risco relevante ou "baixo risco local"`],
      dependencias_novas: [],
      proporcionalidade: 'Standard compacto: correcao delimitada com causa e solucao conhecidas',
      meio_de_validacao: {
        tipo: 'testes_automatizados',
        porque_nao_automatizado: null,
        roteiro: null,
        artefato: null,
        casos: null,
      },
      composicao: tarefa.fatia_de
        ? {
            o_que_esta_fatia_entrega: `${MARCADOR} o que esta fatia entrega e como se integra ao todo`,
            a_direcao_se_mantem: true,
            porque: `${MARCADOR} por que a direcao do epico se mantem ou mudou`,
          }
        : null,
    }
  } else {
    tarefa.plano = {
      muda: [`${MARCADOR} caminho/arquivo.ext - o que muda nele, em uma linha`],
      criterios_aceite: [
        ehSpike
          ? { texto: `${MARCADOR} a pergunta que este spike responde`, teste: 'nao se aplica: spike' }
          : {
              texto: `${MARCADOR} como saberemos que esta pronto`,
              teste: `${MARCADOR} arquivo > nome do teste, ou "nao se aplica: <motivo>"`,
            },
      ],
      pedido_original: `${MARCADOR} as palavras do humano, antes de qualquer reformulacao`,
      solucao_sugerida: `${MARCADOR} a solucao que o humano sugeriu, ou null se ele so descreveu o problema`,
      alternativas_profissionais: [1, 2].map((n) => ({
        pratica: `${MARCADOR} pratica profissional consolidada ${n}, comparada a sugestao (ou [] se solucao_sugerida for null)`,
        pegaria_o_caso: `${MARCADOR} resolveria o caso concreto do pedido? por que`,
        custo: `${MARCADOR} custo de adotar`,
      })),
      ...(ehSpike
        ? {
            saida_do_laboratorio: {
              tipo: `${MARCADOR} "relatorio" (fica no laboratorio) ou "importavel" (o produto consegue ler)`,
              artefato: `${MARCADOR} o que o produto importa, ou null`,
              teste_de_contrato: `${MARCADOR} arquivo > nome do teste de contrato, ou null`,
            },
          }
        : {}),
      problema_canonico: `${MARCADOR} nome canonico na literatura (ex: TSP, CRDT), ou "sem nome canonico"`,
      discordancia: {
        o_que_faria_diferente: `${MARCADOR} o que eu faria diferente, ou "Nada a objetar"`,
        o_que_preocupa: `${MARCADOR} o que me preocupa neste plano, ou "Nada a objetar"`,
        o_que_existe_pronto_80_porcento: `${MARCADOR} ferramenta/lib consolidada que resolve 80%, ou "Nenhuma conhecida"`,
      },
      ...(ehSpikeDeMedicao
        ? {
            reguas_de_medicao: {
              piso: `${MARCADOR} baseline trivial a superar`,
              teto: `${MARCADOR} otimo calculado ou melhor ref externa`,
              padrao: `${MARCADOR} solucao consolidada da industria`,
            },
          }
        : {}),
      ...(ehGrande
        ? {
            estado_da_arte: {
              implementacoes_consolidadas: [`${MARCADOR} alternativa 1`, `${MARCADOR} alternativa 2`],
              motivo_descarte: `${MARCADOR} por que cada alternativa foi descartada`,
              o_que_resta_construir: `${MARCADOR} o que ainda precisa ser feito mesmo adotando a solucao`,
            },
            custo_de_oportunidade: {
              o_que_existe_pronto: `${MARCADOR} o que existe pronto no mercado`,
              custo_estimado: `${MARCADOR} custo em dinheiro ou licenca`,
              dependencias_ou_infra: `${MARCADOR} backend ou dependencias necessarias`,
              tempo_substituido: `${MARCADOR} semanas de desenvolvimento substituidas`,
            },
          }
        : {}),
      impacto: `${MARCADOR} modulos afetados`,
      riscos: [`${MARCADOR} o que pode dar errado, ou "nenhum identificado"`],
      dependencias_novas: [],
      proporcionalidade: `${MARCADOR} pediram X, proponho Y, e Y e do tamanho de X porque...`,
      restricoes_reavaliadas: restricoesIniciais,
      meio_de_validacao: {
        tipo: 'testes_automatizados',
        porque_nao_automatizado: null,
        roteiro: null,
        artefato: null,
        casos: null,
      },
      composicao: tarefa.fatia_de
        ? {
            o_que_esta_fatia_entrega: `${MARCADOR} o que esta fatia entrega e como se integra ao todo`,
            a_direcao_se_mantem: true,
            porque: `${MARCADOR} por que a direcao do epico se mantem ou mudou`,
          }
        : null,
    }
  }
  // Reserva antes de gravar: se parar entre os dois, a reserva sem execucao aparece no diagnostico
  // e rodar o iniciar de novo neste worktree a reaproveita.
  ocuparVaga(id, 'iniciar')
  escreverJson(caminho, tarefa)

  const narrativa = narrativaDe(caminho)
  if (tarefa.plano_ref) {
    const planoRes = resolverPlano(tarefa)
    const textoAtual = existe(narrativa) ? lerTexto(narrativa) : null
    const resInc = incorporarPlanoNaNarrativa(textoAtual, tarefa, planoRes)
    if (resInc.modificado || !existe(narrativa)) {
      escreverTexto(narrativa, resInc.conteudo)
    }
  } else if (!existe(narrativa)) {
    if (tarefa.perfil === 'compacto') {
      escreverTexto(
        narrativa,
        [
          `# ${tarefa.id} · ${tarefa.titulo}`,
          '',
          '## Resumo da correcao',
          `${MARCADOR} causa identificada e correcao aplicada`,
          '',
          '## Aprendizados ou armadilhas',
          'Nenhum identificado alem do caso tratado.',
          '',
          '## Roteiro Sugerido de Validacao Manual (Usuario)',
          'Sugestoes praticas de passos no app e pontos de atencao para teste visual/funcional quando aplicavel (orientativo/sem bloqueio em prototipo).',
          '',
          '## Desfecho e Validacao Real',
          `${MARCADOR} resultado da validacao manual e comportamento real observado no app, armadilhas tecnicas/ambiente e conclusao dos gates`,
        ].join('\n'),
      )
    } else {
      const secoes = ehSpike
        ? [
            '## A resposta',
            `${MARCADOR} o que a exploracao descobriu`,
            '',
            '## O que foi descartado',
            `${MARCADOR} spike e descartavel: o que sai daqui, e o que sobrevive e por que`,
            '',
            '## A tarefa que isto destrava',
            `${MARCADOR} o ID, ou "nenhuma: a resposta foi nao"`,
            '',
            '## Desfecho e Validacao Real',
            `${MARCADOR} resultado da exploracao/validacao, armadilhas tecnicas/ambiente e conclusao`,
          ]
        : [
            '## Decisoes tomadas',
            `${MARCADOR} o que foi decidido durante a execucao, e por que`,
            '',
            '## O que nao foi feito, e por que',
            `${MARCADOR} escopo recusado, adiado, ou impossivel agora`,
            '',
            '## Testes de descoberta',
            `${MARCADOR} bordas que so apareceram ao implementar e viraram teste. "Nenhuma" e' resposta`,
            '',
            '## Aprendizados',
            `${MARCADOR} o que a proxima tarefa deveria saber. "Nada" e resposta legitima`,
            '',
            '## Roteiro Sugerido de Validacao Manual (Usuario)',
            `${MARCADOR} o que ja esta pronto para testar e sugestoes de passos praticos para o operador verificar no app (orientativo/sem bloqueio em prototipo)`,
            '',
            '## Desfecho e Validacao Real',
            `${MARCADOR} resultado da validacao manual e comportamento real observado no app, armadilhas de ambiente/concorrencia/UX e conclusao dos gates`,
          ]
      escreverTexto(narrativa, [`# ${tarefa.id} · ${tarefa.titulo}`, '', ...secoes].join('\n'))
    }
  }
  regenerarTudo()
  console.log(`${id} em execucao. Preencha o plano e apresente ao humano antes de executar (nucleo, portao 1).`)
}

// ---------------------------------------------------------------- pausar

export function pausar(id: string, flags: Flags = {}): void {
  const { caminho, tarefa } = localizar(id)
  if (tarefa.estado !== 'em-execucao') {
    throw new Error(`${id} esta em "${tarefa.estado}", nao em "em-execucao". So e possivel pausar tarefa em execucao.`)
  }
  const motivo = flags.motivo?.trim()
  if (!motivo) {
    throw new Error(`Falta --motivo. Informe por que a tarefa esta sendo pausada (ex: mentor task pausar ${id} --motivo "aguardando ajuste de UI e correcao de bug").`)
  }
  const identidadePausa = identidadeDoWorktree(caminhos().raiz)
  if (identidadePausa && opcoesDaVaga('iniciar').porWorktree) {
    const { ctx, panorama } = panoramaDoRepositorio()
    const bloqueios = bloqueiosParaPausar(panorama, id, identidadePausa.caminho, limitesDeAbertas(ctx), epicoDa(id))
    if (bloqueios.length) {
      for (const linha of textoDoPanorama(panorama)) console.log(linha)
      throw new Error(`Nao da para pausar ${id}:\n  - ${bloqueios.join('\n  - ')}`)
    }
  }

  const c = caminhos()
  // Inspeciona se o Git possui arquivos modificados ou untracked
  const rStatus = spawnSync('git', ['status', '--porcelain'], { cwd: c.raiz, encoding: 'utf8' })
  const temAlteracoes = rStatus.status === 0 && Boolean(rStatus.stdout?.trim())

  if (temAlteracoes) {
    if (flags.commit !== undefined) {
      // Auto-commit das alterações em WIP
      const msg = `wip(${id}): pausada - ${motivo}`
      const add = spawnSync('git', ['add', '-A'], { cwd: c.raiz, encoding: 'utf8' })
      if (add.status !== 0) throw new Error(`Falha ao adicionar arquivos no Git: ${add.stderr}`)
      const com = spawnSync('git', ['commit', '-m', msg], { cwd: c.raiz, encoding: 'utf8' })
      if (com.status !== 0) throw new Error(`Falha ao commitar no Git: ${com.stderr}`)
      console.log(`Commit de pausa realizado: ${msg}`)
    } else {
      throw new Error(
        `Existem alteracoes nao commitadas no Git. Para pausar sem contaminar a proxima tarefa, commite as alteracoes atuais (ex: git commit -m "wip(${id}): pausada - ${motivo}") ou passe a flag --commit para commitar automaticamente.`,
      )
    }
  }

  const commitPausa = cabecaDoGit()
  const agoraPausa = agora().log
  const bloqueadaPor = (flags['bloqueada-por'] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  if (!tarefa.pausas) tarefa.pausas = []
  tarefa.pausas.push({
    pausada_em: agoraPausa,
    retomada_em: null,
    motivo,
    bloqueada_por: bloqueadaPor,
    commit_pausa: commitPausa,
    commit_retomada: null,
  })

  tarefa.estado = 'pausada'
  tarefa.pausada_em = agoraPausa
  tarefa.pausa_motivo = motivo
  tarefa.bloqueada_por = bloqueadaPor

  escreverJson(caminho, tarefa)
  liberarVaga(id)
  regenerarTudo()
  console.log(
    `Tarefa ${id} pausada com sucesso.${bloqueadaPor.length ? ` Bloqueada por: ${bloqueadaPor.join(', ')}.` : ''} Slot de execucao liberado.`,
  )
  // Pausa so' no disco se perde com o disco. O push continua sendo ato do humano (portao 3).
  console.log(`Para guardar fora do disco (envio para wip/ nao passa por gates nem checagem de ID): git push -u origin HEAD:wip/${id.toLowerCase()}`)
}

// ---------------------------------------------------------------- retomar

/** O ramo principal (remoto, pelo ultimo fetch, ou local) com commits que o ramo atual nao tem. */
function principalAFrente(): { ref: string; commits: number } | null {
  const c = caminhos()
  const git = (args: string[]) => spawnSync('git', args, { cwd: c.raiz, encoding: 'utf8' })
  const principal = (carregarContexto()['versionamento'] as { ramo_principal?: string | null } | undefined)?.ramo_principal ?? 'main'
  if ((git(['branch', '--show-current']).stdout ?? '').trim() === principal) return null
  for (const ref of [`origin/${principal}`, principal]) {
    if (git(['rev-parse', '--verify', '--quiet', ref]).status !== 0) continue
    const contagem = Number((git(['rev-list', '--count', `HEAD..${ref}`]).stdout ?? '').trim())
    if (contagem > 0) return { ref, commits: contagem }
  }
  return null
}

export function retomar(id: string, flags: Flags = {}): void {
  const { caminho, tarefa } = localizar(id)
  if (tarefa.estado !== 'pausada') {
    throw new Error(`${id} esta em "${tarefa.estado}", nao em "pausada".`)
  }

  exigirVaga(id, 'retomar')

  // Se houver tarefas declaradas em bloqueada_por, verifica se já foram concluídas ou canceladas
  if (tarefa.bloqueada_por && tarefa.bloqueada_por.length > 0) {
    const todas = carregarTarefas()
    const pendentes = tarefa.bloqueada_por.filter((bid) => {
      const b = todas.find((t) => t.id === bid)
      return !b || (b.estado !== 'concluida' && b.estado !== 'cancelada')
    })
    if (pendentes.length > 0 && !flags.forcar) {
      throw new Error(
        `Tarefa(s) bloqueadora(s) ainda nao concluida(s): ${pendentes.join(', ')}. Conclua-as antes de retomar ${id} (ou use --forcar).`,
      )
    }
  }

  // O retomar grava o commit de volta, e o `finalizar` mede o escopo a partir dele. Merge do ramo
  // principal DEPOIS daqui faz tudo o que veio dele parecer mudanca da tarefa, e a trava de escopo
  // recusa por arquivos que a tarefa nunca tocou. Por isso o merge vem antes. Rebase, nunca: troca o
  // `commit_pausa` gravado e exige push forcado do ramo WIP.
  if (!flags['sem-merge']) {
    const atraso = principalAFrente()
    if (atraso) {
      throw new Error(
        `${atraso.ref} tem ${atraso.commits} commit(s) que este ramo nao tem. Faca o merge antes de retomar: git merge ${atraso.ref}\n` +
        'O retomar grava o commit de volta, e o finalizar mede o escopo a partir dele: merge depois faz o que veio do ramo principal parecer mudanca da tarefa. ' +
        'Merge, nunca rebase: o rebase troca o commit_pausa gravado. Para retomar sem trazer o ramo principal: --sem-merge',
      )
    }
  }

  const agoraRetomada = agora().log
  const commitRetomada = cabecaDoGit()

  if (tarefa.pausas && tarefa.pausas.length > 0) {
    const ultima = tarefa.pausas[tarefa.pausas.length - 1]
    if (ultima) {
      ultima.retomada_em = agoraRetomada
      ultima.commit_retomada = commitRetomada
    }
  }

  tarefa.estado = 'em-execucao'
  ocuparVaga(id, 'retomar')
  escreverJson(caminho, tarefa)
  regenerarTudo()
  console.log(`Tarefa ${id} retomada em execucao.`)
}

// ---------------------------------------------------------------- gate

function recortar(saida: string, limite = 4000): string {
  if (saida.length <= limite) return saida
  const meio = Math.floor(limite / 2)
  return `${saida.slice(0, meio)}\n[...recortado...]\n${saida.slice(-meio)}`
}

export function registrarGate(id: string, gate: string, flags: Flags): void {
  const { caminho, tarefa } = localizar(id)
  const ctx = carregarContexto()
  const rotuloPedido = flags.rotulo as Rotulo | undefined

  if (rotuloPedido) {
    if (!ROTULOS.includes(rotuloPedido)) throw new Error(`Rotulo fora do vocabulario: "${rotuloPedido}".`)
    if (ROTULOS_DE_EXECUCAO.includes(rotuloPedido)) {
      throw new Error(`"${rotuloPedido}" so nasce de comando executado. Rode sem --rotulo. Declaracao escrita a mao nao vale como evidencia.`)
    }
    if (ROTULOS_QUE_EXIGEM_MOTIVO.includes(rotuloPedido) && !flags.motivo) {
      throw new Error(`"${rotuloPedido}" exige --motivo: por que o fechamento se sustenta sem ele.`)
    }
    tarefa.gates[gate] = {
      rotulo: rotuloPedido, vermelho_em: tarefa.gates[gate]?.vermelho_em ?? null,
      comando: null, codigo_saida: null, saida: null,
      executado_em: agora().log, evidencia_url: flags.url ?? null,
      motivo: flags.motivo ?? null, ressalva: null,
    }
    escreverJson(caminho, tarefa)
    console.log(`${id} · ${gate}: ${rotuloPedido}`)
    return
  }

  if (flags['vermelho-dispensado']) {
    if (gate !== 'testes') {
      throw new Error('Dispensa de vermelho so e valida para o gate "testes".')
    }
    if (!flags.motivo || !flags.motivo.trim()) {
      throw new Error(
        '--vermelho-dispensado exige --motivo com a evidencia de teste por mutacao (ex: provar que alteracao intencional no codigo faz o teste falhar).',
      )
    }
    const gateExistente = tarefa.gates[gate]
    if (gateExistente && (gateExistente.rotulo === 'APROVADO' || gateExistente.rotulo === 'APROVADO com ressalva')) {
      if (!flags.arquivo && Boolean(flags['executar']) !== true) {
        gateExistente.vermelho_dispensado = {
          dispensado_em: agora().log,
          motivo: flags.motivo.trim(),
        }
        escreverJson(caminho, tarefa)
        console.log(`${id} · ${gate}: vermelho dispensado com justificativa de mutacao.`)
        return
      }
    }
  }

  const caminhoArquivo = flags.arquivo
  let comandoExecutado: string | null = null
  let codigoSaida: number | null = null
  let saidaBruta = ''

  if (caminhoArquivo) {
    if (!existe(caminhoArquivo)) {
      throw new Error(`Arquivo de evidencia nao encontrado: "${caminhoArquivo}".`)
    }
    saidaBruta = lerTexto(caminhoArquivo)
    comandoExecutado = ctx.gates[gate]?.comando ?? `arquivo:${caminhoArquivo}`
    codigoSaida = flags['codigo-saida'] !== undefined ? Number(flags['codigo-saida']) : 0
    if (isNaN(codigoSaida)) throw new Error(`--codigo-saida invalido: "${flags['codigo-saida']}". Deve ser numero.`)
  } else {
    const comando = ctx.gates[gate]?.comando
    if (!comando) {
      throw new Error(`O projeto nao declarou comando para o gate "${gate}" em docs-mentor/contexto.json. Declarar e a primeira coisa a resolver, nunca inventar um comando.`)
    }
    const timeoutMs = Number(process.env.MENTOR_GATE_TIMEOUT_MS) || 300_000
    const r = spawnSync(comando, { shell: true, encoding: 'utf8', cwd: caminhos().raiz, timeout: timeoutMs })
    if (r.error && (r.error as { code?: string }).code === 'ETIMEDOUT') {
      throw new Error(`Comando do gate "${gate}" excedeu o timeout de ${Math.round(timeoutMs / 1000)}s: ${comando}`)
    }
    comandoExecutado = comando
    codigoSaida = r.status
    saidaBruta = `${r.stdout ?? ''}${r.stderr ?? ''}`
  }

  const saida = recortar(saidaBruta.trim())

  // Registrar o vermelho antes de implementar. Se sair verde aqui, o teste passa sem o codigo:
  // ele nao testa o que promete, e isso e' pior que nao existir.
  if (flags['esperando-vermelho']) {
    if (codigoSaida === 0) {
      throw new Error(
        `Esperava vermelho e saiu verde. O teste passa sem o codigo, entao nao testa o que promete. Comando: ${comandoExecutado}`,
      )
    }
    const anterior = tarefa.gates[gate]
    tarefa.gates[gate] = {
      rotulo: 'FALHOU', vermelho_em: agora().log, comando: comandoExecutado, codigo_saida: codigoSaida, saida,
      executado_em: agora().log, ...rastroDaExecucao(),
      evidencia_url: anterior?.evidencia_url ?? null,
      motivo: null, ressalva: null,
    }
    escreverJson(caminho, tarefa)
    console.log(`${id} · ${gate}: vermelho registrado (saida ${codigoSaida}). Agora implemente ate o verde.`)
    return
  }

  if (flags['vermelho-dispensado'] && codigoSaida !== 0) {
    throw new Error(
      `Comando do gate falhou (saida ${codigoSaida}). A dispensa de vermelho exige que o teste passe verde (APROVADO). Se o teste falhou, voce tem um vermelho real — use --esperando-vermelho.`,
    )
  }

  let rotulo: Rotulo = codigoSaida === 0 ? 'APROVADO' : 'FALHOU'
  let motivo: string | null = null
  if (codigoSaida === 0 && (!saida || !saida.trim())) {
    rotulo = 'INVÁLIDO como gate'
    motivo = 'Saída vazia: o comando não produziu evidência verificável'
  }
  const anterior = tarefa.gates[gate]
  const disp = flags['vermelho-dispensado']
    ? { dispensado_em: agora().log, motivo: (flags.motivo ?? '').trim() }
    : (anterior?.vermelho_dispensado ?? null)

  tarefa.gates[gate] = {
    rotulo, vermelho_em: anterior?.vermelho_em ?? null,
    comando: comandoExecutado, codigo_saida: codigoSaida, saida: saida || null,
    executado_em: agora().log, ...rastroDaExecucao(),
    evidencia_url: flags.url ?? null,
    motivo, ressalva: flags.ressalva ?? null,
    vermelho_dispensado: disp,
  }
  if (flags.ressalva && rotulo === 'APROVADO') tarefa.gates[gate]!.rotulo = 'APROVADO com ressalva'
  escreverJson(caminho, tarefa)
  console.log(`${id} · ${gate}: ${tarefa.gates[gate]!.rotulo} (saida ${codigoSaida})`)
}

// ---------------------------------------------------------------- finalizar

/** Tarefa sensivel (`sensivel.ts`) so' dispensa validacao com motivo que se sustente sozinho. */
function exigirMotivoDeDispensa(tarefa: Tarefa, motivo: string): void {
  const categorias = categoriasSensiveis(tarefa)
  if (categorias.length && motivo.length < MOTIVO_MINIMO_DE_DISPENSA) {
    throw new Error(
      `Dispensar validacao em tarefa sensivel (${categorias.join(', ')}) exige --motivo detalhado (minimo ${MOTIVO_MINIMO_DE_DISPENSA} caracteres) justificando a dispensa.`,
    )
  }
}

function marcadoresEm(valor: unknown, onde: string, achados: string[]): void {
  if (typeof valor === 'string') { if (valor.includes(MARCADOR)) achados.push(onde); return }
  if (Array.isArray(valor)) { valor.forEach((v, i) => marcadoresEm(v, `${onde}[${i}]`, achados)); return }
  if (valor && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor as Record<string, unknown>)) marcadoresEm(v, `${onde}.${k}`, achados)
  }
}

const DESFECHO = /(?:^|\n)#{1,3}\s*(?:\d+\.\s*)?Desfecho[^\n]*(?:\n([\s\S]*?))?(?=\n##?\s|$)/i

function problemasDoDesfecho(conteudoNarrativa: string): string[] {
  const matchDesfecho = DESFECHO.exec(conteudoNarrativa)
  if (!matchDesfecho) {
    return [
      "A narrativa da tarefa ainda nao contem a secao '## Desfecho'. Conforme o processo de Fechamento, registre a secao antes de finalizar descrevendo: (1) resultado da validacao manual e comportamento real observado no app; (2) armadilhas tecnicas, peculiaridades de ambiente ou aprendizados da sessao (concorrencia, persistencia, cache, UX); (3) status final dos gates e conclusao.",
    ]
  }
  if (!matchDesfecho[1]?.trim()) return ["A secao '## Desfecho' da narrativa esta vazia. Registre o comportamento observado, armadilhas tecnicas e conclusao."]
  return []
}

function problemasDosAchados(tarefa: Tarefa): string[] {
  const problemas: string[] = []
  tarefa.achados.forEach((a, i) => {
    if (!DESTINOS_DE_ACHADO.includes(a.destino)) {
      problemas.push(`achado[${i}] com destino invalido "${a.destino}". Aceitos: ${DESTINOS_DE_ACHADO.join(' | ')}`)
    }
    if (!a.ref || !a.ref.trim()) {
      problemas.push(`achado[${i}] sem "ref": o ID criado, ou o motivo do descarte`)
    }
  })
  return problemas
}

function problemasDaComposicao(tarefa: Tarefa): string[] {
  if (!tarefa.fatia_de) return []
  const comp = tarefa.plano.composicao
  if (!comp) return [`tarefa e' fatia do epico ${tarefa.fatia_de} mas plano nao contem secao "composicao"`]
  const problemas: string[] = []
  if (typeof comp.a_direcao_se_mantem !== 'boolean') {
    problemas.push('plano.composicao.a_direcao_se_mantem deve ser booleano (true ou false)')
  }
  if (!comp.o_que_esta_fatia_entrega || !comp.o_que_esta_fatia_entrega.trim() || comp.o_que_esta_fatia_entrega.includes(MARCADOR)) {
    problemas.push('plano.composicao.o_que_esta_fatia_entrega deve ser preenchido sem marcador')
  }
  if (!comp.porque || !comp.porque.trim() || comp.porque.includes(MARCADOR)) {
    problemas.push('plano.composicao.porque deve ser preenchido sem marcador')
  }
  return problemas
}

/** Move para concluidas, promove a narrativa e grava o vinculo com requisitos. Comum a tarefa e coordenadora. */
function concluir(tarefa: Tarefa, caminho: string, narrativa: string): void {
  const c = caminhos()
  tarefa.estado = 'concluida'
  tarefa.concluida_em = agora().log

  if (existe(narrativa)) {
    const textoNarrativa = lerTexto(narrativa)
    const extMemoria = extrairMemoriaOperacional(textoNarrativa)
    if (extMemoria.memoria) {
      tarefa.memoria_operacional = extMemoria.memoria
    }
  }

  const base = `${agora().nome}--${tarefa.id}`
  tarefa.narrativa = `${base}--estudo-humano.md`
  escreverJson(`${c.concluidas}/${base}.json`, tarefa)
  renameSync(narrativa, `${c.concluidas}/${base}--estudo-humano.md`)
  rmSync(caminho)
  liberarVaga(tarefa.id)

  // O vinculo requisito <-> tarefa e gravado aqui, nunca pela IA.
  if (tarefa.requisitos.length) {
    const reqs = carregarRequisitos()
    for (const r of reqs as Requisito[]) {
      if (!tarefa.requisitos.includes(r.id)) continue
      if (!r.tarefas.includes(tarefa.id)) r.tarefas.push(tarefa.id)
      if (tarefa.tipo === 'RF' || tarefa.tipo === 'RN' || tarefa.tipo === 'RNF') {
        r.status = 'implementado'
        r.implementado_em = tarefa.concluida_em
      }
    }
    escreverJson(c.requisitos, reqs)
  }
}

/**
 * Coordenadora e' o pai fatiado: tem plano_do_epico e ao menos uma fatia direta. Nao se executa,
 * entao nao tem estado em execucao, gates, commit_base nem diff proprios: a evidencia vive nas fatias.
 * Sem as duas condicoes, a tarefa segue o fechamento normal e nao ganha dispensa por engano.
 */
export function fatiasDiretas(tarefa: Tarefa, todas: Tarefa[]): Tarefa[] | null {
  if (!tarefa.plano_do_epico) return null
  const fatias = todas.filter((t) => t.fatia_de === tarefa.id)
  return fatias.length ? fatias : null
}

interface Integracao {
  readonly arvore: string
  readonly ramo: string
  readonly ramoPrincipal: string
  readonly push: boolean
}

/**
 * Num worktree de tarefa (`versionamento.worktree_por_tarefa`), fechar integra (TASK-CHORE-069): o
 * finalizar leva a tarefa a main, envia e limpa. Fora disso (projeto sem worktree por tarefa ou na
 * propria pasta principal) devolve null e o fechamento segue como antes.
 */
function integracaoDaTarefa(raiz: string, ctx: Contexto): Integracao | null {
  const v = (ctx['versionamento'] ?? {}) as { worktree_por_tarefa?: boolean; ramo_principal?: string; fechar_inclui_push?: boolean }
  if (v.worktree_por_tarefa !== true) return null
  const identidade = identidadeDoWorktree(raiz)
  if (!identidade || identidade.integracao) return null
  const ramoPrincipal = v.ramo_principal ?? 'main'
  const arvore = arvoreDeIntegracao(raiz, ramoPrincipal)
  if (!arvore) throw new Error(`Nenhuma pasta do repositório está em ${ramoPrincipal}: sem a pasta principal, a tarefa não tem onde ser integrada.`)
  const ramo = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: raiz, encoding: 'utf8' }).stdout.trim()
  return { arvore, ramo, ramoPrincipal, push: v.fechar_inclui_push === true }
}

const gitNaPasta = (cwd: string, ...args: string[]) => spawnSync('git', args, { cwd, encoding: 'utf8' })

/** Commita tudo o que estiver pendente no worktree da tarefa (o worktree e' so' dela). */
function commitarPendente(raiz: string, mensagem: string): boolean {
  if (!gitNaPasta(raiz, 'status', '--porcelain').stdout.trim()) return false
  gitNaPasta(raiz, 'add', '-A')
  const r = gitNaPasta(raiz, 'commit', '-q', '-m', mensagem)
  if (r.status !== 0) throw new Error(`commit falhou: ${(r.stderr || r.stdout).trim()}`)
  return true
}

/** Passos 4 e 5 do fechamento: levar a main, enviar, encerrar processos e apagar worktree e ramo. */
function integrarELimpar(id: string, raiz: string, integ: Integracao): void {
  const { hash, enviado } = integrarEEnviar(raiz, integ.arvore, integ.ramo, integ.ramoPrincipal, { push: integ.push, resolverGerados: () => { resolverGerados(raiz) } })
  if (!enviado) {
    console.log(`${id} concluida e integrada em ${integ.ramoPrincipal} (${hash}), sem envio: ${integ.push ? 'o repositório não tem remoto' : 'versionamento.fechar_inclui_push não está ligado'}. Worktree e ramo ficam até o envio.`)
    return
  }
  const encerrados = encerrarProcessosDaPasta(raiz)
  removerWorktreeIntegrado(integ.arvore, raiz, integ.ramo, integ.ramoPrincipal, true)
  console.log(
    `${id} concluida, integrada em ${integ.ramoPrincipal} e enviada (${hash}); worktree e ramo ${integ.ramo} apagados` +
      (encerrados.length ? `; processo(s) encerrado(s) na pasta: ${encerrados.join(', ')}.` : '.'),
  )
}

function falharIntegracao(id: string, e: unknown): void {
  const motivo = e instanceof Error ? e.message : String(e)
  registrarRecusa('task finalizar', id, [motivo])
  console.error(`Nao da para fechar ${id}: ${motivo}`)
  process.exitCode = 1
}

function finalizarCoordenadora(
  id: string,
  caminho: string,
  tarefa: Tarefa,
  fatias: Tarefa[],
  integracaoNaPrincipal: { mensagem: string; push: boolean; ramoPrincipal: string } | null = null,
): void {
  const impedimentos: string[] = []
  if (tarefa.estado === 'concluida' || tarefa.estado === 'cancelada') impedimentos.push(`estado e "${tarefa.estado}"`)

  const vivas = fatias.filter((f) => f.estado !== 'concluida' && f.estado !== 'cancelada')
  for (const f of vivas) impedimentos.push(`fatia ${f.id} ainda esta "${f.estado}": o epico so fecha com todas as fatias diretas encerradas`)

  impedimentos.push(...problemasDaComposicao(tarefa))
  impedimentos.push(...problemasDosAchados(tarefa))

  const narrativa = narrativaDe(caminho)
  if (!existe(narrativa)) {
    impedimentos.push('narrativa ausente: a coordenadora registra no Desfecho como as fatias compuseram o epico')
  } else {
    const conteudo = lerTexto(narrativa)
    const problemasDesfecho = problemasDoDesfecho(conteudo)
    impedimentos.push(...problemasDesfecho)
    if (!problemasDesfecho.length) {
      const desfecho = DESFECHO.exec(conteudo)?.[1] ?? ''
      for (const f of fatias.filter((x) => x.estado === 'cancelada')) {
        if (!desfecho.includes(f.id)) {
          const como = f.absorvida_por ? `absorvida por ${f.absorvida_por}` : 'cancelada'
          impedimentos.push(`fatia ${f.id} foi ${como}: cite ${f.id} no Desfecho explicando como o escopo dela foi resolvido`)
        }
      }
    }
  }

  if (impedimentos.length) {
    registrarRecusa('task finalizar', id, impedimentos)
    console.error(`Nao da para fechar a coordenadora ${id}:`)
    for (const i of impedimentos) console.error(`  - ${i}`)
    process.exitCode = 1
    return
  }

  concluir(tarefa, caminho, narrativa)
  regenerarTudo()
  const resumo = fatias.map((f) => `${f.id} (${f.estado === 'cancelada' ? (f.absorvida_por ? 'absorvida' : 'cancelada') : 'concluida'})`).join(', ')
  console.log(`${id} concluida como coordenadora de ${fatias.length} fatia(s): ${resumo}.`)
  if (integracaoNaPrincipal) {
    // A coordenadora nao tem ramo: fecha na pasta principal, so' com os registros do mentor (TASK-CHORE-069).
    const c = caminhos()
    gitNaPasta(c.raiz, 'add', '-A', '--', relative(c.raiz, c.docs))
    const commit = gitNaPasta(c.raiz, 'commit', '-q', '-m', integracaoNaPrincipal.mensagem)
    if (commit.status !== 0) { falharIntegracao(id, new Error(`commit falhou: ${(commit.stderr || commit.stdout).trim()}`)); return }
    if (integracaoNaPrincipal.push && temRemoto(c.raiz)) {
      const envio = gitNaPasta(c.raiz, 'push', '-q', 'origin', integracaoNaPrincipal.ramoPrincipal)
      if (envio.status !== 0) { falharIntegracao(id, new Error(`push recusado: ${envio.stderr.trim()}. Integre a origin e envie.`)); return }
      console.log(`${id} commitada e enviada em ${integracaoNaPrincipal.ramoPrincipal}.`)
    }
  }
}

export function finalizar(id: string, flags: Flags = {}): void {
  const c = caminhos()
  const { caminho, tarefa } = localizar(id)
  const fatias = fatiasDiretas(tarefa, carregarTarefas())
  const ctx = carregarContexto()
  if (fatias) {
    const v = (ctx['versionamento'] ?? {}) as { worktree_por_tarefa?: boolean; ramo_principal?: string; fechar_inclui_push?: boolean }
    const naPrincipal = v.worktree_por_tarefa === true && identidadeDoWorktree(c.raiz)?.integracao === true
    if (naPrincipal) {
      try {
        conferirArvoreDeIntegracao(c.raiz, v.ramo_principal ?? 'main')
        const mensagem = conferirMensagemDeCommit(id, flags['commit'])
        finalizarCoordenadora(id, caminho, tarefa, fatias, { mensagem, push: v.fechar_inclui_push === true, ramoPrincipal: v.ramo_principal ?? 'main' })
      } catch (e) {
        falharIntegracao(id, e)
      }
      return
    }
    finalizarCoordenadora(id, caminho, tarefa, fatias)
    return
  }

  let integ: Integracao | null = null
  try {
    integ = integracaoDaTarefa(c.raiz, ctx)
    if (integ) {
      // Concluida e ainda fora da main: retoma a integracao de onde parou.
      if (tarefa.estado === 'concluida') {
        if (gitNaPasta(c.raiz, 'status', '--porcelain').stdout.trim()) commitarPendente(c.raiz, conferirMensagemDeCommit(id, flags['commit']))
        integrarELimpar(id, c.raiz, integ)
        return
      }
      conferirMensagemDeCommit(id, flags['commit'])
      conferirArvoreDeIntegracao(integ.arvore, integ.ramoPrincipal)
      // A main tem commits que o ramo nao tem? O pendente vira commit antes, para o merge nao recusar.
      if (temRemoto(c.raiz)) gitNaPasta(c.raiz, 'fetch', '-q', 'origin')
      if (principalAFrente()) {
        commitarPendente(c.raiz, `wip(${id}): estado antes de trazer ${integ.ramoPrincipal}`)
        trazerPrincipal(c.raiz, integ.ramoPrincipal, () => { resolverGerados(c.raiz) })
      }
    }
  } catch (e) {
    falharIntegracao(id, e)
    return
  }
  const impedimentos: string[] = []
  // Depois de trazer a main, a tarefa se mede desde o merge-base: o diff desde o commit_base traz o
  // codigo das tarefas que vieram no merge (TASK-BG-095).
  const ramoDaIntegracao = (ctx['versionamento'] as { ramo_principal?: string } | undefined)?.ramo_principal ?? 'main'
  const baseDaTarefa = tarefa.commit_base ? baseDoEscopoDaTarefa(c.raiz, tarefa.commit_base, ramoDaIntegracao) : null
  let melhoriaDoMentor = false
  if (baseDaTarefa) {
    // Artefato local declarado fica fora do commit; tambem nao tira a mudanca do escopo do Mentor.
    // Se o caminho for invalido, o artefatosLocaisForaDaTarefa barra adiante.
    const locais = new Set((flags['artefatos-locais'] ?? '').split(';').map((f) => f.trim().replace(/\\/g, '/')).filter(Boolean))
    try {
      melhoriaDoMentor = escopoExclusivoDoMentor(nomesAlteradosLocais(c.raiz, baseDaTarefa).filter((f) => !locais.has(f)))
    } catch { /* sem dispensa se o Git falhar */ }
  }
  if (melhoriaDoMentor) {
    tarefa.revisao_incremental_requerida = false
    if (tarefa.validacao === 'pendente') {
      tarefa.validacao = 'nao_requer'
      tarefa.validacao_motivo = 'Melhoria exclusiva do Mentor; validação pelo uso natural.'
    }
  }
  const politica = politicaDaTarefa(ctx, tarefa, baseDaTarefa ? nomesAlteradosLocais(c.raiz, baseDaTarefa) : [])

  // Revisao de task (TASK-CHORE-051): Standard e Strict que tocam codigo do produto. Ausente ou
  // vencida avisa, e barra so' no perfil estrito; bloqueante a corrigir com o codigo igual barra sempre.
  if (!melhoriaDoMentor && tarefa.cerimonia !== 'Light' && tarefa.commit_base) {
    const { impedimentos: daRevisao, avisos } = faltasDaRevisao(id, estadoDaRevisao(c.raiz, tarefa, ramoDaIntegracao), politica.perfil)
    impedimentos.push(...daRevisao)
    for (const a of avisos) console.warn(`! Aviso: ${a}`)
  }

  if (tarefa.estado !== 'em-execucao') impedimentos.push(`estado e "${tarefa.estado}", nao "em-execucao"`)

  const ehSpike = tarefa.tipo === 'SPIKE'
  const planoResolvido = resolverPlano(tarefa)
  const temCriterioDeMedicao = planoResolvido.criterios_aceite.some((c) =>
    /\b(melhor|ganh|otimiz|reduz|desempenho|latenci|taxa|bench|med)/i.test(c.texto || ''),
  )

  if (tarefa.plano_ref) {
    if (!planoResolvido.revisao_valida) {
      impedimentos.push(`plano referenciado com revisao divergente: ${planoResolvido.diagnosticos.join(', ')}`)
    }
  } else {
    const planoParaVerificar = { ...tarefa.plano }
    if (ehSpike && !temCriterioDeMedicao) {
      delete (planoParaVerificar as Record<string, unknown>).reguas_de_medicao
    }

    const marcadores: string[] = []
    marcadoresEm(planoParaVerificar, 'plano', marcadores)
    if (marcadores.length) impedimentos.push(`marcador ${MARCADOR} nao preenchido em ${marcadores.join(', ')}`)
  }

  // Validação manual: atalho direto na finalização
  if (flags['validado-por-humano']) {
    const ev = flags['validado-por-humano'].trim()
    if (!ev || ev.length < 30) {
      throw new Error('--validado-por-humano exige evidencia conferivel detalhada (minimo 30 caracteres com passos testados e resultado observado).')
    }
    tarefa.validacao = 'aprovado'
    tarefa.validado_em = agora().log
    tarefa.validacao_motivo = ev
    tarefa.gates['validacao_manual'] = {
      rotulo: 'APROVADO', comando: null, codigo_saida: null,
      saida: ev, executado_em: tarefa.validado_em,
      ...rastroDaExecucao(),
      evidencia_url: null, motivo: null, ressalva: null, vermelho_em: null,
    }
  } else if (flags['validacao-dispensada']) {
    const mot = (flags.motivo ?? 'dispensada na finalizacao').trim()
    exigirMotivoDeDispensa(tarefa, mot)
    tarefa.validacao = 'dispensado'
    tarefa.validado_em = agora().log
    tarefa.validacao_motivo = mot
    tarefa.gates['validacao_manual'] = {
      rotulo: 'não se aplica', comando: null, codigo_saida: null,
      saida: null, executado_em: tarefa.validado_em,
      ...rastroDaExecucao(),
      evidencia_url: null, motivo: mot, ressalva: null, vermelho_em: null,
    }
  }

  // Se o projeto declara validação manual ativa, tarefa que não requer vira pendente
  const validacaoManual = ctx.gates['validacao_manual'] as { existe?: boolean } | undefined
  if (!melhoriaDoMentor && politica.validacao_manual === 'bloqueia' && validacaoManual?.existe === true && tarefa.validacao === 'nao_requer') {
    tarefa.validacao = 'pendente'
  }
  if (!melhoriaDoMentor && politica.validacao_manual !== 'bloqueia' && tarefa.validacao === 'pendente') {
    tarefa.validacao = 'nao_requer'
    tarefa.validacao_motivo = `Perfil ${politica.perfil}: validação manual aconselhada, sem bloqueio para esta mudança.`
  }

  // Trava de validação manual
  if (tarefa.validacao === 'pendente' && !melhoriaDoMentor && politica.validacao_manual === 'bloqueia') {
    impedimentos.push(
      `validacao manual pendente. A conclusao exige aprovacao humana. Execute o teste manual com o usuario e registre: mentor task validar ${id} --aprovado --evidencia "..." (ou use: mentor task finalizar ${id} --validado-por-humano "...")`,
    )
  }

  const gManual = tarefa.gates['validacao_manual']
  if (!melhoriaDoMentor && politica.validacao_manual === 'bloqueia' && gManual && (gManual.rotulo === 'NÃO EXECUTADO' || gManual.rotulo === 'BLOQUEADO') && !gManual.motivo) {
    impedimentos.push('gate "validacao_manual" pendente sem aprovacao humana ou motivo de dispensa')
  }

  // Meio de validacao alternativo (quando testes automatizados nao alcancam o comportamento)
  if (tarefa.plano.meio_de_validacao && tarefa.plano.meio_de_validacao.tipo !== 'testes_automatizados') {
    const mv = tarefa.plano.meio_de_validacao
    if (!mv.porque_nao_automatizado || !mv.porque_nao_automatizado.trim() || mv.porque_nao_automatizado.includes(MARCADOR)) {
      impedimentos.push('meio_de_validacao nao automatizado exige "porque_nao_automatizado" preenchido sem marcador')
    }
    if (mv.artefato) {
      const camArtefato = isAbsolute(mv.artefato) ? mv.artefato : resolve(c.raiz, mv.artefato)
      if (!existe(camArtefato)) {
        impedimentos.push(`meio_de_validacao: artefato declarado nao encontrado no disco: ${mv.artefato}`)
      }
    }
    impedimentos.push(...problemasDoCatalogoDeCasos(mv.casos, c.raiz))
  }

  // Frente B: Composicao de fatia de epico
  impedimentos.push(...problemasDaComposicao(tarefa))

  // M3: Governanca de restricoes fundadoras
  const probsRestricoes = validarRestricoesNoFechamento(tarefa, carregarTarefas(), c)
  impedimentos.push(...probsRestricoes)

  // Todo criterio de aceite nomeia um teste. Vale em qualquer metodo, ate' em `teste-depois`.
  if (tarefa.tipo !== 'SPIKE') {
    tarefa.plano.criterios_aceite.forEach((cr, i) => {
      if (!cr.teste || !cr.teste.trim()) {
        impedimentos.push(`criterio[${i}] sem teste nomeado. Saida honesta: "nao se aplica: <motivo>"`)
      }
    })
  }

  // M2: Problema canônico obrigatório no plano (dispensado em perfil compacto)
  if (tarefa.perfil !== 'compacto' && tarefa.plano.problema_canonico !== undefined) {
    if (!tarefa.plano.problema_canonico || !tarefa.plano.problema_canonico.trim()) {
      impedimentos.push('plano sem "problema_canonico": declare o nome canonico na literatura (ex: TSP, VRP, CRDT) ou "sem nome canonico"')
    }
  }

  // M7: Discordancia obrigatoria nos perfis completos; diagnostica as chaves do contrato que faltam.
  impedimentos.push(...problemasDaDiscordancia(tarefa.perfil, tarefa.plano.discordancia))

  // 0.10.0: a sugestao do humano e' hipotese. Em perfil compacto, dispensa comparar 2 alternativas de mercado
  if (tarefa.perfil !== 'compacto' && tarefa.plano.pedido_original !== undefined && !tarefa.plano.pedido_original?.trim()) {
    impedimentos.push('plano sem "pedido_original": registre as palavras do humano antes da reformulacao')
  }
  if (tarefa.perfil !== 'compacto' && tarefa.plano.solucao_sugerida?.trim()) {
    const completas = (tarefa.plano.alternativas_profissionais ?? []).filter((a) =>
      Boolean(a?.pratica?.trim() && a?.pegaria_o_caso?.trim() && a?.custo?.trim()))
    if (completas.length < 2) {
      impedimentos.push(
        `o humano sugeriu uma solucao e o plano compara ${completas.length} alternativa(s) profissional(is): a sugestao e' hipotese, e exige pelo menos duas praticas consolidadas com pratica, pegaria_o_caso e custo`,
      )
    }
  }
  if (ehSpike) impedimentos.push(...problemasDaSaidaDoSpike(tarefa, ctx))

  // M4: Três réguas para spike de medição
  if (ehSpike && temCriterioDeMedicao) {
    const r = tarefa.plano.reguas_de_medicao
    if (!r || !r.piso || !r.piso.trim() || !r.teto || !r.teto.trim() || !r.padrao || !r.padrao.trim()) {
      impedimentos.push('spike de medicao sem as tres reguas obrigatorias em reguas_de_medicao (piso, teto e padrao)')
    }
  }

  // M1 & M8: Estado da arte e custo de oportunidade em G/XG
  const ehGrande = tarefa.esforco.ia === 'G' || tarefa.esforco.ia === 'XG'
  impedimentos.push(...problemasDeFormaDoPlano(tarefa.plano, ehGrande))

  // Contratos versão >= 2: validação estruturada dos novos campos
  if (tarefa.plano?.versao && tarefa.plano.versao >= 2) {
    // 1. decisoes_aplicaveis
    const dec = tarefa.plano.decisoes_aplicaveis
    if (!dec) {
      impedimentos.push('plano versao 2 exige "decisoes_aplicaveis" preenchido (ou justificativa explicita de ausencia)')
    } else if (Array.isArray(dec)) {
      if (dec.length === 0) {
        impedimentos.push('plano versao 2 exige "decisoes_aplicaveis" com pelo menos uma decisao ou justificativa explicita de ausencia')
      } else {
        const algumInvalido = dec.some((d) => !d.adr || !d.adr.trim() || !d.aplicacao || !d.aplicacao.trim())
        if (algumInvalido) {
          impedimentos.push('itens em "decisoes_aplicaveis" exigem "adr" e "aplicacao" preenchidos')
        }
      }
    } else if (typeof dec === 'object') {
      if (!dec.motivo_ausencia || !dec.motivo_ausencia.trim()) {
        impedimentos.push('objeto "decisoes_aplicaveis" exige "motivo_ausencia" preenchido quando nao ha diretrizes aplicaveis')
      }
    }

    // 2. reuso
    const reu = tarefa.plano.reuso
    if (!reu) {
      impedimentos.push('plano versao 2 exige secao "reuso" preenchida (existentes, novos ou motivo_sem_reuso)')
    } else {
      const temExistentes = Array.isArray(reu.existentes) && reu.existentes.length > 0
      const temNovos = Array.isArray(reu.novos) && reu.novos.length > 0
      const temMotivo = Boolean(reu.motivo_sem_reuso && reu.motivo_sem_reuso.trim())
      if (!temExistentes && !temNovos && !temMotivo) {
        impedimentos.push('secao "reuso" exige lista de existentes, lista de novos ou "motivo_sem_reuso"')
      }
      if (Array.isArray(reu.novos)) {
        const novoInvalido = reu.novos.some((n) => !n.artefato || !n.artefato.trim() || !n.local || !n.local.trim() || !n.motivo || !n.motivo.trim())
        if (novoInvalido) {
          impedimentos.push('cada item em "reuso.novos" exige artefato, local e motivo preenchidos')
        }
      }
    }

    // 3. habilidades
    const hab = tarefa.plano.habilidades
    if (!hab) {
      impedimentos.push('plano versao 2 exige secao "habilidades" preenchida (planejamento e/ou execucao)')
    } else {
      const temPlan = Array.isArray(hab.planejamento) && hab.planejamento.length > 0
      const temExec = Array.isArray(hab.execucao) && hab.execucao.length > 0
      if (!temPlan && !temExec) {
        impedimentos.push('secao "habilidades" exige itens em planejamento ou execucao')
      }
    }

    // 4. avaliacao
    const av = tarefa.plano.avaliacao
    if (!av) {
      impedimentos.push('plano versao 2 exige secao "avaliacao" preenchida (planejamento e/ou execucao)')
    } else {
      const temPlan = Boolean(av.planejamento)
      const temExec = Boolean(av.execucao)
      if (!temPlan && !temExec) {
        impedimentos.push('secao "avaliacao" exige dados em planejamento ou execucao')
      }
      for (const [fase, dados] of Object.entries(av)) {
        if (!dados) continue
        if (!dados.complexidade || !dados.dimensao_dominante || !dados.justificativa || !dados.perfil_modelo || !dados.effort) {
          impedimentos.push(`avaliacao.${fase} exige complexidade, dimensao_dominante, justificativa, perfil_modelo e effort`)
        }
      }
    }
  }

  // Com metodo tdd ou bdd, o gate de testes precisa ter sido visto vermelho antes do verde.
  const metodo = (ctx['qualidade'] as { metodo_de_teste?: MetodoDeTeste } | undefined)?.metodo_de_teste
  if (!melhoriaDoMentor && politica.gates_obrigatorios.includes('testes') && metodo && METODOS_COM_VERMELHO.includes(metodo) && tarefa.tipo !== 'SPIKE') {
    const gateTestes = tarefa.gates['testes']
    const foiDispensado = Boolean(
      gateTestes?.vermelho_dispensado?.dispensado_em ||
      (gateTestes as any)?.vermelho_dispensado_em,
    )
    if (ctx.gates['testes']?.comando && gateTestes && !gateTestes.vermelho_em && !foiDispensado) {
      impedimentos.push(
        `metodo "${metodo}" exige o gate "testes" visto vermelho antes do verde (ou dispensado com: task gate ${id} testes --vermelho-dispensado --motivo "<mutacao>"). Registre com: task gate ${id} testes --esperando-vermelho`,
      )
    }
  }

  // Achado nao sobrevive ao fechamento: ou tem destino, ou o fechamento para.
  impedimentos.push(...problemasDosAchados(tarefa))

  const narrativa = narrativaDe(caminho)
  if (!existe(narrativa)) {
    if (tarefa.plano_ref) {
      const planoRes = resolverPlano(tarefa)
      const resInc = incorporarPlanoNaNarrativa(null, tarefa, planoRes)
      escreverTexto(narrativa, resInc.conteudo)
    } else {
      impedimentos.push('narrativa ausente')
    }
  }

  if (existe(narrativa)) {
    const conteudoNarrativa = lerTexto(narrativa)
    if (!tarefa.plano_ref && conteudoNarrativa.includes(MARCADOR)) {
      impedimentos.push(`marcador ${MARCADOR} nao preenchido na narrativa`)
    }
    impedimentos.push(...problemasDoDesfecho(conteudoNarrativa))

    // Validação de memória operacional na narrativa
    const extMemoria = extrairMemoriaOperacional(conteudoNarrativa)
    const versaoPlano = tarefa.plano?.versao ?? (tarefa.plano_ref ? resolverPlano(tarefa).versao : undefined)
    if (extMemoria.erro) {
      impedimentos.push(extMemoria.erro)
    } else if (versaoPlano && versaoPlano >= 2 && !extMemoria.memoria) {
      impedimentos.push('tarefa versao 2 exige bloco "```json mentor:memoria" no Desfecho com resultado, aprendizados e limites_conhecidos')
    }
  }

  for (const [nome, decl] of melhoriaDoMentor ? [] : Object.entries(ctx.gates).filter(([nome]) => politica.gates_obrigatorios.includes(nome))) {
    if (!decl?.comando) continue
    const reg = tarefa.gates[nome]
    if (!reg) { impedimentos.push(`gate "${nome}" declarado pelo projeto e ausente do registro`); continue }
    if (ROTULOS_QUE_NAO_FECHAM.includes(reg.rotulo)) impedimentos.push(`gate "${nome}" esta ${reg.rotulo} e nao sustenta conclusao`)
    if (ROTULOS_QUE_EXIGEM_MOTIVO.includes(reg.rotulo) && !reg.motivo) impedimentos.push(`gate "${nome}" esta ${reg.rotulo} sem motivo`)
  }

  // Disciplina de escopo Git vs plano.muda (AUD-001-B05: previne arquivos fantasmas)
  let registroArtefatosLocais = ''
  if (tarefa.commit_base) {
    const arquivosSet = new Set<string>()
    if (tarefa.pausas && tarefa.pausas.length > 0) {
      let pontoAnterior: string | null = tarefa.commit_base
      for (const p of tarefa.pausas) {
        if (pontoAnterior && p.commit_pausa && pontoAnterior !== p.commit_pausa) {
          const r = spawnSync('git', ['diff', '--name-only', pontoAnterior, p.commit_pausa, '--relative'], {
            cwd: caminhos().raiz,
            encoding: 'utf8',
          })
          if (r.status === 0 && r.stdout) {
            r.stdout.split('\n').forEach((f) => arquivosSet.add(f.trim().replace(/\\/g, '/')))
          }
        }
        pontoAnterior = p.commit_retomada
      }
      if (pontoAnterior) {
        const r = spawnSync('git', ['diff', '--name-only', pontoAnterior, '--relative'], {
          cwd: caminhos().raiz,
          encoding: 'utf8',
        })
        if (r.status === 0 && r.stdout) {
          r.stdout.split('\n').forEach((f) => arquivosSet.add(f.trim().replace(/\\/g, '/')))
        }
      }
    } else {
      const ramoPrincipal = (ctx['versionamento'] as { ramo_principal?: string } | undefined)?.ramo_principal ?? 'main'
      const base = baseDoEscopoDaTarefa(caminhos().raiz, tarefa.commit_base, ramoPrincipal)
      const rDiff = spawnSync('git', ['diff', '--name-only', base, '--relative'], {
        cwd: caminhos().raiz,
        encoding: 'utf8',
      })
      if (rDiff.status === 0 && rDiff.stdout) {
        rDiff.stdout.split('\n').forEach((f) => arquivosSet.add(f.trim().replace(/\\/g, '/')))
      }
    }
    const rUntracked = spawnSync('git', ['ls-files', '--others', '--exclude-standard'], {
      cwd: caminhos().raiz,
      encoding: 'utf8',
    })
    const naoRastreados = new Set((rUntracked.status === 0 ? rUntracked.stdout : '').split('\n').map((f) => f.trim().replace(/\\/g, '/')).filter(Boolean))
    naoRastreados.forEach((f) => arquivosSet.add(f))
    if (flags['artefatos-locais']) {
      const motivo = flags['motivo-artefatos-locais']?.trim()
      if (!motivo || motivo === 'true' || motivo.length < MOTIVO_MINIMO_DE_DISPENSA) {
        impedimentos.push('--artefatos-locais exige --motivo-artefatos-locais substantivo: de quem sao os dados e por que ficam fora da tarefa e do commit')
      } else {
        const artefatos = artefatosLocaisForaDaTarefa(flags['artefatos-locais'].split(';'), naoRastreados, laboratorioDe(ctx).caminhos ?? [])
        artefatos.forEach((f) => arquivosSet.delete(f))
        registroArtefatosLocais = `${artefatos.length} artefato(s) local(is) nao rastreado(s) fora da tarefa e do commit: ${motivo}`
        console.warn(`! ${registroArtefatosLocais}`)
      }
    }
    const arquivosModificados = [...arquivosSet].filter(Boolean)
    const declarados = extrairCaminhosDeclarados(planoResolvido.muda)
    const ignorados = [
      `${NOME_DOS_DOCUMENTOS}/`,
      'docs/',
      'docs-mentor/',
      'package-lock.json',
      '.gitattributes',
      '.gitignore',
    ]
    const naoDeclarados = arquivosModificados.filter((arq) => {
      if (ignorados.some((ig) => arq.startsWith(ig) || arq === ig)) return false
      // Arquivo do pacote igual ao manifesto nao e' mudanca do projeto: a mesma regra do hook e da auditoria.
      if (arquivoIntactoDoPacote(arq)) return false
      return !caminhoCorrespondeDeclaracao(arq, declarados)
    })
    // 0.10.0: spike e' descartavel. Codigo dele fora do laboratorio e' produto, e produto e' outra tarefa.
    if (ehSpike) {
      const lab = laboratorioDe(ctx)
      const codigo = arquivosModificados.filter((arq) =>
        !ignorados.some((ig) => arq.startsWith(ig) || arq === ig) && !arquivoIntactoDoPacote(arq))
      if (lab.caminhos === null) {
        if (codigo.length) {
          console.warn(`! Aviso: spike com ${codigo.length} arquivo(s) de codigo e contexto.laboratorio.caminhos nao declarado: nao da para saber o que e produto (processos/laboratorio.md).`)
        }
      } else {
        const fora = foraDoLaboratorio(codigo, lab.caminhos)
        const motivo = flags['produto-tocado']?.trim()
        if (fora.length && !motivo) {
          impedimentos.push(
            `spike mudou ${fora.length} arquivo(s) fora de contexto.laboratorio.caminhos: ${fora.slice(0, 5).join(', ')}. Mudanca no produto e' outra tarefa. Se precisa ficar aqui: mentor task finalizar ${id} --produto-tocado "<motivo>"`,
          )
        } else if (fora.length && motivo) {
          if (motivo === 'true' || motivo.length < MOTIVO_MINIMO_DE_DISPENSA) {
            impedimentos.push(`--produto-tocado exige motivo com pelo menos ${MOTIVO_MINIMO_DE_DISPENSA} caracteres: por que o produto mudou dentro do spike, e o que prende o comportamento padrao`)
          } else {
            tarefa.produto_tocado_motivo = `${motivo} [arquivos: ${fora.join(', ')}]`
          }
        }
      }
    }

    if (naoDeclarados.length > 0) {
      impedimentos.push(
        `${naoDeclarados.length} arquivo(s) de codigo modificado(s) no Git fora do plano.muda: ${naoDeclarados.slice(0, 5).join(', ')}. Declare-os no plano antes de fechar a tarefa para manter o escopo rastreado (AUD-001-B05).`,
      )
    }

    // Deteccao de tarefa retroativa (AUD-002-B02): a tarefa nao tocou nada do que declarou, e o commit
    // da base ja' tinha tocado. O diff ativo e' o mesmo da trava de escopo acima (arvore de trabalho,
    // nao rastreados, intervalos de pausa). Ate' a 0.7.0 era `commit_base..HEAD`, so' o commitado: como
    // o `finalizar` roda antes do commit, saia vazio em toda tarefa e acusava tarefa legitima.
    if (tarefa.commit_base && !flags['retroativa']) {
      if (declarados.length > 0) {
        const tocouDeclarados = arquivosModificados.some((a) => caminhoCorrespondeDeclaracao(a, declarados))
        if (!tocouDeclarados) {
          const rPrev = spawnSync('git', ['diff', '--name-only', `${tarefa.commit_base}~1..${tarefa.commit_base}`], {
            cwd: caminhos().raiz,
            encoding: 'utf8',
          })
          const arqsNoPrev = rPrev.status === 0 && rPrev.stdout
            ? rPrev.stdout.split('\n').map((x) => x.trim().replace(/\\/g, '/')).filter(Boolean)
            : []
          if (arqsNoPrev.some((a) => caminhoCorrespondeDeclaracao(a, declarados))) {
            const eAtualizacaoDePacote = arqsNoPrev.some((f) => f.startsWith('.mentor/') || f === 'package.json' || f === 'package-lock.json')
            const roteiroMsg = eAtualizacaoDePacote
              ? ' Para atualizacao de versao do mentor, siga o roteiro canonico: crie a tarefa, inicie, atualize o pacote (npm i @mentor/agent e mentor instalar --forcar), rode verificar e testes, e entao finalize.'
              : ''
            impedimentos.push(
              `Tarefa retroativa detectada: os arquivos declarados em plano.muda ja foram commitados antes de commit_base (${tarefa.commit_base}) e o diff da tarefa esta vazio. Para registrar como retroativa intencional, finalize com: mentor task finalizar ${id} --retroativa.${roteiroMsg}`,
            )
          }
        }
      }
    }

    const headAtual = cabecaDoGit()
    for (const [nomeGate, g] of Object.entries(tarefa.gates)) {
      if (!g || g.rotulo !== 'APROVADO') continue
      if (nomeGate === 'testes' || nomeGate === 'build') {
        if (g.commit_execucao && headAtual && g.commit_execucao !== headAtual && !g.evidencia_url) {
          console.warn(
            `! Alerta: gate "${nomeGate}" rodou no commit ${g.commit_execucao}, diferente do HEAD atual (${headAtual}). Recomenda-se reexecutar o gate ou anexar o link do CI via "mentor task anexar ${id} --url ...".`,
          )
        }
      }
    }
  }

  // A evidencia de testes e build precisa ser da arvore que fecha. Recusa quando mudou arquivo
  // rastreado ou declarado depois do gate; artefato nao rastreado fora do plano so' avisa, porque
  // recusar por ele criaria o laco de rodar o gate, regenerar o artefato e recusar de novo.
  const gatesComArvore = (melhoriaDoMentor ? [] : ['testes', 'build'].filter((nome) => politica.gates_obrigatorios.includes(nome)))
    .map((nome) => [nome, tarefa.gates[nome]] as const)
    .filter(([, g]) => g?.arvore_sem_documentos && g.arvore_hash && !g.evidencia_url &&
      (g.rotulo === 'APROVADO' || g.rotulo === 'APROVADO com ressalva'))
  const arvoreAtual = gatesComArvore.length ? hashDaArvoreAtual() : null
  if (arvoreAtual) {
    const declarados = extrairCaminhosDeclarados(planoResolvido.muda)
    const lsFiles = spawnSync('git', ['-c', 'core.quotepath=false', 'ls-files'], { cwd: caminhos().raiz, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    const rastreados = new Set((lsFiles.stdout ?? '').split('\n').map((s) => s.trim()).filter(Boolean))
    for (const [nome, g] of gatesComArvore) {
      if (!g?.arvore_hash || g.arvore_hash === arvoreAtual) continue
      const mudaram = arquivosEntreArvores(g.arvore_hash, arvoreAtual)
      if (mudaram === null) {
        console.warn(`! Aviso: nao consegui comparar a arvore do gate "${nome}" com a atual. Se o codigo mudou depois dele, rode de novo: mentor task gate ${id} ${nome}`)
        continue
      }
      const pesam = mudaram.filter((a) => rastreados.has(a) || caminhoCorrespondeDeclaracao(a, declarados))
      if (pesam.length) {
        impedimentos.push(
          `gate "${nome}" rodou antes de ${pesam.length} arquivo(s) mudar(em): ${pesam.slice(0, 5).join(', ')}. A evidencia e' de outra arvore. Rode de novo: mentor task gate ${id} ${nome}`,
        )
      } else if (mudaram.length) {
        console.warn(`! Aviso: depois do gate "${nome}" mudaram ${mudaram.length} arquivo(s) nao rastreado(s) e fora do plano: ${mudaram.slice(0, 3).join(', ')}. Se forem artefatos, ignore.`)
      }
    }
  }

  if (politica.revisao === 'bloqueia' && !melhoriaDoMentor) {
    if (!tarefa.commit_base) {
      impedimentos.push('revisão incremental exige commit_base da tarefa')
    } else {
      try {
        const fonte = fonteLocal(c.raiz)
        const base = baseDaTarefa ?? tarefa.commit_base
        const mudados = caminhosAuditaveisEntre(c.raiz, base, nomesAlteradosLocais(c.raiz, base), fonte)
          .filter((p) => tarefa.cerimonia !== 'Light' || !lightApenasFormatacao(c.raiz, base, p, fonte))
        const cobertura = verificarCobertura(tarefa, fonte, mudados)
        if (!cobertura.ok) impedimentos.push(...cobertura.problemas)
      } catch (e: any) {
        impedimentos.push(`não foi possível conferir revisão incremental: ${e.message}`)
      }
    }
  }

  if (impedimentos.length) {
    registrarRecusa('task finalizar', id, impedimentos)
    console.error(`Nao da para fechar ${id}:`)
    for (const i of impedimentos) console.error(`  - ${i}`)
    process.exitCode = 1
    return
  }

  if (registroArtefatosLocais) escreverTexto(narrativa, `${lerTexto(narrativa)}\n\nExclusao explicita de entradas locais no fechamento: ${registroArtefatosLocais}\n`)
  concluir(tarefa, caminho, narrativa)

  const ctxAtualizado = regenerarTudoEDevolverContexto()
  console.log(`${id} concluida.`)
  // O lembrete e' calculado antes de integrar: depois, o worktree ja foi apagado e a leitura do projeto
  // a partir dele falhava, deixando o comando com codigo 1 (TASK-CHORE-071).
  const revisaoGeral = estadoDaRevisaoGeral(ctxAtualizado)
  const lembrete = revisaoGeral.estado !== 'em-dia' ? `\n>>> Revisao geral: ${lembreteDaRevisaoGeral(revisaoGeral)}` : null
  if (integ) {
    try {
      commitarPendente(c.raiz, flags['commit'] as string)
      integrarELimpar(id, c.raiz, integ)
    } catch (e) {
      falharIntegracao(id, e)
      console.error(`A tarefa ficou concluída no ramo ${integ.ramo}. Rode de novo para retomar: node mentor.mjs task finalizar ${id}`)
    }
  }

  // O lembrete da revisao geral e' mostrado aqui porque e' no fechamento que a contagem muda.
  if (lembrete) console.log(lembrete)
}

function regenerarTudoEDevolverContexto() {
  regenerarTudo()
  return carregarContexto()
}

// ---------------------------------------------------------------- fila

/** O humano diz "esta e a proxima"; o script grava. Soltar devolve a' ordem calculada. */
export function fila(id: string, posicao: number, liberar: boolean): void {
  const c = caminhos()
  for (const t of liberar ? soltar(id) : fixar(id, posicao)) {
    escreverJson(`${c.abertas}/${t.id}.json`, t)
  }
  regenerarTudo()
  console.log(liberar ? `${id} solta: volta a' ordem calculada.` : `${id} fixada na posicao ${posicao}.`)
}

// ---------------------------------------------------------------- validacao manual

/**
 * O que so' uma pessoa consegue conferir. No antecessor isso vivia como "smoke pendente" escrito
 * em prosa, espalhado, e por isso se perdia: aqui e' estado, e o doctor conta.
 */
export function validar(id: string, flags: Flags): void {
  const { caminho, tarefa } = localizar(id)
  if (flags.aprovado) {
    if (flags.casos) {
      const caminhoCasos = isAbsolute(flags.casos) ? flags.casos : resolve(caminhos().raiz, flags.casos)
      const resultadoCasos = lerCasosDeValidacao(caminhoCasos)
      if (!resultadoCasos.valido) {
        throw new Error(`Validacao por catalogo de casos falhou:\n${resultadoCasos.erros.map((e) => `  - ${e}`).join('\n')}`)
      }
      const ev = (flags.evidencia ?? flags.motivo ?? `Aprovado com base no catalogo de casos ${flags.casos} (${resultadoCasos.casos.length} caso(s) verificados)`).trim()
      tarefa.validacao = 'aprovado'
      tarefa.validacao_motivo = ev
      tarefa.validado_em = agora().log
      tarefa.gates['validacao_manual'] = {
        rotulo: 'APROVADO',
        comando: `casos:${flags.casos}`,
        codigo_saida: 0,
        saida: ev,
        executado_em: tarefa.validado_em,
        ...rastroDaExecucao(),
        evidencia_url: flags.url ?? null,
        motivo: null,
        ressalva: null,
        vermelho_em: null,
      }
    } else {
      const ev = (flags.evidencia ?? flags.motivo ?? '').trim()
      if (!ev || ev.length < 30) {
        throw new Error('Validacao manual aprovada exige --evidencia substantiva (minimo 30 caracteres com passos executados e resultado observado) ou --casos <arquivo>.')
      }
      tarefa.validacao = 'aprovado'
      tarefa.validacao_motivo = ev
      tarefa.validado_em = agora().log
      tarefa.gates['validacao_manual'] = {
        rotulo: 'APROVADO',
        comando: null,
        codigo_saida: null,
        saida: ev,
        executado_em: tarefa.validado_em,
        ...rastroDaExecucao(),
        evidencia_url: flags.url ?? null,
        motivo: null,
        ressalva: null,
        vermelho_em: null,
      }
    }
  } else if (flags.dispensado) {
    const mot = (flags.motivo ?? '').trim()
    if (!mot) throw new Error('Dispensar validacao exige --motivo.')
    exigirMotivoDeDispensa(tarefa, mot)
    tarefa.validacao = 'dispensado'
    tarefa.validacao_motivo = mot
    tarefa.validado_em = agora().log
    tarefa.gates['validacao_manual'] = {
      rotulo: 'não se aplica',
      comando: null,
      codigo_saida: null,
      saida: null,
      executado_em: tarefa.validado_em,
      ...rastroDaExecucao(),
      evidencia_url: null,
      motivo: mot,
      ressalva: null,
      vermelho_em: null,
    }
  } else {
    throw new Error('Use --aprovado --evidencia "..." ou --dispensado --motivo "...".')
  }
  escreverJson(caminho, tarefa)
  regenerarTudo()
  console.log(`${id} · validacao ${tarefa.validacao}.`)
}

// ---------------------------------------------------------------- anexar evidencia externa

/**
 * Anexa link de execucao (ex: run do CI, PR de entrega) a um gate de uma tarefa,
 * mesmo que a tarefa ja esteja concluida (atendendo ao fluxo de entrega do entrega.md).
 */
export function anexar(id: string, flags: Flags): void {
  const url = exigir(flags, 'url')
  const gateNome = (flags.gate as string) || 'build'
  const { caminho, tarefa } = localizar(id)
  if (!tarefa.gates[gateNome]) {
    tarefa.gates[gateNome] = {
      rotulo: 'APROVADO',
      comando: null,
      codigo_saida: 0,
      saida: 'Evidencia anexada externamente.',
      executado_em: agora().log,
      ...rastroDaExecucao(),
      evidencia_url: url,
      motivo: null,
      ressalva: null,
      vermelho_em: null,
    }
  } else {
    tarefa.gates[gateNome]!.evidencia_url = url
    if (flags.rotulo && ROTULOS.includes(flags.rotulo as Rotulo)) {
      tarefa.gates[gateNome]!.rotulo = flags.rotulo as Rotulo
    }
  }
  escreverJson(caminho, tarefa)
  regenerarTudo()
  console.log(`${id} · evidencia anexada ao gate "${gateNome}": ${url}`)
}

// ---------------------------------------------------------------- criterio com comando

/**
 * Registra a evidencia de execucao de comando para um criterio de aceite do plano (AUD-002-B02).
 */
export function criterio(id: string, indiceStr: string, flags: Flags): void {
  const { caminho, tarefa } = localizar(id)
  const planoResolvido = resolverPlano(tarefa)
  const criterios = tarefa.plano?.criterios_aceite?.length ? tarefa.plano.criterios_aceite : planoResolvido.criterios_aceite
  const idx = parseInt(indiceStr, 10)
  if (isNaN(idx) || idx < 0 || idx >= criterios.length) {
    throw new Error(
      `Indice de criterio invalido: "${indiceStr}". A tarefa possui ${criterios.length} criterios (0 a ${criterios.length - 1}).`,
    )
  }
  let comando: string | null = null
  let saida: string | null = null
  let logRef: string | null = null
  let codigoSaida: number | null = null
  // `--cmd` e' o nome que a ajuda anunciou ate' a 0.7.0; os dois valem para nao quebrar quem seguiu a ajuda.
  const comandoPedido = flags.comando ?? flags.cmd
  if (comandoPedido) {
    comando = comandoPedido
    const r = spawnSync(comando, { shell: true, encoding: 'utf8', cwd: caminhos().raiz, timeout: 60_000 })
    codigoSaida = r.status
    const saidaBruta = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim()

    // Persiste log detalhado sob docs/.evidencias/logs/ (Fatia D3)
    const pastaLogs = pastaDeLogs()
    const nomeLog = `${id}-criterio-${idx}-${Date.now()}.log`
    const caminhoAbsLog = join(pastaLogs, nomeLog)
    writeFileSync(caminhoAbsLog, saidaBruta, 'utf8')
    logRef = relative(caminhos().raiz, caminhoAbsLog).replace(/\\/g, '/')

    // Armazena resumo conciso no JSON para compacidade
    saida = recortarResumo(saidaBruta)
  } else if (flags.saida) {
    const textoSaida = flags.saida.trim()
    codigoSaida = 0
    if (textoSaida.length > 500) {
      const pastaLogs = pastaDeLogs()
      const nomeLog = `${id}-criterio-${idx}-${Date.now()}.log`
      const caminhoAbsLog = join(pastaLogs, nomeLog)
      writeFileSync(caminhoAbsLog, textoSaida, 'utf8')
      logRef = relative(caminhos().raiz, caminhoAbsLog).replace(/\\/g, '/')
      saida = recortarResumo(textoSaida)
    } else {
      saida = textoSaida
    }
  } else {
    throw new Error('mentor task criterio exige --comando "<cmd>" ou --saida "<texto>".')
  }
  if (!tarefa.plano) {
    tarefa.plano = {
      muda: planoResolvido.muda,
      criterios_aceite: [...criterios],
      impacto: planoResolvido.impacto,
      riscos: planoResolvido.riscos,
      dependencias_novas: planoResolvido.dependencias_novas,
      proporcionalidade: planoResolvido.proporcionalidade,
    }
  } else if (!tarefa.plano.criterios_aceite || tarefa.plano.criterios_aceite.length === 0) {
    tarefa.plano.criterios_aceite = [...criterios]
  }
  tarefa.plano.criterios_aceite[idx]!.evidencia = {
    comando,
    codigo_saida: codigoSaida,
    saida,
    log_ref: logRef,
    executado_em: agora().log,
  }
  escreverJson(caminho, tarefa)
  regenerarTudo()
  console.log(`${id} · criterio [${idx}] evidenciado com sucesso (codigo ${codigoSaida}).`)
}
