# TASK-BG-037 · Esteira do GitHub: npm ci falha no npm 11.12.1 por allow-git=root no .npmrc (regressao da TASK-CHORE-040)

## Problema

Depois do envio da TASK-CHORE-040 (run 37165821709), a esteira do GitHub falhou no passo "Install
dependencies": `npm error code EALLOWGIT`, recusando
`mentor-agent@git+ssh://git@github.com/thiagoroddev/mentor-agent.git#31c96dd...`. Nada depois rodou
(tipos, lint, testes, build, audit). A esteira usa Node 25.9.0, que traz npm 11.12.1. Nessa versao,
`allow-git=root` recusa ate a dependencia git declarada no `package.json` da raiz; no npm 12 local o mesmo
valor deixa passar. A CHORE-040 so testou o npm 12. `allow-remote` o npm 11 nem conhece (aviso, sem erro).

## Plano tecnico

- `.npmrc`: `allow-git=root` vira `allow-git=all`, o padrao que o npm 11 ja tinha antes da CHORE-040; o
  lockfile continua travando o `mentor-agent` num commit. `allow-remote=root` fica: o npm 12 precisa dela
  para o `xlsx` do CDN da SheetJS, e o npm 11 a ignora.
- Comentario do `.npmrc` explica a diferenca entre as versoes.

## Decisoes tomadas

- Validar com a versao exata da esteira (`npx -y npm@11.12.1 ci`) e com o npm 12 local, nao so com o local.
- `all` em vez de outra forma de liberar so o `mentor-agent`: nao ha valor intermediario que funcione igual
  nas duas versoes, e `all` devolve o comportamento que a esteira tinha antes.

## O que nao foi feito, e por que

- Fixar a versao do npm na esteira: mudaria o workflow; a correcao no `.npmrc` basta para as duas versoes.

## Testes de descoberta

Nenhuma.

## Aprendizados

- Mudanca no `.npmrc` precisa ser testada na versao do npm da esteira (Node do `quality.yml`), nao so na
  local: a mesma chave tem semantica diferente entre npm 11 e 12.

## Roteiro Sugerido de Validacao Manual (Usuario)

Nao se aplica a tela. A confirmacao e a esteira do GitHub passar do "Install dependencies" depois do envio.

## Desfecho e Validacao Real

Reproduzido no worktree com o npm 11.12.1: `EALLOWGIT` com `allow-git=root`; com `allow-git=all`, 844
pacotes instalados. Com o npm 12 local tambem instala. Validacao manual dispensada (configuracao). A
confirmacao final e a esteira do GitHub apos o envio. Gates registrados no `.json` da tarefa.
