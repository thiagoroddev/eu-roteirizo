# TASK-RF-116 · Overlay canvas 60fps no mapa e integração em Meu roteiro

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-16--epico-prototipo-pwa-de-roteirizacao-por-.md
<!-- mentor:plano:inicio sha256="7f6acd1e9350864e94aa4d520ae881c49da63a044466dd88cdf4b4d6340f24b7" -->

# Épico: Protótipo PWA de Roteirização Manual por Gestos (Laço Livre + Trilho Rígido na Via)

Rascunho aberto em 16/10/26 17:02.

Status: **rascunho de planejamento prévio (Nível 1)**. Consolida e evolui os estudos de [`../ideias/2026-10-02--desenho-por-gestos-e-sensacao-de-jogo.md`](../ideias/2026-10-02--desenho-por-gestos-e-sensacao-de-jogo.md) e [`../ideias/2026-10-02--roteirizacao-manual-por-gestos.md`](../ideias/2026-10-02--roteirizacao-manual-por-gestos.md) sob as diretrizes da [`./2026-09-14--base-final-motor-e-app-mobile.md`](./2026-09-14--base-final-motor-e-app-mobile.md). Este documento serve de especificação técnica base para a IA que executará as fatias no PWA atual, sem autorizar execução automática sem Portão 1 nas respectivas tarefas.

---

## 1. Problema de Fundo e Evolução Conceitual

### 1.1. O Problema Real
No fluxo atual do modo **Meu roteiro**, o entregador monta as paradas tocando endereço por endereço, o que força um pensamento sequencial míope. Tentativas anteriores de prototipar desenho na tela revelaram dois comportamentos distintos:
1. **O desenho circular livre (Laço / *Lasso*) funcionou bem:** como os pontos de entrega ficam espalhados nos lotes e calçadas, cercá-los com um traço fechado livre é natural e rápido para formar grupos (*Park-and-Loop*).
2. **O desenho livre do traçado da rota falhou na experiência:** deixar o usuário desenhar um traço livre pela tela gerava um "rabisco torto" por cima de quarteirões. Mesmo quando cumpria a função de ordenar os grupos, passava sensação amadora. Além disso, delegar um rabisco livre ao *map matching* tradicional faz o roteador inventar voltas silenciosas no quarteirão quando o dedo passa numa contramão, quebrando a percepção de controle direto.

### 1.2. A Solução: *Graph-Constrained Direct Manipulation* (Cursor em Trilho Rígido)
Em vez de desenhar um rabisco livre e tentar encaixá-lo nas ruas depois, o traçado da rota passa a operar como um **Cursor Preso em Trilho Dirigido** (mecânica consagrada em jogos como *The Witness* e *Mini Metro*):
- **A linha nunca sai de dentro da rua:** desde o primeiro frame, o traçado é renderizado exclusivamente sobre a geometria das arestas do `RoadGraph` (`src/utils/routing/graph.ts`), perfeitamente reto entre os vértices da via e com espessura que preenche a caixa da rua.
- **O dedo funciona como guia magnética (*magnetic leash*):** o usuário puxa a ponta da linha pelas ruas. Desvios laterais do dedo dentro da tolerância (~36px) são absorvidos sem entortar a linha.
- **Bloqueio físico imediato em Calçada ou Contramão:** se o usuário forçar o dedo para fora da via (calçada/lote sem esquina) ou tentar entrar numa rua em sentido proibido (contramão, conversão proibida no OSM ou via fechada a veículos), **a linha não avança nem dá volta automática no quarteirão**. Ela permanece imóvel no cruzamento/eixo e responde com um **feedback visual e tátil de resistência** (trepidação elástica curta na ponta + sinalização de bloqueio), transmitindo claramente por que aquele movimento não é permitido.
- **Retração natural (Borracha):** puxar o dedo de volta por cima da própria linha recém-traçada recolhe o caminho suavemente (mesmo em rua de mão única, pois voltar pelo próprio rastro é desfazer, não trafegar na contramão).

---

## 2. Alternativas Profissionais Consideradas

| Alternativa | Descrição | Vantagens | Custos / Por que foi descartada ou escolhida |
| :--- | :--- | :--- | :--- |
| **1. Traço livre + Map Matching pós-gesto** (`trace_route` / HMM Viterbi) | Usuário rabisca livremente na tela; ao soltar o dedo, o motor encaixa na malha. | Fácil de capturar na UI. | **Descartada.** Produz rabisco torto durante o gesto e faz desvios de quarteirão silenciosos em contramão. |
| **2. Traço livre + Encaixe progressivo atrasado** | O dedo desenha livre e a linha atrás dele gruda nas ruas após ~100ms. | Melhor que pós-gesto. | **Descartada.** A ponta sob o dedo ainda parece um rabisco solto e salta entre ruas paralelas. |
| **3. Cursor em Trilho Rígido no Grafo (`Graph-Constrained Cursor`) + Laço Livre** *(Escolhida)* | Laço livre apenas para agrupar; linha de rota 100% restrita às arestas dirigidas do `RoadGraph` em tempo real, com bloqueio ativo em contramão/calçada. | Linha sempre perfeita dentro da rua; zero ambiguidade de contramão; cálculo levíssimo ($O(\text{grau do nó})$ por frame); 100% portável para React Native. | Exige tratar micro-segmentos do OSM (*lookahead* curto) e oclusão do dedo (*magnetic leash*). |

