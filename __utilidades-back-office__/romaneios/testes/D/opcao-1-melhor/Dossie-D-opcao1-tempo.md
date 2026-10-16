# Dossiê Analítico de Roteirização · Relatório Completo para IA

> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (`routing-lab`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.

## 1. Metadados do Experimento

- **ID da Rodada**: `run_2026-10-15T03-26-16-423Z`
- **Data e Hora de Geração**: `2026-10-15T03:26:27.214Z`
- **Motor de Roteamento**: **A* por tempo (protótipo)** (malha viária OSM; tempo com classe da via, conversões e semáforos estimados, TASK-SPIKE-006)
- **Cenário / Romaneio**: **Roteiro: Minha rota (4 entregas)** (ID: `route_0072b21160e2b72f0656cb2ee5b489d923b43c8aed6a48a9f0c72c58dc4e5ad9_Minha_rota`)
- **Arquivo Importado**: `romaneio-teste-d-4-paradas.xlsx`
- **Código(s) AT / Manifesto**: `AT-TEST`
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982249, -43.206984`)
- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)
- **Total de Paradas Físicas**: **4** entregas
- **Total de Pacotes Transportados**: **4** pacotes
- **Tempo Total de Processamento da Rodada**: 4272 ms

## Referência humana avaliada

- **Roteiro importado**: Minha rota
- Sequência, âncoras e agrupamentos humanos preservados; fora do ranking e do trade-off das receitas.
- Avaliação viária pelo motor do laboratório.
- Cobertura: 4/4 endereços.
- Veículo: 939 m; a pé (rede + trecho final): 72 m; tempo total: 12min 59s.

### Parâmetros efetivos e origem

- walkingSpeedMps: 1.3888888888888888 (JSON do app).
- vehicleSpeedKmH: 45 (JSON do app).
- baseDeliverySeconds: 120 (JSON do app).
- additionalPackageSeconds: 30 (JSON do app).
- stopOverheadSeconds: 30 (laboratório).
- accessPolicy: round_trip (laboratório).
- serviceTimeModel: app_profile (laboratório).
- routingEngine: A* por tempo (protótipo) (configuração da rodada).

### Perfil exportado pelo app · informativo

    {
      "config": {
        "walkingSpeedKmh": 5,
        "deliveryBaseSeconds": 120,
        "deliveryPerPackageSeconds": 30,
        "vehicleSpeedKmh": 45,
        "autoRadiusMeters": 30
      },
      "humanStart": {
        "lat": -22.982248967548554,
        "lng": -43.20698350667954
      },
      "humanStartLeg": {
        "distanceMeters": 99.80793859203015,
        "durationSeconds": 31.473245716987673,
        "isNetworkProven": true
      },
      "stops": [
        {
          "id": "stop_addr:residencial|3",
          "anchor": {
            "position": {
              "lat": -22.983050340741627,
              "lng": -43.20712337947074
            }
          },
          "deliveryIds": [
            "del_addr:residencial|3"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 1,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|4",
          "anchor": {
            "position": {
              "lat": -22.98298575736467,
              "lng": -43.208279452710556
            }
          },
          "deliveryIds": [
            "del_addr:residencial|4",
            "del_addr:residencial|2"
          ],
          "packageCount": 2,
          "kind": "grouped",
          "importedSequence": 2,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|1",
          "anchor": {
            "position": {
              "lat": -22.982486558616724,
              "lng": -43.207761711680554
            }
          },
          "deliveryIds": [
            "del_addr:residencial|1"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 3,
          "radiusMeters": 30
        }
      ]
    }

### Delta vs referência

- Agrupamento Dinâmico por Custo de Rota: -3.1%.
- Busca Conjunta de Paradas, Ordem e Âncoras: 24.6%.
- Inserção Mais Econômica (Cheapest Insertion): 15.8%.
## 2. Parâmetros e Variáveis de Cálculo

### 2.1 Fórmula de Avaliação e Pontuação de Rotas
- **Nome**: Tempo Balanceado com Ponderação de Caminhada (ID: `preset-balanced-time`, Revisão: 1)
- **Unidade de Saída**: `seconds`
- **Definição**: Score = Constante + ∑ (Peso × Métrica)

| Métrica | Peso Aplicado | Unidade da Métrica | Significado Operacional |
|---|---|---|---|
| `vehicleTravelSeconds` | **1** | s | Tempo de deslocamento veicular estimado |
| `walkingSeconds` | **1.5** | s | walkingSeconds |
| `serviceSeconds` | **1** | s | serviceSeconds |
| `stopOverheadSeconds` | **1** | s | Sobretaxa de parada de estacionamento |

### 2.2 Malha Viária e Topologia Urbana
- **Provedor**: Malha Viária OSM (Malha OSM em cache (724 nós viários))
- **Fingerprint SHA-256 do Grafo**: `597283d4f5373db29845f93de2e99df8de1a28368193fe7bf44aa9aee6a6a694:time`
- **Política de Roteamento**: Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x).

#### Tabela de Custos do A* por Tempo (estimativas)

| Item | Valor |
|---|---|
| Velocidade da via residencial | 25 km/h (independe da velocidade da bancada) |
| Fatores por classe de via | motorway 60 km/h, motorway_link 40 km/h, trunk 50 km/h, trunk_link 35 km/h, primary 40 km/h, primary_link 30 km/h, secondary 35 km/h, secondary_link 30 km/h, tertiary 30 km/h, tertiary_link 25 km/h, unclassified 25 km/h, residential 25 km/h, service 15 km/h, living_street 10 km/h |
| Conversão (teto da sigmoide do OSRM) | 7.5 s; cruzar o fluxo +2 s |
| Retorno | 20 s |
| Semáforo (espera média) | 15 s; semáforos a menos de 30 m contam um |
| Proteção (curva acima de 110°, via fechada para carro) | só na escolha do caminho, fora do tempo |

### 2.3 Extremos de Circuito e Ponto de Partida
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982249, -43.206984`)
- **Modo do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)

