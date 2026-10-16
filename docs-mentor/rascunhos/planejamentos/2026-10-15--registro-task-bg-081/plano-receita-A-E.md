> Arquivo histórico da TASK-BG-081 (Codex), preservado sem alterações de conteúdo em 15/10/2026. Os links locais viraram texto porque os arquivos de origem foram descartados. O resumo e o destino de cada ideia estão no `README.md` desta pasta.

# TASK-BG-081 — Plano proposto para reproduzir as decisões dos novos testes A a E

**Estado:** planejamento solicitado; implementação ainda não autorizada por este documento. Escopo de evidência: A, B, C, D com duas opções e E. Fontes locais: `analise-raciocinio-A-E.md` e os seis `analise-algoritmica.md`. Este plano substitui como proposta técnica as recomendações genéricas da revisão; não altera o histórico das implementações anteriores.

## 1. Resultado pretendido e escolha de abordagem

Criar uma nova família experimental de receita que escolha conjuntamente **agrupamento, âncora, circuito a pé e sequência veicular**, explorando mais de uma continuação. O objetivo é chegar às decisões humanas quando vantajosas, ou encontrar uma solução operacional com tempo igual ou menor. Não se exige imitar os cliques nem copiar as coordenadas humanas.

Recomendação: **duas variantes de busca sobre o mesmo modelo e avaliador**, aproveitando o laboratório existente:

| Variante proposta | Identificador proposto | Papel |
|---|---|---|
| Busca Conjunta com Portfólio | `joint-route-portfolio-v2` | Parte de várias soluções válidas independentes e aplica movimentos de ordem, grupos e âncoras com exploração equilibrada |
| Busca Conjunta com Continuação | `joint-route-lookahead-v2` | Mantém vários estados parciais por grupos/âncoras e compara suas continuações, antes de refinar as melhores soluções completas |

A receita `joint-route-search-v1` e o Agrupamento Dinâmico serão controles. Seus limites não passam a ser regras da nova família. A primeira variante aproveita mais a lógica existente; a segunda investiga diretamente a capacidade de comparar próximos destinos diferentes a partir de cada âncora. Ambas são hipóteses a medir, sem promessa de ótimo global.

O trabalho necessário ultrapassa mudar parâmetros no catálogo: inclui representação de candidatas, geração, exploração e avaliação de trânsito entre paradas. Tudo ficará no laboratório, reutilizando os módulos do aplicativo por importação. Não há alteração planejada de persistência ou dos fluxos do aplicativo.

## 2. Contrato de tempo e viabilidade

`J = trânsito veicular + caminhada + overhead das paradas`

- Configuração da rodada A–E: A* por tempo; caminhada **1 m/s**, peso **1**; overhead **30 s por parada**; partida do respectivo JSON e término livre.
- Esses valores são configuração explícita da rodada, não constantes escondidas no solver. A receita deve respeitar e registrar as configurações efetivas do usuário.
- Serviço das mesmas entregas fica fora da escolha e identificado no total apresentado. Distância permanece uma medida explicativa.
- Conversões, retornos e semáforos entram uma vez no trânsito; overhead é o ato de parar/retomar, sem duplicar manobras já cobradas pelo motor.
- A âncora do veículo é livre; a entrada do endereço permanece fixa. A caminhada é pela rede e volta ao veículo, inclusive na última parada.
- Cobertura exata de todas as entregas, sem repetição; capacidade por parada mantida quando declarada. Sem fallback em linha reta elegível.
- Parar dentro da área de um cruzamento é proibido. Não interpretar nó conectado ou ícone no mapa como estacionamento válido.
- Não impor um teto rígido de caminhada ou a regra “não atravessar o próximo cruzamento”. Podas por tempo precisam de limite inferior válido; prioridades heurísticas devem ser declaradas como prioridades.
- Guardar tempos em precisão de cálculo e arredondar na apresentação. A implementação atual arredonda caminhada por parada; o novo protocolo deve evitar que esse arredondamento altere artificialmente a vantagem de fundir/separar.

Comparar uma nova execução completa com sua referência recalculada na mesma configuração. Os tempos e scores antigos dos dossiês não serão usados como limiares de aprovação.

## 3. Fatos do código que determinam o plano

