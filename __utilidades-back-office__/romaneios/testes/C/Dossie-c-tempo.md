# Dossiê Analítico de Roteirização · Relatório Completo para IA

> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (`routing-lab`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.

## 1. Metadados do Experimento

- **ID da Rodada**: `run_2026-10-15T03-24-49-917Z`
- **Data e Hora de Geração**: `2026-10-15T03:25:10.123Z`
- **Motor de Roteamento**: **A* por tempo (protótipo)** (malha viária OSM; tempo com classe da via, conversões e semáforos estimados, TASK-SPIKE-006)
- **Cenário / Romaneio**: **Roteiro: Minha rota (7 entregas)** (ID: `route_040f67e00ab537687a3adf5b56f1e3a0870e00aa7bccb32472c3eba370d99785_Minha_rota`)
- **Arquivo Importado**: `romaneio-teste-c-7-paradas.xlsx`
- **Código(s) AT / Manifesto**: `AT-TEST`
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982259, -43.206971`)
- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)
- **Total de Paradas Físicas**: **7** entregas
- **Total de Pacotes Transportados**: **7** pacotes
- **Tempo Total de Processamento da Rodada**: 8288 ms

## Referência humana avaliada

- **Roteiro importado**: Minha rota
- Sequência, âncoras e agrupamentos humanos preservados; fora do ranking e do trade-off das receitas.
- Avaliação viária pelo motor do laboratório.
- Cobertura: 7/7 endereços.
- Veículo: 316 m; a pé (rede + trecho final): 153 m; tempo total: 19 min.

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
        "lat": -22.982258844792145,
        "lng": -43.206971436738975
      },
      "humanStartLeg": {
        "distanceMeters": 37.941834649208076,
        "durationSeconds": 5.470853935652533,
        "isNetworkProven": true
      },
      "stops": [
        {
          "id": "stop_addr:residencial|2",
          "anchor": {
            "position": {
              "lat": -22.982599362381535,
              "lng": -43.20699602577173
            }
          },
          "deliveryIds": [
            "del_addr:residencial|2",
            "del_addr:residencial|1"
          ],
          "packageCount": 2,
          "kind": "grouped",
          "importedSequence": 1,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|3",
          "anchor": {
            "position": {
              "lat": -22.983050174910847,
              "lng": -43.207126456269464
            }
          },
          "deliveryIds": [
            "del_addr:residencial|3",
            "del_addr:residencial|6",
            "del_addr:residencial|4"
          ],
          "packageCount": 3,
          "kind": "grouped",
          "importedSequence": 2,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|5",
          "anchor": {
            "position": {
              "lat": -22.982995712123817,
              "lng": -43.20810277141932
            }
          },
          "deliveryIds": [
            "del_addr:residencial|5"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 3,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|7",
          "anchor": {
            "position": {
              "lat": -22.98302323170983,
              "lng": -43.20915659370513
            }
          },
          "deliveryIds": [
            "del_addr:residencial|7"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 4,
          "radiusMeters": 30
        }
      ]
    }

### Delta vs referência

- Agrupamento Dinâmico por Custo de Rota: -1.6%.
- Busca Conjunta de Paradas, Ordem e Âncoras: 25.0%.
- Inserção Mais Econômica (Cheapest Insertion): 35.9%.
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
- **Provedor**: Malha Viária OSM (Malha OSM em cache (806 nós viários))
- **Fingerprint SHA-256 do Grafo**: `f0ab9036f2d9ffff58aaf76aaaf2a8b9528ac093a24d52904558cfef78adc39e:time`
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
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982259, -43.206971`)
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

- **Melhor Receita Individual**: **Inserção Mais Econômica (Cheapest Insertion)** (Score: `1623.97 seconds`, Dist. Veicular: 2.75 km)
- **Melhor Receita Agrupada**: **Agrupamento Dinâmico por Custo de Rota** (Score: `1176.43 seconds`, Paradas: 4, Dist. Veicular: 316 m, Dist. a Pé (rede + trecho final): 138 m)
- **Deslocamento Veicular**: Economia de **2.44 km** (-88.5%)
- **Caminhada Pedestre Adicional**: **+130 m** (+1min 33s)
- **Redução de Paradas Veiculares**: **-3 paradas** (-43%)
- **Veredito operacional**: O agrupamento multimodal venceu com tempo total 30.5% menor sob o protocolo executado.

