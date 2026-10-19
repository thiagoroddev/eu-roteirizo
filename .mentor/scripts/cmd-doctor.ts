import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { agora, caminhos, diasDesde, existe, lerTexto, listar, relativo } from './arquivos.ts'
import { tetos } from './cmd-verificar.ts'
import { rascunhosForaDaEstrutura, rascunhosParados } from './cmd-anotar.ts'
import { pontosDeEntrada } from './entrada.ts'
import { analisadoresSemIgnorar } from './instalar.mjs'
import {
  carregarContexto, carregarDividas, carregarInvariantes, carregarRequisitos, carregarRiscos, carregarTarefas,
  estadoDoPrazo, riscoVencido,
} from './vistas.ts'
import { CARACTERISTICAS } from './tipos.ts'
import { chavesVencidas, laboratorioDe, saidasVersionadas } from './laboratorio.ts'
import type { Caracteristica, Contexto, EstadoDaCaracteristica, Fase, MetaDeQualidade, Tarefa } from './tipos.ts'
import { estadoDaRevisaoGeral, lembreteDaRevisaoGeral } from './revisao-geral.ts'
import { adrCitaRestricao, adrQueResolve, arquivoDaAdr, coletarRestricoesReconfirmadas } from './restricoes.ts'
import { perfilDeProcesso, politicaDaTarefa } from './politica-rigor.ts'
import { descobrirWorktrees } from './worktrees.ts'
import { lerPanorama, textoDoPanorama } from './panorama.ts'
import { diagnosticar as diagnosticarPosse, identidadeDoWorktree, problemasDaPosse } from './posse-de-execucao.ts'

/**
 * Folha de saude do projeto. Tres propriedades a sustentam, e as tres foram medidas em campo:
 * e' **gerada**, nao lembrada; e' **comparavel no tempo**; e termina em **veredito binario**.
 * "Pronto para publico? NAO" e' acionavel; um checklist de 314 itens nao e'.
 *
 * Limite deliberado: o doctor so' verifica o que consegue medir **sem julgar**. Se precisa de
 * julgamento, nao e' doctor, e' revisao geral. Esse limite se aplica sozinho e nao envelhece.
 */

type Estado = 'ok' | 'atencao' | 'bloqueio' | 'neutro'
interface Linha { estado: Estado; texto: string }

const MARCA: Record<Estado, string> = { ok: '✓', atencao: '⚠', bloqueio: '✗', neutro: '·' }

const TODOS = [
  'V_negocio', 'C_obrigacoes', '0_rigor', 'P_problema', 'I_uso',
  'A_arquitetura', 'N_persistencia', 'S_ameacas', 'O_automacao',
]

/** Nao e' ordem de leitura: e' o que a fase atual **ja** exige. */
const PORTOES_POR_FASE: Record<Fase, string[]> = {
  ideia: ['V_negocio'],
  descoberta: ['V_negocio', 'C_obrigacoes', '0_rigor', 'P_problema'],
  construcao: ['V_negocio', 'C_obrigacoes', '0_rigor', 'P_problema', 'I_uso', 'A_arquitetura', 'N_persistencia'],
  'pre-lancamento': TODOS,
  producao: TODOS,
  manutencao: TODOS,
}

// ---------------------------------------------------------------- seguranca