Base de implementação inspecionada: `/home/th/.codex/worktrees/anchor-refinement/eu-roteirizo-ubuntu`. Base dos dados/documentos: `/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu`. Há alterações locais existentes em ambos; preservar essas alterações e trabalhar a implementação no checkout da tarefa, sem trocar o ramo da pasta principal.

Todos os caminhos de código nas próximas seções são relativos a `__utilidades-back-office__/routing-lab/`, salvo indicação diferente.

| Evidência inspecionada | Consequência |
|---|---|
| `algorithms/jointRouteSearch.ts`, `makeCandidatePool`: permutações de membros consomem o limite de configurações | Separar escolha de grupo/âncora da otimização interna da caminhada |
| Mesmo arquivo: grupos maiores são priorizados para enumeração/sementes | Preservar diversidade de tamanhos e ruas, sem declarar grupos grandes inválidos |
| Mesmo arquivo: até 75% da vizinhança é reservada primeiro para pares de âncoras; outras trocas podem nem entrar antes do corte | Intercalar famílias de movimentos e contar o que chegou a ser avaliado |
| Mesmo arquivo: vários movimentos reordenam por `importedSequence` | Separar a chave canônica de identidade da ordem real da rota; fusões e transferências devem testar posições de inserção |
| `core/registry.ts`: receita atual usa 150 avaliações na etapa exata e 500 totais | Comparar limites efetivos e tempo total, incluindo geração e sementes, sem supor que os defaults internos estejam em uso |
| `core/runner.ts`: referência é tratada separadamente; há restrição da busca conjunta a A* por tempo | Reutilizar a barreira da referência e a elegibilidade de motor; verificar também preparação de grafos/caches |
| `providers/timeAwareAStar.ts`: uma perna começa sem aresta anterior/restrição pendente | Modelar continuidade ao atravessar uma parada; uma conversão não pode desaparecer na fronteira de duas buscas |
| `core/evaluateGrouped.ts`: soma pernas independentes e arredonda caminhada por parada | Adicionar perfil explícito de avaliação contínua/precisa, usado igualmente por busca e comparação |
| `node/snapshotAdapter.ts`: leitura de `coords/adj` reconstrói o grafo sem `turnRestrictions` | Preservar restrições na ida/volta do snapshot; o replay não pode parecer mais barato por perder regras |
| `src/utils/routing/graph.ts`: grafo atual não contém largura/contorno de ruas | Contorno de cruzamento exige evidência geométrica adicional ou aproximação explicitamente identificada |

Não atribuir a falha a uma só dessas causas sem localizar, pelo trace, onde a alternativa relevante foi perdida.

## 4. Modelo compartilhado das duas variantes

### 4.1 Candidata de parada

Uma opção representa `(entregas cobertas, âncora no segmento, estado veicular, circuito pedestre, evidência de parada)`. Não deve embutir a posição humana como preferência, nem confundir sua identidade com a posição na sequência.

Reutilizar `generateAnchorAlternatives` de `src/utils/routing/autoRouteAnchors.ts` como matéria-prima, por meio de um adaptador exclusivo do laboratório. Acrescentar alternativas nos segmentos incidentes às esquinas, antes/depois da área proibida, preservando a frente do endereço como alternativa quando operacionalmente válida. Isso vale tanto para singleton como para grupo.

Separar os limites de **posições**, **subconjuntos** e **circuitos pedestres**. Distribuir a geração entre ruas, tamanhos e entregas; expandir o raio em etapas configuráveis se necessário. O limite computacional deve produzir diagnóstico de cobertura incompleta, não uma alegação de que não existe solução melhor fora dele.

Resolver o circuito interno sob demanda para cada grupo/âncora e guardar o resultado em cache. Para os pequenos grupos desta rodada, comparar ordens pela avaliação pedestre canônica; se usar programação dinâmica com custos entre pares, primeiro demonstrar que esses custos preservam as regras/side hints do provedor. Caso haja truncagem interna, declarar que o circuito é aproximado.

Uma amostra inicial de segmentos pode ser mais espaçada, seguida de refinamento nos segmentos promissores. Refinar também a solução completa para reduzir a perda por discretização. O espaçamento não deve ser ajustado caso a caso para coincidir com a coordenada humana.

### 4.2 Área operacional de parada

