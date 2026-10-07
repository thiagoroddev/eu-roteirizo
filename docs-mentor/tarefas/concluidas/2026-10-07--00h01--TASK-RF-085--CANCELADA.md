# TASK-RF-085 · Pontos viarios visiveis por endereco com tracado a base do pino e deteccao de percurso para numeracao agrupada ou individual

<!-- mentor:plano:inicio -->
## Portão 1 — Plano Técnico Aprovado

### 1. Reformulação do Problema e Contexto

Hoje, para que o gesto de percurso livre atribua ordem topológica (`1, 2, 3...`), o app exige que os endereços tenham sido previamente agrupados em uma parada (`RouteStop`). Isso cria um atrito desnecessário: o operador que deseja numerar entregas individuais rua a rua é forçado a agrupar pontos mesmo quando eles são paradas de uma única entrega.

Além disso, visualmente, o operador não vê com clareza em qual via o veículo atende cada endereço até clicar nele individualmente.

#### Objetivos:
1. **Projeção viária por endereço:** Cada endereço individual livre deve ter sua âncora viária correspondente calculada na malha viária (`RoadGraph`), representando onde o veículo estaciona na rua para atendê-lo.
2. **Visualização viária com traçado (1º momento):**
   - Exibir os pontos viários correspondentes aos endereços no mapa.
   - Renderizar uma linha tracejada ligando a âncora viária à base do pino do endereço (conforme a imagem de referência fornecida pelo usuário).
3. **Detecção unificada de percurso:**
   - O gesto *"Traçar percurso"* passa a detectar a travessia tanto das âncoras de grupos de paradas quanto dos pontos viários de endereços individuais.
   - Ao cruzar o ponto viário na rua, a entrega recebe sua numeração (`1, 2, 3...`) na ordem física do traçado, esteja o endereço agrupado ou individual.

### 2. Comparativo de Alternativas Profissionais

1. **Projeção sob demanda com alvos unificados de travessia (Recomendada e Aprovada):**
   - Reutiliza `defaultVehicleStop` existente; não polui `builderState.stops` antes do traçado; preserva o modelo de domínio.
   - Memoiza projeções por id e versão de grafo para desempenho liso.
2. **Converter previamente todos os endereços em RouteStop unitários (Rejeitada):**
   - Polui o construtor com dezenas de paradas prematuras de 1 entrega antes da decisão do usuário.
3. **Projeção visual direta em canvas sem grafo OSM (Rejeitada):**
   - Ignora a malha viária real; pontos cairiam fora das ruas transitáveis.

### 3. Inventário de Reuso e Decisões Aplicáveis (ADRs)

- **ADR-001 / ADR-004:** UI em português via `UI_LABELS`; código em inglês; tokens Tailwind/shadcn.
- **ADR-002 / ADR-008:** Projeção no grafo viário usando `defaultVehicleStop` e `nearestEdgeByTiers`.
- **Reuso existente:**
  - `defaultVehicleStop`: calcula o ponto viário exato na rua para um endereço.
  - `crossedManualGestureAnchors`: detecta se a polilinha desenhada cruza raio ao redor de uma coordenada.
  - Linhas tracejadas de conexão pé-veículo (`footCircuit` / corda elástica).

### 4. Plano de Arquivos (`plano.muda`)

| Arquivo | Mudança Prevista |
|---|---|
| `src/types/routing.ts` | Extensão leve da interface de alvos de travessia de gestos (`GestureAnchorTarget`: id, coordenada viária, se é parada ou endereço livre). |
| `src/utils/routing/vehicleStop.ts` | Função utilitária memoizada para derivar as âncoras viárias de todos os pontos livres a partir do `RoadGraph`. |
| `src/utils/routing/manualGesture.ts` | Generalizar `crossedManualGestureAnchors` para aceitar alvos de âncoras viárias tanto de paradas agrupadas quanto de endereços individuais. |
| `src/components/map/ManualRouteGestureOverlay.tsx` | Renderizar os pontos viários visíveis e a linha tracejada conectando cada ponto viário à base do respectivo pino de endereço. |
| `src/pages/MapPage.tsx` | Integrar a lista unificada de alvos viários ao modo de percurso; criar paradas unitárias automáticas quando um endereço livre for cruzado pelo traçado. |
| `src/constants/uiLabels.ts` | Dicas e textos auxiliares de pontos viários e travessia. |
| `src/__tests__/utils/routing/manualGesture.test.ts` | Testes de geometria de travessia com mistura de paradas e endereços livres. |
| `src/__tests__/components/RouteMap.test.tsx` | Testes de renderização dos pontos viários e linhas tracejadas. |
| `src/__tests__/pages/MapPage.test.tsx` | Teste de integração do fluxo: desenhar traço livre cruzando endereços individuais e paradas, conferindo numeração contígua. |

### 5. Critérios de Aceite

