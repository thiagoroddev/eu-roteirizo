# Falso cruzamento no OSM e bloqueio de agrupamento a pé na mesma rua

Rascunho aberto em 21/10/26 17:54.

> Rascunho não é tarefa: sem gate, sem critério de aceite, fora da fila.
> Sai daqui de quatro jeitos: requisito · ADR · tarefa · descartado com uma linha.

## Contexto do Caso

Na auditoria do dossiê da rodada de 48 entregas (`06-07-2026.xlsx`, manifesto `AT202607066V6CY`) gerado com o motor **A* por tempo (protótipo)** e a receita **Âncoras na Rota do Operador (v2)**, identificou-se um comportamento anti-intuitivo no **Trecho #28 (última parada)**:

- **Origem (Parada #27)**: `Rua Prudente de Morais, 1620, 802` (`del_addr:prudente de morais|1620`) — 1 pacote.
- **Destino (Parada #28)**: `Rua Prudente de Morais, 1597, Rjcc` (`del_addr:prudente de morais|1597`) — 2 pacotes.
- **Distância de Veículo**: 13 metros (1 s em trânsito + 60 s de sobretaxa de parada = **1min 1s**).
- **Distância a Pé (Geodésica / Calçada)**: 13 metros (~9 s contínuo · ~18 s ida e volta a 1,39 m/s).
- **Comparativo**: Ir a pé seria **43 segundos mais rápido** do que mover o veículo por 13 metros.
- **Referência Humana (App Original)**: No romaneio original da transportadora (SPX / Shopee Xpress) e no roteiro executado pelo motorista no app, ambos os endereços já estavam **agrupados numa única parada a pé** (`Stop 19` / `stop_addr:prudente de morais|1597`), com raio de 30 metros.

A questão central investigada foi: **Por que o algoritmo separou esses endereços em duas paradas veiculares de 13 metros em vez de agrupá-los a pé?**

---

## O que se sabe

### 1. A causa raiz no código do algoritmo

No algoritmo `operatorRouteAnchors.ts`, a função `walkFromAnchor` (linhas 268–288) define a validade de uma âncora de veículo para atender um endereço a pé:

```typescript
const sameStreet = anchor.streetName === walks.frontEdge.streetName;
const allowed = sameStreet ? Math.max(0, params.maxCrossStreetJunctions - 1) : params.maxCrossStreetJunctions;
return best.crossings <= allowed ? best : null;
```

A receita aplica a **Regra R2** (atender a pé transversal apenas até o próximo cruzamento).
- O parâmetro da rodada foi `maxCrossStreetJunctions = 1`.
- Quando a âncora e o endereço estão na **mesma rua** (`sameStreet = true`, ambos na Rua Prudente de Morais):
  $$\text{allowed} = \max(0, 1 - 1) = 0$$
- Ou seja: **na mesma rua, a rota a pé não pode atravessar nenhum cruzamento viário (`crossings <= 0`)**.

### 2. O falso cruzamento na topologia do OpenStreetMap

Ao inspecionar a malha viária em `malha-romaneio-06-07-2026.json`, observou-se:
- Aresta do número 1620: nó `13286638980` $\rightarrow$ nó `13286638978` (Rua Prudente de Morais).
- Aresta do número 1597: nó `13286638978` $\rightarrow$ nó `13286638974` (Rua Prudente de Morais).
- No nó **`13286638978`** (`lat: -22.9849263, lng: -43.2122688`), conecta-se a via `way 1448127938` (`highway: residential`, sem nome, extensão de apenas **7,4 metros** até o nó `13286638973`), que é um acesso de vila / garagem residencial sem saída.
- Como o nó `13286638978` possui grau 3 (entrada da Prudente, saída da Prudente e a ruazinha de 7 metros), a função `findJunctions` o classificou formalmente como um **cruzamento viário** (`junction`).

### 3. A cadeia de bloqueio do agrupamento

1. Para caminhar 13 metros do 1620 ao 1597 pela calçada da Rua Prudente de Morais, o pedestre necessariamente passa pelo nó `13286638978`.
2. O contador de cruzamentos registra: `crossings = 1`.
3. A regra compara: `crossings (1) <= allowed (0)` $\rightarrow$ **FALSO**.
4. A âncora do 1620 é invalidada para o 1597, e a âncora do 1597 é invalidada para o 1620.
5. A função `validFor([del_1597, del_1620])` retorna uma lista vazia (nenhuma âncora compartilhada válida).
6. Sem âncora compartilhada válida, a busca local **fica proibida de tentar fundir os dois endereços**, sendo forçada a manter duas paradas veiculares separadas.

### 4. Efeito colateral da Regra R6 (Junction Clearance)

A regra R6 exige que o veículo pare a no mínimo `junctionClearanceMeters = 8` metros de qualquer cruzamento:
- O endereço 1597 está a apenas **2,68 metros** do nó `13286638978`.
- Por estar a menos de 8 metros de um cruzamento cadastrado, todas as âncoras candidatas amostradas ao longo da via foram rejeitadas.
- A parada do 1597 só sobreviveu porque o código possui um fallback que preserva a parada padrão quando nenhuma candidata passa no crivo da R6.

### 5. Prova experimental isolada

Executou-se o algoritmo `runOperatorRouteAnchors` isoladamente sobre os dados exatos desses dois endereços com a malha da rodada:

| Cenário de Teste | Paradas Geradas | Tipo | Âncora Escolhida | Tempo Total |
|---|---|---|---|---|
| **Padrão da Rodada (`maxCrossStreetJunctions = 1`)** | 2 | Singletons | Duas paradas separadas (13 m de carro) | 121.8 s |
| **Flexibilizado (`maxCrossStreetJunctions = 2`)** | 1 | Grouped | Parada única na âncora do 1620 | **78.7 s** |

- **Economia comprovada**: A flexibilização gerou uma economia direta de **43,1 segundos**, exatamente em linha com a inspeção do dossiê.

---

## Caso 2: Rua Fonte da Saudade, 170 vs 204 (Trecho #36 · 19-11-2025, AT202511198JQJE)

Na auditoria do romaneio de 49 entregas (`19-11-2025.xlsx`, código AT `AT202511198JQJE`) com o motor **A* por tempo** e receita **Âncoras na Rota do Operador (v2)**, identificou-se idêntico comportamento no **Trecho #36**:

- **Origem (Parada #35)**: `Rua Fonte da Saudade, 170` (`del_addr:fonte da saudade|170`) — 1 pacote. Coordenadas: `-22.964042, -43.202862`.
- **Destino (Parada #36)**: `Rua Fonte da Saudade, 204` (`del_addr:fonte da saudade|204`) — 1 pacote. Coordenadas: `-22.964224, -43.202839`.
- **Distância de Veículo**: 20 metros (3 s em trânsito + 60 s de sobretaxa de parada = **1min 3s**).
- **Distância a Pé**: 20,3 metros (~15 s contínuo · ~29 s ida e volta a 1,39 m/s).
- **Comparativo**: Ir a pé seria **33 segundos mais rápido** do que mover o veículo por 20 metros.
- **Referência Humana no App (Roteiro Real do Motorista)**:
  - Na exportação do app, os dois endereços estão **agrupados em uma única parada a pé**:
    - Parada `Stop 33`: `id: "stop_pt_-22.96422,-43.20280"`, tipo `kind: "grouped"`, raio 30 metros, com 2 pacotes atendendo conjuntamente o número 170 e o número 204.
  - O operador humano parou a moto/carro uma única vez e atendeu ambos a pé.

### Causa raiz no Caso 2

1. **Topologia Viária**:
   - O número 170 está na aresta `153851982 -> 1209142796` (Rua Fonte da Saudade).
   - O número 204 está na aresta `1209142796 -> 6378160201` (Rua Fonte da Saudade).
   - Entre as duas arestas fica o nó **`1209142796`** (`lat: -22.9641216, lng: -43.2028519`), que conecta a Rua Fonte da Saudade à **Rua Carvalho Azevedo**.
   - Por conectar duas vias, o nó `1209142796` é classificado como `isJunc: true`.
2. **Fórmula R2**:
   - Ambas as entregas estão na mesma rua (`sameStreet = true`).
   - Com `maxCrossStreetJunctions = 1`, o cálculo impõe:
     $$\text{allowed} = \max(0, 1 - 1) = 0$$
   - A caminhada de 20 metros pela calçada da Fonte da Saudade atravessa o nó da Carvalho Azevedo (`crossings = 1`).
   - Como `crossings (1) > allowed (0)`, a regra R2 invalida o alcance a pé entre as duas posições.
3. **Conclusão Sistêmica**:
   - O Caso 1 mostrou que **becos e garagens sem saída** de 7 metros bloqueavam o agrupamento porque viravam `junction` indevidamente.
   - O Caso 2 demonstra que **mesmo em esquinas reais com vias transversais normais**, quando a distância entre os números é pequena (20 metros), proibir qualquer cruzamento (`allowed = 0`) para a mesma rua impede o agrupamento mais econômico e natural, gerando uma parada veicular redundante de 20 metros.

---

## O que falta decidir

Para resolver de forma equilibrada o agrupamento a pé em calçadas sem liberar caminhadas perigosas em cruzamentos complexos, avaliam-se três propostas:

1. **Tolerância por distância curta na Regra R2 (Recomendada)**:
   - Se a distância total a pé entre o ponto de parada e o endereço for curta ($\le 30\text{ m}$ ou $\le 50\text{ m}$), permitir a travessia de até 1 interseção na mesma via (`allowed = 1`), cobrindo tanto esquinas transversais curtas (Caso 2) quanto pequenas entradas/becos (Caso 1).
2. **Refinamento na detecção de cruzamentos viários (`findJunctions`)**:
   - Excluir de `junctions` vias sem saída curtas (`cul-de-sac`, acessos residenciais/serviço $< 30\text{ m}$), resolvendo o caso de vilas e garagens (Caso 1).
3. **Parâmetro explícito `maxSameStreetJunctions`**:
   - Substituir a derivação rígida `maxCrossStreetJunctions - 1` por um parâmetro configurável independente, permitindo calibrar no card do laboratório o limite de cruzamentos na mesma via (default = 1).

---

## Destino

- Implementado e resolvido pela tarefa `TASK-BG-096` (`docs-mentor/tarefas/concluidas/2026-10-22--16h11--TASK-BG-096.json`) com a introdução dos parâmetros `maxSameStreetCrossingWalkMeters` (40 m) e `maxSameStreetJunctions` (1) na receita Âncoras na Rota do Operador.

