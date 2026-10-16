# Dossiê Analítico de Roteirização · Relatório Completo para IA

> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (`routing-lab`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.

## 1. Metadados do Experimento

- **ID da Rodada**: `run_2026-10-15T02-48-38-023Z`
- **Data e Hora de Geração**: `2026-10-15T02:48:42.335Z`
- **Motor de Roteamento**: **Local (A*)** (motor interno TypeScript sobre malha viária OSM)
- **Cenário / Romaneio**: **Roteiro: Minha rota (4 entregas)** (ID: `route_0072b21160e2b72f0656cb2ee5b489d923b43c8aed6a48a9f0c72c58dc4e5ad9_Minha_rota`)
- **Arquivo Importado**: `romaneio-teste-d-4-paradas.xlsx`
- **Código(s) AT / Manifesto**: `AT-TEST`
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982249, -43.206984`)
- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)
- **Total de Paradas Físicas**: **4** entregas
- **Total de Pacotes Transportados**: **4** pacotes
- **Tempo Total de Processamento da Rodada**: 744 ms

## Referência humana avaliada

- **Roteiro importado**: Minha rota
- Sequência, âncoras e agrupamentos humanos preservados; fora do ranking e do trade-off das receitas.
- Avaliação viária pelo motor do laboratório.
- Cobertura: 4/4 endereços.
- Veículo: 205 m; a pé (rede + trecho final): 244 m; tempo total: 12min 42s.

### Parâmetros efetivos e origem

- walkingSpeedMps: 1.3888888888888888 (JSON do app).
- vehicleSpeedKmH: 45 (JSON do app).
- baseDeliverySeconds: 120 (JSON do app).
- additionalPackageSeconds: 30 (JSON do app).
- stopOverheadSeconds: 30 (laboratório).
- accessPolicy: round_trip (laboratório).
- serviceTimeModel: app_profile (laboratório).
- routingEngine: Local (A*) (configuração da rodada).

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
        "distanceMeters": 39.5764645046042,
        "durationSeconds": 3.1661171603683362,
        "isNetworkProven": true
      },
      "stops": [
        {
          "id": "stop_addr:residencial|1",
          "anchor": {
            "position": {
              "lat": -22.982604725869592,
              "lng": -43.206996375079726
            }
          },
          "deliveryIds": [
            "del_addr:residencial|1"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 1,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|3",
          "anchor": {
            "position": {
              "lat": -22.98305123889781,
              "lng": -43.207106715219055
            }
          },
          "deliveryIds": [
            "del_addr:residencial|3"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 2,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|2",
          "anchor": {
            "position": {
              "lat": -22.98299316098244,
              "lng": -43.20814847165828
            }
          },
          "deliveryIds": [
            "del_addr:residencial|2",
            "del_addr:residencial|4"
          ],
          "packageCount": 2,
          "kind": "grouped",
          "importedSequence": 3,
          "radiusMeters": 30
        }
      ]
    }

### Delta vs referência

- Agrupamento Dinâmico por Custo de Rota: -17.6%.
- Busca Conjunta de Paradas, Ordem e Âncoras: N/D (protocolos ou cobertura incompatíveis).
- Vizinho Mais Próximo (Nearest Neighbor): -13.5%.
- 2-opt Dirigido (com Construtor NN): -13.5%.
- Inserção Mais Econômica (Cheapest Insertion): -14.0%.
- SPIKE-003 Adaptada para o Lab (v1): -13.5%.
- Relocate / Or-opt 1 (com Construtor NN): -18.5%.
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
- **Fingerprint SHA-256 do Grafo**: `597283d4f5373db29845f93de2e99df8de1a28368193fe7bf44aa9aee6a6a694`
- **Política de Roteamento**: Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x).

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
- Coorte 1: individual Relocate / Or-opt 1 (com Construtor NN); agrupada Agrupamento Dinâmico por Custo de Rota.
#### Dossiê de Reconciliação Multimodal (Trade-off Individual vs Agrupada)

- **Melhor Receita Individual**: **Relocate / Or-opt 1 (com Construtor NN)** (Score: `693.39 seconds`, Dist. Veicular: 1.09 km)
- **Melhor Receita Agrupada**: **Agrupamento Dinâmico por Custo de Rota** (Score: `700.61 seconds`, Paradas: 3, Dist. Veicular: 939 m, Dist. a Pé (rede + trecho final): 52 m)
- **Deslocamento Veicular**: Economia de **148 m** (-13.6%)
- **Caminhada Pedestre Adicional**: **+46 m** (+33 s)
- **Redução de Paradas Veiculares**: **-1 paradas** (-25%)
- **Veredito operacional**: O agrupamento multimodal venceu com tempo total 1.3% menor sob o protocolo executado.

Busca Conjunta de Paradas, Ordem e Âncoras: A busca conjunta exige o provedor A* por tempo; use Valhalla apenas como baseline separado.; A solução gerada não é suportada pelas restrições da rodada.; Métricas operacionais indisponíveis.; Cobertura de IDs de entregas e pacotes não corresponde ao universo executado.
**Iguais nas receitas exibidas** (fora da tabela):
- Entrega 4 × 2 min: 8 min nas 7 receitas

| Métrica | Ref · Minha rota | 1º Agrupamento dinâmico | 1º Relocate | 2º Inserção | 3º Vizinho | 4º SPIKE-003 | 5º 2-opt | — Busca conjunta |
|---|---|---|---|---|---|---|---|---|
| Modalidade | 👤 Referência | 🚶📦 Agrupada | 🚗 Individual | 🚗 Individual | 🚗 Individual | 🚗 Individual | 🚗 Individual | 🚶📦 Agrupada |
| **Score e variação** | | | | | | | | |
| Score (seconds) | `850.39 seconds` | `700.61 seconds` | **`693.39 seconds`** | `731.50 seconds` | `735.48 seconds` | `735.48 seconds` | `735.48 seconds` | `N/D` |
| Δ vs base | base | -17.6% | **-18.5%** | -14.0% | -13.5% | -13.5% | -13.5% | — |
| **Distância** | | | | | | | | |
| Total (veículo + a pé) | 449 m | **991 m** | 1.09 km | 1.57 km | 1.62 km | 1.62 km | 1.62 km | — |
| Veículo (malha viária) | 205 m | **939 m** | 1.09 km | 1.56 km | 1.61 km | 1.61 km | 1.61 km | — |
| A pé (rede + trecho final) | 244 m | 52 m | **6 m** | **6 m** | **6 m** | **6 m** | **6 m** | — |
| **Tempo** | | | | | | | | |
| Total da rota | 12min 42s | **11min 22s** | 11min 31s | 12min 9s | 12min 13s | 12min 13s | 12min 13s | — |
| Veículo | 16 s | **1min 15s** | 1min 27s | 2min 5s | 2min 9s | 2min 9s | 2min 9s | — |
| A pé | 2min 56s | 37 s | **4 s** | **4 s** | **4 s** | **4 s** | **4 s** | — |
| Parada (cobrada pelo laboratório; o app não cobra) | 1min 30s · 3 paradas × 30 s | **1min 30s · 3 paradas × 30 s** | 2 min · 4 paradas × 30 s | 2 min · 4 paradas × 30 s | 2 min · 4 paradas × 30 s | 2 min · 4 paradas × 30 s | 2 min · 4 paradas × 30 s | — |
| **Execução** | | | | | | | | |
| Operações · CPU | 0 ops · 11 ms | 87 ops · 693 ms | 25 ops · 0 ms | 14 ops · 0 ms | 10 ops · 0 ms | 16 ops · 1 ms | 16 ops · 0 ms | **0 ops · 0 ms** |

Em negrito: melhor valor da linha entre as receitas (a referência não concorre).
Nomes: Ref · Minha rota = Referência humana · Minha rota (v1); 1º Agrupamento dinâmico = Agrupamento Dinâmico por Custo de Rota (v1); 1º Relocate = Relocate / Or-opt 1 (com Construtor NN) (v1); 2º Inserção = Inserção Mais Econômica (Cheapest Insertion) (v1); 3º Vizinho = Vizinho Mais Próximo (Nearest Neighbor) (v1); 4º SPIKE-003 = SPIKE-003 Adaptada para o Lab (v1); 5º 2-opt = 2-opt Dirigido (com Construtor NN) (v1); — Busca conjunta = Busca Conjunta de Paradas, Ordem e Âncoras (v1).

#### Decomposição das Variáveis de Cálculo da Fórmula por Receita

- **Referência humana · Minha rota (v1)** (Score da Avaliação Comum: `850.39 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **205 m** (204.9 m)
    - Tempo de Trânsito do Veículo: **16 s** (16.4 s)
    - Distância de Caminhada (rede + trecho final): **244 m** (pela rede 238 m + trecho final 6 m; tempo a pé: 2min 56s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **1min 30s** (3 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **16.394989606368117**, peso = **1**, contribuição = **16.39**
    - `walkingSeconds`: valor bruto = **176**, peso = **1.5**, contribuição = **264.00**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **90**, peso = **1**, contribuição = **90.00**
- **Agrupamento Dinâmico por Custo de Rota (v1)** (Score da Avaliação Comum: `700.61 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **939 m** (938.9 m)
    - Tempo de Trânsito do Veículo: **1min 15s** (75.1 s)
    - Distância de Caminhada (rede + trecho final): **52 m** (pela rede 46 m + trecho final 6 m; tempo a pé: 37 s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **1min 30s** (3 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **75.10953734197676**, peso = **1**, contribuição = **75.11**
    - `walkingSeconds`: valor bruto = **37**, peso = **1.5**, contribuição = **55.50**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **90**, peso = **1**, contribuição = **90.00**
- **Relocate / Or-opt 1 (com Construtor NN) (v1)** (Score da Avaliação Comum: `693.39 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.09 km** (1086.4 m)
    - Tempo de Trânsito do Veículo: **1min 27s** (86.9 s)
    - Distância de Caminhada (rede + trecho final): **6 m** (pela rede 0 m + trecho final 6 m; tempo a pé: 4 s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **86.91269560483381**, peso = **1**, contribuição = **86.91**
    - `walkingSeconds`: valor bruto = **4.32**, peso = **1.5**, contribuição = **6.48**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**
- **Inserção Mais Econômica (Cheapest Insertion) (v1)** (Score da Avaliação Comum: `731.50 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.56 km** (1562.7 m)
    - Tempo de Trânsito do Veículo: **2min 5s** (125.0 s)
    - Distância de Caminhada (rede + trecho final): **6 m** (pela rede 0 m + trecho final 6 m; tempo a pé: 4 s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **125.0158364061827**, peso = **1**, contribuição = **125.02**
    - `walkingSeconds`: valor bruto = **4.32**, peso = **1.5**, contribuição = **6.48**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**
- **Vizinho Mais Próximo (Nearest Neighbor) (v1)** (Score da Avaliação Comum: `735.48 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.61 km** (1612.5 m)
    - Tempo de Trânsito do Veículo: **2min 9s** (129.0 s)
    - Distância de Caminhada (rede + trecho final): **6 m** (pela rede 0 m + trecho final 6 m; tempo a pé: 4 s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **128.99833057554594**, peso = **1**, contribuição = **129.00**
    - `walkingSeconds`: valor bruto = **4.32**, peso = **1.5**, contribuição = **6.48**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**
- **SPIKE-003 Adaptada para o Lab (v1)** (Score da Avaliação Comum: `735.48 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.61 km** (1612.5 m)
    - Tempo de Trânsito do Veículo: **2min 9s** (129.0 s)
    - Distância de Caminhada (rede + trecho final): **6 m** (pela rede 0 m + trecho final 6 m; tempo a pé: 4 s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **128.99833057554594**, peso = **1**, contribuição = **129.00**
    - `walkingSeconds`: valor bruto = **4.32**, peso = **1.5**, contribuição = **6.48**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**
- **2-opt Dirigido (com Construtor NN) (v1)** (Score da Avaliação Comum: `735.48 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.61 km** (1612.5 m)
    - Tempo de Trânsito do Veículo: **2min 9s** (129.0 s)
    - Distância de Caminhada (rede + trecho final): **6 m** (pela rede 0 m + trecho final 6 m; tempo a pé: 4 s)
    - Tempo de Atendimento (entrega): **8 min** (4 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **128.99833057554594**, peso = **1**, contribuição = **129.00**
    - `walkingSeconds`: valor bruto = **4.32**, peso = **1.5**, contribuição = **6.48**
    - `serviceSeconds`: valor bruto = **480**, peso = **1**, contribuição = **480.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**


## 4. Itinerário Detalhado da Receita em Foco: Agrupamento Dinâmico por Custo de Rota

- **Status da Rota**: `completed`
- **Score**: `700.61 seconds`
- **Total de Trechos Viários (Legs)**: 3

### Sequência Completa de Paradas (4 paradas/pontos)

> **Modo**: Rota Aberta com Partida Independente 🚗

| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho (malha viária) | Tempo Trecho | Distância Acumulada (malha viária) | Tempo Acumulado |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 🚗 Partida | `start-external` | Ponto de Partida do Veículo | `-22.982249, -43.206984` | - | 0 m | 0 s | 0 m | 0 s |
| 2 | 📦 Parada | `Parada #1` | Rua Residencial 3, 3, Apto 30 | `-22.983055, -43.207028` | 1 | 90 m | 7 s | 90 m | 7 s |
| 3 | 🚶📦 Parada Agrupada | `Parada #2` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Barão da Torre | `-22.982993, -43.208148` | 2 | 115 m | 9 s | 205 m | 16 s |
| 4 | 📦 Parada | `Parada #3` | Rua Residencial 1, 1, Apto 10 | `-22.982487, -43.207762` | 1 | 734 m | 59 s | 939 m | 1min 15s |

- **Distância Total Percorrida (veículo + caminhada) (malha viária)**: 991 m (veículo 939 m + caminhada 52 m)
- **Tempo Total em Deslocamento**: 1min 15s


### Caminhada da âncora até cada endereço (pela rede + trecho final)

Distância que o limite "Distância máxima a pé da parada" (200 m) confere, sempre medida a partir da âncora. O circuito a pé só passa por ela no 1º e no último endereço.

- **Parada #1** · maior: 10 m (limite 200 m)
  - Rua Residencial 3, 3, Apto 30: **10 m** (rede 10 m + trecho final 0 m) · 7 s
- **Parada #2** · maior: 14 m (limite 200 m)
  - Rua Residencial 2, 2, Apto 20: **1 m** (rede 0 m + trecho final 1 m) · 1 s
  - Rua Residencial 4, 4, Apto 40: **14 m** (rede 13 m + trecho final 1 m) · 10 s
- **Parada #3** · maior: 1 m (limite 200 m)
  - Rua Residencial 1, 1, Apto 10: **1 m** (rede 0 m + trecho final 1 m) · 1 s

## 5. Explicabilidade Algorítmica Passo a Passo

### Explicabilidade Algorítmica Passo a Passo (Agrupamento Dinâmico por Custo de Rota)

Total de decisões sequenciais registradas: **3 passos**.

#### Passo #1: De `start-external` ➔ Para `Parada #1`
- **Justificativa Algorítmica**: Passo #1: Deslocamento inicial de Ponto de Partida do Veículo 🚗 ➔ Parada #1 (90 m).
- **Progresso Acumulado**: 90 m · 7 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 90 m | 99 m | 0.91x | 7 s | 90.1 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #2: De `Parada #1` ➔ Para `Parada #2`
- **Justificativa Algorítmica**: Trecho #2: De Parada #1 ➔ Para Parada #2 (115 m).
- **Progresso Acumulado**: 205 m · 16 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #2 · Rua Residencial 2, 2, Apto 20` | 115 m | 115 m | 1.00x | 9 s | 114.9 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #3: De `Parada #2` ➔ Para `Parada #3`
- **Justificativa Algorítmica**: Trecho #3: De Parada #2 ➔ Para Parada #3 (734 m).
- **Progresso Acumulado**: 939 m · 1min 15s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 734 m | 69 m | 10.64x | 59 s | 733.9 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |


## 6. Relação de Trechos Viários e Vias Percorridas

| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas |
|---|---|---|---|---|---|---|---|
| 1 | `Ponto de Partida 🚗` | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 90 m | 7 s | 7 | Conectado | Rua Maria Quitéria ➔ Rua Barão da Torre |
| 2 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | `Parada #2 · Rua Residencial 2, 2, Apto 20` | 115 m | 9 s | 5 | Conectado | Rua Barão da Torre |
| 3 | `Parada #2 · Rua Residencial 2, 2, Apto 20` | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 734 m | 59 s | 14 | Conectado | Rua Barão da Torre ➔ Rua Aníbal de Mendonça ➔ Rua Redentor |

---
*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em 2026-10-15T02:48:42.335Z para suporte analítico de IAs.*
