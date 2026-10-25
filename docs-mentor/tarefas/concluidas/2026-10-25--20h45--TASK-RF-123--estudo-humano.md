# TASK-RF-123 · Navegação de câmera e badges com ícones no modo de gestos

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-25--epico-experiencia-completa-e-configuracao-de-gestos.md
<!-- mentor:plano:inicio sha256="ab1474259915ffeb431056e5bd8e84635e3b5e1ee1087fbdc0d6e4d3ee86e6e5" -->

# Épico: Experiência Completa, Configuração Persistida e Navegação na Roteirização por Gestos

Rascunho aberto em 25/10/26 18:15 · Atualizado em 25/10/26 18:25.

Status: **rascunho de planejamento prévio (Nível 1)**. Consolida o feedback de validação real da tela (`TASK-RF-120`) e as diretrizes definitivas de produto trazidas pelo operador: eliminação do seletor volátil no mapa, persistência de modo nas configurações globais com diálogo de primeira viagem (onboarding), camada base de interação no modo gestos através da ferramenta Navegar/Mover (permitindo pan, zoom, seleção e edição de âncoras na via), acesso controlado ao painel de paradas (`MapPanel`), badge rico de grupo com ícones de endereço e pacote, captura magnética de endereços avulsos pelo trilho viário e integridade de múltiplos grupos neutros sem paradas "P0".

---

## 1. Problema de Fundo e Diagnóstico da Validação Real

### 1.1. O Problema Real
Após a entrega da primeira versão funcional da interface de gestos (`TASK-RF-120`), o teste prático em tela evidenciou 6 atritos operacionais críticos:

1. **Mistura Indevida e Falta de Persistência do Modo:**
   O seletor de modo foi colocado como um botão rápido no topo do mapa e implementado com estado local em memória (`useState`). Consequências:
   - Ao aplicar paradas ou fechar telas, o estado resetava automaticamente para o modo "Clássico", forçando o usuário a reativar o modo de gestos repetidamente.
   - Como os dois modos possuem modelos mentais incompatíveis (clássico: numeração imediata a cada clique; gestos: agrupamento cromático neutro e sequenciamento por percurso veicular), alternar facilmente no meio de uma rota corrompe a expectativa do entregador.
   - A escolha do modo deve ser uma configuração perene do aplicativo: definida na primeira execução através de uma pergunta clara e alterada apenas nas Configurações formais do sistema.
2. **Engessamento da Visão e Câmera no Modo de Gestos:**
   No modo de desenho, o Canvas 2D capturava os eventos de ponteiro para traçar o laço ou mover o trilho, impedindo o operador de arrastar o mapa ou alterar o nível de zoom. Em áreas extensas ou cruzamentos distantes, o usuário fica sem conseguir navegar pela malha para desenhar os próximos quarteirões.
3. **Perda de Acesso às Funções de Edição e Âncoras do Modo Clássico:**
   No fluxo anterior, o retorno forçado ao modo clássico servia como muleta para permitir editar âncoras na rua e inspecionar a rota no `MapPanel`. Ao tornar o modo gestos permanente, o usuário fica sem acesso a essas funções se a tela de gestos continuar bloqueando cliques em marcadores e ocultando o painel de paradas por completo.
   - Como o usuário edita a âncora (`vehicleStop`) de um grupo neutro se o laço projetou a parada num trecho indesejado da via?
   - Como o usuário inspeciona uma parada já criada ou ajusta sua posição sem voltar ao modo clássico?
4. **Badge de Centroide Pobre em Informação:**
   O centroide do laço exibia apenas um número solto no centro do círculo. O entregador precisa saber de imediato se aquele número refere-se a paradas ou pacotes; havendo espaço generoso no círculo, devem ser exibidos ícones explícitos de endereço (`📍`) e pacotes (`📦`) com suas respectivas contagens.
5. **Endereços Avulsos Não Agrupados Ignorados pelo Trilho:**
   O algoritmo de captura do trilho monitorava apenas os grupos de laço (`LassoGroup[]`). Entregas isoladas que não foram circuladas por nenhum laço não eram capturadas ao passar com o caminhão pela rua daquele endereço, exigindo agrupamentos artificiais de 1 endereço.