function seguranca(ctx: Contexto): Linha[] {
  const riscos = carregarRiscos()
  const linhas: Linha[] = []
  const vencidos = riscos.filter((r) => riscoVencido(r))
  const ativos = riscos.filter((r) => estadoDoPrazo(r) === 'no_prazo')

  linhas.push(vencidos.length
    ? { estado: 'bloqueio', texto: `${vencidos.length} risco(s) aceito(s) VENCIDO(s): ${vencidos.map((r) => r.id).join(', ')}. Vencido e' mais grave que o problema original` }
    : { estado: 'ok', texto: 'nenhum risco aceito vencido' })
  if (ativos.length) linhas.push({ estado: 'neutro', texto: `${ativos.length} risco(s) aceito(s) no prazo` })

  // Ilegivel nao e' vencido, e nao pode ser invisivel: e' defeito do registro, e o registro e' a
  // unica coisa que sustenta a excecao. Sem esta linha, o estado novo sumiria da folha de saude.
  const ilegiveis = riscos.filter((r) => estadoDoPrazo(r) === 'ilegivel')
  if (ilegiveis.length) {
    linhas.push({ estado: 'bloqueio', texto: `${ilegiveis.length} risco(s) com data de revisao ilegivel: ${ilegiveis.map((r) => r.id).join(', ')}. O formato e DD/MM/AA` })
  }

  const dep = (ctx['operacao'] as { analise_de_dependencias?: { automatica?: boolean | null } })?.analise_de_dependencias
  const rigor = ctx.rigor.nivel
  if (rigor === 'N2' || rigor === 'N3') {
    linhas.push(dep?.automatica === true
      ? { estado: 'ok', texto: 'analise de dependencias automatica' }
      : { estado: perfilDeProcesso(ctx) === 'enxuto' ? 'atencao' : 'bloqueio', texto: `analise de dependencias nao e automatica, e o rigor e ${rigor} (guia OPS-27)` })
  }

  const plataforma = ctx['configuracoes_de_plataforma'] as Record<string, unknown> | undefined
  const pendentes = plataforma
    ? Object.entries(plataforma).filter(([k, v]) => !k.startsWith('_') && k !== 'outras' && v === null).map(([k]) => k)
    : []
  if (pendentes.length) {
    linhas.push({
      estado: 'atencao',
      texto: `${pendentes.length} configuracao(oes) de plataforma nao declarada(s): ${pendentes.join(', ')}. Nenhum script alcanca isso (roteiro: Settings no GitHub -> Branches / Code security; veja .mentor/skills/github-ci/)`,
    })
  }
  return linhas
}

// ---------------------------------------------------------------- perfil de qualidade

function estadoDaCaracteristica(m: MetaDeQualidade | undefined): EstadoDaCaracteristica {
  if (!m || !m.meta) return 'sem_meta'
  if (!m.resultado) return 'sem_afericao'
  return m.resultado
}

const MARCA_PERFIL: Record<EstadoDaCaracteristica, string> = {
  sem_meta: '–', sem_afericao: '?', conforme: '✓', ressalva: '⚠', reprovada: '✗',
}

function perfil(ctx: Contexto): { linhas: string[]; reprovadas: number; resumo: Record<string, number> } {
  const metas = (ctx['qualidade'] as { metas_nao_funcionais?: Record<string, MetaDeQualidade> })?.metas_nao_funcionais ?? {}
  const linhas: string[] = []
  const resumo = { avaliadas: 0, conformes: 0, ressalvas: 0, reprovadas: 0, sem_meta: 0, sem_afericao: 0 }

  for (const nome of CARACTERISTICAS) {
    const m = metas[nome]
    const estado = estadoDaCaracteristica(m)
    resumo[estado === 'conforme' ? 'conformes' : estado === 'ressalva' ? 'ressalvas' : estado === 'reprovada' ? 'reprovadas' : estado]++
    if (estado === 'conforme' || estado === 'ressalva' || estado === 'reprovada') resumo.avaliadas++
    const detalhe = estado === 'sem_meta' ? 'meta nao declarada'
      : estado === 'sem_afericao' ? `meta declarada, nunca aferida: ${m?.meta ?? ''}`
      : (m?.nota ?? m?.meta ?? '')
    linhas.push(`    ${MARCA_PERFIL[estado]}  ${nome.replace(/_/g, ' ').padEnd(22)} ${detalhe}`)
  }
  return { linhas, reprovadas: resumo.reprovadas, resumo }
}

// ---------------------------------------------------------------- qualidade e processo

