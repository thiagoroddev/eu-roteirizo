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
Plano aprovado no Portão 1 pelo usuário em 06/10/2026.

## O que nao foi feito, e por que
A ser preenchido durante a execução.

## Testes de descoberta
A ser preenchido durante a execução.

## Aprendizados
A ser preenchido durante a execução.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Ativar o modo de gestos no `/mapa`.
2. Verificar os pontos na rua para cada endereço e a linha tracejada conectando o pino ao ponto viário.
3. Traçar percurso passando por endereços individuais e grupos misturados.
4. Conferir a numeração sequencial atribuída.

## Desfecho e Validacao Real
A ser preenchido antes do fechamento (Portão 2).