6. **Múltiplos Grupos Neutros e Paradas "P0":**
   Ao agrupar entregas sem passar o trilho na mesma rodada e aplicar, o redutor e os painéis tratavam o `order: 0` como "P0". Além disso, se houvesse mais de um grupo neutro, apenas o último era mantido, descartando os anteriores.

### 1.2. A Solução Proposta

1. **Modo nas Configurações (`deliverySettings`) e Onboarding:**
   - Adicionar a propriedade `routingMethod: "classic" | "gestures"` às preferências persistidas em `deliverySettings`.
   - Na primeira vez em que o usuário acessa *Meu Roteiro* sem escolha prévia, exibe modal de onboarding: *"Como você deseja roteirizar? Modo Clássico (sequenciamento manual por cliques) ou Modo Gestos (desenho livre por laço e trilho)?"*.
   - Remover o botão de troca no topo do mapa. A alteração passa a ser feita exclusivamente no diálogo de Configurações (`DeliverySettingsDialog`).
   - O modo de gestos permanece ativo de forma persistente entre rodadas e após aplicar paradas, sem voltar ao clássico.
2. **Ferramenta de Navegação de Câmera e Camada Base de Interação (`subMode: "pan"`):**
   - Adicionar a ferramenta de **Mãozinha / Navegar & Selecionar (`Hand`)** à barra lateral de ferramentas do modo gestos.
   - **Durante o desenho (Laço ou Trilho):** o Canvas tem prioridade absoluta; a câmera e os marcadores ficam congelados para permitir desenho tátil sem falsos cliques ou movimentação involuntária da tela. O `MapPanel` fica recolhido para liberar 100% da área útil do mapa.
   - **Durante a Navegação (`pan` / Mãozinha):**
     - O Canvas 2D repassa todos os eventos de ponteiro (`pointerEvents: "none"`).
     - O Leaflet é liberado para arrastar o mapa (`drag`), aproximar/afastar (`touchZoom`, `scrollWheelZoom`).
     - Os marcadores e âncoras voltam a ser interativos:
       - Clicar em um marcador/parada foca e seleciona a parada.
       - Tocar e arrastar a **âncora veicular (`vehicleStop`)** — seja de um grupo neutro colorido ou de uma parada sequenciada — permite reposicioná-la livremente na rua mais próxima (`onAnchorDragEnd`), recalculando a projeção.
     - O painel lateral de paradas (`src/components/map/panel/MapPanel.tsx`) torna-se acessível (em snap recolhido/collapsed), permitindo inspecionar a lista de paradas, timeline e detalhes. Ao selecionar Laço ou Trilho novamente, o painel se recolhe de imediato.
3. **Badge de Grupo Enriquecido com Ícones:**
   - No Canvas 2D, renderizar no centroide do grupo um badge claro contendo:
     - Ícone de marcador (`📍`) + contagem de endereços.
     - Ícone de caixa/pacote (`📦`) + contagem acumulada de pacotes daquele grupo.
4. **Captura Magnética de Endereços Avulsos pelo Trilho:**
   - Estender `gestureCapture.ts` para monitorar pontos livres (`freePoints`). Ao passar o trilho a menos do raio de captura de um endereço órfão, cria automaticamente uma parada unitária para ele (`P1, P2...`) com âncora viária no leito da rua.
5. **Preservação de Múltiplos Grupos Neutros e Fim do "P0":**
   - Atualizar `SET_NEUTRAL_GESTURE_GROUPS` e `APPLY_GESTURE_STOPS` no redutor para preservar todos os grupos neutros não capturados sem descartar nenhum grupo.
   - Garantir que grupos pendentes não sequenciados sejam exibidos como bolsões neutros coloridos e nunca com a denominação "P0".

---

## 2. Alternativas Profissionais Consideradas para Edição e Interação

