# Dossiê Analítico de Roteirização · Relatório Completo para IA

> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (`routing-lab`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.

## 1. Metadados do Experimento

- **ID da Rodada**: `run_2026-10-15T02-43-18-981Z`
- **Data e Hora de Geração**: `2026-10-15T02:43:24.580Z`
- **Motor de Roteamento**: **Local (A*)** (motor interno TypeScript sobre malha viária OSM)
- **Cenário / Romaneio**: **Roteiro: Minha rota (5 entregas)** (ID: `route_196775fb22282e3e2d013cda8f3d5005a9a19048b66388b91a04c9bb507e7daa_Minha_rota`)
- **Arquivo Importado**: `romaneio-teste-b-5-paradas.xlsx`
- **Código(s) AT / Manifesto**: `AT-TEST`
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982264, -43.206989`)
- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)
- **Total de Paradas Físicas**: **5** entregas
- **Total de Pacotes Transportados**: **5** pacotes
- **Tempo Total de Processamento da Rodada**: 1217 ms

## Referência humana avaliada

- **Roteiro importado**: Minha rota
- Sequência, âncoras e agrupamentos humanos preservados; fora do ranking e do trade-off das receitas.
- Avaliação viária pelo motor do laboratório.
- Cobertura: 5/5 endereços.
- Veículo: 200 m; a pé (rede + trecho final): 204 m; tempo total: 14min 13s.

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
        "lat": -22.982263783413682,
        "lng": -43.20698887109757
      },
      "humanStartLeg": {
        "distanceMeters": 39.85579138917682,
        "durationSeconds": 3.1884633111341456,
        "isNetworkProven": true
      },
      "stops": [
        {
          "id": "stop_addr:residencial|1",
          "anchor": {
            "position": {
              "lat": -22.982622244130305,
              "lng": -43.20699751599186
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
              "lat": -22.983049620393064,
              "lng": -43.20713674470715
            }
          },
          "deliveryIds": [
            "del_addr:residencial|3",
            "del_addr:residencial|4"
          ],
          "packageCount": 2,
          "kind": "grouped",
          "importedSequence": 2,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|2",
          "anchor": {
            "position": {
              "lat": -22.982995118632928,
              "lng": -43.20811340300391
            }
          },
          "deliveryIds": [
            "del_addr:residencial|2",
            "del_addr:residencial|5"
          ],
          "packageCount": 2,
          "kind": "grouped",
          "importedSequence": 3,
          "radiusMeters": 30
        }
      ]
    }

### Delta vs referência

- Agrupamento Dinâmico por Custo de Rota: -5.7%.
- Busca Conjunta de Paradas, Ordem e Âncoras: N/D (protocolos ou cobertura incompatíveis).
- Vizinho Mais Próximo (Nearest Neighbor): -3.6%.
- 2-opt Dirigido (com Construtor NN): -3.6%.
- Inserção Mais Econômica (Cheapest Insertion): -4.4%.
- SPIKE-003 Adaptada para o Lab (v1): -3.6%.
- Relocate / Or-opt 1 (com Construtor NN): -4.4%.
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
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982264, -43.206989`)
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
Empate entre candidatos; representante estável por ID.
#### Dossiê de Reconciliação Multimodal (Trade-off Individual vs Agrupada)

- **Melhor Receita Individual**: **Inserção Mais Econômica (Cheapest Insertion)** (Score: `885.97 seconds`, Dist. Veicular: 1.56 km)
- **Melhor Receita Agrupada**: **Agrupamento Dinâmico por Custo de Rota** (Score: `873.76 seconds`, Paradas: 3, Dist. Veicular: 984 m, Dist. a Pé (rede + trecho final): 97 m)
- **Deslocamento Veicular**: Economia de **580 m** (-37.1%)
- **Caminhada Pedestre Adicional**: **+87 m** (+1min 3s)
- **Redução de Paradas Veiculares**: **-2 paradas** (-40%)
- **Veredito operacional**: O agrupamento multimodal venceu com tempo total 4.9% menor sob o protocolo executado.

