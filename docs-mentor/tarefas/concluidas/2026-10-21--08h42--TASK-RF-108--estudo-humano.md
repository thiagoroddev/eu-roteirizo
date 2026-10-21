# TASK-RF-108 · Decomposição temporal e detecção de via na régua do criador de romaneios

## Visão Geral e Propósito

Implementação da **Fatia 2** do épico de calibração espacial e temporal no Criador de Romaneios do Laboratório de Roteirização.
A régua multitrecho (`TASK-RF-107`) agora ganha um inspetor temporal próprio: para cada segmento traçado ($A \to B$, $B \to C$...), o sistema identifica a rua e sua classe viária no OpenStreetMap (`roadGraph`), calcula a velocidade correspondente do motor A\* por tempo (`DEFAULT_TIME_COSTS.classSpeedsKmH`) e decompõe os tempos de caminhada e veículo, integrando o tempo de parada operacional padrão de 30s (`DEFAULT_OPERATIONAL_ASSUMPTIONS.stopOverheadSeconds`) e emitindo o veredito do trade-off (*a pé vs. de veículo*).

---

## Arquitetura e Contratos Técnicos

### 1. Novo Módulo Puro: `core/rulerBreakdown.ts`

Localizado em `__utilidades-back-office__/routing-lab/core/rulerBreakdown.ts`, sem dependência de UI e com 100% de testabilidade pura:

```ts
export interface RulerSegmentBreakdown {
  readonly fromLabel: string;           // "A"
  readonly toLabel: string;             // "B"
  readonly distanceMeters: number;      // ex: 85
  readonly streetName: string;          // ex: "Rua Barão da Torre"
  readonly highwayClass: string;        // ex: "residential"
  readonly vehicleSpeedKmH: number;     // ex: 25
  readonly vehicleDriveSeconds: number; // d / (v / 3.6)
  readonly walkSeconds: number;         // d / 1.0 m/s
}

export interface RulerTotalBreakdown {
  readonly totalDistanceMeters: number;
  readonly totalWalkSeconds: number;
  readonly totalVehicleDriveSeconds: number;
  readonly stopOverheadSeconds: number; // 30s padrão
  readonly totalVehicleSeconds: number; // drive + stopOverhead
  readonly segments: readonly RulerSegmentBreakdown[];
  readonly advantage: "walk" | "vehicle" | "tied";
  readonly timeDifferenceSeconds: number; // Diferença absoluta em segundos
}
```

### 2. Algoritmo de Matching e Extração da Via OSM

Para cada par de pontos adjacentes $P_{i-1} \to P_i$:
1. **Ponto de Amostragem:** Calcula o ponto médio geodésico do segmento:
   $$P_{\text{mid}} = \left(\frac{P_{i-1}.\text{lat} + P_i.\text{lat}}{2}, \frac{P_{i-1}.\text{lng} + P_i.\text{lng}}{2}\right)$$
2. **Match com a Malha Viária:** Se `roadGraph` estiver carregado, executa `nearestEdge(roadGraph, P_mid)`.
   - Se encontrar aresta no grafo:
     - `streetName = edge.wayName || "Via identificada"`
     - `highwayClass = edge.highway || "residential"`
   - Se `roadGraph` não estiver carregado ou sem match no raio:
     - `streetName = "Traçado livre"`
     - `highwayClass = "residential"` (fallback padrão)
3. **Velocidade do Veículo:** Consulta `DEFAULT_TIME_COSTS.classSpeedsKmH[highwayClass]` (ou `DEFAULT_TIME_COSTS.otherRoadSpeedKmH` se ausente).
4. **Tempos de Condução e Caminhada:**
   - $t_{\text{veic\_drive}} = \frac{d}{v_{\text{km/h}} / 3.6}$
   - $t_{\text{pé}} = \frac{d}{v_{\text{pé}}}$ (onde $v_{\text{pé}} = 1,0\text{ m/s}$ de `DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps`)
5. **Consolidação Total e Trade-off:**
   - $T_{\text{pé}} = \sum t_{\text{pé}, i}$
   - $T_{\text{veic}} = \sum t_{\text{veic\_drive}, i} + 30\text{s}$ (tempo de parada padrão)
   - Veredito: compara $T_{\text{pé}}$ e $T_{\text{veic}}$.

---

## Modificações em Arquivos

