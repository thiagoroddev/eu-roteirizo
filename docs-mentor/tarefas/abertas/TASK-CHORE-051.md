# TASK-CHORE-051 · F4 da CHORE-047: revisao de task, registro e trava do fechamento

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

**Pedido:** parte do rascunho `docs-mentor/rascunhos/2026-10-06--revisao-de-task.md` ("gravada na tarefa como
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
