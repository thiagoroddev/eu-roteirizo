# Auditoria incremental do Mentor

Estado: Fatias 1 e 2 concluídas em TASK-CHORE-031/032; Fatia 3 implementada localmente na TASK-CHORE-033, ainda aberta até autorização de fechamento. O plano original abaixo é histórico; as seções que pedem checkpoint, migração das 16 tarefas ou revisão retroativa foram substituídas pela decisão de 24/09/26, descrita a seguir.

## Fatia 3 vigente · política contextual proporcional

Classificar finalidade (pessoal/comercial/institucional), maturidade (protótipo/piloto/produto), visibilidade do código (privado/público) e uso atual (somente autor/convidados/público). Marcar riscos como atuais, planejados, ausentes ou indefinidos, sem tratar monetização futura como cobrança já operante. O nível N1/N2/N3 registra exposição; o perfil de processo derivado determina bloqueios.

Protótipo pessoal usa perfil enxuto: REV rotineira, validação manual rotineira, suíte integral no pre-push e revisão geral por contagem não bloqueiam. Segurança, autorização, migração e persistência com dado pessoal atual são riscos concretos e exigem REV, validação e evidência do gate aplicável. Piloto/comercial usa perfil equilibrado e produto em operação usa perfil estrito. Ausência de classificação conserva a política anterior até declaração explícita.

Fechamento, pre-push e doctor devem compartilhar a decisão. Uma verificação não executada não é apresentada como aprovada. AUD-005/006 ficam históricos; não há migração, reavaliação das 16 tarefas nem checkpoint automático após dez tarefas. Melhoria exclusiva do próprio Mentor continua dispensada de REV, validação manual e gates do produto. A confirmação contínua virá do uso natural e de correções pontuais. O conteúdo abaixo documenta decisões anteriores, não tarefas restantes desta fatia.

## Diagnóstico confirmado

- `docs-mentor/melhorias-do-pacote.md` já registra, em 15/09/26, a cobrança tardia de evidências, evidências existentes omitidas pelo dossiê e um teto que mede apenas diffs.
- `docs-mentor/rascunhos/mentor/2026-09-17--mentor-v5-revisado.md`, seção 9, propôs revisão antecipada, contexto limitado e retirada dos grandes lotes. A fatia `mentor-v5-implementacao/06-processo-piloto.md` também prevê auditoria por risco. Parte chegou ao `doctor` como aviso sem bloqueio, mas `cmd-auditar.ts` e `processos/revisao.md` mantêm o lote retrospectivo.
- No estado consultado, AUD-005 contém uma tarefa, TASK-CHORE-027, com 185.464 caracteres de diff segundo o relatório e quatro arquivos omitidos. Seu dossiê tem 130.919 caracteres, dos quais 119.772 no bloco de diff. AUD-006 contém duas tarefas e está registrada; seu dossiê tem 87.519 caracteres, dos quais 73.754 nos blocos de diff. Restam 16 tarefas.
- `patchDaTarefa` concatena os patches de cada commit encontrado pelo ID da tarefa. O commit `c4aa0e3` cita RF-046 e CHORE-028: o mesmo patch é atribuído às duas. Isso está reconhecido em AUD-006-R01. Uma revisão repetida do mesmo código não acrescenta cobertura.
- `preparar` para na primeira tarefa que não cabe; uma tarefa grande divide a fila e pode ser truncada. O limite de 120.000 conta diff, não todo o material recebido pelo auditor.
- `loteNaoAuditado` considera uma tarefa coberta por estar em qualquer lote, inclusive ainda não registrado. Portanto, também existe risco de confundir preparação com revisão efetiva.
- `estadoDaCadencia` volta a calcular os diffs das tarefas pendentes para produzir avisos. A repetição existe tanto no consumo de contexto quanto na preparação mecânica.
- O contexto vigente dispensa PR e permite desenvolvimento direto na `main`, com gates locais no pre-push. A revisão proposta precisa ocorrer antes do fechamento/commit; não pode depender de PR.

Não foi demonstrada complexidade exponencial. O problema observado é repetição de histórico, duplicação entre tarefas, ausência de cobertura reaproveitável e custo elevado por lote. A correção precisa reduzir essas repetições, não apenas aumentar a janela.

