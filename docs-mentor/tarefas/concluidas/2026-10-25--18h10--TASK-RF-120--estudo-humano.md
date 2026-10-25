# TASK-RF-120 · Seletor de modo exclusivo no mapa e experiência de desenho integrada

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-25--epico-modo-exclusivo-roteirizacao-por-gestos.md
<!-- mentor:plano:inicio sha256="4f04fcd03ba0f4ed0f6bc5bd213874bee62b62943f2964c23a8597e92216a38d" -->

# Épico: Modo Exclusivo de Roteirização por Gestos e Fluidez em Interseções

Rascunho aberto em 25/10/26 16:00.

Status: **rascunho de planejamento prévio (Nível 1)**. Consolida a validação real do protótipo PWA (`TASK-RF-113` / `RF-78`), as diretrizes de ergonomia registradas em [`../ideias/2026-10-06--criacao-de-parada-sem-numeracao-imediata-no-fluxo-manual.md`](../ideias/2026-10-06--criacao-de-parada-sem-numeracao-imediata-no-fluxo-manual.md) e as decisões de produto alinhadas com o operador humano: isolamento estrito de modos de roteirização, agrupamento por cores sem numeração prematura, checkpoint contínuo de traçado e eliminação de atrito mecânico em cruzamentos.

---

## 1. Problema de Fundo e Diagnóstico da Validação Real

### 1.1. O Problema Real
Na validação do protótipo inicial (`TASK-RF-116`), o conceito de trilho rígido na via (*Graph-Constrained Cursor*) e laço livre (*Lasso*) comprovou alto potencial de produtividade e sensação tátil positiva. Contudo, o teste prático em aparelho/navegador evidenciou quatro atritos críticos de produto e engenharia:

1. **Ambiguidade de Modos (Conflito Cognitivo):**
   A ferramenta de gestos foi acoplada como um botão secundário sobreposto à tela normal de *Meu roteiro*. O usuário ficava exposto ao mesmo tempo a ações de clique sequencial nos pinos (que criam `P1, P2...` imediatamente) e ferramentas de desenho, gerando incerteza sobre o estado da rota e regras divergentes de manipulação.
2. **Numeração Prematura no Agrupamento:**
   Ao circular pontos com o laço, atribuir ordens imediatas gerava paradas numeradas antes que o entregador decidisse por onde o veículo passaria. O modelo mental correto do entregador de encomendas é: *primeiro identifico e separo as regiões de entrega (Park-and-Loop por cores e âncora de parada), depois traço a rota do veículo pelas ruas definindo a ordem em que visitarei cada grupo*.
3. **Perda de Ponto de Partida e Checkpoint:**
   Ao alternar ferramentas ou retomar o traçado, o percurso muitas vezes reiniciava do zero, exigindo redesenhar trechos já aprovados. Cada parada capturada pelo trilho deve funcionar como um ponto de salvamento (*checkpoint*) estável.
4. **Resistência Mecânica em Cruzamentos (Dificuldade em Curvas):**
   Em interseções do OSM, o cursor do trilho ainda agarra ou trava com facilidade (`BLOCKED_CURB` ou hesitação direcional). O algoritmo original exigia precisão de desenho excessivamente próxima do vértice do nó antes de liberar saídas, quando o operador naturalmente desenha a intenção de conversão antes da esquina. O motor deve identificar com fluidez o *lado* para onde o usuário quer virar e encaixar no caminho óbvio permitido.

### 1.2. A Solução Proposta

1. **Modo Exclusivo de Roteirização no App:**
   O operador escolhe explicitamente no seletor de modo entre **"Modo Clássico (Manual)"** e **"Modo Gestos (Desenho)"**. Quando o Modo Gestos está ativo, o app entra em uma área de trabalho imersiva e dedicada:
   - Cliques avulsos de criação sequencial ficam desativados.
   - Pinos de entrega órfãos são exibidos prontos para serem agrupados.
   - A barra lateral de ferramentas de desenho controla o ciclo completo.
2. **Agrupamento Cromático com Âncoras Neutras:**
   - O laço livre agrupa entregas atribuindo uma cor vibrante exclusiva (paleta de 6 cores: Cyan, Violeta, Rosa, Âmbar, Azul, Esmeralda) e calcula imediatamente a **âncora viária do veículo (`vehicleStop`)** na rua mais próxima.
   - O grupo não possui número de parada (`order: null`, `pendingSequence: true`), exibindo apenas o centroide colorido com contagem de entregas e a âncora projetada na rua.
