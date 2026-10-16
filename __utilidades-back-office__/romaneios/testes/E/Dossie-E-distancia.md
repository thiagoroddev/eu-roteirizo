# Dossiê Analítico de Roteirização · Relatório Completo para IA

> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (`routing-lab`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.

## 1. Metadados do Experimento

- **ID da Rodada**: `run_2026-10-15T02-49-53-562Z`
- **Data e Hora de Geração**: `2026-10-15T02:49:58.521Z`
- **Motor de Roteamento**: **Local (A*)** (motor interno TypeScript sobre malha viária OSM)
- **Cenário / Romaneio**: **Roteiro: Minha rota (6 entregas)** (ID: `route_14c8100c54eb6ea0afe0756eb92f68d8ed37f7e60d61a7baf42f35c783ed45a9_Minha_rota`)
- **Arquivo Importado**: `romaneio-teste-e-6-paradas.xlsx`
- **Código(s) AT / Manifesto**: `AT-TEST`
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982224, -43.206973`)
- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)
- **Total de Paradas Físicas**: **6** entregas
- **Total de Pacotes Transportados**: **6** pacotes
- **Tempo Total de Processamento da Rodada**: 1661 ms

## Referência humana avaliada

- **Roteiro importado**: Minha rota
- Sequência, âncoras e agrupamentos humanos preservados; fora do ranking e do trade-off das receitas.
- Avaliação viária pelo motor do laboratório.
- Cobertura: 6/6 endereços.
- Veículo: 937 m; a pé (rede + trecho final): 129 m; tempo total: 17min 18s.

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
        "lat": -22.982224274436412,
        "lng": -43.20697277784348
      },
      "humanStartLeg": {
        "distanceMeters": 204.15003725854967,
        "durationSeconds": 16.332002980683974,
        "isNetworkProven": true
      },
      "stops": [
        {
          "id": "stop_addr:residencial|3",
          "anchor": {
            "position": {
              "lat": -22.982995111306252,
              "lng": -43.20811353425138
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
              "lat": -22.982930804281743,
              "lng": -43.20926580458852
            }
          },
          "deliveryIds": [
            "del_addr:residencial|4"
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
              "lat": -22.982386130612706,
              "lng": -43.20968499463609
            }
          },
          "deliveryIds": [
            "del_addr:residencial|2"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 3,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|5",
          "anchor": {
            "position": {
              "lat": -22.982422560889113,
              "lng": -43.208987770800114
            }
          },
          "deliveryIds": [
            "del_addr:residencial|5",
            "del_addr:residencial|6"
          ],
          "packageCount": 2,
          "kind": "grouped",
          "importedSequence": 4,
          "radiusMeters": 30
        },
        {
          "id": "stop_addr:residencial|1",
          "anchor": {
            "position": {
              "lat": -22.982484178126505,
              "lng": -43.207807318905
            }
          },
          "deliveryIds": [
            "del_addr:residencial|1"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 5,
          "radiusMeters": 30
        }
      ]
    }

### Delta vs referência

- Agrupamento Dinâmico por Custo de Rota: -0.7%.
- Busca Conjunta de Paradas, Ordem e Âncoras: N/D (protocolos ou cobertura incompatíveis).
- Vizinho Mais Próximo (Nearest Neighbor): 1.1%.
- 2-opt Dirigido (com Construtor NN): 1.1%.
- Inserção Mais Econômica (Cheapest Insertion): -1.9%.
- SPIKE-003 Adaptada para o Lab (v1): 1.1%.
- Relocate / Or-opt 1 (com Construtor NN): -1.9%.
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
- **Provedor**: Malha Viária OSM (Malha OSM em cache (872 nós viários))
- **Fingerprint SHA-256 do Grafo**: `2d78cc867fd30088c7d6c999feb65203caa46ab32e825ff2282376c42768f683`
- **Política de Roteamento**: Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x).

### 2.3 Extremos de Circuito e Ponto de Partida
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982224, -43.206973`)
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