## Decisão e alternativas

Nome da abordagem: revisão incremental de mudanças com evidência vinculada ao conteúdo, complementada por auditoria periódica baseada em risco.

| Alternativa | Vantagem | Limitação | Decisão |
| --- | --- | --- | --- |
| Aumentar o teto ou trocar por modelo com mais contexto | Mudança pequena no CLI | Mantém duplicação e cobrança tardia; apenas adia o limite | Rejeitar |
| Somente auditoria amostral a cada dez tarefas | Menor custo imediato | Erros individuais continuam chegando depois da entrega | Usar apenas como complemento |
| Revisão independente somente em alto risco | Menos sessões; direção do V5 | Mudanças pequenas com risco não reconhecido podem escapar | Opção futura após medir o piloto |
| Revisão curta independente por mudança de comportamento, mais checagem periódica de integração | Encontra problemas enquanto ainda são baratos de corrigir e reutiliza cobertura | Tem custo fixo por revisão; requer pacote realmente pequeno | Adotar no piloto |

A unidade é a mudança efetiva, não cada commit nem cada narrativa. Uma tarefa normalmente produz uma unidade. Um commit com vários IDs é uma única unidade ligada a todas as tarefas citadas; o diff é carregado uma vez, e os critérios de cada tarefa continuam avaliados. Remover a repetição do texto do commit não autoriza atribuir o delta inteiro de um intervalo a uma tarefa.

### Atribuição do delta: comportamento obrigatório

O módulo deve inventariar uma vez commits e arquivos no intervalo candidato, associar commits à unidade pelas referências da tarefa e manter a associação muitos-para-muitos entre unidade e IDs. Para uma tarefa sem commit isolado, usar a base gravada ao iniciar e um retrato candidato explícito. O diff entre base e HEAD pode conter outras tarefas e não constitui, sozinho, o delta da tarefa.

Agrupar commits da mesma unidade e calcular um delta consolidado elimina versões intermediárias e duplicatas do pacote. Quando outra unidade modifica o mesmo arquivo entre a base e o candidato, o algoritmo precisa demonstrar a atribuição por commits e pelos estados do arquivo. Se não conseguir separar as alterações sem incluir conteúdo alheio, registrar a unidade e o arquivo como ambíguos, mostrar as alternativas de contexto ao auditor e impedir que essa parte receba cobertura completa por inferência. Não descartar linhas nem afirmar isolamento sem evidência.

Manter um índice de commits por hash durante a preparação. Cobrir: duas tarefas no mesmo commit; commits distintos em sequência; commit de outra tarefa intercalado em arquivo diferente; commit intercalado que altera o mesmo arquivo; alteração local não commitada; arquivo renomeado/removido. Na ambiguidade de mesmo arquivo, verificar que o relatório não chama o intervalo bruto de diff isolado nem esconde a mudança externa.

O retrato identifica base e candidato de forma imutável e inclui bytes, caminho e modo de cada arquivo, inclusive ausentes, adicionados, renomeados e binários. Captura deve incluir conteúdo rastreado e novo não ignorado explicitamente selecionado. Registrar duas vezes deve provar que o retrato não mudou durante a captura. Parecer é validado contra o retrato registrado; HEAD pode avançar com alterações não relacionadas sem invalidá-lo automaticamente. Mudança nos insumos cobertos invalida a cobertura correspondente. Git indisponível, caminho fora da raiz, hash ausente ou corrida resulta em estado incompleto, jamais em diff vazio aprovado.

Light legítimo e documentação sem efeito executável/normativo recebem apenas checagens mecânicas, sem outra sessão. Alterar guia, gates, hooks ou regras do Mentor é mudança de comportamento, mesmo em Markdown. Rótulo Light não dispensa revisão de código funcional.

