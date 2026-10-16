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
- `contexto.json`: fiquei com as contagens da main; o mentor as regenera.
- `melhorias-do-pacote.md`: as três entradas convivem em "Corrigidas aqui" (CHORE-062, CHORE-061 e CHORE-058, nessa ordem).
- `patches-do-pacote.json`: montado pelo conteúdo, e não pelo texto do conflito. Ficam todas as entradas da main mais as quatro que a CHORE-058 acrescentou, e o `patch registrar --tarefa TASK-CHORE-058 --teste "...C058-1 a C058-2"` consolidou `scripts/revisao-incremental.ts` e `processos/revisao.md` numa entrada cada. A referência é a CHORE-058, que fez a mudança de conteúdo; a CHORE-066 só integrou.
- Três asserções desatualizadas em `docs-mentor/melhorias-do-pacote.test.ts`, cada uma escrita sem conhecer o outro lado:
  - C050-3 (main): `src/services/routeStorage.ts` passa a carregar também `seguranca-privacidade`. É o efeito pretendido pela CHORE-058, que já faz o mesmo com `manifestStorage.ts`, pois os dois guardam endereços.
  - C058-2 (ramo): fixava as referências de `cmd-plano.ts` (CHORE-044) e `cmd-tarefa.ts` (RF-091) como estavam em 08/10. Agora confere que essas tarefas continuam no histórico da evidência, que era a intenção do teste.
  - C062-3 (main): procurava o texto literal `antes TASK-CHORE-050`. Com a CHORE-059 na frente do histórico, passou a ser um padrão: CHORE-050 em qualquer posição depois de `; antes `.

## O que nao foi feito, e por que
Nada além do plano. A remoção dos worktrees e dos ramos de origem fica para depois do push, como planejado.

## Testes de descoberta
Nenhum teste novo. Os três ajustes acima são as bordas que o merge revelou.

## Aprendizados
- Não resolver um conflito de JSON por regex depois de `git checkout -m`: o conflito recriado tem outro alinhamento, e a mesma regex partiu uma entrada ao meio (uma entrada sem `arquivo`). Montar a lista pelo conteúdo, a partir das duas versões, é determinístico.
- `patch registrar --tarefa <integradora>` sem `--teste` apaga a evidência própria e atribui a mudança a quem só integrou. Em integração, registrar com a tarefa de origem e a evidência dela.
- Testes de registro do mentor que fixam valores (referência de tarefa, texto exato de histórico) quebram em toda integração tardia. Conferir a propriedade (histórico preservado) é mais estável.

## Roteiro Sugerido de Validacao Manual (Usuario)
Não se aplica: melhoria do mentor (§2). Para conferir, se quiser: `node mentor.mjs task revisar` numa tarefa que toque `src/services/*Storage.ts` deve listar `seguranca-privacidade` entre as habilidades.

## Desfecho e Validacao Real
Merge de `task/TASK-CHORE-058` (`337ff38`, `3fcff22`) concluído no ramo `task/TASK-CHORE-066`. As skills `seguranca-privacidade` e `observabilidade-logs` estão em `.mentor/skills`, `.agents/skills` e `.claude/skills`, com os gatilhos em `revisao-incremental.ts` e as linhas na tabela de `processos/revisao.md`. A CHORE-058 e a CHORE-055 foram para as concluídas.

Validação (melhoria do mentor, sem gates do produto): `npx vitest run docs-mentor/melhorias-do-pacote.test.ts` passa (resultado registrado abaixo), `node mentor.mjs patch` mostra 39 patches válidos e nenhum duplicado, e `verificar` aprova; o `doctor` passou de 15 para 13 tarefas órfãs (as restantes são da TASK-CHORE-065). Portão 2 autorizado pelo operador em 16/10/26 ("pode").
