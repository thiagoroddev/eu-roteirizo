# TASK-RF-078 · Traçado viário da caminhada nos circuitos pedestres e detalhamento de vias a pé

## Plano Técnico Integral (Preservado)

### 1. Contexto e Motivação
Na fatia anterior (`TASK-RF-077`), foram entregues a telemetria analítica de paradas agrupadas, desambiguação para "endereços", navegação interna com `<` e `>` e decomposição completa de tempos.
Entretanto, os traçados das linhas dos circuitos a pé (`showWalkCircuits`) em `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx` conectam os membros por **linhas retas aéreas** (haversine pontilhado), mesmo quando o motor de roteirização pedestre (`LocalWalkingProvider`) já calculou com sucesso o percurso real pelas vias, esquinas e calçadas na malha OSM.
Além disso:
- A distância e tempo de cada segmento pedestre nas tooltips/popups da linha vinham de cálculo haversine geométrico (`computeHaversineMeters`), ignorando o percurso viário real percorrido a pé.
- No card de inspeção (`LegInspector`), ao focar em um trecho pedestre, não eram exibidas as vias percorridas a pé (`streetNames`), apenas o rótulo de malha viária genérico.

---

### 2. Proposta Técnica e Mudanças Arquiteturais

#### A. Preservação de Geometria e Segmentos Pedestres (`core/types.ts`, `core/evaluateGrouped.ts`)
- Em `StopMetrics` (`__utilidades-back-office__/routing-lab/core/types.ts`):
  - Adicionar `walkCircuitPath?: readonly Coordinate[]`: coordenadas sequenciais de todo o circuito viário a pé (âncora ➔ membros ➔ âncora) com curvas da malha viária.
  - Adicionar `walkSegments?: readonly WalkingRouteSegment[]`: coleção dos segmentos pedestres individuais calculados pelo `LocalWalkingProvider`, preservando para cada salto:
    - `distanceMeters`: distância viária real a pé;
    - `durationSeconds`: duração estimada a pé pela velocidade configurada;
    - `path`: array de coordenadas `Coordinate[]` acompanhando os eixos viários OSM;
    - `streetNames`: nomes das vias percorridas a pé;
    - `isConnected`: indicador de conexão comprovada na rede.
- Em `evaluateGroupedSolution` (`__utilidades-back-office__/routing-lab/core/evaluateGrouped.ts`):
  - Preencher `walkCircuitPath: circuit.path` e `walkSegments: circuit.segments` no objeto `StopMetrics` de cada parada.

#### B. Renderização de Traçado Viário Pedestre no Mapa (`browser/components/LaboratoryMap.tsx`)
- Ao desenhar `showWalkCircuits`:
  - Consultar `stopMetric?.walkSegments`.
  - Se `walkSegments` estiver disponível: iterar sobre cada segmento viário real. Desenhar a polilinha tracejada laranja (`dashArray: "4, 6"`, `color: "#f97316"`) utilizando `seg.path` (vértices reais da malha viária OSM em vez de apenas dois pontos retos).
  - No tooltip e popup da polilinha:
    - Exibir distância viária precisa do trecho (`formatDist(seg.distanceMeters)`);
    - Exibir tempo de caminhada (`formatDuration(seg.durationSeconds)`);
    - Exibir vias percorridas a pé quando disponíveis (`seg.streetNames.join(" ➔ ")`);
    - Informar explicitamente se o trecho foi traçado por `(malha viária)` ou se houve descontinuidade com fallback `(linha reta/aérea)`.
  - Se `walkSegments` não estiver disponível (fallback resiliente): desenhar o percurso geodésico reto entre nós como antes, identificando claramente como `(linha reta/aérea)`.

#### C. Enriquecimento da Inspeção de Trecho Pedestre (`browser/components/LegInspector.tsx`, `browser/LaboratoryPage.tsx`)
- Em `StopInspectionInfo` (`__utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx`):
  - Adicionar `streetNames?: readonly string[]`: vias percorridas a pé no trecho ativo da parada.
  - Adicionar `pathCoordinatesCount?: number`: quantidade de vértices da rota a pé.
