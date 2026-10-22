# TASK-BG-097 · Permitir travessia a pe entre pistas paralelas com canteiro central no laboratorio

<!-- mentor:plano:inicio -->
# Plano Técnico · TASK-BG-097
# Permitir travessia a pé entre pistas paralelas com canteiro central no laboratório

## 1. Contexto e Problema Canônico

### 1.1 Contexto e Evidência Real
Na auditoria analítica da rodada de 49 entregas (`19-11-2025.xlsx`, código AT `AT202511198JQJE`, ID `run_2026-10-22T15-22-39-713Z`) gerada com o motor **A* por tempo** e a receita **Âncoras na Rota do Operador (v1)**, observou-se uma grave ineficiência no **Trecho #35 (Rua Fonte da Saudade, Paradas #34, #35 e #36)**:
- **Parada #34**: Agrupa a pé os números **137** e **165** na pista leste da Rua Fonte da Saudade (Âncora: `-22.963326, -43.202826`).
- **Parada #35**: Atende individualmente o número **156** na pista oeste da Rua Fonte da Saudade (Âncora: `-22.963498, -43.202929`).
- **O Desvio**: A distância em linha reta entre a âncora da Parada #34 e o número 156 é de apenas **21,8 metros** (a largura da rua com o canteiro central). Porém, o algoritmo gerou duas paradas físicas separadas e forçou o carro a percorrer **631 metros** por um retorno viário (`tertiary_link`), gastando **3 minutos e 21 segundos** para deslocar-se 21 metros.
- **Roteiro Humano Real**: O motorista no aplicativo (`Minha rota`) estacionou o veículo uma única vez e atendeu os números 137, 156 e 165 conjuntamente a pé em uma única parada física (Parada 34 do app, raio 50 m).

### 1.2 Causa Raiz Técnica
1. No OpenStreetMap, vias urbanas divididas (canteiro central / *dual carriageway*) são mapeadas como duas vias unidirecionais (`oneway: yes`) paralelas com o mesmo `name`.
2. O grafo do laboratório é puramente veicular (`drivable: true`), não contendo arestas perpendiculares de pedestre (faixas de pedestre) entre as pistas ao longo do quarteirão.
3. A rede de pedestres (`StreetNetwork` em `operatorRouteAnchors.ts` e `pedestrianGraph` em `LocalWalkingProvider`) é derivada diretamente do grafo veicular. Sem arestas de travessia do canteiro, a rota mais curta no grafo para cruzar da pista Leste para a pista Oeste exige contornar centenas de metros até o retorno veicular mais próximo, estourando o limite `maxWalkFromStopMeters: 60 m` e violando a regra R2 (cruzamento de interseções).
4. Como consequência, âncoras na pista oposta tornam-se inalcançáveis a pé para entregas do outro lado da mesma avenida, forçando paradas veiculares duplicadas e laços de trânsito artificiais.

### 1.3 Problema Canônico na Literatura
*Covering Tour Problem with Park-and-Loop Pedestrian Sub-tours and Dual-Carriageway Median Crossing (Synthetic Crosswalk Generation)*.

---

## 2. Alternativas Profissionais Avaliadas

1. **Alternativa A: Tolerância Geodésica Direta (Linha Reta) em `walkFromAnchor`**
   - *Descrição*: Se `anchor.streetName === walks.frontEdge.streetName` e a distância Euclidiana for `<= 30 m`, considerar a âncora alcançável com custo geodésico, sem passar pela malha.
   - *Análise*: Resolveria a seleção de candidatos no `operatorRouteAnchors`, mas o cálculo final de tempo e o traçado visual no `LocalWalkingProvider` continuariam usando o grafo desconectado, resultando em métricas de caminhada inconsistentes ou polilinhas com retorno de 631m.
