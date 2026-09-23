# TASK-CHORE-031 · Implementar auditoria incremental com delta isolado e compatibilidade legada

## Plano técnico integral

## Execução da Fatia 1

### Objetivo e limites

Implementar preparação incremental para uma tarefa, extração de unidade de mudança sem duplicar co-commit, captura de retrato candidato, seleção de regras do guia, pacote total limitado, registro `REV-NNN` e consulta segura de contexto adicional. Manter o formato, a listagem, a leitura e a triagem dos relatórios `AUD-NNN` existentes.

Esta fatia não aciona revisão automática a cada tarefa, não exige parecer para fechar ou publicar, não altera `task finalizar`, pre-push, cadência de dez tarefas nem aplica migração às 16 tarefas. `auditar preparar` sem flags só explica os modos. A preparação do lote legado fica disponível com flag explícita, para que o comportamento antigo não rode por acidente. Integração no ciclo, checkpoint, migração e política de entrega pertencem às fatias seguintes.

### Solução e atribuição do código

Criar um módulo pequeno para conceitos puros da auditoria incremental (unidade, hashes, seleção, orçamento e estado) e manter em `cmd-auditar.ts` a integração com caminhos, Git, carregamento e escrita dos registros. Reutilizar rotinas do projeto quando o contrato for compatível. Não introduzir biblioteca ou serviço externo.

O preparador enumera commits uma vez, indexa pelo SHA completo e associa cada commit a uma única unidade com um ou mais IDs de tarefa. A identidade do registro da revisão é independente da tarefa: `REV-NNN`, numeração monotônica, sem sobrescrever revisões após correções; novos pareceres referenciam o anterior. Os critérios de todas as tarefas associadas continuam visíveis ao revisor.

Um diff bruto `base..HEAD` não prova que o conteúdo pertence à tarefa. A extração consolida commits identificados como pertencentes à unidade e elimina seus estados intermediários. Quando commits de unidades diferentes se intercalam no mesmo arquivo, computar a atribuição pelo histórico e pelos estados antes/depois de cada mudança. Se a ferramenta não conseguir separar o delta líquido com segurança, marcar aquele arquivo/unidade como ambíguo, expor o contexto compartilhado e exigir conclusão explícita do revisor; jamais ocultar conteúdo ou emitir cobertura completa por inferência. Arquivos distintos intercalados não entram no pacote da tarefa. Quando ainda não há commit identificável, admitir aproximação com base no plano e retrato atual, marcada como tal e sem afirmar isolamento além do que os dados provam.

O retrato identifica a base e o commit candidato quando commitado. Para conteúdo não commitado, captura versões dos arquivos selecionados, incluindo adições e modos, em estado temporário isolado que não altera o índice Git do usuário. Registra caminho relativo, modo, existência e SHA-256. Não usar apenas hashes dos arquivos vivos na hora do registro para alegar que o revisor viu exatamente o mesmo conteúdo. Confirmar estabilidade antes de gerar o pacote; erro, mudança concorrente, hash ausente ou caminho fora da raiz encerra a preparação como incompleta. Após o parecer, validar hashes cobertos; avanço do HEAD por conteúdo não relacionado, sozinho, não o invalida.

### Arquivos e contratos