| Alternativa | Descrição | Vantagens | Custos / Por que foi descartada ou escolhida |
| :--- | :--- | :--- | :--- |
| **1. Editar âncoras durante o desenho ativo (Laço ou Trilho)** | Permitir tocar e arrastar âncoras mesmo com a ferramenta de Laço ou Trilho selecionada. | Não precisa trocar de ferramenta. | **Descartada.** Ambiguidade severa de gestos táteis no celular: encostar o dedo perto de uma âncora causaria falso início de laço, salto do trilho ou arrasto acidental da âncora. |
| **2. Criar um terceiro modo "Híbrido" ou alternar entre telas** | Manter o botão de alternância no mapa como atalho para "modo de edição". | Aproveita a separação anterior. | **Descartada.** Rejeitada pelo usuário; reintroduz a sobrecarga cognitiva e inconsistência de estados. |
| **3. Ferramenta "Navegar & Selecionar" (Mãozinha / Pan) como Camada Base de Interação** *(Escolhida)* | O modo gestos possui 3 sub-modos claros na barra lateral: Laço (desenhar grupos), Trilho (traçar rota do veículo) e Navegar (Mãozinha). No modo Navegar, o Canvas fica transparente: a câmera se move livremente, o usuário clica e arrasta âncoras na rua (`onAnchorDragEnd`), inspeciona paradas e o `MapPanel` fica disponível em snap recolhido. Ao escolher Laço ou Trilho, o painel fecha e o mapa congela para desenho puro. | Separação cristalina de intenções (desenho vs manipulação/câmera, idêntico ao Photoshop/Figma/Illustrator); zero ambiguidade tátil; preserva 100% dos recursos do painel e edição de âncoras sem misturar modos de roteirização. | Exige integrar a ferramenta de pan com os manipuladores existentes de `RouteMap` e visibilidade controlada do `MapPanel`. |

---

## 3. Arquitetura e Contratos entre Fatias

### 3.1. Contrato de Configuração (`src/services/deliverySettings.ts`)
```ts
export type RoutingMethodPreference = "classic" | "gestures";

export interface DeliverySettings {
  deliveryBaseSeconds: number;
  deliveryPerPackageSeconds: number;
  routingMethod?: RoutingMethodPreference;
}
```

### 3.2. Sub-modos da Barra de Ferramentas de Gestos (`src/components/map/GestureRouteOverlay.tsx`)
```ts
export type GestureSubMode = "lasso" | "rail" | "pan";
```
- `"lasso"`: Cursor de cruz (`crosshair`), captura de polígono fechado, câmera travada, mapa inerte, painel minimizado.
- `"rail"`: Cursor viário magnético, tração por arestas do `RoadGraph`, câmera travada, mapa inerte, painel minimizado.
- `"pan"`: Cursor de mão (`grab`), Canvas com `pointerEvents: "none"`, Leaflet com `dragging/touchZoom` ativos, marcadores e âncoras interativos para clique e arrasto (`onAnchorDragEnd`), `MapPanel` acessível.

### 3.3. Contrato de Captura com Órfãos (`src/utils/routing/gestureCapture.ts`)
```ts
export function captureAlongRail(
  groups: LassoGroup[],
  orphanPoints: DeliveryPoint[],
  railState: RailCursorState,
  graph: RoadGraph,
  pointsById: Map<string, DeliveryPoint>,
  previousCaptures: CapturedGroup[],
  options?: CaptureRailOptions
): CapturedGroup[];
```

---

## 4. Requisitos do Processo Mentor (ADRs, Reuso, Habilidades e Avaliação)

### 4.1. Decisões Arquiteturais Aplicáveis (`plano.decisoes_aplicaveis`)
- **ADR-001 (Idioma e Labels):** todos os rótulos de onboarding, ferramenta de navegação ("Navegar e Inspecionar"), badges e configurações centralizados em `src/constants/uiLabels.ts`.
- **ADR-004 (Design System shadcn/ui e Tailwind):** diálogo de onboarding, barra lateral de ferramentas e gaveta `MapPanel` consistentes com o padrão visual do app.
- **ADR-006 (Identidade Neon Flux):** badges ricos de centroide desenhados no Canvas 2D respeitando alto contraste e tons neon.
- **ADR-013 (Testes sem rede real):** testes unitários de redutor, serviços e componentes com mocks determinísticos.

### 4.2. Inventário de Reuso (`plano.reuso`)
- **Existentes Reutilizados:**
  - `src/services/deliverySettings.ts` e `DeliverySettingsDialog.tsx`
  - `src/components/map/GestureRouteOverlay.tsx`
  - `src/components/map/panel/MapPanel.tsx` (gaveta vaul de paradas)
  - `src/utils/routing/gestureCapture.ts`
  - `src/utils/routing/builder.ts` (`routeBuilderReducer`)
  - `src/pages/MapPage.tsx`
