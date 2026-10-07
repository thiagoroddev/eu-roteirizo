# TASK-CHORE-049 · F2 da CHORE-047: posse da vaga de execucao fora dos arquivos versionados

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

**Pedido (06/10/26):** fatia do epico CHORE-047, a partir da analise colada: "separar o historico da tarefa da
ocupacao do slot".

### Problema (conferido no codigo)

O `task iniciar` (`.mentor/scripts/cmd-tarefa.ts:395`) e o `task retomar` (`:727`) contam a vaga pelos JSON de
`docs-mentor/tarefas/abertas/` **da pasta atual** com `estado = em-execucao`. Esse estado e versionado pelo git, mas a
ocupacao da vaga e uma atividade local que muda antes do proximo merge:

- **Caso real (06/10/26):** a TASK-RF-085 foi pausada no worktree dela; a pasta principal e o worktree
  `task-bg-057` continuaram vendo a RF-085 `em-execucao` e recusaram iniciar a proxima fatia da BG-049. Foi preciso o
  commit `8e684f4` ("sincronizar pausa da tarefa na main"). O worktree `task-bg-057` seguiu com a copia antiga ate
  ser removido.
- O mesmo vale para o `doctor` (`cmd-doctor.ts:186`), que mostraria bloqueio, e para o aviso de planejamento do
  `task nova` (`cmd-tarefa.ts:199`).

### Desenho

**Onde vive:** `<git rev-parse --git-common-dir>/mentor/posse/`, a area que o git ja compartilha entre os worktrees do
mesmo repositorio. Fica fora do que e versionado e fora de qualquer worktree.

**Reserva:** um arquivo por tarefa, `<ID>.json`, criado com a flag `wx` (criacao exclusiva, a mesma tecnica do
`index.lock` do git). Guarda o worktree dono (git-dir absoluto, que e unico por worktree), o caminho, o ramo, a data e
a operacao (`iniciar` ou `retomar`).