- No `LegInspector.tsx`:
  - Exibir a seção "Vias percorridas a pé:" com os nomes das vias (`streetNames.join(" ➔ ")`), assim como já é feito na inspeção de trechos veiculares.
- Em `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`:
  - Ao calcular `focusedStopInfo`, extrair `activeSegment = stopMetric?.walkSegments?.[focusedAddressIndex]` e repassar suas propriedades (`walkingDistanceMeters`, `walkingDurationSeconds`, `streetNames`, `isWalkingStreet: activeSegment.evidence.category === "network"`).

#### D. Testes Automatizados
- `__utilidades-back-office__/routing-lab/core/evaluateGrouped.test.ts`: testar presença de `walkCircuitPath` e `walkSegments` em paradas avaliadas com provedor viário.
- `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`: testar renderização de polilinhas pedestres com múltiplos vértices viários e exibição de nomes de ruas nos tooltips.
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx`: testar exibição de vias percorridas a pé na inspeção da parada.

---

### 3. Proporcionalidade
- **Pediram**: A fatia restante do traçado da caminhada (desenhar o tracejado real pelas ruas/calçadas e telemetria de vias da caminhada).
- **Proponho**: Expor e repassar a geometria viária pedestre que o `LocalWalkingProvider` já calcula para o `StopMetrics`, renderizar as polilinhas reais no `LaboratoryMap` e exibir as vias a pé no `LegInspector`.
- **Proporcionalidade**: Zero dependências novas, reuso direto de `LocalWalkingProvider` e Leaflet Polylines existentes, mantendo performance determinística e retrocompatibilidade com cenários sintéticos.

---

### 4. Critérios de Aceite
1. `StopMetrics` armazena `walkCircuitPath` e `walkSegments` com proveniência e vias geradas pelo `LocalWalkingProvider`.
2. `LaboratoryMap` renderiza as polilinhas tracejadas de caminhada acompanhando os vértices viários das ruas quando disponíveis, e não linhas retas.
3. Tooltips e popups dos segmentos pedestres exibem a distância viária real, tempo a pé e as vias percorridas a pé (ex.: `Rua Visconde de Pirajá ➔ Rua Garcia d'Ávila`).
4. `LegInspector` exibe as vias percorridas a pé durante a navegação interna de endereços da parada.
5. Todos os testes unitários e de integração passam sem regressões na bancada do laboratório.

---

## Decisoes tomadas
- **Preservação de Geometria Pedestre**: Integrar `walkCircuitPath` e `walkSegments` ao contrato de `StopMetrics`, permitindo ao Leaflet desenhar a rota real sobre as ruas e calçadas OSM sem ter que reprocessar grafos em tempo de renderização.
- **Fallback Gracioso para Cenários Sintéticos**: Caso a parada não possua segmentos de malha viária calculados (ex: cenários sintéticos ou descontinuidades urbanas), desenhar conexão geodésica pontilhada identificando explicitamente `(linha reta/aérea)`.

## O que nao foi feito, e por que
- Recomputação de rotas pedestres em tempo de clique: os percursos são pré-calculados de forma determinística na rodada pelo `LocalWalkingProvider` e preservados no snapshot do experimento.