- **Artefatos Novos Propostos (Proporcionalidade):**
  - `src/components/shell/RoutingMethodOnboardingDialog.tsx` (diálogo inicial de escolha de modo para novos usuários).

### 4.3. Cobertura de Habilidades (`plano.habilidades`)
- **Planejamento:** `planejamento`, `ui-design`, `roteirizacao-geoespacial`.
- **Execução:**
  - Fatia 1: `referencia-para-react`, `ui-design`, `test-design`.
  - Fatia 2: `ui-design`, `referencia-para-react`, `test-design`.
  - Fatia 3: `data-modeling`, `roteirizacao-geoespacial`, `test-design`.

### 4.4. Proporcionalidade e Avaliação Multidimensional (`plano.avaliacao`)
- **Proporcionalidade:** O usuário identificou 6 atritos diretos de usabilidade, ergonomia e integridade no protótipo em tela real. Propõem-se 3 fatias modulares e estritamente disjuntas, sem dependências externas novas.
- **Avaliação do Planejamento:** Tamanho `M` · Complexidade `Moderada` · Dimensão dominante `acoplamento` · Perfil `geral` · Effort `medio`.
- **Avaliação da Execução Global:** Tamanho `G` (3 fatias `M` em sequência) · Complexidade `Moderada` · Dimensão dominante `acoplamento` (Fatia 1) e `profundidade_raciocinio`/`ui-design` (Fatias 2 e 3) · Perfil `geral` · Effort `medio`.

---

## 5. Plano de Execução em 3 Fatias (Ondas)

### Fatia 1 · Persistência de Modo em Configurações, Onboarding e Remoção do Toggle Volátil
- **Foco:** Configuração perene do método de roteirização e remoção de alternância indevida no mapa.
- **O que implementar:**
  1. Adicionar `routingMethod?: "classic" | "gestures"` em `DeliverySettings` (`deliverySettings.ts`).
  2. Implementar diálogo de onboarding `RoutingMethodOnboardingDialog.tsx` para apresentar na primeira vez que o entregador acessar *Meu Roteiro* sem preferência gravada.
  3. Adicionar seletor formal de modo de roteirização no diálogo de Configurações (`DeliverySettingsDialog.tsx`).
  4. Remover o botão volátil de troca de modo do cabeçalho de `MapPage.tsx`. O app consome a preferência das configurações e nunca reseta para o clássico após aplicar ou fechar paradas.
- **Critérios de Aceite (TDD no Vitest):**
  - `loadDeliverySettings` e `saveDeliverySettings` persistem e recuperam `routingMethod`.
  - Onboarding abre quando `routingMethod` não está definido e grava a opção escolhida.
  - `MapPage` opera diretamente no modo configurado sem botão de alternância no mapa e não reseta para clássico ao aplicar paradas.
- **Arquivos:**
  - `src/types/routing.ts`
  - `src/services/deliverySettings.ts`
  - `src/components/shell/DeliverySettingsDialog.tsx`
  - `src/components/shell/RoutingMethodOnboardingDialog.tsx`
  - `src/pages/MapPage.tsx`
  - `src/constants/uiLabels.ts`
  - `src/__tests__/services/deliverySettings.test.ts`
  - `src/__tests__/components/shell/DeliverySettingsDialog.test.tsx`

### Fatia 2 · Navegação de Câmera, Edição de Âncoras e Painel Acessível no Modo Gestos
- **Foco:** Usabilidade de tela, inspeção de paradas, ajuste de âncoras na rua e clareza visual dos grupos.
- **O que implementar:**
  1. Adicionar ferramenta de Mãozinha (`Hand`) na barra lateral de desenho de `GestureRouteOverlay.tsx` (`subMode: "lasso" | "rail" | "pan"`).
  2. No modo `pan` (Navegar & Selecionar):
     - Desativar a captura de desenho no Canvas (`pointerEvents: "none"`).
     - Ativar o arraste e zoom livre do Leaflet (`map.dragging.enable()`, `map.touchZoom.enable()`, etc.).
     - Habilitar cliques em marcadores (`handleModelTap`, `handleAnchorTap`) e arrasto de âncoras viárias (`handleAnchorDragEnd`), permitindo reposicionar o ponto de parada do caminhão no leito da via tanto para grupos neutros quanto para paradas confirmadas.
     - Disponibilizar o `MapPanel` (em snap recolhido/collapsed), permitindo inspecionar a lista de paradas e detalhes da rota.
  3. Nos modos `lasso` e `rail`:
     - Congelar a câmera do Leaflet para desenho tátil sem movimentação involuntária da tela.
     - Recolher automaticamente o `MapPanel` para ceder 100% da área útil ao Canvas 2D.
  4. Redesenhar o badge de centroide no Canvas 2D: renderizar ícone de endereço (`📍`) com contagem de entregas e ícone de pacote (`📦`) com soma de pacotes dos pontos do grupo.
