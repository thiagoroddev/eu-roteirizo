# TASK-RF-110 · Unificação da régua nos pinos de entrega e reposicionamento com botão direito

## Plano Técnico de Engenharia (Preservado)

### 1. Contexto e Motivação
Nas tarefas anteriores (`TASK-RF-107`, `TASK-RF-108`, `TASK-RF-109`), introduzimos a régua multitrecho, decomposição temporal e calibração no Criador de Romaneios. No entanto, a régua operava com um segundo conjunto de nós e pinos paralelos ($A, B, C\dots$), exigindo que o operador marcasse as entregas ($1, 2, 3\dots$) e depois clicasse novamente em cima dos mesmos locais para medir.

Esta tarefa unifica as entregas e a régua através de três pilares:
1. **Unificação dos Pinos com Medição Seletiva:** A régua opera diretamente sobre os próprios pinos de entrega criados (#1, #2, #3...), sem criar nós paralelos $A, B, C$. Com a régua ativada, ela não conecta automaticamente todas as 10 entregas de uma vez para não poluir o card. O operador clica em um pino de início (ex.: #2); ao mover o cursor pelo mapa, um traçado elástico pontilhado acompanha o mouse em tempo real com indicador de distância e tempo a pé; ao clicar em outro pino (ex.: #3), fixa a medição exclusivamente naquele trecho (#2 ➔ #3), decompondo no card apenas o trecho medido. Se desejar estender para um terceiro pino (#4), basta clicar nele.
2. **Interação com Botão Direito do Mouse:**
   - **Clique único rápido em área livre do mapa (< 450 ms e < 6 px):** Ativa ou desativa a régua como atalho rápido (*toggle* sem necessidade de ir até o card). Ao desativar, o operador pode clicar com o botão esquerdo para criar um novo ponto exatamente na posição/distância planejada.
   - **Arrasto de pinos com botão direito (*Right-Click Drag*):** Pressionar o botão direito sobre qualquer pino de entrega permite arrastá-lo e soltá-lo em uma nova posição no mapa.
3. **Métrica em Tempo Real durante o Arrasto:** Durante o movimento de arrasto do pino com o botão direito, um tooltip flutuante colado ao marcador exibe as distâncias em metros para as entregas vizinhas em tempo real (ex.: `#2 · 📏 #1 (120m) ➔ #3 (180m)`), permitindo soltar o pino na distância exata planejada. Se a régua estiver medindo esse pino, a linha da régua e o total no card também se atualizam em tempo real a cada pixel.

---

### 2. Contratos Técnicos e Arquitetura

#### 2.1 Extensão de Propriedades em `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`
```ts
export interface LaboratoryMapProps {
  // ...
  readonly onUpdateCreationPointCoordinate?: (index: number, coordinate: Coordinate) => void;
  readonly onToggleRuler?: (enabled: boolean) => void;
  readonly onRulerPointLabelsChange?: (labels: string[]) => void;
}
```

#### 2.2 Mecânica de Eventos do Botão Direito no Mapa e nos Pinos
1. **No Marcador do Pino de Entrega (`creationPoints`):**
   - Ao receber `mousedown` com `event.button === 2`:
     - Registra `isDraggingThisPin = true`.
     - Desativa temporariamente o panning do mapa (`map.dragging.disable()`).
     - Altera o cursor do contêiner para `grabbing`.
     - Intercepta `contextmenu` nativo via `preventDefault()` e `stopPropagation()`.
   - Durante `mousemove` (capturado na `window` e no `map`):
     - Atualiza a posição visual do marcador (`marker.setLatLng`).
     - Calcula as distâncias geodésicas (`haversine`) para o ponto anterior e o próximo ponto.
     - Atualiza dinamicamente o conteúdo do tooltip com `marker.setTooltipContent(...)` e o abre com `marker.openTooltip()`.
     - Se `isRulerEnabled === true` e o pino fizer parte dos índices medidos, atualiza a polyline da régua e emite `onRulerDistanceChange` em tempo real.
   - Ao receber `mouseup` com `event.button === 2`:
     - Reativa o panning do mapa (`map.dragging.enable()`).
     - Restaura o cursor para o estado original e restaura o texto de instrução no tooltip.
     - Aciona `onUpdateCreationPointCoordinate(index, finalCoord)`.
     - Ativa flag de amortecimento temporizada (`didDragPinRef = true` por 350ms) para impedir que o `mouseup` seja interpretado como clique livre no mapa.

2. **Na Área Livre do Mapa (`LaboratoryMap.tsx`):**
   - No evento `mousedown` com `event.button === 2` em área livre (sem pino sob o cursor): registra coordenadas iniciais e timestamp.
   - No evento `mouseup` com `event.button === 2`: calcula o delta $(\Delta x, \Delta y)$ e $\Delta t$.
   - Se $\Delta x < 6$ px, $\Delta y < 6$ px e $\Delta t < 450$ ms, e `didDragPinRef === false`: aciona `onToggleRuler(!isRulerEnabled)`.
   - Se o operador arrastar o mapa ou pressionar longamente, o estado da régua não é alternado.

#### 2.3 Medição Seletiva e Traçado Elástico em Tempo Real
- Quando `isRulerEnabled === true`:
   - A régua inicia limpa (`rulerSelectedIndicesRef = []`), exibindo no card a instrução: "Clique em uma entrega para iniciar a medição".
   - Ao clicar em um pino de início (ex.: #1), inicia o modo de medição (`[0]`) e ativa a puxada elástica a partir dele (`elasticOriginIndexRef = 0`).
   - Ao mover o mouse pelo mapa, desenha uma polyline elástica pontilhada (`dashArray: "4 6"`) ligando o pino ao cursor, com um marcador flutuante discreto com tooltip em tempo real contendo a distância em metros e o tempo estimado a pé (`📏 120 m · ~2min a pé`).
   - Ao clicar em outro pino (ex.: #2), o trecho #1 ➔ #2 é fixado na régua: desenha a linha sólida pontilhada, emite `onRulerDistanceChange`, `onRulerSegmentsChange`, `onRulerPointsChange` e `onRulerPointLabelsChange`.
   - **Interrupção Imediata do Traçado:** Assim que o trecho é conectado, o traçado elástico e o tooltip flutuante são removidos imediatamente (`elasticOriginIndexRef = null`). O mapa permanece limpo e o traçado não fica solto seguindo o cursor do mouse.
   - **Extensão Sob Demanda:** Para continuar a medição e estender para um terceiro pino (#3), o operador clica no último pino medido (#2), o que reativa o traçado elástico a partir dele; em seguida, clica em #3 para fixar #1 ➔ #2 ➔ #3.
   - **Interrupção de Puxada sem Perda de Trechos:** Se o operador estiver puxando um traçado elástico após já ter trechos fixos (#1 ➔ #2), um clique com o botão direito interrompe a puxada elástica sem desativar a régua nem apagar os trechos já medidos.
   - O card decompõe exclusivamente os trechos selecionados (#1 ➔ #2), sem medir os demais pinos do mapa.

---

### 3. Modificações em Arquivos

| Arquivo | Mudança |
|---|---|
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx` | Implementar seleção seletiva de pinos na régua, traçado elástico até o cursor com tooltip flutuante, arrasto de pino com métricas em tempo real no tooltip e discriminação de clique no mapa. |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | Gerenciar estado de `rulerPoints` e `rulerPointLabels`, calcular `rulerBreakdown` reativo baseado exclusivamente nos pontos medidos e sincronizar handlers. |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.tsx` | Hints atualizados de medição seletiva e apoio à decomposição ordinal. |
| `__utilidades-back-office__/routing-lab/browser/labels.ts` | Rótulos atualizados do criador de romaneios refletindo o fluxo seletivo da régua e o arrasto com métrica em tempo real. |
| `__utilidades-back-office__/routing-lab/core/rulerBreakdown.ts` | Suporte a `pointLabels` ordinais (`#1`, `#2`...) na decomposição temporal. |
| `__utilidades-back-office__/routing-lab/core/rulerBreakdown.test.ts` | Testes unitários para decomposição temporal com rótulos ordinais. |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.test.tsx` | Testes de renderização de rótulos e retorno à partida no card. |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx` | Testes unitários de medição seletiva, traçado elástico, arrasto de pino com métricas em tempo real e discriminação de clique no mapa. |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` | Testes de integração da medição seletiva da régua e reposicionamento com botão direito. |

---

### 4. Critérios de Aceite

1. **Ativação/Desativação da Régua com Botão Direito:** Clicar rapidamente com o botão direito em qualquer área livre do mapa alterna o estado da régua (`isRulerEnabled`).
2. **Medição Seletiva entre Pinos:** Com a régua ativa, clicar em um pino inicial e depois em outro pino fixa a medição exclusivamente entre os pinos escolhidos, sem medir todos os pinos do mapa nem poluir o card.
3. **Traçado Elástico até o Cursor:** Após selecionar o pino inicial da régua, mover o cursor do mouse exibe uma linha elástica pontilhada e um indicador com distância e tempos em tempo real.
4. **Arrasto de Pinos com Botão Direito e Distância em Tempo Real:** Pressionar e mover o botão direito sobre um pino exibe as distâncias em metros em tempo real (para os vizinhos e para a régua), soltando o pino na nova coordenada ao liberar o botão.
5. **Isolamento de Ações:** O arrasto com botão direito não alterna a régua e o menu de contexto nativo do navegador é suprimido.
6. **Suíte e Gates:** 100% de aprovação nos gates do mentor-agent (`tipos`, `lint`, `testes`, `build`).

---

## Decisoes tomadas
- **Camada Única de Pinos com Seleção Sob Demanda:** Eliminação do estado paralelo de nós $A, B\dots$; a medição é feita sobre a própria sequência de entregas criadas, mas com seleção seletiva de trechos para evitar poluição visual e excesso de dados no card.
- **Traçado Elástico até o Cursor:** Permite ao operador medir a distância livre a partir de uma entrega antes de soltar ou criar a próxima, alternando a régua para adicionar o novo ponto exatamente no local planejado.
- **Métrica em Tempo Real no Drag:** Durante o arrasto de pinos com botão direito, o tooltip é mantido aberto e reativo, informando as distâncias em metros para os nós anterior e posterior.
- **Botão Direito Diferenciado por Alvo:** Pressionar botão direito sobre pino ativa modo drag; clicar botão direito no mapa livre alterna ativação da régua. Flag de amortecimento temporizada `didDragPinRef` impede disparos cruzados acidentais.

## O que nao foi feito, e por que
- **Rotas com Curvas Arbitrárias Sem Entrega:** Caso o operador queira forçar a medição por uma esquina sem cliente, pode adicionar um ponto temporário e depois removê-lo ou arrastá-lo.

## Testes de descoberta
- Discriminação de clique único vs arrasto: no Linux/GTK/Ubuntu, o evento `contextmenu` dispara prematuramente no `mousedown`. A implementação artesanal medindo $\Delta x < 6$ px, $\Delta y < 6$ px e $\Delta t < 450$ ms no par `mousedown`/`mouseup` garante que somente cliques intencionais e rápidos alternem a régua, ignorando arrastos do mapa ou pressionamentos demorados.
- Comportamento de marcadores Leaflet durante drag com botão direito: listeners acoplados na `window` capturam o movimento contínuo mesmo que o cursor saia do elemento DOM do marcador, prevenindo travamentos ou perda de foco.

## Aprendizados
- A captura de eventos nativos de mouse na `window` combinada com `map.mouseEventToLatLng` confere total controle e responsividade para drag-and-drop customizado sem depender de plugins pesados ou bibliotecas de terceiros.
- A decomposição temporal seletiva melhora dramaticamente a usabilidade do card, reduzindo a carga cognitiva do operador ao exibir apenas os trechos que ele intencionalmente selecionou para avaliar.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Abrir o laboratório e clicar em **Criar Romaneio**.
2. Clicar no mapa com o botão esquerdo para adicionar 3 entregas (#1, #2, #3).
3. Clicar com o botão direito em área livre do mapa: verificar que a régua é ativada e o card indica "Clique em uma entrega para iniciar a medição".
4. Clicar no pino #1: mover o mouse pelo mapa e verificar a linha elástica pontilhada laranja acompanhando o cursor em tempo real, com o badge flutuante exibindo a distância em metros e o tempo a pé.
5. Clicar no pino #2: verificar que a régua fixa o trecho #1 ➔ #2 com linha tracejada, o card decompõe exclusivamente esse trecho, e o traçado elástico pontilhado para imediatamente (sem linha seguindo o cursor).
6. Clicar no pino #2 novamente: verificar que o traçado elástico pontilhado reativa a partir de #2.
7. Clicar no pino #3: verificar que a régua estende para #1 ➔ #2 ➔ #3 e o traçado elástico para imediatamente.
8. Pressionar o botão direito sobre o pino #2 e arrastá-lo: verificar que o tooltip sobre o marcador exibe as distâncias em metros para #1 e #3 em tempo real antes de soltar o botão. Soltar o botão e conferir o reposicionamento exato.
9. Clicar com o botão direito em área livre do mapa: verificar que a régua desativa e todas as entregas continuam intactas no mapa para edição ou salvamento.

## Desfecho e Validacao Real
A unificação da régua sobre os próprios pinos de entrega (#1, #2...), a medição seletiva de trechos com ciclo de vida limpo do traçado elástico (interrupção automática após conexão e reativação sob demanda no último pino) e o reposicionamento com botão direito e métricas em tempo real foram integralmente implementados e verificados:

1. **Medição Seletiva e Prevenção de Poluição:** A régua não conecta todos os pinos indiscriminadamente. O operador clica no ponto de partida e seleciona os trechos desejados. O card decompõe exclusivamente os trechos selecionados.
2. **Ciclo de Vida Limpo do Traçado Elástico:** Ao selecionar o ponto inicial, mover o cursor do mouse renderiza uma polyline elástica pontilhada (`dashArray: "4 6"`) com tooltip flutuante informando a distância e o tempo estimado a pé em tempo real. Ao conectar o ponto de destino, o traçado elástico é removido imediatamente, deixando o trecho medido fixo e sem linha elástica seguindo o cursor. Para estender, basta clicar novamente no último pino.
3. **Cancelamento Seguro com Botão Direito:** Se houver trechos medidos e uma puxada elástica estiver ativa, o clique com botão direito cancela a puxada preservando a medição existente intacta ("não some tudo"). Um clique posterior com a régua em repouso alterna seu estado.
4. **Métrica em Tempo Real no Arrasto:** Pressionar e arrastar um pino com o botão direito abre dinamicamente o tooltip do marcador, exibindo as distâncias em metros para os pinos vizinhos (`#prev (Xm) ➔ #next (Ym)`). Se o pino fizer parte da medição da régua, a linha da régua e a métrica no card também acompanham a movimentação ao vivo.
5. **Isolamento e Discriminação de Clique:** Cliques rápidos (< 450ms, < 6px) em área livre alternam a régua. Arrasto do mapa ou de pinos não alternam a régua acidentalmente.
6. **Cobertura Automatizada:**
   - `LaboratoryMap.test.tsx`: 64 testes passando (incluindo testes de medição seletiva, ciclo de vida do traçado elástico com interrupção e reativação, arrasto com métrica em tempo real, discriminação de clique e isolamento de eventos).
   - `LaboratoryPage.test.tsx`: 38 testes passando (integração completa da seleção seletiva da régua, decomposição temporal e atualização de coordenadas).
   - `ScenarioCreatorCard.test.tsx`: 11 testes passando.
   - `core/rulerBreakdown.test.ts`: 9 testes passando.
7. **Bateria de Gates:**
   - Todos os gates declarados (`tipos`, `lint`, `testes`, `build`) foram executados e validados.