3. **Sequenciamento Estrito por Trilho com Checkpoints:**
   - O número da parada (`P1, P2, P3...`) é atribuído **única e exclusivamente quando o trilho viário passa pela âncora do grupo**.
   - Cada parada alcançada consolida um checkpoint de rota. O trilho nasce ou retoma automaticamente a partir do último checkpoint consolidado (ou do ponto de partida da rota), permitindo avançar quarteirão por quarteirão sem perda de progresso.
4. **Motor de Inferência Angular e Tolerância em Esquinas:**
   - Reformulação do `gestureRail.ts`: avaliação preditiva baseada em cones angulares de intenção.
   - Se o usuário puxa o cursor na direção geral de uma rua permitida em uma esquina (zona de aproximação de até 50m), o cabeçote realiza transição antecipada suave para o eixo da via transversal pretendida, sem falsos bloqueios de calçada.
   - Bloqueios de contramão e conversão proibida atuam de forma cirúrgica apenas quando não há via permitida no quadrante pretendido.

---

## 2. Alternativas Profissionais Consideradas

| Alternativa | Descrição | Vantagens | Custos / Por que foi descartada ou escolhida |
| :--- | :--- | :--- | :--- |
| **1. Manter modo híbrido com toggle de comportamento** | Deixar o botão de gestos dentro do Meu Roteiro clássico e adicionar toggles nas configurações. | Requer menos mudanças no layout de páginas. | **Descartada.** Gera sobrecarga de opções e não resolve a confusão do usuário no mapa. Modos mutuamente exclusivos oferecem ergonomia superior. |
| **2. Numeração provisória com reordenação automática** | O laço numera `1, 2, 3` por proximidade euclidiana e o trilho altera a numeração depois. | Aproveita a lógica atual de paradas numeradas. | **Descartada.** Rejeitada expressamente pelo usuário; ver números mudando na tela enquanto se desenha gera sensação de instabilidade e retrabalho. |
| **3. Modos Exclusivos + Grupos por Cores com Âncoras + Checkpoints + Inferência Angular em Curvas** *(Escolhida)* | Separação estrita de modos no topo da tela; laço cria grupo colorido com âncora viária sem ordem; trilho gera a ordem ao passar pela âncora e salva checkpoints; curvas no grafo com inferência preditiva por quadrante. | Clareza mental cristalina; fluidez de jogo em curvas; paradas numeradas apenas pelo trajeto do caminhão; 100% testável e portável. | Exige adaptação no `routeBuilderReducer` para suportar paradas pendentes de ordem de forma natural. |

---

## 3. Arquitetura e Contratos entre Fatias

### 3.1. Estado de Grupos e Paradas no Redutor (`src/utils/routing/builder.ts`)
```ts
export interface RouteStop {
  id: string;
  order: number | null; // null = pendente de sequência (criado por laço ou agrupamento neutro)
  colorIndex?: number;  // 0 a 5 (Cyan, Violet, Pink, Amber, Blue, Emerald)
  vehicleStop: LatLng;  // Âncora calculada no leito da via
  pointIds: string[];   // Entregas pertencentes ao grupo
  pendingSequence?: boolean; // true enquanto não for alcançado pelo trilho
}
```

### 3.2. Contrato de Checkpoint no Trilho (`src/utils/routing/gestureRail.ts`)
```ts
export interface RailCheckpoint {
  stopId: string;
  order: number;
  anchorPoint: LatLng;
  segmentIndex: number;
}

export interface RailCursorOptions {
  leashRadiusMeters: number;
  startAnchor?: LatLng;
  committedHistory?: RailSegment[];
  checkpoints?: RailCheckpoint[];
}
```

### 3.3. Transição Suave em Interseções
A função `evaluateIntersectionCandidates` passa a calcular a concordância de quadrante:
- Projeção de cone angular de $\pm 45^\circ$ centrado no vetor de arrasto do ponteiro.
- Se houver aresta de saída permitida dentro do cone, o peso direcional absorve o desvio lateral da calçada, impedindo o disparo de `BLOCKED_CURB` enquanto houver intenção clara de entrar na esquina.

---

## 4. Requisitos do Processo Mentor (ADRs, Reuso, Habilidades e Avaliação)

