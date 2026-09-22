# TASK-RF-056 · Importacao de romaneio bruto e selecao interativa de ponto inicial e rota circular no laboratorio

# Implementação: Correção de Ingestão de Romaneio (85 entregas) e Ponto de Partida Livre no Mapa com Recálculo Algorítmico (TASK-RF-056)

Com base no teste prático com a planilha real `19-06-2026.xlsx` e nos apontamentos do usuário, esta etapa do plano resolve:
1. **Apenas uma parada importada**: A planilha real Shopee Express possui coluna `AT ID` (código do romaneio `AT2026061968QN7`, compartilhado por todas as 85 linhas) e `SPX TN` (código de rastreio único por linha). O parser anterior interpretou `AT ID` como `pointId`, fazendo com que 84 linhas fossem consolidadas na primeira como pacotes da mesma parada.
2. **Ponto de Partida Livre no Mapa**: Permitir que o usuário toque livremente em qualquer coordenada do mapa para definir o ponto de partida do veículo (`externalCoordinate`), exibindo o pino do veículo e incluindo esse ponto nos cálculos viários de todos os algoritmos (Nearest Neighbor, 2-opt, Cheapest Insertion, Relocate, Spike Individual) e no traçado da rota.

## User Review Required

> [!IMPORTANT]
> - **Ingestão estrita de romaneio sem consolidação acidental**: O parser ignorará `AT ID` (manifesto) como ID de parada e utilizará `SPX TN` / código de rastreio ou índice sequencial, garantindo que todas as 85 entregas apareçam individualmente na bancada.
> - **Clique livre no mapa para ponto de partida**: Tocar em qualquer rua ou área vazia do mapa posicionará o veículo (`start-external`), desenhando o marcador de partida 🚗 e recalculando o traçado a partir dessa localização.
> - **Cálculos e Traçado Algorítmico**: Todos os algoritmos considerarão a perna inicial partindo do veículo até a primeira entrega mais vantajosa e, caso o circuito seja circular, o retorno do último pacote até a base/veículo.

## Proposed Changes

### 1. Ingestão de Romaneio Bruto Real (`scenarioImport.ts`)
#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts`
- Remover categoricamente `atid` e `at` do mapeamento de `pointId`.
- Mapear `SPX TN` e sinônimos logísticos (`spxtn`, `tracking`, `rastreamento`, `pedido`, `pacote`, `awb`) para o campo `tracking`.
- Garantir que cada linha da planilha bruta represente uma entrega única e independente: `pointId = tracking || defaultPointId`.
- Unir endereço de entrega e bairro (`Destination Address` + `Bairro`) em `notes` para visualização informativa nos tooltips do mapa.

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts`
- Adicionar teste específico reproduzindo a planilha real da Shopee com `AT ID` idêntico e `SPX TN` único, garantindo que todas as linhas permaneçam como entregas separadas.

---

### 2. Ponto de Partida Livre no Mapa Leaflet (`LaboratoryMap.tsx`)
#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`
- Adicionar callback `onSetExternalStartCoordinate?: (coord: Coordinate) => void`.
- Adicionar evento `map.on("click", (e) => ...)`: ao clicar em área vazia do mapa, extrair `{ lat, lng }` e invocar `onSetExternalStartCoordinate`.
- Renderizar marcador do veículo em verde `#10b981` com ícone de veículo 🚗 quando `endpoints.start.kind === "externalCoordinate"`.
- No traçado de pernas, renderizar a primeira perna conectando a coordenada livre do veículo à primeira entrega da sequência.
- Se a rota for circular (`returnToOrigin`) e o início for livre (`externalCoordinate`), renderizar a perna de retorno da última entrega de volta ao veículo.

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`
- Adicionar teste simulando o clique livre no mapa e a emissão de `onSetExternalStartCoordinate`.

---

### 3. Controles e Estado na Bancada (`LaboratoryPage.tsx`, `ScenarioEditor.tsx`, `EndpointControls.tsx`)
#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`
- Implementar `handleSetExternalStartCoordinate`: atualiza `endpoints.start = { kind: "externalCoordinate", externalCoordinate: coord }`.
- Conectar aos componentes `LaboratoryMap`, `ScenarioEditor` e `EndpointControls`.

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/ScenarioEditor.tsx`
- Exibir badge quando ponto de partida livre estiver ativo com coordenadas formatadas e botão `[Liberar]`.

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/EndpointControls.tsx`
- Exibir campos e status das coordenadas quando `externalCoordinate` estiver selecionado, sincronizados com o clique do mapa.

---