### 2.4 Configurações de Agrupamento de Paradas
- **Modo de Agrupamento**: **Desativado (Singletons / Paradas Individuais)**
  - _Comportamento_: Cada entrega física é atendida diretamente pelo veículo sem formação de paradas agrupadas a pé.

### 2.5 Premissas Operacionais da Vida Real (Calibração do Tempo)
- **Velocidade Média do Veículo**: **45.0 km/h**
- **Velocidade de Caminhada Pedestre**: **5.0 km/h** (1.39 m/s)
- **Tempo Base de Atendimento (1ª Entrega)**: **120 s**
- **Tempo Adicional por Pacote**: **30 s** por pacote extra no mesmo local
- **Overhead de Parada / Manobra**: **30 s** por parada

## 3. Resultados Comparativos das Receitas

### Resultados Comparativos da Rodada

- **Fórmula de Avaliação**: Tempo Balanceado com Ponderação de Caminhada (ID: `preset-balanced-time`, Unidade: `seconds`)
  - _Descrição_: Foco no tempo operacional dando peso adicional (1.5x) ao esforço de caminhada a pé do entregador.

Melhor desta rodada, sob este protocolo; sem promoção automática. Referências apenas visuais.
Ranking operacional: menor tempo total completo. Score experimental: fórmula comum de avaliação.
- Coorte 1: individual Inserção Mais Econômica (Cheapest Insertion); agrupada Agrupamento Dinâmico por Custo de Rota.
#### Dossiê de Reconciliação Multimodal (Trade-off Individual vs Agrupada)

- **Melhor Receita Individual**: **Inserção Mais Econômica (Cheapest Insertion)** (Score: `931.90 seconds`, Dist. Veicular: 1.61 km)
- **Melhor Receita Agrupada**: **Agrupamento Dinâmico por Custo de Rota** (Score: `780.13 seconds`, Paradas: 3, Dist. Veicular: 939 m, Dist. a Pé (rede + trecho final): 52 m)
- **Deslocamento Veicular**: Economia de **674 m** (-41.8%)
- **Caminhada Pedestre Adicional**: **+46 m** (+33 s)
- **Redução de Paradas Veiculares**: **-1 paradas** (-25%)
- **Veredito operacional**: O agrupamento multimodal venceu com tempo total 18.1% menor sob o protocolo executado.

**Iguais nas receitas exibidas** (fora da tabela):
- retornos: 0 (0 s) em todas (4)
- Entrega 4 × 2 min: 8 min em todas (4)