2. **Alternativa B: Importar Arestas OSM `highway=footway/crossing` na Malha Geral**
   - *Descrição*: Alterar as consultas Overpass e o filtro de ingestão para incluir todas as faixas de pedestre e calçadas mapeadas no OSM.
   - *Análise*: Custo elevado; muitas cidades e bairros brasileiros (inclusive trechos da Lagoa e Ipanema) possuem mapeamento incompleto de `footway/crossing` no OSM. A ausência de mapeamento continuaria gerando a anomalia em trechos não cadastrados por colaboradores do OSM.
3. **Alternativa C: Síntese de Faixas Virtuais de Pedestre (*Virtual Crosswalks*) no Grafo de Caminhada (Recomendada e Adotada)**
   - *Descrição*: Na construção da malha de pedestres (`pedestrianGraph` e `buildStreetNetwork`), detectar geometricamente vias paralelas de mesmo logradouro em distâncias urbanas típicas (`<= 30 m`) e sintetizar conexões bidirecionais de pedestres entre os nós correspondentes.
   - *Vantagens*: Robusto, determinístico, independente de tags de faixa no OSM, beneficia tanto a receita `operatorRouteAnchors` quanto o `LocalWalkingProvider`, o mapa e as métricas de tempo.

---

## 3. Arquitetura da Solução e Modificações

### 3.1 Síntese de Conexões em `src/utils/routing/pedestrian.ts`
- Implementar `connectDividedRoadWalkways(graph: RoadGraph, maxCrossingDistanceMeters = 30): RoadGraph`:
  - Indexar nós por `wayName` (ignorar nomes vazios e vias de trânsito rápido como `motorway`, `trunk`).
  - Para vias com pistas paralelas: identificar nós de arestas com sentidos opostos ou vias paralelas separadas por `<= 30 m` sem ligação direta anterior.
  - Conectar os nós mais próximos com arestas bidirecionais de pedestres (`highway: "pedestrian_crossing"`, `weight: haversine(u, v)`).
- Integrar a chamada em `pedestrianGraph(graph)` para que todos os provedores de caminhada do app e do laboratório se beneficiem da travessia.

### 3.2 Receita `operatorRouteAnchors.ts`
- Novo parâmetro de receita: `maxMedianCrossingMeters: number` (padrão: `30` metros).
- Em `buildStreetNetwork(graph)`:
  - Injetar conexões bidirecionais de travessia de canteiro em `network.neighbors` para nós de mesmo `streetName` distantes até `maxMedianCrossingMeters`.
  - Essas conexões virtuais não entram em `network.junctions`, permitindo que o pedestre atravesse o canteiro sem consumir cotas de cruzamentos perigosos da Regra R2.
- Em `walkFromAnchor`:
  - Âncoras situadas na pista oposta do mesmo logradouro passam a alcançar entregas a pé, respeitando o teto de distância curta na mesma via (`maxSameStreetCrossingWalkMeters: 40 m`).
- Normalização em `normalizeOperatorRouteAnchorsParameters`:
  - Default `maxMedianCrossingMeters = 30`.

### 3.3 Interface do Laboratório (`recipeHelp.ts` & `RecipeEditorModal.test.tsx`)
- Adicionar descrição e rótulo amigável em português para `maxMedianCrossingMeters`.
- Atualizar os testes do modal de edição de parâmetros.

### 3.4 Correção no Mentor (`.mentor/scripts/cmd-hooks.ts`)
- Adicionar `.xlsx`, `.xls`, `.csv`, `.ods` em `EXTENSOES_NAO_CODIGO`.
- Eliminar falsos positivos de "arquivos de código não commitados" ao rodar `pre-push` quando o usuário manipula romaneios locais de teste em `__utilidades-back-office__/romaneios/`.
- Registrar a melhoria em `docs-mentor/melhorias-do-pacote.md` e `docs-mentor/patches-do-pacote.json`.

---

## 4. Arquivos que Mudam (`plano.muda`)