Não há necessidade de serviço, biblioteca de IA, banco ou plataforma nova. Git, Node, os registros existentes e o executor de gates bastam. A orientação de revisões pequenas da [Google Engineering Practices](https://google.github.io/eng-practices/review/developer/small-cls.html) sustenta o escopo focado e a inclusão do contexto necessário; não garante os tempos propostos aqui. O [Git diff](https://git-scm.com/docs/git-diff) oferece comparação entre estados para a extração do delta; identidade de revisão e cobertura serão responsabilidade do Mentor.

Proporcionalidade: pediram auditoria mais leve; proponho substituir o dossiê repetitivo por um pacote incremental e um registro compacto, reutilizando CLI, JSON e gates existentes. Não haverá uma segunda narrativa por tarefa, um framework de agentes ou uma suíte completa executada pelo auditor a cada revisão.

## Fluxo de uma tarefa nova

1. No planejamento, definir critérios e riscos concretos e indicar somente as regras do guia aplicáveis. Usar o plano resolvido por `resolverPlano`, inclusive quando houver `plano_ref`.
2. Implementar e executar os gates existentes, aproveitando evidências compatíveis. Antes do Portão 2, preparar um retrato estável da mudança candidata.
3. Em sessão independente, entregar objetivo, critérios, delta final, contexto adjacente necessário e referências de evidência. Não enviar conversa, tentativas intermediárias ou narrativa de estudo humano.
4. O revisor devolve veredito, cobertura, limitações e achados concretos. Pode consultar trechos adjacentes por uma pergunta específica, com caminho e motivo; não faz varredura do repositório.
5. Se houver correção, revisar somente a diferença entre o retrato anterior e o corrigido, mais contratos impactados. Conservar a referência à cobertura anterior válida.
6. Realizar a validação humana pertinente e completar `Desfecho e Validação Real`. `task finalizar` confere cobertura atual, gates e evidências; o humano autoriza fechamento/commit pelo Portão 2 existente. Push continua sujeito ao Portão 3.

A revisão substitui a revisão formal duplicada da tarefa; o implementador pode conferir seu trabalho, mas não escreve outro relatório equivalente. O revisor não abre tarefas nem cria commits. Uma sessão separada é isolamento de contexto, não prova infalível de independência; registrar a origem da revisão e nunca chamar autorrevisão de independente.

No modo atual, o checkpoint é antes do commit local na `main` e novamente antes do push. Se o usuário trabalhar com ramos, é antes da integração. A proposta não reativa PR. Um commit manual fora do fluxo não é coberto por uma promessa textual: o pre-push identifica conteúdo sem revisão válida e pede a revisão do delta antes de publicá-lo.

## O pacote curto e o guia em ação

Conteúdo padrão:

- Objetivo e critérios pertinentes à mudança, sem o plano narrativo completo.
- Manifesto de arquivos alterados, inclusive novos, removidos e renomeados, com base e retrato candidato identificados.
- Diff líquido por arquivo e testes relacionados, acompanhado dos contratos necessários para interpretar a mudança.
- Evidências dos gates: comando real, resultado, identidade dos insumos e referência ao log. Logs integrais só quando houver dúvida. O auditor não reexecuta a suíte inteira por rotina.
- Regras do guia selecionadas por risco e uma pergunta verificável para cada uma. Não copiar capítulos ou preencher matriz global por tarefa.
- Decisões humanas e riscos já aceitos que afetem o escopo, com suas condições de validade.

Exemplos: mudar IndexedDB aciona leitura do trecho de persistência sobre migração e a pergunta “os registros da versão anterior sobrevivem?”; mudar roteamento aciona invariantes e limites do cálculo; mudar toque/mapa aciona estados de interação; mudar cache de gates aciona integridade da evidência. Uma regra sem aplicabilidade demonstrada não vira checklist adicional.

A seleção inicial usa função dos arquivos, diff e riscos declarados, e pode ser corrigida pelo revisor. Não depender apenas de regex sobre título: frases como “sem persistência” não demonstram risco. Se houver ambiguidade em dado, contrato ou salvaguarda, ampliar o exame desse ponto.

Orçamento inicial de piloto: pacote padrão de até 30.000 caracteres totais, incluindo instruções, metadados, evidências e diff. Contexto adicional de até 30.000 caracteres por rodada mediante pergunta registrada. São limites operacionais configuráveis, não medida de segurança nem promessa de tempo.

Acima do orçamento, o CLI mostra o inventário e propõe partes coesas dentro da mesma revisão, com cobertura acumulada por parte. Nenhum arquivo desaparece silenciosamente; nenhuma aprovação integral nasce de truncamento. Mudança extensa ou arriscada pode exigir revisão maior e deixa de ser chamada de rápida. Não gerar tarefas artificiais só para caber no limite.

Artefatos gerados ficam fora do corpo por função comprovada, mantendo caminho e motivo no inventário; examinar gerador e contrato quando relevantes. Configuração autoral, requisitos, regras e patches locais em `.mentor/` continuam auditáveis. Não excluir `contexto.json` inteiro como vista nem usar extensão Markdown como sinônimo de nota.

## Cobertura reutilizável sem aprovação vencida

Persistir um registro compacto por revisão em `docs-mentor/auditorias/`, estendendo os tipos existentes com versão de esquema e modalidade. Pacotes grandes são derivados; o registro contém identificadores e referências, não cópias de planos e logs.

Campos necessários: tarefas vinculadas, base, retrato candidato, arquivos e hashes de conteúdo/modo, contratos consultados, revisão de critérios e regras aplicáveis, evidências usadas, autoria/sessão declarada, partes verificadas, exclusões, achados e relação com revisão anterior.

Regras de validade:

- Preparada, em revisão, aprovada, reprovada, parcial e desatualizada são estados distintos. Apenas parecer registrado com cobertura válida conta; preparação nunca zera pendência.
- Alterar código, testes, contrato adjacente, critério ou regra relevante invalida a cobertura afetada. Mudança em dependência/configuração com impacto transversal pode invalidar toda a revisão. Na dúvida sobre impacto, invalidar de forma conservadora.
- No primeiro MVP, invalidar no nível de arquivo e dos contratos registrados; não construir grafo semântico de dependências. Ajustar o alcance se os testes mostrarem uma lacuna.
- Mudança apenas em carimbo, índice gerado ou narrativa de estudo não invalida código. Essa exceção é uma lista explícita de campos/artefatos, não uma liberação de toda a pasta `docs-mentor/`.
- Capturar retrato estável, checando se arquivos mudaram durante a preparação; revalidar ao registrar e finalizar. O revisor deve ler a versão capturada, não arquivos vivos que o implementador continua editando.
- Gate e revisão têm identidades diferentes: gate verifica seus insumos/comando; parecer verifica código, critérios e contexto. Reutilizar primitivas de hash existentes sem assumir que o cache de gate certifica revisão.
- Um commit com duas tarefas entra uma vez no índice de unidades de mudança, com ambos os vínculos. Critérios diferentes continuam exigindo avaliações próprias mesmo quando compartilham o patch.
- Histórico legado: identificar primeiro commits únicos para evitar duplicação. Diff líquido é seguro quando base e candidato pertencem a uma sequência isolada; se houver interleaving de outras tarefas, não usar ingenuamente primeiro-parent até último-commit. Registrar a atribuição incompleta e tratar a unidade compartilhada explicitamente.
- Erro de Git, base inacessível, arquivo ilegível ou evidência ausente são ausência de comprovação, nunca diff vazio aprovado.

O pre-push confere o conteúdo do commit realmente enviado, inclusive de outro ramo/worktree. Não compara cegamente tudo ao HEAD corrente e não reutiliza evidência de conteúdo diferente. A identificação não pode depender apenas de um ID aparecer no assunto do commit.

## Achados que ajudam, sem transformar opinião em bloqueio

Bloqueante exige localização, impacto e cenário reproduzível ou argumento verificável: erro funcional/contrato, segurança/privacidade, integridade dos dados, desempenho com impacto demonstrável ou falsa evidência de verificação. Requisitos explícitos e regras de rigor continuam valendo. Tamanho do arquivo, preferência estética e documentação redundante não são defeitos por si sós.

Remover a instrução “auditoria que aprova tudo está quebrada”. Resultado sem achados é legítimo. Registrar escopo examinado e limites; não obrigar a inventar um item de `nao_verificado`. Não confundir “fora do escopo” com “critério exigido sem comprovação”.

Recomendações e observações ficam no próprio registro, sem triagem obrigatória imediata nem criação automática de tarefas. Bloqueante da mudança atual precisa ser corrigido ou ter tratamento humano permitido pelas regras vigentes; não desaparece porque foi vinculado a uma tarefa futura. Risco já aceito só retorna se surgirem fatos novos, prazo vencido ou mudança nas condições do aceite.

Roteiro de validação manual e resposta literal do humano são preservados juntos. Uma resposta “está tudo ok” cobre o roteiro que foi apresentado, salvo ressalva explícita. Resumo incompleto da IA não vira falha do usuário; ausência do roteiro ou do teste não autoriza inventar evidência. Cobrar o que falta enquanto a tarefa está aberta.

## A cada dez tarefas: integração e tendências

A cadência de dez tarefas com mudança auditável gera um lembrete para uma revisão transversal curta. Não bloqueia o desenvolvimento por contagem e não dispara agente/sessão automaticamente. Revisão geral completa continua sob demanda, como já prevê o processo.

A revisão periódica recebe os dez resumos e um índice de áreas/contratos alterados, não os dez diffs. Procura colisões entre mudanças, reincidências, riscos pendentes, critérios enfraquecidos e salvaguardas alteradas. Abre por padrão até dois recortes representativos, escolhidos por risco e por interação entre tarefas. Rotacionar uma área pouco examinada evita escolher sempre os mesmos arquivos. Declarar critério de seleção, cobertura e exclusões.

Orçamento de piloto: até 10.000 caracteres de resumos e até 20.000 de código/contexto selecionado. Amostragem não certifica todo o projeto. Risco concreto fora da amostra produz uma revisão focada identificada; não transforma silenciosamente o checkpoint em dez auditorias completas. Achado novo relevante pode impedir a próxima entrega por sua consequência, nunca simplesmente porque a cadência venceu.

Revisões aprovadas com conteúdo inalterado são reutilizadas. O checkpoint testa hipóteses novas sobre interações; não revalida toda a burocracia antiga. Erro repetitivo de evidência deve virar checagem mecânica na preparação/finalização, com teste de regressão, em vez de advertência em toda auditoria.

## Transição das 16 tarefas e AUD-005/006

Preservar arquivos, vereditos, limitações, decisões e achados das auditorias existentes. AUD-006 já está registrada no estado examinado; não prepará-la nem executá-la novamente. Os achados ainda sem destino continuam disponíveis. Decisões já tomadas em AUD-005 não voltam como cobrança sem fato novo.

Na implantação, oferecer uma única migração explícita de política, revisável em modo de simulação:

1. Inventariar as 16 tarefas por metadados e commits únicos, sem gerar seus patches integrais. Identificar contratos sensíveis, arquivos repetidos e evidências disponíveis.
2. Emitir mapa de cobertura: revisão legada limitada ao que foi demonstrado, trechos omitidos, pendências e unidades ainda não revisadas. Veredito antigo não vira certificado exato de conteúdo que ele não registrou.
3. Propor revisão focada no estado atual dos pontos de maior risco e uma amostra de integração. Incluir na priorização os arquivos relevantes omitidos em AUD-005 e as limitações/achados de AUD-006; não revisar cegamente dezesseis histórias antigas.
4. Registrar o marco de adoção. Cobertura nova passa a ser exigida prospectivamente. O restante fica como “legado não revisado”, fora da cadência de tarefas novas, após aceite explícito dessa transição. Não marcar como aprovado e não descartar achados conhecidos.
5. O legado volta ao exame quando for tocado, quando houver incidente ou quando um risco concreto justificar; uma área sem cobertura pode exigir contexto adicional ao ser alterada.

Essa transição reduz obrigação retrospectiva e precisa ser aprovada como parte da implementação. Este planejamento não a aplica. Não recriar prova vermelha ou validação humana de semanas atrás; quando a lacuna importa ao comportamento atual, testar esse comportamento agora e registrar a data real.

## Mudanças propostas, arquivo por arquivo

| Arquivo | Mudança |
| --- | --- |
| `.mentor/scripts/cmd-auditar.ts` | Substituir o empacotamento padrão por preparação incremental e checkpoint transversal; extrair commits únicos; teto total; contexto sob demanda; cobertura explícita; preservar leitura de AUD legada e resolução de achados. |
| `.mentor/scripts/revisao-incremental.ts` (novo) | Isolar captura de retrato, validade, cobertura por arquivo/contrato e diferenças entre rodadas. Um módulo com responsabilidade clara, sem novo serviço. |
| `.mentor/scripts/cli.ts` | Expor modalidades por tarefa, checkpoint, contexto adicional e simulação de migração; ajuda declara exatamente o efeito. |
| `.mentor/scripts/tipos.ts`, `.mentor/esquemas/tarefa.json`, `.mentor/esquemas/contexto.json` | Tipos versionados de revisão, referências leves nas tarefas, riscos declarados e política/orçamento/cadência; compatibilidade com registros antigos. |
| `.mentor/scripts/cmd-tarefa.ts` | Preparação/finalização validam evidências e cobertura atuais; guardar roteiro e resposta literal; não duplicar revisão nem rodar gates válidos novamente. |
| `.mentor/scripts/cmd-hooks.ts` | Pre-push valida cobertura contra conteúdo enviado e verifica alterações após revisão, incluindo outro ramo/worktree e unidades sem ID de tarefa. |
| `.mentor/scripts/cmd-doctor.ts`, `.mentor/scripts/vistas.ts` | Mostrar contagem compacta de revisões válidas, desatualizadas e legado; checkpoint como aviso; parar de extrair patches históricos para o aviso de rotina. |
| `.mentor/scripts/cmd-verificar.ts` | Validar referências e estados de cobertura sem confundir parecer com execução de gate. |
| `.mentor/nucleo.md`, `.mentor/processos/revisao.md`, `.mentor/processos/tarefa.md`, `.mentor/processos/entrega.md` | Uma regra coerente de revisão antes de entrega, independente de PR; remover pressão por achados e lote obrigatório; manter autorizações e validação humana. |
| `docs-mentor/contexto.json` | Adotar a política após aprovação, mantendo PR dispensado; registrar marco e tratamento explícito do legado. |
| `docs-mentor/melhorias-do-pacote.test.ts` | Regressões mecânicas das falhas e da nova cobertura. |
| `docs-mentor/melhorias-do-pacote.md`, `docs-mentor/tutorial-comandos.md` | Registrar correção aplicada e comandos reais após implementação; não apresentar proposta como funcionalidade disponível. |

Reutilizar `cmd-plano.ts` e primitivas de `fingerprint.ts` onde forem compatíveis, sem reestruturar o executor inteiro. Não sobrescrever manifesto de pacote para esconder divergências locais. Registrar o patch segundo “Corrigidas aqui” e levá-lo ao pacote antes de uma atualização que o substitua.

Identidade das revisões: `REV-NNN`, número gerado monotonicamente pelo Mentor, independente do ID da tarefa. Nova captura depois de correção, reabertura ou expiração gera outro REV e aponta para o parecer anterior; não sobrescreve histórico. Revisões parciais identificam suas partes sem criar novos IDs de tarefa. Vários critérios ligados à mesma unidade permanecem referenciados no mesmo REV.

Interface proposta, ainda inexistente: `auditar preparar --tarefa <ID>`; `auditar preparar --checkpoint`; `auditar contexto <REV> --arquivo <caminho-relativo> --motivo <pergunta>`; `auditar migrar --simular`. O contexto adicional resolve o caminho contra a raiz do projeto, rejeita travessia por `..`, symlink que escape da raiz, caminho absoluto e arquivo binário quando não suportado, e aplica limite total da resposta; registra a pergunta e os bytes fornecidos. Manter `auditar registrar` e `auditar resolver` para IDs AUD legados. Com `auditar preparar` sem flags, apenas exibir ajuda com as modalidades, o estado legado e os comandos explícitos. O lote AUD antigo deve exigir opção legada explícita; nunca voltar a preparar silenciosamente dezesseis tarefas.

## Entrega e critérios de aceite

Executar em três fatias dentro do escopo aprovado, sem abrir automaticamente três tarefas:

1. Preparação incremental, identidade/cobertura, registro compacto e testes; ainda sem mudar a política de fechamento.
2. Conectar finalização/pre-push e revisão independente, atualizar regras coerentemente e ativar a política para novas tarefas somente quando houver fluxo funcional completo.
3. Acrescentar checkpoint/transição, fazer simulação do legado e acompanhar dez tarefas reais para calibrar custo.

Critérios verificáveis:

- Mesmo commit vinculado a duas tarefas aparece uma vez; critérios de ambas continuam avaliados.
- Cinco commits intermediários isolados produzem um delta final, não cinco patches repetidos. Histórico intercalado não incorpora código alheio por engano.
- Nova rodada sem alterações reutiliza o parecer. Correção exige só delta/contexto afetado. Mudança de contrato, critério, dependência relevante ou regra não deixa aprovação antiga válida indevidamente.
- Preparar sem registrar não conta como auditado; parcial, reprovado e desatualizado não satisfazem cobertura necessária.
- Mudança durante captura ou após parecer é detectada. Arquivo novo, removido, binário ou renomeado não some; erro de Git não vira sucesso.
- Pacote respeita teto total; excesso vira partes identificadas, sem omissão silenciosa ou aprovação de parte não vista.
- Critério com evidência executada a exibe; declaração em texto não é execução. Validação humana mostra roteiro e resposta sem exigir repetição do teste por resumo mal escrito.
- Mudança na main sem PR percorre revisão, gates, autorização de fechamento e pre-push. Alteração após revisão e push de outro ramo/worktree são verificados contra o conteúdo correto.
- Checkpoint de dez tarefas não carrega automaticamente dez diffs nem bloqueia por atraso; amostra e riscos estão visíveis.
- AUD legada continua legível e com seus achados; migração não fabrica aprovação nem altera decisões anteriores.
- `doctor` calcula a cadência sem montar patches; consultas repetidas com os mesmos insumos reaproveitam índice derivado, reconstruível se faltar ou estiver inválido.

Validar com repositórios temporários nos testes do Mentor. O ensaio manual da Fatia 1 também roda em clone ou repositório descartável: não preparar uma REV para TASK-BG-024, TASK-RF-046 nem outra tarefa real já ligada a uma AUD; preparar novamente tarefa histórica muda a trilha de revisão. No ambiente temporário, criar tarefa e commits de exemplo, gerar o pacote, registrar o resultado e eliminar o ambiente temporário ao final. A Fatia 1 não altera `task finalizar` nem pre-push. Um ensaio de duas sessões e uso de parecer vencido pertence à Fatia 2, quando essa integração existir, e gates declarados da tarefa serão executados por `task gates` na respectiva etapa.

## Custo esperado e como decidir se funcionou

Meta de engenharia: processar cada alteração nova uma vez, mais deltas de correção e contexto justificado. Com N tarefas, deltas D e S de contexto selecionado, buscar custo de leitura proporcional a `soma(D) + S + metadados(N)`, sem multiplicar todo o histórico pelo número de auditorias. É meta, não complexidade medida ou garantia para qualquer grafo de dependências.

Registrar automaticamente caracteres totais entregues, unidades únicas/repetidas, reaproveitamento, tempo observado quando disponível, rodadas e achados que exigiram correção. Separar mudanças rotineiras de mudanças grandes ou sensíveis. Alvo inicial: revisão rotineira em uma rodada e poucos minutos; o limite real é completar o escopo, não encerrar pelo relógio.

Após dez tarefas, comparar a preparação nova com a antiga em simulação, sem pedir duas revisões humanas iguais. Se o custo fixo de outra sessão dominar mesmo com pacotes curtos, propor revisão independente obrigatória por risco, preservando checagem local em todas e amostragem periódica. Não alterar essa política silenciosamente.

Limitação assumida: revisão incremental e amostragem não eliminam regressões nem certificam todo o projeto. Conservam as salvaguardas essenciais e tornam explícita a cobertura que de fato existe. A revisão geral completa permanece disponível por incidente, mudança arquitetural relevante ou pedido do humano.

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

1. Preparação de uma tarefa existente em clone temporário gera um único `REV-NNN`, versão de esquema declarada e pacote até 30.000 caracteres contando todas as seções. Sem flags, o comando apenas explica os modos; o lote histórico exige `--lote-legado`.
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

O documento integral acima foi o plano da Fatia 1 e acompanha a narrativa da TASK-CHORE-031. A Fatia 2 tem plano aprovado preservado na narrativa da TASK-CHORE-032; ambas mantêm suas evidências separadas. O checkpoint e a migração do histórico continuam na Fatia 3.