Introduzir contexto local de áreas de cruzamento, com geometria, origem e nível de confiança. Para os testes, a geometria pode ser produzida de metadados OSM disponíveis ou de contornos geográficos conferidos uma vez no mapa. Esses contornos são dados da rua, independentes das soluções e das âncoras humanas.

Quando faltarem larguras, a estimativa por geometria/classe de via deve ser identificada como estimativa. Não declarar uma distância fixa ao centro como regra do humano. A classificação deve distinguir proibida, fora da área conhecida e incerta. Uma candidata incerta pode participar de exploração identificada, mas não sustenta o aceite operacional final sem resolução da incerteza.

O mesmo filtro vale para geração, sementes, vizinhanças e avaliação final. Filtrar só o resultado final pode deixar a busca inteira explorando pontos inválidos. Não presumir que uma âncora padrão é válida apenas por ser padrão.

### 4.3 Trânsito contínuo

Propor uma capacidade opcional do provedor do laboratório para avaliar uma sequência ordenada de âncoras com continuidade de estado. O contrato atual `findRoute(from,to)` permanece disponível para os usos existentes.

No A* por tempo, o estado deve preservar a aresta/sentido de chegada e as informações de restrição e semáforo que afetam o futuro. Para uma sequência fixa, considerar estados de chegada alternativos; carregar só a chegada mais barata de cada perna pode eliminar uma chegada um pouco mais cara que permita a melhor saída.

Desenho recomendado: busca sobre `(próxima parada obrigatória, nó, aresta anterior, restrição pendente, estado de semáforo/rotatória)`, reutilizando os custos de transição do motor. A passagem por uma âncora avança a sequência sem apagar o histórico. A avaliação retorna pernas e eventos, atribuindo cada custo uma única vez. Cache precisa incluir estado e perfil de custo; apenas o par de coordenadas é insuficiente.

A primeira versão dessa capacidade pode usar heurística conservadora ou nula, até demonstrar admissibilidade. Uma avaliação posterior do traçado costurado serve como diagnóstico, mas não substitui uma busca capaz de escolher outra chegada quando isso muda o melhor futuro.

O novo perfil será explícito e serializável no manifesto. Busca, sementes, referência e ranking final usam o mesmo perfil. Os resultados do perfil legado ficam identificados separadamente. A regra de parada não redefine as restrições físicas de circulação.

Transportar o perfil e seu contexto operacional como campo opcional, versionado, das premissas da rodada (`OperationalAssumptions`), incluindo política de precisão e áreas geográficas/evidência necessárias. Validar a estrutura na resolução de configuração. Assim, o runner, a referência e os snapshots recebem a mesma política sem ler um arquivo externo oculto. Campos ausentes conservam o protocolo legado. A nova família exige o perfil compatível; não compara uma candidata sob o novo modelo com referência calculada pelo antigo. O harness fornece a configuração completa, sem mudar silenciosamente a velocidade de caminhada selecionada no navegador.

## 5. Busca com Portfólio

1. Construir sementes independentes: ordenação individual por inserção econômica e vizinho viário, resultados de agrupamento admissíveis e versões refinadas. Reutilizar `cheapestInsertion.ts`, `nearestNeighbor.ts`, `dynamicGrouping.ts` e construtores de paradas quando seus contratos forem compatíveis.
2. Não depender de quais outras receitas o usuário marcou no laboratório. A composição interna declara suas sementes e cobra toda a sua preparação no orçamento/telemetria.
3. Reavaliar cada semente com o perfil comum e o filtro operacional. Sementes não válidas não podem estabelecer o incumbente; reparar ou descartar com motivo explícito.
4. Manter a melhor solução completa válida desde o início. Ao interromper, retornar a melhor conhecida com o estado real de truncagem/cancelamento. Garantia restrita: não piorar frente às sementes válidas efetivamente avaliadas.
5. Intercalar iteradores de movimentos: mudar âncora; trocar duas âncoras; realocar parada e reotimizar sua âncora; trocar ordem; fundir; dividir; transferir endereço; melhorar circuito. Remover duplicatas antes de consumir vagas úteis de avaliação.
6. Para fusão/divisão/transferência, explorar posições na sequência atual; não restaurar silenciosamente a ordem importada. Dar chance de avaliação a cada família quando o orçamento permitir e registrar famílias que ficaram sem cobertura.
7. Guardar mais de uma solução completa diversa para reinício/destruição e reconstrução, em vez de voltar sempre à mesma composição. Aceitar mudanças intermediárias controladas se forem necessárias para sair de um mínimo, preservando o melhor resultado completo.
8. Fazer refinamento final de âncoras dentro de segmentos válidos e reavaliar o custo completo.