| Métrica | Ref · Minha rota | 1º Agrupamento dinâmico | 2º Busca conjunta | 1º Inserção |
|---|---|---|---|---|
| Modalidade | 👤 Referência | 🚶📦 Agrupada | 🚶📦 Agrupada | 🚗 Individual |
| **Score e variação** | | | | |
| Score (seconds) | `804.72 seconds` | **`780.13 seconds`** | `1002.72 seconds` | `931.90 seconds` |
| Δ vs base | base | **-3.1%** | +24.6% | +15.8% |
| **Distância** | | | | |
| Total (veículo + a pé) | 1.01 km | **991 m** | 1.22 km | 1.62 km |
| Veículo (malha viária) | 939 m | **939 m** | **939 m** | 1.61 km |
| A pé (rede + trecho final) | 72 m | 52 m | 283 m | **6 m** |
| **Tempo** | | | | |
| Total da rota | 12min 59s | **12min 42s** | 15min 1s | 15min 30s |
| Veículo | 2min 37s | **2min 35s** | 2min 37s | 5min 25s |
| · semáforos | 1 (15 s) | 1 (15 s) | 1 (15 s) | 5 (75 s) |
| · conversões à direita | 3 (6 s) | 2 (4 s) | 3 (6 s) | 2 (4 s) |
| · conversões à esquerda | 0 (0 s) | 0 (0 s) | 0 (0 s) | 3 (23 s) |
| A pé | 52 s | 37 s | 3min 24s | **4 s** |
| Parada (cobrada pelo laboratório; o app não cobra) | 1min 30s · 3 paradas × 30 s | 1min 30s · 3 paradas × 30 s | **1 min · 2 paradas × 30 s** | 2 min · 4 paradas × 30 s |
| **Execução** | | | | |
| Operações · CPU | 0 ops · 6 ms | 87 ops · 701 ms | 500 ops · 3561 ms | **14 ops · 1 ms** |

Em negrito: melhor valor da linha entre as receitas (a referência não concorre).
Nomes: Ref · Minha rota = Referência humana · Minha rota (v1); 1º Agrupamento dinâmico = Agrupamento Dinâmico por Custo de Rota (v1); 2º Busca conjunta = Busca Conjunta de Paradas, Ordem e Âncoras (v1); 1º Inserção = Inserção Mais Econômica (Cheapest Insertion) (v1).

#### Decomposição das Variáveis de Cálculo da Fórmula por Receita

