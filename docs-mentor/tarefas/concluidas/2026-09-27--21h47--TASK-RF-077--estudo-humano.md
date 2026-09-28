# TASK-RF-077 · Telemetria de paradas agrupadas, navegação de endereços e enriquecimento de popups e cards

## Plano Técnico Integral (Preservado)

### 1. Contexto e Motivação
Com a evolução multimodal do Laboratório de Roteirização (`routing-lab`), o operador dispõe de receitas que agrupam entregas próximas em paradas físicas consolidadas com circuitos de caminhada a pé (`walkStreetMeters`, `walkingSeconds`). 

Entretanto, a experiência de inspeção no mapa e nos relatórios ainda apresenta pontos de atrito e carência de telemetria analítica:
1. **Ambiguidade de Vocabulário**: O termo "entregas" é utilizado indiscriminadamente para designar tanto o romaneio quanto os endereços membros atendidos a pé dentro de uma parada. Deve ser padronizado para "endereços" no contexto de paradas.
2. **Carência de Telemetria no Popup de Paradas**: O popup/tooltip da parada no mapa não exibe de forma explícita:
   - Tempo de caminhada total pela malha viária;
   - Distância de caminhada circular total pela malha viária;
   - Raio de agrupamento configurado para a rodada (`searchRadiusMeters` / `maxWalkingRadiusMeters`);
   - Distância do endereço mais distante até a âncora do veículo.