- `.mentor/scripts/revisao-incremental.ts` (novo): tipos auxiliares e funções determinísticas de unidade, captura/verificação de retrato, atribuição do delta, seleção das regras aplicáveis, teto/partes, criação de identificador e validação de caminhos.
- `.mentor/scripts/cmd-auditar.ts`: conectar o novo modo, persistir e ler `REV-NNN.json` e `REV-NNN-dossie.md`, validar o parecer contra o retrato e encaminhar resolução de achados tanto `REV-*` quanto `AUD-*`. Preservar a lógica histórica AUD sem reinterpretar seus vereditos.
- `.mentor/scripts/cli.ts`: `auditar preparar --tarefa <ID>`, `auditar contexto <REV> --arquivo <caminho-relativo> --motivo <pergunta>` e `auditar preparar --lote-legado`. Sem flags, imprimir orientação, situação do legado e modalidades, sem escrever dossiê.
- `.mentor/scripts/tipos.ts`: estados, unidade de mudança, manifesto/retrato, regra/pergunta, parte, vínculo de tarefa e registro versionado. Campos antigos de AUD permanecem aceitos.
- `docs-mentor/melhorias-do-pacote.test.ts`: testes F10 em repositórios Git temporários para atribuição, hash, orçamento, contexto e compatibilidade legada. Registrar a entrada em “Corrigidas aqui” somente depois da mudança realmente implementada, com arquivos, testes executados e encaminhamento ao pacote.
- `docs-mentor/patches-do-pacote.json`: assinar arquivos alterados e o novo módulo conforme os comandos de patch existentes; conservar o manifesto base e identificar a tarefa em cada patch local.
- `docs-mentor/melhorias-do-pacote.md`: completar o registro de correção local após execução. A nota existente em “Anotadas” permanece histórica; não dizer que a proposta já está aplicada.

O caminho extra `auditar contexto` precisa ser relativo ao repositório. Resolver com normalização e checagem de contenção; rejeitar caminho absoluto, `..`, symlink que escape da raiz e leitura binária sem formato explícito. Limitar caracteres retornados, registrar revisão/arquivo/pergunta/tamanho e devolver apenas o trecho contextualizado solicitado. A soma de instruções, metadados, critérios, evidências e todos os diffs/parciais da preparação inicial fica em até 30.000 caracteres. Excesso vira partes nomeadas com inventário e cobertura acumulada; sem omissão silenciosa e sem aprovação de parte não lida.

### Dossiê e guia

Entregar objetivo, critérios aplicáveis, IDs da unidade, base/alvo, manifesto de arquivos, delta por unidade, evidências de gate já registradas com referências, e perguntas objetivas decorrentes de regras pertinentes. O roteiro não inclui conversa, toda narrativa de estudo humano nem logs integrais sem necessidade. Artefatos gerados podem ser listados sem conteúdo quando o gerador e a função forem identificados; configuração autoral, requisitos e regras continuam no escopo conforme sua relevância.

A seleção do guia considera caminhos e conteúdo efetivo do diff, tipo e riscos concretos declarados; é expansível pelo revisor. Cada regra vem com uma pergunta que possa ser conferida. Frases negativas em `impacto` não dispensam categoria. Se o classificador não puder descartar risco com confiança, registrar dúvida e deixar pergunta explícita. A Fatia 1 só apresenta orientação de risco no dossiê; não declara que uma revisão independente ocorreu nem bloqueia tarefa.

### Testes e ensaio

Criar F10-1 para pacote de uma tarefa dentro do orçamento; F10-2 para commit único com dois IDs sem duplicar o diff; F10-3 para commits sequenciais da mesma unidade consolidados; F10-4 para commits intercalados em arquivo diferente; F10-5 para unidades intercaladas que alteram o mesmo arquivo, provando que o diff alheio não recebe cobertura e a ambiguidade é explicitada; F10-6 para captura instável, arquivo adicionado/removido/renomeado, erro de Git e hash divergente; F10-7 para limite total e divisão explícita; F10-8 para caminho adicional dentro da raiz e recusas de travessia/symlink; F10-9 para REV distinto após correção e parecer referenciado sem sobrescrita; F10-10 para listagem e resolução de AUD-005/AUD-006 preservando os JSONs existentes.

Usar apenas repositórios Git temporários e fixtures para toda preparação do fluxo. Não preparar TASK-BG-024, TASK-RF-046 nem outra tarefa ligada a auditoria real. Verificação manual: em repositório temporário, preparar duas tarefas ligadas a co-commit e duas unidades intercaladas no mesmo arquivo; conferir o dossiê e o inventário de ambiguidade. A Fatia 1 não exige abrir uma sessão externa de auditoria nem validar tarefa de produção.

