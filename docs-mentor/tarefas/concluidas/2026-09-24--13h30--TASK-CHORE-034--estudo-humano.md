# TASK-CHORE-034 · Corrigir falso bloqueio de REV para metadados do contexto

## Plano técnico

O push de `cae9c41`, com registros da AUD-005/006, foi barrado porque `docs-mentor/contexto.json` parecia ter mudado sua política sem uma tarefa revisada. Na realidade, `revisao_incremental_ativa` continuou `true`; a geração do arquivo apenas mudou a ordem das chaves do objeto `auditoria` e atualizou campos históricos. `conteudoAuditavel` já removia esses campos antes do hash, mas `JSON.stringify` preservava a ordem de inserção e produzia um hash diferente para o mesmo conteúdo semântico.

A correção é serializar recursivamente os objetos com chaves ordenadas após remover os campos históricos. A ordem dos arrays continua preservada porque pode representar prioridade ou sequência. Não se deve excluir `contexto.json` da revisão: uma mudança real em `revisao_incremental_ativa` ou outra regra precisa continuar sendo detectada. Nenhuma biblioteca nova é necessária.

Arquivos e passos:

1. `.mentor/scripts/revisao-incremental.ts`: criar serialização canônica local e usá-la em `conteudoAuditavel`.
2. `docs-mentor/melhorias-do-pacote.test.ts`: reproduzir em um repositório temporário um commit apenas com metadados e chaves reordenadas, que deve passar no pre-push; em seguida alterar uma regra real e exigir a recusa.
3. `docs-mentor/melhorias-do-pacote.md` e `docs-mentor/patches-do-pacote.json`: registrar a correção local e o teste para futura incorporação ao pacote.
4. `docs-mentor/tarefas/abertas/TASK-RF-024.json`: registrar a decisão do mantenedor de iniciar a fase de execução apenas após `TASK-RF-034`, que integra o motor e depende da validação `TASK-TEST-004`. `docs-mentor/tarefas/backlog.md` é a vista gerada do ciclo.

Critérios de aceite: o commit histórico da AUD-006 não requer REV pelo simples reordenamento de chaves; alteração real da política permanece bloqueada sem cobertura; a primeira fatia da execução fica condicionada ao motor integrado e validado. O risco principal é esconder uma mudança normativa por engano, coberto pelo segundo caso do teste.

## Decisões tomadas

A comparação semântica foi aplicada ao retrato de `contexto.json`, sem alterar o escopo dos demais arquivos. A condição da fase de execução foi expressa como dependência de `TASK-RF-034` em `TASK-RF-024`, para que a própria fila impeça antecipar essa fase.

## O que não foi feito, e por quê

Nenhuma revisão retroativa das 16 tarefas antigas foi aberta. O produto e o motor de roteirização não foram alterados nesta tarefa.

## Testes de descoberta

O replay com o commit real `cae9c41` confirmou o falso positivo anterior e passou a devolver lista vazia de problemas após a correção. O teste F11-5 também confirma que desligar `revisao_incremental_ativa` continua sendo uma mudança auditável.

## Aprendizados

Hash de JSON usado para decisão de processo precisa ignorar ordem de chaves de objetos, mas preservar a ordem de arrays. O comando de replay aceita apenas SHA Git completo; abreviações devem ser resolvidas antes.

## Desfecho e Validação Real

O teste dirigido F11-5 passou (1 teste), a checagem de tipos do Mentor passou e o lint terminou com zero erros e seis avisos já existentes em outros scripts. Reexecutei a verificação incremental sobre os commits reais `dc2804171a52266918a360522a4561fff472051e` e `cae9c41e1015b471f6e42c2664de3b2b683cf8cc`: o resultado foi `[]`, sem exigência de REV. A dependência da `TASK-RF-024` foi registrada para impedir iniciar execução antes da integração do motor validado. Não houve validação manual do aplicativo nem gates do produto, pois o código alterado é do próprio Mentor e a outra mudança é de ordem da reserva. O `mentor verificar` ainda aponta o teto anterior de `docs-mentor/contexto.md`, fora desta correção.
