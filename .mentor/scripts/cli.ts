#!/usr/bin/env node
import { inicializar } from './cmd-init.ts'
import { anexar, criterio, fila, finalizar, iniciar, nova, pausar, retomar, validar } from './cmd-tarefa.ts'
import { absorver, cancelar, desvincular, fatiar, guardar, listarReserva, puxar } from './cmd-fila.ts'
import { adicionarFerramenta } from './cmd-stack.ts'
import { verificar } from './cmd-verificar.ts'
import { relatar as relatarRegras, sincronizar as sincronizarRegras } from './cmd-regras.ts'
import { doctor } from './cmd-doctor.ts'
import { gates } from './cmd-gates.ts'
import { instalarHooks, prePush } from './cmd-hooks.ts'
import { resolverGerados } from './cmd-resolver.ts'
import { encerrar as encerrarRisco, nova as novoRisco, relatar as relatarRiscos } from './cmd-riscos.ts'
import { lancamento } from './cmd-lancamento.ts'
import { prontoParaMerge } from './cmd-merge.ts'
import { relatorioDeCampo } from './cmd-campo.ts'
import { gerarManifesto, instalar } from './cmd-pacote.ts'
import { anotar } from './cmd-anotar.ts'
import { revisar } from './cmd-revisar.ts'
import { liberarManualmente, migrar as migrarPosse, relatarPosse } from './posse-de-execucao.ts'
import { caminhos } from './arquivos.ts'
import { contextoIncremental, preparar as prepararAuditoria, registrar as registrarAuditoria, relatar as relatarAuditorias, resolver as resolverPendencia } from './cmd-auditar.ts'
import { novaReferencia, relatarReferencias } from './cmd-referencia.ts'
import { novaInvariante, relatarInvariantes } from './cmd-invariante.ts'
import { novoRequisito, relatarRequisitos } from './cmd-requisito.ts'
import { importarPlano, listarPlanos, registrarPlano, statusPlano, vincularPlano } from './cmd-plano.ts'
import { listarPatches, registrarPatch, registrarTodosPatches } from './cmd-patches.ts'
import { executarGateDaTarefa, executarGatesDaTarefa } from './executor-gates.ts'
import { regenerarTudo } from './vistas.ts'
import { gerarCarregamento, migrarEntrada } from './entrada.ts'