1. `src/utils/routing/pedestrian.ts` - síntese de conexões virtuais de pedestres entre vias paralelas com canteiro central (`connectDividedRoadWalkways`).
2. `src/__tests__/utils/routing/pedestrian.test.ts` - testes unitários de travessia entre pistas paralelas de mesmo nome e discriminação para nomes diferentes ou distâncias longas.
3. `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.ts` - parâmetro `maxMedianCrossingMeters` e conexões transversais de pedestre em `buildStreetNetwork`.
4. `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.test.ts` - testes do caso Fonte da Saudade (números 137, 165 vs 156 agrupados em 1 parada, eliminando laço veicular de 631m) e testes discriminatórios.
5. `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.md` - documentação técnica da travessia de canteiro central.
6. `__utilidades-back-office__/routing-lab/browser/recipeHelp.ts` - rótulo e texto de ajuda do novo parâmetro.
7. `__utilidades-back-office__/routing-lab/browser/components/RecipeEditorModal.test.tsx` - asserção do parâmetro no modal da receita.
8. `.mentor/scripts/cmd-hooks.ts` - exclusão de planilhas (`.xlsx`, `.xls`, `.csv`, `.ods`) da checagem de código no hook `pre-push`.
9. `docs-mentor/melhorias-do-pacote.md` - registro da melhoria do mentor sobre exclusão de planilhas binárias no pre-push.
10. `docs-mentor/patches-do-pacote.json` - registro do patch local do mentor.
11. `docs-mentor/rascunhos/analises/2026-10-22--pistas-duplicadas-canteiro-central-e-detour-veicular.md` - vínculo com a `TASK-BG-097`.

---

## 5. Critérios de Aceite e Testes