- **Critérios de Aceite (TDD no Vitest):**
  - No modo `pan`, a câmera se move livremente, marcadores são clicáveis e âncoras viárias de grupos e paradas podem ser arrastadas no mapa.
  - Nos modos `lasso` e `rail`, a câmera do Leaflet é congelada e o `MapPanel` fica recolhido para desenho desobstruído.
  - Badge no Canvas desenha contagens distintas de endereços e pacotes com seus respectivos ícones.
  - Testes de renderização e interação de componentes verdes no Vitest.
- **Arquivos:**
  - `src/components/map/GestureRouteOverlay.tsx`
  - `src/pages/MapPage.tsx`
  - `src/constants/uiLabels.ts`
  - `src/__tests__/components/map/GestureRouteOverlay.test.tsx`

### Fatia 3 · Captura Magnética de Endereços Avulsos pelo Trilho e Integridade de Múltiplos Grupos Neutros
- **Foco:** `gestureCapture.ts` e `builder.ts` (`routeBuilderReducer`).
- **O que implementar:**
  1. Estender `captureGroupsAlongRail` para aceitar pontos órfãos/livres (`freePoints`) e capturá-los como paradas unitárias sequenciadas quando o trilho passar perto deles.
  2. Corrigir `SET_NEUTRAL_GESTURE_GROUPS` e `APPLY_GESTURE_STOPS` para preservar múltiplos grupos neutros não capturados sem descartar grupos anteriores ao aplicar.
  3. Eliminar formatação "P0" em `RoteiroOverviewSection.tsx` e `StopItem.tsx`: paradas pendentes (`pendingSequence === true`) são identificadas como bolsões neutros coloridos e não paradas com número zero.
- **Critérios de Aceite (TDD no Vitest):**
  - Trilho viário captura tanto grupos de laço quanto endereços avulsos livres dentro do raio de captura.
  - Aplicação de rota com múltiplos grupos neutros preserva todos no estado do redutor.
  - Nenhuma parada é exibida como "P0" na interface.
- **Arquivos:**
  - `src/utils/routing/gestureCapture.ts`
  - `src/utils/routing/builder.ts`
  - `src/components/map/panel/RoteiroOverviewSection.tsx`
  - `src/components/map/panel/StopItem.tsx`
  - `src/__tests__/utils/routing/gestureCapture.test.ts`
  - `src/__tests__/utils/routing/builder.test.ts`
  - `src/__tests__/components/map/panel/RoteiroOverviewSection.test.tsx`

---

## 6. Destino

Rascunho de planejamento pronto para cadastro do novo Requisito Funcional (`RF-80`) e Épico Coordenador quando autorizado pelo operador humano.

<!-- mentor:plano:fim -->

## Desfecho e Validação Real

### 1. Comportamento Observado e Entregas
- **Ferramenta de Navegar e Selecionar (`subMode: "pan"`):**
  - Adicionado o botão de **Mãozinha (`Hand`)** na barra lateral de ferramentas de `GestureRouteOverlay.tsx`, com rótulo acessível e tooltip (`UI_LABELS.GESTURE_ROUTING.SUBMODE_PAN`).
  - Ao selecionar a Mãozinha, o Canvas 2D assume `pointer-events-none`, liberando os eventos de ponteiro para o mapa e para os marcadores do Leaflet.
  - O Leaflet reativa arraste (`dragging`) e zoom por toque/roda (`touchZoom`, `scrollWheelZoom`, `doubleClickZoom`), permitindo navegar e reenquadrar a câmera sem restrições.
  - Ao alternar para Laço ou Trilho, a câmera do Leaflet é congelada para garantir desenho tátil firme com 1 dedo sem movimentação involuntária da tela.