### 4.1. Decisões Arquiteturais Aplicáveis (`plano.decisoes_aplicaveis`)
- **ADR-001 (Idioma e Labels):** todos os rótulos de alternância de modo exclusivo e estados de grupo centralizados em `src/constants/uiLabels.ts`.
- **ADR-002 (Grafo viário local OSM):** toda a geometria de curvas e checkpoints orientada rigidamente por `RoadGraph`.
- **ADR-004 (Design System shadcn/ui e Tailwind):** seletor de modo exclusivo integrado ao `MapModeToggle` ou controle equivalente com acabamento consistente.
- **ADR-006 (Identidade Neon Flux):** paleta de cores de grupos (Cyan, Violeta, Rosa, Âmbar, Azul, Esmeralda) integrada com harmonia ao mapa escuro.
- **ADR-009 (Interoperabilidade de Roteiros):** persistência correta no IndexedDB sem conflito entre rotas geradas por clique ou por gestos.
- **ADR-013 (Testes sem rede real):** cenários sintéticos de grafos viários com esquinas complexas testados deterministicamente no Vitest.

### 4.2. Inventário de Reuso (`plano.reuso`)
- **Existentes Reutilizados:**
  - `src/utils/routing/gestureLasso.ts` (ray-casting e detecção de fechamento)
  - `src/utils/routing/gestureRail.ts` (cursor em trilho e indexação reversa)
  - `src/utils/routing/gestureCapture.ts` (captura na passagem do trilho)
  - `src/utils/routing/builder.ts` (`routeBuilderReducer`)
  - `src/components/map/GestureRouteOverlay.tsx` (camada Canvas 2D 60fps)
  - `src/components/map/MapModeToggle.tsx` (seletor de modos)
  - `src/pages/MapPage.tsx`
- **Artefatos Novos Propostos (Proporcionalidade):**
  - Nenhum pacote ou dependência nova necessária. Toda a evolução se dá no aprimoramento dos módulos puros existentes e na separação de modos na UI.

### 4.3. Cobertura de Habilidades (`plano.habilidades`)
- **Planejamento:** `planejamento`, `roteirizacao-geoespacial`, `ui-design`, `consistencia-do-projeto`.
- **Execução:**
  - Fatia 1: `roteirizacao-geoespacial`, `avaliacao-algoritmos-de-rota`, `test-design`.
  - Fatia 2: `data-modeling`, `roteirizacao-geoespacial`, `test-design`.
  - Fatia 3: `referencia-para-react`, `ui-design`, `test-design`.

### 4.4. Proporcionalidade e Avaliação Multidimensional (`plano.avaliacao`)
- **Proporcionalidade:** Pediu-se isolar a roteirização por gestos em um modo exclusivo (sem misturar com o clássico), grupos por cores sem numeração prévia, checkpoints automáticos de traçado e fluidez em cruzamentos. Propõem-se 3 fatias focadas e modulares reutilizando a base geométrica construída em `TASK-RF-113`, sem novas dependências nem refatorações desnecessárias do motor A*.
- **Avaliação do Planejamento:** Tamanho `M` · Complexidade `Alta` · Dimensão dominante `profundidade_raciocinio` · Perfil `avancado` · Effort `alto`.
- **Avaliação da Execução Global:** Tamanho `G` (3 fatias `M` em sequência) · Complexidade `Alta` · Dimensão dominante `profundidade_raciocinio` (Fatia 1) e `acoplamento`/`ui-design` (Fatias 2 e 3) · Perfil `avancado` · Effort `alto`.

---

## 5. Plano de Execução em 3 Fatias (Ondas)

### Fatia 1 · Motor de Inferência em Curvas e Checkpoints de Continuidade no Trilho
- **Foco:** Módulo puro `src/utils/routing/gestureRail.ts`.
- **O que implementar:**
  1. Inferência angular preditiva por quadrante em esquinas: ao se aproximar de cruzamentos ($\le 50\text{m}$), avaliar o cone do vetor de tração do usuário e conceder tolerância lateral ampliada quando houver saída permitida alinhada, eliminando o travamento `BLOCKED_CURB` precoce.
  2. Suporte a retomada a partir de âncora/checkpoint com histórico de segmentos pré-comprometidos (`startAnchor` e `committedHistory`).
  3. Desempate robusto entre saída permitida e contramão: não deixar contramão mascarar saída permitida quando o vetor do usuário tiver componente favorável à via permitida.
- **Critérios de Aceite (TDD em Vitest):**
  - Curva de 90° em cruzamento sintético transiciona suavemente mesmo quando o dedo puxa em diagonal antes do nó.
  - O trilho retoma perfeitamente a partir de um checkpoint sem voltar ao ponto inicial da rota.
  - Vias de mão única transversais só geram `BLOCKED_WRONG_WAY` se o vetor apontar estritamente para o cone da contramão sem alternativas permitidas no sentido do arrasto.