O orçamento será comum à composição, com custos de geração, circuitos, sementes, avaliações e refinamento visíveis. A primeira comparação usa o orçamento atual de 500 avaliações; depois compara patamares pré-declarados, iguais para as variantes. Não aumentar orçamento até acertar um caso e chamar isso de evidência geral.

## 6. Busca com Continuação

Construir estados parciais com entregas já atendidas, sequência, custo acumulado e estado veicular relevante. Expandir cada estado por várias opções de `(próximo grupo, âncora, circuito)`. Assim, uma âncora pode apontar para 3+4 e outra para um grupo diferente, sem obrigar ambas a usar a mesma candidata seguinte.

Manter uma frente limitada de estados com diversidade de entregas atendidas e localização/chegada, por busca em feixe. Não fundir estados só porque atendem o mesmo subconjunto: a posição e a direção de saída podem mudar o futuro. Uma dominância definitiva exige mesmo estado futuro suficiente; diversidade entre estados distintos é uma decisão heurística.

Para ordenar o feixe, combinar custo acumulado e estimativa de conclusão, mantendo separado um limite inferior comprovado de uma simples estimativa. Completar soluções parciais promissoras com uma construção econômica fornece limites superiores. Uma caminhada longa não permite descartar sozinha uma alternativa cujo trânsito futuro possa compensar.

As melhores rotas completas alimentam o refinamento da variante anterior. Essa variante também recebe as mesmas sementes válidas para conservar uma saída completa sob orçamento. Largura do feixe, antecipação, geração e orçamento entram no snapshot da receita. A medição comparará custo total da composição e não apenas a última fase de busca.

## 7. O que cada teste deve discriminar

| Caso | Comportamento a investigar | Controle que deve revelar a falta da capacidade |
|---|---|---|
| A | Descobrir dois pares e âncora do grupo 4+5 na Barão, ou solução operacional melhor | Âncoras só em frente aos membros; filtro de cruzamento desligado |
| B | Considerar 1 cedo com âncora na Maria Quitéria e 3+4 na Barão | Proibir mudança de singleton; permitir só uma continuação; adiar sempre 1 |
| C | Considerar par 2+1, trio 3+6+4 e seus acessos pela rede | Gerar apenas pares; minimizar só caminhada; ignorar ordem pedestre do trio |
| D | Comparar atender 1 cedo a pé com visitá-lo depois pela Redentor | Ordem fixa; realocar sem reotimizar âncora; escolher só menor veículo |
| E | Considerar 5+6 entre 2 e 1, com âncora na Redentor | Fixar a ordem base e liberar apenas as âncoras |

Esses são alvos de diagnóstico. O aceite final permite uma configuração diferente que seja válida e tenha menor tempo. D/opção 2 é referência alternativa ruim, não uma sexta entrada diferente a ser aprendida: as duas opções devem gerar a mesma saída da receita quando as entradas operacionais forem iguais, independentemente da referência anexada.

## 8. Entrega por ondas e arquivos

O escopo total é XG por quantidade e carga de decisões. Conforme ADR-012, reavaliou-se a divisão: manter a investigação na TASK-BG-081, como solicitado, com ondas sequenciais e evidências próprias. Não criar novas tarefas nem declarar todo o plano como executado de uma vez. Detalhar novamente a próxima onda se aparecer mudança material.

### Onda 1 — Protocolo reproduzível e diagnóstico inicial