- **Melhor Receita Individual**: **Inserção Mais Econômica (Cheapest Insertion)** (Score: `1064.28 seconds`, Dist. Veicular: 1.86 km)
- **Melhor Receita Agrupada**: **Agrupamento Dinâmico por Custo de Rota** (Score: `1076.35 seconds`, Paradas: 5, Dist. Veicular: 1.77 km, Dist. a Pé (rede + trecho final): 60 m)
- **Deslocamento Veicular**: Economia de **91 m** (-4.9%)
- **Caminhada Pedestre Adicional**: **+46 m** (+33 s)
- **Redução de Paradas Veiculares**: **-1 paradas** (-17%)
- **Veredito operacional**: O agrupamento multimodal venceu com tempo total 0.4% menor sob o protocolo executado.

Busca Conjunta de Paradas, Ordem e Âncoras: A busca conjunta exige o provedor A* por tempo; use Valhalla apenas como baseline separado.; A solução gerada não é suportada pelas restrições da rodada.; Métricas operacionais indisponíveis.; Cobertura de IDs de entregas e pacotes não corresponde ao universo executado.
**Iguais nas receitas exibidas** (fora da tabela):
- Entrega 6 × 2 min: 12 min nas 7 receitas

| Métrica | Ref · Minha rota | 1º Agrupamento dinâmico | 1º Inserção (empate) | 1º Relocate (empate) | 3º Vizinho | 4º SPIKE-003 | 5º 2-opt | — Busca conjunta |
|---|---|---|---|---|---|---|---|---|
| Modalidade | 👤 Referência | 🚶📦 Agrupada | 🚗 Individual | 🚗 Individual | 🚗 Individual | 🚗 Individual | 🚗 Individual | 🚶📦 Agrupada |
| **Score e variação** | | | | | | | | |
| Score (seconds) | `1084.46 seconds` | `1076.35 seconds` | **`1064.28 seconds`** | **`1064.28 seconds`** | `1096.12 seconds` | `1096.12 seconds` | `1096.12 seconds` | `N/D` |
| Δ vs base | base | -0.7% | **-1.9%** | **-1.9%** | +1.1% | +1.1% | +1.1% | — |
| **Distância** | | | | | | | | |
| Total (veículo + a pé) | 1.07 km | **1.83 km** | 1.88 km | 1.88 km | 2.28 km | 2.28 km | 2.28 km | — |
| Veículo (malha viária) | 937 m | **1.77 km** | 1.86 km | 1.86 km | 2.26 km | 2.26 km | 2.26 km | — |
| A pé (rede + trecho final) | 129 m | 60 m | **14 m** | **14 m** | **14 m** | **14 m** | **14 m** | — |
| **Tempo** | | | | | | | | |
| Total da rota | 17min 18s | **17min 35s** | 17min 39s | 17min 39s | 18min 11s | 18min 11s | 18min 11s | — |
| Veículo | 1min 15s | **2min 22s** | 2min 29s | 2min 29s | 3min 1s | 3min 1s | 3min 1s | — |
| A pé | 1min 33s | 43 s | **10 s** | **10 s** | **10 s** | **10 s** | **10 s** | — |
| Parada (cobrada pelo laboratório; o app não cobra) | 2min 30s · 5 paradas × 30 s | **2min 30s · 5 paradas × 30 s** | 3 min · 6 paradas × 30 s | 3 min · 6 paradas × 30 s | 3 min · 6 paradas × 30 s | 3 min · 6 paradas × 30 s | 3 min · 6 paradas × 30 s | — |
| **Execução** | | | | | | | | |
| Operações · CPU | 0 ops · 15 ms | 153 ops · 1579 ms | 41 ops · 0 ms | 61 ops · 1 ms | 21 ops · 1 ms | 36 ops · 0 ms | 36 ops · 1 ms | **0 ops · 0 ms** |

