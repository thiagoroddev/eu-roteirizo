import { extrairCaminhosDeclarados } from './arquivos.ts'
import type { Tarefa } from './tipos.ts'

/**
 * As categorias em que `processos/tarefa.md` torna a validacao manual obrigatoria.
 *
 * ⚠️ **Fonte unica.** Havia tres copias da mesma expressao: duas no `cmd-tarefa.ts` (validar e
 * finalizar) e uma no dossie, que esquecia SPIKE. Nenhuma reconhecia UI, e a taxonomia do processo
 * poe tela como a primeira linha da tabela: tarefa de tela dispensava a validacao com qualquer motivo.
 */
export type CategoriaSensivel =
  | 'persistencia'
  | 'calculo'
  | 'ui'
  | 'regra de negocio'
  | 'nao funcional'
  | 'spike'
  | 'seguranca'
  | 'autorizacao'
  | 'gates_e_execucao'

const PERSISTENCIA = /schema|migration|migra[cç][aã]o|persist|banco|db_|indexeddb|storage/i
const CALCULO = /c[aá]lcul|algor[ií]tm|f[oó]rmula|heur[ií]stic/i
const UI_PALAVRAS = /(^|[^\p{L}])(ui|tela|telas|interface|componente|componentes|layout|css|frontend)([^\p{L}]|$)/iu
const UI_ARQUIVOS = /\.(tsx|jsx|vue|svelte|css|scss|sass|less|html)$/i
const SEGURANCA = /seguran[cç]a|vulnerabilidade|criptografia|hash|sanitiz/i
const AUTORIZACAO = /autentica[cç][aã]o|autoriza[cç][aã]o|permiss[aã]o|senha|token|credentials|auth|credencial/i
const GATES_EXECUCAO = /gate|executor|cmd-gate|pre-push|hook/i
const NEGACAO = /(?:^|[^\p{L}])(sem|n[aã]o|nenhum[a]?|jamais)(?=[^\p{L}]|$)/iu

/** A negação vale até o fim da frase. Vírgula não corta: "sem fórmula ou persistência" nega os dois. */
function trechoNegado(texto: string, indice: number): boolean {
  const antes = texto.slice(0, indice)
  const corte = Math.max(antes.lastIndexOf('.'), antes.lastIndexOf(';'), antes.lastIndexOf('\n'), antes.lastIndexOf('!'), antes.lastIndexOf('?'))
  return NEGACAO.test(antes.slice(corte + 1))
}

/** Casa o padrão só quando a menção não está numa frase que a nega. */
function casaAfirmado(texto: string, regex: RegExp): boolean {
  const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`)
  for (const achado of texto.matchAll(re)) {
    if (achado.index !== undefined && !trechoNegado(texto, achado.index)) return true
  }
  return false
}

export function categoriasSensiveis(t: Tarefa): CategoriaSensivel[] {
  const prosa = `${t.titulo}\n${t.plano.muda.join('\n')}\n${t.plano.impacto ?? ''}`
  const caminhos = extrairCaminhosDeclarados(t.plano.muda)
  const categorias: CategoriaSensivel[] = []
  if (casaAfirmado(prosa, PERSISTENCIA) || caminhos.some((c) => PERSISTENCIA.test(c))) categorias.push('persistencia')
  if (casaAfirmado(prosa, CALCULO) || caminhos.some((c) => CALCULO.test(c))) categorias.push('calculo')
  if (casaAfirmado(prosa, UI_PALAVRAS) || caminhos.some((c) => UI_ARQUIVOS.test(c))) categorias.push('ui')
  if (casaAfirmado(prosa, SEGURANCA) || caminhos.some((c) => SEGURANCA.test(c))) categorias.push('seguranca')
  if (casaAfirmado(prosa, AUTORIZACAO) || caminhos.some((c) => AUTORIZACAO.test(c))) categorias.push('autorizacao')
  if (casaAfirmado(prosa, GATES_EXECUCAO) || caminhos.some((c) => /cmd-gate|executor-gates|cmd-hooks|\.githooks/i.test(c))) {
    categorias.push('gates_e_execucao')
  }
  if (t.tipo === 'RN') categorias.push('regra de negocio')
  if (t.tipo === 'RNF') categorias.push('nao funcional')
  if (t.tipo === 'SPIKE') categorias.push('spike')
  return categorias
}

/** Regra 4 do auditor: calculo e persistencia exigem revisao humana, nao so' validacao. */
export function tocaRegra4(categorias: CategoriaSensivel[]): boolean {
  return categorias.some((c) => c === 'persistencia' || c === 'calculo' || c === 'regra de negocio' || c === 'nao funcional')
}

export const MOTIVO_MINIMO_DE_DISPENSA = 30
