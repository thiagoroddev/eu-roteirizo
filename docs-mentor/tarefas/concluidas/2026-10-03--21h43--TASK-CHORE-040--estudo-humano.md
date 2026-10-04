# TASK-CHORE-040 · Fluxo para varias IAs no mesmo projeto: uma tarefa por ramo em worktree propria, merge local na main e push sem PR, com o pode fechar autorizando commit, merge e push

## Pedido e decisao

O mantenedor quer varias IAs trabalhando no projeto ao mesmo tempo, uma tarefa por ramo, e ao terminar
commit, merge e push, sem depender de verificacao de PR no remoto. Pediu confirmacao de que e a melhor forma.

Resposta dada e aceita: a direcao esta certa, mas ramo sozinho nao isola, porque a pasta e compartilhada.
Na TASK-BG-035 outra sessao alterou `__utilidades-back-office__/valhalla/preparar.mjs` e apagou
`__utilidades-back-office__/AGENTS.md` na mesma pasta enquanto o trabalho estava num ramo proprio, e um
`git add -A` teria levado as mudancas dela para o commit errado. O isolamento vem do worktree (pasta por
tarefa). Decisoes do mantenedor (03/10/26): (1) o "pode fechar" do Portao 2 autoriza, para aquela tarefa,
fechar, commitar, fazer merge local na `main` e push; (2) registrar o fluxo no projeto.

## Plano tecnico

- `docs-mentor/contexto.json` (`versionamento`): `uma_tarefa_por_ramo: true`; `estrategia_de_ramos` com
  worktree por tarefa, tarefa criada na `main` e commitada antes do trabalho, integracao por merge local e
  push sem PR, `resolver-gerados` para conflitos em gerados; `revisao_antes_do_merge` sem PR;
  `quem_aprova` com a autorizacao unica no Portao 2 (autorizacao escrita, exigida pelo nucleo §1 para
  mudar a regra de autorizacao por ato).
- `.npmrc`: `allow-remote=root` e `allow-git=root`. O npm 12 recusa por padrao dependencia por URL
  (`xlsx` no CDN da SheetJS) e por git (`mentor-agent` no GitHub); sem isso cada worktree novo falha no
  `npm ci`. `root` libera so as declaradas na raiz, travadas por integridade no lockfile.
- `AGENTS.md`: paragrafo "Fluxo para Varias IAs no Mesmo Projeto", fora do bloco do nucleo, com o passo a
  passo que toda IA le: pasta principal sempre na `main` (so criar tarefa e integrar), worktree por tarefa
  (`npm ci` e `node mentor.mjs gerar` na pasta nova), integracao no worktree (`git merge origin/main` e
  `git merge main`, gates de novo) e `git merge --ff-only <ramo>` + `git push origin main` na pasta
  principal, depois apagar worktree e ramo.
- `.gitignore` e `.claude/skills/**` (incluidos com aprovacao do mantenedor depois da primeira bateria):
  `.claude/` inteira era ignorada, entao as copias das skills que o `verificar` exige nao existiam em
  clone novo, worktree novo nem na esteira do GitHub. A regra passa a `.claude/*` com excecao
  `!.claude/skills/`, como ja acontece com `.agents/skills`; `settings.local.json`, `launch.json` e o
  resto da config local continuam fora do git.

## Decisoes tomadas

- Regra de autorizacao no texto de `quem_aprova`, nao em campo novo: o esquema de `versionamento` tem
  campos fixos.
- Merge na `main` feito na pasta principal com `--ff-only`: um worktree nao consegue dar checkout na
  `main` aberta na pasta principal, e o fast-forward garante que a `main` recebe exatamente o que passou
  nos gates no worktree.
- Tarefa criada na `main` e commitada antes do worktree (esta propria tarefa nasceu assim, `1fdcfd5`): o
  gerador de ID olha arquivos e historico do git, entao duas sessoes que criam sem commitar pegam o mesmo
  numero.

- Achado que motivou a inclusao: a esteira do envio da TASK-BG-035 (run 37165124839) reprovou so no
  teste `docs-mentor/melhorias-do-pacote.test.ts > node mentor.mjs verificar ...`, por copia ausente em
  `.claude/skills`; os testes do laboratorio passaram la. Provavelmente a mesma causa das duas falhas
  anteriores da esteira na `main` (logs ja indisponiveis).
- Com as copias versionadas, o passo `node mentor.mjs gerar` saiu do roteiro do worktree no `AGENTS.md`.

## O que nao foi feito, e por que

- Nenhuma automacao para criar/remover worktree: os comandos do git bastam e o app do Claude Code ja cria
  worktree por sessao.
- `npm audit` com 5 vulnerabilidades altas segue sem tarefa (decisao pendente do mantenedor); a esteira do
  GitHub avisa, nao barra.

## Testes de descoberta

Nenhuma.

## Aprendizados

- Este proprio trabalho rodou no worktree `../eu-roteirizo-wt/chore-040-fluxo-varias-ias`: o `npm ci` sem
  flags falhou antes da mudanca no `.npmrc` (`EALLOWREMOTE` no xlsx) e passou depois, ja com o
  `mentor-agent` por SSH; e o `verificar` do worktree so passou depois do `mentor gerar` (copias das skills).

## Roteiro Sugerido de Validacao Manual (Usuario)

Nao se aplica a tela. Para conferir o fluxo: abrir uma nova sessao de IA para a TASK-BG-036 seguindo o
paragrafo do `AGENTS.md` (worktree proprio) enquanto outra sessao usa a pasta principal.

## Desfecho e Validacao Real

`npm ci` sem flags: falhou antes (`EALLOWREMOTE`), passou depois (844 pacotes, `mentor-agent` via SSH).
`node mentor.mjs verificar` aprova com o contexto e o `AGENTS.md` novos e, num checkout temporario do
estado final sem `mentor gerar`, tambem aprova (criterio 3). A confirmacao final vem da esteira do
GitHub depois do push. Validacao manual dispensada
(processo e configuracao, sem tela nem regra de produto). Gates registrados no `.json` da tarefa.