Em negrito: melhor valor da linha entre as receitas (a referência não concorre).
Nomes: Ref · Minha rota = Referência humana · Minha rota (v1); 1º Agrupamento dinâmico = Agrupamento Dinâmico por Custo de Rota (v1); 1º Inserção (empate) = Inserção Mais Econômica (Cheapest Insertion) (v1); 1º Relocate (empate) = Relocate / Or-opt 1 (com Construtor NN) (v1); 3º Vizinho = Vizinho Mais Próximo (Nearest Neighbor) (v1); 4º SPIKE-003 = SPIKE-003 Adaptada para o Lab (v1); 5º 2-opt = 2-opt Dirigido (com Construtor NN) (v1); — Busca conjunta = Busca Conjunta de Paradas, Ordem e Âncoras (v1).

#### Decomposição das Variáveis de Cálculo da Fórmula por Receita

- **Referência humana · Minha rota (v1)** (Score da Avaliação Comum: `1084.46 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **937 m** (937.0 m)
    - Tempo de Trânsito do Veículo: **1min 15s** (75.0 s)
    - Distância de Caminhada (rede + trecho final): **129 m** (pela rede 115 m + trecho final 14 m; tempo a pé: 1min 33s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **2min 30s** (5 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **74.95909488094522**, peso = **1**, contribuição = **74.96**
    - `walkingSeconds`: valor bruto = **93**, peso = **1.5**, contribuição = **139.50**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **150**, peso = **1**, contribuição = **150.00**
- **Agrupamento Dinâmico por Custo de Rota (v1)** (Score da Avaliação Comum: `1076.35 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.77 km** (1773.2 m)
    - Tempo de Trânsito do Veículo: **2min 22s** (141.9 s)
    - Distância de Caminhada (rede + trecho final): **60 m** (pela rede 46 m + trecho final 14 m; tempo a pé: 43 s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **2min 30s** (5 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **141.85286650585883**, peso = **1**, contribuição = **141.85**
    - `walkingSeconds`: valor bruto = **43**, peso = **1.5**, contribuição = **64.50**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **150**, peso = **1**, contribuição = **150.00**
- **Inserção Mais Econômica (Cheapest Insertion) (v1)** (Score da Avaliação Comum: `1064.28 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.86 km** (1864.4 m)
    - Tempo de Trânsito do Veículo: **2min 29s** (149.2 s)
    - Distância de Caminhada (rede + trecho final): **14 m** (pela rede 0 m + trecho final 14 m; tempo a pé: 10 s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **3 min** (6 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **149.1555776002063**, peso = **1**, contribuição = **149.16**
    - `walkingSeconds`: valor bruto = **10.08**, peso = **1.5**, contribuição = **15.12**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **180**, peso = **1**, contribuição = **180.00**
- **Relocate / Or-opt 1 (com Construtor NN) (v1)** (Score da Avaliação Comum: `1064.28 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **1.86 km** (1864.4 m)
    - Tempo de Trânsito do Veículo: **2min 29s** (149.2 s)
    - Distância de Caminhada (rede + trecho final): **14 m** (pela rede 0 m + trecho final 14 m; tempo a pé: 10 s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **3 min** (6 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **149.1555776002063**, peso = **1**, contribuição = **149.16**
    - `walkingSeconds`: valor bruto = **10.08**, peso = **1.5**, contribuição = **15.12**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **180**, peso = **1**, contribuição = **180.00**
- **Vizinho Mais Próximo (Nearest Neighbor) (v1)** (Score da Avaliação Comum: `1096.12 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **2.26 km** (2262.5 m)
    - Tempo de Trânsito do Veículo: **3min 1s** (181.0 s)
    - Distância de Caminhada (rede + trecho final): **14 m** (pela rede 0 m + trecho final 14 m; tempo a pé: 10 s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **3 min** (6 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **181.0013949814347**, peso = **1**, contribuição = **181.00**
    - `walkingSeconds`: valor bruto = **10.08**, peso = **1.5**, contribuição = **15.12**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **180**, peso = **1**, contribuição = **180.00**
- **SPIKE-003 Adaptada para o Lab (v1)** (Score da Avaliação Comum: `1096.12 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **2.26 km** (2262.5 m)
    - Tempo de Trânsito do Veículo: **3min 1s** (181.0 s)
    - Distância de Caminhada (rede + trecho final): **14 m** (pela rede 0 m + trecho final 14 m; tempo a pé: 10 s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **3 min** (6 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **181.0013949814347**, peso = **1**, contribuição = **181.00**
    - `walkingSeconds`: valor bruto = **10.08**, peso = **1.5**, contribuição = **15.12**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **180**, peso = **1**, contribuição = **180.00**
- **2-opt Dirigido (com Construtor NN) (v1)** (Score da Avaliação Comum: `1096.12 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **2.26 km** (2262.5 m)
    - Tempo de Trânsito do Veículo: **3min 1s** (181.0 s)
    - Distância de Caminhada (rede + trecho final): **14 m** (pela rede 0 m + trecho final 14 m; tempo a pé: 10 s)
    - Tempo de Atendimento (entrega): **12 min** (6 × 2 min)
    - Overhead de Paradas: **3 min** (6 paradas × 30 s; cobrado pelo laboratório, o app não cobra)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **181.0013949814347**, peso = **1**, contribuição = **181.00**
    - `walkingSeconds`: valor bruto = **10.08**, peso = **1.5**, contribuição = **15.12**
    - `serviceSeconds`: valor bruto = **720**, peso = **1**, contribuição = **720.00**
    - `stopOverheadSeconds`: valor bruto = **180**, peso = **1**, contribuição = **180.00**


## 4. Itinerário Detalhado da Receita em Foco: Agrupamento Dinâmico por Custo de Rota

- **Status da Rota**: `completed`
- **Score**: `1076.35 seconds`
- **Total de Trechos Viários (Legs)**: 5

### Sequência Completa de Paradas (6 paradas/pontos)

> **Modo**: Rota Aberta com Partida Independente 🚗

| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho (malha viária) | Tempo Trecho | Distância Acumulada (malha viária) | Tempo Acumulado |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 🚗 Partida | `start-external` | Ponto de Partida do Veículo | `-22.982224, -43.206973` | - | 0 m | 0 s | 0 m | 0 s |
| 2 | 📦 Parada | `Parada #1` | Rua Residencial 3, 3, Apto 30 | `-22.982995, -43.208114` | 1 | 204 m | 16 s | 204 m | 16 s |
| 3 | 📦 Parada | `Parada #2` | Rua Residencial 4, 4, Apto 40 | `-22.982937, -43.209142` | 1 | 106 m | 8 s | 310 m | 25 s |
| 4 | 📦 Parada | `Parada #3` | Rua Residencial 2, 2, Apto 20 | `-22.982386, -43.209685` | 1 | 435 m | 35 s | 744 m | 1 min |
| 5 | 📦 Parada | `Parada #4` | Rua Residencial 1, 1, Apto 10 | `-22.982484, -43.207807` | 1 | 193 m | 15 s | 937 m | 1min 15s |
| 6 | 🚶📦 Parada Agrupada | `Parada #5` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Garcia d'Ávila | `-22.982234, -43.209092` | 2 | 836 m | 1min 7s | 1.77 km | 2min 22s |

- **Distância Total Percorrida (veículo + caminhada) (malha viária)**: 1.83 km (veículo 1.77 km + caminhada 60 m)
- **Tempo Total em Deslocamento**: 2min 22s


### Caminhada da âncora até cada endereço (pela rede + trecho final)

Distância que o limite "Distância máxima a pé da parada" (200 m) confere, sempre medida a partir da âncora. O circuito a pé só passa por ela no 1º e no último endereço.

- **Parada #1** · maior: 1 m (limite 200 m)
  - Rua Residencial 3, 3, Apto 30: **1 m** (rede 0 m + trecho final 1 m) · 1 s
- **Parada #2** · maior: 16 m (limite 200 m)
  - Rua Residencial 4, 4, Apto 40: **16 m** (rede 14 m + trecho final 2 m) · 12 s
- **Parada #3** · maior: 2 m (limite 200 m)
  - Rua Residencial 2, 2, Apto 20: **2 m** (rede 0 m + trecho final 2 m) · 1 s
- **Parada #4** · maior: 1 m (limite 200 m)
  - Rua Residencial 1, 1, Apto 10: **1 m** (rede 0 m + trecho final 1 m) · 1 s
- **Parada #5** · maior: 9 m (limite 200 m)
  - Rua Residencial 6, 6, Apto 60: **1 m** (rede 0 m + trecho final 1 m) · 1 s
  - Rua Residencial 5, 5, Apto 50: **9 m** (rede 9 m + trecho final 0 m) · 6 s

## 5. Explicabilidade Algorítmica Passo a Passo

### Explicabilidade Algorítmica Passo a Passo (Agrupamento Dinâmico por Custo de Rota)

Total de decisões sequenciais registradas: **5 passos**.

#### Passo #1: De `start-external` ➔ Para `Parada #1`
- **Justificativa Algorítmica**: Passo #1: Deslocamento inicial de Ponto de Partida do Veículo 🚗 ➔ Parada #1 (204 m).
- **Progresso Acumulado**: 204 m · 16 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 204 m | 144 m | 1.42x | 16 s | 204.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #2: De `Parada #1` ➔ Para `Parada #2`
- **Justificativa Algorítmica**: Trecho #2: De Parada #1 ➔ Para Parada #2 (106 m).
- **Progresso Acumulado**: 310 m · 25 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #2 · Rua Residencial 4, 4, Apto 40` | 106 m | 109 m | 0.97x | 8 s | 105.5 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #3: De `Parada #2` ➔ Para `Parada #3`
- **Justificativa Algorítmica**: Trecho #3: De Parada #2 ➔ Para Parada #3 (435 m).
- **Progresso Acumulado**: 744 m · 1 min

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #3 · Rua Residencial 2, 2, Apto 20` | 435 m | 92 m | 4.73x | 35 s | 434.8 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #4: De `Parada #3` ➔ Para `Parada #4`
- **Justificativa Algorítmica**: Trecho #4: De Parada #3 ➔ Para Parada #4 (193 m).
- **Progresso Acumulado**: 937 m · 1min 15s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #4 · Rua Residencial 1, 1, Apto 10` | 193 m | 193 m | 1.00x | 15 s | 192.5 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #5: De `Parada #4` ➔ Para `Parada #5`
- **Justificativa Algorítmica**: Trecho #5: De Parada #4 ➔ Para Parada #5 (836 m).
- **Progresso Acumulado**: 1.77 km · 2min 22s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #5 · Rua Residencial 6, 6, Apto 60` | 836 m | 135 m | 6.19x | 1min 7s | 836.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |


## 6. Relação de Trechos Viários e Vias Percorridas

| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas |
|---|---|---|---|---|---|---|---|
| 1 | `Ponto de Partida 🚗` | `Parada #1 · Rua Residencial 3, 3, Apto 30` | 204 m | 16 s | 8 | Conectado | Rua Maria Quitéria ➔ Rua Barão da Torre |
| 2 | `Parada #1 · Rua Residencial 3, 3, Apto 30` | `Parada #2 · Rua Residencial 4, 4, Apto 40` | 106 m | 8 s | 6 | Conectado | Rua Barão da Torre |
| 3 | `Parada #2 · Rua Residencial 4, 4, Apto 40` | `Parada #3 · Rua Residencial 2, 2, Apto 20` | 435 m | 35 s | 10 | Conectado | Rua Barão da Torre ➔ Rua Aníbal de Mendonça ➔ Rua Redentor |
| 4 | `Parada #3 · Rua Residencial 2, 2, Apto 20` | `Parada #4 · Rua Residencial 1, 1, Apto 10` | 193 m | 15 s | 5 | Conectado | Rua Redentor |
| 5 | `Parada #4 · Rua Residencial 1, 1, Apto 10` | `Parada #5 · Rua Residencial 6, 6, Apto 60` | 836 m | 1min 7s | 21 | Conectado | Rua Redentor ➔ Rua Joana Angélica ➔ Rua Nascimento Silva ➔ Rua Garcia d'Ávila |

---
*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em 2026-10-15T02:49:58.521Z para suporte analítico de IAs.*
