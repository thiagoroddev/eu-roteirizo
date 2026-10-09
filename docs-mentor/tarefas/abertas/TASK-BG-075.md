# TASK-BG-075 · Contratos da ponte OR-Tools e passagem pelas paradas 13 e 14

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

B01, B02 e B03 ficam nesta tarefa para planejamento da correção da ponte, com testes discriminatórios de extremos, custos, status e objetivo efetivo. R02 deve ser considerado no contrato de telemetria. R01 fica documentado como limite da medição; harmonizar matriz e traçado é uma decisão separada se exigir mudar ranking ou motor.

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