| Arquivo | Mudança planejada |
|---|---|
| `node/benchmarkHumanRoutes.ts` — novo | Executar exclusivamente A–E com um protocolo explícito, referência separada, snapshots locais e relatório comparativo; delegar cálculos ao runner/provedores canônicos |
| `node/benchmarkHumanRoutes.test.ts` — novo | Verificar protocolo, escopo A–E, referência isolada, cobertura, premissas e reprodutibilidade sem rede |
| `node/snapshotAdapter.ts` | Preservar grafo dirigido e todas as restrições nos formatos serializados usados pelo replay |
| `node/snapshotAdapter.test.ts` — novo | Ida/volta com conversão proibida e relação via-way, em grafo pequeno |
| `algorithms/jointRouteSearch.test.ts` | Acrescentar casos discriminatórios pequenos de ordem+âncora e cobertura de movimentos; medir o comportamento atual antes da nova variante |

Dados gerados: snapshot de grafo, semáforos, configuração e hashes em saída própria do laboratório. Reutilizar `node/run.ts` e sua API `runLabCli`, que já aceita premissas e semáforos; não inventar flags CLI que ainda não existem. Não alterar fórmulas globais para corrigir esta rodada.

**Aceite:** repetir o replay offline conserva custos/validez dentro da precisão de cálculo; todos os casos são os novos A–E; entrada do solver não contém roteiro humano. O JSON antigo ausente de E por tempo não impede uma nova avaliação de `teste-E.json`; apenas limita a auditoria daquela rodada passada.

### Onda 2 — Avaliação coerente da caminhada e do trânsito

| Arquivo | Mudança planejada |
|---|---|
| `core/types.ts` | Perfil opcional de avaliação e evidência necessária, compatível com snapshots antigos |
| `core/executionConfiguration.ts` e `.test.ts` | Validar e serializar o perfil/contexto opcional, recusando formato desconhecido sem descartar silenciosamente suas regras |
| `providers/localRoadProvider.ts` | Capacidade opcional de sequência contínua no contrato local, sem obrigar todos os motores a implementá-la |
| `providers/timeAwareAStar.ts` e `.test.ts` | Busca por sequência com histórico de transições, reutilizando custos e respeitando restrições |
| `providers/timeAwareRoadProvider.ts` e `.test.ts` | Expor capacidade, caches por estado/perfil e decomposição de eventos |
| `core/evaluateGrouped.ts` e `.test.ts` | Selecionar perfil, consumir sequência e preservar precisão dos tempos pedestres |
| `core/referenceEvaluation.ts` e `.test.ts` | Aplicar exatamente o mesmo perfil à referência |

**Aceite:** uma conversão/retorno proibido não fica permitido por inserir uma parada; custo não some na fronteira nem é contado duas vezes; chegada alternativa pode vencer pelo futuro; caminhada/overhead/serviço continuam conciliáveis. Onde um motor não oferecer o perfil, devolver incompatibilidade explícita.

Esta onda alcança XG pela contagem dos arquivos mantidos. A mudança é coesa: tipo, normalização, motor, provedor e dois avaliadores precisam concordar sobre o mesmo perfil. Executar em dois passos internos (contrato/normalização e depois motor/avaliação), com integração e prova conjunta, conforme a exceção fundamentada da ADR-012; não declarar o contrato entregue enquanto os consumidores ainda o ignorarem.

### Onda 3 — Candidatas operacionais e pool diverso

| Arquivo | Mudança planejada |
|---|---|
| `algorithms/operationalAnchors.ts` e `.test.ts` — novos | Classificar áreas proibidas/incertas, gerar posições admissíveis nos segmentos e registrar origem/confiança |
| `algorithms/jointRouteCandidates.ts` e `.test.ts` — novos | Grupo/âncora separados da ordem pedestre; geração incremental e diversidade antes dos cortes |
| `algorithms/jointRouteModel.ts` e `.test.ts` — novos | Contratos locais compartilhados, cache de circuitos e avaliação completa delegada ao avaliador canônico |

Contexto geográfico gerado/conferido: áreas de cruzamento do snapshot, independentes das soluções. Reutilizar gerador do aplicativo sem alterá-lo. A mesma política deve checar referências e candidatas; um conflito entre aproximação geométrica e local humano precisa de inspeção, sem invalidar automaticamente o humano pela aproximação.

**Aceite:** singleton pode usar rua adjacente; trio e pares sobrevivem à presença de grupos maiores; andar não atravessa quadra; âncora proibida não volta por semente/refinamento; truncagem é rastreável por tamanho/rua/fase.

### Onda 4 — Receita com Portfólio e movimentos conjuntos

