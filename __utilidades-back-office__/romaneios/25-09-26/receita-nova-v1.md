# Dossiê Analítico de Roteirização · Relatório Completo para IA

> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (`routing-lab`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.

## 1. Metadados do Experimento

- **ID da Rodada**: `run_2026-10-18T12-33-05-431Z`
- **Data e Hora de Geração**: `2026-10-18T12:36:23.541Z`
- **Motor de Roteamento**: **A* por tempo (protótipo)** (malha viária OSM; tempo com classe da via, conversões e semáforos estimados, TASK-SPIKE-006)
- **Cenário / Romaneio**: **Roteiro: Minha rota (57 entregas)** (ID: `route_efe08d40370e09ffa9ac82c358d099b6c285a60ed96ccfb23d28771f80286a7b_Minha_rota`)
- **Arquivo Importado**: `25-09-2026 THIAGO SILVA RODRIGUES.xlsx`
- **Código(s) AT / Manifesto**: `AT20260925A9D6V`
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982329, -43.206934`)
- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)
- **Total de Paradas Físicas**: **57** entregas
- **Total de Pacotes Transportados**: **85** pacotes
- **Tempo Total de Processamento da Rodada**: 65398 ms

## Referência humana avaliada

- **Roteiro importado**: Minha rota
- Sequência, âncoras e agrupamentos humanos preservados; fora do ranking e do trade-off das receitas.
- Avaliação viária pelo motor do laboratório.
- Cobertura: 57/57 endereços.
- Veículo: 5.54 km; a pé (rede + trecho final): 4.83 km; tempo total: 4h 30min.

### Parâmetros efetivos e origem

- vehicleSpeedKmH: 25 (JSON do app).
- baseDeliverySeconds: 120 (JSON do app).
- additionalPackageSeconds: 30 (JSON do app).
- walkingSpeedMps: 1 (laboratório).
- stopOverheadSeconds: 60 (laboratório).
- accessPolicy: round_trip (laboratório).
- serviceTimeModel: app_profile (laboratório).
- routingEngine: A* por tempo (protótipo) (configuração da rodada).

### Perfil exportado pelo app · informativo

    {
      "config": {
        "walkingSpeedKmh": 5,
        "deliveryBaseSeconds": 120,
        "deliveryPerPackageSeconds": 30,
        "vehicleSpeedKmh": 25,
        "autoRadiusMeters": 30
      },
      "humanStart": {
        "lat": -22.982328784942577,
        "lng": -43.20693436771383
      },
      "humanStartLeg": {
        "distanceMeters": 301.70703369617684,
        "durationSeconds": 109.75347019923407,
        "isNetworkProven": true
      },
      "stops": [
        {
          "id": "stop_pt_-22.98420,-43.20610",
          "anchor": {
            "position": {
              "lat": -22.98418401163686,
              "lng": -43.206099209630196
            }
          },
          "deliveryIds": [
            "del_addr:visconde de piraja|365",
            "del_addr:visconde de piraja 351|1024",
            "del_addr:visconde de piraja|351",
            "del_addr?:praca nossa senhora da paz s n quiosque cosechas@-22.9836505,-43.2056818"
          ],
          "packageCount": 9,
          "kind": "grouped",
          "importedSequence": 1,
          "radiusMeters": 80
        },
        {
          "id": "stop_pt_-22.98438,-43.20395",
          "anchor": {
            "position": {
              "lat": -22.98429873924119,
              "lng": -43.20394458120235
            }
          },
          "deliveryIds": [
            "del_addr:visconde de piraja|291",
            "del_addr:visconde de piraja|295",
            "del_addr:visconde de piraja|303",
            "del_addr:visconde de piraja|318",
            "del_addr:visconde de piraja|330",
            "del_addr:visconde de piraja|302",
            "del_addr:visconde de piraja|282",
            "del_addr:visconde de piraja|259",
            "del_addr:visconde de piraja|281"
          ],
          "packageCount": 14,
          "kind": "grouped",
          "importedSequence": 2,
          "radiusMeters": 110
        },
        {
          "id": "stop_pt_-22.98447,-43.20173",
          "anchor": {
            "position": {
              "lat": -22.98441024043725,
              "lng": -43.20172146514725
            }
          },
          "deliveryIds": [
            "del_addr:visconde de piraja|207",
            "del_addr:visconde de piraja|187",
            "del_addr:visconde de piraja|210",
            "del_addr:visconde de piraja|220",
            "del_addr:visconde de piraja|228",
            "del_addr:sao francisco xavier|822",
            "del_addr:visconde de piraja|250",
            "del_addr:visconde de piraja|260",
            "del_addr:visconde de piraja|221",
            "del_addr:visconde de piraja|243"
          ],
          "packageCount": 18,
          "kind": "grouped",
          "importedSequence": 3,
          "radiusMeters": 80
        },
        {
          "id": "stop_pt_-22.98448,-43.19938",
          "anchor": {
            "position": {
              "lat": -22.984539996172984,
              "lng": -43.19938048810848
            }
          },
          "deliveryIds": [
            "del_addr:visconde de piraja|146",
            "del_addr:visconde de piraja|152",
            "del_addr:visconde de piraja|111",
            "del_addr:farme de amoedo|56",
            "del_addr:visconde de piraja|174"
          ],
          "packageCount": 9,
          "kind": "grouped",
          "importedSequence": 4,
          "radiusMeters": 70
        },
        {
          "id": "stop_pt_-22.98432,-43.19778",
          "anchor": {
            "position": {
              "lat": -22.984630189526328,
              "lng": -43.19780384315567
            }
          },
          "deliveryIds": [
            "del_addr:visconde de piraja|82",
            "del_addr:visconde de piraja|98",
            "del_addr:teixeira de melo|91",
            "del_addr:teixeira de melo|105",
            "del_addr:teixeira de melo|81",
            "del_addr:teixeira de melo|50"
          ],
          "packageCount": 8,
          "kind": "grouped",
          "importedSequence": 5,
          "radiusMeters": 30
        },
        {
          "id": "stop_pt_-22.98472,-43.19630",
          "anchor": {
            "position": {
              "lat": -22.984706168928646,
              "lng": -43.196303118590386
            }
          },
          "deliveryIds": [
            "del_addr:visconde de piraja|29a",
            "del_addr:visconde de piraja|25",
            "del_addr:visconde de piraja|29",
            "del_addr:visconde de piraja|44",
            "del_addr:jangadeiros|42",
            "del_addr:jangadeiros|28"
          ],
          "packageCount": 9,
          "kind": "grouped",
          "importedSequence": 6,
          "radiusMeters": 30
        },
        {
          "id": "stop_pt_-22.98472,-43.19550",
          "anchor": {
            "position": {
              "lat": -22.984751383449748,
              "lng": -43.19549791785198
            }
          },
          "deliveryIds": [
            "del_addr:visconde de piraja|8",
            "del_addr:visconde de piraja|03",
            "del_addr:visconde de piraja|22",
            "del_addr:visconde de piraja|11"
          ],
          "packageCount": 5,
          "kind": "grouped",
          "importedSequence": 7,
          "radiusMeters": 50
        },
        {
          "id": "stop_pt_-22.98664,-43.19965",
          "anchor": {
            "position": {
              "lat": -22.98673304836926,
              "lng": -43.19965578720236
            }
          },
          "deliveryIds": [
            "del_addr:vieira souto|192",
            "del_addr:vieira souto|208",
            "del_addr:vieira souto|220"
          ],
          "packageCount": 3,
          "kind": "grouped",
          "importedSequence": 8,
          "radiusMeters": 80
        },
        {
          "id": "stop_pt_-22.98640,-43.20125",
          "anchor": {
            "position": {
              "lat": -22.98665273713253,
              "lng": -43.20126282785837
            }
          },
          "deliveryIds": [
            "del_addr:vieira souto|250"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 9,
          "radiusMeters": 30
        },
        {
          "id": "stop_pt_-22.98640,-43.20392",
          "anchor": {
            "position": {
              "lat": -22.986509470783115,
              "lng": -43.203929363877556
            }
          },
          "deliveryIds": [
            "del_addr:vieira souto|344"
          ],
          "packageCount": 1,
          "kind": "singleton",
          "importedSequence": 10,
          "radiusMeters": 30
        },
        {
          "id": "stop_pt_-22.98630,-43.20561",
          "anchor": {
            "position": {
              "lat": -22.986420424669642,
              "lng": -43.20561604072557
            }
          },
          "deliveryIds": [
            "del_addr:vieira souto|402",
            "del_addr:vieira souto|412",
            "del_addr:joana angelica|15",
            "del_addr:joana angelica|14"
          ],
          "packageCount": 4,
          "kind": "grouped",
          "importedSequence": 11,
          "radiusMeters": 80
        },
        {
          "id": "stop_pt_-22.98291,-43.20490",
          "anchor": {
            "position": {
              "lat": -22.982909588626267,
              "lng": -43.204876060107104
            }
          },
          "deliveryIds": [
            "del_addr:joana angelica|155",
            "del_addr:joana angelica|159"
          ],
          "packageCount": 2,
          "kind": "grouped",
          "importedSequence": 12,
          "radiusMeters": 30
        },
        {
          "id": "stop_pt_-22.98298,-43.20065",
          "anchor": {
            "position": {
              "lat": -22.982977434765118,
              "lng": -43.20063893525706
            }
          },
          "deliveryIds": [
            "del_addr:farme de amoedo|108",
            "del_addr:farme de amoedo|95"
          ],
          "packageCount": 2,
          "kind": "grouped",
          "importedSequence": 13,
          "radiusMeters": 70
        }
      ]
    }

### Delta vs referência

- Google OR-Tools (Individual): -7.9%.
- Âncoras na Rota do Operador: -11.0%.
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
- **Provedor**: Malha Viária OSM (Malha carregada de arquivo (1719 nós viários; 152 semáforos))
- **Fingerprint SHA-256 do Grafo**: `d91feefb0e9b7dedad4d65613ca0a073d2a85561b3ba7b9eb9b6bbbf71628d9f:time`
- **Política de Roteamento**: Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x).

#### Tabela de Custos do A* por Tempo (estimativas)

- Custos alterados: 2 (oncomingTurnSeconds, signalSeconds)
- Identificador dos custos: `33336cea2dee` (vai no perfil de cada trecho; custos diferentes não dividem matriz)
- A velocidade média do carro da bancada não entra: cada tipo de via tem a sua. As proteções só pesam na escolha do caminho, fora do tempo.

| Grupo | Item | Valor da rodada | Padrão |
|---|---|---|---|
| Velocidade por tipo de via | Autoestrada (`motorway`) | 60 km/h | 60 km/h |
| Velocidade por tipo de via | Acesso de autoestrada (`motorway_link`) | 40 km/h | 40 km/h |
| Velocidade por tipo de via | Via expressa (`trunk`) | 50 km/h | 50 km/h |
| Velocidade por tipo de via | Acesso de via expressa (`trunk_link`) | 35 km/h | 35 km/h |
| Velocidade por tipo de via | Principal (`primary`) | 40 km/h | 40 km/h |
| Velocidade por tipo de via | Acesso de via principal (`primary_link`) | 30 km/h | 30 km/h |
| Velocidade por tipo de via | Secundária (`secondary`) | 35 km/h | 35 km/h |
| Velocidade por tipo de via | Acesso de via secundária (`secondary_link`) | 30 km/h | 30 km/h |
| Velocidade por tipo de via | Terciária (`tertiary`) | 30 km/h | 30 km/h |
| Velocidade por tipo de via | Acesso de via terciária (`tertiary_link`) | 25 km/h | 25 km/h |
| Velocidade por tipo de via | Sem classificação (`unclassified`) | 25 km/h | 25 km/h |
| Velocidade por tipo de via | Residencial (`residential`) | 25 km/h | 25 km/h |
| Velocidade por tipo de via | Serviço (acesso, estacionamento) (`service`) | 15 km/h | 15 km/h |
| Velocidade por tipo de via | Rua compartilhada (`living_street`) | 10 km/h | 10 km/h |
| Velocidade por tipo de via | Outras vias (tipo sem velocidade própria) | 25 km/h | 25 km/h |
| Conversões | Conversão: espera máxima | 7.5 s | 7.5 s |
| Conversões | Conversão cruzando o fluxo: acréscimo | **4.5 s** · alterado | 2 s |
| Retorno | Retorno: tempo | 20 s | 20 s |
| Semáforos | Espera por semáforo | **30 s** · alterado | 15 s |
| Semáforos | Semáforos que contam como um (distância) | 30 m | 30 m |
| Avançado | Viés da curva (direita × esquerda) | 1.075 | 1.075 |
| Avançado | Ângulo máximo de seguir reto | 30° | 30° |
| Avançado | Ângulo mínimo de retorno | 160° | 160° |
| Avançado | Distância para esquecer o último semáforo | 60 m | 60 m |
| Avançado | Proteção: ângulo da curva fechada | 110° | 110° |
| Avançado | Proteção: peso da curva fechada | 1500 m | 1500 m |
| Avançado | Proteção: peso da via fechada para carro | 1500 m | 1500 m |

### 2.3 Extremos de Circuito e Ponto de Partida
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.982329, -43.206934`)
- **Modo do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)

