# TASK-CHORE-039 · Ajustar pre-push para tolerancia a imagens e stdin sem TTY

## Resumo da correcao
No hook de pre-push (`.mentor/scripts/cmd-hooks.ts`), foram corrigidos dois gargalos:
1. Em `lerRefsEnviadas()`, chamadas em ambientes não-TTY sem pipe ativo bloqueavam indefinidamente em `readFileSync(0, 'utf8')`. Foi adicionada verificação dos argumentos posicionais do Git (`<remoto> <url>`) e checagem de dados prontos em `fstatSync(0)`, retornando `null` quando chamado via CLI sem pipe.
2. Em `arquivoEhCodigo()`, arquivos de imagens e mídia (.png, .jpg, .svg, .webp, .pdf, etc.) eram classificados como código de produção, barrando o push indevidamente se houvesse arquivos locais na working tree. Foi adicionada a lista de extensões não-código.
3. Na verificação de consistência da working tree, a remoção prematura de espaços (`trim()`) antes do `slice(3)` da saída `git status --porcelain` cortava os primeiros caracteres dos caminhos de arquivos modificados; a leitura foi corrigida preservando as colunas exatas.

## Aprendizados ou armadilhas
No Windows e em subshells de ferramentas de IA/IDEs, `process.stdin.isTTY` frequentemente retorna `undefined` (falsy) mesmo quando não há pipe conectado, fazendo com que chamadas a descritores síncronos de leitura travem o thread do Node.js.

## Roteiro Sugerido de Validacao Manual (Usuario)
Dispensado por se tratar de melhoria restrita a `.mentor/` e `docs-mentor/` conforme o Núcleo §2. A validação contínua ocorre na execução natural de comandos do Git e do Mentor.

## Desfecho e Validacao Real
Correção validada com sucesso via suíte automatizada em `docs-mentor/melhorias-do-pacote.test.ts`. O comando `mentor hooks --pre-push` executa e conclui em menos de 1 segundo sem travar. O `node mentor.mjs verificar` e `node mentor.mjs doctor` aprovados com o patch local devidamente registrado no `patches-do-pacote.json`.