const AJUDA = `
mentor <comando>

  instalar [--destino <pasta>]         copia o pacote para dentro de um projeto
  manifesto                            grava o hash de cada arquivo do pacote (antes de empacotar)
  init                                 cria docs-mentor/ a partir dos esquemas
  req [nova|listar]                    requisito funcional (RF), de negocio (RN) ou nao-funcional (RNF)
       nova --tipo <RF|RN|RNF> --titulo "..." [--criterios "a|b" --prioridade <p>]
  inv [nova|listar]                    invariante de dominio ou restricao arquitetural
       nova --id <INV-N> --enunciado "..." --porque "..." [--mecanismo "..."]
  ref [nova|listar]                    referencia a requisito/ADR externo ou historico
       nova --id <ID> --onde <caminho> [--sistema <nome> --titulo <titulo>]
  task nova --tipo T --titulo "..."    cria tarefa (gera ID e data)
       --esforco H/IA --origem "..."
       [--valor --urgencia --depende --requisitos --cerimonia --fatia-de]
  task puxar <ID>                      reserva -> ciclo, conferindo a regra de passagem
  task guardar <ID>                    ciclo -> reserva
  task fatiar <ID> --titulos "a|b|c"   divide em fatias paralelas por padrao
       [--ordem "1>2,1>3" --motivo-ordem "..."] [--esforco H/IA]
  task desvincular <ID> --motivo "..." desvincula fatia de epico, tornando-a avulsa [--mover-para <ID>]
  task cancelar <ID> --motivo "..."    encerra sem fazer; o numero nao volta
  task absorver <ID> --por <ID>        escopo absorvido por outra tarefa
  task validar <ID> --aprovado         registra a validacao manual
       | --dispensado --motivo "..."
  task iniciar <ID>                    escreve o esqueleto do plano e da narrativa
  task pausar <ID> --motivo "..."      pausa tarefa em execucao, liberando slot [--commit --bloqueada-por <IDs>]
  task retomar <ID>                    retoma tarefa pausada [--forcar] [--sem-merge]
                                       (recusa se o ramo principal avancou: merge antes, nunca rebase)
  task gate <ID> <gate>                executa o comando declarado e grava a evidencia
       [--esperando-vermelho]          registra o gate falhando ANTES de implementar (tdd/bdd)
       [--vermelho-dispensado --motivo "..."] dispensa de vermelho com prova por mutacao (tdd/bdd)
       [--arquivo <caminho> [--codigo-saida <n>]] registra evidencia de saida capturada em arquivo
       [--rotulo "..." --motivo "..."] so para os rotulos que nao nascem de execucao
       [--ressalva "..." --url "..."]
  task gates <ID>                      executa todos os gates automaticos da tarefa em sequencia
  task fila <ID> <n> | --soltar         fixa no topo da fila, ou devolve a ordem calculada
  task anexar <ID> --url "..." [--gate] anexa evidencia externa (CI/PR) mesmo se concluida
  task criterio <ID> <n> --comando "..." | --saida "..."
                                       registra evidencia em criterio do plano (n comeca em 0)
  task vincular-plano <ID> [<PLANO-ID> | --arquivo <path>] [--secao <id>]
                                       vincula plano a tarefa sem copiar narrativa
  task revisar <ID> [--registrar <json>] revisao leve do codigo da tarefa antes do portao 2: lint nas linhas
                                       novas, habilidades e padroes do que foi tocado, RNF e o que falta criar
  task finalizar <ID>                  fecha, vincula requisito, regenera as vistas
       [--artefatos-locais "a;b"]      dados nao rastreados no laboratorio, fora da tarefa e do commit
       [--motivo-artefatos-locais "..."] justificativa obrigatoria da exclusao explicita
       [--produto-tocado "..."]        spike que mudou arquivo fora do laboratorio, e por que
  plano [registrar|importar|listar|status] plano portatil (versao, revisao SHA-256 e contrato)
       registrar --arquivo <caminho> [--secao <id>] [--titulo <titulo>]
       importar --arquivo <origem> --destino <destino> [--forcar]
       status [<PLANO-ID>] [--json]     status derivado, integridade de revisao e fatias vinculadas
  planos                               lista planos registrados e tarefas vinculadas
  patch [listar|registrar|registrar-todos] rastreia e valida modificacoes locais em .mentor/
       registrar <arquivo> --tarefa <ID> [--teste <evidencia>]
       registrar-todos --tarefa <ID>   registra todos os arquivos divergentes do manifesto base
  stack <ferramenta> [--versao --papel] cria a convencao e registra no contexto
  regras [--sincronizar]               inventario das regras do pacote: quais viraram comando
  verificar                            marcadores, tetos de texto, integridade referencial
  resolver-gerados                     resolve conflitos em gerados e funde contexto.json
  anotar --sobre pacote|projeto "..."  onde a melhoria vai nao e decisao de memoria
       [--tipo <pasta>]                rascunho do projeto na pasta do tipo (analises, planejamentos, ideias...)
  reserva                              lista a reserva (nao entra no contexto)
  posse [listar]                       posse da vaga de execucao por worktree, fora do git versionado
       migrar [--dono <ID>=<caminho>]  inicia o registro a partir das tarefas em execucao dos worktrees
       liberar <ID> --motivo "..."     libera posse orfa ou de operacao interrompida
  gates                                roda todos os gates declarados pelo projeto
  hooks [--instalar|--pre-push]        barreira de pre-push: revisao do ref enviado, gates e marcas
                                       de tarefa; mostra o verificar. Envio so para wip/ passa direto
  ra [nova|encerrar <ID>]              registro de riscos aceitos
       nova --titulo --justificativa --evidencia --aceito-por
            --revisar-em --tarefa-de-saida [--severidade --pacote --advisory]
  lancamento                           pode ir a publico? Roda os gates agora
  pronto-para-merge --titulo "..."     passo da esteira no PR: toda tarefa do titulo concluida no ramo
  relatorio-de-campo [--detalhado]     medicao do uso real, para levar ao repositorio do pacote
  doctor                               folha de saude com veredito binario. Nunca cria tarefa
  auditar preparar --tarefa TASK-ID    monta revisao incremental de uma tarefa
       preparar --lote-legado          lote historico AUD, so sob pedido (sem lembrete)
       contexto REV-ID --arquivo <path> --motivo "pergunta" inclui contexto adicional seguro
       registrar <REV-ID|AUD-ID>       valida parecer, partes e retrato atual
       resolver <REV-ID-Bxx|AUD-ID-Bxx> decide o destino do achado
            --destino tarefa|divida_tecnica|risco_aceito|descartado --ref "..."
  gerar                                regenera as vistas em Markdown, o nucleo no AGENTS.md e as copias das skills
  entrada migrar                       leva CLAUDE.md, AGENTS.md, GEMINI.md e skills de instalacao antiga ao modelo novo
`

