import { createHash } from 'node:crypto'
import { lstatSync, mkdtempSync, readFileSync, realpathSync, readdirSync, rmSync, readlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { spawnSync } from 'node:child_process'
import { agora, escreverJson, escreverTexto, lerJson } from './arquivos.ts'
import type { ArquivoDoRetrato, ParteDeRevisao, RevisaoIncremental, Tarefa } from './tipos.ts'

export const LIMITE_PACOTE_REVISAO = 30_000
const LIMITE_CONTEXTO = 30_000
const ID_TAREFA = /\bTASK-[A-Z]+-\d{3}\b/g

interface ResultadoGit { ok: boolean; texto: string; bytes: Buffer }
interface Commit { sha: string; pai: string | null; titulo: string; arquivos: string[] }
interface ArquivoPatch { caminho: string; texto: string }

function git(raiz: string, args: string[], envAdicional: Record<string, string> = {}): ResultadoGit {
  const r = spawnSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd: raiz,
    encoding: 'buffer',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, ...envAdicional },
  })
  const bytes = Buffer.from(r.stdout ?? [])
  return { ok: r.status === 0, texto: bytes.toString('utf8'), bytes }
}

export function hashSha256(conteudo: Buffer | string): string {
  return createHash('sha256').update(conteudo).digest('hex')
}

/** Lê a saída -z sem perder nomes com espaços, tabs ou acentos. */
export function interpretarNameStatus(bytes: Buffer): Array<{ status: string; caminho: string; anterior?: string }> {
  const tokens = bytes.toString('utf8').split('\0').filter(Boolean)
  const arquivos: Array<{ status: string; caminho: string; anterior?: string }> = []
  for (let i = 0; i < tokens.length;) {
    const status = tokens[i++]!
    if (status.startsWith('R') || status.startsWith('C')) {
      const anterior = tokens[i++]
      const caminho = tokens[i++]
      if (anterior && caminho) arquivos.push({ status, caminho, anterior })
    } else {
      const caminho = tokens[i++]
      if (caminho) arquivos.push({ status, caminho })
    }
  }
  return arquivos
}

export function perguntasPorRisco(arquivos: string[]): Array<{ regra: string; pergunta: string }> {
  const paths = arquivos.map((a) => a.toLowerCase())
  const regras: Array<{ regra: string; pergunta: string }> = []
  const adicionar = (regra: string, pergunta: string) => { regras.push({ regra, pergunta }) }
  if (paths.some((p) => /indexeddb|storage|database|migration|schema|db_version/.test(p))) {
    adicionar('persistência e migração', 'O que acontece com dados já persistidos, upgrade parcial e concorrência entre abas?')
  }
  if (paths.some((p) => /routing|route|algorithm|calcul|formula|heuristic|\.(ts|tsx|js)$/.test(p))) {
    adicionar('corretude e cálculos', 'Há um caso de borda, contrato ou requisito cujo resultado o diff contradiz?')
  }
  if (paths.some((p) => /\.tsx$|\.jsx$|\.css$|\.html$|component|page/.test(p))) {
    adicionar('interface e uso', 'O fluxo, estado de erro e interação do usuário continuam compreensíveis e cobertos?')
  }
  if (paths.some((p) => p.startsWith('.mentor/') || /hook|gate|executor|auditar|revisao/.test(p))) {
    adicionar('integridade das salvaguardas', 'A mudança mantém a regra e a evidência verificável ou abre um caminho de bypass?')
  }
  if (paths.some((p) => /auth|token|secret|permission|security|log/.test(p))) {
    adicionar('segurança e privacidade', 'Há segredo ou dado pessoal exposto, ou permissão além do necessário?')
  }
  if (regras.length === 0) adicionar('corretude do escopo', 'O diff atende aos critérios sem introduzir saída observável contraditória?')
  return regras
}