---

## 3. Estratégia de Portabilidade: PWA Agora → React Native Depois

O produto final será **React Native + TypeScript + MapLibre Native + React Native Skia** (conforme `./2026-09-14--base-final-motor-e-app-mobile.md`). O PWA atual em React + Leaflet serve para validar a mecânica e a ergonomia no celular antes da migração.

Para evitar retrabalho, a arquitetura deste épico impõe **separação estrita em duas camadas**:

1. **Camada 1 — Núcleo Geométrico e Máquina de Estados Pura (`src/utils/routing/gesture*.ts`):**
   - **Zero dependência de DOM, Leaflet, Canvas ou React.**
   - Opera apenas sobre `LatLng`, `ScreenPoint { x: number; y: number }`, `RoadGraph` (`src/utils/routing/graph.ts`) e `DeliveryPoint` (`src/types/routing.ts`).
   - **Reuso no React Native:** estes arquivos `.ts` serão copiados integralmente para o app mobile (rodando em Worklet/UI Thread com Skia).
2. **Camada 2 — Adaptador de Renderização e Entrada no PWA (`src/components/map/GestureRouteOverlay.tsx`):**
   - Usa um `<canvas>` HTML5 2D sobreposto ao container do Leaflet em `src/components/RouteMap.tsx`, `Pointer Events` (1 dedo desenha, 2 dedos liberam pan/zoom do mapa) e `requestAnimationFrame` a 60fps.
   - No futuro app React Native, apenas esta casca será substituída por `<Canvas>` do `@shopify/react-native-skia` + `Gesture.Pan()` do `react-native-gesture-handler` + `expo-haptics`.

---

## 4. Especificação Técnica do Núcleo (Para a IA Executora)

### 4.1. Módulo 1: Agrupamento por Laço Livre (`src/utils/routing/gestureLasso.ts`)
- **Entrada:** sequência de pontos `LatLng[]` (ou `ScreenPoint[]`) desenhados pelo usuário + lista de `DeliveryPoint[]` do romaneio.
- **Regras:**
  1. **Detecção de fechamento:** o laço fecha quando a ponta final chega a $\le 40\text{px}$ do início ou quando o usuário solta o dedo tendo percorrido um perímetro mínimo e cercado ao menos 1 ponto.
  2. **Simplificação:** aplicar redução leve de pontos colineares (distância mínima de `4px` entre amostras) para manter o polígono limpo.
  3. **Teste de Ponto no Polígono (*Ray-Casting*):** função pura `isPointInPolygon(point: LatLng, polygon: LatLng[]): boolean` sem adicionar dependências externas pesadas.
  4. **Operações de Grupo:**
     - Cercar pontos órfãos cria um grupo candidato (`LassoGroup`).
     - Começar o laço dentro de um grupo existente e englobar novos pontos **soma** esses pontos ao grupo existente.
     - Tocar individualmente num endereço dentro do grupo remove/adiciona o ponto.

### 4.2. Módulo 2: Cursor em Trilho Rígido na Via (`src/utils/routing/gestureRail.ts`)

#### Índice de Arestas Reversas (`RailGraphIndex`)
Em `src/utils/routing/graph.ts`, ruas de mão única criam aresta apenas na direção permitida (`adj.get(u)` contém `u -> v`, mas `adj.get(v)` não contém `v -> u`).
Para que o trilho saiba diferenciar **"contramão"** de **"calçada/parede sem rua"**, `createRailGraphIndex(graph: RoadGraph)` deve pré-computar um mapa leve `incomingByNode: Map<NodeId, Edge[]>` (ou pares `{ from: NodeId, edge: Edge }`) quando o grafo é carregado:
- Se o usuário está no nó `v` e puxa o dedo na direção geométrica do nó `u`:
  - Se `v -> u` está em `graph.adj.get(v)`: **via existe no sentido do movimento** (verificar restrições).
  - Se `v -> u` **não** está em `graph.adj.get(v)`, mas `u -> v` está em `incomingByNode.get(v)`: **CONTRAMÃO (`BLOCKED_WRONG_WAY`)!**
  - Se não há nem aresta de saída nem de entrada alinhada ao vetor do dedo: **FORA DA VIA / CALÇADA (`BLOCKED_CURB`)!**