3. **Falta de Dados nos Trechos Pedestres do Circuito**: As linhas pontilhadas de caminhada entre endereços vizinhos não exibem popup interativo com a distância em metros e o tempo de caminhada daquele segmento específico.
4. **Comportamento da Navegação de Trechos (`LegInspector`)**:
   - Quando a rota for agrupada, a navegação `<` e `>` do card mantém os saltos veiculares entre paradas (Trecho #1: Partida ➔ Parada #1, Trecho #2: Parada #1 ➔ Parada #2, etc.);
   - Apenas ao focar/expandir uma parada desagrupada é que o card inspeciona os detalhes/endereços específicos daquela parada.
5. **Resolução de Dados no Dossiê Analítico e Lista (`exportReport.ts`, `RouteDetailsList.tsx`)**:
   - Quando `routeSequence` contém IDs de paradas (`stop_...`), os relatórios em Markdown e a listagem de itinerário falhavam em resolver as coordenadas da âncora e os pacotes da parada, exibindo `Coordenadas: N/D` ou pacote padrão `1`.

---

### 2. Proposta Técnica e Mudanças Estruturais

#### A. Substituição de Vocabulário ("entregas" ➔ "endereços" em Paradas)
- Substituir todas as ocorrências de "entregas" por "endereços" em:
  - Popups e tooltips de marcadores de paradas agrupadas em `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`;
  - Rótulos de paradas em `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` e `__utilidades-back-office__/routing-lab/browser/components/RouteDetailsList.tsx`;
  - Tooltips de âncoras e percursos a pé.

#### B. Enriquecimento da Telemetria no Popup de Parada (`LaboratoryMap.tsx`)
No popup e tooltip do marcador da parada agrupada e da âncora expandida, exibir:
1. Distância de caminhada circular total (`walkDistanceMeters` formatado, indicando malha viária);
2. Tempo de caminhada total (`walkDurationSeconds` formatado em min/s, indicando malha viária);
3. Raio de agrupamento configurado (`groupingConfig?.searchRadiusMeters ?? groupingConfig?.maxWalkingRadiusMeters ?? 150` m);
4. Distância do endereço mais distante até a âncora (`maxDistToAnchor` formatado em metros).
5. Vincular tanto `bindTooltip` quanto `bindPopup` no marcador para que o operador possa passar o cursor ou clicar para fixar a janela de informações.

#### C. Popups Interativos nos Segmentos de Circuito a Pé (`LaboratoryMap.tsx`)
- Nas polilinhas tracejadas laranja que conectam os endereços da parada expandida:
  - Vincular `bindTooltip` e `bindPopup` com a distância exata em metros e o tempo estimado de caminhada entre o nó de origem e o nó de destino (`computeHaversineMeters` / velocidade a pé);
  - Adicionar suporte a clique na linha para abrir o popup instantaneamente.

#### D. Navegação de Trechos vs Inspeção de Paradas (`LegInspector.tsx` e `LaboratoryPage.tsx`)
- Na rota agrupada, a navegação `<` e `>` do `LegInspector` avança entre os trechos veiculares da rota (saltos de parada em parada).
- Ao focar/clicar em uma parada desagrupada (expandida), o card transmuta opcionalmente para "Inspeção de Parada", exibindo os endereços da parada, tempo/distância viária e permitindo alternar de volta para a inspeção de trechos.

#### E. Resolução de Paradas no Dossiê Markdown e Lista (`exportReport.ts`, `RouteDetailsList.tsx`)
- Em `__utilidades-back-office__/routing-lab/core/exportReport.ts` (`generateSequenceReport`):
  - Aceitar o parâmetro `stops?: readonly LabStop[]`;
  - Mapear `stopMap.get(id)` para extrair as coordenadas da âncora (`stop.anchor.position`), contagem real de pacotes (`stop.packageCount`), quantidade de endereços atendidos a pé e nome do logradouro da âncora;
  - Eliminar qualquer saída `Coordenadas: N/D` para nós de paradas.
- Em `__utilidades-back-office__/routing-lab/browser/components/RouteDetailsList.tsx`:
  - Passar `stops` para `generateSequenceReport`;
  - Tratar tanto paradas agrupadas quanto singletons mapeando `memberDel = deliveryMap.get(stop.deliveryIds[0])` para preencher notas e identificadores limpos.

---

### 3. Proporcionalidade
- **Pediram**: Mais dados no popup de parada (tempo viário a pé, distância circular a pé, raio configurado, distância máxima da âncora), troca de "entregas" por "endereços", popups nas linhas de caminhada, navegação entre paradas veiculares quando agrupada e resolução correta de paradas no relatório sem N/D.
- **Proponho**: Enriquecer `LaboratoryMap.tsx` e `LegInspector.tsx`, além de sanear `exportReport.ts` e `RouteDetailsList.tsx`.
- **Proporcionalidade**: Alterações focadas exclusivamente na camada de telemetria e apresentação visual do laboratório, sem introduzir novas dependências de terceiros e preservando a integridade determinística dos algoritmos.

---

## Decisões tomadas
- **Duplo-vínculo de Tooltip e Popup no Leaflet**: No Leaflet, o operador pode tanto inspecionar por hover (tooltip com auto-posicionamento) quanto clicar para fixar a janela (popup persistente), atendendo a fluxos rápidos de mouse e interações precisas em telas de toque.
- **Resolução Unificada de Paradas e Entregas**: Adicionado suporte direto para identificadores com prefixo `stop_` e mapeamento reverso aos membros individuais em `exportReport.ts` e `RouteDetailsList.tsx`, impedindo que qualquer parada caia no fallback de coordenadas `N/D`.
- **Contrato de Navegação Estável no LegInspector**: A navegação `<` e `>` do `LegInspector` opera estritamente sobre os trechos veiculares da rota ativa, preservando a coerência visual entre as paradas sem saltar endereços internos de grupos fechados.

## O que não foi feito, e por que
- Recomputação dinâmica de matriz pedestre OSM no navegador: os circuitos a pé utilizam as distâncias e métricas já computadas pelo `LocalWalkingProvider` ou estimativa geodésica em grade regular para garantir tempo de renderização em sub-milissegundos.

## Testes de descoberta
- Descoberto que quando `routeSequence` referenciou identificadores `stop_pt_...`, `deliveryMap.get(id)` retornava `undefined` porque os IDs do cenário eram `pt_...`. Adicionada resolução resiliente por `stopMap` e strip de prefixo para garantir coordenadas sempre preenchidas.

## Aprendizados
- A dissociação entre paradas veiculares (`LabStop`) e entregas atômicas (`NormalizedDelivery`) exige que todo componente de relatório e lista receba ambas as coleções ou consulte o repositório consolidado da tentativa para evitar `N/D`.

## Roteiro Sugerido de Validação Manual (Usuário)
1. **Inspeção de Marcadores de Parada Agrupada**:
   - Abrir o laboratório e executar uma rodada com receitas agrupadas (ex: Relocate/Or-opt ou SPIKE Adaptada);
   - Passar o cursor ou clicar sobre um marcador retangular de parada agrupada no mapa;
   - **Verificar**: Presença da decomposição temporal completa e telemetria: (a) Distância de caminhada circular (malha viária), (b) Tempo de caminhada total (malha viária), (c) Tempo de entrega (soma de todos os endereços/pacotes), (d) Tempo de parada (veículo), (e) Tempo total na parada (caminhada + entrega + parada), (f) Raio configurado (ex: 150 m), (g) Distância da mais distante da âncora (linha reta/aérea);
   - **Verificar**: Vocabulário padronizado: "endereços" no lugar de "entregas" (ex: `AGRUPADA (X endereços, 📦 Y)`).

2. **Inspeção de Endereço Individual e Popups Pedestres**:
   - Passar o mouse ou clicar em uma entrega individual ou membro expandido;
   - **Verificar**: Quantidade de pacotes no endereço, tempo de atendimento aos pacotes (`serviceSeconds`), tempo de parada (`stopOverheadSeconds`) e tempo total.
   - Passar o mouse nas linhas tracejadas laranja de caminhada e linhas aéreas;
   - **Verificar**: A tooltip/popup abre acima do cursor do mouse (`direction: top`, `offset: [0, -20]`), sem ficar encoberta pelo ponteiro.

3. **Navegação de Endereços Dentro da Parada (`LegInspector`)**:
   - Clicar em uma parada agrupada para abrir o painel de inspeção;
   - No topo do card, verificar o indicador `Inspeção da Parada #X/Y` acompanhado de `< Endereço #A/B >`;
   - Clicar nas setas `<` e `>` de endereços;
   - **Verificar**: O card avança entre os nós da parada, destacando o trecho a pé (De ➔ Para), distância e tempo de caminhada do trecho, pacotes do endereço e totais da parada;
   - Clicar no botão `Ver Trecho` para retornar à navegação normal de trechos veiculares.

4. **Qualificação Explícita de Distâncias**:
   - Inspecionar a tabela de resultados (`Resultados da Rodada`), o dossiê e os relatórios;
   - **Verificar**: Todo rótulo de distância explicita a modalidade (`caminhada`, `veículo` ou `total (veículo + a pé)`) e a fonte entre parênteses: `(malha viária)` ou `(linha reta/aérea)`.

## Desfecho e Validação Real
1. **Comportamento Observado e Testes**:
   - *Correção da Caminhada Zerada*: Identificado que `scenarioImport.ts` projetava todos os membros no mesmo ponto viário do carro e `evaluateGrouped.ts` utilizava `d.roadProjection?.position`, colapsando as distâncias a pé para zero. Ajustado para usar as coordenadas físicas dos membros (`d.coordinate`), restaurando as distâncias reais de malha viária e tempo a pé nos popups e relatórios.
   - *Decomposição Completa de Tempos*: Implementada a decomposição rigorosa de tempos sem omissões em popups de paradas e de entregas individuais (tempo de caminhada, tempo de atendimento a pacotes via `computeDeliveryServiceSeconds`, overhead de parada do veículo e tempo total somando todas as parcelas).
   - *Navegação Hierárquica no LegInspector*: O card de inspeção agora se adapta contextualmente. Quando focado em uma parada agrupada, exibe controles `<` e `>` para navegar entre os endereços da parada, com botão "Ver Trecho" para alternar de volta aos saltos veiculares entre paradas.
   - *Ergonomia Visual das Tooltips*: Substituído o posicionamento `direction: "center"` por `direction: "top"` com `offset: [0, -20]` nas polilinhas pedestres e aéreas, impedindo que a seta do mouse encubra o texto do popup.
   - *Padronização de Rótulos de Distância*: Todos os cabeçalhos e rótulos de distância no mapa, tabela comparativa e relatórios foram qualificados com a modalidade (`veículo`, `caminhada`, `total`) e o tipo de malha `(malha viária)` ou `(linha reta/aérea)`.
   - *Suíte de Testes Automatizada*: Todos os 54 arquivos de teste e 341 testes do laboratório de roteirização passaram com 100% de sucesso.

2. **Armadilhas Técnicas e Aprendizados de Ambiente**:
   - *Projeção Viária vs Coordenada Física*: Em rotas multimodais com paradas agrupadas, a entrega física vive na calçada/edifício (`del.coordinate`), enquanto a parada do carro vive na malha veicular (`stop.vehicleStop`). Misturar a coordenada projetada com o circuito a pé anula a distância real caminhada pelo operador.
   - *Ciclo de Vida do Estado no React*: O controle de expansão automática de paradas focadas no mapa foi refatorado para utilizar derivação pura com `useMemo` (`effectiveExpandedStopIds`), eliminando chamadas síncronas a `setState` em efeitos e garantindo estabilidade contra renders em cascata e conformidade com `react-hooks/set-state-in-effect`.

3. **Desfecho dos Gates e Conclusão**:
   - `tipos`: Aprovado (`tsc -b` executado em 9.3s).
   - `lint`: Aprovado (`eslint . --fix` executado em 20.6s).
   - `testes`: Aprovado (341 testes executados em 172.1s).
   - `build`: Aprovado (`vite build` gerando bundle de produção em 27.2s).
   - `node mentor.mjs verificar`: Aprovado (29 patches locais reconhecidos, tetos e integridade referencial verdes).