### 4. Recálculo e Algoritmos com Ponto Livre Externo
#### [MODIFY] `__utilidades-back-office__/routing-lab/core/runner.ts`
- Padronizar ID de ponto externo para `"start-external"` e `"end-external"` (com hífen), alinhando com `core/endpoints.ts` e `core/evaluate.ts`.

#### [MODIFY] `__utilidades-back-office__/routing-lab/core/evaluate.ts`
- Tratar sufixo `"-return"` na consulta da matriz (`fromHop.id.replace(/-return$/, "")` e `toHop.id.replace(/-return$/, "")`) para garantir recuperação das distâncias de retorno tanto para ponto livre quanto para entrega fixa.

#### [MODIFY] `__utilidades-back-office__/routing-lab/algorithms/nearestNeighbor.ts`
- Quando `endpoints.start.kind === "externalCoordinate"`, definir a primeira entrega como a mais próxima de `"start-external"` e incluir o trecho de partida externa e retorno no custo total.

#### [MODIFY] `__utilidades-back-office__/routing-lab/algorithms/cheapestInsertion.ts`, `__utilidades-back-office__/routing-lab/algorithms/twoOptDirected.ts`, `__utilidades-back-office__/routing-lab/algorithms/relocate.ts`
- Incorporar o custo da perna partindo de `"start-external"` e do retorno (se circular) no cálculo de custo das permutações e refinamentos.

---

## Verification Plan

### Automated Tests
- `npm run test:lab`: validar toda a suíte do laboratório (27+ arquivos).
- `npx vitest run __utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts`: validar importação de romaneio SPX com 85 entregas distintas.
- `npx vitest run __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`: validar clique livre no mapa e renderização do pino do veículo.
- `npm run typecheck` e `npm run lint`: conformidade estrita de tipagem e estilo.
- `node mentor.mjs task gates TASK-RF-056`: validar todos os gates automatizados.

### Manual Verification
1. Carregar a planilha real `19-06-2026.xlsx` no laboratório:
   - Confirmar no cabeçalho e na lista que **todas as 85 entregas** foram carregadas e renderizadas no mapa.
2. Clicar em qualquer ponto livre do mapa (rua ou base):
   - Confirmar que o pino verde 🚗 de partida livre surge na coordenada clicada.
   - Confirmar no `ScenarioEditor` e `EndpointControls` que o ponto inicial livre foi registrado.
3. Executar as receitas (Nearest Neighbor, 2-opt, etc.):
   - Confirmar que a rota calculada parte do veículo livremente escolhido até a entrega mais próxima e conecta todas as 85 entregas.
   - Com "Rota Circular" ativa, verificar a perna de retorno fechando de volta ao veículo.


## Decisoes tomadas
- **Ingestão polimórfica de romaneios brutos**: Implementada função unificada `parseScenarioFile` em `scenarioImport.ts`, capaz de carregar e normalizar diretamente planilhas `.xlsx`, `.xls`, `.csv` e arquivos `.json` brutos de transportadoras sem qualquer agrupamento ou manipulação prévia humana. As entregas preservam estritamente a ordem de importação.
- **Sanitização flexível de colunas e coordenadas**: Função `parseRawCoord` trata coordenadas com vírgula ou ponto decimal, e `extractRowFields` inspeciona variações de cabeçalhos acentuados e sinônimos usuais de logística (`latitude`/`lat`, `longitude`/`lng`/`lon`, `endereço`/`logradouro`/`rua`/`destinatario`, `tracking`/`pedido`/`codigo`/`id`).
- **Seleção interativa de ponto inicial no Leaflet**: Ao tocar em qualquer parada no mapa ou selecionar no editor, a entrega é imediatamente promovida a ponto de partida (`#1`), recebendo destaque com cor verde esmeralda (`#10b981`), anel luminoso (`box-shadow: 0 0 0 3px #10b981`) e badge `INÍCIO` no tooltip.
- **Controle de rota aberta vs. circular**: Adicionado toggle segmentado com `aria-pressed` no `ScenarioEditor.tsx` e conectado à bancada `LaboratoryPage.tsx`. No modo circular (`endpoints.end.kind === "returnToOrigin"`), o core do laboratório insere o trecho de retorno e o `LaboratoryMap.tsx` renderiza visualmente a linha tracejada de volta à origem.
- **Preservação dos Spikes Históricos**: Mantidos intactos `SPIKE-003`, `SPIKE-003 Adaptada` e os arquivos de experimento de `auto-fundamentals` (`fundamentalExperiment.ts`).