#### Máquina de Estados do Cabeçote (`RailCursorState`)
```ts
export type RailFeedbackStatus =
  | "IDLE"
  | "ADVANCING"
  | "RETRACTING"
  | "BLOCKED_WRONG_WAY"
  | "BLOCKED_TURN"
  | "BLOCKED_NO_MOTOR_VEHICLE"
  | "BLOCKED_CURB";

export interface RailSegment {
  from: NodeId;
  to: NodeId;
  wayId?: number;
  wayName: string;
  distanceMeters: number;
}

export interface RailCursorState {
  /** Pilha ordenada de segmentos de rua já percorridos pelo traço. */
  committedPath: RailSegment[];
  /** Aresta ativa onde a ponta da linha está posicionada (t em [0, 1]). */
  activeEdge: {
    from: NodeId;
    to: NodeId;
    t: number;
    point: LatLng;
  } | null;
  /** Estado atual para feedback visual e tátil na UI. */
  status: RailFeedbackStatus;
  /** Direção (unit vector ou LatLng) para onde o usuário está forçando durante um bloqueio. */
  blockedAttemptVector: { dLat: number; dLng: number; reasonLabel: string } | null;
}
```

#### As 5 Regras de Transição em `stepRailCursor(state, pointerLatLng, railIndex, options)`
1. **Ancoragem Inicial:** o trilho nasce a partir de `startPoint` do roteiro (encaixado na aresta mais próxima via `matchToGraph` de `src/utils/routing/match.ts`) ou da ponta final (`activeEdge.point`) quando o usuário retoma o traço pela alça de continuação.
2. **Deslizamento Reto na Quadra (`0 < t < 1`):**
   - Projeta `pointerLatLng` sobre a aresta ativa `from -> to` usando `projectPointOnSegment` (`src/utils/routing/match.ts`).
   - **Guia Magnética (*Magnetic Leash*):** enquanto a distância perpendicular `proj.distance` estiver dentro do corredor de tração (`options.leashRadiusMeters`, derivado de ~36px no zoom atual), `t` avança ou recua suavemente em `[0, 1]` e a linha desenhada permanece **100% reta sobre o segmento `from -> to`**.
   - Se o dedo puxar perpendicularmente para fora de `leashRadiusMeters` no meio da quadra (tentando subir na calçada/casas onde não há esquina), `t` congela onde está e `status` passa para `"BLOCKED_CURB"`.
3. **Decisão em Cruzamento (`t === 1` no nó `v`) e Bloqueios:**
   - Calcula o ângulo/alinhamento entre o vetor do dedo $(\text{pointer} - \text{coord}(v))$ e todas as arestas incidentes em `v` (saídas em `adj.get(v)` e entradas proibidas em `incomingByNode.get(v)`).
   - **Borracha / Retração (`RETRACTING`):** se a aresta mais alinhada ao dedo for o inverso do último segmento de `committedPath` (`v -> u`), o usuário está voltando por cima da própria linha. Desempilha (`pop`) o segmento e recua `t` de `1` para `0` em `u -> v`, com `status = "RETRACTING"`. **Nunca tratar retração do próprio caminho como contramão.**
   - **Contramão (`BLOCKED_WRONG_WAY`):** se a aresta mais alinhada ao dedo (dentro de um cone de $\le 55^\circ$) for exclusivamente uma aresta de entrada `u -> v` (sem saída `v -> u`), trava o cabeçote em `v` (`t = 1`), define `status = "BLOCKED_WRONG_WAY"` e preenche `blockedAttemptVector` na direção de `u` com `reasonLabel: "Contramão"`.
   - **Conversão Proibida (`BLOCKED_TURN`) ou Via Exclusiva (`BLOCKED_NO_MOTOR_VEHICLE`):** se `v -> w` existe em `adj.get(v)`, mas `isTurnAllowed` / `advanceWayRestriction` (`src/utils/routing/graph.ts`) reprovar a manobra ou `edge.noMotorVehicle === true`, trava em `v` com o respectivo status e rótulo (`"Conversão proibida"` / `"Acesso fechado a veículos"`).
   - **Avanço Válido (`ADVANCING`):** se `v -> w` é permitida, empilha `u -> v` em `committedPath` e transfere `activeEdge` para `v -> w`.
4. **Avanço Rápido por Múltiplos Segmentos (*Corridor Multi-hop Lookahead*):**
   - No OSM, uma mesma avenida reta possui vários nós intermediários próximos. Se num único frame o dedo já estiver a 2 ou 3 segmentos à frente na mesma direção, `stepRailCursor` avança iterativamente (até `MAX_HOPS_PER_FRAME = 6`) enquanto cada próximo segmento estiver dentro do corredor do dedo e for permitido. Se encontrar um bloqueio no 3º segmento, avança até o 2º e trava exatamente na entrada do 3º com o feedback de bloqueio.

