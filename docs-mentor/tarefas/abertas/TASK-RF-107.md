# TASK-RF-107 · Régua multitrecho com nós A e B no mapa do criador de romaneios

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-21--regua-multitreccho-calibrador-tradeoff/README.md
<!-- mentor:plano:inicio sha256="4dd66ce54faed1249885391e571806829e2c0ca48cb32588ddbdcc922984a078" -->

# Épico: Régua Multitrecho e Calibrador de Trade-off (A Pé vs. Veículo) no Criador de Romaneios

**Status:** Rascunho de planejamento detalhado proposto para revisão e aprovação.  
**Data:** 2026-10-21  
**Módulo:** `__utilidades-back-office__/routing-lab/`

---

## 1. Problema e Propósito

### 1.1 O Desafio Real da Roteirização Urbana de Última Milha
Ao planejar e validar rotas de entrega no Laboratório, duas das ferramentas mais críticas são o motor **A\* por tempo (`local-time`)** e a receita **Âncoras na Rota do Operador (`operatorRouteAnchors`)**.
O cerne de eficiência desses algoritmos reside no **trade-off modal**: *quando é melhor atender pontos a pé a partir de uma parada vs. quando é melhor mover o veículo e realizar uma nova parada veicular?*

Uma régua puramente geodésica em linha reta de $A$ a $B$ possui duas limitações severas na prática:
1. **Incapacidade de contornar esquinas e curvas:** Quando entregas estão virando a esquina ou em curvas de rua, uma linha reta corta quadras/edifícios, gerando distâncias e tempos fictícios tanto para caminhar quanto para dirigir.
2. **Visão míope de trecho único ($A \to B$):** No mundo real, a decisão do operador nunca é apenas "ir de A para B". Frequentemente é uma cadeia: *"Estacionei em A, entreguei em B... agora tenho a entrega C 30 metros adiante na esquina. Devo continuar a pé de B até C e voltar para o carro em A, ou devo voltar para o carro em B e dirigir até C?"*

### 1.2 Objetivo
Transformar a régua do Criador de Romaneios em um **instrumento de traçado multitrecho ($A \to B \to C \dots$) com inspeção e calibração temporal**, permitindo:
1. Traçar polilinhas interativas no mapa contornando quarteirões e esquinas com facilidade gestual (botão esquerdo cria e estende; botão direito limpa).
2. Decompor cada trecho individualmente e no total: distância, via/classe OSM detectada, tempo a pé, tempo de trânsito do veículo e tempo de parada veicular.
3. Obter um veredito direto do trade-off: *"Compensa continuar a pé"* vs. *"Compensa movimentar o veículo"*, considerando o atrito de nova parada.
4. Calibrar interativamente as variáveis (velocidade a pé, tempo de parada, velocidades por classe viária) e aplicar diretamente à bancada do Lab para guiar os motores e receitas.

---

## 2. Modelo de Interação e Gestos no Mapa (UX)

Quando o modo régua está ativado (`isRulerEnabled = true`) no card `ScenarioCreatorCard`:

```mermaid
stateDiagram-v2
    [*] --> Inativo: Régua desativada
    Inativo --> AtivoVazio: Ativar Régua (toggle)
    AtivoVazio --> PontoA: Clique Esquerdo no Mapa
    PontoA --> TrechoAB: Clique Esquerdo no Ponto B
    TrechoAB --> TrechoABC: Clique Esquerdo em A ou B + Clique em C
    TrechoABC --> TrechoABC: Adicionar novos vértices (D, E...)
    TrechoABC --> AtivoVazio: Clique com Botão Direito (Apaga traçado)
    TrechoAB --> AtivoVazio: Clique com Botão Direito (Apaga traçado)
    AtivoVazio --> Inativo: Desativar Régua
```

* **Botão Esquerdo no Mapa (Modo Régua Ativo):**
  * **Primeiro clique:** Posiciona o **Ponto A** (marcador circular destacado com letra "A").
  * **Segundo clique:** Posiciona o **Ponto B** (marcador circular "B") e conecta o segmento com linha tracejada e rótulo de distância.
  * **Extensão de Traçado (C, D, etc.):** Clicar em uma bolinha existente (ex.: no nó B ou A) e clicar em uma nova coordenada adiciona o **Ponto C**, criando um novo segmento consecutivo. Isso permite desenhar contornos de esquinas com fidelidade sem depender de buscas complexas.
