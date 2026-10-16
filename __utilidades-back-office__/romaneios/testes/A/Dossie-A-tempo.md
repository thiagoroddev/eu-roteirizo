# Dossiê Analítico de Roteirização · Relatório Completo para IA

> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (`routing-lab`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.

## 1. Metadados do Experimento

- **ID da Rodada**: `run_2026-10-15T03-16-06-184Z`
- **Data e Hora de Geração**: `2026-10-15T03:16:23.175Z`
- **Motor de Roteamento**: **A* por tempo (protótipo)** (malha viária OSM; tempo com classe da via, conversões e semáforos estimados, TASK-SPIKE-006)
- **Cenário / Romaneio**: **Roteiro: Minha rota (6 entregas)** (ID: `route_9d149796a59975b40c9671978f1e246ba7081e620cf594944d8b75e3d498d5a5_Minha_rota`)
- **Arquivo Importado**: `teste-A.xlsx`
- **Código(s) AT / Manifesto**: `AT-TEST`
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982256, -43.206982`)
- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)
- **Total de Paradas Físicas**: **6** entregas
- **Total de Pacotes Transportados**: **6** pacotes
- **Tempo Total de Processamento da Rodada**: 2138 ms

## Referência humana avaliada

- **Roteiro importado**: Minha rota
- Sequência, âncoras e agrupamentos humanos preservados; fora do ranking e do trade-off das receitas.
- Avaliação viária pelo motor do laboratório.
- Cobertura: 6/6 endereços.
- Veículo: 937 m; a pé (rede + trecho final): 110 m; tempo total: 17min 55s.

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
        "lat": -22.98225637548131,
        "lng": -43.206982165575035
      },
      "humanStartLeg": {
        "distanceMeters": 204.97235777121375,
        "durationSeconds": 46.61692207895389,
        "isNetworkProven": true
      },
      "stops": [
        {
          "id": "stop_addr:residencial|3",
          "anchor": {
            "position": {
              "lat": -22.98299269771478,
              "lng": -43.208156770470275
            }
          },
          "deliveryIds": [
            "del_addr:residencial|3",
            "del_addr:residencial|6"
          ],
          "packageCount": 2,
          "kind": "grouped",
          "importedSequence": 1,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|4",
          "anchor": {
            "position": {
              "lat": -22.98293077755538,
              "lng": -43.20926636192489
            }
          },
          "deliveryIds": [
            "del_addr:residencial|4",
            "del_addr:residencial|5"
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
              "lat": -22.98239168853465,
              "lng": -43.2095786456523
            }
          },
          "deliveryIds": [
            "del_addr:residencial|1"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 3,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|2",
          "anchor": {
            "position": {
              "lat": -22.982486002406954,
              "lng": -43.207772369669904
            }
          },
          "deliveryIds": [
            "del_addr:residencial|2"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 4,
          "radiusMeters": 30
        }
      ]
    }

### Delta vs referência

- Agrupamento Dinâmico por Custo de Rota: -2.2%.
- Busca Conjunta de Paradas, Ordem e Âncoras: 42.7%.
- Inserção Mais Econômica (Cheapest Insertion): 10.7%.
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
- **Provedor**: Malha Viária OSM (Malha OSM em cache (855 nós viários))
- **Fingerprint SHA-256 do Grafo**: `55a83e9e02d7f3a42dbd8c43f3fb15533cf37fd6929a590a34b8ba661b5fd8f7:time`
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
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982256, -43.206982`)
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

- **Melhor Receita Individual**: **Inserção Mais Econômica (Cheapest Insertion)** (Score: `1233.69 seconds`, Dist. Veicular: 1.85 km)
- **Melhor Receita Agrupada**: **Agrupamento Dinâmico por Custo de Rota** (Score: `1090.94 seconds`, Paradas: 4, Dist. Veicular: 937 m, Dist. a Pé (rede + trecho final): 88 m)
- **Deslocamento Veicular**: Economia de **916 m** (-49.4%)
- **Caminhada Pedestre Adicional**: **+70 m** (+50 s)
- **Redução de Paradas Veiculares**: **-2 paradas** (-33%)
- **Veredito operacional**: O agrupamento multimodal venceu com tempo total 13.7% menor sob o protocolo executado.

**Iguais nas receitas exibidas** (fora da tabela):
- conversões à esquerda: 0 (0 s) em todas (4)
- retornos: 0 (0 s) em todas (4)
- Entrega 6 × 2 min: 12 min em todas (4)

