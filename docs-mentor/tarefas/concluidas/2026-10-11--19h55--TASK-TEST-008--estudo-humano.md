# TASK-TEST-008 · Campanhas geradas para conservação, integridade e matriz do laboratório

> **Emenda ao Portão 1 aprovada pelo mantenedor no chat em 11/10/2026**, para resolver o bloqueio RNF-21: incluir pino@10.4.0 como devDependency exata, um único node/campaignLogger.ts, eventos estruturados campaign.started, campaign.completed e campaign.failed em stderr, stdout reservado ao relatório JSON, testes de nível/formato/saída/exit code e segurança de dados, e convenção registrada no Mentor. A aprovação cobre esta instrumentação da CLI; worker/UI permanece fora do escopo.

## Plano de implementação (Portão 1)

### Problema e decisão

A frente E pede exploração sistemática dos invariantes do routing-lab. O trabalho recuperado é a primeira fatia E1: campanhas offline de conservação de pacotes, integridade da rota e equivalência da matriz. A tarefa não corrige algoritmo, agrupamento, ranking, custo ou comportamento de produção. O agrupamento de pacotes na mesma rua normalizada e número é comportamento normal quando todas as ocorrências permanecem conservadas.

A solução aprovada usa fast-check@4.10.0 para geração e shrinking, integrado ao Vitest existente. A emenda aprovada acrescenta pino@10.4.0, somente na CLI Node, para cumprir o RNF-21 sem alterar o bundle da aplicação. Os geradores, metamorfismos e oráculos do domínio continuam sendo código do laboratório. Seeds, caminhos de replay, shrinking e saídas sintéticas tornam cada contraexemplo verificável.

Alternativas comparadas: fast-check (MIT) se integra ao TypeScript/Vitest e oferece geração, seed, replay e shrinking; JSVerify (MIT) oferece property testing, estado RNG e shrinking, mas tem encaixe menos favorável ao TypeScript atual; Hypothesis (MPL-2.0) é uma implementação madura em Python, mas exigiria duplicar cenários ou introduzir uma ponte para o runtime TypeScript. Vitest com fixtures determinísticas segue útil como controle, mas não substitui geração e redução sistemáticas. Nenhuma dessas ferramentas fornece os oráculos do domínio.

O escopo declarado inclui geradores, propriedades, CLI, logger, testes, documentação, dependências e relatórios sintéticos; esforço IA XG. A divisão foi reavaliada antes de executar: os arquivos integram uma única campanha que gera, reduz, reproduz e relata os mesmos casos; separar CLI e evidência do contrato produziria acoplamento temporário. E2, E3 e F continuam independentes e pendentes.

### Contratos e componentes

- campaignCases.ts define cenários e transformações sintéticas determinísticas. Deve permitir duplicatas de pacote no mesmo endereço canônico sem converter a quantidade de pacotes em quantidade de pontos.
- campaignProperties.ts define propriedades fast-check e mantém geradores separados dos oráculos. As três famílias são conservação de pacotes, integridade de sequência/pernas e equivalência sync/async/cache da matriz. Inclui metamorfismo por renomeação bijetiva de IDs e injeção controlada de falha.
- campaignProperties.test.ts executa as propriedades no Vitest com seeds fixas nos testes de regressão, limites pequenos no ciclo rotineiro e controle independente para cada conclusão.
- campaign.ts oferece execução totalmente offline por seed e replay; registra a configuração, revisão/identidade do código, classificação, contraexemplo mínimo e evidências sintéticas em .mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/. O Pino loga eventos fixos da execução em stderr; o relatório JSON permanece isolado em stdout.
- campaignLogger.ts concentra a criação do logger Pino da CLI, com categoria routingLab.campaign, níveis info/error e campos técnicos seguros. Mensagens de exceção e caminhos de arquivos não são enviados ao log.
- campaign.test.ts comprova o processo CLI real: stdout parseável como JSON, eventos Pino em stderr e código 1 com falha de I/O sem caminho nem mensagem de exceção nos logs.
- package.json/package-lock.json fixam fast-check@4.10.0 e pino@10.4.0 como dependências de desenvolvimento e disponibilizam lab:campaign. O padrão de stack Pino e docs-mentor/contexto.json registram a categoria e os eventos da CLI.
- O README do routing-lab documenta comandos, seed, replay, streams e a diferença entre defeito demonstrado, comportamento normal e inconclusivo. O padrão fast-check registra a ferramenta de teste; o padrão Pino e docs-mentor/contexto.json registram a categoria da CLI e sinais de pacote/arquivo.
- TASK-BG-075 é reconciliada com evidência: C2a concluída; C2b concluída no CLI, com captura worker/UI fora do escopo; fatias D registradas concluídas; E e F permanecem pendentes, com esta tarefa como primeiro resultado de E.

