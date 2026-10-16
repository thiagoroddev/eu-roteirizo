# TASK-CHORE-066 · Integrar na main o ramo task/TASK-CHORE-058 (TASK-CHORE-058 e TASK-CHORE-055 concluídas em 08/10 e nunca mergeadas: habilidades do mentor de segurança, privacidade e observabilidade) e depois remover o worktree plan-2026-10-08-chore-055 e os ramos já integrados

## Plano (Portão 1)

**Origem.** O ramo `task/TASK-CHORE-058` tem dois commits de 08/10/26 que nunca entraram na main. O `337ff38` é a CHORE-058: cria as skills `seguranca-privacidade` e `observabilidade-logs`, os gatilhos em `.mentor/scripts/revisao-incremental.ts`, a tabela em `.mentor/processos/revisao.md` e os testes C058-1 e C058-2. O `3fcff22` é a CHORE-055 e fecha o épico de habilidades. O ramo está 61 commits atrás da main. O ramo `plan/2026-10-08-chore-055` não tem nenhum commit fora da main. Os dois worktrees estão limpos.

**Simulação (`git merge-tree`).** Há três conflitos, todos aditivos:
- `docs-mentor/contexto.json`: só contagens de tarefas. Mantenho a main e regenero.
- `docs-mentor/melhorias-do-pacote.md`: a main acrescentou CHORE-061 e CHORE-062, e o ramo acrescentou CHORE-058. Ficam as três.
- `docs-mentor/patches-do-pacote.json`: idem. A seguir, `patch registrar` consolida numa entrada por arquivo `revisao-incremental.ts` e `processos/revisao.md`, que já têm entrada da main.

O resto é mesclado automaticamente, incluindo `revisao.md`, `.mentor-skills.json` e `melhorias-do-pacote.test.ts`, que mudaram nos dois lados.

**Passos.**
1. Neste worktree: `git merge task/TASK-CHORE-058` e resolver os três conflitos como descrito.
2. `node mentor.mjs resolver-gerados` e `node mentor.mjs gerar`.
3. `node mentor.mjs patch registrar` para os arquivos do `.mentor/` cujo digest mudou com o merge.
4. Validar com `npx vitest run docs-mentor/melhorias-do-pacote.test.ts`, `node mentor.mjs verificar`, `node mentor.mjs patch` e `node mentor.mjs doctor`.
5. Portão 2. Depois: `merge --ff-only` na main, push, e remoção dos worktrees `task-TASK-CHORE-058` e `plan-2026-10-08-chore-055` e dos ramos `task/TASK-CHORE-058`, `plan/2026-10-08-chore-055` e `task/TASK-CHORE-066`, conferindo antes com `git branch --merged main`.

**Alternativas.** Escolhi o merge porque preserva commits e datas, e o doctor reconhece as tarefas pela ancestralidade. O cherry-pick reescreve hashes, e descartar perderia trabalho testado.

**Proporcionalidade.** Pediram integrar. Proponho só o merge, a resolução e a limpeza, sem artefato novo.

**Aprovação.** Portão 1 aprovado pelo operador em 16/10/26 ("sim").

**Validação.** É melhoria do mentor (§2): não usa os gates do produto nem validação manual.

## Decisoes tomadas
PREENCHER: o que foi decidido durante a execucao, e por que

## O que nao foi feito, e por que
PREENCHER: escopo recusado, adiado, ou impossivel agora

## Testes de descoberta
PREENCHER: bordas que so apareceram ao implementar e viraram teste. "Nenhuma" e' resposta

## Aprendizados
PREENCHER: o que a proxima tarefa deveria saber. "Nada" e resposta legitima

## Roteiro Sugerido de Validacao Manual (Usuario)
PREENCHER: o que ja esta pronto para testar e sugestoes de passos praticos para o operador verificar no app (orientativo/sem bloqueio em prototipo)

## Desfecho e Validacao Real
PREENCHER: resultado da validacao manual e comportamento real observado no app, armadilhas de ambiente/concorrencia/UX e conclusao dos gates