| Métrica | Ref · Minha rota | 1º Agrupamento dinâmico | 1º Inserção | 2º Busca conjunta |
|---|---|---|---|---|
| Modalidade | 👤 Referência | 🚶📦 Agrupada | 🚗 Individual | 🚶📦 Agrupada |
| **Score e variação** | | | | |
| Score (seconds) | `1114.94 seconds` | **`1090.94 seconds`** | `1233.69 seconds` | `1591.23 seconds` |
| Δ vs base | base | **-2.2%** | +10.7% | +42.7% |
| **Distância** | | | | |
| Total (veículo + a pé) | 1.05 km | **1.02 km** | 1.87 km | **1.02 km** |
| Veículo (malha viária) | 937 m | 937 m | 1.85 km | **296 m** |
| A pé (rede + trecho final) | 110 m | 88 m | **18 m** | 723 m |
| **Tempo** | | | | |
| Total da rota | 17min 55s | **17min 39s** | 20min 27s | 22min 11s |
| Veículo | 2min 36s | 2min 36s | 5min 14s | **1 min** |
| · semáforos | 1 (15 s) | 1 (15 s) | 2 (30 s) | 1 (15 s) |
| · conversões à direita | 3 (6 s) | 3 (6 s) | 8 (17 s) | 1 (2 s) |
| A pé | 1min 19s | 1min 3s | **13 s** | 8min 41s |
| Parada (cobrada pelo laboratório; o app não cobra) | 2 min · 4 paradas × 30 s | 2 min · 4 paradas × 30 s | 3 min · 6 paradas × 30 s | **30 s · 1 parada × 30 s** |
| **Execução** | | | | |
| Operações · CPU | 0 ops · 10 ms | 146 ops · 1526 ms | **41 ops · 1 ms** | 55 ops · 596 ms |

Em negrito: melhor valor da linha entre as receitas (a referência não concorre).
Nomes: Ref · Minha rota = Referência humana · Minha rota (v1); 1º Agrupamento dinâmico = Agrupamento Dinâmico por Custo de Rota (v1); 1º Inserção = Inserção Mais Econômica (Cheapest Insertion) (v1); 2º Busca conjunta = Busca Conjunta de Paradas, Ordem e Âncoras (v1).

#### Decomposição das Variáveis de Cálculo da Fórmula por Receita