### Critérios verificáveis e testes

1. Multiconjunto de pacotes invariável sob normalização/agregação, incluindo vários pacotes no mesmo endereço rua+número: `campaignProperties.test.ts` > “conserva ocorrências de pacotes e trata endereço rua+número agregado como normal”.
2. Sequência e pernas comparadas com oráculos/controles independentes: `campaignProperties.test.ts` > “confere permutações e detecta perda/duplicação por oráculo de identidade independente” e “registra o falso positivo do auditor com controle aceito pelo validador independente”.
3. Matriz síncrona, assíncrona e cacheada equivalente; renomeação bijetiva de IDs não altera a estrutura: `campaignProperties.test.ts` > “mantém equivalência sync/async/cache e metamorfismo por renomeação bijetiva de IDs”.
4. Falha injetada reproduzida por seed/caminho e reduzida: `campaignProperties.test.ts` > “injeta perda de pacote, reduz o contraexemplo e reproduz seed/caminho”.
5. CLI offline aceita seed/replay e produz relatório sintético sem nome/CPF nem redação automática de endereço/número: campaign.test.ts > “executa offline, reproduz saída para a mesma seed e não inclui nome ou CPF” e “reproduz o contraexemplo exportado pela campanha”.
6. CLI real envia eventos Pino com categoria e níveis corretos a stderr, mantém stdout como JSON e retorna 1 em falha sem logar caminho/mensagem: campaign.test.ts > “CLI real mantém stdout JSON e envia início/conclusão estruturados a stderr” e “falha de I/O sai com código 1 e não inclui caminho nem mensagem no log”; campaignLogger.test.ts verifica níveis, categoria e preservação de rua/número operacionais.

O teste de falha estruturada foi escrito antes da implementação. O Mentor registrou o vermelho limpo em TASK-TEST-008-testes-1791758345091.log: somente a asserção de contrato falhou, sem falhas de ambiente. A primeira tentativa não herdou ROUTING_LAB_PYTHON e foi descartada como evidência de vermelho porque contaminava a suíte com falhas de OR-Tools. Depois do verde focado, foram executados os quatro gates completos pelo Mentor.

### Oráculos, controles e limitações

A campanha não pode declarar integridade usando somente audit/oracles se o resultado esperado é calculado pelo mesmo percurso do código sob teste. Para rotas, comparar sequência, pares de arestas e endpoints com uma construção independente e controles fixos. Para matrizes, usar resultados fixados e chaves renomeadas por bijeção; uma simples dupla chamada ao mesmo provedor não prova independência.

A reprodução anterior indicou um falso positivo do auditor: uma entrega única com início e fim fixos pode ter routeSequence [del_e1_0], nenhuma perna e distância zero; runLabCli e validateRouteIntegrity aceitam o caso, enquanto o auditor exige uma perna extra (delivery, null). E1 deverá registrar reprodução, controle e limitação do oráculo. Isso é defeito demonstrado no auditor/oráculo, não no agrupamento nem no comportamento do produto; não corrigi-lo nesta fatia.

A classificação usa: defeito demonstrado somente com reprodução e controle que discriminem a falha; comportamento normal quando o controle satisfaz o contrato, incluindo a agregação rua+número; inconclusivo quando os oráculos não discriminam ou a reprodução não se sustenta. Saídas usam dados sintéticos, não incluem nome/CPF e não ocultam endereço ou número por si sós.

### Saídas e escopo

Relatório versionado em .mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/, com seeds, manifestos e contraexemplos mínimos. A dependência de teste não entra no bundle de produção. Não há captura de worker/UI, rede real, mudança de custos/ranking/algoritmo ou medição F. A campanha não declara ganho, taxa ou eficiência; F precisa de baselines e medições comparáveis.

## Decisões tomadas
A fatia recuperada ficou em E1, totalmente offline, com `fast-check@4.10.0`. A propriedade de conservação compara ocorrências de pacotes e preserva como normal um marcador por endereço canônico rua+número. O controle de perda usa um oráculo próprio de identidade e quantidade, separado do comparador da propriedade principal. O achado no auditor fica registrado como defeito demonstrado do auditor offline; não foi corrigido dentro desta fatia de campanha.