- **Arquivos:**
  - `src/utils/routing/gestureRail.ts`
  - `src/__tests__/utils/routing/gestureRail.test.ts`

### Fatia 2 · Agrupamento Cromático Neutro e Captura Magnética de Ordem no Redutor
- **Foco:** `src/utils/routing/gestureCapture.ts` e `src/utils/routing/builder.ts`.
- **O que implementar:**
  1. Suporte a `pendingSequence: true` e `order: null` no modelo de paradas e no redutor `routeBuilderReducer`.
  2. Grupos gerados pelo laço recebem cor e âncora viária no leito da via mais próxima, mas não geram número ordinal.
  3. Ação `CAPTURE_GROUP_STOP` no redutor: ao passar o trilho pela âncora de um grupo neutro, converte-o na próxima parada numerada (`P1`, `P2`...) e estabelece o novo checkpoint da rota.
  4. Retração do trilho (`RETRACTING`) devolve o grupo ao estado neutro colorido sem ordem.
- **Critérios de Aceite (TDD em Vitest):**
  - Laço gera grupos com cores e âncoras viárias com `order === null`.
  - Passagem do trilho pela âncora numera sequencialmente `P1, P2...` e atualiza o checkpoint ativo.
  - Pernas veiculares no redutor são calculadas apenas para paradas sequenciadas (`order !== null`).
- **Arquivos:**
  - `src/types/routing.ts`
  - `src/utils/routing/gestureCapture.ts`
  - `src/utils/routing/builder.ts`
  - `src/__tests__/utils/routing/gestureCapture.test.ts`
  - `src/__tests__/utils/routing/builder.test.ts`

### Fatia 3 · Modo Exclusivo no Mapa e Experiência de Desenho Integrada
- **Foco:** `src/components/map/MapModeToggle.tsx`, `src/pages/MapPage.tsx` e `src/components/map/GestureRouteOverlay.tsx`.
- **O que implementar:**
  1. Seletor de modo exclusivo na interface: escolha explícita entre Modo Clássico (Manual) e Modo Gestos (Desenho), sem sobreposição ambígua.
  2. No Modo Gestos, o mapa desativa toques avulsos de paradas e exibe a barra lateral de ferramentas (Laço, Trilho, Desfazer, Limpar, Concluir).
  3. Renderização visual 60fps no Canvas dos grupos por cores (discos coloridos com contagem no centro e âncoras no leito da rua) e linha do trilho nascendo do último checkpoint.
  4. Roteiro de validação manual no navegador garantindo que ambos os modos operam de forma independente e estável.
- **Critérios de Aceite:**
  - Alternância limpa e exclusiva entre Modo Clássico e Modo Gestos.
  - Grupos criados no laço aparecem como círculos coloridos com âncoras na rua e sem números.
  - Trilho parte do checkpoint da última parada roteirizada e avança fluidamente por esquinas e cruzamentos.
  - Testes de componentes aprovados no Vitest.
- **Arquivos:**
  - `src/constants/uiLabels.ts`
  - `src/components/map/MapModeToggle.tsx`
  - `src/components/map/GestureRouteOverlay.tsx`
  - `src/pages/MapPage.tsx`
  - `src/__tests__/components/map/MapModeToggle.test.tsx`
  - `src/__tests__/components/map/GestureRouteOverlay.test.tsx`

---

## 6. Destino

Rascunho de planejamento pronto para registro oficial (`mentor plano registrar`) e cadastramento do novo Requisito Funcional (`RF-79`) e Épico Coordenador quando autorizado pelo operador humano.

<!-- mentor:plano:fim -->

## Desfecho e Validação Real

### 1. Comportamento Observado e Entregas
- **Seletor de Modo Exclusivo no Mapa (`MapModeToggle.tsx` e `uiLabels.ts`):**
  - Implementado o componente `RoutingModeToggle` com alternância estrita entre modo "Clássico" (Manual) e modo "Gestos" (Desenho) no cabeçalho da visualização de *Meu Roteiro*.
  - Acessibilidade completa com `role="tablist"` e `role="tab"`, navegação por teclado e tooltips autoexplicativos.