Busca Conjunta de Paradas, Ordem e Âncoras: A busca conjunta exige o provedor A* por tempo; use Valhalla apenas como baseline separado.; A solução gerada não é suportada pelas restrições da rodada.; Métricas operacionais indisponíveis.; Cobertura de IDs de entregas e pacotes não corresponde ao universo executado.
**Iguais nas receitas exibidas** (fora da tabela):
- Entrega 5 × 2 min: 10 min nas 7 receitas

| Métrica | Ref · Minha rota | 1º Agrupamento dinâmico | 1º Inserção (empate) | 1º Relocate (empate) | 3º Vizinho | 4º SPIKE-003 | 5º 2-opt | — Busca conjunta |
|---|---|---|---|---|---|---|---|---|
| Modalidade | 👤 Referência | 🚶📦 Agrupada | 🚗 Individual | 🚗 Individual | 🚗 Individual | 🚗 Individual | 🚗 Individual | 🚶📦 Agrupada |
| **Score e variação** | | | | | | | | |
| Score (seconds) | `926.47 seconds` | **`873.76 seconds`** | `885.97 seconds` | `885.97 seconds` | `893.45 seconds` | `893.45 seconds` | `893.45 seconds` | `N/D` |
| Δ vs base | base | **-5.7%** | -4.4% | -4.4% | -3.6% | -3.6% | -3.6% | — |
| **Distância** | | | | | | | | |
| Total (veículo + a pé) | 404 m | **1.08 km** | 1.57 km | 1.57 km | 1.67 km | 1.67 km | 1.67 km | — |
| Veículo (malha viária) | 200 m | **984 m** | 1.56 km | 1.56 km | 1.66 km | 1.66 km | 1.66 km | — |
| A pé (rede + trecho final) | 204 m | 97 m | **10 m** | **10 m** | **10 m** | **10 m** | **10 m** | — |
| **Tempo** | | | | | | | | |
| Total da rota | 14min 13s | **13min 59s** | 14min 42s | 14min 42s | 14min 50s | 14min 50s | 14min 50s | — |
| Veículo | 16 s | **1min 19s** | 2min 5s | 2min 5s | 2min 13s | 2min 13s | 2min 13s | — |
| A pé | 2min 27s | 1min 10s | **7 s** | **7 s** | **7 s** | **7 s** | **7 s** | — |
| Parada (cobrada pelo laboratório; o app não cobra) | 1min 30s · 3 paradas × 30 s | **1min 30s · 3 paradas × 30 s** | 2min 30s · 5 paradas × 30 s | 2min 30s · 5 paradas × 30 s | 2min 30s · 5 paradas × 30 s | 2min 30s · 5 paradas × 30 s | 2min 30s · 5 paradas × 30 s | — |
| **Execução** | | | | | | | | |
| Operações · CPU | 0 ops · 13 ms | 135 ops · 1153 ms | 25 ops · 1 ms | 54 ops · 0 ms | 15 ops · 1 ms | 25 ops · 0 ms | 25 ops · 0 ms | **0 ops · 0 ms** |

Em negrito: melhor valor da linha entre as receitas (a referência não concorre).
Nomes: Ref · Minha rota = Referência humana · Minha rota (v1); 1º Agrupamento dinâmico = Agrupamento Dinâmico por Custo de Rota (v1); 1º Inserção (empate) = Inserção Mais Econômica (Cheapest Insertion) (v1); 1º Relocate (empate) = Relocate / Or-opt 1 (com Construtor NN) (v1); 3º Vizinho = Vizinho Mais Próximo (Nearest Neighbor) (v1); 4º SPIKE-003 = SPIKE-003 Adaptada para o Lab (v1); 5º 2-opt = 2-opt Dirigido (com Construtor NN) (v1); — Busca conjunta = Busca Conjunta de Paradas, Ordem e Âncoras (v1).

#### Decomposição das Variáveis de Cálculo da Fórmula por Receita

