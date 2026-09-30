# TASK-CHORE-036 · Corrigir pre-push para respeitar REV desativada no contexto enviado

## Pedido e causa

O mantenedor decidiu que a revisão incremental `REV-000` não deve ser executada neste projeto agora: `docs-mentor/contexto.json` permanece com `revisao_incremental_ativa: false`. O recurso deve continuar instalado para eventual reativação. Ao tentar enviar os seis commits concluídos, o pre-push exigiu REV porque `origin/main` ainda tem a flag `true`. Em `.mentor/scripts/cobertura-incremental.ts`, `verificarEnvioIncremental` ativa a checagem quando **qualquer** ponta, local ou remota, tem a flag `true`. A árvore que vai ser enviada já desliga a política por decisão explícita do mantenedor. O hook, portanto, aplicou a política antiga à entrega nova.

## Plano técnico aprovado pelo mantenedor

- `[MODIFY] .mentor/scripts/cobertura-incremental.ts`: decidir se a REV é obrigatória pelo contexto do **ref local enviado**. Se `revisao_incremental_ativa` for `false`, retornar sem exigir REV; se for `true`, manter integralmente a verificação de tarefas, manifestos, hashes e gates. Não alterar o mecanismo da revisão, seus registros nem outras checagens do pre-push.
- `[MODIFY] docs-mentor/melhorias-do-pacote.test.ts`: adaptar o cenário F11-5 de transição `true → false` para esperar envio permitido e acrescentar `false → true` para provar que a revisão volta a ser exigida ao reativar. Os cenários existentes com `true` continuam verificando cobertura inválida e bloqueios.
- `[MODIFY] docs-mentor/melhorias-do-pacote.md`: registrar o caso real, a mudança local no Mentor, o teste e o encaminhamento futuro ao pacote, conforme a regra no topo deste arquivo.
- `[MODIFY] docs-mentor/patches-do-pacote.json`: registrar pelo CLI o digest da versão local de `.mentor/scripts/cobertura-incremental.ts`; sem ele `mentor verificar` recusa o arquivo e uma regressão da suíte do Mentor falha.

Critérios: envio com contexto final `false` não exige arquivos REV mesmo quando o remoto anterior era `true`; envio com contexto final `true` exige REV, inclusive após reativação. O teste é `docs-mentor/melhorias-do-pacote.test.ts`. Não há dependência nova, alteração de produto ou geração de arquivo REV. O risco deliberado é que um commit desativando a política passe sem REV; essa é a escolha explícita do mantenedor. O diff da configuração e os outros controles do hook permanecem visíveis e ativos. Quatro arquivos existentes bastam para corrigir a fronteira entre política configurada e pre-push e registrar o patch local do Mentor.

## Aprendizados ou armadilhas

O pre-push lê refs Git imutáveis, e deve continuar fazendo isso. A configuração da árvore de trabalho pode estar diferente e não deve governar o envio. O remoto ainda ativo deve ser usado como base do diff, não como veto à política explicitamente desativada no ref enviado.

## Roteiro Sugerido de Validação Manual (Usuário)

Não há tela de produto a ensaiar. A prova operacional é o push normal com hook instalado, seguido de confirmação de que `origin/main` alcançou o commit enviado e que os romaneios locais permanecem intocados.

## Desfecho e Validação Real

O teste F11-5 falhou antes do código: ao receber a transição `true → false`, `verificarEnvioIncremental` devolvia erro de política sem tarefa revisada. Depois da correção, aceita essa transição sem REV e volta a exigir a revisão na transição `false → true`. Os demais testes de cobertura com política ativa permanecem no arquivo. A configuração real do projeto continua `revisao_incremental_ativa: false`; nenhum `REV-000` foi criado.

Armadilha da sessão: alterar um script em `.mentor/` invalidou o digest do patch local. A primeira suíte completa passou em 65 de 66 testes e o teste F09-2 apontou a divergência no `mentor verificar`. O patch foi registrado pelo CLI em `docs-mentor/patches-do-pacote.json`, e `mentor verificar` voltou a aprovar. Uma execução direcionada de F09-2 sozinha falhou porque depende da preparação em F09-1; os dois cenários juntos passaram. A suíte completa repetida passou com 66/66 testes. `typecheck:mentor` passou; `lint:mentor` saiu com 0 erros e os seis avisos preexistentes de variáveis não usadas. Não rodei os gates do produto nem validação manual, conforme a exceção autorreferente do núcleo para mudanças exclusivas do Mentor.

O pre-push real foi barrado antes desta correção porque avaliava também a flag `true` do remoto. A prova operacional final será o próximo push normal, após o commit desta tarefa. Os romaneios movimentados pelo operador permanecem alterações locais fora da tarefa; para o hook, precisam ser isolados temporariamente e restaurados depois. Varredura obrigatória: nenhum achado adicional de segurança, dado pessoal, performance, requisito contradito ou gate vazio nesta correção.