- **Isolamento de Interações e Espaço Imersivo no Mapa (`MapPage.tsx`):**
  - Derivação reativa de `gestureModeActive = mode === "roteiro" && routingMethod === "gestures"`.
  - No modo Gestos, todos os eventos de toque avulso e cliques em marcadores do Leaflet (`onAnchorTap`, `onModelTap`, `onMapTap`, etc.) são desativados no `RouteMap`, eliminando atrito e conflito de ponteiro.
  - O painel lateral expansível `MapPanel` é ocultado quando o modo Gestos está ativo, liberando a tela inteira para o Canvas 2D e barra lateral de ferramentas (estilo Photoshop).
  - Integração da finalização de desenho com `onApplyStops(capturedGroups, neutralGroups)`, atualizando o redutor atômico com grupos sequenciados e neutros.
- **Camada Visual Canvas 2D Aprimorada (`GestureRouteOverlay.tsx`):**
  - Paleta cromática vibrante de 6 cores (Cyan `#00f3ff`, Violeta `#a855f7`, Rosa `#f43f5e`, Âmbar `#f59e0b`, Azul `#3b82f6`, Esmeralda `#10b981`).
  - Renderização no centroide do grupo de um badge circular escuro com contagem de entregas (`group.pointIds.length`), sem numeração prematura de paradas.
  - Conector tracejado projetado até o leito viário da rua mais próxima (`nearestEdge`) indicando a âncora `vehicleStop`.
  - Retomada automática a partir do último checkpoint confirmado (`lastStop.vehicleStop`), mantendo a continuidade do traçado quarteirão por quarteirão.
- **Suíte de Testes Automatizados:**
  - 10 testes dedicados em `MapModeToggle.test.tsx` e `GestureRouteOverlay.test.tsx` (100% aprovados).
  - 172 testes de componentes em 20 arquivos aprovados sem regressões.
- **Validação Manual em Tela Real (Feedback do Operador):**
  - O operador validou a tela e apontou que a escolha do modo deve ser persistida nas configurações da aplicação (`deliverySettings`), e não por um botão de troca fácil no mapa que reseta ao confirmar.
  - O modo de gestos necessita de ferramenta de movimentação/zoom de câmera na barra lateral para permitir navegação livre no mapa.
  - O badge no centroide do grupo deve conter ícones representativos de endereços e pacotes.
  - O redutor deve suportar endereços não agrupados capturados pelo traçado e manter múltiplos grupos neutros sem gerar P0 nem descartar grupos.
  - Essas demandas foram isoladas para um novo épico dedicado de consolidação do fluxo de gestos.

### 2. Armadilhas Técnicas e Aprendizados
- **Isolamento de Ponteiro no Leaflet:** No modo Gestos, manter os listeners de clique nos marcadores do Leaflet causava conflito de interação ao tentar desenhar o laço próximo a um pino. Ao derivar `gestureModeActive` e desativar condicionalmente os handlers no `RouteMap`, o overlay Canvas ganha controle total dos eventos de arrasto sem falsos cliques.
- **Formatação JSX e Prettier:** O encadeamento de condicionais complexas com o `MapPanel` exigiu formatação estrita do Prettier para manter a conformidade com as regras do ESLint.
- **Projeção de Âncora Viária com `nearestEdge`:** Ao fechar o laço livre, projetar a âncora veicular na aresta mais próxima do grafo viário (`nearestEdge`) garante que a conexão tracejada do grupo aponte para um ponto real navegável na rua, facilitando a captura subsequente pelo trilho do veículo.

### 3. Desfecho dos Gates e Critérios
- `tipos`: Aprovado (`tsc -b`).
- `lint`: Aprovado (`eslint .`).
- `build`: Aprovado (`tsc -b && vite build`).
- `criterios`: Todos os 3 critérios de aceite automatizados evidenciados com código de saída 0 via `node mentor.mjs task criterio`.
- `revisao`: Registrada com 0 achados bloqueantes.

```json mentor:memoria
{
  "resultado": "Fatia 3 concluída com sucesso: seletor de modo exclusivo no mapa, isolamento de cliques manuais e ocultação do painel no modo de gestos, renderização de grupos neutros com cores vibrantes e contagem, e continuidade do trilho por checkpoints.",
  "aprendizados": [
    "A alternância estrita entre modo Clássico e Gestos elimina a sobrecarga cognitiva do usuário e previne a disputa de eventos de toque entre marcadores do Leaflet e o Canvas.",
    "Projetar a âncora veicular na aresta mais próxima com nearestEdge ao fechar o laço dá retorno visual imediato de onde o caminhão vai parar."
  ],
  "limites_conhecidos": [
    "O traçado do trilho utiliza a malha viária local carregada no cache OSM; em áreas sem grafo viário carregado, opera em fallback euclidiano."
  ]
}
```