### 4.3. Módulo 3: Captura Magnética de Grupos e Âncoras (`src/utils/routing/gestureCapture.ts`)
- Conforme o cabeçote do trilho avança pela aresta `u -> v`, verifica os grupos criados pelo Laço (e/ou pontos órfãos se configurado) cuja fronteira esteja a uma distância $\le r_{60}$ (ou raio de captura calibrável) da aresta percorrida.
- Quando capturado:
  1. Atribui ao grupo o próximo número de parada (`order: 1, 2, 3...`).
  2. Determina a **âncora do veículo (`vehicleStop`)** sobre a própria aresta `u -> v` percorrida pelo trilho, escolhendo o ponto `point` do segmento que minimiza a distância de caminhada até a semente do grupo (reutilizando `projectPointOnSegment` de `match.ts` e a ordenação de `walkOrder.ts`).
  3. Se o usuário recuar a linha (`RETRACTING`) passando de volta por cima do ponto de captura, o grupo é **descapturado** automaticamente e volta ao estado pendente ("faltam N"), renumerando os seguintes.

---

## 5. Especificação de UI e Feedback ("Sensação de Jogo" no Canvas 2D)

O componente `src/components/map/GestureRouteOverlay.tsx` renderiza sobre o Leaflet em `requestAnimationFrame`:

1. **Linha de Preenchimento da Rua (Trilho):**
   - Traço contínuo com `lineCap = "round"`, `lineJoin = "round"`, largura escalada com o zoom (`routeLineWeightForZoom`, preenchendo o leito da rua, ex.: `10px` a `18px` em zooms de rua), cor neon de destaque (`ROTEIRO_ACCENT` / verde-ciano com leve brilho externo) e setas internas discretas indicando o sentido do fluxo.
2. **Alça da Ponta Ativa (*Handle*):**
   - Círculo pulsante na ponta de `activeEdge.point` que permite soltar o dedo, mover o mapa com 2 dedos e puxar novamente a partir dali.
3. **Animação de Resistência quando Bloqueado (`BLOCKED_*`):**
   - A linha principal permanece **100% imóvel** no nó/ponto válido.
   - Uma "ponta de tensão" curta (máx. `12px` na direção de `blockedAttemptVector`) sofre uma oscilação transversal rápida ($\Delta_{\perp} = 3.5\text{px} \cdot \sin(50 t)$, efeito de "negar com a cabeça" / *shake*) na cor âmbar/vermelho (`#EF4444` / `#F59E0B`).
   - Em `BLOCKED_CURB` (forçando para a calçada), desenha um batente tracejado paralelo à borda da rua ("parede de meio-fio") do lado forçado.
   - Em `BLOCKED_WRONG_WAY` / `BLOCKED_TURN`, exibe uma pílula flutuante compacta ao lado da ponta (`⛔ Contramão` ou `🚫 Conversão proibida`) e aciona `navigator.vibrate?.([15, 35, 20])` (com *cooldown* de 400ms para não vibrar sem parar).

---

## 6. Requisitos do Processo Mentor (ADRs, Reuso, Habilidades e Avaliação)

### 6.1. Decisões Arquiteturais Aplicáveis (`plano.decisoes_aplicaveis`)
- **ADR-001 (Idioma único e `UI_LABELS`):** todo o código, tipos e comentários em inglês; todos os textos de interface (botões de modo Laço/Trilho, pílulas `"Contramão"`, `"Conversão proibida"`, `"Fora da via"`) centralizados em `src/constants/uiLabels.ts`.
- **ADR-002 (Roteamento local OSM com grafo dirigido):** o trilho consome diretamente `RoadGraph`, onde mão única e restrições de conversão (`TurnRestrictions`) governam as transições.
- **ADR-004 (shadcn/ui e Tailwind):** a barra flutuante de ferramentas de gesto (alternar *Laço*, *Trilho*, *Desfazer*, *Concluir*) usa `<Button>` e `<Badge>` de `src/components/ui/`.
- **ADR-006 (Identidade Neon Flux):** cores semânticas de rota, alerta e superfície alinhadas aos tokens do mapa.
- **ADR-009 (Interoperabilidade Original x Meu roteiro):** o modo de gestos opera dentro de **Meu roteiro** e consolida paradas reais (`RouteStop[]`) no `routeBuilderReducer` (`src/utils/routing/builder.ts`).
- **ADR-013 (Testes sem rede real):** todos os testes unitários e de componente usam grafos sintéticos determinísticos em memória, sem chamadas Overpass.

### 6.2. Inventário de Reuso (`plano.reuso`)
- **Existentes reutilizados:**
  - `src/utils/routing/graph.ts` (`RoadGraph`, `Edge`, `NodeId`, `isTurnAllowed`, `advanceWayRestriction`)
  - `src/utils/routing/match.ts` (`projectPointOnSegment`, `nearestEdge`, `matchToGraph`)
  - `src/utils/routing/aStar.ts` (`turnAngle`, `aStar`)
  - `src/utils/routing/geo.ts` (`haversine`)
  - `src/utils/routing/walkOrder.ts` (`nearestFirstOrder`)
  - `src/utils/routing/builder.ts` (`routeBuilderReducer`, `RouteBuilderAction`)
  - `src/hooks/useRoadGraph.ts` (malha cacheada em IndexedDB pronta em memória)
  - `src/components/RouteMap.tsx` e `src/components/ui/button.tsx`
