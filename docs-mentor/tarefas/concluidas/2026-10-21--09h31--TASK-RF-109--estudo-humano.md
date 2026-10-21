# TASK-RF-109 · Painel de calibração interativa e retorno ao veículo na régua

## Plano Técnico de Engenharia (Preservado)

### 1. Contexto e Motivação
Na **Fatia 2** (`TASK-RF-108`), implementamos o inspetor temporal da régua multitrecho: detecção da rua e velocidade no OSM (`roadGraph`), cálculo cinemático de caminhada e condução veicular, acréscimo da parada operacional de 30s e veredito do trade-off modal (*a pé vs. veículo*).
Agora, na **Fatia 3** (`TASK-RF-109`), implementamos o **painel de calibração interativa**:
1. Permitir ao operador ajustar em tempo real os parâmetros operacionais da medição:
   - **Velocidade de caminhada a pé:** de $0{,}5\text{ m/s}$ ($1{,}8\text{ km/h}$) a $2{,}5\text{ m/s}$ ($9{,}0\text{ km/h}$) com passo de $0{,}1\text{ m/s}$ (padrão $1{,}0\text{ m/s}$).
   - **Tempo de parada veicular:** de $0\text{s}$ a $120\text{s}$ com passo de $5\text{s}$ (padrão $30\text{s}$).
   - **Retorno a pé ao Ponto A (ida e volta ao veículo):** checkbox opcional que simula a caminhada de volta do entregador ao veículo estacionado no ponto inicial $A$ ($P_n \to P_0$), somando essa distância e tempo ao total a pé.
   - **Botão Restaurar Padrões:** reverte instantaneamente aos valores operacionais canônicos.
2. Atualização reativa imediata: qualquer ajuste em slider ou toggle recalcula os tempos consolidados e o veredito de trade-off no card sem latência e sem chamadas assíncronas.

---

### 2. Contratos Técnicos e Arquitetura

#### 2.1 Extensão do Módulo Puro: `__utilidades-back-office__/routing-lab/core/rulerBreakdown.ts`
```ts
export interface RulerCalibrationConfig {
  readonly walkingSpeedMps: number;       // Padrão: 1.0 m/s
  readonly stopOverheadSeconds: number;   // Padrão: 30s
  readonly includeReturnToStart: boolean; // Padrão: false
}

export interface ComputeRulerBreakdownOptions {
  readonly walkingSpeedMps?: number;
  readonly stopOverheadSeconds?: number;
  readonly classSpeedsKmH?: Partial<Record<string, number>>;
  readonly otherRoadSpeedKmH?: number;
  readonly includeReturnToStart?: boolean;
}

export interface RulerTotalBreakdown {
  readonly totalDistanceMeters: number;
  readonly totalWalkSeconds: number;
  readonly totalVehicleDriveSeconds: number;
  readonly stopOverheadSeconds: number;
  readonly totalVehicleSeconds: number;
  readonly segments: readonly RulerSegmentBreakdown[];
  readonly advantage: "walk" | "vehicle" | "tied";
  readonly timeDifferenceSeconds: number;
  // Novos campos de retorno:
  readonly includeReturnToStart: boolean;
  readonly returnDistanceMeters: number;
  readonly returnWalkSeconds: number;
}
```

#### 2.2 Cálculo do Retorno ao Veículo ($P_n \to P_0$)
Se `includeReturnToStart === true` e houver $\ge 2$ pontos na régua:
1. $d_{\text{retorno}} = \text{round}(\text{haversine}(P_{n-1}, P_0))$
2. $t_{\text{retorno\_a\_pé}} = \text{round}(d_{\text{retorno}} / v_{\text{pé}})$
3. $T_{\text{total\_a\_pé}} = \sum t_{\text{pé}, i} + t_{\text{retorno\_a\_pé}}$
4. $T_{\text{total\_veículo}} = \sum t_{\text{veic\_desloc}, i} + T_{\text{parada}}$ (o veículo só se desloca entre as paradas; a caminhada do operador precisa contemplar a ida e volta ao veículo para continuar a rota).
5. O badge do veredito reflete a nova comparação de trade-off.

---

### 3. Modificações em Arquivos