Gates de implementação: `task gates <ID>` executa os gates declarados no contexto e grava evidência. Os resultados precisam ser coerentes com a fatia; não declarar que uma integração de fechamento/push, ainda fora do escopo, está protegida.

### Critérios de aceite

1. Preparação de uma tarefa existente em clone temporário gera um único `REV-NNN` e versão de esquema declarada. O índice e cada parte transmitida respeitam 30.000 caracteres contando suas seções; o conteúdo pode continuar em partes adicionais identificadas. Sem flags, o comando apenas explica os modos; o lote histórico exige `--lote-legado`.
2. Commits são indexados uma vez por SHA. Co-commit com dois IDs aparece como uma unidade e um único bloco de diff ligado a ambos os conjuntos de critérios. Nova correção gera novo REV com referência anterior, preservando os bytes do parecer anterior.
3. O delta consolidado da mesma unidade elimina estados intermediários. Mudança intercalada de outra unidade em arquivo separado fica fora; em arquivo compartilhado, aparece somente se a atribuição for demonstrável. Caso contrário, o arquivo fica ambíguo e impede declarar cobertura completa, sem omitir mudança.
4. Retrato de commit e de conteúdo local registra base, alvo, caminho, modo, existência e SHA-256. Captura instável, hash divergente, erro do Git ou fora da raiz resulta em recusa/estado incompleto, nunca sucesso vazio. Avanço irrelevante de HEAD não invalida conteúdo ainda idêntico.
5. Quando o pacote excede o teto, todas as partes e arquivos aparecem identificados e acumulam cobertura; nenhuma aprovação integral é possível até que todas as partes necessárias estejam lidas.
6. Regras aplicáveis são representadas por perguntas verificáveis selecionadas com base no risco do diff, sem copiar capítulos inteiros ou aceitar negação textual como dispensa automática.
7. `auditar contexto` entrega apenas caminho interno permitido e registra pergunta e tamanho. Tentações de absoluto, travessia, symlink externo e arquivo não suportado são recusadas.
8. `auditar registrar` distingue estados preparados, parciais, aprovados, reprovados e desatualizados, sem chamar preparação de cobertura. `auditar resolver` continua lendo IDs AUD legados; AUD-005 e AUD-006 permanecem semanticamente inalteradas.
9. Testes cobrem estes casos em projetos Git temporários. O ensaio manual não cria REV para tarefa real auditada.
10. Implementação permanece na Fatia 1: não muda `task finalizar`, pre-push, frequência/checkpoint, nem migra ou aprova legado. Esses limites constam da ajuda e do relatório.

### Alternativas e custo

1. `git diff base..alvo` limitado aos arquivos declarados: simples e barato, mas inclui trabalho de outra unidade no mesmo arquivo e confunde retrato do repositório com autoria. Não basta sem atribuição por unidade e estado.
2. Enviar o diff de cada commit por tarefa: identidade simples, mas repete arquivos e estados intermediários, inclui código depois revertido e duplica co-commit. Não basta como formato padrão.
3. Usar apenas hash de árvore para revisão: captura um conteúdo preciso, mas o auditor continua recebendo todo o histórico/dossiê, então não resolve custo nem atribuição. O hash é identidade do retrato, não método completo de auditoria.
4. Escolha: indexar commits únicos por unidade, consolidar delta verificável e selar candidato por hashes. Contexto compartilhado impossível de separar fica explicitamente ambíguo. Reaproveitar Git/Node/rotinas locais evita dependência externa e mantém o método simples.

Não existe biblioteca consolidada que, sem PR e sem serviço externo, conheça os IDs de tarefa e regras deste Mentor e decida a autoria de commits locais intercalados; Git fornece os dados de diff, mas o contrato de escopo e cobertura pertence ao projeto. Construir esse módulo pequeno aproveita uma CLI existente, não um novo framework de revisão. O custo esperado é 5–8 arquivos tocados no total, aproximadamente 1–2 dias de engenharia IA, sem nova licença ou infraestrutura; a economia prevista é evitar reler o histórico completo em cada lote. Estimar ganho com métricas do piloto, sem prometer tempo fixo.

