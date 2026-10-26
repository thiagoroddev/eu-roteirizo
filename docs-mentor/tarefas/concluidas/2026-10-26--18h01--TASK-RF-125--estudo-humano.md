# TASK-RF-125 · Início obrigatório do traçado de gestos pelo ponto de partida

## Plano Técnico Integral (Implementation Plan)

### 1. Contexto e Motivação
Na experiência de roteirização por gestos no mapa (`subMode === "rail"`), o traçado verde do trilho viário podia ser iniciado em qualquer ponto arbitrário do mapa ao tocar na tela, mesmo sem a definição do ponto de partida do veículo (`startPoint`). Isso permitia a geração de rotas desconectadas da base de saída do entregador e violava o fluxo físico natural da entrega, onde a jornada veicular parte obrigatoriamente do ponto inicial (carro azul).

O operador determinou o seguinte comportamento:
> *"fazer com que para começar a iniciar o traçado verde, primeiro que tenha que determinar o ponto inicial, e depois clicar no ponto de partida"*

### 2. Arquitetura e Decisões Técnicas

1. **Estado sem Ponto de Partida (`startPoint === null` e sem paradas sequenciadas):**
   - No modo Trilho (`subMode === "rail"`), se `startPoint` ainda não foi definido, o início arbitrário do traçado solto é bloqueado.
   - O banner de instrução superior orienta o usuário: `UI_LABELS.GESTURE_ROUTING.INSTRUCTION_SET_START` (*"Toque no mapa para definir o ponto de partida do veículo"*).
   - O primeiro toque no mapa dentro do modo de gestos dispara `onSetStartPoint(latLng)`, invocando o despacho canônico `SET_START` em `src/pages/MapPage.tsx` e fixando o ícone do carro azul na malha.

2. **Estado com Ponto de Partida Definido e Sem Paradas Sequenciadas (`startPoint !== null` e sem paradas confirmadas):**
   - O traçado verde NÃO pode ser iniciado ao tocar em ruas distantes.
   - O banner de instrução superior orienta: `UI_LABELS.GESTURE_ROUTING.INSTRUCTION_START_TAP` (*"Toque no ponto de partida (carro azul) para iniciar o traçado"*).
   - No Canvas 2D, renderiza-se um halo visual pulsante ao redor da coordenada projetada do ponto de partida (`startPoint`), indicando claramente onde iniciar.
   - Ao tocar sobre o ponto de partida (tolerância tátil generosa de ~40px na tela para operação confortável em telas de toque), o cursor viário é inicializado ancorado no ponto de partida (`initRailCursor(startPoint, roadGraph, { startAnchor: startPoint })`).
   - A partir desse toque, o arrasto do dedo conduz o trilho verde pelas vias até as primeiras paradas (`P1`, `P2...`).

3. **Continuidade de Rota com Paradas Sequenciadas Prévias:**
   - Em rotas que já possuem paradas confirmadas (`P1..Pn`), a ancoragem preserva a continuidade a partir do último checkpoint confirmado (`lastStop.vehicleStop`), mantendo a integridade de sequenciamento construída nas etapas anteriores.

4. **Centralização de Labels:**
   - Textos de orientação adicionados a `src/constants/uiLabels.ts` em `UI_LABELS.GESTURE_ROUTING` conforme `ADR-001`.

### 3. Arquivos Modificados e Testes

- `src/constants/uiLabels.ts`: Adição dos rótulos `INSTRUCTION_SET_START` e `INSTRUCTION_START_TAP`.
- `src/components/map/GestureRouteOverlay.tsx`:
  - Novas propriedades `startPoint?: LatLng | null` e `onSetStartPoint?: (coord: LatLng) => void` em `GestureRouteOverlayProps`.
  - Tratamento de toques em `handlePointerDown`: interceptação de definição de partida quando nula e restrição ao raio de 40px da partida quando ativa.
  - Desenho do halo visual de alvo ao redor do ponto de partida no Canvas 2D.
  - Exibição de instruções contextuais dinâmicas.
  - Ancoragem do traçado do trilho (`activeEdge` e `committedPath[0]`) a partir de `startAnchorCoord` (carro azul) em vez do nó de cruzamento upstream (`cFrom`).
- `src/pages/MapPage.tsx`: Repasse de `builderState.startPoint` e `defineStart` para o overlay, e ancoragem de `vehicleRoute` na partida.
- `src/utils/routing/gestureRail.ts`: Propagação de `startAnchor` e `initialT` no `RailCursorState` e bloqueio de recuo upstream na partida.
- `src/utils/routing/gestureCapture.ts`: Início de `buildTraversedSegments` a partir de `startAnchor` para evitar falsas capturas de endereços antes da partida.
- `src/__tests__/components/map/GestureRouteOverlay.test.tsx`:
  - Teste cobrindo definição de partida no primeiro toque quando `startPoint === null`.
  - Teste cobrindo bloqueio de toques distantes e liberação do trilho exclusivamente ao tocar sobre a partida.
  - Teste preservando a ancoragem no último checkpoint quando já houver paradas sequenciadas.

---

## Decisoes tomadas
- **Tolerância de 40px no toque da partida:** Em telas de smartphone em ambiente externo com luz solar, acertar exatamente o centro de um ícone de 24-32px causa frustração. Um raio de 40px (diâmetro de 80px) garante toque confortável e sem fricção.
- **Feedback visual do alvo no Canvas:** Desenhar anel pulsante azul (`#2563eb`) ao redor do ponto de partida enquanto o trilho não foi iniciado para guiar o olhar do operador.
- **Reaproveitamento de `defineStart` de `MapPage`:** Utilizar a mesma função e ação `SET_START` existente no redutor, garantindo que o mapa e os painéis fiquem 100% sincronizados.

