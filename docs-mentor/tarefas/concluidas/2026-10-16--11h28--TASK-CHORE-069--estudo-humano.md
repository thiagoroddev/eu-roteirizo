# TASK-CHORE-069 · Mentor: task finalizar integra a tarefa (merge de origin/main e main no ramo, fast-forward na pasta principal, push, conferência pelo conteúdo de que nada fica de fora, encerrar processos do worktree, apagar worktree e ramo) e recusa apagar o que não estiver na main; contexto.json declara que 'pode fechar' inclui o push, resolvendo a divergência entre núcleo e AGENTS.md

## Plano (Portão 1)

**Origem.** Investigação de 16/10/26 (épico TASK-CHORE-067). Hoje o `finalizar` só fecha a tarefa no ramo, e o commit, o merge, o push e a limpeza ficam a cargo da IA. A autorização de push já estava no `contexto.json` (`quem_aprova`) desde 03/10, e mesmo assim a CHORE-058 parou antes do push em 08/10: regra em texto não bastou.

**Aprovação.** O operador aprovou em 16/10/26 ("pode iniciar por aqui") e escolheu "o finalizar integra". Decisões tomadas pelas recomendações: `--commit` obrigatório; épico finalizado na pasta principal; processos identificados por `/proc` no Linux.

**Fluxo do `task finalizar <ID> --commit "<tipo>(<ID>): ..."` num worktree de tarefa.**
1. Conferências: acha a pasta principal; ela precisa estar na `main` e limpa.
2. Traz `origin/main` e `main` para o ramo. Conflito em gerado se resolve pelo `resolver-gerados`; conflito em código faz `merge --abort` e para, com a tarefa ainda em execução.
3. Checagens de hoje, fechamento e um commit com a mensagem dada.
4. Fast-forward na pasta principal e push, com nova tentativa se a origin andou.
5. Confere que o ramo está na `main` e na `origin/main`; encerra os processos da pasta (nunca a própria sessão); apaga o worktree e o ramo.
6. Tarefa concluída e ainda não integrada: rodar `finalizar` de novo retoma a partir do passo 4.

**Arquivos.**
- `.mentor/scripts/integracao.ts` (novo).
- `.mentor/scripts/cmd-tarefa.ts`.
- `.mentor/esquemas/contexto.json` e `docs-mentor/contexto.json`: `versionamento.fechar_inclui_push`.
- `.mentor/processos/entrega.md` e `AGENTS.md`.
- Testes C069 e registro.

**Critérios.** C069-1 a C069-7, mais o fechamento desta própria tarefa pelo `finalizar` novo.

## Decisoes tomadas
- A integração fica num módulo próprio (`.mentor/scripts/integracao.ts`), testável em repositórios git temporários. O `finalizar` só chama as funções na ordem certa.
- Antes de trazer a main, o pendente do worktree vira um commit `wip(<ID>)`, e só quando a main tem algo novo: um merge sobre alterações não commitadas pode ser recusado. Depois do merge, as checagens de sempre (incluindo a de gates rodados antes de o código mudar) decidem se dá para fechar.
- Reaproveitei o `principalAFrente()` do `task retomar`, com um `fetch` antes.
- A pasta principal é conferida só nos arquivos rastreados (`--untracked-files=no`): arquivo solto não indica outra sessão editando, e o fast-forward avisa se algum fosse sobrescrito.
- Processos: o processo atual e seus ancestrais (lidos em `/proc/<pid>/stat`, ou no `ps`) nunca são encerrados; os outros recebem SIGTERM e, depois de 2 s, SIGKILL.
- Sem push (`fechar_inclui_push` desligado ou sem remoto), o worktree e o ramo ficam, porque só a pasta principal teria a tarefa.
- O `AGENTS.md` (passos 4 e 5) e o `processos/entrega.md` descrevem o comando único.

## O que nao foi feito, e por que
- Os bloqueios ao abrir tarefa (concluída e não integrada, posse órfã, `task nova` fora da pasta principal, repositório sem remoto) e a lista das abertas ficam para a TASK-CHORE-070.
- A tabela dos portões do núcleo não foi mudada: o projeto declara `fechar_inclui_push`, e a mudança no núcleo fica anotada para o pacote.

## Testes de descoberta
O teste do processo (C069-5) mostrou que o `sleep` lançado pelo próprio teste é filho do processo de teste, mas não ancestral dele. Por isso o filtro preserva só os ancestrais, e não a árvore toda.

## Aprendizados
Regra escrita no `contexto.json` não impediu o trabalho órfão; virou comando. Uma "definição de pronto" verificável vale mais que uma instrução a lembrar.

## Roteiro Sugerido de Validacao Manual (Usuario)
Não se aplica (melhoria do mentor). Prova de uso: esta própria tarefa é fechada pelo `finalizar` novo, e o resultado aparece na linha final ("concluida, integrada em main e enviada").

## Desfecho e Validacao Real
Módulo de integração e `finalizar` integrando implementados; testes do mentor C069-1 a C069-7 aprovados. O fechamento desta tarefa é o primeiro uso real do comando. Portão 2 autorizado pelo operador em 16/10/26 ("pode fechar").