function qualidade(ctx: Contexto, tarefas: Tarefa[]): Linha[] {
  const linhas: Linha[] = []
  const reqs = carregarRequisitos()
  const implementados = reqs.filter((r) => r.status === 'implementado').length
  if (reqs.length) {
    linhas.push({ estado: 'neutro', texto: `${implementados} de ${reqs.length} requisitos implementados` })
  } else {
    linhas.push({
      estado: 'atencao',
      texto: 'nenhum requisito registrado: se migrou projeto legado, preencha docs-mentor/requisitos/requisitos.json com as pendencias vivas (ou use mentor req nova)',
    })
  }

  const metodo = (ctx['qualidade'] as { metodo_de_teste?: string })?.metodo_de_teste
  const concluidas = tarefas.filter((t) => t.estado === 'concluida' && t.tipo !== 'SPIKE')
  const semTeste = concluidas.filter((t) => t.plano.criterios_aceite.some((cr) => !cr.teste?.trim()))
  linhas.push(semTeste.length
    ? { estado: perfilDeProcesso(ctx) === 'enxuto' ? 'atencao' : 'bloqueio', texto: `${semTeste.length} tarefa(s) concluida(s) com criterio sem teste nomeado` }
    : { estado: 'ok', texto: `metodo de teste "${metodo ?? 'nao declarado'}", todo criterio com teste nomeado` })

  // M6: Reincidência de spikes inconclusivos
  const c = caminhos()
  const spikesConcluidos = tarefas.filter((t) => t.tipo === 'SPIKE' && t.estado === 'concluida')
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
    if (inconclusivos.length >= 2) {
      linhas.push({
        estado: 'atencao',
        texto: 'reincidencia de spikes inconclusivos: os ultimos 2 spikes fecharam inconclusivos. Abra revisao de estrategia antes de planejar novo spike.',
      })
    }
  }

  const estouros = tetos()
  linhas.push(estouros.length
    ? { estado: 'atencao', texto: `${estouros.length} arquivo(s) acima do teto de texto: ${estouros.map((a) => a.onde).join(', ')}` }
    : { estado: 'ok', texto: 'nenhum teto de texto estourado' })

  const dividas = carregarDividas().filter((d) => !d.paga_em)
  if (dividas.length) linhas.push({ estado: 'neutro', texto: `${dividas.length} divida(s) tecnica(s) aberta(s)` })

  const invs = carregarInvariantes()
  if (invs.length) {
    const comMecanismo = invs.filter((i) => Boolean(i.mecanismo?.trim())).length
    linhas.push({
      estado: 'neutro',
      texto: `${comMecanismo} de ${invs.length} invariante(s) com mecanismo automatizado`,
    })
  }
  return linhas
}

