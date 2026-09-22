Antes de qualquer outra coisa, leia `.mentor/nucleo.md`.

Regra de Contexto e Tokens: Arquivos com sufixo `--estudo-humano.md` (em `docs-mentor/tarefas/concluidas/`) contêm o planejamento rico voltado para estudo humano. IAs NUNCA devem carregar ou ler esses arquivos por padrão. Para histórico e contexto, consulte os arquivos `.json` ou execute comandos do Mentor. A única exceção é se o usuário pedir explicitamente para investigar o design original de uma regressão.

Fechamento de Tarefas e Desfecho: Antes de pedir o Portão 2 ou rodar `node mentor.mjs task finalizar`, preencha ativamente a seção `## Desfecho e Validação Real` na narrativa da tarefa (`docs-mentor/tarefas/abertas/<ID>.md`). O CLI possui uma trava que bloqueia o fechamento se a seção estiver ausente. Registre: (1) comportamento real observado nos testes manuais; (2) armadilhas técnicas, peculiaridades de ambiente ou aprendizados da sessão (concorrência, persistência, cache, UX); (3) desfecho dos gates e conclusão.

Preservação Integral do Plano Técnico (implementation_plan): O plano técnico detalhado elaborado pela IA (em artefatos como `implementation_plan.md`) deve ser copiado integralmente para a narrativa da tarefa aberta (`docs-mentor/tarefas/abertas/<ID>.md`) no Portão 1, convertendo links `file:///...` para código em backticks (`` `caminho/arquivo` ``) para conformidade com `node mentor.mjs verificar`. É terminantemente proibido resumir ou truncar o plano: o texto integral deve ser a base da narrativa e se tornará automaticamente o arquivo `--estudo-humano.md` ao finalizar a tarefa.

Regra de Isolamento de Ramos e PR: Quando `revisao_antes_do_merge` exigir PR, a IA está terminantemente proibida de propor ou executar merge local na branch `main`. A `main` local é somente-leitura em relação a branches de trabalho e avança exclusivamente via `git pull` após o merge ter ocorrido na esteira remota do GitHub. O único fluxo pós-commit autorizado é subir o ramo da tarefa (`git push -u origin <ramo>`) e abrir Pull Request.

Problema no proprio mentor-agent: corrija no `.mentor/` deste projeto e registre em `docs-mentor/melhorias-do-pacote.md`, seguindo a regra do topo desse arquivo.