**Limite por worktree** (decisao do mantenedor no Portao 2 da CHORE-048, 06/10/26: "cada uma pode fazer uma por
vez, as 3 pode executar a sua ao mesmo tempo"): com `worktree_por_tarefa` ligado, `limites.em_execucao` (continua 1)
conta so as reservas do proprio worktree. Cada worktree executa uma tarefa por vez, e worktrees diferentes executam ao
mesmo tempo. Sem `worktree_por_tarefa`, o limite vale para o repositorio inteiro, como hoje.

**Trava curta:** a regra "no maximo `limites.em_execucao` reservas" precisa ler e criar sem intervalo. Por isso
`reservar` e `liberar` rodam dentro de uma trava por `mkdir` atomico (`.trava/`, com pid e host do dono), segurada so
por milissegundos. Trava de processo morto no mesmo host e quebrada com aviso; trava viva espera alguns segundos e
depois falha dizendo quem segura.

**Ordem das operacoes, sem estado intermediario:**

- iniciar/retomar: reservar, depois gravar o JSON `em-execucao`. Se cair no meio, sobra uma reserva cujo JSON no
  worktree dono nao esta `em-execucao`: o diagnostico mostra "operacao interrompida". Rodar o mesmo comando de novo no
  mesmo worktree reaproveita a propria reserva.
- pausar, finalizar, cancelar e absorver: gravar o JSON, depois liberar. Se cair no meio, sobra reserva de tarefa que
  nao esta mais em execucao: o diagnostico mostra e manda `posse liberar`.

**Nada expira sozinho.** Reserva de worktree removido ("orfa") ou de operacao interrompida aparece no `doctor` e no
`posse listar` com o comando de recuperacao. So `node mentor.mjs posse liberar <ID> --motivo "..."` remove, e o
motivo vai para `historico.jsonl` na mesma pasta.

**JSON `em-execucao` sem reserva** (copia antiga herdada por merge ou por worktree criado antes da pausa) vira
divergencia informativa no `doctor`: nao ocupa vaga.

**Arvore de integracao:** com `contexto.versionamento.worktree_por_tarefa = true` (novo campo, ligado neste projeto),
`task iniciar` e `task retomar` recusam na pasta principal (git-dir igual ao git-common-dir) e mostram o
`git worktree add` do fluxo. Assim a main nunca recebe `em-execucao`.

**Migracao (registro ausente nao e "tudo livre"):** enquanto `posse/.iniciado` nao existe, `iniciar` e `retomar`
recusam e mandam rodar `node mentor.mjs posse migrar`. A migracao usa `descobrirWorktrees` (ja existe em
`worktrees.ts`) e, para cada tarefa `em-execucao` em qualquer worktree:

- reserva para o worktree cujo ramo contem o ID **e** cujo JSON esta `em-execucao`;
- se esse worktree diz que a tarefa nao esta em execucao, as outras copias sao antigas: nao reserva, so lista;
- se nenhum ramo contem o ID, recusa e pede `--dono <ID>=<caminho>`.

Hoje, neste repositorio, a migracao nao reserva nada: a RF-085 esta pausada no worktree dela e na main.

**Limites explicitos:** uma tarefa por vaga, um dono por tarefa; tarefas diferentes em worktrees diferentes, ate o
limite. Clones em outras maquinas ficam fora (a coordenacao e local ao repositorio).

### O que muda

| Arquivo | Mudanca |
|---|---|
| `.mentor/scripts/posse-de-execucao.ts` (novo) | trava, reservar, liberar, listar, diagnosticar, migrar, historico |
| `.mentor/scripts/cmd-tarefa.ts` | iniciar/retomar contam pelas reservas, recusam na arvore de integracao e reservam antes de gravar; pausar/finalizar/cancelar/absorver liberam; aviso do `task nova` pelas reservas |
| `.mentor/scripts/cli.ts` | `posse [listar]`, `posse migrar [--dono]`, `posse liberar <ID> --motivo` |
| `.mentor/scripts/cmd-doctor.ts` | contagem pelas reservas, por worktree e no total; copia antiga como atencao; orfa e interrompida com o comando de recuperacao |
| `.mentor/scripts/tipos.ts` e `.mentor/esquemas/contexto.json` | `versionamento.worktree_por_tarefa` |
| `.mentor/processos/trabalho-paralelo.md` | secao curta sobre a vaga (posse) e como recuperar; separa de "slot" fisico |
| `docs-mentor/contexto.json` | `worktree_por_tarefa: true`; `limites.em_execucao` continua 1, agora por worktree |
| `AGENTS.md` (parte do projeto, fora do bloco gerado) | fluxo de varias IAs: iniciar/retomar no worktree; pausar libera sem commit |
| `docs-mentor/melhorias-do-pacote.md`, `.test.ts`, `patches-do-pacote.json` | registro, testes C049, patches |

### Criterios de aceite

1. **Reproducao do incidente:** A iniciada no worktree 1; worktree 2 criado de um commit com A `em-execucao`; A
   pausada no worktree 1; B inicia no worktree 2 sem commit nem merge na main (C049-1).
2. **Limite por worktree e disputa:** processos reais concorrentes: so um assume a mesma tarefa; com limite 1, so
   uma de duas tarefas no mesmo worktree inicia; tres worktrees iniciam cada um a sua ao mesmo tempo (C049-2).
3. **Migracao:** recusa sem migrar; reserva pelo ramo com o ID; ignora copia antiga; recusa ambiguo sem `--dono`
   (C049-3).
4. **Sem expiracao silenciosa:** orfa e interrompida diagnosticadas; so `posse liberar --motivo` remove (C049-4).
5. **Arvore de integracao:** `task iniciar` recusa na pasta principal com `worktree_por_tarefa` (C049-5).

Os testes usam um repositorio git temporario com worktrees reais e processos `node` reais para a disputa.

### Discordancia

- **Nome:** "posse" ou "vaga de execucao", nao "slot". O `processos/trabalho-paralelo.md` ja chama de slot a pasta
  fisica do worktree (`slot-a`, `slot-b`).
- **Sem estado "transicao":** a ordem reservar/gravar e gravar/liberar ja deixa toda interrupcao detectavel pela
  divergencia entre reserva e JSON. Um terceiro estado seria mais um caso para recuperar.
- **Sem limite global:** com o limite por worktree, o numero de worktrees vira o teto real de execucoes simultaneas.
  Trabalho parado pela metade (guia ES-50) passa a se acumular por worktree; o `doctor` mostra o total do repositorio
  para isso ficar visivel.

### Alternativas consideradas

| Pratica | Pegaria o caso? | Custo |
| :-- | :-- | :-- |
| Sincronizar cada pausa na main (`8e684f4`) | So na main; worktrees antigos seguem errados | Commit administrativo por pausa |
| Iniciar so no worktree | Parcial: merge ainda traz estado de outra tarefa | Baixo; entra junto como regra |
| `proper-lockfile` (npm) | Sim para a trava | Dependencia nova para ~30 linhas do mesmo mkdir atomico |
| Lease com expiracao (heartbeat) | Libera sessao morta | Rejeitado: expira enquanto outra IA ainda escreve; sessao de IA nao tem processo vivo para heartbeat |
| Posse local no diretorio git comum (esta proposta) | Sim | Um modulo novo, sem dependencia |

### Proporcionalidade, impacto e avaliacao

- **Problema canonico:** exclusao mutua entre processos por trava consultiva (O_EXCL/mkdir) e separacao entre estado
  operacional local e historico versionado.
- **Proporcionalidade:** pediram eliminar o bloqueio indevido; proponho um modulo de posse local e a troca da contagem
  nos pontos que ja existem, sem servidor, dependencia nova ou cerimonia nova. O tamanho (G) vem de cobrir todas as
  saidas de `em-execucao` e a migracao; sem elas a reserva ficaria presa ou o registro vazio seria lido como livre.
- **Impacto:** CLI do mentor (iniciar, retomar, pausar, finalizar, cancelar, absorver, doctor, `posse`). Pasta nova
  em `.git/mentor/posse/`. Nenhum codigo do produto muda.
- **Riscos:** saida de `em-execucao` esquecida (diagnostico e testes); sistema de arquivos de rede sem mkdir atomico
  (fora do escopo); projeto sem migrar fica sem iniciar ate rodar `posse migrar` (intencional); atualizacao do pacote
  sobrescrever (teste e patches).
- **Decisoes:** regra do topo de `melhorias-do-pacote.md`; nucleo §2 (melhoria do proprio mentor); TASK-CHORE-040
  (fluxo de varias IAs).
- **Reuso:** `worktrees.ts` (`descobrirWorktrees`, `parsearPorcelainWorktrees`), pontos existentes de `cmd-tarefa.ts`,
  diagnostico de worktrees do `doctor`, `mentor patch registrar` (aceita arquivo novo).
- **Habilidades na execucao:** `test-design` (concorrencia com processos reais e git temporario).
- **Avaliacao:** planejamento moderado (profundidade de raciocinio; geral, medio); execucao alta (concorrencia e
  recuperacao; avancado, alto). Esforco M/G.
<!-- mentor:plano:fim -->

## Desfecho e Validação Real

**Comportamento observado:**

- `node mentor.mjs posse migrar`, rodado neste repositório a partir do worktree da tarefa, iniciou o registro em
  `.git/mentor/posse/` com uma posse só: a TASK-CHORE-049, neste worktree. A RF-085 (pausada) e o worktree do Codex
  ficaram de fora, como esperado. O `doctor` passou a mostrar "1 de 1 em execucao neste worktree (1 no repositorio)".
- O C049-1 reproduz o incidente: A iniciada e mergeada na `main` com o JSON `em-execucao`; um worktree novo herda essa
  cópia; com A pausada no worktree dela, B inicia no outro sem nenhum commit na `main`. O diagnóstico aponta a cópia
  velha de A (na `main` e no worktree de B) sem ocupar vaga.
- O C049-2 roda processos `node` reais ao mesmo tempo: três worktrees disputando a mesma tarefa (um vence), três
  tarefas no mesmo worktree com limite 1 (uma inicia) e dois worktrees, cada um com a sua (os dois iniciam).

**Armadilhas e aprendizados:**

- Antes da migração não há posse com que comparar: o primeiro diagnóstico chamava a própria CHORE-049 de "cópia
  antiga". Corrigido: cópias só são classificadas com o registro iniciado.
- O git não versiona pasta vazia: os worktrees do repositório de teste nasciam sem `tarefas/abertas/`. O teste
  cria um `.gitkeep`.
- Caminhos em `/run/media` e em `/tmp` passam por `realpath` antes de comparar worktree com reserva.
- `cancelar` e `absorver` vivem em `cmd-fila.ts`, que já é importado por `cmd-tarefa.ts`. Para não criar import
  circular, `cmd-fila.ts` chama `liberar` direto do módulo de posse.
- `tipos.ts` não precisou mudar (o plano previa): `versionamento` é lido como registro, igual aos outros campos dele.
- O `patches-do-pacote.json` guarda uma tarefa por arquivo; o patch do `cmd-tarefa.ts` passou da CHORE-044 para a
  CHORE-049. Anotado na entrada de `melhorias-do-pacote.md`.

**Gates:** a tarefa **não** conta como melhoria exclusiva do mentor: o parágrafo do fluxo de várias IAs no `AGENTS.md`
é instrução normativa do projeto, fora de `.mentor/` e dos registros de `docs-mentor/` (`escopoExclusivoDoMentor`).
O primeiro `task finalizar` recusou por isso (validação manual pendente e gate `testes` ausente) e pelo `cmd-fila.ts`
fora do `plano.muda`, que foi declarado. Valem as regras normais:

- `node mentor.mjs task gate TASK-CHORE-049 testes` (`npm run test`): APROVADO, saída 0, 37,5 s.
- Vermelho antes do verde (método tdd), por mutação: com a checagem de limite de `impedimentoDaReserva` desligada
  (`if (false && ...)`), o gate `testes --esperando-vermelho` falhou com saída 1, pego por C049-1 e C049-2 (e pela
  integridade do patch). Arquivo restaurado, o gate voltou a APROVADO (saída 0, 36,2 s).
- Validação manual: aprovada pelo mantenedor em 06/10/26 (`task validar --aprovado`).

Evidência própria do mentor:

- `npx vitest run docs-mentor/melhorias-do-pacote.test.ts`: 15 de 15 (inclui C049-1 a C049-5).
- `tsc --noEmit --strict` avulso sobre `cli.ts` e o que ele importa: nenhum erro em `posse-de-execucao.ts`,
  `cmd-tarefa.ts`, `cmd-fila.ts`, `cmd-doctor.ts` e `cli.ts`.
- `node mentor.mjs verificar`: APROVADO, 13 patches locais reconhecidos.

```json mentor:memoria
{
  "resultado": "A vaga de execucao virou posse local por tarefa em <git-common-dir>/mentor/posse/ (reserva wx dentro de trava por mkdir), contada por worktree com versionamento.worktree_por_tarefa; iniciar/retomar reservam antes de gravar, pausar/finalizar/cancelar/absorver liberam; a arvore de integracao recusa iniciar; posse migrar/listar/liberar e doctor com orfa, interrompida e copia velha. Registro migrado neste repositorio.",
  "aprendizados": [
    "Estado versionado (JSON em-execucao) nao serve para coordenar atividade local: chega velho por merge e por worktree criado antes da pausa",
    "Sem estado intermediario: a ordem reservar->gravar e gravar->liberar deixa toda interrupcao detectavel pela divergencia entre reserva e JSON do dono",
    "Diagnostico antes da migracao nao tem referencia: nao classificar copias enquanto o registro nao existe"
  ],
  "limites_conhecidos": [
    "Coordenacao local ao repositorio: clones em outras maquinas nao sao cobertos",
    "Sistema de arquivos sem mkdir atomico (rede) fora do escopo",
    "Sem limite global de execucoes: o numero de worktrees e o teto real"
  ]
}
```