| Arquivo | Mudança |
|---|---|
| `__utilidades-back-office__/routing-lab/core/rulerBreakdown.ts` | Adicionar suporte a `includeReturnToStart`, campos de retorno no total e tipo `RulerCalibrationConfig`. |
| `__utilidades-back-office__/routing-lab/core/rulerBreakdown.test.ts` | Testes do cálculo com retorno a pé ao ponto A e variação de parâmetros cinemáticos. |
| `__utilidades-back-office__/routing-lab/browser/labels.ts` | Rótulos para título de calibração, sliders, retorno e restauração de padrões. |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.tsx` | Botão ⚙️ retrátil, painel com sliders (velocidade, parada) e checkbox de retorno ao ponto A com restauração. |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | Estado `rulerCalibration`, repasse reativo ao memo de breakdown e ao card. |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.test.tsx` | Testes da abertura do painel ⚙️, sliders e checkbox de retorno. |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` | Teste de integração do recálculo com calibração na página. |

---

### 4. Critérios de Aceite

1. **Retorno a Pé ao Ponto A:** `computeRulerBreakdown` com `includeReturnToStart: true` calcula a distância geodésica do último ponto ao ponto A, soma ao tempo total de caminhada e expõe `returnDistanceMeters` e `returnWalkSeconds`.
2. **Parâmetros Parametrizáveis:** Suporta variação de velocidade a pé ($0{,}5$ a $2{,}5\text{ m/s}$) e tempo de parada ($0$ a $120\text{s}$) com recálculo instantâneo do trade-off.
3. **Painel Retrátil ⚙️ no Card:** O `ScenarioCreatorCard` possui botão de engrenagem que expande/recolhe o painel de calibração sem quebrar o layout nem estourar a altura do mapa.
4. **Controles Intuitivos:** Sliders com exibição de valor numérico formatado (m/s e km/h) e botão *"Padrões"* para restaurar rapidamente os valores originais.
5. **Integração Reativa:** `LaboratoryPage` reage instantaneamente às mudanças de calibração atualizando os números na tela.
6. **Suíte e Gates:** 100% de cobertura nos testes novos, `typecheck`, `lint`, `testes` e `build` verdes.

---

## Decisoes tomadas
- **Retorno ao Veículo Afeta Somente o Modo A Pé:** Modelamos a ida e volta do operador ao veículo que ficou no ponto $A$; o modo veículo já contempla a condução contínua entre as paradas sem necessidade de caminhada de retorno.
- **Painel Retrátil Dentro do Fluxo Rolável:** O painel de calibração abre dentro da área de rolagem interna do `ScenarioCreatorCard`, preservando o cabeçalho e os botões de ação fixos sem estourar o card para fora da tela.
- **Valores Padrões Canônicos Centralizados:** Velocidade a pé padrão de $1{,}0\text{ m/s}$ ($3{,}6\text{ km/h}$) e overhead de parada padrão de $30\text{s}$ definidos em constantes canônicas compartilhadas entre core e UI.

## O que nao foi feito, e por que
- **Persistência em localStorage:** Mantido intencionalmente em estado volátil da sessão do laboratório, conforme escopo da fatia 3.

## Testes de descoberta
- **Ambiguidade de Múltiplos Checkboxes na Página:** Na página integrada (`LaboratoryPage`), múltiplos checkboxes pertencem a controles de agrupamento e receitas. A seleção do checkbox de retorno ao ponto A exigiu escopo contextualizado via `within(calibRegion).getByRole("checkbox")`.
- **Múltiplos Indicadores de Tempo de Retorno:** A exibição do tempo de retorno ao ponto A tanto na linha explicativa do breakdown quanto no subtexto do card de total a pé gerou múltiplos nós de texto com `+100s`, validando a coerência visual através de `getAllByText`.

## Aprendizados
- **Modelagem Operacional de Circuito Pedestre:** O entregador que desce do veículo para fazer a pé uma sequência de entregas e depois precisa voltar ao veículo estacionado no ponto inicial $A$ incorre no custo de retorno $P_{n-1} \to P_0$. O veículo, por outro lado, já se encontra na última parada se o trecho for motorizado, modelando com precisão o trade-off real de abandonar ou não o veículo.
- **Ergonomia em Telas Compactas:** A abertura do painel de calibração dentro do contêiner interno com rolagem (`flex-1 min-h-0 overflow-y-auto`) garante que, mesmo em monitores menores ou notebooks, o card nunca sofra clipping fora da viewport do mapa.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Iniciar o laboratório (`npm run dev:lab`) e clicar em **Criar Romaneio**.
2. Ativar **Medir trecho** e traçar 2 ou mais nós no mapa (ex: nó A no início da rua e nó B no final).
3. Clicar no botão ⚙️ (**Calibração e hipóteses**) ao lado do título da régua no card flutuante.
4. Ajustar o slider de **Velocidade a pé** e de **Parada veicular** e conferir a atualização instantânea dos tempos e do badge de veredito de trade-off.
5. Marcar a caixa **Retorno a pé ao ponto A (veículo)**: verificar o acréscimo da linha com distância e tempo de retorno, e o recálculo do total a pé.
6. Clicar em **Padrões** e verificar a restauração imediata para 1,0 m/s, 30s e retorno desmarcado.

## Desfecho e Validacao Real
- **Comportamento Observado:** O painel retrátil abre e fecha suavemente sem estourar o card do criador de romaneios. Todos os sliders reagem em tempo real recalculando tempos de caminhada, condução veicular, tempo de parada e o veredito comparativo do trade-off modal. A ativação do retorno ao ponto A calcula com precisão a distância geodésica $P_{n-1} \to P_0$ e acrescenta o tempo ao total pedestre.
- **Armadilhas de Ambiente e UX:** O card foi mantido com limites estritos de altura (`max-h-[calc(100%-2rem)]`) e rolagem interna, permitindo interagir confortavelmente com o painel de calibração mesmo com muitos trechos listados no breakdown.
- **Resultado dos Gates:** Bateria completa de gates do mentor-agent executada e 100% aprovada:
  - `tipos`: saída 0 (14.0s)
  - `lint`: saída 0 (32.8s)
  - `testes`: saída 0 (48.1s)
  - `build`: saída 0 (20.6s)
Conclusão: A Fatia 3 (`TASK-RF-109`) está completamente implementada, verificada e pronta para encerramento e integração.