1. Quando o modo de gestos estiver ativo, cada endereço livre exibe no mapa seu ponto viário correspondente na rua mais próxima.
2. Uma linha tracejada conecta visualmente a base de cada pino de endereço ao seu respectivo ponto viário na rua.
3. No modo "Traçar percurso", desenhar uma linha passando pelos pontos viários dos endereços atribui número ordinal (`1, 2, 3...`) na sequência exata de travessia.
4. O traçado funciona de forma transparente misturando paradas agrupadas e endereços individuais.
5. "Desfazer último rabisco" e "Apagar percurso inteiro" desfazem a numeração de forma reversível.
6. A suíte completa de testes (`npm run test`), `typecheck`, `lint` e `build` passam com código 0.

### 6. Avaliação

- **Tamanho/Carga:** `M` (4 arquivos de produção + 3 de teste).
- **Complexidade:** `Moderada` (dimensão dominante: `acoplamento` e `ux`).
- **Perfil de Modelo:** Geral, effort médio.
<!-- mentor:plano:fim -->

## Decisoes tomadas
- Unificação de alvos viários através da interface `GestureAnchorTarget` e do utilitário `deriveUnifiedAnchorTargets`, conectando tanto paradas (`RouteStop`) quanto endereços individuais livres (`DeliveryPoint`) sob IDs canônicos uniformes (`stop_${point.id}`).
- Renderização em Canvas 2D no `ManualRouteGestureOverlay`: linha tracejada conectando a base do pino do endereço (`pointCoord`) ao ponto viário na rua (`anchor`), com marcador circular destacado no leito da via (estilo âmbar `#f59e0b` com borda branca), sincronizado suavemente a pan/zoom/resize.
- Criação sob demanda de paradas com `CREATE_STOP` (`pendingSequence: true`) quando o traço cruza um endereço individual livre, seguida de ordenação topológica contínua `1, 2, 3...` via `SET_STOPS_SEQUENCE`.
- Rastreamento de paradas auto-criadas por traçado em `autoCreatedStopIdsRef`: em caso de desfazer rabisco (`handleUndoTrace`) ou limpar percurso (`handleClearTraces`), as paradas auto-criadas que não pertencem mais a nenhum traço sobrevivente são dissolvidas (`DISSOLVE_STOP`) restaurando os endereços como pontos livres, enquanto paradas agrupadas intencionalmente via laço são preservadas com sequência pendente.
- Atualização do texto da dica (`TRACE_HINT`) para "Passe pelos pontos na rua na ordem desejada. Botão direito move o mapa."

## O que nao foi feito, e por que
- Nada pendente do escopo da tarefa. Todas as entregas previstas em visualização, detecção de travessia e reversibilidade foram concluídas e testadas.

## Testes de descoberta
- Testes unitários de geometria em `src/__tests__/utils/routing/manualGesture.test.ts` cobrindo travessia de alvos com identificadores string e extração de sequência única estável.
- Testes de componente em `src/__tests__/components/RouteMap.test.tsx` cobrindo travessia mista de `anchorTargets` e renderização de traçado tracejado e ponto viário em canvas.
- Testes de integração em `src/__tests__/pages/MapPage.test.tsx` validando traçado cruzando endereço livre diretamente, atribuição de sequência, dissolução na reversão e convivência harmoniosa com paradas agrupadas por laço.

## Aprendizados
- Manter o ID do alvo compatível com o ID canônico gerado pelo reducer (`stop_${point.id}`) elimina atrito entre a detecção geométrica em tela e a persistência do construtor de rotas.
- A camada de Canvas 2D nativa com renderização orientada a frames de animação garante desempenho liso mesmo com dezenas de endereços simultâneos sem sobrecarregar a árvore DOM do Leaflet.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Abrir a rota no modo Meu roteiro e clicar em "Testar gestos".
2. Observar no mapa que cada endereço livre exibe um ponto viário circular na rua e uma linha tracejada ligando a base do pino até o ponto viário.
3. No modo "Traçar percurso", desenhar um traço passando por endereços livres sem agrupá-los previamente: verificar que eles recebem ordem sequencial contígua (`P1, P2...`).
4. Desenhar agrupamentos via laço ("Agrupar") e traçar percurso passando por grupos e endereços isolados misturados: verificar que a numeração segue a ordem contínua do traço.
5. Clicar em "Desfazer último rabisco": verificar que o traço é desfeito e os endereços livres voltam a ser pontos livres sem criar paradas órfãs.
6. Clicar em "Sair do teste": verificar que as paradas criadas e numeradas permanecem no roteiro ativo.

## Desfecho e Validacao Real
- Gates de qualidade executados via `node mentor.mjs task gates TASK-RF-085`:
  - **Tipos (`npm run typecheck`):** Verde (código 0).
  - **Lint (`npm run lint`):** Verde (código 0).
  - **Testes (`npm test`):** Verde (156 arquivos de teste, 1664 testes passando).
  - **Build (`npm run build`):** Verde (código 0, PWA gerado com sucesso).
