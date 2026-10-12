# TASK-BG-075 · Detecção automática de falhas e avaliação científica do laboratório

## Situação reconciliada · 11/10/2026

Este épico continua aberto porque a avaliação integrada F não foi concluída como um todo. As evidências das fatias registradas mostram: auditoria/oráculos e geração em TASK-RF-094/095; C1 em TASK-RF-096; C2a em TASK-RF-097; C2b concluída no CLI em TASK-RF-098/099; D concluída em TASK-RF-100 e TASK-BG-076 a TASK-BG-080; e E1/E2/E3 concluídas em TASK-TEST-008/009/010. F1/TASK-TEST-011 produziu 60 amostras (30 por cenário), sem falhas de execução e com fingerprints estáveis. O controle RF-095 de três endereços/cinco pacotes foi normal; a fixture sintética de oito entregas ficou inconclusiva para três heurísticas individuais por gaps de qualidade, sem violação contratual demonstrada. O relatório F1 foi conferido pelo mantenedor, a validação humana foi aprovada e TASK-TEST-011 foi concluída pelo Mentor em 12/10/2026. A avaliação F mais ampla permanece aberta para baseline humana histórica, validação de campo e memória de pico; o fechamento do épico será avaliado depois dessas frentes. TASK-CHORE-063 fixa o ambiente Python/OR-Tools usado nos gates. As correções aprovadas dessas fatias não devem ser reabertas nesta tarefa.

C2b cobre o diário incremental, os eventos de matriz e a captura HTTP no CLI. A captura no worker/UI permaneceu fora do escopo de C2b. D inclui objetivo e métrica efetivos do OR-Tools, map matching, integridade das pernas e preservação de restrições de conversão nos snapshots Node.

E está concluída nas fatias registradas. TASK-TEST-008 executou E1: 100 casos por família (pacotes, rota e matriz), seed principal 750075 e replay da perda injetada (seed 750078, caminho `0:0`, contraexemplo mínimo `[[0]]`). A agregação canônica rua+número foi classificada como comportamento normal; o achado separado foi um falso positivo `leg-sequence-mismatch` do auditor offline em entrega única com endpoints fixos, ausente no controle de extremidades livres. A emenda ao Portão 1 para cumprir o RNF-21 foi aprovada; Pino CLI foi incluído, os quatro gates passaram (177 arquivos, 2075 testes), seis critérios foram evidenciados e a revisão registrou zero achados. O mantenedor autorizou o Portão 2 e TASK-TEST-008 foi concluída pelo Mentor em 11/10/2026.

TASK-TEST-009 concluiu E2: campanhas de legalidade topológica com seed 750079 em 100 casos, seis controles fixos, comparação de alcançabilidade A*/Dijkstra independente, verificação de direção, restrições no/via-way, endpoints e monotonicidade por remoção de arestas. A injeção de falha foi detectada, reduzida sete vezes e reproduzida pela CLI (seed 750084, caminho `0:0:0:0:0:0:0:0`); execução e replay conservaram o fingerprint `588b4162615d1cf059bbf041b4e28426ca55de2b08c2a642a10bb48766171cec`. Os quatro gates passaram sobre a mesma árvore, a revisão registrou zero achados e o Portão 2 foi autorizado pelo mantenedor. A campanha usa grafos sintéticos e não altera algoritmos, ranking ou dados de produção.

TASK-TEST-010 concluiu E3: a campanha de identidade tipada reproduziu a colisão entre IDs numéricos/textuais na chave de estado do A*, comparou alcançabilidade com Dijkstra independente, validou controles/metamorfismo e repetiu o contraexemplo reduzido após a correção. Os gates passaram (177 arquivos, 2.086 testes), a revisão registrou zero achados e o fechamento registrou dispensa justificada de validação manual; isso não prova ocorrência em rota real, que permanece inconclusiva. E1/E2/E3 não reabrem correções D já validadas nem alteram agregação canônica rua+número. F1/TASK-TEST-011 executou 30 repetições por cenário com dados brutos, auditoria independente e estatísticas por fase. O mantenedor aprovou o relatório e o Mentor concluiu a tarefa em 12/10/2026. O controle RF-095 3/5 foi normal; a fixture sintética ficou inconclusiva para qualidade ótima, sem defeito demonstrado. A avaliação F mais ampla permanece aberta para referência humana histórica, validação de campo e medição de memória.

A investigação e o plano originais abaixo são preservados como evidência histórica. Menções a C2b/D pendentes, à ponte sem correção ou a gates não executados descrevem o estado daquela rodada; o estado vigente é o registrado nesta reconciliação e nas tarefas concluídas. O achado de E1 sobre o falso positivo do auditor é classificado separadamente e não altera a conclusão sobre agrupamento normal rua+número.

## Ampliação solicitada pelo mantenedor

O pedido posterior ampliou explicitamente a investigação para todo o processo: criação de romaneios, receitas, motores, matrizes, fórmulas, resultados, logs e ferramentas para detectar falhas sem depender de descoberta manual. A investigação inicial abaixo fica preservada. A campanha e o plano seguintes substituem o antigo recorte de implementação limitado à ponte OR-Tools. Não houve alteração de código do produto.

Evidências persistidas: `.mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/`. O `campaign-summary.json` resume as verificações; os manifestos, cenários, matrizes, respostas HTTP, scripts e hashes permitem revisar e reproduzir os resultados. O plano completo está no final desta narrativa. Cadastro ou registro deste plano não constitui aprovação de implementação.

## Pedido e autorização

O mantenedor pediu investigar o trecho #4, de Prudente de Morais 1620 para Visconde de Pirajá 539, explicar por que as paradas 13 e 14 são atendidas depois de uma primeira passagem e procurar inconsistências no código. Autorizou criar tarefa se necessário. Este registro reserva a correção dos defeitos demonstrados; a implementação ainda depende de plano e Portão 1. A tarefa permanece aberta na reserva.

Proporcionalidade: pediram uma investigação e autorizaram uma tarefa; registra-se uma tarefa com evidências e escopo de correção da ponte existente, sem introduzir algoritmo, dependência ou regra de atendimento obrigatório na primeira passagem.

## Evidências e limites