- **Referência humana · Minha rota (v1)** (Score da Avaliação Comum: `926.47 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **200 m** (199.7 m)
    - Tempo de Trânsito do Veículo: **16 s** (16.0 s)
    - Distância de Caminhada (rede + trecho final): **204 m** (pela rede 194 m + trecho final 10 m; tempo a pé: 2min 27s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **1min 30s** (3 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **15.973499419446785**, peso = **1**, contribuição = **15.97**
    - `walkingSeconds`: valor bruto = **147**, peso = **1.5**, contribuição = **220.50**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **90**, peso = **1**, contribuição = **90.00**
- **Agrupamento Dinâmico por Custo de Rota (v1)** (Score da Avaliação Comum: `873.76 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **984 m** (984.5 m)
    - Tempo de Trânsito do Veículo: **1min 19s** (78.8 s)
    - Distância de Caminhada (rede + trecho final): **97 m** (pela rede 87 m + trecho final 10 m; tempo a pé: 1min 10s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **1min 30s** (3 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **78.75766235521833**, peso = **1**, contribuição = **78.76**
    - `walkingSeconds`: valor bruto = **70**, peso = **1.5**, contribuição = **105.00**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **90**, peso = **1**, contribuição = **90.00**
- **Inserção Mais Econômica (Cheapest Insertion) (v1)** (Score da Avaliação Comum: `885.97 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.56 km** (1564.6 m)
    - Tempo de Trânsito do Veículo: **2min 5s** (125.2 s)
    - Distância de Caminhada (rede + trecho final): **10 m** (pela rede 0 m + trecho final 10 m; tempo a pé: 7 s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **2min 30s** (5 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **125.16815516282522**, peso = **1**, contribuição = **125.17**
    - `walkingSeconds`: valor bruto = **7.2**, peso = **1.5**, contribuição = **10.80**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **150**, peso = **1**, contribuição = **150.00**
- **Relocate / Or-opt 1 (com Construtor NN) (v1)** (Score da Avaliação Comum: `885.97 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.56 km** (1564.6 m)
    - Tempo de Trânsito do Veículo: **2min 5s** (125.2 s)
    - Distância de Caminhada (rede + trecho final): **10 m** (pela rede 0 m + trecho final 10 m; tempo a pé: 7 s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **2min 30s** (5 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **125.16815516282522**, peso = **1**, contribuição = **125.17**
    - `walkingSeconds`: valor bruto = **7.2**, peso = **1.5**, contribuição = **10.80**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **150**, peso = **1**, contribuição = **150.00**
- **Vizinho Mais Próximo (Nearest Neighbor) (v1)** (Score da Avaliação Comum: `893.45 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.66 km** (1658.1 m)
    - Tempo de Trânsito do Veículo: **2min 13s** (132.6 s)
    - Distância de Caminhada (rede + trecho final): **10 m** (pela rede 0 m + trecho final 10 m; tempo a pé: 7 s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **2min 30s** (5 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **132.6464555887918**, peso = **1**, contribuição = **132.65**
    - `walkingSeconds`: valor bruto = **7.2**, peso = **1.5**, contribuição = **10.80**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **150**, peso = **1**, contribuição = **150.00**
- **SPIKE-003 Adaptada para o Lab (v1)** (Score da Avaliação Comum: `893.45 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.66 km** (1658.1 m)
    - Tempo de Trânsito do Veículo: **2min 13s** (132.6 s)
    - Distância de Caminhada (rede + trecho final): **10 m** (pela rede 0 m + trecho final 10 m; tempo a pé: 7 s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **2min 30s** (5 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **132.6464555887918**, peso = **1**, contribuição = **132.65**
    - `walkingSeconds`: valor bruto = **7.2**, peso = **1.5**, contribuição = **10.80**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **150**, peso = **1**, contribuição = **150.00**
- **2-opt Dirigido (com Construtor NN) (v1)** (Score da Avaliação Comum: `893.45 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.66 km** (1658.1 m)
    - Tempo de Trânsito do Veículo: **2min 13s** (132.6 s)
    - Distância de Caminhada (rede + trecho final): **10 m** (pela rede 0 m + trecho final 10 m; tempo a pé: 7 s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **2min 30s** (5 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **132.6464555887918**, peso = **1**, contribuição = **132.65**
    - `walkingSeconds`: valor bruto = **7.2**, peso = **1.5**, contribuição = **10.80**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **150**, peso = **1**, contribuição = **150.00**


## 4. Itinerário Detalhado da Receita em Foco: Agrupamento Dinâmico por Custo de Rota

- **Status da Rota**: `completed`
- **Score**: `873.76 seconds`
- **Total de Trechos Viários (Legs)**: 3

### Sequência Completa de Paradas (4 paradas/pontos)

> **Modo**: Rota Aberta com Partida Independente 🚗

| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho (malha viária) | Tempo Trecho | Distância Acumulada (malha viária) | Tempo Acumulado |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 🚗 Partida | `start-external` | Ponto de Partida do Veículo | `-22.982264, -43.206989` | - | 0 m | 0 s | 0 m | 0 s |
| 2 | 🚶📦 Parada Agrupada | `Parada #1` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Barão da Torre | `-22.983055, -43.207032` | 2 | 89 m | 7 s | 89 m | 7 s |
| 3 | 🚶📦 Parada Agrupada | `Parada #2` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Barão da Torre | `-22.982991, -43.208184` | 2 | 118 m | 9 s | 207 m | 17 s |
| 4 | 📦 Parada | `Parada #3` | Rua Residencial 1, 1, Apto 10 | `-22.982511, -43.207301` | 1 | 778 m | 1min 2s | 984 m | 1min 19s |

- **Distância Total Percorrida (veículo + caminhada) (malha viária)**: 1.08 km (veículo 984 m + caminhada 97 m)
- **Tempo Total em Deslocamento**: 1min 19s


### Caminhada da âncora até cada endereço (pela rede + trecho final)

Distância que o limite "Distância máxima a pé da parada" (200 m) confere, sempre medida a partir da âncora. O circuito a pé só passa por ela no 1º e no último endereço.

- **Parada #1** · maior: 24 m (limite 200 m)
  - Rua Residencial 3, 3, Apto 30: **14 m** (rede 13 m + trecho final 1 m) · 10 s
  - Rua Residencial 4, 4, Apto 40: **24 m** (rede 23 m + trecho final 1 m) · 17 s
- **Parada #2** · maior: 14 m (limite 200 m)
  - Rua Residencial 2, 2, Apto 20: **8 m** (rede 7 m + trecho final 1 m) · 6 s
  - Rua Residencial 5, 5, Apto 50: **14 m** (rede 13 m + trecho final 1 m) · 10 s
- **Parada #3** · maior: 1 m (limite 200 m)
  - Rua Residencial 1, 1, Apto 10: **1 m** (rede 0 m + trecho final 1 m) · 1 s

## 5. Explicabilidade Algorítmica Passo a Passo

### Explicabilidade Algorítmica Passo a Passo (Agrupamento Dinâmico por Custo de Rota)

Total de decisões sequenciais registradas: **3 passos**.

#### Passo #1: De `start-external` ➔ Para `Parada #1`
- **Justificativa Algorítmica**: Passo #1: Deslocamento inicial de Ponto de Partida do Veículo 🚗 ➔ Parada #1 (89 m).
- **Progresso Acumulado**: 89 m · 7 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 89 m | 101 m | 0.88x | 7 s | 88.8 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #2: De `Parada #1` ➔ Para `Parada #2`
- **Justificativa Algorítmica**: Trecho #2: De Parada #1 ➔ Para Parada #2 (118 m).
- **Progresso Acumulado**: 207 m · 17 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #2 · Rua Residencial 2, 2, Apto 20` | 118 m | 112 m | 1.05x | 9 s | 118.1 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #3: De `Parada #2` ➔ Para `Parada #3`
- **Justificativa Algorítmica**: Trecho #3: De Parada #2 ➔ Para Parada #3 (778 m).
- **Progresso Acumulado**: 984 m · 1min 19s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 778 m | 99 m | 7.85x | 1min 2s | 777.6 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |


## 6. Relação de Trechos Viários e Vias Percorridas

| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas |
|---|---|---|---|---|---|---|---|
| 1 | `Ponto de Partida 🚗` | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 89 m | 7 s | 7 | Conectado | Rua Maria Quitéria ➔ Rua Barão da Torre |
| 2 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | `Parada #2 · Rua Residencial 2, 2, Apto 20` | 118 m | 9 s | 5 | Conectado | Rua Barão da Torre |
| 3 | `Parada #2 · Rua Residencial 2, 2, Apto 20` | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 778 m | 1min 2s | 14 | Conectado | Rua Barão da Torre ➔ Rua Aníbal de Mendonça ➔ Rua Redentor |

---
*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em 2026-10-15T02:43:24.580Z para suporte analítico de IAs.*