- **Acesso ao Painel e Edição de Âncoras no Modo de Gestos:**
  - Em `MapPage.tsx`, o painel inferior `src/components/map/panel/MapPanel.tsx` agora fica visível no snap `collapsed` sempre que o usuário estiver na ferramenta de Mãozinha (`pan`), concedendo acesso imediato à lista de paradas, timeline, resumo e ações de edição.
  - Ao selecionar Laço ou Trilho, o painel é recolhido para liberar 100% da área útil da tela para os traçados.
  - Os marcadores e âncoras viárias na via tornam-se interativos em modo `pan`: o entregador pode tocar para selecionar paradas/endereços e arrastar a âncora do veículo (`onAnchorDragEnd`) diretamente pelo mapa ou via "Editar parada".
- **Badges de Centroide Enriquecidos no Canvas 2D:**
  - Redesenhados os badges de cada grupo desenhado: renderiza cápsula em formato de pílula (`roundRect`) com acabamento escuro de alto contraste, borda na cor do grupo e divisor sutil.
  - Exibe claramente a contagem de endereços com ícone (`📍 X`) e a soma acumulada de pacotes com ícone (`📦 Y`), atendendo à necessidade do entregador de distinguir volume de carga e paradas.
  - A pílula inferior de resumo de grupos também foi enriquecida com a notação `Grupo N: 📍 X • 📦 Y`.
- **Banner de Instrução Contextual:**
  - Adicionado cabeçalho flutuante sutil no topo do mapa indicando o modo atual: navegar/mover câmera, desenhar laço ou traçar trilho.
- **Suíte de Testes Automatizados:**
  - Adicionados testes de alternância de ferramentas, liberação de Leaflet e pointerEvents, congelamento de câmera nos modos de traçado e renderização de badges com ícones de endereço e pacote.
  - Todos os 9 testes de `GestureRouteOverlay.test.tsx` e todos os 81 testes de `MapPage.test.tsx` aprovados sem regressões.

### 2. Armadilhas Técnicas e Aprendizados
- **Preservação dos Invariantes de Âncora do Modo Clássico (RF-006.16):** No modo clássico, quando uma parada firmada está agrupada, o marcador quadrado já indica a posição da âncora, sendo o ícone do veículo ocultado para evitar duplicação visual. A exibição do carro da âncora foi condicionada a `(gestureModeActive && gestureSubMode === "pan" && selectedStop !== null)` ou `draft !== null` ou parada desagrupada, preservando os 81 testes de `MapPage.test.tsx` e o comportamento esperado de cada modo.
- **Ciclo de Renderização do Canvas em Testes com RAF:** No ambiente de teste, o laço de animação de 60fps do Canvas roda via `requestAnimationFrame`. Asserções sobre `ctx.fillText` requerem `await vi.waitFor(...)` para sincronizar após o ciclo de atualização do React.

### 3. Desfecho dos Gates e Critérios
- `tipos`: Aprovado (`tsc -b`).
- `lint`: Aprovado (`eslint .`).
- `build`: Aprovado (`tsc -b && vite build`).
- `criterios`: Todos os 3 critérios de aceite evidenciados com código de saída 0 via `node mentor.mjs task criterio`.
- `revisao`: Registrada com 0 achados bloqueantes.

```json mentor:memoria
{
  "resultado": "Fatia 2 concluída com sucesso: ferramenta Mãozinha (Navegar e Selecionar) implementada na barra lateral flutuante de gestos, liberação de câmera e interações Leaflet em modo pan, acesso controlado ao MapPanel e badges ricos com contagem de endereços (📍) e pacotes (📦).",
  "aprendizados": [
    "A ferramenta Mãozinha atua como a camada base de manipulação do mapa, separando de forma limpa o desenho livre (que exige tela congelada e painel oculto) da inspeção de rotas e ajuste de âncoras.",
    "A exibição simultânea de endereços e pacotes nos badges de centroide resolve a ambiguidade visual de volume de entregas durante o agrupamento."
  ],
  "limites_conhecidos": [
    "A captura magnética de endereços avulsos livres pelo trilho e a resolução das paradas 'P0' para grupos neutros não sequenciados pertencem à Fatia 3 (TASK-RF-124)."
  ]
}
```