- Código examinado na main: `0ab5708`, principalmente `__utilidades-back-office__/routing-lab/algorithms/ortoolsRecipe.ts`, `providers/ortoolsServer.py`, `providers/ortoolsClient.ts`, `providers/matrix.ts`, `providers/valhallaProvider.ts`, `core/runner.ts`, `core/recipe.ts`, `core/registry.ts` e `spikes/ortools/contracts.ts`, todos sob `__utilidades-back-office__/routing-lab/`.
- Imagens e dossiê anexado: rodada `run_2026-10-09T06-23-25-666Z`, Valhalla local, SAVINGS + SIMULATED_ANNEALING, limite 10 s. Este é o caso dos 733 m, 57 s e 21 vértices.
- JSON `experimento-run_2026-10-09T06-31-48-352Z.json`: outra rodada, motor `local`, com início efetivo externo em `manifest.endpoints`. Sua v2 termina em Prudente de Morais; não reproduz a numeração da imagem. Não misturar as duas rodadas.
- Planilha `__utilidades-back-office__/romaneios/06-07-26/06-07-2026.xlsx`: 83 linhas de pacotes. A dimensão declarada da worksheet é incompleta; leitura streaming exige recalcular/resetar dimensões. Os 83 rastreios coincidem integralmente, como multiconjunto, com os pacotes do cenário do laboratório.
- Roteiro `__utilidades-back-office__/romaneios/06-07-26/2026-07-06-V6CY-IPANEMA (1).json`: 83 linhas, 48 pontos e 22 paradas humanas.
- No JSON do laboratório, todas as dez receitas candidatas cobrem os 48 endereços, sem duplicação de membros ou IDs de parada na sequência. A referência humana também cobre os 48. O dossiê Valhalla lista os mesmos totais; não foi fornecido o JSON estruturado daquela rodada.
- Medição atual por HTTP nos serviços locais: Valhalla 3.9.0, tileset `1791517562`; OR-Tools 9.15.6755. Nenhum serviço foi reiniciado ou reconfigurado. O script temporário de inspeção não integra o produto.

## Explicação do trecho #4

As paradas da imagem são: #3 `stop_g11`, #4 `stop_g9`, #12 `stop_g14`, #13 `stop_g6`, #14 `stop_g7`, #15 `stop_g5`. A parada #13 agrupa a região de Visconde de Pirajá 623; #14 agrupa 580/595.

O problema modelado é um TSP assimétrico aberto sobre âncoras, com partição previamente fixada. O OR-Tools recebe custos de pares, não a polilinha ou a lista de paradas pelas quais cada par passa. Visitar um nó no solver significa programar seu atendimento; atravessar a rua de uma parada durante outro arco não significa atendê-la. O código não adiciona disjunções para tornar essas visitas opcionais.

Comparei a ordem original `0,1,2,3,4,...,12,13,14,15,...,20` com `0,1,2,3,13,14,4,...,12,15,...,20`, mantendo âncoras, início, fim livre e parâmetros. Coordenadas precisas das âncoras foram recuperadas da partição do JSON local por proximidade com a tabela arredondada do dossiê. Os parâmetros auto enviados foram `top_speed=50`, `traffic_signal_penalty=15`, `maneuver_penalty=5`, `use_highways=0.5`, `use_tolls=0`, `service_penalty=15`.

| Arco | Metros da matriz | Segundos da matriz |
|---|---:|---:|
| 3 → 4 | 733 | 57 |
| 3 → 13 | 464 | 38 |
| 13 → 14 | 108 | 7 |
| 14 → 4 | 161 | 11 |
| 12 → 13 | 421 | 35 |
| 14 → 15 | 234 | 24 |
| 12 → 15 | 763 | 68 |

Os arcos afetados da original somam `733+421+108+234 = 1496 m` e `57+35+7+24 = 123 s`. Na alternativa somam `464+108+161+763 = 1496 m` e `38+7+11+68 = 124 s`. O resto da sequência mantém 4033 m e 396 s.

| Sequência completa | Distância da matriz | Tempo da matriz |
|---|---:|---:|
| Original | 5529 m | 519 s |
| Antecipando 13 e 14 | 5529 m | 520 s |

A antecipação não elimina a segunda passagem: o trecho 12 → 15 ainda exige atravessar essa região. Caminhada, serviço, quantidade de paradas e overhead permanecem constantes com a mesma partição. A matriz arredondada favorece a original por 1 s. Não há evidência de ganho de distância ou de parada perdida nesse caso.

Como contraprova à interpretação literal desse segundo, também consultei `/route` para as sequências completas, no mesmo fatiamento de até 20 locations do cliente existente: original 5520 m/532 s e alternativa 5520 m/531 s, com arredondamento por perna. A ordem do segundo se inverte entre matriz e traçado. A diferença não sustenta uma superioridade operacional material. O custo da matriz é o que o solver efetivamente minimiza. Este ensaio compara duas sequências; não prova ótimo global.

## Achados da inspeção

### B01 · Bloqueante · Extração elimina o destino fixo e omite custo final

`providers/ortoolsServer.py:163`: o laço termina em `routing.IsEnd(index)` sem incluir o nó final real. O cálculo de custo usa apenas pares de `order_indices`, omitindo tanto o arco até um destino fixo quanto o retorno ao início em circuito fechado.

Reprodução no serviço existente, com matriz `[[0,1,50],[10,0,1],[10,10,0]]`, IDs `[a,b,c]`, serviços `[10,20,30]`, início 0, PATH_CHEAPEST_ARC, GREEDY_DESCENT e limite 1 s:

- Fim 2: resposta `SUCCESS`, sequência `[a,b]`, custo veicular 1. A solução precisa terminar em c; o custo veicular correto é 2. O destino e seu serviço desapareceram da resposta.
- Fim 0: resposta `[a,b,c]`, custo veicular 2. O circuito inclui c → a, custo 10; o custo veicular correto é 12.
- Fim livre: resposta `[a,b,c]`, custo veicular 2, como esperado para os arcos veiculares.
- O serviço do início também é excluído incondicionalmente. Isso exige distinguir origem externa sem serviço de uma entrega fixa que precisa ser atendida.

Esses defeitos não explicam a passagem pelas paradas 13 e 14: aquela rodada tem início externo e fim livre.

### B02 · Bloqueante · Status não correspondem ao OR-Tools instalado