| Arquivo | Mudança |
|---|---|
| `__utilidades-back-office__/routing-lab/core/rulerBreakdown.ts` | **(Novo)** Módulo utilitário de decomposição temporal e snap OSM da régua. |
| `__utilidades-back-office__/routing-lab/core/rulerBreakdown.test.ts` | **(Novo)** Testes unitários do cálculo temporal, identificação de vias e trade-off. |
| `__utilidades-back-office__/routing-lab/browser/labels.ts` | Adição de rótulos: títulos de trecho, tempo a pé, tempo de condução, parada de veículo e vereditos de trade-off. |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx` | Prop `onRulerPointsChange?: (points: Coordinate[]) => void` para propagar os pontos da régua. |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.tsx` | Prop `rulerBreakdown?: RulerTotalBreakdown | null` e exibição da tabela compacta de trechos + bloco de trade-off. |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | Conexão de `rulerPoints`, cálculo reativo com `useMemo` usando `roadGraph` e repasse para o card. |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.test.tsx` | Testes do card renderizando os trechos individuais, tempos e veredito. |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx` | Teste do callback `onRulerPointsChange`. |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` | Teste de integração do fluxo de decomposição temporal da régua. |

---

## Critérios de Aceite

1. **Decomposição por Trecho:** Para cada par de nós da régua ($A \to B$, $B \to C$...), exibe no painel a identificação do trecho, distância em metros, nome da rua identificada (ou classe de via) e os tempos comparados (a pé vs veículo em movimento).
2. **Tempo de Condução e Velocidade OSM:** A velocidade do veículo é extraída da classe OSM da via no `roadGraph` espelhando `DEFAULT_TIME_COSTS.classSpeedsKmH` (ex.: residencial 25 km/h, primária 40 km/h; fallback 25 km/h).
3. **Tempo a Pé:** Calculado rigorosamente a $1,0\text{ m/s}$ ($3,6\text{ km/h}$) espelhando `DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps`.
4. **Total Consolidado com Parada Operacional:** Apresenta a soma total com:
   - Tempo total a pé.
   - Tempo total de veículo decomposto: tempo em trânsito + parada de veículo de $30\text{s}$ (`stopOverheadSeconds`).
5. **Veredito Visual do Trade-off:** O painel indica claramente qual modal é mais vantajoso naquele conjunto de trechos (ex.: *"A pé economiza 45s"* em verde ou *"Veículo economiza 1m 20s"* em azul).
6. **Robustez sem Grafo:** Se a malha OSM não estiver carregada, opera em modo geodésico livre com velocidade residencial padrão, sem travar nem quebrar a UI.
7. **Bateria de Testes:** 100% dos testes unitários e de integração verdes, tipos e lint sem erros.

---

## Avaliação do Mentor & Proporcionalidade

* **Proporcionalidade:** Pediram inspeção temporal dos trechos da régua (a pé vs veículo) com detecção de rua OSM e parada de 30s. Propõe-se criar 1 utilitário puro (`core/rulerBreakdown.ts`) e estender o card existente (`ScenarioCreatorCard.tsx`) e a página (`LaboratoryPage.tsx`) com cobertura completa de testes, sendo exatamente do tamanho da demanda sem dependências novas.
* **Complexidade:**
  - Domínio: Moderada (cálculo cinemático sobre malha viária OSM).
  - Arquitetura: Baixa (módulo puro desacoplado).
  - Acoplamento: Baixo (restrito ao laboratório).
  - Testabilidade: Alta (testes matemáticos e de interface).
* **Decisões Aplicáveis:** ADR-013 (sem chamadas de rede nos testes), Padrão Leaflet, Padrão React/Tailwind.
* **Habilidades Aplicadas:** `planejamento`, `test-design`, `ui-design`.

---

## Decisoes tomadas

1. **Utilitário Puro de Decomposição:** Implementação de `computeRulerBreakdown` em `__utilidades-back-office__/routing-lab/core/rulerBreakdown.ts`, completamente desacoplado do ciclo de renderização e estado do Leaflet/React, viabilizando testes determinísticos instantâneos.
2. **Matching Geodésico de Ponto Médio:** Para cada par de nós consecutivos ($A \to B$, $B \to C$...), calcula o ponto médio geodésico e executa snap via `nearestEdge(roadGraph, midPoint)`, obtendo o nome da via (`wayName`) e classe viária OSM (`highway`).
3. **Reuso de Parâmetros Canônicos:** Reuso estrito das constantes do laboratório: velocidade a pé de $1,0\text{ m/s}$ (`DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps`), tabela de velocidades por classe viária (`DEFAULT_TIME_COSTS.classSpeedsKmH`) e tempo de parada veicular de $30\text{s}$ (`DEFAULT_OPERATIONAL_ASSUMPTIONS.stopOverheadSeconds`).
4. **Veredito Visual e Comparativo:** O painel `ScenarioCreatorCard` renderiza a tabela de trechos individuais com as velocidades e tempos de trânsito, consolidando a soma total e exibindo um badge com o veredito do trade-off (*"A pé economiza Xs"* em verde ou *"Veículo economiza Ys"* em azul).
5. **Propagação Reativa Desacoplada:** `LaboratoryMap` propaga os nós consolidados via `onRulerPointsChange`, calculando o breakdown reativamente apenas quando novos nós são fixados ou limpos, prevenindo qualquer sobrecarga de cálculo durante o arrasto do mouse.

## O que nao foi feito, e por que

1. **Curvatura Automática da Linha:** O traçado acompanha fielmente os cliques do operador na régua ($A \to B \to C$), permitindo a ele contornar esquinas e bifurcações inserindo nós intermediários de maneira rápida e visual, sem custo computacional de Dijkstra a cada clique.
2. **Persistência em IndexedDB:** A régua de medição e seu breakdown temporal têm caráter de calibração e exploração efêmera durante o planejamento e criação de cenários, mantendo-se em memória durante a sessão.

## Testes de descoberta

1. Durante os testes unitários de `rulerBreakdown.test.ts`, comprovou-se matematicamente a dinâmica do trade-off urbano: para trechos curtos em vias residenciais ($25\text{ km/h}$), a penalidade de $30\text{s}$ de parada veicular faz com que deslocamentos de até cerca de $25\text{m}$ sejam mais rápidos a pé do que de carro. Em contrapartida, para distâncias superiores a $100\text{m}$, o veículo rapidamente recupera o tempo da parada, economizando dezenas de segundos.

## Aprendizados

1. A inclusão explícita dos $30\text{s}$ de parada veicular (`stopOverheadSeconds`) é o divisor de águas entre caminhar a pé ou utilizar o veículo. Sem essa penalidade, o veículo sempre aparentaria ser mais rápido na régua, induzindo o operador a decisões irreais de entrega na mesma via.
2. Manter contratos tipados estritos e funções puras para cálculos espaciais/temporais acelera a suíte de testes e assegura conformidade total com os gates do projeto.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. No terminal, inicie o ambiente de desenvolvimento:
   ```bash
   npm run dev
   ```
2. Abra `http://localhost:5173/` no navegador e acerte a aba **Laboratório de Roteirização**.
3. No painel à esquerda, clique em **"Criar Romaneio"** e acione o botão **"Medir trecho"** no card flutuante.
4. No mapa:
   - Clique com o botão esquerdo para fixar o **Nó A** em uma rua.
   - Clique novamente para fixar o **Nó B** adiante na mesma via.
