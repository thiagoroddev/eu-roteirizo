# Receita "Âncoras na Rota do Operador" (`operator-route-anchors-v1`)

> Receita do laboratório de roteirização entregue na TASK-BG-082 (15/10/2026). Código em
> `operatorRouteAnchors.ts`, testes em `operatorRouteAnchors.test.ts`, registro em `../core/registry.ts`.
> Este documento explica de onde ela veio, o que decide, como o algoritmo funciona e o que ela ainda não
> resolve. O código é a fonte da verdade; aqui ficam o porquê e as escolhas.
>
> A seção 8 é a especificação comportamental conjunta da receita e do **A* por tempo**. Foi conferida
> contra o código em `7f87ebe558cf12eb160f73b848daed2c000d4c32`; os arquivos de origem e os testes de
> referência estão listados em 8.9. Para recriar em outra linguagem, use essa seção junto com os contratos
> do grafo e das restrições descritos nos arquivos de origem: nomes de funções TypeScript não são parte do
> contrato, mas unidades, transições, ordenação e tolerâncias numéricas são.

## 1. Em uma frase

Ela monta o roteiro do jeito que o operador monta de moto: **para cada endereço, compara entrar com o
veículo com parar na rua que a rota já percorre e ir a pé**, sem parar dentro de cruzamento e sem andar além
do próximo cruzamento, e escolhe paradas, âncoras e ordem pelo **menor tempo total**.

## 2. De onde ela veio

Os testes A e E (`__utilidades-back-office__/romaneios/testes/`) gravaram o operador montando o roteiro de
seis entregas em Ipanema. A análise dos vídeos e as respostas dele estão em
`__utilidades-back-office__/romaneios/testes/analise-raciocinio-A-E.md`. Dali saíram as regras:

| # | Regra do operador | Como a receita aplica |
|:-:|---|---|
| R1 | A ordem segue o laço que a mão das ruas impõe | ordem livre, escolhida pelo tempo da rota inteira |
| R2 | Endereço numa transversal é atendido a pé **só até o próximo cruzamento** dela; depois disso, entra de veículo | filtro de candidatas: na outra rua, no máximo 1 cruzamento; na mesma rua, permite 1 cruzamento apenas com caminhada de até 40 m |
| R3 | A âncora fica na rua que a rota já percorre, não necessariamente em frente ao pino | candidatas em todas as vias dirigíveis próximas, não só a do endereço |
| R4 | Agrupa quando andar custa menos que parar de novo | grupo aceito só se o tempo total cair |
| R6 | Nunca parar dentro do cruzamento; antes ou depois, o que der menos caminhada | candidatas a menos de 8 m de um nó de cruzamento são descartadas |
| R7 | A decisão é pelo tempo total, comparando a pé e de veículo | objetivo = veículo + caminhada + 30 s por parada |

O laboratório, com o motor **A\* por tempo** (conversões e semáforos), já concordava com o operador no
objetivo: o roteiro dele tinha o menor tempo. O que faltava era uma receita que **gerasse as candidatas
certas e procurasse a ordem livremente**. As receitas da `main` só ordenavam paradas já formadas; as da
TASK-BG-081 erravam por ordem fixa, por parar no nó do cruzamento ou por busca truncada (registro em
`docs-mentor/rascunhos/planejamentos/2026-10-15--registro-task-bg-081/README.md`).

## 3. Diferenças para as outras receitas

| Receita | Forma as paradas? | Escolhe a âncora? | Ordem | O que decide |
|---|---|---|---|---|
| Individuais (Vizinho, Inserção, 2-opt, Relocate, OR-Tools individual) | não: uma parada por endereço | não: âncora padrão | otimizada | só a ordem |
| Agrupadas adaptadas (Vizinho/Inserção/2-opt sobre paradas) | não: recebem os grupos do agrupamento comum | não | otimizada | só a ordem dos grupos |
| Agrupamento Dinâmico (BG-081, descartada) | sim, gulosamente | sim, num raio fixo | **fixa** (Vizinho) | grupos e âncoras sobre uma ordem fixa |
| Busca Conjunta (BG-081, descartada) | sim | sim | sim | tudo junto, mas truncada em 500 avaliações e sem limite de caminhada |
| **Âncoras na Rota do Operador** | **sim** | **sim, com R2 e R6** | **livre** | tudo junto, com busca local iterada |

Outras diferenças práticas:

- Roda **no modo individual** (agrupamento desligado), ao lado da Inserção e do Vizinho, porque declara a
  capacidade `formsOwnStops`. O runner não faz o agrupamento comum nem a matriz de paradas por causa dela.
- O registro declara **Tempo Operacional Modelado** (todos os pesos 1) como fórmula da receita. A busca
  interna calcula diretamente veículo + caminhada + overhead; o runner pontua a solução física reconstruída
  com a fórmula escolhida no card. As diferenças estão detalhadas em 8.5–8.6.
- Sem malha OSM (modo sintético), aparece como **incompatível**, com o motivo, em vez de falhar.

## 4. Como o algoritmo funciona

### 4.1 Entrada

O runner entrega à receita (`RecipeExecutionContext.routing`): a malha viária da rodada, o provedor de
veículo (o motor escolhido), o provedor de caminhada e as premissas (velocidade a pé, 30 s por parada). Os
endereços chegam com a âncora padrão do app já calculada (`delivery.roadProjection`, a via com nome em
frente ao pino; desempate de 10 m pela rua do logradouro).

### 4.2 Candidatas de âncora (R2, R3, R6)

Para cada endereço, a "frente" é o ponto da rua em frente ao pino. Sobre a malha **sem sentido** (pedestre
não respeita mão), um Dijkstra a partir da frente calcula, para cada nó próximo, a distância a pé e
**quantos cruzamentos o caminho atravessa**. Cruzamento é nó com 3 ou mais vizinhos (`findJunctions`, a
mesma regra que o A\* por tempo usa para cobrar conversão).

Depois, cada via dirigível próxima é amostrada a cada 5 m. Um ponto vira candidato se:

1. está a **8 m ou mais** do nó de cruzamento mais próximo (R6; índice em grade para não medir contra todos);
2. a caminhada até a frente cabe em **60 m**;
3. atravessa **no máximo 1 cruzamento** quando a via é outra (a esquina); na mesma via, autoriza até 1 cruzamento se a caminhada for curta (`maxSameStreetCrossingWalkMeters: 40 m`, TASK-BG-096);
4. em vias com canteiro central (*dual carriageway*), pistas paralelas do mesmo logradouro são conectadas para travessia a pé dentro de `maxMedianCrossingMeters: 30 m` (TASK-BG-097), permitindo atender ambos os lados da via em uma única parada física sem contornar retornos veiculares desnecessários.

