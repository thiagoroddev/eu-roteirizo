# Contratos do laboratório

Este documento especifica comportamento futuro. Os nomes em inglês são contratos propostos; a interface permanece em português. Não implementar interfaces gigantes antes de validar uma fatia completa.

## Objetos centrais

| Objeto | Conteúdo mínimo |
|---|---|
| `Scenario` | ID/revisão, pontos/pacotes normalizados, ordem importada, projeções, snapshot viário, políticas de início/fim, restrições e hipóteses de tempo |
| `AlgorithmDescriptor` | ID/versão/hash, nome, estágio, parâmetros tipados, capacidades, determinismo, orçamentos, limites e origem do código |
| `Recipe` | ID/revisão, provedor/perfil, agrupamento, política de início, construtor, refinadores ordenados, função objetivo, parâmetros e sementes |
| `FormulaDefinition` | ID/versão, nome, termos/expressão declarativa, coeficientes com unidades, domínio, desempates e origem/calibração |
| `RunManifest` | Snapshot de tudo que entrou, identidades de código e ambiente, orçamento, cache, sementes, datas e configuração de comparação |
| `AttemptResult` | Receita, início testado, sequência, pernas e geometrias, métricas brutas, validação independente, status, limites, tempo e diagnóstico |
| `Experiment` | Manifesto + todas as tentativas + melhores válidas + decisões/anotações humanas; não apenas vencedor |

Separar três eixos: estado de execução (`queued/running/completed/failed/cancelled/timed-out`), validade (`valid/invalid/incomplete/unsupported`) e conclusão humana (`pending/accepted/rejected`). Uma busca que atingiu orçamento pode ter uma solução válida, mas não ótima. Se nenhuma solução é válida, o vencedor é nulo; não escolher a menos incompleta como campeã.

Campos não calculados são ausentes/null com motivo, nunca zero inventado. JSON não serializa Infinity/NaN de maneira útil: custos inacessíveis usam status explícito e valor nulo no formato persistido; converter na fronteira para a representação interna escolhida.

## Início, fim e fechamento

Configurar separadamente extremos físicos e política de exploração. Não esconder tudo em `startPoint: null`.

| Início | Semântica |
|---|---|
| Livre | Motor escolhe a primeira entrega; aproximação externa inexistente no problema |
| Entrega fixa | ID obrigatório na primeira posição; parte da projeção veicular dessa entrega |
| Coordenada externa | Origem escolhida no mapa/coordenadas; incluir trajeto até a primeira entrega; não conta como entrega |

| Fim | Semântica |
|---|---|
| Livre | Termina na última entrega escolhida; nenhuma perna de retorno |
| Entrega fixa | ID obrigatório na última posição |
| Coordenada externa | Incluir perna da última entrega ao destino; não conta como entrega |
| Retornar à origem | Fechar no início físico: origem externa, entrega fixa ou primeira entrega escolhida |

Regras:

- Preservar a distinção entre “começar no cliente X” e “sair de um depósito próximo de X”. Não consumir uma entrega ao selecionar uma coordenada externa coincidente.
- Com início livre, permitir primeira entrega única escolhida, lista explícita, todos os pontos, ou seletor heurístico de candidatos. Persistir lista efetiva, ordem e versão do seletor.
- Com entrega fixa, a política tem exatamente um início admissível. Com origem externa, todos os candidatos partem da mesma origem e incluem a aproximação; testar primeiras entregas não equivale a deslocar o depósito.
- Fim fixo deve entrar na avaliação de cada construção/movimento, não ser anexado apenas ao desenho final. Refinadores não podem mover os IDs fixos.
- Mesmo ID como primeira e última entrega com mais de um ponto: rejeitar e orientar usar “retornar à origem”; na rota fechada o atendimento desse ID ocorre uma vez.
- Entrega fixa inicial + entrega fixa final diferentes com N=1 é inválido. Cenário vazio é inválido. Uma entrega com início/fim livres tem zero deslocamento entre paradas, mas não necessariamente zero acesso/atendimento.
- Toda coordenada externa tem projeção, distância de acesso e status. Não tratar conexão reta como trajeto veicular válido. Fora da cobertura: pedir/preparar nova malha como nova revisão, ou declarar trecho sem caminho.
- Mesmos endpoints, retorno e projeções em uma comparação controlada. Comparar livre versus fixo é análise de sensibilidade em coortes diferentes.

Multi-start é um invólucro de busca, não mais um algoritmo viário. A execução completa deve contar todos os inícios testados, candidatos rejeitados e refinamentos. Não comparar tempo de uma tentativa com a duração total da outra receita.

## Estratégias e composição

Pipeline proposto:

`entrada normalizada → projeções/custos → agrupamento inicial opcional → escolha de início → construção → refinamento → agrupamento final opcional → avaliação`

Primeira entrega fixa ambas as etapas de agrupamento em `none` e a política de âncora em `fixedProjection`. Pontos projetados na mesma coordenada continuam entregas identificáveis; não fundir por igualdade de coordenada.

Contratos dos módulos:

- Construtor: recebe contexto e retorna uma sequência candidata, sem desenhar mapa ou persistir dados.
- Refinador: recebe solução candidata, objetivo e orçamento, devolve outra solução com eventos de melhoria.
- Provedor viário: recebe par de endpoints/perfil, retorna caminho/custos ou falha tipada.
- Objetivo: pontua solução válida a partir de métricas canônicas; pode expor delta somente se provado equivalente à avaliação completa.
- Agrupador futuro: recebe atribuições e restrições; devolve partição completa ou diagnóstico. Não altera universo de entregas.
- Registro: compõe apenas estágios compatíveis; parâmetros fora do domínio ou capacidade ausente bloqueiam a receita com explicação.

Não exigir que todo algoritmo use o pipeline de construção/refinamento. Permitir módulo `solver` composto que implemente a busca completa, mas entregue o mesmo contrato. Suas etapas e limitações continuam declaradas.

Coleção inicial proposta:

| Receita | Papel |
|---|---|
| `imported-order-individual` | Ordem original sem otimização; todas as entregas avaliadas nas mesmas projeções individuais |
| `spike003-individual-reference` | Comportamento recuperado/caracterizado; somente capacidades demonstradas, especialmente livre/enumeração e objetivo histórico |
| `spike003-individual-lab-v1` | Adaptação para endpoints e objetivo do laboratório; novo ID se houver mudança semântica |
| `nearest-neighbor-road-v1` | Construção usando matriz dirigida comum |
| `cheapest-insertion-road-v1` | Construção por inserção, incluindo extremos |
| Receitas com `relocate-v1` e `two-opt-directed-v1` | Isolar contribuição de cada refinador e sua composição |

O adaptador histórico não deve rodar as três estratégias para depois esconder duas. Separar o caminho individual sem alterar seus resultados; provar equivalência. Se isso ainda não for possível, limitar a reprodução histórica à CLI e declarar a referência como importada até a extração ser caracterizada.

Implementar refinadores incrementalmente, com teste independente. Em matriz dirigida, inverter um segmento altera os arcos internos: o delta simétrico de 2-opt é inválido. Usar avaliação completa inicialmente; otimizar só depois de equivalência demonstrada. Se movimento gera perna inacessível, rejeitar sem produzir NaN por Infinity − Infinity.

Nova ideia do mantenedor: duplicar uma receita/configuração na UI e dar nome; ou adicionar novo módulo próprio no registro. Mudança no código gera nova versão/hash. Não editar a referência para que ela “melhore”. Alterar desempate também muda versão semântica.

## Custos da malha versus objetivo da rota

A* atual escolhe caminhos com penalidades e relata metros. Preservar um perfil `legacy-turn-service` e seus valores na referência. Não afirmar que é a menor distância física.

Uma fórmula de pontuação da rota não altera automaticamente o caminho escolhido pelo A*. Separar `pathCostProfile` de `routeObjective`. Experiências com perfis viários diferentes são comparações de sistema completo; uma experiência isolada de sequenciamento usa o mesmo perfil/matriz.

A parada pode interromper ou preservar a orientação de chegada. A matriz de pares pressupõe uma política definida. Para a primeira versão, registrar a semântica histórica de trechos independentes como simplificação, sinalizando que não certifica todas as manobras entre chegada e saída. Uma variante que conserve orientação exige estado/avaliação própria; não encaixá-la falsamente na mesma matriz.

## Editor de fórmulas

Entregar criação/duplicação/salvamento de fórmulas no laboratório, e não apenas presets fixos. Primeira forma: editor de termos ponderados com constantes e unidades; renderizar a expressão legível e sua decomposição em uma solução selecionada. Não exigir um editor de código para ajustar custos.

Métricas base: `vehicleDistanceM`, `vehicleTravelS`, `walkStreetM`, `estimatedAccessM`, `walkingS`, `serviceS`, `stopOverheadS`, `stopCount`, `waitS`, `turnCount` quando disponível. Contagem sem instrumentação não pode entrar em fórmula como zero.

Presets:

- Distância veicular: `vehicleDistanceM`, em metros.
- Tempo operacional modelado: `vehicleTravelS + walkingS + serviceS + stopOverheadS + waitS`, em segundos; cada componente contado uma vez.
- Hipótese do relatório: `vehicleDistanceM + stopCount * stopPenaltyM + (walkStreetM + estimatedAccessM) * walkWeight`, em metros equivalentes; sugestões 400 m/parada e 0,5 identificadas como não calibradas.
- Tempo com parada: `stopOverheadS = stopCount * stopSeconds`. Editar `stopSeconds` sem somar o mesmo custo novamente em `serviceS`.