export function validarCaminhoContextual(raiz: string, caminho: string): string {
  if (!caminho.trim() || isAbsolute(caminho) || /^[A-Za-z]:/.test(caminho)) throw new Error('O contexto exige caminho relativo dentro do projeto.')
  const partes = caminho.replace(/\\/g, '/').split('/')
  if (partes.some((p) => p === '..' || p === '')) throw new Error('Caminho contextual com travessia ou segmento vazio foi recusado.')
  const alvo = resolve(raiz, ...partes)
  const rel = relative(resolve(raiz), alvo)
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error('Caminho contextual fora da raiz do projeto.')
  let realRaiz: string
  let realAlvo: string
  try { realRaiz = realpathSync(raiz); realAlvo = realpathSync(alvo) } catch { throw new Error(`Arquivo contextual não existe: ${caminho}`) }
  const relReal = relative(realRaiz, realAlvo)
  if (relReal === '..' || relReal.startsWith(`..${sep}`) || isAbsolute(relReal)) throw new Error('Symlink contextual fora da raiz do projeto foi recusado.')
  if (!lstatSync(alvo).isFile()) throw new Error('O contexto adicional aceita somente arquivos.')
  const conteudo = readFileSync(alvo)
  if (conteudo.includes(0)) throw new Error('Arquivo binário não pode ser enviado como contexto textual.')
  if (conteudo.length > LIMITE_CONTEXTO) throw new Error(`Arquivo excede ${LIMITE_CONTEXTO} bytes; solicite um arquivo ou recorte menor.`)
  return conteudo.toString('utf8')
}

function interpretarCommits(raiz: string, base: string, alvo: string): Commit[] {
  const log = git(raiz, ['log', '--first-parent', '--reverse', '--no-merges', '--format=%H%x1f%P%x1f%s', `${base}..${alvo}`])
  if (!log.ok) throw new Error('Não foi possível ler o histórico entre a base e o alvo.')
  const commits: Commit[] = []
  for (const linha of log.texto.split('\n').filter(Boolean)) {
    const [sha, pais = '', titulo = ''] = linha.split('\x1f')
    if (!sha) continue
    const pai = pais.trim().split(/\s+/)[0] || null
    const diff = git(raiz, ['diff', '--name-status', '-z', '--find-renames', ...(pai ? [pai, sha] : [sha])])
    if (!diff.ok) throw new Error(`Não foi possível identificar arquivos do commit ${sha.slice(0, 7)}.`)
    commits.push({ sha, pai, titulo, arquivos: interpretarNameStatus(diff.bytes).flatMap((a) => a.anterior ? [a.anterior, a.caminho] : [a.caminho]) })
  }
  return commits
}

