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
- Documentar em vez de descartar: o comando era a única instrução de como subir o servidor que a bancada procura, e o README só ensinava a montar o Python para os testes. A nova seção 2.6 reaproveita o Python da 2.5 (`/tmp/roteirizo-ortools`) no lugar do caminho do `valhalla-teste`.
- A seção diz o que o código faz e mais nada: servidor só em `127.0.0.1`, porta padrão 5050 em `providers/ortoolsServer.py` e em `providers/ortoolsClient.ts`, conferência por `GET /health`, e `ORTOOLS_SERVICE_URL` só no `lab:benchmark-ortools` (a bancada e o `lab:run` usam o endereço padrão).

## O que nao foi feito, e por que
- Não criei script npm para subir o servidor: o plano aprovado pedia só documentação, e o caminho do Python varia por máquina.

## Testes de descoberta
- Subi `providers/ortoolsServer.py` com o Python do `valhalla-teste` (OR-Tools 9.15.6755) na porta 5059, para não colidir com um servidor já no ar, e `curl /health` respondeu `{"status": "ok", "service": "ortools-local-bridge", "ortoolsAvailable": true, "version": "9.15.6755"}`. O servidor encerrou limpo.

## Aprendizados
- O endereço do OR-Tools só é configurável no benchmark; a bancada e o `lab:run` dependem da porta 5050 fixa no cliente.

## Roteiro Sugerido de Validacao Manual (Usuario)
Ler a seção 2.6 do README do laboratório e, se quiser, subir o servidor pelo comando dela e ver o laboratório mostrar o OR-Tools como disponível.

## Desfecho e Validacao Real
- Seção 2.6 adicionada em `__utilidades-back-office__/routing-lab/README.md`, sem caminho desta máquina. Comando e resposta do `/health` conferidos subindo o servidor de verdade (ver Testes de descoberta).
- `__utilidades-back-office__/or-tools-server.md` apagado da pasta principal; nunca teve commit, então não há histórico a remover.
- `node mentor.mjs verificar`: APROVADO. Mudança só de documentação: sem gate de produto aplicável, nenhum gate executado.
- Reporte obrigatório (§6): nada encontrado.
