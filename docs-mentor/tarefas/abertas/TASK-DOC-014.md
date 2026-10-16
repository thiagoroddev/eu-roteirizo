# TASK-DOC-014 · Decidir o destino de __utilidades-back-office__/or-tools-server.md, sem commit desde 08/10, que só tem o comando local para subir o servidor OR-Tools com o Python do valhalla-teste: documentar no README do routing-lab de forma portável ou descartar

<!-- mentor:plano:inicio -->
## Plano técnico (Portão 1)

`__utilidades-back-office__/or-tools-server.md` está sem commit na pasta principal desde 08/10 e só tem um comando: subir `providers/ortoolsServer.py` na porta 5050 com o Python do `valhalla-teste` (caminho desta máquina). O laboratório procura o serviço em `127.0.0.1:5050` (`providers/ortoolsClient.ts`), e o README já ensina a montar o Python com OR-Tools para os testes (seção 2.5), mas não diz como subir o servidor para a interface.

**Mudança:** nova seção 2.6 no `__utilidades-back-office__/routing-lab/README.md` com o comando portável, usando o Python da seção 2.5 (a porta 5050 é o padrão do servidor e do cliente), e descarte do arquivo solto.

**Critérios:** o README diz como subir o servidor na porta 5050 sem caminho de máquina; o arquivo solto deixa de existir.

**Validação:** documentação; `mentor verificar` e leitura. Sem gate de produto aplicável.

**Portão 1: plano aprovado pelo operador em 15/10/2026.** Execução passada para outra sessão (contexto da sessão anterior extenso): retomar com `node mentor.mjs task retomar TASK-DOC-014` neste worktree.
<!-- mentor:plano:fim -->

## Decisoes tomadas
Pendente.

## O que nao foi feito, e por que
Pendente.

## Testes de descoberta
Pendente.

## Aprendizados
Pendente.

## Roteiro Sugerido de Validacao Manual (Usuario)
Ler a seção 2.6 do README do laboratório e, se quiser, subir o servidor pelo comando dela e ver o laboratório mostrar o OR-Tools como disponível.

## Desfecho e Validacao Real
Pendente.