function declaracoes(plan: string[]): string[] {
  const out: string[] = []
  for (const linha of plan) {
    const m = /(?:^|`)([^`]+\.[A-Za-z0-9]+)(?:`|\s|$)/.exec(linha)
    if (m?.[1]) out.push(m[1].replace(/\\/g, '/').replace(/^\.\//, ''))
  }
  return [...new Set(out)]
}

function corresponde(caminho: string, declarados: string[]): boolean {
  const a = caminho.replace(/\\/g, '/').replace(/^\.\//, '')
  return declarados.some((d) => {
    const pattern = d.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*')
    return new RegExp(`^${pattern}(?:$|/)`).test(a)
  })
}

function nomesDoDiff(raiz: string, base: string, alvo: string): string[] {
  const r = git(raiz, ['diff', '--name-status', '-z', '--find-renames', base, alvo])
  if (!r.ok) throw new Error('Não foi possível comparar os arquivos da base e do alvo.')
  return interpretarNameStatus(r.bytes).flatMap((a) => a.anterior ? [a.anterior, a.caminho] : [a.caminho])
}

function nomesNaoRastreados(raiz: string): string[] {
  const r = git(raiz, ['ls-files', '--others', '--exclude-standard', '-z'])
  if (!r.ok) throw new Error('Não foi possível enumerar arquivos novos no working tree.')
  return r.bytes.toString('utf8').split('\0').filter(Boolean)
}

function entradasDaArvore(raiz: string, arvore: string, caminhos: string[]): Map<string, { mode: string; blob: string }> {
  const out = new Map<string, { mode: string; blob: string }>()
  for (const caminho of caminhos) {
    const r = git(raiz, ['ls-tree', '-z', arvore, '--', caminho])
    if (!r.ok || !r.bytes.length) continue
    const cab = r.bytes.toString('utf8').split('\0')[0] ?? ''
    const m = /^(\d+) blob ([a-f0-9]+)\t(.+)$/.exec(cab)
    if (m?.[1] && m[2] && m[3]) out.set(m[3], { mode: m[1], blob: m[2] })
  }
  return out
}

function nomeStatus(status: string): ArquivoDoRetrato['status'] {
  if (status.startsWith('A')) return 'adicionado'
  if (status.startsWith('D')) return 'removido'
  if (status.startsWith('R')) return 'renomeado'
  return 'modificado'
}

function proximoId(pasta: string): string {
  let maior = 0
  for (const nome of readdirSync(pasta, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name)) {
    const n = /^REV-(\d{3,})\.json$/.exec(nome)?.[1]
    if (n) maior = Math.max(maior, Number(n))
  }
  return `REV-${String(maior + 1).padStart(3, '0')}`
}

function blocoDoArquivo(patch: ArquivoPatch): string[] {
  return [`### ${patch.caminho}`, '', '```diff', ...(patch.texto || '(sem diff textual)').split('\n'), '```', '']
}

/** Divide somente em limites de linhas; índice e cada parte recebem o mesmo teto, sem descartar diff. */
export function dividirEmPartes(introducao: string[], patches: ArquivoPatch[], max = LIMITE_PACOTE_REVISAO): Array<{ texto: string; arquivos: string[] }> {
  const head = introducao.join('\n') + '\n\n'
  if (head.length >= max - 100) throw new Error(`Metadados/instruções (${head.length}) deixam menos de 100 caracteres para o diff no teto ${max}.`)
  const partes: Array<{ texto: string; arquivos: string[] }> = []
  let texto = head
  let caminhos = new Set<string>()
  const fechar = () => {
    partes.push({ texto, arquivos: [...caminhos] })
    texto = `${head}Continuação da revisão: esta parte contém somente os arquivos listados abaixo.\n\n`
    caminhos = new Set()
  }
  for (const patch of patches) {
    const bloco = blocoDoArquivo(patch).join('\n')
    if (texto.length + bloco.length + 1 <= max) {
      texto += `${bloco}\n`
      caminhos.add(patch.caminho)
      continue
    }
    if (texto.length > head.length) fechar()
    const linhas = patch.texto.split('\n')
    let indice = 0
    while (indice < linhas.length) {
      const prefixo = `### ${patch.caminho}${indice ? ' (continuação)' : ''}\n\n\`\`\`diff\n`
      const sufixo = '\n\`\`\`\n'
      const capacidade = max - texto.length - prefixo.length - sufixo.length - 1
      if (capacidade < 1) { fechar(); continue }
      let conteudo = ''
      while (indice < linhas.length) {
        const proxima = `${conteudo ? '\n' : ''}${linhas[indice]}`
        if (conteudo.length + proxima.length > capacidade) break
        conteudo += proxima
        indice++
      }
      if (!conteudo && indice < linhas.length) {
        const linha = linhas[indice]!
        conteudo = linha.slice(0, capacidade)
        linhas[indice] = linha.slice(capacidade)
      }
      const fragmento = `${prefixo}${conteudo}${sufixo}\n`
      if (texto.length + fragmento.length > max && texto.length > head.length) { fechar(); continue }
      texto += fragmento
      caminhos.add(patch.caminho)
      if (indice < linhas.length) fechar()
    }
  }
  if (texto.length > head.length || partes.length === 0) fechar()
  if (partes.some((p) => p.texto.length > max)) throw new Error('Particionamento excedeu o teto; preparação recusada sem omitir conteúdo.')
  return partes
}

export interface PrepararRevisaoOptions {
  raiz: string
  pastaAuditorias: string
  tarefa: Tarefa
  tarefasConhecidas: Tarefa[]
  resolverArquivosGerados?: (arquivos: string[]) => Map<string, string | null>
}

export function prepararRevisaoIncremental(options: PrepararRevisaoOptions): RevisaoIncremental {
  const { raiz, pastaAuditorias, tarefa } = options
  const head = git(raiz, ['rev-parse', 'HEAD'])
  if (!head.ok) throw new Error('A revisão incremental exige um repositório Git com HEAD válido.')
  const headSha = head.texto.trim()
  const declarados = declaracoes(tarefa.plano.muda ?? [])
  const historico = tarefa.commit_base ? interpretarCommits(raiz, tarefa.commit_base, headSha) : []
  const padrao = new RegExp(`(?<![A-Za-z0-9])${tarefa.id}(?![0-9])`)
  const commits = historico.filter((c) => padrao.test(c.titulo))
  const base = commits.length ? (commits[0]!.pai ?? tarefa.commit_base!) : tarefa.commit_base
  if (!base) throw new Error('Tarefa sem commit_base. Inicie a tarefa antes de preparar a revisão.')

  const idsRelacionados = new Set<string>([tarefa.id])
  for (const commit of commits) for (const id of commit.titulo.match(ID_TAREFA) ?? []) idsRelacionados.add(id)
  const tarefas = options.tarefasConhecidas.filter((t) => idsRelacionados.has(t.id))
  const declaradosUnidade = [...new Set(tarefas.flatMap((t) => declaracoes(t.plano.muda ?? []))) ]
  const selecionados = new Set(commits.map((c) => c.sha))
  const candidatos = new Set<string>(commits.flatMap((c) => c.arquivos).filter((a) => corresponde(a, declaradosUnidade)))
  const diffAtual = nomesDoDiff(raiz, tarefa.commit_base ?? base, headSha)
  for (const caminho of [...diffAtual, ...nomesNaoRastreados(raiz)]) {
    if (corresponde(caminho, declarados)) candidatos.add(caminho)
  }
  if (candidatos.size === 0) throw new Error(`Não encontrei arquivos de ${tarefa.id}. Confira plano.muda, commit_base e o estado do Git.`)

  const primeiroIndice = commits.length ? historico.findIndex((c) => c.sha === commits[0]!.sha) : -1
  const externos = primeiroIndice >= 0 ? historico.slice(primeiroIndice + 1) : historico
  const arquivosExternos = new Map<string, string[]>()
  for (const commit of externos) {
    if (selecionados.has(commit.sha)) continue
    for (const caminho of commit.arquivos) {
      if (candidatos.has(caminho)) arquivosExternos.set(caminho, [...(arquivosExternos.get(caminho) ?? []), `${commit.sha.slice(0, 7)} ${commit.titulo}`])
    }
  }

  const pastaIndice = mkdtempSync(join(tmpdir(), 'mentor-revisao-index-'))
  const indice = join(pastaIndice, 'index')
  const env = { GIT_INDEX_FILE: indice }
  let arvore = ''
  const arquivosOrdenados = [...candidatos].sort()
  try {
    const leitura = git(raiz, ['read-tree', base], env)
    if (!leitura.ok) throw new Error(`Não foi possível criar retrato a partir da base ${base.slice(0, 12)}.`)
    const before = new Map<string, string | null>()
    for (const caminho of arquivosOrdenados) {
      const p = join(raiz, caminho)
      try { before.set(caminho, hashSha256(lstatSync(p).isSymbolicLink() ? readlinkSync(p) : readFileSync(p))) } catch { before.set(caminho, null) }
      const add = git(raiz, ['add', '-A', '--', caminho], env)
      if (!add.ok) throw new Error(`Não consegui capturar ${caminho} no retrato temporário.`)
    }
    const writeTree = git(raiz, ['write-tree'], env)
    if (!writeTree.ok) throw new Error('Não foi possível gravar a árvore Git temporária da revisão.')
    arvore = writeTree.texto.trim()
    for (const caminho of arquivosOrdenados) {
      let depois: string | null = null
      try {
        const p = join(raiz, caminho)
        depois = hashSha256(lstatSync(p).isSymbolicLink() ? readlinkSync(p) : readFileSync(p))
      } catch { depois = null }
      if (before.get(caminho) !== depois) throw new Error(`O arquivo ${caminho} mudou durante a captura; execute preparar novamente.`)
    }
  } finally {
    rmSync(pastaIndice, { recursive: true, force: true })
  }

  const delta = git(raiz, ['diff', '--name-status', '-z', '--find-renames', base, arvore, '--', ...arquivosOrdenados])
  if (!delta.ok) throw new Error('Não foi possível comparar a base com o retrato capturado.')
  const mudancas = interpretarNameStatus(delta.bytes)
  const hashesBase = entradasDaArvore(raiz, base, arquivosOrdenados)
  const hashesAlvo = entradasDaArvore(raiz, arvore, arquivosOrdenados)
  const exclusoes = options.resolverArquivosGerados?.(arquivosOrdenados) ?? new Map<string, string | null>()
  const arquivos: ArquivoDoRetrato[] = []
  const patches: ArquivoPatch[] = []
  for (const item of mudancas) {
    const caminho = item.caminho
    const conteudo = hashesAlvo.get(caminho)
    const conteudoBase = hashesBase.get(item.anterior ?? caminho)
    const bin = conteudo ? git(raiz, ['cat-file', 'blob', conteudo.blob]) : null
    const patch = git(raiz, ['diff', '--no-ext-diff', '--no-color', '--find-renames', base, arvore, '--', ...(item.anterior ? [item.anterior] : []), caminho])
    if (!patch.ok) throw new Error(`Não foi possível extrair diff de ${caminho}.`)
    const ambiguidade = arquivosExternos.get(caminho)?.length
      ? `Commits externos também alteraram este arquivo: ${arquivosExternos.get(caminho)!.join('; ')}`
      : null
    arquivos.push({
      caminho,
      status: nomeStatus(item.status),
      modo: conteudo?.mode ?? null,
      sha256: bin ? hashSha256(bin.bytes) : null,
      sha256_base: conteudoBase ? hashSha256(git(raiz, ['cat-file', 'blob', conteudoBase.blob]).bytes) : null,
      ambiguidade,
      motivo_omissao: exclusoes.get(caminho) ?? null,
      caracteres: patch.texto.length,
    })
    if (!exclusoes.get(caminho)) patches.push({ caminho, texto: patch.texto })
  }

  const pasta = pastaAuditorias
  const id = proximoId(pasta)
  const existentes = readdirSync(pasta).filter((nome) => /^REV-\d+\.json$/.test(nome)).map((nome) => lerJson<RevisaoIncremental>(join(pasta, nome)))
  const anterior = existentes.filter((r) => r.tarefas.includes(tarefa.id)).sort((a, b) => Number(b.id.slice(4)) - Number(a.id.slice(4)))[0]
  const unidadeId = `CHG-${hashSha256([...selecionados].sort().join('\n') || `${tarefa.id}:${arvore}`).slice(0, 12)}`
  if (existentes.some((r) => r.unidade.id === unidadeId && r.estado !== 'desatualizada')) {
    const repetida = existentes.find((r) => r.unidade.id === unidadeId && r.estado !== 'desatualizada')!
    throw new Error(`Esta unidade de mudança já aparece em ${repetida.id}; reutilize esse registro em vez de duplicar o diff.`)
  }

  const requisitos = tarefas.flatMap((t) => t.plano.criterios_aceite.map((c, i) => {
    const e = c.evidencia
    return `${t.id} critério ${i + 1}: ${c.texto}${e ? ` · evidência: ${e.comando ?? 'sem comando'} (código ${e.codigo_saida ?? 'n/d'})${e.saida ? ` — ${e.saida.slice(0, 500)}` : ''}` : ''}`
  }))
  const evidenciasDeGate = tarefas.flatMap((t) => Object.entries(t.gates ?? {}).flatMap(([nome, g]) => g ?
    [`${t.id} gate ${nome}: ${g.rotulo}; comando=${g.comando ?? 'n/d'}; saída=${g.codigo_saida ?? 'n/d'}; log=${g.log_ref ?? g.evidencia_url ?? 'sem referência'}`] : []))
  const instrucoes = [
    'Revisão incremental do Mentor. Avalie somente o retrato, os critérios e o contexto fornecidos.',
    `Tarefas vinculadas: ${tarefas.map((t) => t.id).join(', ')}`,
    `Base: ${base} · árvore capturada: ${arvore} · unidade: ${unidadeId}`,
    'Não leia o repositório nem abra tarefas. Reporte achados concretos; o destino é decisão humana.',
    ...requisitos.map((r) => `Critério: ${r}`),
    ...evidenciasDeGate.map((g) => `Gate registrado: ${g}`),
  ]
  const regras = perguntasPorRisco(arquivosOrdenados)
  const introducao = [...instrucoes, ...regras.flatMap((r) => [`Regra: ${r.regra}`, `Pergunta: ${r.pergunta}`])]
  const pacotes = dividirEmPartes(introducao, patches)
  const partes: ParteDeRevisao[] = pacotes.map((p, i) => ({
    id: `${id}-P${String(i + 1).padStart(2, '0')}`,
    arquivo: `${id}-parte-${String(i + 1).padStart(2, '0')}.md`,
    caracteres: p.texto.length,
    arquivos: p.arquivos,
    lida: false,
  }))
  const registro: RevisaoIncremental = {
    schema: 'auditoria-incremental/1', id, estado: 'preparada',
    tarefas: tarefas.map((t) => t.id), tarefa_solicitada: tarefa.id,
    revisao_anterior: anterior?.id ?? null,
    preparada_em: agora().log, registrada_em: null,
    base, alvo: headSha, arvore_retrato: arvore,
    unidade: { id: unidadeId, commits: commits.map((c) => c.sha) },
    arquivos, regras, partes, veredito: null, nao_verificado: [], pendencias: [], contextos: [],
  }
  escreverJson(join(pasta, `${id}.json`), registro)
  const indexText = [
    `# ${id} · revisão incremental`, '',
    `Estado: ${registro.estado} · tarefa: ${tarefa.id} · unidade: ${unidadeId}`,
    `Base: ${base} · árvore imutável: ${arvore} · candidato HEAD: ${headSha}`,
    `Commits únicos: ${commits.length} · arquivos: ${arquivos.length} · partes: ${partes.length}`,
    '', '**Inventário**', '',
    '| Arquivo | Estado | SHA-256 capturado | Situação |', '| --- | --- | --- | --- |',
    ...arquivos.map((a) => `| \`${a.caminho}\` | ${a.status} | ${a.sha256 ?? 'removido'} | ${a.ambiguidade ?? 'delta isolado'} |`),
    '', '**Regras selecionadas**', '',
    ...regras.map((r) => `- ${r.regra}: ${r.pergunta}`), '', '**Partes**', '',
    ...partes.map((p) => `- \`${p.arquivo}\` · ${p.caracteres} caracteres · ${p.arquivos.join(', ') || 'sem diff'}`),
    '', 'Leia cada parte necessária e preencha no JSON o veredito, as limitações e as pendências. Não declare aprovação completa se alguma parte ou arquivo ambíguo não foi examinado.',
  ].join('\n')
  if (indexText.length > LIMITE_PACOTE_REVISAO) throw new Error('Índice ultrapassou o teto de 30.000 caracteres.')
  escreverTexto(join(pasta, `${id}-dossie.md`), indexText)
  pacotes.forEach((p, i) => escreverTexto(join(pasta, partes[i]!.arquivo), p.texto))
  return registro
}

export function obterContextoAdicional(raiz: string, pastaAuditorias: string, id: string, arquivo: string, motivo: string): string {
  if (!/^REV-\d{3,}$/.test(id)) throw new Error('ID de revisão inválido.')
  if (!motivo.trim()) throw new Error('Informe --motivo com a pergunta que este contexto deve responder.')
  const conteudo = validarCaminhoContextual(raiz, arquivo)
  const revisao = lerJson<RevisaoIncremental>(join(pastaAuditorias, `${id}.json`))
  if (revisao.schema !== 'auditoria-incremental/1') throw new Error(`${id} não é uma revisão incremental.`)
  const entrada = [`# Contexto adicional para ${id}`, '', `Arquivo: ${arquivo}`, `Pergunta: ${motivo}`, `SHA-256: ${hashSha256(conteudo)}`, '', '```', conteudo, '```'].join('\n')
  if (entrada.length > LIMITE_CONTEXTO) throw new Error(`Contexto completo excede ${LIMITE_CONTEXTO} caracteres; peça um arquivo menor.`)
  revisao.contextos.push({ arquivo, motivo, sha256: hashSha256(conteudo), caracteres: entrada.length, gerado_em: agora().log })
  escreverJson(join(pastaAuditorias, `${id}.json`), revisao)
  const destino = `${id}-contexto-${String(revisao.contextos.length).padStart(2, '0')}.md`
  escreverTexto(join(pastaAuditorias, destino), entrada)
  return destino
}

export function registrarRevisaoIncremental(raiz: string, pastaAuditorias: string, id: string): number {
  if (!/^REV-\d{3,}$/.test(id)) throw new Error('ID de revisão inválido.')
  const caminho = join(pastaAuditorias, `${id}.json`)
  const r = lerJson<RevisaoIncremental>(caminho)
  const erros: string[] = []
  if (r.schema !== 'auditoria-incremental/1') throw new Error(`${id} não é uma revisão incremental.`)
  if (r.registrada_em) erros.push(`já registrada em ${r.registrada_em}`)
  if (!r.veredito || !(['APROVADO', 'REPROVADO', 'PARCIAL'] as string[]).includes(r.veredito)) erros.push('veredito ausente ou inválido')
  if (r.partes.some((p) => !p.lida)) erros.push('há partes não marcadas como lidas')
  if (r.arquivos.some((a) => !a.motivo_omissao && !r.partes.some((p) => p.arquivos.includes(a.caminho)))) erros.push('há arquivos sem parte de diff nem motivo de omissão')
  if (r.pendencias.some((p) => !p.descricao?.trim() || !['bloqueia', 'recomendacao', 'observacao'].includes(p.nivel) || p.destino || p.ref)) erros.push('há pendência incompleta ou com destino preenchido')
  if (r.pendencias.some((p) => p.nivel === 'bloqueia') && r.veredito === 'APROVADO') erros.push('APROVADO é incompatível com achado bloqueante')
  if (r.veredito === 'REPROVADO' && !r.pendencias.some((p) => p.nivel === 'bloqueia')) erros.push('REPROVADO exige ao menos um achado bloqueante')
  if (r.arquivos.some((a) => a.ambiguidade) && (r.veredito !== 'APROVADO COM RESSALVAS' && r.veredito !== 'REPROVADO' || !r.nao_verificado.length)) erros.push('arquivos ambíguos exigem veredito com ressalvas/reprovado e limitação explícita')
  if (erros.length) { console.error(`Não foi possível registrar ${id}: ${erros.join('; ')}.`); return 1 }
  for (const a of r.arquivos.filter((x) => !x.motivo_omissao)) {
    let atual: string | null = null
    try { const p = join(raiz, a.caminho); atual = hashSha256(lstatSync(p).isSymbolicLink() ? readlinkSync(p) : readFileSync(p)) } catch { atual = null }
    if (atual !== a.sha256) {
      r.estado = 'desatualizada'; escreverJson(caminho, r)
      console.error(`${id} está desatualizada: ${a.caminho} mudou desde a captura. Prepare uma nova revisão.`)
      return 1
    }
  }
  r.pendencias.forEach((p, i) => { p.id = `${id}-${p.nivel === 'bloqueia' ? 'B' : p.nivel === 'recomendacao' ? 'R' : 'O'}${String(i + 1).padStart(2, '0')}`; p.destino = null; p.ref = null; p.resolvida_em = null })
  r.registrada_em = agora().log
  r.estado = r.veredito === 'APROVADO COM RESSALVAS' ? 'parcial' : r.veredito === 'APROVADO' ? 'aprovada' : 'reprovada'
  escreverJson(caminho, r)
  console.log(`${id}: ${r.veredito} · ${r.tarefas.join(', ')} · ${r.pendencias.length} achado(s)`)
  return 0
}
