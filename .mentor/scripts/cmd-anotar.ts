import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { agora, caminhos, escreverTexto, existe, garantirPasta, lerTexto, listar } from './arquivos.ts'
import { diasDesde } from './arquivos.ts'
import { carregarTarefas } from './vistas.ts'
import { temPosseNesteWorktree } from './posse-de-execucao.ts'

/**
 * Onde cada rascunho mora (TASK-CHORE-052). Um eixo so', o tipo: o estado (em aberto, virou tarefa,
 * descartado) vive na secao Destino do proprio rascunho, e mover por estado quebraria link.
 */
export const PASTAS_DE_RASCUNHO = [
  { pasta: 'analises', quando: 'investigacao, diagnostico, comparativo, levantamento, experimento e medicao' },
  { pasta: 'planejamentos', quando: 'plano previo de epico ou tarefa, em ondas; plano de varios arquivos vira subpasta' },
  { pasta: 'ideias', quando: 'ideia em exploracao, ainda sem analise nem plano' },
  { pasta: 'decisoes', quando: 'decisao do mantenedor registrada antes de virar ADR ou requisito' },
  { pasta: 'design', quando: 'telas, fluxos, diagramas e prototipos' },
  { pasta: 'negocio', quando: 'comercial, concorrencia, monetizacao e custo' },
  { pasta: 'mentor', quando: 'o proprio processo e o mentor-agent' },
  { pasta: 'anexos', quando: 'dados e arquivos de apoio que nao sao texto (JSON, planilha, imagem)' },
  { pasta: 'outros', quando: 'so quando nenhuma das acima serve' },
] as const

export const PASTA_PADRAO_DO_ANOTAR = 'ideias'
const ARQUIVOS_DA_RAIZ = ['LEIA-ME.md', 'README.md']

/** O LEIA-ME da pasta de rascunhos: o init cria, e o projeto que nao tem copia o mesmo texto. */
export function leiaMeDosRascunhos(): string {
  return [
    '# Rascunhos',
    '',
    '> Zona livre para ideias, analises, planos previos e prototipos.',
    '> Rascunho nao e tarefa: nao tem gate, nao tem criterio de aceite e nao conta no ciclo.',
    '',
    'Cada rascunho mora na pasta do seu tipo, com o nome `<AAAA-MM-DD>--<slug>.md`. Rascunho de varios',
    'arquivos vira subpasta dentro da pasta do tipo. O `doctor` avisa o que ficar solto aqui na raiz.',
    '',
    '| Pasta | O que mora ali |',
    '|---|---|',
    ...PASTAS_DE_RASCUNHO.map((p) => `| \`${p.pasta}/\` | ${p.quando} |`),
    '',
    '`mentor anotar --sobre projeto --tipo <pasta> "..."` cria o rascunho na pasta certa (sem `--tipo`, em `ideias/`).',
    '',
    '**Destinos possiveis para um rascunho**, escritos na secao Destino dele:',
    '1. **Requisito (`RF`, `RN`, `RNF`)**: quando a ideia vira o que o produto faz.',
    '2. **ADR**: quando e uma decisao arquitetural cara de reverter.',
    '3. **Tarefa**: quando vira trabalho acionavel e bem resolvido.',
    '4. **Descartado**: com uma linha justificando o descarte. O arquivo fica.',
    '',
  ].join('\n')
}

/** Arquivo solto na raiz de rascunhos/ ou pasta fora da lista. */
export function rascunhosForaDaEstrutura(pastaDosRascunhos: string): string[] {
  if (!existsSync(pastaDosRascunhos)) return []
  const pastas = new Set<string>(PASTAS_DE_RASCUNHO.map((p) => p.pasta))
  return readdirSync(pastaDosRascunhos, { withFileTypes: true })
    .filter((e) => (e.isDirectory() ? !pastas.has(e.name) : !ARQUIVOS_DA_RAIZ.includes(e.name)))
    .map((e) => (e.isDirectory() ? `${e.name}/` : e.name))
    .sort()
}

/**
 * Onde a anotacao vai **nao e' decisao de memoria**. O comando exige `--sobre`, e a regra que
 * decide entre os dois valores esta' em `processos/rascunho.md`.
 *
 * Sem isso, melhoria do pacote vira tarefa do projeto, e todo projeto acaba virando um projeto
 * sobre o pacote. Foi o que produziu 40 CHORE e 35 DOC no antecessor.
 */