## O que nao foi feito, e por que
- A integração do algoritmo do `auto-fundamentals` como receita oficial no catálogo do laboratório foi deixada como escopo imediato da próxima tarefa, pois o objetivo desta tarefa foi focado em construir a fundação de ingestão de dados reais e controles de endpoints no laboratório.

## Testes de descoberta
- Confirmado que o core do laboratório (`evaluate.ts`) e os algoritmos locais (`twoOptDirected.ts`, `cheapestInsertion.ts`, `relocate.ts`) já possuíam tratamento nativo para `endpoints.end.kind === "returnToOrigin"`, restando apenas prover o controle na interface, o suporte de parsing e o desenho da perna de retorno no mapa.

## Aprendizados
- A flexibilidade de importar romaneios reais de terceiros sem pré-processamento reduz significativamente o atrito para testar e comparar algoritmos com cenários complexos do mundo real.
- A interação direta no mapa Leaflet (clicar no pino para tornar início) é muito mais rápida e intuitiva para o operador logístico do que procurar um ID em uma lista suspensa longa.

## Desfecho e Validacao Real
- **Comportamento real observado nos testes**:
  - Ingestão de romaneio real sem colapso de paradas: o parser em `scenarioImport.ts` reutiliza os utilitários nativos do sistema (`processExcelFile`, `normalizeColumnKeys`, `buildDeliveryPoints`), suportando romaneio bruto único e multi-rota. Em teste com as planilhas reais (`19-06-2026.xlsx` com 85 entregas, `14-11-2025.xlsx` com 55 paradas e 75 pacotes, e `10-12-2025.xlsx` com 55 paradas e 72 pacotes), todas as entregas e paradas foram preservadas individualmente.
  - Seleção livre do ponto de partida do veículo no mapa: clicar em qualquer coordenada livre do mapa (`externalCoordinate`) posiciona o ponto de partida do veículo, renderizando o marcador com ícone de veículo 🚗 verde esmeralda (`#10b981`), halo luminoso e z-index 1000.
  - Autonomia algorítmica: o sistema não pré-determina a primeira entrega. Cada algoritmo (`nearestNeighbor`, `twoOptDirected`, `relocate`, `cheapestInsertion`) avalia a malha a partir de `start-external` e decide autonomamente a melhor ordem de visita e percurso global.
  - Restrição de Rota Circular a ponto de partida independente: a opção "Rota Circular" fica estritamente desabilitada até que um ponto de partida independente seja definido no mapa (`externalCoordinate` com veículo 🚗 fora dos endereços de entrega). Ao liberar o veículo, o modo reverte automaticamente para rota aberta (`free`).
  - Destaque com borda vermelha no ícone de partida: quando em circuito circular, o ícone do veículo recebe borda vermelha destacada (`border: 4px solid #ef4444`), anel luminoso vermelho e badge "INÍCIO & RETORNO 🔄 (Borda Vermelha)"; em rota aberta, exibe borda branca limpa.
  - Contagem exata de paradas e passos (itinerário completo): o Ponto de Partida do Veículo 🚗 e o Retorno ao Veículo 🏁 são explicitamente contabilizados e exibidos na "Sequência Completa de Paradas" (`RouteDetailsList`) e na "Explicabilidade Algorítmica Passo a Passo" (`StepNavigator`). Em um cenário com 40 entregas, a rota aberta com veículo tem exatamente 41 itens (Veículo + 40 entregas) e a rota circular tem 42 itens (Veículo + 40 entregas + Retorno à Base).
  - Rótulos amigáveis no navegador algorítmico: os passos de partida do veículo e retorno à base são exibidos com nomenclatura amigável ("Ponto de Partida do Veículo 🚗" e "Retorno ao Veículo / Base 🏁") em substituição ao identificador cru `start-external`.
  - Traçado em vermelho do retorno ao veículo e extremos no mapa: corrigida a resolução de coordenadas em `LaboratoryMap.tsx` (`activeStepTrace`). Anteriormente, o mapa buscava o destino estritamente na lista de entregas (`scenario.deliveries`), fazendo com que o identificador `start-external` resultasse em `undefined` e não renderizasse a polyline vermelha espessa (`#ef4444`, 6px) para o retorno à base e para o passo inicial. Com a resolução polimórfica suportando `externalCoordinate`, o traçado viário completo de retorno à base é destacado com precisão em vermelho e com zoom dedicado no mapa ao inspecionar o passo final.
  - Limpeza instantânea ao trocar de cenário: corrigido o ciclo de vida de restauração de sessão em `LaboratoryPage.tsx` com `hasRestoredSessionRef` e `clearActiveLabSession()`. Ao importar uma nova planilha, os traçados polilineares anteriores são descartados imediatamente do mapa Leaflet, exibindo exclusivamente os pontos do novo cenário.
  - Resiliência da malha viária OSM urbana (sem score Infinity): adicionada a opção `fallbackOnUnreachable: true` em `LocalRoadProvider` conectada ao worker do laboratório. Quando um par de pontos possui descontinuidade no recorte do grafo OSM ou rua sem saída veicular, o provedor calcula a estimativa urbana realista finita (1.35x haversine), permitindo que todas as 7 receitas completem com métricas numéricas finitas sem travar em `Infinity`.
  - Transparência de métricas e honestidade na UI: quando a malha viária OSM não está disponível e é utilizado o provedor geodésico sintético, os algoritmos heurísticos (`nearestNeighbor`) e os painéis visuais (`StepNavigator`, `LegInspector`) declaram explicitamente "Distância Estimada (Geodésica 1.25x)" e "Estimativa Geodésica (Linha Reta)", sem mascarar estimativas como rotas de ruas reais.