| Arquivo | Mudança planejada |
|---|---|
| `algorithms/jointRouteSearchV2.ts` e `.test.ts` — novos | Sementes, conservação do incumbente, famílias de movimentos intercaladas e realocação+âncora |
| `core/runner.ts` e `.test.ts` | Despachar nova estratégia, perfil comum, grafo/contexto e diagnóstico; reforçar isolamento da referência |
| `core/registry.ts` e `.test.ts` | Registrar variante Portfólio com parâmetros serializáveis e restrição de motor explícita |

**Aceite:** saída nunca pior que a melhor semente válida avaliada; uma família não ocupa silenciosamente todas as vagas; movimentos não restauram a ordem importada; mudar/remover a referência não altera a solução. Os resultados de D com referências diferentes devem coincidir para o mesmo problema operacional.

### Onda 5 — Receita com Continuação

| Arquivo | Mudança planejada |
|---|---|
| `algorithms/jointRouteLookahead.ts` e `.test.ts` — novos | Busca em feixe com múltiplas combinações grupo/âncora/futuro e sem dominância incorreta |
| `core/runner.ts` e `.test.ts` | Encaminhar o segundo modo para o mesmo modelo/perfil e orçamento |
| `core/registry.ts` e `.test.ts` | Registrar a variante Continuação, incluindo largura/antecipação no snapshot |

**Aceite:** caso pequeno em que a melhor primeira decisão perde no roteiro completo; chegada/saída distintas não são fundidas; solução completa preservada ao interromper; comparação justa com a outra variante.

### Onda 6 — Comparação dos novos A–E e diagnóstico da lacuna restante

Reutilizar o harness da onda 1 para controles: tudo fixo; só âncoras; só ordem; ordem+âncoras; tudo livre. Executar as duas variantes em orçamento igual, com refinamento final, sem códigos especiais para ruas/IDs destes casos. Comparar erro de geração, modelo, poda e busca separadamente.

Se ainda houver divergência sem explicação, detalhar uma referência discreta pequena junto a `node/oracles.ts`/`.test.ts`, que já existem: enumeração independente/limites inferiores para os casos sintéticos mínimos. Esses oráculos existentes evitam chamar o avaliador/busca de produção; preservar essa independência. Uma enumeração de soluções que reutilize o custo canônico deverá ser identificada como referência apenas combinatória, em módulo separado, sem alegar prova independente do motor. Para A–E completos, só declarar ótimo se for possível esgotar o conjunto definido; limite ou timeout preserva o rótulo de melhor encontrado. Adaptar CP-SAT é alternativa a avaliar nessa etapa, sem nova dependência automática.

Esta onda também produz roteiro de conferência humana: abrir cada referência e candidata no laboratório, inspecionar ponto de parada e caminho a pé, conferir tempo físico e voltar aos controles B/D/E. Produzir relatório por caso e versão. Exportação para o aplicativo, se necessária à conferência, reutiliza o formato vigente e requer seu teste de contrato; não muda o significado de campos de âncora.

## 9. Critérios de aceite da família

| Critério | Evidência prevista |
|---|---|
| Configuração e isolamento corretos | `node/benchmarkHumanRoutes.test.ts` + `core/runner.test.ts`; alterar a referência não muda a candidata |
| Cobertura/viabilidade e entrada fixa do endereço | `algorithms/jointRouteCandidates.test.ts`, `jointRouteModel.test.ts` e `core/evaluateGrouped.test.ts` |
| Parada fora do cruzamento | `algorithms/operationalAnchors.test.ts` e inspeção dos contornos/âncoras finais nos seis registros |
| Conversão e restrição preservadas entre pernas | `providers/timeAwareAStar.test.ts` e `timeAwareRoadProvider.test.ts`, com contraprova ao remover o histórico |
| Busca mantém alternativas e pode mudar grupo/ordem/âncora juntos | `jointRouteSearchV2.test.ts` e `jointRouteLookahead.test.ts`, com casos pequenos que distinguem escolha imediata de conclusão |
| Não regressão frente às sementes | `jointRouteSearchV2.test.ts`; comparação dos valores reavaliados sob a mesma política |
| Meta da rodada humana | Para cada cenário A–E, solução operacional com `J ≤ J da melhor referência válida + ε numérico`, ou relatório explícito de que a meta ainda não foi alcançada |
| Reprodutibilidade e orçamento | Mesmo snapshot/seed/configuração reproduz resultado; tempo de parede, fases, avaliações e truncagens registrados; custo de sementes incluído |

