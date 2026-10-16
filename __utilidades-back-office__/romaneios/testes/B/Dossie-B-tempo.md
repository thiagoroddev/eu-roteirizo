# Dossiê Analítico de Roteirização · Relatório Completo para IA

> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (`routing-lab`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.

## 1. Metadados do Experimento

- **ID da Rodada**: `run_2026-10-15T03-21-47-841Z`
- **Data e Hora de Geração**: `2026-10-15T03:22:01.328Z`
- **Motor de Roteamento**: **A* por tempo (protótipo)** (malha viária OSM; tempo com classe da via, conversões e semáforos estimados, TASK-SPIKE-006)
- **Cenário / Romaneio**: **Roteiro: Minha rota (5 entregas)** (ID: `route_196775fb22282e3e2d013cda8f3d5005a9a19048b66388b91a04c9bb507e7daa_Minha_rota`)
- **Arquivo Importado**: `romaneio-teste-b-5-paradas.xlsx`
- **Código(s) AT / Manifesto**: `AT-TEST`
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982264, -43.206989`)
- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)
- **Total de Paradas Físicas**: **5** entregas
- **Total de Pacotes Transportados**: **5** pacotes
- **Tempo Total de Processamento da Rodada**: 5139 ms

## Referência humana avaliada

- **Roteiro importado**: Minha rota
- Sequência, âncoras e agrupamentos humanos preservados; fora do ranking e do trade-off das receitas.
- Avaliação viária pelo motor do laboratório.
- Cobertura: 5/5 endereços.
- Veículo: 200 m; a pé (rede + trecho final): 204 m; tempo total: 14min 43s.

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
        "lat": -22.982263783413682,
        "lng": -43.20698887109757
      },
      "humanStartLeg": {
        "distanceMeters": 39.85579138917682,
        "durationSeconds": 5.7464637062648,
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

- Agrupamento Dinâmico por Custo de Rota: -0.0%.
- Busca Conjunta de Paradas, Ordem e Âncoras: 17.2%.
- Inserção Mais Econômica (Cheapest Insertion): 14.3%.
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
#### Dossiê de Reconciliação Multimodal (Trade-off Individual vs Agrupada)

- **Melhor Receita Individual**: **Inserção Mais Econômica (Cheapest Insertion)** (Score: `1092.79 seconds`, Dist. Veicular: 1.66 km)
- **Melhor Receita Agrupada**: **Agrupamento Dinâmico por Custo de Rota** (Score: `956.20 seconds`, Paradas: 3, Dist. Veicular: 984 m, Dist. a Pé (rede + trecho final): 97 m)
- **Deslocamento Veicular**: Economia de **674 m** (-40.6%)
- **Caminhada Pedestre Adicional**: **+87 m** (+1min 3s)
- **Redução de Paradas Veiculares**: **-2 paradas** (-40%)
- **Veredito operacional**: O agrupamento multimodal venceu com tempo total 15.4% menor sob o protocolo executado.

**Iguais nas receitas exibidas** (fora da tabela):
- retornos: 0 (0 s) em todas (4)
- Entrega 5 × 2 min: 10 min em todas (4)

| Métrica | Ref · Minha rota | 1º Agrupamento dinâmico | 2º Busca conjunta | 1º Inserção |
|---|---|---|---|---|
| Modalidade | 👤 Referência | 🚶📦 Agrupada | 🚶📦 Agrupada | 🚗 Individual |
| **Score e variação** | | | | |
| Score (seconds) | `956.35 seconds` | **`956.20 seconds`** | `1120.90 seconds` | `1092.79 seconds` |
| Δ vs base | base | **-0.0%** | +17.2% | +14.3% |
| **Distância** | | | | |
| Total (veículo + a pé) | 404 m | 1.08 km | **590 m** | 1.67 km |
| Veículo (malha viária) | 200 m | 984 m | **207 m** | 1.66 km |
| A pé (rede + trecho final) | 204 m | 97 m | 383 m | **10 m** |
| **Tempo** | | | | |
| Total da rota | 14min 43s | **15min 21s** | 16min 23s | 18min 9s |
| Veículo | 46 s | 2min 41s | **47 s** | 5min 32s |
| · semáforos | 1 (15 s) | 1 (15 s) | 1 (15 s) | 5 (75 s) |
| · conversões à direita | 1 (2 s) | 2 (4 s) | 1 (2 s) | 2 (4 s) |
| · conversões à esquerda | 0 (0 s) | 0 (0 s) | 0 (0 s) | 3 (23 s) |
| A pé | 2min 27s | 1min 10s | 4min 36s | **7 s** |
| Parada (cobrada pelo laboratório; o app não cobra) | 1min 30s · 3 paradas × 30 s | 1min 30s · 3 paradas × 30 s | **1 min · 2 paradas × 30 s** | 2min 30s · 5 paradas × 30 s |
| **Execução** | | | | |
| Operações · CPU | 0 ops · 11 ms | 135 ops · 1037 ms | 498 ops · 4084 ms | **25 ops · 1 ms** |

Em negrito: melhor valor da linha entre as receitas (a referência não concorre).
Nomes: Ref · Minha rota = Referência humana · Minha rota (v1); 1º Agrupamento dinâmico = Agrupamento Dinâmico por Custo de Rota (v1); 2º Busca conjunta = Busca Conjunta de Paradas, Ordem e Âncoras (v1); 1º Inserção = Inserção Mais Econômica (Cheapest Insertion) (v1).

#### Decomposição das Variáveis de Cálculo da Fórmula por Receita

- **Referência humana · Minha rota (v1)** (Score da Avaliação Comum: `956.35 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **200 m** (199.7 m)
    - Tempo de Trânsito do Veículo: **46 s** (45.9 s)
    - Distância de Caminhada (rede + trecho final): **204 m** (pela rede 194 m + trecho final 10 m; tempo a pé: 2min 27s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **1min 30s** (3 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 29 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 1 (2 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 1 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **45.85320151490069**, peso = **1**, contribuição = **45.85**
    - `walkingSeconds`: valor bruto = **147**, peso = **1.5**, contribuição = **220.50**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **90**, peso = **1**, contribuição = **90.00**
- **Agrupamento Dinâmico por Custo de Rota (v1)** (Score da Avaliação Comum: `956.20 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **984 m** (984.5 m)
    - Tempo de Trânsito do Veículo: **2min 41s** (161.2 s)
    - Distância de Caminhada (rede + trecho final): **97 m** (pela rede 87 m + trecho final 10 m; tempo a pé: 1min 10s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **1min 30s** (3 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 142 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 2 (4 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 4 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **161.1994656209926**, peso = **1**, contribuição = **161.20**
    - `walkingSeconds`: valor bruto = **70**, peso = **1.5**, contribuição = **105.00**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **90**, peso = **1**, contribuição = **90.00**
- **Busca Conjunta de Paradas, Ordem e Âncoras (v1)** (Score da Avaliação Comum: `1120.90 seconds`):
  - **Fórmula de Busca Própria da Variante** (Objetivo Local: `seconds`):
    - _Variáveis Ativas na Busca_: `vehicleTravelSeconds` (peso: 1), `stopOverheadSeconds` (peso: 1), `walkingSeconds` (peso: 1)
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **207 m** (206.9 m)
    - Tempo de Trânsito do Veículo: **47 s** (46.9 s)
    - Distância de Caminhada (rede + trecho final): **383 m** (pela rede 373 m + trecho final 10 m; tempo a pé: 4min 36s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **1 min** (2 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 30 s
    - Semáforos: 1 (15 s)
    - Conversões à direita: 1 (2 s)
    - Conversões à esquerda: 0 (0 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 2 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **46.89648687442052**, peso = **1**, contribuição = **46.90**
    - `walkingSeconds`: valor bruto = **276**, peso = **1.5**, contribuição = **414.00**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **60**, peso = **1**, contribuição = **60.00**
- **Inserção Mais Econômica (Cheapest Insertion) (v1)** (Score da Avaliação Comum: `1092.79 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.66 km** (1658.1 m)
    - Tempo de Trânsito do Veículo: **5min 32s** (332.0 s)
    - Distância de Caminhada (rede + trecho final): **10 m** (pela rede 0 m + trecho final 10 m; tempo a pé: 7 s)
    - Tempo de Atendimento (entrega): **10 min** (5 × 2 min)
    - Overhead de Paradas: **2min 30s** (5 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 230 s
    - Semáforos: 5 (75 s)
    - Conversões à direita: 2 (4 s)
    - Conversões à esquerda: 3 (23 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 5 (0 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **331.99135444946035**, peso = **1**, contribuição = **331.99**
    - `walkingSeconds`: valor bruto = **7.2**, peso = **1.5**, contribuição = **10.80**
    - `serviceSeconds`: valor bruto = **600**, peso = **1**, contribuição = **600.00**
    - `stopOverheadSeconds`: valor bruto = **150**, peso = **1**, contribuição = **150.00**


## 4. Itinerário Detalhado da Receita em Foco: Agrupamento Dinâmico por Custo de Rota

- **Status da Rota**: `completed`
- **Score**: `956.20 seconds`
- **Total de Trechos Viários (Legs)**: 3

### Sequência Completa de Paradas (4 paradas/pontos)

> **Modo**: Rota Aberta com Partida Independente 🚗

| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho (malha viária) | Tempo Trecho | Distância Acumulada (malha viária) | Tempo Acumulado |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 🚗 Partida | `start-external` | Ponto de Partida do Veículo | `-22.982264, -43.206989` | - | 0 m | 0 s | 0 m | 0 s |
| 2 | 🚶📦 Parada Agrupada | `Parada #1` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Barão da Torre | `-22.983056, -43.207026` | 2 | 88 m | 28 s | 88 m | 28 s |
| 3 | 🚶📦 Parada Agrupada | `Parada #2` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Barão da Torre | `-22.982991, -43.208184` | 2 | 119 m | 17 s | 207 m | 45 s |
| 4 | 📦 Parada | `Parada #3` | Rua Residencial 1, 1, Apto 10 | `-22.982511, -43.207301` | 1 | 778 m | 1min 56s | 984 m | 2min 41s |

- **Distância Total Percorrida (veículo + caminhada) (malha viária)**: 1.08 km (veículo 984 m + caminhada 97 m)
- **Tempo Total em Deslocamento**: 2min 41s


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
- **Justificativa Algorítmica**: Passo #1: Deslocamento inicial de Ponto de Partida do Veículo 🚗 ➔ Parada #1 (88 m).
- **Progresso Acumulado**: 88 m · 28 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 88 m | 101 m | 0.87x | 28 s | 88.1 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #2: De `Parada #1` ➔ Para `Parada #2`
- **Justificativa Algorítmica**: Trecho #2: De Parada #1 ➔ Para Parada #2 (119 m).
- **Progresso Acumulado**: 207 m · 45 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #2 · Rua Residencial 2, 2, Apto 20` | 119 m | 112 m | 1.06x | 17 s | 118.7 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #3: De `Parada #2` ➔ Para `Parada #3`
- **Justificativa Algorítmica**: Trecho #3: De Parada #2 ➔ Para Parada #3 (778 m).
- **Progresso Acumulado**: 984 m · 2min 41s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 778 m | 99 m | 7.85x | 1min 56s | 777.6 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |


## 6. Relação de Trechos Viários e Vias Percorridas

| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas | Semáforos | Conversões |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Ponto de Partida 🚗` | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 88 m | 28 s | 6 | Conectado | Rua Maria Quitéria | 1 (15 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 2 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | `Parada #2 · Rua Residencial 2, 2, Apto 20` | 119 m | 17 s | 6 | Conectado | Rua Maria Quitéria ➔ Rua Barão da Torre | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 3 | `Parada #2 · Rua Residencial 2, 2, Apto 20` | `Parada #3 · Rua Residencial 1, 1, Apto 10` | 778 m | 1min 56s | 14 | Conectado | Rua Barão da Torre ➔ Rua Aníbal de Mendonça ➔ Rua Redentor | 0 (0 s) | ↱2 (4 s) · ↰0 (0 s) · ↺0 (0 s) |

---
*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em 2026-10-15T03:22:01.328Z para suporte analítico de IAs.*