### Impacto e riscos

Impacto em gerador de auditoria, CLI, tipos TS, JSONs de revisão e regressões da correção local em `.mentor/`. Não altera produto, requisitos, processo de conclusão, pre-push ou políticas de PR.

Riscos: atribuir código ao ID errado; tratar `HEAD` como conteúdo da tarefa; perder arquivos novos, renomeados, binários ou apagados; retrato mudar enquanto é montado; caminho contextual escapar do projeto; teto considerar apenas diff; uma parte virar aprovação global; REV sobrescrever outro; compatibilidade legada afirmar sucesso sem verificar. Mitigar com índice por SHA, atribuição muitos-para-muitos, snapshots/hashes, contenção de caminho, contagem total, partes cumulativas, ID monotônico e testes de contrato com diretório Git temporário. Ambiguidade é registrada, nunca resolvida por descarte automático.

### Proporcionalidade

Pedida Fatia 1 da revisão incremental. Proponho uma unidade de código e alterações limitadas ao gerador de auditoria, CLI, modelo, registros e testes existentes: esse tamanho é necessário para que o delta seja verificável, os dados históricos continuem legíveis e as recusas sejam reproduzíveis. O módulo mira ~250 linhas; se a extração exigir crescer muito além disso, replanejar e fatiar a lógica em vez de esconder uma segunda arquitetura dentro do gerador.

O documento integral é o plano da Fatia 1 e deve acompanhar a narrativa da tarefa sem resumo. Etapa atual: tarefa iniciada; implementação e gates concluídos; aguarda Portão 2 para fechamento.

## Desfecho e Validação Real

A preparação incremental agora gera `REV-NNN` para uma tarefa, sela o conteúdo em árvore Git temporária e divide o material em partes limitadas. A fixture confirmou que arquivos fora dos caminhos declarados não entram no pacote, mesmo quando aparecem no commit; co-commit liga os critérios das duas tarefas e mantém um único bloco por arquivo. Alteração de outra unidade no mesmo arquivo fica marcada como ambígua. Ao mudar um arquivo depois da captura, `auditar registrar` marca a revisão como desatualizada e recusa o parecer. O índice Git real permaneceu idêntico antes e depois da captura. O contexto adicional recusou travessia, caminho absoluto e symlink para fora da raiz. O fluxo de fixture carregou apenas registros `AUD` e resolveu uma pendência legada sem incluir `REV` na lista antiga.

Os ensaios usaram exclusivamente diretórios Git temporários; nenhuma tarefa real auditada foi preparada ou alterada. O comando `node mentor.mjs auditar preparar` sem opções apenas mostrou as modalidades, e `node mentor.mjs verificar` aprovou com os patches locais reconhecidos. A bateria oficial de gates da tarefa terminou com tipos, lint, testes e build aprovados. A suíte completa cobre 54 testes neste arquivo e 1.240 casos do projeto; o gate de testes levou cerca de 137 segundos. A primeira execução sob carga excedeu o timeout padrão de um teste de co-commit, embora ele passasse isoladamente; o limite do caso foi ajustado para 20 segundos e a execução integral passou. O primeiro lint completo também apontou formatação e casts `any` nos testes; ambos foram corrigidos antes da aprovação final do gate.

Peculiaridade da fixture: `mentor init` não cria a pasta `docs-mentor/auditorias` nesse estado mínimo, então o teste de compatibilidade cria explicitamente o diretório antes de gravar os exemplos `AUD` e `REV`. Não houve validação manual de interface ou comportamento de produto: a mudança é exclusivamente de ferramenta CLI e foi observada por testes automatizados, incluindo saída real do CLI e repositórios Git temporários. As quatro entradas de patch no Mentor ficaram reconhecidas e `verificar` aprovou; a tarefa continua aberta até autorização do Portão 2. O checkpoint a cada dez tarefas, integração com fechamento e migração retrospectiva continuam fora desta Fatia 1.