De cada via fica só o melhor ponto, e por endereço entram as **3 melhores** vias. Isso dá naturalmente um
ponto antes e um depois de cada esquina. A âncora padrão entra sempre que estiver fora do cruzamento: é a
hipótese "entrar com o veículo". Se cair dentro do cruzamento, os pontos da própria via a 8 m ou mais
tomam o lugar dela. Um endereço sem nenhuma candidata válida fica com a padrão e o fato vai para o
diagnóstico.

Para formar grupos, a receita também sabe, para cada par (endereço, âncora), se a âncora é válida para
aquele endereço pela mesma regra. Um grupo só pode usar uma âncora válida para **todos** os membros.

### 4.3 Tempo do veículo

Todas as âncoras candidatas mais a partida (e a chegada, quando há) formam uma matriz de tempos pelo motor
da rodada. Antes, a receita chama `preparar` dos provedores com essas âncoras: no A\* por tempo isso
troca uma busca por par por uma busca de uma origem para várias metas, e no Valhalla monta a matriz que a
receita vai consultar. Sem isso, as âncoras novas não teriam rota pré-calculada. O objetivo interno lê
`findRoute` para cada par da matriz; a recomposição física posterior pode usar `findSequence`, que mantém
o estado de chegada entre trechos. Portanto, a matriz acelera e guia a busca da receita, mas seus custos
por par não equivalem necessariamente ao custo contextual da avaliação final (seção 8.6).

### 4.4 Objetivo

Para uma solução (paradas em ordem, cada uma com âncora e membros):

**tempo = Σ tempo de veículo entre paradas (matriz) + Σ caminhada de cada parada + 30 s × número de paradas**

A caminhada de uma parada é o circuito âncora → frentes dos membros → âncora pelo provedor de caminhada,
dividido pela velocidade a pé, na melhor ordem dos membros (todas as permutações até 4 membros). O
atendimento fica fora porque é igual em qualquer solução. Os circuitos ficam em cache por (âncora, membros).

### 4.5 Busca

1. **Dois inícios.** Cada endereço sozinho, ordenado por inserção mais econômica: (a) na sua melhor âncora
   (a padrão quando vale); (b) na sua melhor âncora a pé. O segundo início existe porque, no teste A, partir
   só das âncoras padrão deixava a rota presa com uma volta inteira no começo.
2. **Busca local por varreduras.** Em cada varredura, cada parada recebe a **melhor** mudança da vizinhança,
   e a varredura segue sem recomeçar. Os movimentos são:
   - trocar a âncora de uma parada e reposicioná-la em qualquer ponto da sequência;
   - mover um endereço para outra parada, com qualquer âncora válida para o grupo novo;
   - separar um endereço numa parada própria, em qualquer posição e âncora;
   - mover um bloco de 2 ou 3 paradas seguidas (Or-opt);
   - inverter um trecho (2-opt dirigido).

   Só aceita **melhora estrita** (tolerância numérica de 10⁻⁶ s): em empate, nada muda. Repete enquanto
   alguma varredura melhorar.
3. **Perturbação (busca local iterada).** Até 60 rodadas: parte da melhor solução, aplica duas mudanças
   aleatórias (outra âncora e posição, juntar, separar ou reposicionar), refaz a busca local e fica com o
   resultado se for melhor. O gerador aleatório usa a **semente da rodada**: mesma entrada, mesma saída.
4. **Limites.** No máximo 200.000 avaliações de solução. Atingir esse limite é término normal e vira
   diagnóstico. Se o **orçamento da rodada** acabar, a receita devolve a melhor solução encontrada e a
   tentativa sai marcada.

### 4.6 Saída e avaliação

A receita devolve as paradas (`LabStop`: âncora com nome da rua, membros na ordem do circuito, pacotes) e a
sequência. O runner avalia essas paradas com o mesmo avaliador das outras receitas
(`reconstructGroupedSolution`), preservando a âncora escolhida também nas paradas de um endereço só
(`preserveSingletonAnchors`). Sem isso, o adaptador antigo devolvia a parada unitária para a âncora padrão.
Os diagnósticos listam as candidatas, a busca (avaliações, melhorias, perturbações) e, por parada, se a
âncora é a padrão ou foi movida, em que rua e a que distância do cruzamento.

### 4.7 Parâmetros

| Parâmetro | Padrão | Papel |
|---|---|---|
| `maxWalkFromStopMeters` | 60 | caminhada máxima pela malha da âncora até a frente, sem o trecho final até o pino (a "Distância Máxima a Pé desde a Parada" do card); até a TASK-BG-092 se chamava `searchRadiusMeters`, nome que as variantes antigas ainda trazem e a receita ainda aceita |
| `sampleStepMeters` | 5 | passo da amostragem nas vias |
| `junctionClearanceMeters` | 8 | folga mínima até o nó de cruzamento (R6); **estimativa**, sem número do operador |
| `maxCrossStreetJunctions` | 1 | cruzamentos que a caminhada pode atravessar a partir de outra rua (R2); na mesma rua, aplica-se a tolerância em distância curta |
| `maxSameStreetCrossingWalkMeters` | 40 | distância máxima a pé na mesma rua para autorizar a travessia de cruzamento (TASK-BG-096) |
| `maxSameStreetJunctions` | 1 | cruzamentos que a caminhada pode atravessar na mesma rua dentro da distância curta (TASK-BG-096) |
| `maxWalkOptionsPerDelivery` | 3 | vias a pé por endereço que entram na busca |
| `maxMoveEvaluations` | 200.000 | teto de avaliações da busca |
| `perturbationRounds` | 60 | rodadas de perturbação |

Ficam em `parameters` da receita e são gravados no snapshot de cada tentativa (manifesto e dossiê).

## 5. Como se chegou ao resultado

1. **Análise dos vídeos** dos testes A e E e perguntas ao operador (regras R1 a R7).
2. **Dossiês do laboratório** mostraram que, só por distância, o modelo preferia rotas que dirigem o dobro;
   com o **A\* por tempo**, o roteiro do operador passou a ter o menor tempo. Conclusão: o objetivo estava
   certo, faltavam candidatas e busca.
3. **Plano aprovado** (Portão 1) e **TDD**: um teste por regra, com malhas sintéticas que imitam o
   quarteirão de Ipanema e a mão de cada rua, cada um com um caso que falha se a regra for retirada.