## O que não foi feito, e por que
E2/E3 e F seguem pendentes. A captura worker/UI, rede real, medições de produção, correção do auditor, algoritmo, ranking, custos e agrupamento ficaram fora do escopo aprovado. O falso positivo precisa de uma tarefa de correção própria para manter a campanha como evidência e separar diagnóstico de mudança no auditor. Nenhuma conclusão de eficiência ou qualidade comparável foi atribuída a E1.

## Testes de descoberta
O gate vermelho da recuperação, antes da implementação Pino, ficou registrado em docs-mentor/.evidencias/logs/TASK-TEST-008-testes-1791756039206.log; os primeiros testes em esqueleto também expuseram módulos e contratos ainda ausentes. Para a emenda Pino, a primeira tentativa de gate não herdou o ambiente OR-Tools e teve falhas alheias; a repetição com o Python virtual da worktree isolou somente o teste de contrato. O Python do sistema não foi alterado.

A campanha final rodou 100 casos em cada família, com seeds 750075 (pacotes), 750076 (rota, com controles de perda e duplicação) e 750077 (matriz). O controle de falha usou seed 750078, caminho `0:0`, reduziu a entrada para `[[0]]` em uma redução e reproduziu o mesmo contraexemplo. A repetição pelo CLI leu `counterexample.json` e preservou seed, caminho e fingerprint do código.

## Aprendizados
Quantidade de pacotes não precisa igualar pontos/paradas: o controle sintético conservou todos os pacotes em dois marcadores para cinco ocorrências e classificou a agregação como normal. As 300 execuções são exploração sintética reproduzível, não amostras independentes nem taxa de confiabilidade. A matriz confere implementação contra tabela fixa e metamorfismo de IDs, mas não certifica uma malha viária real.

A rota sintética de uma entrega com início e fim fixos foi aceita pelo oráculo de identidade e pelo validador de integridade, com zero pernas físicas esperadas/observadas; o auditor offline emitiu `leg-sequence-mismatch`. O controle de extremidades livres não emitiu o mesmo achado. A classificação fica limitada ao falso positivo do auditor nesse caso, não ao agrupamento nem ao produto de roteirização.

## Roteiro Sugerido de Validação Manual (Usuário)
Não se aplica ao código: a mudança é ferramenta offline, sem UI, persistência ou algoritmo de produção. A validação humana do spike é a leitura das reproduções e da classificação no relatório antes do fechamento.

## Desfecho e Validação Real

- CLI: `npm run --silent lab:campaign -- --seed 750075 --runs 100 --output .mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/seed-750075`. O stdout foi analisado como JSON puro; stderr contém campaign.started e campaign.completed, ambos em info e categoria routingLab.campaign.
- Replay: `npm run --silent lab:campaign -- --replay .mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/seed-750075/counterexample.json --output .mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/replay`. Seed 750078, caminho `0:0` e contraexemplo mínimo `[[0]]` foram preservados, com replayed: true.
- Resultado: 100 casos por família; agregação rua+número classificada como normal; o único defeito demonstrado permanece o falso positivo leg-sequence-mismatch do auditor para entrega única com extremos fixos, discriminado pelo validador independente e pelo controle de extremos livres. E1 não conclui qualidade ou eficiência comparável.
- Fingerprint final idêntico nos manifestos de campanha e replay: `2470c5e5199c2aa13065a5c01252a2852e4653ee7d8d5e779914bb02a01aa113`. Evidências em `.mentor-saidas/routing-lab/TASK-TEST-008/campaign-e1-final/seed-750075/` e `replay/`; sem nome ou CPF, sem ocultação de endereço/número operacional.
- Gates do Mentor, todos aprovados na mesma árvore: tipos (`TASK-TEST-008-tipos-1791758631826.log`), lint (`TASK-TEST-008-lint-1791758661300.log`), testes (`TASK-TEST-008-testes-1791758706894.log`, 177 arquivos/2.075 testes) e build (`TASK-TEST-008-build-1791758725936.log`).
- `node mentor.mjs verificar`: aprovado, 37 patches locais válidos. Revisão final registrada: 13 arquivos, zero achados; o padrão Pino foi carregado e o bloqueio RNF-21 anterior foi resolvido.
- O mantenedor autorizou explicitamente a finalização após a apresentação dos resultados e evidências na conversa; a validação humana foi registrada no Mentor. O comando oficial de fechamento concluiu TASK-TEST-008 e promoveu esta narrativa para tarefas concluídas. E2/E3, captura worker/UI e F continuam pendentes.
