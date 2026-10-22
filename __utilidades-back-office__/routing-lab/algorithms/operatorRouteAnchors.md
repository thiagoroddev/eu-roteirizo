# Receita "Âncoras na Rota do Operador" (`operator-route-anchors-v1`)

> Receita do laboratório de roteirização entregue na TASK-BG-082 (15/10/2026). Código em
> `operatorRouteAnchors.ts`, testes em `operatorRouteAnchors.test.ts`, registro em `../core/registry.ts`.
> Este documento explica de onde ela veio, o que decide, como o algoritmo funciona e o que ela ainda não
> resolve. O código é a fonte da verdade; aqui ficam o porquê e as escolhas.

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
| R2 | Endereço numa transversal é atendido a pé **só até o próximo cruzamento** dela; depois disso, entra de veículo | filtro de candidatas: a caminhada atravessa no máximo 1 cruzamento quando a âncora está em outra rua, nenhum na mesma rua |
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
- Usa a própria fórmula de busca, **Tempo Operacional Modelado** (todos os pesos 1). O ranking da rodada
  continua usando a fórmula escolhida no card.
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
receita vai consultar. Sem isso, as âncoras novas não teriam rota pré-calculada.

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
6. **Validação do operador** no laboratório, teste E: mesmas paradas e mesma ordem, 937 m, 0,8% abaixo do
   roteiro dele.

### Resultados (A\* por tempo, malha OSM real)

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
- **Pernas independentes:** o tempo do veículo soma pernas calculadas separadamente; uma conversão logo na
  saída de uma parada não carrega a direção de chegada (limitação do A\* por tempo, registrada na BG-081).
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