`ε numérico` existe apenas para erro de ponto flutuante/precisão declarada; não será uma margem percentual para aceitar piora real. Se a discretização impedir o alvo, refinar/expandir ou registrar a falha. Mesmo número de paradas, proximidade à coordenada humana ou menor distância veicular não substituem o critério de tempo e viabilidade.

Como medida adicional, comparar com um oráculo simples em grafos sintéticos reduzidos que preserve o estado necessário. O oráculo combinatório pode reutilizar o custo canônico, mas não comprova a correção desse custo: a camada de trânsito precisa de suas próprias provas independentes de transição.

## 10. Alternativas profissionais e custo de oportunidade

O problema é uma roteirização conjunta veículo-pedestre com localização de paradas e cobertura de entregas; ordenar pontos fixos resolve apenas uma parte. Foram consideradas ferramentas existentes antes de propor nova lógica no laboratório.

| Alternativa | Reuso/benefício | O que restaria e decisão proposta |
|---|---|---|
| OR-Tools, Apache-2.0 | Já integrado; oferece estratégias de construção, busca local e limites configuráveis. [Documentação](https://developers.google.com/optimization/routing/routing_options), [licença](https://github.com/google/or-tools/blob/stable/LICENSE) | Adaptar cobertura de grupos sobrepostos, alternativas de âncora e custo por estado. Usar o adaptador atual como controle/semente quando compatível; avaliar CP-SAT para referência discreta. Não presumir que disjunções simples modelem o problema inteiro |
| VROOM, BSD-2-Clause | Solver de roteamento que aceita matriz própria. [Projeto](https://github.com/VROOM-Project/vroom), [licença](https://github.com/VROOM-Project/vroom/blob/master/LICENSE) | Exigiria integração nativa/serviço e camada de modelagem das decisões veículo-pedestre. Inferência: a troca não elimina as lacunas de geração/avaliação identificadas. Não adotar nesta rodada |
| PyVRP, MIT | Solver VRP com grupos de clientes entre as capacidades documentadas. [Documentação](https://pyvrp.org/), [licença](https://github.com/PyVRP/PyVRP/blob/main/LICENSE.md) | Avaliar como representar alternativas sobrepostas/circuitos e estado de manobra ainda seria trabalho do projeto; novo ambiente/adaptador. Não adotar antes de medir se o problema é realmente o backend de busca |

As limitações de adequação acima são avaliação deste desenho, não alegação de impossibilidade das bibliotecas. Economia de esforço estimada, com baixa confiança: para uma ordenação VRP convencional do zero, usar solver existente pouparia da ordem de semanas; nesta rodada, em que ordenadores já existem, a economia adicional demonstrada é **zero semanas**. Não há medição para uma estimativa mais precisa. A proposta evita refazer um VRP geral e concentra o trabalho nas decisões que os vídeos exigem.

Recomendação diferente de simplesmente “tunar a receita”: alinhar custo/viabilidade e corrigir cobertura da busca, depois comparar dois modos. Preocupação principal: obter um acerto por orçamento maior, usar âncora inválida ou ajustar a régua para fazer a referência vencer. Os controles e a separação da referência impedem usar isso como evidência de sucesso.

## 11. Impacto, decisões e proporcionalidade

**Alcance:** módulos do laboratório e documentos da tarefa. Contratos opcionais de avaliação/provedor afetarão runner e referência no novo perfil. Nenhuma nova dependência é necessária para as ondas 1–5. Não ampliar Valhalla nesta rodada: seu suporte a novas âncoras/grafo permanece uma investigação própria e ele pode continuar como controle separado.

**Reversibilidade:** novos IDs de receita, estratégia e perfil permitem retirar as variantes sem migração de dados do aplicativo. Comparativos antigos permanecem ligados ao perfil em que foram produzidos. Snapshots/relatórios novos não sobrescrevem as fontes humanas.

**Decisões propostas:** uma base de custos/viabilidade compartilhada, duas buscas comparáveis, extensão opcional de continuidade e isolamento de dados humanos. Se aceitas como contrato durável do laboratório, registrar a decisão arquitetural pelo fluxo do Mentor, com ID gerado; não inventar ID de ADR. A ADR-012 fundamenta a divisão em ondas e a avaliação conjunta final. Não foi encontrada outra diretriz estruturada aceita na skill de consistência.

**Proporcionalidade:** pediu-se planejar como obter os resultados/raciocínio A–E; propõe-se corrigir as lacunas observadas e comparar duas buscas reutilizando o laboratório. As duas variantes são do tamanho do pedido porque permitem distinguir a melhora de geração/sementes da necessidade de comparar futuros. Não se propõe um motor de mapas novo, um VRP geral ou interface nova. O trabalho XG será executado por ondas com saídas verificáveis, e não como uma alteração indivisível.

**Reuso:** avaliador agrupado, custos A* por tempo, gerador de âncoras, construtores individuais, operações de grupo, runner, presets, snapshots e oráculos. Novos módulos se justificam por responsabilidades que faltam: contexto operacional, pool sem explosão por permutação, duas buscas e harness desta rodada. Novas fixtures são dados de domínio; não são novas regras do produto.

**Habilidades:** `planejamento` para escopo/ondas; `analisar-raciocinio-de-roteirizacao` para rastrear decisões; `roteirizacao-geoespacial` e `avaliacao-algoritmos-de-rota` para grafo, custo e oráculos; `test-design` para contraprovas; `consistencia-do-projeto` para decisões vigentes. Reutilizar os padrões locais de tsx/Vitest; não criar outra habilidade.

**Avaliação:** planejamento G, complexidade alta (incerteza alta, raciocínio alto, acoplamento alto, validação alta), perfil avançado/effort alto. Implementação total XG, com maior incerteza na continuidade/contorno de cruzamentos; ondas 1/3/4/5 estimadas G, onda 2 XG por volume e raciocínio muito alto, com divisão interna fundamentada acima, e onda 6 condicionada aos resultados. Esforço humano de inspeção M; implementação/revisão IA XG. Esses valores são estimativas de carga, não prazo prometido.

**Riscos restantes:** aproximação do contorno físico, dados OSM incompletos, explosão combinatória, menor ganho fora destes cinco cenários e custo de avaliação contínua. Não haverá alegação de parada verificada quando a geometria for apenas estimada. Se o custo de continuidade for alto, medir caches e fronteiras antes de trocar por avaliação menos fiel.

## 12. Verificação planejada e limites desta entrega

Durante a implementação, caracterizar o perfil legado onde necessário e escrever os testes discriminatórios antes da correção. Começar pelas suítes dos módulos da onda; expandir pelos contratos compartilhados alterados. Medir qualidade, tempo de execução e custo operacional separadamente; nenhum limite de relógio frágil como prova funcional.

Gates declarados a executar pelo Mentor no checkout da tarefa, quando houver implementação revisável:

```sh
node mentor.mjs task gate TASK-BG-081 tipos
node mentor.mjs task gate TASK-BG-081 lint
node mentor.mjs task gate TASK-BG-081 testes
node mentor.mjs task gate TASK-BG-081 build
```

Os comandos subjacentes são `npm run typecheck`, `npm run lint`, `npm run test` e `npm run build`, conforme contexto. Uma suíte focada não equivale ao gate completo. Dependências de integração ausentes devem ser registradas como falha/limitação real, sem falso verde.

A validação manual terá roteiro com as seis referências e candidatas, começando por B, D e E. Conferir direção, acesso, posição de estacionamento, circuito fechado e parcelas de tempo, além de capacidade de repetir a execução.

**Nesta entrega:** somente inspeção e elaboração/preservação do plano; gates de produto e novos experimentos **NÃO EXECUTADOS**. O plano não autoriza implementação, fechamento, commit, integração ou publicação. A TASK-BG-081 permanece aberta.

Achados obrigatórios registrados: ausência de comprovação operacional de âncoras no cruzamento; perda potencial de transição nas fronteiras de pernas; replay serializado que pode perder restrições; orçamento que pode impedir reordenação; premissas de caminhada/score desalinhadas. Nenhum novo achado de segurança, dado pessoal exposto ou gate vazio foi identificado nesta inspeção limitada.