function processo(ctx: Contexto, tarefas: Tarefa[]): Linha[] {
  const linhas: Linha[] = []
  const viva = (t: Tarefa) => t.estado === 'aberta' || t.estado === 'em-execucao' || t.estado === 'pausada'
  const emExecucao = tarefas.filter((t) => t.estado === 'em-execucao')
  const noCiclo = tarefas.filter((t) => viva(t) && t.fila === 'ciclo')

  // A vaga e' a posse local (TASK-CHORE-049); o JSON em-execucao pode ser copia velha vinda de merge.
  const posse = (() => { try { return diagnosticarPosse(caminhos().raiz) } catch { return null } })()
  if (posse?.iniciado) {
    const porWorktree = (ctx['versionamento'] as { worktree_por_tarefa?: boolean } | undefined)?.worktree_por_tarefa === true
    const aqui = identidadeDoWorktree(caminhos().raiz)
    const ocupadas = porWorktree ? posse.reservas.filter((r) => r.worktree === aqui?.gitDir) : posse.reservas
    const onde = porWorktree ? ' neste worktree' : ''
    linhas.push(ocupadas.length > ctx.limites.em_execucao
      ? { estado: 'bloqueio', texto: `${ocupadas.length} tarefas em execucao${onde}, limite ${ctx.limites.em_execucao}` }
      : { estado: 'ok', texto: `${ocupadas.length} de ${ctx.limites.em_execucao} em execucao${onde}${porWorktree ? ` (${posse.reservas.length} no repositorio)` : ''}` })
  } else {
    linhas.push(emExecucao.length > ctx.limites.em_execucao
      ? { estado: 'bloqueio', texto: `${emExecucao.length} tarefas em execucao, limite ${ctx.limites.em_execucao}` }
      : { estado: 'ok', texto: `${emExecucao.length} de ${ctx.limites.em_execucao} em execucao` })
  }
  for (const problema of posse ? problemasDaPosse(posse) : []) linhas.push({ estado: 'atencao', texto: problema })
  linhas.push({ estado: noCiclo.length > ctx.limites.ciclo_tarefas ? 'atencao' : 'neutro',
    texto: `${noCiclo.length} de ${ctx.limites.ciclo_tarefas} no ciclo, ${tarefas.filter((t) => viva(t) && t.fila === 'reserva').length} na reserva` })

  const pausadas = tarefas.filter((t) => t.estado === 'pausada')
  for (const p of pausadas) {
    const bloqueadores = p.bloqueada_por ?? []
    const todosResolvidos =
      bloqueadores.length > 0 &&
      bloqueadores.every((bid) => {
        const b = tarefas.find((t) => t.id === bid)
        return b && (b.estado === 'concluida' || b.estado === 'cancelada')
      })
    if (todosResolvidos) {
      linhas.push({
        estado: 'atencao',
        texto: `${p.id} esta pausada, mas seus bloqueadores (${bloqueadores.join(', ')}) ja foram concluidos. Pronta para retomar: mentor task retomar ${p.id}`,
      })
    } else {
      linhas.push({
        estado: 'neutro',
        texto: `${p.id} pausada: "${p.pausa_motivo ?? 'sem motivo'}"${bloqueadores.length ? ` (bloqueada por ${bloqueadores.join(', ')})` : ''}`,
      })
    }
  }

  // Trabalho parado pela metade e' o desperdicio mais invisivel, porque parece progresso (ES-50).
  for (const t of noCiclo.filter((x) => x.valor === 'critico' && x.urgencia === 'imediata')) {
    const dias = diasDesde(t.criada_em)
    if (dias !== null && dias >= 30) {
      linhas.push({ estado: 'atencao', texto: `${t.id} e critica+imediata e esta aberta ha ${dias} dias` })
    }
  }

  const pendentes = tarefas.filter((t) => t.validacao === 'pendente' && politicaDaTarefa(ctx, t).validacao_manual === 'bloqueia')
  if (pendentes.length) {
    linhas.push({ estado: 'atencao', texto: `${pendentes.length} validacao(oes) manual(is) pendente(s): ${pendentes.map((t) => t.id).join(', ')}` })
  }

  const fase = ctx.estado.fase
  if (!fase) {
    linhas.push({ estado: 'bloqueio', texto: 'a fase do projeto nao foi declarada; sem ela nada mais pode ser cobrado' })
  } else {
    const abertos = (PORTOES_POR_FASE[fase] ?? []).filter((p) => ctx.estado.portoes[p]?.status === 'aberto')
    linhas.push(abertos.length
      ? { estado: 'bloqueio', texto: `${abertos.length} portao(oes) que a fase "${fase}" ja exige continuam abertos: ${abertos.join(', ')}` }
      : { estado: 'ok', texto: `portoes exigidos pela fase "${fase}" respondidos` })
  }

  // A pergunta que ninguem faz porque parece obvia demais, e que por isso nao e feita.
  // Foi assim que o proprio pacote passou cinco fases sendo construido sem repositorio.
  const raiz = caminhos().raiz
  // Pergunta ao git, nao procura a pasta `.git`: um projeto dentro de um repositorio maior esta'
  // versionado pelo pai, e worktree e submodulo tambem nao tem a pasta onde se espera.
  const dentroDeRepo = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: raiz, encoding: 'utf8' })
  if (dentroDeRepo.status !== 0) {
    linhas.push({ estado: 'bloqueio', texto: 'o projeto nao esta versionado: nao ha repositorio git. Nada aqui e recuperavel' })
  } else {
    const commits = spawnSync('git', ['rev-list', '--count', 'HEAD'], { cwd: raiz, encoding: 'utf8' })
    const remoto = spawnSync('git', ['remote'], { cwd: raiz, encoding: 'utf8' })
    if (commits.status !== 0) {
      linhas.push({ estado: 'bloqueio', texto: 'repositorio git sem nenhum commit' })
    } else if (!remoto.stdout?.trim()) {
      linhas.push({ estado: 'atencao', texto: 'repositorio sem remoto: o trabalho existe so nesta maquina' })
    } else {
      linhas.push({ estado: 'ok', texto: `versionado, ${commits.stdout?.trim()} commit(s), remoto configurado` })
    }

    // GIT 2/5: Detectar tarefas concluidas em branches locais ou remotas que nao chegaram na main/HEAD
    try {
      const rRefs = spawnSync('git', ['for-each-ref', '--format=%(refname:short)', 'refs/heads', 'refs/remotes'], {
        cwd: raiz,
        encoding: 'utf8',
        timeout: 5_000,
      })
      if (rRefs.status === 0 && rRefs.stdout) {
        const todasRefs = rRefs.stdout.split('\n').map((s) => s.trim()).filter(Boolean)
        const c = caminhos()
        const tarefasHead = new Set(
          listar(c.concluidas, '.json').map((f) => f.replace(/^.*[\\/]/, '')),
        )
        const refMain = todasRefs.find((r) => r === 'origin/main' || r === 'main' || r === 'origin/master' || r === 'master')
        if (refMain) {
          const rMain = spawnSync('git', ['ls-tree', '-r', '--name-only', refMain, '--', 'docs-mentor/tarefas/concluidas', 'docs/tarefas/concluidas'], {
            cwd: raiz,
            encoding: 'utf8',
            timeout: 5_000,
          })
          if (rMain.status === 0 && rMain.stdout) {
            for (const f of rMain.stdout.split('\n').map((s) => s.trim()).filter(Boolean)) {
              tarefasHead.add(f.replace(/^.*[\\/]/, ''))
            }
          }
        }

        const orfasPorBranch: Record<string, string[]> = {}
        for (const ref of todasRefs) {
          if (ref === 'HEAD' || ref === 'origin/HEAD' || ref === refMain) continue
          const rTree = spawnSync('git', ['ls-tree', '-r', '--name-only', ref, '--', 'docs-mentor/tarefas/concluidas', 'docs/tarefas/concluidas'], {
            cwd: raiz,
            encoding: 'utf8',
            timeout: 5_000,
          })
          if (rTree.status === 0 && rTree.stdout) {
            const arquivos = rTree.stdout.split('\n').map((s) => s.trim().replace(/^.*[\\/]/, '')).filter((f) => f.endsWith('.json'))
            const orfas = arquivos.filter((f) => !tarefasHead.has(f))
            if (orfas.length > 0) {
              orfasPorBranch[ref] = orfas
            }
          }
        }

        const totalOrfas = Object.values(orfasPorBranch).reduce((acc, l) => acc + l.length, 0)
        if (totalOrfas > 0) {
          const nomesBranches = Object.keys(orfasPorBranch).slice(0, 3).join(', ')
          const nomesTarefas = Object.values(orfasPorBranch).flat().map((f) => f.replace(/\.json$/, '').replace(/^.*--/, '')).slice(0, 5).join(', ')
          linhas.push({
            estado: 'atencao',
            texto: `${totalOrfas} tarefa(s) concluida(s) existem apenas em branches nao mergeadas (${nomesBranches}: ${nomesTarefas}). Mergear ou descartar antes de recriar.`,
          })
        }
      }
    } catch {
      // continua
    }

    // Ramos WIP no remoto: trabalho pausado guardado fora do disco. Listar e' o que impede virar ramo esquecido.
    const rWip = spawnSync('git', ['for-each-ref', '--format=%(refname:short)', 'refs/remotes'], { cwd: raiz, encoding: 'utf8', timeout: 5_000 })
    const wips = (rWip.stdout ?? '').split('\n').map((s) => s.trim()).filter((s) => /^[^/]+\/wip\//.test(s))
    // Nao sugere apagar: a pausa costuma existir so' no proprio ramo WIP, e o ramo atual nao a enxerga.
    if (wips.length) {
      linhas.push({
        estado: 'neutro',
        texto: `${wips.length} ramo(s) WIP no remoto: ${wips.join(', ')}. Entram no ramo principal so por PR, com a tarefa concluida`,
      })
    }

    // Worktrees locais: informativo para visibilidade entre sessões isoladas e concorrência por slots
    try {
      const diag = descobrirWorktrees(raiz)
      if (diag.worktrees.length > 1) {
        const infoWts = diag.worktrees.map((w) => {
          const identBranch = w.branch ? w.branch : (w.detached ? 'detached' : 'sem-branch')
          const headCurto = w.head ? ` @ ${w.head.slice(0, 7)}` : ''
          const tarefasStr = w.tarefasEmExecucao.length
            ? w.tarefasEmExecucao.join(', ')
            : 'sem tarefa ativa'
          const statusMentor = w.temMentor
            ? `[${tarefasStr} · limite local ${w.limiteEmExecucao}]`
            : (w.erro ? `[erro: ${w.erro}]` : (!w.disponivel ? '[indisponivel]' : '[sem mentor]'))
          return `${identBranch}${headCurto} (${w.caminho}) ${statusMentor}`
        })

        linhas.push({
          estado: 'neutro',
          texto: `${diag.totalObservado} worktree(s) observada(s) (${diag.totalEmExecucao} tarefa(s) em execucao no total): ${infoWts.join('; ')}`,
        })

        // Tarefas abertas lidas dos ramos: em execucao, pausadas e concluidas fora da main (TASK-CHORE-070).
        try {
          const principal = (ctx['versionamento'] as { ramo_principal?: string | null } | undefined)?.ramo_principal ?? 'main'
          const panorama = lerPanorama(raiz, principal)
          const [resumo, ...itens] = textoDoPanorama(panorama)
          const grave = panorama.abertas.some((t) => t.situacao === 'concluida-fora-da-main') || panorama.possesOrfas.length > 0
          linhas.push({ estado: grave ? 'atencao' : 'neutro', texto: [resumo, ...itens.map((i) => i.trim())].join(' ') })
        } catch {
          // panorama e' informativo no doctor
        }

        for (const dup of diag.duplicidades) {
          linhas.push({
            estado: 'atencao',
            texto: `possivel atribuicao duplicada: ${dup.id} em execucao em ${dup.caminhos.length} worktrees (${dup.caminhos.join(', ')}). Cada sessao deve operar em tarefa exclusiva.`,
          })
        }
      }
    } catch {
      // continua
    }
  }

  // Versionamento se responde em CONSTRUCAO, nao em pre-lancamento: quando ha o que publicar,
  // o historico ja foi feito de outro jeito e nao da para refazer.
  const EXIGE_VERSIONAMENTO: Fase[] = ['construcao', 'pre-lancamento', 'producao', 'manutencao']
  if (fase && EXIGE_VERSIONAMENTO.includes(fase)) {
    const v = ctx['versionamento'] as Record<string, unknown> | undefined
    // Chaves com padrao no esquema (opcoes, nao declaracao) nao contam: com elas, nada seria "nao declarado".
    const COM_PADRAO = ['esteira_barra', 'worktree_por_tarefa', 'fechar_inclui_push']
    const declaraveis = Object.entries(v ?? {}).filter(([k]) => !k.startsWith('_') && !COM_PADRAO.includes(k))
    const nulos = declaraveis.filter(([, x]) => x === null).map(([k]) => k)
    if (!v || nulos.length === declaraveis.length) {
      linhas.push({ estado: 'bloqueio', texto: `versionamento nao declarado, e a fase "${fase}" ja exige (processos/entrega.md)` })
    } else if (nulos.length) {
      linhas.push({ estado: 'atencao', texto: `versionamento incompleto: ${nulos.join(', ')}` })
    } else {
      linhas.push({ estado: 'ok', texto: 'versionamento declarado' })
    }
  }

  // Rascunho parado e' pauta, nao patrimonio.
  const parados = rascunhosParados()
  if (parados.length) {
    linhas.push({ estado: 'atencao', texto: `${parados.length} rascunho(s) sem destino ha mais de 60 dias: ${parados.map((r) => r.arquivo).join(', ')}` })
  }
  const foraDaEstrutura = rascunhosForaDaEstrutura(`${caminhos().docs}/rascunhos`)
  if (foraDaEstrutura.length) {
    linhas.push({ estado: 'atencao', texto: `${foraDaEstrutura.length} item(ns) fora das pastas de rascunho (processos/rascunho.md): ${foraDaEstrutura.join(', ')}. Mova para a pasta do tipo` })
  }

  // Fase inicial sem nenhum rascunho: comecou-se a construir antes de entender.
  const FASE_INICIAL: Fase[] = ['ideia', 'descoberta']
  if (fase && FASE_INICIAL.includes(fase)) {
    const rascunhos = listar(`${caminhos().docs}/rascunhos`, '.md').filter((a) => !a.endsWith('LEIA-ME.md') && !a.endsWith('README.md')).length
    linhas.push(rascunhos === 0
      ? { estado: 'atencao', texto: `fase "${fase}" sem nenhum rascunho. Fluxo atual, atores, estados, entidades e telas moram em docs-mentor/rascunhos/ (processos/rascunho.md)` }
      : { estado: 'ok', texto: `${rascunhos} rascunho(s) na fase "${fase}"` })
  }

  // Laboratorio (0.10.0). A declaracao so' e' cobrada com spike viva: projeto sem experimento nao recebe ruido.
  const lab = laboratorioDe(ctx)
  const spikesVivas = tarefas.filter((t) => t.tipo === 'SPIKE' && viva(t))
  if (lab.caminhos === null && spikesVivas.length) {
    linhas.push({ estado: 'atencao', texto: `${spikesVivas.map((t) => t.id).join(', ')} viva(s) e contexto.laboratorio.caminhos nao declarado: o finalizar nao sabe o que do spike e produto (processos/laboratorio.md)` })
  } else if (lab.caminhos?.length) {
    linhas.push({ estado: 'neutro', texto: `laboratorio em ${lab.caminhos.join(', ')}: ${lab.chaves.length} chave(s), ${lab.artefatos_importaveis.length} artefato(s) importavel(is)` })
  }
  const vencidas = chavesVencidas(ctx)
  if (vencidas.length) {
    linhas.push({ estado: 'atencao', texto: `${vencidas.length} chave(s) de experimento vencida(s): ${vencidas.join(', ')}. Remova a chave, ou renove a data dizendo por que` })
  }
  const versionadas = saidasVersionadas(ctx, raiz)
  if (versionadas.length) {
    linhas.push({ estado: 'atencao', texto: `saida do laboratorio exposta ao git: ${versionadas.join('; ')}. Saida de experimento costuma levar dado real` })
  }

  const semPadrao = ctx.ferramentas.filter((f) => !f.padrao && !f.dispensa_motivo)
  if (semPadrao.length) {
    linhas.push({ estado: 'atencao', texto: `${semPadrao.length} ferramenta(s) sem convencao escrita: ${semPadrao.map((f) => f.nome).join(', ')}` })
  }

  // O gate de lint do projeto reprovando por estilo do PACOTE nao mede nada do codigo do projeto,
  // e trava o ciclo no primeiro `finalizar`. Medido em campo: 1.975 erros, nenhum em src/.
  const lintCego = analisadoresSemIgnorar(caminhos().raiz)
  if (lintCego.length) {
    linhas.push({ estado: 'atencao', texto: `${lintCego.map((l) => l.arquivo).join(', ')} nao ignora .mentor/: o gate de lint reprova por estilo do pacote. Acrescente ${lintCego[0]?.linha}` })
  }

  // A checagem mais barata do pacote, e a que sustenta todas as outras: se nenhuma ferramenta
  // carrega o nucleo, as 494 regras nao existem. `carregamento: sempre` no cabecalho do nucleo nao
  // e' lido por nada: quem faz o carregamento acontecer sao estes arquivos. Desde a 0.14.0 o nucleo
  // vai dentro do AGENTS.md, e as skills, nas pastas que cada ferramenta le.
  for (const item of pontosDeEntrada()) {
    linhas.push({ estado: item.estado as 'ok' | 'atencao' | 'bloqueio', texto: item.texto })
  }

  // Auditoria: o doctor conta os bloqueios reportados e, com REV ligada, as tarefas sem parecer. A cadencia
  // do lote legado (auditar diffs de tarefas antigas) saiu: o lembrete agora e' o da revisao geral, abaixo.
  const au = ctx.auditoria
  const perfil = perfilDeProcesso(ctx)
  const classificacao = ctx.projeto.classificacao as Record<string, unknown> | undefined
  linhas.push({ estado: classificacao ? 'neutro' : 'atencao', texto: classificacao
    ? `perfil ${perfil}: ${classificacao.finalidade}/${classificacao.maturidade}, codigo ${classificacao.visibilidade_codigo}, uso atual ${classificacao.uso_atual ?? 'nao declarado'}`
    : 'classificacao do projeto ausente; politica anterior permanece ate declarar finalidade, maturidade e visibilidade do codigo' })
  if (au.revisao_incremental_ativa) {
    const pasta = caminhos().auditorias
    const revs = listar(pasta, '.json').filter((p) => /REV-\d+\.json$/.test(p)).flatMap((p) => {
      try { return [JSON.parse(lerTexto(p)) as { estado: string; tarefas: string[] }] } catch { return [] }
    })
    const concluidasNovas = tarefas.filter((t) => t.estado === 'concluida' && politicaDaTarefa(ctx, t).revisao === 'bloqueia')
    const semParecer = concluidasNovas.filter((t) => !revs.some((r) => r.estado === 'aprovada' && r.tarefas.includes(t.id)))
    linhas.push({ estado: semParecer.length ? 'atencao' : 'ok', texto: `revisão incremental ativa, política proporcional: ${revs.filter((r) => r.estado === 'aprovada').length} aprovada(s), ${revs.filter((r) => r.estado === 'desatualizada').length} desatualizada(s), ${semParecer.length} tarefa(s) com REV exigida e sem parecer; histórico AUD preservado` })
  }
  const bloqueiosDeAuditoria = au.pendencias_reportadas
  if (bloqueiosDeAuditoria.length) {
    linhas.push({ estado: perfil === 'enxuto' ? 'atencao' : 'bloqueio', texto: `${bloqueiosDeAuditoria.length} achado(s) de auditoria sem destino: ${bloqueiosDeAuditoria.join(', ')}. Examine o impacto atual antes de decidir o destino.` })
  }

  // A revisao geral e' a unica auditoria que custa uma sessao. Por isso e' a unica com lembrete.
  // Prototipo pessoal tambem e' lembrado, mas nunca bloqueia (estadoDaRevisaoGeral rebaixa).
  const rg = estadoDaRevisaoGeral(ctx)
  if (rg.estado === 'bloqueio') {
    linhas.push({ estado: 'bloqueio', texto: `revisao geral: ${lembreteDaRevisaoGeral(rg)} (bloqueia em ${ctx.revisao_geral.bloqueio_em_tarefas})` })
  } else if (rg.estado !== 'em-dia') {
    linhas.push({ estado: 'atencao', texto: `revisao geral ${rg.estado === 'atraso' ? 'atrasada' : 'pendente'}: ${lembreteDaRevisaoGeral(rg)}` })
  }

  // Restrições fundadoras reavaliadas (M3 / Frente G)
  const c = caminhos()
  const restricoesReconf = coletarRestricoesReconfirmadas(tarefas)
  const pastaAdrs = relativo(c.adr)
  for (const r of restricoesReconf) {
    // Restricao resolvida por ADR da pasta nao conta mais para a regra M3 (TASK-CHORE-071): sem
    // aviso, mas com a linha que diz qual ADR resolveu.
    const resolvidaPor = adrQueResolve(c, r.restricao)
    if (resolvidaPor) {
      if (r.contagem >= 2) linhas.push({ estado: 'ok', texto: `restricao "${r.restricao}" com ${r.contagem} reconfirmacoes possui ADR vinculada (${resolvidaPor})` })
      continue
    }
    if (r.contagem === 2) {
      linhas.push({
        estado: 'atencao',
        texto: `restricao "${r.restricao}" reconfirmada em 2 tarefas (${r.tarefas.join(', ')}): a proxima reconfirmacao exigira ADR documentada em ${pastaAdrs}/`,
      })
    } else if (r.contagem >= 3) {
      // A mesma regra do finalizar (restricoes.ts): ADR que existe no caminho oficial e cita a
      // restricao, vinculada por uma das tarefas, ou a propria ADR que a restricao nomeia.
      const idNaRestricao = r.restricao.match(/\b(ADR-\d+)\b/i)?.[1]
      const vinculadas = tarefas.filter((t) => r.tarefas.includes(t.id)).flatMap((t) => t.adrs ?? [])
      const adrValida = (idNaRestricao !== undefined && arquivoDaAdr(c, idNaRestricao) !== null) ||
        vinculadas.some((adrId) => adrCitaRestricao(c, adrId, r.restricao))
      if (!adrValida) {
        linhas.push({
          estado: 'atencao',
          texto: `restricao "${r.restricao}" reconfirmada em ${r.contagem} tarefas (${r.tarefas.join(', ')}) sem ADR vinculada encontrada em ${pastaAdrs}/: crie a ADR correspondente, citando a restricao, para consolidar a decisao arquitetural`,
        })
      } else {
        linhas.push({
          estado: 'ok',
          texto: `restricao "${r.restricao}" com ${r.contagem} reconfirmacoes possui ADR vinculada`,
        })
      }
    }
  }

  return linhas
}