- **Artefatos novos propostos (com justificativa de proporcionalidade):**
  - `src/utils/routing/gestureLasso.ts` — lógica pura de polígono fechado e *point-in-polygon* para agrupamento livre.
  - `src/utils/routing/gestureRail.ts` — máquina de estados pura do cursor em trilho rígido sobre `RoadGraph`, índice reverso de contramão, *lookahead* e retração.
  - `src/utils/routing/gestureCapture.ts` — captura e descaptura de grupos ao longo do trilho e cálculo da âncora na aresta percorrida.
  - `src/components/map/GestureRouteOverlay.tsx` — camada `<canvas>` 60fps sobre o Leaflet + barra de ferramentas do modo de gestos.

### 6.3. Cobertura de Habilidades (`plano.habilidades`)
- **Planejamento:** `planejamento`, `roteirizacao-geoespacial`, `ui-design`, `consistencia-do-projeto`.
- **Execução:**
  - Fatia 1: `roteirizacao-geoespacial`, `avaliacao-algoritmos-de-rota`, `test-design` (padrões `docs-mentor/padroes-de-stack/typescript.md` e `vitest.md`).
  - Fatia 2: `ui-design`, `referencia-para-react`, `test-design` (padrões `react.md`, `leaflet.md`, `tailwind.md`).
  - Fatia 3: `roteirizacao-geoespacial`, `ui-design`, `test-design`.

### 6.4. Proporcionalidade e Avaliação Multidimensional (`plano.avaliacao`)
- **Proporcionalidade:** pediu-se validar no PWA a roteirização por gestos (laço livre para agrupar + linha reta presa à rua com bloqueio físico em contramão/calçada) preparando o terreno para o React Native; propõem-se 3 módulos puros em `src/utils/routing/` e 1 componente de overlay `<canvas>` em `src/components/map/`, divididos em 3 fatias enxutas, porque isolar a matemática pura do adaptador visual permite testar todas as regras de grafo em Vitest sem navegador e reaproveitar 100% do motor no futuro app mobile.
- **Avaliação do Planejamento:** Tamanho `M` · Complexidade `Alta` · Dimensão dominante `profundidade_raciocinio` · Perfil `avancado` · Effort `alto`.
- **Avaliação da Execução Global:** Tamanho `G` (dividido em 3 fatias `M` sequenciais) · Complexidade `Alta` · Dimensão dominante `profundidade_raciocinio` (Fatia 1) e `validacao_discriminatoria` (Fatias 2 e 3) · Perfil `avancado` · Effort `alto`.

---

## 7. Plano de Execução em 3 Fatias (Ondas)

> **Instrução para a IA executora:** cada fatia abaixo deve ser criada como tarefa formal (`node mentor.mjs task nova`), executada em worktree isolada conforme o fluxo do `AGENTS.md` e validada com TDD (teste vermelho antes da implementação). Os arquivos de produção de cada fatia são disjuntos ou evolutivos em sequência estrita (`1 > 2 > 3`).

### Fatia 1 · Núcleo Puro de Gestos: Laço Livre e Cursor em Trilho no Grafo
- **Escopo (`plano.muda`):**
  - `src/utils/routing/gestureLasso.ts` (novo)
  - `src/utils/routing/gestureRail.ts` (novo)
  - `src/__tests__/utils/routing/gestureLasso.test.ts` (novo)
  - `src/__tests__/utils/routing/gestureRail.test.ts` (novo)
- **O que implementar:**
  1. `gestureLasso.ts`: simplificação de polígono, detecção de fechamento de laço, `isPointInPolygon` (ray-casting) e fusão/remoção de pontos em grupos (`LassoGroup`).
  2. `gestureRail.ts`: `createRailGraphIndex(graph)` para indexar arestas de entrada (`incomingByNode`) e `stepRailCursor(state, pointerLatLng, railIndex, options)` cobrindo:
     - Deslizamento reto ao longo da aresta ativa dentro da guia magnética (`leashRadiusMeters`).
     - Bloqueio lateral de calçada (`BLOCKED_CURB`) quando puxado ortogonalmente sem esquina.
     - Transição de cruzamento para aresta permitida (`ADVANCING`) e *lookahead* de até 6 micro-segmentos alinhados no corredor.
     - Bloqueio cravado no cruzamento ao tentar entrar em contramão (`BLOCKED_WRONG_WAY`), conversão proibida (`BLOCKED_TURN`) ou via fechada a carros (`BLOCKED_NO_MOTOR_VEHICLE`), preenchendo `blockedAttemptVector`.
     - Retração contínua (`RETRACTING`) ao puxar o dedo de volta sobre o último segmento de `committedPath`, mesmo em via de mão única.