### 2.4 Configurações de Agrupamento de Paradas
- **Modo de Agrupamento**: **Desativado (Singletons / Paradas Individuais)**
  - _Comportamento_: Cada entrega física é atendida diretamente pelo veículo sem formação de paradas agrupadas a pé.
  - _Exceção_: as receitas abaixo formam as próprias paradas, com a caminhada a pé, pelos parâmetros delas; os limites do card desligado não se aplicam a elas.
    - **Âncoras na Rota do Operador**: `maxWalkFromStopMeters`: 60 · `sampleStepMeters`: 5 · `junctionClearanceMeters`: 8 · `maxCrossStreetJunctions`: 1 · `maxWalkOptionsPerDelivery`: 3 · `maxMoveEvaluations`: 200000 · `perturbationRounds`: 60

### 2.5 Premissas Operacionais da Vida Real (Calibração do Tempo)
- **Velocidade Média do Veículo**: não usada pelo A* por tempo (25.0 km/h configurada; o motor usa a velocidade de cada tipo de via, seção 2.2)
- **Velocidade de Caminhada Pedestre**: **3.6 km/h** (1.00 m/s)
- **Tempo Base de Atendimento (1ª Entrega)**: **120 s**
- **Tempo Adicional por Pacote**: **30 s** por pacote extra no mesmo local
- **Overhead de Parada / Manobra**: **60 s** por parada

## 3. Resultados Comparativos das Receitas

### Resultados Comparativos da Rodada

- **Fórmula de Avaliação**: Tempo Balanceado com Ponderação de Caminhada (ID: `preset-balanced-time`, Unidade: `seconds`)
  - _Descrição_: Foco no tempo operacional dando peso adicional (1.5x) ao esforço de caminhada a pé do entregador.

Melhor desta rodada, sob este protocolo; sem promoção automática. Referências apenas visuais.
Ranking operacional: menor tempo total completo. Score experimental: fórmula comum de avaliação.
- Coorte 1: individual Google OR-Tools (Individual); agrupada Âncoras na Rota do Operador.
#### Dossiê de Reconciliação Multimodal (Trade-off Individual vs Agrupada)

- **Melhor Receita Individual**: **Google OR-Tools (Individual)** (Score: `17158.20 seconds`, Dist. Veicular: 7.86 km)
- **Melhor Receita Agrupada**: **Âncoras na Rota do Operador** (Score: `16575.04 seconds`, Paradas: 35, Dist. Veicular: 7.55 km, Dist. a Pé (rede + trecho final): 2.12 km)
- **Deslocamento Veicular**: Economia de **313 m** (-4.0%)
- **Caminhada Pedestre Adicional**: **+565 m** (+9min 25s)
- **Redução de Paradas Veiculares**: **-22 paradas** (-39%)
- **Veredito operacional**: O agrupamento multimodal venceu com tempo total 5.3% menor sob o protocolo executado.

**Iguais nas receitas exibidas** (fora da tabela):
- Entrega 75 × 2 min + 10 extras × 30 s: 2h 35min em todas (3)