No modo individual fixo, mostrar aviso nos termos constantes entre receitas. Não prometer melhora de sequenciamento ao aumentar custo constante de parada.

Representação persistida declarativa e versionada. Os termos são uma árvore pequena de operadores permitidos; inicialmente soma e multiplicação por coeficientes, suficientes aos presets e à criação de combinações. Extensões futuras podem incluir subexpressões/min/max após validação dimensional. Texto livre, se incluído depois, deve ser convertido a essa árvore por parser restrito: nunca `eval`, `Function`, imports, acesso a propriedades ou JavaScript executável.

Validação: nomes conhecidos, coeficientes finitos e não negativos no primeiro recorte, unidades compatíveis, limite de termos/tamanho e pelo menos um termo ativo. Não normalizar pela faixa dos concorrentes da rodada: a pontuação de uma rota não pode mudar quando outro algoritmo é selecionado. Normalização usa escalas fixas declaradas.

Alterar uma fórmula cria revisão. Oferecer duas ações distintas:

1. **Reavaliar resultados:** recalcula score das soluções já existentes; não houve busca nova.
2. **Otimizar com a fórmula:** reexecuta algoritmos que declaram suporte àquele objetivo; passos de aceitação/comparação usam a fórmula, não apenas a tabela final.

A referência histórica pode suportar só distância. Se selecionada com outra fórmula, permitir avaliação posterior identificada ou bloquear otimização incompatível. Não afirmar que ela otimizou tempo/custo sem fazê-lo.

## Agrupamento futuro e parâmetros reservados

Contrato `grouping`: `none`, `beforeRouting`, `afterRouting`, `beforeAndAfter`; última combinação somente se ambos os módulos suportarem e a ordem das fases estiver definida. Modelar também agrupamento iterativo por `solver` próprio: `unseeded-revisable` não é sinônimo automático de agrupamento final.

Campos separados: `searchRadiusM` (geração espacial), `maxWalkFromStopM` (acesso pela rede), `maxLoopStreetM` (circuito fechado na rede), `maxTotalWalkM` (inclui acessos, quando essa regra estiver ativa), `maxDeliveriesPerStop` e capacidade opcional. Não usar um slider chamado “raio” para todos.

Compatibilidade histórica r60/c120: raio espacial de busca e limite de circuito de fundamentais, com acessos estimados separados. Preservar esse perfil com nome e descrição; não reinterpretá-lo como limite de caminhada completa. Parada futura deve preservar IDs de entregas, âncora, circuito e cobertura de pacotes.

No MVP, controles reservados visíveis em seção “Agrupamento — próxima etapa”, salvos como configuração inativa. Ativação produz status `unsupported` até existir plugin testado. Critério de pronto não exige executar agrupamentos nesta primeira versão.

## Avaliação e comparação

Recomputar: todas as entregas exatamente uma vez, mesmos pacotes, extremos respeitados, conectividade, direção, geometria/coerência de distância, limites ativos e nenhuma atribuição órfã. Viabilidade é relativa à malha/modelo declarado, não certificação do trânsito real.

Ranking só entre soluções válidas na mesma coorte: conjunto de entregas, malha, projeção/âncoras, extremos, perfil, restrições e fórmula comum. Receitas otimizadas com fórmulas distintas podem ser comparadas por métricas físicas e por um avaliador comum, com seus objetivos de busca identificados. Não ordenar scores em metros e segundos como se fossem iguais.

Baseline principal: ordem importada expandida/preservada em modo individual, sob a mesma avaliação. Se a origem é uma referência agrupada humana, conservar a referência integral como contexto e criar uma derivação individual com regra de expansão explícita, sem chamá-la de trajeto humano observado. Fixações de primeira/última entrega exigem uma baseline derivada identificada, ou classificação incompatível; nunca modificar o original em silêncio.

Guardar média/mediana/dispersão, melhor válido, taxa de sucesso, tempo por fase, orçamento consumido, cache e sementes. Rodadas determinísticas usam desempates estáveis e orçamento por operações para reprodução lógica; limite por tempo permite diferenças entre máquinas, que devem ser declaradas.

Política de orçamento: distinguir mesmo conjunto de inícios + mesmo limite por tentativa de comparação com mesmo orçamento total. Exibir ambos os custos; enumeração de todos os inícios versus quatro candidatos é teste de trade-off, não igualdade de trabalho. Cancelamento preserva tentativas completas, sem declarar rodada completa.