export function anotar(texto: string | undefined, sobre: string | undefined, tipo: string = PASTA_PADRAO_DO_ANOTAR): void {
  if (!texto) throw new Error('Falta o texto. Use: mentor anotar --sobre pacote|projeto "..."')
  if (sobre !== 'pacote' && sobre !== 'projeto') {
    throw new Error(
      'Falta --sobre pacote|projeto.\n' +
      '  pacote  = a regra atrapalhou, faltou lembrete, um comando recusou o que nao devia\n' +
      '  projeto = preciso de algo so deste projeto: convencao, gate a mais, valor diferente\n' +
      'Tabela completa em .mentor/processos/rascunho.md',
    )
  }
  const c = caminhos()
  if (sobre === 'pacote') {
    const caminho = join(c.docs, 'melhorias-do-pacote.md')
    const cabecalho = [
      '# Melhorias do pacote, vistas daqui',
      '',
      '> Anotado por `mentor anotar --sobre pacote`. **Nao vira tarefa deste projeto.**',
      '> Entra no relatorio de campo, e o trabalho acontece no repositorio do `mentor-agent`.',
      '',
    ].join('\n')
    const anterior = existe(caminho) ? lerTexto(caminho) : cabecalho
    escreverTexto(caminho, `${anterior.trimEnd()}\n\n- **${agora().log}** · ${texto}\n`)
    console.log('Anotado em docs-mentor/melhorias-do-pacote.md. Nao vira tarefa daqui.')
    console.log('Entra no relatorio de campo; o trabalho acontece no repositorio do pacote.')
    return
  }

  // O tipo e' conferido antes do aviso: pedido recusado nao recebe conselho sobre onde criar.
  if (!PASTAS_DE_RASCUNHO.some((p) => p.pasta === tipo)) {
    throw new Error(`--tipo "${tipo}" nao existe. Use: ${PASTAS_DE_RASCUNHO.map((p) => p.pasta).join(', ')} (processos/rascunho.md)`)
  }
  try {
    const rRamo = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: c.raiz, encoding: 'utf8' })
    const ramoAtual = rRamo.status === 0 && rRamo.stdout ? rRamo.stdout.trim() : ''
    if (ramoAtual && ramoAtual !== 'main' && ramoAtual !== 'master' && !ramoAtual.startsWith('plan/')) {
      // A copia em-execucao pode ser velha (chegou por merge); o aviso vale so' com a posse viva neste worktree.
      const emExecucao = carregarTarefas().some((x) => x.estado === 'em-execucao') && temPosseNesteWorktree(c.raiz)
      if (emExecucao) {
        console.warn(
          '! Aviso de planejamento: ha tarefa em execucao neste ramo. Rascunhos independentes devem preferencialmente ser criados em ramo plan/<data>-<tema> (via worktree ou a partir da main) para integracao rapida sem esperar o termino da tarefa atual (processos/entrega.md).',
        )
      }
    }
  } catch {
    // continua
  }

  const pasta = join(c.docs, 'rascunhos', tipo)
  garantirPasta(pasta)
  const slug = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
  const arquivo = join(pasta, `${agora().nome.slice(0, 10)}--${slug || 'ideia'}.md`)
  escreverTexto(arquivo, [
    `# ${texto}`,
    '',
    `Rascunho aberto em ${agora().log}.`,
    '',
    '> Rascunho nao e tarefa: sem gate, sem criterio de aceite, fora da fila.',
    '> Sai daqui de quatro jeitos: requisito · ADR · tarefa · descartado com uma linha.',
    '',
    '## O que se sabe',
    '',
    '## O que falta decidir',
    '',
    '## Destino',
    '',
    '(ainda em aberto)',
  ].join('\n'))
  console.log(`Rascunho em ${arquivo.replace(c.raiz, '.')}`)
}

/** Rascunho parado e' pauta, nao patrimonio. A resposta certa costuma ser descartar com uma linha. */
export function rascunhosParados(diasLimite = 60): Array<{ arquivo: string; dias: number }> {
  const c = caminhos()
  const parados: Array<{ arquivo: string; dias: number }> = []
  for (const a of listar(join(c.docs, 'rascunhos'), '.md')) {
    const texto = lerTexto(a)
    if (!/\(ainda em aberto\)/.test(texto)) continue
    const data = /Rascunho aberto em (\d{2}\/\d{2}\/\d{2})/.exec(texto)?.[1]
    const dias = diasDesde(data ?? null)
    if (dias !== null && dias >= diasLimite) parados.push({ arquivo: a.replace(`${c.raiz}/`, ''), dias })
  }
  return parados
}