// ---------------------------------------------------------------- saida

export function doctor(): number {
  const ctx = carregarContexto()
  const tarefas = carregarTarefas()
  const secoes: Array<[string, Linha[]]> = [
    ['SEGURANCA', seguranca(ctx)],
    ['QUALIDADE', qualidade(ctx, tarefas)],
    ['PROCESSO', processo(ctx, tarefas)],
  ]
  const p = perfil(ctx)

  console.log(`SAUDE DO PROJETO — ${agora().log}\n`)
  for (const [titulo, linhas] of secoes) {
    console.log(titulo)
    for (const l of linhas) console.log(`  ${MARCA[l.estado]}  ${l.texto}`)
    if (titulo === 'QUALIDADE') {
      console.log('\n  Perfil ISO/IEC 25010, contra as metas do proprio projeto:')
      for (const l of p.linhas) console.log(l)
      console.log(`\n    avaliadas ${p.resumo.avaliadas} de 8 · conformes ${p.resumo.conformes} · ressalva ${p.resumo.ressalvas} · reprovadas ${p.resumo.reprovadas} · sem meta ${p.resumo.sem_meta} · sem afericao ${p.resumo.sem_afericao}`)
      console.log('    Caracteristica sem meta e "–", nunca conforme: ausencia de medicao nao e conformidade.')
    }
    console.log('')
  }

  const bloqueios = secoes.flatMap(([, l]) => l).filter((l) => l.estado === 'bloqueio').length + p.reprovadas
  if (perfilDeProcesso(ctx) === 'enxuto') {
    console.log(bloqueios === 0
      ? 'FLUXO DO PROTOTIPO?  LIVRE — nenhum bloqueio; publicação exige avaliação própria'
      : `FLUXO DO PROTOTIPO?  BLOQUEADO — ${bloqueios} bloqueio(s)`)
    return 0
  }
  console.log(bloqueios === 0
    ? 'PRONTO PARA PUBLICO?  SIM — nenhum bloqueio'
    : `PRONTO PARA PUBLICO?  NAO — ${bloqueios} bloqueio(s)`)

  return 0
}