/**
 * Uma passada so'. Separado em duas, o **valor de uma flag entra tambem como posicional** — e ai'
 * `mentor anotar --sobre projeto "texto"` le' `projeto` como se fosse o texto. Aconteceu.
 */
function lerArgumentos(args: string[]): {
  flags: Record<string, string | undefined>
  posicionais: string[]
} {
  const flags: Record<string, string | undefined> = {}
  const posicionais: string[] = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (!a) continue
    if (!a.startsWith('--')) { posicionais.push(a); continue }
    const proximo = args[i + 1]
    if (proximo && !proximo.startsWith('--')) { flags[a.slice(2)] = proximo; i++ }
    else flags[a.slice(2)] = 'true'
  }
  return { flags, posicionais }
}

function principal(argv: string[]): number {
  const [comando, ...resto] = argv
  const { flags, posicionais } = lerArgumentos(resto)

  switch (comando) {
    case 'instalar': instalar(flags); return process.exitCode === 1 ? 1 : 0
    case 'manifesto': gerarManifesto(); return 0
    case 'init': inicializar(); return 0
    case 'req':
    case 'requisito': {
      const sub = posicionais[0]
      if (!sub || sub === 'listar') { relatarRequisitos(flags); return 0 }
      if (sub === 'nova') { novoRequisito(flags); return 0 }
      throw new Error(`Subcomando de req desconhecido: "${sub}". Use: mentor req [listar|nova]`)
    }
    case 'inv':
    case 'invariante': {
      const sub = posicionais[0]
      if (!sub || sub === 'listar') { relatarInvariantes(); return 0 }
      if (sub === 'nova') { novaInvariante(flags); return 0 }
      throw new Error(`Subcomando de inv desconhecido: "${sub}". Use: mentor inv [listar|nova]`)
    }
    case 'ref':
    case 'referencia': {
      const sub = posicionais[0]
      if (!sub || sub === 'listar') { relatarReferencias(); return 0 }
      if (sub === 'nova') { novaReferencia(flags); return 0 }
      throw new Error(`Subcomando de ref desconhecido: "${sub}". Use: mentor ref [listar|nova]`)
    }
    case 'plano': {
      const sub = posicionais[0]
      if (!sub || sub === 'listar') { listarPlanos(); return 0 }
      if (sub === 'registrar') { registrarPlano(flags); return 0 }
      if (sub === 'importar') { importarPlano(flags); return 0 }
      if (sub === 'status') { statusPlano(posicionais[1], flags); return 0 }
      throw new Error(`Subcomando de plano desconhecido: "${sub}". Use: mentor plano [registrar|importar|listar|status]`)
    }
    case 'planos': {
      listarPlanos(); return 0
    }
    case 'patch': {
      const sub = posicionais[0]
      if (!sub || sub === 'listar') return listarPatches()
      if (sub === 'registrar') {
        const arq = posicionais[1]
        if (!arq) throw new Error('Falta o arquivo. Use: mentor patch registrar <arquivo> --tarefa <ID>')
        return registrarPatch(arq, flags)
      }
      if (sub === 'registrar-todos') {
        return registrarTodosPatches(flags)
      }
      if (sub === 'conferir') return listarPatches()
      throw new Error(`Subcomando de patch desconhecido: "${sub}". Use: mentor patch [listar|registrar|registrar-todos|conferir]`)
    }
    case 'gerar': regenerarTudo(); console.log('Vistas regeneradas.'); return gerarCarregamento()
    case 'entrada':
      if (posicionais[0] === 'migrar') return migrarEntrada()
      throw new Error('Use: mentor entrada migrar')
    case 'anotar': anotar(posicionais[0], flags.sobre, flags.tipo); return 0
    case 'posse': {
      const sub = posicionais[0]
      const raiz = caminhos().raiz
      if (!sub || sub === 'listar') return relatarPosse(raiz)
      if (sub === 'migrar') {
        const donos = Object.fromEntries((flags.dono ?? '').split(',').map((p) => p.trim()).filter(Boolean).map((p) => {
          const i = p.indexOf('=')
          if (i < 1) throw new Error(`--dono invalido: "${p}". Use --dono TASK-X=<caminho do worktree>[,TASK-Y=<caminho>]`)
          return [p.slice(0, i), p.slice(i + 1)]
        }))
        const r = migrarPosse(raiz, donos)
        if (r.jaIniciado) { console.log('Registro de posse ja migrado.'); return relatarPosse(raiz) }
        console.log(`Registro de posse iniciado. ${r.reservadas.length} posse(s): ${r.reservadas.map((x) => `${x.tarefa} em ${x.caminho}`).join('; ') || 'nenhuma'}.`)
        for (const c of r.copiasAntigas) console.log(`! copia antiga, sem posse: ${c.tarefa} em ${c.caminhos.join(', ')}`)
        return 0
      }
      if (sub === 'liberar') {
        const id = posicionais[1]
        if (!id) throw new Error('Falta o ID. Use: mentor posse liberar <ID> --motivo "..."')
        const r = liberarManualmente(raiz, id, flags.motivo ?? '')
        console.log(`Posse de ${id} liberada (era de ${r.caminho}). Motivo no historico local.`)
        return 0
      }
      throw new Error(`Subcomando de posse desconhecido: "${sub}". Use: mentor posse [listar|migrar|liberar <ID>]`)
    }
    case 'reserva': listarReserva(); return 0
    case 'regras':
      if (flags.sincronizar) sincronizarRegras()
      else relatarRegras()
      return 0
    case 'verificar': return verificar()
    case 'resolver-gerados': return resolverGerados()
    case 'gates': return gates(flags)
    case 'hooks':
      if (flags['pre-push']) return prePush()
      if (!flags.instalar) throw new Error('Use: mentor hooks --instalar ou mentor hooks --pre-push')
      instalarHooks(); return 0
    case 'lancamento': return lancamento()
    case 'pronto-para-merge': return prontoParaMerge(flags.titulo, flags)
    case 'relatorio-de-campo': return relatorioDeCampo(flags)
    case 'ra': {
      const sub = posicionais[0]
      if (!sub) { relatarRiscos(); return 0 }
      if (sub === 'nova') { novoRisco(flags); return process.exitCode === 1 ? 1 : 0 }
      if (sub === 'encerrar') {
        const id = posicionais[1]
        if (!id) throw new Error('Falta o ID. Use: mentor ra encerrar RA-001 --motivo "..."')
        encerrarRisco(id, flags.motivo); return 0
      }
      throw new Error(`Subcomando de ra desconhecido: "${sub}".`)
    }
    case 'doctor': return doctor()
    case 'auditar': {
      const sub = posicionais[0]
      if (!sub) return relatarAuditorias()
      if (sub === 'preparar') return prepararAuditoria(flags)
      if (sub === 'contexto') {
        const alvo = posicionais[1]
        if (!alvo) throw new Error('Falta o ID. Use: mentor auditar contexto REV-001 --arquivo <path> --motivo "pergunta"')
        return contextoIncremental(alvo, flags)
      }
      if (sub === 'registrar') {
        const alvo = posicionais[1]
        if (!alvo) throw new Error('Falta o ID. Use: mentor auditar registrar AUD-001')
        return registrarAuditoria(alvo)
      }
      if (sub === 'resolver') {
        const alvo = posicionais[1]
        if (!alvo) throw new Error('Falta o ID da pendencia. Use: mentor auditar resolver AUD-001-B01 --destino ... --ref "..."')
        return resolverPendencia(alvo, flags)
      }
      throw new Error(`Subcomando de auditar desconhecido: "${sub}".`)
    }
    case 'stack': {
      const nome = posicionais[0]
      if (!nome) throw new Error('Falta o nome da ferramenta.')
      adicionarFerramenta(nome, flags); return 0
    }
    case 'task': {
      const sub = posicionais[0]
      const id = posicionais[1]
      if (sub === 'nova') { nova(flags); return 0 }
      if (!id) throw new Error(`Falta o ID da tarefa. Use: mentor task ${sub ?? '<sub>'} <ID>`)
      if (sub === 'iniciar') { iniciar(id, flags); return process.exitCode === 1 ? 1 : 0 }
      if (sub === 'pausar') { pausar(id, flags); return process.exitCode === 1 ? 1 : 0 }
      if (sub === 'retomar') { retomar(id, flags); return process.exitCode === 1 ? 1 : 0 }
      if (sub === 'puxar') { puxar(id, flags); return process.exitCode === 1 ? 1 : 0 }
      if (sub === 'guardar') { guardar(id); return 0 }
      if (sub === 'fatiar') { fatiar(id, flags); return 0 }
      if (sub === 'desvincular') { desvincular(id, flags); return 0 }
      if (sub === 'cancelar') { cancelar(id, flags.motivo); return 0 }
      if (sub === 'absorver') { absorver(id, flags.por); return 0 }
      if (sub === 'validar') { validar(id, flags); return 0 }
      if (sub === 'anexar') { anexar(id, flags); return 0 }
      if (sub === 'vincular-plano') { vincularPlano(id, flags, posicionais[2]); return 0 }
      if (sub === 'criterio') {
        const indice = posicionais[2]
        if (!indice) throw new Error('Falta o indice do criterio. Use: mentor task criterio <ID> <indice> [--comando "..."] [--saida "..."]')
        criterio(id, indice, flags); return 0
      }
      if (sub === 'fila') {
        const posicao = Number(posicionais[2])
        const liberar = flags.soltar === 'true'
        if (!liberar && (!Number.isInteger(posicao) || posicao < 1)) throw new Error('Use: mentor task fila <ID> <posicao> | mentor task fila <ID> --soltar')
        fila(id, posicao, liberar); return 0
      }
      if (sub === 'revisar') return revisar(id, flags)
      if (sub === 'finalizar') { finalizar(id, flags); return process.exitCode === 1 ? 1 : 0 }
      if (sub === 'gates') {
        return executarGatesDaTarefa(id, flags)
      }
      if (sub === 'gate') {
        const gate = posicionais[2]
        if (!gate) throw new Error('Falta o nome do gate. Use: mentor task gate <ID> <gate>')
        return executarGateDaTarefa(id, gate, flags)
      }
      throw new Error(`Subcomando de task desconhecido: "${sub}".`)
    }
    default:
      console.log(AJUDA)
      return comando ? 1 : 0
  }
}

try {
  process.exitCode = principal(process.argv.slice(2))
} catch (erro) {
  console.error(erro instanceof Error ? erro.message : String(erro))
  process.exitCode = 1
}