**Iguais nas receitas exibidas** (fora da tabela):
- retornos: 0 (0 s) em todas (4)
- Entrega 7 × 2 min: 14 min em todas (4)

| Métrica | Ref · Minha rota | 1º Agrupamento dinâmico | 2º Busca conjunta | 1º Inserção |
|---|---|---|---|---|
| Modalidade | 👤 Referência | 🚶📦 Agrupada | 🚶📦 Agrupada | 🚗 Individual |
| **Score e variação** | | | | |
| Score (seconds) | `1195.01 seconds` | **`1176.43 seconds`** | `1493.51 seconds` | `1623.97 seconds` |
| Δ vs base | base | **-1.6%** | +25.0% | +35.9% |
| **Distância** | | | | |
| Total (veículo + a pé) | 469 m | **454 m** | 801 m | 2.76 km |
| Veículo (malha viária) | 316 m | **316 m** | **316 m** | 2.75 km |
| A pé (rede + trecho final) | 153 m | 138 m | 485 m | **8 m** |
| **Tempo** | | | | |
| Total da rota | 19 min | **18min 47s** | 21min 59s | 27min 1s |
| Veículo | 1min 10s | **1min 8s** | 1min 10s | 9min 25s |
| · semáforos | 1 (15 s) | 1 (15 s) | 1 (15 s) | 8 (120 s) |
| · conversões à direita | 1 (2 s) | 0 (0 s) | 1 (2 s) | 4 (8 s) |
| · conversões à esquerda | 1 (7 s) | 1 (7 s) | 1 (7 s) | 8 (58 s) |
| A pé | 1min 50s | 1min 39s | 5min 49s | **6 s** |
| Parada (cobrada pelo laboratório; o app não cobra) | 2 min · 4 paradas × 30 s | 2 min · 4 paradas × 30 s | **1 min · 2 paradas × 30 s** | 3min 30s · 7 paradas × 30 s |
| **Execução** | | | | |
| Operações · CPU | 0 ops · 17 ms | 254 ops · 2779 ms | 498 ops · 5486 ms | **63 ops · 1 ms** |

Em negrito: melhor valor da linha entre as receitas (a referência não concorre).
Nomes: Ref · Minha rota = Referência humana · Minha rota (v1); 1º Agrupamento dinâmico = Agrupamento Dinâmico por Custo de Rota (v1); 2º Busca conjunta = Busca Conjunta de Paradas, Ordem e Âncoras (v1); 1º Inserção = Inserção Mais Econômica (Cheapest Insertion) (v1).

#### Decomposição das Variáveis de Cálculo da Fórmula por Receita

