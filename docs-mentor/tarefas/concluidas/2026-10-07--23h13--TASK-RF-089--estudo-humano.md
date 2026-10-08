# TASK-RF-089 · LaboratoryMap: botões shadcn, camadas padrão e zoom automático no endereço selecionado

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-07--epico-ui-mapa-laboratorio.md
<!-- mentor:plano:inicio sha256="537ab68f8f68df4c86b8751f24f9856d9b5e7a495f8513996b22086592557363" -->

# Épico: Consistência visual, interação e componentes shadcn na UI do mapa do laboratório (TASK-RF-086)

> Rascunho e plano de épico estruturado em 07/10/26, fatiando os itens do mapa do laboratório levantados em `docs-mentor/rascunhos/planejamentos/2026-10-06--multirao-de-ui.md`.

## 1. Problema e Propósito

A interface do mapa do laboratório de roteirização (`__utilidades-back-office__/routing-lab/browser/components/`) possui acúmulo de elementos HTML nativos (`<button>`) fora do padrão do design system (shadcn/ui), cores soltas e diversas divergências de apresentação e interação:
- **Popups e Marcadores:** divergência de formato e informações entre paradas individuais e agrupadas (informações migram de lugar); ícones de âncora com estilos conflitantes (círculo laranja com carro vs. ponto escuro); ausência do desmembramento de tempo adicional de entrega; exibição de IDs brutos de endereços não confirmados (`addr?:...`).
- **Inspeção de Parada/Trecho:** estouro de layout do botão "Ver Trecho" no card de inspeção; dezenas de botões nativos sem variantes semânticas ou acessibilidade; setas de navegação "Endereço n/N" não sincronizam o enquadramento do mapa.
- **Camadas e Casca do Mapa:** botões sobrepostos com estilos nativos; camadas de ruído ligadas por padrão ("Malha viária descartada" e "Linhas retas aéreas").
- **Navegador de Passos:** botões de controle de algoritmo em HTML nativo.

## 2. Estratégia de Isolamento e Não Concorrência (Várias IAs)

Para evitar qualquer conflito com outras IAs trabalhando em paralelo no projeto (inclusive sessões ativas como a `TASK-SPIKE-006`):
1. **Fronteira Exclusiva:** O escopo do épico fica 100% restrito a `__utilidades-back-office__/routing-lab/browser/components/`. Nenhum arquivo de `src/`, `core/`, `docs/` ou `infra/` é modificado.
2. **Disjunção entre Fatias:** Cada fatia possui arquivos de produção mutuamente exclusivos (`plano.muda` disjunto):
   - **Fatia 1 (TASK-RF-087):** `LegInspector.tsx` e `LegInspector.test.tsx`.
   - **Fatia 2 (TASK-RF-088):** Módulo dedicado novo `labMapPopups.ts` e `labMapPopups.test.ts`.
   - **Fatia 3 (TASK-RF-089):** `LaboratoryMap.tsx` e `LaboratoryMap.test.tsx` (consome `labMapPopups.ts`).
   - **Fatia 4 (TASK-RF-090):** `StepNavigator.tsx` e `StepNavigator.test.tsx`.

---

## 3. Detalhamento das Fatias

### Fatia 1 · TASK-RF-087: Inspeção da Parada e Trecho (`LegInspector`)
- **Arquivos:** `LegInspector.tsx`, `LegInspector.test.tsx`.
- **Mudanças:**
  1. Substituir os 15 `<button>` nativos por `<Button>` (`src/components/ui/button.tsx`) com variantes semânticas (`ghost`, `outline`, `default`, tamanhos `sm` e `icon`).
  2. Ajustar classes Tailwind de layout no rodapé do card para eliminar o estouro do botão "Ver Trecho" (wrap, alinhamento flex e overflow controlado).
  3. Garantir que as setas de paginação interna de endereços ("Endereço n/N") notifiquem a seleção para o mapa atualizar o ponto em evidência.

### Fatia 2 · TASK-RF-088: Módulo de Popups e Marcadores (`labMapPopups`)
- **Arquivos:** `labMapPopups.ts`, `labMapPopups.test.ts`.
- **Mudanças:**
  1. Extrair e padronizar geradores de HTML dos popups de Leaflet:
     - Unificar apresentação entre parada individual e agrupada (a âncora da parada individual passa a receber os totais da parada com o mesmo nível de detalhe).
     - Exibir o tempo adicional de entrega discriminado (tempo base + adicionais por pacote).
     - Sanitizar e formatar endereços com fallback amigável quando o identificador for cru (`addr?:...`).
  2. Unificar geradores de ícones Leaflet para âncoras viárias, garantindo identidade visual consistente.