- **Referência humana · Minha rota (v1)** (Score da Avaliação Comum: `804.72 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **939 m** (938.9 m)
    - Tempo de Trânsito do Veículo: **2min 37s** (156.7 s)
    - Distância de Caminhada (rede + trecho final): **72 m** (pela rede 66 m + trecho final 6 m; tempo a pé: 52 s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **1min 30s** (3 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 135 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 3 (6 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 3 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **156.719594658904**, peso = **1**, contribuição = **156.72**
    - `walkingSeconds`: valor bruto = **52**, peso = **1.5**, contribuição = **78.00**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **90**, peso = **1**, contribuição = **90.00**
- **Agrupamento Dinâmico por Custo de Rota (v1)** (Score da Avaliação Comum: `780.13 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **939 m** (938.9 m)
    - Tempo de Trânsito do Veículo: **2min 35s** (154.6 s)
    - Distância de Caminhada (rede + trecho final): **52 m** (pela rede 46 m + trecho final 6 m; tempo a pé: 37 s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **1min 30s** (3 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 135 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 2 (4 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 4 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **154.63284059218432**, peso = **1**, contribuição = **154.63**
    - `walkingSeconds`: valor bruto = **37**, peso = **1.5**, contribuição = **55.50**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **90**, peso = **1**, contribuição = **90.00**
- **Busca Conjunta de Paradas, Ordem e Âncoras (v1)** (Score da Avaliação Comum: `1002.72 seconds`):
  - **Fórmula de Busca Própria da Variante** (Objetivo Local: `seconds`):
    - _Variáveis Ativas na Busca_: `vehicleTravelSeconds` (peso: 1), `stopOverheadSeconds` (peso: 1), `walkingSeconds` (peso: 1)
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **939 m** (938.9 m)
    - Tempo de Trânsito do Veículo: **2min 37s** (156.7 s)
    - Distância de Caminhada (rede + trecho final): **283 m** (pela rede 277 m + trecho final 6 m; tempo a pé: 3min 24s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **1 min** (2 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 135 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 3 (6 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 3 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **156.71959465898593**, peso = **1**, contribuição = **156.72**
    - `walkingSeconds`: valor bruto = **204**, peso = **1.5**, contribuição = **306.00**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **60**, peso = **1**, contribuição = **60.00**
- **Inserção Mais Econômica (Cheapest Insertion) (v1)** (Score da Avaliação Comum: `931.90 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.61 km** (1612.5 m)
    - Tempo de Trânsito do Veículo: **5min 25s** (325.4 s)
    - Distância de Caminhada (rede + trecho final): **6 m** (pela rede 0 m + trecho final 6 m; tempo a pé: 4 s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 223 s
    - Semáforos: 5 (75 s)
    - Conversões à direita: 2 (4 s)
    - Conversões à esquerda: 3 (23 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 5 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **325.4247294254683**, peso = **1**, contribuição = **325.42**
    - `walkingSeconds`: valor bruto = **4.32**, peso = **1.5**, contribuição = **6.48**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**


## 4. Itinerário Detalhado da Receita em Foco: Agrupamento Dinâmico por Custo de Rota

- **Status da Rota**: `completed`
- **Score**: `780.13 seconds`
- **Total de Trechos Viários (Legs)**: 3

### Sequência Completa de Paradas (4 paradas/pontos)

> **Modo**: Rota Aberta com Partida Independente 🚗

| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho (malha viária) | Tempo Trecho | Distância Acumulada (malha viária) | Tempo Acumulado |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 🚗 Partida | `start-external` | Ponto de Partida do Veículo | `-22.982249, -43.206984` | - | 0 m | 0 s | 0 m | 0 s |
| 2 | 📦 Parada | `Parada #1` | Rua Residencial 3, 3, Apto 30 | `-22.983056, -43.207026` | 1 | 90 m | 28 s | 90 m | 28 s |
| 3 | 🚶📦 Parada Agrupada | `Parada #2` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Barão da Torre | `-22.982986, -43.208279` | 2 | 129 m | 19 s | 218 m | 46 s |
| 4 | 📦 Parada | `Parada #3` | Rua Residencial 1, 1, Apto 10 | `-22.982487, -43.207762` | 1 | 720 m | 1min 48s | 939 m | 2min 35s |

- **Distância Total Percorrida (veículo + caminhada) (malha viária)**: 991 m (veículo 939 m + caminhada 52 m)
- **Tempo Total em Deslocamento**: 2min 35s


### Caminhada da âncora até cada endereço (pela rede + trecho final)

Distância que o limite "Distância máxima a pé da parada" (200 m) confere, sempre medida a partir da âncora. O circuito a pé só passa por ela no 1º e no último endereço.

- **Parada #1** · maior: 10 m (limite 200 m)
  - Rua Residencial 3, 3, Apto 30: **10 m** (rede 10 m + trecho final 0 m) · 7 s
- **Parada #2** · maior: 14 m (limite 200 m)
  - Rua Residencial 2, 2, Apto 20: **14 m** (rede 13 m + trecho final 1 m) · 10 s
  - Rua Residencial 4, 4, Apto 40: **1 m** (rede 0 m + trecho final 1 m) · 1 s
- **Parada #3** · maior: 1 m (limite 200 m)
  - Rua Residencial 1, 1, Apto 10: **1 m** (rede 0 m + trecho final 1 m) · 1 s

## 5. Explicabilidade Algorítmica Passo a Passo

### Explicabilidade Algorítmica Passo a Passo (Agrupamento Dinâmico por Custo de Rota)

Total de decisões sequenciais registradas: **3 passos**.

#### Passo #1: De `start-external` ➔ Para `Parada #1`
- **Justificativa Algorítmica**: Passo #1: Deslocamento inicial de Ponto de Partida do Veículo 🚗 ➔ Parada #1 (90 m).
- **Progresso Acumulado**: 90 m · 28 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 90 m | 99 m | 0.91x | 28 s | 89.8 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #2: De `Parada #1` ➔ Para `Parada #2`
- **Justificativa Algorítmica**: Trecho #2: De Parada #1 ➔ Para Parada #2 (129 m).
- **Progresso Acumulado**: 218 m · 46 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #2 · Rua Residencial 2, 2, Apto 20` | 129 m | 115 m | 1.12x | 19 s | 128.6 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #3: De `Parada #2` ➔ Para `Parada #3`
- **Justificativa Algorítmica**: Trecho #3: De Parada #2 ➔ Para Parada #3 (720 m).
- **Progresso Acumulado**: 939 m · 2min 35s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 720 m | 69 m | 10.44x | 1min 48s | 720.5 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |


## 6. Relação de Trechos Viários e Vias Percorridas

| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas | Semáforos | Conversões |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Ponto de Partida 🚗` | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 90 m | 28 s | 6 | Conectado | Rua Maria Quitéria | 1 (15 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 2 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | `Parada #2 · Rua Residencial 2, 2, Apto 20` | 129 m | 19 s | 7 | Conectado | Rua Maria Quitéria ➔ Rua Barão da Torre | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 3 | `Parada #2 · Rua Residencial 2, 2, Apto 20` | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 720 m | 1min 48s | 14 | Conectado | Rua Barão da Torre ➔ Rua Aníbal de Mendonça ➔ Rua Redentor | 0 (0 s) | ↱2 (4 s) · ↰0 (0 s) · ↺0 (0 s) |

---
*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em 2026-10-15T03:26:27.214Z para suporte analítico de IAs.*