## Testes de descoberta
- `__utilidades-back-office__/routing-lab/core/evaluateGrouped.test.ts`: validação de que `StopMetrics` preserva fielmente `walkCircuitPath` (geometria completa multi-vértices) e `walkSegments` (com `streetNames`, `distanceMeters`, `durationSeconds` e coordenadas).
- `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`: testes de renderização de polilinhas viárias pedestres multi-vértices no DOM mock do Leaflet, destaque do trecho ativo (`color: #ea580c`, `weight: 5`), clique para focar parada e endereço, e presença das vias a pé nos tooltips.
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx`: teste de exibição da seção `Vias a pé:` com setas de navegação entre vias no card de inspeção de parada.
- Suíte completa de testes do laboratório (`npx vitest run __utilidades-back-office__/routing-lab/`): 54 arquivos de teste e 344 testes executados e passando com 100% de sucesso.

## Aprendizados
- **Reaproveitamento de Geometria sem Custo Computacional Adicional**: O motor local em TypeScript (`LocalWalkingProvider`) já realizava o roteamento pedestre com A* no grafo OSM e extraía os nomes das vias dos ways durante a avaliação da rodada. Expor esses dados diretamente no `StopMetrics` permitiu que a UI consumisse as geometrias instantaneamente, sem introduzir requisições assíncronas na renderização do mapa ou recálculos repetidos.
- **Indexação Sincronizada 1-para-1**: Em uma parada agrupada com $N$ membros, o circuito pedestre possui exatamente $N+1$ segmentos (`âncora ➔ membro 1`, `membro 1 ➔ membro 2`, ..., `membro N ➔ âncora`), mapeando de forma direta e determinística com o índice `focusedAddressIndex` em `LaboratoryPage`.
- **Rigor de Formatação e Sintaxe**: Expressões ternárias aninhadas e parênteses redundantes em JSX demandaram ajustes finos para garantir conformidade estrita com o linter (`eslint .`) e TypeScript (`tsc -b`).

## Roteiro Sugerido de Validacao Manual (Usuario)
1. **Inspeção de Traçado Pedestre no Mapa**:
   - Abrir o laboratório e executar uma rodada com receitas agrupadas em cenário com malha viária OSM;
   - Clicar duas vezes em uma parada agrupada para expandi-la no mapa;
   - **Verificar**: As linhas tracejadas laranja de caminhada contornam as esquinas e acompanham as vias públicas da malha viária, em vez de cortar quarteirões em linha reta.
2. **Inspeção de Vias a Pé no Popup da Linha e no LegInspector**:
   - Passar o mouse ou clicar em uma polilinha tracejada de caminhada;
   - **Verificar**: Tooltip exibindo os nomes das ruas percorridas a pé (ex: `Rua Visconde de Pirajá ➔ Rua Vinícius de Moraes`);
   - No card `LegInspector`, navegar com `<` e `>` entre os endereços da parada;
   - **Verificar**: Exibição da seção `Vias percorridas a pé` com a sequência das ruas percorridas no trecho.

## Desfecho e Validacao Real
1. **Comportamento Real Observado**:
   - O mapa do laboratório agora renderiza com precisão os circuitos pedestres acompanhando as esquinas e vias reais da malha urbana OSM quando uma parada agrupada é expandida.
   - Cada segmento da caminhada exibe tooltips e popups enriquecidos com distância viária precisa, duração estimada a pé e os nomes das vias percorridas (`Rua A ➔ Rua B`), com indicação explícita `(malha viária)` ou fallback `(linha reta/aérea)`.
   - Ao clicar nas linhas de caminhada ou usar os seletores `<` e `>` do card de inspeção (`LegInspector`), o trecho percorrido a pé ganha destaque visual laranja escuro (`#ea580c`) com espessura realçada e suas vias e métricas são detalhadas no card.
   - O card de inspeção agora exibe o tempo em segundos entre parênteses quando inferior a 1 minuto (ex.: `0.3 min (18s)`), facilitando a leitura pelo operador.
2. **Armadilhas Técnicas, Ambiente e UX**:
   - **Enquadramento no Mapa (Bounds)**: Para evitar que curvas longas da caminhada ficassem cortadas ao focar a parada, as coordenadas multi-vértices dos segmentos de caminhada foram integradas ao cálculo de `L.latLngBounds`.
   - **Fallback Resiliente**: Preservado suporte transparente para rotas em cenários sintéticos ou trechos sem grafo OSM pedestre, mantendo a conexão geodésica pontilhada com a etiqueta `(linha reta/aérea)`.
   - **Offset de Tooltips**: Ajustado o posicionamento dos tooltips para evitar sobreposição imediata do ponteiro do mouse sobre o texto.
3. **Desfecho dos Gates e Conclusão**:
   - Gate `tipos` (`npm run typecheck`): APROVADO (código 0).
   - Gate `lint` (`npm run lint`): APROVADO (código 0).
   - Gate `testes` (`npm run test`): APROVADO (código 0, 344 testes no routing-lab verdes).
   - Gate `build` (`npm run build`): APROVADO (código 0).
   - Verificação estrutural do Mentor (`node mentor.mjs verificar`): APROVADO (0 inconformidades).
   - Conclusão: Entrega técnica da fatia `TASK-RF-078` concluída com sucesso e pronta para fechamento formal.