## O que nao foi feito, e por que
- **Exigir ponto de partida na ferramenta Laço:** O agrupamento de endereços por laço (`subMode === "lasso"`) independe do ponto de partida, pois apenas agrupa geograficamente os endereços em bolsões de entrega. A partida só é mandatória para calcular o itinerário veicular do trilho verde (`subMode === "rail"`).

## Testes de descoberta
- O início físico do traçado no leito da via (`activeEdge` inicial e `committedPath[0]`) desenhava a partir do nó inicial da aresta do grafo (`cFrom`, no cruzamento anterior do quarteirão). Com a ancoragem física em `startAnchor`, o traçado verde parte estritamente da coordenada da partida, eliminando o falso trecho upstream observado pelo operador.
- O auto-início a partir de `lastStop` só deve rodar quando houver paradas confirmadas; com `startPoint` presente e zero paradas, o início deve aguardar o toque explícito do operador no carro azul.

## Aprendizados
- A separação entre estado de cursor (`railState`) e props sincronizadas no Canvas permite renderizar guias visuais interativas sem sobrecarregar a árvore de elementos do DOM do Leaflet.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Inicie a aplicação com o comando:
   `npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/TASK-RF-125 run dev`
2. Abra uma rota no modo "Meu Roteiro" com o método Gestos ativo.
3. Se não houver ponto de partida definido, entre na ferramenta "2. Trilho (Traçar rota)":
   - Observe a mensagem: *"Toque no mapa para definir o ponto de partida do veículo"*.
   - Toque no mapa: o carro azul deve ser posicionado na coordenada tocada.
4. Agora observe a nova mensagem:
   - *"Toque no ponto de partida (carro azul) para iniciar o traçado"*.
   - Note o halo indicativo ao redor do carro azul.
   - Toque em uma rua distante: o traçado verde NÃO deve iniciar.
   - Toque diretamente sobre o carro azul e arraste pelas ruas: o traçado verde inicia perfeitamente a partir do carro e captura os endereços pelo caminho.

## Desfecho e Validacao Real
1. **Comportamento real observado nos testes e na arquitetura:**
   - Quando `startPoint` é nulo e não há paradas sequenciadas, a ferramenta Trilho exibe *"Toque no mapa para definir o ponto de partida do veículo"* e o primeiro toque no mapa invoca `defineStart` (`SET_START`), inserindo o carro azul na coordenada tocada sem iniciar traçado desconectado.
   - Com o ponto de partida definido, a ferramenta Trilho passa a exibir *"Toque no ponto de partida (carro azul) para iniciar o traçado"* e renderiza um halo azul animado/pulsante ao redor do carro azul no Canvas 2D.
   - Toques distantes do carro azul (> 40px) são rejeitados sem iniciar o cursor nem gerar pernas falsas na malha.
   - Toques sobre o carro azul (tolerância confortável de 40px) inicializam o cursor viário perfeitamente ancorado na coordenada de partida (`initRailCursor` com `startAnchor`), permitindo arrastar o trilho verde de forma contínua até os endereços e grupos de entrega.
   - **Correção da ancoragem física na via:** Identificou-se pelas imagens enviadas pelo operador que a renderização do leito ativo (`activeEdge`) e o cálculo de segmentos percorridos (`buildTraversedSegments`) utilizavam o nó do cruzamento inicial do quarteirão (`cFrom`), fazendo com que o traçado verde desenhasse a partir da esquina anterior à posição do carro. A ancoragem foi corrigida em `GestureRouteOverlay.tsx`, `gestureRail.ts`, `gestureCapture.ts` e `MapPage.tsx` para que tanto a renderização em tempo real quanto os segmentos faturados partam estritamente de `startAnchor`, eliminando o trecho verde indesejado antes do clique.
   - Em rotas que já possuem paradas sequenciadas (`P1..Pn`), a continuidade por checkpoint a partir de `lastStop.vehicleStop` é preservada sem regressão.

2. **Armadilhas técnicas, peculiaridades de ambiente e UX:**
   - *Projeção de aresta vs. ponto de partida no meio da quadra:* Arestas do grafo viário do OSM ligam cruzamentos (`from` a `to`). Quando um veículo parte do meio da rua, a perna física inicia na projeção de `startPoint` e se estende no sentido do fluxo, nunca cobrindo o trecho upstream entre a esquina anterior e o veículo.
   - *Tolerância tátil:* Na operação em smartphones em campo, acertar exatamente o centro de um pino de mapa com o dedo causa falsos negativos; a tolerância de 40px de raio de hit test garante disparo fluido e confortável.
   - *Sincronismo de ponteiro via `railStateRef`:* O uso do `railStateRef` sincronizado evita a perda de eventos `pointermove` imediatos no mesmo gesto de início de arrasto, eliminando engasgos entre o toque no carro e o início da linha verde.

3. **Desfecho dos gates:**
   - `tipos`: APROVADO (`tsc -b`).
   - `lint`: APROVADO (`eslint .`).
   - `build`: APROVADO (`vite build`).
   - `testes`: Suíte direcionada com 98 testes aprovados (17 em `GestureRouteOverlay.test.tsx` e 81 em `MapPage.test.tsx`), e critérios 0, 1 e 2 plenamente evidenciados via `node mentor.mjs task criterio`.
   - Revisão leve registrada com 0 achados bloqueantes. Conclusão técnica apta para fechamento.
