# TASK-CHORE-051 · F4 da CHORE-047: revisao de task, registro e trava do fechamento

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

**Pedido:** parte do rascunho `docs-mentor/rascunhos/planejamentos/2026-10-06--revisao-de-task.md` ("gravada na tarefa como
evidencia, como um gate"), separada da F3 (TASK-CHORE-050) para cada fatia caber no tamanho.

### Desenho

- `task revisar <ID> --registrar <arquivo.json>` (no `cmd-revisar.ts` da F3) aceita no maximo 5 achados. Cada um com
  nivel (`bloqueante`, `recomendacao` ou `observacao`, os nomes de `processos/revisao.md`), arquivo, linha, problema,
  sugestao e destino (corrigir na tarefa, divida tecnica, tarefa nova ou descartar, com motivo).
- Grava em `tarefa.revisao_de_task`: data, `commit_base`, digest do diff (`fingerprint.ts`), duracao, linhas
  adicionadas, o que foi carregado, camada mecanica e achados.
- `task finalizar`: tarefa Standard ou Strict que toca codigo do produto, sem revisao ou com revisao vencida (o diff
  mudou depois), **avisa em perfil prototipo e barra em perfil estrito** (`politica-rigor.ts`). Achado bloqueante sem
  destino barra nos dois. Light e melhoria exclusiva do mentor ficam dispensadas.

### O que muda

| Arquivo | Mudanca |
|---|---|
| `.mentor/scripts/cmd-revisar.ts` | `--registrar` com validacao e gravacao |
| `.mentor/scripts/cmd-tarefa.ts` | trava do `finalizar` por perfil |
| `.mentor/scripts/tipos.ts`, `.mentor/esquemas/tarefa.json` | campo `revisao_de_task` |
| `.mentor/processos/tarefa.md` | uma linha: revisao de task antes do Portao 2 em Standard e Strict |
| `docs-mentor/melhorias-do-pacote.md`, `.test.ts`, `patches-do-pacote.json` | registro, testes C051, patches |

### Criterios de aceite

1. `--registrar` recusa mais de 5 achados, nivel invalido e achado incompleto, e grava com o digest (C051-1).
2. Trava do `finalizar` por perfil, com revisao vencida e bloqueante sem destino; Light e melhoria do mentor
   dispensadas (C051-2).

### Alternativas consideradas

| Pratica | Pegaria o caso? | Custo |
| :-- | :-- | :-- |
| So mostrar a revisao, sem gravar | Nao: o achado some com a conversa | Nenhum, sem efeito |
| Gravar como gate (`task gate`) | Parcial: gate e comando com codigo de saida; revisao e julgamento | Mistura evidencia de comando com parecer |
| Campo proprio com digest do diff (esta proposta) | Sim, e detecta revisao vencida | Um campo e uma trava |

### Proporcionalidade, impacto e avaliacao

- **Problema canonico:** evidencia de revisao vinculada ao conteudo revisado (invalidacao por digest).
- **Proporcionalidade:** pediram que a revisao valesse antes do Portao 2; proponho um campo de evidencia e uma trava
  por perfil, sem arquivo novo.
- **Impacto:** esquema da tarefa e `finalizar`. Em prototipo so avisa; nenhuma tarefa aberta fica bloqueada. Nenhum
  codigo do produto muda.
- **Discordancia:** revisao vencida por qualquer mudanca no diff pode pedir revisao nova por ajuste pequeno; aceitavel
  em prototipo, onde so avisa.
- **Riscos:** conflito com a F2 em `cmd-tarefa.ts` (comeca depois de F2 e F3 integradas); atualizacao do pacote
  sobrescrever (teste e patches).
- **Reuso:** `fingerprint.ts`, `politica-rigor.ts`, `localizarArquivoDaTarefa` e gravacao atomica de
  `executor-gates.ts`, `cmd-revisar.ts` da F3.
- **Avaliacao:** planejamento baixo (contrato definido pela F3; economico, baixo); execucao moderada (o `finalizar` tem
  muitas travas; geral, medio). Esforco P/M.
<!-- mentor:plano:fim -->

## Revisão do plano (06/10/26)

Depois da CHORE-050, o mantenedor aprovou ("1-ok 2-ok") dois ajustes vistos no uso, e esta fatia levou um terceiro
apontado na revisão da 050:

1. **RNF com sinais:** `contexto.revisao_de_task.rnf` dá a cada RNF os pacotes ou arquivos da área dele. Neste projeto:
   RNF-15 (roteamento), RNF-16 (empacotamento TWA) e RNF-17 (cobrança). RNF-20 (LGPD) e RNF-21 (logs) ficam sem sinais e
   aparecem sempre, porque valem para qualquer código com I/O ou dado pessoal.
2. **Inventário de reuso mais curto:** agrupado por pasta, só os nomes dos arquivos (102 arquivos em poucas linhas).
3. **`montarPacote`** separa a montagem do texto da impressão, e a decisão do fechamento virou a função pura
   `faltasDaRevisao`.

Arquivos a mais no `plano.muda`: `.mentor/esquemas/contexto.json`, `docs-mentor/contexto.json` e
`.mentor/processos/revisao.md`.

## Desfecho e Validação Real

**Comportamento observado:**

- `node mentor.mjs task revisar TASK-CHORE-051` listou os 6 arquivos com as faixas de linhas novas. Nos RNFs, só
  mostrou o RNF-20 e o RNF-21; o 15, o 16 e o 17 ficaram de fora, porque a tarefa não toca roteamento, TWA nem cobrança.
  O inventário saiu agrupado por pasta.
- `task revisar TASK-CHORE-051 --registrar <json>` gravou a revisão desta própria tarefa: 6 arquivos, 2 observações
  descartadas com motivo (o registro remonta o pacote, cerca de 3 s; a linha 0 é aceita), o digest do código e os 6
  arquivos como "não conferidos" pelo lint.
- Esta tarefa só muda `.mentor/` e registros do `docs-mentor/`: é melhoria exclusiva do mentor, e o `finalizar` não
  cobra a revisão dela.

**Armadilhas e aprendizados:**

- No teste, o JSON da tarefa na raiz do repositório temporário entrava no escopo como arquivo novo. Fica em
  `docs-mentor/`, que a revisão exclui.
- O perfil deste projeto é `enxuto`: a falta de revisão só avisa. Barrar fica para o perfil `estrito`.
- O `patches-do-pacote.json` guarda uma tarefa por arquivo, então cinco arquivos passaram a apontar só para a 051. Já
  anotado na entrada da 049 em `melhorias-do-pacote.md`.

**Gates:** melhoria exclusiva do mentor (núcleo §2 e §7), sem os gates do produto. Evidência própria:

- `npx vitest run docs-mentor/melhorias-do-pacote.test.ts`: 26 de 26 (inclui C051-1 a C051-5).
- `tsc --noEmit --strict` avulso sobre `cli.ts` e o que ele importa: nenhum erro nos arquivos tocados.
- `node mentor.mjs verificar`: APROVADO.

```json mentor:memoria
{
  "resultado": "A revisao de task fecha o circuito: task revisar --registrar grava ate 5 achados presos ao codigo pelo digest, e o finalizar avisa (barra no estrito) sem revisao ou com revisao vencida e barra bloqueante a corrigir com o codigo igual. RNF com sinais so aparecem quando a tarefa toca a area deles; inventario agrupado por pasta; montarPacote separado da impressao.",
  "aprendizados": [
    "A evidencia de revisao precisa ficar presa ao conteudo revisado (digest), senao a revisao velha vale para codigo novo",
    "RNF que vale para todo codigo (logs, dado pessoal) fica sem sinais; RNF de area (TWA, cobranca, roteamento) ganha sinais para nao virar ruido",
    "Decisao do fechamento em funcao pura (faltasDaRevisao) e testavel sem montar um finalizar inteiro"
  ],
  "limites_conhecidos": [
    "Perfil enxuto so avisa: a revisao nao e obrigatoria neste projeto",
    "A revisao e feita pela mesma sessao que escreveu o codigo; nao substitui a REV",
    "Os sinais dos RNF sao globs de caminho: area tocada sem caminho tipico nao e detectada"
  ]
}
```