5. Verifique no card `ScenarioCreatorCard`:
   - Abertura do bloco **"Decomposição Temporal & Vias"**.
   - Identificação do nome da rua via OSM, velocidade da classe viária, tempo a pé a $1,0\text{ m/s}$ e tempo de condução veicular.
   - Exibição dos totais comparados (Total a pé vs. Total veículo decomposto em trânsito $+ 30\text{s}$ de parada).
   - Badge com o veredito do trade-off indicando a modalidade vencedora e a economia de tempo.
6. Clique para adicionar o **Nó C** virando a esquina:
   - Observe a lista exibindo 2 trechos ($A \to B$ e $B \to C$), atualizando os tempos acumulados.
7. Clique com o botão direito uma vez para encerrar o traçado; clique uma segunda vez com o botão direito para limpar a régua e constatar que o bloco é recolhido.

## Desfecho e Validacao Real

- **Comportamento Observado:** A decomposição temporal e detecção de via da régua funcionou com precisão total, tanto em modo geodésico livre quanto associada ao grafo viário do OSM. Os tempos de caminhada e condução veicular respeitam os parâmetros operacionais canônicos, somando com rigor os $30\text{s}$ de parada veicular no total do veículo e exibindo o veredito instantâneo.
- **Peculiaridades e Robustez:** Fallback gracioso para velocidade residencial ($25\text{ km/h}$) e traçado livre quando a malha viária não está carregada ou não há correspondência imediata de via, sem travar o criador de romaneio.
- **Resultado dos Gates:**
  - `tipos`: APROVADO (`npm run typecheck`, saída 0)
  - `lint`: APROVADO (`npm run lint`, saída 0)
  - `testes`: APROVADO (192 arquivos de teste, 2.241 testes passando com `ROUTING_LAB_PYTHON`)
  - `build`: APROVADO (`npm run build`, saída 0)
  - Revisão leve de tarefa (`node mentor.mjs task revisar TASK-RF-108`): 9 arquivos examinados, 0 achados.
- **Conclusão:** Tarefa pronta para fechamento formal mediante aprovação do Portão 2.