- **Referência humana · Minha rota (v1)** (Score da Avaliação Comum: `1195.01 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **316 m** (316.4 m)
    - Tempo de Trânsito do Veículo: **1min 10s** (70.0 s)
    - Distância de Caminhada (rede + trecho final): **153 m** (pela rede 145 m + trecho final 8 m; tempo a pé: 1min 50s)
    - Tempo de Atendimento (entrega): **14 min** (7 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 46 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 1 (2 s)
    - Conversões à esquerda: 1 (7 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 1 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **70.01497464050047**, peso = **1**, contribuição = **70.01**
    - `walkingSeconds`: valor bruto = **110**, peso = **1.5**, contribuição = **165.00**
    - `serviceSeconds`: valor bruto = **840**, peso = **1**, contribuição = **840.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**
- **Agrupamento Dinâmico por Custo de Rota (v1)** (Score da Avaliação Comum: `1176.43 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **316 m** (316.4 m)
    - Tempo de Trânsito do Veículo: **1min 8s** (67.9 s)
    - Distância de Caminhada (rede + trecho final): **138 m** (pela rede 130 m + trecho final 8 m; tempo a pé: 1min 39s)
    - Tempo de Atendimento (entrega): **14 min** (7 × 2 min)
    - Overhead de Paradas: **2 min** (4 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 46 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 0 (0 s)
    - Conversões à esquerda: 1 (7 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 2 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **67.92822058106134**, peso = **1**, contribuição = **67.93**
    - `walkingSeconds`: valor bruto = **99**, peso = **1.5**, contribuição = **148.50**
    - `serviceSeconds`: valor bruto = **840**, peso = **1**, contribuição = **840.00**
    - `stopOverheadSeconds`: valor bruto = **120**, peso = **1**, contribuição = **120.00**
- **Busca Conjunta de Paradas, Ordem e Âncoras (v1)** (Score da Avaliação Comum: `1493.51 seconds`):
  - **Fórmula de Busca Própria da Variante** (Objetivo Local: `seconds`):
    - _Variáveis Ativas na Busca_: `vehicleTravelSeconds` (peso: 1), `stopOverheadSeconds` (peso: 1), `walkingSeconds` (peso: 1)
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **316 m** (316.4 m)
    - Tempo de Trânsito do Veículo: **1min 10s** (70.0 s)
    - Distância de Caminhada (rede + trecho final): **485 m** (pela rede 477 m + trecho final 8 m; tempo a pé: 5min 49s)
    - Tempo de Atendimento (entrega): **14 min** (7 × 2 min)
    - Overhead de Paradas: **1 min** (2 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 46 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 1 (2 s)
    - Conversões à esquerda: 1 (7 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 1 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **70.01497464039574**, peso = **1**, contribuição = **70.01**
    - `walkingSeconds`: valor bruto = **349**, peso = **1.5**, contribuição = **523.50**
    - `serviceSeconds`: valor bruto = **840**, peso = **1**, contribuição = **840.00**
    - `stopOverheadSeconds`: valor bruto = **60**, peso = **1**, contribuição = **60.00**
- **Inserção Mais Econômica (Cheapest Insertion) (v1)** (Score da Avaliação Comum: `1623.97 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **2.75 km** (2752.3 m)
    - Tempo de Trânsito do Veículo: **9min 25s** (565.3 s)
    - Distância de Caminhada (rede + trecho final): **8 m** (pela rede 0 m + trecho final 8 m; tempo a pé: 6 s)
    - Tempo de Atendimento (entrega): **14 min** (7 × 2 min)
    - Overhead de Paradas: **3min 30s** (7 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 378 s
    - Semáforos: 8 (120 s)
    - Conversões à direita: 4 (8 s)
    - Conversões à esquerda: 8 (58 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 6 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **565.3342243209223**, peso = **1**, contribuição = **565.33**
    - `walkingSeconds`: valor bruto = **5.76**, peso = **1.5**, contribuição = **8.64**
    - `serviceSeconds`: valor bruto = **840**, peso = **1**, contribuição = **840.00**
    - `stopOverheadSeconds`: valor bruto = **210**, peso = **1**, contribuição = **210.00**


## 4. Itinerário Detalhado da Receita em Foco: Agrupamento Dinâmico por Custo de Rota

- **Status da Rota**: `completed`
- **Score**: `1176.43 seconds`
- **Total de Trechos Viários (Legs)**: 4

### Sequência Completa de Paradas (5 paradas/pontos)

> **Modo**: Rota Aberta com Partida Independente 🚗

| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho (malha viária) | Tempo Trecho | Distância Acumulada (malha viária) | Tempo Acumulado |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 🚗 Partida | `start-external` | Ponto de Partida do Veículo | `-22.982259, -43.206971` | - | 0 m | 0 s | 0 m | 0 s |
| 2 | 🚶📦 Parada Agrupada | `Parada #1` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Maria Quitéria | `-22.982525, -43.206991` | 2 | 30 m | 4 s | 30 m | 4 s |
| 3 | 🚶📦 Parada Agrupada | `Parada #2` | 3 endereços a pé (📦 3 pacotes) · Âncora: Rua Barão da Torre | `-22.983056, -43.207026` | 3 | 59 m | 24 s | 89 m | 28 s |
| 4 | 📦 Parada | `Parada #3` | Rua Residencial 5, 5, Apto 50 | `-22.982996, -43.208103` | 1 | 110 m | 16 s | 199 m | 44 s |
| 5 | 📦 Parada | `Parada #4` | Rua Residencial 7, 7, Apto 70 | `-22.983023, -43.209157` | 1 | 117 m | 24 s | 316 m | 1min 8s |

- **Distância Total Percorrida (veículo + caminhada) (malha viária)**: 454 m (veículo 316 m + caminhada 138 m)
- **Tempo Total em Deslocamento**: 1min 8s


### Caminhada da âncora até cada endereço (pela rede + trecho final)

Distância que o limite "Distância máxima a pé da parada" (200 m) confere, sempre medida a partir da âncora. O circuito a pé só passa por ela no 1º e no último endereço.

- **Parada #1** · maior: 18 m (limite 200 m)
  - Rua Residencial 2, 2, Apto 20: **13 m** (rede 12 m + trecho final 1 m) · 9 s
  - Rua Residencial 1, 1, Apto 10: **18 m** (rede 18 m + trecho final 0 m) · 13 s
- **Parada #2** · maior: 16 m (limite 200 m)
  - Rua Residencial 6, 6, Apto 60: **10 m** (rede 10 m + trecho final 0 m) · 7 s
  - Rua Residencial 3, 3, Apto 30: **11 m** (rede 10 m + trecho final 1 m) · 8 s
  - Rua Residencial 4, 4, Apto 40: **16 m** (rede 15 m + trecho final 1 m) · 12 s
- **Parada #3** · maior: 1 m (limite 200 m)
  - Rua Residencial 5, 5, Apto 50: **1 m** (rede 0 m + trecho final 1 m) · 1 s
- **Parada #4** · maior: 0 m (limite 200 m)
  - Rua Residencial 7, 7, Apto 70: **0 m** (rede 0 m + trecho final 0 m) · 0 s

## 5. Explicabilidade Algorítmica Passo a Passo

### Explicabilidade Algorítmica Passo a Passo (Agrupamento Dinâmico por Custo de Rota)

Total de decisões sequenciais registradas: **4 passos**.

#### Passo #1: De `start-external` ➔ Para `Parada #1`
- **Justificativa Algorítmica**: Passo #1: Deslocamento inicial de Ponto de Partida do Veículo 🚗 ➔ Parada #1 (30 m).
- **Progresso Acumulado**: 30 m · 4 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #1 · Rua Residencial 2, 2, Apto 20` | 30 m | 31 m | 0.96x | 4 s | 29.6 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #2: De `Parada #1` ➔ Para `Parada #2`
- **Justificativa Algorítmica**: Trecho #2: De Parada #1 ➔ Para Parada #2 (59 m).
- **Progresso Acumulado**: 89 m · 28 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #2 · Rua Residencial 6, 6, Apto 60` | 59 m | 71 m | 0.83x | 24 s | 59.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #3: De `Parada #2` ➔ Para `Parada #3`
- **Justificativa Algorítmica**: Trecho #3: De Parada #2 ➔ Para Parada #3 (110 m).
- **Progresso Acumulado**: 199 m · 44 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #3 · Rua Residencial 5, 5, Apto 50` | 110 m | 111 m | 1.00x | 16 s | 110.4 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #4: De `Parada #3` ➔ Para `Parada #4`
- **Justificativa Algorítmica**: Trecho #4: De Parada #3 ➔ Para Parada #4 (117 m).
- **Progresso Acumulado**: 316 m · 1min 8s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #4 · Rua Residencial 7, 7, Apto 70` | 117 m | 108 m | 1.09x | 24 s | 117.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |


## 6. Relação de Trechos Viários e Vias Percorridas

| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas | Semáforos | Conversões |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Ponto de Partida 🚗` | `Parada #1 · Rua Residencial 2, 2, Apto 20` | 30 m | 4 s | 4 | Conectado | Rua Maria Quitéria | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 2 | `Parada #1 · Rua Residencial 2, 2, Apto 20` | `Parada #2 · Rua Residencial 6, 6, Apto 60` | 59 m | 24 s | 6 | Conectado | Rua Maria Quitéria | 1 (15 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 3 | `Parada #2 · Rua Residencial 6, 6, Apto 60` | `Parada #3 · Rua Residencial 5, 5, Apto 50` | 110 m | 16 s | 6 | Conectado | Rua Maria Quitéria ➔ Rua Barão da Torre | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 4 | `Parada #3 · Rua Residencial 5, 5, Apto 50` | `Parada #4 · Rua Residencial 7, 7, Apto 70` | 117 m | 24 s | 8 | Conectado | Rua Barão da Torre ➔ Rua Garcia d'Ávila | 0 (0 s) | ↱0 (0 s) · ↰1 (7 s) · ↺0 (0 s) |

---
*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em 2026-10-15T03:25:10.123Z para suporte analítico de IAs.*