* **Botão Direito no Mapa (Modo Régua Ativo):**
  * Apaga o traçado de medição da régua e reseta os vértices $A, B, C\dots$, deixando o mapa limpo para uma nova medição.
* **Isolamento de Modos:**
  * Quando a régua está desligada (`isRulerEnabled = false`), o botão esquerdo continua adicionando pontos de entrega normais do romaneio fictício, preservando o fluxo original de criação de cenários.

---

## 3. Modelo Matemático e Decomposição Temporal

Para uma sequência de vértices $P_0, P_1, \dots, P_n$ definindo $n$ trechos:

### 3.1 Métricas por Trecho Individual ($i = 1 \dots n$)
* **Distância:** $d_i = \text{haversine}(P_{i-1}, P_i)$ em metros.
* **Via Detectada:** Snap via `nearestEdge` no grafo viário ativo (`roadGraph`), identificando nome da rua e classe OSM (`residential`, `tertiary`, `primary`, etc.).
* **Tempo a Pé do Trecho:**
  $$T_{\text{pé}, i} = \frac{d_i}{v_{\text{pé}}}$$
  *(Padrão: $v_{\text{pé}} = 1,0\text{ m/s}$ ou $3,6\text{ km/h}$, espelhando `DEFAULT_OPERATIONAL_ASSUMPTIONS`)*.
* **Tempo de Deslocamento Veicular do Trecho:**
  $$T_{\text{veíc\_desloc}, i} = \frac{d_i}{v_{\text{classe\_osm}}}$$
  *(Padrão: espelhado de `DEFAULT_TIME_COSTS.classSpeedsKmH` do motor A\* por tempo)*.

### 3.2 Comparação Acumulada e Veredito de Decisão
* **Opção 1 — Continuar a Pé:**
  $$T_{\text{total\_a\_pé}} = \sum_{i=1}^n T_{\text{pé}, i}$$
  *(Se configurado circuito fechado com retorno ao veículo em $P_0$, soma o retorno $P_n \to P_0$)*.
* **Opção 2 — Fazer Paradas com Veículo:**
  $$T_{\text{total\_veículo}} = \sum_{i=1}^n T_{\text{veíc\_desloc}, i} + (k \times T_{\text{parada}})$$
  *(onde $k$ é o número de paradas veiculares adicionais e $T_{\text{parada}}$ é o overhead padrão de parada, normalmente $30\text{s}$)*.
* **Veredito Inteligente no Card:**
  * O card compara os dois totais e destaca:
    * Se $T_{\text{total\_a\_pé}} < T_{\text{total\_veículo}}$: **"🚶 Vantagem a pé: economiza $\Delta T$ (elimina tempo de parada veicular)"**.
    * Se $T_{\text{total\_veículo}} < T_{\text{total\_a\_pé}}$: **"🚗 Vantagem veicular: $\Delta T$ mais rápido (distância compensa a parada)"**.

---

## 4. Decomposição em Fatias de Entrega

```mermaid
flowchart LR
    F1["Fatia 1<br/>Interação Multitrecho<br/>(A, B, C no mapa + Apagar)"] --> F2["Fatia 2<br/>Snap OSM & Decomposição<br/>(Trechos individuais + Totais)"]
    F2 --> F3["Fatia 3<br/>Painel de Calibração ⚙️<br/>(Sliders reativos no Card)"]
    F3 --> F4["Fatia 4<br/>Ponte com a Bancada<br/>(Aplicar premissas aos motores)"]
```