- **Critérios de Aceite (TDD em Vitest):**
  - Grafo sintético com rua de mão única `A -> B -> C`, transversal proibida `B -> D` (contramão `D -> B`) e restrição `no_left_turn` `A -> B -> E`:
    - Puxar `A -> B -> C` avança em 1 frame (lookahead) e mantém a geometria exata `A-B-C`.
    - Forçar de `B` para `D` mantém o cabeçote imóvel em `B` e retorna `status: "BLOCKED_WRONG_WAY"`.
    - Forçar de `B` para `E` mantém o cabeçote imóvel em `B` e retorna `status: "BLOCKED_TURN"`.
    - Puxar de `C` de volta para `B` e `A` recolhe `committedPath` com `status: "RETRACTING"` sem acusar contramão.
    - Puxar perpendicularmente no meio de `A -> B` trava `t` e retorna `status: "BLOCKED_CURB"`.

### Fatia 2 · Captura Magnética de Grupos e Consolidação em Paradas (`gestureCapture` + `builder`)
- **Depende de:** Fatia 1.
- **Escopo (`plano.muda`):**
  - `src/utils/routing/gestureCapture.ts` (novo)
  - `src/utils/routing/builder.ts` (adicionar ação em lote `APPLY_GESTURE_ROUTE` ou criação ordenada de paradas a partir dos grupos capturados)
  - `src/__tests__/utils/routing/gestureCapture.test.ts` (novo)
  - `src/__tests__/utils/routing/builder.test.ts` (novos casos)
- **O que implementar:**
  1. `gestureCapture.ts`: monitora a passagem de `committedPath` + `activeEdge` a uma distância $\le r_{60}$ do contorno/pontos de cada `LassoGroup`.
  2. Ao capturar um grupo, calcula a melhor posição de `vehicleStop` sobre a própria aresta do trilho (`u -> v`) mais próxima do grupo e gera a ordem de visita a pé via `nearestFirstOrder` (`src/utils/routing/walkOrder.ts`).
  3. Ao retrair o trilho (`RETRACTING`) antes do segmento que capturou o grupo, remove a captura e renumera a sequência restante.
  4. Ação no `routeBuilderReducer` para converter os grupos capturados e ordenados pelo trilho em `RouteStop[]` dentro de `RouteBuilderState`.
- **Critérios de Aceite (TDD em Vitest):**
  - Passar o trilho por 3 grupos formados por laço atribui ordens `P1, P2, P3` com `vehicleStop` cravado na rua percorrida.
  - Recuar o trilho desfaz `P3` e mantém `P1, P2`.
  - Nenhum endereço fora dos grupos capturados é descartado silenciosamente (permanecem como órfãos/"faltam N").

### Fatia 3 · Overlay `<canvas>` 60fps no Mapa, Feedback Visual/Tátil e Integração em `Meu Roteiro`
- **Depende de:** Fatias 1 e 2.
- **Escopo (`plano.muda`):**
  - `src/constants/uiLabels.ts` (rótulos do modo de desenho e avisos de bloqueio)
  - `src/components/map/GestureRouteOverlay.tsx` (novo)
  - `src/components/RouteMap.tsx` (encaixe do overlay e repasse da instância/projeção do mapa quando em modo de gestos)
  - `src/pages/MapPage.tsx` (botão de ativação do modo Desenho por Gestos dentro de *Meu roteiro*)
  - `src/__tests__/components/map/GestureRouteOverlay.test.tsx` (novo)
- **O que implementar:**
  1. Barra de controle enxuta (shadcn `<Button>` / `<Badge>`) no modo **Meu roteiro**: alternar entre **1. Laço (Agrupar)** e **2. Trilho (Guiar Rota)**, contador `"Faltam N"`, botão *Desfazer* e *Aplicar ao Roteiro*.
  2. Arbitragem de ponteiros no `<canvas>`: 1 dedo desenha no canvas (`setPointerCapture`); 2 dedos simultâneos cancelam o traço ativo do frame e delegam pan/zoom ao Leaflet.
  3. Renderização 60fps em `requestAnimationFrame`:
     - Contornos dos grupos criados por laço com badge de contagem.
     - Linha espessa do trilho preenchendo o centro exato das ruas percorridas + alça pulsante na ponta para continuar o traço após levantar o dedo.
     - Efeito de bloqueio quando `status` for `BLOCKED_WRONG_WAY`, `BLOCKED_TURN` ou `BLOCKED_CURB`: ponta principal imóvel, trepidação senoidal na ponta de tensão, pílula `⛔ Contramão` / `🚫 Conversão proibida` / meio-fio aceso e pulso em `navigator.vibrate`.