- **Referência humana · Minha rota (v1)** (Score da Avaliação Comum: `1114.94 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **937 m** (937.0 m)
    - Tempo de Trânsito do Veículo: **2min 36s** (156.4 s)
    - Distância de Caminhada (rede + trecho final): **110 m** (pela rede 92 m + trecho final 18 m; tempo a pé: 1min 19s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 135 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 3 (6 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 3 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **156.44471234502694**, peso = **1**, contribuição = **156.44**
    - `walkingSeconds`: valor bruto = **79**, peso = **1.5**, contribuição = **118.50**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**
- **Agrupamento Dinâmico por Custo de Rota (v1)** (Score da Avaliação Comum: `1090.94 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **937 m** (937.0 m)
    - Tempo de Trânsito do Veículo: **2min 36s** (156.4 s)
    - Distância de Caminhada (rede + trecho final): **88 m** (pela rede 70 m + trecho final 18 m; tempo a pé: 1min 3s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 135 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 3 (6 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 3 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **156.4447123439511**, peso = **1**, contribuição = **156.44**
    - `walkingSeconds`: valor bruto = **63**, peso = **1.5**, contribuição = **94.50**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**
- **Inserção Mais Econômica (Cheapest Insertion) (v1)** (Score da Avaliação Comum: `1233.69 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.85 km** (1853.0 m)
    - Tempo de Trânsito do Veículo: **5min 14s** (314.3 s)
    - Distância de Caminhada (rede + trecho final): **18 m** (pela rede 0 m + trecho final 18 m; tempo a pé: 13 s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **3 min** (6 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 267 s
    - Semáforos: 2 (30 s)
    - Conversões à direita: 8 (17 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 5 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **314.2522820387762**, peso = **1**, contribuição = **314.25**
    - `walkingSeconds`: valor bruto = **12.96**, peso = **1.5**, contribuição = **19.44**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **180**, peso = **1**, contribuição = **180.00**
- **Busca Conjunta de Paradas, Ordem e Âncoras (v1)** (Score da Avaliação Comum: `1591.23 seconds`):
  - **Fórmula de Busca Própria da Variante** (Objetivo Local: `seconds`):
    - _Variáveis Ativas na Busca_: `vehicleTravelSeconds` (peso: 1), `stopOverheadSeconds` (peso: 1), `walkingSeconds` (peso: 1)
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **296 m** (296.1 m)
    - Tempo de Trânsito do Veículo: **1 min** (59.7 s)
    - Distância de Caminhada (rede + trecho final): **723 m** (pela rede 705 m + trecho final 18 m; tempo a pé: 8min 41s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **30 s** (1 parada × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 43 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 1 (2 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 1 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **59.7322567500745**, peso = **1**, contribuição = **59.73**
    - `walkingSeconds`: valor bruto = **521**, peso = **1.5**, contribuição = **781.50**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **30**, peso = **1**, contribuição = **30.00**


## 4. Itinerário Detalhado da Receita em Foco: Agrupamento Dinâmico por Custo de Rota

- **Status da Rota**: `completed`
- **Score**: `1090.94 seconds`
- **Total de Trechos Viários (Legs)**: 4

### Sequência Completa de Paradas (5 paradas/pontos)

> **Modo**: Rota Aberta com Partida Independente 🚗

| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho (malha viária) | Tempo Trecho | Distância Acumulada (malha viária) | Tempo Acumulado |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 🚗 Partida | `start-external` | Ponto de Partida do Veículo | `-22.982256, -43.206982` | - | 0 m | 0 s | 0 m | 0 s |
| 2 | 🚶📦 Parada Agrupada | `Parada #1` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Barão da Torre | `-22.982991, -43.208184` | 2 | 208 m | 47 s | 208 m | 47 s |
| 3 | 🚶📦 Parada Agrupada | `Parada #2` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Barão da Torre | `-22.982937, -43.209142` | 2 | 98 m | 14 s | 306 m | 1min 1s |
| 4 | 📦 Parada | `Parada #3` | Rua Residencial 1, 1, Apto 10 | `-22.982392, -43.209579` | 1 | 446 m | 1min 9s | 752 m | 2min 10s |
| 5 | 📦 Parada | `Parada #4` | Rua Residencial 2, 2, Apto 20 | `-22.982486, -43.207772` | 1 | 185 m | 27 s | 937 m | 2min 36s |

- **Distância Total Percorrida (veículo + caminhada) (malha viária)**: 1.02 km (veículo 937 m + caminhada 88 m)
- **Tempo Total em Deslocamento**: 2min 36s


### Caminhada da âncora até cada endereço (pela rede + trecho final)

Distância que o limite "Distância máxima a pé da parada" (200 m) confere, sempre medida a partir da âncora. O circuito a pé só passa por ela no 1º e no último endereço.

- **Parada #1** · maior: 14 m (limite 200 m)
  - Rua Residencial 3, 3, Apto 30: **4 m** (rede 3 m + trecho final 1 m) · 3 s
  - Rua Residencial 6, 6, Apto 60: **14 m** (rede 12 m + trecho final 2 m) · 10 s
- **Parada #2** · maior: 13 m (limite 200 m)
  - Rua Residencial 4, 4, Apto 40: **10 m** (rede 9 m + trecho final 1 m) · 7 s
  - Rua Residencial 5, 5, Apto 50: **13 m** (rede 12 m + trecho final 1 m) · 9 s
- **Parada #3** · maior: 3 m (limite 200 m)
  - Rua Residencial 1, 1, Apto 10: **3 m** (rede 0 m + trecho final 3 m) · 2 s
- **Parada #4** · maior: 1 m (limite 200 m)
  - Rua Residencial 2, 2, Apto 20: **1 m** (rede 0 m + trecho final 1 m) · 1 s

## 5. Explicabilidade Algorítmica Passo a Passo

### Explicabilidade Algorítmica Passo a Passo (Agrupamento Dinâmico por Custo de Rota)

Total de decisões sequenciais registradas: **4 passos**.

#### Passo #1: De `start-external` ➔ Para `Parada #1`
- **Justificativa Algorítmica**: Passo #1: Deslocamento inicial de Ponto de Partida do Veículo 🚗 ➔ Parada #1 (208 m).
- **Progresso Acumulado**: 208 m · 47 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 208 m | 145 m | 1.43x | 47 s | 207.7 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #2: De `Parada #1` ➔ Para `Parada #2`
- **Justificativa Algorítmica**: Trecho #2: De Parada #1 ➔ Para Parada #2 (98 m).
- **Progresso Acumulado**: 306 m · 1min 1s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #2 · Rua Residencial 4, 4, Apto 40` | 98 m | 103 m | 0.95x | 14 s | 98.3 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #3: De `Parada #2` ➔ Para `Parada #3`
- **Justificativa Algorítmica**: Trecho #3: De Parada #2 ➔ Para Parada #3 (446 m).
- **Progresso Acumulado**: 752 m · 2min 10s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 446 m | 83 m | 5.37x | 1min 9s | 445.7 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #4: De `Parada #3` ➔ Para `Parada #4`
- **Justificativa Algorítmica**: Trecho #4: De Parada #3 ➔ Para Parada #4 (185 m).
- **Progresso Acumulado**: 937 m · 2min 36s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #4 · Rua Residencial 2, 2, Apto 20` | 185 m | 185 m | 1.00x | 27 s | 185.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |


## 6. Relação de Trechos Viários e Vias Percorridas

| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas | Semáforos | Conversões |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Ponto de Partida 🚗` | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 208 m | 47 s | 8 | Conectado | Rua Maria Quitéria ➔ Rua Barão da Torre | 1 (15 s) | ↱1 (2 s) · ↰0 (0 s) · ↺0 (0 s) |
| 2 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | `Parada #2 · Rua Residencial 4, 4, Apto 40` | 98 m | 14 s | 6 | Conectado | Rua Barão da Torre | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 3 | `Parada #2 · Rua Residencial 4, 4, Apto 40` | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 446 m | 1min 9s | 10 | Conectado | Rua Barão da Torre ➔ Rua Aníbal de Mendonça ➔ Rua Redentor | 0 (0 s) | ↱2 (4 s) · ↰0 (0 s) · ↺0 (0 s) |
| 4 | `Parada #3 · Rua Residencial 1, 1, Apto 10` | `Parada #4 · Rua Residencial 2, 2, Apto 20` | 185 m | 27 s | 6 | Conectado | Rua Redentor | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |

---
*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em 2026-10-15T03:16:23.175Z para suporte analítico de IAs.*