### Fatia 1: Interação Multitrecho no Mapa (Vértices A, B, C e Botão Direito para Limpar)
* **Objetivo:** Permitir ao usuário construir polilinhas de medição com botão esquerdo (bolinhas A, B, C...) e apagar com botão direito quando a régua estiver ativada.
* **Arquivos focais:** `LaboratoryMap.tsx`, `ScenarioCreatorCard.tsx`, `labels.ts`.
* **Critérios de aceite:**
  1. Toggle de régua ativo intercepta o botão esquerdo para posicionar bolinhas da régua (não cria entrega de romaneio).
  2. Primeiro clique coloca A; segundo clique coloca B e traça o segmento $A \to B$.
  3. Clicar em A ou B permite estender até C, D, etc., mantendo os vértices visíveis.
  4. Botão direito sobre o mapa apaga todo o traçado e limpa os dados da régua.
  5. Desativar a régua restaura o comportamento normal de criação de entregas.

### Fatia 2: Snap OSM e Decomposição de Tempos no Card (Individual e Total)
* **Objetivo:** Exibir no `ScenarioCreatorCard` a tabela dos trechos medidos com detecção de via OSM e comparação temporal a pé vs veículo.
* **Arquivos focais:** `ScenarioCreatorCard.tsx`, `match.ts` / integração com `roadGraph`, `labels.ts`.
* **Critérios de aceite:**
  1. Para cada segmento $P_{i-1} \to P_i$, calcula a distância e identifica a rua e velocidade da classe OSM.
  2. Apresenta no card a lista com os trechos individuais (distância, tempo a pé, tempo de trânsito).
  3. Apresenta o bloco consolidado: Distância Total, Tempo Total a Pé, Tempo Total de Veículo (deslocamento + $30\text{s}$ de parada).
  4. Exibe o veredito comparativo do trade-off no card.

### Fatia 3: Painel de Calibração Interativa (⚙️ Sliders e Retorno ao Veículo)
* **Objetivo:** Adicionar seção expansível de configuração no card com sliders para calibrar velocidades e tempo de parada em tempo real.
* **Arquivos focais:** `ScenarioCreatorCard.tsx`, `timeCostSettings.ts`.
* **Critérios de aceite:**
  1. Botão ⚙️ abre/fecha controles retráteis: velocidade a pé ($0,5$ a $2,5\text{ m/s}$), tempo de parada veicular ($0$ a $120\text{s}$) e velocidade da via.
  2. Checkbox opcional "Incluir retorno a pé ao ponto A" (para simular ida e volta ao carro).
  3. Mexer em qualquer slider recalcula instantaneamente os tempos e o veredito do card sem latência.

### Fatia 4: Ponte de Aplicação na Bancada e Motores do Lab
* **Objetivo:** Permitir que os valores calibrados na régua sejam salvos nas premissas ativas do Lab para rodar rodadas de teste com os motores e receitas.
* **Arquivos focais:** `storage.ts`, `LaboratoryPage.tsx`, `ScenarioCreatorCard.tsx`.
* **Critérios de aceite:**
  1. Botão *"Aplicar Premissas ao Lab"*: grava os valores em `saveLabAssumptions()`, atualizando `timeCosts` do motor A\* por tempo e o tempo de parada operacional.
  2. Botão *"Restaurar Padrões"*: restaura os valores de fábrica (`DEFAULT_OPERATIONAL_ASSUMPTIONS` e `DEFAULT_TIME_COSTS`).
  3. Rodar as receitas (ex.: Âncoras na Rota do Operador) na bancada utiliza os parâmetros calibrados.

---

## 5. Riscos e Mitigações

| Risco | Severidade | Mitigação |
|---|---|---|
| **Conflito entre clique da régua e criação de entrega** | Média | O clique esquerdo só adiciona vértices de régua se `isRulerEnabled` for verdadeiro. Ao desligar a régua, o clique esquerdo volta a adicionar entregas normais. |
| **Aparência de bolinhas poluir os pinos de entrega** | Baixa | Marcadores de régua terão estilo visual nítido e distinto (letras A, B, C, cor âmbar/laranja tracejada), diferenciando-se dos pinos verdes/azuis de entrega numerados. |
| **Complexidade de curva manual** | Baixa | Múltiplos pontos retos contornam qualquer esquina de forma rápida, flexível e sem risco de falha de roteamento por falta de dados no OSM. |

<!-- mentor:plano:fim -->