- **Roteiro de Validação Manual (Smoke em Aparelho Real / Navegador):**
  1. Importar um romaneio real, abrir o mapa em **Meu roteiro** e ativar o modo de gestos.
  2. Com 1 dedo no submodo **Laço**, circular 3 conjuntos de pontos para formar 3 grupos; usar 2 dedos para mover o mapa.
  3. Alternar para **Trilho** e puxar a linha pela rua: verificar que a linha é 100% reta acompanhando o desenho da via e preenchendo a rua, sem rabiscos tortos.
  4. Forçar o dedo para cima das casas/calçada e contra uma rua de mão única: verificar que a linha fica imóvel no lugar e exibe a vibração visual + aviso de bloqueio (`Contramão` / `Fora da via`).
  5. Passar a linha perto dos 3 grupos, observar o efeito ímã numerando `1, 2, 3` e voltar com o dedo sobre o último trecho para ver a linha recolher e desfazer a parada `3`.

---

## 8. Destino

Planejamento de épico pronto para ser fatiado em tarefas formais (`TASK-RF-...` ou `TASK-SPIKE-...`) via `node mentor.mjs task nova` quando o mantenedor autorizar o início da implementação.

<!-- mentor:plano:fim -->

---

# Plano de Implementação Técnica · Fatia 3 (TASK-RF-116)

## 1. Visão Geral e Responsabilidades
Esta tarefa implementa a **Fatia 3 (final) do Épico TASK-RF-113** (`RF-78`), concretizando a interface interativa do protótipo de roteirização manual por gestos.

- **Módulo `src/components/map/GestureRouteOverlay.tsx`:**
  - Overlay `<canvas>` 2D a 60fps sobreposto ao Leaflet.
  - Arbitragem de ponteiros (1 dedo desenha, 2 dedos simultâneos liberam pan/zoom do Leaflet).
  - Traçado e visualização dos grupos de laço com badges de contagem.
  - Cursor em trilho rígido na via com alça pulsante na ponta ativa.
  - Animação de resistência nos bloqueios (`BLOCKED_WRONG_WAY`, `BLOCKED_TURN`, `BLOCKED_CURB`) com vibração tátil e pílula flutuante informativa.
  - Barra de controle flutuante: alternar entre *Laço (Agrupar)* e *Trilho (Traçar rota)*, contador *Faltam N*, botões *Desfazer*, *Aplicar ao roteiro* e *Fechar*.
- **Módulo `src/components/RouteMap.tsx`:**
  - Encaixe do overlay sobre o container do mapa Leaflet e repasse da instância do mapa.
- **Módulo `src/pages/MapPage.tsx`:**
  - Botão de ativação do modo de gestos no *Meu roteiro*.
  - Callback de consolidação de paradas via ação `APPLY_GESTURE_STOPS` no `routeBuilderReducer`.

## 2. Mudanças Arquiteturais e Arquivos
- `src/constants/uiLabels.ts` (rótulos centralizados do modo de gestos)
- `src/components/map/GestureRouteOverlay.tsx` (novo)
- `src/components/RouteMap.tsx` (modificado)
- `src/pages/MapPage.tsx` (modificado)
- `src/__tests__/components/map/GestureRouteOverlay.test.tsx` (novo)

## 3. Critérios de Aceite
1. `GestureRouteOverlay` alterna entre submodos Laço e Trilho e arbitragem de ponteiros permite desenho com 1 dedo e pan com 2 dedos.
2. Submodo Laço agrupa pontos livres cercados gerando `LassoGroup` com polígono e centroide.
3. Submodo Trilho manipula cursor guiado no grafo viário exibindo feedback de bloqueio e capturando grupos.
4. Botão Aplicar consolida grupos capturados no `routeBuilderReducer` e encerra o modo de gestos.

---

## Desfecho e Validação Real

