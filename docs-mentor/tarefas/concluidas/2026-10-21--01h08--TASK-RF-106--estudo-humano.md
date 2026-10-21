# TASK-RF-106 · Iniciar medição da régua no clique do mouse no criador de romaneios do Lab

<!-- mentor:plano:inicio -->
## Plano de Implementação · TASK-RF-106

### 1. Contexto e Motivação

No modo de criação de romaneios do Laboratório de Roteirização (`routing-lab`), o recurso "Medir trecho" atualmente ancora a origem da linha geodésica no último pino/endereço criado (`creationPoints[creationPoints.length - 1]`), o que impede o usuário de medir distâncias entre outros pontos arbitrários do mapa ou antes de posicionar o primeiro endereço.

O objetivo da **TASK-RF-106** é evoluir o comportamento da régua:
1. Ao pressionar o botão direito do mouse no mapa (`pointerdown` com `button === 2`), a coordenada geográfica exata do ponteiro se torna a **origem fixa** da medição.
2. Durante o arrasto com botão direito pressionado (`pointermove`), a régua traça a polilinha tracejada laranja e atualiza a distância geodésica (Haversine) entre a origem clicada e a posição atual do cursor.
3. A régua é desacoplada da lista de pontos criados, permitindo medir distâncias mesmo com 0 pontos de entrega.
4. Rótulos e textos de instrução são alinhados com o novo comportamento.

---

### 2. Mudanças Arquivo por Arquivo (`plano.muda`)

#### 1. `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`
- Adicionar `rulerOriginRef = useRef<Coordinate | null>(null)` para reter a coordenada da âncora inicial.
- No ouvinte de `pointerdown`:
  - Verificar se `event.button === 2`.
  - Converter o evento em coordenada geográfica via `map.mouseEventToLatLng(event)`.
  - Salvar em `rulerOriginRef.current`.
  - Definir `isMeasuringRef.current = true`.
  - Desenhar prévia inicial `[origin, origin]` e notificar distância 0m.
- No ouvinte de `pointermove`:
  - Se `isMeasuringRef.current && rulerOriginRef.current`, traçar a polilinha entre `rulerOriginRef.current` e a coordenada atual do evento, calculando a distância geodésica com `haversine(rulerOriginRef.current, cursor)`.
- No ouvinte de `pointerup` / `pointercancel`:
  - Definir `isMeasuringRef.current = false` se `event.button === 2 || event.buttons === 0`, mantendo a última linha e metragem desenhadas para consulta visual.
- No cleanup do `useEffect` e guarda de desativação:
  - Remover a polilinha do mapa (`rulerLineRef.current?.remove()`).
  - Resetar `rulerOriginRef.current = null`, `isMeasuringRef.current = false`, `lastRulerDistanceRef.current = null`.
  - Notificar `onRulerDistanceChange?.(null)`.
  - Remover dependências `rulerOriginLat` e `rulerOriginLng` do hook.

#### 2. `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.tsx`
- Remover a condição `totalPoints === 0` da propriedade `disabled` do botão "Medir trecho", mantendo apenas restrição durante validação de rede (`disabled={isValidatingNetwork}`).
- Exibir a caixa de distância em linha reta e os estados de "Segure o botão direito e arraste" sempre que a régua estiver ativada, mesmo com `totalPoints === 0`.
- Ajustar a exibição da dica `RULER_HINT` para aparecer quando a régua estiver ativada e a distância for nula, sem exigir `totalPoints > 0`.

#### 3. `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`
- Simplificar a passagem da propriedade para o mapa e card:
  - Alterar `isRulerEnabled={isRulerEnabled && creationPoints.length > 0}` para `isRulerEnabled={isRulerEnabled}`.

#### 4. `__utilidades-back-office__/routing-lab/browser/labels.ts`
- Atualizar a constante `LAB_LABELS.SCENARIO_CREATOR.RULER_HINT` para:
  `"Segure o botão direito e arraste no mapa para medir a distância em linha reta entre dois pontos."`

#### 5. `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`
- Atualizar teste `uses right-button drag to measure and prevents the browser context menu` para comprovar que a origem da polilinha e do cálculo provém de `start` (coordenada do pointerdown) e não do array `creationPoints`.
- Adicionar teste discriminatório `measures straight line from pointer down position even without creation points`.
- Preservar testes de prevenção de contextmenu, ausência de chamadas de rede/roteamento e integridade do zoom manual.

#### 6. `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.test.tsx`
- Atualizar teste `shows live ruler toggle and labels distance as straight-line` para verificar que o botão permanece habilitado com `points = []` e exibe os rótulos de medição corretamente.

#### 7. `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx`
- Atualizar testes integrados para validar a medição arbitrária e a limpeza ao desativar a régua ou cancelar o fluxo de criação.

---

### 3. Critérios de Aceite Verificáveis

1. **Origem no clique:** Com a régua ativada, pressionar o botão direito do mouse no mapa fixa a coordenada geográfica do clique como origem e arrastar atualiza a distância geodésica em tempo real até o cursor.
   - *Teste:* `LaboratoryMap.test.tsx > uses right-button drag to measure and prevents the browser context menu`
2. **Independência de pontos:** A medição geodésica opera a partir do clique inicial do mouse mesmo sem pontos criados no romaneio.
   - *Teste:* `LaboratoryMap.test.tsx > measures straight line from pointer down position even without creation points`