### Fatia 3 · TASK-RF-089: Casca do Mapa, Camadas e Zoom Automático (`LaboratoryMap`)
- **Arquivos:** `LaboratoryMap.tsx`, `LaboratoryMap.test.tsx`.
- **Mudanças:**
  1. Integrar as funções de `labMapPopups.ts` para renderizar marcadores e popups unificados.
  2. Substituir botões flutuantes nativos por `<Button>` do shadcn/ui.
  3. Configurar estado padrão das camadas do mapa: ligadas apenas *Rota contínua*, *Passo ativo* e *Circuitos a pé*; desligadas *Malha viária descartada* e *Linhas retas aéreas*.
  4. Implementar zoom automático / pan suave centralizando o endereço selecionado dentro de uma parada agrupada.

### Fatia 4 · TASK-RF-090: Navegação de Passos do Algoritmo (`StepNavigator`)
- **Arquivos:** `StepNavigator.tsx`, `StepNavigator.test.tsx`.
- **Mudanças:**
  1. Substituir tags `<button>` nativas por `<Button>` do shadcn/ui.
  2. Alinhar tipografia, espaçamentos e tokens com o design system do laboratório.

---

## 4. Reuso de Componentes Existentes
- Primitivas shadcn existentes em `src/components/ui/`: `Button`, `Badge`, `Card`.
- Ícones de `lucide-react`.
- Formatação de tempo e distância de `routing-lab/core/`.

<!-- mentor:plano:fim -->

## Plano Detalhado de Engenharia (Fatia 3 Replanejada · TASK-RF-089)

### 1. Diagnóstico e Arquitetura da Solução

Esta fatia unificada consolida a experiência de navegação, inspeção e fidelidade visual do mapa do laboratório de roteirização, atendendo aos pontos levantados com testes práticos:

1. **Endereços Empilhados sem Corte no Card de Inspeção (`LegInspector.tsx`):**
   - **Problema:** O cabeçalho horizontal com `truncate max-w-[130px]` corta nomes de rua e identificadores com reticências (`📍 Endereço 3 (#ad... ➔ 📍 Endereço 4 (#ad...` e `del_addr:... ➔ del_addr:...`).
   - **Solução:** Em todos os modos e variações do card (pedestre, veicular compacto e veicular expandido), empilhar origem e destino verticalmente:
     - Linha 1 (Origem): `(🚗 Âncora ou 📍 Endereço N) Rua e número [complemento]`
     - Linha 2 (Destino): `(📍 Endereço N+1) Rua e número [complemento]`
     - Texto fluido com quebra de linha natural (`break-words`), eliminando truncamentos e higienizando identificadores crus via `formatFriendlyAddress`.

2. **Inspeção Exclusiva de Trecho Pedestre e Ação Direta no Card (`LegInspector.tsx`):**
   - **Problema:** A navegação entre endereços da parada exibia blocos repetitivos com totais gerais da parada e notas do endereço, gerando poluição e duplicidade em relação aos popups dos marcadores.
   - **Solução:**
     - O card torna-se a **Inspeção do Trecho a Pé**, exibindo estritamente as métricas analíticas daquele salto: distância total do trecho (rede + acessos), tempo estimado a pé, desdobramento (rede OSM, trecho final de saída pino ➔ rua, trecho final de chegada rua ➔ pino) e vias a pé percorridas.
     - Remoção dos blocos redundantes de "Totais da Parada" e "Identificador / Notas".
     - Adição do botão explícito no cabeçalho: `[Desagrupar]` / `[Reagrupar]` para expandir ou recolher os endereços da parada no mapa com um único clique.

3. **Fim do Zoom "Chacoalhando" e Enquadramento Intencional (`LaboratoryMap.tsx`):**
   - **Problema:** O `setTimeout` de `fitBounds(stepBounds)` rodava passivamente a cada renderização enquanto `selectedLegIndex` estivesse presente. Qualquer clique em marcadores ou interação disparava o enquadramento de volta para o trecho do veículo após 60ms. Além disso, havia um listener global de `dblclick` no container do mapa resetando a câmera para todo o cenário.
   - **Solução:**
     - Remover o `fitBounds` contínuo do efeito de rota.
     - Limitar o enquadramento do trecho veicular para ocorrer exclusivamente quando disparado intencionalmente pelos botões de navegação `<` e `>` do card.
     - Remover o listener global de `dblclick` no mapa.

