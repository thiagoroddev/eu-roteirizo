# TASK-BG-082 · Laboratório: receita própria com as regras do operador (âncora na rua que a rota já percorre, nunca dentro do cruzamento, a pé só até o próximo cruzamento da transversal, ordem livre e decisão pelo tempo total no A* por tempo), sem depender do worktree do Codex, validada nos testes A e E de __utilidades-back-office__/romaneios/testes/analise-raciocinio-A-E.md

<!-- mentor:plano:inicio -->
## Plano técnico (Portão 1)

### Problema

O operador monta o roteiro de moto com regras que nenhuma receita da `main` reproduz. Elas foram
deduzidas dos vídeos dos testes A e E e confirmadas por ele, e estão registradas em
`__utilidades-back-office__/romaneios/testes/analise-raciocinio-A-E.md` (seções 4 e 5):

| # | Regra |
|:-:|---|
| R1 | A ordem segue o laço que a mão das ruas impõe (ordem livre, não a do vizinho mais próximo). |
| R2 | Endereço numa transversal é atendido a pé a partir da rua do laço **só até o próximo cruzamento daquela transversal**. Depois disso, a moto entra. |
| R3 | A âncora fica na rua que a rota já percorre, não necessariamente na via em frente ao pino. |
| R4 | Agrupa quando andar custa menos que parar de novo. |
| R6 | Nunca parar dentro do cruzamento; antes ou depois, o que der menos caminhada. |
| R7 | A decisão é sempre pelo tempo total calculado (veículo com trânsito + caminhada + 30 s por parada), comparando a hipótese a pé com a de moto, mesmo com várias rodadas. |

O laboratório, rodado com o motor A\* por tempo, já concorda com o operador no objetivo: o roteiro
humano do E tem o menor tempo (seção 7.4 da análise). O que falta é **busca e geração de
candidatas**:

- na `main`, as receitas agrupadas só ordenam paradas já formadas por uma etapa comum
  (`core/runner.ts`, `stopAdapter`); nenhuma escolhe âncoras nem grupos;