| Métrica | Ref · Minha rota | 1º Rota do operador | 1º OR-Tools |
|---|---|---|---|
| Modalidade | 👤 Referência | 🚶📦 Agrupada | 🚗 Individual |
| **Score e variação** | | | |
| Score (seconds) | `18624.82 seconds` | **`16575.04 seconds`** | `17158.20 seconds` |
| Δ vs base | base | **-11.0%** | -7.9% |
| **Distância** | | | |
| Total (veículo + a pé) | 10.37 km | 9.67 km | **9.42 km** |
| Veículo (malha viária) | 5.54 km | **7.55 km** | 7.86 km |
| A pé (rede + trecho final) | 4.83 km | 2.12 km | **1.56 km** |
| **Tempo** | | | |
| Total da rota | 4h 30min | **4h 19min** | 4h 33min |
| Veículo | 21min 35s | **33min 14s** | 35min 4s |
| · semáforos | 23 (690 s) | 31 (930 s) | 34 (1020 s) |
| · conversões à direita | 4 (11 s) | 13 (29 s) | 6 (17 s) |
| · conversões à esquerda | 4 (25 s) | 11 (109 s) | 17 (155 s) |
| · retornos | 0 (0 s) | 2 (55 s) | 0 (0 s) |
| A pé | 1h 21min | 35min 21s | **25min 56s** |
| Parada (cobrada pelo laboratório; o app não cobra) | 13 min · 13 paradas × 60 s | **35 min · 35 paradas × 60 s** | 57 min · 57 paradas × 60 s |
| **Execução** | | | |
| Operações · CPU | 0 ops · 304 ms | 200.000 ops · 54716 ms | **100.780 ops · 10103 ms** |

Em negrito: melhor valor da linha entre as receitas (a referência não concorre).
Nomes: Ref · Minha rota = Referência humana · Minha rota (v1); 1º Rota do operador = Âncoras na Rota do Operador (v1); 1º OR-Tools = Google OR-Tools (Individual) (v1).

#### Objetivos locais OR-Tools por tentativa

- **Google OR-Tools (Individual) (v1)** · status `completed`: **Objetivo local OR-Tools (snapshot da receita)**: **Tempo** — `vehicleTravelSeconds` (segundos; `costMetric=duration`).

#### Decomposição das Variáveis de Cálculo da Fórmula por Receita