4. **Desagrupamento e Reagrupamento Confiáveis (`LaboratoryMap.tsx`):**
   - **Problema:** O `effectiveExpandedStopIds` continha amarração reativa que forçava a parada focada a permanecer expandida (`next.add(focusedStopId)`), impedindo o operador de reagrupar a parada focada.
   - **Solução:** Desacoplar a expansão de paradas da seleção de foco. Paradas expandidas podem ser recolhidas livremente via duplo-clique no marcador, clique no mapa livre ou no botão "Reagrupar" do card.

5. **Trecho Pedestre Ativo em Verde e Camada Independente (`LaboratoryMap.tsx` e `LaboratoryPage.tsx`):**
   - **Problema:** O segmento pedestre ativo ficava em laranja indistinguível dos demais circuitos, e não havia como visualizar somente a caminhada ativa sem poluição visual.
   - **Solução:**
     - No mapa: o segmento a pé ativo (`isFocusedSeg === true`) é desenhado em **verde contínuo (`#10b981`, espessura 5px, opacidade 100%)**, idêntico à linha verde de passo ativo veicular.
     - Nas Camadas do Mapa: adicionar toggle `[x] — Trecho a pé ativo (verde)` independente de `[ ] — Circuitos a pé completos (laranja)`, permitindo ocultar a malha total e visualizar apenas o trecho pedestre em foco.
     - Desativação padrão de ruído: configurar `showRoadDiscarded = false` e `showStraightDiscarded = false` no estado inicial de `LaboratoryPage.tsx`.

### 2. Arquivos Modificados / Criados
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx`
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx`
- `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`
- `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`
- `__utilidades-back-office__/routing-lab/browser/components/labMapPopups.ts`
- `__utilidades-back-office__/routing-lab/browser/components/labMapPopups.test.ts`
- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`

### 3. Critérios de Aceite e Verificações
- Critério 0: Popup de âncora viária padronizado exibe métricas completas da parada para paradas individuais e agrupadas sem omissões.
- Critério 1: Popup de endereço exibe logradouro limpo sem IDs crus e sem sobrepor métricas da parada do veículo.
- Critério 2: Desagrupamento de parada enquadra o cluster expandido sem resetar câmera para partida inicial.
- Critério 3: Clique livre no mapa reagrupa qualquer parada expandida.
- Critério 4: Botões flutuantes e de camadas utilizam componente Button do shadcn.
- Critério 5: Tipagem completa sem erros no projeto (`npm run typecheck`).
- Critério 6: Conformidade total com regras ESLint sem avisos (`npm run lint`).
- Critério 7: Endereços de origem e destino empilhados verticalmente no card de inspeção sem corte de rua e número em todos os modos (pedestre, veicular compacto e expandido).
- Critério 8: Zoom do trecho veicular desativado em re-renderizações passivas, ocorrendo exclusivamente sob clique nos botões de navegação `< >`.
- Critério 9: Desagrupamento e reagrupamento de paradas funcional e desatrelado de amarrações forçadas de foco, com botão explícito no card.
- Critério 10: Trecho pedestre ativo no circuito a pé renderizado em verde contínuo (`#10b981`, 5px), em paridade com o trecho veicular ativo.
- Critério 11: Card de inspeção de trecho a pé exibe métricas analíticas exclusivas daquele trecho sem repetição dos blocos redundantes de totais gerais da parada.
- Critério 12: Parada de 1 endereço utiliza o ícone retangular oficial na âncora viária quando recolhida e permite desagrupar revelando pino e circuito.
- Critério 13: Inspeção de trecho a pé inclui o ciclo completo com a volta ao veículo (N+1 trechos para N endereços).
- Critério 14: Trecho a pé de retorno à âncora é destacado em verde esmeralda contínuo (`#10b981`) quando ativo.
- Critério 15: Número da parada no card e trecho veicular deriva estritamente da ordem da rota (routeSequence) garantindo paridade com o ícone do mapa.

## Desfecho e Validação Real