`providers/ortoolsServer.py:31` e `:151`: os códigos atuais 2, 3 e 4 estão deslocados. No OR-Tools 9.15: 2 é sucesso parcial, 3 falha, 4 timeout, 5 inválido, 6 inviável e 7 ótimo. O caso sintético com fim fixo retornou `ROUTING_UNKNOWN_7` embora 7 seja conhecido. Falha normal pode ser classificada como timeout e timeout real como falha. Fonte primária: [enum da versão 9.15](https://github.com/google/or-tools/blob/v9.15/ortools/constraint_solver/routing_enums.proto).

### B03 · Bloqueante no contrato geral · Objetivo declarado não dirige a busca

`algorithms/ortoolsRecipe.ts:187` e `:230`: as duas receitas escolhem a matriz só por `costMetric`; não consultam `ctx.formula` nem `ctx.objectiveEvaluator`. O servidor usa somente o custo veicular no callback. Os tempos de serviço são somados depois, apenas no relatório, e são calculados com `DEFAULT_OPERATIONAL_ASSUMPTIONS`, não as premissas efetivas da rodada. Caminhada e overhead não integram a busca ou a soma desse diagnóstico. Em modo distância, o total diagnóstico mistura metros e segundos.

No caso atual, com partição fixa e peso veicular positivo, caminhada, atendimento e overhead são constantes na permutação. Portanto minimizar tempo veicular também minimiza a fórmula balanceada; este defeito não demonstra erro da ordem da imagem. O problema concreto é o contrato geral de suporte à fórmula própria e a descrição que promete uma otimização que não é encaminhada. Corrigir o contrato sem introduzir silenciosamente otimização conjunta de agrupamento e sequência.

### R01 · Recomendação · Geometria e parcelas usam fonte distinta das métricas

`providers/valhallaProvider.ts:833`: o enriquecimento troca geometria e nomes pelo `/route`, mas preserva distância/tempo da matriz. O dossiê já avisa que parcelas e tempo não fecham exatamente (530 s nas parcelas versus 519 s na matriz). A contraprova acima mostra inversão de 1 s entre as duas ordens. Não usar essa diferença como prova de melhora nem apresentar ambas as fontes como uma medição única.

### R02 · Recomendação · Operações de CPU são tempo multiplicado

`algorithms/ortoolsRecipe.ts:286` e a implementação individual geram `operationsCount = solveDurationMs * 10`. As 100000 operações exibidas correspondem a 10 s de resolução, não a contadores reais do OR-Tools. Elas não são comparáveis às operações instrumentadas das heurísticas locais e influenciam o controlador de orçamento como se fossem reais. A receita também recebe `seed` e `maxOperations` pelo contexto sem encaminhá-los ao solver; o rótulo determinístico precisa ser qualificado para busca limitada por tempo.

## Destino e escopo pendente

B01, B02 e B03 são achados históricos. As correções validadas da ponte, do objetivo efetivo e da métrica local constam em TASK-RF-100, TASK-BG-076 e TASK-BG-077; não reabrir essas correções nesta frente E. R02 continua como limite de telemetria comparável para a avaliação F. R01 permanece limite de medição; qualquer mudança que altere ranking ou motor exige tarefa e aprovação próprias.

Recomendação: conservar OR-Tools e corrigir seus adaptadores. Uma regra de atender sempre na primeira passagem seria uma restrição operacional nova e exige avaliação própria: pode piorar outras rotas e não elimina distância neste caso. Não foi solicitada sua implementação.

## Varredura obrigatória e cobertura

- Segurança: servidor local em loopback, mas com CORS `*` e sem limite explícito de corpo/tamanho da matriz. Qualquer origem aceita pelo navegador pode solicitar trabalho ao solver local; revisar controle de origem e limites antes de ampliar exposição. Não houve auditoria de dependências atual nesta inspeção.
- Dado pessoal: os insumos contêm endereços e rastreios. Foram apenas lidos localmente; as consultas aos solvers locais usaram coordenadas ou IDs sintéticos. Este registro omite os rastreios. Não foi constatada nova exposição externa no caminho examinado.
- Performance: R02 demonstra contagem e orçamento sem instrumentação real. O HTTPServer é serial; buscas longas ocupam o serviço até terminar, inclusive se o cliente cancelar a requisição. Não foi feito teste de concorrência.
- Requisito/contrato contradito: B01, B02 e B03.
- Gate que não checa nada: não constatado; gates não foram executados nem auditados integralmente.

Parecer do recorte da ponte: **REPROVADO**, pelos defeitos demonstrados. Comportamento específico das paradas 13 e 14: compatível com o modelo e com os custos medidos. Não é parecer do projeto inteiro ou prova de ótimo global.

## Desfecho e Validação Real

A inspeção confirmou cobertura dos insumos e reproduziu defeitos sintéticos no serviço existente. O ensaio alternativo não reduziu distância; mudou só 1 s conforme a fonte e seu arredondamento. Armadilhas: rodadas diferentes nos anexos; dimensão incompleta do XLSX; endpoint efetivo em `manifest.endpoints`; matriz e `/route` usam medidas diferentes; outras sessões trabalham em worktrees do repositório.

Não houve execução manual de UI nesta sessão; as imagens são evidência fornecida pelo mantenedor. Sugestão consultiva no laboratório: abrir a rodada Valhalla correspondente, inspecionar o trecho #4 e depois os trechos #13–15; conferir que as duas paradas têm todos os membros atendidos e que antecipá-las não elimina a travessia posterior. Ao comparar exportações, conferir runId e motor.

Gates de tipos, lint, testes e build: **NÃO EXECUTADOS**, porque houve inspeção e cadastro de tarefa, sem alteração de produto. Validação manual: não realizada nesta sessão. Os ensaios HTTP e a reconciliação da planilha são evidências pontuais, não gates de suíte. `node mentor.mjs verificar` aprovou a integridade dos registros (cinco famílias); essa checagem não substitui gates do produto. Implementação, validação de correções, fechamento e publicação permanecem pendentes.

## Campanha científica adicional: método, resultados e limites

Usei os geradores/fábricas existentes `node/corpusAdapter.ts:createSyntheticScenario` e `core/scenario.ts:createIndividualScenario`, o executor compartilhado `executeLabRun` e `runLabCli`. Os pontos e pacotes são sintéticos; os testes não dependem de copiar dossiês da tela. A geração específica por cliques ainda está dentro de `LaboratoryPage.tsx`; a fábrica canônica já pode ser chamada fora do navegador. Um script temporário foi necessário para reunir opções que a CLI ainda não expõe.

Foram preservadas 17 rodadas finais, 253 tentativas e 791 verificações diagnósticas. Há 776 verificações satisfeitas e 15 não satisfeitas. Essas contagens não são amostras independentes, taxa de confiabilidade nem aprovação da suíte. Uma falha é lacuna de ferramenta (`--recipes`); várias outras são repetições do mesmo defeito. A integração foi repetida ao isolar snapshot de map matching; os artefatos finais contam cada rodada salva uma vez.

- Receitas: todas as 15 cadastradas, individuais e agrupadas, conforme snapshots nos manifestos.
- Motores: `local`, `local-time` e Valhalla 3.9.0; OR-Tools 9.15.6755 como solver das suas receitas. Não são categorias intercambiáveis: a receita ordena; o motor determina o custo dos arcos.
- Casos: caminho aberto, destino fixo, retorno à origem, vários pacotes por endereço e pontos coincidentes; mais grafo desconectado, mão única, conversão proibida, recarga de snapshot, paridade de matrizes e injeção de perna ausente.
- Controle: seed 42, grafos pequenos conhecidos, início fixo; receitas OR-Tools clonadas com limite 1 s e GREEDY_DESCENT. Isto evita custo de campanha desnecessário, mas não certifica as variantes de produção com outras metaheurísticas e limites.
- Oráculos independentes: Dijkstra simples para 25 pares no grafo sem penalidades de conversão; enumeração de todas as permutações intermediárias dos pequenos cenários individuais; caminho legal explícito A–B–D–C com distância calculada pela soma de suas três arestas. A enumeração usa a matriz do motor para avaliar qualidade de ordenação, não prova que a própria matriz representa corretamente a realidade.
- Controle positivo: cobertura e contagem de pacotes nos casos normais, reconciliação de parcelas de tempo, ausência de vencedor estrito no grafo desconectado, retorno proibido na mão única e igualdade de sequência/métricas das 13 receitas não OR-Tools entre `runLabCli` e o núcleo no caso aberto. A paridade é deste caso e destes campos; não prova equivalência completa da CLI com o worker da tela.
- Valhalla: respostas das matrizes auto/pedestrian e status capturadas em `integration-http.json`. A integração mede preservação e consistência; não confronta o mapa real com uma verdade de campo independente.
- Logs: os callbacks existentes emitiram eventos de início/fim de tentativa durante a execução. Não oferecem atualmente todas as decisões intermediárias de uma busca em andamento. Eventos e stdout estão preservados.

### Novas reproduções discriminatórias

| Achado | Experimento e esperado | Observado | Evidência |
|---|---|---|---|
| B01, confirmado no pipeline | Quatro entregas, início/destino fixos, cobertura completa | As duas receitas OR-Tools falham nos três motores; individual acusa destino ausente e agrupada recebe três paradas em vez de quatro. O runner bloqueia corretamente a tentativa defeituosa. | `probe-*-fixed-end.json` |
| B04 · Exportação perde pacotes | Três endereços, cinco pacotes; XLSX com cinco linhas de pacote | Exportador usa apenas `delivery.packages[0]`, gerando três linhas. | `multi-package.xlsx`, `checks.json`, `browser/exportSpreadsheet.ts` |
| B05 · Snapshot perde conversões proibidas | Preservar restrição B: via 10 → via 20 proibida; caminho legal A–B–D–C, 341,42159160975314 m | `loadRoadGraphFromJson` descarta `turnRestrictions`. A busca no grafo recarregado usa A–B–C, 200 m. | `restricted-graph.json`, `restricted-graph-results.json`, `node/snapshotAdapter.ts` |
| B06 · Destino no nó pode ficar artificialmente inacessível | A* encontra caminho legal A–B–D–C até C; provedor precisa alcançar o mesmo destino no nó | `LocalRoadProvider` retorna desconectado/Infinity. Map matching insere o destino na chegada B–C proibida; a chegada legal D–C não alcança esse nó sintético no grafo dirigido. | `restricted-graph-results.json`, `providers/localRoadProvider.ts`, `src/utils/routing/match.ts` |
| B07 · Detector aceita perna ausente | Remover perna intermediária de tentativa válida deve invalidar evidência e elegibilidade | `validateRouteIntegrity` e `evaluateAttemptEligibility` continuam aceitando. É injeção de falha; não se constatou receita produzindo essa saída espontaneamente. | `missing-leg-injection.json` |
| B08 · Matriz assíncrona perde auditoria temporal | Preservar `timeBreakdown` e `timeEvents` do motor, como faz a construção síncrona | Distância/duração iguais; os dois campos desaparecem na versão assíncrona usada pelo runner. | `matrix-parity-probe.json`, `providers/matrix.ts` |

A CLI também aceita apenas parte da configuração da tela: não expõe seleção de receitas e seed em flags, agrupamento, extremos, referência, eventos ou política completa de orçamento. IDs desconhecidos podem ser ignorados e fórmula desconhecida pode recair em default. `local-time` sem grafo executa o provedor sintético mantendo o rótulo solicitado. O enriquecimento final de geometria Valhalla do worker não ocorre na CLI. Cada uma dessas diferenças precisa de caracterização e contrato; não apresentar um ensaio simplificado como reprodução exata de uma rodada da tela.

O runtime `tsx` usado por `lab:run`, `lab:explain` e `lab:benchmark-ortools` não está declarado nem instalado neste checkout. Para a campanha usei o esbuild já instalado, sem instalar pacote ou modificar scripts do projeto. Foi preciso adaptar o empacotamento de XLSX a ESM com `createRequire`; isso é uma peculiaridade do arnés, não defeito do laboratório. Uma chamada inicial usou um nome inexistente para a consulta de status; foi corrigida para o endpoint real antes da captura válida.

## Plano técnico inicial preservado · referência histórica da investigação

<!-- mentor:plano:inicio -->

### Objetivo e proporcionalidade

Transformar o laboratório em um executor de campanhas reproduzíveis, acessível à IA e ao mantenedor, que cria/importa cenários, executa configurações efetivas de todas as receitas e motores, captura evidências durante o cálculo e aponta automaticamente contraexemplos, problemas de eficiência e lacunas de evidência.

Problema canônico: testes baseados em propriedades, testes diferenciais e metamórficos, injeção de falhas, oráculos independentes e experimentação de otimização combinatória. Logs são observações; só um contrato verificável permite classificá-los como normalidade, defeito ou resultado inconclusivo.

Proporcionalidade: pediram detecção automática em todo o processo; proponho evoluir o núcleo e os comandos já existentes, com verificador independente e cenários compartilhados. O tamanho é XG porque envolve fronteiras de execução, dados e algoritmos; será dividido antes da implementação. Nenhum serviço novo, algoritmo de produção substituto ou plataforma de observabilidade é necessário. O objetivo não é executar indiscriminadamente todas as combinações nem prometer ausência universal de bugs.

TASK-BG-075 passa a iniciativa guarda-chuva, aberta na reserva. As fatias abaixo são propostas, sem IDs inventados ou cadastro automático nesta etapa. A direção e a primeira fatia são aprovadas antes de criar/iniciar trabalho em worktrees. Fatias distantes exigem refinamento antes de executar.

### Alternativas profissionais e decisão proposta

1. **Reusar `executeLabRun`, Vitest, manifestos e CLI; acrescentar auditoria externa ao resultado.** Preserva a equivalência com a tela, evita segunda implementação do produto e detecta contratos quebrados. É a direção recomendada. Custos: contratos efetivos, oráculos independentes, casos de regressão e manutenção de snapshots.
2. **Automatizar primeiro toda a interface.** Exercita cliques, importação e worker reais, mas é mais lento e sensível a rede/estado/DOM; não resolve sozinho a falta de oráculo. Reservar integração de navegador para fronteiras, exportações e diferenças de tela/CLI, após estabilizar o comando de campanha.
3. **Property testing com fast-check.** Geradores com seed e redução automática de contraexemplos são adequados à cobertura combinatória. Recomendada numa fatia posterior; avaliar versão e custo antes da instalação. Não construir um framework próprio de fuzzing/shrinking. Fonte primária: https://fast-check.dev/docs/core-blocks/.
4. **Solvers/exaustão como verdade de ordenação.** Enumeração independente para poucos pontos; limites inferior/superior para casos maiores. OR-Tools é participante, não oráculo único da própria ponte que tem defeitos. Heurísticas têm orçamento finito; gap positivo não significa erro de correção.

Na investigação inicial, tsx não estava instalado neste checkout e a campanha foi executada com esbuild. A dependência de desenvolvimento foi regularizada posteriormente em fatias concluídas; o estado atual do pacote está no package.json/lockfile. A decisão histórica não é uma pendência da frente E.

### Reuso, decisões e competências

Reusar `core/scenario.ts`, `core/runner.ts`, `core/manifest.ts`, `core/trace.ts`, `core/timeAudit.ts`, `core/eligibility.ts`, `core/validation.ts`, `core/objective.ts`, `providers/matrix.ts`, os três provedores atuais, `node/run.ts`, `node/explain.ts`, `node/benchmarkOrtools.ts`, fábrica sintética e fixtures existentes. Cada módulo novo abaixo cobre responsabilidade ausente: geração acessível, execução de campanha ou oráculo de auditoria; não duplicar avaliador operacional para conduzir a busca.

Decisões aplicáveis: grafo dirigido e ausência de contramão como invariante (ADR-002 legada); isolamento experimental do laboratório; dimensionamento/divisão (ADR-012); código/comentários em inglês e interface em português. A skill `consistencia-do-projeto` não declara diretrizes estruturadas aceitas para esta mudança. Propor ADR curta para contrato compartilhado de execução/evidência, com núcleo puro e adaptadores de I/O; registrar a decisão depois da aprovação, não como já aceita.

Habilidades selecionadas: `planejamento` (ondas e mérito), `spike-e-investigacao` (hipóteses e reproduções), `avaliacao-algoritmos-de-rota` (qualidade e custo), `roteirizacao-geoespacial` (grafo, matching e restrições), `test-design` (oráculos/controles/mutações), `contratos-de-api` (fronteiras dinâmicas) e `revisao` (parecer conforme processo). Padrões de TypeScript, Vitest e python-ortools já consultados; padrão de tsx deverá ser acrescentado quando adotado. Sem lacuna que justifique nova skill.

### Fatia A · Auditoria independente de artefatos · próxima entrega detalhada

Responsabilidade: ler cenário, manifesto e evidências já disponíveis; produzir achados estruturados e separar evidência insuficiente de conformidade. Deve executar sem solver ou rede. Não corrigir receitas para fazer a auditoria passar.

Arquivos sob `__utilidades-back-office__/routing-lab/`, salvo indicação:

- Novo `node/audit.ts`: entrada validada, classificação de achados, comparação de cobertura de entregas/pacotes, sequência versus pernas, extremos, partição, unidades, parcelas e proveniência; `findings.json` e relatório curto. Ler pacote `{scenario, manifest}` ou arquivos explícitos; rejeitar formato errado e opções desconhecidas. Distinguir contrato violado, baixa qualidade, limite de medição, problema ambiental e evidência ausente.
- Novo `node/audit.test.ts`: os contraexemplos mínimos desta campanha, controles válidos, cenário ausente, formato incompatível, pernas invertidas/omitidas, pacote perdido, valores não finitos e diferenças esperadas de matriz/traçado. Testes de defeitos verificam que o auditor os detecta; não aceitam resultado corrompido como comportamento correto.
- Novo `node/oracles.ts`: soma independente dos arcos esperados, incluindo origem externa/destino externo/retorno sem duplicar serviço; enumeração exata limitada e Dijkstra expandido com estado de via/manobra quando a fixture exigir. Não chamar A*, avaliador ou adaptador de solver como oráculo da camada examinada. Se faltam dados para conferir métrica, emitir inconclusivo.
- Novo `node/oracles.test.ts`: caminhos/custos escritos a partir de grafos pequenos conhecidos; custo zero, assimetria, conversão proibida, inalcançável e políticas de extremos. Exaustão se limita a até oito entregas e caso acima do limite não é rotulado ótimo.
- `package.json` e `package-lock.json`: dependência de desenvolvimento tsx travada; comandos locais para auditoria e os runners existentes. Sem dependência de runtime adicional no PWA.
- Novo `docs-mentor/padroes-de-stack/tsx.md`: uso local fixado e distinção entre executar TypeScript e fazer typecheck.
- `README.md` do laboratório: exemplos conferidos de arquivos e IDs reais; corrigir referência a `manifest.json` se a saída efetiva se chama `summary.json`; explicar execução/auditoria e limites.

Aceite: auditor acusa a perna ausente da injeção B07; reconcilia cinco pacotes na fonte e três na exportação quando ambas forem fornecidas; detecta destino omitido e arco de retorno sem custo; informa parcelas ausentes B08; casos íntegros não recebem esses achados. Prova por mutação de cada detector de integridade e controles negativos correspondentes. Falta de grafo, matriz bruta ou tile id impede certificar aspectos que exigem esses dados. Saída CLI usa códigos distintos: 0 sem violação no escopo aferido, 1 contrato violado, 2 configuração/ambiente impedindo execução; estes códigos não significam ausência de todo bug.

Validação: testes Vitest dos novos módulos; depois tipos/lint/testes/build pelos comandos declarados, registrados por `node mentor.mjs task gate <ID-da-fatia> <gate>`. A suíte completa é justificada nesta fatia por entrada externa e novo comando compartilhado, não por uma contagem decorativa de checks. Reproduzir offline sobre os artefatos persistidos; não usar a soma de parcelas do mesmo avaliador como única confirmação da fórmula.

Tamanho da fatia A: G, oito arquivos de produto/tooling/padrão. Esforço humano P para revisar contratos e saídas; esforço IA G. Não altera UI nem persistência do navegador. O ramo de trabalho usa `codex/` e worktree isolada; main recebe apenas registros/reserva conforme o fluxo do projeto.

### Fatias seguintes · resultados e fronteiras, a refinar por onda

**B · Gerador compartilhado de romaneios.** Extrair do callback da tela a criação a partir de pontos para módulo puro, mantendo I/O e cliques no adaptador. Reusar a fábrica canônica e regras de âncora. CLI cria cenários por coordenadas, layouts e seed, com controles de quantidade de endereços/pacotes, coincidência, acesso, extremos e grafos dirigidos. Preservar comportamento e mensagens da tela. Exportar JSON importável e XLSX de pacote por linha; corrigir B04 com round trip de identidade dos pacotes e preservar metadados pertinentes. Manter a regra de um ponto por rua + número: vários pacotes ou complementos no mesmo endereço não exigem vários marcadores. Menos pontos que pacotes é controle de normalidade, nunca critério isolado de defeito. A entrada precisa declarar unidades e formato, sem coerção silenciosa de coordenadas inválidas. Não inventar geocodificação ou rede real para uma fixture sintética. Expor comando de geração ao término desta fatia.

**C · Configuração equivalente e execução com evidências ao vivo.** Um contrato tipado efetivo de entrada para worker e Node, com validação nas fronteiras: cenário, extremos externos/fixos/livres, receita/variante e fórmula completa, agrupamento/partição, premissas, seed, orçamento, motor e snapshot. IDs desconhecidos falham; nenhum fallback de motor/fórmula sem declaração de efetivo e evidência. Reusar preparação de âncoras, matrizes e enriquecimento Valhalla; fixtures verificam equivalência dos campos de cálculo da UI/CLI. Eventos NDJSON por fase, progresso de matriz, início/fim de tentativa, melhora disponível, cancelamento e erro; gravar incrementalmente e terminar com marcador completo ou parcial. Disponibilizar o que cada motor realmente instrumenta; não prometer todas as decisões internas do OR-Tools. Capturar pedido/resposta HTTP, matriz original e normalizada, regras/sinais/configuração, versão de solver/motor/tiles, SHA do código, hashes dos dados e duração por fase. PII minimizada; nunca nome/CPF de destinatário nos artefatos.

**D · Correções discriminatórias dos defeitos demonstrados.** Subdividir por fronteira: ponte OR-Tools (B01–B03, status/versionamento, unidades e R02); snapshot/matching (B05–B06, sem suprimir restrição para tornar a rota acessível); integridade/ranking e matriz assíncrona (B07–B08). Primeiro reproduções vermelhas com controle, depois correção e teste da fronteira real. Serviço depende das premissas efetivas, não default oculto. Fórmula com termos constantes e peso veicular positivo pode reduzir ao objetivo veicular, com prova registrada; fórmula não suportada deve ser declarada incompatível em vez de fingir suporte. Não alterar agrupamento para explicar uma permutação. Contadores OR-Tools são contadores reais disponíveis ou indisponíveis; tempo de parede é outra unidade. Cancelamento, teto de requisição e CORS local têm contrato explícito, preservando o uso autorizado do laboratório. Nenhuma correção oportunista fora de fatia autorizada.

**E · Campanhas de propriedades e redução de contraexemplos.** Adotar fast-check após avaliação/instalação aprovada e registrar seed, caminho de replay e menor caso que mantém a falha. Famílias: mãos únicas, no/only turn e via-way, acessos proibidos, lados de via/canteiro, desconexão, colisão de coordenadas/IDs/chaves, caches entre configurações, cache frio/quente, construção sync/async, partições e capacidade, muitos pacotes por endereço, parâmetros/fórmulas conflitantes, início/fim externos/fixos/livres/retorno, zero/uma entrega e limites/cancelamento/rede inválida. Respeitar exceções de domínio existentes para endereço único sem divisão. Metamorfismos têm precondições: renomear IDs não muda custo físico; alterar cache não muda resultado; remover possibilidade de trajeto não cria caminho legal; mudar velocidade não reduz tempo de deslocamento de forma contraditória. Não exigir simetria ou triângulo em custos com contexto de manobras/endpoints. Gerar testemunha e relatório de cobertura por classe; ausência de teste nunca vira aprovado. Contraprovas congeladas de Valhalla podem rodar offline; teste live separado identifica mudanças de tile/configuração/versão.

**F · Qualidade e eficiência, integração ao uso cotidiano.** Medir qualidade separada de validade: custo operacional, fórmula experimental, limites inferior/superior, gap para ótimo somente quando comprovado, baseline humana e partição comparável. Comparações entre partições só usam a mesma régua operacional e limitações declaradas; scores/fórmulas diferentes não formam um ranking único. Para desempenho, medir fases, tamanho, memória, cache frio/quente, orçamento e qualidade alcançada; várias repetições pareadas com configuração fixa, mediana/p95 e dispersão, sem transformar tempo em operações. Fixar ambiente e reduzir interferência de outras sessões; limites pré-declarados para regressão material. Agregar resumo de achados na tela e permitir abrir o contraexemplo/log da própria execução. Uma campanha reproduzível de regressão pode integrar CI; agenda contínua ou serviço de monitoramento exige pedido específico, não será criado por inferência.

Dependências propostas: A → B/C; C → campanhas live de E/F; A e reproduções → D; D/E → avaliação final F. As correções localizadas podem ser antecipadas depois de aprovadas suas próprias fatias. Execução sequencial inicialmente; não delegar/agendar tarefas automaticamente. Sem sobreposição de arquivos concorrentes se houver paralelização autorizada posteriormente.

### Réguas científicas e critérios de conclusão da iniciativa

1. **Integridade:** multiconjuntos de pacotes preservados em importação, geração, agrupamento, sequência e exportação; IDs únicos; partição cobre cada entrega exatamente uma vez. Sequência exige conjunto exato de pernas e continuidade, incluindo extremos/retorno. Ausência de dados é distinta de zero.
2. **Legalidade/modelo:** caminhos respeitam grafo, direção, regras de conversão e acesso; demonstrar com oráculo adequado ao estado do motor. Custos incluem as parcelas contratadas com unidades explícitas, premissas efetivas e tolerâncias pré-declaradas. Estimativa não vira prova de rede.
3. **Qualidade:** casos pequenos com enumeração independente dão limite exato; casos maiores reportam bounds/gap quando disponíveis. Heurística subótima é qualidade medida, não automaticamente bug. Problema comprovado é violar contrato/limite, usar régua errada, perder dados ou declarar ótimo sem prova.
4. **Sensibilidade dos detectores:** contraexemplos desta sessão e mutações intencionais devem ser detectados; controles íntegros e comportamentos normais conhecidos não devem receber falsos defeitos. Teste que passa sem detectar mutação não comprova o detector.
5. **Reprodutibilidade:** replay offline recupera entradas, configurações e custos; live registra explicitamente fonte e versões. Resultados parciais não se confundem com completos. A tela e a IA consumem o mesmo cálculo e artefato canônico.
6. **Entrega observável:** criar romaneio por comando, executar todas as receitas compatíveis em motores escolhidos, obter eventos/artefatos automaticamente, listar contraexemplos com menor reprodução e classificar o que falta aferir, sem copiar manualmente logs para iniciar a investigação.

Precisão não é só número de testes. Relatório final deverá ter matriz de cobertura: classe/camada, oráculo, casos/replays, mutações detectadas, controles, versões e evidência pendente. Não certificar nenhum componente pela ausência de achados ou por repetir o mesmo cálculo em outro arquivo.

### Impacto, riscos e avaliação

Alcance: laboratório inteiro e utilitários de roteamento em `src` somente nas fatias que comprovem defeito do núcleo compartilhado. PWA, armazenamento persistente, formatos de importação e compatibilidade de históricos exigem testes de fronteira nas fatias que os toquem. Versão nova de artefato não deve apagar ou reinterpretar silenciosamente históricos; auditor classifica formato legado não aferível quando faltarem campos.

Reversibilidade: comandos e verificadores podem ser removidos sem migrar dados do usuário; correções e contratos devem ser commits separados autorizados. Snapshots, baselines e decisões permanecem rastreáveis. Nenhum push, publicação ou fechamento incluído no Portão 1.

Riscos: o avaliador compartilhar o mesmo erro com o teste; falsa conclusão por ótimo não comprovado; explosão combinatória; map matching alterar estado relevante; diferenças de tiles e arredondamento; pressupor equivalência UI/CLI; benchmarks contaminados por concorrência; logs grandes; defaults/fallbacks ocultos; cancelamento do cliente não interromper busca nativa. Mitigar com oráculos separados, limites explícitos, controles, hashes, eventos incrementais e campanhas diferenciadas. Realidade de campo, qualidade/incompletude do OSM e tempos efetivos de atendimento continuam exigindo calibração humana; código correto não prova mapa real correto.

Avaliação de planejamento: esforço G; incerteza alta, profundidade alta, acoplamento alto e validação discriminatória muito alta. Execução agregada: XG, divisão obrigatória; perfil avançado, effort alto, dominante validação discriminatória. Fatia A: G/alta, perfil geral de alta capacidade ou avançado, effort alto. Refinar os demais tamanhos por arquivo antes de iniciar cada onda; não assumir execução de XG numa única tarefa.

Portão 1 solicitado apenas depois de apresentar a campanha e este plano. Portão 2 permanece separado. Validação manual consultiva no protótipo: importar os cenários sintéticos, selecionar receita/motor/configuração iguais ao replay, conferir totais de pacote, extremo final e retorno; exportar/reimportar cinco pacotes; abrir restrição e destino no mapa; comparar UI e saída Node. A campanha já existente pode ser revisada agora; as funcionalidades propostas ainda não estão implementadas.

<!-- mentor:plano:fim -->

## Desfecho e Validação Real · ampliação

A campanha demonstrou execução autônoma pelo núcleo, colheita de eventos durante o cálculo e detecção de defeitos fora do exemplo OR-Tools. A infraestrutura existente é aproveitável, mas não possui ainda uma campanha pronta com configuração integral, captura incremental completa e oráculos suficientes. Não é necessário que o mantenedor descubra cada erro primeiro; o trabalho restante é engenharia de geração, execução e verificação automática, com os limites de campo descritos no plano.

Foram preservados cenários, matrizes, manifestos, respostas HTTP sintéticas, scripts e hashes na saída versionável do laboratório. Nenhum código de produto foi modificado; nenhum novo pacote foi instalado. Gates do produto continuam **NÃO EXECUTADOS**; a campanha não é aprovação desses gates. Tarefa e fatias futuras permanecem sem finalização, aguardando Portão 1 para implementação. Nenhum novo commit ou push foi realizado nesta ampliação.

Varredura obrigatória adicional: B04–B08 contradizem contratos de conservação/roteamento/evidência; o caso de B07 é falha de sensibilidade demonstrada por injeção. A lacuna de tsx é reprodutibilidade/tooling. Não foi constatada nova exposição de nome/CPF nos cenários sintéticos. Segurança e performance anteriores permanecem registradas; não houve auditoria nova de vulnerabilidades ou carga. Nenhum gate de suíte foi declarado aprovado com os checks diagnósticos.

## Contraprova B04 após esclarecimento sobre marcadores

O mantenedor ressaltou que rua + número determina um ponto único e que reduzir marcadores é esperado. Reexecutei a fronteira real de importação/exportação; não usei quantidade de pontos como quantidade de pacotes.
 A verificação adicional usou o importador real `parseRawSpreadsheet`, além de abrir o XLSX.

| Etapa | Pontos/endereço | Pacotes |
|---|---:|---:|
| Cenário original | 3 | 5 |
| XLSX atual reimportado | 3 | 3 |
| XLSX de controle reimportado | 3 | 5 |

O controle preserva uma linha por pacote, repetindo rua, número, coordenada e Stop dos pacotes do mesmo endereço. O importador continua produzindo os mesmos 3 pontos, com todos os 5 pacotes. Na exportação atual desapareceram os rastreios sintéticos `TEST-0-1`, `TEST-0-2`; não há coluna alternativa que os conserve. O agrupamento não é o defeito.

`package-roundtrip-results.json` contém fonte, linhas, multiconjuntos de rastreios e checks; `package-roundtrip-probe.ts.txt` é o script da contraprova; `control-multi-package.xlsx` é o controle. Esta contraprova adicional tem 4 verificações (3 satisfeitas); não altera retroativamente as contagens da campanha anterior.

B04 permanece restrito à perda de identidade/conteúdo de pacotes na exportação XLSX. Não propõe desfazer agrupamento, criar marcadores sobrepostos ou mudar a regra canônica de endereço. Para todos os detectores, a propriedade deve declarar sua unidade e nível (pacote, endereço, ponto, parada ou perna), com controle de comportamento normal antes de classificar uma diferença como defeito. Nenhum código de produto foi alterado.

## Portão 1 da primeira fatia

O mantenedor respondeu “aprovado” no chat após a contraprova de B04. Autoriza a execução da fatia A descrita integralmente acima, cadastrada pelo CLI como TASK-RF-094. O cadastro e as evidências serão reservados em commit na main conforme o fluxo de várias sessões; implementação ficará em worktree isolada. Fechamento e commit da implementação continuam no Portão 2.


## Fatia de ambiente CI · TASK-CHORE-063
A correção de ambiente foi autorizada após a falha de CI do spike OR-Tools. Python e dependências agora são provisionados e fixados; os dois testes selecionam o interpretador explicitamente e não retornam sem asserção quando a integração é impedida. Cinco contraprovas ambientais e um controle real validam o harness. Suíte completa local: 167 arquivos e 1882 testes aprovados no Node 25. Evidências em `.mentor-saidas/routing-lab/TASK-CHORE-063/`.

Lacuna de captura demonstrada: falha em beforeAll aparece no JSON Vitest com `numFailedTests=0`, mas `success=false` e suítes reprovadas; o diagnóstico só apareceu com reporter textual adicional. Automação futura deve examinar estado de suítes/execução e preservar erros de preparação, não apenas contar testes falhos.


## Fatia B · TASK-RF-095 · gerador compartilhado

Autorizada pelo mantenedor após integração do PR #79. A criação da tela usa a fábrica pura `core/scenarioCreation.ts`; `lab:generate` gera por pontos/layout/seed e escreve JSON versionado, XLSX por pacote, grafo sintético e resumo com hashes. Conserva a regra de prédio único e distingue coordenadas coincidentes de identidade. Importadores UI/Node aceitam o formato gerado, preservando extremos/acesso/projeções. CLI exige JSON-only fora da área operacional do XLSX. Nenhum motor de busca foi alterado.

Evidência: `.mentor-saidas/routing-lab/TASK-RF-095/`. TDD de B04, caracterização da tela, importação real de três grafos, 81 combinações fixas de geração e quatro mutações discriminatórias. O total de testes da suíte não é uma cobertura global de todos os processos.

### B09 · fingerprint de grafo da rodada não distingue topologia

`core/manifest.ts:computeRoadGraphFingerprint` considera somente IDs/coordenadas de nós. Na contraprova da fatia B, três grafos com os mesmos nós/coordenadas e adjacências diferentes recebem `4174c99d75a3b61a7f282b81837368c53b4a2f731d2dceba6a8123ae1b407fb4`. O oráculo independente encontra ida e volta em `both`, somente ida em `forward` e nenhum caminho em `none`. Prova persistida em `verification.json`.

Conclusão restrita: o fingerprint v1 não era suficiente para distinguir topologia/direções de uma execução. Não houve demonstração de uso indevido de cache nessa contraprova. A C2a trocou a identidade em memória para road-graph-v2, que inclui arestas dirigidas e restrições presentes no grafo e preserva estabilidade à ordem de inserção. A pendência de snapshot foi encerrada pela TASK-BG-080, que restaura turnRestrictions no loader Node e compara a rota legal com um controle. Não alterar ranking, pesos ou regras de roteamento por esse achado isolado.


### Continuidade após PR #80 · C1 e C2

PR #80 foi integrado pelo mantenedor em 10/10/2026 (2064e8d); PR #81 em 10/10/2026 (73f4ab5). C1/TASK-RF-096 entregou configuração compartilhada. C2a/TASK-RF-097 unificou preparação de provedores e identidade topológica. C2b/TASK-RF-098/099 concluiu no CLI o diário incremental, os eventos de matriz e a captura HTTP/proveniência do OR-Tools; não inclui captura worker/UI. Portanto, a fatia C registrada está concluída dentro desse limite declarado.

Contraprovas de C1: 11 asserções falharam e oito controles existentes passaram em node/run.test.ts; três mutações de seleção, revisão e fallback de fórmula foram detectadas. As divergências de pontos Valhalla foram tratadas em C2a. C2b CLI e os snapshots/restrições de D foram encerrados em TASK-RF-098/099 e TASK-BG-080. Evidências detalhadas estão nas narrativas concluídas de TASK-RF-096 a TASK-RF-100 e TASK-BG-076 a TASK-BG-080.