- **Referência humana · Minha rota (v1)** (Score da Avaliação Comum: `18624.82 seconds`):
  - **Fórmula de Busca da Receita**: _Herdou a fórmula de objetivo global da bancada_
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **5.54 km** (5535.7 m)
    - Tempo de Trânsito do Veículo: **21min 35s** (1295.3 s)
    - Distância de Caminhada (rede + trecho final): **4.83 km** (pela rede 3.28 km + trecho final 1.56 km; tempo a pé: 1h 21min)
    - Tempo de Atendimento (entrega): **2h 35min** (75 × 2 min + 10 extras × 30 s)
    - Overhead de Paradas: **13 min** (13 paradas × 60 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 563 s
    - Semáforos: 23 (690 s)
    - Conversões à direita: 4 (11 s)
    - Conversões à esquerda: 4 (25 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 49 (6 s)
    - Proteções pagas: 0 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **1295.324115435817**, peso = **1**, contribuição = **1295.32**
    - `walkingSeconds`: valor bruto = **4833**, peso = **1.5**, contribuição = **7249.50**
    - `serviceSeconds`: valor bruto = **9300**, peso = **1**, contribuição = **9300.00**
    - `stopOverheadSeconds`: valor bruto = **780**, peso = **1**, contribuição = **780.00**
- **Âncoras na Rota do Operador (v1)** (Score da Avaliação Comum: `16575.04 seconds`):
  - **Fórmula de Busca Própria da Variante** (Objetivo Local: `seconds`):
    - _Variáveis Ativas na Busca_: `vehicleTravelSeconds` (peso: 1), `walkingSeconds` (peso: 1), `serviceSeconds` (peso: 1), `stopOverheadSeconds` (peso: 1), `waitSeconds` (peso: 1)
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **7.55 km** (7551.3 m)
    - Tempo de Trânsito do Veículo: **33min 14s** (1993.5 s)
    - Distância de Caminhada (rede + trecho final): **2.12 km** (pela rede 565 m + trecho final 1.56 km; tempo a pé: 35min 21s)
    - Tempo de Atendimento (entrega): **2h 35min** (75 × 2 min + 10 extras × 30 s)
    - Overhead de Paradas: **35 min** (35 paradas × 60 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 863 s
    - Semáforos: 31 (930 s)
    - Conversões à direita: 13 (29 s)
    - Conversões à esquerda: 11 (109 s)
    - Retornos: 2 (55 s)
    - Cruzamentos em frente: 53 (7 s)
    - Proteções pagas: 4 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **1993.5411004479172**, peso = **1**, contribuição = **1993.54**
    - `walkingSeconds`: valor bruto = **2121**, peso = **1.5**, contribuição = **3181.50**
    - `serviceSeconds`: valor bruto = **9300**, peso = **1**, contribuição = **9300.00**
    - `stopOverheadSeconds`: valor bruto = **2100**, peso = **1**, contribuição = **2100.00**
- **Google OR-Tools (Individual) (v1)** (Score da Avaliação Comum: `17158.20 seconds`):
  - **Grandezas Físicas Computadas no Percurso**:
    - Distância de Veículo (malha viária): **7.86 km** (7864.1 m)
    - Tempo de Trânsito do Veículo: **35min 4s** (2104.2 s)
    - Distância de Caminhada (rede + trecho final): **1.56 km** (pela rede 0 m + trecho final 1.56 km; tempo a pé: 25min 56s)
    - Tempo de Atendimento (entrega): **2h 35min** (75 × 2 min + 10 extras × 30 s)
    - Overhead de Paradas: **57 min** (57 paradas × 60 s; cobrado pelo laboratório, o app não cobra)
  - **Parcelas do Tempo do Veículo (A* por tempo)**:
    - Deslocamento: 906 s
    - Semáforos: 34 (1020 s)
    - Conversões à direita: 6 (17 s)
    - Conversões à esquerda: 17 (155 s)
    - Retornos: 0 (0 s)
    - Cruzamentos em frente: 52 (6 s)
    - Proteções pagas: 2 (fora do tempo)
  - **Decomposição sob a Régua Comum da Bancada (Tempo Balanceado com Ponderação de Caminhada)**:
    - `vehicleTravelSeconds`: valor bruto = **2104.2032130742095**, peso = **1**, contribuição = **2104.20**
    - `walkingSeconds`: valor bruto = **1556**, peso = **1.5**, contribuição = **2334.00**
    - `serviceSeconds`: valor bruto = **9300**, peso = **1**, contribuição = **9300.00**
    - `stopOverheadSeconds`: valor bruto = **3420**, peso = **1**, contribuição = **3420.00**


## 4. Itinerário Detalhado da Receita em Foco: Âncoras na Rota do Operador

- **Status da Rota**: `completed`
- **Score**: `16575.04 seconds`
- **Total de Trechos Viários (Legs)**: 35

### Sequência Completa de Paradas (36 paradas/pontos)

> **Modo**: Rota Aberta com Partida Independente 🚗

| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho (malha viária) | Tempo Trecho | Distância Acumulada (malha viária) | Tempo Acumulado |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 🚗 Partida | `start-external` | Ponto de Partida do Veículo | `-22.982329, -43.206934` | - | 0 m | 0 s | 0 m | 0 s |
| 2 | 🚶📦 Parada Agrupada | `Parada #1` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Redentor | `-22.982634, -43.204945` | 2 | 232 m | 43 s | 232 m | 43 s |
| 3 | 📦 Parada | `Parada #2` | Rua Farme de Amoedo, 108, 101 | `-22.982977, -43.200639` | 1 | 813 m | 3min 42s | 1.04 km | 4min 25s |
| 4 | 📦 Parada | `Parada #3` | Avenida Vieira Souto, 192, 6° andar | `-22.986617, -43.199684` | 1 | 1.82 km | 6min 24s | 2.87 km | 10min 49s |
| 5 | 📦 Parada | `Parada #4` | Avenida Vieira Souto, 208 | `-22.986600, -43.200042` | 1 | 62 m | 39 s | 2.93 km | 11min 28s |
| 6 | 📦 Parada | `Parada #5` | Avenida Vieira Souto, 220, Apart- 302 | `-22.986699, -43.200379` | 1 | 47 m | 34 s | 2.98 km | 12min 3s |
| 7 | 📦 Parada | `Parada #6` | Rua Joana Angélica, 15, apto 401 | `-22.986121, -43.205092` | 1 | 527 m | 2min 17s | 3.50 km | 14min 19s |
| 8 | 📦 Parada | `Parada #7` | Rua Joana Angélica, 14, 401 | `-22.985855, -43.205074` | 1 | 30 m | 4 s | 3.53 km | 14min 24s |
| 9 | 📦 Parada | `Parada #8` | Praça Nossa Senhora da Paz, S/n, Quiosque cosechas | `-22.983130, -43.205649` | 1 | 376 m | 2min 34s | 3.91 km | 16min 58s |
| 10 | 📦 Parada | `Parada #9` | Rua Visconde de Pirajá, 365, Loja 23B | `-22.984184, -43.206099` | 1 | 362 m | 2min 8s | 4.27 km | 19min 6s |
| 11 | 🚶📦 Parada Agrupada | `Parada #10` | 2 endereços a pé (📦 7 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984207, -43.205606` | 7 | 51 m | 5 s | 4.32 km | 19min 11s |
| 12 | 🚶📦 Parada Agrupada | `Parada #11` | 3 endereços a pé (📦 5 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984261, -43.204580` | 5 | 105 m | 41 s | 4.43 km | 19min 52s |
| 13 | 🚶📦 Parada Agrupada | `Parada #12` | 4 endereços a pé (📦 7 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984292, -43.204081` | 7 | 51 m | 5 s | 4.48 km | 19min 57s |
| 14 | 🚶📦 Parada Agrupada | `Parada #13` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984329, -43.203276` | 2 | 83 m | 8 s | 4.56 km | 20min 6s |
| 15 | 🚶📦 Parada Agrupada | `Parada #14` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984376, -43.202405` | 2 | 89 m | 39 s | 4.65 km | 20min 45s |
| 16 | 🚶📦 Parada Agrupada | `Parada #15` | 3 endereços a pé (📦 4 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984387, -43.202188` | 4 | 22 m | 2 s | 4.67 km | 20min 47s |
| 17 | 🚶📦 Parada Agrupada | `Parada #16` | 2 endereços a pé (📦 4 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984410, -43.201721` | 4 | 48 m | 5 s | 4.72 km | 20min 52s |
| 18 | 🚶📦 Parada Agrupada | `Parada #17` | 3 endereços a pé (📦 8 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984431, -43.201308` | 8 | 42 m | 4 s | 4.76 km | 20min 57s |
| 19 | 📦 Parada | `Parada #18` | Rua Visconde de Pirajá, 174 | `-22.984502, -43.199939` | 1 | 140 m | 44 s | 4.90 km | 21min 41s |
| 20 | 🚶📦 Parada Agrupada | `Parada #19` | 2 endereços a pé (📦 5 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984533, -43.199483` | 5 | 47 m | 5 s | 4.95 km | 21min 46s |
| 21 | 📦 Parada | `Parada #20` | Rua Visconde de Pirajá, 111, Restaurante Tropikus | `-22.984560, -43.199089` | 2 | 40 m | 4 s | 4.99 km | 21min 50s |
| 22 | 📦 Parada | `Parada #21` | Rua Visconde de Pirajá, 98, Lado do salão fim do corredor | `-22.984619, -43.198022` | 1 | 109 m | 41 s | 5.10 km | 22min 31s |
| 23 | 📦 Parada | `Parada #22` | Rua Visconde de Pirajá, 82, Drogaria Pacheco | `-22.984645, -43.197519` | 3 | 52 m | 5 s | 5.15 km | 22min 37s |
| 24 | 🚶📦 Parada Agrupada | `Parada #23` | 4 endereços a pé (📦 7 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984709, -43.196250` | 7 | 130 m | 44 s | 5.28 km | 23min 20s |
| 25 | 🚶📦 Parada Agrupada | `Parada #24` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984730, -43.195879` | 2 | 38 m | 4 s | 5.32 km | 23min 24s |
| 26 | 🚶📦 Parada Agrupada | `Parada #25` | 2 endereços a pé (📦 3 pacotes) · Âncora: Rua Visconde de Pirajá | `-22.984749, -43.195546` | 3 | 34 m | 4 s | 5.35 km | 23min 28s |
| 27 | 📦 Parada | `Parada #26` | Rua Jangadeiros, 42, Próximo a saída b metrô | `-22.984000, -43.196788` | 1 | 491 m | 1min 35s | 5.85 km | 25min 3s |
| 28 | 📦 Parada | `Parada #27` | Rua Jangadeiros, 28, Apt 504 | `-22.984899, -43.196904` | 1 | 101 m | 43 s | 5.95 km | 25min 46s |
| 29 | 🚶📦 Parada Agrupada | `Parada #28` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Teixeira de Melo | `-22.983939, -43.198567` | 2 | 445 m | 1min 56s | 6.39 km | 27min 42s |
| 30 | 🚶📦 Parada Agrupada | `Parada #29` | 2 endereços a pé (📦 2 pacotes) · Âncora: Rua Teixeira de Melo | `-22.983567, -43.198539` | 2 | 41 m | 6 s | 6.43 km | 27min 48s |
| 31 | 📦 Parada | `Parada #30` | Rua Farme de Amoedo, 95, Loja B - cafeteria Florir | `-22.983521, -43.200673` | 1 | 242 m | 1min 25s | 6.68 km | 29min 12s |
| 32 | 📦 Parada | `Parada #31` | Rua Farme de Amoedo, 56 | `-22.984955, -43.200765` | 1 | 160 m | 53 s | 6.83 km | 30min 6s |
| 33 | 📦 Parada | `Parada #32` | Avenida Vieira Souto, 250, Apt 1401 | `-22.986655, -43.201213` | 1 | 226 m | 1min 32s | 7.06 km | 31min 38s |
| 34 | 📦 Parada | `Parada #33` | Avenida Vieira Souto, 344, Apartamento 101 | `-22.986509, -43.203929` | 1 | 279 m | 50 s | 7.34 km | 32min 28s |
| 35 | 📦 Parada | `Parada #34` | Avenida Vieira Souto, 402 | `-22.986420, -43.205616` | 1 | 173 m | 43 s | 7.51 km | 33min 11s |
| 36 | 📦 Parada | `Parada #35` | Avenida Vieira Souto, 412 | `-22.986400, -43.205999` | 1 | 39 m | 3 s | 7.55 km | 33min 14s |

- **Distância Total Percorrida (veículo + caminhada) (malha viária)**: 9.67 km (veículo 7.55 km + caminhada 2.12 km)
- **Tempo Total em Deslocamento**: 33min 14s


### Caminhada da âncora até cada endereço (pela rede + trecho final)

A receita forma as próprias paradas e o card de agrupamento estava desligado: vale a Distância Máxima a Pé desde a Parada (receita, 60 m), medida pela rede até a frente do endereço, sem o trecho final. Abaixo, a medida a partir da âncora com o trecho final. O circuito a pé só passa pela âncora no 1º e no último endereço.

- **Parada #1** · maior: 42 m
  - Rua Joana Angélica, 155, Restaurante TOTO: **42 m** (rede 39 m + trecho final 3 m) · 42 s
  - Rua Joana Angélica, 159, Restaurante Maska: **35 m** (rede 29 m + trecho final 6 m) · 35 s
- **Parada #2** · maior: 1 m
  - Rua Farme de Amoedo, 108, 101: **1 m** (rede 0 m + trecho final 1 m) · 1 s
- **Parada #3** · maior: 26 m
  - Avenida Vieira Souto, 192, 6° andar: **26 m** (rede 16 m + trecho final 10 m) · 26 s
- **Parada #4** · maior: 37 m
  - Avenida Vieira Souto, 208: **37 m** (rede 15 m + trecho final 22 m) · 37 s
- **Parada #5** · maior: 27 m
  - Avenida Vieira Souto, 220, Apart- 302: **27 m** (rede 0 m + trecho final 27 m) · 27 s
- **Parada #6** · maior: 5 m
  - Rua Joana Angélica, 15, apto 401: **5 m** (rede 0 m + trecho final 5 m) · 5 s
- **Parada #7** · maior: 1 m
  - Rua Joana Angélica, 14, 401: **1 m** (rede 0 m + trecho final 1 m) · 1 s
- **Parada #8** · maior: 58 m
  - Praça Nossa Senhora da Paz, S/n, Quiosque cosechas: **58 m** (rede 0 m + trecho final 58 m) · 58 s
- **Parada #9** · maior: 2 m
  - Rua Visconde de Pirajá, 365, Loja 23B: **2 m** (rede 0 m + trecho final 2 m) · 2 s
- **Parada #10** · maior: 34 m
  - Rua Visconde de Pirajá 351, 1024, Clinica Oto grupo: **34 m** (rede 0 m + trecho final 34 m) · 34 s
  - Rua Visconde de Pirajá, 351, Salão Maíra sobre loja 214: **34 m** (rede 0 m + trecho final 34 m) · 34 s
- **Parada #11** · maior: 58 m
  - Rua Visconde de Pirajá, 303, Sala 507: **58 m** (rede 26 m + trecho final 32 m) · 58 s
  - Rua Visconde de Pirajá, 318, Salão Alto Astral: **37 m** (rede 28 m + trecho final 9 m) · 37 s
  - Rua Visconde de Pirajá, 330, Loja 109: **19 m** (rede 0 m + trecho final 19 m) · 19 s
- **Parada #12** · maior: 68 m
  - Rua Visconde de Pirajá, 281, Sala 216: **68 m** (rede 36 m + trecho final 32 m) · 1min 8s
  - Rua Visconde de Pirajá, 302, Ap 501: **47 m** (rede 19 m + trecho final 28 m) · 47 s
  - Rua Visconde de Pirajá, 291: **23 m** (rede 14 m + trecho final 9 m) · 23 s
  - Rua Visconde de Pirajá, 295, apto. 301: **32 m** (rede 0 m + trecho final 32 m) · 32 s
- **Parada #13** · maior: 35 m
  - Rua Visconde de Pirajá, 259, Loja BELA FERRAZ: **35 m** (rede 27 m + trecho final 8 m) · 35 s
  - Rua Visconde de Pirajá, 282, Loja f: **11 m** (rede 0 m + trecho final 11 m) · 11 s
- **Parada #14** · maior: 50 m
  - Rua Visconde de Pirajá, 243, Apartamento 802: **50 m** (rede 3 m + trecho final 47 m) · 50 s
  - Rua Visconde de Pirajá, 260, Sobreloja: **8 m** (rede 0 m + trecho final 8 m) · 8 s
- **Parada #15** · maior: 21 m
  - Rua São Francisco Xavier, 822, 807: **21 m** (rede 6 m + trecho final 15 m) · 21 s
  - Rua Visconde de Pirajá, 221, Apartamento 704: **16 m** (rede 13 m + trecho final 3 m) · 16 s
  - Rua Visconde de Pirajá, 250, 1 andar (Sauer expedição): **10 m** (rede 0 m + trecho final 10 m) · 10 s
- **Parada #16** · maior: 8 m
  - Rua Visconde de Pirajá, 207, Apto 1004: **7 m** (rede 0 m + trecho final 7 m) · 7 s
  - Rua Visconde de Pirajá, 228, 403: **8 m** (rede 2 m + trecho final 6 m) · 8 s
- **Parada #17** · maior: 34 m
  - Rua Visconde de Pirajá, 210, Lj /B Mega Matte: **8 m** (rede 6 m + trecho final 2 m) · 8 s
  - Rua Visconde de Pirajá, 187, Loja A  sorvete  italia: **34 m** (rede 34 m + trecho final 0 m) · 34 s
  - Rua Visconde de Pirajá, 220: **14 m** (rede 0 m + trecho final 14 m) · 14 s
- **Parada #18** · maior: 5 m
  - Rua Visconde de Pirajá, 174: **5 m** (rede 0 m + trecho final 5 m) · 5 s
- **Parada #19** · maior: 16 m
  - Rua Visconde de Pirajá, 146, Portaria: **11 m** (rede 0 m + trecho final 11 m) · 11 s
  - Rua Visconde de Pirajá, 152, Sala 702: **16 m** (rede 4 m + trecho final 12 m) · 16 s
- **Parada #20** · maior: 15 m
  - Rua Visconde de Pirajá, 111, Restaurante Tropikus: **15 m** (rede 0 m + trecho final 15 m) · 15 s
- **Parada #21** · maior: 35 m
  - Rua Visconde de Pirajá, 98, Lado do salão fim do corredor: **35 m** (rede 0 m + trecho final 35 m) · 35 s
- **Parada #22** · maior: 38 m
  - Rua Visconde de Pirajá, 82, Drogaria Pacheco: **38 m** (rede 0 m + trecho final 38 m) · 38 s
- **Parada #23** · maior: 15 m
  - Rua Visconde de Pirajá, 25, Supermercado ultra sul: **15 m** (rede 9 m + trecho final 6 m) · 15 s
  - Rua Visconde de Pirajá, 44, Portaria Vitor Freitas: **6 m** (rede 0 m + trecho final 6 m) · 6 s
  - Rua Visconde de Pirajá, 29, Portaria: **2 m** (rede 1 m + trecho final 1 m) · 2 s
  - Rua Visconde de Pirajá, 29 a: **7 m** (rede 5 m + trecho final 2 m) · 7 s
- **Parada #24** · maior: 10 m
  - Rua Visconde de Pirajá, 11: **6 m** (rede 0 m + trecho final 6 m) · 6 s
  - Rua Visconde de Pirajá, 22, Comércio Hortifruti: **10 m** (rede 0 m + trecho final 10 m) · 10 s
- **Parada #25** · maior: 16 m
  - Rua Visconde de Pirajá, 03, Copanema mix loja A: **8 m** (rede 0 m + trecho final 8 m) · 8 s
  - Rua Visconde de Pirajá, 8, loja DIBA. procurar fernanda g: **16 m** (rede 11 m + trecho final 5 m) · 16 s
- **Parada #26** · maior: 1 m
  - Rua Jangadeiros, 42, Próximo a saída b metrô: **1 m** (rede 0 m + trecho final 1 m) · 1 s
- **Parada #27** · maior: 6 m
  - Rua Jangadeiros, 28, Apt 504: **6 m** (rede 0 m + trecho final 6 m) · 6 s
- **Parada #28** · maior: 25 m
  - Rua Teixeira de Melo, 50, 704: **25 m** (rede 17 m + trecho final 8 m) · 25 s
  - Rua Teixeira de Melo, 81, Apto 304: **2 m** (rede 0 m + trecho final 2 m) · 2 s
- **Parada #29** · maior: 21 m
  - Rua Teixeira de Melo, 105, Bar e restaurante: **21 m** (rede 14 m + trecho final 7 m) · 21 s
  - Rua Teixeira de Melo, 91, Bar do Cantagalo: **11 m** (rede 5 m + trecho final 6 m) · 11 s
- **Parada #30** · maior: 15 m
  - Rua Farme de Amoedo, 95, Loja B - cafeteria Florir: **15 m** (rede 0 m + trecho final 15 m) · 15 s
- **Parada #31** · maior: 0 m
  - Rua Farme de Amoedo, 56: **0 m** (rede 0 m + trecho final 0 m) · 0 s
- **Parada #32** · maior: 33 m
  - Avenida Vieira Souto, 250, Apt 1401: **33 m** (rede 5 m + trecho final 28 m) · 33 s
- **Parada #33** · maior: 13 m
  - Avenida Vieira Souto, 344, Apartamento 101: **13 m** (rede 0 m + trecho final 13 m) · 13 s
- **Parada #34** · maior: 14 m
  - Avenida Vieira Souto, 402: **14 m** (rede 0 m + trecho final 14 m) · 14 s
- **Parada #35** · maior: 23 m
  - Avenida Vieira Souto, 412: **23 m** (rede 0 m + trecho final 23 m) · 23 s

## 5. Explicabilidade Algorítmica Passo a Passo

### Explicabilidade Algorítmica Passo a Passo (Âncoras na Rota do Operador)

Total de decisões sequenciais registradas: **35 passos**.

#### Passo #1: De `start-external` ➔ Para `Parada #1`
- **Justificativa Algorítmica**: Passo #1: Deslocamento inicial de Ponto de Partida do Veículo 🚗 ➔ Parada #1 (232 m).
- **Progresso Acumulado**: 232 m · 43 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #1 · Rua Joana Angélica, 155, Restaurante TOTO` | 232 m | 218 m | 1.06x | 43 s | 232.1 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #2: De `Parada #1` ➔ Para `Parada #2`
- **Justificativa Algorítmica**: Trecho #2: De Parada #1 ➔ Para Parada #2 (813 m).
- **Progresso Acumulado**: 1.04 km · 4min 25s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #2 · Rua Farme de Amoedo, 108, 101` | 813 m | 435 m | 1.87x | 3min 42s | 812.6 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #3: De `Parada #2` ➔ Para `Parada #3`
- **Justificativa Algorítmica**: Trecho #3: De Parada #2 ➔ Para Parada #3 (1.82 km).
- **Progresso Acumulado**: 2.87 km · 10min 49s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #3 · Avenida Vieira Souto, 192, 6° andar` | 1.82 km | 420 m | 4.34x | 6min 24s | 1823.8 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #4: De `Parada #3` ➔ Para `Parada #4`
- **Justificativa Algorítmica**: Trecho #4: De Parada #3 ➔ Para Parada #4 (62 m).
- **Progresso Acumulado**: 2.93 km · 11min 28s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #4 · Avenida Vieira Souto, 208` | 62 m | 43 m | 1.45x | 39 s | 62.3 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #5: De `Parada #4` ➔ Para `Parada #5`
- **Justificativa Algorítmica**: Trecho #5: De Parada #4 ➔ Para Parada #5 (47 m).
- **Progresso Acumulado**: 2.98 km · 12min 3s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #5 · Avenida Vieira Souto, 220, Apart- 302` | 47 m | 32 m | 1.47x | 34 s | 46.9 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #6: De `Parada #5` ➔ Para `Parada #6`
- **Justificativa Algorítmica**: Trecho #6: De Parada #5 ➔ Para Parada #6 (527 m).
- **Progresso Acumulado**: 3.50 km · 14min 19s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #6 · Rua Joana Angélica, 15, apto 401` | 527 m | 491 m | 1.07x | 2min 17s | 526.8 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #7: De `Parada #6` ➔ Para `Parada #7`
- **Justificativa Algorítmica**: Trecho #7: De Parada #6 ➔ Para Parada #7 (30 m).
- **Progresso Acumulado**: 3.53 km · 14min 24s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #7 · Rua Joana Angélica, 14, 401` | 30 m | 30 m | 0.99x | 4 s | 29.7 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #8: De `Parada #7` ➔ Para `Parada #8`
- **Justificativa Algorítmica**: Trecho #8: De Parada #7 ➔ Para Parada #8 (376 m).
- **Progresso Acumulado**: 3.91 km · 16min 58s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #8 · Praça Nossa Senhora da Paz, S/n, Quiosque cosechas` | 376 m | 253 m | 1.49x | 2min 34s | 376.4 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #9: De `Parada #8` ➔ Para `Parada #9`
- **Justificativa Algorítmica**: Trecho #9: De Parada #8 ➔ Para Parada #9 (362 m).
- **Progresso Acumulado**: 4.27 km · 19min 6s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #9 · Rua Visconde de Pirajá, 365, Loja 23B` | 362 m | 75 m | 4.82x | 2min 8s | 361.7 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #10: De `Parada #9` ➔ Para `Parada #10`
- **Justificativa Algorítmica**: Trecho #10: De Parada #9 ➔ Para Parada #10 (51 m).
- **Progresso Acumulado**: 4.32 km · 19min 11s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #10 · Rua Visconde de Pirajá 351, 1024, Clinica Oto grupo` | 51 m | 60 m | 0.84x | 5 s | 50.5 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #11: De `Parada #10` ➔ Para `Parada #11`
- **Justificativa Algorítmica**: Trecho #11: De Parada #10 ➔ Para Parada #11 (105 m).
- **Progresso Acumulado**: 4.43 km · 19min 52s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #11 · Rua Visconde de Pirajá, 303, Sala 507` | 105 m | 131 m | 0.80x | 41 s | 105.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #12: De `Parada #11` ➔ Para `Parada #12`
- **Justificativa Algorítmica**: Trecho #12: De Parada #11 ➔ Para Parada #12 (51 m).
- **Progresso Acumulado**: 4.48 km · 19min 57s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #12 · Rua Visconde de Pirajá, 281, Sala 216` | 51 m | 62 m | 0.83x | 5 s | 51.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #13: De `Parada #12` ➔ Para `Parada #13`
- **Justificativa Algorítmica**: Trecho #13: De Parada #12 ➔ Para Parada #13 (83 m).
- **Progresso Acumulado**: 4.56 km · 20min 6s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #13 · Rua Visconde de Pirajá, 259, Loja BELA FERRAZ` | 83 m | 77 m | 1.07x | 8 s | 82.5 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #14: De `Parada #13` ➔ Para `Parada #14`
- **Justificativa Algorítmica**: Trecho #14: De Parada #13 ➔ Para Parada #14 (89 m).
- **Progresso Acumulado**: 4.65 km · 20min 45s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #14 · Rua Visconde de Pirajá, 243, Apartamento 802` | 89 m | 76 m | 1.18x | 39 s | 89.3 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #15: De `Parada #14` ➔ Para `Parada #15`
- **Justificativa Algorítmica**: Trecho #15: De Parada #14 ➔ Para Parada #15 (22 m).
- **Progresso Acumulado**: 4.67 km · 20min 47s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #15 · Rua São Francisco Xavier, 822, 807` | 22 m | 67 m | 0.33x | 2 s | 22.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #16: De `Parada #15` ➔ Para `Parada #16`
- **Justificativa Algorítmica**: Trecho #16: De Parada #15 ➔ Para Parada #16 (48 m).
- **Progresso Acumulado**: 4.72 km · 20min 52s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #16 · Rua Visconde de Pirajá, 207, Apto 1004` | 48 m | 47 m | 1.02x | 5 s | 47.8 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #17: De `Parada #16` ➔ Para `Parada #17`
- **Justificativa Algorítmica**: Trecho #17: De Parada #16 ➔ Para Parada #17 (42 m).
- **Progresso Acumulado**: 4.76 km · 20min 57s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #17 · Rua Visconde de Pirajá, 210, Lj /B Mega Matte` | 42 m | 50 m | 0.85x | 4 s | 42.4 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #18: De `Parada #17` ➔ Para `Parada #18`
- **Justificativa Algorítmica**: Trecho #18: De Parada #17 ➔ Para Parada #18 (140 m).
- **Progresso Acumulado**: 4.90 km · 21min 41s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #18 · Rua Visconde de Pirajá, 174` | 140 m | 134 m | 1.05x | 44 s | 140.4 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #19: De `Parada #18` ➔ Para `Parada #19`
- **Justificativa Algorítmica**: Trecho #19: De Parada #18 ➔ Para Parada #19 (47 m).
- **Progresso Acumulado**: 4.95 km · 21min 46s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #19 · Rua Visconde de Pirajá, 146, Portaria` | 47 m | 47 m | 1.00x | 5 s | 46.8 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #20: De `Parada #19` ➔ Para `Parada #20`
- **Justificativa Algorítmica**: Trecho #20: De Parada #19 ➔ Para Parada #20 (40 m).
- **Progresso Acumulado**: 4.99 km · 21min 50s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #20 · Rua Visconde de Pirajá, 111, Restaurante Tropikus` | 40 m | 49 m | 0.83x | 4 s | 40.4 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #21: De `Parada #20` ➔ Para `Parada #21`
- **Justificativa Algorítmica**: Trecho #21: De Parada #20 ➔ Para Parada #21 (109 m).
- **Progresso Acumulado**: 5.10 km · 22min 31s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #21 · Rua Visconde de Pirajá, 98, Lado do salão fim do corredor` | 109 m | 121 m | 0.90x | 41 s | 109.5 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #22: De `Parada #21` ➔ Para `Parada #22`
- **Justificativa Algorítmica**: Trecho #22: De Parada #21 ➔ Para Parada #22 (52 m).
- **Progresso Acumulado**: 5.15 km · 22min 37s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #22 · Rua Visconde de Pirajá, 82, Drogaria Pacheco` | 52 m | 52 m | 0.99x | 5 s | 51.5 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #23: De `Parada #22` ➔ Para `Parada #23`
- **Justificativa Algorítmica**: Trecho #23: De Parada #22 ➔ Para Parada #23 (130 m).
- **Progresso Acumulado**: 5.28 km · 23min 20s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #23 · Rua Visconde de Pirajá, 25, Supermercado ultra sul` | 130 m | 146 m | 0.89x | 44 s | 130.1 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #24: De `Parada #23` ➔ Para `Parada #24`
- **Justificativa Algorítmica**: Trecho #24: De Parada #23 ➔ Para Parada #24 (38 m).
- **Progresso Acumulado**: 5.32 km · 23min 24s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #24 · Rua Visconde de Pirajá, 11` | 38 m | 31 m | 1.23x | 4 s | 38.1 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #25: De `Parada #24` ➔ Para `Parada #25`
- **Justificativa Algorítmica**: Trecho #25: De Parada #24 ➔ Para Parada #25 (34 m).
- **Progresso Acumulado**: 5.35 km · 23min 28s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #25 · Rua Visconde de Pirajá, 03, Copanema mix loja A` | 34 m | 34 m | 1.00x | 4 s | 34.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #26: De `Parada #25` ➔ Para `Parada #26`
- **Justificativa Algorítmica**: Trecho #26: De Parada #25 ➔ Para Parada #26 (491 m).
- **Progresso Acumulado**: 5.85 km · 25min 3s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #26 · Rua Jangadeiros, 42, Próximo a saída b metrô` | 491 m | 149 m | 3.30x | 1min 35s | 491.4 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #27: De `Parada #26` ➔ Para `Parada #27`
- **Justificativa Algorítmica**: Trecho #27: De Parada #26 ➔ Para Parada #27 (101 m).
- **Progresso Acumulado**: 5.95 km · 25min 46s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #27 · Rua Jangadeiros, 28, Apt 504` | 101 m | 101 m | 1.00x | 43 s | 100.8 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #28: De `Parada #27` ➔ Para `Parada #28`
- **Justificativa Algorítmica**: Trecho #28: De Parada #27 ➔ Para Parada #28 (445 m).
- **Progresso Acumulado**: 6.39 km · 27min 42s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #28 · Rua Teixeira de Melo, 50, 704` | 445 m | 192 m | 2.32x | 1min 56s | 444.7 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #29: De `Parada #28` ➔ Para `Parada #29`
- **Justificativa Algorítmica**: Trecho #29: De Parada #28 ➔ Para Parada #29 (41 m).
- **Progresso Acumulado**: 6.43 km · 27min 48s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #29 · Rua Teixeira de Melo, 105, Bar e restaurante` | 41 m | 47 m | 0.88x | 6 s | 41.5 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #30: De `Parada #29` ➔ Para `Parada #30`
- **Justificativa Algorítmica**: Trecho #30: De Parada #29 ➔ Para Parada #30 (242 m).
- **Progresso Acumulado**: 6.68 km · 29min 12s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #30 · Rua Farme de Amoedo, 95, Loja B - cafeteria Florir` | 242 m | 226 m | 1.07x | 1min 25s | 242.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #31: De `Parada #30` ➔ Para `Parada #31`
- **Justificativa Algorítmica**: Trecho #31: De Parada #30 ➔ Para Parada #31 (160 m).
- **Progresso Acumulado**: 6.83 km · 30min 6s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #31 · Rua Farme de Amoedo, 56` | 160 m | 160 m | 1.00x | 53 s | 159.7 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #32: De `Parada #31` ➔ Para `Parada #32`
- **Justificativa Algorítmica**: Trecho #32: De Parada #31 ➔ Para Parada #32 (226 m).
- **Progresso Acumulado**: 7.06 km · 31min 38s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #32 · Avenida Vieira Souto, 250, Apt 1401` | 226 m | 168 m | 1.34x | 1min 32s | 225.7 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #33: De `Parada #32` ➔ Para `Parada #33`
- **Justificativa Algorítmica**: Trecho #33: De Parada #32 ➔ Para Parada #33 (279 m).
- **Progresso Acumulado**: 7.34 km · 32min 28s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #33 · Avenida Vieira Souto, 344, Apartamento 101` | 279 m | 274 m | 1.02x | 50 s | 278.6 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #34: De `Parada #33` ➔ Para `Parada #34`
- **Justificativa Algorítmica**: Trecho #34: De Parada #33 ➔ Para Parada #34 (173 m).
- **Progresso Acumulado**: 7.51 km · 33min 11s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #34 · Avenida Vieira Souto, 402` | 173 m | 173 m | 1.00x | 43 s | 172.9 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |

#### Passo #35: De `Parada #34` ➔ Para `Parada #35`
- **Justificativa Algorítmica**: Trecho #35: De Parada #34 ➔ Para Parada #35 (39 m).
- **Progresso Acumulado**: 7.55 km · 33min 14s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Parada #35 · Avenida Vieira Souto, 412` | 39 m | 40 m | 0.98x | 3 s | 39.2 | - | ⭐ **ESCOLHIDO** | Sequência percorrida na rodada da receita |


## 6. Relação de Trechos Viários e Vias Percorridas

| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas | Semáforos | Conversões |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Ponto de Partida 🚗` | `Parada #1 · Rua Joana Angélica, 155, Restaurante TOTO` | 232 m | 43 s | 8 | Conectado | Rua Maria Quitéria ➔ Rua Redentor | 0 (0 s) | ↱0 (0 s) · ↰1 (10 s) · ↺0 (0 s) |
| 2 | `Parada #1 · Rua Joana Angélica, 155, Restaurante TOTO` | `Parada #2 · Rua Farme de Amoedo, 108, 101` | 813 m | 3min 42s | 20 | Conectado | Rua Redentor ➔ Rua Joana Angélica ➔ Rua Alberto de Campos ➔ Rua Farme de Amoedo | 3 (90 s) | ↱2 (4 s) · ↰1 (10 s) · ↺0 (0 s) |
| 3 | `Parada #2 · Rua Farme de Amoedo, 108, 101` | `Parada #3 · Avenida Vieira Souto, 192, 6° andar` | 1.82 km | 6min 24s | 58 | Conectado | Rua Farme de Amoedo ➔ Rua Visconde de Pirajá ➔ Rua Gomes Carneiro ➔ Rua Bulhões de Carvalho ➔ Avenida Rainha Elizabeth ➔ Avenida Vieira Souto ➔ service | 6 (180 s) | ↱3 (9 s) · ↰1 (10 s) · ↺0 (0 s) |
| 4 | `Parada #3 · Avenida Vieira Souto, 192, 6° andar` | `Parada #4 · Avenida Vieira Souto, 208` | 62 m | 39 s | 6 | Conectado | service ➔ Avenida Vieira Souto ➔ residential | 0 (0 s) | ↱2 (4 s) · ↰0 (0 s) · ↺1 (27 s) |
| 5 | `Parada #4 · Avenida Vieira Souto, 208` | `Parada #5 · Avenida Vieira Souto, 220, Apart- 302` | 47 m | 34 s | 7 | Conectado | residential ➔ Avenida Vieira Souto | 0 (0 s) | ↱1 (2 s) · ↰0 (0 s) · ↺1 (27 s) |
| 6 | `Parada #5 · Avenida Vieira Souto, 220, Apart- 302` | `Parada #6 · Rua Joana Angélica, 15, apto 401` | 527 m | 2min 17s | 22 | Conectado | Avenida Vieira Souto ➔ Rua Joana Angélica | 3 (90 s) | ↱1 (6 s) · ↰0 (0 s) · ↺0 (0 s) |
| 7 | `Parada #6 · Rua Joana Angélica, 15, apto 401` | `Parada #7 · Rua Joana Angélica, 14, 401` | 30 m | 4 s | 4 | Conectado | Rua Joana Angélica | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 8 | `Parada #7 · Rua Joana Angélica, 14, 401` | `Parada #8 · Praça Nossa Senhora da Paz, S/n, Quiosque cosechas` | 376 m | 2min 34s | 13 | Conectado | Rua Joana Angélica ➔ Rua Barão da Torre | 3 (90 s) | ↱0 (0 s) · ↰1 (10 s) · ↺0 (0 s) |
| 9 | `Parada #8 · Praça Nossa Senhora da Paz, S/n, Quiosque cosechas` | `Parada #9 · Rua Visconde de Pirajá, 365, Loja 23B` | 362 m | 2min 8s | 11 | Conectado | Rua Barão da Torre ➔ Rua Maria Quitéria ➔ Rua Visconde de Pirajá | 2 (60 s) | ↱0 (0 s) · ↰2 (20 s) · ↺0 (0 s) |
| 10 | `Parada #9 · Rua Visconde de Pirajá, 365, Loja 23B` | `Parada #10 · Rua Visconde de Pirajá 351, 1024, Clinica Oto grupo` | 51 m | 5 s | 5 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 11 | `Parada #10 · Rua Visconde de Pirajá 351, 1024, Clinica Oto grupo` | `Parada #11 · Rua Visconde de Pirajá, 303, Sala 507` | 105 m | 41 s | 7 | Conectado | Rua Visconde de Pirajá | 1 (30 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 12 | `Parada #11 · Rua Visconde de Pirajá, 303, Sala 507` | `Parada #12 · Rua Visconde de Pirajá, 281, Sala 216` | 51 m | 5 s | 4 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 13 | `Parada #12 · Rua Visconde de Pirajá, 281, Sala 216` | `Parada #13 · Rua Visconde de Pirajá, 259, Loja BELA FERRAZ` | 83 m | 8 s | 5 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 14 | `Parada #13 · Rua Visconde de Pirajá, 259, Loja BELA FERRAZ` | `Parada #14 · Rua Visconde de Pirajá, 243, Apartamento 802` | 89 m | 39 s | 8 | Conectado | Rua Visconde de Pirajá | 1 (30 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 15 | `Parada #14 · Rua Visconde de Pirajá, 243, Apartamento 802` | `Parada #15 · Rua São Francisco Xavier, 822, 807` | 22 m | 2 s | 4 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 16 | `Parada #15 · Rua São Francisco Xavier, 822, 807` | `Parada #16 · Rua Visconde de Pirajá, 207, Apto 1004` | 48 m | 5 s | 4 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 17 | `Parada #16 · Rua Visconde de Pirajá, 207, Apto 1004` | `Parada #17 · Rua Visconde de Pirajá, 210, Lj /B Mega Matte` | 42 m | 4 s | 4 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 18 | `Parada #17 · Rua Visconde de Pirajá, 210, Lj /B Mega Matte` | `Parada #18 · Rua Visconde de Pirajá, 174` | 140 m | 44 s | 10 | Conectado | Rua Visconde de Pirajá | 1 (30 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 19 | `Parada #18 · Rua Visconde de Pirajá, 174` | `Parada #19 · Rua Visconde de Pirajá, 146, Portaria` | 47 m | 5 s | 5 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 20 | `Parada #19 · Rua Visconde de Pirajá, 146, Portaria` | `Parada #20 · Rua Visconde de Pirajá, 111, Restaurante Tropikus` | 40 m | 4 s | 4 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 21 | `Parada #20 · Rua Visconde de Pirajá, 111, Restaurante Tropikus` | `Parada #21 · Rua Visconde de Pirajá, 98, Lado do salão fim do corredor` | 109 m | 41 s | 9 | Conectado | Rua Visconde de Pirajá | 1 (30 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 22 | `Parada #21 · Rua Visconde de Pirajá, 98, Lado do salão fim do corredor` | `Parada #22 · Rua Visconde de Pirajá, 82, Drogaria Pacheco` | 52 m | 5 s | 5 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 23 | `Parada #22 · Rua Visconde de Pirajá, 82, Drogaria Pacheco` | `Parada #23 · Rua Visconde de Pirajá, 25, Supermercado ultra sul` | 130 m | 44 s | 9 | Conectado | Rua Visconde de Pirajá | 1 (30 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 24 | `Parada #23 · Rua Visconde de Pirajá, 25, Supermercado ultra sul` | `Parada #24 · Rua Visconde de Pirajá, 11` | 38 m | 4 s | 4 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 25 | `Parada #24 · Rua Visconde de Pirajá, 11` | `Parada #25 · Rua Visconde de Pirajá, 03, Copanema mix loja A` | 34 m | 4 s | 4 | Conectado | Rua Visconde de Pirajá | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 26 | `Parada #25 · Rua Visconde de Pirajá, 03, Copanema mix loja A` | `Parada #26 · Rua Jangadeiros, 42, Próximo a saída b metrô` | 491 m | 1min 35s | 19 | Conectado | Rua Visconde de Pirajá ➔ Rua Gomes Carneiro ➔ Rua Piragibe Frota Aguiar ➔ Rua Antônio Parreiras ➔ Rua Jangadeiros | 0 (0 s) | ↱0 (0 s) · ↰3 (30 s) · ↺0 (0 s) |
| 27 | `Parada #26 · Rua Jangadeiros, 42, Próximo a saída b metrô` | `Parada #27 · Rua Jangadeiros, 28, Apt 504` | 101 m | 43 s | 9 | Conectado | Rua Jangadeiros | 1 (30 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 28 | `Parada #27 · Rua Jangadeiros, 28, Apt 504` | `Parada #28 · Rua Teixeira de Melo, 50, 704` | 445 m | 1min 56s | 20 | Conectado | Rua Jangadeiros ➔ Rua Prudente de Morais ➔ Rua Teixeira de Melo | 2 (60 s) | ↱3 (2 s) · ↰0 (0 s) · ↺0 (0 s) |
| 29 | `Parada #28 · Rua Teixeira de Melo, 50, 704` | `Parada #29 · Rua Teixeira de Melo, 105, Bar e restaurante` | 41 m | 6 s | 5 | Conectado | Rua Teixeira de Melo | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 30 | `Parada #29 · Rua Teixeira de Melo, 105, Bar e restaurante` | `Parada #30 · Rua Farme de Amoedo, 95, Loja B - cafeteria Florir` | 242 m | 1min 25s | 9 | Conectado | Rua Teixeira de Melo ➔ Rua Barão da Torre ➔ Rua Farme de Amoedo | 1 (30 s) | ↱0 (0 s) · ↰2 (19 s) · ↺0 (0 s) |
| 31 | `Parada #30 · Rua Farme de Amoedo, 95, Loja B - cafeteria Florir` | `Parada #31 · Rua Farme de Amoedo, 56` | 160 m | 53 s | 8 | Conectado | Rua Farme de Amoedo | 1 (30 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 32 | `Parada #31 · Rua Farme de Amoedo, 56` | `Parada #32 · Avenida Vieira Souto, 250, Apt 1401` | 226 m | 1min 32s | 9 | Conectado | Rua Farme de Amoedo ➔ Avenida Vieira Souto | 2 (60 s) | ↱1 (2 s) · ↰0 (0 s) · ↺0 (0 s) |
| 33 | `Parada #32 · Avenida Vieira Souto, 250, Apt 1401` | `Parada #33 · Avenida Vieira Souto, 344, Apartamento 101` | 279 m | 50 s | 9 | Conectado | Avenida Vieira Souto | 1 (30 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 34 | `Parada #33 · Avenida Vieira Souto, 344, Apartamento 101` | `Parada #34 · Avenida Vieira Souto, 402` | 173 m | 43 s | 8 | Conectado | Avenida Vieira Souto | 1 (30 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |
| 35 | `Parada #34 · Avenida Vieira Souto, 402` | `Parada #35 · Avenida Vieira Souto, 412` | 39 m | 3 s | 4 | Conectado | Avenida Vieira Souto | 0 (0 s) | ↱0 (0 s) · ↰0 (0 s) · ↺0 (0 s) |

---
*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em 2026-10-18T12:36:23.541Z para suporte analítico de IAs.*