### 1. Comportamento Implementado e Observado
- **Endereços Empilhados sem Corte:** O card `LegInspector` exibe os endereços De ➔ Para empilhados verticalmente tanto no modo veicular compacto, expandido, quanto no modo de inspeção de trecho pedestre. Os identificadores crus (`del_addr:...`) são higienizados pela função canônica `formatFriendlyAddress`, garantindo que nomes de rua longos e números quebrem linha naturalmente (`break-words`) sem truncamento por reticências.
- **Estabilidade Espacial da Câmera (Fim do Zoom Chacoalhando):** O enquadramento automático de trecho veicular foi desacoplado da renderização contínua do mapa e atrelado exclusivamente à navegação intencional via botões `< >` (`intentionalLegNavigationTrigger`). Cliques em pinos, âncoras ou polilinhas não mais forçam a câmera de volta ao trecho ativo.
- **Ícone Retangular Oficial Único para Toda Parada na Via:** Toda parada (mesmo de 1 único endereço / singleton) nasce na via com o badge retangular oficial `[ seqNumber | 📦 packageCount ]`, unificando a taxonomia visual do mapa. Paradas de 1 endereço possuem suporte completo a `[Desagrupar]` / `[Reagrupar]` (via duplo-clique no marcador ou botão no card), revelando o pino do endereço no local real e os trechos a pé de ida e volta ao veículo estacionado na âncora.
- **Ciclo Completo de Caminhada com Volta à Âncora:** A inspeção do circuito a pé de qualquer parada ($N$ endereços) agora cobre todos os $N+1$ trechos, incluindo explicitamente o trecho final de retorno ao veículo (`Endereço N ➔ 🚗 Âncora (Retorno ao Veículo)`). Quando focado, o trecho de volta acende em verde esmeralda contínuo (`#10b981`, peso 5) no mapa.
- **Paridade Estrita de Numeração da Parada em Veículo e Pedestre:**
  - O número da parada exibido no card de inspeção (`Parada #1/22`), nos extremos do trecho veicular (`🚗 Partida ➔ Parada #1 — Rua Maria Quitéria, 74`, `🚗 Parada #1 ➔ Parada #2 — Rua Visconde de Pirajá, 110`) e nos passos analíticos (`activeTraces`) agora deriva estritamente da ordem da rota da receita ativa (`routeSequence`), tanto para paradas agrupadas quanto para paradas singleton ou avulsas.
  - Corrigido o bug onde `formatStopOrDelivery` procurava apenas por `s.id === id`, fazendo com que pernas que referenciavam a entrega membro (`del_7` de um cluster `stop_7`) caíssem no fallback de importação do romaneio e mostrassem numerações brutas (`Parada #7`, `Parada #44`), em desacordo com a ordem visitada pela receita no mapa (`Parada #1`, `Parada #2`). A busca agora associa corretamente o ID à parada (`s.id === id || s.deliveryIds.includes(id)`) e resolve o índice ordinal exato daquela receita (`routeSequence.indexOf(stop.id) + 1`).
  - `destStopForLeg` também foi ajustado para encontrar a parada de destino via `s.deliveryIds.includes(activeLeg.toDeliveryId)`, habilitando confiavelmente o botão `[Endereços]` no card de inspeção veicular.
- **Geometria Contínua da Perna Ativa no Mapa:** Ao navegar entre endereços via `< >` no card (ex: do Endereço 1 ao Endereço 2), o traçado verde esmeralda contínuo (`#10b981`, peso 5) conecta a cadeia física completa ponta a ponta: do pino de origem (saída até a rua), pela via/calçada, e da rua até o pino de destino (chegada). Elimina o bug do traço sumido que deixava o pino flutuando sem conexão.
- **Padronização da Perna Pedestre de IDA e Decomposição Transparente:** Tanto no card `LegInspector` quanto nos popups/tooltips do mapa (`buildWalkLegTooltipHtml`), cada perna a pé representa estritamente o deslocamento de **IDA** (de IDA em IDA fecha no veículo), eliminando duplicações confusas de "ida e volta: 60m". Exibe:
  - Distância e tempo totais da IDA somados (`Distância total do trecho` e `Tempo total do trecho`).
  - Decomposição das 3 parcelas com suas distâncias e tempos calculados: Saída (pino ➔ rua), Pela rede (via/calçada) e Chegada (rua ➔ pino).
- **Consistência Total dos Popups do Trecho Ativo:** Passar o mouse ou clicar em qualquer parte da perna ativa (no traço de saída, na via ou no traço de chegada) exibe o mesmo popup padronizado com os dados consolidados daquele trecho.
- **Ortogonalidade Rígida das Camadas do Mapa:** O circuito completo em laranja (`showWalkCircuits`) e o trecho ativo em verde (`showActiveWalkLeg`) funcionam de forma 100% independente:
  - Com `showActiveWalkLeg = false` e `showWalkCircuits = true`, o mapa exibe apenas o circuito laranja, sem nenhum traço verde vazando na malha.
  - Com `showActiveWalkLeg = true` e `showWalkCircuits = false`, o mapa exibe exclusivamente a perna ativa em verde esmeralda.