- Integridade verificada via `node mentor.mjs verificar`: APROVADO sem pendências.

## Feedback do Usuario e Ajustes para Retomada
1. **Diferenciacao conceitual:**
   - *Agrupar*: une enderecos sob uma mesma cor, ancona de veiculo compartilhada e bordas coloridas indicando tipo (verde: residencial, azul: comercial, cinza: indefinido). Nao deve transformar imediatamente em icone quadrado de parada.
   - *Criar parada*: o icone quadrado representa uma parada efetivamente criada (que pode conter 1 ou mais enderecos).
2. **Ancoras filhas individuais na rua desde o inicio:**
   - Todo pino de endereco nasce com um icone filho na rua (circulo menor preto com desenho de carro / roxo) posicionado na via e ligado a base do pino por linha tracejada vermelha.
   - Quando ha agrupamento, esses icones individuais na rua desaparecem e dao lugar a ancora unica do grupo na via.
   - O tracado de percurso deve passar por esses icones de veiculo na rua para gerar a numeracao/parada.
3. **Pausa:**
   - Tarefa pausada a pedido do operador (limite semanal de tokens restante: 3%).

## Cancelamento e aprendizados para a próxima tentativa (07/10/26)

**Decisão do mantenedor:** cancelar a tarefa, apagar o ramo `task/TASK-RF-085` e tentar de novo em outra oportunidade,
começando da `main` atual.

**O que foi feito (só no ramo apagado, commit `87f8508`):**

- Alvos de travessia unificados (`GestureAnchorTarget`, `deriveUnifiedAnchorTargets`): paradas agrupadas e endereços
  livres sob o mesmo id canônico (`stop_${point.id}`).
- Ponto viário de cada endereço livre desenhado no overlay de gestos (Canvas 2D), com tracejado da base do pino até a
  rua (círculo âmbar com borda branca).
- O traçado de percurso cria, sob demanda, paradas unitárias para os endereços livres que cruza e numera tudo na ordem
  do traço. Desfazer o rabisco e limpar o percurso dissolvem só as paradas que o traço criou.
- Os quatro gates passaram antes da pausa (1664 testes). Na retomada, o ramo recebeu 21 commits da `main` (BG-049,
  CHORE-047): os tipos passaram, e o lint só falhou por formatação dos testes do mentor, que era um defeito da `main`.

**Aprendizados quanto ao objetivo** (numerar entregas individuais pelo traçado, sem obrigar a agrupar antes):

1. **O conceito visual vem antes da interação.** O feedback do mantenedor mudou o modelo, não um detalhe:
   - **"Agrupar"** junta os endereços com cor própria, uma âncora de veículo compartilhada e bordas por tipo (verde
     residencial, azul comercial, cinza indefinido). Não vira o quadrado de parada.
   - **"Criar parada"** é o que gera o quadrado, com 1 ou mais endereços.
   - Cada pino nasce com uma âncora filha na rua (círculo pequeno com carro), ligada à base por tracejado vermelho. Ela
     some quando o endereço entra num grupo, e o grupo passa a ter a âncora única dele.
   - O traçado de percurso passa pelas âncoras com carro.

   A implementação tinha seguido outro desenho (ponto âmbar e parada criada direto pelo traço), e o retrabalho seria
   grande. **Na próxima vez:** aprovar primeiro o conceito visual (skill `ui-design`: estados, ícones, cores e o que
   aparece e some), de preferência em protótipo, e só depois codificar o traçado.
2. **Fatiar.** O objetivo tem três partes que se validam separadas: (a) o conceito visual de grupo e de parada, (b) as
   âncoras individuais na rua, (c) o traçado que numera. A tentativa juntou as três numa tarefa e esbarrou no limite
   semanal de tokens no meio.
3. **Partir da `main` atual.** A BG-049 mudou a identidade dos endereços (`addressId`, pino canônico) e o `MapPage.tsx`.
   A âncora individual deve nascer do endereço canônico da BG-049, não do `DeliveryPoint` antigo. O ramo apagado era
   anterior a isso.
4. **Ligações com o resto do plano:** os itens 7a e 7b do multirão de UI (popups e ícones de âncora diferentes entre
   parada agrupada e individual) são o mesmo problema no laboratório. A ergonomia dos gestos da TASK-SPIKE-005 foi
   descartada em 07/10/26 com o ramo do Codex; o rascunho da parada sem numeração imediata foi guardado em
   `docs-mentor/rascunhos/ideias/`.
5. **Aprendizados técnicos que continuam valendo:** manter o id do alvo igual ao id canônico que o reducer gera evita
   tradução entre a geometria da tela e o construtor de rotas. Um overlay em Canvas 2D atualizado por quadro aguenta
   dezenas de endereços sem pesar no DOM do Leaflet.