### 1. Comportamento Observado e Entregas
- Implementada a camada visual e interativa completa para desenho manual de rotas por gestos em `src/components/map/GestureRouteOverlay.tsx`:
  - Canvas HTML5 2D sobreposto ao mapa Leaflet com renderização fluida a 60fps em `requestAnimationFrame`.
  - Arbitragem de ponteiros: 1 dedo desenha na tela com `Pointer Events` e captura de ponteiro; 2 dedos simultâneos liberam pan/zoom nativo do Leaflet.
  - Submodo Laço: desenho livre de polígonos fechados agrupando endereços de entrega com contorno neon cyan, preenchimento translúcido e badge de contagem no centroide.
  - Submodo Laço sem numeração artificial:
    - Agrupamento visual por paleta vibrante de cores distintas (Cyan, Violeta, Rosa, Âmbar, Azul, Esmeralda).
    - O marcador central de cada grupo exibe um ponto colorido sem número (`order`), deixando a numeração de paradas exclusivamente a cargo do traçado do trilho (`P1`, `P2`...).
  - Submodo Trilho com tolerância a esquinas fluida e checkpoint de partida:
    - O cursor magnético desliza rigidamente pelo leito da via (`RoadGraph`), prevenindo saída para meio-fio/calçada no meio da quadra.
    - Ao se aproximar de cruzamentos (zona expandida para $\le 55\text{m}$), a função `evaluateIntersectionCandidates` prioriza transição imediata para ramos permitidos alinhados com o puxar do dedo/mouse, eliminando a rigidez e dificuldade de curva em esquinas.
    - Checkpoint automático: ao alternar para o Trilho, se já existirem paradas criadas no roteiro, o cursor inicia ancorado no `vehicleStop` da última parada existente, permitindo continuar o roteiro sem recomeçar do zero.
    - Bloqueio físico e tátil em contramão (`BLOCKED_WRONG_WAY`), conversão proibida (`BLOCKED_TURN`) e calçada (`BLOCKED_CURB`) com oscilação de tensão senoidal na ponta do traço e alertas visuais.
  - Acessibilidade visual imediata e limpa no mapa (Affordances no Canvas):
    - Setas verdes neon brilhantes (`#10B981`) projetadas a partir dos cruzamentos indicando os ramos de conversão permitidos.
    - Sinais oficiais de ⛔ (círculo vermelho com barra horizontal branca) exibidos exclusivamente na boca de vias veiculares em contramão, filtrando calçadas, escadas, caminhos de pedestres e o sentido de onde o veículo acabou de vir.
    - Chevrons direcionais discretos de fluxo ao longo do leito da via ativa.
    - Legenda sutil posicionada no canto inferior direito, sem obstruir as vias ou centros de interesse.
  - Acompanhamento automático de câmera (Edge Panning e Auto-zoom):
    - O mapa desliza suavemente a 60fps (`map.panBy`) quando o ponteiro/dedo se aproxima das bordas da tela (margem de 85px), permitindo traçar rotas por múltiplos quarteirões sem soltar o traço ou precisar de pan manual.
    - Ajuste automático de zoom inicial para o nível 16 ao abrir o modo de gestos, garantindo enquadramento ideal das vias para desenho.
  - Barra de ferramentas lateral estilo Photoshop / Figma:
    - O card expansivo central foi substituído por uma barra vertical minimalista na lateral esquerda (`left-3.5 top-28`), abaixo dos controles de zoom.
    - Botões de ícone únicos para cada ferramenta (Laço, Trilho, Desfazer, Limpar, Aplicar, Sair), com tooltips flutuantes imediatos ao passar o mouse contendo o nome completo e descrição da ação.
  - Captura magnética: projeção imediata das âncoras de veículos (`vehicleStop`) no traçado com badges P1, P2... e linha conectora até os grupos.
- Integrado ao mapa e ao fluxo de produto:
  - `src/constants/uiLabels.ts`: dicionário centralizado `GESTURE_ROUTING`.
  - `src/components/RouteMap.tsx`: suporte a `onMapReady` e projeção direta via `children`.
  - `src/pages/MapPage.tsx`: botão "Desenhar por gestos" no modo *Meu roteiro*, acionamento do overlay e consolidação via `APPLY_GESTURE_STOPS` no `routeBuilderReducer`.
- Suíte de testes unitários:
  - `src/__tests__/utils/routing/gestureRail.test.ts` (10 testes cobrindo indexação de arestas, avanço, tolerância a esquinas, bloqueio de contramão e retração).
  - `src/__tests__/components/map/GestureRouteOverlay.test.tsx` (4 testes cobrindo alternância de submodos, agrupamento por laço, bloqueios de trilho e consolidação).
  - 14 testes de gestos 100% aprovados.

### 2. Armadilhas Técnicas e Aprendizados
- **Bloqueio Prematuro de Guia Lateral (*Cornering Leash Trap*):** Em curvas de 90° em cidades reais, o dedo do usuário curva para a rua transversal antes que a projeção $t$ na rua atual atinja exatamente $0.999$. O limite rígido de $25\text{m}$ disparava prematuramente `BLOCKED_CURB`, congelando o cursor e impedindo que ele alcançasse o nó para avaliar as saídas. A solução canônica é avaliar os ramos incidentes no nó de destino com `evaluateIntersectionCandidates` quando o cursor estiver na zona de aproximação ($\le 35\text{m}$) e transicionar diretamente para a via transversal permitida quando o vetor de puxada do usuário se alinhar àquele ramo.
- **Affordance Visual Preventiva vs Reativa:** Usuários em telas de toque precisam saber com antecedência quais vias são permitidas antes de iniciar a manobra. Exibir setas direcionais verdes e círculos ⛔ nos cruzamentos torna a navegação intuitiva e elimina a frustração de bater às cegas em contramãos.
- **Compatibilidade de Pointer Capture em Ambientes Headless/JSDOM:** O método `setPointerCapture` não é padronizado no JSDOM; protegê-lo com checagem opcional e `try/catch` garante execução limpa tanto no navegador real quanto no ambiente de testes.

### 3. Desfecho dos Gates e Critérios
- `tipos`: Aprovado (`tsc -b` em 11.3s).
- `lint`: Aprovado (`eslint .` em 28.4s).
- `build`: Aprovado (`tsc -b && vite build` em 18.3s).
- `criterios`: Todos os 4 critérios de aceite do plano foram evidenciados e aprovados com código de saída 0.