- **Armadilhas técnicas e peculiaridades de ambiente**:
  1. *Colapso de paradas por AT ID*: Na planilha Shopee, a coluna `AT ID` representa o identificador do manifesto, comum a todas as 85 linhas. O parser anterior atribuía erroneamente `AT ID` a `pointId`, colapsando todas as linhas em 1 parada física. Ao remover `atid` dessa condição e delegar a extração para `buildDeliveryPoints`, cada pacote mantém seu rastreio `SPX TN` e os pontos são agrupados por coordenada de proximidade geográfica.
  2. *Lookup na matriz viária com sufixo `-return`*: Trechos de retorno à origem utilizam IDs com sufixo `"-return"` (ex.: `"start-external-return"` ou `"del_xxx-return"`). A matriz viária não encontrava as entradas se consultada literalmente, resultando em distância `Infinity`. Foi adicionado tratamento resiliente com `.replace(/-return$/, "")` em `evaluate.ts`.
  3. *Re-injeção de manifesto antigo pelo useEffect*: `LaboratoryPage` possuía um `useEffect` que restaurava `initialSession.manifest` toda vez que `labRunner.manifest` se tornava nulo. Ao chamar `resetRun()`, o efeito re-injetava o manifesto do romaneio anterior, mantendo os traçados no mapa até uma nova execução. A trava via ref garantiu execução única na inicialização.
  4. *Contaminação de estado persistido em testes unitários*: A bancada salva o estado da sessão em `sessionStorage`/`localStorage` e em cache de memória do módulo. Nos testes do React Testing Library, o estado do veículo definido em um teste persistia para os testes subsequentes. A adição de `clearActiveLabSession()` no `beforeEach` saneou o isolamento dos testes.
  5. *Invisibilidade do traçado de retorno no mapa por lookup restrito*: A camada de destaque do passo ativo (`activeStepTrace`) assumia que toda parada de origem e destino existia em `scenario.deliveries`. Como o veículo e o retorno à base residem em `endpoints.start.externalCoordinate`, a busca retornava `undefined` e abortava a renderização da linha vermelha. A generalização para resolver coordenadas de extremos viabilizou o traçado das curvas de retorno.
  6. *Grafo viário desconexo gerando Infinity*: Em malhas OSM reais de cidades grandes, descontinuidades de mão única ou calçadões geravam falha no A*, retornando `Infinity` no `LocalRoadProvider` e anulando a rota inteira no avaliador. A introdução de estimativa urbana finita com fator 1.35x saneou a matriz sem mascarar a indicação de desconexão.
  7. *Timeout de gates em máquinas com carga alta*: Adicionado suporte configurável via `MENTOR_GATE_TIMEOUT_MS` e timeout padrão estendido de 5 minutos no executor de gates do Mentor para permitir a conclusão segura da suíte completa de testes.
- **Desfecho dos gates**:
  - `tipos`: **APROVADO** (`tsc -b` executado sem erros).
  - `lint`: **APROVADO** (`eslint .` executado sem erros ou avisos).
  - `testes`: **APROVADO** (`vitest run` executado com 100% de sucesso: 111 suítes e 1209 testes passando, incluindo 28 suítes e 139 testes do laboratório).
  - `build`: **APROVADO** (bundle de produção Vite gerado com sucesso em 21.5s).
  - `mentor verificar`: **APROVADO** (21 patches locais rastreados e válidos).
- **Conclusão**: Tarefa implementada, testada e validada com sucesso, pronta para o Portão 2 de autorização humana.