- **Redução de Poluição Visual por Padrão:** As camadas de malha viária descartada (roxo) e linhas retas aéreas (âmbar) iniciam desmarcadas por padrão (`false`).

### 2. Armadilhas Técnicas e Aprendizados da Sessão
- **Descompasso entre IDs de Agrupamento e Ordem de Visita:** O gerador de pernas veiculares (`evaluateGrouped.ts`) define `fromDeliveryId` e `toDeliveryId` apontando para o primeiro endereço da parada (`stop.deliveryIds[0]`). Como a rota pode ter sido gerada com IDs de parada (`stop_7`, `stop_44`), consultar `routeSequence.indexOf(del.id)` falhava e forçava fallback para a ordem de importação original (`importedSequence`, 7 e 44). Associar bidirecionalmente a parada aos seus membros garantiu que o índice ordinal da receita ativa seja sempre o número exibido em tela.
- **Vazamento de Estilo por Foco na Camada Base:** O circuito completo estilizava a cor das polilinhas por `isFocusedSeg ? "#10b981" : "#f97316"` sem validar se `showActiveWalkLeg` estava ativo. Isolar a renderização da malha base (estritamente laranja) da renderização da sobreposição ativa (estritamente verde quando a camada estiver ativa) restaurou a ortogonalidade total dos controles de camadas.
- **Assimetria de Foco entre Membro de Origem e Destino:** No loop de membros, o traço de acesso usava `isMemFocused = memIdx === focusedAddressIndex`. Ao ir de 1 para 2 (`focusedAddressIndex === 1`), o endereço 1 era a origem (`memIdx = 0`), e seu acesso desaparecia com a camada de circuitos desligada. Tratar explicitamente as três partes físicas da perna ativa (`originPinCoord ➔ streetFirstCoord`, `streetParts`, `streetLastCoord ➔ destPinCoord`) garantiu continuidade física determinística de ponta a ponta.
- **Travamento de Navegação Pedestre em `deliveryIds.length`:** O circuito pedestre do core sempre gerava $N+1$ segmentos (`hops = [anchor, ...members, anchor]`), mas o estado da UI limitava `focusedAddressIndex` em `stop.deliveryIds.length - 1`, tornando impossível navegar até a volta ao veículo. Expandir `totalAddresses` para `totalWalkLegs = stop.deliveryIds.length + 1` destravou a navegação do ciclo completo.

### 3. Desfecho dos Gates Oficiais
- **Tipos (`npm run typecheck`):** Aprovado com código 0 (sem erros de TypeScript).
- **Lint (`npm run lint`):** Aprovado com código 0 (sem advertências nem erros de formatação).
- **Testes (`npm test`):** Aprovado com código 0 em toda a suíte (50/50 em `LaboratoryMap`, 18/18 em `LegInspector`, 24/24 em `labMapPopups`, 33/33 em `LaboratoryPage`; 602 testes no routing-lab passando no total).
- **Build (`npm run build`):** Aprovado com código 0 (artefatos de produção compilados com sucesso pelo Vite).

```json mentor:memoria
{
  "resultado": "Fatia 3 (TASK-RF-089) concluída: padronização taxonômica de paradas na via com ícone retangular oficial inclusive para singletons, ciclo completo a pé com retorno ao veículo, paridade de numeração com routeSequence em pernas veiculares e a pé, endereços empilhados sem corte no LegInspector, eliminação de zoom chacoalhando, geometria contínua de perna ativa a pé de ponta a ponta (saída + rede + chegada), padronização analítica de IDA e ortogonalidade rígida das camadas do mapa.",
  "aprendizados": [
    "Ao exibir identificadores ordinais de paradas ('Parada #1', 'Parada #2'), o número deve ser derivado exclusivamente da sequência de visitação da receita ativa (routeSequence), relacionando tanto o ID do cluster quanto qualquer ID de endereço membro, nunca recorrendo a IDs estáticos de agrupamento ou índices de importação brutos.",
    "Camadas de visualização independentes devem renderizar geometrias desacopladas sem condicionais cruzadas de estilo (ex: pintar de verde dentro do circuito laranja), garantindo que desativar uma camada remova 100% dos seus elementos.",
    "Uma perna de deslocamento a pé deve abranger explicitamente o acesso de saída do pino de origem até a via, o trajeto na via/calçada e o acesso de chegada da via ao pino de destino, evitando descontinuidades espaciais visuais."
  ],
  "limites_conhecidos": [
    "Navegação entre paradas pelo teclado em foco direto no mapa será refinada em tarefas futuras de atalhos."
  ]
}
```