4. **Teste de fumaça com a malha OSM real** (fora da suíte) achou dois defeitos que as malhas sintéticas não
   pegaram: o adaptador trocava a âncora das paradas de um endereço só (no E, o endereço 4 voltava para a
   Garcia d'Ávila, com uma volta de 902 m), e a busca ficava presa no teste A. Vieram a opção
   `preserveSingletonAnchors`, os dois inícios, o Or-opt e as perturbações.
5. **Carga:** 60 entregas sintéticas na mesma malha (1.597 nós) rodaram em ~12 s. Daí vieram as varreduras
   sem recomeço e a separação entre limite interno e orçamento da rodada.
6. **Validação do operador** no laboratório, teste E: mesmas paradas e mesma ordem; a documentação de
   origem registra 937 m tanto para o roteiro do operador quanto para a receita.

### Resultados (A\* por tempo, malha OSM real)

São resultados históricos registrados nos ensaios A/E e na TASK-BG-082, para aquela malha e aquelas
premissas; esta tarefa não reexecutou a malha nem confirma esses números para dados ou ambiente atuais.
O ensaio sintético de 60 entregas usou a malha de 1.597 nós citada acima; o tempo aproximado de 12 s não
é garantia geral de desempenho.

| Teste | Operador | Receita |
|---|---|---|
| A | 3+6 → 4+5 → 1 → 2 · 937 m | igual · 937 m · âncora do 4+5 a 1,8 m da dele |
| E | 3 → 4 → 2 → 5+6 → 1 · 937 m | igual · 937 m · âncora do 4 a 1,7 m; 5+6 a 22 m, do outro lado da mesma esquina, com menos caminhada |
| B | 200 m | 200 m |
| C | 316 m | 316 m |
| D, opção 1 | 939 m | 939 m |
| 60 entregas sintéticas | — | 47 paradas, 12,5 km, contra 60 paradas e 15,3 km da Inserção |

## 6. Limites conhecidos

- **Ótimo local:** busca local iterada, sem garantia de ótimo global; medida até 60 entregas numa malha de
  bairro.
- **Folga de 8 m** é estimativa; um cruzamento largo pode pedir mais, uma rua estreita, menos.
- **Empate exato:** a 1,0 m/s e 30 s por parada, dois endereços a 15 m na mesma rua empatam; a receita pode
  devolver os dois juntos ou separados, com o mesmo tempo.
- **Objetivo interno por pares:** a matriz usada na busca soma trechos `findRoute` isolados e não carrega a
  direção de chegada entre paradas. A avaliação final do provedor A\* por tempo pode usar `findSequence` e
  preservar esse contexto; por isso o score final pode divergir do custo que orientou a receita (seção 8.6).
- **R2 rígida:** o filtro "só até o próximo cruzamento" pode cortar uma solução melhor em casos que o
  operador não mostrou. O plano v2 da BG-081 não impunha essa regra.
- **Sem malha OSM** a receita não roda: as âncoras dependem das ruas.
- Estacionamento legal e calçada não são verificados; a malha só prova que a rua existe e que há caminho.

## 7. Como usar no laboratório

1. Carregue o romaneio e confirme que a malha OSM carregou (sem o aviso "Modo sintético").
2. Motor **A\* por tempo**; caminhada e overhead conforme a operação (o operador declarou 1,0 m/s e 30 s).
3. Agrupamento desligado; selecione **Âncoras na Rota do Operador** junto com as receitas de controle.
4. Para comparar com o operador, importe o JSON do roteiro como referência.
5. No mapa, confira as âncoras movidas (rua e lado da esquina) e os circuitos a pé; no dossiê, os
   diagnósticos da receita.

## 8. Especificação reproduzível: A* por tempo + Âncoras na Rota do Operador

Esta seção descreve o produto como a junção dos dois componentes. O motor calcula o custo de deslocar o
veículo na malha e preserva o contexto necessário para conversões, semáforos e restrições. A receita usa
esses custos, junto com a caminhada e a formação de paradas, para escolher âncoras, agrupamentos e ordem.
Reimplementar só um deles muda o problema otimizado.

### 8.1 Contrato do problema e unidades

O motor trabalha sobre um grafo rodoviário dirigido. Cada nó tem ID numérico ou string e coordenada
latitude/longitude; cada entrada da lista de adjacência é uma aresta com `to`, distância `weight` em
metros e nome `wayName`; classe OSM `highway`, ID de via `wayId`, indicador `isRoundabout` e indicador
`noMotorVehicle` são opcionais. Restrições de conversão são regras por nó (`fromWay`,
`toWay`, `only`) e por via intermediária (`fromWay`, `viaWay`, `toWay`, `only`). Uma via de mão única é
representada pela ausência da aresta reversa. A distância consumida é `weight`; coordenadas servem para
ângulos, distância geodésica, heurística, semáforos e map matching. Uma aresta dirigida não implica que
exista sua reversa.

Haversine usa esfera de raio médio `R=6.371.000 m`: `dLat=radians(b.lat-a.lat)`,
`dLng=radians(b.lng-a.lng)`, `h=sin²(dLat/2)+cos(radians(a.lat))×cos(radians(b.lat))×sin²(dLng/2)`,
`distance=2×R×asin(sqrt(h))`. Coordenadas são graus decimais.

Map matching busca a projeção mais próxima em todos os segmentos dirigidos. Projete em plano local com
longitude escalada por `cos(latitude do início da aresta)`, calcule `t` por produto escalar, limite `t` a
`[0,1]`, interpole latitude/longitude e compare a distância Haversine do ponto à projeção. O primeiro
segmento iterado vence um empate exato. Em `t=0` ou `t=1`, reutilize o nó existente; no interior, crie
`match:from-to`, substitua a aresta por duas cujos pesos são as distâncias Haversine de cada metade,
preserve atributos da via e faça o mesmo com a reversa se existir. A função não altera o grafo original;
em lotes, os pontos seguintes são associados à cópia já subdividida pelos anteriores.

O motor é um modelo estático de duração estimada. Ele **não** recebe hora de saída, perfil horário de
trânsito, velocidade observada ou previsão de congestionamento. “A* por tempo” significa minimizar o custo
de tempo modelado no grafo e nas premissas vigentes; não é tempo de relógio nem previsão dinâmica.

A receita exige uma malha não nula. Endereços já chegam com projeção viária (`roadProjection`) ou são
associados ao grafo pelo provedor. A frente do endereço para a regra de caminhada é
`roadProjection.position ?? coordinate`; o trecho final entre essa frente e o pino é medido à parte na
avaliação operacional. Caminhadas internas da receita são circuitos âncora → frentes dos membros → âncora.
Veículo usa metros e segundos; caminhada usa metros e velocidade a pé em m/s; overhead e tempos de custo
usam segundos; ângulos usam graus.

### 8.2 Custo de uma transição do A* por tempo

Velocidades padrão por `highway` (km/h):

| Classe | km/h | Classe | km/h |
|---|---:|---|---:|
| `motorway` | 60 | `motorway_link` | 40 |
| `trunk` | 50 | `trunk_link` | 35 |
| `primary` | 40 | `primary_link` | 30 |
| `secondary` | 35 | `secondary_link` | 30 |
| `tertiary` | 30 | `tertiary_link` | 25 |
| `unclassified` | 25 | `residential` | 25 |
| `service` | 15 | `living_street` | 10 |
| classe sem velocidade própria | 25 | `otherRoadSpeedKmH` | 25 |

Demais premissas padrão do motor:

| Parâmetro | Padrão | Unidade |
|---|---:|---|
| `turnPenaltySeconds` | 7,5 | s |
| `turnBias` | 1,075 | — |
| `oncomingTurnSeconds` | 2 | s |
| `uTurnSeconds` | 20 | s |
| `uTurnAngleDegrees` | 160 | ° |
| `straightMaxAngleDegrees` | 30 | ° |
| `signalSeconds` | 15 | s |
| `signalClusterMeters` | 30 | m |
| `signalForgetMeters` | 60 | m |
| `protectionTurnAngleDegrees` | 110 | ° |
| `protectionTurnMeters` | 1.500 | m equivalentes |
| `protectionNoMotorVehicleMeters` | 1.500 | m equivalentes |

Converta km/h para m/s multiplicando por `1000/3600`. Para aresta de comprimento `d` e velocidade `v`,
`travel = d / v` segundos. Valores são premissas iniciais configuráveis, não medições da via.

Os parâmetros são patches parciais sobre esses padrões: classe omitida mantém o valor padrão. As faixas
aceitas são: velocidades, 1–120 km/h; `turnPenaltySeconds`, 0–60 s; `oncomingTurnSeconds`, 0–30 s;
`uTurnSeconds`, 0–300 s; `signalSeconds`, 0–120 s; `signalClusterMeters`, 0–200 m; `turnBias`, 0,5–2;
`straightMaxAngleDegrees`, 0–90°; `uTurnAngleDegrees`, 90–180°; `signalForgetMeters`, 0–500 m;
`protectionTurnAngleDegrees`, 30–180°; cada proteção em metros, 0–5.000 m. O catálogo da UI exibe passos
para ajuste, mas a validação do valor recebido verifica número finito, faixa, chave conhecida e as
invariantes `straightMaxAngleDegrees < uTurnAngleDegrees` e
`signalForgetMeters >= signalClusterMeters`; não exige múltiplo do passo da UI.

Uma conversão só tem custo-base quando o nó é cruzamento (mais de dois vizinhos distintos, contando
arestas nos dois sentidos) ou o ângulo caracteriza retorno. O ângulo assinado é calculado em plano local;
para cada vetor, `x = Δlongitude × cos(latitude do início do vetor em radianos)` e `y = Δlatitude`; aplique
`angle = -atan2(cross(v_in,v_out), dot(v_in,v_out)) × 180/π`. Direita é positiva, esquerda negativa; vetor
de comprimento zero produz 0°. Se o nó anterior for o próximo nó, force 180°.

Com `b = turnBias`, `P = turnPenaltySeconds` e ângulo `a`, o custo-base é:

```text
base(a) = a >= 0 ? P / (1 + exp(-((13 / b) * (a / 180) - 6.5 * b)))
                 : P / (1 + exp(-(13 * b * (-a / 180) - 6.5 / b)))
```

Depois aplique, nesta ordem:

1. Se a entrada ou a saída for rotatória e não for retorno, zere o custo-base.
2. Se `a < 0`, for cruzamento, não for retorno e não envolver rotatória, some
   `oncomingTurnSeconds / (1 + exp(-((13 * abs(a) / 180) - 3.25)))`.
3. Se for retorno (`abs(a) >= uTurnAngleDegrees`), some `uTurnSeconds`, inclusive em rotatória.

O tipo da conversão é `uTurn` para retorno; fora dele, `straight` quando `abs(a) <
straightMaxAngleDegrees`, senão `right` se `a > 0` e `left` se `a < 0`. Em início de caminho sem nó
anterior não há conversão inferível.

Semáforos são os nós com `highway=traffic_signals` ou `crossing=traffic_signals` e coordenada conhecida.
Agrupe pares a distância Haversine **estritamente menor** que `signalClusterMeters` em componentes conexas
(o agrupamento é transitivo). A posição do grupo é a média aritmética de latitude e longitude dos nós;
IDs numéricos dos grupos seguem a ordem de primeira aparição dos sinais na coleção de entrada.
Ao percorrer uma aresta, primeiro esqueça o grupo atualmente lembrado se o nó de destino estiver a mais de
`signalForgetMeters` do centróide; então cobre `signalSeconds` se o nó de destino tem grupo diferente do
lembrado e atualize o grupo lembrado. Assim, nós de um mesmo grupo não cobram várias esperas enquanto a
busca ainda os considera a mesma interseção. O estado inicial já contém o grupo do nó de partida, se ele
for sinalizado; o ponto de partida não cobra espera. Uma cobrança só ocorre ao entrar em outro nó.

O custo real de transição é `travel + conversão + espera de semáforo`. Há também proteções herdadas do A*
do app que alteram a prioridade da busca, mas não o tempo reportado:

| Proteção de busca | Condição | Penalidade adicionada ao `g` | Entra na duração exibida? |
|---|---|---|---|
| curva protegida | ângulo absoluto acima de `protectionTurnAngleDegrees`, aresta de saída não é rotatória | `protectionTurnMeters / velocidadeDeOutrasVias` | não |
| via marcada sem veículo a motor | `noMotorVehicle=true` | `protectionNoMotorVehicleMeters / velocidadeDeOutrasVias` | não |

Os valores padrão das duas proteções são `protectionTurnAngleDegrees=110°`, `protectionTurnMeters=1500 m`
e `protectionNoMotorVehicleMeters=1500 m`. A primeira usa o ângulo absoluto calculado pelo A* do app e
só é suprimida quando a aresta de saída é rotatória; isto é diferente da regra de custo-base de conversão,
que considera rotatória na entrada ou na saída.

Cada aplicação incrementa a contagem de proteções. A aresta `noMotorVehicle` continua elegível e é
penalizada; isto não é uma verificação de permissão legal para dirigir. Restrições de conversão OSM são
outra coisa: uma conversão proibida é descartada e restrições via uma via são acompanhadas até concluir ou
serem invalidadas.

### 8.3 Busca, estados e resultados do motor

O estado de busca precisa conservar `node`, `fromNode`, último grupo de semáforo, informação de entrada em
rotatória e restrição OSM via uma via em andamento. A chave de dominância usada pela implementação é
`node | fromNode | signalCluster | pendingRestriction`; o campo `inboundRoundabout` existe no estado e é
definido pela aresta de entrada, mas não faz parte da chave. Para reproduzir a implementação atual, preserve
essa chave e esse detalhe. Não reduza o estado a apenas nó: o custo da próxima conversão e a validade do
próximo movimento dependem do caminho de chegada.

Para cada origem, inicialize o custo acumulado `g` (zero no caso de busca par). A implementação serializa
a chave concatenando valores como strings JavaScript, separados por `|`, e usando string vazia para
`null`, sem prefixo de tipo nos IDs dos nós. Ao expandir estado:

1. Percorra arestas de saída na ordem armazenada no grafo.
2. Descarte movimentos que violem `isTurnAllowed` ou a progressão de restrição via uma via.
3. Calcule os segundos de viagem, a conversão, a cobrança de semáforo e as proteções da seção 8.2.
4. Atualize o estado e relaxe com `novoG = g + segundosReais + penalidadeDeBusca`. Para a mesma chave,
   retenha somente o menor `g`.
5. Insira na fila por `f = g + h`. Para um destino, `h = Haversine(posição atual, destino) / maior
   velocidade configurada em m/s`; sem coordenada, use zero. Em busca sem destino único, `h = 0` e o
   algoritmo é Dijkstra.

As regras de nó são aplicadas quando há arestas de entrada e saída com `wayId`: com `fromWay` igual à via
de entrada, `no_*` proíbe a via de saída indicada e `only_*` proíbe qualquer via de saída diferente da
indicada. Sem via identificada, na partida da busca, ou em grafo pedestre, essa checagem permite a
transição. Para uma restrição via uma via, mantenha `pending = "fromWay:viaWay"` ao entrar na via
intermediária; enquanto a próxima aresta continuar nela, preserve o estado. Ao sair, rejeite a via-alvo
proibida (`no_*`) ou qualquer saída diferente da única permitida (`only_*`), depois procure se a nova
transição inicia outra restrição via uma via. A rotina da referência identifica a via pelo primeiro edge
que liga o par de nós. O leitor OSM aceita relações com exatamente uma via `from`, uma via `to` e um
único `via` de nó ou via; usa `restriction:motorcar` antes de `restriction`, ignora valores sem prefixo
`no_`/`only_` e ignora exceção `except=motorcar`, restrições condicionais e relações com várias vias `via`.
Esses limites de ingestão fazem parte do input efetivo do motor.

A heurística é admissível quando `weight` representa distância física e nenhuma aresta é mais curta que a
distância geodésica entre seus extremos: assim ela não supera o tempo de deslocamento em linha reta à maior
velocidade configurada, e todas as outras parcelas são não negativas. As penalidades de proteção também
fazem parte de `g`, embora não de `durationSeconds`; portanto, uma rota escolhida pode não ser o mínimo
absoluto dos segundos exibidos se o desvio evitar uma proteção grande. Em grafo inconsistente com as
coordenadas, ou com pesos menores que a geodésica, a implementação continua usando essa heurística e a
garantia de otimalidade deixa de valer. Se vários caminhos tiverem o mesmo custo, a ordem da fila, a ordem
das arestas e a iteração das estruturas afetam qual caminho empatado sai primeiro.
O heap de referência é binário mínimo: sobe enquanto o comparador for estritamente menor; ao descer,
prefere filho esquerdo em empate; a prioridade compara apenas `f`, sem segundo critério. Estados já
retirados são marcados como assentados e ignorados se reaparecerem; relaxamento exige `novoG < gAnterior`.

Ao reconstruir o caminho, some `weight` para `distanceMeters` e somente segundos reais para
`durationSeconds`. O detalhamento contém viagem, reta, direita, esquerda, retorno, semáforos e proteções;
os eventos de conversões diferentes de reta e de semáforo seguem a ordem do caminho. Um evento de conversão
fica no início do passo (antes de percorrer a aresta); um de semáforo fica no nó de destino, após o
deslocamento. A soma das parcelas de viagem, conversão e semáforo deve corresponder a `durationSeconds`;
`breakdown.protections.seconds` é informativo do critério de busca e fica fora dessa soma.

Uma busca par retorna caminho nulo, distância e duração infinitas, breakdown vazio e nenhum evento quando
um endpoint não é reconhecido ou não há conexão. Busca um-para-muitos executa Dijkstra até todos os
destinos pedidos terem sido removidos da fila. `timeAwareSequence` resolve uma sequência conservando
chegadas alternativas por estado em cada parada: cada camada guarda custo acumulado e predecessor; o
estado de chegada é deduplicado por nó anterior, restrição pendente e grupo de semáforo. Não descarte uma
chegada mais cara se ela puder tornar mais barato o trecho seguinte. A busca da próxima parada parte de
todas as chegadas preservadas e, no fim, a programação dinâmica retrocede da chegada de menor custo. Ela
retorna uma perna por par de paradas; pernas sem caminho são marcadas como `NO_PATH`, a cadeia reinicia
sem direção anterior depois da falha, e pontos repetidos consecutivos produzem trecho de custo zero. O
provedor `local-road-time` expõe essas buscas, map matching e preparação;
fallback estimado só é usado se explicitamente habilitado, e não constitui caminho comprovado pela malha.

O provedor tem ID `local-road-time`, usa sinais vazios e `fallbackOnUnreachable=false` por padrão, e
calcula um `profileId` com hash dos custos completos, velocidades/penalidades legíveis, quantidade de
sinais e flag de fallback. `findRoute` para coordenadas exatamente iguais retorna trecho de custo zero.
Para outros pares, associa extremos ao grafo por map matching e chama o A* por tempo; sem conexão ou
match, devolve trecho indisponível com distância/duração infinitas quando fallback está desligado.

Ao preparar pontos, o provedor deduplica coordenadas por latitude/longitude arredondadas a sete casas,
associa cada ponto à malha com map matching progressivo em uma cópia do grafo e executa uma busca
um-para-muitos por origem. O cache preparado responde a `findRoute` para esses pares. Se não houver malha,
o fallback opcional estima distância como `max(10, round(Haversine × 1,35))` metros e duração como
`max(2, round(distância / otherRoadSpeedMps))` segundos. Com `fallbackOnUnreachable=true`, a mesma
estimativa também substitui falha de map matching ou de conectividade mesmo quando há grafo; sem fallback,
esses pares têm custo infinito. A receita exige que o grafo exista, mas não desliga por conta própria o
fallback configurado no provedor: para exigir prova na malha, mantenha a flag falsa e verifique a evidência
dos trechos.

O contexto de busca (cruzamentos e clusters de sinais) é calculado uma vez no provedor; vizinhanças do
grafo são construídas em O(V+E), o agrupamento atual compara pares de semáforos em O(S²), e cada busca
usa heap binário com custo logarítmico por inserção/remoção sobre estados expandidos. A preparação faz
uma busca um-para-muitos por origem (N buscas para N pontos únicos), enquanto map matching percorre as
arestas para cada ponto; a matriz preparada ocupa até O(N²) pares alcançáveis.

### 8.4 Formação de âncoras e paradas

Valores padrão da receita (em metros, segundos, contagens ou rodadas conforme o nome):

| Parâmetro | Padrão | Regra |
|---|---:|---|
| `maxWalkFromStopMeters` | 60 m | limite da caminhada pela rede da âncora até a frente; não inclui o trecho final ao pino |
| `sampleStepMeters` | 5 m | passo de amostragem de aresta, interpolado linearmente em latitude/longitude |
| `junctionClearanceMeters` | 8 m | descarte de candidato próximo de cruzamento |
| `maxCrossStreetJunctions` | 1 | cruzamentos permitidos ao caminhar da âncora em outra rua |
| `maxSameStreetCrossingWalkMeters` | 40 m | distância máxima que permite cruzamento na mesma rua |
| `maxSameStreetJunctions` | 1 | cruzamentos permitidos na mesma rua dentro desse limite curto |
| `maxMedianCrossingMeters` | 30 m | alcance para conectar pistas paralelas na rede de caminhada |
| `maxWalkOptionsPerDelivery` | 3 | máximo de âncoras não padrão por endereço |
| `maxMoveEvaluations` | 200.000 | limite interno de avaliações de soluções candidatas |
| `perturbationRounds` | 60 | limite de rodadas de perturbação |

Cada entrada pode sobrescrever parâmetros. Por compatibilidade, `searchRadiusMeters` vale para o limite
de caminhada somente quando `maxWalkFromStopMeters` não foi informado. Coordenadas são normalizadas para
chaves arredondando latitude/longitude a 7 casas decimais. `EPSILON = 10⁻⁶` é usado em comparações tanto
de custo em segundos quanto de alguns limites em metros; ao portar, preserve esse comportamento numérico.

Para a rede de candidatas da receita, conecte primeiro pistas divididas dentro de
`maxMedianCrossingMeters`, depois transforme as arestas em ligações sem sentido (somando `weight` e
removendo duplicatas por par não ordenado). A conexão sintética entre pistas exige mesmo `wayName`, arestas
de pelo menos 1 m, nenhum nó compartilhado, classe fora de `motorway`, `motorway_link`, `trunk` e
`trunk_link`, e segmentos paralelos/antiparalelos (`abs(produto escalar dos vetores unitários) >= 0,6`).
Crie ligações bidirecionais de travessia para pares de extremidades a até 30 m e para projeções das
extremidades de cada segmento sobre o outro quando a projeção fica a até 30 m. Projeções nos 5% finais
conectam à extremidade; projeções interiores subdividem a aresta, juntando projeções a menos de 2 m num
nó sintético. Peso da ligação é distância Haversine. O provedor pedestre local, separadamente, primeiro
adiciona a aresta reversa ausente de cada via e então aplica a mesma conexão de pistas. Ambos os grafos
são derivados da malha viária e não afirmam que exista calçada mapeada.

O comprimento geométrico de cada aresta de candidata é Haversine entre as coordenadas dos extremos;
distância de caminhada no grafo usa o `weight` da aresta. Os dois valores podem divergir em um grafo
construído artificialmente. Nós de cruzamento para a folga R6 são calculados no grafo original, com mais
de dois vizinhos distintos.
Indexe-os em células de 0,0005°; para obter o cruzamento mais próximo, consulte a célula do ponto e as
oito adjacentes e use distância Haversine.

Para cada entrega, encontre a aresta mais próxima da frente. Inicialize os extremos da aresta com custo
Haversine de acesso e execute Dijkstra na rede de pedestres, mantendo distância e número de nós de
cruzamento visitados; o código mantém uma lista aberta e ordena-a a cada retirada, não usa o heap do A*;
limite a busca a `2 × maxWalkFromStopMeters`. Empates são resolvidos por menor
distância, depois menos cruzamentos, depois chave tipada do nó. Para uma âncora na mesma aresta da frente,
use somente a caminhada direta Haversine e zero cruzamentos. Em outra aresta, escolha o melhor acesso via
os dois extremos da aresta da âncora mais a distância já calculada até a frente. Se os nomes das ruas forem
iguais e a distância direta couber em `maxMedianCrossingMeters`, acrescente essa linha direta como
candidata sem cruzamentos; essa checagem de alcance exige que ambos os nomes não estejam vazios. A
comparação `sameStreet` das regras de cruzamento usa igualdade simples dos nomes, inclusive quando ambos
estão vazios. Comparações de relaxamento de caminhada tratam distâncias a até `EPSILON` como empate e
retêm o caminho com menos cruzamentos; se ainda empatar, vale a chave tipada e a ordem de inserção.

Uma via candidata é dirigível quando não tem `noMotorVehicle` e sua classe é uma destas: `motorway`,
`motorway_link`, `trunk`, `trunk_link`, `primary`, `primary_link`, `secondary`, `secondary_link`,
`tertiary`, `tertiary_link`, `residential`, `unclassified`, `living_street` ou `service`. Classe ausente
é aceita, salvo `noMotorVehicle`. Amostre cada aresta com `steps = max(1, floor(comprimento/5))`, índices
`i=0..steps`, parâmetro `t=min(1, i×5/max(comprimento, EPSILON))` e interpolação linear em latitude e
longitude. Descarte amostras a menos de 8 m do cruzamento mais próximo, fora do limite de caminhada, ou
que excedam as regras de cruzamentos. Mantenha o melhor ponto por aresta, ordene por distância de
caminhada e chave tipada da coordenada e retenha as três melhores.

A âncora padrão (`roadProjection.position`) é incluída quando está a pelo menos 8 m de um cruzamento.
Caso contrário, amostras próximas podem substituí-la; se nenhuma candidata passar, a âncora padrão é
mantida e o diagnóstico indica a condição. Para um grupo, recalcule a validade e exija que uma mesma
âncora seja válida para todos os membros. Descarte âncoras que não possam ser alcançadas pela rede do
veículo conforme os endpoints do cenário. Sem âncora alcançável para uma entrega, a receita falha com a
lista de endereços não atendidos, em vez de escondê-los.

Ordene entregas por `importedSequence` e depois ID. O início do cenário pode ser livre ou externo; o fim
pode ser livre, externo ou `returnToOrigin`. Endpoint externo usa a projeção viária quando disponível;
`returnToOrigin` repete o ponto inicial no fim. O provedor rodoviário prepara todas as âncoras
e endpoints e a rede de caminhada prepara âncoras e frentes. Configurações de início/fim e retorno fazem
parte da entrada, pois alteram a viabilidade e o custo do laço.

### 8.5 Custo da receita, construção e busca local

Uma parada consiste em âncora e conjunto ordenado de entregas. Para um conjunto de membros, a caminhada
da parada é o melhor circuito âncora → frentes → âncora na rede pedestre; membros são ordenados pela menor
distância total, testando todas as permutações até quatro membros. Acima de quatro, só se testa a ordem
lexicográfica dos IDs. O resultado é armazenado em cache por âncora e IDs ordenados.

O custo interno usado para comparar soluções é:

```text
objectiveSeconds = (número de paradas × stopOverheadSeconds)
                 + soma dos tempos findRoute entre endpoints e âncoras consecutivas
                 + soma do tempo dos circuitos pedestres das paradas
```

Trecho inicial e final entram quando existem. O overhead recebido nas premissas é 30 segundos por parada
por padrão; a velocidade a pé padrão é 1,0 m/s. Ambas são entradas ajustáveis, não constantes da receita.
As premissas operacionais padrão também definem `serviceTimeModel=app_profile`, `baseDeliverySeconds=120`,
`additionalPackageSeconds=30` e `accessPolicy=round_trip`. Serviço é calculado na avaliação comum final;
o custo interno desta receita continua sem serviço, qualquer que seja o modelo escolhido.
O registro armazena `PRESET_MODELED_TIME` com peso 1 para condução, caminhada, serviço, overhead e espera,
mas o avaliador de fórmula não é chamado pela busca interna. O custo acima soma diretamente a matriz
`findRoute`, caminhada e overhead. Serviço e `waitSeconds` externo não são adicionados nessa busca (as
esperas de semáforo modeladas pelo motor já vêm dentro de `findRoute`).

A receita usa o contrato `findWalkingCircuit(anchor, pontosNaOrdem)` do provedor recebido. Só aceita circuito
conectado; transforma a distância devolvida em segundos por `distanceMeters / walkingSpeedMps`, ignorando
`durationSeconds` do provedor. No provedor local, cada perna do circuito é roteada na variante pedestre do
grafo, que adiciona as arestas reversas ausentes e ignora restrições veiculares; o A* pedestre minimiza
distância. A distância de cada perna inclui acessos Haversine até o caminho e é arredondada ao metro mais
próximo; a duração devolvida também arredonda por perna, mas não é usada na busca da receita. Circuito
vazio tem distância zero; qualquer perna desconectada torna o circuito desconectado, logo inviável para a
receita. Provedor Valhalla ou outro pode produzir distância diferente, então provedor, perfil e rede
pedestre são parte do caso a reproduzir. A malha derivada não certifica calçada ou permissão de travessia.

Construa dois pontos iniciais, cada um com todas as entregas como paradas unitárias: um usa a âncora padrão
quando válida, senão a melhor caminhada; o outro escolhe a melhor âncora a pé, preferindo a primeira não
padrão existente. Em ambos, faça inserção gulosa de menor custo: para cada entrega ainda pendente, teste
cada posição de inserção em cada posição da sequência e aplique a primeira combinação com menor custo
estrito. A ordem de iteração define o desempate.

Cada busca local percorre, nesta ordem, as vizinhanças abaixo; testa os candidatos e aplica a melhor
melhora estrita maior que `EPSILON`, sem reiniciar a varredura após cada alteração:

1. para cada parada, trocar para cada âncora válida ao grupo inteiro e reinserir em qualquer índice;
2. mover cada membro para outra parada com âncora válida para o grupo novo; ao aplicar uma melhora, sair
   do laço interno daquele membro;
3. separar cada membro em parada unitária com âncora válida e qualquer índice; também sair do laço interno
   após aplicar uma melhora;
4. realocar blocos consecutivos de dois e depois três grupos (Or-opt), em qualquer índice diferente;
5. inverter todos os segmentos contíguos, respeitando custos dirigidos (2-opt).

Repita varreduras enquanto houver melhora. Execute a busca a partir dos dois inícios e retenha o menor
custo estrito. Depois, até 60 vezes, perturbe a melhor rota atual com duas operações aleatórias: trocar
âncora/posição, fundir membro em outro grupo elegível, separar membro ou reposicionar singleton; execute
busca local e retenha só uma melhora estrita. A receita é uma heurística, não garante ótimo global.

Para cada uma das duas operações da perturbação, escolha `i=floor(random×númeroDeParadas)` e
`kind=floor(random×3)`. `kind=0`: escolha uniformemente uma âncora válida para todos os membros da parada,
remova-a e reinsira a parada em posição uniforme entre todas as posições possíveis. `kind=1`, quando há
mais de uma parada: escolha um membro da parada, liste outras paradas que aceitam o grupo resultante,
escolha uniformemente uma delas e uma âncora válida, mova o membro sem alterar a ordem do grupo de destino;
se a origem ficar vazia, remova-a. Sem alvo elegível, não altere a solução nesta operação. Nos demais casos,
se a parada escolhida tiver grupo, escolha um membro e separe-o numa parada unitária com âncora válida e
posição uniforme; se já for singleton, remova e reinsira a mesma parada em posição uniforme. A operação
`kind=1` numa rota unitária cai na mesma regra de separar/reposicionar.

A semente efetiva é `(seed ?? 1) >>> 0 || 1`. Cada chamada pseudoaleatória incrementa estado por
`0x6d2b79f5` em aritmética uint32. A transformação completa é:

```text
state = (state + 0x6d2b79f5) mod 2^32
t = state
t = imul(t xor (t >>> 15), t or 1) mod 2^32
t = t xor ((t + imul(t xor (t >>> 7), t or 61)) mod 2^32)
random = uint32(t xor (t >>> 14)) / 2^32
```

`>>>` é deslocamento lógico à direita; `imul` multiplica os 32 bits baixos com semântica int32 do
JavaScript. Para obter sequência exatamente igual entre linguagens, replique essas operações e o overflow
uint32; use também a mesma ordem das entregas, grupos, vizinhanças e empates. Valores empatados não devem
ser comparados por arredondamento: aceite somente quando `candidate < current - 1e-6`.

O limite de 200.000 conta avaliações de soluções candidatas, não a avaliação base usada para iniciar uma
busca. Ao atingi-lo, a receita termina normalmente com a melhor solução encontrada e diagnóstico de
limite. O runner controla orçamento externo de tempo/operações por `onOperation`; quando essa chamada
lança `BudgetExhaustedError`, a receita devolve a melhor solução parcial e marca `budgetExhausted=true`.
Outro erro ou cancelamento é propagado, não convertido automaticamente em solução parcial. Preserve essa
distinção nos estados da tentativa.

O resultado materializa uma parada por grupo com ID `op_` seguido pelos IDs das entregas em ordem de
caminhada separados por `_`; `deliveryIds` usa a mesma ordem. `packageCount` soma, por membro,
`max(1, número de pacotes)`, `kind` é `grouped` para mais de um membro e `singleton` caso contrário, e
`importedSequence` é o menor valor entre os membros. A sequência devolvida contém os IDs dessas paradas
na ordem otimizada. Diagnósticos incluem candidatas, descartes, avaliações, melhorias, rodadas e posição
das âncoras.

### 8.6 Como os componentes se combinam no runner

O registro `operator-route-anchors-v1` declara `formsOwnStops=true`, modo de agrupamento nativo e fórmula
própria `PRESET_MODELED_TIME`. Por isso o runner não cria antes as paradas nem a matriz comum da receita;
entrega a malha, o provedor de veículo, o provedor de caminhada, premissas, endpoints, seed e orçamento.
Sem grafo OSM a receita é incompatível.

Durante a otimização, a receita avalia deslocamentos de veículo através da matriz dirigida e
`findRoute` por par. Após escolher a solução, o runner reconstrói paradas preservando âncoras unitárias,
prepara os circuitos pedestres e faz a avaliação física comum. Se o provedor retorna uma sequência
completa, essa avaliação usa `findSequence`; para o A* por tempo isso pode preservar contexto de chegada,
semáforos e restrições entre trechos. Se não houver sequência compatível, usa avaliação por pares. Logo,
`objectiveSeconds` é evidência do objetivo que guiou a receita, enquanto `metrics`, score e ranking são
calculados da solução física reconstruída. Eles podem diferir sem indicar erro: a busca e a avaliação
respondem a perguntas distintas sobre custo de trechos.

O runner pontua todos os resultados sob a fórmula escolhida no card, independentemente da fórmula própria
da receita. O preset padrão do laboratório é `PRESET_MODELED_TIME`, mas o usuário pode escolher outra
fórmula de comparação. Para reproduzir o comportamento e comparar a mesma decisão, registre tanto o
objetivo do snapshot da receita quanto a fórmula da rodada e não infira um pelo outro.

### 8.7 Exemplo mínimo de interação

Fixture do motor reproduzível (`timeAwareAStar.test.ts`): crie as coordenadas em metros
`1=(0,0)`, `2=(75,0)`, `3=(150,0)`, `4=(225,0)`, `9=(300,0)`, `5=(0,50)`, `6=(300,50)` em torno de
latitude -22,984°; crie duas vias `residential`, bidirecionais, com sequências `[1,2,3,4,9]` e
`[1,5,6,9]`; sinais nos nós `{2,3,4}`. A rota direta tem nominalmente 300 m e três grupos de sinais
separados por mais de 30 m; o desvio tem nominalmente 400 m e não tem sinal. Com 25 km/h e 15 s por
semáforo, as parcelas nominais de viagem + espera são 88,2 s e 57,6 s, sem conversões. O oráculo é:
A* por distância `[1,2,3,4,9]`; A* por tempo `[1,5,6,9]`. Remover os sinais deve fazer o A* por tempo
voltar ao mesmo caminho do A* por distância.

Na receita, os oráculos dos fixtures de Ipanema são: A → `a3+a6`, `a4+a5`, `a1`, `a2`; E → `e3`, `e4`,
`e2`, `e5+e6`, `e1`. No E, a âncora de `e4` fica na Barão da Torre e a âncora de `e5+e6` na Redentor;
ambas ficam a pelo menos 8 m dos cruzamentos. Esses testes cobrem âncoras, mão das ruas, agrupamento e
ordem sem depender do snapshot OSM histórico. Na receita, a economia final continua incluindo caminhada,
tempo de veículo e overhead por parada.

### 8.8 Critérios para uma reimplementação equivalente

Considere a reimplementação compatível se, com a mesma malha, restrições, endpoints, sinais, parâmetros,
premissas de caminhada, fórmula, seed e orçamento, ela reproduzir:

- o mesmo conjunto de movimentos de veículo permitidos e proibidos, incluindo restrições via uma via;
- as mesmas parcelas de viagem, conversão, semáforo, proteção, caminhada e overhead com as mesmas unidades;
- a mesma regra de alcance, contagem de cruzamentos, agrupamento de pistas e validação de âncora para todo
  o grupo;
- as mesmas regras de início/fim, retorno à origem, caminho ausente, perna desconectada e solução parcial;
- os mesmos pontos de parada e agrupamentos quando o custo é estritamente diferente.

Para igualdade exata de caminho ou da solução em empates, reproduza também precisão de ponto flutuante,
Haversine, ordem de adjacência/mapas, política da fila de prioridade, interpolação de coordenadas, semente
uint32 e ordem de avaliação. O contrato não promete igualdade exata entre linguagens quando soluções
empatam ou quase empatam; nesses casos compare custo, viabilidade e tolerância numérica. Recomenda-se
portar primeiro os fixtures e resultados de 8.9 e exigir igualdade exata nos casos sem empate.

Checklist de portabilidade:

1. Modelar grafo dirigido, coordenadas e restrições sem remover tags usadas pelo motor.
2. Implementar e validar isoladamente distância Haversine, ângulo assinado, sigmoides e agrupamento de
   semáforos.
3. Comparar busca A* com Dijkstra de heurística zero nos mesmos fixtures e nas mesmas transições.
4. Comparar par, um-para-muitos e sequência, incluindo preservação de chegadas alternativas.
5. Implementar a rede e os filtros pedestres antes de agrupar ou ordenar entregas.
6. Fixar seed, ordem dos IDs e orçamento; comparar cada início, melhoria, âncora e diagnóstico.
7. Comparar custo interno `objectiveSeconds` separadamente do score final do runner.

### 8.9 Rastreabilidade do comportamento

| Responsabilidade | Origem principal | Referência de teste |
|---|---|---|
| velocidade, turnos, semáforos, estados, A*, Dijkstra e sequência | `providers/timeAwareAStar.ts` | `providers/timeAwareAStar.test.ts` |
| velocidades e intervalos configuráveis | `providers/timeCostSettings.ts` | `providers/timeCostSettings.test.ts` |
| map matching, cache e fallback do provedor | `providers/timeAwareRoadProvider.ts` | `providers/timeAwareRoadProvider.test.ts` |
| receita, âncoras, busca, seed, budget e saída | `algorithms/operatorRouteAnchors.ts` | `algorithms/operatorRouteAnchors.test.ts` |
| grafo, restrições OSM, projeção, distância geodésica e malha pedestre | `src/utils/routing/graph.ts`, `match.ts`, `geo.ts`, `pedestrian.ts` | `src/__tests__/utils/routing/` |
| capacidades e fórmula da receita | `core/registry.ts` | `core/registry.test.ts` |
| recomposição por sequência e avaliação física | `core/runner.ts`, `core/stopAdapter.ts`, `core/evaluateGrouped.ts` | `core/runner.test.ts`, `core/stopAdapter.test.ts`, `core/evaluateGrouped.test.ts` |
| preset de comparação | `formulas/presets.ts`, `formulas/evaluate.ts` | `formulas/formulas.test.ts` |

Essa tabela aponta os arquivos de comportamento, não substitui os contratos. Se o código mudar, atualize
esta especificação e seus fixtures a partir da implementação atual; não use este texto para alterar o
código sem conferir as fontes.