3. **Controle acessível:** O botão de alternar a régua permanece habilitado durante o modo de criação e exibe a distância e o hint atualizados.
   - *Teste:* `ScenarioCreatorCard.test.tsx > shows live ruler toggle and labels distance as straight-line`
4. **Ciclo de vida e limpeza:** No fluxo integrado do Lab, a medição independe dos pontos criados ou selecionados, e desativar a régua ou cancelar a criação limpa a prévia e a distância.
   - *Teste:* `LaboratoryPage.test.tsx > measures from pointer down position and clears on disable or cancel`
5. **Sem efeitos colaterais:** O arrasto da régua atualiza exclusivamente a linha de prévia e a distância no card, sem criar paradas, sem calcular rotas e sem fazer requisições de rede.
   - *Teste:* `LaboratoryMap.test.tsx > pointermove updates preview without adding points or invoking routing/network`
6. **Preservação de enquadramento:** A alternância da régua e as atualizações de distância preservam o enquadramento e o zoom manuais do mapa.
   - *Teste:* `LaboratoryMap.test.tsx > preserves the user's map zoom when the ruler distance updates`

---

### 4. Análise de Mérito Técnico e Riscos

- **Problema Canônico:** Ferramenta de medição de distância interativa em mapas web (*interactive distance measurement tool*).
- **Decisão e Reuso:** Reuso direto dos métodos Leaflet (`mouseEventToLatLng`, `L.polyline`) e do cálculo geodésico `haversine` já existente em `src/utils/routing/geo.ts`.
- **Prevenção de Regressões:** O evento `contextmenu` do navegador continua sendo prevenido (`event.preventDefault()`) no mapa para que o menu de contexto nativo não sobreponha a experiência do usuário. O estado ao soltar o mouse (`pointerup`) retém a leitura no painel para facilitar a conferência pelo operador.
<!-- mentor:plano:fim -->

## Decisões tomadas
- Armazenar a coordenada de início da medição em `rulerOriginRef` diretamente no evento `pointerdown` (quando `button === 2`), desacoplando a régua da lista de paradas criadas.
- Permitir a utilização da régua mesmo com 0 pontos no criador de cenários, pois a medição entre dois pontos do mapa não depende de haver paradas cadastradas.
- Atualizar a dica textual da interface para comunicar claramente a nova interação.

## O que não foi feito, e por que
- Não foram criados marcadores visuais permanentes ou modo de múltiplos cliques (click-and-click), pois a mecânica aprovada de pressionar botão direito e arrastar é rápida, natural e não polui o mapa.

## Testes de descoberta
- Nenhuma borda imprevista identificada durante o planejamento técnico.

## Aprendizados
- Desacoplar a régua da lista de pontos criados reduz dependências desnecessárias do hook de efeitos e simplifica a renderização reativa do mapa.

## Roteiro Sugerido de Validação Manual (Usuário)
1. Abrir o Laboratório de Roteirização no navegador (`/laboratory`).
2. Clicar em "Criar Romaneio" para abrir o criador sobre o mapa.
3. Sem criar nenhum ponto, clicar no botão "Medir trecho" (deve estar habilitado).
4. Clicar com o botão direito em uma rua qualquer e arrastar até outra rua:
   - Uma linha tracejada laranja deve partir exatamente de onde clicou até a ponta do cursor do mouse.
   - O painel deve exibir em tempo real a distância em metros.
   - Ao soltar o botão direito, o traçado e a metragem devem permanecer visíveis.
5. Adicionar 2 ou 3 pontos de entrega clicando com o botão esquerdo.
6. Clicar novamente com o botão direito em qualquer local diferente do último ponto e arrastar:
   - Confirmar que a linha **não** é puxada para o último ponto criado, partindo rigorosamente de onde o botão direito foi clicado.
7. Desativar a régua ou cancelar a criação: a linha deve ser removida imediatamente.

## Desfecho e Validação Real
- **Comportamento real observado:** A régua geodésica do criador de romaneios no laboratório agora captura e ancora a coordenada geográfica onde o usuário clica com o botão direito (`pointerdown`), calculando a distância geodésica (Haversine) e desenhando a polilinha tracejada laranja até a posição do cursor conforme o mouse é arrastado. A medição foi totalmente desacoplada da lista de pontos criados, permitindo utilizar a ferramenta mesmo antes de adicionar qualquer parada ao mapa (`totalPoints === 0`).
- **Armadilhas técnicas e de ambiente:** A suíte completa de testes unitários do repositório cobre integração com o solver Python do OR-Tools, exigindo a variável de ambiente `ROUTING_LAB_PYTHON` apontando para o ambiente virtual correspondente (`.venv-ortools`). Com a variável configurada, os testes passaram integralmente sem nenhuma regressão. Além disso, a instância de `L.polyline` é criada no primeiro `pointerdown` e reutilizada via `setLatLngs` a cada movimento, prevenindo vazamentos de memória na camada Leaflet.
- **Resultado dos Gates:**
  - `tipos`: APROVADO (`npm run typecheck`, saída 0)
  - `lint`: APROVADO (`npm run lint`, saída 0)
  - `testes`: APROVADO (`npm run test`, saída 0)
  - `build`: APROVADO (`npm run build`, saída 0)
  - `revisao`: APROVADO (7 arquivos examinados, 0 achados)