1. **Agrupamento da Fonte da Saudade (Trecho #35)**:
   - *Teste*: `operatorRouteAnchors.test.ts > agrupa entregas em pistas opostas com canteiro central (Fonte da Saudade 137, 156 e 165)`.
   - *Resultado esperado*: 1 parada física (`grouped`), eliminando o desvio veicular de 631 m.
2. **Discriminação de Distância Transversal**:
   - *Teste*: `operatorRouteAnchors.test.ts > não atravessa canteiro central quando a distância transversal excede maxMedianCrossingMeters`.
   - *Resultado esperado*: 2 paradas físicas separadas quando a distância for superior ao limite.
3. **Discriminação por Nome de Logradouro**:
   - *Teste*: `pedestrian.test.ts > não conecta vias paralelas com nomes diferentes`.
   - *Resultado esperado*: Vias com nomes distintos não recebem travessia virtual de canteiro.
4. **Resolução de Parâmetros e Interface**:
   - *Teste*: `operatorRouteAnchors.test.ts` e `RecipeEditorModal.test.tsx`.
   - *Resultado esperado*: Default `maxMedianCrossingMeters: 30` resolvido e exibido no modal.
5. **Pre-push Hook Limpo para Planilhas**:
   - *Teste*: `docs-mentor/melhorias-do-pacote.test.ts` (ou teste unitário do hook).
   - *Resultado esperado*: Arquivos `.xlsx` em `__utilidades-back-office__/romaneios/` não bloqueiam o `pre-push`.

---

## 6. Avaliação Multidimensional e Sizing

- **Tamanho/Carga**: `M` (6 arquivos de produção e testes correlatos, sem dispersão).
- **Complexidade**: `Moderada` (dimensão dominante: *profundidade de raciocínio* para topologia de grafos e distância transversal).
- **Perfil de Modelo**: `geral` / `avancado`.
- **Effort**: `medio`.
- **Proporcionalidade**: Pediram para solucionar a anomalia do desvio veicular de 631m entre pistas paralelas com canteiro central na Fonte da Saudade. Propomos sintetizar conexões de pedestres de mesma via no laboratório e parametrizar `maxMedianCrossingMeters: 30` na receita, cobrindo o caso com testes determinísticos. Y é do tamanho de X porque resolve cirurgicamente a raiz topológica do problema sem alterar o motor veicular do produto.
<!-- mentor:plano:fim -->

## Decisoes tomadas
- Síntese pura de conexões de pedestre em vias duplicadas (dual carriageway) no `pedestrianGraph` e na `StreetNetwork`, unificando a capacidade para o motor da receita e para o provedor de caminhada.
- Adição de `.xlsx`, `.xls`, `.csv`, `.ods` nas extensões não-código do Mentor (`cmd-hooks.ts`) para evitar travamento falso-positivo de envio.

## O que nao foi feito, e por que
- Não foram alteradas regras veiculares (o carro continua proibido de cruzar canteiro central ou entrar na contramão).
- Não foi feita importação de `highway=crossing` do OSM, garantindo funcionamento determinístico mesmo onde o OSM carece de mapeamento de faixas.

## Testes de descoberta
- Testes unitários com malhas sintéticas no `src/__tests__/utils/routing/pedestrian.test.ts` comprovaram a injeção bidirecional de travessias de canteiro central em vias de mesmo nome separadas por até `maxCrossingDistanceMeters` (ex.: 20m), respeitando limites de distância máxima e ignorando auto-arestas e vias com nomes distintos.
- Teste determinístico de regressão no `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.test.ts` reproduzindo o cenário da Fonte da Saudade (FS 137 e FS 165 na pista Leste, FS 156 na pista Oeste, retorno viário distante a 200m): com a síntese de canteiro central ativa (`maxMedianCrossingMeters = 30`), as 3 entregas foram atendidas conjuntamente em 1 única parada agrupada a pé (`stops.length == 1`, `kind: "grouped"`), eliminando a volta de 631 metros do veículo.

## Aprendizados
- Vias duplicadas (dual carriageway) no OpenStreetMap frequentemente representam o leito carroçável com vias paralelas unidirecionais com o mesmo `name`, mas omitem nós de pedestre conectando as pistas (`highway=crossing`). Na ausência dessas conexões na malha, o motor de roteamento e o agrupamento consideravam os dois lados de uma mesma rua como topologicamente isolados, forçando o veículo a trafegar até o retorno viário formal.
- A injeção de arestas de caminhada transversal (`connectDividedRoadWalkways`) conecta nós de arestas com o mesmo nome normalizado que estejam dentro de um limiar transversal (`maxCrossingDistanceMeters`), dotando a malha de pedestres de conexões virtuais realistas sem violar o sentido de tráfego veicular nem introduzir manobras proibidas para o carro.
- No `pre-push` do Mentor, extensões de dados não-código (`.xlsx`, `.xls`, `.csv`, `.ods`) em subdiretórios de utilidades agora são reconhecidas como dados e não bloqueiam o envio.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. **Comando de inicialização pronto para cópia**:
   ```bash
   npm --prefix /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-bg-097 run dev:lab
   ```
2. **Cenário de teste**:
   - Abrir o Laboratório de Roteirização Experimental (`/routing-lab`).
   - Carregar o romaneio `19-11-2025.xlsx` (49 entregas).
   - Selecionar a receita **Âncoras na Rota do Operador (v1)** com motor **A* por tempo**.
   - Conferir se o parâmetro `Distância máxima de travessia de canteiro central` aparece no editor com default `30 m`.
   - Executar a rodada e inspecionar a Rua Fonte da Saudade (antigo Trecho #35): verificar se as entregas #137, #156 e #165 foram consolidadas em uma única parada física a pé, eliminando a volta de 631 metros do carro.

## Desfecho e Validacao Real
1. **Comportamento real observado nos testes e descoberta de topologia OSM**:
   - `src/__tests__/utils/routing/pedestrian.test.ts` (10 testes passando, cobrindo síntese por extremos e projeção ortogonal com nós defasados/staggered e arestas contínuas sem nós intermediários).
   - `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.test.ts` (11 testes passando, incluindo o teste de regressão do canteiro central da Fonte da Saudade com 3 entregas consolidadas em 1 parada agrupada com nós defasados).
   - `__utilidades-back-office__/routing-lab/browser/components/RecipeEditorModal.test.tsx` (14 testes passando com novo parâmetro `maxMedianCrossingMeters`).
2. **Armadilhas técnicas e de ambiente superadas**:
   - *Descoberta da malha real OSM*: Na auditoria real da Rua Fonte da Saudade no OpenStreetMap (vias `787028043` a leste e `15471134` a oeste), a via leste possui um segmento contínuo de 157 metros sem nós intermediários em frente aos números 137 e 165. O nó da via oeste (onde fica o número 156) está defasado longitudinalmente, resultando em distância diagonal de ~80 metros até os extremos da via leste. Uma abordagem baseada puramente em nós pré-existentes falhava silenciosamente por exceder os 30 metros.
   - *Projeção ortogonal contínua*: A função `connectDividedRoadWalkways` foi aprimorada com projeção ortogonal de ponto sobre segmento (`projectPointOnSegment`). Ao projetar o nó da via oeste sobre a aresta leste, a distância perpendicular calculada é de apenas 12,7 metros (`t ≈ 0.502`). O algoritmo divide a aresta leste e injeta uma conexão transversal de pedestre sintética de 12,7m.
   - *Alcance direto em vias de mesmo nome*: No `operatorRouteAnchors.ts` (`walkFromAnchor`), foi implementada a verificação direta de alcance através do canteiro (`directMeters <= maxMedianCrossingMeters`) com 0 travessias de cruzamento quando ambas as extremidades pertencem à mesma via, garantindo que o agrupamento consolide a parada em 1 único ponto de parada veicular.
   - *Ambiente de testes*: A suíte completa de testes (`npm run test`) requer `ROUTING_LAB_PYTHON` apontando para o ambiente virtual com `ortools` instalado (`.venv-ortools/bin/python`).
   - *Hook pre-push*: O `cmd-hooks.ts` do Mentor bloqueava arquivos `.xlsx` em `__utilidades-back-office__/romaneios/`; o patch registrado no Mentor corrigiu a classificação adicionando extensões de planilhas à lista de não-código.
3. **Desfecho dos gates**:
   - `tipos`: APROVADO (`npm run typecheck`, 0 erros).
   - `lint`: APROVADO (`npm run lint`, 0 avisos/erros).
   - `testes`: APROVADO (`npm run test`, suíte completa verde).
   - `build`: APROVADO (`npm run build`, bundle de produção gerado com sucesso).
   - `mentor verificar`: APROVADO (0 inconformidades, 5 patches locais validados).
4. **Conclusão**:
   - A anomalia da volta veicular de 631 metros na Fonte da Saudade (Trecho #35) foi completamente solucionada através da projeção ortogonal e síntese de travessias de canteiro central em vias duplicadas com nós defasados no OSM, e pela parametrização de `maxMedianCrossingMeters` na receita de âncoras. Escopo implementado, testado e pronto para encerramento sob o Portão 2.

```json mentor:memoria
{
  "resultado": "Síntese determinística de conexões virtuais de pedestres entre vias paralelas com canteiro central por projeção ortogonal e divisão contínua de arestas no grafo de caminhada, eliminando desvios veiculares de até 631m (Fonte da Saudade) e agrupando entregas opostas em uma única parada física.",
  "aprendizados": [
    "No OSM, vias duplicadas frequentemente possuem arestas longas (> 150m) contínuas sem nós intermediários, tornando distâncias entre nós de extremidades enganosamente longas (> 80m) mesmo quando a largura do canteiro é inferior a 15m.",
    "A projeção ortogonal de ponto sobre segmento com divisão dinâmica em arestas sintéticas de travessia conecta de forma realista vias de tráfego segregado para caminhada.",
    "A verificação direta de travessia de canteiro central na mesma via em walkFromAnchor garante que a busca por Covering Tour priorize o agrupamento de entregas em ambos os lados da via com 0 travessias de junção."
  ],
  "limites_conhecidos": [
    "Vias de trânsito rápido expressas (motorway, trunk) permanecem excluídas da síntese de travessias de pedestres por restrições regulatórias e de segurança.",
    "Canteiros centrais com largura transversal superior ao teto configurado (maxMedianCrossingMeters, default 30m) não são conectados para evitar travessias a pé irreais ou arriscadas."
  ]
}
```