- as receitas do worktree do Codex (TASK-BG-081) erraram nos testes: ordem base fixa (E: 5+6 na
  Garcia d'Ávila, desvio de 836 m), âncora no nó do cruzamento (A e E), e a Busca Conjunta, sem
  limite de caminhada, devolveu uma parada única com 723 m a pé.

O pedido é uma receita própria, construída só com o código da `main`.

### Problema canônico

**Covering Tour Problem** com escolha de ponto de parada e sub-rotas a pé
(*park-and-loop routing*), sobre malha dirigida com custo de conversão. Equivale a um
**Generalized TSP** (uma âncora por grupo) combinado com particionamento dos endereços em grupos.

### Desenho da receita `operator-route-anchors-v1` ("Âncoras na Rota do Operador")

Módulo novo e puro: `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.ts`.

**1. Candidatas de âncora por endereço** (implementa R2, R3 e R6)

- **Moto:** a âncora padrão do endereço (`delivery.roadProjection`, já atribuída por
  `assignVehicleAnchors`). Sempre presente: é a hipótese "entrar de moto" da R7.
- **A pé:** pontos amostrados a cada `sampleStepMeters` (padrão 5 m) sobre arestas dirigíveis a até
  `searchRadiusMeters` (padrão 60 m) do pino, filtrados por:
  - **R6, fora do cruzamento:** descarta pontos a menos de `junctionClearanceMeters` (padrão 8 m,
    calibrável) de um nó de cruzamento. Os nós de cruzamento vêm de `findJunctions`
    (`providers/timeAwareAStar.ts`), a mesma regra que o motor por tempo usa para cobrar
    conversão. Sobram os pontos antes e depois do cruzamento.
  - **R2, até o próximo cruzamento:** a caminhada da âncora até a frente do endereço, pela malha de
    ruas sem sentido (pedestre não respeita mão), pode atravessar **no máximo 1 cruzamento** quando
    a âncora está em outra rua (a esquina) e **nenhum** quando está na mesma rua. Calculado por um
    Dijkstra pequeno e próprio, sobre o grafo não dirigido, contando cruzamentos no caminho.
  - Fica com no máximo `maxWalkOptionsPerDelivery` (padrão 3) pontos: os de menor caminhada,
    preferindo um de cada lado do cruzamento.

**2. Matriz de tempo** entre todas as candidatas e a partida, pelo `roadProvider` da rodada
(motor por tempo quando selecionado), com `buildDirectedDistanceMatrixAsync` (`providers/matrix.ts`).
O tamanho fica limitado por `(1 + maxWalkOptionsPerDelivery) × entregas + 1` pontos, para o motor
por tempo continuar viável.

**3. Objetivo interno** (R7): tempo do veículo pela matriz + caminhada (circuito âncora → frentes →
âncora pelo `walkingProvider`, dividido por `walkingSpeedMps`) + `stopOverheadSeconds` por parada. O
atendimento não entra, porque é igual em qualquer solução. Circuitos a pé ficam em cache por
(âncora, membros).

**4. Busca** (R1, R4, R7), determinística e limitada pelo orçamento:

1. Solução inicial: cada endereço sozinho na âncora padrão, ordenado por inserção mais econômica
   na matriz.
2. Busca local com aceitação só de **melhora estrita** (empate mantém), na ordem fixa dos
   movimentos, até não haver melhora ou o orçamento acabar:
   - trocar a âncora de uma parada por outra candidata comum a todos os membros;
   - mover um endereço para outra parada, se alguma candidata comum cobrir todos (R2 vale para
     cada membro);
   - separar um endereço da sua parada;
   - reposicionar uma parada na sequência (relocate) e inverter trechos (2-opt dirigido).
3. Devolve as paradas (`LabStop[]` com âncora e membros na ordem do circuito) e a sequência.

**5. Diagnósticos:** para cada parada, se a âncora é a padrão ou foi movida, a distância até o
cruzamento mais próximo e quantos cruzamentos a caminhada atravessa. Limite de orçamento atingido
fica explícito.

### Extensão mínima do executor (contrato receita ↔ runner)

Sem isso a receita não pode existir na `main`:

- `core/recipe.ts`: `RecipeExecutionContext` ganha `routing?` (grafo, `roadProvider`,
  `walkingProvider`, premissas). `RecipeExecutionResult` ganha `stops?`: paradas formadas pela
  própria receita.
- `core/runner.ts`: `LabRunRequest` ganha `roadGraph?`. O runner entrega `routing` às receitas e,
  quando o resultado traz `stops`, avalia **essas** paradas (novo `prepareStopSequenceAdapter` +
  `prepareWalkingCircuits` + `reconstructGroupedSolution`, os mesmos já usados) e grava
  `attempt.stops` com elas. Receitas antigas não mudam.
- `browser/lab.worker.ts` e `node/run.ts`: repassam a malha que já têm (`roadGraph`).
- `core/registry.ts`: registra a receita como `groupingMode: "native"`, com fórmula objetivo
  "Tempo Operacional Modelado" (`preset-modeled-time`, todos os pesos 1), que já existe.

### Arquivo por arquivo

| Arquivo | Muda |
|---|---|
| `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.ts` | **novo**: candidatas (R2, R6), matriz, objetivo, busca local |
| `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.test.ts` | **novo**: grafos sintéticos com a topologia de A e E |
| `__utilidades-back-office__/routing-lab/core/recipe.ts` | `routing?` no contexto, `stops?` no resultado |
| `__utilidades-back-office__/routing-lab/core/runner.ts` | `roadGraph?` no pedido; avalia paradas próprias da receita |
| `__utilidades-back-office__/routing-lab/core/runner.test.ts` | teste do caminho das paradas próprias |
| `__utilidades-back-office__/routing-lab/core/registry.ts` | registro da receita |
| `__utilidades-back-office__/routing-lab/core/registry.test.ts` | teste do registro |
| `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` | repassa `roadGraph` ao runner |
| `__utilidades-back-office__/routing-lab/node/run.ts` | repassa `roadGraph` ao runner |

### Critérios de aceite

1. Nenhuma âncora a menos de `junctionClearanceMeters` de um cruzamento; com a folga zerada, o
   mesmo caso escolhe o nó do cruzamento (prova de que o filtro é o que decide).
2. Endereço na transversal **antes** do próximo cruzamento → âncora na rua do laço, a pé.
   **Depois** do próximo cruzamento → a moto entra (âncora padrão).
3. Agrupamento só com melhora estrita: caminhada extra menor que os 30 s de parada agrupa, maior
   separa, empate exato fica separado. (Revisão 1: a 1,0 m/s, um par a 15 m na mesma rua é empate.)
4. Ordem livre: na topologia do E, o par 5+6 é atendido da Redentor, na sua posição do laço, e não
   no fim com desvio.
5. Mesma entrada, mesma saída (determinismo); orçamento esgotado devolve a melhor solução até ali,
   marcada.
6. O runner avalia as paradas próprias da receita, e as receitas antigas continuam iguais.
7. A receita aparece registrada como nativa e roda no laboratório (UI e CLI).
8. **Validação no laboratório (manual):** nos testes A e E, com motor por tempo, 1,0 m/s e fórmula
   de pesos 1, a receita reproduz a partição e a ordem do operador, com âncoras fora do cruzamento
   e a até ~15 m das dele, e tempo ≤ o do roteiro humano + 1%.

### Alternativas consideradas

| Prática | Pegaria o caso? | Custo |
|---|---|---|
| **OR-Tools** (já no laboratório) com disjunções: uma âncora candidata por endereço (GTSP) | Parcialmente: escolhe âncora e ordem, mas não forma grupos; grupos exigiriam enumerar opções sobrepostas, que a disjunção não expressa exatamente. R2 e R6 continuariam sendo a geração de candidatas desta tarefa | Servidor Python, matriz completa, integração do resultado como paradas próprias |
| **LKH-3** (GTSP) | Ordem e âncora, sem grupos nem caminhada | Licença acadêmica, binário externo |
| **VROOM / jsprit** | Não: não modelam sub-rotas a pé | Dependência nova sem cobrir o caso |
| Esperar a **Busca Conjunta** do Codex e acrescentar R2/R6 nela | Sim, mas depende de trabalho sem commit de outra sessão; o operador recusou a dependência | Bloqueio até a integração dela |

**Escolha:** busca local própria, pequena e determinística, porque a parte que decide o caso (as
candidatas com R2 e R6) teria de ser construída em qualquer alternativa, e a busca sobre poucas
candidatas por endereço não justifica dependência externa. O OR-Tools pode virar a busca depois,
alimentado pelas mesmas candidatas, se a local ficar aquém.

### Discordância

- **O que eu faria diferente:** uma receita só, a Busca Conjunta com R2 e R6, em vez de duas
  concorrentes. O operador decidiu manter as duas independentes, e o laboratório existe para
  comparar receitas. Se uma vencer com folga em A e E, a outra pode ser aposentada.
- **O que me preocupa:** (1) conflito de merge com a TASK-BG-081 em `runner.ts`, `recipe.ts`,
  `registry.ts` e `lab.worker.ts`, que ela também altera; as mudanças daqui ficam aditivas e
  pequenas para facilitar. (2) Os 8 m de folga do cruzamento são estimativa; o operador não deu
  número. (3) Com o motor por tempo, a matriz cresce com as candidatas e pode ficar lenta em
  romaneios de 60+ entregas.
- **O que existe pronto que faz 80%:** nenhuma ferramenta modela a caminhada até o próximo
  cruzamento; OR-Tools cobre a ordenação.

### Riscos

- Conflito de merge com a TASK-BG-081 (mitigado com mudanças aditivas; quem integrar por último
  resolve).
- Folga de cruzamento mal calibrada: âncora longe demais ou perto demais. Fica parâmetro.
- Busca local presa em ótimo local em romaneios grandes; aceitável no laboratório, explícito no
  diagnóstico.
- Custo do motor por tempo com muitas candidatas; limitado por `maxWalkOptionsPerDelivery` e pelo
  orçamento.

### Proporcionalidade

Pediram uma receita própria a partir da análise, sem depender do worktree do Codex. Proponho um
módulo de algoritmo com testes, mais a menor extensão do contrato receita ↔ runner que permite a
uma receita formar as próprias paradas, e o registro dela. É do tamanho do pedido porque, sem a
extensão, nenhuma receita da `main` pode escolher âncoras; não há UI nova, fórmula nova nem
dependência nova.

### Validação

- Automatizada: testes com grafos sintéticos pequenos e determinísticos (sem rede), cada regra com
  caso positivo e caso negativo que falha se a regra for retirada.
- Gates: tipos, lint, testes e build.
- Manual no laboratório (algoritmo → validação obrigatória pela taxonomia): rodar A e E com motor
  por tempo e comparar com o roteiro do operador (critério 8).
### Revisão 1 do plano (15/10/2026, aprovada pelo operador)

**O que mudou:** a receita passa a ser compatível com o **modo individual** (agrupamento desligado).
Entram no escopo `core/capabilities.ts` (nova capacidade `formsOwnStops`) e
`core/capabilities.test.ts`, e um critério de aceite novo.

**Por quê:** na `main`, receita com `grouping: "native"` é incompatível com o modo individual. Para
rodá-la, o operador teria de ligar o agrupamento, o que dispara o agrupamento comum e a matriz de
paradas com o A\* por tempo (lento e inútil para esta receita) e impede a Inserção Mais Econômica de
rodar na mesma rodada como controle. O runner também passa a pular o agrupamento comum quando só
receitas que formam as próprias paradas são agrupadas.

**Custo:** mais um arquivo em comum com a TASK-BG-081 (`capabilities.ts`).
### Revisão 2 do plano (15/10/2026, achados do teste de fumaça com a malha OSM real)

Rodando a receita nos testes A e E com a malha real de Ipanema (motor por tempo, 1,0 m/s, fórmula de
pesos 1), apareceram dois defeitos que os grafos sintéticos não pegaram:

1. **O runner trocava a âncora das paradas de um endereço só.** `prepareStopSequenceAdapter` força a
   parada unitária para a projeção própria do endereço, regra antiga que impede herdar âncora de grupo
   humano. No E, a parada do endereço 4, que a receita pôs na Barão da Torre, era avaliada na Garcia
   d'Ávila, com uma volta de 902 m. Correção: opção `preserveSingletonAnchors`, usada só para paradas
   próprias da receita. Entram `core/stopAdapter.ts` e `core/stopAdapter.test.ts`; o teste do runner
   passa a ter uma parada unitária com âncora movida (discriminação conferida: sem a opção, ele falha).
2. **A busca local ficava presa no A.** Para sair do ótimo local inicial (o endereço 2 primeiro, com a
   volta inteira), era preciso mudar a âncora de duas paradas e a ordem ao mesmo tempo. A busca virou
   **busca local iterada**: dois inícios (melhor âncora própria e melhor a pé), movimento de blocos de
   2 e 3 paradas (Or-opt) e 60 rodadas de perturbação com a semente da rodada. Novo teste com a
   geometria do A (pino do 4 mais perto da Garcia d'Ávila), visto falhando antes da mudança.

Nenhuma dependência nova; o contrato do adaptador ganha uma opção, desligada por padrão.
<!-- mentor:plano:fim -->

## Decisoes tomadas

- **Receita nativa que forma as próprias paradas**, `operator-route-anchors-v1`, com a capacidade nova
  `formsOwnStops`: roda no modo individual ao lado da Inserção, e o runner não faz o agrupamento comum
  nem a matriz de paradas por causa dela (revisão 1).
- **Contrato aditivo receita ↔ runner:** `RecipeExecutionContext.routing` (malha, provedores, premissas),
  `RecipeExecutionResult.stops`, `LabRunRequest.roadGraph`. Receitas antigas não mudam.
- **Paradas próprias avaliadas como a receita decidiu:** `prepareStopSequenceAdapter` ganhou
  `preserveSingletonAnchors`, usado só nesse caminho; a regra antiga (unitária usa a projeção própria)
  continua valendo por padrão (revisão 2).
- **Objetivo interno = veículo + caminhada + 30 s por parada**, sem atendimento (igual em toda solução).
  A fórmula declarada é "Tempo Operacional Modelado", de pesos 1, que já existia.
- **R2 por contagem de cruzamentos** num Dijkstra próprio sobre a malha sem sentido (pedestre não respeita
  mão): no máximo 1 cruzamento quando a âncora está em outra rua, nenhum na mesma rua. **R6** por distância
  ao nó de cruzamento (`findJunctions`, a mesma regra do motor por tempo), folga padrão de 8 m.
- **Busca local iterada:** dois inícios (melhor âncora própria e melhor a pé), varreduras com a melhor mudança
  de cada parada (trocar âncora e posição, mover endereço, separar, Or-opt de 2 e 3, 2-opt), 60 rodadas de
  perturbação com a semente da rodada. Aceita só melhora estrita.
- **Preparação em lote dos provedores** com as âncoras candidatas antes da matriz (`preparar` do A* por
  tempo e do Valhalla): sem isso cada par rodava sozinho ou ficava sem rota.
- **Limite interno da busca não é orçamento esgotado:** vira diagnóstico; só o orçamento da rodada marca a
  tentativa.
- **Sem malha OSM, a receita sai incompatível, não "Falhou":** o runner confere a malha antes de executar
  receitas que formam as próprias paradas e grava o motivo (pedido do operador depois da validação).

## O que nao foi feito, e por que

- **Calibragem da folga do cruzamento (8 m) e da velocidade a pé:** ficam como parâmetros para a validação
  manual; o operador não deu número para a folga.
- **Exportar `DRIVABLE` de `src/utils/routing/autoRouteAnchors.ts`:** exigiria mexer no produto numa tarefa
  de laboratório; o conjunto foi repetido no módulo da receita.
- **Ótimo exato para casos pequenos (CP-SAT / OR-Tools com disjunções):** fora do escopo; a busca local já
  reproduz A e E na malha real.
- **Integração com a Busca Conjunta da TASK-BG-081:** decisão do operador manter as receitas independentes.
- **Cache de malha por área (pedido "depois" pelo operador):** o laboratório baixa a malha da Overpass de novo a
  cada romaneio, porque `src/services/graphCache.ts` guarda pela área exata (bbox arredondado a 4 casas), e os
  semáforos do A* por tempo ficam só em memória. Proposta: reaproveitar a malha em cache cuja área contém a
  pedida e guardar os semáforos junto. É código do produto; fica para tarefa própria quando o operador pedir.

## Testes de descoberta

- **Parada unitária com âncora movida** (runner): o adaptador trocava a âncora pela padrão; na malha real
  do E o endereço 4 voltava para a Garcia d'Ávila, com uma volta de 902 m. Virou teste no runner
  (discriminação conferida retirando a opção) e no adaptador.
- **Laço do teste A com o pino do 4 mais perto da Garcia d'Ávila:** a busca local simples ficava presa com o
  endereço 2 primeiro (volta inteira, 1.853 m). Virou teste e motivou a busca iterada.
- **Empate exato a 1,0 m/s:** par a 15 m na mesma rua empata com os 30 s de parada; o critério 3 foi
  corrigido (revisão 1) e o teste de agrupamento usa o overhead medido ± 1 s e o empate exato.
- **Limite interno da busca:** com 60 entregas a busca chegava ao limite e a tentativa saía marcada como
  orçamento esgotado; agora é só diagnóstico, com teste separando os dois casos.

## Aprendizados

- Grafos sintéticos pequenos não pegaram os dois defeitos mais graves; a fumaça com a malha OSM real dos
  romaneios de teste pegou os dois em minutos. Vale como etapa antes do Portão 2 em toda receita nova.
- O gate de testes local depende de um Python com OR-Tools: sem `ROUTING_LAB_PYTHON`, 6 testes da ponte
  falham por ambiente. Nesta tarefa foi usado o ambiente `eu-roteirizo-wt/task-TASK-TEST-011/.venv-ortools`
  (Python 3.14.4, OR-Tools 9.15.6755, as versões fixadas em `requirements-ortools.txt`).
- Âncoras candidatas são pontos novos para os provedores: preparar o lote antes da matriz é o que torna o
  A* por tempo viável (0 buscas par a par na fumaça).
- §6 (varredura obrigatória): sem achado de segurança, dado pessoal (só endereços fictícios e ids),
  requisito ausente ou gate que não checa nada. Desempenho anotado: amostragem O(arestas × endereços),
  sem gargalo medido.

## Roteiro Sugerido de Validacao Manual (Usuario)
Depois da execução, no laboratório:

1. Importe `__utilidades-back-office__/romaneios/testes/E/romaneio-teste-e-6-paradas.xlsx` e o roteiro `E/teste-E.json` como referência.
2. Selecione o motor **A\* por tempo**, caminhada **1,0 m/s**, fórmula **Tempo Operacional Modelado**, rota aberta e 30 s por parada.
3. Rode a receita **Âncoras na Rota do Operador** e, como controle, a **Inserção Mais Econômica**.
4. Confira no mapa: 5 paradas; endereço 4 a pé da Barão da Torre; 5+6 juntos a pé da Redentor; nenhuma âncora em cima do cruzamento com a Garcia d'Ávila; nenhuma volta pela Joana Angélica.
5. Confira no dossiê: tempo da receita menor ou igual ao do seu roteiro (+1%).
6. Repita com o teste A (`A/teste-A.xlsx` e `A/teste-A.json`): 4 paradas, 3+6 e 4+5 juntos, mesma ordem que a sua.

## Desfecho e Validacao Real

**Gates** (todos por `task gate`, com o código final): tipos ✓, lint ✓, testes ✓ (vermelho registrado
antes da implementação; verde com `ROUTING_LAB_PYTHON` apontando para o Python com OR-Tools), build ✓.
Revisão de task registrada: 5 achados, nenhum bloqueante.

**Fumaça com a malha OSM real de Ipanema** (script fora do repositório; motor A* por tempo, 1,0 m/s,
30 s por parada, fórmula Tempo Operacional Modelado, rota aberta):

| | Roteiro do operador | Receita | Inserção (controle) |
|---|---|---|---|
| E | 937 m · 5 paradas · 1155,4 | **937 m · 3 → 4 → 2 → 5+6 → 1** (igual) · 1147,4 | 1864 m · 1240,8 |
| A | 937 m · 4 paradas · 1106,4 | **937 m · 3+6 → 4+5 → 1 → 2** (igual) · 1102,4 | 1853 m · 1232,3 |

Âncoras editadas pelo operador reproduzidas a 1,7 m (E, endereço 4) e 1,8 m (A, 4+5). Exceção: 5+6 do E a
22 m da dele, do outro lado da mesma esquina, antes do cruzamento, com menos caminhada (121 m contra
129 m). O par 3+6 do A é empate exato no modelo; a receita devolveu a forma do operador.

**Carga:** 60 entregas sintéticas na mesma malha (1.597 nós): 12 s, 47 paradas e 12,5 km, contra 60
paradas e 15,3 km da Inserção.

**Validação manual no laboratório (operador, 15/10/2026):** teste E rodado na UI do laboratório a partir do
worktree, motor A* por tempo, rota aberta, agrupamento desligado, fórmula Tempo Balanceado. A receita concluiu
com as mesmas paradas e a mesma ordem do operador (3 → 4 → 2 → 5+6 → 1), 937 m, score 1156,95 contra 1165,95
da referência (−0,8%, só pela caminhada: 121 m contra 129 m). Vizinho e 2-opt: 2,26 km, 6 semáforos, +16,7%.

**Armadilha de UX/ambiente:** numa rodada anterior a receita apareceu como "Falhou", com uma referência de
662 m. Causa provável, confirmada pelo aviso que o operador viu depois ("Sem malha OSM ... Modo sintético
ativo", Overpass respondendo 500): a malha não carregou, as distâncias viraram sintéticas (662 m) e a receita,
que precisa da malha, lançou erro. Corrigido: agora ela sai incompatível com o motivo. As fumaças desta sessão
também baixaram da Overpass ~15 vezes do mesmo IP e podem ter contribuído para o bloqueio. Antes da causa ser
achada, o caminho do worker foi conferido: pelo mesmo caminho do worker (`handleWorkerMessage` em
Node), A, B, C, D (opção 1) e E concluíram, e a receita chegou à mesma distância de veículo do operador em
todos (937, 200, 316, 939 e 937 m). Se voltar a acontecer, a mensagem fica em `attempt.error` no JSON exportado.

```json mentor:memoria
{
  "resultado": "Receita operator-route-anchors-v1 no laboratório: forma as próprias paradas com âncora na rua que a rota percorre, fora do cruzamento e a pé até o próximo cruzamento; na malha OSM real reproduz a partição e a ordem do operador nos testes A e E, com 937 m de veículo.",
  "aprendizados": [
    "O adaptador de paradas força a parada unitária para a projeção própria; receitas que movem âncora precisam de preserveSingletonAnchors.",
    "Âncoras candidatas exigem preparar o lote dos provedores antes da matriz (A* por tempo e Valhalla).",
    "Fumaça com a malha OSM real pegou defeitos que os grafos sintéticos não pegaram.",
    "O gate de testes local precisa de ROUTING_LAB_PYTHON com OR-Tools 9.15.6755."
  ],
  "limites_conhecidos": [
    "Folga de cruzamento de 8 m é estimativa sem número do operador.",
    "A 1,0 m/s e 30 s por parada, par a 15 m na mesma rua é empate exato; a forma devolvida depende da busca.",
    "Busca local iterada, sem garantia de ótimo global; medida só até 60 entregas numa malha de bairro."
  ]
}
```
