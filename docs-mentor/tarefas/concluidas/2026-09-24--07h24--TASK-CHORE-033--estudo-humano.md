# TASK-CHORE-033 · Classificar contexto do projeto e aplicar bloqueios proporcionais ao risco atual

## Plano técnico aprovado

A Fatia 3 muda de foco. Não haverá revisão retroativa das 16 tarefas, migração de cobertura nem cobrança para “regularizar” o protótipo. AUD-005 e AUD-006 permanecem registros históricos com seus achados conhecidos.

O contexto atual tem `rigor.nivel: N2`, mas não distingue um protótipo pessoal de um produto comercial em operação e mistura riscos atuais com intenções futuras, como cobrança planejada. Classificar o projeto em dimensões separadas no `contexto.json`: finalidade (pessoal, comercial ou institucional), maturidade (protótipo, piloto ou produto), visibilidade do código (privado ou público) e uso atual (só autor, convidados ou público). “Pessoal público” e “pessoal privado” são combinações válidas. Repositório público não implica aplicativo usado por terceiros.

Separar risco atual de plano futuro. Dado pessoal, pagamentos e usuários reais continuam registrados, mas cada sinal indica se já existe ou se é planejado. `N1/N2/N3` expressa exposição; uma política única e explícita decide se cada exigência deve bloquear, avisar ou ser dispensada. Para protótipo pessoal, REV de rotina, suíte completa por tarefa e checkpoint a cada dez tarefas deixam de bloquear. Código público acrescenta cuidados concretos com segredos e exposição. Risco real, como vazamento de dados pessoais ou perda de dados numa migração, ainda bloqueia a mudança afetada. Produto comercial com usuários reais recebe exigências maiores conforme o risco.

Usar a mesma decisão no fechamento, pre-push e doctor. Verificação dispensada aparece como dispensada; uma não executada nunca aparece como aprovada. Melhorias exclusivas do próprio Mentor conservam a exceção já autorizada, sem REV, validação manual ou gates do produto.

Para este repositório, a classificação inicial é projeto pessoal em protótipo. A licença descreve exposição pública para portfólio; a visibilidade efetiva e o uso atual por terceiros devem refletir o contexto real, sem dedução da URL ou da monetização planejada. O checkpoint automático sai desta fatia; panorama curto só sob comando e quando houver dúvida transversal concreta. A seção original do rascunho que previa migração do legado e acompanhamento obrigatório de dez tarefas fica substituída por este recorte. O mantenedor confirmou em 24/09/26 que só ele usa o app hoje; `uso_atual` ficou `somente_autor` e uso por terceiros, `planejado`.

### Arquivos e contrato de implementação

- `.mentor/scripts/politica-rigor.ts`: derivar perfil enxuto, equilibrado ou estrito, risco concreto e exigência por tarefa; classificação ausente preserva a política anterior.
- `.mentor/scripts/cmd-tarefa.ts` e `.mentor/scripts/cobertura-incremental.ts`: aplicar a mesma decisão no fechamento e no ref enviado, sem retroagir a tarefas sem a marca de revisão incremental.
- `.mentor/scripts/cmd-hooks.ts` e `.mentor/scripts/cmd-doctor.ts`: evitar suíte global e bloqueio por contagem em protótipo pessoal, mantendo avisos e riscos concretos.
- `.mentor/esquemas/contexto.json`, `docs-mentor/contexto.json`, `.mentor/nucleo.md`, `.mentor/processos/` e `.mentor/guia/00-indice.md`: declarar e explicar as dimensões e a regra efetiva.
- `docs-mentor/rascunhos/mentor/2026-09-23--auditoria-incremental-do-mentor.md`, `docs-mentor/melhorias-do-pacote.md` e teste direcionado: registrar a decisão vigente e proteger a política local.

Critérios: protótipo pessoal público ou privado segue com aviso na rotina; migração ou persistência com dado pessoal atual exige revisão e evidência pertinente; produto em operação mantém gates declarados; contexto legado permanece estrito; AUD antigas não geram nova REV; a melhoria do Mentor continua dispensada dos gates do produto. Não há dependência nova. A política local é proporcional porque decide exigências no fluxo existente, sem segundo auditor ou serviço externo.

## Decisões tomadas

Separar exposição de processo e considerar cobrança futura como planejada. Perfil estrito para contexto não classificado, produto em operação ou N3. Perfil enxuto para protótipo pessoal sem cobrança nem uso real por terceiros; demais casos equilibrados.

## O que não foi feito, e por que

Não migrar AUD-005/006, não revisar as 16 tarefas antigas e não criar checkpoint automático: decisões expressas do mantenedor para preservar a agilidade do protótipo.

## Testes de descoberta

Fixture de contexto legado sem `projeto` e `rigor` revelou necessidade de acesso opcional no avaliador; corrigido antes de repetir apenas o caso afetado.

## Aprendizados

O marcador prospectivo da tarefa controla elegibilidade para REV; o perfil contextual decide se a revisão elegível realmente bloqueia. Os dois têm funções diferentes.

## Desfecho e Validação Real

Implementação local concluída e tarefa ainda aberta para autorização de fechamento. `npm run typecheck:mentor` passou; `npm run lint:mentor` passou com seis avisos preexistentes de símbolos não usados, nenhum erro. Os cenários de política contextual passaram. A regressão F11-4 do envio de outro ramo revelou que o fixture legado não continha `projeto` nem `rigor`; o avaliador foi ajustado para conservar o perfil estrito e o caso passou na repetição dirigida. `node mentor.mjs doctor` mostrou perfil enxuto, zero tarefas novas sem REV obrigatória e fluxo do protótipo livre, sem tratar isso como autorização de publicação. A validação manual e os gates do produto não se aplicam à melhoria exclusiva do Mentor; o uso natural continuará apontando eventuais lacunas. AUD-005/006 e as alterações preexistentes nelas não foram editadas nesta tarefa. Não houve push, commit nem fechamento.
